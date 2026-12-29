const installationGuide = 'https://www.cisco.com/c/en/us/td/docs/IIOT/switches/ie35xx/hw-install-guide/b-ie35xx-hig/m_overview.html';
const dataSheet = 'https://www.cisco.com/c/en/us/products/collateral/networking/industrial-switches/ie3500-rugged-series/ie3500-rugged-series-ds.html';

const baseDimensions = { heightInches: 6, depthInches: 5.29, mounting: 'DIN rail' };
const serviceLayer = 'ie3500-service';
const powerByPort = { poe: 'PoE+ up to 30 W per port', fourPair: '4PPoE up to 90 W per port' };

function part(label, medium, note, connector, placement) {
  return {
    interface: [label, medium, note],
    bank: { connector, side: 'front', role: 'data', count: 1, markerScale: .48, ...placement },
  };
}

function exhibit(parentId, name, purpose, source, widthInches, parts) {
  return {
    parentId,
    product: { id: name.replace(/=$/, '').toLowerCase(), name, purpose, source },
    layout: 'switch',
    interfaces: parts.map(part => part.interface),
    panel: { faceplate: { ...baseDimensions, widthInches, banks: parts.map(part => part.bank) } },
  };
}

function copperBanks(power, baseBudget, totalBudget) {
  const poeNote = baseBudget === totalBudget
    ? `The base and any installed expansion share a system budget of up to ${totalBudget} W with sufficient DC capacity.`
    : `The base ports share up to ${baseBudget} W. A supported expansion and sized DC supplies can raise the system total to ${totalBudget} W.`;
  const description = '4 × RJ-45 · 10/100/1000 Mbps' + (power ? ` · ${powerByPort[power]}` : '');
  const note = power
    ? `Connect and power compatible access points, cameras or field equipment. ${poeNote}`
    : 'Connect copper Ethernet equipment such as a PLC or operator terminal. Use the endpoint’s approved power source.';
  return [['Gi1/4–7', .48], ['Gi1/8–11', -.54]].map(([range, y]) =>
    part(`Copper downlinks · ${range}`, description, note, 'RJ-45',
      { count: 4, rows: 4, rowSpacing: .085, x: .025, y, span: .25 }));
}

function uplinks(fast) {
  return part(fast ? 'Optical uplinks · Te1/1–3' : 'Optical uplinks · Gi1/1–3',
    fast ? '3 × SFP+ · 1/10 GbE' : '3 × SFP · 100/1000 Mbps',
    'Connect the cabinet switch to distribution or another industrial switch. Match supported transceivers, media, speed and reach at both ends.',
    fast ? 'SFP+' : 'SFP', { count: 3, rows: 3, rowSpacing: .105, x: -.53, y: -.06, span: .24 });
}

function powerInputs(power) {
  const voltage = power ? '12–54 V DC nominal' : '12–48 V DC nominal';
  const note = power
    ? 'With both feeds available, the switch draws from the higher-voltage source. Set the PoE budget for the smaller supply so the remaining feed can carry it after a failure.'
    : 'Use one DC feed or two independent feeds. With both available, the switch draws from the source with the higher voltage and can continue on the alternate feed if it fails.';
  return part('DC-A and DC-B', `2 × screw-terminal power inputs · ${voltage}`, note, 'Terminal block',
    { role: 'power', count: 2, rows: 2, rowSpacing: .17, x: .62, y: .47, span: .24 });
}

const commonBaseParts = [
  part('Serial console', 'RJ-45 · RS-232',
    'Connect a serial console cable to access the local IOS XE CLI. The USB console normally takes input priority when both consoles are connected.',
    'RJ-45', { role: 'console', x: -.81, y: .67, span: .21 }),
  part('USB service cover', 'Front screw-secured cover',
    'Select the USB console or USB host to inspect the respective connector beneath this cover.',
    'Service cover', { role: 'expansion', x: -.49, y: .73, span: .17, moduleHeight: .22, covers: serviceLayer }),
  part('USB console', 'USB Type-C · behind the front service cover',
    'Open a local terminal session through the service computer’s USB connection.',
    'USB Type-C', { role: 'console', x: -.49, y: .82, span: .14, markerScale: .35, layer: serviceLayer }),
  part('USB host', 'USB 2.0 Type-A · behind the front service cover',
    'Attach supported removable media for file or image maintenance.',
    'USB Type-A', { role: 'storage', x: -.49, y: .59, span: .14, markerScale: .35, layer: serviceLayer }),
  part('SD card slot', 'Removable SD flash · optional 16 GB card',
    'Use supported flash for file transfers or a prepared Swap Drive replacement.',
    'SD card slot', { role: 'expansion', x: -.53, y: -.75, span: .17, moduleHeight: .27 }),
  part('Express Setup button', 'Recessed front-panel control',
    'Locate the setup control for first-time commissioning using the documented Express Setup procedure.',
    'Setup button', { role: 'button', buttonSize: .023, x: .56, y: -.15, span: .11, markerScale: .38 }),
  part('Alarm terminal', '6-position block · 2 dry-contact inputs and 1 Form C relay output',
    'Monitor discrete field contacts or signal an external alarm device from the switch relay.',
    'Terminal block', { role: 'alarm', count: 3, rows: 3, rowSpacing: .096, x: .54, y: -.66, span: .15 }),
  part('Protective chassis ground', 'Grounding lug',
    'Identify the base unit’s protective bonding point beside the alarm block.',
    'Ground lug', { role: 'mount', x: .88, y: -.70, span: .096, markerScale: .38 }),
  part('Side expansion interface', 'Covered right-side power and data connector',
    'Mate a single supported IEM-3500 module with the right side of the base unit while the switch is powered down. Use a PoE-capable base for a powered expansion.',
    'Expansion connector cover', { role: 'expansion', side: 'right', x: -.09, y: 0, span: .45 }),
  part('DIN-rail latch', 'Rear spring-loaded mounting latch',
    'Identify the rear rail hooks and latch. Attach a chosen expansion before mounting the assembly on the rail.',
    'DIN rail latch', { role: 'expansion', side: 'rear', x: 0, y: -.43, span: .47, moduleHeight: .35 }),
];

const chassis = [
  { model: 'IE-3500-8T3S', width: 3.48,
    purpose: 'Connect eight independently powered copper devices and use three Gigabit SFP cages for industrial uplinks.' },
  { model: 'IE-3500-8P3S', width: 3.48, power: 'poe', baseBudget: 240, totalBudget: 360,
    purpose: 'Power cabinet endpoints over eight Gigabit PoE+ downlinks and take three Gigabit SFP paths upstream.' },
  { model: 'IE-3505-8T3S', width: 3.48, advanced: true,
    purpose: 'Connect independently powered field equipment and use the onboard FPGA for supported PRP, HSR and DLR designs.' },
  { model: 'IE-3505-8P3S', width: 3.98, power: 'poe', baseBudget: 240, totalBudget: 480, advanced: true,
    purpose: 'Power compatible field endpoints and use the onboard FPGA for supported PRP, HSR and DLR designs.' },
  { model: 'IE-3500-8T3X', width: 3.98, fast: true,
    purpose: 'Concentrate eight Gigabit copper drops onto three 10 GbE uplink cages for a high-traffic manufacturing cell.' },
  { model: 'IE-3500-8U3X', width: 4.38, fast: true, power: 'fourPair', baseBudget: 480, totalBudget: 480,
    purpose: 'Feed high-power field devices over Gigabit copper and take traffic to distribution over 10 GbE uplinks.' },
];

function baseSwitch(config) {
  const { model, width, fast, power, baseBudget, totalBudget, advanced, purpose } = config;
  const parts = [uplinks(fast), ...copperBanks(power, baseBudget, totalBudget), powerInputs(power), ...commonBaseParts];
  const scope = advanced ? ' Check the IOS XE release, FPGA profile and eligible interface pairs for each protocol.' : '';
  const parentId = advanced ? 'ie3505' : 'ie3500';
  return [['E', 'Essentials'], ['A', 'Advantage']].map(([suffix, license]) =>
    exhibit(parentId, `${model}-${suffix}`, `${purpose}${scope} This SKU ships with Network ${license}.`, installationGuide, width, parts));
}

function modulePorts({ copper, optical, power, wide }) {
  const total = copper + optical;
  const multiGig = power === 'fourPair';
  const rates = multiGig ? '100/1000/2500 Mbps' : '10/100/1000 Mbps';
  const copperNote = power
    ? 'Use a supported PoE-capable base and check the system budget for the base ports and all attached powered devices.'
    : 'Use the added copper links for PLCs or other independently powered industrial Ethernet devices.';
  const positions = wide ? [.035, .62] : [.48];
  const copperGroup = (position, count, x, y, rowSpacing = .09) =>
    part(`${power ? 'Powered copper' : 'Copper'} downlinks${position ? ' · ' + position : ''}`,
      `${count} × RJ-45 · ${rates}` + (power ? ` · ${powerByPort[power]}` : ''),
      copperNote, 'RJ-45', { count, rows: count, x, y, span: .27, rowSpacing });
  const opticalGroup = (position, count, x, y) =>
    part(`Fiber downlinks${position ? ' · ' + position : ''}`, `${count} × SFP · 100/1000 Mbps`,
      'Use compatible SFPs to connect remote field equipment. The installed base switch still provides the three upstream cages.',
      'SFP', { count, rows: count, x, y, span: .27, rowSpacing: .09 });
  if (multiGig) return [copperGroup('', 4, .62, 0, .19)];
  if (optical === total) {
    return [opticalGroup('top', 4, positions[0], .52), opticalGroup('bottom', 4, positions[0], -.52)];
  }
  if (optical) {
    const mixedColumn = positions.at(-1);
    const mixed = [copperGroup(wide ? 'right column' : '', 6, mixedColumn, .27), opticalGroup('', 2, mixedColumn, -.70)];
    if (!wide) return mixed;
    return [copperGroup('top left', 4, positions[0], .52), copperGroup('bottom left', 4, positions[0], -.52), ...mixed];
  }
  if (!wide) return [copperGroup('top', 4, positions[0], .52), copperGroup('bottom', 4, positions[0], -.52)];
  return [copperGroup('top left', 4, positions[0], .52), copperGroup('bottom left', 4, positions[0], -.52),
    copperGroup('top right', 4, positions[1], .52), copperGroup('bottom right', 4, positions[1], -.52)];
}

const modules = [
  { model: 'IEM-3500-8T=', copper: 8, optical: 0, purpose: 'Add eight Gigabit copper links to a cabinet switch for independently powered field devices.' },
  { model: 'IEM-3500-8S=', copper: 0, optical: 8, purpose: 'Add eight 100/1000 Mbps SFP cages for field-facing fiber drops.' },
  { model: 'IEM-3500-16T=', copper: 16, optical: 0, wide: true, purpose: 'Add sixteen Gigabit copper links for a cabinet with high wired endpoint density.' },
  { model: 'IEM-3500-6T2S=', copper: 6, optical: 2, purpose: 'Add six Gigabit copper links and two 100/1000 Mbps SFP cages for mixed-media field connections.' },
  { model: 'IEM-3500-14T2S=', copper: 14, optical: 2, wide: true, purpose: 'Add fourteen Gigabit copper links and two 100/1000 Mbps SFP cages in two columns.' },
  { model: 'IEM-3500-8P=', copper: 8, optical: 0, power: 'poe', purpose: 'Add eight Gigabit PoE+ downlinks to a supported PoE-capable base switch.' },
  { model: 'IEM-3500-16P=', copper: 16, optical: 0, power: 'poe', wide: true, purpose: 'Add sixteen Gigabit PoE+ downlinks. Check how much power the specific base switch and DC supply can allocate across all ports.' },
  { model: 'IEM-3500-4MU=', copper: 4, optical: 0, power: 'fourPair', wide: true,
    purpose: 'Add four 2.5 GbE 4PPoE links on a PoE-capable base. Use documented IE3505 base port pairs for PRP, HSR or DLR.' },
];

function expansionModule(config) {
  const range = `${config.power === 'fourPair' ? 'TwoGigabitEthernet' : 'GigabitEthernet'}2/1–${config.copper + config.optical}`;
  const parts = [
    ...modulePorts(config),
    part('Host backplane connector', 'Left-side power and data connection',
      `Attach the module to the IE3500 or IE3505 base for data and power. IOS XE exposes the added ports as ${range}.`,
      'Expansion backplane', { role: 'expansion', side: 'left', x: -.09, y: 0, span: .45 }),
    part('EMC ground', 'Front electromagnetic compatibility bonding point',
      'Locate the expansion module’s EMC ground. The base unit has the switch assembly’s protective ground.',
      'Ground screw', { role: 'mount', x: .86, y: -.89, span: .13, markerScale: .36 }),
  ];
  return exhibit('ie3500-expansion', config.model, config.purpose, dataSheet, config.wide ? 3.26 : 2.51, parts);
}

export const ie3500HardwareModels = [
  ...chassis.flatMap(baseSwitch),
  ...modules.map(expansionModule),
];
