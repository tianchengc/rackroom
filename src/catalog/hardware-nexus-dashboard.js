const deployment = 'https://www.cisco.com/c/en/us/td/docs/dcn/nd/4x/deployment/42x/cisco-nexus-dashboard-deployment-guide-42x/m-deploying-as-a-physical-appliance.html';

function part(label,medium,note,bank) {
  return {interface:[label,medium,note],bank:{side:'rear',count:1,...bank}};
}

const drives = part('Front drive bays','10 × 2.5-inch bays',
  'Cisco ships each appliance with a documented drive configuration. The chassis has ten bays. Use the appliance procedure for replacements and expansions.',
  {side:'front',connector:'SFF drive bay',role:'drive',count:10,x:-.06,span:.80});
const kvm = part('Front KVM','Cisco VGA, serial, and USB breakout',
  'Attach the compatible breakout for local console access during commissioning or service.',
  {side:'front',connector:'KVM',role:'console',x:.88,y:-.48,span:.06});
const cimc = part('Dedicated CIMC management','1 GbE RJ-45 · hardware management',
  'Use the dedicated Cisco Integrated Management Controller port for server provisioning and console access. Nexus Dashboard uses a separate management interface for the application.',
  {connector:'RJ-45',role:'management',x:.43,y:-.53,span:.058});
const com = part('Serial console','RJ-45 · serial COM',
  'Connect serial equipment with the supported cable. The CIMC port beside the console is an Ethernet connection.',
  {connector:'RJ-45',role:'console',x:.56,y:-.53,span:.058});
const power = part('Power supplies','2 hot-swappable PSU bays',
  'Use the appliance-supported supplies and separate power feeds for the planned redundant configuration.',
  {connector:'Power bay',role:'power',count:2,rows:2,x:.82,span:.22});

function softwareManagement(location,rate,position) {
  return part('Dashboard management','2 × RJ-45 · '+rate+' · '+location,
    'Connect the Dashboard management network used by administrators and cluster services. Verify the management bond independently of the dedicated CIMC interface and the Dashboard data network.',
    {connector:'RJ-45',role:'management',count:2,span:.20,...position});
}

function dataPair(group,portNames,card,connector,rate,position,note) {
  return part('Data network · '+group,portNames+' · '+rate+' · '+card,
    'Use one matching port in fabric0 and one in fabric1 for the node’s data network. Cisco’s appliance cabling uses individual host-facing switch ports. '+note,
    {connector,role:'data',count:2,span:.20,...position});
}

function node(name,purpose,depthInches,management,data) {
  const parts = [drives,kvm,management,...data,cimc,com,power];
  return {
    parentId:'nexus-dashboard',
    product:{id:name.toLowerCase(),name,purpose,source:deployment},
    layout:'server',
    panel:{faceplate:{rackUnits:1,widthInches:16.9,heightInches:1.7,depthInches,banks:parts.map(part=>part.bank)}},
    interfaces:parts.map(part=>part.interface),
    path:['Fabric switches or APIC','Dashboard data network','Nexus Dashboard cluster','Management network','Operator'],
  };
}

const gen5Rates = '10/25/50 GbE';
const gen5Note = 'Use supported SFP+, SFP28, or SFP56 media at the same selected rate on both data links.';
const l4Note = 'The four-port example is numbered 4, 3, 2, 1 left to right. Cisco also documents two-port optical and copper data card options.';

export const nexusDashboardHardwareModels = [
  node('ND-NODE-G5S',
    'Host Nexus Dashboard on a C225 M8–based small platform node. Identify the four VIC 15425 data ports in the PCIe riser, the dual Dashboard management ports in the motherboard slot, and dedicated hardware management.',30,
    softwareManagement('motherboard adapter','management Ethernet',{x:-.45,y:-.46}),[
      dataPair('fabric0','Ports 1 and 2','VIC 15425','SFP56',gen5Rates,{x:-.61,y:.47},gen5Note),
      dataPair('fabric1','Ports 3 and 4','VIC 15425','SFP56',gen5Rates,{x:-.18,y:.47},gen5Note),
    ]),
  node('ND-NODE-G5L',
    'Host Nexus Dashboard on a C225 M8–based large platform node. Its motherboard VIC 15427 carries Dashboard data, and the separate copper adapter carries Dashboard management.',30,
    softwareManagement('UCSC-O-ID10GC adapter','1 GbE for Dashboard management',{x:-.45,y:.47}),[
      dataPair('fabric0','Ports 1 and 2','VIC 15427','SFP56',gen5Rates,{x:-.58,y:-.46},gen5Note),
      dataPair('fabric1','Ports 3 and 4','VIC 15427','SFP56',gen5Rates,{x:-.16,y:-.46},gen5Note),
    ]),
  node('ND-NODE-L4',
    'Identify the C225 M6–based Nexus Dashboard node in an installed cluster. The diagram shows the documented quad-port VIC arrangement. Verify the installed data adapter and port numbering before repatching.',30,
    softwareManagement('motherboard adapter','management Ethernet',{x:-.45,y:-.46}),[
      dataPair('fabric0','Ports 2 and 1','VIC 1455','SFP28','10/25 GbE',{x:-.18,y:.47},l4Note),
      dataPair('fabric1','Ports 4 and 3','VIC 1455','SFP28','10/25 GbE',{x:-.61,y:.47},l4Note),
    ]),
  node('SE-NODE-G2',
    'Identify the C220 M5–based Nexus Dashboard node in an installed cluster. Check the supported software release and the VIC port-channel setting in CIMC before commissioning it.',29.5,
    softwareManagement('motherboard adapter','1/10 GbE',{x:-.52,y:-.46}),[
      dataPair('fabric0','Ports 1 and 2','VIC 1455','SFP28','10/25 GbE',{x:-.58,y:.47},
        'Verify the VIC port-channel feature in CIMC during provisioning.'),
      dataPair('fabric1','Ports 3 and 4','VIC 1455','SFP28','10/25 GbE',{x:-.16,y:.47},
        'Verify the VIC port-channel feature in CIMC during provisioning.'),
    ]),
];
