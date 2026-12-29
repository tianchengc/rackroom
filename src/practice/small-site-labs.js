import { check, control, diagnostic, lab, link, node, option as o, patchCable, upIf } from './define.js';

const onReplacement = state => state.uplinkLead === 'managed';
const printerMoved = state => state.printerLead === 'managed';
const printerOnline = state => state.uplinkLead !== null && state.uplinkLead === state.printerLead;
const guestOnline = state => onReplacement(state) && state.switchUplink === 'staff-guest' && state.gatewayPort === 'staff-guest';

const smallOfficeManagedUplink = lab({
  id: 'small-office-managed-uplink',
  area: 'Small office networks',
  title: 'Replace an unmanaged office switch and add guest Wi-Fi',
  kind: 'Change',
  minutes: 10,
  summary: 'Move two copper leads, match an 802.1Q uplink at both ends, and prove that guests can use the internet without reaching the printer.',
  ticket: 'Replace the Cisco Business 110 on the reception desk with the staged Catalyst 1200. Move the gateway and printer leads to their assigned ports. Keep staff printing on VLAN 10 and bring up the Guest SSID on VLAN 30.',
  constraints: [
    'The printer sends untagged Ethernet frames. The new switch already has port 2 configured as access VLAN 10.',
    'The AP is already cabled to port 3, uses untagged VLAN 10 for its own management, and tags Guest client frames with VLAN 30.',
    'Use native VLAN 10 and tag VLAN 30 between the gateway and the new switch. The gateway already permits guest internet access and blocks guest-to-staff traffic.',
  ],
  nodes: [
    node('legacy', 'RECEPTION-OLD', 'Unmanaged desktop switch', 'business110'),
    node('managed', 'RECEPTION-NEW', 'Managed desktop switch', 'c1200'),
    node('gateway', 'OFFICE-GW', 'Staff and guest firewall gateway', 'mx'),
    node('printer', 'PRINTER', 'Untagged staff endpoint'),
    node('ap', 'RECEPTION-AP', 'Bridge-mode guest access point', 'meraki-mr'),
    node('guest', 'GUEST-TEST', 'Guest Wi-Fi client'),
  ],
  links: [
    { ...link('legacy', 'gateway', 'Original copper uplink'), connected: state => state.uplinkLead === 'legacy' },
    { ...link('managed', 'gateway', 'Replacement copper uplink', state => guestOnline(state) ? 'up' : 'degraded'), connected: onReplacement },
    { ...link('printer', 'legacy', 'Original printer lead'), connected: state => state.printerLead === 'legacy' },
    { ...link('printer', 'managed', 'Access VLAN 10'), connected: printerMoved },
    link('ap', 'managed', 'AP trunk with guest VLAN 30'),
    link('guest', 'ap', 'Guest SSID', state => guestOnline(state) ? 'up' : 'degraded'),
  ],
  controls: [
    patchCable('uplinkLead', 'gateway', 'Gateway copper lead', 'legacy', 'copper',
      o('legacy', 'RECEPTION-OLD uplink'), o('managed', 'RECEPTION-NEW port 1')),
    patchCable('printerLead', 'printer', 'Printer copper lead', 'legacy', 'copper',
      o('legacy', 'RECEPTION-OLD printer port'), o('managed', 'RECEPTION-NEW port 2')),
    control('switchUplink', 'managed', 'Port 1 VLAN membership', 'staff-only',
      o('staff-only', 'Access VLAN 10'), o('staff-guest', 'Trunk · native 10, tagged 30')),
    control('gatewayPort', 'gateway', 'Reception port VLAN membership', 'staff-only',
      o('staff-only', 'Access VLAN 10'), o('staff-guest', 'Trunk · native 10, tagged 30')),
  ],
  diagnostics: [
    diagnostic('port-map', 'managed', 'Read staged switch port labels', state =>
      'Port 1: ' + (state.switchUplink === 'staff-guest' ? 'trunk, native 10, tagged 30' : 'access VLAN 10') +
      '.\nPort 2: access VLAN 10 for the printer.\nPort 3: AP trunk, native 10, tagged 30.'),
    diagnostic('print-probe', 'printer', 'Send a print job from the staff network', state => printerOnline(state)
      ? 'The printer responds on VLAN 10 and accepts the staff print job.'
      : 'The staff print job timed out. Trace the printer cable and the gateway uplink.'),
    diagnostic('guest-probe', 'guest', 'Check the guest lease, internet, and printer', state => guestOnline(state)
      ? 'Guest received a VLAN 30 address. The public test page loaded. Connection to the staff printer was denied.'
      : 'Guest Wi-Fi association succeeded. The VLAN 30 DHCP request received no reply.'),
  ],
  checks: [
    check('replacement', 'Verify both copper leads are on the managed switch', state => onReplacement(state) && printerMoved(state),
      'Both leads terminate on their assigned Catalyst 1200 ports.', 'Move the gateway and printer leads from RECEPTION-OLD to their labeled ports.'),
    check('staff', 'Verify that staff can print', state => printerMoved(state) && printerOnline(state),
      'The staff test job reached the printer on VLAN 10 through the new switch.', 'Confirm both copper leads terminate on the managed switch and the printer uses access VLAN 10.'),
    check('guest', 'Verify guest internet access and blocked staff access', guestOnline,
      'Guest receives a VLAN 30 lease and reaches the internet. The gateway denies access to the staff printer.',
      'Carry tagged guest VLAN 30 and native staff VLAN 10 on both ends of the replacement uplink.'),
  ],
  resources: [
    { label: 'Cisco Business 110 unmanaged switch overview', url: 'https://www.cisco.com/c/en/us/support/docs/smb/switches/Cisco-Business-Switching/kmgmt-3203-set-up-cbs110-switch.html' },
    { label: 'Catalyst 1200 administration guide and VLAN membership', url: 'https://www.cisco.com/c/en/us/td/docs/switches/campus-lan-switches-access/Catalyst-1200-and-1300-Switches/Administration-Guide/catalyst-1200-admin-guide.pdf#page=145' },
    { label: 'VLAN tagging in Meraki MR bridge mode', url: 'https://documentation.meraki.com/Wireless/Design_and_Configure/Configuration_Guides/Client_Addressing_and_Bridging/VLAN_Tagging_on_MR_Access_Points' },
  ],
});

const resolverReachable = state => state.managementDns !== 'blocked';
const dashboardOnline = state => resolverReachable(state) && state.managementCloud !== 'blocked';
const originalCloudFault = state => state.managementDns === 'blocked' && state.managementCloud === 'blocked';
const diagnosedCloudFault = (state, history) => ['cloud-capture', 'order-probe'].every(id => history.some(event =>
  event.diagnosticId === id && originalCloudFault(event.state)));

const merakiCloudPath = lab({
  id: 'meraki-cloud-management-path',
  area: 'Network operations',
  title: 'Recover Meraki Dashboard without interrupting a working branch',
  level: 'Professional',
  minutes: 11,
  summary: 'Compare a local application probe with the switch’s cloud connection, then fix only the approved management traffic.',
  ticket: 'Meraki Dashboard marked the MS130 offline after an upstream firewall policy deployment. Staff can still submit orders to the local order server. Capture both observations with the fault present, restore cloud management on VLAN 90, and verify the firewall still enforces the approved scope.',
  constraints: [
    'The MS130 is running its last known good configuration. Its management VLAN already has a valid address and default gateway.',
    'For this incident, the switch’s fresh cloud connection requires DNS from its management VLAN to the approved site resolver and outbound sessions to the destinations and services listed in the organization’s Dashboard Firewall Info export.',
    'Leave local forwarding and IP settings in place. The firewall policy must keep all other management egress denied.',
  ],
  nodes: [
    node('desk', 'ORDER-DESK', 'Client on staff VLAN 10'),
    node('ms', 'BRANCH-MS', 'Cloud-managed switch on management VLAN 90', 'ms130'),
    node('server', 'ORDER-SERVER', 'Same-VLAN local application'),
    node('fw', 'BRANCH-FW', 'Upstream management egress policy'),
    node('resolver', 'SITE-DNS', 'Approved branch resolver'),
    node('cloud', 'DASHBOARD', 'Cloud management service', 'dashboard'),
  ],
  links: [
    link('desk', 'ms', 'Staff VLAN 10'),
    link('ms', 'server', 'Local staff VLAN 10'),
    link('ms', 'fw', 'Management VLAN 90'),
    link('fw', 'resolver', 'Management DNS', upIf(resolverReachable)),
    link('fw', 'cloud', 'Outbound cloud management', upIf(dashboardOnline)),
  ],
  controls: [
    control('managementDns', 'fw', 'DNS egress from management VLAN 90', 'blocked',
      o('blocked', 'Deny management DNS'), o('site-resolver', 'Permit DNS only to SITE-DNS'), o('any-resolver', 'Permit DNS to any resolver')),
    control('managementCloud', 'fw', 'Cloud-session egress from management VLAN 90', 'blocked',
      o('blocked', 'Deny cloud sessions'), o('approved', 'Permit destinations and services in the Firewall Info export'),
      o('any-destination', 'Permit cloud-session protocols to any destination')),
  ],
  diagnostics: [
    diagnostic('cloud-capture', 'ms', 'Inspect local status and sample the management uplink', state => {
      const dnsResult = resolverReachable(state) ? 'SITE-DNS replied to the fresh lookup.' : 'SITE-DNS lookup timed out.';
      const session = dashboardOnline(state) ? 'The outbound cloud session is established.' : 'The cloud session is offline.';
      return 'Management VLAN 90 has a valid address. Gateway ARP resolves.\n' + dnsResult + '\n' + session;
    }),
    diagnostic('order-probe', 'desk', 'Submit a test order to the local server', () =>
      'The test order succeeded. Both endpoints are on staff VLAN 10, and their frames are forwarded locally by BRANCH-MS.'),
    diagnostic('egress-log', 'fw', 'Read management firewall decisions', state =>
      'VLAN 90 DNS: ' + (resolverReachable(state) ? 'permit' : 'deny') + '.\nVLAN 90 cloud-session rule: ' +
      ({ blocked: 'deny', approved: 'permit approved destinations and services', 'any-destination': 'permit to any destination' })[state.managementCloud] + '.'),
  ],
  checks: [
    check('baseline', 'Capture a management outage alongside a working user service', diagnosedCloudFault,
      'The recorded local status and order probe show independent management and user traffic during the fault.',
      'With the original firewall policy in place, inspect BRANCH-MS local status and submit a test order from ORDER-DESK.'),
    check('cloud', 'Verify a fresh cloud connection over VLAN 90', dashboardOnline,
      'BRANCH-MS resolves its cloud destination and establishes a new outbound management session.',
      'Verify reachability to SITE-DNS and the approved outbound cloud destinations from VLAN 90.'),
    check('scope', 'Keep management access limited to approved services',
      state => state.managementDns === 'site-resolver' && state.managementCloud === 'approved',
      'The default deny for management egress remains in place with the two approved exceptions.',
      'Scope DNS to SITE-DNS and cloud sessions to the destinations and services in Firewall Info.'),
  ],
  resources: [
    { label: 'Cisco Meraki behavior during a cloud connection loss', url: 'https://documentation.meraki.com/Platform_Management/Dashboard_Administration/Troubleshooting_and_Support/Troubleshooting/Behavior_during_Connection_Loss_to_Cisco_Meraki_Cloud' },
    { label: 'Cisco Meraki upstream firewall and DNS requirements', url: 'https://documentation.meraki.com/Platform_Management/Dashboard_Administration/Design_and_Configure/Configuration_Guides/Routing_and_Firewall/Upstream_Firewall_Rules_for_Cloud_Connectivity' },
    { label: 'Meraki MS local status page and uplink capture', url: 'https://documentation.meraki.com/Platform_Management/Dashboard_Administration/Troubleshooting_and_Support/Troubleshooting/Cisco_Meraki_Local_Status_Page_MS_Switches' },
  ],
});

const filterCenters = { ch15: '193.850', ch16: '193.700' };
const wavelengthOnSpan = state => filterCenters[state.lineLead] === state.frequency;
const handoffOnline = state => wavelengthOnSpan(state) && state.lineLead === 'ch15';

function farEndMeasured(state, history) {
  const lastChange = history.findLastIndex(event => event.controlId);
  return handoffOnline(state) && history.slice(lastChange + 1).some(event => event.diagnosticId === 'east-receive');
}

const opticalWavelengthHandoff = lab({
  id: 'optical-wavelength-handoff',
  area: 'Optical transport',
  title: 'Commission a wavelength on a shared metro fiber',
  level: 'Professional',
  kind: 'Change',
  minutes: 10,
  summary: 'Trace the Ethernet handoff and coherent line separately. Tune the transmitter, then patch it to the matching fixed filter.',
  ticket: 'Commission the new WEST–EAST service across the existing DWDM span. Both client Ethernet handoffs are already connected. EAST is fixed to the assigned 193.850 THz line frequency. Patch and tune the west endpoint, then read the east receiver to confirm the new circuit and the adjacent live channel.',
  constraints: [
    'The west and east optical line systems use the same Cisco NCS1K-MD-32O-CE frequency plan. Channel labels in this lab are the physical faceplate labels.',
    'Leave the shared COM line and the live CH-14 service in place. Make changes only to the dedicated west commissioning lead and its coherent optic.',
    'The modeled power budget, duplex polarity, and coherent mode are already within their approved settings.',
  ],
  nodes: [
    node('client', 'WEST-CLIENT', 'Ethernet test port'),
    node('west', 'WEST-TRANSPONDER', 'Tunable coherent line port', 'ncs1000'),
    node('westMux', 'WEST-MUX', 'Fixed odd-grid passive mux/demux', 'optical-passive'),
    node('eastMux', 'EAST-MUX', 'Fixed odd-grid passive mux/demux', 'optical-passive'),
    node('east', 'EAST-TRANSPONDER', 'Fixed commissioning frequency', 'ncs1000'),
  ],
  links: [
    link('client', 'west', 'Client Ethernet handoff'),
    { ...link('west', 'westMux', 'Dedicated duplex LC lead', upIf(wavelengthOnSpan)), connected: state => state.lineLead !== null },
    link('westMux', 'eastMux', 'Shared DWDM line · CH-14 stays live'),
    link('eastMux', 'east', 'Fixed line drop on CH-15', upIf(handoffOnline)),
  ],
  controls: [
    patchCable('lineLead', 'west', 'West coherent duplex LC lead', 'ch16', 'fiber',
      o('ch16', 'WEST-MUX CH-16'), o('ch15', 'WEST-MUX CH-15')),
    control('frequency', 'west', 'West line frequency', filterCenters.ch16,
      o(filterCenters.ch16, '193.700 THz'), o(filterCenters.ch15, '193.850 THz')),
  ],
  diagnostics: [
    diagnostic('channel-plan', 'westMux', 'Read the passive filter faceplate and circuit allocation', () =>
      'CH-14: 194.000 THz, live service.\nCH-15: 193.850 THz, assigned to this circuit.\nCH-16: 193.700 THz, spare.'),
    diagnostic('west-line', 'west', 'Read client carrier, line frequency, and mux entry', state => {
      const patch = state.lineLead === null ? 'disconnected' : state.lineLead === 'ch15' ? 'CH-15' : 'CH-16';
      return 'Client Ethernet carrier is up. Line frequency: ' + state.frequency + ' THz.\nWest mux entry: ' + patch +
        '.\n' + (wavelengthOnSpan(state) ? 'The transmitted frequency passes the selected filter.' : 'No usable commissioning signal enters the shared line.');
    }),
    diagnostic('east-receive', 'east', 'Read the east receiver and neighboring channel', state =>
      'Existing CH-14 service at 194.000 THz: in service.\n' + (handoffOnline(state)
        ? 'CH-15 locks at 193.850 THz. The end-to-end Ethernet service passes the test.'
        : wavelengthOnSpan(state) ? 'A commissioning signal is visible on CH-16. The assigned CH-15 receiver does not lock.'
          : 'The assigned 193.850 THz line receiver does not lock.')),
  ],
  checks: [
    check('patch', 'Verify the west lead is on the assigned mux port', state => state.lineLead === 'ch15',
      'The dedicated duplex lead terminates on WEST-MUX CH-15.', 'Use the filter port assigned to EAST’s receive frequency.'),
    check('line', 'Verify the new line channel locks at the east end', handoffOnline,
      'The coherent source and both passive filters align at 193.850 THz.', 'Match the west source frequency to the physical filter and the east receive allocation.'),
    check('evidence', 'Read the east receiver and confirm both services', farEndMeasured,
      'The final far-end observation confirms the new Ethernet service and the adjacent live channel.',
      'Read the east receiver after the final west frequency and cable changes.'),
  ],
  resources: [
    { label: 'Cisco NCS 1014 optical line system and passive mux/demux', url: 'https://www.cisco.com/c/en/us/td/docs/optical/ncs1014/26xx/configuration/guide/ncs1014-config-guide-26xx/m-mols-20.html' },
    { label: 'Cisco NCS1K-MD-32O-CE channel and frequency allocation', url: 'https://www.cisco.com/c/en/us/td/docs/optical/spares/ncs/guides/b-optical-modules-ncs2000.html' },
  ],
});

export const smallSiteLabs = [smallOfficeManagedUplink, merakiCloudPath, opticalWavelengthHandoff];
