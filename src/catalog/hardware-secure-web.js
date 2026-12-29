const x95 = 'https://www.cisco.com/c/en/us/td/docs/security/content_security/x95_series/hw/guide/wsa/install-wsa-x95/overview.html';
const hardwareRoot = 'https://www.cisco.com/c/en/us/td/docs/security/secure-web/hardware/x96/';
const x96 = hardwareRoot+'swa-x96-install/m-overview.html';
const x98 = hardwareRoot+'swa-x98-install/m-overview.html';
const parentId = 'series-security-web-security-appliance';

const compact = {rackUnits:1,widthInches:16.89,heightInches:1.7,depthInches:29.8};
const large = {rackUnits:2,widthInches:16.9,heightInches:3.4,depthInches:29.5};
const copper = {connector:'RJ-45',media:'RJ-45 · 1 GbE'};
const copper98 = {connector:'RJ-45',media:'RJ-45 · copper Ethernet'};
const fiber95 = {connector:'SFP+',media:'SFP+ · 1/10 GbE optical',
  optics:' Cisco lists GLC-SX-MMD and SFP-10G-SR optics. Match the link rate at both ends.'};
const fiber10g = {connector:'SFP+',media:'SFP+ · 10 GbE optical',
  optics:' Cisco qualifies the SFP-10G-SR optical transceiver.'};

const layouts = {
  compact95:{
    p1:[-.53,.53],p2:[-.44,.53],t1:[-.35,.53],t2:[-.26,.53],
    m1:[-.34,-.54],m2:[-.24,-.54],rpc:[.01,-.54],console:[.11,-.54],
  },
  compact96:{
    p1:[-.85,.48],p2:[-.77,.48],t1:[-.69,.48],t2:[-.61,.48],
    m1:[-.25,-.57],m2:[-.15,-.57],rpc:[-.03,-.57],console:[.08,-.57],
  },
  compact98:{
    p1:[-.84,.46],p2:[-.76,.46],t1:[-.68,.46],t2:[-.60,.46],
    m1:[-.78,-.57],m2:[-.66,-.57],rpc:[-.04,-.57],console:[.06,-.57],
  },
  large95:{
    p1:[-.52,-.30],p2:[-.44,-.30],t1:[-.36,-.30],t2:[-.28,-.30],
    m1:[-.08,-.78],m2:[.02,-.78],rpc:[.22,-.78],console:[.32,-.78],
  },
  large96:{
    p1:[-.59,-.29],p2:[-.51,-.29],t1:[-.43,-.29],t2:[-.35,-.29],
    m1:[-.18,-.78],m2:[-.10,-.78],rpc:[-.02,-.78],console:[.06,-.78],
  },
  fiber95:{
    p1:[-.40,.21],p2:[-.30,.21],t1:[-.40,.63],t2:[-.30,.63],
    m1:[-.40,-.27],m2:[-.30,-.27],rpc:[.23,-.78],console:[.33,-.78],
  },
  fiber96:{
    p1:[-.66,-.24],p2:[-.58,-.24],t1:[-.50,-.24],t2:[-.42,-.24],
    m1:[-.60,.25],m2:[-.51,.25],rpc:[-.02,-.78],console:[.06,-.78],
    unusedData:[-.20,-.78],
  },
  fiber98:{
    p1:[-.51,.46],p2:[-.43,.46],t1:[-.35,.46],t2:[-.27,.46],
    m1:[-.81,.46],m2:[-.70,.46],rpc:[-.03,-.57],console:[.07,-.57],
    unusedData:[-.76,-.57],
  },
};

function part(label,media,note,bank) {
  return {details:[label,media,note],bank:{side:'rear',count:1,...bank}};
}

function port(label,link,note,role,[x,y],extra={}) {
  return part(label,link.media,note+(link.optics ?? ''),{connector:link.connector,role,x,y,span:.040,...extra});
}

function rearPorts(layout,traffic) {
  const parts = [
    port('P1 · Proxy traffic',traffic,
      'Connect the internal client network when both proxy ports are enabled. If the deployment enables P1 alone, it carries client and upstream proxy traffic.',
      'data',layout.p1),
    port('P2 · Proxy egress',traffic,
      'When both proxy ports are enabled, connect P2 to the internet-facing network. Check its upstream route separately from client connectivity to P1.',
      'data',layout.p2),
    port('T1 · Traffic monitor',traffic,
      'Connect a duplex tap for both directions or the outgoing copy from a simplex tap. T1 receives copies for the Layer 4 traffic monitor.',
      'data',layout.t1),
    port('T2 · Traffic monitor',traffic,
      'In simplex mode, connect the tap output that copies incoming packets. The monitor ports observe traffic while the proxy ports serve users.',
      'data',layout.t2),
    port('M1 · Appliance management',traffic,
      'Use M1 for setup and administration. In a management-separated deployment, keep user web sessions on the configured proxy interfaces.',
      'management',layout.m1),
    port('M2 · Unsupported management port',{connector:traffic.connector,media:traffic.connector},
      'The appliance supports M1 for management. Leave M2 unused.',
      'disabled',layout.m2),
    port('RPC · Remote power control',copper,
      'The dedicated remote power control port connects to the protected hardware management network.',
      'management',layout.rpc),
    port('Serial console',{connector:'RJ-45',media:'RJ-45 · RS-232'},
      'Use a compatible serial cable for local console access.',
      'console',layout.console),
  ];
  if (layout.unusedData) {
    parts.push(port('DATA 1 and DATA 2 · Unsupported interfaces',{connector:'RJ-45',media:'2 × RJ-45'},
      'Use P1 and P2 for proxy traffic on this model.',
      'disabled',layout.unusedData,{count:2,span:.11}));
  }
  return parts;
}

const powerCompact = {x:.66,y:0,count:2,span:.34,moduleHeight:.68};
const powerLarge95 = {x:.76,y:0,count:2,rows:2,rowSpacing:.50,span:.18,moduleHeight:.36};
const powerLarge96 = {x:.66,y:-.42,count:2,span:.34,moduleHeight:.38};
const powerOne = {x:.49,y:0,count:1,span:.17,moduleHeight:.68};

function appliance(model,source,size,layout,{traffic=copper,disks,drive,watts,power=powerCompact,extraPower=false}) {
  const parts = [
    ...rearPorts(layout,traffic),
    part('Installed AC power supplies',power.count+' × '+watts+' W AC',
      extraPower ? 'This configuration ships with one supply. Cisco documents an optional matching supply for 1+1 redundancy.'
        : 'The two hot-swappable supplies can be used in a redundant 1+1 configuration.',
      {connector:'Power bay',role:'power',...power}),
  ];
  if (extraPower) parts.push(part('Optional PSU 2 bay','Second AC supply position',
    'A matching '+watts+' W supply can occupy this bay for 1+1 redundancy.',
    {connector:'Power bay',role:'expansion',x:.82,span:.17,moduleHeight:.68}));
  parts.push(part('Installed storage','Slots 1–'+disks+' · '+disks+' × '+drive+' SAS HDD · '+(disks===2?'RAID 1':'RAID 10'),
      'The schematic shows the installed hot-swappable storage described for this model.',
      {side:'front',connector:'SAS drive tray',role:'drive',count:disks,rows:disks>10?2:1,
        x:disks>=8 ? -.08 : -.55,span:Math.min(.076*disks,.76)}));
  const pid = 'WSA-'+model+'-K9';
  return {
    parentId,layout:'server',
    product:{id:pid.toLowerCase(),name:pid,source,
      purpose:'Inspect an on-premises web proxy with '+(traffic.connector==='RJ-45'?'copper':'optical')+
        ' proxy and traffic monitor interfaces. Trace managed clients through the proxy, and use the dedicated management role to administer the appliance.'},
    interfaces:parts.map(({details})=>details),
    panel:{faceplate:{...size,banks:parts.map(({bank})=>bank)}},
    path:['Employee browser','Client-facing proxy interface P1','Secure Web Appliance policy','Proxy egress P2 or shared P1','External website'],
  };
}

export const secureWebHardwareModels = [
  appliance('S198',x98,compact,layouts.compact98,{traffic:copper98,disks:2,drive:'1.2 TB',watts:1200}),
  appliance('S398',x98,compact,layouts.compact98,{traffic:copper98,disks:4,drive:'1.2 TB',watts:1200}),
  appliance('S698',x98,compact,layouts.compact98,{traffic:copper98,disks:8,drive:'1.8 TB',watts:1200}),
  appliance('S698F',x98,compact,layouts.fiber98,{traffic:fiber10g,disks:8,drive:'1.8 TB',watts:1200}),
  appliance('S196',x96,compact,layouts.compact96,{disks:2,drive:'1.2 TB',watts:1050,power:powerOne,extraPower:true}),
  appliance('S396',x96,compact,layouts.compact96,{disks:4,drive:'1.2 TB',watts:1050}),
  appliance('S696',x96,large,layouts.large96,{disks:10,drive:'1.2 TB',watts:1050,power:powerLarge96}),
  appliance('S696F',x96,large,layouts.fiber96,{traffic:fiber10g,disks:10,drive:'1.2 TB',watts:1050,power:powerLarge96}),
  appliance('S195',x95,compact,layouts.compact95,{disks:2,drive:'600 GB',watts:770,power:powerOne,extraPower:true}),
  appliance('S395',x95,compact,layouts.compact95,{disks:4,drive:'600 GB',watts:770}),
  appliance('S695',x95,large,layouts.large95,{disks:16,drive:'600 GB',watts:1050,power:powerLarge95}),
  appliance('S695F',x95,large,layouts.fiber95,{traffic:fiber95,disks:16,drive:'600 GB',watts:1050,power:powerLarge95}),
];
