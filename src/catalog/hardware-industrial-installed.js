const ie4000Guide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie4000/hardware/installation/guide/xml/b-cisco-ie-4000-hig/m-product-overview.html';
const ie4010Guide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie4010/hardware/installation/guide/b-cisco-ie-4010-switch-hardware-installation-guide/m-product-overview.html';
const ie5000Guide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie5000/hardware/installation/guide/ie5000_hig/higoverview.html';

function part(label, detail, note, connector, geometry) {
  return {
    entry: [label, detail, note],
    bank: { connector, role: 'data', side: 'front', count: 1, ...geometry },
  };
}

function exhibit(parentId, name, purpose, source, dimensions, parts) {
  return {
    parentId,
    product: { id: name.toLowerCase(), name, purpose, source },
    interfaces: parts.map(({ entry }) => entry),
    panel: { faceplate: { ...dimensions, banks: parts.map(({ bank }) => bank) } },
  };
}

function combo(label, gigabit, x, y) {
  const note = 'Each RJ-45 jack and SFP cage in a pair share one logical interface. The switch forwards on one medium per pair.';
  return [
    part(`${label} · SFP`, `4 × ${gigabit ? '100/1000' : '100'} Mbps SFP`, note,
      'SFP', { count: 4, x, y, span: .57 }),
    part(`${label} · RJ-45`, `4 × ${gigabit ? '10/100/1000' : '10/100'} Mbps RJ-45`, note,
      'RJ-45', { count: 4, x, y: y - .29, span: .57 }),
  ];
}

function servicePorts({ serial, usb, storage }) {
  return [
    part('Serial console', 'RJ-45 · RS-232', 'Open a local CLI session with a serial console cable.',
      'RJ-45', { role: 'console', ...serial }),
    part('USB console', '5-pin USB Mini-B', 'Use the USB console to reach the same local CLI from a computer.',
      'USB Mini-B', { role: 'console', ...usb }),
    part('SD flash', 'Removable SD card slot', 'Transfer supported configuration and image files when replacing a switch.',
      'SD card', { role: 'storage', ...storage }),
  ];
}

function dinDownlink({ connector, count, gigabit, poe = false }, geometry, highBudget) {
  const optical = connector === 'SFP';
  const speed = optical ? (gigabit ? '100/1000' : '100') : (gigabit ? '10/100/1000' : '10/100');
  const poeBudget = highBudget ? 240 : 120;
  const poeNote = highBudget ? ' The full 240 W budget requires a supply sized for the switch and its attached load, such as the 480 W PWR-IE480W-PCAC-L, and a temperature of 55 °C or below.' : '';
  return part(poe ? 'Powered copper downlinks' : optical ? 'Optical downlinks' : 'Copper downlinks',
    `${count} × ${connector} · ${speed} Mbps${poe ? ' · PoE/PoE+' : ''}`,
    poe
      ? `Carry Ethernet and supply power to field devices. PoE+ can deliver up to 30 W per port within this chassis’s shared budget of up to ${poeBudget} W.${poeNote}`
      : optical ? 'Fit a supported SFP for a fiber-connected field switch or endpoint.' : 'Connect local PLCs, operator terminals or other Ethernet field devices.',
    connector, { count, ...geometry });
}

function dinSwitch(suffix, purpose, { gigabit = false, copper = 0, fiber = 0, powered = 0, comboDownlinks = false }) {
  const highBudget = suffix === '8GT8GP4G-E';
  const parts = [
    ...combo('Combo uplinks · Gi1/1–4', true, -.31, .91),
    ...servicePorts({
      serial: { x: .73, y: .27, span: .14 },
      usb: { x: .73, y: -.06, span: .13 },
      storage: { x: .73, y: -.40, span: .13 },
    }),
    part('DC-A and DC-B', '2 × DC terminal blocks · 9.6–60 V DC switch input',
      'Connect one DC source or two independent DC feeds. The external PWR-IE50W-AC can power the switch alone. For PoE, Cisco lists PWR-IE65W-PC-AC and PWR-IE170W-PC-AC for high-voltage feeds, and PWR-IE65W-PC-DC and PWR-IE170W-PC-DC for lower-voltage DC. Size the source for the switch and its PoE load.',
      'Terminal block', { role: 'power', count: 2, x: .71, y: .77, span: .22 }),
    part('Alarm I/O', '2 dry-contact inputs · 1 relay output',
      'Monitor a field contact, such as a cabinet door, or pass a switch alarm to a remote monitor.',
      'Terminal block', { role: 'alarm', x: .71, y: -.79, span: .21 }),
  ];
  if (comboDownlinks) parts.push(...combo('Combo downlinks', gigabit, -.31, .22));
  if (copper) parts.push(dinDownlink({ connector: 'RJ-45', count: copper, gigabit }, {
    rows: copper === 16 ? 4 : 2, x: -.31, y: powered ? .15 : -.20, span: .57,
  }, highBudget));
  if (fiber) parts.push(dinDownlink({ connector: 'SFP', count: fiber, gigabit }, {
    rows: powered ? 1 : 2, x: -.31, y: powered ? .19 : -.20, span: .57,
  }, highBudget));
  if (powered) parts.push(dinDownlink({ connector: 'RJ-45', count: powered, gigabit, poe: true }, {
    rows: 2, x: -.31, y: copper || fiber || comboDownlinks ? -.57 : -.20, span: .57,
  }, highBudget));
  return exhibit('ie4000', `IE-4000-${suffix}`, purpose, ie4000Guide,
    { heightInches: 6.12, widthInches: 6.12, depthInches: 5.09, mounting: 'DIN rail' }, parts);
}

function rackTimingPorts() {
  return [
    part('GPS/GNSS antenna input', 'Coaxial RF input for an active antenna',
      'Use version ID v05 or later and supported software to obtain a satellite time reference for the switch’s PTP grandmaster role.',
      'Coax', { role: 'timing', x: -.92, y: .68, span: .036 }),
    part('Digital IRIG-B timing', 'Mini-BNC · digital TTL timecode',
      'Pass precise time to or from compatible utility equipment. The available input and output modes depend on the IOS release.',
      'Mini coax', { role: 'timing', x: -.83, y: .68, span: .036 }),
    part('Analog IRIG-B timing', 'Mini-BNC · analog AM timecode',
      'Use the analog timecode interface with a compatible external clock or relay. The available input and output modes depend on the IOS release.',
      'Mini coax', { role: 'timing', x: -.74, y: .68, span: .036 }),
    part('Time-of-Day connector', 'Dedicated modular timing jack',
      'The installation guide identifies this port separately from Ethernet and marks it as unavailable in the documented software.',
      'RJ-45', { role: 'timing', x: -.92, y: -.59, span: .055 }),
  ];
}

function rackSwitch(parentId, name, { copper, fastUplinks = false }) {
  const timing = parentId === 'ie5000';
  const optical = 24 - copper;
  const maxPoe = copper === 24 ? 385 : 360;
  const failoverPoe = timing ? 165 : 180;
  const uplinkSpeed = fastUplinks ? '1/10 GbE' : timing ? '1 GbE' : '100/1000 Mbps';
  const uplink = fastUplinks ? 'SFP/SFP+' : 'SFP';
  const stacking = fastUplinks ? ' Two 10 GbE uplinks also support horizontal stacking in compatible software.' : '';
  const parts = [
    part('Optical uplinks', `4 × ${uplink} · ${uplinkSpeed}`,
      `Connect upstream distribution switches with supported optics. IEEE 1588 PTP timing messages can travel over Ethernet.${stacking}`,
      fastUplinks ? 'SFP+' : 'SFP', { count: 4, rows: 2, x: -.49, y: 0, span: .11 }),
    part('Powered copper downlinks', `${copper} × RJ-45 · 10/100/1000 Mbps · PoE/PoE+`,
      `Provide up to 30 W per PoE+ port within the shared budget. Two 250 W supplies offer up to ${maxPoe} W of PoE. Plan for up to ${failoverPoe} W on a single surviving 250 W supply.`,
      'RJ-45', { count: copper, rows: optical ? 1 : 2, x: .06, y: optical ? .57 : 0, span: .43 }),
    ...servicePorts({
      serial: { x: .70, y: .64, span: .047 },
      usb: { x: .53, y: -.60, span: .043 },
      storage: { x: .59, y: .65, span: .053 },
    }),
    part('Alarm I/O', '4 dry-contact inputs · 1 Form C relay output',
      'Bring enclosure and equipment contacts into switch monitoring or trigger an external indicator from the switch relay.',
      'Terminal block', { role: 'alarm', x: .70, y: -.64, span: .097 }),
    part('Power feed terminal', 'Covered cable-side screw terminals serving PSU 1 and PSU 2',
      'The connected feed must match the installed power module. For redundancy, connect independent feeds and verify the remaining supply can carry the required load.',
      'Terminal block', { role: 'power', x: .89, y: 0, span: .094 }),
    part('Power supply bays', '2 × removable industrial power module positions',
      'Fit PWR-RGD-LOW-DC-H for 150 W on 24–60 V DC nominal. For nominal 100–240 V AC or 100–250 V DC, choose PWR-RGD-AC-DC-H at 150 W or PWR-RGD-AC-DC-250 at 250 W. The 250 W option extends the installed chassis depth from 14 to 15.18 inches.',
      'Power supply bay', { role: 'expansion', side: 'rear', count: 2, x: -.10, y: 0, span: .82, moduleHeight: .69 }),
  ];
  if (optical) parts.splice(2, 0, part('Optical downlinks', `${optical} × SFP · 100/1000 Mbps`,
    'Connect fiber to remote control cabinets, industrial switches or protection relays with a supported transceiver.',
    'SFP', { count: optical, x: .06, y: -.57, span: .43 }));
  if (timing) parts.push(...rackTimingPorts());
  const purpose = timing
    ? `Aggregate industrial fiber and PoE connections with ${uplinkSpeed} uplinks. Distribute precision time to industrial endpoints over Ethernet or supported IRIG-B links.`
    : `Connect an industrial rack to the distribution network with four optical uplinks and ${copper} powered copper downlinks.`;
  return exhibit(parentId, name, purpose, timing ? ie5000Guide : ie4010Guide,
    { rackUnits: 1, heightInches: 1.75, widthInches: 17.5, depthInches: 14 }, parts);
}

export const installedIndustrialRackModels = [
  dinSwitch('4TC4G-E', 'Choose copper or fiber at both the field-facing and upstream connections on a compact cabinet switch.', { comboDownlinks: true }),
  dinSwitch('8T4G-E', 'Connect eight Fast Ethernet copper endpoints and select copper or fiber for each upstream link.', { copper: 8 }),
  dinSwitch('8S4G-E', 'Connect eight Fast Ethernet fiber drops from remote cabinets or field equipment.', { fiber: 8 }),
  dinSwitch('4T4P4G-E', 'Connect Fast Ethernet field devices and deliver power to up to four compatible endpoints.', { copper: 4, powered: 4 }),
  dinSwitch('16T4G-E', 'Concentrate sixteen Fast Ethernet copper drops in a field control cabinet.', { copper: 16 }),
  dinSwitch('4S8P4G-E', 'Mix Fast Ethernet fiber runs with PoE copper drops for powered field equipment.', { fiber: 4, powered: 8 }),
  dinSwitch('8GT4G-E', 'Connect eight Gigabit copper field devices or place a RedBox between a single-attached device and two PRP networks.', { gigabit: true, copper: 8 }),
  dinSwitch('8GS4G-E', 'Connect Gigabit fiber runs to field devices or remote cabinets.', { gigabit: true, fiber: 8 }),
  dinSwitch('4GC4GP4G-E', 'Use Gigabit combo ports for flexible field media and four PoE copper drops to power endpoints.', { gigabit: true, powered: 4, comboDownlinks: true }),
  dinSwitch('16GT4G-E', 'Concentrate sixteen Gigabit copper drops in a field control cabinet.', { gigabit: true, copper: 16 }),
  dinSwitch('8GT8GP4G-E', 'Mix sixteen Gigabit copper devices in one cabinet, including up to eight that draw power over Ethernet.', { gigabit: true, copper: 8, powered: 8 }),
  dinSwitch('4GS8GP4G-E', 'Combine Gigabit fiber to remote cabinets with powered Gigabit copper at the edge.', { gigabit: true, fiber: 4, powered: 8 }),
  rackSwitch('ie4010', 'IE-4010-4S24P', { copper: 24 }),
  rackSwitch('ie4010', 'IE-4010-16S12P', { copper: 12 }),
  rackSwitch('ie5000', 'IE-5000-16S12P', { copper: 12 }),
  rackSwitch('ie5000', 'IE-5000-12S12P-10G', { copper: 12, fastUplinks: true }),
];
