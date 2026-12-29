const guide = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus9000/hw/n9164E-NS4-O/cisco-n9164e-ns4-o-hardware-installation-guide/overview/n9164e-ns4-o-overview.html';

function part(label, medium, instruction, connector, placement) {
  return {
    detail: [label, medium, instruction],
    bank: { side: 'front', role: 'data', count: 1, connector, ...placement },
  };
}

const osfpBanks = [-.64, -.17, .31, .78].flatMap((x, index) => [
  part(`OSFP bank ${index + 1} · upper`, '8 × OSFP · 800 GbE cages',
    'Use supported 800 GbE optics or a supported 2 × 400 GbE or 4 × 200 GbE breakout. Check the software release, transceiver and peer for the intended mode. Each cage has an 18 W power limit.',
    'OSFP800', { x, y: .38, count: 8, rows: 2, rowSpacing: .165, span: .216, markerScale: .58 }),
  part(`OSFP bank ${index + 1} · lower`, '8 × OSFP · 800 GbE cages',
    'These rows extend the leaf or spine data path. The two separate SFP28 cages serve in-band management.',
    'OSFP800', { x, y: -.66, count: 8, rows: 2, rowSpacing: .165, span: .216, markerScale: .58 }),
]);

const parts = [
  ...osfpBanks,
  part('Copper management and serial console', '1 × RJ-45 1 GbE + 1 × RJ-45 RS-232',
    'Use the jack marked for management to connect mgmt0 to the out-of-band network. Use the serial console jack for direct terminal access with the documented rollover cable.',
    'RJ-45', { role: 'management', x: -.933, y: .41, count: 2, rows: 2, rowSpacing: .16, span: .038, markerScale: .54 }),
  part('In-band management ports', '2 × 25 GbE SFP28',
    'Use the lower stacked SFP28 cages for in-band management. The copper mgmt0 jack provides the separate out-of-band path.',
    'SFP28', { role: 'management', x: -.933, y: -.62, count: 2, rows: 2, rowSpacing: .17, span: .037, markerScale: .54 }),
  part('USB host', '1 × USB 3.0 Type-A', 'Use this USB host interface for supported local service operations.',
    'USB-A', { role: 'storage', x: -1.015, y: -.44, span: .023, markerScale: .45 }),
  part('Attention and system indicators', 'Front ATTN and system LEDs',
    'Use the front attention indicator to locate the chassis. Compare the system indications with the switch inventory before servicing the device.',
    'Status LED', { role: 'indicator', x: -1.021, y: .66, count: 2, rows: 2, rowSpacing: .12, span: .018, markerScale: .43 }),
  part('Power supplies PSU-1 and PSU-2', '2 × PSU3KW-HVPI · 3 kW AC/HVDC · 1+1',
    'The power modules use the documented Anderson Power SAF-D-Grid inlet. Check the approved cord and supply type. Use matching port-side intake modules and separate feeds where the power design calls for them.',
    'Anderson SAF-D-Grid', { side: 'rear', role: 'power', x: -.80, count: 2, rows: 2, rowSpacing: .48, span: .174, moduleHeight: .43 }),
  part('Fan modules FT1–FT4', '4 × NXASFAN-190CFMPI · 3+1 cooling',
    'The burgundy fan modules bring cool air in at the port face and exhaust it behind the switch. Keep the port face toward the cold aisle and match replacement airflow.',
    'Fan module', { side: 'rear', role: 'expansion', x: .21, count: 4, span: .77, moduleHeight: .86 }),
  part('Chassis ground lug', 'Rear protective earth connection',
    'Identify the chassis bonding point independently of the PSU inlets and use the rack grounding installation described in Cisco’s guide.',
    'Ground lug', { side: 'rear', role: 'button', x: -1.023, count: 2, rows: 2, rowSpacing: .18, span: .025, markerScale: .50 }),
];

export const nexus9100HardwareModels = [{
  parentId: 'nexus9100',
  layout: 'aggregation',
  product: {
    id: 'n9164e-ns4-o',
    name: 'Cisco Nexus N9164E-NS4-O',
    purpose: 'Connect high-density AI fabric leaves and spines through 64 front 800 GbE OSFP cages. Identify the separate management interfaces, rear cooling, and redundant power.',
    source: guide,
  },
  path: ['Leaf, spine or GPU network peer', '800 GbE OSFP interface', 'NVIDIA Spectrum-4 forwarding', 'Fabric egress interface'],
  interfaces: parts.map(({ detail }) => detail),
  panel: {
    faceplate: {
      rackUnits: 2,
      widthInches: 17.28,
      heightInches: 3.46,
      depthInches: 28.70,
      banks: parts.map(({ bank }) => bank),
    },
  },
}];
