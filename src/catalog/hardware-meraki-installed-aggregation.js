const install = 'https://documentation.meraki.com/Switching/MS_-_Switches/Install_and_Get_Started/Installation_Guides/';
const sources = {
  ms410: `${install}MS410_Series_Installation_Guide`,
  ms420: 'https://meraki.cisco.com/lib/pdf/meraki_datasheet_ms420.pdf',
  ms425: `${install}MS425_Series_Installation_Guide`,
  ms450: `${install}MS450_Series_Installation_Guide`,
};

const chassis = {
  ms410: { heightInches: 1.74, widthInches: 17.33, depthInches: 19 },
  ms420: { heightInches: 1.8, widthInches: 17.3, depthInches: 18.6 },
  ms425: { heightInches: 1.72, widthInches: 19, depthInches: 20.67 },
  ms450: { heightInches: 1.72, widthInches: 19.08, depthInches: 18.85 },
};

const orientation = ['Access or distribution peer', 'Front optical interface', 'Layer 2 switching or Layer 3 routing', 'Upstream optical path'];
const flexible = 'In Dashboard, choose two eligible ports per switch and enable Stacking under Switching › Monitor › Switch ports. Use the same port type and at least 10 Gb/s at both ends.';

function feature(label, medium, note, connector, position) {
  return {
    detail: [label, medium, note],
    bank: { side: 'front', role: 'data', count: 1, connector, ...position },
  };
}

function model(series, ports, purpose, features) {
  const id = `${series}-${ports}`;
  return {
    parentId: series,
    product: { id, name: `Cisco Meraki ${id.toUpperCase()}`, purpose, source: sources[series] },
    path: orientation,
    interfaces: features.map(({ detail }) => detail),
    panel: { faceplate: { rackUnits: 1, ...chassis[series], banks: features.map(({ bank }) => bank) } },
  };
}

function frontBanks(bankCount, connector, speed, note, centers, width) {
  return centers.map((x, index) => {
    const start = index * bankCount + 1;
    return feature(`Optical ports ${start}–${start + bankCount - 1}`, `${bankCount} × ${connector} · ${speed}`, note, connector,
      { count: bankCount, x, span: width, rows: 2, rowSpacing: .38 });
  });
}

function management(side, x) {
  return feature('Local status management', 'Dedicated RJ-45 Ethernet port',
    'Connect a laptop here to open the switch’s Local Status Page. Use a front data interface for the switched uplink to the network and Dashboard.',
    'RJ-45', { side, x, span: .075, role: 'management' });
}

function restore(side, x, y = 0) {
  return feature('Restore button', 'Recessed local service control',
    'Use the documented restore procedure during an authorized maintenance action. Check the power and uplink state when diagnosing cloud reachability.',
    'Restore button', { side, x, y, span: .039, role: 'button' });
}

function status(x) {
  return feature('Switch status indicator', 'Front status LED',
    'Compare the switch status with the uplink and network reachability when checking its Dashboard connection.',
    'Status LED', { role: 'indicator', x, span: .028 });
}

function stackPorts(dataRate, connector, x) {
  return feature('Dedicated stack ports 1–2', `2 × ${connector} · ${dataRate} per link`,
    'Use compatible Meraki stack cables between switches in this family. Cross port 1 to port 2 around the physical ring and use the front optical cages for network uplinks.',
    connector, { side: 'rear', role: 'stack', x, span: .085, count: 2, rows: 2, rowSpacing: .39 });
}

function rearService(fanCount, watts, shipped, fanCenter = -.20) {
  return [
    feature('Hot-swappable fan modules', `${fanCount} replaceable rear fan modules`,
      'Check chassis fan status and keep the rear exhaust clear.',
      'Fan module', { side: 'rear', role: 'expansion', count: fanCount, x: fanCenter, span: fanCount === 4 ? .43 : .38, moduleHeight: .63 }),
    feature('AC power supply bays', `2 hot-swappable bays · ${watts} W AC per supply`,
      `${shipped} The two bays provide supply redundancy when both have working units. Power input is 100–240 V AC.`,
      'IEC C14', { side: 'rear', role: 'power', count: 2, x: .55, span: .40 }),
  ];
}

const onePowerSupply = 'The switch ships with one supply.';

function ms410(ports, uplinks, centers) {
  return model('ms410', ports, `Aggregate ${ports} gigabit fiber links, forward upstream over SFP+, and stack through the dedicated rear pair.`, [
    ...frontBanks(16, 'SFP', '1 GbE', 'Connect gigabit optical links from access switches or other campus devices.', centers, .29),
    feature('Optical uplinks', `${uplinks} × SFP+ · 1 or 10 GbE`,
      'Connect the upstream distribution or core switch through the 10 GbE cages. The physical stack uses the rear QSFP+ pair.',
      'SFP+', { count: uplinks, x: .73, span: uplinks === 4 ? .20 : .12 }),
    status(-.83), restore('front', -.71),
    management('rear', -.82), stackPorts('40 Gb/s', 'QSFP+', -.64),
    ...rearService(2, 250, onePowerSupply, -.13),
  ]);
}

function ms420(ports, centers) {
  return model('ms420', ports, `Aggregate ${ports} optical links on this earlier 10 GbE Meraki switch. Choose two front optical ports for a flexible stack.`, [
    ...frontBanks(12, 'SFP+', '1 or 10 GbE', `Use the optical cages for switched traffic or uplinks. ${flexible}`, centers, .155),
    management('front', .68), restore('front', .81, -.40), status(.89),
    ...rearService(4, 400, 'The switch ships with two supplies.', -.43),
  ]);
}

function ms425(ports, centers) {
  return model('ms425', ports, `Aggregate ${ports} 10 GbE fiber links and use the two front QSFP+ cages for 40 GbE uplinks or flexible stacking.`, [
    ...frontBanks(16, 'SFP+', '1 or 10 GbE', `Use the front cages for fiber data links. ${flexible}`, centers, .29),
    feature('QSFP+ uplinks or flexible stack', '2 × QSFP+ · 40 GbE',
      'These front cages start as Ethernet ports. Configure them for flexible stacking in Dashboard before connecting the stack links. Preserve a separate uplink for Dashboard connectivity.',
      'QSFP+', { count: 2, x: .72, span: .095, rows: 2, rowSpacing: .40 }),
    status(-.83),
    management('rear', -.82), restore('rear', -.68, -.41),
    ...rearService(3, 250, onePowerSupply, -.19),
  ]);
}

const ms450 = model('ms450', 12,
  'Aggregate twelve 40 GbE optical links and connect the core over dual 100 GbE uplinks. A separate rear pair carries the physical stack.', [
    ...frontBanks(4, 'QSFP+', '40 GbE', 'Attach the switch or distribution links to the front 40 GbE cages.', [-.54, -.20, .14], .14),
    feature('Uplinks 13–14', '2 × QSFP28 · 100 GbE',
      'These front cages connect the switch to the upstream network. The rear stack pair has its own numbered connectors.',
      'QSFP28', { count: 2, x: .49, span: .08, rows: 2, rowSpacing: .40 }),
    status(-.84), restore('rear', -.91, -.40), management('rear', -.80), stackPorts('100 Gb/s', 'QSFP28', -.58),
    ...rearService(3, 250, onePowerSupply, -.14),
  ]);

export const merakiInstalledAggregationModels = [
  ms410(16, 2, [.05]),
  ms410(32, 4, [-.42, -.06]),
  ms420(24, [-.25, -.04]),
  ms420(48, [-.69, -.30, .08, .46]),
  ms425(16, [.05]),
  ms425(32, [-.41, -.05]),
  ms450,
];
