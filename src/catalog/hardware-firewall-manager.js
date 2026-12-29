const hardwareRoot = 'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/management-center/hardware/';
const x700 = hardwareRoot + '1700-2700-4700/fw-1700-2700-4700-install/m_overview.html';
const x800 = hardwareRoot + '1800-2800-4800/fw-1800-2800-4800-install/m_overview.html';

function part(label,media,note,bank) {
  return {details:[label,media,note],bank:{count:1,side:'rear',...bank}};
}

const primaryNote = 'Connect the FMC application management network through eth0. This path carries policy and device administration and can carry events.';
const secondaryNote = 'Use this port for a configured secondary management or dedicated event connection. Confirm reachability and service binding for the intended firewall peers.';
const service = [
  part('CIMC · chassis lights-out management','Dedicated RJ-45 · 1 GbE',
    'Connect to the hardware management network for CIMC and Serial over LAN. The FMC application listens on its own management interfaces.',
    {connector:'RJ-45',role:'management',x:.36,y:-.51,span:.056}),
  part('Local video and peripheral access','DB-15 VGA and two USB Type-A ports',
    'Use the rear VGA and keyboard USB connections for local setup. The front KVM connector is unsupported on this appliance.',
    {connector:'VGA',role:'console',x:.09,y:-.51,span:.080}),
  part('Rear USB ports','2 × USB 3.0 Type-A',
    'Attach a local keyboard for service with a VGA monitor.',
    {connector:'USB-A',role:'storage',count:2,x:-.20,y:-.51,span:.18}),
  part('Serial console connector','RJ-45 · RS-232 · disabled by default',
    'Cisco documents rear VGA and USB for default local console access.',
    {connector:'RJ-45',role:'disabled',x:.53,y:-.51,span:.058}),
];

function appliance(name,source,{opticalPrimary,fastOptics,drives,driveType,raid,power}) {
  const primaryConnector = opticalPrimary ? 'eth0' : 'eth2';
  const otherOptic = opticalPrimary ? 'eth1' : 'eth3';
  const opticType = fastOptics ? 'SFP28' : 'SFP+';
  const opticRate = fastOptics ? '10/25 GbE' : '10 GbE';
  const copperRate = 'RJ-45 · 100M/1G/10G';
  const parts = [
    part(primaryConnector + (opticalPrimary ? ' · Primary management' : ' · Secondary management or events'),
      opticType+' · '+opticRate,opticalPrimary ? primaryNote : secondaryNote,
      {connector:opticType,role:'management',x:-.56,y:.42,span:.12}),
    part(otherOptic+' · Secondary management or events',opticType+' · '+opticRate,secondaryNote,
      {connector:opticType,role:'management',x:-.76,y:.42,span:.12}),
    part(opticalPrimary ? 'eth2 and eth3 · Secondary management or events' : 'eth0 and eth1 · Copper management',
      '2 × '+copperRate,opticalPrimary ? secondaryNote : primaryNote+' Configure eth1 for secondary management or events as needed.',
      {connector:'RJ-45',role:'management',count:2,x:-.48,y:-.50,span:.20}),
    ...service,
    part('Power supply bays','2 × '+power+' AC power supplies',
      'Use both supported supplies and independent rack power feeds for the 1+1 design.',
      {connector:'Power bay',role:'power',count:2,rows:2,x:.83,span:.18}),
    part('Installed storage','Slots 1–'+drives+' · '+driveType+' · '+raid,
      'This model shows the documented installation. The drive array stores appliance data, including connection and intrusion events.',
      {side:'front',connector:'SFF drive tray',role:'drive',count:drives,x:drives===10 ? -.07 : -.59,span:.076*drives}),
  ];
  return {
    parentId:'fmc',layout:'server',
    product:{id:name.toLowerCase(),name,purpose:'Manage supported Secure Firewall devices and collect their events from an out-of-band appliance. On this chassis, eth0 is '+
      (opticalPrimary ? 'an optical cage.' : 'a copper Ethernet port.')+' The Secure Firewall devices perform inline inspection.',source},
    interfaces:parts.map(({details})=>details),
    panel:{faceplate:{rackUnits:1,widthInches:16.9,heightInches:1.7,depthInches:30,banks:parts.map(({bank})=>bank)}},
    path:['Operator','Firewall Management Center','Firewall management connection','Secure Firewall policy and events'],
  };
}

export const firewallManagerHardwareModels = [
  appliance('FMC1700-K9',x700,{drives:2,driveType:'1.2 TB SAS HDD',raid:'RAID 1',power:'1050 W'}),
  appliance('FMC2700-K9',x700,{drives:4,driveType:'600 GB SAS HDD',raid:'RAID 5',power:'1050 W'}),
  appliance('FMC4700-K9',x700,{fastOptics:true,drives:10,driveType:'1.2 TB SAS HDD',raid:'RAID 6',power:'1050 W'}),
  appliance('FMC1800-K9',x800,{opticalPrimary:true,drives:2,driveType:'1.6 TB NVMe SSD',raid:'RAID 1',power:'1200 W'}),
  appliance('FMC2800-K9',x800,{opticalPrimary:true,drives:2,driveType:'3.2 TB NVMe SSD',raid:'RAID 1',power:'1200 W'}),
  appliance('FMC4800-K9',x800,{opticalPrimary:true,fastOptics:true,drives:10,driveType:'3.2 TB NVMe SSD',raid:'RAID 10',power:'1200 W'}),
];
