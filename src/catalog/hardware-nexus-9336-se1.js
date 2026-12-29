const guide = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus9000/hw/n9336c-se1/cisco-nexus-9336c-se1-nx-os-mode-switch-hardware-installation-guide/m_overview1.html';

function part(label, medium, instruction, connector, placement) {
  return {
    detail: [label, medium, instruction],
    bank: { side: 'rear', role: 'management', count: 1, connector, ...placement },
  };
}

const parts = [
  part('Ethernet 1–36', '36 × 40/100 GbE QSFP28',
    'Connect servers, top-of-rack peers or spines with compatible optics or direct-attach cables. The 18 stacked pairs can also carry supported breakout links. Check the transceiver matrix and the software release for lane modes and media.',
    'QSFP28', { side: 'front', role: 'data', x: .052, y: .04, count: 36, rows: 2, rowSpacing: .31, span: .923, markerScale: .69 }),
  part('Status indicators', 'Port-side system and lane LEDs',
    'Check system status and use the lane indicators to see which breakout lane the port LEDs represent.',
    'Status LED', { side: 'front', role: 'indicator', x: -.998, y: .36, count: 3, rows: 3, rowSpacing: .13, span: .015, markerScale: .51 }),
  part('Lane select', 'Front-panel button',
    'Select which breakout lane to inspect on the port LEDs.',
    'Lane select', { side: 'front', role: 'button', x: -.998, y: -.50, span: .017, buttonSize: .021, markerScale: .51 }),
  part('Power supply slot 1', '1 × field-replaceable supply · AC inlet shown',
    'Cisco offers 750 W and 1100 W AC, 1100 W DC, and 1100 W HVAC/HVDC modules. This exhibit shows 750 W AC power modules. Use 1100 W modules when all 36 optics draw 5 W or more.',
    'IEC C14', { role: 'power', x: -.91, span: .142, moduleHeight: .85 }),
  part('Fan modules 1–6', '6 × dual-rotor field-replaceable fans',
    'Burgundy modules draw air into the port face. Blue modules exhaust air from the port face. Match every fan and power supply to the same airflow direction and position the intake toward the cold aisle.',
    'Fan module', { role: 'expansion', x: -.14, count: 6, span: .574, moduleHeight: .85 }),
  part('Serial console', '1 × RJ-45 RS-232',
    'Use the upper left jack in the rear service group for initial setup or local recovery with the documented console cable.',
    'RJ-45', { role: 'console', x: .534, y: .47, span: .047, markerScale: .52 }),
  part('Copper management', '1 × 10/100/1000BASE-T RJ-45',
    'Use the lower left jack or the adjacent SFP management port to reach the switch over the out-of-band management network.',
    'RJ-45', { x: .534, y: -.37, span: .047, markerScale: .52 }),
  part('Optical management', '1 × SFP Ethernet management port',
    'Use a supported SFP transceiver and fiber pair to reach the out-of-band management network over a longer run.',
    'SFP', { x: .626, y: -.26, span: .052, markerScale: .52 }),
  part('Time of Day', '1 × RJ-45 timing connector',
    'Identify the jack labeled ToD above USB. Consult the software documentation for timing support in the deployed operating mode.',
    'RJ-45', { role: 'sync', x: .713, y: .25, span: .047, markerScale: .52 }),
  part('USB host', '1 × USB Type-A',
    'Use the rear USB port for supported local service operations.',
    'USB-A', { role: 'storage', x: .713, y: -.40, span: .042, markerScale: .52 }),
  part('Power supply slot 2', '1 × field-replaceable supply · 1+1 with slot 1',
    'Use a compatible second supply to maintain power if one module or feed fails. Plan separate feeds where the rack power design calls for them.',
    'IEC C14', { role: 'power', x: .91, span: .142, moduleHeight: .85 }),
];

export const nexus9336Se1HardwareModels = [{
  parentId: 'nexus9300',
  layout: 'aggregation',
  product: {
    id: 'n9336c-se1',
    name: 'Cisco Nexus N9336C-SE1',
    purpose: 'Connect racks or fabric peers with a fixed 36-port 40/100 GbE switch. Cisco supports NX-OS and a separate Nexus Hyperfabric operating system for cloud management.',
    source: guide,
  },
  path: ['Server or fabric peer', '40/100 GbE QSFP28 ingress', 'Nexus top-of-rack forwarding', '40/100 GbE fabric or peer link'],
  interfaces: parts.map(({ detail }) => detail),
  panel: {
    faceplate: {
      rackUnits: 1,
      widthInches: 17.3,
      heightInches: 1.72,
      depthInches: 22.47,
      banks: parts.map(({ bank }) => bank),
    },
  },
}];
