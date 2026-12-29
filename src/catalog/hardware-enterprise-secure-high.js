const install8300 = 'https://www.cisco.com/c/en/us/td/docs/routers/secure-routers/sec-8300-series/hardware_installation-guide/secure-8300-series-hig/introduction-8300-series-secure-routers/chassis-information.html';
const install8400 = 'https://www.cisco.com/c/en/us/td/docs/routers/secure-routers/sec-8400-series/hardware-installation-guide/c8400-g2-hardware-installation-guide/intro-cisco-8400-series-secure-routers/';
const install8500 = 'https://www.cisco.com/c/en/us/td/docs/routers/secure-routers/sec-8500-series/hardware-installation-guide/cisco-8500-series-secure-router-HIG/introduction-c8500/chassis-views.html';
const configure8500 = 'https://www.cisco.com/c/en/us/td/docs/routers/secure-routers/sec-8500-series/secure-8500-software-config-guide/bay-configuration.html';
const install8600 = 'https://www.cisco.com/c/en/us/td/docs/routers/secure-routers/sec-8600-series/hardware-installation-guide/secure-8600-series-hig/introduction-to-cisco-8600-series-secure-routers/chassis-views.html';
const merakiInstall = 'https://documentation.meraki.com/SASE_and_SD-WAN/MX/Install_and_Get_Started/Installation_Guides/';

function part(label, detail, note, connector, {role = 'data', side = 'front', count = 1, ...position}) {
  return {entry:[label, detail, note], bank:{connector, role, side, count, ...position}};
}

function optics(label, detail, note, connector, count, x, span, rows = 2, y = 0) {
  return part(label, detail, note, connector, {count, x, y, span, rows});
}

function copper(label, detail, note, count, x, span) {
  return part(label, detail, note, 'RJ-45', {count, x, span, rows:2});
}

function management(x, y = 0, mx = false) {
  const note = mx
    ? 'Connect a laptop to the local status page for initial uplink setup and diagnostics. Use Meraki Dashboard for ongoing management.'
    : 'Connect this out-of-band management port to a dedicated management network. It is separate from the routed service interfaces.';
  return part('Management Ethernet', '1 × RJ-45 · 1 GbE', note, 'RJ-45', {role:'management', x, y, span:.052});
}

function consolePorts(x, y = 0, mx = false) {
  const note = mx
    ? 'The console supports local recovery functions such as factory reset. Carry out routine configuration in the Meraki Dashboard.'
    : 'Use a supported console cable for local setup or recovery without depending on a configured Ethernet path.';
  return part('Local console', 'RJ-45 serial or micro-USB', note, 'RJ-45',
    {role:'console', connectors:['RJ-45','Micro-USB'], count:2, x, y, span:.112, rows:2});
}

function usbStorage(x, y = 0, count = 1) {
  return part(count === 1 ? 'USB storage' : 'USB ports', count + ' × USB 3.0 Type-C',
    'Use supported USB storage for local service operations where enabled by the device software.', 'USB-C',
    {role:'storage', count, x, y, span:.052*count});
}

function expansion(label, detail, note, connector, side, x, span, y = 0, moduleHeight) {
  return part(label, detail, note, connector, {role:'expansion', side, x, y, span, moduleHeight});
}

function pim(side, x, span, note = 'Install a supported cellular module and antennas before using this slot for a secondary WAN path.') {
  return expansion('PIM slot', '1 × Pluggable Interface Module bay', note, 'PIM', side, x, span);
}

function m2Storage(x, y, span) {
  return expansion('M.2 storage slot', 'M.2 USB/NVMe card bay',
    'Install a supported M.2 storage option for the chassis and software release.', 'M.2', 'front', x, span, y, .23);
}

function supply(label, detail, note, side, count, x, span, y = 0, connector = 'Power supply bay') {
  return part(label, detail, note, connector, {role:'power', side, count, x, y, span});
}

function fanTray(x, span, detail) {
  return expansion('Cooling fan tray', detail,
    'Keep the intake and exhaust clear. Schedule a shutdown to service this field-replaceable tray.',
    'Fan module', 'rear', x, span, 0, .74);
}

function model(parentId, name, purpose, source, dimensions, parts) {
  return {
    parentId,
    product:{id:name.toLowerCase(), name, purpose, source},
    interfaces:parts.map(({entry})=>entry),
    panel:{faceplate:{...dimensions, banks:parts.map(({bank})=>bank)}},
  };
}

const rack = {rackUnits:1, widthInches:17.5, heightInches:1.73};
const matchOptic = 'Match the transceiver, link speed, and far-end device to the handoff.';
const separateFeeds = 'Use independent feeds for the redundant supply pair. Order matching, supported supply types.';

const c8375 = model('secure8300', 'C8375-E-G2',
  'Build a modular WAN edge for a large branch with built-in copper and optical links plus optional interface, service, and cellular modules.',
  install8300, {...rack, depthInches:16.25}, [
    copper('Copper WAN ports 0–1', '2 × 2.5 GbE · RJ-45',
      'Connect a multigigabit copper provider handoff or upstream device.', 2, -.47, .058),
    copper('Copper WAN ports 2–3', '2 × 2.5 GbE · RJ-45 with UPOE+',
      'These two copper ports support UPOE+ with the appropriate PoE power supplies and power budget.', 2, -.33, .058),
    optics('Optical WAN ports 4–5', '2 × 1/10 GbE · SFP/SFP+', matchOptic, 'SFP+', 2, -.19, .063),
    expansion('NIM slot', '1 × Network Interface Module bay',
      'Fit a supported network interface module for additional branch connectivity.', 'NIM', 'front', .12, .20, .22, .49),
    expansion('SM slot', '1 × Service Module bay',
      'Fit a supported service module when the design needs additional switching, voice, or WAN interfaces.',
      'SM', 'front', .63, .33),
    pim('rear', .38, .15),
    management(-.77, -.33),
    consolePorts(-.61),
    usbStorage(-.91, .34),
    m2Storage(.12, -.75, .15),
    supply('Power supply 1', 'Rear field-replaceable AC/DC supply',
      '400 W AC is standard. Cisco also lists 760 W AC for PoE and 500 W DC. ' + separateFeeds, 'rear', 1, -.77, .21),
    supply('Power supply 0', 'Rear field-replaceable AC/DC supply',
      'Use the supported supply pair and verify the PoE budget for any powered endpoints.', 'rear', 1, .78, .21),
    fanTray(-.20, .31, 'Rear tray with three internal fans'),
  ]);

function fixedBranch(mx = false) {
  const name = mx ? 'C8355-G2-MX' : 'C8355-G2';
  const purpose = mx
    ? 'Connect a large branch to Meraki Dashboard with dedicated optical WAN uplinks and a mixed-media LAN.'
    : 'Connect a large branch with built-in copper and optical WAN and LAN interfaces and a single cellular expansion slot.';
  const source = mx ? merakiInstall + 'C8355-G2-MX_Installation_Guide' : install8300;
  return model('secure8300', name, purpose, source, {...rack, depthInches:11.49}, [
    copper(mx ? 'Multigigabit LAN' : 'Multigigabit WAN and flex ports',
      '4 × 5 GbE · RJ-45 with UPOE+ capability',
      mx
        ? 'Four LAN ports serve downstream devices. Confirm PoE availability on your MX firmware and use the supported 230 W adapter for powered endpoints.'
        : 'Two ports are WAN and two are flex. All four are UPOE+ capable with the appropriate PoE power adapter and budget.',
      4, -.49, .15),
    copper(mx ? 'Gigabit LAN' : 'Gigabit flex ports', '2 × 1 GbE · RJ-45',
      mx ? 'Connect a copper LAN device such as an access switch.' : 'Assign a supported flex role for these two copper ports in the branch design.',
      2, -.27, .067),
    optics('Optical WAN ports', '2 × 1/10 GbE · SFP/SFP+',
      mx ? 'Port 9 is WAN 1 and provides the initial Dashboard connection. Port 8 becomes available after Dashboard provisioning.' : matchOptic,
      'SFP+', 2, .03, .083),
    optics(mx ? 'Optical LAN or additional uplinks' : 'Optical LAN ports', '2 × 1/10 GbE · SFP/SFP+',
      mx ? 'Ports 6 and 7 serve the LAN or can become WAN 4 and WAN 3 with MultiWAN enabled.' : 'Connect a downstream switch over a supported optical or direct-attach link.',
      'SFP+', 2, -.10, .083),
    pim('front', .78, .20,
      mx
        ? 'This is the physical pluggable interface bay. Check Meraki firmware and supported hardware before planning a modem deployment.'
        : 'Add a supported cellular modem and antennas to make this expansion slot available as an alternate transport.'),
    management(.37, .36, mx),
    consolePorts(.24, 0, mx),
    usbStorage(.49),
    supply('External adapter inputs', '2 × front external DC power inputs',
      'Connect the specified external AC adapters. Cisco lists 110 W as standard and 230 W as the PoE option. The chassis uses passive cooling.',
      'front', 2, -.78, .14, 0, 'DC'),
  ]);
}

function campusRouter(name, larger, mx = false) {
  const purpose = mx
    ? 'Use Meraki Dashboard to manage the campus WAN edge or VPN concentrator. The appliance has fixed 1, 10, and 25 GbE optical interfaces.'
    : 'Terminate the secure campus WAN on a fixed 1 RU router with 1, 10, and 25 GbE optical interfaces.';
  const source = mx ? merakiInstall + 'C8455-G2-MX_Installation_Guide'
    : install8400 + (larger ? 'chassis-views-c4875-g2.html' : 'chassis-views-c8455-g2.html');
  const supportNote = mx ? 'Connect a downstream switch using a supported optic.' : matchOptic;
  const powerOptions = mx
    ? 'Two 250 W AC power supplies ship with the appliance. Connect them to independent feeds where available.'
    : (larger ? '400 W' : '250 W') + ' AC is standard. 400 W DC and 400 W high-voltage options are also listed. ' + separateFeeds;
  return model('secure8400', name, purpose, source, {...rack, depthInches:larger ? 16.25 : 12}, [
    optics(mx ? 'Gigabit optical LAN' : 'Optical service ports 0–7', '8 × 1 GbE · SFP',
      supportNote, 'SFP', 8, -.34, .27),
    optics(mx ? '10 GbE optical LAN or WAN' : 'Optical service ports 8–' + (larger ? 15 : 9),
      (larger ? '8' : '2') + ' × 1/10 GbE · SFP/SFP+',
      mx ? 'Ports 8 and 9 serve the LAN or can become WAN 4 and WAN 3 with MultiWAN enabled.' : matchOptic,
      'SFP+', larger ? 8 : 2, larger ? .05 : -.015, larger ? .27 : .071),
    optics(mx ? '25 GbE optical WAN' : 'Optical service ports ' + (larger ? '16–19' : '10–11'),
      (larger ? '4' : '2') + ' × 10/25 GbE · SFP28',
      mx ? 'Port 11 is fixed as WAN 1 and provides the initial Dashboard connection. Port 10 becomes available after Dashboard provisioning.' : matchOptic,
      'SFP28', larger ? 4 : 2, larger ? .39 : .16, larger ? .15 : .071),
    management(-.73, .34, mx),
    consolePorts(-.87, 0, mx),
    usbStorage(-.73, -.37),
    m2Storage(.68, 0, .13),
    supply('Left rear power supply', 'Field-replaceable power supply', powerOptions, 'rear', 1, -.76, .22),
    supply('Right rear power supply', 'Field-replaceable power supply', powerOptions, 'rear', 1, .76, .22),
    fanTray(0, .49, 'Rear airflow grille for the internal four-fan assembly'),
  ]);
}

const aggregationPower = [
  supply('Redundant rear power', '2 × rear power entry module bays',
    'Cisco lists 750 W AC and 950 W DC supplies. ' + separateFeeds, 'rear', 2, .42, .50),
  fanTray(-.44, .37, 'Rear field-replaceable chassis cooling assembly'),
];

const c8550 = model('secure8500', 'C8550-G2',
  'Aggregate optical WAN and VPN connections at a data center or colocation hub with twelve fixed 1/10 GbE interfaces.',
  install8500, {...rack, depthInches:18.46}, [
    optics('Bay 0 optical WAN', '12 × 1/10 GbE · SFP/SFP+',
      'Terminate optical WAN, campus, or hub-facing links on ports 0/0/0 through 0/0/11. ' + matchOptic,
      'SFP+', 12, -.04, .43),
    management(-.73, .34),
    consolePorts(-.61),
    usbStorage(-.84),
    ...aggregationPower,
  ]);

const c8570 = model('secure8500', 'C8570-G2',
  'Aggregate WAN and VPN traffic over configurable 1, 10, 40, and 100 GbE port groups. Choose bay modes within the 240 GbE front-panel limit.',
  configure8500, {...rack, depthInches:18.46}, [
    optics('Bay 2 40/100 GbE port', '1 × 40/100 GbE · QSFP28',
      'Bay 2 can use this port at 100 GbE by itself or operate all three Bay 2 ports at 40 GbE.',
      'QSFP28', 1, -.44, .064, 1),
    optics('Bay 2 40 GbE ports', '2 × 40 GbE · QSFP+',
      'These two ports become available alongside the Bay 2 QSFP28 port in 40 GbE mode.',
      'QSFP+', 2, -.29, .12, 1),
    optics('Bay 1 40/100 GbE port', '1 × 40/100 GbE · QSFP28',
      'This cage and the four Bay 1 SFP+ cages use mutually exclusive modes. Selecting 100 GbE also disables the eight Bay 0 interfaces.',
      'QSFP28', 1, -.06, .071, 1),
    optics('Bay 1 1/10 GbE ports', '4 × 1/10 GbE · SFP/SFP+',
      'All four cages are available in Bay 1 10 GbE mode. In 40 or 100 GbE mode traffic uses the Bay 1 QSFP28 cage instead.',
      'SFP+', 4, .15, .14),
    optics('Bay 0 1/10 GbE ports', '8 × 1/10 GbE · SFP/SFP+',
      'These ports serve optical WAN links when Bay 1 operates at 10 or 40 GbE. Bay 1 100 GbE mode takes all eight Bay 0 interfaces offline.',
      'SFP+', 8, .58, .27),
    management(-.75, .34),
    consolePorts(-.62),
    usbStorage(-.86),
    ...aggregationPower,
  ]);

const c8650 = model('support-router-secure8600', 'C8650-G2',
  'Aggregate high-density WAN and VPN traffic at a data center or colocation site with twenty 1/10 GbE and six 40/100 GbE interfaces.',
  install8600, {rackUnits:3, widthInches:17.25, heightInches:5.22, depthInches:26.85}, [
    optics('Bay 0 optical WAN', '20 × 1/10 GbE · SFP/SFP+',
      'All twenty cages can operate alongside the six Bay 1 cages.',
      'SFP+', 20, -.02, .50, 2, .53),
    optics('Bay 1 optical WAN', '6 × 40/100 GbE · QSFP28',
      'Select supported 40 or 100 GbE optics for each port. The C8650-G2 does not support breakout cables.',
      'QSFP28', 6, .72, .21, 2, .53),
    management(-.67, .72),
    consolePorts(-.82, .58),
    usbStorage(-.67, .29, 2),
    supply('Standard power supplies', '3 × front AC power supplies',
      'Cisco lists three 1100 W AC supplies as standard for N+1 redundancy and three 950 W DC supplies as a matching alternative.',
      'front', 3, -.64, .31, -.54),
    expansion('Optional fourth power bay', '1 × front power supply bay',
      'A fourth matching supply increases redundancy to N+2. The standard three-supply view shows this bay without a power inlet.',
      'Power supply bay', 'front', -.23, .105, -.54),
    expansion('Rear cooling bank', 'Hot-swappable system fan modules',
      'The port side is the air intake and the rear is the exhaust. Use fan and supply modules with matching airflow.',
      'Fan module', 'rear', 0, .84, 0, .75),
  ]);

export const enterpriseSecureHighModels = [
  c8375,
  fixedBranch(),
  campusRouter('C8455-G2', false),
  campusRouter('C8475-G2', true),
  c8550,
  c8570,
  c8650,
  fixedBranch(true),
  campusRouter('C8455-G2-MX', false, true),
];
