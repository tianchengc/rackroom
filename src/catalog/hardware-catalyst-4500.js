const classicGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst4500/hardware/installation/guide/78-14409-08/4500inst/01intro.html';
const eGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst4500/hardware/catalyst4500e/installation/guide/Eseries/01intro.html';
const fixedGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst4500x/installation/notes/OL_24795.html';
const lineCardGuide = 'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/catalyst-4500-series-line-cards/product_data_sheet0900aecd802109ea.html';
const supervisorGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst4500/hardware/configuration/notes/';

const campusPath = ['Endpoint or access switch','Ingress Ethernet connection','Campus switching and forwarding','Campus uplink','Upstream destination'];
const supervisorPath = ['Local console or management network','Active supervisor','Chassis forwarding and interface state','Installed line card or uplink'];
const lineCardPath = ['Endpoint or peer switch','Line-card port','Chassis backplane','Supervisor switching fabric','Destination interface'];

function part(name, medium, note, connector, placement) {
  return {
    detail:[name,medium,note],
    bank:{side:'front',count:1,x:0,role:'expansion',connector,...placement},
  };
}

function exhibit(parentId, pid, name, purpose, source, dimensions, parts, path=campusPath) {
  return {
    parentId,
    product:{id:pid.toLowerCase(),name,purpose,source},
    path,
    interfaces:parts.map(({detail})=>detail),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function ethernet(name,count,connector,rate,note,placement) {
  return part(name,count+' × '+connector+' · '+rate,note,connector,{role:'data',count,...placement});
}

function localPort(name,medium,note,connector,role,placement) {
  return part(name,medium,note,connector,{role,...placement});
}

const managementNote = 'Connect to the designated management network and verify reachability separately from production switching.';
const consoleNote = 'Use the local serial connection for setup and recovery or the assigned terminal-server lead.';
const supervisorNote = 'The supervisor runs the forwarding fabric and control plane. A dual-supervisor chassis uses a supported matching pair for redundancy.';
const lineCardNote = 'Use the matching chassis, supervisor, and software support table. Trace the port and check its power capability and effective backplane bandwidth before repatching.';
const chassisPowerNote = 'Account for both the chassis load and PoE demand. Check installed supply ratings, input feeds, and redundancy mode before connecting powered endpoints.';

function chassis(pid,slots,supervisorSlots,rackUnits,heightInches) {
  const isE = pid.endsWith('E');
  const isFlex = pid==='WS-C4510R';
  const rowSpacing = 1.40/heightInches;
  const stackBottom = -.45;
  const stackTop = stackBottom+slots*rowSpacing;
  const powerBottom = stackTop+.038;
  const parts = [];

  function bay(name,first,last,note,connector) {
    const count = last-first+1;
    const center = stackTop-(first-1+count/2)*rowSpacing;
    return part(name,count===1 ? 'Slot '+first : 'Slots '+first+'–'+last,
      note,connector,{count,rows:count,x:.09,y:center/.39,span:.84,rowSpacing,moduleHeight:rowSpacing*.88});
  }

  parts.push(part('Power supply bays','2 top front positions · AC or DC options',
    chassisPowerNote,'Power supply bay',{role:'power',count:2,y:(.47+powerBottom)/.78,span:.94,moduleHeight:.47-powerBottom}));
  parts.push(part('Fan tray','1 front-service tray · right-to-left chassis airflow',
    'The vertical assembly next to the slots cools the card cage. The power supply cooling path is front to back.',
    'Fan module',{x:-.911,y:(stackBottom+stackTop)/.78,span:.057,moduleHeight:slots*rowSpacing}));

  const [firstSupervisor,lastSupervisor] = supervisorSlots;
  if (firstSupervisor>1) parts.push(bay('Upper switching-module bays',1,firstSupervisor-1,lineCardNote,'Line-card bay'));
  parts.push(bay(firstSupervisor===lastSupervisor ? 'Supervisor slot' : 'Supervisor bays',
    firstSupervisor,lastSupervisor,supervisorNote,'Supervisor bay'));
  const lastRegularSlot = isFlex ? 9 : slots;
  parts.push(bay('Switching-module bays',lastSupervisor+1,lastRegularSlot,lineCardNote,'Line-card bay'));
  if (isFlex) {
    parts.push(bay('Flex slot',10,10,
      'With Supervisor Engine V, use only the supported two-port Gigabit Ethernet module or Access Gateway Module in this slot. Check the installed supervisor before selecting a module.',
      'Restricted line-card bay'));
  }

  return exhibit('c4500',pid,'Cisco Catalyst '+pid.slice(4),
    'Inspect a '+slots+'-slot '+(isE ? 'E-series' : 'classic')+' campus chassis with '+(firstSupervisor===lastSupervisor ? 'one dedicated supervisor slot.' : 'two dedicated supervisor positions.'),
    isE ? eGuide : classicGuide,{widthInches:17.31,depthInches:12.50,heightInches,rackUnits},parts);
}

const models4500 = [
  chassis('WS-C4503',3,[1,1],7,12.25),
  chassis('WS-C4506',6,[1,1],10,17.38),
  chassis('WS-C4507R',7,[1,2],11,19.19),
  chassis('WS-C4510R',10,[1,2],14,24.35),
  chassis('WS-C4503-E',3,[1,1],7,12.25),
  chassis('WS-C4506-E',6,[1,1],10,17.38),
  chassis('WS-C4507R-E',7,[3,4],11,19.19),
  chassis('WS-C4510R-E',10,[5,6],14,24.35),
  chassis('WS-C4507R+E',7,[3,4],11,19.19),
  chassis('WS-C4510R+E',10,[5,6],14,24.35),
];

const fixedUplinkNote = 'Use an approved SFP or SFP+ at both ends. A port can carry regular Ethernet or become part of a configured Virtual Switch Link.';
const moduleUplinkNote = 'Identify the removable module separately from the fixed ports. When used for a Virtual Switching System, confirm the role of the link in the running configuration.';

function fixedX(pid,fixedCount,includesModule,reverseAirflow=false) {
  const airflow = reverseAirflow ? 'Back-to-front' : 'Front-to-back';
  const hardwareColor = reverseAirflow ? 'blue' : 'burgundy';
  const firstBank = ethernet('Fixed optical ports 1–16',16,'SFP+','1/10 GbE',
    fixedUplinkNote,{rows:2,x:-.473,span:.255,rowSpacing:.37,markerScale:.65});
  const secondBank = ethernet('Fixed optical ports 17–32',16,'SFP+','1/10 GbE',
    fixedUplinkNote,{rows:2,x:.145,span:.255,rowSpacing:.37,markerScale:.65});
  const moduleBay = includesModule
    ? ethernet('C4KX-NM-8SFP+ uplink module',8,'SFP+','1/10 GbE',moduleUplinkNote,
      {rows:2,x:.716,span:.145,rowSpacing:.37,markerScale:.65})
    : part('Removable uplink module bay','Front position for C4KX-NM-8SFP+',
      'The base chassis ships without the eight-port network module. Keep the documented blank panel in place when the bay is empty.',
      'Uplink module blank',{x:.752,span:.255,moduleHeight:.80,markerScale:.63});

  return exhibit('c4500x',pid,'Cisco Catalyst 4500-X · '+pid,
    'Compare a '+fixedCount+'-port fixed optical aggregation switch'+(includesModule ? ' with the included eight-port network module.' : ' with an optional eight-port expansion module.'),
    fixedGuide,{rackUnits:1,widthInches:17.25,depthInches:21,heightInches:1.75},[
      localPort('Front chassis status','UID, system, supply, and fan indicators',
        'Correlate the member’s UID and status indicators with the rack inventory before selecting a chassis.',
        'Status LED','indicator',{x:-.950,y:-.60,count:5,span:.092,markerScale:.49}),
      localPort('Front USB','USB Type A and Type B',
        'The top Type A accepts supported storage. The installation guide marks the lower Type B as unsupported. Use the documented rear RJ-45 serial port for the console.',
        'USB Type A','storage',{x:-.827,y:-.05,count:2,rows:2,rowSpacing:.35,connectors:['USB Type A','USB Type B'],span:.046,markerScale:.51}),
      firstBank,
      ...(fixedCount===32 ? [secondBank] : []),
      moduleBay,
      localPort('Secure Digital slot','Rear SD flash',
        'An optional SD card can hold IOS software and switch configuration.',
        'SD card slot','storage',{side:'rear',x:-.946,y:.55,span:.058,markerScale:.43}),
      localPort('Serial console','Rear RJ-45 · RS-232',consoleNote,'RJ-45','console',
        {side:'rear',x:-.970,y:-.42,span:.04,markerScale:.43}),
      localPort('Out-of-band management','Rear RJ-45 · 10/100/1000 Ethernet',managementNote,'RJ-45','management',
        {side:'rear',x:-.880,y:-.42,span:.041,markerScale:.43}),
      part('Fan assemblies','5 individually replaceable fans · '+airflow+' airflow',
        'Match the '+hardwareColor+' airflow markings across all installed fans and supplies. Inspect a fan alarm without disturbing the service ports.',
        'Fan module',{side:'rear',count:5,x:-.224,span:.52,moduleHeight:.82,markerScale:.58}),
      part('Power supply bays','2 rear positions · 750 W AC or DC supply options',
        'The chassis can use one or two supported supplies. Match '+hardwareColor+' airflow components and fit a blank panel when one bay is empty.',
        'Power supply bay',{side:'rear',role:'power',count:2,x:.762,span:.276,moduleHeight:.87,markerScale:.62}),
    ]);
}

const models4500X = [
  fixedX('WS-C4500X-16SFP+',16,false),
  fixedX('WS-C4500X-F-16SFP+',16,false,true),
  fixedX('WS-C4500X-24X-ES',16,true),
  fixedX('WS-C4500X-32SFP+',32,false),
  fixedX('WS-C4500X-F-32SFP+',32,false,true),
  fixedX('WS-C4500X-40X-ES',32,true),
];

const boardDimensions = {
  heightInches:1.35,
  widthInches:15.0,
  depthInches:11.4,
  mounting:'Catalyst 4500 module bay · schematic',
};
const backplane = part('Chassis backplane connector','Internal chassis interface',
  'The chassis carries power, control, and switching traffic through this internal connector.',
  'Backplane edge connector',{side:'rear',span:.77,moduleHeight:.75,markerScale:.61});

function supervisor(pid,name,source,uplinks,purpose,{medium='SD',usb=2,positions={},usbNote}={}) {
  const parts = [
    localPort('Supervisor role and status','Module health and active-supervisor indications',
      'Identify the active and standby supervisors before touching the management or traffic interfaces.',
      'Status LED','indicator',{x:-.871,count:4,span:.15,markerScale:.46}),
    localPort('Serial console','RJ-45 · RS-232',consoleNote,'RJ-45','console',{x:positions.console??-.435,span:.075,markerScale:.51}),
    localPort('Ethernet management','Dedicated management RJ-45',
      pid==='WS-X4516-10GE'
        ? 'Check the installed software and ROMMON before relying on this management port for recovery.'
        : managementNote,
      'RJ-45','management',{x:positions.management??-.259,span:.074,markerScale:.51}),
    localPort('Removable flash',medium+' slot','Use supported removable flash for boot and file maintenance.',
      medium+' slot','storage',{x:positions.flash??-.069,span:.095,markerScale:.49}),
  ];
  if (usb) {
    parts.splice(1,0,localPort('USB service ports',usb===1?'USB Type A':'USB Type A and mini Type B',
      usbNote??'Check the module revision and software support for USB storage and service.',
      'USB Type A','storage',{x:positions.usb??-.611,count:usb,rows:usb,rowSpacing:.43,
        connectors:usb===1?['USB Type A']:['USB Type A','Mini-USB'],span:.063,markerScale:.48}));
  }
  return exhibit('c4500-modules',pid,'Cisco Catalyst 4500 '+name,purpose,source,
    boardDimensions,[...parts,...uplinks,backplane],supervisorPath);
}

const installedUplinkNote = 'Trace the uplink in the active configuration and verify the chassis and software mode. The forwarding path is distinct from the local console and management ports.';
const modelsSupervisors = [
  supervisor('WS-X4516-10GE','Supervisor Engine V-10GE',supervisorGuide+'78_16727.pdf',[
    ethernet('Gigabit Ethernet uplinks',4,'SFP','1 GbE',
      'The installed chassis and selected uplink mode control whether these ports and the 10 GbE uplinks operate simultaneously.',
      {x:.37,span:.26,rows:2,rowSpacing:.43,markerScale:.60}),
    ethernet('10 GbE uplinks',2,'X2','10 GbE',
      'Inspect the X2 transceiver type and active uplink mode. In the documented redundant arrangements, one X2 uplink is active per supervisor by default.',
      {x:.778,span:.15,markerScale:.57}),
  ],'Trace an early 4500 control plane with distinct SFP and X2 uplink banks.',{medium:'CompactFlash',usb:0}),
  supervisor('WS-X45-SUP6-E','Supervisor Engine 6-E',supervisorGuide+'78_18337.pdf',[
    ethernet('X2 uplink cages',2,'X2','10 GbE or supported TwinGig adapter',
      'An X2 cage accepts a matching 10 GbE transceiver or a supported TwinGig converter carrying two 1 GbE SFPs. Check the active uplink mode.',
      {x:.015,span:.24,markerScale:.63}),
  ],'Identify a 6-E supervisor and compare two fixed X2 cages with possible 1 GbE TwinGig operation.',{
    medium:'CompactFlash',usb:1,positions:{flash:-.482,usb:.435,console:.640,management:.837},
    usbNote:'The installation guide identifies this connector for future expansion. Use the local RJ-45 console or supported CompactFlash for the documented service checks.',
  }),
  supervisor('WS-X45-SUP7-E','Supervisor Engine 7-E',supervisorGuide+'OL_23144.pdf',[
    ethernet('Supervisor uplinks',4,'SFP+','1/10 GbE',installedUplinkNote,
      {x:.674,span:.24,rows:2,rowSpacing:.43,markerScale:.64}),
  ],'Use a 7-E supervisor to identify the management connections and supported uplinks. Check the line-card and chassis combination before commissioning an interface.',{
    positions:{flash:-.364,console:-.129,management:.044},
    usbNote:'The installation guide documents Type A for supported flash storage and marks the other USB interface unsupported.',
  }),
  supervisor('WS-X45-SUP8L-E','Supervisor Engine 8L-E',supervisorGuide+'b-sup8le-note.pdf',[
    ethernet('Supervisor uplinks',4,'SFP+','1/10 GbE',
      'The installation guide shows all four uplinks active for a standalone supervisor and ports 1–2 active in the documented redundant configuration.',
      {x:.674,span:.24,rows:2,rowSpacing:.43,markerScale:.64}),
  ],'Compare the 8L-E with the 8-E by its four optical uplinks and qualified chassis slots.'),
  supervisor('WS-X45-SUP8-E','Supervisor Engine 8-E',supervisorGuide+'OL_29676.html',[
    ethernet('Supervisor uplinks 1–4',4,'SFP+','1/10 GbE',
      'Check the active port groups for the installed software and redundancy mode.',
      {x:.433,span:.18,rows:2,rowSpacing:.43,markerScale:.63}),
    ethernet('Supervisor uplinks 5–8',4,'SFP+','1/10 GbE',
      'These additional cages are physically present. The installation guide shows them active in standalone supervisor mode and unavailable in the documented redundant mode.',
      {x:.771,span:.15,rows:2,rowSpacing:.43,markerScale:.63}),
  ],'Compare all eight physical uplink cages with the ports available in the configured supervisor mode.'),
  supervisor('WS-X45-SUP9-E','Supervisor Engine 9-E',supervisorGuide+'b-sup9e-note.html',[
    ethernet('1/10 GbE supervisor uplinks',4,'SFP+','1/10 GbE',installedUplinkNote,
      {x:.38,span:.17,rows:2,rowSpacing:.43,markerScale:.62}),
    ethernet('40 GbE supervisor uplinks',2,'QSFP+','40 GbE',
      'Use supported 40 GbE media. Cisco documents dedicated 40 GbE service on these cages without breakout cable support.',
      {x:.780,span:.19,markerScale:.62}),
  ],'Identify the 9-E supervisor’s separate SFP-family and QSFP+ banks and trace the selected campus uplink.'),
];

function lineCard(pid,purpose,ports) {
  return exhibit('c4500-modules',pid,'Cisco Catalyst 4500 '+pid,purpose,lineCardGuide,
    boardDimensions,[...ports,backplane],lineCardPath);
}

function fourPhysicalBanks(connector,rate,note) {
  return Array.from({length:4},(_,index)=>{
    const first = index*12+1;
    return ethernet('Ports '+first+'–'+(first+11),12,connector,rate,note,
      {rows:2,x:-.678+index*.452,span:.205,rowSpacing:.43,markerScale:.60});
  });
}

const modelsCards = [
  lineCard('WS-X4248-RJ45V','Recognize an older Fast Ethernet PoE card by the model number before planning a higher-speed replacement.',
    fourPhysicalBanks('RJ-45','10/100 Mb/s · IEEE 802.3af PoE',
      'Check the module’s Fast Ethernet limit and the installed power supply budget before assigning powered endpoints.')),
  lineCard('WS-X4548-GB-RJ45V','Connect gigabit-capable endpoints to a classic 802.3af PoE card. Check the model number when an endpoint needs PoE+.',
    fourPhysicalBanks('RJ-45','10/100/1000 Ethernet · IEEE 802.3af PoE',
      'These ports provide IEEE 802.3af and Cisco prestandard PoE. The card shares 6 Gb/s of slot bandwidth across six logical eight-port groups.')),
  lineCard('WS-X4648-RJ45V+E','Compare PoE+ and shared forwarding bandwidth across an E-series copper card.',
    fourPhysicalBanks('RJ-45','10/100/1000 Ethernet · IEEE 802.3at PoE+',
      'The line card provides 3 Gb/s to each of eight logical six-port groups. Check supply capacity and simultaneous endpoint draw.')),
  lineCard('WS-X4748-RJ45V+E','Provide 48 copper access connections with IEEE 802.3at PoE+. Verify the actual switch power allocation before moving a powered endpoint.',
    fourPhysicalBanks('RJ-45','10/100/1000 Ethernet · IEEE 802.3at PoE+',
      'These ports support compatible endpoints up to 30 W per port when the chassis power budget allows it. Confirm the supported supervisor and slot.')),
  lineCard('WS-X4748-UPOE+E','Identify Ethernet ports that can power compatible Cisco UPOE devices over four pairs.',
    fourPhysicalBanks('RJ-45','10/100/1000 Ethernet · up to 60 W UPOE',
      'Check negotiated endpoint power, the line card’s combined power specification, and the available chassis budget.')),
  lineCard('WS-X4748-12X48U+E','Identify twelve multigigabit UPOE ports within a 48-port copper module.',[
    ethernet('Multigigabit ports 1–12',12,'RJ-45','100 Mb/s to 10 Gb/s · UPOE',
      'These twelve multigigabit ports support 100 Mb/s, 1, 2.5, 5, and 10 Gb/s with compatible media and endpoints. Confirm the qualified chassis and supervisor.',
      {rows:2,x:-.678,span:.205,rowSpacing:.43,markerScale:.60}),
    ...fourPhysicalBanks('RJ-45','10/100/1000 Ethernet · UPOE',
      'These remaining ports provide 10/100/1000 Ethernet. Verify the power budget separately from the physical link speed.').slice(1),
  ]),
  lineCard('WS-X4712-SFP+E','Map twelve 1/10 GbE-capable optical cages to their documented sharing groups.',[
    ethernet('1/10 GbE optical ports',12,'SFP+','1/10 GbE',
      'Each three-port group shares 12 Gb/s. Check chassis and supervisor support and avoid assuming twelve ports have simultaneous line-rate forwarding.',
      {rows:2,x:0,span:.86,rowSpacing:.44,markerScale:.65}),
  ]),
  lineCard('WS-X4748-SFP-E','Inventory a dense 48-port optical access card before planning a 10 GbE upgrade.',
    fourPhysicalBanks('SFP','100 Mb/s or 1 GbE with supported optics',
      'Verify transceiver compatibility and negotiated link speed. These cages use supported SFP family media.')),
  lineCard('WS-X4606-X2-E','Trace 10 GbE on X2 or 1 GbE on supported TwinGig adapters using the same six physical cages.',[
    ethernet('X2 ports 1–3',3,'X2','10 GbE or TwinGig 1 GbE adapters',
      'Configure supported TwinGig use in a group of three ports. The optional adapter replaces the X2 in that same cage.',
      {x:-.466,span:.39,markerScale:.64}),
    ethernet('X2 ports 4–6',3,'X2','10 GbE or TwinGig 1 GbE adapters',
      'Check the assigned speed and transceiver on both ends. The six 10 GbE ports share the module’s slot bandwidth.',
      {x:.444,span:.39,markerScale:.64}),
  ]),
];

const uplinkModule = exhibit('c4500x','C4KX-NM-8SFP+','Cisco Catalyst 4500-X C4KX-NM-8SFP+',
  'Add eight 1/10 GbE optical ports to the designated bay on a Catalyst 4500-X chassis.',
  'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst4500x/installation/notes/OL_26540.pdf',
  {heightInches:1.65,widthInches:4.8,depthInches:10,mounting:'4500-X front module bay · schematic'},[
    ethernet('Module optical ports',8,'SFP+','1/10 GbE',moduleUplinkNote,{rows:2,span:.78,rowSpacing:.40,markerScale:.60}),
    part('Chassis module connector','Internal connection to the 4500-X',
      'The rear contact mates to the host switch at the back of the designated front bay.',
      'Module connector',{side:'rear',span:.78,moduleHeight:.73,markerScale:.60}),
  ],['Upstream switch','Module optical port','4500-X internal connection','Campus network']);

export const installedCatalyst4500Models = [
  ...models4500,
  ...models4500X,
  uplinkModule,
  ...modelsSupervisors,
  ...modelsCards,
];
