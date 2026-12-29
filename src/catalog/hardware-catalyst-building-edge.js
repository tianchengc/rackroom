const buildingSeries = 'support-switches-catalyst-digital-building-series-switches';
const microSeries = 'support-switches-catalyst-micro-switches';
const buildingSheet = 'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-digital-building-series-switches/datasheet-c78-738206.html';
const microGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst_microswitches/hardware/install/b-micro-hig/m-micro-product-overview.html';

function part(label, medium, detail, connector, bank) {
  return { connection: [label, medium, detail], geometry: { side: 'front', count: 1, connector, ...bank } };
}

function exhibit(parentId, name, purpose, source, [heightInches, widthInches, depthInches], mounting, parts) {
  return {
    parentId,
    product: { id: name.toLowerCase(), name, purpose, source },
    layout: 'compact',
    interfaces: parts.map(({ connection }) => connection),
    panel: { faceplate: { heightInches, widthInches, depthInches, mounting, banks: parts.map(({ geometry }) => geometry) } },
  };
}

function modeButton(detail, x) {
  return part('Mode button', 'Front status controls', detail, 'Mode button',
    { role: 'button', buttonSize: .028, x, y: -.02, span: .06 });
}

function usbConsole({ side = 'front', x, y, span }) {
  return part('USB console', 'Micro-USB Type B · local console',
    'Connect a supported console cable for direct IOS access when the switch is unreachable over the network.',
    'Micro-USB Type B', { role: 'console', side, x, y, span });
}

function storage(connector, { side = 'front', x, y, span }) {
  return part('Removable flash', `${connector} · boot and configuration files`,
    'Use supported removable storage for switch configuration and images, including a compatible switch replacement.',
    connector, { role: 'storage', side, x, y, span });
}

function buildingSwitch(name, purpose, power, perPort, budget) {
  return exhibit(buildingSeries, name, purpose, buildingSheet, [2.75, 11.07, 8.72], 'Ceiling, cabinet or rack accessory', [
    part('Powered building downlinks', `8 × RJ-45 · 10/100 Mb/s · ${power}`,
      `Connect compatible fixtures, sensors, phones or building controllers. Each port can supply up to ${perPort} W from a ${budget} W shared budget.`,
      'RJ-45', { role: 'data', count: 8, rows: 2, x: -.57, y: 0, span: .40 }),
    part('Building network uplinks', '2 × RJ-45 · 10/100/1000 Mb/s',
      'Connect to the building distribution network so powered endpoints can reach controllers and management services.',
      'RJ-45', { role: 'data', count: 2, rows: 2, x: -.02, y: 0, span: .10 }),
    usbConsole({ x: .16, y: .47, span: .075 }),
    part('USB storage port', 'USB Type A · file system',
      'Attach supported USB media for local switch file operations.',
      'USB-A', { role: 'storage', x: .32, y: .47, span: .075 }),
    part('Serial console', 'RJ-45 · serial',
      'Attach the serial console cable for local IOS management. Use the uplink jacks for Ethernet.',
      'RJ-45', { role: 'console', x: .23, y: -.44, span: .095 }),
    storage('SD card', { x: .55, y: .47, span: .095 }),
    part('Data and PoE indicators', 'Front link, speed, power and system indicators',
      'Use the selected indicator mode to check link and PoE status separately while testing a fixture.',
      'Status LED', { role: 'indicator', count: 5, x: .58, y: -.32, span: .21 }),
    modeButton('Wake the indicator panel or switch between status and speed modes.', .90),
    part('AC power inlet', 'Proprietary mating AC connector',
      'The switch mates with an approved powered mount. The direct-wire flex mount supports 100–277 VAC. The IEC C14 flex mount and five-switch rack mount support 100–240 VAC.',
      'Proprietary AC connector', { role: 'power', side: 'rear', x: .11, y: -.34, span: .17, moduleHeight: .41 }),
  ]);
}

const sfpNote = 'Use a supported Gigabit SFP and match the fiber type and reach at the other end.';
const microPoeNote = 'Connect compatible phones, cameras or access points. Each port supports up to 30 W of PoE+ with sufficient shared power.';

function microDownlinks(detail, x, span) {
  return part('Powered room downlinks', '4 × RJ-45 · 10/100/1000 Mb/s · PoE+', detail,
    'RJ-45', { role: 'data', count: 4, x, y: 0, span });
}

function wallJackSwitch(name, purpose, copper, mounting) {
  const left = { side: 'left', x: -.02, span: .24 };
  return exhibit(microSeries, name, purpose, microGuide, [1.79, 3.54, 3.10], mounting, [
    microDownlinks(`${microPoeNote} Supported 74 W and 80 W Cisco adapters provide 62 W for PoE. A supported 65 W adapter provides 50 W.`, -.09, .77),
    modeButton('Turn on the status LEDs to check the individual room links and power state.', .89),
    part(copper ? 'Copper uplink' : 'Upper fiber uplink', copper ? 'RJ-45 · 10/100/1000 Mb/s' : 'SFP · 1 Gb/s',
      copper ? 'Connect to an upstream copper switch port for Ethernet data. Local DC powers this model.' : sfpNote,
      copper ? 'RJ-45' : 'SFP', { ...left, role: 'data', y: .53 }),
    part(copper ? 'Fiber uplink' : 'Lower fiber uplink', 'SFP · 1 Gb/s', sfpNote,
      'SFP', { ...left, role: 'data', y: -.55 }),
    part('DC adapter input', '53 VDC · two-pin Molex connector',
      'Use an approved external AC-to-DC adapter. Check the selected supply rating in IOS and the available downstream PoE budget.',
      'Two-pin Molex DC connector', { role: 'power', side: 'left', x: -.68, y: -.55, span: .21 }),
    usbConsole({ side: 'left', x: .61, y: .36, span: .16 }),
    storage('microSD card', { side: 'left', x: .61, y: -.58, span: .17 }),
  ]);
}

const comboNote = 'The copper jack and SFP cage share one logical uplink. Select the medium using the interface media-type command. This combo uplink carries data only.';

const desktopMicro = exhibit(microSeries, 'CMICR-4PT',
  'Power desk-side endpoints over Ethernet and charge USB-C devices. Trace the incoming power before allocating the shared downstream budget.',
  microGuide, [1.77, 6, 5.29], 'Desktop or surface mount', [
    microDownlinks(`${microPoeNote} The downstream PoE and USB-C budget depends on the DC adapter and incoming PoE.`, .16, .53),
    part('USB-C charging outputs', '2 × USB-C · up to 60 W per port when available',
      'Charge compatible USB-C devices. These two ports share available power with PoE when both outputs are used. The Cisco 80 W adapter alone offers a 55 W shared budget. An 80 W adapter plus a 90 W uplink source raises the shared budget to 90 W.',
      'USB-C', { role: 'power', count: 2, x: -.65, y: 0, span: .26 }),
    modeButton('Turn on the switch LEDs and check Ethernet and power status.', .89),
    part('Powered-device uplink', 'RJ-45 · 10/100/1000 Mb/s · PoE input',
      'Connect a compatible upstream power-sourcing switch to deliver data and PoE into this switch. A 60 W UPOE uplink alone leaves 29 W for PoE-only endpoints or 23 W shared with USB-C.',
      'RJ-45', { role: 'data', side: 'rear', x: -.01, y: -.46, span: .14 }),
    part('Combo uplink · copper jack', 'RJ-45 · 10/100/1000 Mb/s', comboNote,
      'RJ-45', { role: 'data', side: 'rear', x: -.35, y: -.46, span: .14 }),
    part('Combo uplink · optical cage', 'SFP · 1 Gb/s', `${comboNote} ${sfpNote}`,
      'SFP', { role: 'data', side: 'rear', x: -.69, y: -.46, span: .14 }),
    part('Auxiliary DC input', '53 VDC · external AC-to-DC adapter',
      'The adapter can power the switch alone or supplement the powered Ethernet uplink. With both the 80 W adapter and a 90 W uplink source the PoE-only budget is 120 W.',
      'Two-pin Molex DC connector', { role: 'power', side: 'rear', x: -.67, y: .49, span: .18, moduleHeight: .31 }),
    storage('microSD card', { side: 'rear', x: .38, y: -.46, span: .15 }),
    usbConsole({ side: 'rear', x: .76, y: -.46, span: .13 }),
  ]);

export const catalystBuildingEdgeModels = [
  buildingSwitch('CDB-8U', 'Place the switch close to network-powered lighting and controls that require up to 60 W per port.', 'Cisco UPOE', 60, 480),
  buildingSwitch('CDB-8P', 'Power compatible PoE+ lighting, occupancy sensors and room devices, then connect them to building distribution.', 'PoE+', 30, 240),
  wallJackSwitch('CMICR-4PC', 'Install a compact access switch at a wall jack or DIN rail, with one copper and one fiber path to the upstream network.', true, 'DIN rail'),
  wallJackSwitch('CMICR-4PS', 'Bring two fiber uplinks to an access switch that fits in a wall jack or compatible cable duct.', false, 'Wall mount'),
  desktopMicro,
];
