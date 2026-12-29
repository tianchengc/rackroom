const chassisGuide = 'https://www.cisco.com/c/en/us/td/docs/iosxr/asr9000/hardware-install/overview-reference/b-asr9k-overview-reference-guide/b-asr9k-overview-reference-guide_chapter_01.html';
const fixedGuide = 'https://www.cisco.com/c/en/us/td/docs/iosxr/asr9000/hardware-install/9001-hig/b-asr9001-hardware-installation-guide/b-asr9001-hardware-installation-guide_chapter_011.html';
const lineCardGuide = 'https://www.cisco.com/c/en/us/td/docs/iosxr/asr9000/hardware-install/ethernet-line-card-installation-guide/b-asr9k-ethernt-line-card-install-guide/b-asr9k-ethernt-line-card-install-guide_chapter_00.html';
const flexData = 'https://www.cisco.com/c/en/us/products/collateral/routers/asr-9000-series-aggregation-services-routers/datasheet-c78-743580.html';
const highSpeedData = 'https://www.cisco.com/c/en/us/products/collateral/routers/asr-9000-series-aggregation-services-routers/datasheet-c78-744598.html';
const dualRateData = 'https://www.cisco.com/c/en/us/products/collateral/routers/asr-9000-series-aggregation-services-routers/datasheet-c78-738704.html';
const rsp5Data = 'https://www.cisco.com/c/en/us/products/collateral/routers/asr-9000-series-aggregation-services-routers/datasheet-c78-741128.html';
const rp3Data = 'https://www.cisco.com/c/en/us/products/collateral/routers/asr-9000-series-aggregation-services-routers/datasheet-c78-741127.html';

const chassisPath = ['Customer or peer link','Ingress network port','ASR 9000 forwarding plane','Egress network port','Next provider or customer node'];
const fabricPath = ['Ingress Ethernet line card','Internal fabric link','Switch fabric crossing','Egress Ethernet line card'];
const processorPath = ['Local console or out-of-band network','Active route processor','IOS XR routing and management','Installed line cards'];

function part(label,detail,note,connector,placement) {
  return {
    detail:[label,detail,note],
    bank:{side:'front',x:0,count:1,role:'expansion',connector,...placement},
  };
}

function model(parentId,pid,purpose,source,dimensions,parts,path=chassisPath) {
  return {
    parentId,
    product:{id:pid.toLowerCase(),name:'Cisco '+pid,purpose,source},
    path,
    interfaces:parts.map(({detail})=>detail),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function router(pid,purpose,source,rackUnits,heightInches,widthInches,depthInches,parts) {
  return model('asr9000',pid,purpose,source,{rackUnits,heightInches,widthInches,depthInches},parts);
}

const trafficNote = 'Patch traffic to the port on the fitted line card. Match the board generation, fabric, software, and optic to the intended Ethernet handoff.';
const rspNote = 'The active Route Switch Processor runs IOS XR and programs forwarding. The standby RSP provides control-plane redundancy. Connect management and local service cables to the fitted RSP.';
const rpNote = 'The route processors handle the control plane. The separate fabric cards transfer packets between line cards. The fitted RP provides console, management, and timing connections.';
const fabricNote = 'Fabric cards transfer packets between line cards. Check the supported fabric generation and population for this chassis. Network fiber terminates on line cards.';

function lineCards(label,detail,count,placement,note=trafficNote) {
  return part(label,detail,note,'Line-card bay',{count,...placement});
}

function processor(number,style,detail,placement,note) {
  return part(style+number+' bay',detail,note,style==='RP'?'Route processor bay':'Route switch processor bay',placement);
}

function fabricBays(count,detail,placement) {
  return part('Fabric card bays',detail,fabricNote,'Fabric card bay',{count,...placement});
}

function fanTrays(count,detail,note,placement) {
  return part('Fan trays',detail,note,'Fan tray',{count,...placement});
}

function powerShelves(trays,detail,note,placement,feedPlacement={}) {
  return [
    part('Power module positions',detail,note,'Power module bay',{role:'power',count:trays*4,rows:trays,...placement}),
    part('Power feed positions',trays===1?'One rear power-entry tray':trays+' rear power-entry trays',
      'The input connections are on the back of the power trays. Match the feed type to the installed power subsystem and verify capacity with the intended redundancy.',
      'Power tray feed area',{side:'rear',role:'power',count:trays,rows:trays,span:.92,y:placement.y,rowSpacing:placement.rowSpacing,moduleHeight:placement.moduleHeight,...feedPlacement}),
  ];
}

function router9006() {
  return router('ASR-9006','Use a 10 RU provider-edge chassis with four horizontal line cards and redundant RSPs.',chassisGuide,10,17.5,17.5,28.93,[
    lineCards('Line-card slots','LC0–LC3 · physical slots 2–5',4,{rows:4,y:.22,span:.92,rowSpacing:.118,moduleHeight:.104},
      trafficNote+' From top to bottom, the front shelf shows LC3 through LC0.'),
    processor(1,'RSP','Physical slot 1 · above RSP0',{y:-.55,span:.92,moduleHeight:.10},rspNote),
    processor(0,'RSP','Physical slot 0 · above the power shelf',{y:-.84,span:.92,moduleHeight:.10},rspNote),
    fanTrays(2,'FT0 and FT1 · front top','The trays sit above the line-card shelf. Check the fan-tray generation required by the installed line cards.',
      {x:-.37,y:1.02,span:.55,moduleHeight:.14}),
    ...powerShelves(1,'One tray · four version 2 module positions shown',
      'Version 1 provides three positions. The chassis supports version 1 or 2. Its AC or DC power subsystem has replaceable front power modules.',
      {y:-1.11,span:.92,moduleHeight:.095}),
  ]);
}

function router9010() {
  return router('ASR-9010','Aggregate Ethernet handoffs on an eight-line-card, 21 RU provider router. Two center RSPs supply control and switch fabric.',chassisGuide,21,36.75,17.5,28.65,[
    lineCards('Left line-card bank','LC0–LC3 · physical slots 0–3',4,{x:-.58,y:.40,span:.36,moduleHeight:.405}),
    processor(0,'RSP','Physical slot 4 · between the line-card banks',{x:-.10,y:.40,span:.09,moduleHeight:.405},rspNote),
    processor(1,'RSP','Physical slot 5 · between the line-card banks',{x:.10,y:.40,span:.09,moduleHeight:.405},rspNote),
    lineCards('Right line-card bank','LC4–LC7 · physical slots 6–9',4,{x:.58,y:.40,span:.36,moduleHeight:.405}),
    fanTrays(2,'FT0 and FT1 · below the card shelf','The trays sit between the card shelf and the front air intake. Check which tray version the installed line cards require.',
      {y:-.28,span:.92,rows:2,rowSpacing:.064,moduleHeight:.055}),
    ...powerShelves(2,'Two trays · eight version 2 positions shown',
      'Version 1 uses three modules per tray. Version 2 uses four. Version 3 uses three AC or four DC positions per tray.',
      {y:-1.02,span:.92,rowSpacing:.064,moduleHeight:.055}),
  ]);
}

function router9904() {
  return router('ASR-9904','Fit two modular Ethernet line cards and two RSPs into a 6 RU service-edge chassis.',chassisGuide,6,10.38,17.75,28.56,[
    lineCards('Upper line-card slot','LC1 · physical slot 3',1,{y:.93,span:.92,moduleHeight:.18}),
    processor(1,'RSP','Physical slot 2 · upper processor bay',{y:.43,span:.92,moduleHeight:.18},rspNote),
    processor(0,'RSP','Physical slot 1 · lower processor bay',{y:-.06,span:.92,moduleHeight:.18},rspNote),
    lineCards('Lower line-card slot','LC0 · physical slot 0',1,{y:-.55,span:.92,moduleHeight:.18}),
    ...powerShelves(1,'One version 2 tray · four module positions','Select the power modules for the installed AC or DC tray. Service the modules from the front.',
      {y:-1.02,span:.92,moduleHeight:.15}),
    fanTrays(1,'One rear tray','The tray sits along the left rear side and drives side-to-side airflow. Check the required side clearance for the rack.',
      {side:'rear',x:-.69,y:.15,span:.24,moduleHeight:.65}),
  ]);
}

function router9906() {
  return router('ASR-9906','Use a 14 RU carrier router with four line cards and an independent rear fabric shelf.',chassisGuide,14,24.39,17.6,28.77,[
    lineCards('Line-card slots','LC0–LC3 · physical slots 1–4',4,{x:-.02,y:.11,span:.44,moduleHeight:.64}),
    processor(0,'RSP','Physical slot 0 · left of LC0',{x:-.61,y:.11,span:.10,moduleHeight:.64},rspNote),
    processor(1,'RSP','Physical slot 5 · right of LC3',{x:.55,y:.11,span:.10,moduleHeight:.64},rspNote),
    fanTrays(2,'FT0 and FT1 · right of the card shelf','The fan tray door provides front access to the two trays. Air enters from the front and exits toward the rear.',
      {x:.85,y:.48,span:.159,rows:2,rowSpacing:.24,moduleHeight:.214}),
    fabricBays(5,'FC0–FC4 · five rear vertical bays',{side:'rear',x:-.05,y:.11,span:.66,moduleHeight:.64}),
    ...powerShelves(1,'One vertical version 3 tray · four DC positions shown',
      'A version 3 AC build uses three modules in the same area. The power shelf is separate from the network card shelf.',
      {x:-.83,y:.12,span:.15,rows:4,rowSpacing:.17,moduleHeight:.152},
      {x:.83,span:.15,moduleHeight:.66}),
  ]);
}

function router9910() {
  return router('ASR-9910','Install eight line cards in a 21 RU provider-edge chassis. Control processors are accessible from the front and the five fabric positions from the rear.',chassisGuide,21,36.7,17.6,31.5,[
    lineCards('Line-card slots','LC0–LC7 · physical slots 1–8',8,{y:-.10,span:.736,moduleHeight:.375}),
    processor(0,'RSP','Physical slot 0 · left edge',{x:-.88,y:-.10,span:.092,moduleHeight:.375},rspNote),
    processor(1,'RSP','Physical slot 9 · right edge',{x:.88,y:-.10,span:.092,moduleHeight:.375},rspNote),
    fanTrays(2,'FT0 and FT1 · above the rear fabric shelf','Service these trays from the rear. They sit above the vertical fabric columns.',
      {side:'rear',y:.75,span:.92,rows:2,rowSpacing:.053,moduleHeight:.048}),
    fabricBays(5,'FC0–FC4 · five rear vertical bays',{side:'rear',y:-.05,span:.92,moduleHeight:.43}),
    ...powerShelves(2,'Two version 3 trays · eight DC positions shown',
      'The version 3 AC trays have three positions each. The power shelf is below the air intake.',
      {y:-1.02,span:.92,rowSpacing:.056,moduleHeight:.048}),
  ]);
}

function frontFabric(center,cardHeight) {
  return [
    processor(0,'RP','Left of the seven fabric card slots',{x:-.87,y:center,span:.10,moduleHeight:cardHeight},rpNote),
    fabricBays(7,'FC0–FC6 · front vertical bays',{y:center,span:.72,moduleHeight:cardHeight}),
    processor(1,'RP','Right of the seven fabric card slots',{x:.87,y:center,span:.10,moduleHeight:cardHeight},rpNote),
  ];
}

function router9912() {
  return router('ASR-9912','Use ten front line cards and a separate seven-card fabric shelf in a 30 RU carrier chassis.',chassisGuide,30,52.5,17.6,25.7,[
    lineCards('Line-card slots','LC0–LC9 · upper front cage',10,{y:.48,span:.92,moduleHeight:.34}),
    ...frontFabric(-.41,.34),
    fanTrays(2,'FT0 and FT1 · rear insertion, above the line-card shelf','The trays slide in from the upper rear. Keep the exhaust and service space clear.',
      {side:'rear',y:.99,span:.92,rows:2,rowSpacing:.041,moduleHeight:.037}),
    ...powerShelves(3,'Three trays · twelve module positions in the shown build',
      'Version 2 AC or DC and version 3 DC use four modules per tray. Version 3 AC uses three per tray.',
      {y:-1.05,span:.92,rowSpacing:.039,moduleHeight:.035}),
  ]);
}

function router9922() {
  return router('ASR-9922','Consolidate high-density provider-edge services across twenty line cards and a central fabric cage in a 44 RU router.',chassisGuide,44,77,17.6,26.3,[
    ...powerShelves(4,'Four upper trays · sixteen module positions in the shown build',
      'Version 2 AC or DC and version 3 DC use four modules per tray. Version 3 AC uses three per tray.',
      {y:1.05,span:.92,rowSpacing:.036,moduleHeight:.032}),
    lineCards('Upper line-card cage','LC0–LC9 · upright in the top cage',10,{y:.62,span:.92,moduleHeight:.24}),
    fanTrays(2,'Two upper trays · above the fabric cage','These fan trays sit between the top line-card cage and the center RP and fabric shelf.',
      {y:.205,span:.92,rows:2,rowSpacing:.029,moduleHeight:.025}),
    ...frontFabric(-.16,.21),
    fanTrays(2,'Two lower trays · below the fabric cage','These fan trays sit between the center RP and fabric shelf and the bottom line-card cage.',
      {y:-.53,span:.92,rows:2,rowSpacing:.029,moduleHeight:.025}),
    lineCards('Lower line-card cage','LC10–LC19 · inverted in the bottom cage',10,{y:-.91,span:.92,moduleHeight:.235},
      trafficNote+' The lower cage accepts the line cards in the inverted orientation shown in the installation guide.'),
  ]);
}

function optical(label,count,connector,rate,note,placement) {
  return part(label,count+' × '+connector+' · '+rate,note,connector,{role:'data',count,...placement});
}

function frontPort(label,detail,note,connector,role,placement) {
  return part(label,detail,note,connector,{role,...placement});
}

function timingPort(label,detail,note,connector,placement) {
  return frontPort(label,detail,note,connector,'timing',placement);
}

const consoleNote = 'Connect a local serial terminal for setup or recovery. AUX has a separate asynchronous serial role.';
const managementNote = 'Connect the control plane to a separate IP management network. Carry subscriber and peer traffic on the network Ethernet ports.';
const syncNote = 'Connect a compatible external frequency reference. Check whether the deployment uses a BITS or J.211 timing source.';
const referenceNote = 'Connect the external frequency and pulse references where required by the site timing design.';
const usbNote = 'Use a supported removable drive for maintenance and software images.';

function router9001(licensed) {
  const name = licensed?'ASR-9001-S':'ASR-9001';
  const purpose = licensed
    ? 'Compare the 60 Gb/s licensed state with the full ASR 9001. Two integrated ports and one modular port adapter bay are usable by default.'
    : 'Fit a 120 Gb/s IOS XR service edge into two rack units. Use four integrated 10 GbE ports and two modular port adapter bays.';
  const bay = part('Modular port adapter bays',licensed?'BAY 0 · one enabled MPA slot':'BAY 0 and BAY 1 · two MPA slots',
    'Choose a supported 1, 10, or 40 GbE adapter. Check the approved hardware and software combination for the intended service.',
    'MPA bay',{x:licensed?-.60:-.16,y:.58,span:licensed?.39:.80,count:licensed?1:2,moduleHeight:.42});
  const fixed = optical('Fixed 10 GbE ports',licensed?2:4,'SFP+','10 GbE',
    'Use the built-in Ethernet cages for customer or aggregation links. They are independent of the physical MPA connectors.',
    {x:licensed?.59:.603,y:licensed?-.37:-.57,span:.135,rows:licensed?1:2,rowSpacing:.20});
  const covers = licensed ? [
    part('Covered modular bay','BAY 1 · disabled by default',
      'The 120 Gb/s license and a reload enable this bay and the other two fixed ports.',
      'MPA bay cover',{x:.274,y:.58,span:.39,moduleHeight:.42}),
    part('Capped fixed ports','SFP+2 and SFP+3 · disabled by default',
      'The 120 Gb/s license and a reload enable both ports. These caps represent the default 60 Gb/s state.',
      'SFP+',{role:'disabled',x:.59,y:-.78,span:.135,count:2}),
  ] : [];
  return router(name,purpose,fixedGuide,2,3.46,17.42,18.5,[
    bay,fixed,...covers,
    part('Power supplies','Two front AC or DC supply positions',
      'Route power through the front supply positions, using the approved input type and independent feeds where specified.',
      'Power supply bay',{role:'power',count:2,x:-.69,y:-.65,span:.27,moduleHeight:.44}),
    fanTrays(1,'One front-service fan tray · right end','Air moves across the chassis. Allow clearance on the fan side of the rack.',
      {x:.88,span:.13,moduleHeight:.87}),
    timingPort('Service LAN and ToD','Service LAN and time-of-day connectors',
      'Use the ToD input for the intended time-of-day reference. Identify the service connector separately from management IP ports.',
      'RJ-45',{x:-.375,y:-.60,span:.065,rows:2,count:2,rowSpacing:.19}),
    timingPort('External reference','10 MHz and 1 PPS',referenceNote,'Coax DIN 1.0/2.3',{count:2,x:-.255,y:-.63,span:.104}),
    timingPort('SYNC ports','Two RJ-45 timing connectors',syncNote,'RJ-45',{count:2,rows:2,x:-.128,y:-.61,span:.060,rowSpacing:.19}),
    frontPort('Console and AUX','Two RJ-45 serial ports',consoleNote,'RJ-45','console',
      {x:-.012,y:-.61,span:.063,count:2,rows:2,rowSpacing:.19}),
    frontPort('Management LAN','Two RJ-45 management ports',managementNote,'RJ-45','management',
      {x:.125,y:-.61,span:.063,count:2,rows:2,rowSpacing:.19}),
    frontPort('USB storage','USB Type-A',usbNote,'USB Type-A','storage',{x:.243,y:-.61,span:.044}),
    frontPort('Cluster ports','Two SFP+ cluster control interfaces',
      'The cluster interfaces support control-plane extension for the documented network virtualization deployments.',
      'SFP+','management',{x:.43,y:-.61,span:.065,count:2,rows:2,rowSpacing:.19}),
  ]);
}

function router9901() {
  const sfpNote = 'Use these 1 GbE positions for qualified SFP links.';
  const dualRateNote = 'Use qualified SFP+ modules for 10 GbE or supported SFP modules for 1 GbE. Check IOS XR and the validated transceiver list.';
  return router('ASR-9901','Aggregate a mix of 1, 10, and 100 GbE access and uplink circuits on a fixed 2 RU provider-edge router.',fixedGuide,2,3.43,17.32,23.62,[
    optical('Access ports 0–7',8,'SFP','1 GbE',sfpNote,{x:-.81,y:.60,span:.146,rows:2,rowSpacing:.18}),
    optical('Access ports 8–19',12,'SFP/SFP+','1 or 10 GbE',dualRateNote,{x:-.32,y:.60,span:.217,rows:2,rowSpacing:.18}),
    optical('Uplink ports 20 and 21',2,'QSFP28','up to 100 GbE',
      'Use the center uplink cages for qualified high-speed optics. IOS XR disables specific neighboring 10 GbE ports when a breakout is configured, so check the published port-map notes.',
      {x:0,y:.60,span:.055,rows:2,rowSpacing:.20}),
    optical('Access ports 22–33',12,'SFP/SFP+','1 or 10 GbE',dualRateNote,{x:.32,y:.60,span:.217,rows:2,rowSpacing:.18}),
    optical('Access ports 34–41',8,'SFP','1 GbE',sfpNote,{x:.81,y:.60,span:.146,rows:2,rowSpacing:.18}),
    timingPort('SYNC ports','Two RJ-45 timing connectors',syncNote,'RJ-45',{count:2,rows:2,x:-.62,y:-.57,span:.055,rowSpacing:.18}),
    timingPort('Service LAN and ToD','Service LAN and time-of-day connectors',
      'Use ToD where required by the time synchronization design. Check the service LAN label before connecting it to a lab network.',
      'RJ-45',{count:2,rows:2,x:-.42,y:-.57,span:.055,rowSpacing:.18}),
    frontPort('Console and AUX','Two RJ-45 serial ports',consoleNote,'RJ-45','console',
      {count:2,rows:2,x:-.29,y:-.57,span:.055,rowSpacing:.18}),
    frontPort('Management LAN','Two RJ-45 management ports',managementNote,'RJ-45','management',
      {count:2,rows:2,x:.11,y:-.57,span:.055,rowSpacing:.18}),
    frontPort('CMP service port','Connectivity Management Processor · RJ-45',
      'Identify the service processor connection separately from the regular management LAN.',
      'RJ-45','management',{x:.24,y:-.72,span:.056}),
    frontPort('USB storage','USB Type-A',usbNote,'USB Type-A','storage',{x:.43,y:-.73,span:.046}),
    timingPort('External reference','10 MHz and 1 PPS',referenceNote,'Coax DIN 1.0/2.3',
      {count:2,x:.52,y:-.73,span:.10}),
    fanTrays(3,'Three fan trays · rear left','Service the fan trays from the rear and leave the exhaust area clear.',
      {side:'rear',x:-.35,span:.60,moduleHeight:.85}),
    part('Power supply bays','Two rear AC or DC supply positions',
      'Connect the compatible feeds to the rear power supplies and size them for the fitted port and optics load.',
      'Power supply bay',{side:'rear',role:'power',count:2,x:.64,y:-.52,span:.34,moduleHeight:.44}),
  ]);
}

const lineCardSize = {heightInches:1.68,widthInches:15.87,depthInches:24,mounting:'ASR 9000 line card'};
const flexCardSize = {heightInches:1.63,widthInches:15.58,depthInches:23.8,mounting:'ASR 9000 line card'};

function cardConnector(note) {
  return part('Chassis mating connection','Internal interface · mates with the host slot',note,'Internal connector',
    {side:'rear',span:.82,moduleHeight:.66});
}

function module(pid,purpose,source,dimensions,parts,path) {
  return model('asr9000-modules',pid,purpose,source,dimensions,parts,path);
}

function lineCard(pid,purpose,source,dimensions,ports) {
  return module(pid,purpose,source,dimensions,[
    ...ports,
    cardConnector('The line card connects to the chassis for switching fabric, control, and power. Patch the external service into the ports on the opposite edge.'),
  ],fabricPath);
}

function flex400() {
  const ports = [0,20].flatMap((base,index) => {
    const position = index===0?-.91:.02;
    const sfp = 'Ports '+base+'–'+(base+5)+' and '+(base+10)+'–'+(base+15);
    const sfp28 = 'Ports '+(base+6)+'–'+(base+9)+' and '+(base+16)+'–'+(base+19);
    const qsfp = 'Ports '+(40+index*2)+' and '+(41+index*2);
    return [
      optical(sfp,12,'SFP+','10 GbE',
        'These ports are used in the 10 GbE configuration of their port group. Check the allowed bank combinations before moving a customer link.',
        {x:position+.22,span:.265,rows:2,rowSpacing:.30}),
      optical(sfp28,8,'SFP28','10 or 25 GbE',
        'Each set of four supports 25 GbE as an alternative to the corresponding QSFP cage. The port group can also use all ten small cages at 10 GbE.',
        {x:position+.51,span:.165,rows:2,rowSpacing:.30}),
      optical(qsfp,2,'QSFP28','40 or 100 GbE',
        'Each cage is an alternative to using the smaller cages in the same 100 GbE port group. Check the host processor, software, and cooling requirements.',
        {x:position+.719,span:.055,rows:2,rowSpacing:.30}),
    ];
  });
  return lineCard('A9K-4HG-FLEX-SE','Serve mixed access and uplink rates with four independently planned 100 GbE port groups.',
    lineCardGuide,lineCardSize,ports);
}

function flexHighSpeed(large) {
  const qsfp28Note = 'A port group can carry up to four 100 GbE connections. Consult the supported port combinations before changing the rate of the wide cage.';
  const qsfpDdNote = 'This cage supports the approved 100, 200, or 400 GbE modes. A 400 GbE link takes the full capacity of its four-port group.';
  const positions = large ? [
    [0,-.82,-.42],[7,.023,-.42],[8,.27,-.42],[12,-.72,.43],[19,.12,.43],
  ] : [[0,-.83,-.38],[7,.04,-.38]];
  const ports = positions.map(([number,x,y]) =>
    optical('Multi-rate port '+number,1,'QSFP-DD','up to 400 GbE',qsfpDdNote,{x,y,span:.057}));
  ports.push(
    optical('Ports 1–6',6,'QSFP28','up to 100 GbE',qsfp28Note,{x:-.34,y:-.41,span:.31}),
  );
  if (large) ports.push(
    optical('Ports 9–11',3,'QSFP28','up to 100 GbE',qsfp28Note,{x:.58,y:-.41,span:.16}),
    optical('Ports 13–18',6,'QSFP28','up to 100 GbE',qsfp28Note,{x:-.34,y:.43,span:.31}),
  );
  return lineCard(large?'A9K-20HG-FLEX-SE':'A9K-8HG-FLEX-SE',large
    ? 'Use the 2 Tb/s service-edge card for five groups of 100–400 GbE Ethernet ports.'
    : 'Use the 800 Gb/s service-edge card for two groups of 100–400 GbE Ethernet ports.',
    flexData,flexCardSize,ports);
}

function ten400() {
  const note = 'Use a validated 400 GbE optic or supported alternative mode. Check the host chassis and RSP or RP plus fabric for this 4 Tb/s line card.';
  return lineCard('A99-10X400GE-X-SE','Build a high-density provider edge or peering handoff with ten 400 GbE-capable ports.',
    highSpeedData,lineCardSize,[
      optical('Ports 0–3',4,'QSFP-DD','up to 400 GbE',note,{x:-.55,y:-.42,span:.30}),
      optical('Ports 4–9',6,'QSFP-DD','up to 400 GbE',note,{x:.34,y:.44,span:.50}),
    ]);
}

function dualRateEdge() {
  const note = 'Use qualified SFP and SFP+ optics for 1 and 10 GbE. Both banks share one network processor with up to 200 Gb/s of line-rate capacity.';
  return lineCard('A9K-24X10GE-1G-SE',
    'Use 24 dual-rate access ports and the service-edge variant’s enhanced QoS for shaped Ethernet handoffs.',
    dualRateData,{heightInches:1.63,widthInches:14.5,depthInches:22.02,mounting:'ASR 9000 line card'},[
      optical('Ports 0–15',16,'SFP/SFP+','1 or 10 GbE',note,{x:-.56,span:.32,rows:2,rowSpacing:.32}),
      optical('Ports 16–23',8,'SFP/SFP+','1 or 10 GbE',note,{x:-.04,span:.16,rows:2,rowSpacing:.32}),
    ]);
}

function systemProcessor(pid,integratedFabric) {
  const purpose = integratedFabric
    ? 'Use RSP5 to run IOS XR control and management and support fabric functions in qualified ASR 9000 chassis. Compare its wiring with the RP3 and separate-fabric design.'
    : 'Use RP3 for IOS XR control and management in an ASR 9912 or 9922. Its chassis switches packets using a separate fabric card shelf.';
  const dimensions = integratedFabric
    ? {heightInches:1.63,widthInches:15.86,depthInches:24.62,mounting:'ASR 9000 route switch processor'}
    : {heightInches:1.63,widthInches:16.86,depthInches:24.67,mounting:'ASR 9900 route processor'};
  return module(pid,purpose,integratedFabric?rsp5Data:rp3Data,
    dimensions,[
      timingPort('SYNC 0 and SYNC 1','Two RJ-45 timing connections',syncNote,'RJ-45',{count:2,x:-.79,y:-.34,span:.115}),
      timingPort('IEEE 1588','One RJ-45 Precision Time Protocol port',
        'Use the designated timing input for the network. The adjacent stacked jacks are separate from the PTP Ethernet jack.',
        'RJ-45',{x:-.38,y:-.34,span:.073}),
      timingPort('ICS0 and ICS1/ToD','Two stacked RJ-45 connectors',
        'Use the supported inter-chassis or time-of-day connection for the selected synchronization design.',
        'RJ-45',{count:2,rows:2,x:-.25,y:-.10,rowSpacing:.35,span:.071}),
      timingPort('External reference','10 MHz and 1 PPS',referenceNote,'Coax DIN 1.0/2.3',{count:2,x:-.16,y:-.41,span:.087}),
      frontPort('Alarm output','DB-9 dry contact alarm output',
        'Report critical, major, and minor equipment alarms to the site alarm system as supported.',
        'DB-9','accessory',{x:-.01,y:-.34,span:.078}),
      frontPort('USB storage','USB 2.0 Type-A',usbNote,'USB Type-A','storage',{x:.10,y:-.38,span:.048}),
      frontPort('Management LAN','Two 100/1000BASE-T RJ-45 ports',managementNote,'RJ-45','management',
        {count:2,rows:2,x:.21,y:-.10,rowSpacing:.35,span:.078}),
      frontPort('CMP service port','Connectivity Management Processor · RJ-45',
        'Use the supported processor service connection separately from the two management LAN sockets.',
        'RJ-45','management',{x:.31,y:-.36,span:.070}),
      frontPort('Console and AUX','Two RJ-45 serial ports',consoleNote,'RJ-45','console',{count:2,x:.50,y:-.36,span:.166}),
      cardConnector('Seat the processor in its supported host slot. The backplane carries control and timing to the installed cards.'),
    ],processorPath);
}

function fabricCard(pid,hosts,placement) {
  return module(pid,'Move packets between line cards in '+hosts+' through a dedicated fabric plane.',chassisGuide,
    {widthInches:15.8,heightInches:1.6,depthInches:23,mounting:placement+' · schematic'},[
      part('Fabric card service face',placement,
        'The service face has an indicator and ejectors. Use the installed chassis inventory to identify this position.',
        'Fabric module face',{span:.85,moduleHeight:.78}),
      cardConnector('The internal edge links the fabric plane with line-card forwarding. Confirm the exact chassis-specific fabric card before replacing a module.'),
    ],fabricPath);
}

function mpa(pid,rate,count,connector,placement) {
  return module(pid,'Connect '+count+' × '+rate+' Ethernet circuit'+(count===1?'':'s')+' using a supported Modular Port Adapter bay.',
    fixedGuide,{widthInches:8,heightInches:1.52,depthInches:11,mounting:'ASR 9000 MPA · schematic'},[
      optical('Adapter Ethernet ports',count,connector,rate,
        'Check the supported MPA and IOS XR combination before using this optic. The removable adapter occupies one modular bay.',
        placement),
      cardConnector('The adapter mates to the host 9001 router or a compatible ASR 9000 modular line card.'),
    ],['Access or aggregation handoff','Transceiver on the MPA','Host forwarding processor','Provider service']);
}

export const asr9000ModularModels = [
  router9001(false),router9001(true),router9006(),router9010(),router9901(),router9904(),router9906(),router9910(),router9912(),router9922(),
  dualRateEdge(),flex400(),flexHighSpeed(false),flexHighSpeed(true),ten400(),
  systemProcessor('A9K-RSP5-SE',true),systemProcessor('A99-RP3-SE',false),
  fabricCard('A99-SFC3-T','the ASR 9906','ASR 9906 rear fabric shelf'),
  fabricCard('A99-SFC3-S','the ASR 9910','ASR 9910 rear fabric shelf'),
  fabricCard('A99-SFC3','the ASR 9912 and 9922','ASR 9912 and 9922 front fabric shelf'),
  mpa('A9K-MPA-20X1GE','1 GbE',20,'SFP',{span:.78,rows:2,rowSpacing:.40}),
  mpa('A9K-MPA-2X10GE','10 GbE',2,'XFP',{span:.34}),
  mpa('A9K-MPA-4X10GE','10 GbE',4,'XFP',{span:.65}),
  mpa('A9K-MPA-1X40GE','40 GbE',1,'QSFP+',{span:.18}),
];
