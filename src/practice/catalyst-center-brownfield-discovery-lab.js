import { check, control, diagnostic, healthyIf, lab, link, node, option, patchCable, upIf } from './define.js';

const managementIp = '192.0.2.24';
const managementGateway = '192.0.2.1';
const neighborIp = '192.0.2.25';
const serial = 'LABEAST930024';
const snmpUser = 'east-collection';
const oobUp = state => state.oobLead === 'management';
const matchesDiscovery = state => oobUp(state) && state.target === 'single' && state.snmpProfile === 'east' && state.newDevicesOnly === 'off';
const initial = { oobLead: 'bench', target: 'range', snmpProfile: 'retired', newDevicesOnly: 'on', run: 'draft' };
const discoveryInputs = ['oobLead', 'target', 'snmpProfile', 'newDevicesOnly'];
const guide = 'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/3-1-x/user_guide/b_cisco_catalyst_center_user_guide_3_1_x/';

function discoveryHistory(history) {
  const jobState = { ...initial };
  let inventory = 'partial';
  let latest = { index: -1, number: 0, result: 'partial' };
  for (const [index, event] of history.entries()) {
    if (!event.controlId) continue;
    jobState[event.controlId] = event.value;
    if (event.controlId !== 'run' || event.value !== 'start') continue;
    let result = 'managed';
    if (!oobUp(jobState)) result = 'unreachable';
    else if (jobState.newDevicesOnly === 'on') result = 'skipped';
    else if (jobState.snmpProfile !== 'east') result = 'partial';
    if (result === 'partial' || result === 'managed') inventory = result;
    latest = { index, number: latest.number + 1, result };
  }
  return { inventory, latest };
}

function latestInputs(history) {
  return history.findLastIndex(event => discoveryInputs.includes(event.controlId));
}

function hasReadings(history, ...ids) {
  return ids.every(id => history.some(event => event.diagnosticId === id));
}

function transportProbe(state) {
  if (!oobUp(state)) return 'Catalyst Center receives no ICMP reply from ' + managementIp + '. SSH and SNMP cannot be verified over this isolated management path.';
  const credential = state.snmpProfile === 'east' ? 'SNMPv3 authPriv polling succeeded as ' + snmpUser + '.' :
    'SNMPv3 authentication failed. The Discovery job uses the retired West profile. Compare it with the switch’s configured SNMPv3 user.';
  return 'ICMP from the Catalyst Center enterprise network replies at ' + managementIp + '. SSH authenticates and reaches privileged EXEC. ' + credential;
}

function jobResult(_state, history) {
  const { latest } = discoveryHistory(history);
  const details = {
    unreachable: 'No ICMP reply for ' + managementIp + '. IP Address/Range discovery made no new inventory collection.',
    skipped: 'The target already exists in inventory. Discover new devices only was on, so its collection was skipped.',
    partial: 'ICMP and SSH passed. Inventory collection is partial with SNMP Authentication Failure.',
    managed: 'ICMP, SSH and SNMPv3 passed. Inventory collection finished for ' + managementIp + '.',
  };
  const job = latest.number ? 'Discovery attempt ' + latest.number + ' · ' : 'Last discovery from before the cabinet work · ';
  return job + details[latest.result];
}

function inventory(state, history) {
  const { inventory: result } = discoveryHistory(history);
  const identity = 'EAST-ACCESS · C9300-48P · ' + serial + ' · management IP ' + managementIp;
  const reachability = oobUp(state) ? 'Latest management probe: Reachable.' : 'Latest management probe: Unreachable.';
  const collection = result === 'managed' ? 'Last inventory collection was complete. Manageability: Managed.' :
    'Last inventory collection was partial. Manageability: Managed with an SNMP authentication error.';
  return [identity, reachability, collection, 'Site assignment: Unassigned.'].join('\n');
}

const consoleReads = {
  'show interfaces gigabitethernet0/0': 'management-interface',
  'show interfaces gi0/0': 'management-interface',
  ['ping vrf mgmt-vrf ' + managementGateway]: 'oob-gateway',
  'show snmp user': 'switch-snmp',
  'show inventory': 'switch-inventory',
};

export const catalystCenterBrownfieldDiscoveryLab = lab({
  id: 'catalyst-center-brownfield-discovery', area: 'Brownfield campus operations', level: 'Professional', kind: 'Incident', minutes: 11,
  title: 'Recover Catalyst Center discovery for a live campus switch',
  summary: 'Restore an isolated management attachment, select the approved SNMPv3 profile, and refresh one existing inventory record while users stay online.',
  ticket: 'EAST-ACCESS has forwarded user traffic for months. Its first Catalyst Center discovery collected only part of its inventory, and cabinet work has since moved its management lead. Restore the approved management path, identify the original credential mismatch, and refresh just this switch in inventory.',
  constraints: [
    'EAST-ACCESS is a running C9300-48P, serial ' + serial + '. The authorized Discovery target is ' + managementIp + ' only. Keep the neighboring switch and the campus data interfaces outside the change.',
    'The switch already has an authorized privileged SSH account and an SNMPv3 authPriv user. Edit only the Discovery job’s credential selection. Device Controllability is disabled. Skip site assignment for this ticket.',
    'Gi0/0 stays in Mgmt-vrf. Move the management jumper at the patch field only. Check fresh Catalyst Center reachability, the East user service, and the existing neighboring switch after re-discovery.',
  ],
  nodes: [
    node('switch', 'EAST-ACCESS', 'Existing Catalyst 9300 forwarding user VLAN 120 · separate Mgmt-vrf', 'c9300-48p'),
    node('panel', 'EAST OOB PATCH FIELD', 'Management jumper from rear Gi0/0 · bench and approved OOB jacks'),
    node('discovery', 'CATALYST CENTER DISCOVERY', 'Tools > Discovery and Provision > Inventory · Release 3.1.x', 'catalyst-center-device-discovery'),
    node('desk', 'EAST PILOT DESK', 'Standing data VLAN 120 and existing internal application'),
    node('peer', 'EAST-NEIGHBOR', 'Already-managed switch · separate OOB and user connections', 'c9300l-24p-4g'),
    node('application', 'CAMPUS APPLICATION', 'Existing HTTPS service reached through the campus distribution'),
  ],
  links: [
    { ...link('switch', 'panel', 'Gi0/0 · dedicated copper management lead', upIf(state => Boolean(state.oobLead))), connected: state => state.oobLead !== null },
    link('panel', 'discovery', 'OOB path to the Catalyst Center enterprise network', upIf(oobUp)),
    link('switch', 'discovery', 'Approved SSH and SNMPv3 collection', healthyIf(state => oobUp(state) && state.snmpProfile === 'east')),
    link('desk', 'switch', 'Existing Ethernet access in VLAN 120'),
    link('switch', 'application', 'Existing production uplink via distribution'),
    link('discovery', 'peer', neighborIp + ' · previously managed on independent OOB port'),
    link('peer', 'application', 'Neighboring building service'),
  ],
  consoles: { switch: {
    label: 'Read-only local IOS XE', readOnly: true, hint: 'show snmp user', help: Object.keys(consoleReads).join('\n'),
    execute: (command, _mode, api) => Object.hasOwn(consoleReads, command)
      ? api.inspect(consoleReads[command]) : '% Use ? for the available read-only commands.',
  } },
  controls: [
    patchCable('oobLead', 'panel', 'EAST-ACCESS management jumper · move the patch-field end', initial.oobLead, 'copper',
      option('bench', 'BENCH-24 · isolated powered test jack'), option('management', 'OOB-F24 · assigned management network')),
    control('target', 'discovery', 'Tools > Discovery · IP Address/Range', initial.target,
      option('range', '192.0.2.20–192.0.2.29 · closet range'), option('single', managementIp + ' only · East change scope')),
    control('snmpProfile', 'discovery', 'Provide Credentials · SNMPv3 profile', initial.snmpProfile,
      option('retired', 'WEST-POLL-OLD · retired profile'), option('east', 'EAST-POLL-AUTHPRIV · ' + snmpUser)),
    control('newDevicesOnly', 'discovery', 'Schedule Job · Discover new devices only', initial.newDevicesOnly,
      option('on', 'On · skip existing inventory entries'), option('off', 'Off · refresh the single selected device')),
    { ...control('run', 'discovery', 'Discovery job', initial.run,
      option('draft', 'Prepare or edit a discovery'), option('start', 'Start Discovery / Re-discover')),
    blockReason: (state, value) => value === 'start' && state.target !== 'single' ?
      'The proposed range includes ' + neighborIp + '. Limit the job to the authorized management IP ' + managementIp + '.' : undefined },
  ],
  diagnostics: [
    diagnostic('patch-trace', 'panel', 'Trace the management jumper and identify the upstream network', state => {
      if (state.oobLead === 'bench') return 'Rear Gi0/0 has Ethernet carrier through BENCH-24. That isolated test network has no path to the management gateway.';
      if (oobUp(state)) return 'Rear Gi0/0 has Ethernet carrier through OOB-F24, the approved port on the management VLAN.';
      return 'The switch end stays on rear Gi0/0. The patch-field end is unplugged.';
    }),
    diagnostic('management-interface', 'switch', 'Read Gi0/0 carrier and management IP', state => [
      'GigabitEthernet0/0 is ' + (state.oobLead ? 'up, line protocol is up' : 'down, line protocol is down'),
      '  Internet address is ' + managementIp + '/24', '  VRF: Mgmt-vrf',
    ].join('\n')),
    diagnostic('oob-gateway', 'switch', 'Ping the management gateway from Mgmt-vrf', state => oobUp(state)
      ? 'Five replies from ' + managementGateway + ' in Mgmt-vrf.' : 'No replies from ' + managementGateway + ' in Mgmt-vrf.'),
    diagnostic('switch-snmp', 'switch', 'Read the configured SNMPv3 user and security settings', () => [
      'User name: ' + snmpUser, 'Authentication Protocol: SHA', 'Privacy Protocol: AES128',
      'Group-name: CATALYST-CENTER-RO', 'Approved inventory profile: EAST-POLL-AUTHPRIV.',
    ].join('\n')),
    diagnostic('switch-inventory', 'switch', 'Confirm switch model and serial from the local console', () =>
      'EAST-ACCESS · PID C9300-48P · SN ' + serial),
    diagnostic('transport-probe', 'discovery', 'Test ICMP, SSH and SNMPv3 from Catalyst Center', transportProbe),
    diagnostic('job-review', 'discovery', 'Review the Discovery summary before starting', state => [
      state.target === 'single' ? 'IP Address/Range: ' + managementIp + ' only.' : 'Range: 192.0.2.20–192.0.2.29 includes the existing neighbor and exceeds this approval.',
      'CLI: EAST-SSH (SSH, privileged EXEC). SNMPv3: ' + (state.snmpProfile === 'east' ? 'EAST-POLL-AUTHPRIV.' : 'WEST-POLL-OLD.'),
      'Discover new devices only: ' + state.newDevicesOnly + '. Device Controllability disabled. Site assignment skipped.',
    ].join('\n')),
    diagnostic('job-results', 'discovery', 'Read the latest Discovery result and credential details', jobResult),
    diagnostic('inventory', 'discovery', 'Open Provision > Inventory and check the East switch record', inventory),
    diagnostic('desk-probe', 'desk', 'Open a fresh application request from the live East desk', () =>
      'EAST PILOT DESK stays on VLAN 120 through EAST-ACCESS. A fresh request over the existing uplink returns HTTPS 200.'),
    diagnostic('neighbor-probe', 'peer', 'Verify an independent neighbor poll and user transaction', () =>
      'EAST-NEIGHBOR at ' + neighborIp + ' still responds to its own management poll and a fresh user request. Its saved profile and inventory record were outside the Discovery scope.'),
  ],
  checks: [
    check('management-path', 'Verify management separately from user traffic', (state, history) => {
      const afterPatch = history.slice(history.findLastIndex(event => event.controlId === 'oobLead') + 1);
      return oobUp(state) && hasReadings(afterPatch, 'patch-trace', 'oob-gateway', 'transport-probe');
    }, 'Gi0/0 reaches its gateway and Catalyst Center across the assigned OOB jack.',
    'Patch OOB-F24, trace the jumper, ping the Mgmt-vrf gateway, and repeat the controller transport test.'),
    check('scoped-collection', 'Run a reviewed single-device discovery and verify inventory', (state, history) => {
      const { latest } = discoveryHistory(history);
      const review = history.slice(latestInputs(history) + 1, latest.index);
      return matchesDiscovery(state) && latest.result === 'managed' && latest.index > latestInputs(history) &&
        hasReadings(history.slice(0, latest.index), 'switch-snmp', 'switch-inventory') && hasReadings(review, 'job-review') &&
        hasReadings(history.slice(latest.index + 1), 'job-results', 'inventory');
    }, 'The scoped re-discovery refreshed the existing row with a complete collection. The management IP and serial match EAST-ACCESS.',
    'Verify the saved SNMPv3 user and local switch serial. Select the matching profile and one management IP, allow updates to the existing row, and review the job before running it. Then read its result and inventory.'),
    check('reference-service', 'Verify live East forwarding and the independent neighbor', (state, history) => {
      const { latest } = discoveryHistory(history);
      return matchesDiscovery(state) && latest.result === 'managed' && latest.index > latestInputs(history) &&
        hasReadings(history.slice(latest.index + 1), 'desk-probe', 'neighbor-probe');
    }, 'The original East access link still carries application traffic, and the independent neighbor responds to a new poll and user request.',
    'Once the corrected discovery finishes, run a fresh East desk test and then the independent neighbor test.'),
  ],
  resources: [
    { label: 'Cisco Catalyst Center 3.1.x Discovery settings, credentials and re-discovery', url: guide + 'b_cisco_catalyst_center_ug_3_1_x_chapter_010.html' },
    { label: 'Cisco Catalyst Center inventory reachability and manageability states', url: guide + 'b_cisco_catalyst_center_ug_3_1_x_chapter_011.html' },
    { label: 'Cisco Catalyst Center inventory troubleshooting for SNMP authentication', url: 'https://www.cisco.com/c/en/us/support/docs/cloud-systems-management/dna-center/220619-examine-the-dna-center-inventory-service.html' },
    { label: 'Cisco Catalyst Center Device Controllability settings', url: 'https://developer.cisco.com/docs/catalyst-center/3-1-6/get-device-controllability-settings/' },
    { label: 'Cisco Catalyst 9300 dedicated Ethernet management port', url: 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/hardware/install/b_c9300_hig/Product-overview.html' },
  ],
});
