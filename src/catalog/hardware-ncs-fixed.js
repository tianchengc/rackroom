const originalDataSheet = 'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-5500-series/datasheet-c78-737935.html';
const a1DataSheet = 'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-5500-series/datasheet-c78-739905.html';
const denseA1DataSheet = 'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-5500-series/datasheet-c78-742295.html';
const splitA1DataSheet = 'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-5500-series/datasheet-c78-743998.html';
const a2DataSheet = 'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-5500-series/datasheet-c78-741080.html';
const guide5700 = 'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5500/hardware-install/b-ncs5700-hardware-installation-guide-fixed-port/m-ncs-5700-router-overview.html';

const transportPath = ['Customer or transit Ethernet','NCS router data port','IOS XR packet forwarding','Provider Ethernet or optical path'];
const matchOptics = 'Use compatible optics on both ends and check the configured link mode separately from the cage shape.';
const matchAirflow = 'Identify the installed fan and supply airflow direction and match it to the rack layout.';
const intakeAirflow = 'This chassis uses port-side intake. Check the installed fan and supply airflow markings.';

function connection(name,medium,note,connector,role,{side='front',count=1,...placement}) {
  return {
    detail:[name,medium,note],
    bank:{side,count,connector,role,...placement},
  };
}

function ports(name,count,connector,rates,note,placement) {
  return connection(name,count + ' × ' + connector + ' · ' + rates,note,connector,'data',{
    count,rows:2,moduleHeight:.24,markerScale:.61,...placement,
  });
}

function service(name,connector,role,note,x,y,side='front') {
  return connection(name,connector,note,connector,role,{side,x,y,span:.055,moduleHeight:.20,markerScale:.55});
}

function operations(x,side='front') {
  return [
    service('Management Ethernet','RJ-45 · Out-of-band Ethernet','management',
      'Use the management IP path for operations and verify customer forwarding on a service interface.',x,.51,side),
    service('Serial console','RJ-45 serial','console',
      'Use a local serial terminal for initial setup or recovery independently of the management network.',x,-.51,side),
  ];
}

function usb(x,y,side='front',asConsole=false) {
  return service(asConsole ? 'USB console' : 'USB service port',asConsole ? 'USB console connector' : 'USB',
    asConsole ? 'console' : 'storage',asConsole ? 'Use this as a local console alternative where supported.' :
      'Use supported removable media for the maintenance workflow.',x,y,side);
}

function tod(x,y,side='front') {
  return service('Time of day (ToD)','RJ-45 timing','timing',
    'Use the facility time-of-day connection specified for this chassis. Check the routed timing status separately.',x,y,side);
}

function timing(name,connector,x,y,side='front',note='Use the designated reference in the site timing plan.') {
  return service(name,connector,'timing',note,x,y,side);
}

function clockPair(x,side='front',note) {
  return [timing('10 MHz frequency reference','Mini coax',x,.51,side,note),
    timing('1 PPS phase reference','Mini coax',x,-.51,side,note)];
}

function fanBank(name,count,note,x,span,extra={}) {
  return connection(name,count + ' replaceable cooling ' + (count===1 ? 'position' : 'positions'),note,'Fan module','expansion',
    {side:'rear',count,x,span,moduleHeight:.69,...extra});
}

function powerBank(name,count,note,{side='rear',x=0,span=.19,...placement}={}) {
  return connection(name,count + ' power supply ' + (count===1 ? 'position' : 'positions'),note,'Power supply bay','power',
    {side,count,x,span,moduleHeight:.73,...placement});
}

function splitPower(fans,airflow) {
  const power = 'Identify the fitted AC or DC supply and trace the feed separately from the routed interfaces.';
  return [powerBank('Power supply bay 0',1,power,{x:-.82}),
    fanBank('Cooling modules',fans,airflow,0,.61),powerBank('Power supply bay 1',1,power,{x:.82})];
}

function adapterBay(slot,x,y,note='Its ports occupy a separate interface location from the base chassis ports.') {
  return connection('MPA '+slot+' bay','Replaceable Modular Port Adapter',
    'Check the installed adapter PID and optics support. '+note,
    'MPA bay','expansion',{x,y,span:.24,moduleHeight:.37});
}

function fixed(parentId,pid,purpose,source,[rackUnits,widthInches,heightInches,depthInches],parts) {
  return {
    parentId,
    product:{id:pid.toLowerCase(),name:'Cisco '+pid,purpose,source},
    path:transportPath,
    interfaces:parts.map(({detail})=>detail),
    panel:{faceplate:{rackUnits,widthInches,heightInches,depthInches,banks:parts.map(({bank})=>bank)}},
  };
}

const ncs5500 = 'ncs5500';
const ncs5700 = 'ncs5700';
const compactA = [1,17.4,1.72,21.7];
const splitA = [1,17.4,1.73,21.7];
const wideTwo = [2,17.3,3.45,30];
const mpaA2 = [2,17.3,3.46,11.02];
const shallow5700 = [1,17.3,1.72,23.6];

function original5501(scale) {
  return fixed(ncs5500,scale ? 'NCS-5501-SE' : 'NCS-5501',scale
    ? 'Aggregate mixed 1 and 10 GbE services with a larger forwarding table and an option for supported 10 GbE DWDM optics.'
    : 'Aggregate 1 and 10 GbE access circuits and attach to a faster provider network in one rack unit.',
  originalDataSheet,compactA,[
    ...(scale ? [
      ports('Ethernet ports 0–15',16,'SFP/SFP+','1/10 GbE',matchOptics,{x:-.68,span:.28}),
      ports('DWDM-capable ports 16–39',24,'SFP/SFP+','1/10 GbE',
        'The marked group supports qualified 10 GbE ZR and DWDM optics. Check the optic and the line design before choosing the port.',{x:-.04,span:.30}),
    ] : [ports('Access ports 0–47',48,'SFP/SFP+','1/10 GbE',matchOptics,{x:-.34,span:.61})]),
    ports('High-speed uplinks',scale ? 4 : 6,'QSFP+/QSFP28','40/100 GbE or supported 4 × 10 GbE breakout',
      matchOptics,{x:.50,span:.16}),
    ...operations(.92),
    ...(scale ? [tod(.79,.51),...clockPair(.70)] : []),
    ...splitPower(2,matchAirflow),
  ]);
}

function original5502(scale) {
  return fixed(ncs5500,scale ? 'NCS-5502-SE' : 'NCS-5502',scale
    ? 'Use a dense 100 GbE metro or core port bank with an expanded forwarding table.'
    : 'Build a 100 GbE provider aggregation or backbone layer with 48 fixed service cages.',
  originalDataSheet,wideTwo,[
    ports('100 GbE service bank',48,'QSFP+/QSFP28','40/100 GbE or supported 4 × 10 GbE breakout',
      matchOptics,{x:-.16,span:.74,rows:3,rowSpacing:.23,moduleHeight:.16}),
    connection('Management LAN ports','2 × RJ-45 · Out-of-band Ethernet',
      'Identify the management LAN connections separately from the routed interface group.',
      'RJ-45','management',{x:.72,y:.49,count:2,span:.13,markerScale:.55}),
    service('Serial console','RJ-45 serial','console','Use a local terminal for setup or recovery.',.88,-.48),
    fanBank('Cooling trays',3,matchAirflow,-.29,.61),
    powerBank('Redundant power positions',4,
      'Trace the installed supplies to their independent feeds and check the required redundancy for the system load.',
      {x:.63,span:.27,rows:2,rowSpacing:.42,moduleHeight:.37}),
  ]);
}

function compact100G(pid,count,depth,purpose) {
  const timingNote = count===36 ? 'Identify the timing-capable hardware variant before relying on an external reference.' :
    'Use the designated reference in the site timing plan.';
  return fixed(ncs5500,pid,purpose,a1DataSheet,[1,17.3,1.72,depth],[
    ports('100 GbE service ports',count,'QSFP+/QSFP28','40/100 GbE with supported breakout modes',
      count===24 ? 'Verify the host and optic for 4 × 10/25 GbE, 2 × 50 GbE, or QSA operation. ' + matchOptics :
        'On supported optics, these ports also provide 4 × 10/25 GbE breakout. ' + matchOptics,{x:-.20,span:.71}),
    ...operations(.92),
    tod(.63,-.51),...clockPair(.76,'front',timingNote),
    ...splitPower(3,matchAirflow),
  ]);
}

function a1TimedRear(airflow) {
  return [
    powerBank('Power supply bay 0',1,'Trace the first supply to its assigned feed.',{x:-.81,span:.18}),
    fanBank('Cooling modules',2,airflow,-.23,.36),
    powerBank('Power supply bay 1',1,'Trace the second supply to its assigned feed.',{x:.38,span:.18}),
    ...clockPair(.72,'rear'),timing('GNSS reference','Coax',.91,.51,'rear'),
  ];
}

function splitA1(pid,enhanced) {
  return fixed(ncs5500,pid,enhanced
    ? 'Use mixed-rate metro Ethernet ports with an enlarged forwarding table and broader MACsec port coverage.'
    : 'Connect 1, 10, and 25 GbE access paths and 100 GbE uplinks in a compact metro chassis.',
  splitA1DataSheet,splitA,[
    ports('1/10 GbE ports 0–23',24,'SFP/SFP+','1/10 GbE',matchOptics,{x:-.68,span:.28}),
    ports('25 GbE-capable ports 24–47',24,'SFP28','1/10/25 GbE',
      'Check the four-port group before changing the speed of an occupied lane.',{x:-.04,span:.29}),
    ports('40/100 GbE uplinks',6,'QSFP+/QSFP28','40/100 GbE or supported 4 × 10/25 GbE breakout',
      matchOptics,{x:.60,span:.22}),
    ...operations(.91),tod(.78,.51),
    ...a1TimedRear(enhanced ? intakeAirflow : matchAirflow),
  ]);
}

function denseA1() {
  return fixed(ncs5500,'NCS-55A1-48Q6H',
    'Aggregate a full bank of 25 GbE-capable client ports with six higher-rate uplinks.',
  denseA1DataSheet,[1,17.3,1.72,26.84],[
    ports('25 GbE-capable client ports',48,'SFP28','1/10/25 GbE',
      'All 48 client cages can support 25 GbE. Check the configured four-port group and optic before altering a live port.',{x:-.32,span:.61}),
    ports('40/100 GbE uplinks',6,'QSFP+/QSFP28','40/100 GbE or supported 4 × 10/25 GbE breakout',matchOptics,{x:.54,span:.21}),
    ...operations(.91),tod(.78,.51),
    ...a1TimedRear(matchAirflow),
  ]);
}

function modularA2(pid,purpose) {
  return fixed(ncs5500,pid,purpose,a2DataSheet,mpaA2,[
    adapterBay(0,-.61,.60),adapterBay(1,-.05,.60),
    ports('1/10 GbE ports 0–23',24,'SFP/SFP+','1/10 GbE',
      'Use the base 1/10 GbE group independently of the fitted modular port adapters.',{x:-.53,y:-.57,span:.42,rowSpacing:.15,moduleHeight:.12}),
    ports('25 GbE-capable ports 24–39',16,'SFP28','1/10/25 GbE',
      'Plan the IOS XR speed change per quad. Four adjacent ports can share one rate configuration.',
      {x:.25,y:-.57,span:.28,rowSpacing:.15,moduleHeight:.12}),
    ...operations(.61),usb(.71,-.51),tod(.71,.51),
    timing('10 MHz frequency reference','Mini coax',.36,.55),
    timing('1 PPS phase reference','Mini coax',.46,.55),timing('GNSS reference','Coax',.46,.02),
    fanBank('MPA cooling modules',4,'These positions cool the two modular bays. ' + intakeAirflow,-.16,.64,{y:.54,moduleHeight:.40}),
    fanBank('Base chassis cooling modules',4,'These positions cool the base chassis independently of the MPAs.',-.16,.64,{y:-.54,moduleHeight:.40}),
    powerBank('Front power supplies',2,'Check the supported supply options for this chassis variant and the active feed assignment.',
      {side:'front',x:.90,span:.15,rows:2,rowSpacing:.50,moduleHeight:.42}),
  ]);
}

function b1(pid,uplinks,purpose) {
  return fixed(ncs5700,pid,purpose,guide5700,shallow5700,[
    ports('Even 100 GbE positions with coherent support',12,'QSFP-DD','100 GbE, including qualified 100G ZR mode',
      'The even-numbered positions in ports 0–23 support qualified 100G ZR optics. Check supported modes and the other port in each pair.',
      {x:-.55,y:.50,span:.42,rows:1,moduleHeight:.24}),
    ports('Other 100 GbE service positions',12,'QSFP-DD','100 GbE Ethernet',
      'Use these for qualified Ethernet optics. Verify pair and quad operating restrictions for mixed speeds.',
      {x:-.55,y:-.50,span:.42,rows:1,moduleHeight:.24}),
    ports('400 GbE uplinks',uplinks,'QSFP-DD','400 GbE Ethernet',
      'Use the dedicated high-speed positions at the end of the port bank. Inspect the cage numbering and supported application.',{x:.15,span:.23}),
    ...operations(.92),usb(.77,-.51),tod(.77,.51),
    ...clockPair(.62),timing('GNSS reference','Coax',.47,.51),
    ...splitPower(6,intakeAirflow),
  ]);
}

function c1(pid,purpose) {
  return fixed(ncs5700,pid,purpose,guide5700,[1,17.3,1.72,19.7],[
    ports('400 GbE cages 0, 2, 4 and 5',4,'QSFP-DD','400 GbE',
      'Use one of these positions for a native 400 GbE attachment. The neighboring cages 1 and 3 have a different purpose.',
      {x:-.77,y:.50,span:.22,rows:1,moduleHeight:.23}),
    ports('Breakout cages 1 and 3',2,'QSFP-DD','4 × 100 GbE',
      'Identify the two dedicated breakout positions separately from the native 400 GbE group.',
      {x:-.77,y:-.50,span:.22,rows:1,moduleHeight:.23}),
    ports('50 GbE-capable ports 6–21',16,'SFP56','1/10/25/50 GbE',
      'Check the physical port range before commissioning a 50 GbE peer. 1 GbE does not support autonegotiation on this router.',
      {x:-.32,span:.23}),
    ports('25 GbE-capable ports 22–53',32,'SFP28','1/10/25 GbE',
      'Match the allowed optics and speed on both ends. The 50 GbE service group is ports 6–21.',{x:.30,span:.38}),
    ...operations(.93),
    ...clockPair(.55,'rear'),timing('Building timing (BITS)','RJ-45 timing',.37,.50,'rear',
      'Check that the installed release supports this timing input.'),timing('GNSS reference','Coax',.37,-.50,'rear'),
    usb(.66,.51,'rear'),usb(.66,-.51,'rear',true),
    fanBank('Rear cooling modules',5,intakeAirflow,-.21,.38),
    powerBank('Power supply bay 0',1,'Check the fitted supply and its feed assignment.',{x:-.83,span:.18}),
    powerBank('Power supply bay 1',1,'Check the fitted supply and its feed assignment.',{x:.87,span:.12}),
  ]);
}

function c3(pid,scale,purpose) {
  return fixed(ncs5700,pid,purpose,guide5700,[3,17.24,5.14,11.18],[
    adapterBay(1,-.70,.73,'This bay provides up to 400 Gb/s. Review slot 1 constraints for the fitted MPA.'),
    adapterBay(2,-.12,.73,'This bay provides up to 800 Gb/s with supported adapters.'),
    adapterBay(3,.45,.73,'This bay provides up to 800 Gb/s with supported adapters.'),
    ports('25 GbE fixed client ports',48,'SFP28','1/10/25 GbE',
      'Verify the permitted speeds, far-end optic, and port-specific feature support.',
      {x:-.32,y:.05,span:.56,rowSpacing:.13,moduleHeight:.11}),
    ports('100 GbE fixed service ports',scale ? 4 : 8,'QSFP28','100 GbE',
      'Keep track of the scale variant’s four fixed 100 GbE sockets and the other variants’ eight when planning the handoff.',
      {x:.52,y:.05,span:.21,rowSpacing:.13,moduleHeight:.11}),
    connection('Route processor positions','2 × replaceable route processors',
      'Use the processor pair to provide control-plane redundancy. Check the active and standby states independently of forwarding on the fixed ports.',
      'Route processor','expansion',{count:2,x:-.44,y:-.69,span:.44,moduleHeight:.25}),
    connection('Route processor management Ethernet','2 × RJ-45 · Out-of-band Ethernet',
      'Identify the management interface on each processor and verify the management path separately from the service ports.',
      'RJ-45','management',{x:.07,y:-.59,count:2,rows:2,rowSpacing:.16,span:.055,moduleHeight:.12,markerScale:.55}),
    connection('Route processor serial consoles','2 × RJ-45 serial',
      'Use the corresponding route processor console to observe control-plane startup and recovery.',
      'RJ-45','console',{x:.20,y:-.59,count:2,rows:2,rowSpacing:.16,span:.055,moduleHeight:.12,markerScale:.55}),
    connection('Route processor USB ports','2 × USB',
      'Use supported removable media on the intended route processor.',
      'USB','storage',{x:.32,y:-.59,count:2,rows:2,rowSpacing:.16,span:.055,moduleHeight:.12,markerScale:.55}),
    tod(.86,.52),timing('10 MHz frequency reference','Mini coax',.74,.52),
    timing('1 PPS phase reference','Mini coax',.86,.15),timing('GNSS reference','Coax',.86,-.22),
    powerBank('Front power supplies',2,'Use compatible supply modules and trace the independent feeds.',
      {side:'front',x:.54,y:-.76,span:.26,moduleHeight:.21}),
    fanBank('Rear 60 mm fan trays',2,'Use the fan tray variant qualified for the deployed chassis. ' + intakeAirflow,0,.78,{y:.54,moduleHeight:.37}),
    fanBank('Rear 40 mm fan trays',4,'Check the rear fan positions separately from the front supply and route processor bays.',0,.78,{y:-.48,moduleHeight:.37}),
  ]);
}

function d2() {
  const quadModes = 'A quad supports a 400 GbE link on its first position with the other positions disabled, or four 100 GbE links. Check coherent mode and lower-rate breakout restrictions separately.';
  return fixed(ncs5700,'NCS-57D2-18DD-SYS',
    'Choose a dense 100 GbE, high-rate 400 GbE, or mixed port configuration on the same fixed chassis.',
  guide5700,[2,17.3,3.45,23.62],[
    ports('Flexible port quads 0–7',32,'QSFP-DD','Ports 0–31, grouped in fours',quadModes,
      {x:-.59,span:.34,rows:4,rowSpacing:.20,moduleHeight:.16}),
    ports('Flexible port quads 8–15',32,'QSFP-DD','Ports 32–63, grouped in fours',quadModes,
      {x:.18,span:.34,rows:4,rowSpacing:.20,moduleHeight:.16}),
    ports('Independent ports 64 and 65',2,'QSFP-DD','Two non-quad port positions',
      'Plan these two positions separately from the shared port groups. Use hardware- and release-qualified optics.',
      {x:.65,span:.11,rows:2,rowSpacing:.34,moduleHeight:.18}),
    ...operations(.94),usb(.81,-.52),tod(.81,.52),
    ...clockPair(.73),timing('GNSS reference','Coax',.63,.76),
    ...splitPower(4,matchAirflow),
  ]);
}

export const ncsFixedHardwareModels = [
  original5501(false),
  original5501(true),
  original5502(false),
  original5502(true),
  compact100G('NCS-55A1-36H-S',36,30,'Attach up to 36 native 100 GbE links in a fixed metro or provider core router.'),
  compact100G('NCS-55A1-36H-SE-S',36,30,'Use the same 36-port service layout with additional forwarding-table capacity.'),
  compact100G('NCS-55A1-24H',24,21.7,'Attach mixed-rate services across 24 flexible 100 GbE cages.'),
  splitA1('NCS-55A1-24Q6H-S',false),
  splitA1('NCS-55A1-24Q6H-SS',true),
  denseA1(),
  modularA2('NCS-55A2-MOD-S','Combine forty fixed access interfaces with two modular bays for additional optical or Ethernet interfaces.'),
  modularA2('NCS-55A2-MOD-SYS','Use the flexible-consumption ordering variant of the two-MPA access chassis.'),
  modularA2('NCS-55A2-MOD-SE-S','Keep the two-MPA faceplate and use external forwarding-table memory for higher-scale routing.'),
  modularA2('NCS-55A2-MOD-HD-S','Use a hardened version of the two-MPA access chassis and match the installed modules to the deployment environment.'),
  modularA2('NCS-55A2-MOD-HX-S','Use the conformal-coated and hardened two-MPA chassis with compatible modules.'),
  modularA2('NC55A2-MOD-SE-H-S','Use the conformal-coated higher-scale chassis with qualified modular adapters.'),
  b1('NCS-57B1-6D24H-S',6,'Combine 24 service-facing 100 GbE ports and six 400 GbE positions in the perpetual-license base model.'),
  b1('NCS-57B1-6D24-SYS',6,'Use the flexible-consumption ordering variant with six 400 GbE positions.'),
  b1('NCS-57B1-5D24H-SE',5,'Use the scale-enhanced forwarding platform with 24 service-facing 100 GbE ports and five 400 GbE uplinks.'),
  b1('NCS-57B1-5DSE-SYS',5,'Use the flexible-consumption scale variant with five 400 GbE positions.'),
  c1('NCS-57C1-48Q6D-S','Combine 25/50 GbE client connections with native 400 GbE and dedicated 100 GbE breakout positions.'),
  c1('NCS-57C1-48Q6-SYS','Use the same mixed-rate C1 faceplate in Cisco’s flexible-consumption ordering variant.'),
  c3('NCS-57C3-MOD-S',false,'Aggregate mixed-rate services across 56 fixed ports and three removable port adapters.'),
  c3('NCS-57C3-MOD-SYS',false,'Use the flexible-consumption ordering variant of the 56-port, three-MPA C3 chassis.'),
  c3('NCS-57C3-MOD-SE-S',true,'Use a higher forwarding-scale C3 chassis with 52 fixed ports and three modular port adapters.'),
  c3('NCS-57C3-MODS-SYS',true,'Use the flexible-consumption scale chassis with 52 fixed ports and removable port adapters.'),
  c3('NCS-57C3-MOD-HX',false,'Use the hardened 56-port C3 chassis with the qualified hardened route processors, fans, and adapters.'),
  d2(),
];
