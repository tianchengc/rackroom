import { check, control, diagnostic, lab, link, node, option as o, patchCable, upIf } from './define.js';

const wireless = 'Wireless';
const hasRoomUplink = state => state.roomLead !== null;
const wallPlateInstalled = state => state.roomLead === 'wall';
const phonePowered = state => wallPlateInstalled(state) && state.feedClass === 'bt';

const wallplateRefresh = lab({
  id: 'wallplate-ap-refresh',
  area: wireless,
  title: 'Choose and power a guest-room access point',
  summary: 'Patch a single room run to a trial AP and verify the wired phone separately from the radio and uplink.',
  ticket: 'Refresh room 214 with the approved wall-plate bracket and one existing copper run. Keep the guest 6 GHz WLAN available at a 2.5 GbE wired link rate and power the room phone from the AP. A CW9172I and a CW9172H are on the trial bench.',
  constraints: [
    'The room has one switch run and no outlet for a phone power adapter. Use the 7 W phone already attached to the CW9172H LAN1 port.',
    'Approved switch profiles offer multigigabit Ethernet at either 802.3at or 802.3bt Class 5. The guest WLAN and the room phone VLAN on LAN1 are already provisioned.',
  ],
  level: 'Associate',
  kind: 'Change',
  minutes: 10,
  nodes: [
    node('switch', 'FLOOR-SW', 'Room switch run and PoE source', 'c9300'),
    node('ceiling', 'CW9172I', 'Ceiling access point candidate', 'cw9172'),
    node('wall', 'CW9172H', 'Wall-plate access point candidate', 'cw9172'),
    node('tester', 'ROOM-CLIENT', '6 GHz guest test laptop'),
    node('phone', 'ROOM-PHONE', '7 W desk phone on wall-plate LAN1'),
    node('voice', 'CALL-MGR', 'Approved call control service', 'cucm'),
  ],
  links: [
    { ...link('switch', 'ceiling', 'Single room run · 2.5 GbE'), connected: state => state.roomLead === 'ceiling' },
    { ...link('switch', 'wall', 'Single room run · 2.5 GbE'), connected: wallPlateInstalled },
    link('ceiling', 'tester', '6 GHz test association', upIf(state => state.roomLead === 'ceiling')),
    link('wall', 'tester', '6 GHz test association', upIf(wallPlateInstalled)),
    link('wall', 'phone', 'LAN1 wired phone and downstream PoE', upIf(phonePowered)),
    link('switch', 'voice', 'Approved voice VLAN path'),
  ],
  controls: [
    patchCable('roomLead', 'switch', 'Room 214 copper run', 'ceiling', 'copper',
      o('ceiling', 'CW9172I uplink'), o('wall', 'CW9172H uplink')),
    control('feedClass', 'switch', 'Switch power profile', 'at',
      o('at', '802.3at PoE+'), o('bt', '802.3bt Class 5')),
  ],
  diagnostics: [
    diagnostic('ceiling-ports', 'ceiling', 'Inspect the ceiling candidate', () =>
      'CW9172I has a 2.5 GbE uplink, a serial console, and USB. It has no downstream Ethernet LAN port for the phone.'),
    diagnostic('wall-ports', 'wall', 'Inspect the wall-plate candidate', state =>
      'CW9172H has a 2.5 GbE uplink and three 1 GbE LAN ports. LAN1 supplies up to 15.4 W with 802.3bt Class 5 input. ' +
      (phonePowered(state) ? 'The phone is drawing power on LAN1.' : 'LAN1 is supplying no power.')),
    diagnostic('negotiation', 'switch', 'Read wired link rate and granted power class', state => hasRoomUplink(state)
      ? 'Link negotiated at 2.5 GbE. Input power: ' + (state.feedClass === 'bt' ? '802.3bt Class 5.' : '802.3at PoE+.')
      : 'The room run is unplugged.'),
  ],
  checks: [
    check('mount', 'Use the approved wall-plate AP on the single room run', wallPlateInstalled,
      'The room run terminates on the CW9172H wired uplink.',
      'Patch the room run to the wall-plate model with the approved mounting bracket.'),
    check('radio', 'Verify 6 GHz service with a 2.5 GbE AP uplink', hasRoomUplink,
      'The guest tester associates on 6 GHz. The AP wired uplink negotiates at 2.5 GbE.',
      'Connect the room run to a trial AP and verify the negotiated link.'),
    check('phone', 'Boot the LAN1 phone and place a test call', phonePowered,
      'LAN1 supplies downstream PoE and the phone registers through the approved voice VLAN.',
      'Check the selected AP, the LAN1 connection, and the AP input power class. A healthy multigigabit uplink alone does not identify the PoE budget.'),
  ],
  resources: [
    { label: 'Cisco Wireless 9172 Series data sheet', url: 'https://www.cisco.com/site/us/en/products/collateral/networking/wireless/access-points/wireless-9172-series-access-points-ds.html' },
    { label: 'Cisco CW9172H mounting and power modes', url: 'https://www.cisco.com/c/en/us/td/docs/wireless/access_point/cw917x/cw9172h/b-hig-cw9172h/installation-overview.html' },
  ],
});

const wanOnline = state => state.wan === 'connected';

function cachedFlexPolicy(state, history) {
  if (wanOnline(state)) return state;
  const cutoff = history.findLastIndex(event => event.controlId === 'wan');
  const afterCutoff = history.slice(cutoff + 1);
  const applied = key => afterCutoff.find(event => event.controlId === key)?.before ?? state[key];
  return {
    switching: applied('switching'),
    auth: applied('auth'),
    guest: applied('guest'),
  };
}

const localStaff = (state, history) => cachedFlexPolicy(state, history).switching === 'local';
const staffTraffic = (state, history) => wanOnline(state) || localStaff(state, history);
const staffAuthentication = (state, history) => wanOnline(state) ||
  (localStaff(state, history) && cachedFlexPolicy(state, history).auth === 'site');
const staffNewSession = (state, history) => staffAuthentication(state, history) &&
  (state.helper === 'branch' || wanOnline(state));
const guestTraffic = (state, history) => wanOnline(state) && cachedFlexPolicy(state, history).guest === 'central';

const flexconnectOutage = lab({
  id: 'flexconnect-wan-outage',
  area: wireless,
  title: 'Keep store Wi-Fi working through a WAN outage',
  summary: 'Distinguish an existing association from a fresh authenticated client, then trace DHCP and local application traffic.',
  ticket: 'Rehearse loss of the path from the store to the campus controller and central services. An existing staff tablet with a valid lease must keep reaching the store application. A newly rebooted staff tablet must authenticate via 802.1X, get a lease, and reach the same local application. The centrally hosted guest portal is unavailable during this outage.',
  constraints: [
    'The AP is already in FlexConnect mode. Staff VLAN 42 is provisioned on the AP trunk, and the store gateway and application remain reachable locally.',
    'Use the approved branch RADIUS and DHCP servers. The fresh tablet has no cached session or lease.',
    'Stage the AP policy while it can communicate with the controller. Keep the existing centrally switched guest configuration and portal requirement.',
  ],
  level: 'Professional',
  kind: 'Design',
  minutes: 14,
  nodes: [
    node('ap', 'STORE-AP', 'FlexConnect access point', 'catalyst9100'),
    node('staff', 'STAFF-TABLETS', 'Existing and fresh wireless clients'),
    node('guest-test', 'GUEST-TEST', 'Guest client'),
    node('edge', 'STORE-GW', 'Branch LAN gateway, DHCP relay and WAN edge'),
    node('wlc', 'CAMPUS-WLC', 'Wireless controller and centralized guest path', 'c9800'),
    node('local', 'STORE-SERVICES', 'Local AAA, DHCP and store application'),
  ],
  links: [
    link('staff', 'ap', 'Existing staff application session', (state,history) => staffTraffic(state,history) ? 'up' : 'down'),
    link('guest-test', 'ap', 'Central guest portal', (state,history) => guestTraffic(state,history) ? 'up' : 'down'),
    link('ap', 'edge', 'AP wired trunk and local staff VLAN'),
    link('edge', 'wlc', 'WAN path to controller and campus services', upIf(wanOnline)),
    link('edge', 'local', 'Local store services LAN'),
  ],
  controls: [
    control('switching', 'wlc', 'Staff data forwarding', 'central',
      o('central', 'Tunnel client data to the controller'), o('local', 'Switch staff data locally on VLAN 42')),
    control('auth', 'wlc', 'Staff 802.1X during standalone operation', 'central',
      o('central', 'Campus authentication only'), o('site', 'Enable local authentication with branch RADIUS')),
    control('guest', 'wlc', 'Guest portal policy', 'central',
      o('central', 'Keep the centrally switched guest portal'), o('disabled', 'Disable the guest WLAN')),
    control('helper', 'edge', 'Branch staff VLAN DHCP relay target', 'campus',
      o('campus', 'Campus DHCP server'), o('branch', 'Approved branch DHCP server')),
    control('wan', 'edge', 'WAN outage rehearsal', 'connected',
      o('connected', 'Campus path connected'), o('isolated', 'Isolate the campus path')),
  ],
  diagnostics: [
    diagnostic('ap-state', 'ap', 'Read AP mode and applied policy', (state,history) => {
      const policy = cachedFlexPolicy(state,history);
      return (wanOnline(state) ? 'Connected.' : 'Standalone. The AP is using its last received profile.') +
        (policy.switching === 'local' ? ' Staff traffic uses local VLAN 42.' : ' Staff traffic uses the central tunnel.') +
        (policy.auth === 'site' ? ' Branch RADIUS is configured.' : ' No standalone RADIUS path is configured.');
    }),
    diagnostic('staff-state', 'staff', 'Compare an existing session and a freshly booted tablet', (state,history) => {
      const existing = staffTraffic(state,history) ? 'Existing tablet reaches the store app.' : 'Existing tablet cannot reach the store app.';
      const fresh = !staffAuthentication(state,history) ? ' Fresh tablet cannot complete 802.1X.'
        : staffNewSession(state,history) ? ' Fresh tablet authenticates, gets a lease and reaches the app.'
          : ' Fresh tablet authenticates but receives no DHCP reply.';
      return existing + fresh;
    }),
    diagnostic('lease-path', 'edge', 'Read the local staff VLAN relay target', state =>
      'VLAN 42 DHCP relay points to the ' + (state.helper === 'branch' ? 'branch server.' : 'campus server across the WAN.')),
  ],
  checks: [
    check('existing', 'Keep the existing staff session working during the outage',
      (state,history) => !wanOnline(state) && staffTraffic(state,history),
      'The existing staff tablet uses its valid lease and reaches the local application through the AP.',
      'Confirm the WAN is isolated and stage local staff forwarding while the AP is connected.'),
    check('fresh-auth', 'Authenticate a fresh staff tablet during the outage',
      (state,history) => !wanOnline(state) && staffAuthentication(state,history),
      'The AP uses the approved branch RADIUS server to complete the fresh 802.1X exchange.',
      'Stage FlexConnect local switching and local authentication with branch RADIUS before the WAN test.'),
    check('fresh-app', 'Give the fresh tablet a lease and reach the local application',
      (state,history) => !wanOnline(state) && staffNewSession(state,history),
      'The fresh tablet acquires a branch VLAN 42 lease and reaches the local application.',
      'Verify fresh authentication and the reachable DHCP relay destination for the local staff VLAN.'),
    check('guest-scope', 'Keep the central guest policy during isolation',
      (state,history) => !wanOnline(state) && state.guest === 'central' && cachedFlexPolicy(state,history).guest === 'central',
      'The guest profile still uses the central portal. Guest sessions are unavailable during isolation.',
      'Rehearse the outage with the original centrally switched guest WLAN retained.'),
  ],
  resources: [
    { label: 'Cisco FlexConnect local authentication and standalone behavior', url: 'https://www.cisco.com/c/en/us/support/docs/wireless/wireless-lan-controller-software/226597-configure-local-authentication-on.html' },
    { label: 'Cisco FlexConnect local switching and DHCP paths', url: 'https://www.cisco.com/c/en/us/support/docs/wireless/catalyst-9800-series-wireless-controllers/213945-understand-flexconnect-on-9800-wireless.html' },
  ],
});

const hasSixGhzRadio = state => state.apModel !== 'wifi6';
const pilotSixGhz = state => hasSixGhzRadio(state) && state.rollout !== 'off' && state.security !== 'wpa2';
const legacyJoin = state => state.security !== 'wpa3';

const sixGhzPilot = lab({
  id: 'six-ghz-enterprise-pilot',
  area: wireless,
  title: 'Pilot 6 GHz without breaking legacy staff clients',
  summary: 'Choose a compatible AP, apply a pilot-only WLAN profile, and verify the actual connection on both client types.',
  ticket: 'Enable 6 GHz on the corporate WLAN in one test room. The modern managed laptop must join on 6 GHz with WPA3-Enterprise and Protected Management Frames (PMF). A WPA2-only scanner must keep joining the same SSID on 5 GHz. Keep the rest of the campus on its existing policy.',
  constraints: [
    'The Catalyst 9800 runs a release that supports enterprise transition mode on 6 GHz. The site survey has cleared 6 GHz use in the pilot room.',
    'Keep the corporate 802.1X and VLAN policy in place. Use a separate pilot policy tag with the approved profile that keeps 5 GHz available.',
    'The scanner supports WPA2-Enterprise and cannot join a WPA3-only WLAN. The pilot laptop supports Wi-Fi 6E and WPA3-Enterprise.',
  ],
  level: 'Professional',
  kind: 'Design',
  minutes: 12,
  nodes: [
    node('ap', 'PILOT-AP', 'Test room access point', 'cw9166'),
    node('wlc', 'CAMPUS-WLC', 'Wireless controller and policy tags', 'c9800'),
    node('laptop', 'PILOT-LAPTOP', 'Managed Wi-Fi 6E laptop'),
    node('scanner', 'LEGACY-SCAN', 'WPA2-Enterprise scanner on 5 GHz'),
    node('campus', 'OTHER-APS', 'Campus access points outside the pilot'),
    node('ise', 'CORP-AAA', 'Corporate RADIUS and 802.1X policy', 'ise'),
  ],
  links: [
    link('laptop', 'ap', 'Pilot laptop association', state => pilotSixGhz(state) ? 'up' : 'degraded'),
    link('scanner', 'ap', 'Legacy 5 GHz association', upIf(legacyJoin)),
    link('ap', 'wlc', 'Pilot AP management'),
    link('campus', 'wlc', 'Shared campus policy tag', state => state.rollout === 'campus' ? 'degraded' : 'up'),
    link('wlc', 'ise', 'Corporate 802.1X authorization'),
  ],
  controls: [
    control('apModel', 'ap', 'Access point in the pilot room', 'wifi6',
      o('wifi6', 'Catalyst 9130AXI · Wi-Fi 6, 2.4/5 GHz'), o('wifi6e', 'Catalyst CW9166I · Wi-Fi 6E'),
      o('wifi7', 'Cisco CW9176I · Wi-Fi 7')),
    control('security', 'wlc', 'Corporate pilot WLAN security', 'wpa2',
      o('wpa2', 'WPA2-Enterprise only'), o('wpa3', 'WPA3-Enterprise only with PMF required'),
      o('mixed', 'Enterprise transition: WPA3 with PMF on 6 GHz, WPA2 permitted on 5 GHz')),
    control('rollout', 'wlc', '6 GHz rollout scope', 'off',
      o('off', 'Keep the corporate WLAN on 5 GHz only'), o('pilot', 'Apply the 6 GHz policy to the pilot tag only'),
      o('campus', 'Apply the profile through the shared campus tag')),
  ],
  diagnostics: [
    diagnostic('room-inventory', 'ap', 'Inspect pilot radio capability', state =>
      hasSixGhzRadio(state) ? 'The installed pilot unit supports 5 GHz and 6 GHz.' : 'The installed 9130AXI has no 6 GHz radio.'),
    diagnostic('laptop-link', 'laptop', 'Read negotiated band, security, and PMF', state =>
      pilotSixGhz(state) ? 'Corporate WLAN: 6 GHz, WPA3-Enterprise, PMF negotiated, corporate VLAN.'
        : 'Corporate WLAN: 5 GHz. A successful association does not confirm 6 GHz service.'),
    diagnostic('scanner-link', 'scanner', 'Check legacy association and session', state => legacyJoin(state)
      ? 'Corporate WLAN: 5 GHz, WPA2-Enterprise. Scanner reaches the inventory application.'
      : 'The scanner cannot negotiate the WPA3-only policy.'),
  ],
  checks: [
    check('pilot-modern', 'Verify the laptop uses 6 GHz with WPA3 and PMF', pilotSixGhz,
      'The managed laptop negotiates 6 GHz with WPA3-Enterprise and PMF on the approved corporate VLAN.',
      'Verify the AP radio, applied 6 GHz policy, and a WLAN security mode that permits 6 GHz.'),
    check('pilot-legacy', 'Keep the scanner on the same SSID with 5 GHz WPA2-Enterprise', legacyJoin,
      'The scanner joins on 5 GHz and the enterprise authorization returns the expected access.',
      'Keep the supported WPA2-Enterprise option available on 5 GHz for the scanner.'),
    check('scope', 'Contain the change to the pilot AP', state => state.rollout === 'pilot',
      'Only the pilot tag receives the new WLAN profile.',
      'Enable 6 GHz through the dedicated pilot tag and keep the campus policy assignment intact.'),
  ],
  resources: [
    { label: 'Cisco guidance for WPA3-Enterprise and 6 GHz migrations', url: 'https://www.cisco.com/c/en/us/support/docs/wireless/catalyst-9800-series-wireless-controllers/223061-migrate-to-wi-fi-7-and-6ghz.html' },
    { label: 'Cisco Catalyst 9800 configuration model and policy tags', url: 'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/17-15/config-guide/b_wl_17_15_cg/m_config_model.html' },
    { label: 'Cisco Catalyst 9166 Series radio and hardware data sheet', url: 'https://www.cisco.com/c/en/us/products/collateral/wireless/catalyst-9166-series-access-points/catalyst-9166-series-access-points-ds.html' },
  ],
});

export const wirelessDesignLabs = [wallplateRefresh, flexconnectOutage, sixGhzPilot];
