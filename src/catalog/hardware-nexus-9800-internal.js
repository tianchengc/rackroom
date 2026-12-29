const guideRoot = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus9000/hw/9800/';
const guide9804 = `${guideRoot}9804/nx-os/cisco-nexus-9804-nx-os-mode-switch-hardware-installation-guide/`;
const guide9808 = `${guideRoot}9808/nx-os/cisco-nexus-9808-nx-os-mode-switch-hardware-installation-guide/`;
const overview = 'm-8000-modular-overview-ph2.html';
const replacement = 'm-8000-replace-chassis-components.html';
const release107 = 'https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus9000/107x/release-notes/cisco-n9000-series-nxos-release-notes-1071F.html';

function feature(label, detail, note, connector, position) {
  return {
    detail: [label, detail, note],
    bank: { side: 'front', role: 'expansion', count: 1, x: 0, connector, ...position },
  };
}

function moduleExhibit(pid, purpose, source, dimensions, features, path) {
  return {
    parentId: 'nexus9800-internal-modules',
    product: { id: pid.toLowerCase(), name: `Cisco ${pid}`, purpose, source },
    path,
    interfaces: features.map(({ detail }) => detail),
    panel: { faceplate: { ...dimensions, approximateDimensions: true, standaloneModule: true, banks: features.map(({ bank }) => bank) } },
  };
}

const serial = (x, y) => feature('Serial console', 'RJ-45 · RS-232',
  'Connect a terminal or console server for local NX-OS access. The copper management jack carries Ethernet.',
  'RJ-45', { role: 'console', x, y, span: .10 });
const management = (x, y) => feature('Copper management', 'RJ-45 · 10/100/1000 Mb/s Ethernet',
  'Connect the out-of-band management network to mgmt0. The adjacent timing connectors have separate roles.',
  'RJ-45', { role: 'management', x, y, span: .10 });
const ptp = (x, y) => feature('IEEE 1588 PTP', 'Dedicated RJ-45 timing interface',
  'Use this interface for the documented timing role. Connect management Ethernet to the mgmt0 jack.',
  'RJ-45', { role: 'timing', x, y, span: .10 });
const bits = x => feature('SyncE BITS/DTI/J.211', 'Dedicated timing jack',
  'Identify the building timing interface independently of management and console connections.',
  'RJ-45', { role: 'timing', x, y: -.27, span: .10 });
const tod = x => feature('G.703 Time of Day', 'Dedicated TOD timing jack',
  'Identify the dedicated time-of-day interface before attaching timing equipment.',
  'RJ-45', { role: 'timing', x, y: -.27, span: .10 });
const coax = (label, x, y) => feature(label, '1.0/2.3 · 50-ohm coax · input or output',
  'Connect a compatible timing source or receiver according to the timing plan.',
  'Mini coax', { role: 'timing', x, y, span: .067 });
const expansion = (x, y, guidance) => feature('Control-plane expansion cage', 'SFP/SFP+ · fitted cage', guidance,
  'SFP+', { role: 'disabled', x, y, span: .11 });

function supervisor(pid, purpose, ports) {
  const family = pid.endsWith('-A') ? 'SUP-A' : 'SUP-B';
  return moduleExhibit(pid, purpose, `${guide9804}${overview}`,
    { widthInches: 8.25, heightInches: 1.85, depthInches: 14.4 }, [
      ...ports,
      feature('Ejectors and captive screws', 'Front supervisor bay · chassis guide rails',
        'The ejector levers engage the internal chassis connector. The right lever latch triggers graceful shutdown when disengaged on a running supervisor.',
        'Ejector lever', { count: 2, span: .12, spread: .84, y: .71, moduleHeight: .15 }),
      feature('Internal chassis connector', `Nexus 9804 or 9808 · active and standby ${family} pair`,
        'Use two supervisors of the same model for normal redundancy. Cisco documents a temporary mixed pair during an SUP-A to SUP-B migration on a supported NX-OS release.',
        'Chassis seating connector', { side: 'rear', x: .13, span: .63, moduleHeight: .38 }),
    ], ['Console terminal or operations network', 'Supervisor service port', 'NX-OS control plane', 'Chassis modules']);
}

const supervisorA = supervisor('N9K-C9800-SUP-A',
  'Manage the control plane on a Nexus 9804 or 9808 with a first-generation supervisor. Identify the stacked management and PTP connections.', [
    serial(-.75, .30),
    feature('USB Type-A host ports', 'Two stacked USB ports · B above A',
      'Port A is detected first. The serial console uses its own RJ-45 connector.',
      'USB-A', { role: 'storage', count: 2, rows: 2, x: -.54, rowSpacing: .41, span: .095 }),
    expansion(-.31, -.30, 'Cisco identifies this cage as a control-plane expansion connector. Use the copper management port for the operations network.'),
    management(-.08, .25),
    ptp(-.08, -.31),
    bits(.15), tod(.37),
    coax('10 MHz frequency reference', .62, -.27),
    coax('1 PPS pulse reference', .81, -.27),
  ]);

const supervisorB = supervisor('N9K-C9800-SUP-B',
  'Manage the control plane with the second-generation supervisor. This is the required supervisor for the Nexus 9808 800 GbE line-card configuration.', [
    expansion(-.78, .27, 'Cisco lists this expansion cage as unsupported. Use the copper management port for the operations network.'),
    ptp(-.78, -.31),
    serial(-.55, -.27),
    feature('USB Type-A', 'USB Type-A host connector', 'Locate the Type-A USB connector next to the serial console.',
      'USB-A', { role: 'storage', x: -.34, y: .19, span: .09 }),
    feature('USB Type-B', 'USB Type-B connector', 'Cisco lists this connector separately from the RJ-45 RS-232 console.',
      'USB-B', { role: 'peripheral', x: -.33, y: -.42, span: .09 }),
    management(-.10, -.27),
    bits(.13), tod(.35),
    feature('GNSS timing input', 'Global Navigation Satellite System · coaxial port',
      'Connect the supported GNSS antenna system when the timing design uses a satellite reference.',
      'Coax', { role: 'timing', x: .69, y: .32, span: .075 }),
    coax('10 MHz frequency reference', .61, -.32),
    coax('1 PPS pulse reference', .81, -.32),
  ]);

function fabric(model, revision, size, source, purpose, compatibility) {
  const pid = `N9K-C${model}-FM-${revision}`;
  return moduleExhibit(pid, purpose, source, size, [
    feature('Ejectors and captive screws', 'Vertical service face behind a rear fan tray',
      `The Nexus ${model} has eight fabric slots. Removing the corresponding fan tray exposes the fabric module’s upper and lower handles.`,
      'Ejector handle', { count: 2, rows: 2, rowSpacing: .80, span: .74, moduleHeight: .12 }),
    feature('Fabric status and attention lights', 'Status and locator LED',
      'Identify the fabric slot and correlate the indicators with the chassis inventory. The fan tray normally covers these lights.',
      'Status LED', { role: 'indicator', y: .57, count: 2, rows: 2, rowSpacing: .042, span: .45 }),
    feature('Internal line-card mating interface', `Nexus ${model} · internal Clos switching fabric`,
      compatibility,
      'Internal fabric connector field', { side: 'rear', span: .74, moduleHeight: .68 }),
  ], ['Ingress faceplate port', 'Ingress line card', 'Internal fabric module', 'Egress line card', 'Egress faceplate port']);
}

const fourSlot = { widthInches: 1.78, heightInches: 10.7, depthInches: 13.5 };
const eightSlot = { widthInches: 1.78, heightInches: 20.9, depthInches: 13.5 };
const fabricA = 'This internal module mates directly with the line cards. Cisco specifies seven fabric modules for line rate on the N9K-X9836DM-A or on the N9K-X98900CD-A in 400 GbE mode. Use eight modules for 7+1 redundancy.';

export const nexus9800InternalHardwareModels = [
  supervisorA,
  supervisorB,
  fabric(9804, 'A', fourSlot, `${guide9804}${replacement}`,
    'Use this internal fabric module in the four-line-card Nexus 9804. External traffic enters and exits through front line cards.', fabricA),
  fabric(9808, 'A', eightSlot, `${guide9808}${replacement}`,
    'Use the first-generation fabric module in the eight-line-card Nexus 9808 for the documented 100 and 400 GbE line-card combinations.', fabricA),
  fabric(9808, 'B', eightSlot, release107,
    'Use the second-generation Nexus 9808 fabric module for the 36-port 800 GbE line card on NX-OS 10.7(1)F.',
    'NX-OS 10.7(1)F supports FM-B with the N9K-X9836E-SP2R-O as its only line card. Use SUP-B and seven FM-B modules for 28.8 Tb/s line rate. An eighth provides 7+1 redundancy.'),
];
