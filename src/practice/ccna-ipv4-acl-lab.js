import { check, control, diagnostic, lab, link, node, option } from './define.js';

const labClient = '10.20.20.15';
const staffClient = '10.20.40.12';
const reports = '10.20.90.44';
const resolver = '10.20.90.53';
const otherResolver = '10.20.90.54';
const labWildcard = '10.20.20.0 0.0.0.255';
const serviceWildcard = '10.20.90.0 0.0.0.255';
const placement = {
  'lab-in': { vlan: 'Vlan20', direction: 'in' },
  'lab-out': { vlan: 'Vlan20', direction: 'out' },
  'service-out': { vlan: 'Vlan90', direction: 'out' },
};

function permitRule(sequence, protocol, destination, port) {
  return {
    sequence, action: 'permit',
    command: `permit ${protocol} ${labWildcard} ${destination ? 'host ' + destination : 'any'} eq ${port}`,
    matches: packet => packet.protocol === protocol && packet.port === port &&
      (!destination || packet.destination === destination),
  };
}

function orderedRules(state) {
  const rules = [{
    sequence: 10, action: 'deny', command: `deny ip ${labWildcard} host ${reports}`,
    matches: packet => packet.destination === reports,
  }];
  if (state.reporting === 'specific-first' || state.reporting === 'specific-late') {
    rules.push(permitRule(state.reporting === 'specific-first' ? 5 : 20, 'tcp', reports, 443));
  } else if (state.reporting === 'broad-first') {
    rules.push({
      sequence: 5, action: 'permit', command: `permit ip ${labWildcard} ${serviceWildcard}`,
      matches: packet => packet.destination.startsWith('10.20.90.'),
    });
  }
  if (state.dns !== 'none') {
    const destination = state.dns === 'resolver' ? resolver : null;
    rules.push(permitRule(30, 'udp', destination, 53), permitRule(40, 'tcp', destination, 53));
  }
  return rules.sort((left, right) => left.sequence - right.sequence);
}

function inspectPacket(state, packet) {
  const target = placement[state.placement];
  if (!target || packet[target.direction === 'in' ? 'ingress' : 'egress'] !== target.vlan) {
    return { action: 'permit', reason: 'packet does not cross the ACL attachment' };
  }
  const rule = packet.source.startsWith('10.20.20.') && orderedRules(state).find(entry => entry.matches(packet));
  return rule ? { action: rule.action, reason: `sequence ${rule.sequence}` } : { action: 'deny', reason: 'implicit deny' };
}

function runProbe(state, source, destination, protocol, port) {
  const userVlan = source === labClient ? 'Vlan20' : 'Vlan40';
  const request = inspectPacket(state, { source, destination, protocol, port, ingress: userVlan, egress: 'Vlan90' });
  const reply = inspectPacket(state, {
    source: destination, destination: source, protocol, port: 49152, ingress: 'Vlan90', egress: userVlan,
  });
  return { request, reply };
}

function probeText(label, { request, reply }, success) {
  if (request.action === 'deny') return `${label}: request dropped at ${request.reason}.`;
  if (reply.action === 'deny') return `${label}: the request reaches the service. The reply is dropped at ${reply.reason}.`;
  return `${label}: ${success}.`;
}

function observedCurrent(history, diagnosticId) {
  const latestChange = history.findLastIndex(event => event.controlId);
  return history.slice(latestChange + 1).some(event => event.diagnosticId === diagnosticId);
}

function approvedPlacement(state) {
  return state.placement === 'lab-in';
}

export const ccnaIpv4AclLab = lab({
  id: 'ccna-ipv4-extended-acl', area: 'Security and identity',
  title: 'Permit one HTTPS service with an extended IPv4 ACL',
  summary: 'Read a named IOS XE ACL, correct its interface direction and sequence order, and verify approved and denied traffic separately.',
  ticket: 'The lab client lost reporting and DNS after its new access list was attached. Permit HTTPS to the reporting server and DNS to its assigned resolver. Keep SSH and the alternate resolver blocked from the lab. Confirm staff still reach reporting from their separate VLAN.',
  kind: 'Change', minutes: 12,
  constraints: [
    'Apply LAB-CLIENTS inbound on Vlan20, close to the lab client source. Do not move the filter to the shared services egress or change VLAN routing.',
    'The approved reporting address is 10.20.90.44 on TCP destination port 443. Keep the existing deny for all other IPv4 traffic to that host. An ACL evaluates entries from lowest sequence number to highest and stops at the first match.',
    'Preserve both UDP and TCP destination port 53 to the assigned resolver at 10.20.90.53. The alternate resolver at 10.20.90.54 must remain unavailable to the lab. Traffic that reaches the end of the ACL encounters an implicit deny.',
  ],
  nodes: [
    node('lab', 'LAB CLIENT', '10.20.20.15 · requests reporting and DNS on VLAN 20'),
    node('staff', 'STAFF CLIENT', '10.20.40.12 · existing reporting client on VLAN 40'),
    node('gateway', 'CAMPUS-L3', 'Catalyst 9300 · routed VLAN interfaces and LAB-CLIENTS ACL', 'c9300-48p'),
    node('reports', 'REPORTING', '10.20.90.44 · HTTPS and SSH test listeners'),
    node('dns', 'DNS', 'Assigned resolver .53 and alternate resolver .54 on VLAN 90'),
  ],
  links: [
    link('lab', 'gateway', 'VLAN 20 · lab clients'),
    link('staff', 'gateway', 'VLAN 40 · staff clients'),
    link('gateway', 'reports', 'VLAN 90 · reporting service'),
    link('gateway', 'dns', 'VLAN 90 · resolver services'),
  ],
  controls: [
    control('placement', 'gateway', 'LAB-CLIENTS interface and direction', 'lab-out',
      option('lab-out', 'Vlan20 outbound · toward the lab client'),
      option('lab-in', 'Vlan20 inbound · from the lab client'),
      option('service-out', 'Vlan90 outbound · toward shared services'),
      option('unbound', 'Defined with no interface attachment')),
    control('reporting', 'gateway', 'Reporting permit in LAB-CLIENTS', 'specific-late',
      option('specific-late', '20 permit TCP to reporting host on port 443'),
      option('specific-first', '5 permit TCP to reporting host on port 443'),
      option('broad-first', '5 permit all IPv4 to the services subnet')),
    control('dns', 'gateway', 'Resolver permits in LAB-CLIENTS', 'resolver',
      option('resolver', 'Permit TCP and UDP port 53 to the assigned resolver'),
      option('any', 'Permit TCP and UDP port 53 to any resolver'),
      option('none', 'Remove the resolver permits')),
  ],
  diagnostics: [
    diagnostic('acl-state', 'gateway', 'Read the named ACL in evaluation order and check its attachment', state => {
      const target = placement[state.placement];
      return [
        'ip access-list extended LAB-CLIENTS',
        ...orderedRules(state).map(({ sequence, command }) => ` ${sequence} ${command}`),
        ' Unmatched packets meet an implicit deny.',
        '',
        ...(target ? [`interface ${target.vlan}`, ` ip access-group LAB-CLIENTS ${target.direction}`]
          : ['No interface has LAB-CLIENTS applied.']),
      ].join('\n');
    }),
    diagnostic('report-https', 'lab', 'Request the reporting page over HTTPS', state =>
      probeText('Lab HTTPS to reporting', runProbe(state, labClient, reports, 'tcp', 443), 'HTTP 200')),
    diagnostic('negative-probes', 'lab', 'Test SSH and the alternate DNS resolver from the lab', state => [
      probeText('Lab SSH to reporting', runProbe(state, labClient, reports, 'tcp', 22), 'SSH connection opened'),
      probeText('Lab UDP DNS to the alternate resolver', runProbe(state, labClient, otherResolver, 'udp', 53), 'DNS reply received'),
    ].join('\n')),
    diagnostic('existing-dns', 'lab', 'Resolve a name using UDP and TCP on the assigned resolver', state => [
      probeText('Assigned UDP resolver', runProbe(state, labClient, resolver, 'udp', 53), 'DNS reply received'),
      probeText('Assigned TCP resolver', runProbe(state, labClient, resolver, 'tcp', 53), 'DNS reply received'),
    ].join('\n')),
    diagnostic('staff-https', 'staff', 'Confirm staff still reach the reporting service', state =>
      probeText('Staff HTTPS to reporting', runProbe(state, staffClient, reports, 'tcp', 443), 'HTTP 200')),
  ],
  checks: [
    check('acl-placement', 'Verify LAB-CLIENTS is applied inbound on Vlan20', (state, history) =>
      approvedPlacement(state) && observedCurrent(history, 'acl-state'),
    'The ACL inspects requests entering from the lab VLAN.',
    'Attach LAB-CLIENTS inbound on Vlan20 and inspect the active attachment.'),
    check('approved-https', 'Verify the narrow HTTPS permit takes effect', (state, history) =>
      approvedPlacement(state) && state.reporting === 'specific-first' && observedCurrent(history, 'report-https'),
    'The request matches the TCP 443 permit before it reaches the deny to the same host.',
    'Put the reporting host’s TCP 443 permit before the general server deny, then repeat the HTTPS probe.'),
    check('denied-paths', 'Verify SSH and the alternate resolver are blocked', (state, history) =>
      approvedPlacement(state) && state.reporting !== 'broad-first' && state.dns !== 'any' && observedCurrent(history, 'negative-probes'),
    'SSH matches the server deny. The alternate resolver matches no permit and reaches the implicit deny.',
    'Keep the narrow rules and test both rejected requests from the lab client.'),
    check('existing-services', 'Verify assigned DNS and staff reporting still work', (state, history) =>
      approvedPlacement(state) && state.dns === 'resolver' && observedCurrent(history, 'existing-dns') && observedCurrent(history, 'staff-https'),
    'The assigned resolver replies over UDP and TCP. Staff reporting still responds from VLAN 40.',
    'Preserve both resolver rules and rerun the assigned DNS and staff application probes.'),
  ],
  resources: [
    { label: 'Cisco IOS XE extended access lists', url: 'https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/security/acls/acls-configuration-guide/access-control-lists.html' },
    { label: 'Cisco named access lists and interface direction', url: 'https://www.cisco.com/c/en/us/td/docs/routers/ios-xe/security-vpn/security-vpn/m_sec-create-ip-apply-0.html' },
  ],
});
