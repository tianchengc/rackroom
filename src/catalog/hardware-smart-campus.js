const accessSheet = 'https://www.cisco.com/site/us/en/products/collateral/networking/switches/c9350-series-smart-switches/c9350-series-smart-switches-ds.html';
const coreSheet = 'https://www.cisco.com/site/us/en/products/collateral/networking/switches/c9550-series-smart-switches/index.html';
const chassisGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco9610/installation/cisco-c9610-series-smart-switches-hig/product-overview-c9610/switch-overview.html';

function part(label, medium, note, connector, bank) {
  return {details:[label,medium,note],bank:{connector,side:'front',count:1,...bank}};
}

function exhibit(parentId,name,purpose,source,dimensions,parts) {
  return {
    parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    interfaces:parts.map(({details})=>details),
    panel:{faceplate:{widthInches:17.5,rackUnits:1,...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function frontConsole(x, y) {
  return part('Front console','USB-C serial console','Attach a supported local console cable for initial setup or recovery.',
    'USB-C',{role:'console',x,y,span:.055,markerScale:.59});
}

function rearConsole(x,y) {
  return part('Rear console','RJ-45 serial console','Connect the serial cable from a terminal server or local terminal.',
    'RJ-45',{side:'rear',role:'console',x,y,span:.055,markerScale:.59});
}

function management(speed,x,y) {
  return part('Out-of-band management','RJ-45 · '+speed,
    'Connect the dedicated management interface to the management network. The production Ethernet connections are on the front panel.',
    'RJ-45',{side:'rear',role:'management',x,y,span:.055,markerScale:.59});
}

const accessUplinks = {
  '2C':{count:2,rows:1,connector:'QSFP28',speed:'40/100 GbE',
    note:'Connect to a distribution switch or another upstream system using compatible optics or direct-attach cables.'},
  '4C':{count:4,rows:2,connector:'QSFP28',speed:'40/100 GbE',
    note:'Use this option on supported high-bandwidth models when more than two 40 or 100 GbE uplinks are required.'},
  '8L':{count:8,rows:2,connector:'SFP56',speed:'up to 50 GbE per port',
    note:'Use compatible optics on this eight-port module for up to 400 Gbps of uplink capacity.'},
  '8M':{count:8,rows:2,connector:'RJ-45',speed:'up to 10 GbE per port',
    note:'Use rated copper cabling for the required speed. This module provides eight copper network uplinks.'},
  '8Y':{count:8,rows:2,connector:'SFP56',speed:'8 × 1/10/25 GbE or 4 × 50 GbE',
    note:'In four-port 50 GbE mode, the top row is active and the lower row is disabled. Verify the current mode before patching.'},
};

function accessUplink(key) {
  const {count,rows,connector,speed,note} = accessUplinks[key];
  return part('Modular uplink · C9350-NM-'+key,connector+' · '+speed,
    'The schematic shows this separately ordered module installed. '+note,
    connector,{role:'data',count,rows,x:.77,span:.18,markerScale:.72});
}

function accessDownlinks(count,connector,speed,note,{label='Downlinks',...position}={}) {
  return part(label,count+' × '+connector+' · '+speed,note,connector,
    {role:'data',count,rows:2,x:-.19,span:count > 24 ? .66 : .50,...position});
}

function accessSwitch(name,purpose,depthInches,downlinks,uplink) {
  return exhibit('c9350',name,purpose,accessSheet,{depthInches,heightInches:1.73},[
    ...downlinks,
    accessUplink(uplink),
    frontConsole(-.90,-.40),
    part('Front USB host','USB-C host port','Attach supported removable media to the host port. The adjacent USB-C console handles serial access.',
      'USB-C',{role:'storage',x:-.76,y:-.40,span:.055,markerScale:.59}),
    part('Status and locator LEDs','Front system, stack, and locator indicators',
      'Use the locator to identify the physical switch before work. Check system and stack LEDs when troubleshooting a stack member.',
      'Status LED',{role:'indicator',count:4,x:-.83,y:.54,span:.13,markerScale:.59}),
    part('StackWise data ports','2 × StackWise-1.6T connectors',
      'Join compatible C9350 switches with supported stacking cables. A closed data ring preserves an alternate interconnect path after a single stack link fails.',
      'StackWise',{role:'expansion',side:'rear',count:2,x:-.65,y:.33,span:.20,moduleHeight:.20}),
    part('StackPower connectors','2 × StackPower connectors',
      'Use the separate power cables to form a supported power stack. Size the available shared power after a power supply or feed failure.',
      'StackPower',{role:'power',side:'rear',count:2,x:.14,y:-.52,span:.15,moduleHeight:.20}),
    rearConsole(-.84,-.55),
    management('10/100 Mbps, 1 or 2.5 GbE',-.69,-.55),
    part('Optional SSD','Rear USB 3.0 SSD slot',
      'Install a supported USB SSD to store local captures and trace files.',
      'USB-A',{role:'storage',side:'rear',x:-.91,y:.47,span:.058,markerScale:.59}),
    part('Fan modules','3 × rear serviceable fans',
      'Three fans cool the chassis. The switch can remain running after a single fan failure while the failed module is replaced.',
      'Fan module',{role:'expansion',side:'rear',count:3,x:-.23,span:.25}),
    part('Power supply bays','3 × rear PSU positions',
      'Populate the required primary PSU bay. Choose additional supported supplies for the aggregate load, including available PoE where the model provides it.',
      'Power supply bay',{role:'power',side:'rear',count:3,x:.64,span:.32}),
  ]);
}

const powerOptions = [
  {suffix:'T',power:'data only',note:'Connect workstations and separately powered devices.'},
  {suffix:'P',power:'up to 30 W PoE+',note:'Connect phones, cameras, and other compatible PoE+ endpoints.'},
  {suffix:'U',power:'up to 60 W UPOE',note:'Connect compatible lighting, higher-power access points, and building sensors.'},
];

const gigabitCopper = [24,48].flatMap(count=>powerOptions.map(({suffix,power,note})=>
  accessSwitch('C9350-'+count+suffix,
    'Connect up to '+count+' endpoints at 1 GbE with '+power+' copper access ports. Size the uplink module for the traffic leaving the closet.',
    15.1,[accessDownlinks(count,'RJ-45','10/100/1000 Mbps · '+power,note+(suffix==='T' ? '' : ' Check the total PoE budget with the installed supplies.'))],
    count===24 ? '8Y' : '2C')));

const poeMultigigabit = 'Up to 90 W UPOE+ per port with sufficient installed power capacity. Check the endpoint’s negotiated speed and power requirements.';

const multigigCopper = [
  accessSwitch('C9350-24HX','Power multigigabit access points and other high-demand endpoints across 24 copper ports.',
    18.6,[accessDownlinks(24,'RJ-45','up to 10 GbE',poeMultigigabit)],'8Y'),
  accessSwitch('C9350-48HM','Provide up to 2.5 GbE and UPOE+ across 48 copper ports in a campus closet.',
    15.1,[accessDownlinks(48,'RJ-45','up to 2.5 GbE',poeMultigigabit)],'8M'),
  accessSwitch('C9350-48HX','Use 48 multigigabit copper ports for a dense rollout of access points and other powered endpoints.',
    18.6,[accessDownlinks(48,'RJ-45','up to 10 GbE',poeMultigigabit)],'4C'),
  accessSwitch('C9350-48HXG','Mix 24 Gigabit and 24 multigigabit devices on one powered switch. Use the published cable layout to plan which endpoints need the faster ports.',
    18.6,[
      accessDownlinks(24,'RJ-45','up to 1 GbE',poeMultigigabit,{label:'Gigabit downlinks',x:-.54,span:.32}),
      accessDownlinks(24,'RJ-45','up to 10 GbE',poeMultigigabit,{label:'10G-capable downlinks',x:.19,span:.32}),
    ],'8Y'),
  accessSwitch('C9350-48HXN','Give the highest-throughput endpoints the twelve ports capable of 10 GbE. The other 36 copper ports reach 5 GbE.',
    18.6,[
      accessDownlinks(36,'RJ-45','up to 5 GbE',poeMultigigabit,{label:'5G-capable downlinks',x:-.39,span:.48}),
      accessDownlinks(12,'RJ-45','up to 10 GbE',poeMultigigabit,{label:'10G-capable downlinks',x:.32,span:.16}),
    ],'2C'),
  accessSwitch('C9350-48TX','Connect 48 multigigabit devices that already have power, then forward to distribution through the optional uplink module.',
    18.6,[accessDownlinks(48,'RJ-45','up to 10 GbE','Use copper cables rated for the negotiated speed. The downlinks carry data only.')],'4C'),
];

const opticalAccess = [
  ...[24,48].map(count=>accessSwitch('C9350-'+count+'S',
    'Connect distributed endpoints or nearby access switches over '+count+' Gigabit SFP ports.',
    16.5,[accessDownlinks(count,'SFP','1 GbE','Use supported Gigabit transceivers and match the fiber type and reach at both ends.')],'2C')),
  ...[12,24].map(count=>accessSwitch('C9350-'+count+'Y',
    'Aggregate switches or appliances over '+count+' SFP28 ports at up to 25 GbE.',
    count===12 ? 15.1 : 16.5,[accessDownlinks(count,'SFP28','1/10/25 GbE',
      'Choose an optic or direct-attach cable supported at the selected speed.',{rows:1,span:count===12 ? .51 : .68})],count===12 ? '8Y' : '8L')),
];

function fixedData(label,count,connector,speeds,note,position) {
  return part(label,count+' × '+connector+' · '+speeds,note,
    connector,{role:'data',count,rows:2,x:-.19,span:.66,...position});
}

function fixedCore(name,purpose,depthInches,rackUnits,ports) {
  const fans = rackUnits===1 ? 5 : 3;
  return exhibit('c9550',name,purpose,coreSheet,{depthInches,rackUnits,heightInches:rackUnits===1 ? 1.73 : 3.47},[
    ...ports,
    frontConsole(-.89,-.33),
    part('Status and locator LEDs','Front status, fan, power, and beacon LEDs',
      'Use these indicators to check system health and identify the switch in the rack.',
      'Status LED',{role:'indicator',count:4,x:-.86,y:.49,span:.13,markerScale:.59}),
    management('Ethernet management VRF',.58,.52),
    rearConsole(-.58,.52),
    part('Precision timing connections','1PPS and 10 MHz DIN · TOD/PTP RJ-45',
      'Use the documented interfaces to connect supported clock signals. The RJ-45 timing connection is separate from the serial console and management Ethernet.',
      'Mini coax',{side:'rear',role:'timing',count:3,x:-.58,y:-.51,span:.12,connectors:['Mini coax','RJ-45','Mini coax'],markerScale:.56}),
    part('Rear USB host','USB 3.0 host port','Attach supported removable media for local service operations.',
      'USB-A',{side:'rear',role:'storage',x:-.58,y:0,span:.055,markerScale:.56}),
    part('Optional local SSD','Rear M.2 SATA SSD slot',
      'Install a supported storage module when the deployment needs local on-box storage.',
      'M.2 SSD slot',{side:'rear',role:'expansion',x:.58,y:-.49,span:.10,moduleHeight:.17,markerScale:.58}),
    part('Rear fan trays',fans+' × rear fan trays',
      'Match the field-replaceable fans to the chassis orientation and power supply airflow.',
      'Fan module',{side:'rear',role:'expansion',count:fans,x:0,span:.42,moduleHeight:.61}),
    part('Power supply bay PSU1','Left rear power supply position',
      'With both supplies installed, use independent inputs when the deployment requires feed redundancy.',
      'Power supply bay',{side:'rear',role:'power',x:-.86,span:.14}),
    part('Power supply bay PSU0','Right rear power supply position',
      'Use a power supply and airflow orientation supported by this model.',
      'Power supply bay',{side:'rear',role:'power',x:.86,span:.14}),
  ]);
}

function fixedCoreFiber(name,count,dualSpeedUplinks) {
  return fixedCore(name,'Aggregate '+count+' mixed-speed optical access links and connect upstream through the fixed QSFP-DD uplinks.',
    dualSpeedUplinks ? 18.15 : 17.85,dualSpeedUplinks ? 1 : 2,[
      fixedData('Optical downlinks',count,'SFP56','1/10/25/50 GbE',
        'Connect downstream switches using optics or direct-attach cables supported at the selected speed.',{rows:count===96 ? 4 : 2}),
      fixedData('Fixed uplink cages',4,'QSFP-DD','40/100/400 GbE',
        dualSpeedUplinks ? 'The fixed uplinks support four 40/100 GbE ports or two 400 GbE ports. Confirm which ports are active in the selected mode.'
          : 'Use the four fixed uplinks to connect aggregation peers or the upstream backbone. Match optics and port speeds at both ends.',
        {x:.75,span:.17}),
    ]);
}

function fixedCoreQsfp(name,count,depthInches,rackUnits) {
  return fixedCore(name,'Consolidate '+count+' QSFP28 links for fixed core, campus distribution, or fabric border deployments.',depthInches,rackUnits,[
    fixedData('Core and distribution ports',count,'QSFP28','40/100 GbE',
      'Assign these fixed ports to core peers, downstream aggregation, or supported StackWise Virtual links according to the design.',
      {rows:rackUnits===2 ? 4 : 2,x:.08,span:.78}),
  ]);
}

const modularCore = exhibit('c9610','C9610R',
  'Use this 18 RU campus core chassis to distribute high-speed links across eight slots. Inspect the separate line card, supervisor, fan, and power positions.',
  chassisGuide,{rackUnits:18,heightInches:31.47,widthInches:17.4,depthInches:26.1},[
    part('Upper line card bays','Slots 1–4',
      'Select compatible line cards for the required media and speed. The C9610-LC-32CD and C9610-LC-40YL4CD are native cards for this chassis.',
      'Line-card bay',{role:'expansion',count:4,rows:4,x:0,y:.84,span:.93,rowSpacing:.072,moduleHeight:.065}),
    part('Supervisor bays','Slots 5 and 6',
      'Use matching Supervisor 3 or 3XL modules for a redundant control plane. Console and management connections are on the supervisors.',
      'Supervisor bay',{role:'expansion',count:2,rows:2,x:0,y:.06,span:.93,rowSpacing:.14,moduleHeight:.13}),
    part('Lower line card bays','Slots 7–10',
      'Spread redundant links across different line cards. An approved line card adapter allows selected Catalyst 9600 cards to be installed in these line card bays.',
      'Line-card bay',{role:'expansion',count:4,rows:4,x:0,y:-.73,span:.93,rowSpacing:.072,moduleHeight:.065}),
    part('Front power supply bays','8 × field-replaceable supply positions',
      'Choose the supported supply type and input voltage. Verify remaining capacity after a supply or feed failure for the assembled chassis.',
      'Power supply bay',{role:'power',count:8,x:0,y:-1.14,span:.93,moduleHeight:.08}),
    part('Rear fan trays','4 × vertical trays with 6 fans each',
      'These rear-serviceable trays move air from the front to the back. The fan assembly can be accessed from the rear without removing the front network cables.',
      'Fan module',{side:'rear',role:'expansion',count:4,x:0,y:.04,span:.91,moduleHeight:.86}),
  ]);

export const smartCampusHardwareModels = [
  ...gigabitCopper,
  ...multigigCopper,
  ...opticalAccess,
  fixedCoreFiber('C9550-24L4CD',24,true),
  fixedCoreFiber('C9550-48L4CD',48,true),
  fixedCoreFiber('C9550-96L4D',96,false),
  fixedCoreQsfp('C9550-32C',32,20.03,1),
  fixedCoreQsfp('C9550-64C-XL',64,17.85,2),
  modularCore,
];
