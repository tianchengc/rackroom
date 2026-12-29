const hardwareGuide = 'https://www.cisco.com/c/en/us/td/docs/security/firepower/9300/hw/guide/b_install_guide_9300/b_install_guide_9300_chapter_01.html';
const legacyNotice = 'https://www.cisco.com/c/en/us/products/collateral/security/firepower-ngfw/eos-eol-notice-c51-743522.html';

const servicePath = ['Ingress network','Chassis Ethernet interface','FXOS internal fabric','Security module logical device','Chassis egress interface'];
const chassisSize = {rackUnits:3,heightInches:5.25,widthInches:17.5,depthInches:32};
const computeSize = {heightInches:1.95,widthInches:8,depthInches:24.2};
const chassisLifecycle = ' Cisco lists March 31, 2026 as end of sale and March 31, 2031 as the last date of support for the PIDs in its announcement.';

function part(name, medium, note, geometry) {
  return {instruction:[name,medium,note],bank:{side:'front',count:1,...geometry}};
}

function exhibit(name, purpose, dimensions, parts, {source=hardwareGuide,path=servicePath}={}) {
  return {
    parentId:'firepower9300',
    product:{id:name.toLowerCase(),name,purpose,source},
    layout:'firewall',
    path,
    interfaces:parts.map(({instruction})=>instruction),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function supervisorPorts({consoleX,managementX,usbX,dataX,dataSpan,y}) {
  return [
    part('FXOS chassis management','SFP · 1 GbE',
      'Connect the chassis administration network using a supported copper or fiber SFP. Check the firewall logical device’s own management interface separately.',
      {connector:'SFP',role:'management',x:managementX,y,span:.062}),
    part('Supervisor data ports · Ethernet 1/1–1/8','8 × SFP/SFP+ · 1/10 GbE',
      'These eight built-in interfaces reach the chassis fabric. Allocate the required ports to the intended logical device and verify their roles in that firewall application.',
      {connector:'SFP+',role:'data',count:8,x:dataX,y,span:dataSpan}),
    part('Local serial console','RJ-45 · RS-232',
      'Connect a serial terminal for local chassis setup or recovery.',
      {connector:'RJ-45',role:'console',x:consoleX,y,span:.062}),
    part('USB service port','USB Type-A',
      'Use supported removable media for chassis service tasks.',
      {connector:'USB Type-A',role:'storage',x:usbX,y,span:.055}),
  ];
}

const bayTypes = {
  compute:{connector:'Security module bay',moduleHeight:.29,span:.47},
  network:{connector:'Network module bay',moduleHeight:.19,span:.21},
};

function bay(name, medium, note, {type,x,y}) {
  return part(name,medium,note,{role:'expansion',...bayTypes[type],x,y});
}

const computeBays = [
  [1,-.46,.21],[2,.51,.12],[3,-.46,-.66],
].map(([slot,x,y])=>bay('Security module bay '+slot,'Front compute-module slot',
  'The security module hosts the ASA or Threat Defense logical device. Its front SSD bays belong to the module, and the network interfaces come from the chassis fabric.',
  {type:'compute',x,y}));

const networkBays = [
  [1,.25],[2,.72],
].map(([slot,x])=>bay('Network module bay '+slot,'Front I/O expansion slot',
  'Install the compatible single-wide card for this slot. The double-wide FPR9K-DNM-2X100G occupies both network module positions.',
  {type:'network',x,y:.84}));

function powerBay(slot,x,feed) {
  return part('Front power supply bay '+slot,'Front '+feed+' power supply module',
    'The corresponding facility feed enters at the rear of the chassis. Keep both installed modules the same type and wattage.',
    {connector:'Power module bay',role:'expansion',x,y:-.72,span:.20,moduleHeight:.28});
}

function powerInlet(slot,x,{connector,medium}) {
  return part('Rear power feed · PSU-'+slot,medium,
    'Identify the feed that corresponds to the numbered front supply. In a redundant installation, verify both matched supplies and their separate power sources.',
    {connector,role:'power',side:'rear',x,y:-.94,span:.075});
}

function chassis(feed, power) {
  const connectors = [
    ...supervisorPorts({consoleX:-.88,managementX:-.74,usbX:-.63,dataX:-.29,dataSpan:.28,y:.91}),
    ...computeBays,...networkBays,
    powerBay(1,.24,feed),powerBay(2,.70,feed),powerInlet(1,-.33,power),powerInlet(2,-.71,power),
    part('Fan modules · FAN-1 and FAN-2','2 × rear replaceable fans','The chassis draws air through the network-port side and exhausts it at the rear.',
      {connector:'Fan module',role:'expansion',side:'rear',count:2,x:-.50,y:.16,span:.38,moduleHeight:.68}),
    part('Fan modules · FAN-3 and FAN-4','2 × rear replaceable fans','Check fan status and keep the rear exhaust path clear.',
      {connector:'Fan module',role:'expansion',side:'rear',count:2,x:.55,y:.03,span:.40,moduleHeight:.68}),
  ];
  return exhibit('FPR-C9300-'+feed,
    'Trace traffic through a 3 RU Firepower 9300 with '+feed+' power. The Supervisor directs traffic through the internal fabric, and up to three security modules host the firewall applications.'+chassisLifecycle,
    chassisSize,connectors);
}

const supervisor = exhibit('FPR9K-SUP',
  'Identify the chassis-management and fixed data connections on the Firepower 9300 Supervisor. The Supervisor directs traffic between the physical interfaces and security modules.',
  {widthInches:8.5,heightInches:.95},
  supervisorPorts({consoleX:-.73,managementX:-.48,usbX:-.31,dataX:.37,dataSpan:.60,y:0}));

function securityModule(coreCount, legacy=false) {
  const storage = legacy ? 'Two removable SSD positions' : '2 × 1.6 TB SSDs · default RAID 1';
  const lifetime = legacy ? ' Cisco lists August 31, 2025 as the last date of support.' : chassisLifecycle;
  return exhibit('FPR9K-SM-'+coreCount,
    'Identify the '+coreCount+'-core security module that runs ASA or Threat Defense in the Firepower 9300. The module reaches physical Ethernet interfaces through the chassis fabric.'+lifetime,
    computeSize,[
      part('Chassis fabric connection','Internal connection to the Supervisor',
        'Traffic reaches the installed logical device from interfaces allocated in FXOS. Connect external network cables at the chassis Supervisor or network module.',
        {connector:'Chassis fabric',role:'expansion',side:'rear',x:0,span:.48}),
      part('Front SSD bays',storage,
        'Check storage health at both drive positions. Use the module’s documented replacement workflow.',
        {connector:'2.5-inch SSD tray',role:'drive',count:2,x:0,y:.49,span:.89,moduleHeight:.31}),
      part('Power control','Power button and status LED',
        'Read the button’s LED to distinguish operating and standby power. Follow the FXOS maintenance workflow when taking a module out of service.',
        {connector:'Power button',role:'button',x:.13,y:-.54,span:.049}),
      part('Link and health indicators','Network and module status LEDs',
        'Read these two indicators with the switch-port or logical-device state to isolate a link or module problem.',
        {connector:'LED',role:'indicator',count:2,x:.38,y:-.54,span:.13}),
    ],{source:legacy ? legacyNotice : hardwareGuide});
}

const iOPath = ['Adjacent switch or router','Network module port','FXOS chassis fabric','Assigned firewall logical device'];

function networkModule(name, purpose, ports, fullWidth=false) {
  const slot = fullWidth ? 'Both Firepower 9300 network module bays' : 'One Firepower 9300 network module bay';
  return exhibit(name,purpose,
    {widthInches:fullWidth ? 7.8 : 3.8,heightInches:1.12},[
      ...ports,
      part('Chassis slot connection',slot,
        'The card plugs into the Supervisor assembly. Before a change, verify the hardware guide and the supported FXOS and firewall software releases.',
        {connector:'Chassis connector',role:'expansion',side:'rear',x:0,span:.60}),
    ],{path:iOPath});
}

function opticalBank(name, medium, note, connector, count, geometry={}) {
  return part(name,medium,note,{connector,role:'data',count,x:.15,span:.65,...geometry});
}

const genericOptics = 'Select transceivers supported by the module and the installed software. Match the network at the far end before assigning the interfaces to a logical device.';

const nm8x10 = networkModule('FPR9K-NM-8X10G',
  'Expose eight front Ethernet interfaces from one Firepower 9300 network module slot.',[
    opticalBank('Ethernet X/1–X/8','8 × SFP+ · 10 GbE',
      'Ports are numbered down each column, left to right. Cisco documents space for copper SFPs in one row at a time.',
      'SFP+',8,{rows:2,rowSpacing:.37,span:.73}),
  ]);

const nm4x40 = networkModule('FPR9K-NM-4X40G',
  'Expose four front 40 GbE interfaces from one Firepower 9300 network module slot.',[
    opticalBank('Ethernet X/1–X/4','4 × QSFP+ · 40 GbE',
      'Cisco documents both 40 GbE operation and supported 4 × 10 GbE breakouts. Check optic and software compatibility before cabling.',
      'QSFP+',4,{span:.72}),
  ]);

const nm2x100 = networkModule('FPR9K-NM-2X100G',
  'Use two 100 GbE ports while preserving the second chassis network module slot.',[
    opticalBank('Ethernet X/1 and X/2','2 × QSFP28 · 100 GbE',genericOptics,'QSFP28',2,{span:.48}),
  ]);

const nm4x100 = networkModule('FPR9K-NM-4X100G',
  'Use four 100 GbE ports on a single-wide network card. Verify physical port state and the logical-device interface assignments as separate checks.',[
    opticalBank('Ethernet X/1–X/4','4 × QSFP28 · 100 GbE',genericOptics,'QSFP28',4,{span:.75}),
  ]);

const double100 = networkModule('FPR9K-DNM-2X100G',
  'Identify the older double-wide 100 GbE card by its chassis footprint. It uses both bays and requires an outage for replacement.',[
    opticalBank('100 GbE data ports','2 × QSFP28 · 100 GbE',genericOptics,'QSFP28',2,{x:-.30,span:.43}),
  ],true);

const pairedNote = 'A fail-to-wire pair can retain link continuity during a sensor failure. Confirm inspection separately from forwarding in a supported deployment.';
const bypass40 = networkModule('FPR9K-NM-2X40G-F',
  'Connect a supported 40 GbE inline sensor circuit to the fixed-optic hardware-bypass network module.',[
    opticalBank('Single paired circuit · X/1 and X/2','2 × fixed 40GBASE-SR4 · MPO-12',
      'The two ports form one pair. Use the hardware guide’s path-loss and fiber specifications for the complete paired circuit. '+pairedNote,
      'MPO-12',2,{span:.55}),
  ]);

function bypass10(reach, fiber) {
  const ports = [[1,-.37],[3,.15],[5,.67]].map(([n,x])=>opticalBank(
    'Paired circuit · X/'+n+' and X/'+(n+1),'2 × fixed 10GBASE-'+reach+' · '+fiber,
    'The upper and lower ports in this column belong to a single circuit. '+pairedNote,
    'Fixed optical',2,{x,rows:2,rowSpacing:.37,span:.22}));
  return networkModule('FPR9K-NM-6X10'+reach+'-F',
    'Connect up to three supported 10 GbE inline sensor circuits. This module uses fixed '+fiber+' optics.',ports);
}

export const firepower9300HardwareModels = [
  chassis('AC',{connector:'IEC C20',medium:'IEC C20 inlet · 200–240 V AC'}),
  chassis('DC',{connector:'Terminal block',medium:'DC terminal block · −40 to −60 V DC'}),
  chassis('HVDC',{connector:'DC',medium:'High-voltage DC inlet · 240–380 V DC'}),
  supervisor,
  securityModule(40),securityModule(48),securityModule(56),
  securityModule(24,true),securityModule(36,true),securityModule(44,true),
  nm8x10,nm4x40,nm2x100,nm4x100,double100,bypass40,bypass10('SR','multimode'),bypass10('LR','single-mode'),
];
