const hardwareGuide = 'https://www.cisco.com/c/en/us/td/docs/cable/cbr/installation/guide/b_cbr_hardware_installation_guide/what_is_cbr.html';
const dpicGuide = 'https://www.cisco.com/c/en/us/td/docs/cable/cbr/configuration/guide/b_cbr_docsis_full_book_xe17_15/m_managing_2x100g_dpic.html';

function part(label,detail,note,connector,geometry) {
  return {
    entry:[label,detail,note],
    bank:{connector,role:'data',side:'front',count:1,...geometry},
  };
}

function card(name,purpose,source,dimensions,parts,path) {
  return {
    parentId:'cbr8',
    product:{id:name.toLowerCase(),name,purpose,source},
    path,
    interfaces:parts.map(({entry})=>entry),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function indicators(label,detail,note,count,x,y,span) {
  return part(label,detail,note,'LED',{role:'indicator',count,x,y,span});
}

const rfSize = {widthInches:11.8,heightInches:1.5,depthInches:7.8};
const dpicSize = {widthInches:10.96,heightInches:1.43,depthInches:7.32};
const rfStatus = indicators('Card indicators','STATUS · PROTECT · REPLACE',
  'Read the card condition, protection state, and replacement status from these three indicators.',
  3,.80,0,.13);
const localPath = ['Provider IP network','cBR-8 DOCSIS MAC/PHY line card','RF PIC','Coax distribution','Cable modem'];
const remotePath = ['cBR-8 DOCSIS MAC line card','Digital PIC','Ethernet CIN','Remote PHY device','Coax distribution'];
const wanPath = ['cBR-8 supervisor','Supervisor PIC','Provider IP network'];
const dpicTraffic = 'Carry DEPI downstream traffic, UEPI upstream traffic, and GCP control over the Ethernet CIN. Route DHCP, SSH, and upstream spectrum capture traffic through another router.';

function rfCluster(label,range,band,note,x) {
  return part(label,'8 × ' + band + ' RF paths · ' + range + ' · UCH.8 cluster',
    note,'UCH.8',{role:'rf',x,y:0,span:.22,rowSpacing:.89});
}

const through = card('CBR-RF-PIC',
  'Connect a local DOCSIS MAC/PHY line card to coax using three grouped RF harnesses. The line card performs the PHY conversion in this headend design.',
  hardwareGuide,rfSize,[
    rfCluster('Downstream RF','DS0–DS7','50–1200 MHz',
      'The red multi-coax harness carries the eight downstream RF outputs toward the HFC plant.',-.62),
    rfCluster('Upstream RF group 1','US0–US7','5–204 MHz',
      'The first blue multi-coax harness carries eight upstream RF returns from the HFC plant to the local PHY.',-.10),
    rfCluster('Upstream RF group 2','US8–US15','5–204 MHz',
      'The second blue multi-coax harness carries eight further upstream RF returns to the local PHY.',.42),
    rfStatus,
  ],localPath);

const protect = card('CBR-RF-PROT-PIC',
  'Pair this card with the protection line card to provide N+1 redundancy in a local RF configuration. When the protect line card takes over, RF goes through the chassis midplane to the working RF Through PIC and its existing coax harnesses.',
  hardwareGuide,rfSize,[rfStatus],
  ['Protect DOCSIS line card','RF Protect PIC','RF midplane','RF Through PIC','Existing coax harnesses']);

const dpic10 = card('CBR-DPIC-8X10G',
  'Connect a cBR-8 Remote PHY MAC line card to Remote PHY nodes or shelves through eight 10 GbE cages. The Remote PHY device terminates the coax plant.',
  dpicGuide,dpicSize,[
    part('Remote PHY Ethernet','8 × 10 GbE SFP+',
      dpicTraffic + ' Cisco documents 4+4 link protection for this card.',
      'SFP+',{count:8,x:0,y:0,span:.69}),
    indicators('Card indicators','STATUS · REPLACE',
      'Read the DPIC health and replacement indicators. Each optical cage also has a link status indicator.',
      2,.82,0,.075),
  ],remotePath);

const dpic100 = card('CBR-DPIC-2X100G',
  'Connect the CBR-CCAP-LC-G2-R Remote PHY MAC line card to the Ethernet CIN. The two cages support a protected 100 GbE path or eight breakout 10 GbE lanes.',
  dpicGuide,dpicSize,[
    part('QSFP 0','1 × QSFP cage · 100 GbE or four 10 GbE lanes',
      'In 100G mode this is the active link by default. ' + dpicTraffic,
      'QSFP28',{x:-.22,y:0,span:.18}),
    part('QSFP 1','1 × QSFP cage · 100 GbE standby or four 10 GbE lanes',
      'In 100G mode enable link redundancy to use this cage as the second link. In 10G mode the two cages provide four breakout lanes each.',
      'QSFP28',{x:.20,y:0,span:.18}),
    indicators('Card indicators','STATUS · REPLACE',
      'Read the DPIC health and replacement indicators. The per-cage link indicators follow the chosen 100G or 10G mode.',
      2,.82,0,.075),
  ],remotePath);

function supervisorPic(highCapacity) {
  const name = highCapacity ? 'CBR-2X100G-PIC' : 'CBR-SUP-8X10G-PIC';
  const dimensions = highCapacity
    ? {widthInches:11.79,heightInches:2.82,depthInches:8.1}
    : {widthInches:11.8,heightInches:2.8,depthInches:7.82};
  const speed = highCapacity ? '2 × 100 GbE QSFP28' : '8 × 10 GbE SFP+';
  const role = highCapacity ? 'the 250G supervisor' : 'the compatible 160G supervisor';
  return card(name,
    'Connect ' + role + ' to the provider IP network. This rear Supervisor PIC also carries out-of-band management, local serial access, and dedicated timing connections.',
    hardwareGuide,dimensions,[
      part('Provider WAN backhaul',speed,
        'Connect the supervisor to an upstream provider switch or router.' +
          (highCapacity ? ' Use supported optics or a compatible four-lane 10 GbE breakout per cage.' : ''),
        highCapacity ? 'QSFP28' : 'SFP+',{
          count:highCapacity ? 2 : 8,x:highCapacity ? -.24 : -.01,y:.58,span:highCapacity ? .31 : .64,
        }),
      part('Management Ethernet','2 × NME RJ-45 Gigabit Ethernet sockets',
        'Use the designated NME socket for the management network. Cisco lists the other socket as reserved.',
        'RJ-45',{role:'management',count:2,x:.04,y:-.25,span:.18}),
      part('DOCSIS timing reference','2 × RJ-45 DTI ports',
        'Connect to a DOCSIS Timing Interface reference server when the deployment uses DTI.',
        'RJ-45',{role:'timing',count:2,x:-.29,y:-.25,span:.16}),
      part('Local console','1 × RJ-45 RS-232 console',
        'Connect a serial terminal for local administrative access.',
        'RJ-45',{role:'console',x:.34,y:-.25,span:.075}),
      part('Auxiliary console','1 × AUX serial port',
        'Connect a terminal server for remote serial administration.',
        'RJ-45',{role:'console',x:.54,y:-.25,span:.075}),
      part('Reserved timing connectors','1 PPS and 10 MHz' + (highCapacity ? '' : ' plus GPS'),
        'These physical timing positions are reserved in the hardware guide. Use a documented supported clocking method for the installation.',
        'Coax',{role:'expansion',count:highCapacity ? 2 : 3,x:-.70,y:-.25,span:highCapacity ? .15 : .22}),
      part('Reserved CM/DTP port','1 × CM/DTP position',
        'The hardware guide marks this position as reserved.',
        'RJ-45',{role:'expansion',x:.73,y:-.25,span:.076,moduleHeight:.20}),
      ...(highCapacity ? [
        part('Time of Day port','1 × dedicated ToD timing port',
          'The ToD position is separate from the Ethernet and serial administration ports.',
          'Timing connector',{role:'timing',x:.46,y:.56,span:.10}),
      ] : []),
      indicators('Card indicators','Supervisor PIC status indicators',
        'Use the panel indicators to identify PIC, backhaul, and management status.',
        3,.81,.58,.13),
    ],wanPath);
}

export const cbrCardModels = [through,protect,dpic10,dpic100,supervisorPic(false),supervisorPic(true)];
