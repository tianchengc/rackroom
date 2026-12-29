const chassis8100 = 'https://www.cisco.com/c/en/us/td/docs/routers/secure-routers/sec-8100-series/hardware-installation-guide/secure-8100-series-hig/introduction-to-cisco-8100-series-secure-routers/chassis-views.html';
const data8100 = 'https://www.cisco.com/site/us/en/products/collateral/networking/sdwan-routers/8000-secure-routers/8100-series-secure-routers-ds.html';
const chassis8200 = 'https://www.cisco.com/c/en/us/td/docs/routers/secure-routers/sec-8200-series/hardware-installation-guide/secure-8200-series-hig/overview.html';
const ucsNode = 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/unified-edge/hw/8200-node/install/b-cisco-8200-secure-router-node-install/m-cisco-8200-router-node-overview.html';

function part(name,medium,note,placement) {
  return {
    interface:[name,medium,note],
    bank:{side:'front',count:1,...placement},
  };
}

function router(parentId,name,purpose,source,dimensions,parts) {
  return {
    parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    interfaces:parts.map(({interface:detail}) => detail),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank}) => bank)}},
  };
}

function dimensions(widthInches,depthInches,heightInches,mounting='Desktop or rack tray') {
  return {widthInches,depthInches,heightInches,mounting};
}

function copper(name,count,speed,note,placement) {
  return part(name,count + ' × ' + speed + ' RJ-45',note,{
    connector:'RJ-45',role:'data',count,...placement,
  });
}

function combo(count,placement) {
  return part('Gigabit combo WAN',count + ' × 1G RJ-45/SFP combo',
    'Each logical WAN interface has a copper jack and a 1G SFP cage. Choose one medium per interface for the provider or upstream switch handoff.',
    {role:'data',connector:'SFP',connectors:Array.from({length:count*2},(_,index) => index % 2 === 0 ? 'RJ-45' : 'SFP'),
      count:count*2,rows:2,...placement});
}

function fiberWan(name,placement) {
  return part(name,'2 × 1/10G SFP/SFP+',
    'Use supported 1G SFP or 10G SFP+ modules for the correct media, speed and reach at both ends.',
    {connector:'SFP+',role:'data',count:2,...placement});
}

function consolePort(placement,microUsb=false) {
  const connector = 'RJ-45';
  const connectors = microUsb ? [connector,'Micro-USB'] : [connector];
  return part('Local console',microUsb ? 'RJ-45 serial and Micro-USB' : 'RJ-45 serial',
    'Connect a local console for initial setup and recovery.',
    {connector,connectors,role:'console',count:connectors.length,span:microUsb ? .15 : .073,...placement});
}

function management(placement) {
  return part('Out-of-band management','RJ-45 Ethernet',
    'Connect this dedicated management interface to a separate management network.',
    {connector:'RJ-45',role:'management',span:.075,...placement});
}

function storage(placement) {
  return part('USB storage','USB 3.0 Type-C',
    'Attach supported external USB storage for local maintenance or software workflows.',
    {connector:'USB Type-C',role:'storage',span:.068,...placement});
}

function status(side,count,note) {
  return part('Status indicators',count === 1 ? 'System status LED' : 'System status and VPN LEDs',note,
    {side,connector:'LED',role:'indicator',count,x:-.69,span:count === 1 ? .022 : .09});
}

function power(name,medium,note,placement) {
  return part(name,medium,note,{connector:'Power inlet',role:'power',span:.09,moduleHeight:.49,...placement});
}

function adapter(watts,placement,pins=4,note='Plug in the compatible external AC adapter and connect its DC output to the chassis.') {
  return power('DC power input',pins + '-pin DC · ' + watts + ' AC adapter',note,placement);
}

function pim(placement) {
  return part('Optional cellular PIM','1 × Pluggable Interface Module',
    'Fit a supported 5G Sub-6 GHz or LTE modem for a cellular WAN path. The modem provides the SIM slots and antenna connections.',
    {connector:'PIM',role:'expansion',...placement});
}

function cellular8100() {
  return [
    part('Embedded cellular antennas','2 × SMA',
      'Connect supported external antennas for the embedded 5G RedCap modem.',
      {connector:'SMA',role:'radio',count:2,x:0,y:.60,span:.13,spread:.87}),
    part('Embedded cellular SIMs','Dual nano-SIM slot',
      'Use operator-provisioned nano-SIMs. Configure SIM selection and carrier failover as appropriate for the branch.',
      {connector:'Nano-SIM',role:'sim',count:1,x:.95,y:-.62,span:.06}),
  ];
}

function dslWan(annex) {
  return [
    part('DSL WAN','RJ-11 · Annex ' + annex,
      'Match the router’s VDSL/ADSL variant to the provider line and handoff standard.',
      {connector:'RJ-11',role:'data',x:-.57,y:-.53,span:.08}),
    part('10G / XGS-PON WAN','1 × SFP+ cage',
      'Use the SFP-10G-T-X module for a 10GBASE-T handoff or the SFP-10G-ONT20-I module for a compatible XGS-PON service.',
      {connector:'SFP+',role:'data',x:.48,y:.45,span:.09}),
  ];
}

const small8100 = dimensions(10.8,7.8,1.09);
const wide8100 = dimensions(12.7,6.9,1.09);
const module8100 = dimensions(12.7,8.5,1.57);
const cellularChassis8100 = dimensions(10.8,7.8,1.57);
const gigabitLan = 'Connect branch endpoints or a switch. The LAN bank provides local Ethernet access.';
const flex = 'Configure these flex ports for Layer 2 switching or Layer 3 routing according to the branch design.';
const gigabitWan = 'Connect the provider Ethernet handoff or an upstream gateway.';

function secure8100(name,purpose,dimensions,{lan=2,wan='gigabit',annex,cellular=false,slot=false,poe=false}={}) {
  const compact = lan === 2;
  const combined = wan === 'combo';
  const watts = poe ? '150 W' : compact && wan === 'gigabit' ? '30 W or 66 W' : '66 W';
  const lanNote = poe ? gigabitLan + ' With the PoE adapter, the platform supplies up to four PoE or two PoE+ connections.' : gigabitLan;
  const parts = [
    copper('Gigabit LAN',lan,'1G',lanNote,{x:-.35,span:compact ? .10 : .25,rows:2}),
    copper('Gigabit flex ports',2,'1G',flex,{x:compact ? -.14 : -.04,span:.082,rows:2}),
    combo(combined ? 2 : 1,{x:.22,span:combined ? .17 : .082}),
  ];
  if (annex) parts.push(...dslWan(annex));
  if (wan === 'gigabit') parts.push(copper('Copper WAN',1,'1G',gigabitWan,{x:.48,y:.45,span:.09}));
  if (wan === 'tenGigabit') parts.push(copper('Copper WAN',1,'10G',gigabitWan,{x:.48,y:.45,span:.09}));
  parts.push(
    consolePort({x:.71,y:.48}),
    storage({x:.71,y:-.48}),
    adapter(watts,{x:-.75}),
    status('rear',2,'Check basic system health and whether at least one VPN tunnel is up from the rear panel.'),
  );
  if (slot) parts.push(pim({x:.49,y:-.55,span:.19,moduleHeight:.35}));
  if (cellular) parts.push(...cellular8100());
  return router('secure8100',name,purpose,annex || wan === 'tenGigabit' ? data8100 : chassis8100,dimensions,parts);
}

const compact8200 = dimensions(10.8,7.2,1.10);
const desktop8200 = dimensions(12.7,8.5,1.61);
const branch8231 = dimensions(12.23,8.1,1.14);
const branch8235 = dimensions(12.7,8.9,1.65);
const rack8200 = {...dimensions(17.25,11.81,1.73,'Rack mount'),rackUnits:1};
const nodeDimensions = dimensions(8.23,13.82,1.62,'UCS XE9305 node slot');

function rear(placement) {
  return {side:'rear',...placement};
}

function secure8211() {
  return router('secure8200','C8211-G2',
    'Connect a small branch through two Gigabit combo WAN links, two LAN ports and two configurable flex ports.',
    chassis8200,compact8200,[
      copper('Gigabit LAN',2,'1G',gigabitLan,rear({x:-.43,span:.14,rows:2})),
      copper('Gigabit flex ports',2,'1G',flex,rear({x:-.16,span:.14,rows:2})),
      combo(2,rear({x:.27,span:.23})),
      consolePort(rear({x:.66,y:.48})),
      storage(rear({x:.66,y:-.48})),
      adapter('30 W',rear({x:-.77})),
      status('front',1,'Check the router’s overall state without accessing the rear connections.'),
    ]);
}

function desktopSecure8200(name,purpose,{tenGigCopper=false,multigig=false,powered=false}={}) {
  const lanSpeed = powered ? '2.5G' : '1G';
  const uplink = rear({x:.32,y:.48,span:.17});
  const flexNote = powered ? flex + ' Ports 4 and 5 can supply PoE+ on a PoE-equipped chassis.' : flex;
  let wanNote = gigabitWan;
  if (multigig) {
    wanNote += powered
      ? ' Ports 6 and 7 support UPOE+ with the PoE hardware. The shared PoE budget is 120 W.'
      : ' Port 7 can supply up to 30 W with the optional 115 W adapter.';
  }
  const parts = [
    copper('LAN Ethernet',4,lanSpeed,gigabitLan,rear({x:-.43,span:.17,rows:2})),
    copper('Flex Ethernet',2,multigig ? '2.5G' : '1G',flexNote,rear({x:-.11,span:.10,rows:2})),
    copper('Copper WAN',2,multigig ? '2.5G' : '1G',wanNote,rear({x:.11,span:.10,rows:2})),
    tenGigCopper ? copper('10G copper WAN',2,'10G',gigabitWan,uplink) : fiberWan('Optical-capable WAN',uplink),
    management(rear({x:.56,y:.48})),
    consolePort(rear({x:.76,y:.48}),powered),
    storage(rear({x:.76,y:-.50})),
    status('front',1,'Check the router’s overall state without accessing the rear connections.'),
  ];
  if (powered) {
    parts.push(
      adapter('66 W or 230 W',rear({x:-.80}),6,'Use the standard adapter for system power. The 230 W adapter and factory-installed PoE daughter card enable power delivery to endpoints.'),
      pim(rear({x:.43,y:-.55,span:.20,moduleHeight:.34})),
    );
  } else if (multigig) {
    parts.push(adapter('66 W or 115 W',rear({x:-.80}),4,'Use the 66 W adapter for system power, or the 115 W adapter when powering a supported endpoint on port 7.'));
  } else {
    parts.push(adapter('66 W',rear({x:-.80})));
  }
  return router('secure8200',name,purpose,chassis8200,powered ? branch8235 : multigig ? branch8231 : desktop8200,parts);
}

function expandable8200(name,purpose) {
  return router('secure8200',name,purpose,chassis8200,rack8200,[
    fiberWan('Optical-capable WAN',{x:.56,y:.50,span:.15}),
    copper('Multigigabit copper WAN',2,'2.5G',
      'Connect an upstream Ethernet handoff. Two ports support UPOE+ with the optional PoE supply and a shared 120 W budget.',
      {x:.32,y:.50,span:.15}),
    management({x:.08,y:.46}),
    consolePort({x:.32,y:-.49},true),
    storage({x:.08,y:-.49}),
    pim({x:-.72,span:.19,moduleHeight:.73}),
    part('Network interface module','1 × NIM bay',
      'Install a supported NIM to add Ethernet, switching or another branch interface.',
      {connector:'NIM',role:'expansion',x:-.30,span:.23,moduleHeight:.73}),
    part('Optional internal storage','E1.S expansion slot',
      'Fit a supported E1.S storage module when the deployment requires additional storage.',
      {connector:'E1.S',role:'drive',x:.80,span:.11,moduleHeight:.46}),
    power('Primary power','AC inlet · internal 140 W supply','Connect the rack’s AC feed to the fixed internal supply.',rear({x:.74,span:.16})),
    power('Optional redundant power','External AC/DC or DC/DC adapter',
      'Connect a supported 150 W secondary adapter when a separate input feed is required.',rear({x:.31,span:.15})),
    power('Optional PoE power','External 150 W PoE adapter',
      'Connect the optional PoE supply and supported PoE daughter card to deliver power through the designated copper ports.',rear({x:-.03,span:.15})),
  ]);
}

function secureRouterNode() {
  return router('secure8200','C8255-G2-UCSXE',
    'Add branch routing and switching to a Cisco UCS XE9305 Unified Edge chassis. The node occupies one slot and takes its power from the chassis.',
    ucsNode,nodeDimensions,[
      copper('Gigabit LAN with PoE+',14,'1G','Ports 0–13 supply up to 30 W each within the shared 360 W PoE budget.',
        {x:-.37,span:.47,rows:2}),
      copper('Multigigabit LAN/WAN with UPOE+',4,'2.5G','Ports 14–17 supply up to 90 W each within the shared 360 W PoE budget.',
        {x:.30,span:.14,rows:2}),
      fiberWan('Optical-capable flex ports',{x:.56,span:.12,rows:2}),
      management({x:.81,y:.48}),
      consolePort({x:.81,y:-.48}),
      part('UCS chassis connection','Rear chassis interface',
        'Seat the node in its supported slot to connect chassis power, data, and management planes.',
        {side:'rear',connector:'Chassis interface',role:'expansion',x:0,span:.58,moduleHeight:.42}),
    ]);
}

export const enterpriseSecureEdgeModels = [
  secure8100('C8130-G2','Build a compact branch with four local Gigabit copper ports and two Gigabit WAN interfaces.',small8100),
  secure8100('C8130H-G2','Connect a compact site to a 10G copper handoff and keep a separate Gigabit combo WAN interface.',small8100,{wan:'tenGigabit'}),
  secure8100('C8130-VAI-G2','Connect a small site that uses an Annex B/J DSL line, with an alternate XGS-PON or Ethernet handoff.',small8100,{annex:'B/J'}),
  secure8100('C8130-VAP-G2','Connect a small site that uses an Annex A DSL line, with an alternate XGS-PON or Ethernet handoff.',small8100,{annex:'A'}),
  secure8100('C8131-G2','Use the six-interface compact Gigabit chassis with 8 GB of memory for branch routing and security services.',small8100),
  secure8100('C8140-G2','Use a wider branch chassis for eight local Gigabit copper ports and two Gigabit combo WAN interfaces.',wide8100,{lan:6,wan:'combo'}),
  secure8100('C8151-G2','Add a pluggable cellular WAN path to a branch with two Gigabit combo WAN ports and eight local Gigabit ports.',module8100,{lan:6,wan:'combo',slot:true}),
  secure8100('C8151-CVAI-G2','Combine an Annex B/J DSL service and an embedded cellular backup in a branch with eight local copper ports.',
    cellularChassis8100,{lan:6,annex:'B/J',cellular:true}),
  secure8100('C8151-CVAP-G2','Combine an Annex A DSL service and an embedded cellular backup in a branch with eight local copper ports.',
    cellularChassis8100,{lan:6,annex:'A',cellular:true}),
  secure8100('C8151H-C-G2','Pair a 10GBASE-T wired handoff with embedded 5G RedCap and a Gigabit combo WAN option.',
    cellularChassis8100,{lan:6,wan:'tenGigabit',cellular:true}),
  secure8100('C8161-G2','Power compatible endpoint devices and add pluggable cellular WAN to a branch with two Gigabit combo WAN interfaces.',
    module8100,{lan:6,wan:'combo',slot:true,poe:true}),
  secure8211(),
  desktopSecure8200('C8221L-G2','Connect a branch to two 10G copper WAN links alongside eight Gigabit copper interfaces.',{tenGigCopper:true}),
  desktopSecure8200('C8221-G2','Use two 1/10G optical-capable uplinks and eight Gigabit copper ports in a compact secured branch.'),
  desktopSecure8200('C8225-G2','Use the optical-capable compact branch chassis with 16 GB of memory for the higher-scale model.'),
  desktopSecure8200('C8231-G2','Combine two 1/10G optical-capable uplinks with four multigigabit and four Gigabit copper links.',{multigig:true}),
  desktopSecure8200('C8235-G2','Use eight multigigabit copper links, optional endpoint power, and a cellular module bay at the branch edge.',{multigig:true,powered:true}),
  expandable8200('C8231-E-G2','Fit a NIM and a cellular PIM in a 1 RU branch router with 8 GB of memory.'),
  expandable8200('C8235-E-G2','Fit a NIM and a cellular PIM in the higher-scale 1 RU branch model with 16 GB of memory.'),
  secureRouterNode(),
];
