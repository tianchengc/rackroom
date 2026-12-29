import { check, control, diagnostic, healthyIf, lab, link, node, option, patchCable, upIf } from './define.js';

const originalPort = '8';
const isolatedPort = '28';
const preparedPort = '30';
const cameraPort = '14';
const managementVlan = '10';
const clientVlan = '60';
const authorizedProfile = 'pilot';
const approvedVlans = managementVlan + ',' + clientVlan;
const portProfiles = { staged: managementVlan, [authorizedProfile]: approvedVlans, all: 'all' };

const connected = state => Boolean(state.apLead);
const linkRate = state => connected(state) ? (state.apLead === originalPort ? 1 : 5) : 0;
const clientVlanAllowed = state => state.apLead === originalPort ||
  (state.apLead === preparedPort && state.port30Profile !== 'staged');
const approvedCutover = state => state.apLead === preparedPort && state.port30Profile === authorizedProfile;

function currentEvidence(history) {
  return history.slice(history.findLastIndex(event => event.controlId) + 1);
}

function completedObservations(history, ...ids) {
  return ids.every(id => history.some(event => event.diagnosticId === id));
}

function switchPorts(state) {
  const management = 'Native VLAN ' + managementVlan + ' · allowed ';
  return [
    'Port ' + originalPort + ' · 1 GbE PoE port · original AP trunk · ' + management + approvedVlans,
    'Port ' + isolatedPort + ' · 10 GbE-capable PoE port · isolated test trunk · ' + management + managementVlan + ',99',
    'Port ' + preparedPort + ' · 10 GbE-capable PoE port · reserved for pilot AP · ' + management + portProfiles[state.port30Profile],
    'Port ' + cameraPort + ' · 1 GbE PoE port · camera access VLAN 70',
    'Cable label AP-NORTH · Cat6A run tested for 5 GbE · AP end remains seated.',
  ].join('\n');
}

function radioSession(state) {
  if (!connected(state)) return 'AP-NORTH has lost power and the client cannot associate.';
  const associated = 'The approved Wi-Fi 6E client associates to AP-NORTH on PILOT-6E at 6 GHz using WPA3-Enterprise with protected management frames. ';
  return associated + (clientVlanAllowed(state)
    ? 'A fresh DHCP ACK on tagged VLAN ' + clientVlan + ' assigns 192.0.2.68/24.'
    : 'The AP bridges the client’s DHCP Discover onto tagged VLAN ' + clientVlan + '. Port ' + state.apLead + ' excludes that VLAN, so no lease arrives.');
}

function fileTransfer(state, history) {
  if (!connected(state)) return 'The AP is disconnected. The file service is unreachable.';
  if (!completedObservations(currentEvidence(history), 'client-session')) return 'Reconnect the client and obtain a fresh lease before running the transfer.';
  if (!clientVlanAllowed(state)) return 'No VLAN ' + clientVlan + ' lease. The client cannot open the HTTPS transfer.';
  const sample = linkRate(state) === 5 ? '1.22 Gb/s' : '0.76 Gb/s';
  return 'A fresh HTTPS request on VLAN ' + clientVlan + ' downloaded the 256 MiB test file and its checksum matches. Simulated transfer sample: ' + sample + '.';
}

export const merakiMs355MgigApLab = lab({
  id: 'meraki-ms355-mgig-ap', area: 'Installed Meraki switching', level: 'Associate', kind: 'Change', minutes: 9,
  title: 'Move a Wi-Fi 6E AP to a multigigabit switch port',
  summary: 'Use the multigigabit bank on an MS355-48X2 while preserving AP management, the pilot client VLAN and an existing camera.',
  ticket: 'AP-NORTH already serves a Wi-Fi 6E pilot, but the closet switch limits its Ethernet link to 1 Gb/s. In the approved maintenance window, stage the reserved AP port in Dashboard and move the tested Cat6A lead at the switch. Verify the negotiated rate and a fresh pilot file transfer, then check the lobby camera again.',
  constraints: [
    'MS355-48X2 ports 1–24 support up to 1 GbE and ports 25–48 support up to 10 GbE. Both banks supply the approved PoE+ with LLDP. Existing load leaves capacity in the 740 W switch budget.',
    'On this Meraki-managed CW9166I, 802.3at supports up to 5 GbE and all three 4×4 radios with USB disabled. The indoor pilot site permits 6 GHz. PILOT-6E already uses WPA3-Enterprise and protected management frames.',
    'Only switch port ' + preparedPort + ' and the AP lead are in scope. AP management is untagged on native VLAN ' + managementVlan + ' and PILOT-6E uses tagged VLAN ' + clientVlan + '. The switch uplink and the camera on port ' + cameraPort + ' are already working.',
  ],
  nodes: [
    node('switch', 'NORTH CLOSET MS355', 'MS355-48X2 · two copper banks with different speed limits', 'ms355-48x2'),
    node('ap', 'AP-NORTH', 'Meraki-managed CW9166I · up to 5 GbE · 802.3at PoE+', 'cw9166i'),
    node('dashboard', 'MERAKI DASHBOARD', 'Port configuration and AP management status', 'dashboard'),
    node('client', 'WI-FI 6E TEST CLIENT', 'Authorized for PILOT-6E on tagged VLAN ' + clientVlan),
    node('server', 'PILOT FILE SERVICE', 'Internal HTTPS transfer target beyond the upstream link'),
    node('camera', 'LOBBY CAMERA', 'Existing gigabit link on camera VLAN 70', 'mv13-hw'),
  ],
  links: [
    { ...link('switch', 'ap', 'AP-NORTH · Cat6A with PoE+', upIf(connected)), connected },
    link('ap', 'dashboard', 'AP management · native VLAN ' + managementVlan, upIf(connected)),
    link('client', 'ap', 'PILOT-6E · 6 GHz', upIf(connected)),
    link('switch', 'server', 'Existing 10 GbE uplink · pilot VLAN ' + clientVlan),
    link('client', 'server', 'HTTPS pilot transfer', healthyIf(clientVlanAllowed)),
    link('switch', 'camera', 'Port ' + cameraPort + ' · 1 GbE and PoE · access VLAN 70'),
  ],
  controls: [
    patchCable('apLead', 'switch', 'AP-NORTH Cat6A lead · move the switch end', originalPort, 'copper',
      option(originalPort, 'Port ' + originalPort + ' · original 1 GbE AP trunk'),
      option(isolatedPort, 'Port ' + isolatedPort + ' · multigigabit test trunk'),
      option(preparedPort, 'Port ' + preparedPort + ' · reserved multigigabit AP port')),
    control('port30Profile', 'dashboard', 'Port ' + preparedPort + ' · trunk allowed VLANs (native ' + managementVlan + ')', 'staged',
      option('staged', 'VLAN ' + managementVlan + ' · staging'),
      option(authorizedProfile, 'VLANs ' + managementVlan + ' and ' + clientVlan + ' · pilot AP'),
      option('all', 'All VLANs')),
  ],
  diagnostics: [
    diagnostic('port-plan', 'switch', 'Read cable label, copper banks and trunk assignments', switchPorts),
    diagnostic('link-status', 'switch', 'Read the active AP port, negotiated speed and PoE', state => connected(state)
      ? 'AP-NORTH is the LLDP neighbor on port ' + state.apLead + '. Operational speed ' + linkRate(state) + ' Gb/s full duplex. PoE+ is delivering power. The AP is rated up to 25 W in this mode and USB is disabled.'
      : 'The AP lead is unplugged. There is no carrier or PoE to AP-NORTH.'),
    diagnostic('management', 'dashboard', 'Refresh AP-NORTH management status', state => connected(state)
      ? 'AP-NORTH has a fresh Dashboard check-in at 198.51.100.16 on native VLAN ' + managementVlan + '.'
      : 'AP-NORTH has no recent check-in. Its wired power and management connection are down.'),
    diagnostic('client-session', 'client', 'Reconnect to PILOT-6E and refresh the lease', radioSession),
    diagnostic('file-transfer', 'client', 'Download and verify a fresh test file over HTTPS', fileTransfer),
    diagnostic('camera-probe', 'camera', 'Open a fresh reference camera stream', () =>
      'The lobby camera is online on port ' + cameraPort + ' at 1 Gb/s with PoE and access VLAN 70. The authorized operator opens live playback and receives new frames.'),
  ],
  checks: [
    check('baseline', 'Record the original gigabit bottleneck and camera service', (_state, history) =>
      completedObservations(history.filter(event => event.state?.apLead === originalPort), 'port-plan', 'link-status', 'camera-probe'),
    'The tested Cat6A run negotiated 1 Gb/s on port ' + originalPort + '. The camera played with the AP on its original port.',
    'With the AP lead on port ' + originalPort + ', read the port plan and active link and open a reference camera stream.'),
    check('uplink-cutover', 'Verify the authorized 5 GbE PoE+ and VLAN handoff', (state, history) =>
      approvedCutover(state) && completedObservations(currentEvidence(history), 'port-plan', 'link-status'),
    'Port ' + preparedPort + ' negotiated 5 Gb/s with PoE+ and carries only the approved AP management and client VLANs.',
    'Set trunk port ' + preparedPort + ' to allow exactly VLANs ' + managementVlan + ' and ' + clientVlan + ', move the lead there, and reread the port plan and active link.'),
    check('pilot-service', 'Verify Dashboard, 6 GHz client service and live camera playback', (state, history) => {
      const evidence = currentEvidence(history);
      const session = evidence.findIndex(event => event.diagnosticId === 'client-session');
      return approvedCutover(state) && session >= 0 && completedObservations(evidence, 'management', 'camera-probe') &&
        completedObservations(evidence.slice(session + 1), 'file-transfer');
    }, 'Dashboard management is current, the 6 GHz client received its VLAN ' + clientVlan + ' lease and verified a fresh test file, and live camera playback still works.',
    'Refresh AP status, reconnect the 6 GHz client before the download, and open a new camera stream after the last change.'),
  ],
  resources: [
    { label: 'Cisco Meraki MS355 hardware guide and MS355-48X2 panel', url: 'https://documentation.meraki.com/Switching/MS_-_Switches/Install_and_Get_Started/Installation_Guides/MS355_Series_Installation_Guide' },
    { label: 'Cisco Meraki MS355 specifications and multigigabit cabling', url: 'https://documentation.meraki.com/Switching/MS_-_Switches/Product_Information/Overviews_and_Datasheets/MS355_Datasheet' },
    { label: 'Cisco Meraki CW9166 PoE, wired rates and radio capabilities', url: 'https://documentation.meraki.com/Wireless/Product_Information/Overviews_and_Datasheets/CW9166_Datasheet' },
    { label: 'Meraki Dashboard switch port configuration', url: 'https://documentation.meraki.com/Switching/MS_-_Switches/Design_and_Configure/Configuration_Guides/Port_and_VLAN_Configuration/Switch_Ports' },
    { label: 'Cisco Meraki WPA3 on 6 GHz wireless networks', url: 'https://documentation.meraki.com/Wireless/Design_and_Configure/Configuration_Guides/Encryption_and_Authentication/WPA3_Encryption_and_Configuration_Guide' },
    { label: 'Cisco Meraki MV13 Ethernet and PoE requirements', url: 'https://documentation.meraki.com/IoT/MV_-_Smart_Cameras/Install_and_Get_Started/MV44X_Installation_Guide/MV13_Installation_Guide' },
  ],
});
