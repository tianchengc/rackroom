const docs = {
  fex:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus2000/hw/installation/guide/nexus_2000_hig/overview_all.html',
  bladeFex:'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-b22-blade-fabric-extender/data_sheet_c78-685265.html',
  nexus5000:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus5000/hw/installation/guide/nexus_5000_hig/overview5500.html',
  nexus5600:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus5600/hw/installation/guide/n56k_hig/chap1overview.html',
  nexus6000:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus6000/hw/installation/guide/nexus_6000_hig/overview.html',
  nexus6001:'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-6001-switch/data_sheet_c78-726128.html',
};

const matchAirflow = 'Match the airflow direction on all installed supplies and fans to the rack design.';
const matchPower = 'Check the power supply type and feed arrangement for the installed chassis.';
const fcoeNote = 'Fibre Channel over Ethernet (FCoE) carries storage frames over Ethernet. A native Fibre Channel port uses a different port mode.';
const fexPath = ['Server network adapter','FEX host interface','Fabric link','Parent Nexus switch','Data-center network'];
const switchPath = ['Server Ethernet or storage','Nexus port or expansion module','NX-OS forwarding','Upstream Ethernet or storage network'];
const fexHostNote = 'Connect the server here. The parent switch provides configuration and forwarding for this extended host interface.';
const fexUplinkNote = 'Connect a supported parent switch and configured fabric interface. Confirm fabric association and the usable host ports on the parent.';

function part(label,detail,note,connector,{side='front',role='data',count=1,x=0,...geometry}={}) {
  return {
    detail:[label,detail,note],
    bank:{side,role,count,connector,x,...geometry},
  };
}

function portBank(label,count,connector,speed,note,geometry) {
  return part(label,count+' × '+connector+' · '+speed,note,connector,{count,rows:2,...geometry});
}

function model(parentId,pid,label,purpose,source,dimensions,parts,path=switchPath) {
  return {
    parentId,
    product:{id:pid.toLowerCase(),name:'Cisco Nexus '+label+' · '+pid,purpose,source},
    path,
    interfaces:parts.map(({detail})=>detail),
    panel:{faceplate:{widthInches:17.3,...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function power(count,geometry,note=matchPower+' '+matchAirflow) {
  return part('Power supply bays',count+' replaceable supply positions',note,'Power supply bay',
    {role:'power',count,moduleHeight:.62,...geometry});
}

function fan(count,geometry,note=matchAirflow) {
  return part(count===1?'Fan tray':'Fan modules',count===1?'One replaceable cooling tray':count+' replaceable fan modules',note,
    count===1?'Fan tray':'Fan module',{role:'expansion',count,moduleHeight:.63,...geometry});
}

function management(count,geometry) {
  return part('Out-of-band management',count+' × RJ-45 Ethernet','Use the dedicated network management interface for NX-OS operations.',
    'RJ-45',{role:'management',count,...geometry});
}

function consolePort(geometry) {
  return part('Serial console','RJ-45 · RS-232','Use the serial console for local access.',
    'RJ-45',{role:'console',...geometry});
}

function usb(geometry) {
  return part('USB service port','USB Type-A','Attach supported removable storage for maintenance files.',
    'USB Type-A',{role:'storage',...geometry});
}

function coolingFace(supplies,fans,{hasUsb=true,powerNote,fanNote}={}) {
  const geometry = supplies>2
    ? {x:-.49,y:-.42,span:.43,rows:supplies===6?2:1,moduleHeight:.24,rowSpacing:.31}
    : {x:-.68,span:.29};
  const fanGeometry = supplies>2 ? {x:.32,y:.04,span:.29,moduleHeight:.56} : {x:.10,span:.42};
  return [
    power(supplies,geometry,powerNote),
    fan(fans,fanGeometry,fanNote),
    management(1,{x:.72,y:.43,span:.067}),
    consolePort({x:.72,y:-.43,span:.067}),
    ...(hasUsb?[usb({x:.90,y:.02,span:.056})]:[]),
  ];
}

function expansion(count,label,note,geometry) {
  return part(label,count+(count===1?' module bay':' module bays'),note,'Expansion module bay',
    {side:'rear',role:'expansion',count,...geometry});
}

function fexConsole(side) {
  return part('Local FEX service connector','HDMI-shaped console or management connector',
    'Use the model-specific service interface. Normal FEX operations and host configuration are on the parent switch.',
    'HDMI',{side,role:'console',x:side==='rear'?.52:-.88,span:.085});
}

function fex(modelName,pid,{hosts,medium,speed,linkCount,linkType,depth=17.7,fanCount=1,consoleSide='front',
  fcoe=false,module=false,purpose,dualRate=false,unified=false}) {
  const hostNote = unified
    ? 'A supported parent can configure up to 24 of these cages for 2/4/8/16G native Fibre Channel, or provide FCoE over Ethernet.'
    : fcoe ? 'A supported parent and configuration can also carry FCoE.' : '';
  const hostBank = portBank(unified?'Unified-capable host cages':'Host-facing ports',hosts,medium,speed,
    [fexHostNote,hostNote].filter(Boolean).join(' '),{x:-.13,span:.61});
  const fabricRate = linkType==='QSFP+'?'40 GbE':'10 GbE';
  const back = [
    power(2,{side:'rear',span:consoleSide==='rear'?.27:.34,spread:.77},
      (modelName==='2148T'?'Use supported 2148T AC supplies and compatible feeds.':'Fit the supported AC or DC module and check the model-specific airflow option.')),
    fan(fanCount,{side:'rear',x:consoleSide==='rear'?-.10:0,span:consoleSide==='rear'?.42:.48},
      modelName==='2148T'?'Cooling uses one removable fan tray.':matchAirflow),
  ];
  if (consoleSide==='rear') back.push(fexConsole('rear'));
  const fabric = dualRate
    ? [
      portBank('Dedicated fabric uplinks',2,'QSFP+','40 GbE',
        fexUplinkNote+' These two ports are reserved for the upstream fabric.',{role:'uplink',x:.57,span:.10}),
      portBank('Flexible fabric interfaces',4,'QSFP+','40 GbE',
        'Check the documented role and compatible optics on the selected interface before planning breakout or fabric links.',
        {role:'uplink',x:.80,span:.11}),
    ]
    : [portBank(module?'Fabric uplink module':'Fabric uplinks',linkCount,linkType,fabricRate,
      fexUplinkNote+(linkType==='QSFP+'?' Check breakout and the qualified transceiver for the selected parent.':''),
      {role:'uplink',x:.69,span:.24})];
  return model('nexus2000',pid,modelName,purpose,docs.fex,
    {rackUnits:1,heightInches:1.72,depthInches:depth},[
      ...(consoleSide==='front'?[fexConsole('front')]:[]),hostBank,...fabric,...back,
    ],fexPath);
}

function b22(name,pid,chassis,hosts,speed,[widthInches,heightInches,depthInches]) {
  return model('nexus2000',pid,name,'Extend '+chassis+' blade interfaces into a supported parent Nexus switch.',docs.bladeFex,
    {heightInches,widthInches,depthInches,mounting:chassis+' blade I/O bay'},[
      portBank('Parent fabric uplinks',8,'SFP+','10 GbE',fexUplinkNote,
        {role:'uplink',x:.08,span:.78,rows:1}),
      part('Blade chassis midplane',hosts+' internal '+speed+' server links',
        'The blade enclosure supplies power and provides the internal links to its servers. Insert the module into the supported I/O bay.',
        'Blade midplane connector',{side:'rear',role:'expansion',span:.64,moduleHeight:.58}),
    ],['Blade server','Enclosure midplane','B22 fabric uplink','Parent Nexus switch','Data-center network']);
}

const gigabitCopper = {medium:'RJ-45',speed:'100 Mbps / 1 GbE',linkType:'SFP+'};
const tenGigabitCopper = {medium:'RJ-45',speed:'1/10GBASE-T',linkType:'SFP+',fcoe:true};
const tenGigabitOptical = {medium:'SFP+',speed:'1/10 GbE',linkType:'SFP+',fcoe:true};
const qsfpFabric = {linkType:'QSFP+',consoleSide:'rear',fanCount:3};
const fabricExtenders = [
  fex('2148T','N2K-C2148T',{...gigabitCopper,speed:'1000BASE-T',hosts:48,linkCount:4,depth:20,
    purpose:'Extend 1 GbE copper server interfaces over four 10 GbE fabric links.'}),
  fex('2224TP','N2K-C2224TP-1GE',{...gigabitCopper,hosts:24,linkCount:2,
    purpose:'Attach up to 24 copper servers to a parent Nexus switch through two fabric cages.'}),
  fex('2248TP','N2K-C2248TP-1GE',{...gigabitCopper,hosts:48,linkCount:4,
    purpose:'Extend a rack of 100 Mbps or 1 GbE hosts through 10 GbE fabric links.'}),
  fex('2248TP-E','N2K-C2248TP-E',{...gigabitCopper,hosts:48,linkCount:4,
    purpose:'Trace a 1 GbE host interface to the Nexus parent through the four separate SFP+ fabric ports.'}),
  fex('2232PP','N2K-C2232PP-10GE',{...tenGigabitOptical,hosts:32,linkCount:8,
    purpose:'Extend 1/10 GbE server ports with SFP-family media over eight 10 GbE fabric cages.'}),
  fex('2232TM','N2K-C2232TM',{...tenGigabitCopper,hosts:32,linkCount:8,module:true,
    purpose:'Connect copper 1/10 GbE hosts and trace their traffic through the fitted uplink module.'}),
  fex('2232TM-E','N2K-C2232TM-E',{...tenGigabitCopper,speed:'100 Mbps / 1/10GBASE-T',hosts:32,linkCount:8,module:true,
    purpose:'Connect copper hosts at 100 Mbps, 1 GbE or 10 GbE through the fitted SFP+ fabric module.'}),
  fex('2248PQ','N2K-C2248PQ',{...tenGigabitOptical,...qsfpFabric,consoleSide:'front',fanCount:4,hosts:48,linkCount:4,
    purpose:'Aggregate 48 host-facing SFP+ ports into four QSFP+ fabric uplinks.'}),
  fex('2332TQ','N2K-C2332TQ',{...tenGigabitCopper,...qsfpFabric,speed:'100 Mbps / 1/10GBASE-T',hosts:32,linkCount:4,depth:14.05,
    purpose:'Bring a rack of copper hosts to a parent switch over 40 GbE fabric uplinks.'}),
  fex('2348TQ','N2K-C2348TQ',{...tenGigabitCopper,...qsfpFabric,speed:'100 Mbps / 1/10GBASE-T',hosts:48,depth:17.07,dualRate:true,
    purpose:'Separate copper server ports from the dedicated and flexible QSFP+ fabric interfaces.'}),
  fex('2348TQ-E','N2K-C2348TQ-E',{...tenGigabitCopper,...qsfpFabric,speed:'100 Mbps / 1/10GBASE-T',hosts:48,depth:17.07,dualRate:true,
    purpose:'Verify the parent and NX-OS support for the enhanced 2348TQ model before attaching its 40 GbE fabric links.'}),
  fex('2348UPQ','N2K-C2348UPQ',{...tenGigabitOptical,...qsfpFabric,hosts:48,linkCount:6,depth:14.05,unified:true,
    purpose:'Extend 48 host cages over up to six 40 GbE fabric interfaces. Native Fibre Channel depends on a compatible parent and supported port mode.'}),
  b22('B22HP','N2K-B22HP','HP BladeSystem',16,'1/10GBASE-KR',[7.5,1.1,10.5]),
  b22('B22F','N2K-B22F','Fujitsu PRIMERGY',16,'10GBASE-KR',[7.5,1.1,10.5]),
  b22('B22IBM','N2K-B22IBM','IBM Flex System',14,'1/10GBASE-KR',[11.7,1.2,15.8]),
  b22('B22DELL','N2K-B22DELL-P','Dell PowerEdge M1000e',16,'1/10GBASE-KR',[10.04,1.16,10.73]),
];

const gemNote = 'The installed Generic Expansion Module determines which additional Ethernet, FCoE, native Fibre Channel, or Layer 3 functions are available.';
const lemNote = 'Populate a supported Line-card Expansion Module, then check its native modes, optics, and software support.';
const unifiedNote = 'Check the configured port mode before attaching the optic. Native Fibre Channel and Ethernet are different port modes.';
const crossConnectNote = 'These jacks are internal cross-connect connections. Use the separately labeled management or serial console port for operations.';

function crossConnect(geometry) {
  return part('Internal cross-connect','2 × RJ-45',crossConnectNote,'RJ-45',{role:'management',count:2,rows:2,...geometry});
}

function nexus50x0(name,pid,{rackUnits,ports,gems,fans}) {
  return model('nexus5000',pid,name,'Connect legacy 10 GbE and FCoE hosts. Native Fibre Channel is provided by a compatible expansion module.',
    docs.nexus5000,{rackUnits,heightInches:rackUnits===1?1.72:3.47,depthInches:30},[
      portBank('Fixed Ethernet and FCoE ports',ports,'SFP+','10 GbE',
        fcoeNote+' Selected fixed ports also support Gigabit Ethernet.',{side:'rear',x:-.26,y:-.33,span:.435}),
      expansion(gems,'Optional uplink GEM',gemNote,{x:.47,y:rackUnits===1?-.30:.46,span:rackUnits===1?.23:.49,moduleHeight:.35}),
      crossConnect({side:'rear',x:-.92,y:.04,span:.044,rowSpacing:.43}),
      management(2,{side:'rear',x:-.81,y:.04,span:.044,rows:2,rowSpacing:.43}),
      consolePort({side:'rear',x:.76,y:.07,span:.058}),
      part('AC input connectors','2 × rear AC power inlets','Feed the front-service power modules from the rear connections.',
        'IEC C14',{side:'rear',role:'power',count:2,rows:2,x:.90,span:.07,rowSpacing:.45}),
      power(2,{x:-.65,span:.31},'The modules are serviced from the fan side. Connect the separate AC inlets on the data-port side.'),
      fan(fans,{x:.30,span:.55},'The documented airflow is fan-side intake and port-side exhaust.'),
    ]);
}

function n55Services(fans,hasUsb=true) {
  return [
    ...coolingFace(2,fans,{hasUsb}),
    crossConnect({x:.58,y:0,span:.055,rowSpacing:.43}),
  ];
}

function nexus5548(up) {
  const modelName = up?'5548UP':'5548P';
  return model('nexus5000','N5K-C'+modelName,modelName,up
    ? 'Converge Ethernet and storage through fixed unified ports or a fitted expansion module.'
    : 'Attach 10 GbE and FCoE hosts at the top of the rack. Check the installed module for available expansion port modes.',
  docs.nexus5000,{rackUnits:1,heightInches:1.72,depthInches:29.5},[
    portBank(up?'Fixed unified ports':'Fixed Ethernet and FCoE ports',32,'SFP+',up?'1/10 GbE or 1/2/4/8G native FC':'1/10 GbE',
      up?unifiedNote:fcoeNote,{side:'rear',x:-.32,span:.59}),
    expansion(1,'Optional uplink GEM',gemNote,{x:.64,span:.30,moduleHeight:.74}),
    ...n55Services(2),
  ]);
}

function nexus5596(copper) {
  const modelName = copper?'5596T':'5596UP';
  const data = copper
    ? [
      portBank('Fixed copper Ethernet ports',32,'RJ-45','1/10GBASE-T',
        'Use supported copper cabling. Cisco specifies a maximum 30 m for FCoE over these 10GBASE-T ports.',
        {side:'rear',x:-.28,y:-.51,span:.58}),
      portBank('Fixed optical unified ports',16,'SFP+','1/10 GbE or 1/2/4/8G native FC',
        unifiedNote,{side:'rear',x:.64,y:-.51,span:.26}),
    ]
    : [portBank('Fixed unified ports',48,'SFP+','1/10 GbE or 1/2/4/8G native FC',
      unifiedNote,{side:'rear',y:-.51,span:.90})];
  return model('nexus5000','N5K-C'+modelName,modelName,copper
    ? 'Aggregate copper Ethernet and converged storage using separate fixed copper and optical groups.'
    : 'Aggregate 48 fixed unified ports and expand density or services through three independent GEM positions.',
  docs.nexus5000,{rackUnits:2,heightInches:3.47,depthInches:29.5},[
    ...data,
    expansion(3,'Optional GEM2 slots',gemNote,{y:.57,span:.91,moduleHeight:.38}),
    ...n55Services(4),
  ]);
}

const nexus5000 = [
  nexus50x0('5010','N5K-C5010P-BF',{rackUnits:1,ports:20,gems:1,fans:2}),
  nexus50x0('5020','N5K-C5020P-BF',{rackUnits:2,ports:40,gems:2,fans:5}),
  nexus5548(false),nexus5548(true),nexus5596(false),nexus5596(true),
];

function nexus5672(sixteenG) {
  const name = sixteenG?'5672UP-16G':'5672UP';
  return model('nexus5600','N5K-C'+name,name,sixteenG
    ? 'Converge Ethernet and native 16G Fibre Channel on a compact platform with a separate 24-port unified bank.'
    : 'Attach Ethernet and storage hosts through 48 SFP+ cages, including a 16-port unified bank and separate 40 GbE uplinks.',
  docs.nexus5600,{rackUnits:1,heightInches:1.75,depthInches:30},[
    portBank(sixteenG?'Slot 1 Ethernet ports':'Ethernet ports 1–32',sixteenG?24:32,'SFP+','1/10 GbE',
      'These fixed ports carry Ethernet. Use the qualified unified bank for native Fibre Channel.',
      {side:'rear',x:sixteenG?-.58:-.47,span:sixteenG?.31:.46}),
    portBank(sixteenG?'Slot 2 unified ports':'Unified ports 33–48',sixteenG?24:16,'SFP+',
      sixteenG?'10 GbE or 4/8/16G native FC':'1/10 GbE or 4/8G native FC',
      unifiedNote+(sixteenG?' The supported FC ranges are 2/1–2/24 or 2/13–2/24.':' An FC range must end at port 48.'),
      {side:'rear',x:sixteenG?.12:.29,span:sixteenG?.32:.25}),
    portBank('Fixed fabric uplinks',6,'QSFP+','40 GbE','Patch these dedicated Ethernet uplinks to the aggregation or fabric peer.',
      {side:'rear',role:'uplink',x:.75,span:.19}),
    ...coolingFace(2,3),
  ]);
}

function nexus56Q(compact) {
  const name = compact?'5624Q':'5648Q';
  return model('nexus5600','N5K-C'+name,name,
    'Expand a 40 GbE rack or aggregation switch with '+(compact?'one':'two')+' additional 12-port module'+(compact?'':'s')+'.',
    docs.nexus5600,{rackUnits:compact?1:2,heightInches:compact?1.75:3.5,widthInches:17.5,depthInches:30},[
      portBank('Fixed Ethernet and FCoE cages',compact?12:24,'QSFP+','40 GbE',fcoeNote,
        {side:'rear',x:compact?-.44:0,y:compact?0:-.48,span:compact?.34:.84}),
      expansion(compact?1:2,'N5600-M12Q GEM slots',
        'Each fitted expansion module provides 12 more 40 GbE or FCoE cages.',{x:compact?.46:0,y:compact?0:.52,
          span:compact?.43:.90,moduleHeight:compact?.67:.37}),
      ...coolingFace(compact?2:4,compact?3:4),
    ]);
}

function nexus56128() {
  return model('nexus5600','N5K-C56128P','56128P','Combine fixed 10 and 40 GbE connections with a choice of two native-FC-capable expansion modules.',
    docs.nexus5600,{rackUnits:2,heightInches:3.5,depthInches:30},[
      portBank('Fixed Ethernet and FCoE ports',48,'SFP+','1/10 GbE',fcoeNote,{side:'rear',x:-.19,y:-.51,span:.73}),
      portBank('Fixed 40 GbE uplinks',4,'QSFP+','40 GbE','Connect Ethernet or FCoE uplinks to compatible upstream equipment.',
        {side:'rear',role:'uplink',x:.76,y:-.51,span:.16}),
      expansion(2,'N56-M24UP2Q GEM slots','Each module adds 24 unified SFP+ ports plus two 40 GbE QSFP+ ports. Use the supported module port range for native Fibre Channel.',
        {y:.54,span:.91,moduleHeight:.37}),
      ...coolingFace(4,4),
    ]);
}

function modular40(parentId,pid,name,hasFixed) {
  return model(parentId,pid,name,hasFixed
    ? 'Aggregate 48 built-in 40 GbE connections and add further capacity in four expansion slots.'
    : 'Build an aggregation switch from up to eight Ethernet, FCoE or compatible unified expansion modules.',
  docs[parentId],{rackUnits:4,heightInches:6.97,depthInches:30},[
    ...(hasFixed?[portBank('Fixed Ethernet and FCoE cages',48,'QSFP+','40 GbE',fcoeNote,
      {side:'rear',y:-.53,span:.88,rows:4,rowSpacing:.095})]:[]),
    expansion(hasFixed?4:8,'Line-card expansion slots',lemNote,
      {y:hasFixed?.55:0,span:.91,rows:2,rowSpacing:hasFixed?.22:.43,moduleHeight:hasFixed?.185:.37}),
    ...coolingFace(6,4,{powerNote:'Six supply positions provide grid redundancy when populated and connected to appropriate independent feeds. '+matchAirflow}),
  ]);
}

function nexus6001(copper) {
  const modelName = copper?'6001T':'6001P';
  return model('nexus6000','N6K-C6001-64'+(copper?'T':'P'),modelName,
    copper?'Attach copper 10 GbE hosts and use separate 40 GbE fabric links.':'Aggregate SFP+ Ethernet hosts and connect to the fabric through fixed 40 GbE uplinks.',
    docs.nexus6001,{rackUnits:1,heightInches:1.75,depthInches:30},[
      portBank('Fixed Ethernet and FCoE ports',48,copper?'RJ-45':'SFP+',copper?'1/10GBASE-T':'1/10 GbE',
        fcoeNote,{side:'rear',x:-.19,span:.73}),
      portBank('Fixed uplinks',4,'QSFP+','40 GbE','Use supported optics or selected 10 GbE breakout modes.',
        {side:'rear',role:'uplink',x:.76,span:.17}),
      ...coolingFace(2,3,{hasUsb:false,powerNote:copper
        ? 'Check the listed power supply compatibility for the 6001T chassis. '+matchAirflow
        : undefined}),
    ]);
}

export const installedNexusAccessModels = [
  ...fabricExtenders,
  ...nexus5000,
  nexus56Q(true),nexus56Q(false),nexus5672(false),nexus5672(true),nexus56128(),
  modular40('nexus5600','N5K-C5696Q','5696Q',false),
  nexus6001(false),nexus6001(true),
  modular40('nexus6000','N6K-C6004-96Q','6004',true),
  modular40('nexus6000','N6004-B-24Q','6004EF',false),
];
