const guide6200 = 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/hw/6200-install-guide/6200_HIG/6200_HIG_chapter_01.html';
const guide6300 = 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/hw/6300-install-guide/6300_Series_HIG/6300_Series_HIG_chapter_01.html';
const guide6400 = 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/hw/6454-install-guide/6454/6454_chapter_0111.html';
const guide6324 = 'https://www.cisco.com/c/en/us/products/collateral/servers-unified-computing/ucs-6300-series-fabric-interconnects/datasheet-c78-732207.html';

function part(label,medium,note,placement) {
  return {details:[label,medium,note],bank:{count:1,side:'rear',...placement}};
}

function interconnect(model,purpose,source,dimensions,parts,path) {
  return {
    parentId:'ucs-fi',
    product:{id:'ucs-fi-'+model.toLowerCase(),name:'Cisco UCS '+model+' Fabric Interconnect',purpose,source},
    path:path ?? ['Blade VIC','Chassis I/O module','Fabric Interconnect','Upstream Ethernet or Fibre Channel'],
    interfaces:parts.map(({details})=>details),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function ports(label,count,connector,medium,note,placement) {
  return part(label,count+' × '+connector+' · '+medium,note,{role:'data',count,connector,rows:2,...placement});
}

function clusterLinks(side,x,y,rows=2) {
  return part('Cluster links L1 and L2','2 × RJ-45 · FI high availability',
    'Connect matching L1 and L2 ports on the two fabric interconnects for cluster communication. Trace server and upstream network traffic through the separate data ports.',
    {side,connector:'RJ-45',role:'management',count:2,rows,x,y,span:rows===2 ? .062 : .14,rowSpacing:.42,markerScale:.62});
}

function management(x,y,connector='RJ-45') {
  return part(connector==='SFP' ? 'Optical management socket' : 'Dedicated management',
    connector==='SFP' ? '1 × SFP optical management socket' : '1 × RJ-45 · Out-of-band Ethernet',
    connector==='SFP' ? 'Identify the front-panel optical management socket separately from the data banks. Verify the management media supported by the installed release.' :
      'Connect the out-of-band management network to the MGMT port. This connection provides access to the interconnect independently of server, LAN, and SAN traffic.',
    {side:'front',connector,role:'management',x,y,span:.062,markerScale:.58});
}

function consolePort(x,y) {
  return part('Serial console','1 × RJ-45 · RS-232',
    'Use a compatible serial console cable for local provisioning and recovery. Follow the label to distinguish this connector from Ethernet management.',
    {side:'front',connector:'RJ-45',role:'console',x,y,span:.062,markerScale:.58});
}

function usb(count,x,y,rows=1) {
  return part('USB service '+(count===1?'port':'ports'),count+' × USB Type-A',
    'Use supported removable media for documented local maintenance procedures.',
    {side:'front',connector:'USB-A',role:'peripheral',count,rows,x,y,span:.055,rowSpacing:.42,markerScale:.52});
}

function supplies(x,y,span,placement={}) {
  return part('Power supply bays','2 × replaceable power supplies',
    'Identify the installed AC or DC supply model and its power feed. Verify both units and their feeds when checking 1+1 redundancy.',
    {side:'front',connector:'Power supply',role:'power',count:2,x,y,span,moduleHeight:.63,...placement});
}

function fans(count,x,y,span,placement={}) {
  return part('Fan modules',count+' × replaceable fan modules',
    'Air enters on the power and fan side and exhausts on the network-port side. Locate the named fan position before tracing a chassis cooling alarm.',
    {side:'front',connector:'Fan module',role:'expansion',count,x,y,span,moduleHeight:.60,...placement});
}

const io6200 = [
  clusterLinks('front',.53,0),
  management(.69,.54),
  consolePort(.69,-.54),
  usb(1,.86,0),
];

function unified6200(count,placement,note) {
  return ports('Fixed unified ports · Slot 1',count,'SFP+','1/10 GbE or 1/2/4/8 Gb/s FC',
    'Select a supported Ethernet, FCoE, or native Fibre Channel role. '+note,placement);
}

function expansion6200(count,x,y,span) {
  return part(count===1?'Expansion slot 2':'Expansion slots 2–4',count+' × UCS E16UP module '+(count===1?'bay':'bays'),
    'Each populated expansion slot adds 16 configurable SFP+ unified ports. Check the slot number as well as the port number when tracing an existing link.',
    {connector:'UCS E16UP bay',role:'expansion',count,x,y,span,moduleHeight:count===1 ? .74 : .41});
}

const size1RU = {rackUnits:1,widthInches:17.3,heightInches:1.72,depthInches:22.5};
const fanSide6300 = [
  supplies(-.22,0,.26,{spread:.60}),fans(4,-.20,0,.43),management(.82,.47),consolePort(.82,-.50),usb(2,.96,0,2),
];
const qsfpBreakout = 'Use native 40 GbE or supported 4 × 10 GbE breakout. Check the transceiver, cable, configured port mode, and assigned server or uplink role.';
const nativeQsfp40 = 'Use a supported native 40 GbE connection. The port group does not support 4 × 10 GbE breakout or QSA.';

function unified6400(placement,note) {
  return ports('Unified ports · 1–16',16,'SFP28','10/25 GbE, FCoE, or 8/16/32 Gb/s FC',
    'Check the running mode before choosing an optic or a cable. In UCS Manager, changing the configured native Fibre Channel group on the fixed module reboots the affected interconnect. '+note,placement);
}

function ethernet6400(range,count,rate,placement) {
  return ports('Ethernet and FCoE ports · '+range,count,'SFP28',rate,
    'Check the configured role before attaching an I/O module or an upstream link. This bank carries Ethernet and FCoE traffic. Select a supported unified port for native FC.',placement);
}

function uplinks6400(range,count,placement) {
  return ports('Ethernet uplinks · '+range,count,'QSFP28','40/100 GbE or FCoE',
    'Use the approved LAN or FCoE uplink and check both ends of the circuit. Supported configurations provide 4 × 10 or 4 × 25 GbE breakout. Check platform support for any server attachment before assigning the port role.',placement);
}

export const ucsInstalledFabricModels = [
  interconnect('6248UP','Connect a dual-fabric UCS system through 32 fixed unified ports and an optional 16-port expansion module.',
    guide6200,{...size1RU,depthInches:30},[
      unified6200(32,{x:-.29,span:.63},'When forming a chassis fabric port channel, check the assigned eight-port hardware group and preserve symmetric cabling on fabrics A and B.'),
      expansion6200(1,.71,0,.28),
      supplies(-.66,0,.31),fans(2,-.01,0,.25),...io6200,
    ]),
  interconnect('6296UP','Connect an installed UCS domain through 48 fixed unified ports and up to three 16-port expansion modules.',
    guide6200,{rackUnits:2,widthInches:17.3,heightInches:3.47,depthInches:29.5},[
      unified6200(48,{x:0,y:-.52,span:.94},'The fixed bank belongs to slot 1. Optional GEMs have their own slot and port numbers.'),
      expansion6200(3,0,.55,.96),
      supplies(-.64,0,.36),fans(4,.07,0,.28),...io6200,
    ]),
  interconnect('6332','Use 32 QSFP+ Ethernet or FCoE ports on a 1 RU interconnect. Identify the port groups that support 10 GbE breakout.',
    guide6300,size1RU,[
      ports('Breakout-capable ports · 1–12',12,'QSFP+','40 GbE or 4 × 10 GbE',qsfpBreakout+' Ports 1–4 also support qualified 1/10 GbE QSA adapters.',{x:-.57,span:.29}),
      ports('Native 40 GbE ports · 13–14',2,'QSFP+','40 GbE',nativeQsfp40,{x:-.21,span:.045}),
      ports('Breakout-capable ports · 15–26',12,'QSFP+','40 GbE or 4 × 10 GbE',qsfpBreakout,{x:.14,span:.28}),
      ports('Native 40 GbE ports · 27–32',6,'QSFP+','40 GbE',nativeQsfp40+' Check the documented media restrictions for these ports.',{x:.66,span:.14}),
      clusterLinks('rear',-.95,0),...fanSide6300,
    ]),
  interconnect('6332-16UP','Use the first sixteen cages for Ethernet, FCoE, or native Fibre Channel and the remaining lanes for 40 GbE or supported Ethernet breakout.',
    guide6300,size1RU,[
      ports('Unified ports · 1–16',16,'SFP+','1/10 GbE, FCoE, or 4/8/16 Gb/s FC',
        'Read the configured mode before replacing optics. Use an approved Fibre Channel port assignment for a native SAN uplink.',{x:-.49,span:.32}),
      ports('Breakout-capable ports · 17–34',18,'QSFP+','40 GbE or 4 × 10 GbE',qsfpBreakout+' Check QSA support when a single 10 GbE lane is required.',{x:.24,span:.36}),
      ports('Native 40 GbE ports · 35–40',6,'QSFP+','40 GbE',nativeQsfp40,{x:.81,span:.13}),
      clusterLinks('rear',-.93,0),...fanSide6300,
    ]),
  interconnect('6454','Connect UCS servers and chassis to 10/25 GbE, native Fibre Channel, and 40/100 GbE uplinks. Inspect the unified-port bank before altering a fabric.',
    guide6400,size1RU,[
      unified6400({x:-.72,span:.25},'UCS Manager 4.0(4) and later support ports 1–16 as unified, with native FC selected from port 1 in four-port increments. Releases 4.0(1) and 4.0(2) supported ports 1–8 as unified.'),
      ethernet6400('17–44',28,'10/25 GbE or FCoE',{x:-.01,span:.44}),
      ethernet6400('45–48',4,'1/10/25 GbE or FCoE',{x:.56,span:.066}),
      uplinks6400('49–54',6,{x:.81,span:.124}),
      supplies(-.22,0,.26,{spread:.60}),fans(4,-.20,0,.43),clusterLinks('front',.66,0),management(.80,.55),consolePort(.80,-.52),usb(1,.94,0),
    ]),
  interconnect('64108','Use a 2 RU interconnect with 96 SFP28 ports and 12 QSFP28 uplinks. Inspect the fixed unified bank and the dense Ethernet banks separately.',
    guide6400,{rackUnits:2,widthInches:17.42,heightInches:3.38,depthInches:22.95},[
      unified6400({x:-.80,span:.14,rows:4,rowSpacing:.20},'Use the supported contiguous FC group beginning at port 1 and confirm that all affected ports are in scope.'),
      ethernet6400('17–88',72,'10/25 GbE or FCoE',{x:-.04,span:.58,rows:4,rowSpacing:.20}),
      ethernet6400('89–96',8,'1/10/25 GbE or FCoE',{x:.67,span:.066,rows:4,rowSpacing:.20}),
      uplinks6400('97–108',12,{x:.87,span:.13,rows:4,rowSpacing:.20}),
      fans(3,-.52,0,.46),management(.08,.58,'SFP'),management(.25,.58),consolePort(.25,-.58),
      usb(1,.08,-.58),clusterLinks('front',.41,0),supplies(.77,0,.19,{rows:2,rowSpacing:.46,moduleHeight:.34}),
    ]),
  interconnect('6324','Run a small UCS Mini domain with integrated fabric interconnects installed in the I/O-module bays of a 5108 AC2 or DC2 chassis.',
    guide6324,{widthInches:7.64,heightInches:1.36,depthInches:7.2,mounting:'5108 AC2 or DC2 I/O module bay'},[
      ports('Unified ports · 1–4',4,'SFP+','1/10 GbE, FCoE, or 2/4/8 Gb/s FC',
        'Configure each compatible external cage for its intended Ethernet or storage role. Keep a supported Ethernet uplink for the fabric.',{side:'front',x:.04,span:.32,rows:1,markerScale:.57}),
      ports('Licensed scalability port',1,'QSFP+','40 GbE or supported breakout',
        'Activate the scalability feature when the design uses supported rack-server or expansion-chassis connectivity. Verify the release and approved attachment before cabling.',{side:'front',x:.52,span:.13,rows:1,markerScale:.57}),
      management(-.81,0),usb(1,-.53,0),consolePort(.82,0),
      part('Chassis midplane connection','Internal blade fabric and module power',
        'The rear of the module mates with the chassis midplane. Blade data and fabric pairing use the internal chassis links, and the 5108 supplies power and cooling.',
        {connector:'Midplane connector',role:'expansion',x:0,span:.67,moduleHeight:.57,markerScale:.59}),
    ],['Blade VIC','5108 midplane','In-chassis UCS 6324 Fabric Interconnect','Upstream Ethernet or Fibre Channel']),
];
