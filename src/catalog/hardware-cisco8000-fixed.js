const modelsComparison = 'https://www.cisco.com/c/en/us/products/routers/8000-series-routers/models-comparison.html';
const ports8100 = 'https://www.cisco.com/c/en/us/td/docs/iosxr/cisco8000/hardware/hig-fixed-8100/b-8100-hardware-installation-guide-fixed-port/m-connect-router-to-the-network-8100.html';
const ports8200 = 'https://www.cisco.com/c/en/us/td/docs/iosxr/cisco8000/hardware/hig-fixed/b-8000-hardware-installation-guide-fixed-port/m-connect-router-to-the-network.html';
const overview8200 = 'https://www.cisco.com/c/en/us/td/docs/iosxr/cisco8000/hardware/hig-fixed/b-8000-hardware-installation-guide-fixed-port/overview.html';

function part(name,medium,note,placement) {
  return {
    interface:[name,medium,note],
    bank:{side:'front',count:1,...placement},
  };
}

function optical(name,count,connector,rate,note,placement) {
  return part(name,count + ' × ' + rate + ' ' + connector,note,{
    connector,role:'data',count,moduleHeight:.23,...placement,
  });
}

function port(name,connector,role,note,x,y,side='front') {
  return part(name,connector,note,{connector,role,x,y,side,span:.063,moduleHeight:.20});
}

function consolePort(x,y,side) {
  return port('Serial console','RJ45','console','Connect a serial console for initial setup and local recovery.',x,y,side);
}

function usbPort(x,y,side,connector='USB Type-A') {
  return port('USB service port',connector,'storage','Use supported USB media for local software and recovery workflows.',x,y,side);
}

function management(x,y,side,hasBmc=true) {
  if (!hasBmc) {
    return port('Management Ethernet','1G RJ45','management','Connect a separate copper network for out-of-band management.',x,y,side);
  }
  return port('Management and BMC','1G RJ45','management',
    'Use the out-of-band network for management access. Follow the chassis guide to configure the router and its baseboard management controller.',x,y,side);
}

function expansion(x,y,side) {
  return port('Control-plane expansion','10GBASE-T RJ45','management',
    'Identify the dedicated control-plane expansion interface during staging.',x,y,side);
}

function timeOfDay(x,y,side) {
  return port('Time of day (ToD)','RJ45','timing',
    'Connect compatible time-of-day equipment using the timing cable and pinout specified for the router.',x,y,side);
}

function clock(x,y,connector='Coax (mini)') {
  return port('10 MHz reference',connector,'timing','Connect the frequency reference specified in the site timing plan.',x,y);
}

function pulse(x,y,connector='Coax (mini)') {
  return port('1 PPS reference',connector,'timing','Connect the one-pulse-per-second reference specified in the site timing plan.',x,y);
}

function frontServices(hasBmc=true) {
  return [
    usbPort(-.91,.53),
    consolePort(-.76,-.53),
    expansion(-.76,.53),
    management(-.61,-.53,'front',hasBmc),
    timeOfDay(-.61,.53),
    clock(-.46,.53),
    pulse(-.46,-.53),
  ];
}

function legacy8100Services(hasOpticalExpansion) {
  const fourthPort = hasOpticalExpansion
    ? port('Optical control-plane expansion','SFP/SFP+','management',
      'Identify the optical interface in the control-plane area. Check transceiver compatibility before connecting.',-.61,-.53)
    : port('Management Ethernet','RJ45','management',
      'Connect a dedicated out-of-band management network.',-.61,-.53);
  return [
    usbPort(-.91,-.53),
    consolePort(-.76,-.53),
    expansion(-.76,.53),
    fourthPort,
  ];
}

function legacy8200Services(clockConnector) {
  return [
    clock(-.89,.53,clockConnector),
    pulse(-.89,-.53,clockConnector),
    consolePort(.30,.53,'rear'),
    expansion(.30,-.53,'rear'),
    timeOfDay(.45,.53,'rear'),
    management(.45,-.53,'rear'),
    usbPort(.63,.53,'rear'),
  ];
}

function centerServices(usbConnector) {
  return [
    usbPort(-.23,.55,'front',usbConnector),
    consolePort(-.08,.55),
    expansion(-.08,-.55),
    management(.07,-.55),
    timeOfDay(.07,.55),
    port('GNSS reference','Coax','timing','Connect the supported GNSS equipment when the router is using an external time reference.',.23,.55),
    clock(.23,-.08),
    pulse(.23,-.71),
  ];
}

function tallServices() {
  return [
    consolePort(.53,.65),
    port('Copper management','1G RJ45','management','Connect a separate copper network for out-of-band management.',.68,.65),
    port('Optical management','SFP+ 10G','management','Connect the optical management network using a supported 10 Gigabit Ethernet transceiver.',.83,.65),
    usbPort(.53,0,'front','USB 3.0 Type-C'),
    port('Packet Injection and Extraction','QSFP28','management','Use this dedicated PIE interface for supported packet injection and extraction workflows.',.68,0),
    timeOfDay(.83,0),
    clock(.68,-.65,'Coax'),
    pulse(.83,-.65,'Coax'),
  ];
}

const airflow = 'Match fan and power supply airflow direction to each other and to the rack design.';
const portIntake = 'This chassis draws air in from the port side. Keep the intake and rear exhaust paths clear.';

function fans(name,count,note,placement) {
  return part(name,count + ' rear fan modules',note,{
    side:'rear',connector:'Fan module',role:'expansion',count,...placement,
  });
}

function power(name,count,note,placement) {
  return part(name,count === 1 ? '1 rear power supply bay' : count + ' rear power supply bays',note,{
    side:'rear',connector:'Power supply bay',role:'power',count,...placement,
  });
}

function coolingAndPower(count,description,legacy8200=false) {
  const load = 'Select supported supply modules and size feeds for the router load and redundancy plan.';
  return [
    fans('Cooling',count,description,legacy8200
      ? {x:-.30,span:.44,moduleHeight:.78}
      : {x:0,span:.60,moduleHeight:.78}),
    power('Left power supply',1,load,{x:-.84,span:.14,moduleHeight:.78}),
    power('Right power supply',1,load,{x:.84,span:.14,moduleHeight:.78}),
  ];
}

function tallCoolingAndPower() {
  return [
    fans('Main cooling',5,'The main bank uses FAN-PI-V4 modules. ' + portIntake,{x:0,y:.36,span:.87,moduleHeight:.43}),
    fans('Auxiliary cooling',2,'The auxiliary fan tray contains two replaceable FAN-1RU-PI-V2 V02 fan modules.',
      {x:-.66,y:-.64,span:.25,moduleHeight:.36}),
    power('High-voltage power supplies',4,'Use the supported 3 kW PSU3KW-HVPI modules and size the feeds for 2+2 redundancy at the planned system and optics load.',
      {x:.31,y:-.64,span:.57,moduleHeight:.36}),
  ];
}

function fixedRouter(parentId,name,purpose,source,rackUnits,depthInches,parts) {
  const heightInches = [1.73,3.45,5.2][rackUnits-1];
  return {
    parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    interfaces:parts.map(({interface:detail}) => detail),
    panel:{faceplate:{rackUnits,heightInches,widthInches:17.3,depthInches,banks:parts.map(({bank}) => bank)}},
  };
}

const fabric8100 = 'cisco8100xr';
const metro8200 = 'cisco8200xr';
const copperAndOptical = 'Use supported optics and fiber or supported direct-attach cables. Verify link mode and reach at both ends.';
const compactData = {x:.27,span:.63,rows:2};
const splitLeft = {x:-.62,span:.30,rows:2};
const splitRight = {x:.62,span:.30,rows:2};
const tallData = {x:-.22,span:.68,rows:4,rowSpacing:.21,moduleHeight:.14};

function tallRouter(name,connector,purpose) {
  return fixedRouter(metro8200,name,purpose,overview8200,3,25.2,[
    optical('800G service ports',64,connector,'800G','Each cage supports up to 30 W per optical module. Verify optics and reach at both ends.',tallData),
    ...tallServices(),
    ...tallCoolingAndPower(),
  ]);
}

export const cisco8000FixedHardwareModels = [
  fixedRouter(fabric8100,'8101-32H',
    'Build a 100G aggregation or fabric layer in 1 RU with 32 service ports.',
    modelsComparison,1,19.34,[
      optical('100G service ports',32,'QSFP28','100G',copperAndOptical,compactData),
      ...legacy8100Services(true),
      ...coolingAndPower(5,airflow),
    ]),
  fixedRouter(fabric8100,'8102-64H',
    'Aggregate 64 100G links in a 2 RU router for a denser IP fabric.',
    modelsComparison,2,20.1,[
      optical('100G service ports',64,'QSFP28','100G',copperAndOptical,{...compactData,rows:4,rowSpacing:.20,moduleHeight:.15}),
      ...legacy8100Services(false),
      ...coolingAndPower(3,airflow),
    ]),
  fixedRouter(fabric8100,'8101-32FH',
    'Use 32 400G ports as a fixed router in a routed fabric or for high-capacity site interconnects.',
    ports8100,1,23.6,[
      optical('400G service ports',32,'QSFP56-DD','400G',copperAndOptical,compactData),
      ...frontServices(),
      ...coolingAndPower(6,airflow),
    ]),
  fixedRouter(fabric8100,'8111-32EH',
    'Introduce 800G service links in a 1 RU fixed router. Check each port group’s optic power rating when planning the fabric.',
    ports8100,1,23.6,[
      optical('800G ports for up to 30 W optics',16,'QSFP-DD800','800G',copperAndOptical,{x:.27,y:.53,span:.63}),
      optical('800G ports for up to 17 W optics',16,'QSFP-DD800','800G',copperAndOptical,{x:.27,y:-.53,span:.63}),
      ...frontServices(),
      ...coolingAndPower(6,portIntake),
    ]),
  fixedRouter(metro8200,'8201-SYS',
    'Combine 400G network-facing links and 100G service links in a 1 RU routed metro aggregation platform.',
    ports8200,1,20.1,[
      optical('400G service ports',24,'QSFP56-DD','400G','Use the higher-speed group on ports 0–23.',{x:-.19,span:.49,rows:2}),
      optical('100G service ports',12,'QSFP28','100G','Use the 100G group on ports 24–35.',{x:.62,span:.28,rows:2}),
      ...legacy8200Services(),
      ...coolingAndPower(5,airflow,true),
    ]),
  fixedRouter(metro8200,'8202-SYS',
    'Consolidate a dense 100G service edge and use the 400G group for higher-capacity backbone links.',
    ports8200,2,20.1,[
      optical('400G service ports',12,'QSFP56-DD','400G',copperAndOptical,{x:-.53,span:.25,rows:3}),
      optical('100G service ports',60,'QSFP28','100G',copperAndOptical,{x:.41,span:.55,rows:4,rowSpacing:.20,moduleHeight:.15}),
      ...legacy8200Services('Coax (1.0/2.3, 50 Ω)'),
      ...coolingAndPower(3,airflow,true),
    ]),
  fixedRouter(metro8200,'8201-24H8FH',
    'Keep 100G service-facing links while bringing eight 400G links into the metro or peering design.',
    ports8200,1,23.6,[
      optical('100G service ports',24,'QSFP28','100G',copperAndOptical,{x:.10,span:.46,rows:2}),
      optical('400G service ports',8,'QSFP56-DD','400G',copperAndOptical,{x:.77,span:.17,rows:2}),
      ...frontServices(false),
      ...coolingAndPower(6,airflow),
    ]),
  fixedRouter(metro8200,'8201-32FH',
    'Build a compact 400G routing layer with 32 equal-rate service cages and front-access management and timing.',
    ports8200,1,23.6,[
      optical('400G service ports',32,'QSFP56-DD','400G',copperAndOptical,compactData),
      ...frontServices(false),
      ...coolingAndPower(6,airflow),
    ]),
  fixedRouter(metro8200,'8202-32FH-M',
    'Build a 400G metro or data center interconnect. Include supported coherent ZR or ZR+ optics in the site power and link budgets where needed.',
    ports8200,2,23.6,[
      optical('Left 400G service bank',16,'QSFP56-DD','400G',copperAndOptical,splitLeft),
      optical('Right 400G service bank',16,'QSFP56-DD','400G',copperAndOptical,splitRight),
      ...centerServices('USB 2.0 Type-A'),
      ...coolingAndPower(4,airflow),
    ]),
  fixedRouter(metro8200,'8212-48FH-M',
    'Plan up to 19.2 Tbps of port capacity in 2 RU, with configurations for 24 × 800G or 48 × 400G.',
    overview8200,2,23.6,[
      optical('800G-capable service cages',24,'QSFP-DD800','800G',
        'Plan these cages in conjunction with the 400G cages within the chassis’s aggregate capacity.',splitLeft),
      optical('400G service cages',24,'QSFP56-DD','400G',
        'Use these cages in the 48-port 400G layout. Check the supported port modes for mixed-rate layouts.',splitRight),
      ...centerServices('USB 3.0 Type-A'),
      ...coolingAndPower(4,portIntake),
    ]),
  tallRouter('8223-64E-M','QSFP-DD800',
    'Aggregate backbone or peering links through 64 native 800G QSFP-DD800 cages in 3 RU.'),
  tallRouter('8223-64EF-M','OSFP800',
    'Aggregate backbone or peering links through 64 native 800G OSFP800 cages in 3 RU.'),
];
