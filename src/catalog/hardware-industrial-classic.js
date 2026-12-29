const sources = {
  ie2000: 'https://www.cisco.com/c/en/us/products/collateral/switches/industrial-ethernet-2000-series-switches/datasheet-c78-730729.html',
  ie2000u: 'https://www.cisco.com/c/en/us/td/docs/switches/connectedgrid/ie2000u/hardware/installation/guide/IE2000u/HIGOVERV.html',
  ip67: 'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie2000/hardware/installation/guideIP67/ie2k-ip67-higNew/HIGOVERV.html',
  ie3000: 'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie3000/hardware/installation/guide/IE3000HIG/HIGOVERV.html',
};

function part(label, medium, detail, geometry) {
  return { connection: [label, medium, detail], bank: { side: 'front', count: 1, ...geometry } };
}

function model(parentId, name, purpose, source, dimensions, mounting, parts) {
  const [heightInches, widthInches, depthInches] = dimensions;
  return {
    parentId,
    product: { id: name.toLowerCase(), name, purpose, source },
    layout: 'switch',
    interfaces: parts.map(({ connection }) => connection),
    panel: { faceplate: { heightInches, widthInches, depthInches, mounting, banks: parts.map(({ bank }) => bank) } },
  };
}

const fastEthernet = '100 Mb/s';
const gigabitEthernet = '1 Gb/s';
const comboDetail = 'The matching copper jack and SFP cage share one logical port. Choose one medium for each uplink.';
const fiberDetail = 'Select a supported industrial SFP and match the optical rate, fiber and reach at both ends.';

function downlinks(count, { connector = 'RJ-45', poe = false, x = .42, y = -.29, span = .50, rows = Math.ceil(count / 4) } = {}) {
  const medium = connector === 'SFP' ? 'SFP · 100 Mb/s' : `${connector} · 10/100 Mb/s`;
  const detail = poe
    ? 'Carry data and supply power to a compatible endpoint. Check the shared PoE budget and the approved DC supply.'
    : connector === 'SFP' ? fiberDetail : 'Connect a controller, operator display or other Ethernet endpoint to the assigned VLAN.';
  return part(poe ? 'PoE downlinks' : 'Ethernet downlinks', `${count} × ${medium}${poe ? ' · PoE / PoE+' : ''}`, detail,
    { connector, role: 'data', count, rows, x, y, span });
}

function uplinkParts(type, rate, { x = .42, y = .76, span = .5, additional = false } = {}) {
  const combo = type === 'combo';
  const heading = additional ? 'Fast Ethernet combo uplinks' : 'Combo uplinks';
  const optics = [part(combo ? `${heading} · SFP cages` : additional ? 'Additional Fast Ethernet SFP cages' : 'Optical uplinks', `2 × SFP · ${rate}`,
    `${type === 'combo' ? `${comboDetail} ` : ''}${fiberDetail}`,
    { connector: 'SFP', role: 'data', count: 2, x, y, span })];
  const copper = [part(combo ? `${heading} · copper jacks` : 'Copper uplinks', `2 × RJ-45 · ${rate}`,
    combo ? comboDetail : 'Connect the cabinet switch to a distribution switch or neighboring cabinet over rated copper cabling.',
    { connector: 'RJ-45', role: 'data', count: 2, x, y: combo ? y - .29 : y, span })];
  if (combo) return [...optics, ...copper];
  return type === 'optical' ? optics : copper;
}

const dcInputs = part('Protected DC inputs', 'DC-A and DC-B · two external feeds',
  'In a redundant cabinet, connect separately protected DC sources. Either permitted feed can keep the switch running if the other fails.',
  { connector: 'Terminal block', role: 'power', count: 2, rows: 2, rowSpacing: .17, x: .72, y: .13, span: .30 });

const serial = part('Serial console', 'RJ-45 · RS-232',
  'Connect a serial terminal or terminal server to reach the local IOS command-line interface.',
  { connector: 'RJ-45', role: 'console', x: .78, y: .77, span: .23 });

const miniUsb = part('USB console', 'USB Mini-B',
  'Connect a USB console cable to reach the local CLI. Check the active console before investigating a silent terminal.',
  { connector: 'Mini-USB Type B', role: 'console', x: .29, y: .77, span: .23 });

const sdCard = part('Removable flash', 'SD card slot',
  'Access the supported removable flash card for image and configuration file operations.',
  { connector: 'SD card', role: 'storage', x: .29, y: -.78, span: .23 });

const alarm = part('Alarm connector', 'Two dry-contact inputs and one relay output',
  'Monitor a contact from cabinet equipment or report a configured switch fault to an external alarm circuit.',
  { connector: 'Terminal block', role: 'alarm', x: .80, y: -.55, span: .24 });

function protectiveGround(x, y) {
  return part('Protective ground', 'Chassis bond point',
    'Identify the dedicated chassis bonding point and follow the installation guide and cabinet grounding plan.',
    { connector: 'Ground screw', role: 'button', buttonSize: .028, x, y, span: .08 });
}

const dedicated2000PoeSource = part('PoE power input', '48 or 54 VDC · separate terminal block',
  'Provide approved DC power to the PoE circuit separately from the main switch feeds. Size the supply for the endpoints and installation.',
  { connector: 'Terminal block', role: 'power', x: -.75, y: -.91, span: .21 });

const compactIe2000 = [5.1, 2.95, 4.51];
const opticalIe2000 = [5.1, 3.15, 4.51];
const shortIe2000 = [5.1, 3.6, 4.51];
const deepIe2000 = [5.1, 3.6, 5.26];
const largeIe2000 = [5.1, 5, 5.26];

function cabinet2000(name, purpose, dimensions, ports, { type, rate = fastEthernet, optical = false, extra = '', poe = false, utility = false }) {
  const primary = uplinkParts(type, rate, { x: extra || poe ? -.13 : -.43, y: -.44, span: extra || poe ? .25 : .50 });
  const secondary = extra ? uplinkParts(extra, fastEthernet, { x: -.72, y: -.44, span: .25, additional: true }) : [];
  const access = poe
    ? [downlinks(ports - 4, { x: -.65, y: .42, span: .36, rows: 2 }), downlinks(4, { poe, x: -.04, y: .30, span: .18, rows: 2 })]
    : [downlinks(ports, { connector: optical ? 'SFP' : 'RJ-45', x: -.43, y: .45 })];
  return model('ie2000', name, purpose, utility ? sources.ie2000u : sources.ie2000, dimensions, 'DIN rail', [
    ...primary, ...secondary, ...access, dcInputs, serial, miniUsb, alarm, sdCard, protectiveGround(.72, -.91),
    ...(poe ? [dedicated2000PoeSource] : []),
  ]);
}

const lanLite = ' The factory image is LAN Lite.';
const lanBase = ' The factory image is LAN Base.';
const basicCabinetForms = [
  ['4T', 'Connect four local copper devices and two Fast Ethernet copper paths.', compactIe2000, 4, { type: 'copper' }],
  ['4TS', 'Connect four local copper devices and two Fast Ethernet SFP paths.', compactIe2000, 4, { type: 'optical' }],
  ['4T-G', 'Connect four local copper devices and two Gigabit Ethernet copper paths.', compactIe2000, 4, { type: 'copper', rate: gigabitEthernet }],
  ['4TS-G', 'Connect four local copper devices and two Gigabit Ethernet SFP paths.', compactIe2000, 4, { type: 'optical', rate: gigabitEthernet }],
  ['4S-TS-G', 'Connect four Fast Ethernet SFP devices and two Gigabit Ethernet SFP paths.', opticalIe2000, 4, { type: 'optical', rate: gigabitEthernet, optical: true }],
  ['8TC', 'Connect eight copper devices and choose copper or SFP for each Fast Ethernet uplink.', shortIe2000, 8, { type: 'combo' }],
  ['8TC-G', 'Connect eight copper devices and choose copper or SFP for each Gigabit Ethernet uplink.', shortIe2000, 8, { type: 'combo', rate: gigabitEthernet }],
  ['16TC', 'Connect 16 copper devices with two Fast Ethernet combo uplinks and two additional Fast Ethernet SFP cages.', largeIe2000, 16, { type: 'combo', extra: 'optical' }],
].flatMap(([sku, purpose, dimensions, ports, options]) => [
  cabinet2000(`IE-2000-${sku}-L`, purpose + lanLite, dimensions, ports, options),
  cabinet2000(`IE-2000-${sku}-B`, purpose + lanBase, dimensions, ports, options),
]);

const geCombo = { type: 'combo', rate: gigabitEthernet };
const geComboWithSfp = { ...geCombo, extra: 'optical' };
const geComboWithPoe = { ...geCombo, poe: true };

const ie2000 = [
  ...basicCabinetForms,
  cabinet2000('IE-2000-8TC-G-E', 'Connect eight cabinet devices and synchronize supported devices using IEEE 1588 Precision Time Protocol.', deepIe2000, 8, geCombo),
  cabinet2000('IE-2000-8TC-G-N', 'Connect eight cabinet devices where IEEE 1588 timing and Layer 2 NAT are required.', deepIe2000, 8, geCombo),
  cabinet2000('IE-2000-16TC-G-L', 'Connect 16 cabinet devices over Fast Ethernet with two Gigabit combo uplinks and two Fast Ethernet SFP cages.' + lanLite, largeIe2000, 16, geComboWithSfp),
  cabinet2000('IE-2000-16TC-G-E', 'Connect 16 cabinet devices with IEEE 1588 timing and keep two Fast Ethernet SFP paths alongside the Gigabit uplinks.', largeIe2000, 16, geComboWithSfp),
  cabinet2000('IE-2000-16TC-G-N', 'Use Layer 2 NAT to connect a machine cell with overlapping addresses while preserving its local addresses.', largeIe2000, 16, geComboWithSfp),
  cabinet2000('IE-2000-16TC-G-X', 'Use the conformal-coated chassis when the cabinet design calls for added protection against contaminants.', largeIe2000, 16, geComboWithSfp),
  cabinet2000('IE-2000-16PTC-G-L', 'Power up to four compatible cabinet devices over Ethernet and attach up to 12 additional copper endpoints.' + lanLite, largeIe2000, 16, geComboWithPoe),
  cabinet2000('IE-2000-16PTC-G-E', 'Add four powered Fast Ethernet devices and IEEE 1588 timing support to a 16-port machine cell.', largeIe2000, 16, geComboWithPoe),
  cabinet2000('IE-2000-16PTC-G-NX', 'Add PoE, IEEE 1588 timing and Layer 2 NAT to a cabinet that calls for a conformal-coated switch.', largeIe2000, 16, geComboWithPoe),
];

const utilityCombo = { ...geCombo, utility: true };
const utilityDualCombo = { ...utilityCombo, extra: 'combo' };

const ie2000u = [
  cabinet2000('IE-2000U-4T-G', 'Connect four copper substation devices and two fixed copper Gigabit Ethernet paths.', compactIe2000, 4, { type: 'copper', rate: gigabitEthernet, utility: true }),
  cabinet2000('IE-2000U-4TS-G', 'Connect four copper substation devices to a utility network over two Gigabit SFP links.', compactIe2000, 4, { type: 'optical', rate: gigabitEthernet, utility: true }),
  cabinet2000('IE-2000U-4S-G', 'Attach four local devices with Fast Ethernet SFPs and choose two Gigabit SFP paths for upstream traffic.', opticalIe2000, 4, { type: 'optical', rate: gigabitEthernet, optical: true, utility: true }),
  cabinet2000('IE-2000U-8TC-G', 'Attach eight copper utility devices, with IEEE 1588 and Parallel Redundancy Protocol support.', deepIe2000, 8, utilityCombo),
  cabinet2000('IE-2000U-16TC-G', 'Attach 16 copper utility devices and choose the medium for the two Gigabit and two Fast Ethernet combo uplinks.', largeIe2000, 16, utilityDualCombo),
  cabinet2000('IE-2000U-16TC-G-X', 'Use the conformal-coated utility chassis with two Gigabit and two Fast Ethernet combo uplinks.', largeIe2000, 16, utilityDualCombo),
  cabinet2000('IE-2000U-16TC-GP', 'Add four powered Fast Ethernet ports in a utility cabinet, with IEEE 1588 and Parallel Redundancy Protocol support.', largeIe2000, 16, { ...utilityCombo, poe: true }),
];

function sealed2000(name, ports, dimensions, poePorts = 0) {
  const connector = 'M12 D-coded';
  const data = poePorts ? [
    downlinks(poePorts, { connector, poe: true, x: -.43, y: -.10, span: .44, rows: 2 }),
    downlinks(ports - poePorts, { connector, x: .43, y: -.10, span: .44, rows: 2 }),
  ] : [downlinks(ports, { connector, x: 0, y: -.10, span: .87, rows: 2 })];
  const mains = part('Sealed DC input', 'Mini-Change A-size · DC-A and DC-B',
    'The four-pole connector carries two DC feeds. Use the approved sealed cordset and separately protected sources. '
      + (poePorts ? 'The supply must also cover the endpoint power budget.' : 'Use a supply suitable for the chassis and installation.'),
    { connector: 'Mini-Change', role: 'power', x: -.67, y: .73, span: .17 });
  const console = part('Sealed serial console', 'M12 A-coded · RS-232',
    'Use the M12 serial console cable to configure the switch. Install the appropriate protective cap after use.',
    { connector: 'M12 A-coded', role: 'console', x: -.27, y: .73, span: .16 });
  const poweredPorts = poePorts ? [
    part('Alarm output', 'M12 A-coded · relay contact',
      'Wire the output relay into a compatible alarm circuit for local switch status.',
      { connector: 'M12 A-coded', role: 'alarm', x: .12, y: .73, span: .16 }),
    part('Gigabit copper uplinks', '2 × M12 X-coded · 10/100/1000 Mb/s',
      'Use compatible X-coded shielded cables to reach an upstream switch. The D-coded connectors serve the Fast Ethernet downlinks.',
      { connector: 'M12 X-coded', role: 'data', count: 2, x: .62, y: .73, span: .31 }),
  ] : [];
  const purpose = poePorts
    ? `Wall-mount a sealed switch for ${ports} Fast Ethernet devices with ${poePorts} powered connectors and two Gigabit copper uplinks.`
    : `Wall-mount a sealed switch and connect up to ${ports} Fast Ethernet devices using D-coded M12 cabling.`;
  return model('ie2000', name, purpose, sources.ip67, dimensions, 'Wall mount', [...data, ...poweredPorts, mains, console]);
}

const sealedIe2000 = [
  sealed2000('IE-2000-8T67-B', 8, [9.5, 9.32, 3.9]),
  sealed2000('IE-2000-16T67-B', 16, [9.5, 11.84, 3.2]),
  sealed2000('IE-2000-24T67-B', 24, [9.5, 14.76, 3.2]),
  sealed2000('IE-2000-8T67P-G-E', 8, [9.5, 9.32, 3.9], 4),
  sealed2000('IE-2000-16T67P-G-E', 16, [9.5, 11.84, 3.2], 8),
];

function ie3000Power(feed, relay, y) {
  return part(`Power ${feed} and ${relay} alarm`, 'Removable DC and relay terminal block',
    `This connector carries independently protected supply ${feed} and a separate ${relay} relay contact. A working second feed can keep the switch powered through a feed failure.`,
    { connector: 'Terminal block', role: 'power', x: -.64, y, span: .32 });
}

const ie3000Expansion = part('Right-side expansion interface', 'Cisco IEM-3000 module connector',
  'Power down the switch to install up to two supported expansion modules. Check the documented module order and provide a separate approved DC feed for each PoE module.',
  { connector: 'Expansion module', role: 'expansion', side: 'right', x: 0, y: 0, span: .62 });

function cabinet3000(name, ports, ipServices = false) {
  const purpose = `Connect ${ports} local Fast Ethernet devices, choose media on two Gigabit uplinks and add IEM-3000 modules. `
    + (ipServices ? 'The factory image is IP Services.' : 'The factory image is LAN Base.');
  return model('ie3000', name, purpose, sources.ie3000, [5.8, 6, 4.4], 'DIN rail', [
    downlinks(ports, { x: .45, y: -.34, rows: ports / 2 }),
    ...uplinkParts('combo', gigabitEthernet, { x: .45 }),
    ie3000Power('A', 'major', .82), ie3000Power('B', 'minor', .45),
    { ...serial, bank: { ...serial.bank, x: -.64, y: .05 } },
    protectiveGround(-.64, -.66),
    part('CompactFlash card', 'Bottom access slot',
      'Use a supported CompactFlash card to retain the switch image and configuration for compatible hardware replacement.',
      { connector: 'CompactFlash', role: 'storage', side: 'bottom', x: -.24, y: 0, span: .30 }),
    ie3000Expansion,
  ]);
}

const ie3000 = [
  cabinet3000('IE-3000-4TC', 4),
  cabinet3000('IE-3000-8TC', 8),
  cabinet3000('IE-3000-4TC-E', 4, true),
  cabinet3000('IE-3000-8TC-E', 8, true),
];

const moduleBackplane = part('Left-side module interface', 'IE 3000 chassis or adjoining IEM-3000 module',
  'Attach this module to a supported IE 3000 chassis or its first expansion module. The host handles forwarding and port configuration.',
  { connector: 'Expansion module', role: 'expansion', side: 'left', x: 0, y: 0, span: .62 });

function module3000(name, purpose, parts) {
  return model('industrial-classic-modules', name, purpose, sources.ie3000, [5.8, 3.5, 4.4], 'DIN rail', [...parts, moduleBackplane]);
}

function sfpExpansion(name, ports) {
  const placement = ports === 8 ? ' This module occupies the outermost position in a supported expansion stack.' : '';
  return module3000(name, `Add ${ports} Fast Ethernet SFP cages to a compatible IE 3000 installation.${placement}`, [
    part('Fast Ethernet SFP ports', `${ports} × SFP · 100BASE-X`, fiberDetail,
      { connector: 'SFP', role: 'data', count: ports, rows: ports / 2, x: 0, y: 0, span: .69 }),
  ]);
}

const modulePoeSource = part('Dedicated PoE DC input', '48–54 VDC · module terminal block',
  'Connect an approved dedicated source to this module. The Cisco 65 W supply supports up to four PoE devices or two PoE+ devices per module.',
  { connector: 'Terminal block', role: 'power', x: 0, y: .77, span: .42 });

const industrialClassicModules = [
  module3000('IEM-3000-8TM', 'Add eight Fast Ethernet copper ports to a compatible IE 3000 installation.', [
    downlinks(8, { x: 0, y: 0, span: .69, rows: 4 }),
  ]),
  module3000('IEM-3000-8FM', 'Add eight fixed 100BASE-FX ports for multimode fiber in an IE 3000 installation.', [
    part('Fixed optical ports', '8 × duplex LC · 100BASE-FX',
      'Use compatible multimode fiber and match the 100BASE-FX link at both ends. These optical interfaces are built in.',
      { connector: 'LC duplex', role: 'data', count: 8, rows: 4, x: 0, y: 0, span: .69 }),
  ]),
  sfpExpansion('IEM-3000-4SM', 4),
  sfpExpansion('IEM-3000-8SM', 8),
  module3000('IEM-3000-4PC', 'Add four powered Fast Ethernet ports for devices such as cameras or access points.', [
    downlinks(4, { poe: true, x: 0, y: -.16, span: .69, rows: 2 }), modulePoeSource,
  ]),
  module3000('IEM-3000-4PC-4TC', 'Add four powered and four standard Fast Ethernet ports on the same expansion module.', [
    downlinks(4, { poe: true, x: .47, y: -.25, span: .33, rows: 4 }),
    downlinks(4, { x: -.47, y: -.25, span: .33, rows: 4 }), modulePoeSource,
  ]),
];

export const installedIndustrialClassicModels = [
  ...ie2000, ...ie2000u, ...sealedIe2000, ...ie3000, ...industrialClassicModules,
];
