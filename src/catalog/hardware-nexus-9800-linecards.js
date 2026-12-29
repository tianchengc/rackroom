const dataSheet = 'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-9000-series-switches/nexus9800-series-switches-ds.html';
const portMap = 'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-9000-series-switches/nexus-9800-series-switches-wp.html';
const release107 = 'https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus9000/107x/release-notes/cisco-n9000-series-nxos-release-notes-1071F.html';

const fabricPath = ['Peer switch or router', 'Line card cages', 'Chassis fabric modules', 'Egress line card'];
const firstGenerationBay = 'Install in an N9804 with N9K-C9804-FM-A or an N9808 with N9K-C9808-FM-A. For an N9808 running NX-OS 10.7(1)F, Cisco lists FM-B support only with the 800G N9K-X9836E-SP2R-O.';

function part(label, medium, note, connector, placement) {
  return {
    details: [label, medium, note],
    bank: { connector, role: 'data', side: 'front', count: 1, markerScale: .54, ...placement },
  };
}

function bank(label, connector, count, rate, note, placement) {
  return part(label, `${count} × ${connector} · ${rate}`, note, connector, { count, ...placement });
}

const frontRetention = [
  part('Left ejector', 'Locking handle and captive screw',
    'The two ejectors seat the module onto the chassis connections. Opening and relocking the ejector can power down an installed card.',
    'Ejector handle', { role: 'expansion', x: -.59, y: -.84, span: .35, moduleHeight: .15 }),
  part('Right ejector', 'Locking handle and captive screw',
    'Use both ejectors to secure the module and verify line-card status before moving traffic onto it.',
    'Ejector handle', { role: 'expansion', x: .59, y: -.84, span: .35, moduleHeight: .15 }),
];

function lineCard(name, purpose, source, ports, slotMedium, slotNote) {
  const fabric = part('Chassis fabric connection', slotMedium, slotNote, 'Chassis mating area',
    { side: 'rear', role: 'expansion', x: 0, y: 0, span: .76, moduleHeight: .58 });
  const parts = [...ports, ...frontRetention, fabric];
  return {
    parentId: 'nexus9800-line-cards',
    product: { id: name.toLowerCase(), name, purpose, source },
    path: fabricPath,
    interfaces: parts.map(({ details }) => details),
    panel: { faceplate: {
      widthInches: 16.6, heightInches: 2.1, depthInches: 24.5,
      standaloneModule: true, approximateDimensions: true, banks: parts.map(({ bank }) => bank),
    } },
  };
}

function fullWidthRows(connector, rate, upperNote, lowerNote) {
  return [
    bank('Upper optical port row', connector, 18, rate, upperNote, { x: 0, y: .35, span: .85 }),
    bank('Lower optical port row', connector, 18, rate, lowerNote, { x: 0, y: -.27, span: .85 }),
  ];
}

const card400 = lineCard('N9K-X9836DM-A',
  'Provide 36 native 400 GbE cages and up to 14.4 Tbps in a Nexus 9804 or 9808. Use this card when a spine needs line-rate MACsec across every port.',
  dataSheet, fullWidthRows('QSFP-DD', 'up to 400 GbE',
    'Use supported QSFP-DD, QSFP28 or QSFP+ transceivers for the selected link speed. Match optics and the configured rate to the peer.',
    'All 36 ports support MACsec. Check the NX-OS release and supported transceivers for breakout modes before allocating lanes.'),
  'N9804 or N9808 line-card bay', `${firstGenerationBay} Seven fabric modules provide line rate for this card.`);

const mixedPorts = [
  bank('Top-row MACsec cages', 'QSFP28', 16, 'up to 100 GbE',
    'The 16 cages in the upper row are the documented MACsec-capable ports. Use this row for 100 GbE links that require link-layer encryption.',
    { x: 0, y: .58, span: .82 }),
  bank('Middle-row 100 GbE cages', 'QSFP28', 16, 'up to 100 GbE',
    'Use the middle row for native 100 GbE links. The lower row contains the card’s 400 GbE options.',
    { x: 0, y: .07, span: .82 }),
  bank('Lower-row 400 GbE cages · left', 'QSFP-DD', 7, 'up to 400 GbE',
    'NX-OS lists physical ports 3, 6, 9, 12, 15, 18 and 21 here for supported breakout modes. Check the software release and optics for the planned combination.',
    { x: -.49, y: -.43, span: .359 }),
  bank('Lower-row 100 GbE cage · center', 'QSFP28', 1, 'up to 100 GbE',
    'This cage is the lower-row 100 GbE position immediately to the left of the midpoint.',
    { x: -.055, y: -.43, span: .051 }),
  bank('Lower-row 400 GbE cages · right', 'QSFP-DD', 7, 'up to 400 GbE',
    'NX-OS lists physical ports 27, 30, 33, 36, 39, 42 and 45 here for supported breakout modes. Check the software release and optics for the planned combination.',
    { x: .382, y: -.43, span: .359 }),
  bank('Lower-row 100 GbE cage · right edge', 'QSFP28', 1, 'up to 100 GbE',
    'The rightmost cage in the lower row serves a 100 GbE link.',
    { x: .818, y: -.43, span: .051 }),
];

const cardMixed = lineCard('N9K-X98900CD-A',
  'Mix 34 native 100 GbE cages and 14 native 400 GbE cages on one line card for a staged spine upgrade. The card provides up to 9 Tbps in mixed-rate mode.',
  portMap, mixedPorts, 'N9804 or N9808 line-card bay',
  `${firstGenerationBay} Cisco lists seven fabric modules for line rate in 400G mode and four in 100G-only mode.`);

const card800 = lineCard('N9K-X9836E-SP2R-O',
  'Provide 36 native 800 GbE OSFP cages and up to 28.8 Tbps in an N9808 spine with the second-generation supervisor and fabric.',
  release107, fullWidthRows('OSFP', '100/200/400/800 GbE',
    'Select a supported OSFP transceiver for the planned rate and reach. Cisco lists 2 × 400, 4 × 200 and 8 × 100 GbE breakout modes.',
    'Use the lower OSFP row for additional peer connections. The card supports MACsec across all ports.'),
  'N9808 · N9K-C9800-SUP-B and N9K-C9808-FM-B',
  'NX-OS 10.7(1)F introduces this line card on the N9808. Use seven FM-B modules for full 28.8 Tbps throughput or eight for 7+1 fabric redundancy.');

export const nexus9800LineCardHardwareModels = [card400, cardMixed, card800];
