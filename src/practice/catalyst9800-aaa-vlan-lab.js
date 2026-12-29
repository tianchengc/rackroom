import { check, control, diagnostic, lab, link, node, option } from './define.js';

const wlan = 'LAB-STAFF';
const accessPoint = 'ap-pilot';
const pilotTag = 'pilot-floor';
const pilotPolicy = 'pilot-client-policy';
const defaultVlan = 41;
const approvedVlan = 42;
const pilotApp = '192.0.2.80';
const staffApp = '192.0.2.81';
const gateways = { [defaultVlan]: '198.51.100.1', [approvedVlan]: '198.51.100.65' };
const pilot = {
  id: 'pilot', label: 'LAB-LAPTOP', user: 'lab-laptop', mac: '02a0.0000.0042',
  requestedVlan: approvedVlan, addresses: { [defaultVlan]: '198.51.100.21', [approvedVlan]: '198.51.100.82' },
};
const ordinary = {
  id: 'staff', label: 'STAFF-LAPTOP', user: 'staff-laptop', mac: '02a0.0000.0007',
  addresses: { [defaultVlan]: '198.51.100.22' },
};

const profileCommand = `show wireless profile policy detailed ${pilotPolicy}`;
const apTagCommand = `show ap name ${accessPoint} tag detail`;
const policyTagCommand = `show wireless tag policy detailed ${pilotTag}`;
const clientCommand = client => `show wireless client mac-address ${client.mac} detail`;
const overrideEnabled = state => state.override === 'enabled';
const configChange = event => event.controlId === 'override';
const lastConfigChange = history => history.findLastIndex(configChange);
const lastObservation = (history, id) => history.findLastIndex(event => event.diagnosticId === id);
const observed = (events, ...ids) => ids.every(id => lastObservation(events, id) >= 0);

function clientSession(client, history) {
  const associations = history.filter(event => event.diagnosticId === `${client.id}-join`);
  const joinedAt = lastObservation(history, `${client.id}-join`);
  const leaseAt = lastObservation(history, `${client.id}-lease`);
  const override = joinedAt >= 0 && overrideEnabled(history[joinedAt].state);
  const vlan = (override && client.requestedVlan) || defaultVlan;
  const address = joinedAt < 0 || leaseAt > joinedAt ? client.addresses[vlan] : undefined;
  return { joinedAt, leaseAt, vlan, address, sequence: associations.length };
}

function readClient(client, history) {
  const { vlan, address } = clientSession(client, history);
  return [
    `Client MAC Address : ${client.mac}`,
    `Client IPv4 Address : ${address ?? '0.0.0.0'}`,
    `Client Username : ${client.user}`,
    `AP Name: ${accessPoint}`,
    'Client State : Associated',
    `Policy Profile : ${pilotPolicy}`,
    `Wireless LAN Name: ${wlan.toLowerCase()}`,
    `VLAN : ${vlan}`,
    `Policy Manager State : ${address ? 'Run' : 'IP Learn'}`,
  ].join('\n');
}

function radiusResult(client, history) {
  const { sequence } = clientSession(client, history);
  const session = sequence ? `Association ${sequence}` : 'Existing association';
  return [
    `${client.label} · ${client.mac} · ${session}`,
    'Authentication protocol: EAP-TLS',
    'RADIUS response: Access-Accept',
    ...(client.requestedVlan ? [
      'Tunnel-Type (64): VLAN (13)',
      'Tunnel-Medium-Type (65): IEEE-802 (6)',
      `Tunnel-Private-Group-ID (81): "${client.requestedVlan}"`,
    ] : ['No VLAN tunnel attributes returned.']),
  ].join('\n');
}

function joinClient(client, history) {
  const { sequence } = clientSession(client, history);
  return `${client.label} started association ${sequence + 1} on ${wlan}. A full EAP-TLS exchange received Access-Accept. The previous lease was released.`;
}

function requestLease(client, history) {
  const session = clientSession(client, history);
  const context = session.sequence ? `Association ${session.sequence}` : 'Existing association';
  return `${context} · DHCP ACK · VLAN ${session.vlan}\n${client.addresses[session.vlan]}/26, gateway ${gateways[session.vlan]}`;
}

function probeApp(client, history) {
  const { address, vlan } = clientSession(client, history);
  if (!address) return 'No usable IP address for this association. Request a DHCP lease before testing an application.';
  const enrollment = `${address} → ${pilotApp}:443 · ${vlan === approvedVlan ? 'HTTPS 200 OK' : `The gateway blocks the application from VLAN ${vlan}.`}`;
  if (client.id === pilot.id) return enrollment;
  return `${address} → ${staffApp}:443 · HTTPS 200 OK\n${enrollment}`;
}

const reads = {
  [apTagCommand]: 'ap-tag',
  [policyTagCommand]: 'tag',
  [profileCommand]: 'profile',
  [clientCommand(pilot)]: 'pilot-detail',
  [clientCommand(ordinary)]: 'staff-detail',
};

function openController(hostname, api) {
  const suffix = { user: '>', exec: '#', config: '(config)#', policy: '(config-wireless-policy)#' };
  let mode = 'user';
  return {
    prompt: () => hostname + suffix[mode],
    interpret(command) {
      if (command === '?' || command === 'help') {
        if (mode === 'policy') return 'aaa-override\nno aaa-override\ndo <show command>\nend\nexit';
        if (mode === 'config') return `wireless profile policy ${pilotPolicy}\ndo <show command>\nend\nexit`;
        return [mode === 'user' ? 'enable' : 'configure terminal', ...Object.keys(reads)].join('\n');
      }
      if (command === 'enable' && mode === 'user') {
        mode = 'exec';
        return '';
      }
      if ((command === 'configure terminal' || command === 'conf t') && mode === 'exec') {
        mode = 'config';
        return 'Enter configuration commands, one per line.';
      }
      if (command === 'end' && (mode === 'config' || mode === 'policy')) {
        mode = 'exec';
        return '';
      }
      if (command === 'exit' && mode !== 'user') {
        mode = { exec: 'user', config: 'exec', policy: 'config' }[mode];
        return '';
      }
      if (mode === 'config' && command.startsWith('wireless profile policy ')) {
        if (command !== `wireless profile policy ${pilotPolicy}`) return '% Select the existing pilot-client-policy profile for this ticket.';
        mode = 'policy';
        return '';
      }
      if (mode === 'policy' && ['aaa-override', 'no aaa-override'].includes(command)) {
        return api.apply('override', command === 'aaa-override' ? 'enabled' : 'disabled').text;
      }
      const show = (mode === 'config' || mode === 'policy') && command.startsWith('do ') ? command.slice(3) : command;
      if ((mode === 'exec' || show !== command) && Object.hasOwn(reads, show)) return api.inspect(reads[show]);
      return '% Command unavailable in this mode. Type ? for available commands.';
    },
  };
}

function verifiedClient(client, vlan, history) {
  const session = clientSession(client, history);
  const radiusAt = lastObservation(history, `${client.id}-radius`);
  const detailsAt = lastObservation(history, `${client.id}-detail`);
  const applicationAt = lastObservation(history, `${client.id}-app`);
  return session.joinedAt > lastConfigChange(history) && session.leaseAt > session.joinedAt
    && session.vlan === vlan && session.address === client.addresses[vlan]
    && radiusAt > session.joinedAt && detailsAt > session.leaseAt && applicationAt > session.leaseAt;
}

export const catalyst9800AaaVlanLab = lab({
  id: 'catalyst9800-aaa-vlan', area: 'Catalyst 9800 wireless operations', level: 'Professional', kind: 'Incident', minutes: 15,
  title: 'Restore a wireless client’s ISE-assigned VLAN',
  summary: 'Trace a successful 802.1X exchange, enable AAA Override for the pilot WLAN policy, and verify two clients on different VLANs.',
  ticket: `LAB-LAPTOP connects to ${wlan} on AP-PILOT and receives a lease, but the lab enrollment service at ${pilotApp} is unreachable. ISE already authorizes this laptop for VLAN ${approvedVlan}. Restore the per-client VLAN assignment while STAFF-LAPTOP on the same WLAN keeps using default VLAN ${defaultVlan}.`,
  constraints: [
    `AP-PILOT uses the ${pilotTag} tag. That tag maps ${wlan} to ${pilotPolicy}. The centrally switched WLAN, ISE authorization rules, trunk VLANs, DHCP scopes, and the wired gateway are already configured.`,
    'Compare the AP’s tag and pilot policy profile with the current client detail and ISE Live Log result. Verify only the pilot profile’s AAA Override configuration. Leave its default VLAN as configured.',
    'For both test laptops, start a full 802.1X association, obtain a fresh DHCP lease, and then read client detail, the latest ISE result, and the service probe. An ordinary Access-Accept without VLAN attributes uses the policy’s default VLAN.',
  ],
  nodes: [
    node('pilot', pilot.label, `Managed test identity · ${pilot.mac} · ISE returns VLAN ${approvedVlan}`),
    node('staff', ordinary.label, `Ordinary identity · ${ordinary.mac} · No per-client VLAN specified`),
    node('ap', 'AP-PILOT', `Catalyst 9166I · Local mode · Policy tag ${pilotTag}`, 'cw9166i'),
    node('wlc', 'CAMPUS-WLC', 'Catalyst 9800-L · Central client switching and RADIUS policy enforcement', 'c9800-l-c-k9'),
    node('ise', 'ISE POLICY SERVICE', 'Cisco Secure Network Server 3715 · RADIUS Live Logs and authorization', 'sns-3715-k9'),
    node('campus', 'CAMPUS DISTRIBUTION', `Controller trunk and DHCP relay · VLANs ${defaultVlan} and ${approvedVlan}`, 'c9500-48y4c'),
    node('services', 'APPLICATION SERVICES', `Lab enrollment ${pilotApp}:443 · Staff status ${staffApp}:443`),
  ],
  links: [
    link('pilot', 'ap', `${wlan} · 802.1X`),
    link('staff', 'ap', `${wlan} · same AP and policy`),
    link('ap', 'wlc', 'CAPWAP management and centrally switched data'),
    link('wlc', 'ise', 'RADIUS authentication and authorization'),
    link('wlc', 'campus', `Controller trunk · VLANs ${defaultVlan} and ${approvedVlan}`),
    link('campus', 'services', 'Routed application access'),
  ],
  consoles: { wlc: { label: 'Catalyst 9800 IOS XE', hint: profileCommand, openSession: openController } },
  controls: [{...control('override', 'wlc', `AAA Override · ${pilotPolicy}`, 'disabled',
    option('disabled', 'Disabled'), option('enabled', 'Enabled')), consoleOnly: true}],
  diagnostics: [
    diagnostic('ap-tag', 'wlc', apTagCommand, () => [
      `AP Name : ${accessPoint}`, `Policy Tag Name : ${pilotTag}`, 'Site Tag Name : default-site-tag',
      'RF Tag Name : default-rf-tag',
    ].join('\n')),
    diagnostic('tag', 'wlc', policyTagCommand, () => [
      `Policy Tag Name : ${pilotTag}`, 'WLAN Profile Name               Policy Name',
      `${wlan.toLowerCase().padEnd(32)}${pilotPolicy}`,
    ].join('\n')),
    diagnostic('profile', 'wlc', profileCommand, state => [
      `Policy Profile Name : ${pilotPolicy}`, 'Status : ENABLED', 'Central Switching : ENABLED',
      `AAA Override : ${overrideEnabled(state) ? 'ENABLED' : 'DISABLED'}`, `VLAN : ${defaultVlan}`,
    ].join('\n')),
    ...[pilot, ordinary].flatMap(client => [
      diagnostic(`${client.id}-join`, client.id, 'Disconnect and start a full 802.1X association', (_state,history) => joinClient(client,history)),
      diagnostic(`${client.id}-lease`, client.id, 'Request a fresh DHCP lease', (_state,history) => requestLease(client,history)),
      diagnostic(`${client.id}-app`, client.id, client.id === pilot.id ? 'Open the lab enrollment service' : 'Check staff status and lab enrollment',
        (_state,history) => probeApp(client,history)),
      diagnostic(`${client.id}-detail`, 'wlc', clientCommand(client), (_state,history) => readClient(client,history)),
      diagnostic(`${client.id}-radius`, 'ise', `Read ${client.label} in RADIUS Live Logs`, (_state,history) => radiusResult(client,history)),
    ]),
  ],
  checks: [
    check('baseline', 'Match ISE’s authorization to the client’s current VLAN', (_state,history) => {
      const firstChange = history.findIndex(configChange);
      const before = firstChange < 0 ? history : history.slice(0, firstChange);
      if (!observed(before, 'ap-tag', 'tag', 'profile', 'pilot-detail', 'pilot-radius', 'pilot-app')) return false;
      const client = clientSession(pilot,before.slice(0,lastObservation(before,'pilot-detail')));
      const probe = clientSession(pilot,before.slice(0,lastObservation(before,'pilot-app')));
      return client.joinedAt === probe.joinedAt && client.vlan === defaultVlan && Boolean(client.address && probe.address);
    }, `ISE returned VLAN ${approvedVlan}, but the existing pilot profile used VLAN ${defaultVlan} and the enrollment request failed.`,
    'Before editing, read the AP tag, the tag’s mapped profile, the client detail and ISE result, and try the enrollment service.'),
    check('policy', 'Enable AAA Override on the pilot policy profile', (state,history) =>
      overrideEnabled(state) && lastObservation(history, 'profile') > lastConfigChange(history),
    `AAA Override is enabled for ${pilotPolicy}. Its default remains VLAN ${defaultVlan}.`,
    'Use the WLC console to enable AAA Override in the pilot policy profile and reread it.'),
    check('pilot', 'Verify the pilot’s fresh authorization, lease, and application access', (state,history) =>
      overrideEnabled(state) && verifiedClient(pilot,approvedVlan,history),
    `LAB-LAPTOP completed a new 802.1X session, got a VLAN ${approvedVlan} lease, and reached lab enrollment.`,
    'After the profile change, reconnect LAB-LAPTOP, request a lease, and refresh its controller details, ISE result, and enrollment probe.'),
    check('default', 'Verify an ordinary client stays on the default VLAN', (state,history) =>
      overrideEnabled(state) && verifiedClient(ordinary,defaultVlan,history),
    `STAFF-LAPTOP received no VLAN override, used VLAN ${defaultVlan}, and reached staff status. Lab enrollment stayed restricted.`,
    'Reconnect STAFF-LAPTOP and get a new lease. Read its controller details, ISE result, and both service probes.'),
  ],
  resources: [
    {label: 'Cisco Catalyst 9800 and ISE dynamic VLAN assignment', url: 'https://www.cisco.com/c/en/us/support/docs/wireless-mobility/wlan-security/217043-configure-dynamic-vlan-assignment-with-c.html'},
    {label: 'Cisco Catalyst 9800 wireless policy profile AAA Override CLI', url: 'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/config-guide/newconfigmodel/b_catalyst-9800-configuration-model/m_configuring-policy-profile-features.html'},
    {label: 'Cisco Catalyst 9800 802.1X WLAN profiles and tag verification', url: 'https://www.cisco.com/c/en/us/support/docs/wireless/catalyst-9800-series-wireless-controllers/213919-configure-802-1x-authentication-on-catal.html'},
    {label: 'Cisco Catalyst 9800 wireless client details for VLAN and authorization', url: 'https://www.cisco.com/c/en/us/support/docs/wireless/catalyst-9800-series-wireless-controllers/221941-configure-troubleshoot-downloadable-ac.html'},
  ],
});
