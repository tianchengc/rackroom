import { check, control, diagnostic, lab, link, node, option as o, patchCable } from './define.js';

const backupVsan = '10';
const analyticsVsan = '20';
const quarantineVsan = '90';
const vsanLists = {
  backup: [backupVsan],
  analytics: [analyticsVsan],
  approved: [backupVsan, analyticsVsan],
  all: [backupVsan, analyticsVsan, quarantineVsan],
};
const trunkOptions = [
  o('backup', 'VSAN 10 only'),
  o('analytics', 'VSAN 20 only'),
  o('approved', 'VSANs 10 and 20'),
  o('all', 'All active VSANs'),
];

function operationalVsans(state) {
  if (state.islLead !== 'trunk') return [];
  return vsanLists[state.eastVsans].filter(vsan => vsanLists[state.westVsans].includes(vsan));
}

function trunkStatus(state) {
  const active = operationalVsans(state);
  return active.includes(backupVsan) && active.includes(analyticsVsan) && !active.includes(quarantineVsan)
    ? 'up' : 'degraded';
}

const sanVsanTrunk = lab({
  id: 'san-vsan-trunk',
  area: 'Data center',
  title: 'Bring up a Fibre Channel trunk with two approved VSANs',
  level: 'Professional',
  kind: 'Change',
  minutes: 11,
  summary: 'Patch the new inter-switch link, compare the two allow lists, and verify backup and analytics traffic independently.',
  ticket: 'Commission the new Fibre Channel inter-switch link between MDS-E and MDS-W. Carry backup VSAN 10 and analytics VSAN 20 over the single optical link. Keep quarantine VSAN 90 local to each switch.',
  constraints: [
    'Use the prepared E port on MDS-W for the new fiber. Both approved ports have trunking enabled.',
    'VSANs 10, 20, and 90 are configured and active on both switches. The endpoint logins and approved zones are already in place.',
    'Record explicit allow lists at both ends so a later change on one switch cannot admit quarantine traffic.',
  ],
  nodes: [
    node('east', 'MDS-E', 'East switch and initiator fabric', 'mds9300'),
    node('west', 'MDS-W', 'West switch and target fabric', 'mds9100'),
    node('frame', 'PATCH-FRAME', 'Parking adapter for the new fiber'),
    node('hosts', 'STORAGE-HOSTS', 'Backup and analytics initiators'),
    node('targets', 'ARRAY', 'Backup and analytics Fibre Channel targets'),
  ],
  links: [
    link('hosts', 'east', 'Initiator F ports'),
    { ...link('east', 'frame', 'New ISL fiber parked', () => 'down'), connected: state => state.islLead === 'parked' },
    { ...link('east', 'west', 'Fiber on a host F port', () => 'down'), connected: state => state.islLead === 'host' },
    { ...link('east', 'west', 'Fibre Channel TE trunk', trunkStatus),
      connected: state => state.islLead === 'trunk' },
    link('west', 'targets', 'Storage F ports'),
  ],
  controls: [
    control('eastVsans', 'east', 'Local trunk allow list on fc1/24', 'approved', ...trunkOptions),
    patchCable('islLead', 'west', 'Fiber from MDS-E fc1/24', 'parked', 'fiber',
      o('parked', 'Patch-frame parking adapter'), o('host', 'MDS-W fc1/20 host F port'),
      o('trunk', 'MDS-W fc1/24 trunking E port')),
    control('westVsans', 'west', 'Local trunk allow list on fc1/24', 'backup', ...trunkOptions),
  ],
  diagnostics: [
    diagnostic('east-trunk', 'east', 'Read MDS-E trunk state', state =>
      'Local allowed VSANs: ' + vsanLists[state.eastVsans].join(', ') + '.\n' +
      'Operational VSANs: ' + (operationalVsans(state).join(', ') || 'none') + '.'),
    diagnostic('west-trunk', 'west', 'Read MDS-W trunk state', state => {
      if (state.islLead === 'host') return 'fc1/20 is a host-facing F port. The inter-switch link has not formed on fc1/24.';
      if (state.islLead !== 'trunk') return 'fc1/24 has no carrier. Trace the fiber from MDS-E.';
      return 'fc1/24 is configured for trunking. Local allowed VSANs: ' + vsanLists[state.westVsans].join(', ') +
        '.\nOperational VSANs: ' + (operationalVsans(state).join(', ') || 'none') + '.';
    }),
  ],
  checks: [
    check('backup-io', 'Verify backup I/O through VSAN 10', state => operationalVsans(state).includes(backupVsan),
      'The backup host reaches its remote target through VSAN 10.',
      'Connect the prepared E port and admit VSAN 10 at both ends.'),
    check('analytics-io', 'Verify analytics I/O through VSAN 20', state => operationalVsans(state).includes(analyticsVsan),
      'The analytics host reaches its remote target through VSAN 20.',
      'Compare local and operational VSANs and admit VSAN 20 at both ends.'),
    check('quarantine', 'Verify both ends explicitly exclude quarantine VSAN 90',
      state => state.islLead === 'trunk' && state.eastVsans === 'approved' && state.westVsans === 'approved',
      'The trunk carries the two approved VSANs. Neither end allows quarantine VSAN 90.',
      'Configure both allow lists to contain only VSANs 10 and 20.'),
  ],
  resources: [
    { label: 'Cisco MDS 9.x trunking and operational VSAN lists', url: 'https://www.cisco.com/c/en/us/td/docs/dcn/mds9000/sw/9x/configuration/interfaces/cisco-mds-9000-nx-os-interfaces-configuration-guide-9x/configuring_trunking.html' },
  ],
});

const virtualWwpn = '21:00:00:00:00:00:11:80';
const guestLoggedIn = state => state.npiv === 'enabled';
const guestSeesTarget = state => guestLoggedIn(state) && state.zoning !== 'physical';
const guestIo = state => guestSeesTarget(state) && state.lunMask !== 'none';

const sanGuestLogin = lab({
  id: 'san-npiv-guest-login',
  area: 'Data center',
  title: 'Onboard a virtual Fibre Channel initiator',
  level: 'Professional',
  kind: 'Change',
  minutes: 12,
  summary: 'Separate the host HBA login, the guest port identity, and the array’s LUN presentation.',
  ticket: 'Give VM-DB access to its assigned LUN over the approved Fibre Channel fabric. The physical HBA already has a fabric login, but the guest’s virtual port does not. Confirm the guest logs in under its own world wide port name (WWPN), then grant access to only its assigned target and LUN.',
  constraints: [
    'The pilot HBA and hypervisor virtual FC adapter support N-Port ID Virtualization (NPIV).',
    'Preserve the physical HBA’s existing boot storage zone. The new zone must contain only VM-DB’s virtual initiator and the approved target port.',
    'The array must present LUN 17 only to VM-DB. VM-TEST has no approval for that LUN.',
  ],
  nodes: [
    node('host', 'VHOST', 'Hypervisor with VM-DB and VM-TEST virtual FC adapters'),
    node('mds', 'MDS-PILOT', 'Fabric switch and name server', 'mds9100'),
    node('array', 'ARRAY', 'Approved target port and LUN masking'),
    node('boot', 'BOOT-TARGET', 'Existing host boot storage'),
  ],
  links: [
    link('host', 'mds', 'Physical Fibre Channel HBA to F port'),
    link('mds', 'array', 'VM-DB storage path', state => guestIo(state) ? 'up' : 'degraded'),
    link('mds', 'boot', 'Existing host boot path'),
  ],
  controls: [
    control('npiv', 'mds', 'NPIV fabric logins', 'disabled',
      o('disabled', 'Disabled'), o('enabled', 'Enabled')),
    control('zoning', 'mds', 'Active zone for VM-DB storage', 'physical',
      o('physical', 'Physical HBA WWPN and approved target'),
      o('guest', 'VM-DB virtual WWPN and approved target'),
      o('broad', 'All pilot initiators and both targets')),
    control('lunMask', 'array', 'Array presentation for LUN 17', 'none',
      o('none', 'LUN 17 unmapped'), o('guest', 'VM-DB virtual WWPN only'),
      o('shared', 'VM-DB and VM-TEST')),
  ],
  diagnostics: [
    diagnostic('fabric-logins', 'mds', 'Read physical and virtual fabric logins', state =>
      'Physical HBA: FLOGI accepted.\nVM-DB: ' + (guestLoggedIn(state)
        ? 'FDISC accepted with its own FC ID for WWPN ' + virtualWwpn + '.'
        : 'FDISC rejected while NPIV is disabled.')),
    diagnostic('guest-discovery', 'host', 'Inspect target discovery and SCSI LUN visibility', state => {
      if (!guestLoggedIn(state)) return 'The virtual initiator has no fabric login.';
      if (!guestSeesTarget(state)) return 'The virtual initiator logged in. Its WWPN is absent from the active zone for the approved target.';
      return guestIo(state) ? 'VM-DB discovered the approved target and sees LUN 17.'
        : 'VM-DB discovered the approved target. The array has no LUN 17 mapping for this initiator.';
    }),
    diagnostic('array-mask', 'array', 'Read the initiators assigned to LUN 17', state => ({
      none: 'No initiators are mapped to LUN 17.',
      guest: 'LUN 17 is assigned to WWPN ' + virtualWwpn + ' (VM-DB).',
      shared: 'LUN 17 is assigned to VM-DB and VM-TEST.',
    })[state.lunMask]),
  ],
  checks: [
    check('virtual-login', 'Verify VM-DB has its own FC ID', guestLoggedIn,
      'The guest’s virtual port received an FC ID through NPIV.',
      'Enable NPIV so the switch can accept the guest’s additional fabric login.'),
    check('guest-io', 'Verify VM-DB can read its assigned LUN', guestIo,
      'VM-DB discovers the approved target and reads its test block on LUN 17.',
      'Verify the virtual fabric login, active zone, and array presentation separately.'),
    check('zone-scope', 'Verify the new zone uses the guest WWPN and one target',
      state => state.zoning === 'guest',
      'The active zone contains only VM-DB’s virtual initiator and the assigned target port.',
      'Use the guest’s virtual WWPN in the active zone for its target.'),
    check('array-scope', 'Verify the array grants LUN 17 only to VM-DB',
      state => state.lunMask === 'guest',
      'The array presents LUN 17 only to VM-DB.',
      'Scope the LUN mask to the approved guest on the array.'),
  ],
  resources: [
    { label: 'Cisco MDS 9.x NPIV fabric logins and virtual initiators', url: 'https://www.cisco.com/c/en/us/td/docs/dcn/mds9000/sw/9x/configuration/interfaces/cisco-mds-9000-nx-os-interfaces-configuration-guide-9x/interface_overview.html' },
    { label: 'Cisco MDS 9.x zones and active zonesets', url: 'https://www.cisco.com/c/en/us/td/docs/dcn/mds9000/sw/9x/configuration/fabric/cisco-mds-9000-nx-os-fabric-configuration-guide-9x/configuring_and_managing_zones.html' },
  ],
});

function dmzFlow(state, partner = true, port = 443) {
  if (state.nat !== 'current') return false;
  return state.access === 'wide' || (state.access === 'scoped' && partner && port === 443);
}

const publishDmz = lab({
  id: 'firewall-dmz-static-nat',
  area: 'Security and identity',
  title: 'Restore a partner HTTPS service after a public IP change',
  level: 'Professional',
  minutes: 10,
  summary: 'Trace destination translation and firewall policy separately while keeping the DMZ service scoped to its partner.',
  ticket: 'The partner now connects to 203.0.113.70. Restore inbound TCP 443 from 192.0.2.64/28 to the DMZ application at 10.80.20.70. Retire the mapping for 198.51.100.70 and restrict the published service to the approved partner.',
  constraints: [
    'The carrier routes both mapped addresses to the firewall during the maintenance window. The application address and return gateway stay as configured.',
    'The application listens on TCP 443. Its administration listener on TCP 8443 stays internal.',
    'Other outside traffic must reach the default deny.',
  ],
  nodes: [
    node('partner', 'PARTNER', 'Approved outside HTTPS probe'),
    node('other', 'OUTSIDE-PROBE', 'Unapproved outside source'),
    node('fw', 'FW-DMZ', 'Cisco Secure Firewall Threat Defense', 'sf1200'),
    node('app', 'DMZ-APP', 'Application and internal administration listener'),
  ],
  links: [
    link('partner', 'fw', 'Outside carrier path'),
    link('other', 'fw', 'Outside negative-test path'),
    link('fw', 'app', 'HTTPS forwarding to DMZ', state => dmzFlow(state) ? 'up' : 'degraded'),
  ],
  controls: [
    control('nat', 'fw', 'Deployed static address translation', 'legacy',
      o('legacy', 'Map 198.51.100.70 to DMZ-APP'), o('none', 'Remove the mapping'),
      o('current', 'Map 203.0.113.70 to DMZ-APP')),
    control('access', 'fw', 'Outside-to-DMZ access rule', 'mapped',
      o('mapped', 'Partner to 203.0.113.70 on TCP 443'),
      o('scoped', 'Partner to 10.80.20.70 on TCP 443'),
      o('wide', 'Any outside source to 10.80.20.70 on any port')),
  ],
  diagnostics: [
    diagnostic('nat-policy', 'fw', 'Read the deployed static translation', state => ({
      legacy: '198.51.100.70 maps to 10.80.20.70. The new public address has no mapping.',
      none: 'No outside address currently maps to 10.80.20.70.',
      current: '203.0.113.70 maps to 10.80.20.70. The legacy mapping is absent.',
    })[state.nat]),
    diagnostic('outside-trace', 'partner', 'Trace the partner’s HTTPS packet through the firewall', state => {
      if (state.nat !== 'current') return 'Outside destination 203.0.113.70 has no translation to DMZ-APP.';
      if (state.access === 'mapped') return 'Untranslation selected 10.80.20.70. The rule references 203.0.113.70, so the packet hits default deny.';
      return 'Untranslation selected 10.80.20.70. The rule permits this packet to the application.';
    }),
  ],
  checks: [
    check('partner-https', 'Verify the approved partner can connect on HTTPS', state => dmzFlow(state),
      'The approved partner completes HTTPS through the new mapped address.',
      'Check both the deployed translation and the access rule’s destination object.'),
    check('unapproved-source', 'Verify an unapproved outside source cannot connect', state => !dmzFlow(state, false),
      'The unapproved outside source cannot reach HTTPS.',
      'Match only the approved partner CIDR in the access rule.'),
    check('admin-denied', 'Verify the partner cannot reach the administration listener',
      state => !dmzFlow(state, true, 8443),
      'The partner is denied access to TCP 8443.',
      'Limit the permit to TCP 443.'),
    check('retired-mapping', 'Verify the new address replaced the retired mapping', state => state.nat === 'current',
      'The new static translation is active and the old translation is absent.',
      'Publish the application at the approved new address and retire the old mapping.'),
  ],
  resources: [
    { label: 'Cisco Secure Firewall Threat Defense static NAT', url: 'https://www.cisco.com/c/en/us/td/docs/security/firepower/770/fdm/fptd-fdm-config-guide-770/fptd-fdm-nat.html' },
    { label: 'Cisco Secure Firewall access rules and real addresses', url: 'https://www.cisco.com/c/en/us/td/docs/security/firepower/770/fdm/fptd-fdm-config-guide-770/fptd-fdm-access.html' },
  ],
});

const returnsViaWanA = state => state.returnRoute !== 'stale';
const reportingViaWanB = state => state.returnRoute !== 'consolidate';

const routedReturn = lab({
  id: 'firewall-asymmetric-return',
  area: 'Security and identity',
  title: 'Restore a stateful TCP flow with an asymmetric return path',
  level: 'Professional',
  minutes: 11,
  summary: 'Compare a permitted outbound SYN with the missing response, then correct the upstream return route.',
  ticket: 'The data-center order service can send a TCP SYN to its private partner, but the connection times out. Collect a live trace, restore the return path through the same firewall interface, and preserve the separate reporting network on WAN-B.',
  constraints: [
    'The order service at 10.45.8.17 is routed over WAN-A. The firewall already permits its application traffic and stateful inspection remains enabled.',
    'The reporting network at 10.45.9.0/24 uses WAN-B for both directions.',
    'The partner edge router is under the approved change. Keep the working firewall policy and local routes in place.',
  ],
  nodes: [
    node('orders', 'ORDERS', 'Data-center application at 10.45.8.17'),
    node('fw', 'FW-DC', 'Cisco Secure Firewall Threat Defense', 'sf3100'),
    node('a', 'WAN-A', 'Order traffic transit'),
    node('b', 'WAN-B', 'Reporting traffic transit'),
    node('peer', 'PARTNER-EDGE', 'Upstream router with return routes'),
    node('service', 'PARTNER-APP', 'Authorized private partner service'),
  ],
  links: [
    link('orders', 'fw', 'Inside data-center link'),
    link('fw', 'a', 'WAN-A outside interface', state => returnsViaWanA(state) ? 'up' : 'degraded'),
    link('fw', 'b', 'WAN-B outside interface', state => reportingViaWanB(state) ? 'up' : 'degraded'),
    link('a', 'peer', 'WAN-A routed transit'),
    link('b', 'peer', 'WAN-B routed transit'),
    link('peer', 'service', 'Partner application network'),
  ],
  controls: [
    control('returnRoute', 'peer', 'Partner return route policy', 'stale',
      o('stale', '10.45.8.0/24 via A, stale 10.45.8.17/32 via B, 10.45.9.0/24 via B'),
      o('withdraw-host', 'Withdraw stale /32, keep both /24 routes'),
      o('consolidate', 'Remove stale /32 and send both /24 routes via WAN-A')),
  ],
  diagnostics: [
    diagnostic('live-trace', 'fw', 'Capture the SYN and SYN-ACK on the firewall', state => returnsViaWanA(state)
      ? 'The permitted order SYN exits WAN-A. The SYN-ACK returns on WAN-A and matches the existing TCP connection.'
      : 'The permitted order SYN exits WAN-A. The SYN-ACK arrives on WAN-B and is dropped as tcp-not-syn.'),
    diagnostic('return-lookup', 'peer', 'Look up each return destination', state => {
      const orders = returnsViaWanA(state) ? '10.45.8.0/24 via WAN-A' : '10.45.8.17/32 via WAN-B';
      const reporting = reportingViaWanB(state) ? 'WAN-B' : 'WAN-A';
      return 'Orders 10.45.8.17 matches ' + orders + '.\nReporting 10.45.9.0/24 uses ' + reporting + '.';
    }),
  ],
  checks: [
    check('trace-recorded', 'Record the asymmetric path before the routing change', (_state, history) =>
      history.some(entry => entry.diagnosticId === 'live-trace' && entry.state.returnRoute === 'stale'),
      'The original capture records the two different firewall interfaces for the same TCP handshake.',
      'Collect the live capture with the stale host route present, then make the routing change.'),
    check('symmetric-orders', 'Verify the order service completes the TCP handshake', returnsViaWanA,
      'The order flow completes through WAN-A with stateful inspection enabled.',
      'Correct the partner’s longest-prefix match for 10.45.8.17.'),
    check('reporting-stable', 'Verify reporting still uses WAN-B in both directions', reportingViaWanB,
      'Reporting retains its existing symmetric WAN-B path.',
      'Preserve the 10.45.9.0/24 return route through WAN-B.'),
  ],
  resources: [
    { label: 'Cisco troubleshooting guide for FTD asymmetric TCP routing', url: 'https://www.cisco.com/c/en/us/support/docs/security/secure-firewall-threat-defense/226543-troubleshoot-ftd-asymmetric-routing.html' },
  ],
});

export const systemsLabs = [sanVsanTrunk, sanGuestLogin, publishDmz, routedReturn];
