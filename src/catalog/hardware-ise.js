const guide3600 = 'https://www.cisco.com/c/en/us/td/docs/security/ise/sns3600hig/b_sns_3600_install/b_sns_3600_install_chapter_00.html';
const guide3700 = 'https://www.cisco.com/c/en/us/td/docs/security/ise/sns3700hig/sns_3700_hardware_install_guide/m_sns37xxoverview.html';
const guide3800 = 'https://www.cisco.com/c/en/us/td/docs/security/ise/sns3800hig/b_sns_3800_hardware_install_guide/g_sns_3800_overview/c_external_features.html';

function part(label,medium,note,bank) {
  return {details:[label,medium,note],bank:{count:1,side:'rear',...bank}};
}

const adminSelection = 'Cisco ISE 3.5 setup can select any of the six ISE Ethernet ports for application management on this generation.';
const fixedAdmin = 'Use GigabitEthernet 0 for ISE application management on the SNS 3600.';
const legacy3600 = ' Cisco lists August 31, 2028 as the last date of support for the appliance.';
const legacy3700 = ' Cisco lists December 31, 2030 as the last date of support for the appliance.';

const rearService = [
  part('Dedicated CIMC management','RJ-45 · 1 GbE · chassis management',
    'Use the dedicated Cisco Integrated Management Controller port for hardware health and remote console access. The ISE application uses the numbered LAN or riser interfaces.',
    {connector:'RJ-45',role:'management',x:.10,y:-.48,span:.07}),
  part('Rear serial console','RJ-45 · RS-232',
    'Use the serial connector with a supported console cable for local appliance setup.',
    {connector:'RJ-45',role:'console',x:.27,y:-.48,span:.07}),
  part('Rear VGA','DB-15 · local monitor',
    'Connect a local monitor. Use a rear USB port for a keyboard.',
    {connector:'VGA',role:'console',x:.43,y:-.48,span:.075}),
  part('Rear USB','2 × USB 3.0 Type-A',
    'Attach supported local peripherals during setup or service.',
    {connector:'USB Type-A',role:'console',count:2,x:-.73,y:-.49,span:.14}),
];

const frontKvm = part('Front KVM','Cisco VGA, serial, and USB breakout',
  'Attach the supported breakout cable for local console access.',
  {side:'front',connector:'KVM',role:'console',x:.92,y:-.48,span:.055});

function driveBank(first,count,medium,note,role) {
  const label = count===1 ? 'Bay '+first : 'Bays '+first+'–'+(first+count-1);
  return part(label,medium,note,{side:'front',connector:'2.5-inch drive tray',role,count,
    x:-.84+.17*(first-1+(count-1)/2),span:.08*count});
}

function appliance(name,platform,{ram,installed,storage,storageNote,purpose}) {
  const {source,depthInches,optical,life='',power} = platform;
  const admin = optical ? adminSelection : fixedAdmin;
  const parts = [
    part('LAN1 and LAN2','2 × RJ-45 · 1/10 GbE',
      'Viewed from the rear, LAN1 on the left is ISE GigabitEthernet 0. LAN2 on the right is GigabitEthernet 1. '+admin,
      {connector:'RJ-45',role:'data',count:2,x:-.33,y:-.49,span:.18}),
    part('ISE interfaces on PCIe riser 1',optical ? '4 × SFP+ · 10 GbE' : '4 × RJ-45 · 1 GbE',
      'The riser ports map to ISE GigabitEthernet 2 through 5 from '+(optical ? 'right to left.' : 'left to right.')+
      ' A Policy Service Node uses its configured ISE interfaces for policy traffic such as RADIUS.',
      {connector:optical ? 'SFP+' : 'RJ-45',role:'data',count:4,x:-.58,y:.49,span:.36}),
    ...rearService,
    part('Power supply bays','2 × PSU positions',power,
      {connector:'Power bay',role:'power',count:2,x:.76,span:.24}),
    driveBank(1,installed,storage,storageNote,'drive'),
    driveBank(installed+1,10-installed,'Unpopulated bays in this configuration',
      'Illustrated with the specified appliance storage package. Follow the model-specific storage and replacement guidance.','expansion'),
    frontKvm,
  ];
  return {
    parentId:'ise',layout:'server',
    product:{id:name.toLowerCase(),name,source,purpose:purpose+' '+ram+' GB RAM.'+life},
    interfaces:parts.map(({details})=>details),
    panel:{faceplate:{rackUnits:1,widthInches:16.9,depthInches,heightInches:1.7,banks:parts.map(({bank})=>bank)}},
    path:['Policy or administration client','ISE application network port','Configured node persona','Policy decision or administrative response'],
  };
}

const sns3800 = {source:guide3800,depthInches:30,optical:true,
  power:'Use supported 1200 W AC supplies. Cisco offers one or two supplies on the 3815 and two on the 3855 and 3895.'};
const sns3700 = {source:guide3700,depthInches:30,optical:true,life:legacy3700,
  power:'Identify the installed appliance power supplies. For a redundant configuration, connect each supply to an independent feed.'};
const sns3600 = {source:guide3600,depthInches:29.5,optical:false,life:legacy3600,
  power:'Verify the supplies installed on this SNS 3600. Cisco documents 1+1 operation with two supplies of the same type and wattage.'};

const oneDisk3800 = 'This generation offers NVMe SSD or self-encrypting SSD configurations. The single-drive configuration provides no disk redundancy.';
const storage3700 = 'Cisco offered SAS HDDs, SAS SSDs, and SATA self-encrypting SSDs in the SNS 3700. Verify the installed drive type before service.';

export const iseHardwareModels = [
  appliance('SNS-3815-K9',sns3800,{ram:64,installed:1,storage:'1 × NVMe or self-encrypting SSD',storageNote:oneDisk3800,
    purpose:'Run ISE policy services on a UCS C225 M8 appliance sized for smaller deployments.'}),
  appliance('SNS-3855-K9',sns3800,{ram:128,installed:4,storage:'4 × NVMe or self-encrypting SSDs · RAID 10',
    storageNote:'The model shows the four-drive configuration. Cisco recommends enabling only Policy Service Node or pxGrid personas on the one-drive configuration.',
    purpose:'Use the UCS C225 M8 medium node for ISE services. Choose the disk configuration for the planned persona.'}),
  appliance('SNS-3895-K9',sns3800,{ram:256,installed:8,storage:'8 × NVMe or self-encrypting SSDs · RAID 10',
    storageNote:'The eight-drive package uses RAID 10. Cisco offers NVMe SSD and self-encrypting SSD configurations.',
    purpose:'Use the UCS C225 M8 high-capacity node for ISE Policy Administration or Monitoring and Troubleshooting personas.'}),
  appliance('SNS-3715-K9',sns3700,{ram:32,installed:1,storage:'1 × supported SAS or SATA drive · RAID 0',storageNote:storage3700,
    purpose:'Identify the smaller UCS C220 M6 ISE appliance used in earlier deployments.'}),
  appliance('SNS-3755-K9',sns3700,{ram:96,installed:4,storage:'4 × supported SAS or SATA drives · RAID 10',storageNote:storage3700,
    purpose:'Identify the medium UCS C220 M6 ISE appliance and its four-drive storage package.'}),
  appliance('SNS-3795-K9',sns3700,{ram:256,installed:8,storage:'8 × supported SAS or SATA drives · RAID 10',storageNote:storage3700,
    purpose:'Identify the larger UCS C220 M6 ISE appliance intended for demanding administration and monitoring workloads.'}),
  appliance('SNS-3615-K9',sns3600,{ram:32,installed:1,storage:'1 × 600 GB drive · RAID 0',
    storageNote:'The Cisco appliance configuration has one drive. Confirm its health separately from ISE network tests.',
    purpose:'Identify the smaller UCS C220 M5 ISE appliance and its copper application interfaces.'}),
  appliance('SNS-3655-K9',sns3600,{ram:96,installed:4,storage:'4 × 600 GB drives · RAID 10',
    storageNote:'The four-drive configuration mirrors striped sets for disk redundancy.',
    purpose:'Identify the medium UCS C220 M5 ISE appliance and its four-drive storage package.'}),
  appliance('SNS-3695-K9',sns3600,{ram:256,installed:8,storage:'8 × 600 GB drives · RAID 10',
    storageNote:'The eight-drive configuration mirrors striped sets for disk redundancy.',
    purpose:'Identify the larger UCS C220 M5 ISE appliance and its eight-drive storage package.'}),
];
