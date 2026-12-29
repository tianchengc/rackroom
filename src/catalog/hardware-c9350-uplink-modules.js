const dataSheet = 'https://www.cisco.com/site/us/en/products/collateral/networking/switches/c9350-series-smart-switches/c9350-series-smart-switches-ds.html';
const installGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco9350/hig/c9350-smart-hig/install-a-switch/installing-a-network-module-on-the-switch.html';
const frontPanelGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco9350/hig/c9350-smart-hig/product-overview-9350/front-panel-components-9350.html';
const release262 = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/release-notes/c9350-series-smart-switches-release-notes-262x.html';

const uplinkPath = ['C9350 access or distribution port', 'C9350 switching fabric', 'Installed uplink module', 'Upstream switch or router'];
const highBandwidthHosts = 'C9350-48HX, C9350-48TX and C9350-24Y';
const matchedOptics = 'Match supported transceivers and the configured speed at both ends of the link.';

function part(label, medium, note, connector, placement) {
  return {
    details: [label, medium, note],
    bank: { connector, role: 'data', side: 'front', count: 1, markerScale: .43, ...placement },
  };
}

function portBank(label, count, connector, speed, note, placement) {
  return part(label, `${count} × ${connector} · ${speed}`, note, connector, { count, ...placement });
}

const latch = part('Ejector and latch', 'Front fold-away module handle',
  'Seat the module in the compatible front bay and secure its faceplate with the ejector and latch.',
  'Ejector and latch', { role: 'expansion', x: -.13, y: -.88, span: .69, moduleHeight: .14, markerScale: .36 });

const topVents = part('Air intake', 'Front ventilation openings',
  'Keep the front openings clear so air can pass through the module bay.',
  'Air intake', { role: 'vent', count: 3, x: -.08, y: .83, span: .73, markerScale: .36 });

const twoPortVents = part('Air intake', 'Front ventilation above the two cages',
  'Keep the front openings clear so air can pass through the module bay.',
  'Air intake', { role: 'vent', count: 6, rows: 2, rowSpacing: .29, x: -.08, y: .40, span: .76, markerScale: .36 });

function exhibit(suffix, purpose, source, ports, intake = topVents) {
  const name = `C9350-NM-${suffix}`;
  const parts = [...ports, intake, latch];
  return {
    parentId: 'c9350-uplink-modules',
    product: { id: name.toLowerCase(), name, purpose, source },
    path: uplinkPath,
    interfaces: parts.map(({ details }) => details),
    // Cisco's photos establish the face layout. Shell dimensions approximate the module in its 1 RU front bay.
    panel: { faceplate: { widthInches: 3.08, heightInches: 1.56, depthInches: 4.6, standaloneModule: true, approximateDimensions: true,
      banks: parts.map(({ bank }) => bank) } },
  };
}

const module2C = exhibit('2C', 'Connect two 40 or 100 GbE upstream links from a C9350 to campus distribution or core.',
  frontPanelGuide, [
    portBank('Uplink cages 1 and 2', 2, 'QSFP28', '40/100 GbE',
      `Use the two cages in the lower half of the faceplate. Cisco introduced this module in IOS XE 17.18.1. ${matchedOptics}`,
      { x: -.08, y: -.42, span: .71 }),
  ], twoPortVents);

const module4C = exhibit('4C', `Connect four 40 or 100 GbE uplinks. Supported chassis are ${highBandwidthHosts}.`, dataSheet, [
  portBank('Left uplink cages 1 and 2', 2, 'QSFP28', '40/100 GbE',
    'The left column places cage 1 above cage 2. C9350-48HX and C9350-48TX support this module from IOS XE 17.18.1.',
    { rows: 2, rowSpacing: .35, x: -.43, y: -.05, span: .27 }),
  portBank('Right uplink cages 3 and 4', 2, 'QSFP28', '40/100 GbE',
    `The right column places cage 3 above cage 4. The C9350-24Y was introduced in IOS XE 26.2.1. ${matchedOptics}`,
    { rows: 2, rowSpacing: .35, x: .32, y: -.05, span: .27 }),
]);

const module8Y = exhibit('8Y',
  'Choose eight 1/10/25 GbE links or switch the entire module to four active cages that support up to 50 GbE.', installGuide, [
    portBank('Upper uplink cages 1–4', 4, 'SFP56', '1/10/25 GbE or up to 50 GbE in four-port mode',
      'All eight cages support 1/10/25 GbE by default. The module-wide 50G setting enables 50 GbE on the four upper cages and disables the entire lower row.',
      { x: -.08, y: .29, span: .74 }),
    portBank('Lower uplink cages 5–8', 4, 'SFP56', '1/10/25 GbE in eight-port mode',
      'These four cages are automatically inactive in four-port mode. Plan the migration around every live link in this row before changing the module mode.',
      { x: -.08, y: -.35, span: .74 }),
  ]);

const module8L = exhibit('8L', `Connect eight multirate uplinks at up to 50 GbE each. Supported chassis are ${highBandwidthHosts}.`, release262, [
  portBank('Upper uplink cages 1, 3, 5 and 7', 4, 'SFP56', '1/10/25/50 GbE',
    'Cisco added this module in IOS XE 26.2.1. Both rows are usable at 50 GbE with supported transceivers.',
    { x: -.09, y: .29, span: .74 }),
  portBank('Lower uplink cages 2, 4, 6 and 8', 4, 'SFP56', '1/10/25/50 GbE',
    `Use these cages for up to four additional 50 GbE paths. ${matchedOptics}`,
    { x: -.09, y: -.35, span: .74 }),
]);

const module8M = exhibit('8M', 'Add eight multigigabit copper uplinks for twisted-pair connections to the upstream network.', frontPanelGuide, [
  portBank('Multigigabit copper uplinks', 8, 'RJ-45', '10/100 Mbps · 1/2.5/5/10 GbE',
    'Connect twisted-pair Ethernet directly to the module’s eight jacks. Verify the far-end speed and the cable rating for the chosen link.',
    { rows: 2, rowSpacing: .32, x: -.08, y: -.01, span: .74 }),
]);

export const c9350UplinkModels = [module2C, module4C, module8Y, module8L, module8M];
