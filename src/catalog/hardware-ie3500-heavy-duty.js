const parentId = 'series-switches-catalyst-ie3500-heavy-duty-series';
const guide = 'https://www.cisco.com/c/en/us/td/docs/IIOT/switches/ie3500h/hw-install-guide/b-ie3500h-hig/m-overview.html';
const dataSheet = 'https://www.cisco.com/c/en/us/products/collateral/networking/industrial-switches/ie3500-heavy-duty-series/ie3500-heavy-duty-series-ds.html';
const sdLayer = 'ie3500h-sd';
const copperRowSpacing = .17;
const seal = 'Preserve the IP66/IP67 enclosure rating with a correctly mated sealed connector or the specified cap on every unused opening.';

const copperTypes = {
  gigabit: {
    connector: 'M12 X-coded', name: 'X-coded Gigabit Ethernet', medium: '8 contacts · 10/100/1000 Mb/s · data only',
    note: 'Use a matching shielded X-coded Ethernet cable to a separately powered field device or another switch.',
  },
  fast: {
    connector: 'M12 D-coded', name: 'D-coded Fast Ethernet', medium: '4 contacts · 10/100 Mb/s · data only',
    note: 'Use this keyed bank for compatible Fast Ethernet sensors and controllers. Verify the data rate and D coding at both ends.',
  },
  poe: {
    connector: 'M12 X-coded', name: 'X-coded PoE+ Gigabit Ethernet', medium: '8 contacts · 10/100/1000 Mb/s · PoE/PoE+',
    note: 'Use a compatible shielded X-coded cable to carry data and power to an endpoint such as a camera. Allocate up to 30 W per PoE+ port within the shared 240 W switch budget.',
  },
  multiGig: {
    connector: 'M12 X-coded', name: 'X-coded multigigabit 4PPoE', medium: '8 contacts · 100/1000/2500 Mb/s · up to 60 W',
    note: 'Use a matching shielded X-coded four-pair Ethernet lead to a compatible high-power device. Include these ports in the shared 240 W budget. The multigigabit ports lack PTP support.',
  },
};

function part(label, medium, note, connector, geometry) {
  return { detail: [label, medium, note], bank: { side: 'front', count: 1, connector, ...geometry } };
}

function copperBanks(groups, width) {
  const centers = groups.length === 3 ? [-.14, .30, .74] : groups.length === 2 ? [.04, .61] : [.41];
  return groups.flatMap((segments, bankIndex) => {
    let firstRow = 0;
    return segments.map(([type, rows]) => {
      const cable = copperTypes[type];
      const start = bankIndex*8 + firstRow*2 + 1;
      const count = rows*2;
      const end = start + count - 1;
      const centerRow = firstRow + (rows-1)/2;
      firstRow += rows;
      return part(cable.name + ' ' + start + '–' + end, count + ' × ' + cable.connector + ' · ' + cable.medium,
        cable.note + ' ' + seal, cable.connector, {
          role: 'data', count, rows, x: centers[bankIndex], y: .15 + (1.5-centerRow)*copperRowSpacing/.39,
          span: 2.05/width, rowSpacing: copperRowSpacing,
        });
    });
  });
}

function serviceConnections(poe) {
  const input = poe ? '12–54 V DC · 44–54 V DC for PoE' : '12–48 V DC';
  const powerNote = 'Use the specified four-pole Mini-Change A-size cable and a single approved DC feed sized for the switch' +
    (poe ? ' and its attached PoE load.' : '.') +
    ' The Mini-Change body is distinct from the five-contact M12 A-coded console and alarm connectors.';
  return [
    part('Switch status indicators', 'System, power, alarm, and setup LEDs',
      'Check the status indicators alongside the port LEDs to distinguish an enclosure power or alarm condition from a single link fault.',
      'Status LED', { role: 'indicator', count: 4, rows: 2, x: -.77, y: .78, span: .15, rowSpacing: .075, markerScale: .38 }),
    part('Sealed SD card access cover', 'Captive screws · gasketed compartment',
      'Select the SD card slot to inspect the service opening. The access cover and its seals are part of the enclosure rating.',
      'SD access cover', { role: 'expansion', x: -.78, y: .11, span: .145, moduleHeight: .235, covers: sdLayer }),
    part('SD card slot', 'Optional Cisco SD-IE-16GB · underneath the sealed cover',
      'Use the supported card for removable storage or a prepared replacement workflow. Restore the cover after service.',
      'SD card', { role: 'expansion', x: -.78, y: .11, span: .105, moduleHeight: .058, layer: sdLayer }),
    part('Protective ground', 'Front chassis bonding point',
      'Bond the enclosure at the marked chassis connection according to the installation guide and site grounding design.',
      'Ground lug', { role: 'mount', x: -.89, y: -.75, span: .066, markerScale: .38 }),
    part('Serial console', 'M12 A-coded · 5 contacts · 9600 baud RS-232',
      'Use the port marked Console with the dedicated CAB-CONSOLE-M12= serial lead. The same A key also appears on the alarm port, so confirm the port label and cable function. Fit the proper cap after service.',
      'M12 A-coded', { role: 'console', x: -.57, y: -.78, span: .123, rowSpacing: .19 }),
    part('Alarm input and relay', 'M12 A-coded · 5 contacts · 1 input and 1 changeover output',
      'Use the port marked Alarm for its discrete input and reference, or use the relay common, normally open, and normally closed contacts for the external alarm circuit. Verify the rating on the unit and in its installation guide.',
      'M12 A-coded', { role: 'alarm', x: -.29, y: -.78, span: .123, rowSpacing: .19 }),
    part('Single DC power input', 'Mini-Change A-size · 4 contacts · ' + input,
      powerNote, 'Mini-Change', { role: 'power', x: 0, y: -.78, span: .162, rowSpacing: .20 }),
  ];
}

function sealedUplink(port, x) {
  const layer = 'ie3500h-sfp-' + port;
  const placement = { x, y: -.76, span: .17 };
  return [
    part('M25 seal for uplink ' + port, 'M25 gland or unused-port plug',
      'Use the CW-SFP-KIT1 adapter and matched cable gland for a fitted fiber link, or the specified threaded plug on an empty opening. Select the transceiver cage to see what sits behind the seal.',
      'M25 gland', { ...placement, role: 'gland', covers: layer }),
    part('TenGigabitEthernet1/' + port, '1/10 GbE SFP/SFP+ · inside the sealed opening',
      'Use a supported optical transceiver and the compatible LC or SC fiber connection. The M25 assembly seals the cable at the enclosure. Verify optical standard and fiber type at the remote switch.',
      'SFP+', { ...placement, role: 'uplink', layer }),
  ];
}

const allGigabit = [['gigabit', 4]];
const allFast = [['fast', 4]];
const allPoe = [['poe', 4]];
const mixed = [['gigabit', 2], ['fast', 2]];
const models = [
  { name: 'IE-3500H-8T', width: 7.90, groups: [allGigabit],
    purpose: 'Connect a small number of separately powered Gigabit field devices in a sealed wall-mounted enclosure.' },
  { name: 'IE-3500H-16T', width: 10.90, groups: [allGigabit, allGigabit],
    purpose: 'Connect two banks of X-coded Gigabit links for separately powered devices and uplinks.' },
  { name: 'IE-3500H-24T', width: 13.90, groups: [allGigabit, allGigabit, allGigabit],
    purpose: 'Concentrate twenty-four X-coded Gigabit links on a wider wall-mounted enclosure.' },
  { name: 'IE-3500H-12FT4T', width: 10.90, groups: [mixed, allFast],
    purpose: 'Connect twelve D-coded Fast Ethernet devices and four X-coded Gigabit links. Match the keying before moving a lead.' },
  { name: 'IE-3500H-20FT4T', width: 13.90, groups: [mixed, allFast, allFast],
    purpose: 'Connect twenty D-coded Fast Ethernet devices and carry their traffic to upstream switches through the four X-coded Gigabit uplinks.' },
  { name: 'IE-3500H-14P2T', width: 10.90, groups: [[['gigabit', 1], ['poe', 3]], allPoe], poe: true,
    purpose: 'Connect powered Gigabit devices on ports 3–16 and use the two data-only X-coded Gigabit uplinks on ports 1–2.' },
  { name: 'IE-3500H-12P2MU2X', width: 10.90, height: 10.46, depth: 3.36,
    groups: [allPoe, [['poe', 2], ['multiGig', 1]]], poe: true, optical: true,
    purpose: 'Power Gigabit endpoints and two faster four-pair PoE devices, then aggregate their traffic over two sealed optical uplinks.' },
  { name: 'IE-3505H-16T', width: 10.90, groups: [allGigabit, allGigabit],
    purpose: 'Use the 16-port FPGA-equipped Heavy Duty variant for compatible lossless industrial redundancy designs. Verify the specific protocol and release before planning the topology.' },
];

export const ie3500HeavyDutyModels = models.flatMap(model => {
  const parts = [
    ...copperBanks(model.groups, model.width),
    ...serviceConnections(model.poe),
    ...(model.optical ? [...sealedUplink(15, .47), ...sealedUplink(16, .76)] : []),
  ];
  return ['E', 'A'].map(suffix => {
    // Cisco’s ordering table omits the final hyphen on the longer optical SKU.
    const name = model.name + (model.optical ? '' : '-') + suffix;
    const license = suffix === 'A' ? 'Network Advantage' : 'Network Essentials';
    return {
      parentId,
      product: { id: name.toLowerCase(), name, purpose: model.purpose + ' This SKU ships with ' + license + '.', source: model.optical ? dataSheet : guide },
      layout: 'switch',
      path: ['Field device', 'Sealed Ethernet lead', name, 'Plant network'],
      interfaces: parts.map(part => part.detail),
      panel: {
        faceplate: {
          widthInches: model.width, heightInches: model.height ?? 9.58, depthInches: model.depth ?? 3.16,
          mounting: 'Wall or panel mount', banks: parts.map(part => part.bank),
        },
      },
    };
  });
});
