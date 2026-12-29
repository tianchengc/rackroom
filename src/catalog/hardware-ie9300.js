const installationGuide = 'https://www.cisco.com/c/en/us/td/docs/IIOT/switches/ie9300/hw-install-guide/ie93xx-hig/m-product-overview.html';

const dimensions = { rackUnits: 1, heightInches: 1.72, widthInches: 17.5, depthInches: 14 };
const copperCenters = [-.83, -.52, -.21];
const fiberCenters = [-.81, -.50, -.23];
const groupLabels = ['1–8', '9–16', '17–24'];
const comboNote = 'Ports 23 and 24 each pair one SFP cage with one RJ-45 jack. Choose one active medium per logical port.';
const serviceLayer = 'ie9300-service';
const powerLayer = 'ie9300-power';

function part(label, medium, note, connector, placement) {
  return {
    interface: [label, medium, note],
    bank: { connector, role: 'data', side: 'front', count: 1, markerScale: .48, ...placement },
  };
}

function opticalDownlinks(index, count, mixed) {
  const label = count === 6 ? '17–22' : groupLabels[index];
  return part(`Fiber downlinks ${label}`, `${count} × SFP · 100/1000 Mbps`,
    'Fit approved SFPs to reach a remote field switch, protection relay or other fiber-connected device.',
    'SFP', { count, rows: 2, rowSpacing: .34, x: mixed ? copperCenters[index] : fiberCenters[index],
      y: .04, span: count === 6 ? .101 : .139 });
}

function copperDownlinks(index, medium, poeBudget) {
  const label = groupLabels[index];
  const placement = { count: 8, rows: 2, rowSpacing: .31, x: copperCenters[index], y: -.015, span: .143 };
  if (medium === 'multiGig') {
    return part(`Multigigabit 4PPoE downlinks ${label}`, '8 × RJ-45 · 100 Mbps / 1 / 2.5 GbE · up to 90 W per port',
      'Power high-draw devices such as PTZ cameras. Above 60 W per port requires a 400 W power-supply configuration. PTP is unavailable on these eight multigigabit ports.',
      'RJ-45', placement);
  }
  if (medium === 'poe') {
    return part(`PoE+ downlinks ${label}`, '8 × RJ-45 · 10/100/1000 Mbps · up to 30 W per port',
      `Carry data and power for compatible access points or cameras. The chassis shares up to ${poeBudget}. Size the remaining supply for the required load if a feed fails.`,
      'RJ-45', placement);
  }
  return part(`Copper downlinks ${label}`, '8 × RJ-45 · 10/100/1000 Mbps',
    'Connect independently powered PLCs, operator terminals or other Ethernet devices.', 'RJ-45', placement);
}

function networkPorts({ downlinks, uplink, poeBudget }) {
  const combo = downlinks === 'fiber';
  const ports = combo ? [
    opticalDownlinks(0, 8, false),
    opticalDownlinks(1, 8, false),
    opticalDownlinks(2, 6, false),
    part('Combo downlinks 23–24 · fiber', '2 × SFP · 100/1000 Mbps', comboNote,
      'SFP', { count: 2, rows: 2, rowSpacing: .34, x: -.109, y: .04, span: .035 }),
    part('Combo downlinks 23–24 · copper', '2 × RJ-45 · 10/100/1000 Mbps', comboNote,
      'RJ-45', { count: 2, x: .024, y: .46, span: .076 }),
  ] : [0, 1, 2].map(index => {
    if (downlinks === 'mixed' && index === 0) return opticalDownlinks(index, 8, true);
    const gigabitPoe = downlinks === 'mixed' || (downlinks === 'multiGig' && index < 2);
    const medium = gigabitPoe ? 'poe' : downlinks;
    return copperDownlinks(index, medium, poeBudget);
  });
  ports.push(part('Optical uplinks 25–28', `4 × ${uplink}`,
    'Connect the industrial rack to distribution, another aggregation switch or a fiber backbone. Match the transceivers and fiber at both ends.',
    uplink.startsWith('SFP+') ? 'SFP+' : 'SFP', { count: 4, x: .105, y: -.49, span: .139 }));
  return ports;
}

function timingPorts() {
  return [
    part('GNSS antenna input', 'SMA · integrated GNSS receiver',
      'Connect the supported external antenna to acquire a satellite time reference. The switch can use it as its PTP grandmaster reference.',
      'SMA', { role: 'timing', x: .205, y: .44, span: .032, markerScale: .34 }),
    part('Digital IRIG-B', 'Mini-BNC · digital timecode',
      'Configure this connector as a digital timecode input or output for compatible utility equipment.',
      'Mini coax', { role: 'timing', x: .31, y: -.50, span: .030, markerScale: .34 }),
    part('Analog IRIG-B', 'Mini-BNC · analog timecode',
      'Configure this connector separately as an analog timecode input or output.',
      'Mini coax', { role: 'timing', x: .38, y: -.50, span: .030, markerScale: .34 }),
  ];
}

function servicePorts(stacking) {
  return [
    part('Serial console', 'RJ-45 · RS-232',
      'Open a local IOS XE CLI session using a serial console cable. The USB console has input priority when both consoles are connected and USB remains enabled.',
      'RJ-45', { role: 'console', x: .350, y: .43, span: .039, markerScale: .39 }),
    part('Alarm I/O', 'RJ-45 · 4 dry-contact inputs and 1 Form C relay output',
      'Monitor discrete contacts, such as a cabinet-door or temperature alarm, or signal an external alarm device.',
      'RJ-45', { role: 'alarm', x: .282, y: .43, span: .039, markerScale: .39 }),
    part('Service cover', 'Front service access door',
      'Select the USB console, USB host or SD card to see it behind the cover.',
      'Service cover', { role: 'expansion', x: .485, y: 0, span: .073, moduleHeight: .79, covers: serviceLayer }),
    part('USB console', 'Micro-USB Type-B · behind the service cover',
      'Use the local USB console from a service computer to access the IOS XE CLI.',
      'Micro-USB Type-B', { role: 'console', x: .455, y: .56, span: .030, markerScale: .32, layer: serviceLayer }),
    part('USB host', 'USB 2.0 Type-A · behind the service cover',
      'Connect removable USB storage for IOS XE maintenance, such as transferring an image or configuration.',
      'USB Type-A', { role: 'storage', x: .514, y: .34, span: .030, markerScale: .32, layer: serviceLayer }),
    part('SD card', 'Removable SD storage · behind the service cover',
      'Use a supported SD card for IOS files or a prepared Swap Drive replacement.',
      'SD card', { role: 'expansion', x: .487, y: -.54, span: .048, moduleHeight: .078, markerScale: .34, layer: serviceLayer }),
    ...(stacking ? [part('StackWise connectors', '2 × front StackWise cable ports',
      'Join compatible switches into a logical stack with dedicated cables. Check the stack membership and both links when assembling a resilient ring.',
      'StackWise', { role: 'expansion', count: 2, rows: 2, rowSpacing: .32, x: .602, y: -.10, span: .043, moduleHeight: .27 })] : []),
    part('Mode button', 'Front panel control',
      'Cycle the information shown by the port LEDs, such as speed, duplex, or redundancy. Stack and PoE indications depend on the hardware.',
      'Mode button', { role: 'button', buttonSize: .018, x: -.979, y: -.67, span: .025, markerScale: .33 }),
    part('Express Setup', 'Recessed front panel button',
      'Locate the initial setup control before using the documented commissioning procedure.',
      'Setup button', { role: 'button', buttonSize: .016, x: .420, y: -.69, span: .025, markerScale: .32 }),
  ];
}

function powerPorts(poeBudget) {
  const supplyNote = 'One 150 W module can operate the chassis. A second on a separate feed provides chassis redundancy.';
  const capacityNote = poeBudget
    ? ' With 250 W and 400 W options, check both available PoE and the load on the surviving supply. A 400 W unit cannot load-share with 150 W or 250 W units. The larger modules extend the fitted depth to 15.18 or 15.57 inches respectively.'
    : ' PWR-RGD-LOW-DC-H uses a low-voltage DC feed. PWR-RGD-AC-DC-H uses AC or high-voltage DC.';
  return [
    part('AC/DC power input cover', 'Front wiring compartment',
      'Select the power terminals to see the two supply feed positions beneath the cover.',
      'Power input cover', { role: 'expansion', x: .895, y: 0, span: .154, moduleHeight: .85, covers: powerLayer }),
    part('PSU 1 and PSU 2 feed terminals', '2 × covered screw-terminal feed positions',
      'Each rear power module has high- and low-voltage terminal pairs on the front. Match each supply to its documented feed type and use independent feeds for redundancy.',
      'Terminal block', { role: 'power', count: 4, rows: 2, rowSpacing: .47, x: .895, y: 0, span: .147, layer: powerLayer }),
    part('Rear power modules', '2 × field-replaceable PSU positions', supplyNote + capacityNote,
      'Power supply bay', { role: 'expansion', side: 'rear', count: 2, x: 0, y: 0, span: .91, moduleHeight: .83 }),
    part('Protective ground', 'Front chassis bonding point',
      'Identify the ground lug connection immediately to the left of the power input compartment.',
      'Ground lug', { role: 'mount', x: .690, y: 0, span: .031, markerScale: .36 }),
  ];
}

const chassis = [
  { model: 'IE-9310-26S2C', downlinks: 'fiber', uplink: 'SFP · 1 GbE',
    purpose: 'Aggregate Gigabit fiber connections from control cabinets and use the two combo downlinks for short copper handoffs.' },
  { model: 'IE-9310-16P8S4X', downlinks: 'mixed', uplink: 'SFP+ · 1/10 GbE', poeBudget: '480 W with two 400 W supplies',
    purpose: 'Combine eight fiber drops with sixteen powered copper endpoints on a rack switch with 10 GbE uplinks.' },
  { model: 'IE-9320-26S2C', downlinks: 'fiber', uplink: 'SFP · 100/1000 Mbps', stacking: true,
    purpose: 'Aggregate industrial fiber over Gigabit uplinks and use the dedicated stack interfaces for compatible switches.' },
  { model: 'IE-9320-22S2C4X', downlinks: 'fiber', uplink: 'SFP+ · 1/10 GbE', stacking: true, timing: true,
    purpose: 'Aggregate protection relays and substation fiber over 10 GbE. Use the built-in GNSS or IRIG-B connectors for a precision timing reference.' },
  { model: 'IE-9320-24P4S', downlinks: 'poe', uplink: 'SFP · 1 GbE', stacking: true,
    poeBudget: '480 W with two 400 W supplies on IOS XE 17.18.1 or later',
    purpose: 'Power up to 24 compatible copper endpoints on a stackable switch with four Gigabit fiber uplinks.' },
  { model: 'IE-9320-24T4X', downlinks: 'copper', uplink: 'SFP+ · 1/10 GbE', stacking: true,
    purpose: 'Concentrate 24 independently powered copper devices onto a stackable switch with four 10 GbE uplinks.' },
  { model: 'IE-9320-24P4X', downlinks: 'poe', uplink: 'SFP+ · 1/10 GbE', stacking: true,
    poeBudget: '720 W with two 400 W supplies',
    purpose: 'Power up to 24 cameras, access points or other compatible PoE+ devices and aggregate their traffic over 10 GbE.' },
  { model: 'IE-9320-16P8U4X', downlinks: 'multiGig', uplink: 'SFP+ · 1/10 GbE', stacking: true,
    poeBudget: '720 W with two 400 W supplies',
    purpose: 'Combine sixteen Gigabit PoE+ drops with eight 2.5 GbE 4PPoE ports for higher-power field devices.' },
];

export const ie9300HardwareModels = chassis.flatMap(config => {
  const parts = [
    ...networkPorts(config),
    ...(config.timing ? timingPorts() : []),
    ...servicePorts(config.stacking),
    ...powerPorts(config.poeBudget),
  ];
  return [['E', 'Essentials'], ['A', 'Advantage']].map(([suffix, license]) => {
    const name = `${config.model}-${suffix}`;
    return {
      parentId: 'ie9300',
      product: { id: name.toLowerCase(), name, purpose: `${config.purpose} This SKU ships with Network ${license}.`, source: installationGuide },
      interfaces: parts.map(part => part.interface),
      panel: { faceplate: { ...dimensions, banks: parts.map(part => part.bank) } },
    };
  });
});
