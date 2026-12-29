const guides = {
  chassis6500:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst6500/hardware/Chassis_Installation/Cat6500/6500_ins/01over.html',
  supervisors:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst6500/hardware/Module_Installation/Sup_Eng_Guide/supe_gd/02superv.html',
  ethernet6500:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst6500/hardware/Module_Installation/Mod_Install_Guide/6500-emig/02ethern.html',
  chassis6807:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst6807xl/hardware/installation/guide/b_c6807xl_hig/b_c6807xl_hig_chapter_01010.html',
  chassis6840:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst6840-x/hardware/installation/guide/b_c6840x_hig/b_c6880-X_hig_chapter_01.html',
  chassis6880:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst6880_x/hardware/installation/guide/b_c6880-X_hig/b_c6880-X_hig_chapter_01.html',
  instantAccess:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst6800ia/hardware/installation/guide/b_c6800ia_hig/b_c6800ia_hig_chapter_0101.html',
};

const chassisPath = ['Campus access or peer switch','Ingress supervisor or line-card port','Catalyst internal forwarding','Egress line card','Campus service'];
const cardPath = ['Campus endpoint or network peer','Line-card connector','Line-card forwarding ASIC','Catalyst chassis fabric'];
const supervisorPath = ['Local terminal or operations network','Supervisor service connector','IOS control plane','Installed line cards'];
const instantAccessPath = ['Desk endpoint','Instant Access host port','Fabric Ethernet uplink','Catalyst parent switch','Campus service'];

function part(label, detail, note, connector, placement={}) {
  return {
    detail:[label,detail,note],
    bank:{side:'front',count:1,x:0,role:'expansion',connector,markerScale:.60,...placement},
  };
}

function model(parentId, pid, purpose, source, faceplate, parts, path=chassisPath) {
  return {
    parentId,
    product:{id:pid.toLowerCase(),name:'Cisco '+pid,purpose,source},
    path,
    interfaces:parts.map(({detail})=>detail),
    panel:{faceplate:{...faceplate,banks:parts.map(({bank})=>bank)}},
  };
}

function dimensions(rackUnits,heightInches,widthInches,depthInches) {
  return {rackUnits,heightInches,widthInches,depthInches};
}

function lineBays(label, detail, count, placement, note='Trace the cable to the installed Ethernet card. Check the slot, supervisor, and card combination before changing the configured port.') {
  return part(label,detail,note,'Line-card bay',{count,...placement});
}

function supervisorBays(detail, placement, note='Install the supported supervisor model in its assigned slot. Identify the active and standby supervisors, their service ports, and any configured data uplinks.') {
  return part('Supervisor positions',detail,note,'Supervisor bay',{count:2,...placement});
}

function fans(detail, count, placement, note) {
  return part(count===1?'Fan tray':'Fan trays',detail,note,'Fan module',{count,...placement});
}

function supplies(detail, count, placement, note='Check the installed power supply type and feed arrangement. Calculate available capacity for both the equipment and configured redundancy mode.') {
  return part('Power supply bays',detail,note,'Power supply bay',{count,role:'power',...placement});
}

function port(label, detail, note, connector, role, placement) {
  return part(label,detail,note,connector,{role,...placement});
}

function small6500(pid) {
  const fourSlots = pid==='WS-C6504-E';
  const enhanced = pid.endsWith('-E');
  const front = fourSlots ? {x:.10,y:0,span:.80,rowSpacing:.204,moduleHeight:.153}
    : {x:.12,y:-.26,span:.78,rowSpacing:.217,moduleHeight:.164};
  const positions = fourSlots ? 'Slots 1 and 2 · above the two line-card positions'
    : 'Slots 1 and 2 · top and middle';
  const supported = enhanced
    ? 'Verify the supported supervisor before reuse. A compatible supervisor in standby can still forward on its configured uplinks.'
    : 'The original 6503 supports Supervisor Engine 1 or 2. Its supervisor is required in slot 1 and a standby uses slot 2.';
  const parts = [
    supervisorBays(positions,{...front,rows:2,y:fourSlots?.52:.02},supported),
    lineBays('Lower line-card positions',fourSlots?'Slots 3 and 4 · horizontal':'Slot 3 · horizontal',
      fourSlots?2:1,{...front,rows:fourSlots?2:1,y:fourSlots?-.52:-.80}),
    fans('One front-service tray at the left edge',1,{x:-.91,y:fourSlots?0:-.26,span:.087,moduleHeight:fourSlots?.91:.61},
      'Keep the right-side intake and left-side exhaust paths clear.'),
    supplies('Two stacked rear bays',2,{side:'rear',rows:2,rowSpacing:.40,span:.86,moduleHeight:.35},
      fourSlots
        ? 'Power enters at the rear supply modules. Check the supply type and feed for each installed module.'
        : 'The rear supplies mate inside the chassis. Connect the site feed to its associated power entry module at the front.'),
  ];
  if (!fourSlots) parts.push(part('Power entry modules','PEM 1 and PEM 2 · front','The front power entry module connects the site feed to its associated rear supply. Verify the installed AC or DC module.', 'Power entry module',{role:'power',count:2,y:.94,span:.89,moduleHeight:.20}));
  return model('c6500',pid,
    fourSlots?'Inspect a four-slot 6504-E chassis with horizontal front modules and rear power supplies.'
      : enhanced?'Inspect a compact enhanced 6503 chassis with front power entry and rear supplies.'
        :'Compare the original three-slot 6503 chassis and its Supervisor Engine 1 or 2 positions.',
    guides.chassis6500,fourSlots?dimensions(5,8.75,17.5,21.75):dimensions(4,7,17.37,21.75),parts);
}

function horizontal6500(pid, slots, rackUnits, height, width) {
  const enhanced = pid.endsWith('-E');
  const firstSupervisor = slots===13 ? 7 : 5;
  const lineWidth = slots===13 && enhanced ? .88 : .81;
  const centerX = slots===13 && enhanced ? 0 : .10;
  const cardSpace = slots===13 ? .70 : .59;
  const pitch = cardSpace/slots;
  const top = .472;
  const bay = (slot,count)=>({
    x:centerX,y:(top-((slot-1)+count/2)*pitch)/.39,
    span:lineWidth,rows:count,rowSpacing:pitch,moduleHeight:pitch*.83,
  });
  const parts = [
    lineBays('Upper line-card positions','Slots 1–'+(firstSupervisor-1)+' · horizontal',firstSupervisor-1,bay(1,firstSupervisor-1),
      slots===13 && !enhanced
        ? 'The original 6513 provides one fabric channel in slots 1–8 and two in slots 9–13. Check that the card is supported in this slot.'
        : 'Use the installed line-card face for its port numbers. Slot support depends on the chassis, line card, and supervisor.'),
    supervisorBays('Slots '+firstSupervisor+' and '+(firstSupervisor+1)+' · shown with Supervisor Engine 720 class placement',
      bay(firstSupervisor,2),slots===13
        ? 'The Supervisor Engine 720 and supported later generations use slots 7 and 8. Confirm the exact generation and forwarding card installed.'
        : 'Supervisor Engine 720 and supported later models use slots 5 and 6. The older Supervisor Engine 2 uses slots 1 and 2 where supported.'),
  ];
  if (slots>firstSupervisor+1) {
    parts.push(lineBays('Lower line-card positions','Slots '+(firstSupervisor+2)+'–'+slots+' · horizontal',slots-firstSupervisor-1,bay(firstSupervisor+2,slots-firstSupervisor-1)));
  }
  const rearFan = slots===13 && enhanced;
  parts.push(
    fans(rearFan?'One rear-service tray beside the module cage':'One front-service tray beside the module cage',1,
      {side:rearFan?'rear':'front',x:rearFan?.90:-.91,y:(top-cardSpace/2)/.39,span:.095,moduleHeight:cardSpace*.95},
      'The chassis draws air in through the right side and exhausts to the left. Check the fan generation for the installed supervisor.'),
    supplies('Two lower-front bays',2,{y:slots===13?-.91:-.86,span:.91,moduleHeight:slots===13?.23:.266}),
  );
  return model('c6500',pid,'Inventory the supervisor and Ethernet modules in this '+slots+'-slot '+(enhanced?'enhanced ':'')+'horizontal Catalyst 6500 chassis.',
    guides.chassis6500,dimensions(rackUnits,height,width,slots===13?18.1:18.2),parts);
}

function vertical6509(pid, original) {
  const isEnhanced = pid==='WS-C6509-V-E';
  return model('c6500',pid,
    'Identify the vertical Catalyst 6509 module layout and front-to-back cooling. The card numbers run from right to left.',
    guides.chassis6500,dimensions(original?20:21,original?33.3:36.65,17.2,original?18.1:isEnhanced?20.7:20.32),[
      fans(original?'One upper-front assembly':'Two upper-front fan trays',original?1:2,
        {y:1.01,span:.89,moduleHeight:.14},'Cooling air enters from the front and exits through the rear.'),
      lineBays('Right line-card bank','Slots 1–4 · vertical · numbered from the right',4,{x:.54,y:.19,span:.40,moduleHeight:.57}),
      supervisorBays('Slots 5 and 6 · shown with Supervisor Engine 720 class placement',
        {x:-.10,y:.19,span:.20,moduleHeight:.57},original
          ? 'The original 6509-NEB supports earlier supervisors and Supervisor Engine 720 variants subject to its fan and power configuration.'
          : 'Verify the installed supervisor generation and chassis power and fan configuration before treating the second bay as standby.'),
      lineBays('Left line-card bank','Slots 7–9 · vertical',3,{x:-.64,y:.19,span:.30,moduleHeight:.57}),
      supplies('Two lower-front power supply bays',2,{y:-.88,span:.90,moduleHeight:.25}),
    ]);
}

function catalyst6807() {
  const cage = {x:-.08,span:.75,rowSpacing:.089,moduleHeight:.076};
  return model('c6800','C6807-XL','Identify the two supervisor positions and five line-card positions of the modular Catalyst 6807-XL, then trace its separately accessible input and power modules.',
    guides.chassis6807,dimensions(10,17.5,17.36,18.1),[
      lineBays('Upper line-card positions','Slots 1 and 2 · horizontal',2,{...cage,y:1.00,rows:2}),
      supervisorBays('Slots 3 and 4 · Supervisor Engine 2T or 6T',{...cage,y:.545,rows:2},
        'Install a matching pair for supervisor redundancy. Check the card and software compatibility table when reusing an unoccupied supervisor slot.'),
      lineBays('Lower line-card positions','Slots 5–7 · horizontal',3,{...cage,y:-.03,rows:3}),
      fans('One front-service tray to the right of the slots',1,{x:.88,y:.445,span:.10,moduleHeight:.61},
        'This tray draws module cooling air from right to left. The power supplies use a separate front-to-back cooling path.'),
      part('Power entry modules','AC1–AC4 · front input connections','Trace each feed to its power entry module and the corresponding power supply position.','Power entry module',
        {role:'power',count:4,x:.10,y:-.51,span:.76,moduleHeight:.080}),
      supplies('Four front-service modules · PSM 1–4',4,{x:.10,y:-.83,span:.76,moduleHeight:.16}),
      part('Power supply converter positions','PSC1 and PSC2 · front','The converters feed chassis housekeeping and fan functions from the power subsystem. Confirm their status separately from the AC input modules.',
        'Power supply converter bay',{count:2,x:-.86,y:-.83,rows:2,rowSpacing:.072,span:.112,moduleHeight:.060}),
      part('Rear service cover','Internal clock and VTT-E positions','The clock and voltage termination enhanced (VTT-E) modules are inside this rear cover. Inspect chassis inventory and the hardware guide to identify their positions.',
        'Service cover',{side:'rear',y:.20,span:.81,moduleHeight:.58}),
    ]);
}

function multiratePort(label,count,placement,note) {
  return port(label,count+' × SFP/SFP+ · 100 Mb/s, 1 or 10 GbE',note,'SFP+','data',{count,rows:2,...placement});
}

const managementNote = 'Use the dedicated operations connection to check management reachability independently of the forwarding ports.';
const consoleNote = 'Use a local serial terminal to inspect initialization or recover access to the switch.';
const storageNote = 'Use supported removable flash media for configuration or software maintenance.';

function fixedManagement(x,y,hasFiber=false) {
  const offsets = hasFiber ? [-.21,-.10,.01,.12,.23] : [-.15,-.05,.05,.15];
  const at = index=>({x:x+offsets[index],y,span:.043});
  return [
    port('Serial console','RJ-45 · local console',consoleNote,'RJ-45','console',at(0)),
    port('USB console','USB Mini-B · local console',consoleNote,'Mini-USB','console',at(1)),
    port('USB storage','USB Type A · removable media',storageNote,'USB Type A','storage',at(2)),
    port('Copper management','RJ-45 · out-of-band management',managementNote,'RJ-45','management',at(3)),
    ...(hasFiber?[port('Optical management','SFP · out-of-band management',managementNote,'SFP','management',at(4))]:[]),
  ];
}

function catalyst6880(standardTables) {
  const pid = standardTables?'C6880-X-LE':'C6880-X';
  return model('c6800',pid,
    'Compare slot 5’s fixed optical ports with four optional expansion slots. This model supplies '+(standardTables?'standard':'larger')+' forwarding, policy, and flow tables.',
    guides.chassis6880,dimensions(5,8.75,17.35,23),[
      part('Optional port-card slots','Four half-width bays · slots 1–4',
        'Inspect the port card family and table scale before adding capacity. Each compatible card adds 16 multi-rate optical ports. Covers occupy the unpopulated bays.',
        'Half-width port-card bay',{count:4,rows:2,rowSpacing:.21,x:.11,y:.53,span:.83,moduleHeight:.18}),
      multiratePort('Fixed optical Ethernet ports',16,{x:-.45,y:-.24,span:.43,rowSpacing:.14},
        'These ports are assigned to fixed slot 5. Match optics and the configured link role, including a Virtual Switch Link or Instant Access uplink where deployed.'),
      ...fixedManagement(.38,-.25),
      supplies('Two lower-front AC or DC power supply slots',2,{y:-.88,span:.86,moduleHeight:.23}),
      fans('Front-service fan tray',1,{x:-.91,y:.45,span:.077,moduleHeight:.48},
        'The removable fan tray serves the chassis independent of the power supply assemblies.'),
    ]);
}

function catalyst6840(pid, count, forty) {
  return model('c6800',pid,'Inspect '+count+' fixed optical ports'+(forty?' and two native 40 GbE uplinks':'')+' on this 2 RU Catalyst 6840-X series campus aggregation switch.',
    guides.chassis6840,dimensions(2,3.47,17.35,21.8),[
      multiratePort('Fixed optical Ethernet ports',count,{x:-.28,y:.47,span:.65,rowSpacing:.22},
        'Use supported SFP and SFP+ transceivers for the negotiated speed. Check the port grouping and documented breakout mapping before repurposing an uplink.'),
      ...fixedManagement(-.35,-.63,true),
      ...(forty?[port('Native 40 GbE uplinks','2 × QSFP+ · 40 GbE',
        'Use a qualified QSFP+ optic or breakout cable. Each cage can provide four 10 GbE lanes in the supported breakout mode.',
        'QSFP+','data',{count:2,x:.23,y:-.61,span:.15})]:[]),
      supplies('Two front AC or DC power supply slots',2,{x:.72,rows:2,rowSpacing:.44,span:.235,moduleHeight:.38},
        pid==='C6840-X-LE-40G'
          ? 'This 40-port model requires the supported 1100 W supplies. Verify the configured power redundancy and independent feeds.'
          : 'Verify the particular chassis, power supply type, and independent feed arrangement before powering up.'),
      fans('One rear removable fan assembly',1,{side:'rear',span:.85,moduleHeight:.65},
        'The chassis draws air from the front and exhausts it through the rear fan assembly.'),
    ]);
}

function catalyst6800ia(pid, poe, removablePower, depth) {
  const parts = [
    port('Host-facing ports','48 × RJ-45 · 10/100/1000 Ethernet'+(poe?' and PoE+':''),
      poe?'Connect compatible endpoints on the parent-managed host ports. The switch has a 740 W PoE budget.'
        :'Connect independently powered endpoints. The parent switch controls their configuration and forwarding.',
      'RJ-45','data',{count:48,rows:2,span:.66,rowSpacing:.39}),
    port('Parent fabric uplinks','2 × SFP+ · 1/10 GbE',
      'Connect to a supported Catalyst Instant Access parent. Verify association with the parent and the logical host interface before changing a VLAN.',
      'SFP+','data',{count:2,rows:2,rowSpacing:.37,x:.82,span:.09}),
    port('Serial console','RJ-45 · local service',consoleNote,'RJ-45','console',{x:-.92,y:-.35,span:.062}),
    port('USB console','USB Mini-B · local service',consoleNote,'Mini-USB','console',{x:-.92,y:.42,span:.060}),
    port('Ethernet management','RJ-45 · 10/100 management',managementNote,'RJ-45','management',{x:-.80,y:-.35,span:.06}),
    port('FlexStack-Plus ports','Two rear stack connections',
      'Use these ports to connect other supported Instant Access stack members. Use the front SFP+ links for the connection to a parent.',
      'FlexStack-Plus','expansion',{side:'rear',count:2,x:-.77,span:.18,moduleHeight:.43}),
  ];
  if (removablePower) {
    parts.push(supplies('Rear PWR-C2-1025WAC · second bay optional',2,{side:'rear',x:.28,span:.61,moduleHeight:.72}));
  } else {
    parts.push(
      fans('Rear fan exhaust',1,{side:'rear',x:-.29,span:.20,moduleHeight:.67},'Leave the fixed power and cooling exhaust area unobstructed.'),
      port('External redundant power input','RPS 2300 connector','Use the supported RPS connector and a separate feed for the redundant system.',
        'RPS 2300','power',{side:'rear',x:.33,span:.18,moduleHeight:.52}),
      port('AC input','Rear IEC inlet for the fixed supply','Trace this input to the switch’s own AC feed.',
        'IEC C14','power',{side:'rear',x:.82,span:.11}),
    );
  }
  return model('c6800',pid,'Extend 48 '+(poe?'powered':'data')+' access interfaces from a supported Catalyst Instant Access parent.',
    guides.instantAccess,dimensions(1,1.75,17.5,depth),parts,instantAccessPath);
}

function internalConnector() {
  return part('Internal chassis connector','Backplane or midplane interface','This connection mates with the chassis to carry data and control signals inside the switch.',
    'Chassis connector',{side:'rear',span:.77,moduleHeight:.64});
}

function card(pid, purpose, source, size, parts, path=cardPath) {
  return model('c6500-modules',pid,purpose,source,{mounting:'Chassis module',...size},[...parts,internalConnector()],path);
}

function moduleSize(heightInches,widthInches,depthInches) {
  return {heightInches,widthInches,depthInches};
}

function flash() {
  return port('Flash storage','DISK 0 slot · removable storage',storageNote,'Flash card','storage',{x:-.68,span:.19});
}

function supervisor72010g(xl) {
  const pid = xl?'VS-S720-10G-3CXL':'VS-S720-10G-3C';
  return card(pid,'Locate the two native X2 uplinks of Supervisor Engine 720-10GE. The '+(xl?'PFC3CXL':'PFC3C')+' model uses its matching forwarding daughter card.',
    guides.supervisors,moduleSize(1.6,15.3,16.3),[
      flash(),
      port('Gigabit optical uplinks','Ports 1–2 · 2 × SFP · Gigabit Ethernet','Use the Gigabit Ethernet SFP cages for the appropriate configured data uplink.',
        'SFP','data',{count:2,x:-.39,span:.16}),
      port('Gigabit copper uplink','Port 3 · RJ-45 · 10/100/1000 Ethernet','This jack serves the third data uplink. Keep the serial terminal on the console jack.',
        'RJ-45','data',{x:-.16,span:.060}),
      port('Local serial console','RJ-45 · RS-232',consoleNote,'RJ-45','console',{x:.03,span:.065}),
      port('10 GbE uplinks','Ports 4–5 · 2 × X2 · 10 GbE',
        'Fit a supported X2 optic or approved OneX converter for SFP+. Use the configured ports for a data uplink or Virtual Switch Link.',
        'X2','data',{count:2,x:.48,span:.39}),
    ],supervisorPath);
}

function supervisor2t(xl) {
  const pid = xl?'VS-S2T-10G-XL':'VS-S2T-10G';
  return card(pid,'Compare the separate out-of-band port with the five data uplinks on Supervisor Engine 2T. This variant uses '+(xl?'PFC4XL':'PFC4')+' forwarding hardware.',
    guides.supervisors,moduleSize(1.73,14.4,16),[
      flash(),
      port('Gigabit optical uplinks','Ports 1–3 · 3 × SFP · Gigabit Ethernet','Use the native Gigabit Ethernet SFP cages for the configured network data links.',
        'SFP','data',{count:3,x:-.36,span:.20}),
      port('Out-of-band management','RJ-45 · 10/100/1000 management Ethernet',managementNote,'RJ-45','management',{x:-.08,span:.063}),
      port('Local serial console','RJ-45 · RS-232',consoleNote,'RJ-45','console',{x:.08,span:.063}),
      port('10 GbE uplinks','Ports 4–5 · 2 × X2 · 10 GbE','Use matching optics where configured for network traffic or a Virtual Switch Link.',
        'X2','data',{count:2,x:.47,span:.33}),
      port('USB console','USB Mini-B · local console',consoleNote,'Mini-USB','console',{x:.91,span:.051}),
    ],supervisorPath);
}

function supervisor6t(xl) {
  const pid = xl?'C6800-SUP6T-XL':'C6800-SUP6T';
  return card(pid,'Inspect the multi-rate data uplinks and alternate management media on Supervisor Engine 6T with '+(xl?'PFC4XL':'PFC4')+' forwarding hardware.',
    guides.supervisors,moduleSize(1.73,14.1,16),[
      port('Copper management','RJ-45 · out-of-band Ethernet',managementNote,'RJ-45','management',{x:-.74,span:.063}),
      port('Local serial console','RJ-45 · RS-232',consoleNote,'RJ-45','console',{x:-.57,span:.063}),
      port('Optical management','SFP · out-of-band Ethernet',managementNote,'SFP','management',{x:-.40,span:.065}),
      port('Multi-rate Ethernet uplinks','8 × SFP+ · 1/10 GbE',
        'Follow the supervisor port mapping before planning supported breakout and combined port modes.',
        'SFP+','data',{count:8,rows:2,rowSpacing:.40,x:-.05,span:.23}),
      port('40 GbE uplinks','2 × QSFP+ · 40 GbE',
        'Use the supported QSFP+ or approved 4 × 10 GbE breakout mode. Verify the documented lane mapping.',
        'QSFP+','data',{count:2,x:.45,span:.20}),
      port('USB console','USB Mini-B · local console',consoleNote,'Mini-USB','console',{x:.77,span:.043}),
      port('USB storage','USB Type A · removable media',storageNote,'USB Type A','storage',{x:.90,span:.049}),
    ],supervisorPath);
}

function copperLineCard(pid, purpose, note) {
  const banks = Array.from({length:4},(_,index)=>{
    const first = index*12+1;
    return port('Copper group '+(index+1)+' · ports '+first+'–'+(first+11),
      '12 × RJ-45 · 10/100/1000 Ethernet',note,'RJ-45','data',
      {count:12,rows:2,rowSpacing:.38,x:-.58+index*.435,span:.19});
  });
  return card(pid,purpose,guides.ethernet6500,moduleSize(1.2,14.4,16),banks);
}

const copperCards = [
  copperLineCard('WS-X6748-GE-TX','Trace the 48 data-only copper interfaces into the module’s two fabric channels.',
    'The card has four 12-port groups. Ports 1–24 use fabric channel 2 and ports 25–48 use fabric channel 1. Use separate power for endpoints.'),
  copperLineCard('WS-X6848-TX-2T','Connect 48 copper Ethernet ports on a supported 6500-E or 6807-XL system with a compatible supervisor.',
    'The DFC4-equipped copper card uses data-only ports in four 12-port groups across two fabric channels. Verify the supervisor and software combination.'),
];

const opticalCards = [
  card('WS-X6748-SFP','Connect 48 Gigabit Ethernet SFP ports on a fabric-enabled Catalyst 6500 card.',
    guides.ethernet6500,moduleSize(1.2,14.4,16),[
      port('Optical bank 1 · ports 1–24','24 × SFP · Gigabit Ethernet','Check the supported optics and the module’s fabric-channel placement in the chassis.',
        'SFP','data',{count:24,rows:2,rowSpacing:.39,x:-.34,span:.36}),
      port('Optical bank 2 · ports 25–48','24 × SFP · Gigabit Ethernet','The second bank connects through the other fabric channel. Match optic speed and medium for each installed link.',
        'SFP','data',{count:24,rows:2,rowSpacing:.39,x:.46,span:.36}),
    ]),
  card('WS-X6704-10GE','Distinguish this line card’s native XENPAK cages from the X2 ports on Supervisor Engine 720-10GE.',
    guides.ethernet6500,moduleSize(1.2,14.4,16),[
      port('10 GbE Ethernet optics bays','4 × XENPAK · 10 GbE','Select a supported XENPAK module for each configured network connection.',
        'XENPAK','data',{count:4,x:.07,span:.77}),
    ]),
  card('WS-X6904-40G-2T','Use four native CFP bays for 40 GbE links or compatible 10 GbE fanout on supported Catalyst systems.',
    guides.ethernet6500,moduleSize(1.73,14.4,16),[
      port('40 GbE Ethernet optics bays','4 × CFP · 40 GbE',
        'Each bay accepts one supported native CFP transceiver or an approved FourX module for four SFP+ connections.',
        'CFP','data',{count:4,x:.06,span:.77}),
    ]),
  card('C6800-8P40G','Provide eight 40 GbE fiber links with the DFC4-E card on a Catalyst 6807-XL with Supervisor Engine 2T or 6T.',
    'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-6800-series-switches/datasheet-c78-739155.html',moduleSize(1.73,15.4,16.4),[
      port('40 GbE Ethernet optics bays','8 × QSFP+ · 40 GbE','Check qualified optics, supported breakout options, and per-slot bandwidth before allocating ports.',
        'QSFP+','data',{count:8,x:.06,span:.77}),
    ]),
];

function catalyst6880PortCard(standardTables) {
  return card(standardTables?'C6880-X-LE-16P10G':'C6880-X-16P10G',
    'Add sixteen multi-rate ports and '+(standardTables?'standard':'larger')+' table capacity to a supported Catalyst 6880-X expansion bay.',
    guides.chassis6880,{widthInches:8,heightInches:1.75,mounting:'Half-width port card · schematic'},[
      multiratePort('Multi-rate optical interfaces',16,{span:.78,rowSpacing:.39},
        'Use supported transceivers. Check the expansion card model and system forwarding table limits before installing it in one of the four half-width bays.'),
    ]);
}

export const installedCatalystCoreModels = [
  small6500('WS-C6503'),small6500('WS-C6503-E'),small6500('WS-C6504-E'),
  horizontal6500('WS-C6506',6,12,20.1,17.2),horizontal6500('WS-C6506-E',6,12,19.2,17.5),
  horizontal6500('WS-C6509',9,15,25.3,17.2),horizontal6500('WS-C6509-E',9,15,24.5,17.5),
  vertical6509('WS-C6509-NEB',true),vertical6509('WS-C6509-NEB-A',false),vertical6509('WS-C6509-V-E',false),
  horizontal6500('WS-C6513',13,20,33.3,17.3),horizontal6500('WS-C6513-E',13,20,33.3,17.3),
  catalyst6807(),catalyst6880(false),catalyst6880(true),
  catalyst6840('C6816-X-LE',16,false),catalyst6840('C6824-X-LE-40G',24,true),
  catalyst6840('C6832-X-LE',32,false),catalyst6840('C6840-X-LE-40G',40,true),
  catalyst6800ia('C6800IA-48TD',false,false,11),catalyst6800ia('C6800IA-48FPD',true,false,14.50),
  catalyst6800ia('C6800IA-48FPDR',true,true,16.05),
  supervisor72010g(false),supervisor72010g(true),supervisor2t(false),supervisor2t(true),supervisor6t(false),supervisor6t(true),
  ...copperCards,...opticalCards,catalyst6880PortCard(false),catalyst6880PortCard(true),
];
