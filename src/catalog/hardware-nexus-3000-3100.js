const guide = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus3000/hw/installation/guide/b_n3000_hardware_install_guide/b_n3000_hardware_install_guide_chapter_01.html';
const dataSheets = 'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-3000-series-switches/';
const sheet3064 = `${dataSheets}data_sheet_c78-651097.html`;
const sheet3132 = 'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-3132q-switch/datasheet-c78-729482.html';
const sheet3172 = `${dataSheets}data_sheet_c78-729483.html`;

function part(label, medium, instruction, connector, placement) {
  return {
    detail: [label, medium, instruction],
    bank: { side: 'front', role: 'data', count: 1, connector, ...placement },
  };
}

function portBank(label, medium, instruction, connector, count, rows, x, span, { y = 0, rowSpacing = .36 } = {}) {
  return part(label, medium, instruction, connector, { count, rows, x, y, span, rowSpacing });
}

function service(side, { consoleX, managementX, usbX, consoleY = 0, managementY = 0, usbY = 0,
  usbCount = 1, secondManagement } = {}) {
  const management = [part('Management Ethernet', '1 × RJ-45 10/100/1000 out-of-band',
    'Patch the switch management interface to the administration network. Use the dedicated serial console for direct terminal access.',
    'RJ-45', { side, role: 'management', x: managementX, y: managementY, span: .038, markerScale: .57 })];
  if (secondManagement) {
    const { connector, x, y, note } = secondManagement;
    management.push(part('Secondary management position', `1 × ${connector}`, note,
      connector, { side, role: 'management', x, y, span: .038, markerScale: .57 }));
  }
  return [
    ...management,
    part('Serial console', '1 × RJ-45 RS-232',
      'Connect a terminal with the Cisco-compatible serial console cable to reach the NX-OS CLI during setup or recovery.',
      'RJ-45', { side, role: 'console', x: consoleX, y: consoleY, span: .038, markerScale: .57 }),
    part('USB host', `${usbCount} × USB Type-A`, 'Connect USB storage for supported local service operations.',
      'USB-A', { side, role: 'storage', x: usbX, y: usbY, count: usbCount, rows: usbCount, span: .037, rowSpacing: .19, markerScale: .57 }),
  ];
}

function powerAndFans(count, fanX, fanSpan, { powerX = 0, powerSpread = .84 } = {}) {
  return [
    part('Power supply bays', '2 × field-replaceable PSU bays · AC inlets shown',
      'Use a compatible supply to power the chassis. A second supply can maintain power through a module or feed failure. Match the airflow of the supplies to the cooling modules.',
      'IEC C14', { side: 'rear', role: 'power', x: powerX, count: 2, span: .25, spread: powerSpread, moduleHeight: .84 }),
    part(count === 1 ? 'Fan tray' : 'Fan modules', count === 1 ? '1 × field-replaceable fan tray' : `${count} × field-replaceable fans`,
      'Choose the supported port-side intake or exhaust arrangement for the rack and position the air intake toward the cold aisle.',
      'Fan module', { side: 'rear', role: 'expansion', x: fanX, count, span: fanSpan, moduleHeight: .84 }),
  ];
}

const smallChassisAir = powerAndFans(1, -.12, .49);
const midChassisAir = powerAndFans(4, -.12, .49);
const largeChassisAir = powerAndFans(2, 0, .64);
const air3172 = powerAndFans(4, -.10, .44, { powerX: -.11, powerSpread: .73 });
const smallChassisService = secondManagementNote => service('rear', {
  consoleX: .53, consoleY: .38, managementX: .41, managementY: .33, usbX: .53, usbY: -.38,
  secondManagement: { connector: 'RJ-45', x: .41, y: -.36, note: secondManagementNote },
});
const standardSmallService = smallChassisService('Check which management jack the installed NX-OS release supports before cabling the administration network.');
const rear3132 = service('rear', { consoleX: .41, consoleY: .40, managementX: .41, managementY: -.40, usbX: .55 });
const rear3172 = service('rear', { consoleX: .95, consoleY: .62, managementX: .95, usbX: .95, usbY: -.62 });
const front3164 = service('front', {
  consoleX: -.84, consoleY: .69, managementX: -.84, managementY: .28, usbX: -.94, usbY: .49, usbCount: 2,
});
const front31128 = service('front', {
  consoleX: -.96, consoleY: .63, managementX: -.95, managementY: -.43, usbX: -.93, usbY: .25, usbCount: 2,
});
const portBankVent = part('Vent between port banks', 'Front airflow grille',
  'Leave the grille clear. The installed fan and power supply variants determine whether this face takes in or exhausts air.',
  'Vent', { role: 'vent', x: .08, count: 18, span: .85, markerScale: .62 });

const optic10 = 'Connect supported 1/10 GbE optics or direct-attach links to servers and top-of-rack peers.';
const copper10 = 'Connect server copper Ethernet at a supported rate and verify the link speed at both ends.';
const qsfp40 = 'Use a supported 40 GbE optic or direct-attach link, or use an approved breakout cable and port mode for 4 × 10 GbE.';
const uplink40 = 'Connect the chassis to aggregation switches or fabric peers over supported 40 GbE media.';

function model(parentId, pid, name, purpose, source, ports, { depthInches = 19.7, rackUnits = 1, widthInches = 17.3, heightInches = 1.72 } = {}) {
  return {
    parentId,
    layout: 'aggregation',
    product: { id: pid.toLowerCase(), name: `Cisco Nexus ${name}`, purpose, source },
    path: ['Server, fabric or network peer', 'Front Ethernet bank', 'NX-OS switching and routing', 'Peer or uplink port'],
    interfaces: ports.map(({ detail }) => detail),
    panel: { faceplate: { rackUnits, widthInches, heightInches, depthInches, banks: ports.map(({ bank }) => bank) } },
  };
}

function legacy(pid, name, purpose, source, ports, dimensions) {
  return model('nexus3000', pid, name, purpose, source, ports, dimensions);
}

function series3100(pid, name, purpose, source, ports, dimensions) {
  return model('nexus3100', pid, name, purpose, source, ports, dimensions);
}

const uplink3064 = portBank('QSFP+ uplinks', '4 × 40 GbE QSFP+', qsfp40, 'QSFP+', 4, 2, .85, .14);
const optical3064 = [
  portBank('Optical host ports', '48 × 1/10 GbE SFP+', optic10, 'SFP+', 48, 2, -.14, .76),
  uplink3064, ...standardSmallService, ...smallChassisAir,
];

function copperPorts(licensed32, span = .76) {
  const entitlement = licensed32
    ? 'This chassis contains all 48 jacks. The factory license enables 32 copper ports. The 16-port upgrade license enables the rest. The QSFP+ uplinks are enabled with the base port entitlement.'
    : copper10;
  const medium = licensed32 ? '48 × 10GBASE-T RJ-45 · 32 enabled by factory license' : '48 × 10GBASE-T RJ-45';
  return portBank('Copper host ports', medium, entitlement, 'RJ-45', 48, 2, -.14 - (.76 - span)/2, span);
}

export const nexus3000Models = [
  legacy('N3K-C3016Q-40GE', '3016', 'Build a compact 40 GbE aggregation layer with sixteen front interfaces that can face either hosts or upstream switches.',
    `${dataSheets}data_sheet_c78-687506.html`, [
      portBank('40 GbE data ports', '16 × 40 GbE QSFP+', qsfp40, 'QSFP+', 16, 1, .07, .91),
      ...standardSmallService, ...smallChassisAir,
    ]),
  legacy('N3K-C3048TP-1GE', '3048TP', 'Connect copper Gigabit Ethernet servers at the top of rack and carry aggregate traffic over four separate 10 GbE uplinks.',
    `${dataSheets}data_sheet_c78-685363.html`, [
      portBank('Copper host ports', '48 × 10/100/1000BASE-T RJ-45', 'Connect legacy copper Ethernet hosts and check the negotiated link speed.', 'RJ-45', 48, 2, -.14, .76),
      portBank('Optical uplinks', '4 × 1/10 GbE SFP+', 'Connect upstream switches with supported SFP or SFP+ media.', 'SFP+', 4, 2, .85, .14),
      ...smallChassisService('This physically present secondary management jack is disabled on the 3048TP. Use the supported primary jack.'),
      ...smallChassisAir,
    ]),
  legacy('N3K-C3064PQ-10GE', '3064-E', 'Connect 1/10 GbE optical hosts and four 40 GbE uplinks on the enhanced-scale 3064 chassis.',
    `${dataSheets}eos-eol-notice-c51-736391.html`, optical3064),
  legacy('N3K-C3064PQ-10GX', '3064-X', 'Connect 1/10 GbE optical hosts to a low-latency top-of-rack switch with four 40 GbE uplinks.', sheet3064, optical3064),
  legacy('N3K-C3064TQ-10GT', '3064-T', 'Connect up to 48 copper 10 GbE servers and aggregate those links over four 40 GbE uplinks.',
    sheet3064, [copperPorts(false), uplink3064, ...standardSmallService, ...smallChassisAir], { depthInches: 22.45 }),
  legacy('N3K-C3064TQ-32T', '3064-32T', 'Recognize the license-limited copper 3064 and identify the four QSFP+ uplinks available with its factory configuration.',
    sheet3064, [copperPorts(true), uplink3064, ...standardSmallService, ...smallChassisAir], { depthInches: 22.45 }),
];

const q3132Ports = [
  portBank('Multiplexed SFP+ bank', '4 × 10 GbE SFP+ · shared with QSFP+ port 1',
    'These four cages share QSFP+ port 1 internally. Select the SFP+ bank or the first QSFP+ port for that connection in the supported port mode.',
    'SFP+', 4, 2, -.80, .12),
  portBank('QSFP+ fabric ports', '32 × 40 GbE QSFP+', qsfp40, 'QSFP+', 32, 2, .14, .81),
  ...rear3132, ...midChassisAir,
];

function front3172(host) {
  return [host, portBank('QSFP+ uplinks', '6 × 40 GbE QSFP+', qsfp40, 'QSFP+', 6, 2, .82, .18), ...rear3172, ...air3172];
}

const optical3172 = front3172(portBank('Optical host ports', '48 × 1/10 GbE SFP+', optic10, 'SFP+', 48, 2, -.16, .72));
const copper3172 = front3172(copperPorts(false, .72));

export const nexus3100Models = [
  series3100('N3K-C3132Q-40GE', '3132Q', 'Connect 40 GbE fabric peers on a compact switch and identify the optional SFP+ cages multiplexed with QSFP+ port 1.', sheet3132, q3132Ports),
  series3100('N3K-C3132Q-40GX', '3132Q-X', 'Recognize the 3132Q-X and its 4 GB of system memory. It keeps the shared front SFP+ and QSFP+ layout of the 3132Q.', sheet3132, q3132Ports),
  series3100('N3K-C3132Q-XL', '3132Q-XL', 'Recognize the 3132Q front port layout on the XL variant with 8 GB RAM and larger local storage.', sheet3132, q3132Ports),
  series3100('N3K-C3132C-Z', '3132C-Z', 'Connect 100 GbE peers and identify the two dedicated 1/10 GbE SFP+ interfaces beside the QSFP28 bank.', guide, [
    portBank('SFP+ data ports 33–34', '2 × 1/10 GbE SFP+', optic10, 'SFP+', 2, 2, -.83, .07),
    portBank('QSFP28 fabric ports 1–32', '32 × 100 GbE QSFP28', 'Use supported 40/100 GbE optics or direct-attach links. Check supported breakout profiles and NX-OS release before selecting a lane rate.', 'QSFP28', 32, 2, .10, .84),
    ...service('rear', { consoleX: .40, consoleY: .38, managementX: .40, managementY: -.38, usbX: .59,
      secondManagement: { connector: 'SFP', x: .51, y: 0, note: 'Use a supported SFP and fiber when the out-of-band administration network uses optical Ethernet.' } }),
    ...midChassisAir,
  ], { depthInches: 18.5 }),
  series3100('N3K-C3164Q-40GE', '3164Q', 'Aggregate up to 64 native 40 GbE links on the 2 RU 3164Q. Find the console, USB and out-of-band Ethernet beside the data bank.',
    `${dataSheets}datasheet-c78-731524.html`, [
      portBank('Upper QSFP+ fabric bank', '32 × 40 GbE QSFP+', qsfp40, 'QSFP+', 32, 2, .10, .85, { y: .61, rowSpacing: .18 }),
      portBank('Lower QSFP+ fabric bank', '32 × 40 GbE QSFP+', qsfp40, 'QSFP+', 32, 2, .10, .85, { y: -.61, rowSpacing: .18 }),
      portBankVent, ...front3164, ...largeChassisAir,
    ], { rackUnits: 2, widthInches: 17.4, heightInches: 3.5, depthInches: 22.3 }),
  series3100('N3K-C3172PQ-10GE', '3172PQ', 'Connect 10 GbE optical hosts and 40 GbE fabric links with the SFP+ 3172 variant.', sheet3172, optical3172),
  series3100('N3K-C3172PQ-XL', '3172PQ-XL', 'Recognize the 3172PQ optical layout on the XL chassis with 8 GB RAM and larger bootflash.', sheet3172, optical3172),
  series3100('N3K-C3172TQ-10GT', '3172TQ', 'Connect 48 copper 10 GbE hosts to six 40 GbE QSFP+ links in one rack unit.', sheet3172, copper3172),
  series3100('N3K-C3172TQ-32T', '3172TQ-32T', 'Identify the full 48-jack 3172TQ faceplate on the factory 32-port SKU and its six enabled QSFP+ uplinks.',
    sheet3172, front3172(copperPorts(true, .72))),
  series3100('N3K-C3172TQ-XL', '3172TQ-XL', 'Identify the copper 3172 layout on the XL chassis with 8 GB RAM and larger bootflash.', sheet3172, copper3172),
  series3100('N3K-C31128PQ-10GE', '31128PQ', 'Consolidate up to 96 optical 10 GbE hosts and eight 40 GbE uplinks in a 2 RU top-of-rack switch.',
    'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-31128pq-switch/datasheet-c78-734585.html', [
      portBank('Upper optical host bank', '48 × 1/10 GbE SFP+', optic10, 'SFP+', 48, 2, -.02, .81, { y: .61, rowSpacing: .18 }),
      portBank('Upper QSFP+ uplink bank', '4 × 40 GbE QSFP+', uplink40, 'QSFP+', 4, 2, .94, .11, { y: .61, rowSpacing: .18 }),
      portBank('Lower optical host bank', '48 × 1/10 GbE SFP+', optic10, 'SFP+', 48, 2, -.02, .81, { y: -.61, rowSpacing: .18 }),
      portBank('Lower QSFP+ uplink bank', '4 × 40 GbE QSFP+', uplink40, 'QSFP+', 4, 2, .94, .11, { y: -.61, rowSpacing: .18 }),
      portBankVent, ...front31128, ...largeChassisAir,
    ], { rackUnits: 2, widthInches: 17.4, heightInches: 3.5, depthInches: 22.3 }),
];
