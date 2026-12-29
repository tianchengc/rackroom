import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const guide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-15/configuration_guide/ip/b_1715_ip_9300_cg/';
const relayCommand = 'ipv6 dhcp relay destination ';
const approvedServer = '2001:db8:53::53';
const retiredServer = '2001:db8:53::54';
const resolver = '2001:db8:53::10';
const prefix = '2001:db8:120::/64';
const gateway = 'fe80::1';
const relayLink = '2001:db8:120::1';
const application = '2001:db8:200::80';
const suffix = 'research.example';

const optionsWork = state => state.other && !state.managed && state.approvedRelay;
const approved = state => optionsWork(state) && !state.retiredRelay;
const destinations = state => [
  ...(state.retiredRelay ? [retiredServer] : []), ...(state.approvedRelay ? [approvedServer] : []),
];

const reads = {
  'show running-config interface vlan120': 'relay-config',
  'show ipv6 interface vlan120': 'ra-status',
  'show ipv6 dhcp interface vlan120': 'relay-status',
};

const writes = {
  'ipv6 nd other-config-flag': ['other', true],
  'no ipv6 nd other-config-flag': ['other', false],
  'ipv6 nd managed-config-flag': ['managed', true],
  'no ipv6 nd managed-config-flag': ['managed', false],
  [relayCommand + retiredServer]: ['retiredRelay', true],
  ['no ' + relayCommand + retiredServer]: ['retiredRelay', false],
  [relayCommand + approvedServer]: ['approvedRelay', true],
  ['no ' + relayCommand + approvedServer]: ['approvedRelay', false],
};

function execute(command, mode, api) {
  const read = reads[command.replace(/\bvlan\s+120\b/g, 'vlan120')];
  if (read && ['user', 'privileged'].includes(mode)) return api.inspect(read);
  if (mode === 'interface' && Object.hasOwn(writes, command)) {
    const [setting, value] = writes[command];
    return api.apply(setting, value).text;
  }
  return '% Command outside the approved Vlan120 relay and RA flag change. Type ? for help.';
}

function fresh(history) {
  return history.slice(history.findLastIndex(event => event.controlId) + 1);
}

function afterReconnect(history) {
  const evidence = fresh(history);
  const at = evidence.findLastIndex(event => event.diagnosticId === 'reconnect');
  return at >= 0 ? evidence.slice(at + 1) : null;
}

function hasReadings(history, ...ids) {
  return ids.every(id => history.some(event => event.diagnosticId === id));
}

function raStatus(state) {
  return [
    'Vlan120 is up, line protocol is up',
    '  IPv6 is enabled, link-local address is ' + gateway.toUpperCase(),
    '  Global unicast address: ' + relayLink.toUpperCase() + ', subnet is ' + prefix.toUpperCase(),
    '  ND router advertisements use a router lifetime of 1800 seconds',
    '  Hosts use stateless autoconfig for addresses.',
    ...(state.managed ? ['  Hosts use DHCP to obtain routable addresses.'] : []),
    ...(state.other ? ['  Hosts use DHCP to obtain other configuration.'] : []),
  ].join('\n');
}

function runningConfig(state) {
  return [
    'interface Vlan120',
    ' description RESEARCH-WIRED',
    ' ipv6 address ' + gateway.toUpperCase() + ' link-local',
    ' ipv6 address ' + relayLink.toUpperCase() + '/64',
    ...(state.managed ? [' ipv6 nd managed-config-flag'] : []),
    ...(state.other ? [' ipv6 nd other-config-flag'] : []),
    ...destinations(state).map(address => ' ' + relayCommand + address.toUpperCase()),
  ].join('\n');
}

function captureOptions(state, history) {
  if (!afterReconnect(history)) return 'Reinitialize the test client to capture a new exchange after the last configuration change.';
  if (state.managed) return 'This client sends Solicit requesting a managed address after seeing M=1. The options-only service is staged for Information-request, and no approved stateless Reply was captured.';
  if (!state.other) return 'The router advertisement arrived with M=0 and O=0. This client sent no DHCPv6 Information-request.';
  const request = 'Client → ff02::1:2, UDP 546 to 547: Information-request for DNS server and search list. ';
  if (!destinations(state).length) return request + 'The switch has no relay destination, so it sends no Relay-forward to a server.';
  const forwarded = 'Relay-forward link-address ' + relayLink + ' sent to ' + destinations(state).join(' and ') + '. ';
  if (!state.approvedRelay) return request + forwarded + 'The retired endpoint returned no Relay-reply.';
  return request + forwarded + 'The approved server returns Relay-reply. The client receives Reply with DNS server (23) ' + resolver +
    ' and search list (24) ' + suffix + '. The exchange contains no address assignment (IA_NA).';
}

function nameProbe(state, history) {
  const evidence = afterReconnect(history);
  if (!evidence || !hasReadings(evidence, 'options-capture')) return 'Reinitialize the client and capture its DHCPv6 exchange before testing the name.';
  if (!optionsWork(state)) return 'The pilot client has no approved IPv6 DNS settings. The name-based request fails before HTTPS. The literal IPv6 path is still available.';
  return 'The client expands portal to portal.' + suffix + ' and queries ' + resolver + '. The AAAA answer is ' + application +
    '. A fresh HTTPS request to the resolved name returns HTTP 200.';
}

function observedFailure(history) {
  return history.some((event, index) => {
    if (event.diagnosticId !== 'name-probe' || !event.state || event.state.managed || optionsWork(event.state)) return false;
    const evidence = afterReconnect(history.slice(0, index));
    return evidence && hasReadings(evidence, 'literal-probe', 'options-capture');
  });
}

export const ipv6StatelessDhcpRelayLab = lab({
  id: 'ipv6-stateless-dhcp-relay', area: 'Enterprise IPv6 operations', level: 'Associate', kind: 'Incident', minutes: 10,
  title: 'Restore DNS options on a stateless DHCPv6 relay',
  summary: 'Prove IPv6 routing works, then correct the router advertisement flag and the DHCPv6 relay that deliver DNS settings.',
  ticket: 'New Research workstations on VLAN 120 have global IPv6 addresses and can reach the portal’s IPv6 address, but cannot open the portal by name. Find where their DNS settings are being lost. Keep SLAAC and the IPv6 default router in service, and verify that the adjacent IPv4 desk still works.',
  constraints: [
    'Vlan120 on the Catalyst 9300, running IOS XE 17.15.x, advertises ' + prefix + ' with autonomous addressing and default router ' + gateway + '. The pilot client learns DNS only through stateless DHCPv6 and follows the RA flags.',
    'The approved options server is ' + approvedServer + '. Remove the retired relay destination ' + retiredServer + ' and preserve the normal IPv6 route to the server network.',
    'Keep the managed-address flag clear and set the other-configuration flag. The server supplies DNS and a search suffix. SLAAC supplies the address and the router advertisement supplies the default router.',
  ],
  nodes: [
    node('client', 'RESEARCH PILOT CLIENT', 'VLAN 120 · reinitialize IPv6 and verify DNS and application reachability'),
    node('switch', 'RESEARCH CATALYST 9300', 'C9300-48P · Vlan120 router advertisement and DHCPv6 relay', 'c9300-48p'),
    node('options', 'DHCPV6 OPTIONS SERVER', approvedServer + ' · DNS and search list for Research clients', 'iosxe-stateless-dhcpv6'),
    node('portal', 'RESEARCH PORTAL', 'IPv6 HTTPS endpoint at ' + application),
    node('reference', 'OPERATIONS DESK', 'Independent IPv4 transaction on its existing VLAN 130'),
  ],
  links: [
    link('client', 'switch', 'Vlan120 · IPv6 router advertisements and SLAAC'),
    link('switch', 'options', 'DHCPv6 Relay-forward and Relay-reply', healthyIf(optionsWork)),
    link('switch', 'portal', 'Established routed IPv6 path'),
    link('reference', 'switch', 'Vlan130 · existing IPv4 access and default gateway'),
  ],
  consoles: { switch: {
    label: 'IOS XE', hint: 'show running-config interface vlan 120',
    help: 'show running-config interface vlan 120\nshow ipv6 interface vlan 120\nshow ipv6 dhcp interface vlan 120',
    configurationInterface: ['vlan120'], configHelp: 'interface vlan 120',
    interfaceHelp: 'ipv6 nd other-config-flag\nno ipv6 nd managed-config-flag\nno ' + relayCommand + retiredServer + '\n' + relayCommand + approvedServer,
    execute,
  } },
  controls: [
    { ...control('other', 'switch', 'RA other-configuration flag', false, option(false, 'Clear'), option(true, 'Set')), consoleOnly: true },
    { ...control('managed', 'switch', 'RA managed-address flag', false, option(false, 'Clear'), option(true, 'Set')), consoleOnly: true },
    { ...control('retiredRelay', 'switch', 'Retired IPv6 relay destination', true, option(true, 'Present'), option(false, 'Removed')), consoleOnly: true },
    { ...control('approvedRelay', 'switch', 'Approved IPv6 relay destination', false, option(false, 'Missing'), option(true, 'Present')), consoleOnly: true },
  ],
  diagnostics: [
    diagnostic('relay-config', 'switch', 'Read the Vlan120 running configuration', runningConfig),
    diagnostic('ra-status', 'switch', 'Read current IPv6 interface and advertisement settings', raStatus),
    diagnostic('relay-status', 'switch', 'Read the current DHCPv6 relay destinations', state => destinations(state).length
      ? 'Vlan120 is in relay mode\n  Relay destinations:\n    ' + destinations(state).map(address => address.toUpperCase()).join('\n    ')
      : 'Vlan120 has no configured DHCPv6 relay destinations.'),
    diagnostic('server-plan', 'options', 'Review the approved stateless options policy', () =>
      'The active server ' + approvedServer + ' has an options-only policy for link-address ' + relayLink + ' on ' + prefix + '. It returns resolver ' + resolver +
      ' and search suffix ' + suffix + '. The retired address ' + retiredServer + ' has no DHCPv6 listener.'),
    diagnostic('reconnect', 'client', 'Reinitialize IPv6 and request a fresh router advertisement', state =>
      'Router advertisement from ' + gateway + ': A=1, M=' + Number(state.managed) + ', O=' + Number(state.other) +
      ', router lifetime 1800 seconds. The client configures 2001:db8:120::24/64 with SLAAC and installs ::/0 via ' + gateway + '. The test clears cached DNS settings.'),
    diagnostic('literal-probe', 'client', 'Ping the portal’s literal IPv6 address', (_state, history) => afterReconnect(history)
      ? 'ICMPv6 replies arrive from ' + application + ' through the existing default router ' + gateway + '. This check does not require a DNS lookup.'
      : 'Reinitialize IPv6 before checking the current default route and literal-address path.'),
    diagnostic('options-capture', 'client', 'Read DHCPv6 request and reply evidence', captureOptions),
    diagnostic('name-probe', 'client', 'Resolve the short portal name and open a fresh IPv6 HTTPS connection', nameProbe),
    diagnostic('ipv4-reference', 'reference', 'Open a fresh IPv4-only operations application request', () =>
      'The Operations workstation retains its IPv4 lease on VLAN 130. A new IPv4 HTTPS request returns HTTP 200 through the existing gateway.'),
  ],
  checks: [
    check('baseline', 'Distinguish missing DNS options from broken IPv6 routing', (_state, history) =>
      hasReadings(history, 'server-plan') && observedFailure(history),
    'The test client learned an IPv6 address and default router and reached the literal address, but DNS settings were absent.',
    'Review the options policy. Before the final correction, reinitialize the client, ping the literal address, inspect DHCPv6 and test the portal name.'),
    check('relay-scope', 'Verify the stateless RA flags and the one approved relay destination', (state, history) =>
      approved(state) && hasReadings(fresh(history), 'ra-status', 'relay-status'),
    'Vlan120 advertises O=1 and M=0 and forwards DHCPv6 only to the approved options server.',
    'Set the other-configuration flag, leave the managed-address flag clear, and replace the retired destination. Reread the interface and relay state.'),
    check('service', 'Verify a fresh stateless reply, IPv6 portal access and the IPv4 reference', (state, history) => {
      if (!approved(state)) return false;
      const evidence = afterReconnect(history);
      if (!evidence || !hasReadings(evidence, 'literal-probe')) return false;
      const captured = evidence.findIndex(event => event.diagnosticId === 'options-capture');
      return captured >= 0 && hasReadings(evidence.slice(captured + 1), 'name-probe') && hasReadings(fresh(history), 'ipv4-reference');
    }, 'SLAAC and the RA default router still work, the stateless reply supplies DNS and the search list, and both application checks pass.',
    'Reinitialize the pilot client, repeat the literal IPv6 probe, capture the stateless reply, test the portal name and run the IPv4 reference.'),
  ],
  resources: [
    { label: 'Cisco Catalyst 9300 IOS XE 17.15 IPv6 client learning and stateless DHCPv6', url: guide + 'configuring_ipv6_client_ip_address_learning.html' },
    { label: 'Cisco Catalyst 9300 IOS XE DHCPv6 relay source and link-address', url: guide + 'dhcpv6_relay_source_configuration.html' },
    { label: 'Cisco Catalyst 9300 IOS XE DHCPv6 relay and verification commands', url: 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-15/command_reference/b_1715_9300_cr/ip_addressing_services_commands.html' },
    { label: 'IETF DHCPv6 Information-request and Reply', url: 'https://datatracker.ietf.org/doc/html/rfc9915' },
    { label: 'IETF DHCPv6 DNS server and domain search options', url: 'https://datatracker.ietf.org/doc/html/rfc3646' },
  ],
});
