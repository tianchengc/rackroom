const classicGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/asr1000/install/guide/asr1routers/asr-1000-series-hig/asr-hig-';
const guide1001X = 'https://www.cisco.com/c/en/us/td/docs/routers/asr1000/install/guide/1001-x/asr1hig-book/router_overview.html';
const guideHx = 'https://www.cisco.com/c/en/us/td/docs/routers/asr1000/install/guide/1001HX_1002HX/b_ASR1001HX-1002HX_HIG/b_ASR1001HX-1002HX_HIG_chapter_01.html';
const guideModularX = 'https://www.cisco.com/c/en/us/td/docs/routers/asr1000/install/guide/1009X_1006X/1009X_1006X_html/b_ASR1006X-1009X-HIG/b_ASR1006X-1009X-HIG_chapter_01.html';
const guideRp3 = 'https://www.cisco.com/c/en/us/td/docs/routers/asr1000/install/guide/rp3/asr1_rp3/asr1_rp3_overview.html';
const guideInterfaceCards = 'https://www.cisco.com/c/en/us/td/docs/routers/asr1000/install/guide/modular_linecard/asr1_mlc_hig/mlc_asr1_overview.html';

const servicePath = ['Branch or customer circuit','Built-in port or interface card','Embedded services processor','WAN or application network'];
const managementPath = ['Operations jump host or terminal','Route processor management or console','IOS XE control plane','Chassis state and routing tables'];

function model(pid,purpose,source,dimensions,parts,path=servicePath,parentId='asr1000') {
  return {
    parentId,
    product:{id:pid.toLowerCase(),name:'Cisco ' + pid,purpose,source},
    interfaces:parts.map(({detail})=>detail),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
    path,
  };
}

function moduleExhibit(pid,purpose,source,dimensions,parts,path) {
  return model(pid,purpose,source,dimensions,parts,path,'asr1000-modules');
}

function part(name,medium,note,connector,role,placement) {
  return {detail:[name,medium,note],bank:{connector,role,side:'front',count:1,...placement}};
}

function optics(name,count,connector,description,note,placement) {
  return part(name,count + ' × ' + connector + ' · ' + description,note,connector,'data',{count,...placement});
}

function serialAndManagement({managementX,consoleX,auxX,usbX,miniX,y=0,usbCount=2}) {
  const ports = [
    part('Out-of-band management','1 × RJ-45 · Gigabit Ethernet','Connect the dedicated management interface to the operations network. Trace production transport through the data interfaces.','RJ-45','management',{x:managementX,y,span:.054}),
    part('Local serial console','1 × RJ-45 · RS-232','Connect a terminal to the labeled console for local setup, boot diagnostics, or recovery.','RJ-45','console',{x:consoleX,y,span:.054}),
    part('Auxiliary serial port','1 × RJ-45 · RS-232','The separate AUX port provides asynchronous serial access where the deployment uses it.','RJ-45','console',{x:auxX,y,span:.054}),
    part('USB storage',usbCount + ' × USB Type-A','Use supported removable media for the maintenance workflow. The USB host port has a separate role from serial or USB console.','USB Type-A','storage',{count:usbCount,x:usbX,y,span:usbCount===2 ? .085 : .042}),
  ];
  if (miniX!==undefined) ports.push(part('USB console','1 × Mini-USB · local console','Use the supported Mini-USB console as the local alternative to the RJ-45 serial console.','Mini-USB','console',{x:miniX,y,span:.050}));
  return ports;
}

function bay(name,medium,note,placement) {
  return part(name,medium,note,'Module bay','expansion',placement);
}

function power(name,count,side,x,y,span,moduleHeight,detail,rows=1) {
  return part(name,count + ' × ' + side + ' AC or DC supply bays',detail,'Power supply bay','power',{side,count,x,y,span,moduleHeight,rows,rowSpacing:.20});
}

function twinPower(span=.83,y=0,moduleHeight=.61) {
  return power('Power supply bays',2,'rear',0,y,span,moduleHeight,
    'The two positions accept a matching pair of supported AC or DC supplies. Verify the installed supplies, feed independence, and load when checking redundancy.');
}

function flankingPower() {
  const connection = twinPower(.37);
  connection.bank.spread = .78;
  return connection;
}

function fanModules(count,x,y,span,moduleHeight,rows=1,internal=false) {
  return part(internal ? 'Rear fan exhaust' : 'Rear fan modules',count + ' × ' + (internal ? 'internal fans' : 'fan positions'),
    'Follow the chassis cooling path and compare sensor and fan status in IOS XE when investigating a cooling alarm.',
    'Fan module',internal ? 'vent' : 'expansion',{side:'rear',count,x,y,span,moduleHeight,rows,rowSpacing:.24});
}

function legacy1001() {
  return model('ASR1001','Use a compact 1 RU WAN edge with an integrated route processor, forwarding processor, and SPA interface processor.',
    classicGuide+'1001.html',{rackUnits:1,widthInches:17.25,heightInches:1.71},[
      optics('Built-in Gigabit Ethernet',4,'SFP','GE 0/0/0–0/0/3','The built-in 1 GbE interfaces occupy logical bay 0. Select supported media and trace the intended peer before changing the handoff.',{x:-.34,y:-.16,span:.24}),
      bay('Integrated daughter card position','Logical bay 2 · model-dependent interfaces','Check the fitted daughter card before treating logical bay 2 as an available port group.',{x:-.34,y:.48,span:.25,moduleHeight:.18}),
      bay('SPA bay 1','1 × half-height Shared Port Adapter','Use a supported SPA when the four built-in ports do not provide the required interface type.',{x:.58,span:.32,moduleHeight:.49}),
      ...serialAndManagement({managementX:.59,consoleX:.44,auxX:.29,usbX:.74,usbCount:1,y:-.65}),
      flankingPower(),
      fanModules(7,0,0,.44,.28,1,true),
    ]);
}

function fixed1001x() {
  return model('ASR1001-X','Connect a hub using two built-in 10 GbE SFP+ ports, six 1 GbE SFP ports, and optional expansion. The route processor, embedded services processor, and SPA interface processor are integrated.',
    guide1001X,{rackUnits:1,widthInches:17.3,heightInches:1.71,depthInches:18.17},[
      optics('10 Gigabit Ethernet interfaces',2,'SFP+','Te0/0/0 and Te0/0/1','These two cages operate at 10 GbE. If the peer is a 1 GbE handoff, locate the separate 1 GbE bank.',{rows:2,x:-.22,span:.069,rowSpacing:.36}),
      optics('Gigabit Ethernet interfaces',6,'SFP','Gi0/0/0–Gi0/0/5','Match the port number and the supported 1 GbE transceiver to the circuit.',{rows:2,x:.054,span:.20,rowSpacing:.36}),
      bay('SPA bay','1 × single-height Shared Port Adapter','The SPA adds data ports or another supported handoff. Verify the adapter’s slot and software support.',{x:.65,span:.25,moduleHeight:.52}),
      bay('NIM bay','1 × Network Interface Module','Check the supported T1/E1 or storage NIM options for this chassis. A storage NIM adds service media instead of forwarding ports.',{x:-.63,y:.54,span:.29,moduleHeight:.27}),
      ...serialAndManagement({managementX:-.48,consoleX:-.63,auxX:-.77,usbX:-.34,miniX:-.91,y:-.59}),
      flankingPower(),
      fanModules(4,0,0,.44,.25,1,true),
    ]);
}

function hxRouter(pid,large) {
  const portEnablement = 'Ports 0–3 in each bank are available by default. Enabling ports 4–7 requires the paired-port license.';
  const options = large ? [
    bay('Ethernet port adapter · Bay 2','1 × front EPA position · subslot 0/2','Install a supported EPA for the required circuit speed and media. The adapter provisions a separate logical subslot from the built-in port banks.',{x:.58,y:-.44,span:.36,moduleHeight:.30}),
    bay('Network Interface Module · Bay 3','1 × front NIM position · subslot 0/3','Use a supported single-wide or double-wide NIM. Verify the module and its role before reserving the slot for a data link.',{x:.50,y:.50,span:.34,moduleHeight:.30}),
  ] : [];
  const tenGigabit = large ? [optics('10 Gigabit Ethernet · Bay 1',8,'SFP+','Te0/1/0–Te0/1/7',portEnablement + ' These cages operate at 10 GbE.',{x:-.18,y:-.44,span:.25,rows:2,rowSpacing:.19})] : [
    optics('10 Gigabit Ethernet · Bay 1',4,'SFP+','Te0/1/0–Te0/1/3','These four interfaces use supported 10 GbE SFP+ transceivers.',{x:-.24,y:.02,span:.13,rows:2,rowSpacing:.35}),
    optics('Dual-rate Ethernet · Bay 1',4,'SFP+','Te0/1/4–Te0/1/7 · 1 or 10 GbE','These four ports require the paired-port license and can use the supported 1 GbE or 10 GbE mode. Verify the configured interface speed and transceiver at both ends.',{x:.08,y:.02,span:.13,rows:2,rowSpacing:.35}),
  ];
  return model(pid,large
    ? 'Aggregate higher-density WAN circuits in a 2 RU chassis with sixteen built-in Ethernet cages, an optional EPA and a NIM position.'
    : 'Use fixed high-density Ethernet in a 1 RU WAN edge. The two optical banks include four ports configurable for 1 GbE or 10 GbE.',
    guideHx,{rackUnits:large ? 2 : 1,widthInches:17.3,heightInches:large ? 3.5 : 1.71,depthInches:large ? 19.25 : 18.38},[
      optics('Gigabit Ethernet · Bay 0',8,'SFP','Gi0/0/0–Gi0/0/7',portEnablement,{x:-.73,y:large ? -.44 : .02,span:.26,rows:2,rowSpacing:large ? .19 : .35}),
      ...tenGigabit,
      ...options,
      ...serialAndManagement(large
        ? {managementX:-.45,consoleX:-.31,auxX:-.17,usbX:-.85,miniX:-.62,y:.46}
        : {managementX:.62,consoleX:.76,auxX:.90,usbX:.33,miniX:.49,y:0}),
      flankingPower(),
      fanModules(4,0,0,.43,.30,1,true),
    ]);
}

function routeProcessor(number,y,redundant,moduleHeight=.13) {
  return bay('Route processor · R'+number,'Front RP slot · R'+number,
    'The route processor runs IOS XE, routing protocols, chassis control, and management. ' + (redundant
      ? 'Its peer can take over in a supported active and standby configuration. Determine the active RP separately from the active ESP. Use the installed RP’s faceplate for out-of-band Ethernet and console access.'
      : 'Use the installed RP’s faceplate for out-of-band Ethernet and console access.'),
    {x:0,y,span:.94,moduleHeight});
}

function forwardingProcessor(number,y,redundant,moduleHeight=.13) {
  return bay('Embedded services processor · F'+number,'Front ESP slot · F'+number,
    'The ESP’s QuantumFlow Processor forwards packets and applies services such as QoS. Traffic connects to interface cards through the chassis. ' + (redundant
      ? 'Check which ESP is active and whether the other is ready before maintenance.' : 'Confirm the ESP and route processor combination supported in this chassis.'),
    {x:0,y,span:.94,moduleHeight});
}

function legacy1002(pid,version) {
  const fixed = version==='f';
  const later = version==='x';
  const count = later ? 6 : 4;
  const spa = fixed ? [bay('SPA bay 1','1 × half-height Shared Port Adapter position',
    'The fixed 1002-F model exposes one half-height SPA position.',{x:.53,y:.27,span:.40,moduleHeight:.29})] : [
    bay('SPA bay 1','1 × upper-right half-height Shared Port Adapter position',
      'Trace the port number to the fitted SPA. The chassis supports up to three half-height SPAs or a supported full-height and half-height combination.',{x:.61,y:.47,span:.30,moduleHeight:.24}),
    bay('SPA bays 2 and 3','2 × lower half-height Shared Port Adapter positions',
      'Use the lower SPA positions for supported adapters. Confirm what the selected slot combination allows before repatching the circuit.',{count:2,x:.37,y:-.32,span:.56,moduleHeight:.24}),
  ];
  const parts = [
    optics('Built-in Gigabit Ethernet · Bay 0',count,'SFP','Gi0/0/0–Gi0/0/'+(count-1),'Trace these fixed optical or compatible copper SFP ports independently of the optional Shared Port Adapters.',{x:-.53,y:.48,span:.35}),
    ...spa,
    ...serialAndManagement({managementX:-.28,consoleX:-.44,auxX:-.60,usbX:-.79,usbCount:later ? 2 : 1,y:-.58}),
    twinPower(),
  ];
  if (!fixed && !later) parts.push(bay('Embedded services processor · F0','Front ESP slot · F0',
    'The field-replaceable ESP forwards traffic and applies packet services. Compare its installed type against the chassis-supported forwarding rate.',
    {x:-.56,y:-.05,span:.32,moduleHeight:.18}));
  const purpose = later ? 'Connect a WAN site with six built-in SFP ports and three SPA positions. The route processor, forwarding processor, and SIP are integrated.'
    : fixed ? 'Use a fixed 2 RU WAN router with four built-in Gigabit Ethernet SFP ports, a single SPA bay, and integrated control and forwarding.'
    : 'Use a 2 RU WAN router with four built-in Gigabit Ethernet SFP ports, an integrated route processor and SIP, and a separate forwarding processor in F0.';
  const dimensions = later ? {rackUnits:2,widthInches:17.2,heightInches:3.5,depthInches:18.15}
    : {rackUnits:2,widthInches:17.25,heightInches:3.47};
  return model(pid,purpose,classicGuide+'1002'+version+'.html',dimensions,parts);
}

function interfaceSlots(name,slots,note,y,rowSpacing,moduleHeight) {
  return bay(name,slots + ' × front interface module slots',note,
    {count:slots,rows:slots,x:0,y,span:.94,rowSpacing,moduleHeight});
}

const sipNote = 'Each supported SPA Interface Processor can carry four half-height SPAs. Trace a service port to the installed SPA and its host SIP slot.';
const modularXNote = 'Use supported SIP40s with SPAs, fixed Ethernet line cards, or MIP100 cards with EPAs. The chassis slot and processor combination determines available capacity.';

function modular1004() {
  return model('ASR1004','Aggregate WAN circuits with two interface-card slots and one replaceable route and forwarding processor each.',
    classicGuide+'1004.html',{rackUnits:4,widthInches:17.2,heightInches:7,depthInches:18.15},[
      interfaceSlots('Interface module slots',2,sipNote,.54,.232,.19),
      forwardingProcessor(0,-.32,false,.19),
      routeProcessor(0,-.87,false,.19),
      twinPower(),
    ]);
}

function modular1006() {
  return model('ASR1006','Aggregate WAN circuits through three interface-card slots. Two RP and two ESP positions allow hardware redundancy on supported builds.',
    classicGuide+'1006.html',{rackUnits:6,widthInches:17.2,heightInches:10.5,depthInches:18.15},[
      interfaceSlots('Interface module slots',3,sipNote,.67,.128,.107),
      forwardingProcessor(1,-.025,true,.11),
      forwardingProcessor(0,-.34,true,.11),
      routeProcessor(1,-.66,true,.11),
      routeProcessor(0,-.94,true,.11),
      twinPower(),
    ]);
}

function modularX(pid,large) {
  const positions = large ? {upper:.99,upperRp:.71,interfaces:.117,lower:-.40,lowerRp:-.64}
    : {upper:.98,upperRp:.68,interfaces:.13,lower:-.39,lowerRp:-.65};
  return model(pid,'Aggregate WAN circuits in a ' + (large ? '9 RU' : '6 RU') + ' chassis with ' + (large ? 'three' : 'two') + ' line-card slots and separate redundant route and forwarding processor positions.',
    guideModularX,{rackUnits:large ? 9 : 6,widthInches:17.2,heightInches:large ? 15.72 : 10.47,depthInches:18.15},[
      interfaceSlots('Interface module slots',large ? 3 : 2,modularXNote,positions.interfaces,large ? .099 : .18,.112),
      forwardingProcessor(1,positions.upper,true,.093),
      routeProcessor(1,positions.upperRp,true,.094),
      forwardingProcessor(0,positions.lower,true,.091),
      routeProcessor(0,positions.lowerRp,true,.091),
      power('Front power shelf',6,'front',-.11,-1.02,.76,.14,'Identify P0–P5 along the base of the chassis. The installed number of matching AC or DC units and the expected load determine power redundancy.'),
      part('External alarm connector','Front DB-25 · building alarm interface','Check the external monitoring path independently of the installed route processor and packet forwarding roles.','DB-25','alarm',{x:.82,y:-.98,span:.095}),
      fanModules(large ? 3 : 2,0,0,.91,.21,large ? 3 : 2),
    ]);
}

function modular1013() {
  return model('ASR1013','Aggregate WAN circuits through six interface-card slots in a chassis split into two power zones. Two RP and two ESP positions support redundant builds.',
    classicGuide+'1013.html',{rackUnits:13,widthInches:17.2,heightInches:22.8,depthInches:18.15},[
      interfaceSlots('Interface module slots · zone 1',3,'The upper zone contains interface slots 3–5. Verify ASR1013 slot restrictions. For example, the documented MIP100 positions are slots 2 and 3.',.77,.091,.079),
      routeProcessor(1,.31,true,.079),
      forwardingProcessor(1,.083,true,.079),
      forwardingProcessor(0,-.143,true,.079),
      routeProcessor(0,-.370,true,.079),
      interfaceSlots('Interface module slots · zone 0',3,'The lower zone contains slots 0–2. Locate a circuit through its assigned SIP and SPA or MIP and EPA combination.',-.82,.091,.079),
      power('Power supply bays · zone 1',2,'rear',0,.48,.89,.145,'PS1-A and PS1-B feed the upper zone. Verify that this zone remains powered independently of zone 0.',2),
      power('Power supply bays · zone 0',2,'rear',0,-.53,.89,.145,'PS0-A and PS0-B feed the lower zone. Each zone needs a supplying unit, and a separate pair is available for redundancy.',2),
    ]);
}

const fullWidthModule = {widthInches:17,mounting:'ASR 1000 removable module'};

export const asr1000HardwareModels = [
  legacy1001(),
  fixed1001x(),
  hxRouter('ASR1001-HX',false),
  legacy1002('ASR1002',''),
  legacy1002('ASR1002-F','f'),
  legacy1002('ASR1002-X','x'),
  hxRouter('ASR1002-HX',true),
  modular1004(),
  modular1006(),
  modularX('ASR1006-X',false),
  modularX('ASR1009-X',true),
  modular1013(),
  moduleExhibit('ASR1000-RP3','Run IOS XE routing, chassis control, and management on a supported ASR 1000 modular chassis. A matched redundant pair can provide active and standby control planes.',
    guideRp3,fullWidthModule,[
      ...serialAndManagement({managementX:.12,consoleX:.40,auxX:.54,usbX:-.67,miniX:.26}),
      part('BITS interface','Building Integrated Timing Supply','Match the timing reference to the installation and software support. Use the ports labeled MGMT and CON for management and the local CLI.','RJ-45','timing',{x:-.025,span:.062}),
    ],managementPath),
  moduleExhibit('ASR1000-ESP200-X','Forward packets and apply service policy using the QuantumFlow Processor. The ESP connects to data modules across the backplane.',
    classicGuide+'esp.html',fullWidthModule,[
      part('Forwarding processor indicators','Front status LEDs','Read the active or standby state through the status indicators and IOS XE. Network transceivers connect to interface cards elsewhere in the chassis.','Status LED','indicator',{count:4,x:-.39,span:.14}),
      part('Chassis backplane connection','Rear internal connection','The installed ESP exchanges traffic and forwarding state through the chassis backplane. Inspect the interface-card side for external cabling.','Backplane','expansion',{side:'rear',x:0,span:.90,moduleHeight:.32}),
    ]),
  moduleExhibit('ASR1000-SIP40','Use a 40 Gb/s SPA Interface Processor to attach up to four supported half-height shared port adapters on a modular ASR 1000.',
    classicGuide+'sips.html',fullWidthModule,[
      bay('SPA subslots','4 × half-height positions','The chassis slot, SIP subslot, and port number identify the interface. Fit the approved adapter before selecting the line interface.',{count:4,rows:2,x:0,span:.84,moduleHeight:.25,rowSpacing:.30}),
    ]),
  moduleExhibit('ASR1000-MIP100','Use a modular Ethernet interface processor with two EPA positions and a 100 Gb/s connection to the router backplane.',
    guideInterfaceCards,fullWidthModule,[
      bay('EPA subslots','2 × vertically aligned Ethernet Port Adapter positions','Match the EPA, line rate, and software to the target chassis slot. Consider the backplane rate when populating both EPA positions.',{count:2,rows:2,x:0,span:.82,moduleHeight:.26,rowSpacing:.31}),
    ]),
  moduleExhibit('EPA-QSFP-1X100GE','Present one 100 GbE circuit on a supported ASR 1000 EPA bay, either in an ASR1002-HX or on a supported MIP100.',
    guideInterfaceCards,{widthInches:8.5,mounting:'ASR 1000 Ethernet Port Adapter'},[
      optics('100 Gigabit Ethernet',1,'QSFP28','100 GbE','Match the supported 100 GbE transceiver, fiber, and far-end interface. Verify both operational link state and the routed service through the circuit.',{x:0,span:.22}),
    ]),
];
