const compactData = 'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-2960-c-series-switches/data_sheet_c78-639705.html';
const compactCxData = 'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-3560-cx-series-switches/datasheet-c78-733229.html';

const familyAnchors = {
  '2960-c': 'support-switches-catalyst-2960-c-series-switches',
  '2960-cx': 'support-switches-catalyst-2960-cx-series-switches',
  '3560-c': 'support-switches-catalyst-3560-c-series-switches',
  '3560-cx': 'support-switches-catalyst-3560-cx-series-switches',
};

function port(label, detail, note, connector, geometry) {
  return {
    entry: [label, detail, note],
    bank: { connector, count: 1, role: 'data', side: 'front', ...geometry },
  };
}

function accessPorts(count, speed, poe, geometry) {
  return port(poe ? `${poe.type} access ports · power out` : 'Copper access ports',
    `${count} × RJ-45 · ${speed}${poe ? ` · ${poe.type}` : ''}`,
    poe?.note ?? 'Connect room or desk devices and assign each port to the appropriate access VLAN.',
    'RJ-45', { count, ...geometry });
}

function consolePorts(usbStorage) {
  const parts = [
    port('Serial console', 'RJ-45 · RS-232', 'Connect a console cable for direct access to the local IOS CLI.',
      'RJ-45', { role: 'console', x: -.81, y: -.32, span: .082, markerScale: .59 }),
    port('USB console', '5-pin USB Mini-B', 'Use a USB cable to reach the local IOS CLI from a computer.',
      'USB Mini-B', { role: 'console', x: -.81, y: .69, span: .057, markerScale: .59 }),
  ];
  if (usbStorage) parts.push(port('USB flash port', 'USB Type-A',
    'Attach compatible USB storage to transfer IOS images or configuration files.',
    'USB-A', { role: 'storage', x: -.61, y: .69, span: .063, markerScale: .59 }));
  return parts;
}

function uplinkPorts(mode, downstreamPoe) {
  if (mode === 'pd' || mode === 'pd-cx') {
    const cx = mode === 'pd-cx';
    const legacyPower = downstreamPoe
      ? 'These uplinks carry Ethernet and can receive inline power from the upstream switch. The switch can pass surplus power to endpoints.'
      : 'These uplinks carry Ethernet and can receive inline power from the upstream switch to power this chassis.';
    return [port('PD uplinks · power in', '2 × Gigabit RJ-45 · Ethernet and incoming power',
      cx ? 'PD1 and PD2 forward upstream Ethernet and receive power from the closet switch. One PoE+ uplink powers the switch itself. One Cisco UPOE uplink makes up to 22 W available for endpoints, and two make up to 68 W available.'
        : legacyPower,
      'RJ-45', { role: 'power', count: 2, x: .77, y: 0, span: .23 })];
  }
  const combo = mode === 'combo';
  const tenGigabit = mode === 'ten-gigabit' || mode === 'optical-only';
  const shared = 'Each dual-purpose uplink has a copper jack and an SFP cage. Choose one medium for each logical port.';
  const parts = [port(combo ? 'Combo uplinks · SFP cages' : 'Optical uplinks',
    `2 × ${tenGigabit ? 'SFP+ · up to 10 GbE' : 'SFP · up to 1 GbE'}`,
    combo ? shared : 'Connect to an upstream switch with a supported transceiver. The optical cages are separate network ports.',
    tenGigabit ? 'SFP+' : 'SFP', { count: 2, x: .77, y: mode === 'optical-only' ? 0 : .51, span: .23, markerScale: .59 })];
  if (mode !== 'optical-only') parts.push(port(combo ? 'Combo uplinks · copper jacks' : 'Copper uplinks',
    '2 × RJ-45 · 10/100/1000 Mbps', combo ? shared : 'Connect to upstream Ethernet or use the ports as additional data links. The copper uplinks are independent of the SFP cages.',
    'RJ-45', { count: 2, x: .77, y: -.47, span: .23, markerScale: .59 }));
  return parts;
}

function powerPort(uplinkMode) {
  if (uplinkMode === 'pd' || uplinkMode === 'pd-cx') {
    return port('Auxiliary DC input', 'Rear power adapter connector · external DC source',
      uplinkMode === 'pd-cx'
        ? 'Connect a supported 80 W auxiliary adapter as an independent source. The adapter alone leaves 54 W for downstream PoE+. Available PoE+ can reach 146 W when the adapter and two Cisco UPOE inputs are all present.'
        : 'Connect the supported PWR-ADPT external adapter to power the switch independently of the powered uplinks.',
      'DC', { role: 'power', side: 'rear', x: .57, y: 0, span: .11 });
  }
  return port('AC input', 'Rear IEC inlet · 100–240 V AC',
    'The internal power supply powers the switch and, on powered models, its endpoint PoE allocation.',
    'IEC C14', { role: 'power', side: 'rear', x: .57, y: 0, span: .17 });
}

function compactSwitch(family, name, purpose, {
  count = 8, fastEthernet = false, multigigabit = false, usbStorage = false,
  depth = 8.4, uplinkMode = 'combo', poe = null,
} = {}) {
  const cx = family.endsWith('-cx');
  const access = accessPorts(multigigabit ? 6 : count, fastEthernet ? '10/100 Mbps' : '10/100/1000 Mbps', poe,
    { rows: 2, x: multigigabit ? -.23 : 0, y: 0, span: multigigabit ? .32 : .51 });
  const parts = [access];
  if (multigigabit) parts.push(port('Multigigabit PoE+ access ports', '2 × RJ-45 · 100 Mbps / 1 / 2.5 / 5 / 10 GbE',
    'Connect compatible high-rate endpoints, such as an AP. Check supported cable categories and negotiated speed. These ports share the 240 W PoE+ budget with the six Gigabit access ports.',
    'RJ-45', { count: 2, rows: 2, x: .29, y: 0, span: .115 }));
  parts.push(...uplinkPorts(uplinkMode, poe), ...consolePorts(cx || usbStorage), powerPort(uplinkMode));
  return {
    parentId: familyAnchors[family],
    product: { id: name.toLowerCase(), name, purpose, source: cx ? compactCxData : compactData },
    interfaces: parts.map(({ entry }) => entry),
    panel: { faceplate: { heightInches: 1.75, widthInches: 10.6, depthInches: depth, banks: parts.map(({ bank }) => bank) } },
  };
}

function poeBudget(type, watts) {
  return { type, note: `Supply Ethernet and endpoint power from the access bank. This chassis has a shared ${watts} W ${type} budget.` };
}

export const installedCompactCatalystModels = [
  compactSwitch('2960-c', 'WS-C2960C-8TC-L', 'Add eight Fast Ethernet outlets in a small room with LAN Base Layer 2 features.', { fastEthernet: true }),
  compactSwitch('2960-c', 'WS-C2960C-8TC-S', 'Add eight Fast Ethernet outlets with the LAN Lite software tier.', { fastEthernet: true }),
  compactSwitch('2960-c', 'WS-C2960C-8PC-L', 'Power room phones or other compatible Fast Ethernet endpoints in a compact cabinet.',
    { fastEthernet: true, depth: 9.4, poe: poeBudget('PoE', 124) }),
  compactSwitch('2960-c', 'WS-C2960C-12PC-L', 'Add twelve Fast Ethernet access ports with shared endpoint power.',
    { count: 12, fastEthernet: true, depth: 9.4, poe: poeBudget('PoE', 124) }),
  compactSwitch('2960-c', 'WS-C2960CG-8TC-L', 'Extend the wiring closet to eight Gigabit endpoints over two flexible-media uplinks.', { usbStorage: true }),
  compactSwitch('2960-c', 'WS-C2960CPD-8TT-L', 'Power this eight-port room switch through a compatible upstream link or auxiliary adapter.',
    { fastEthernet: true, depth: 6.8, uplinkMode: 'pd' }),
  compactSwitch('2960-c', 'WS-C2960CPD-8PT-L', 'Receive power from the wiring closet and pass part of it to Fast Ethernet endpoints.', {
    fastEthernet: true, depth: 6.8, uplinkMode: 'pd', poe: { type: 'PoE',
      note: 'These ports source endpoint power. A single PoE+ uplink leaves up to 7 W for endpoints, dual PoE+ leaves up to 22.4 W, and one compatible Cisco UPOE uplink leaves up to 30.8 W.' },
  }),
  compactSwitch('2960-cx', 'WS-C2960CX-8TC-L', 'Provide eight Gigabit data ports with separate Gigabit copper and optical uplinks.', { uplinkMode: 'separate' }),
  compactSwitch('2960-cx', 'WS-C2960CX-8PC-L', 'Connect and power eight Gigabit endpoints near the work area.',
    { depth: 9.4, uplinkMode: 'separate', poe: poeBudget('PoE+', 124) }),
  compactSwitch('3560-c', 'WS-C3560C-8PC-S', 'Deploy compact routed access for eight Fast Ethernet ports with PoE+.',
    { fastEthernet: true, depth: 9.4, poe: poeBudget('PoE+', 124) }),
  compactSwitch('3560-c', 'WS-C3560C-12PC-S', 'Serve up to twelve Fast Ethernet devices with optional PoE+ and local routing.',
    { count: 12, fastEthernet: true, depth: 9.4, poe: poeBudget('PoE+', 124) }),
  compactSwitch('3560-c', 'WS-C3560CG-8TC-S', 'Extend Gigabit copper access with IP Base routing and flexible uplink media.', { usbStorage: true }),
  compactSwitch('3560-c', 'WS-C3560CG-8PC-S', 'Connect Gigabit endpoints that draw PoE+ and support routing at the work area.',
    { usbStorage: true, depth: 9.4, poe: poeBudget('PoE+', 124) }),
  compactSwitch('3560-c', 'WS-C3560CPD-8PT-S', 'Route room traffic and pass upstream power to compatible Gigabit endpoints.', {
    usbStorage: true, depth: 7.6, uplinkMode: 'pd', poe: { type: 'PoE',
      note: 'These ports source endpoint power. Two PoE+ uplinks leave up to 15.4 W for endpoints. A compatible Cisco UPOE feed leaves up to 23.8 W.' },
  }),
  compactSwitch('3560-cx', 'WS-C3560CX-8TC-S', 'Provide eight Gigabit access ports with IP Base routing and four Gigabit uplinks.', { uplinkMode: 'separate' }),
  compactSwitch('3560-cx', 'WS-C3560CX-12TC-S', 'Provide twelve Gigabit access ports with IP Base routing and four Gigabit uplinks.', { count: 12, uplinkMode: 'separate' }),
  compactSwitch('3560-cx', 'WS-C3560CX-8PC-S', 'Connect and power Gigabit endpoints with a 240 W shared budget and Gigabit uplinks.',
    { depth: 9.4, uplinkMode: 'separate', poe: poeBudget('PoE+', 240) }),
  compactSwitch('3560-cx', 'WS-C3560CX-12PC-S', 'Connect up to twelve powered Gigabit endpoints with four Gigabit uplinks.',
    { count: 12, depth: 9.4, uplinkMode: 'separate', poe: poeBudget('PoE+', 240) }),
  compactSwitch('3560-cx', 'WS-C3560CX-12PD-S', 'Aggregate twelve PoE+ Gigabit ports through two 10 GbE optical and two Gigabit copper uplinks.',
    { count: 12, depth: 9.4, uplinkMode: 'ten-gigabit', poe: poeBudget('PoE+', 240) }),
  compactSwitch('3560-cx', 'WS-C3560CX-8PT-S', 'Receive power from the wiring closet and distribute the remaining budget to phones, APs, or other room devices.', {
    depth: 7, uplinkMode: 'pd-cx', poe: { type: 'PoE+',
      note: 'These access ports supply power to connected devices. Each can provide up to 30 W within the power budget left after powering the switch itself. Inspect the separate PD uplinks and rear auxiliary feed to determine the total available budget.' },
  }),
  compactSwitch('3560-cx', 'WS-C3560CX-8XPD-S', 'Connect newer high-rate access points through two multigigabit access ports and two 10 GbE optical uplinks.',
    { depth: 10.4, multigigabit: true, uplinkMode: 'optical-only', poe: poeBudget('PoE+', 240) }),
];
