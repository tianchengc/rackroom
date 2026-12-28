const guides = {
  firepowerDesktop:'https://www.cisco.com/c/en/us/td/docs/security/firepower/1010/hw/guide/hw-install-1010/overview.html',
  firepowerRack:'https://www.cisco.com/c/en/us/td/docs/security/firepower/1100/hw/guide/hw-install-11001/overview.html',
  secureDesktop:'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/hardware/1210-20/hw-install-1210-20/m_overview.html',
  secureRack:'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/hardware/1230-40-50/hw-install-1230-40-50/m_overview.html',
  modular3100:'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/hardware/3100/fw-3100-install/m-overview.html',
  modular4200:'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/hardware/4200/fw-4200-install/m-overview.html',
};

function part(name, medium, note, layout) {
  return {
    instruction:[name,medium,note],
    bank:{count:1,side:'front',...layout},
  };
}

function copper(name, speed, layout, note = 'Connect Ethernet segments and assign each interface to the appropriate firewall zone.') {
  return part(name,'RJ-45 · ' + speed,note,{connector:'RJ-45',role:'data',...layout});
}

function optical(name, speed, connector, layout, note = 'Select an approved optic or cable to match the peer interface, speed and distance.') {
  return part(name,connector + ' · ' + speed,note,{connector,role:'data',...layout});
}

function management(x, {connector = 'RJ-45', speed = '1 GbE', ...layout} = {}) {
  return part('Dedicated management',connector + ' · ' + speed,
    'Connect the operations network for administrative access. Inside, outside and failover traffic use the configured data interfaces.',
    {connector,role:'management',x,span:.055,...layout});
}

function serial(x, {usb, ...layout} = {}) {
  const note = 'Connect a serial terminal for local configuration and recovery.';
  const single = {connector:'RJ-45',role:'console',x,span:.07,...layout};
  if (!usb) return part('Local console','RJ-45 serial',note,single);
  return part('Local console','RJ-45 serial or ' + usb,
    note + ' Only one serial console connection can be active at a time.',
    {...single,count:2,rows:2,connectors:['RJ-45',usb]});
}

function usbStorage(x, layout = {}) {
  return part('USB storage','USB Type-A','Attach removable storage for supported software, backup or file-transfer operations.',
    {connector:'USB Type-A',role:'storage',x,span:.06,...layout});
}

function acInput(x) {
  return part('Chassis power input','Rear AC inlet','This chassis has one integrated AC supply.',
    {connector:'AC',side:'rear',role:'power',x,span:.12});
}

function dcInput(x, note) {
  return part('Chassis power input','External power adapter',note,{connector:'DC',side:'rear',role:'power',x,span:.08});
}

function rearModules(installed,fanCount) {
  const note = installed === 2
    ? 'The chassis ships with two AC modules. Compatible DC modules are available as an option.'
    : 'The chassis ships with one AC module. Install a second compatible module for power redundancy. Compatible DC modules are also available.';
  const powerBay = (number,x) => part('Power supply bay ' + number,'One rear hot-swappable bay',note,
    {connector:'Power bay',side:'rear',role:'power',x,span:.19});
  return [
    powerBay(1,-.79),
    part('Fan modules',fanCount + ' rear hot-swappable fan modules',
      'Air flows through the chassis from the data-port side toward the rear of the rack.',
      {count:fanCount,connector:'Fan module',side:'rear',role:'expansion',x:0,span:.49}),
    powerBay(2,.79),
  ];
}

function model(parentId, name, purpose, source, dimensions, parts) {
  return {
    parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    layout:'firewall',
    interfaces:parts.map(({instruction})=>instruction),
    panel:{faceplate:{rackUnits:1,...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function firepowerDesktop(poe) {
  const ports = poe ? [
    copper('Ethernet 1/1 to 1/6','1 GbE',{count:6,rows:2,side:'rear',x:-.22,span:.39}),
    copper('Ethernet 1/7 and 1/8','1 GbE · PoE+',{count:2,rows:2,side:'rear',x:.23,span:.13},
      'Use these two ports to power compatible endpoints on software releases that support PoE+.'),
  ] : [copper('Ethernet 1/1 to 1/8','1 GbE',{count:8,rows:2,side:'rear',x:-.10,span:.53})];
  return model('firepower1000',poe ? 'FPR1010' : 'FPR1010E',
    'Use this compact firewall at a small branch boundary. ' +
      (poe ? 'Two copper ports can also supply PoE+ to endpoints.' : 'All eight copper data ports use separately powered endpoints.'),
    guides.firepowerDesktop,{widthInches:7.85,depthInches:8.07,rackUnits:1.04},[
      ...ports,
      management(-.71,{side:'rear'}), serial(.54,{side:'rear',usb:'Mini-USB Type-B'}),
      usbStorage(.77,{side:'rear'}),
      dcInput(-.91,poe ? 'Use the specified 150 W external supply for the PoE+ model.' : 'Use the specified 66 W external supply.'),
    ]);
}

function firepowerRack(number, purpose) {
  const mixed = number===1150;
  const transceiverNote = mixed
    ? 'Ethernet 1/9 and 1/11 also support 10 GbE. Ethernet 1/10 and 1/12 are limited to 1 GbE.'
    : 'Use supported 1 GbE transceivers at the network handoff.';
  // The data sheet lists 17.2 inches wide and 10.58 inches deep. The hardware guide reverses width and depth.
  return model('firepower1000','FPR'+number,purpose,guides.firepowerRack,{widthInches:17.2,depthInches:10.58},[
    copper('Ethernet 1/1 to 1/8','1 GbE',{count:8,rows:2,side:'rear',x:.20,span:.32}),
    optical('Ethernet 1/9 to 1/12',mixed ? 'Two 1 GbE and two 1/10 GbE' : 'Four 1 GbE','SFP',
      {count:4,rows:2,side:'rear',x:-.22,span:.16,...(mixed ? {connectors:['SFP+','SFP','SFP+','SFP']} : {})},transceiverNote),
    management(-.44,{side:'rear'}), serial(.55,{side:'rear',usb:'Mini-USB Type-B'}),
    usbStorage(.70,{side:'rear'}), acInput(-.81),
  ]);
}

function secureDesktop(number, purpose) {
  const poe = number==='1210CP';
  const uplinks = number==='1220CX';
  const ports = poe ? [
    copper('Ethernet 1/1 to 1/4','1 GbE',{count:4,rows:2,side:'rear',x:-.52,span:.26}),
    copper('Ethernet 1/5 to 1/8','1 GbE · IEEE 802.3at',{count:4,rows:2,side:'rear',x:-.18,span:.26},
      'These four PoE+ ports can deliver up to 30 W each, with a shared 120 W budget.'),
  ] : [copper('Ethernet 1/1 to 1/8','1 GbE',{count:8,rows:2,side:'rear',x:-.35,span:.56})];
  if (uplinks) ports.push(optical('Ethernet 1/9 and 1/10','Two 1/10 GbE','SFP+',
    {count:2,side:'rear',x:.30,span:.17}));
  return model('sf1200','CSF'+number,purpose,guides.secureDesktop,{widthInches:10.8,depthInches:6.8,rackUnits:.67},[
    ...ports, management(.55,{side:'rear'}), serial(.73,{side:'rear',usb:'USB Type-C'}), usbStorage(.91,{side:'rear'}),
    dcInput(-.90,poe ? 'Connect the specified external supply marked for PoE.' : 'Use the specified 66 W external supply.'),
  ]);
}

function secureRack(number, purpose) {
  return model('sf1200','CSF'+number,purpose,guides.secureRack,{widthInches:11.22,depthInches:17.25},[
    copper('Ethernet 1/1 to 1/8',number===1250 ? '1/2.5 GbE' : '1 GbE',{count:8,rows:2,x:-.17,span:.42}),
    optical('Ethernet 1/9 to 1/12','Four 1/10 GbE','SFP+',{count:4,rows:2,x:.47,span:.21}),
    management(-.58), serial(.75,{usb:'USB Type-C'}), usbStorage(-.85), acInput(-.78),
  ]);
}

function modular3100(number, purpose) {
  const expanded = number>=3130;
  return model('sf3100','FPR'+number,purpose,guides.modular3100,{widthInches:17,depthInches:20},[
    copper('Ethernet 1/1 to 1/8','1 GbE',{count:8,rows:2,x:-.39,span:.34}),
    optical('Ethernet 1/9 to 1/16',expanded ? 'Eight 1/10/25 GbE' : 'Eight 1/10 GbE',expanded ? 'SFP28' : 'SFP+',
      {count:8,rows:2,x:.19,span:.33}),
    part('Network module slot NM-2','One optional module',
      expanded ? 'Select a supported network module for 25, 40 or 100 GbE links, or another supported media or bypass arrangement.'
        : 'Select a supported 1/10 GbE or hardware-bypass module. Check the model-specific compatibility list for the intended port and speed.',
      {connector:'NM-2',role:'expansion',x:.74,span:.19}),
    management(-.83,{connector:'SFP+',speed:'1/10 GbE',y:-.32}),
    serial(-.83,{y:.44}), usbStorage(-.67,{y:-.28}), ...rearModules(expanded ? 2 : 1,2),
  ]);
}

function modular4200(number, purpose) {
  // The data sheet lists 16.89 inches of chassis width. The hardware guide lists the 19-inch rack width.
  return model('sf4200','FPR'+number,purpose,guides.modular4200,{widthInches:16.89,depthInches:32},[
    optical('Ethernet 1/1 to 1/8','Eight 1/10/25 GbE','SFP28',{count:8,rows:2,x:-.61,span:.33}),
    part('Network module bays NM-2 and NM-3','Two optional modules',
      'Choose supported modules for additional Ethernet ports, faster handoffs or hardware bypass. Check the compatibility table for the intended module and software release.',
      {count:2,connector:'Network module',role:'expansion',x:.13,span:.36}),
    part('Dedicated management ports','2 × SFP28 · 1/10/25 GbE',
      'Connect the supported management interface to the operations network. Use the data ports for the configured firewall zones.',
      {count:2,rows:2,connector:'SFP28',role:'management',x:-.23,span:.055}),
    serial(.63,{y:.43}), usbStorage(.79,{y:-.28}), ...rearModules(number===4215 ? 1 : 2,3),
  ]);
}

export const secureFirewallModels = [
  firepowerDesktop(true),
  firepowerDesktop(false),
  firepowerRack(1120,'Use this 1 RU firewall for branch segmentation with copper Ethernet and four 1 GbE SFP ports.'),
  firepowerRack(1140,'Place the firewall at a larger branch boundary and use separate interfaces for routed inside, outside and service zones.'),
  firepowerRack(1150,'Use a 10 GbE fiber handoff on either of the two faster ports while keeping existing copper and 1 GbE connections.'),
  secureDesktop('1210CE','Use this compact firewall for a branch that needs eight copper data ports and separate administrative access.'),
  secureDesktop('1210CP','Power compatible devices at a small branch while applying policy between configured zones. Four of the eight copper ports support PoE+.'),
  secureDesktop('1220CX','Use this compact firewall for branches that need two 10 GbE-capable optical cages alongside copper connections.'),
  secureRack(1230,'Use a 1 RU firewall at a branch with a mix of copper LAN and pluggable optical connections.'),
  secureRack(1240,'Inspect more branch traffic with the same copper and optical port mix as the Secure Firewall 1230.'),
  secureRack(1250,'Connect multigigabit copper devices and 10 GbE optical handoffs at a branch boundary.'),
  modular3100(3105,'Use this modular firewall at a campus or aggregation boundary with a mix of copper and fiber ports.'),
  modular3100(3110,'Separate inside, outside and service networks with fixed copper and optical ports, and reserve the optional bay for supported interfaces.'),
  modular3100(3120,'Inspect higher traffic volumes with the fixed copper and optical ports of the Secure Firewall 3100 platform.'),
  modular3100(3130,'Connect a campus or data-center boundary and select a compatible higher-speed network module for the handoff.'),
  modular3100(3140,'Plan for high-volume inspection and separate management, security zones and a dedicated failover path using the appropriate interfaces.'),
  modular4200(4215,'Use a high-capacity modular firewall at a data-center boundary. Add a second power supply where the design requires supply redundancy.'),
  modular4200(4225,'Use the fixed 25 GbE-capable interfaces and optional bays to connect and inspect high-volume networks.'),
  modular4200(4245,'Deploy the highest-scale Secure Firewall 4200 model at a busy enterprise or data-center boundary. Choose supported modules for the planned interface capacity.'),
];
