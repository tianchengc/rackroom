const guide3650 = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3650/hardware/installation/guide/Cat3650hig_book/HIGOVERV.html';
const dataSheet3650 = 'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-3650-series-switches/data_sheet-c78-729449.html';
const guide3850 = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3850/hardware/installation/guide/b_c3850_hig/m_prod_over.html';
const guide3850Modules = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3850/hardware/installation/guide/b_c3850_hig/m_install_netmod.html';

const opticRates = {SFP:'1 GbE','SFP+':'1/10 GbE','QSFP+':'40 GbE'};
const opticNotes = {
  SFP:'Fit a supported 1 GbE SFP transceiver and match the media to the far-end port.',
  'SFP+':'Use supported SFP or SFP+ transceivers and match the rate and media at both ends.',
  'QSFP+':'Use a supported QSFP+ transceiver or direct-attach cable for the native 40 GbE link.',
};
const powerModes = {poe:'PoE+',upoe:'Cisco UPOE'};

function part(label, medium, note, geometry) {
  return {details:[label,medium,note],bank:{side:'front',count:1,...geometry}};
}

function exhibit(parentId, name, purpose, source, path, chassis, parts) {
  return {
    parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    path,
    interfaces:parts.map(({details})=>details),
    panel:{faceplate:{...chassis,banks:parts.map(({bank})=>bank)}},
  };
}

function copperPorts(total, multigig, powerMode, watts) {
  const power = powerModes[powerMode];
  const budget = power ? ` This model has a ${watts} W PoE budget with its default AC supply${powerMode==='upoe' ? ' and supports up to 60 W per port within the available budget' : ' and supports up to 30 W per port within the available budget'}.` : '';
  const standard = total-multigig;
  const x = -.17;
  const span = total===48 ? .54 : .47;
  const gigabitSpan = span*standard/total;
  const multigigSpan = span*multigig/total;
  const rows = {rows:2,rowSpacing:.40,markerScale:.61};

  const parts = [];
  if (standard>0) {
    parts.push(part('Gigabit Ethernet access ports',`${standard} × RJ-45 · 10/100/1000 Mb/s${power ? ' · '+power : ''}`,
      (power ? 'Connect and power compatible access points, phones or other powered endpoints.' : 'Connect access devices or an Ethernet patch panel over twisted-pair cable.')+budget,
      {role:'data',connector:'RJ-45',count:standard,x:x-multigigSpan/.94,span:gigabitSpan,...rows}));
  }
  if (multigig>0) {
    parts.push(part('Multigigabit Ethernet access ports',`${multigig} × RJ-45 · 100 Mb/s, 1, 2.5, 5 or 10 GbE · ${power}`,
      'Connect higher-speed copper endpoints such as Wi-Fi access points. Cable category and run length affect the usable rate.'+budget,
      {role:'data',connector:'RJ-45',count:multigig,x:x+gigabitSpan/.94,span:multigigSpan,...rows}));
  }
  return parts;
}

function opticalPorts(label, connector, count, note, geometry) {
  return part(label,`${count} × ${connector} · ${opticRates[connector]}`,`${note} ${opticNotes[connector]}`,
    {role:'data',connector,count,markerScale:.56,...geometry});
}

function frontService() {
  return [
    part('USB console','USB mini-B · serial console',
      'Use a USB-A to 5-pin mini-B cable to open the local IOS XE command line. The USB console takes precedence when both serial consoles are connected.',
      {role:'console',connector:'USB mini-B',x:-.86,y:-.48,span:.053,markerScale:.50}),
    part('USB storage','USB Type-A · flash storage','Use supported removable flash storage for copying files such as IOS XE images or configuration backups.',
      {role:'storage',connector:'USB-A',x:-.73,y:-.48,span:.053,markerScale:.48}),
    part('Port status mode','Mode button and LEDs','Press Mode to change what the port LEDs indicate during a check, such as link status, speed or PoE on power-capable models.',
      {role:'button',connector:'Mode button',x:-.84,y:.47,span:.048,markerScale:.47}),
  ];
}

function rearService() {
  return [
    part('Serial console','RJ-45 · EIA/TIA-232',
      'Connect a serial console cable or a terminal server for access to the switch CLI. This jack uses a serial pinout.',
      {side:'rear',role:'console',connector:'RJ-45',x:-.88,y:.40,span:.051,markerScale:.51}),
    part('Out-of-band Ethernet management','RJ-45 · 10/100/1000 Mb/s',
      'Connect a separate management network to the MGMT jack so that management traffic can use a dedicated link.',
      {side:'rear',role:'management',connector:'RJ-45',x:-.88,y:-.41,span:.051,markerScale:.51}),
  ];
}

function fans(count, note, x, span) {
  return part('Fan modules',`${count} × hot-swappable fan module`,note,
    {side:'rear',role:'expansion',connector:'Fan module',count,x,span,moduleHeight:.75,markerScale:.52});
}

function powerBays(supply, note) {
  return [
    part('Installed AC power supply',supply,note,
      {side:'rear',role:'power',connector:'AC power supply',x:.54,span:.16,moduleHeight:.78,markerScale:.51}),
    part('Second power supply bay','Removable blank or compatible power module',
      'Fit a supported second power supply for redundancy or extra capacity. Keep the blank in an unused bay to preserve airflow.',
      {side:'rear',role:'expansion',connector:'Power supply blank',x:.89,span:.142,moduleHeight:.76,markerScale:.50}),
  ];
}

const fixedSfp = [['SFP',4]];
const fixedMixed = [['SFP',2],['SFP+',2]];
const fixedTwo10G = [['SFP+',2]];
const fixedFour10G = [['SFP+',4]];

// Cisco Catalyst 3650 data sheet, Table 1 (ports and power) and Table 8 (dimensions).
const switch3650Specs = [
  ['24TS',24,null,fixedSfp,250,0,17.625],
  ['48TS',48,null,fixedSfp,250,0,17.625],
  ['24PS',24,'poe',fixedSfp,640,390,17.625],
  ['48PS',48,'poe',fixedSfp,640,390,17.625],
  ['48FS',48,'poe',fixedSfp,1025,775,19.125],
  ['24TD',24,null,fixedMixed,250,0,17.625],
  ['48TD',48,null,fixedMixed,250,0,17.625],
  ['24PD',24,'poe',fixedMixed,640,390,17.625],
  ['24PDM',24,'poe',fixedMixed,640,390,11.625,0,true],
  ['48PD',48,'poe',fixedMixed,640,390,17.625],
  ['48FD',48,'poe',fixedMixed,1025,775,19.125],
  ['8X24PD',24,'poe',fixedTwo10G,715,435,17.625,8],
  ['12X48FD',48,'poe',fixedTwo10G,1100,660,19.125,12],
  ['48TQ',48,null,fixedFour10G,250,0,17.625],
  ['48PQ',48,'poe',fixedFour10G,640,390,17.625],
  ['48FQ',48,'poe',fixedFour10G,1025,775,19.125],
  ['48FQM',48,'poe',fixedFour10G,975,775,11.625,0,true],
  ['8X24UQ',24,'upoe',fixedFour10G,1100,820,19.125,8],
  ['12X48UQ',48,'upoe',fixedFour10G,1100,660,19.125,12],
  ['12X48UR',48,'upoe',[['SFP+',8]],1100,660,19.125,12],
  ['12X48UZ',48,'upoe',[['QSFP+',2]],1100,660,19.125,12],
];

function fixedUplinkParts(uplinks) {
  const mixed = uplinks.length>1;
  return uplinks.map(([connector,count],index)=>opticalPorts(`Fixed ${connector} uplinks`,connector,count,
    `Connect upstream from the built-in ${connector} cages.`,
    {x:mixed ? .54+index*.31 : .70,span:mixed ? .13 : .255,rows:count>4 ? 2 : 1,rowSpacing:.37}));
}

function switch3650([suffix,total,powerMode,uplinks,ac,poe,depth,multigig=0,mini=false]) {
  const stack = part('StackWise-160 adapter positions','2 × StackWise-160 · 160 Gb/s stack bandwidth',
    'The exhibit shows both optional adapters fitted. The C3650-STACK-KIT adds the adapters and one stack cable. Use STACK-T2 cables between compatible 3650 switches to carry stack traffic.',
    {side:'rear',role:'stack',connector:'StackWise-160',count:2,x:mini ? -.46 : .17,span:.15,markerScale:.55});
  const coolingAndPower = mini ? [
    part('Fixed cooling','Integrated fans','The compact chassis uses built-in cooling. Keep the ventilation area clear.',
      {side:'rear',role:'vent',connector:'Vent',x:-.04,span:.20,markerScale:.51}),
    part('Redundant power connector','RPS 2300 · external power',
      'A compatible Cisco RPS 2300 provides external backup power through the CAB-RPS2300-E cable.',
      {side:'rear',role:'power',connector:'RPS 2300',x:.41,span:.15,moduleHeight:.45,markerScale:.54}),
    part('Fixed AC input',`${ac} W integrated AC power supply`,'The Mini chassis receives normal power through its fixed internal supply.',
      {side:'rear',role:'power',connector:'IEC C14',x:.86,span:.16,markerScale:.52}),
  ] : [
    fans(3,'These rear modules provide chassis cooling. Check the fan LEDs when investigating temperature or fan alarms.',-.46,.29),
    ...powerBays(`PWR-C${multigig ? '1' : '2'}-${ac}WAC`,`This model ships with a ${ac} W AC power supply in one of its two rear module bays.`),
  ];
  const fixedSummary = uplinks.map(([connector,count])=>`${count} ${connector}`).join(' and ');
  return exhibit('c3650',`WS-C3650-${suffix}`,
    `Serve ${total} copper access links${powerMode ? ' with '+powerModes[powerMode] : ''}${multigig ? `, including ${multigig} multigigabit ports` : ''}. ${mini ? 'The shallow Mini chassis has' : 'This chassis has'} ${fixedSummary} fixed uplinks and supports optional StackWise-160 data stacking.`,
    guide3650,['Endpoint or access point','3650 access port','Fixed uplink','Distribution switch'],
    {widthInches:17.5,heightInches:1.73,depthInches:depth},
    [...copperPorts(total,multigig,powerMode,poe),...fixedUplinkParts(uplinks),...frontService(),...rearService(),stack,...coolingAndPower]);
}

const gigabitModules = ['4-1G','2-10G'];
const threeModules = [...gigabitModules,'4-10G'];
const fastOpticalModules = ['4-10G','8-10G','2-40G'];
const allModules = [...gigabitModules,...fastOpticalModules];

// Chassis choices from Cisco's data sheet. 16XS and 32XS are bundles with the specified uplink module fitted.
const switch3850Specs = [
  ['24T',24,'RJ-45',null,350,0,17.7,gigabitModules],
  ['48T',48,'RJ-45',null,350,0,17.7,threeModules],
  ['24P',24,'RJ-45','poe',715,435,17.7,gigabitModules],
  ['48P',48,'RJ-45','poe',715,435,17.7,threeModules],
  ['48F',48,'RJ-45','poe',1100,800,19.2,threeModules],
  ['24U',24,'RJ-45','upoe',1100,800,19.2,gigabitModules],
  ['48U',48,'RJ-45','upoe',1100,800,19.2,threeModules],
  ['24XU',24,'RJ-45','upoe',1100,580,19.2,allModules,24],
  ['12X48U',48,'RJ-45','upoe',1100,630,19.2,allModules,12],
  ['12S',12,'SFP',null,350,0,17.7,gigabitModules],
  ['24S',24,'SFP',null,350,0,17.7,gigabitModules],
  ['12XS',12,'SFP+',null,350,0,17.7,['4-10G']],
  ['16XS',12,'SFP+',null,350,0,17.7,['4-10G'],0,'4-10G'],
  ['24XS',24,'SFP+',null,715,0,17.7,fastOpticalModules],
  ['32XS',24,'SFP+',null,715,0,17.7,fastOpticalModules,0,'8-10G'],
];

function moduleName(suffix) {
  return `C3850-NM-${suffix}`;
}

function uplinkBay(modules, installed) {
  if (installed) {
    return opticalPorts(`${moduleName(installed)} uplinks`,'SFP+',installed==='4-10G' ? 4 : 8,
      'This chassis bundle includes the network module fitted in its front uplink bay.',
      {x:.70,span:.25,rows:installed==='4-10G' ? 1 : 2,rowSpacing:.37});
  }
  return part('Removable uplink bay','1 × Catalyst 3850 network module slot',
    `Fit ${modules.map(moduleName).join(', ')} for uplinks or the ${moduleName('BLANK')} cover to maintain airflow. The exhibit shows the bay with its cover fitted.`,
    {role:'expansion',connector:'Network module bay',x:.70,span:.25,moduleHeight:.76,markerScale:.56});
}

function stack3850Parts() {
  return [
    fans(3,'These rear modules cool the chassis. Inspect their status indicators when diagnosing cooling faults.',-.45,.25),
    part('StackWise-480 data ports','2 × StackWise-480 · 480 Gb/s stack bandwidth',
      'Use compatible STACK-T1 data cables to form a ring. The members share a control plane and can be managed as one switch.',
      {side:'rear',role:'stack',connector:'StackWise-480',count:2,x:-.04,span:.12,markerScale:.55}),
    part('StackPower connectors','2 × Cisco StackPower · DC power sharing',
      'Link compatible switches with Cisco StackPower cables to pool their power for the switches and their PoE devices.',
      {side:'rear',role:'stack',connector:'StackPower',count:2,x:.23,span:.12,markerScale:.54}),
  ];
}

function switch3850([suffix,total,media,powerMode,ac,poe,depth,modules,multigig=0,installed]) {
  const ports = media==='RJ-45' ? copperPorts(total,multigig,powerMode,poe) : [
    opticalPorts('Optical downlinks',media,total,'Connect supported optical network equipment through the built-in cages.',
      {x:-.18,span:.47,rows:2,rowSpacing:.40,markerScale:.61}),
  ];
  const access = `${total} ${media==='RJ-45' ? 'copper' : media} access links${powerMode ? ' with '+powerModes[powerMode] : ''}${multigig ? `, including ${multigig} multigigabit ports` : ''}`;
  const uplinks = installed ? `the included ${moduleName(installed)} uplink card` : 'a removable uplink card matched to your upstream link';
  return exhibit('c3850',`WS-C3850-${suffix}`,
    `Serve ${access} and connect upstream through ${uplinks}. Rear StackWise-480 and StackPower connectors support separate data and power stacks.`,
    guide3850,['Endpoint or access switch','3850 access port','Uplink module','Distribution switch'],
    {widthInches:17.5,heightInches:1.75,depthInches:depth},
    [...ports,uplinkBay(modules,installed),...frontService(),...rearService(),...stack3850Parts(),
      ...powerBays(`PWR-C1-${ac}WAC`,`This model ships with a ${ac} W AC power supply in one of its two rear module bays.`)]);
}

function switch3850Fixed48XS(reverseAirflow) {
  const airflow = reverseAirflow ? 'rear-to-front' : 'front-to-rear';
  const handleColor = reverseAirflow ? 'blue' : 'red';
  const name = `WS-C3850-48XS${reverseAirflow ? '-F' : ''}`;
  return exhibit('c3850',name,
    `Aggregate optical links through 48 built-in SFP+ and four 40 GbE QSFP+ cages. This standalone chassis uses ${airflow} cooling.`,
    guide3850,['Access or server switch','Fixed SFP+ ports','3850 switching fabric','Fixed QSFP+ ports','Upstream switch'],
    {widthInches:17.5,heightInches:1.75,depthInches:20.1},[
      opticalPorts('Fixed 1/10 GbE optical ports','SFP+',48,'Use these built-in cages for optical access or aggregation links.',
        {x:-.17,span:.54,rows:2,rowSpacing:.40,markerScale:.61}),
      opticalPorts('Fixed 40 GbE optical ports','QSFP+',4,'Use the built-in QSFP+ cages for higher-speed aggregation links.',
        {x:.70,span:.255,rows:2,rowSpacing:.40,markerScale:.56}),
      ...frontService(),...rearService(),
      fans(5,`Use matching ${handleColor}-handled fan and power modules to maintain ${airflow} cooling.`,-.33,.43),
      ...powerBays(`PWR-C3-750WAC-${reverseAirflow ? 'F' : 'R'}`,`This 750 W AC supply uses a ${handleColor} handle to identify the ${airflow} airflow direction.`),
    ]);
}

const module3850Specs = [
  ['4-1G','Use four existing 1 GbE optical links on a compatible Catalyst 3850.',[['SFP',4]]],
  ['2-10G','Combine two fixed-rate 1 GbE uplinks with two 1/10 GbE uplinks.',[['SFP',2],['SFP+',2]]],
  ['4-10G','Add four 1/10 GbE uplinks on a compatible Catalyst 3850.',[['SFP+',4]]],
  ['8-10G','Add eight 1/10 GbE uplinks on a compatible Catalyst 3850.',[['SFP+',8]]],
  ['2-40G','Add two native 40 GbE uplinks on a compatible Catalyst 3850.',[['QSFP+',2]]],
];

// Module bodies are shown schematically. Front cage counts, rates and order follow the hardware guide.
const moduleChassis = {widthInches:5.3,heightInches:1.32,depthInches:4.3};

function uplinkModule([suffix,purpose,ports]) {
  const name = moduleName(suffix);
  const compatible = switch3850Specs.filter(([, , , , , , , modules])=>modules.includes(suffix))
    .map(([model])=>model).join(', ');
  const mixed = ports.length>1;
  const portsParts = ports.map(([connector,count],index)=>opticalPorts(`${connector} uplink ports`,connector,count,
    mixed ? (index===0 ? 'The left cages, ports 1 and 2, support 1 GbE SFPs.' : 'The right cages, ports 3 and 4, support both 1 GbE SFPs and 10 GbE SFP+ modules.') : 'Connect these front ports to the upstream equipment.',
    {x:mixed ? -.50+index*.61 : -.17,span:mixed ? .25 : .66,rows:count>4 ? 2 : 1,rowSpacing:.36}));
  return exhibit('c3850-modules',name,purpose,guide3850Modules,
    ['Local switch ports','3850 switching fabric','Removable uplink module','Upstream switch'],moduleChassis,
    [...portsParts,
      part('Captive screw','Module retention hardware','Seat the card in the front bay and secure its captive screw.',
        {role:'mount',connector:'Retention screw',x:.76,span:.12,markerScale:.47}),
      part('Internal host connection','Catalyst 3850 network module bay',
        `Cisco lists support on these WS-C3850 chassis suffixes: ${compatible}. Verify the chassis and software before choosing optics.`,
        {side:'rear',role:'expansion',connector:'Board connector',x:0,span:.51,moduleHeight:.58,markerScale:.54}),
    ]);
}

const uplinkBlank = exhibit('c3850-modules',moduleName('BLANK'),
  'Close an unused modular Catalyst 3850 uplink bay to maintain chassis airflow.',guide3850Modules,
  ['Compatible Catalyst 3850','Unused front uplink bay','Airflow cover'],{...moduleChassis,depthInches:.42},[
    part('Uplink bay cover','Blank panel · captive fastener','Fit the cover when leaving a front network module bay unused.',
      {role:'expansion',connector:'Blank faceplate',x:0,span:.86,moduleHeight:.73,markerScale:.56}),
  ]);

const stack3650Adapter = exhibit('c3850-modules','C3650-STACK-KIT',
  'Add StackWise-160 data stacking to compatible Catalyst 3650 switches. The kit includes two adapters and one 0.5 m cable. The model shows one adapter.',dataSheet3650,
  ['3650 switching fabric','Rear stack adapter','STACK-T2 cable','Adjacent Catalyst 3650'],
  {widthInches:2.05,heightInches:1.07,depthInches:2.35},[
    part('External stack connector','StackWise-160 · STACK-T2 cable',
      'Fit the adapter in a rear 3650 stack adapter position, then use a compatible cable to reach the adjacent member.',
      {role:'stack',connector:'StackWise-160',x:-.11,span:.65,markerScale:.45}),
    part('Internal switch connection','StackWise adapter socket',
      'The internal mating connector seats in the switch. The exposed connector receives the stack cable.',
      {side:'rear',role:'expansion',connector:'Board connector',x:0,span:.63,moduleHeight:.57,markerScale:.46}),
  ]);

const stack3650Blank = exhibit('c3850-modules','STACK-T2-BLANK',
  'Cover an unused rear Catalyst 3650 StackWise adapter position.',dataSheet3650,
  ['Catalyst 3650','Unused rear stack adapter position','Blank cover'],{widthInches:2.05,heightInches:1.07,depthInches:.31},[
    part('Stack adapter blank','Blank panel · captive fastener','Keep the cover in place when a StackWise-160 adapter is absent.',
      {role:'expansion',connector:'Blank faceplate',x:0,span:.86,moduleHeight:.72,markerScale:.49}),
  ]);

export const installedCatalystIosXeStackModels = [
  ...switch3650Specs.map(switch3650),
  ...switch3850Specs.map(switch3850),switch3850Fixed48XS(false),switch3850Fixed48XS(true),
  ...module3850Specs.map(uplinkModule),uplinkBlank,stack3650Adapter,stack3650Blank,
];
