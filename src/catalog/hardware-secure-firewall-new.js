const guide200 = 'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/hardware/200/hw-install-200/m_overview.html';
const guide6100 = 'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/hardware/6100/fw-6100-install/m-overview.html';
const sheet6100 = 'https://www.cisco.com/c/en/us/products/collateral/security/firewalls/secure-firewall-6100-series/secure-firewall-6100-series-ds.html';

function part(label, medium, note, bank) {
  return {instruction:[label,medium,note],bank:{count:1,side:'front',...bank}};
}

function firewall(parentId, name, purpose, source, dimensions, parts) {
  return {
    parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    layout:'firewall',
    interfaces:parts.map(({instruction})=>instruction),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function desktopFirewall(name, purpose, depthInches, heightInches, parts) {
  return firewall('sf200',name,purpose,guide200,{widthInches:9.2,depthInches,heightInches},
    parts.map(({instruction,bank})=>({instruction,bank:{...bank,side:'rear'}})));
}

function data(label, medium, note, bank) {
  return part(label,medium,note,{role:'data',...bank});
}

function copper200(x,span) {
  return data('Ethernet 1/1 to 1/4','4 × RJ-45 · 1 GbE',
    'Connect copper Ethernet networks and check which ports are configured as switched or routed interfaces before applying policy.',
    {connector:'RJ-45',count:4,x,span,y:-.16});
}

const desktopConsole = part('Local serial console','RJ-45 RS-232 or USB Type-C',
  'Use the serial console for initial setup and recovery. Connect one console at a time. Cisco documents USB console priority when both are connected.',
  {connector:'RJ-45',role:'console',count:2,connectors:['RJ-45','USB Type-C'],x:.69,span:.18,y:-.15});

const desktopStorage = part('USB Type-A','USB 3.0 storage',
  'Attach supported removable storage for a configuration, backup, or startup image. Use the neighboring USB Type-C console for terminal access.',
  {connector:'USB Type-A',role:'storage',x:.89,span:.08,y:-.15});

function management200(x,y) {
  return part('Dedicated management','RJ-45 · 1 GbE',
    'Attach the management network for administrative and controller connectivity. Forward user and service traffic through the configured data interfaces.',
    {connector:'RJ-45',role:'management',x,span:.08,y});
}

function power200(medium,note) {
  return part('External adapter input',medium,note,{connector:'DC',role:'power',x:-.85,span:.12});
}

const csf220 = desktopFirewall('CSF220',
  'Protect a small branch with four copper data ports and one separate 1 GbE SFP uplink. Cisco supports this model from Threat Defense 10.0 and also provides an ASA option.',7.8,1.15,[
    copper200(-.44,.28),
    data('Ethernet 1/5','SFP · 1 GbE',
      'Use supported SFP media for the fifth data interface. It sits alongside the four fixed RJ-45 data ports.',
      {connector:'SFP',x:.05,span:.08,y:-.15}),
    management200(.27,-.15),desktopConsole,desktopStorage,
    power200('12 V DC · external 30 W AC adapter','Match the external power adapter to the 220. The rear DC input takes the output from the AC adapter.'),
  ]);

const csf240p = desktopFirewall('CSF240P',
  'Power branch endpoints from four PoE+ interfaces and connect two 1 GbE optical links. Threat Defense support for this model starts with 10.1.0. Cisco also provides an ASA option.',8.5,1.65,[
    copper200(-.53,.20),
    data('Ethernet 1/5 to 1/8','4 × RJ-45 · 1 GbE · IEEE 802.3at PoE+',
      'Budget up to 30 W at each port and 120 W total with the specified PoE adapter. Cisco rates delivered endpoint power at up to 25.5 W per port.',
      {connector:'RJ-45',count:4,x:-.06,span:.20,y:-.16}),
    data('Ethernet 1/9 and 1/10','2 × SFP · 1 GbE',
      'Use supported SFP media for the additional data links. Check their switch port or routed interface mode before connecting a peer.',
      {connector:'SFP',count:2,x:.45,span:.15,y:.52}),
    management200(.38,-.16),desktopConsole,desktopStorage,
    power200('12 V and PoE supply · external AC adapter',
      'Use the specified PoE-capable supply. It provides separate power for the chassis and PoE circuitry. Verify the adapter before testing powered endpoints.'),
  ]);

const fixed6100Ports = [
  data('Ethernet 1/1 to 1/12','12 × SFP56 · 1/10/25/50 GbE',
    'Use a supported transceiver or cable at the required speed. These interfaces belong to fixed bank NM-1 and carry traffic through the configured security zones.',
    {connector:'SFP56',count:12,x:-.39,span:.42,y:-.54}),
  data('Ethernet 1/13 to 1/16','4 × QSFP56 · 40/100/200 GbE',
    'Connect higher-speed links to fixed bank NM-1. For a native 400 GbE link, use a supported QSFP-DD network module in an expansion slot.',
    {connector:'QSFP56',count:4,x:.29,span:.23,y:-.54}),
];

function networkModule(slot,x) {
  const prefix = slot===2 ? 'Ethernet 2/' : 'Ethernet 3/';
  return part('Network module slot NM-'+slot,'1 optional I/O module',
    `Installed interfaces use the ${prefix} prefix. Choose a supported standard or fail-to-wire module for the required media and policy. Check the software and reboot requirements before replacing a module with a different PID.`,
    {connector:'Network module',role:'expansion',x,span:.22,y:.44,moduleHeight:.34});
}

const console6100 = part('Local serial console','RJ-45 · RS-232',
  'Connect a local serial terminal for initialization or troubleshooting independently of the IP management path.',
  {connector:'RJ-45',role:'console',x:-.91,span:.055,y:.50});

const usb6100 = part('USB Type-A','USB 3.0 storage',
  'Use supported removable media for configuration and backup tasks.',
  {connector:'USB Type-A',role:'storage',x:-.91,span:.055,y:-.49});

function power6100(slot,x) {
  return part('Rear power supply PSU-'+slot,'Hot-swappable supply bay',
    'Check the installed supply and feed design for the chassis load. Cisco documents load sharing without a redundant feed at low-line AC or with only one input on a dual-input DC supply.',
    {side:'rear',connector:'Power bay',role:'power',x,span:.15});
}

const rear6100 = [
  power6100(1,-.85),
  part('Rear fan modules','4 hot-swappable dual-rotor modules',
    'Air flows from the front I/O face toward the rear. Each replaceable module contains two fans.',
    {side:'rear',connector:'Fan module',role:'expansion',count:4,x:0,span:.61}),
  power6100(2,.85),
];

function rackFirewall(number, purpose, storage, threatDefense) {
  const management = part('Dedicated management pair','2 × SFP28 · 1/10/25 GbE',
    threatDefense ? 'Connect management traffic through the stacked SFP28 cages. Threat Defense names them Management 0 and Management 1. ASA displays them as Management 1/1 and Management 1/2.'
      : 'Connect the operations network through the stacked SFP28 cages. ASA names them Management 1/1 and Management 1/2.',
    {connector:'SFP28',role:'management',count:2,rows:2,x:-.75,span:.072,rowSpacing:.25});
  const drives = part('Front SSD bays',`2 × ${storage} TB`,
    'These bays hold the internal appliance storage. Follow the documented drive and array procedure before replacing a drive.',
    {connector:'SSD bay',role:'drive',count:2,rows:2,x:.82,span:.21,rowSpacing:.38,moduleHeight:.24});
  return firewall('sf6100','CSF'+number,purpose,threatDefense ? guide6100 : sheet6100,
    {rackUnits:2,widthInches:16.9,depthInches:32.5,heightInches:3.5},[
      ...fixed6100Ports,networkModule(2,-.39),networkModule(3,.13),management,console6100,usb6100,drives,...rear6100,
    ]);
}

export const secureFirewallNewModels = [
  csf220,
  csf240p,
  rackFirewall(6120,'Inspect traffic at a data-center or provider boundary with this ASA-only model in Cisco’s published lineup. Its two module bays extend the fixed port bank.',1.8,false),
  rackFirewall(6130,'Scale an ASA boundary with the same fixed port mix and module bays as the 6120. Cisco lists this model for ASA in the published lineup.',1.8,false),
  rackFirewall(6160,'Deploy a high-capacity boundary with ASA or Threat Defense. The 2 RU chassis combines fixed optical ports with two bays for supported higher-speed or fail-to-wire modules.',3.6,true),
  rackFirewall(6170,'Deploy a higher-capacity 6100 boundary with ASA or Threat Defense. Compare its fixed optical ports, optional network modules, and larger onboard storage with the 6160.',7.2,true),
];
