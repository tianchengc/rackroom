import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const policy = 'branch-pbr';
const backupAcl = 'backup-https';
const staffAcl = 'staff-bypass';
const broadAcl = 'branch-lan';
const lan = 'GigabitEthernet0/0/0';
const service = 'GigabitEthernet0/0/1';
const routed = 'GigabitEthernet0/0/2';
const serviceHop = '198.51.100.1';
const routedHop = '198.51.100.5';
const monitor = '203.0.113.126';
const vault = '203.0.113.50';
const backup = '192.0.2.60';
const staff = '192.0.2.80';
const sla = 120;
const anyBranchFlow = 'permit ip 192.0.2.0 0.0.0.255 any';
const backupFlow = 'permit tcp host ' + backup + ' host ' + vault + ' eq 443';
const staffFlow = 'permit tcp host ' + staff + ' host ' + vault + ' eq 443';
const trackedHop = 'set ip next-hop verify-availability ' + serviceHop + ' 10 track ' + sla;
const directHop = 'set ip next-hop ' + serviceHop;

const available = state => state.upstream !== 'outage';
const scopedPolicy = state => state.attached === 'lan' && state.match === backupAcl &&
  state.nextHop === 'tracked' && state.packetFilter === 'none';

function forwarding(state, flow) {
  const throughRib = reason => ({ egress: routed, hop: routedHop, passes: true, reason });
  if (state.packetFilter === backupAcl && flow !== 'backup') {
    return { passes: false, reason: 'The input ACL drops the packet at ' + lan + ' by implicit deny. No routed egress.' };
  }
  if (state.attached === 'none') return throughRib('No inbound PBR policy is applied.');
  if (flow === 'staff') return throughRib('The STAFF-BYPASS ACL matches PBR deny sequence 5. The packet follows the ordinary routing table.');
  if (state.match === backupAcl && flow !== 'backup') {
    return throughRib('BACKUP-HTTPS does not match this port. The packet follows the ordinary routing table.');
  }
  if (state.nextHop === 'none') return throughRib('The PBR entry has no set action.');
  if (state.nextHop === 'tracked' && !available(state)) {
    return throughRib('Track 120 is Down. PBR skips the service next hop and uses the routing table.');
  }
  const reason = state.nextHop === 'tracked' ? 'PBR selects the service next hop because track 120 is Up.' : 'PBR uses the unconditional service next hop.';
  return { egress: service, hop: serviceHop, passes: available(state), reason };
}

function transaction(state, flow, label) {
  const path = forwarding(state, flow);
  const attempt = label + ' · new TCP/TLS session.';
  if (!path.egress) return attempt + '\nConnection times out. ' + path.reason;
  return attempt + '\nLAN ingress ' + lan + ' → ' + path.egress + ' via ' + path.hop +
    '.\n' + path.reason + '\n' + (path.passes ? 'HTTPS returned HTTP 200 with a fresh vault response.' :
      'The adjacent service router still answers ARP, but the remote vault connection times out upstream.');
}

const readCommands = {
  'show ip policy': 'policy',
  'show route-map branch-pbr': 'route-map',
  'show ip access-lists backup-https': 'backup-acl',
  'show ip access-lists staff-bypass': 'staff-acl',
  'show ip access-lists branch-lan': 'broad-acl',
  'show track 120': 'track',
  'show ip sla statistics 120': 'sla',
  'show ip route 203.0.113.50': 'rib',
  'show ip route 203.0.113.126': 'probe-route',
  'show interfaces gigabitethernet0/0/1': 'handoff',
  'show running-config interface gigabitethernet0/0/0': 'lan',
};
const modes = { user: '>', exec: '#', config: '(config)#', route: '(config-route-map)#', interface: '(config-if)#' };

function openRouter(hostname, api) {
  let mode = 'user';

  function change(id, value) {
    const result = api.apply(id, value);
    return result.changed ? '' : result.text;
  }

  function exec(command) {
    return Object.hasOwn(readCommands, command) ? api.inspect(readCommands[command]) :
      '% Command unavailable in this routing ticket. Type ? for options.';
  }

  function editRoute(command) {
    if (command === trackedHop || command === directHop) {
      const next = command === trackedHop ? 'tracked' : 'plain';
      if (api.state().nextHop !== 'none' && api.state().nextHop !== next) return '% Remove the existing next-hop action before replacing it in this change.';
      return change('nextHop', next);
    }
    if (command === 'no set ip next-hop' || command === 'no ' + directHop) {
      if (api.state().nextHop === 'tracked') return '% Remove verify-availability with its exact no form.';
      return change('nextHop', 'none');
    }
    if (command === 'no ' + trackedHop) {
      return api.state().nextHop === 'tracked' ? change('nextHop', 'none') : '% No tracked action configured on this sequence.';
    }
    const matcher = /^(no )?match ip address (backup-https|branch-lan)$/.exec(command);
    if (!matcher) return '% Edit the ACL match and next-hop action on permit sequence 10.';
    const current = api.state().match;
    if (matcher[1]) {
      return current === matcher[2] ? change('match', 'none') : '% That ACL is not matched on this sequence.';
    }
    if (current !== 'none' && current !== matcher[2]) return '% Clear the previous ACL match before applying its replacement.';
    return change('match', matcher[2]);
  }

  function editInterface(command) {
    if (command === 'ip policy route-map ' + policy) return change('attached', 'lan');
    if (command === 'no ip policy route-map ' + policy) return change('attached', 'none');
    if (command === 'ip access-group ' + backupAcl + ' in') return change('packetFilter', backupAcl);
    if (command === 'no ip access-group ' + backupAcl + ' in') return change('packetFilter', 'none');
    return '% The ticket scope is the inbound IPv4 policy on ' + lan + '.';
  }

  return {
    prompt: () => hostname + modes[mode],
    interpret(input) {
      const command = input.replace(/^sh /, 'show ').replace(/\b(?:gi|gigabitethernet)\s*(0\/0\/\d)\b/g, 'gigabitethernet$1');
      const inConfig = mode === 'config' || mode === 'route' || mode === 'interface';
      if (command === '?' || command === 'help') {
        if (mode === 'route') return ['match ip address BACKUP-HTTPS', 'no match ip address BRANCH-LAN', trackedHop,
          'no ' + directHop, 'do <show command>', 'exit', 'end'].join('\n');
        if (mode === 'interface') return ['ip policy route-map BRANCH-PBR', 'no ip policy route-map BRANCH-PBR',
          'no ip access-group BACKUP-HTTPS in', 'do <show command>', 'exit', 'end'].join('\n');
        if (mode === 'config') return 'route-map BRANCH-PBR permit 10\ninterface ' + lan + '\ndo <show command>\nexit\nend';
        return [mode === 'user' ? 'enable' : 'configure terminal', ...Object.keys(readCommands)].join('\n');
      }
      if (command === 'enable' && mode === 'user') { mode = 'exec'; return ''; }
      if (['configure terminal', 'conf t'].includes(command) && mode === 'exec') { mode = 'config'; return ''; }
      if (inConfig && command === 'end') { mode = 'exec'; return ''; }
      if (command === 'exit') {
        mode = mode === 'route' || mode === 'interface' ? 'config' : mode === 'config' ? 'exec' : 'user';
        return '';
      }
      if (inConfig && command.startsWith('do ')) return exec(command.slice(3));
      if (mode === 'config') {
        if (command === 'interface ' + lan.toLowerCase() || command === 'int ' + lan.toLowerCase()) { mode = 'interface'; return ''; }
        if (command === 'route-map ' + policy + ' permit 10') { mode = 'route'; return ''; }
        return '% The approved scope is BRANCH-PBR permit 10 and LAN ingress ' + lan + '.';
      }
      if (mode === 'route') return editRoute(command);
      if (mode === 'interface') return editInterface(command);
      return exec(command);
    },
  };
}

function latestPolicyChange(history) {
  return history.findLastIndex(event => event.controlId && event.controlId !== 'upstream');
}

function scopeObserved(history) {
  const readings = history.slice(latestPolicyChange(history) + 1);
  return ['policy', 'lan', 'route-map', 'backup-acl', 'probe-route'].every(id =>
    readings.some(event => event.diagnosticId === id && scopedPolicy(event.state)));
}

function readsInPhase(history, phase, ...ids) {
  const phaseStart = history.findLastIndex(event => event.controlId === 'upstream' && event.value === phase);
  const since = history.slice(Math.max(latestPolicyChange(history), phaseStart) + 1);
  const nextPhase = since.findIndex(event => event.controlId === 'upstream');
  const relevant = nextPhase < 0 ? since : since.slice(0, nextPhase);
  return ids.every(id => relevant.some(event => event.diagnosticId === id && event.state.upstream === phase && scopedPolicy(event.state)));
}

export const iosxePbrTrackingLab = lab({
  id: 'iosxe-pbr-tracking', area: 'IOS XE enterprise routing', level: 'Professional', kind: 'Change', minutes: 18,
  title: 'Steer a backup job with a tracked next hop on IOS XE',
  summary: 'Apply PBR only to the approved backup session, then prove fallback and return using live traffic through a simulated upstream failure.',
  ticket: 'Move the branch backup job onto its preferred service circuit. The change must steer only ' + backup + ' to ' + vault +
    ' on TCP/443. Staff browsing and the backup host’s TCP/8443 status request must keep using the existing routed path. A previous draft contains a whole-LAN match and an unconditional service next hop. Prepare the reviewed policy, attach it to LAN ingress, and rehearse a failure after the provider handoff.',
  constraints: [
    'BRANCH-EDGE runs autonomous IOS XE 17. The prepared BRANCH-PBR map has an approved staff bypass at deny sequence 5. Edit permit sequence 10 using the existing BACKUP-HTTPS classifier and replace its untracked set action. Apply the policy to ' + lan + ' inbound.',
    'IP SLA 120 probes ' + monitor + ' from ' + service + '. The existing /32 forces this probe through the service peer ' + serviceHop +
      '. Track 120 monitors its reachability. Keep the probe, the route to it, and the normal default route through ' + routedHop + ' in place.',
    'Both paths have a return route for the branch subnet. Gather fresh path and HTTPS evidence at each checkpoint. The provider fault leaves the local service interface and adjacent peer reachable. Start the replay on SERVICE PEER after verifying the healthy baseline.',
  ],
  nodes: [
    node('router', 'BRANCH-EDGE', 'Catalyst C8300-1N1S-6T · LAN ingress policy and tracking', 'c8300-1n1s-6t'),
    node('backup', 'BACKUP WORKER', backup + ' · upload and independent status request'),
    node('staff', 'STAFF CLIENT', staff + ' · normal staff browsing traffic'),
    node('service', 'SERVICE PEER', serviceHop + ' · local neighbor and upstream fault rehearsal'),
    node('core', 'CORE NEXT HOP', routedHop + ' · existing default route'),
    node('vault', 'BACKUP VAULT', vault + ' · upload HTTPS and status listener'),
  ],
  links: [
    link('backup', 'router', 'Backup worker traffic · LAN ingress ' + lan),
    link('staff', 'router', 'Staff traffic · same LAN ingress'),
    link('router', 'service', 'Local service handoff · ' + service + ' · ' + serviceHop),
    link('router', 'core', 'Normal RIB egress · ' + routed + ' · ' + routedHop),
    link('service', 'vault', 'Provider forwarding toward the vault and SLA target', upIf(available)),
    link('core', 'vault', 'Existing independent routed path to both HTTPS listeners'),
  ],
  consoles: { router: { label: 'IOS XE router console', hint: 'enable', openSession: openRouter } },
  controls: [
    { ...control('match', 'router', 'PBR permit sequence 10 match', broadAcl,
      option(broadAcl, 'Whole branch LAN'), option(backupAcl, 'Designated backup flow'), option('none', 'No match clause')), consoleOnly: true },
    { ...control('nextHop', 'router', 'PBR service next hop', 'plain',
      option('plain', 'Unconditional'), option('tracked', 'Tracked with IP SLA 120'), option('none', 'No set action')), consoleOnly: true },
    { ...control('attached', 'router', 'Inbound policy', 'none',
      option('none', 'Unattached'), option('lan', 'Applied to LAN ingress')), consoleOnly: true },
    { ...control('packetFilter', 'router', 'LAN packet filter', 'none',
      option('none', 'None'), option(backupAcl, 'BACKUP-HTTPS ingress ACL')), consoleOnly: true },
    { ...control('upstream', 'service', 'Provider path replay', 'baseline',
      option('baseline', 'Open healthy starting checkpoint'), option('outage', 'Simulate failure beyond the service peer'),
      option('restored', 'Restore upstream service and let IP SLA sample again')),
      blockReason: (state, target) => target === 'restored' && state.upstream !== 'outage'
        ? 'Run the upstream failure checkpoint before restoring service.' : '' },
  ],
  diagnostics: [
    diagnostic('policy', 'router', 'Read ingress policy attachment', state => state.attached === 'lan'
      ? 'Interface                Route map\n' + lan + '     BRANCH-PBR' : 'No interface policy route maps configured.'),
    diagnostic('route-map', 'router', 'Read PBR match and set clauses', state =>
      'route-map BRANCH-PBR, deny, sequence 5\n  match ip address STAFF-BYPASS\nroute-map BRANCH-PBR, permit, sequence 10\n  ' +
      (state.match === 'none' ? 'No match clause: the permit sequence matches remaining traffic.' : 'match ip address ' + state.match.toUpperCase()) +
      '\n  ' + (state.nextHop === 'tracked' ? trackedHop + ' · track ' + (available(state) ? 'Up' : 'Down') :
        state.nextHop === 'plain' ? directHop : 'No set action.')),
    diagnostic('backup-acl', 'router', 'Read approved backup classifier', () => 'Extended IP access list BACKUP-HTTPS\n  10 ' + backupFlow),
    diagnostic('staff-acl', 'router', 'Read staff bypass classifier', () => 'Extended IP access list STAFF-BYPASS\n  10 ' + staffFlow),
    diagnostic('broad-acl', 'router', 'Read the draft whole-LAN classifier', () => 'Extended IP access list BRANCH-LAN\n  10 ' + anyBranchFlow),
    diagnostic('lan', 'router', 'Read LAN interface policy and packet filtering', state =>
      'interface ' + lan + '\n ip address 192.0.2.1 255.255.255.0\n ' +
      (state.attached === 'lan' ? 'ip policy route-map BRANCH-PBR' : '! No PBR attachment') + '\n ' +
      (state.packetFilter === 'none' ? '! No inbound packet ACL' : 'ip access-group BACKUP-HTTPS in')),
    diagnostic('track', 'router', 'Read tracked remote reachability', state =>
      'Track 120\n  IP SLA 120 reachability\n  Reachability is ' + (available(state) ? 'Up' : 'Down') +
      '\n  Latest operation return code: ' + (available(state) ? 'OK' : 'Timeout')),
    diagnostic('sla', 'router', 'Read the latest forced-path SLA response', state =>
      'IP SLA 120 · ICMP echo to ' + monitor + ' from ' + service + '\nLatest return code: ' +
      (available(state) ? 'OK · RTT 8 ms' : 'Timeout · no remote response')),
    diagnostic('probe-route', 'router', 'Verify that the SLA target is pinned to the service path', () =>
      'Routing entry for ' + monitor + '/32\n  Known via "static"\n  * ' + serviceHop + ', via ' + service),
    diagnostic('rib', 'router', 'Read the ordinary route to the vault', () =>
      'Routing entry for 0.0.0.0/0\n  Known via "static"\n  * ' + routedHop + ', via ' + routed + '\nThis destination resolves through the default route.'),
    diagnostic('handoff', 'router', 'Read local service link and adjacency', () =>
      service + ' is up, line protocol is up.\nARP adjacency to ' + serviceHop + ' is complete.'),
    diagnostic('backup-https', 'backup', 'Start a new backup upload and inspect the path', state =>
      transaction(state, 'backup', 'Backup upload ' + backup + ' → ' + vault + ':443')),
    diagnostic('reference-https', 'backup', 'Open a new TCP/8443 status request and inspect the path', state =>
      transaction(state, 'reference', 'Status request ' + backup + ' → ' + vault + ':8443')),
    diagnostic('staff-https', 'staff', 'Open a new staff HTTPS session and inspect the path', state =>
      transaction(state, 'staff', 'Staff HTTPS ' + staff + ' → ' + vault + ':443')),
  ],
  checks: [
    check('scope', 'Verify the LAN policy and exact backup match', (state, history) => scopedPolicy(state) && scopeObserved(history),
    'The LAN uses BRANCH-PBR, which matches the specific backup tuple and consults track 120. The classifier stays inside the route map.',
    'Check the attachment, permit sequence, classifier and pinned SLA route. Remove any separate input packet filter.'),
    check('baseline', 'Prove healthy-path steering and ordinary traffic isolation', (_state, history) =>
      readsInPhase(history, 'baseline', 'track', 'rib', 'backup-https', 'reference-https', 'staff-https'),
    'On the healthy circuit, the backup upload uses the service peer. Staff and TCP/8443 use the ordinary route.',
    'Open the healthy starting checkpoint. Read the track and the RIB, then open all three new sessions.'),
    check('failover', 'Prove RIB fallback while the service handoff remains up', (_state, history) =>
      readsInPhase(history, 'outage', 'handoff', 'track', 'backup-https', 'reference-https', 'staff-https'),
    'The local link and adjacency stayed up. With track 120 Down, new backup, staff, and status transactions succeeded through the RIB.',
    'Simulate the upstream failure, confirm line protocol and track separately, then run three fresh transactions during the outage.'),
    check('restore', 'Prove preferred-path return with fresh sessions', (state, history) =>
      state.upstream === 'restored' && readsInPhase(history, 'restored', 'track', 'rib', 'backup-https', 'reference-https', 'staff-https'),
    'Track 120 returned Up. The new backup upload uses the preferred service peer again while both comparison flows use the same RIB next hop.',
    'Restore service, check the current track and route, and run all three fresh sessions.'),
  ],
  resources: [
    { label: 'Cisco IOS XE 17 tracked next hops for policy-based routing', url: 'https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ip-routing/b-ip-routing/m_iri-pbr-mult-track-0.html' },
    { label: 'Cisco IOS XE 17 enhanced object tracking', url: 'https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ip-addressing/b-ip-addressing/m_iap-eot-xe.html' },
    { label: 'Cisco IOS XE route-map match processing for PBR', url: 'https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/lyr3-fwd/pbr/policy-based-routing-configuration-guide/policy-based-routing.html' },
    { label: 'Cisco IOS XE IPv4 packet ACL behavior', url: 'https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/sec-vpn/b-security-vpn/m_sec-access-list-ov-0.html' },
  ],
});
