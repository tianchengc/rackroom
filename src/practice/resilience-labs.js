import { check, control, diagnostic, lab, link, node, option as o, upIf } from './define.js';

function observedBeforeTransition(history, controlId, diagnosticId, ready) {
  const transition = history.findLastIndex(event => event.controlId === controlId);
  if (transition < 0) return false;
  const before = history.slice(0, transition);
  const observation = before.findLastIndex(event => event.diagnosticId === diagnosticId);
  return observation >= 0 && ready(before[observation].state) &&
    before.slice(observation + 1).every(event => !event.controlId);
}

const primaryDhcp = state => state.primary === 'online' && state.relay !== 'standby';
const standbyDhcp = state => state.primary === 'isolated' && state.relay !== 'primary';
function reserveAddresses(state, history) {
  if (state.primary === 'online') return state.reserve === '10' ? 16 : 8;
  // An isolated primary cannot negotiate a new lease reserve with its standby.
  const isolated = history.findLastIndex(event => event.controlId === 'primary' && event.value === 'isolated');
  const prepared = history.slice(0, isolated).findLast(event => event.controlId === 'reserve');
  return prepared?.value === '10' ? 16 : 8;
}
const dhcpHotStandby = lab({
  id: 'dhcp-hot-standby', area: 'Network services', title: 'Rehearse a DHCP hot-standby outage',
  summary: 'Make the relay reach both partners and size the standby reserve for a burst of new devices.',
  ticket: 'Prepare VLAN 118 for a 30-minute primary DHCP outage. The standby must renew existing clients and serve at least 12 new clients before the one-hour maximum client lead time (MCLT) expires. Prove normal service, isolate the primary, then test both kinds of clients.',
  constraints: [
    'Use the existing replicated hot-standby scope. The 160 assignable addresses include the standby reserve.',
    'During this short test the standby may renew replicated leases and use its reserved addresses for new leases.',
    'Use only the two approved server addresses as relay destinations.',
  ],
  level: 'Professional', kind: 'Change', minutes: 12,
  nodes: [
    node('clients', 'VLAN 118', 'Existing and newly connected clients'),
    node('relay', 'BLDG-GW', 'Cisco DHCP relay'),
    node('primary', 'DHCP-A', 'Primary Windows DHCP server'),
    node('standby', 'DHCP-B', 'Hot-standby DHCP server'),
  ],
  links: [
    link('clients', 'relay', 'Client DHCP broadcast'),
    link('relay', 'primary', 'Relay to 10.70.4.5', upIf(primaryDhcp)),
    link('relay', 'standby', 'Relay to 10.70.5.5', upIf(state => state.relay !== 'primary')),
    link('primary', 'standby', 'Replicated lease state', upIf(state => state.primary === 'online')),
  ],
  controls: [
    control('relay', 'relay', 'VLAN 118 helper addresses', 'primary',
      o('primary', '10.70.4.5 only'), o('standby', '10.70.5.5 only'), o('both', '10.70.4.5 and 10.70.5.5')),
    control('reserve', 'standby', 'Reserve from the 160-address scope', '5',
      o('5', '5% (8 addresses)'), o('10', '10% (16 addresses)')),
    control('primary', 'primary', 'Approved outage rehearsal', 'online',
      o('online', 'Primary online'), o('isolated', 'Isolate DHCP-A for 30 minutes')),
  ],
  diagnostics: [
    diagnostic('normal-lease', 'clients', 'Record normal service from DHCP-A', state =>
      primaryDhcp(state) ? 'DHCP-A offered 10.70.18.55 with gateway 10.70.18.1. Relay destinations: ' +
        (state.relay === 'both' ? 'both approved partners.' : 'DHCP-A only.')
        : 'Could not obtain a normal lease from DHCP-A. Check the relay path and primary availability.'),
    diagnostic('lease-pool', 'standby', 'Inspect failover state and short-outage capacity', (state, history) =>
      (state.primary === 'online' ? 'Partners synchronized.' : 'Partner communication interrupted.') +
      ' MCLT: 60 minutes. Effective new-client reserve: ' + reserveAddresses(state, history) + ' of 160.'),
  ],
  checks: [
    check('outage-rehearsal', 'Prove normal service before isolating DHCP-A', (state, history) =>
      state.primary === 'isolated' && observedBeforeTransition(history, 'primary', 'normal-lease',
        before => primaryDhcp(before) && before.relay === 'both'),
    'DHCP-A served a normal lease with both helpers configured before the approved isolation.',
    'Bring DHCP-A online, preserve both helpers, and record a fresh normal lease before isolating it.'),
    check('renewal', 'Renew an existing lease during the outage', standbyDhcp,
      'At rebinding, DHCP-B renews the same address from replicated state for up to the MCLT.',
      'Isolate DHCP-A and make sure the relay forwards the client request to DHCP-B.'),
    check('new-clients', 'Admit 12 new clients during the outage',
      (state, history) => standbyDhcp(state) && reserveAddresses(state, history) >= 12,
      'DHCP-B grants 12 unique leases from its 16-address reserve, with 4 remaining.',
      state => standbyDhcp(state) ? 'Only 8 new leases were reserved before isolation. Renewals still work. Restore DHCP-A to stage a larger reserve.'
        : 'The standby path must carry new-client requests during the simulated primary outage.'),
  ],
  resources: [
    { label: 'Microsoft DHCP failover, hot standby and relay requirements',
      url: 'https://learn.microsoft.com/en-us/windows-server/networking/technologies/dhcp/dhcp-failover' },
  ],
});

const primaryFirewall = state => state.outside === 'healthy';
const backupFirewall = state => !primaryFirewall(state) && state.monitoring === 'outside';
const firewallStatefulFailover = lab({
  id: 'firewall-stateful-failover', area: 'Security and identity', title: 'Keep a TCP session through firewall failover',
  summary: 'Restore connection replication and distinguish a new connection from an existing one after a monitored link fails.',
  ticket: 'Run an approved active/standby failover drill. Establish a TCP upload through FW-A, take only its outside link down, then show that FW-B opens a new connection and continues the original upload through its existing NAT translation.',
  constraints: [
    'Start with FW-A active and FW-B healthy on the inside and outside networks.',
    'Leave the failover control link and FW-A power in service while you isolate its outside interface.',
    'The drill uses a failover threshold of one failed monitored data interface.',
    'Keep the approved HTTPS and NAT policy in effect on both peers.',
  ],
  level: 'Professional', kind: 'Change', minutes: 12,
  nodes: [
    node('client', 'TEST-CLIENT', 'HTTPS upload probe'),
    node('active', 'FW-A', 'Secure Firewall primary peer'),
    node('standby', 'FW-B', 'Secure Firewall secondary peer'),
    node('service', 'UPLOAD-SERVICE', 'Matching outside network and server'),
  ],
  links: [
    link('client', 'active', 'FW-A inside'),
    link('client', 'standby', 'FW-B inside'),
    link('active', 'standby', 'HA control and dedicated state link',
      state => state.replication === 'dedicated' ? 'up' : 'degraded'),
    link('active', 'service', 'FW-A outside', upIf(primaryFirewall)),
    link('standby', 'service', 'FW-B outside'),
  ],
  controls: [
    control('replication', 'standby', 'Stateful failover replication', 'disabled',
      o('disabled', 'Control link only'), o('dedicated', 'Sync TCP and NAT state over the dedicated state link')),
    control('monitoring', 'active', 'Monitored data interfaces', 'inside',
      o('inside', 'Inside only'), o('outside', 'Inside and outside')),
    control('outside', 'active', 'FW-A outside link', 'healthy',
      o('healthy', 'Connected'), o('down', 'Disconnect FW-A outside only')),
  ],
  diagnostics: [
    diagnostic('roles', 'standby', 'Inspect HA roles and state channel', state =>
      (backupFirewall(state) ? 'FW-B Active, FW-A Failed.' : 'FW-A Active, FW-B Standby Ready.') +
      (state.replication === 'dedicated' ? ' Stateful link configured.' : ' Control link only. No TCP/NAT replication.')),
    diagnostic('start-upload', 'client', 'Start upload and inspect the standby connection table', state => {
      if (!primaryFirewall(state)) return 'Restore the normal active path to start a pre-failure upload through FW-A.';
      return state.replication === 'dedicated'
        ? 'Upload is established through FW-A. FW-B has matching TCP and NAT entries.'
        : 'Upload is established through FW-A. FW-B has no matching TCP or NAT entry.';
    }),
  ],
  checks: [
    check('new-flow', 'Open a fresh HTTPS connection through FW-B', backupFirewall,
      'FW-B became active after the monitored outside link failed and opened a new HTTPS connection.',
      'Monitor FW-A’s outside interface and isolate that interface while FW-B is ready.'),
    check('original-flow', 'Continue the original TCP upload and NAT session', (state, history) =>
      backupFirewall(state) && observedBeforeTransition(history, 'outside', 'start-upload',
        before => primaryFirewall(before) && before.replication === 'dedicated' && before.monitoring === 'outside'),
    'The established TCP upload continues through FW-B using its replicated connection and NAT entries.',
    'A fresh connection only proves forwarding. Restore FW-A’s link, prepare state synchronization and monitoring, then start the upload before isolating the link.'),
  ],
  resources: [
    { label: 'Cisco Secure Firewall Threat Defense active/standby and stateful failover',
      url: 'https://www.cisco.com/c/en/us/td/docs/security/firepower/770/fdm/fptd-fdm-config-guide-770/fptd-fdm-ha.html' },
  ],
});

const abrAOnline = state => state.failure === 'none';
const scopedSummary = state => state.rangeA === 'block' && state.rangeB === 'block';
const rangeLabel = {
  detail: '10.42.16.0/24 and 10.42.17.0/24',
  block: '10.42.16.0/23',
  broad: '10.42.0.0/16',
};
const summaryOptions = [
  o('detail', 'Advertise both individual /24s'),
  o('block', 'Summarize as 10.42.16.0/23'),
  o('broad', 'Summarize as 10.42.0.0/16'),
];
const ospfAreaSummary = lab({
  id: 'ospf-area-summary', area: 'Routing', title: 'Summarize a dual-ABR OSPF area',
  summary: 'Check what both area border routers advertise, then verify the surviving path after a router outage.',
  ticket: 'Area 42 has a contiguous 10.42.16.0/24 and 10.42.17.0/24. Advertise one inter-area prefix for this block from both area border routers (ABRs). Capture the normal Area 0 view and prove Area 42 stays reachable when ABR-A is isolated.',
  constraints: [
    'Keep both component routes and the existing OSPF adjacencies inside Area 42.',
    'Avoid claiming addresses outside the allocated block. 10.42.18.0/24 is reserved for a different area.',
    'Configure the source-area range on both ABRs before the loss rehearsal.',
  ],
  level: 'Professional', kind: 'Design', minutes: 12,
  nodes: [
    node('building', 'AREA 42', 'Building router with both component networks'),
    node('abr-a', 'ABR-A', 'Area 42 / backbone border'),
    node('abr-b', 'ABR-B', 'Second Area 42 / backbone border'),
    node('core', 'AREA 0', 'Backbone router and reachability probe'),
  ],
  links: [
    link('building', 'abr-a', 'Area 42 adjacency', upIf(abrAOnline)),
    link('building', 'abr-b', 'Area 42 adjacency'),
    link('abr-a', 'core', 'Area 0 adjacency', upIf(abrAOnline)),
    link('abr-b', 'core', 'Area 0 adjacency'),
  ],
  controls: [
    control('rangeA', 'abr-a', 'Area 42 range on ABR-A', 'detail', ...summaryOptions),
    control('rangeB', 'abr-b', 'Area 42 range on ABR-B', 'detail', ...summaryOptions),
    control('failure', 'abr-a', 'ABR-A maintenance isolation', 'none',
      o('none', 'Both ABRs online'), o('a-down', 'Isolate ABR-A')),
  ],
  diagnostics: [
    diagnostic('backbone-routes', 'core', 'Capture Area 42 advertisements at the backbone', state =>
      'ABR-A: ' + (abrAOnline(state) ? rangeLabel[state.rangeA] : 'No advertisement; ABR-A is isolated.') +
      '\nABR-B: ' + rangeLabel[state.rangeB] + '\nBoth /24s remain in the Area 42 routing table.'),
  ],
  checks: [
    check('address-scope', 'Verify both ABRs cover exactly the assigned block', scopedSummary,
      'Both ABRs are configured to originate the /23 range for the two component /24s only.',
      'Use the smallest aligned aggregate that includes both /24s and excludes 10.42.18.0/24.'),
    check('alternate-path', 'Reach both Area 42 test hosts after ABR-A isolation', state => !abrAOnline(state),
      'The backbone reaches both component subnets through ABR-B with ABR-A isolated.',
      'Isolate ABR-A in the approved rehearsal.'),
    check('normal-and-loss', 'Prove the same scoped aggregate before and after isolation', (state, history) =>
      !abrAOnline(state) && state.rangeB === 'block' && observedBeforeTransition(history, 'failure', 'backbone-routes',
        before => abrAOnline(before) && scopedSummary(before)),
    'Both ABRs advertised the exact /23 before isolation. ABR-B still advertises it after ABR-A is withdrawn.',
    'Configure both ranges, capture the normal backbone advertisements, and then isolate ABR-A.'),
  ],
  resources: [
    { label: 'Cisco IOS XE OSPF route summarization on an ABR',
      url: 'https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/lyr3-fwd/ospf/ospf-configuration-guide/ospf.html' },
  ],
});

const newAddressReady = state => state.advertisements !== 'old' && state.newRoute === 'installed';
const oldFlowReady = state => state.oldRoute === 'retained';
const ipv6PrefixRenumbering = lab({
  id: 'ipv6-prefix-renumbering', area: 'Routing', title: 'Renumber an IPv6 subnet in stages',
  summary: 'Advertise a new SLAAC prefix alongside the old one and shift new flows without interrupting existing sessions.',
  ticket: 'Move a pilot subnet from 2001:db8:40:10::/64 to 2001:db8:50:10::/64. Test return reachability with both prefixes preferred, then prefer the new source for new connections while an established TCP session keeps its old address.',
  constraints: [
    'Keep the default router and the existing IPv4 service available.',
    'Once the new prefix works, set the old prefix’s preferred lifetime to zero while its valid lifetime is still nonzero.',
    'Keep the old return route throughout this overlap window.',
  ],
  level: 'Professional', kind: 'Change', minutes: 13,
  nodes: [
    node('client', 'PILOT-WS', 'SLAAC host and TCP session probe'),
    node('gateway', 'PILOT-SVI', 'IPv6 router advertisements'),
    node('core', 'CAMPUS-CORE', 'Return path for both prefixes'),
    node('app', 'APP-V6', 'Unchanged dual-stack application'),
  ],
  links: [
    link('client', 'gateway', 'Dual-stack pilot VLAN'),
    link('gateway', 'core', 'IPv6 return paths', state => newAddressReady(state) && oldFlowReady(state) ? 'up' : 'degraded'),
    link('core', 'app', 'Existing application network'),
  ],
  controls: [
    control('newRoute', 'core', 'Return route for the new /64', 'missing',
      o('missing', 'New /64 missing'), o('installed', 'Route 2001:db8:50:10::/64 to PILOT-SVI')),
    control('oldRoute', 'core', 'Return route for the old /64', 'retained',
      o('retained', 'Keep 2001:db8:40:10::/64'), o('removed', 'Withdraw the old /64 now')),
    control('advertisements', 'gateway', 'SLAAC prefix lifetimes', 'old',
      o('old', 'Advertise the old /64 only'),
      o('overlap', 'Both /64s preferred and valid'),
      o('deprecated', 'New /64 preferred; old preferred lifetime 0, valid lifetime 24 hours')),
  ],
  diagnostics: [
    diagnostic('dual-prefix-probe', 'client', 'Probe the application from each IPv6 source', state => {
      const old = oldFlowReady(state) ? 'Old source: established session still passes traffic.' : 'Old source: return packets are lost.';
      const current = newAddressReady(state) ? 'New source: TCP connection succeeds.' : 'New source: no usable source address or return route.';
      return old + '\n' + current;
    }),
    diagnostic('lifetimes', 'gateway', 'Read advertised lifetimes for both prefixes', state => ({
      old: 'Old /64 preferred and valid. New /64 absent.',
      overlap: 'Both /64s preferred 4 hours and valid 24 hours.',
      deprecated: 'Old /64 preferred lifetime 0 and valid 24 hours. New /64 remains preferred and valid.',
    })[state.advertisements] + ' Router lifetime 1800 seconds.'),
  ],
  checks: [
    check('new-session', 'Open an unbound TCP connection using the new prefix', state =>
      newAddressReady(state) && state.advertisements === 'deprecated',
    'The pilot host chooses its preferred new address and receives the reply through the new route.',
    'Stage the new return route and make the old address deprecated while the new address stays preferred.'),
    check('old-session', 'Continue the TCP session bound to the old address', oldFlowReady,
      'The old address remains valid and the old return route still delivers its established session.',
      'Retain the old /64 route while existing sessions still use their valid old addresses.'),
    check('overlap-evidence', 'Prove both prefixes worked before deprecating the old one', (state, history) =>
      state.advertisements === 'deprecated' && observedBeforeTransition(history, 'advertisements', 'dual-prefix-probe',
        before => before.advertisements === 'overlap' && newAddressReady(before) && oldFlowReady(before)),
    'Both source addresses passed the application probe during overlap before the old prefix was deprecated.',
    'Re-enter overlap, verify both application paths, and then deprecate the old prefix.'),
  ],
  resources: [
    { label: 'RFC 4192 on renumbering IPv6 networks in stages', url: 'https://www.rfc-editor.org/rfc/rfc4192.html' },
    { label: 'RFC 4862 on IPv6 address autoconfiguration and lifetimes', url: 'https://www.rfc-editor.org/rfc/rfc4862.html' },
  ],
});

export const resilienceLabs = [dhcpHotStandby, firewallStatefulFailover, ospfAreaSummary, ipv6PrefixRenumbering];
