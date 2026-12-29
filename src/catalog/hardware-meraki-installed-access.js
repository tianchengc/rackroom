const merakiSwitchGuides = 'https://documentation.meraki.com/Switching/MS_-_Switches/Install_and_Get_Started/Installation_Guides/';

const accessVariants = [
  { suffix: '24', ports: 24, budget: 0 },
  { suffix: '24p', ports: 24, budget: 370 },
  { suffix: '48', ports: 48, budget: 0 },
  { suffix: '48lp', ports: 48, budget: 370 },
  { suffix: '48fp', ports: 48, budget: 740 },
];

function part(name, medium, use, bank) {
  return { instruction: [name, medium, use], bank: { side: 'front', count: 1, ...bank } };
}

function copperPorts(ports, budget) {
  const position = ports === 24 ? { x: .263, span: .365 } : { x: -.124, span: .727 };
  const detail = budget
    ? 'Connect computers, phones, cameras and access points to their assigned VLANs. The ' + budget + ' W PoE budget is shared across the switch.'
    : 'Connect endpoints with their own power to the assigned VLAN. These interfaces carry Ethernet data.';
  return part(ports + ' gigabit access ports', 'RJ-45 · 10, 100 or 1000 Mb/s' + (budget ? ' · PoE/PoE+' : ''), detail,
    { ...position, connector: 'RJ-45', role: 'data', count: ports, rows: 2, y: -.08, rowSpacing: .267 });
}

function uplinkPorts(uplink) {
  const speed = uplink === 'SFP' ? '1 GbE' : '1 or 10 GbE';
  return part('4 ' + uplink + ' uplinks', uplink + ' · ' + speed,
    'Connect to distribution or aggregation using supported modules and matching settings at both ends. The physical stack has dedicated connectors on the back.',
    { connector: uplink, role: 'uplink', count: 4, x: .796, y: -.43, span: .128 });
}

const cloudStatus = part('Power and cloud status', 'Front status light',
  'Steady white indicates the switch is operational and connected to the Meraki cloud. Steady orange indicates the switch cannot currently reach the cloud.',
  { connector: 'Status LED', role: 'indicator', x: -.928, y: .35, span: .016 });

const restore = part('Restore button', 'Recessed front control',
  'Use the procedure in the installation guide when you need to recover the switch. A factory restore clears its local settings and interrupts service.',
  { connector: 'Restore button', role: 'button', x: -.928, y: -.37, span: .022 });

const localManagement = part('Local management', 'RJ-45 · dedicated management connection',
  'Connect a computer here to reach the Local Status Page for setup or troubleshooting. Use the switch’s data network to reach upstream services.',
  { side: 'rear', connector: 'RJ-45', role: 'management', x: -.848, y: -.27, span: .043 });

function stackPorts(peerRule) {
  return part('2 physical stack ports', 'QSFP+ stack · 80 Gb/s stacking bandwidth',
    'Use a supported Meraki stacking cable such as MA-CBL-40G-50CM. ' + peerRule + ' A ring uses both connections on each member.',
    { side: 'rear', connector: 'QSFP+ stack', role: 'stack', count: 2, x: -.642, y: -.41, span: .094 });
}

const mixedStack = stackPorts('MS210 and MS225 switches can share the same physical stack.');
const ms250Stack = stackPorts('Build the stack with other MS250 switches.');

function coolingVent(budget) {
  const medium = budget ? 'Fixed internal fan · rear vent' : 'Fanless cooling · rear vent';
  return part('Chassis ventilation', medium, 'Keep the opening clear so heat can leave the switch.',
    { side: 'rear', connector: 'Vent grille', role: 'vent', x: -.151, span: .115 });
}

const rps = part('Optional external redundant power', '22-pin · Cisco RPS2300',
  'In an existing installation the PWR-RPS2300 chassis provides backup power through a CAB-RPS2300-E= cable. Cisco ended RPS2300 sales on May 31, 2023 and lists no replacement for it.',
  { side: 'rear', connector: 'RPS 2300', role: 'power', x: .528, y: -.34, span: .18, moduleHeight: .46 });

const fixedAcInput = part('AC input', 'IEC C14 · 100–240 V AC',
  'Connect the region-appropriate AC cord to the inlet for the fixed internal supply.',
  { side: 'rear', connector: 'IEC C14', role: 'power', x: .851, y: .18, span: .065 });

const standardMs250Supply = { 0: 250, 370: 640, 740: 1025 };

function ms250Power(budget) {
  const watts = standardMs250Supply[budget];
  const cord = watts === 250 ? '' : ' The ' + watts + ' W supply requires a C15 power cord.';
  return part('2 hot-swappable AC supply bays', watts + ' W standard module · 100–240 V AC',
    'The switch ships with one modular AC supply. A second compatible module provides power redundancy.' + cord,
    { side: 'rear', connector: 'Power supply bay', role: 'power', count: 2, x: .515, span: .466, moduleHeight: .88 });
}

function accessModel(series, { suffix, ports, budget }) {
  const id = series + '-' + suffix;
  const modularPower = series === 'ms250';
  const uplink = series === 'ms210' ? 'SFP' : 'SFP+';
  const uplinkRole = series === 'ms210' ? 'gigabit uplinks' : '10 GbE uplinks';
  const accessRole = budget ? budget + ' W of shared PoE for endpoints' : 'copper access for self-powered endpoints';
  const routingRole = modularPower ? 'OSPF and optional dual AC supplies' : 'static routing and physical stacking';
  const depthInches = modularPower
    ? { 24: 14.89, '24p': 14.89, 48: 18.82, '48lp': 18.82, '48fp': 20.42 }[suffix]
    : { 24: 9.05, 48: 13.38 }[ports];
  const power = modularPower ? [ms250Power(budget)] : [coolingVent(budget), rps, fixedAcInput];
  const parts = [
    copperPorts(ports, budget), uplinkPorts(uplink), cloudStatus, restore,
    localManagement, modularPower ? ms250Stack : mixedStack, ...power,
  ];
  return {
    parentId: series,
    product: {
      id,
      name: 'Meraki ' + id.toUpperCase(),
      purpose: 'Serve a ' + ports + '-port access layer with ' + accessRole + ', ' + uplinkRole + ', ' + routingRole + '.',
      source: merakiSwitchGuides + series.toUpperCase() + '_Series_Installation_Guide',
    },
    interfaces: parts.map(({ instruction }) => instruction),
    panel: { faceplate: { rackUnits: 1, heightInches: 1.72, widthInches: 19, depthInches, banks: parts.map(({ bank }) => bank) } },
  };
}

export const merakiInstalledAccessModels = ['ms210', 'ms225', 'ms250']
  .flatMap(series => accessVariants.map(variant => accessModel(series, variant)));
