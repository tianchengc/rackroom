const hardwareGuide = 'https://www.cisco.com/c/en/us/td/docs/dcn/hyperfabric/hardware/';
const path = ['Workload or upstream router', 'Configured host or routed port', 'Hyperfabric leaf', 'Fabric link to peer switch', 'Destination workload'];
const fabricUse = 'Assign the port role in the Hyperfabric blueprint. Fabric connects a peer leaf or spine, Host connects an endpoint, and Routed connects a Layer 3 peer. Match speed, optics and breakout to the other end.';

function part(label, medium, note, connector, placement) {
  return {
    detail: [label, medium, note],
    bank: { side: 'front', role: 'data', count: 1, x: 0, y: 0, connector, ...placement },
  };
}

function opticBank(label, connector, count, speeds, note, placement) {
  return part(label, count + ' × ' + connector + ' · ' + speeds, note, connector, { count, ...placement });
}

function management(placement) {
  return part('Out-of-band management', 'RJ-45 · 10/100/1000BASE-T',
    'Connect the separate management network so the switch can reach the Hyperfabric controller during provisioning and operations.',
    'RJ-45', { role: 'management', span: .06, markerScale: .48, ...placement });
}

function serial(connector, placement) {
  return part('Local serial console', connector + ' · 115200 baud',
    'Use the local terminal connection to inspect boot or recovery with 8 data bits, 1 stop bit and no parity.',
    connector, { role: 'console', span: .061, markerScale: .48, ...placement });
}

function usb(medium, placement) {
  return part('USB host port', medium,
    'Connect compatible removable media for supported maintenance and recovery procedures.',
    'USB Type-A', { role: 'storage', span: .045, markerScale: .45, ...placement });
}

function status(note, placement) {
  return part('Chassis status', 'Front status indicators', note,
    'Status LED', { role: 'indicator', span: .025, markerScale: .40, ...placement });
}

function coolingAndPower(fans, fanPlacement, power, airflow, supplySpread) {
  return [
    part('Rear fan modules', fans + ' positions · ' + (fans - 1) + '+1 cooling redundancy', airflow,
      'Fan module', { side: 'rear', role: 'expansion', count: fans, moduleHeight: .84, ...fanPlacement }),
    part('Rear power supply bays', '2 module positions · 1+1 power redundancy', power,
      'Power supply bay', { side: 'rear', role: 'power', count: 2, span: .20, spread: supplySpread, moduleHeight: .84 }),
  ];
}

function model(pid, purpose, chapter, dimensions, parts) {
  return {
    parentId: 'hyperfabric-6000',
    product: { id: pid.toLowerCase(), name: 'Cisco ' + pid, purpose, source: hardwareGuide + chapter },
    path,
    interfaces: parts.map(({ detail }) => detail),
    panel: { faceplate: { ...dimensions, banks: parts.map(({ bank }) => bank) } },
  };
}

function accessBanks(side, x) {
  const media = '10/25/50 GbE';
  const note = 'Connect hosts, appliances or server management interfaces. A 1 GbE link requires a qualified 10-to-1 PHY-enabled SFP. ';
  return [
    opticBank(side + ' SFP56 bank · upper two rows', 'SFP56', 20, media,
      note + 'The two ports in each vertical pair share a configured speed.',
      { x, y: .29, rows: 2, rowSpacing: .28, span: .373, markerScale: .59 }),
    opticBank(side + ' SFP56 bank · bottom row', 'SFP56', 10, media,
      note + 'These lower-row ports can be configured independently of the vertical pairs above.',
      { x, y: -.59, span: .373, markerScale: .59 }),
  ];
}

const access = model('HF6100-60L4D',
  'Connect high-density 10, 25 or 50 GbE hosts and management endpoints with central 400 GbE-capable fabric uplinks.',
  'overview-HF6100-60L4D.html', { rackUnits: 1, heightInches: 1.73, widthInches: 17.5, depthInches: 21.8 }, [
    ...accessBanks('Left', -.525),
    opticBank('Central fabric-capable ports 1_31–1_34', 'QSFP-DD', 4, '40/100/200/400 GbE',
      fabricUse, { role: 'uplink', x: .00, rows: 2, rowSpacing: .37, span: .112, markerScale: .56 }),
    ...accessBanks('Right', .543),
    status('Read chassis status separately from the individual Ethernet port LEDs.', { x: -.954, y: .42 }),
    serial('USB Type-C', { x: -.954, y: -.52, span: .037 }),
    part('Reset', 'Recessed front control', 'Identify the front reset control separately from the USB console.',
      'Reset button', { role: 'button', x: -.954, y: -.91, span: .032, markerScale: .39 }),
    serial('RJ-45', { side: 'rear', x: -.585, y: .48, span: .05 }),
    management({ side: 'rear', x: -.585, y: -.29, span: .05 }),
    usb('USB 3.0 Type-A', { side: 'rear', x: -.695, y: -.29 }),
    part('Blocked connector', 'Covered position beside the rear console', 'Cisco marks this as a blocked port. Identify the separately labelled console and management connections.',
      'RJ-45', { side: 'rear', role: 'peripheral', x: -.695, y: .48, span: .05, markerScale: .40 }),
    part('SSD module position', 'Rear service module', 'Identify the documented SSD position below the management area.',
      'SSD module', { side: 'rear', role: 'storage', x: -.64, y: -.82, span: .079, markerScale: .43 }),
    ...coolingAndPower(6, { x: .10, span: .61 },
      'Use supported 1500 W AC or DC modules for the chassis configuration. Match supply and fan airflow to the ordered hardware.',
      'The six fans sit between the service cluster and the right supply bay. Install matching fan and supply airflow.', .855),
  ]);

const fabric32 = model('HF6100-32D',
  'Build a compact 400 GbE Hyperfabric leaf or spine with 32 flexible QSFP-DD ports.',
  'overview-HF6100-32D.html', { rackUnits: 1, heightInches: 1.73, widthInches: 17.3, depthInches: 23.6 }, [
    opticBank('Upper QSFP-DD bank', 'QSFP-DD', 16, '40/100/200/400 GbE', fabricUse,
      { x: .107, y: .39, span: .797, markerScale: .55 }),
    opticBank('Lower QSFP-DD bank', 'QSFP-DD', 16, '40/100/200/400 GbE', fabricUse,
      { x: .107, y: -.42, span: .797, markerScale: .55 }),
    usb('USB 2.0 Type-A', { x: -.959, y: .01, span: .036 }),
    serial('RJ-45', { x: -.856, y: .45, span: .05 }),
    management({ x: -.744, y: -.28, span: .049 }),
    part('Control-plane expansion', 'RJ-45 · 10GBASE-T', 'This front jack is labelled for control-plane expansion. Use the dedicated gigabit management port for normal cloud connectivity.',
      'RJ-45', { role: 'peripheral', x: -.856, y: -.28, span: .05, markerScale: .45 }),
    part('Blocked RJ-45 position', 'One inactive socket in the front RJ-45 group', 'Use the separately labelled front console, management or expansion connection for the appropriate task.',
      'RJ-45', { role: 'peripheral', x: -.744, y: .45, span: .047, markerScale: .42 }),
    part('Blocked service sockets', 'Two lower positions marked blocked in the installation guide', 'Use the designated active service ports for local access.',
      'Coax', { role: 'peripheral', count: 2, x: -.902, y: -.82, span: .066, markerScale: .40 }),
    status('Check the switch status separately from link activity.', { x: -.731, y: -.79 }),
    ...coolingAndPower(6, { span: .66 },
      'The installation guide shows 1400 W AC modules. Cisco also lists 2000 W AC and DC options with port-side intake or exhaust.',
      'Fan modules occupy rear slots 2–7. Match the airflow direction of the fan modules and both supplies.', .80),
  ]);

const fastFabricUse = fabricUse + ' Supported 800G optics can expose two 400G links through breakout.';
const fabric64 = model('HF6100-64ED',
  'Build a 51.2 Tb/s Hyperfabric leaf or spine for high-bandwidth compute or storage links using 64 front OSFP800 interfaces.',
  'overview-of-hf6100-64ed.html', { rackUnits: 2, heightInches: 3.43, widthInches: 17.3, depthInches: 24.7 }, [
    opticBank('Upper 32-port OSFP800 bank', 'OSFP800', 32, '100/200/400/800 GbE', fastFabricUse,
      { x: .045, y: .54, rows: 2, rowSpacing: .18, span: .885, markerScale: .60 }),
    opticBank('Lower 32-port OSFP800 bank', 'OSFP800', 32, '100/200/400/800 GbE', fastFabricUse,
      { x: .045, y: -.55, rows: 2, rowSpacing: .18, span: .885, markerScale: .60 }),
    part('Punt Injection Ethernet', 'QSFP28 · 10/25G PIE service cage',
      'This dedicated service interface handles Punt Injection Ethernet. Use the OSFP800 banks for host and fabric traffic.',
      'QSFP28', { role: 'peripheral', x: -.953, y: .66, span: .050, markerScale: .45 }),
    usb('USB Type-A', { x: -.953, y: .07, span: .039 }),
    serial('RJ-45', { x: -.953, y: -.38, span: .049 }),
    management({ x: -.953, y: -.79, span: .049 }),
    part('Chassis grounding', '2 rear grounding points', 'Identify the bonding location above the left power supply bay.',
      'Grounding points', { side: 'rear', role: 'mount', count: 2, x: -.875, y: 1.03, span: .073, markerScale: .43 }),
    ...coolingAndPower(4, { span: .767 },
      'Use the supported PSU3KW-HVPI high-voltage AC/DC module. A second supply enables 1+1 redundancy. An empty bay takes a blank.',
      'Four hot-swappable fan modules are numbered left to right. The switch requires three operating fans. Use matching port-side intake supplies and fans.', .865),
  ]);

export const nexusHyperfabricHardwareModels = [access, fabric32, fabric64];
