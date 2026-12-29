const supervisorGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9600/hardware/install/b-c9600-sup-note.html';
const lineCardGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9600/hardware/install/b-c9600-lc-installation-note.html';
const interfaceGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9600/software/release/17-16/configuration_guide/int_hw/b_1716_int_and_hw_9600_cg/configuring_interface_characteristics.html';
const chassisGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9600/hardware/install/b_9600_hig/b_9600_hig_chapter_01.html';
const dataSheet = 'https://www.cisco.com/site/us/en/products/collateral/networking/switches/catalyst-9600-series-switches/nb-06-cat9600-series-data-sheet-cte-en.html';

const dataPath = ['Campus distribution or core peer','Line-card port','Catalyst 9600 backplane','Supervisor forwarding fabric','Egress line card'];
const supervisorPath = ['Local terminal or operations network','Supervisor service interface','IOS XE control plane','Chassis fabric and installed line cards'];
const powerPath = ['Facility power feed','Power supply inlet','Chassis power distribution','Supervisor and line cards'];
const chassisModule = {widthInches:15,heightInches:1.7,depthInches:13.41};
// Service-module proportions are schematic. Cisco documents their mounting and service points.
const fanHousing = {widthInches:2.25,heightInches:11.5,depthInches:15.4};
const powerHousing = {widthInches:4,heightInches:1.7,depthInches:14.2};

function part(label,medium,note,connector,placement={}) {
  return {
    detail:[label,medium,note],
    bank:{side:'front',count:1,x:0,role:'expansion',connector,markerScale:.58,...placement},
  };
}

function module(pid,purpose,source,dimensions,parts,path) {
  return {
    parentId:'c9600-modules',
    product:{id:pid.toLowerCase(),name:'Cisco '+pid,purpose,source},
    path,
    interfaces:parts.map(({detail})=>detail),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function portBank(label,count,connector,speeds,note,placement) {
  return part(label,count+' × '+connector+' · '+speeds,note,connector,
    {role:'data',count,rows:2,rowSpacing:.45,...placement});
}

const chassisConnector = part('Chassis backplane connection','Internal chassis interface',
  'The module mates to the C9606R backplane. Line cards go in slots 1, 2, 5 or 6. Supervisors go in slots 3 or 4.',
  'Backplane connector',{side:'rear',span:.74,moduleHeight:.64});

function lineCard(pid,purpose,ports,source=lineCardGuide) {
  return module(pid,purpose,source,chassisModule,[...ports,chassisConnector],dataPath);
}

function supervisor(secondGeneration) {
  const pid = secondGeneration ? 'C9600X-SUP-2' : 'C9600-SUP-1';
  const purpose = secondGeneration
    ? 'Identify the second-generation Catalyst 9600 supervisor and its service interfaces. Pair it with a matching standby and compatible high-speed line cards.'
    : 'Identify the original Catalyst 9600 supervisor and separate local console access from network management. Use a matching standby supervisor in the second supervisor slot.';
  const ports = [
    part('Copper management','RJ-45 · 10/100/1000BASE-T',
      'Connect GigabitEthernet0/0 to the out-of-band operations network. It belongs to Mgmt-vrf. Select one management medium for the deployment.',
      'RJ-45',{role:'management',x:-.33,y:.50,span:.10}),
    part('Local serial console','RJ-45 · asynchronous RS-232',
      'Connect a local terminal or terminal server using the console cable. This is a serial interface.',
      'RJ-45',{role:'console',x:-.33,y:-.52,span:.10}),
    part('Local USB console','USB Mini-B · serial device',
      'Connect a PC to the local console over USB. Use a USB host connector for external storage.',
      'USB Mini-B',{role:'console',x:-.10,span:.07}),
    part('Optical service ports',secondGeneration ? '2 × SFP+ · 10 GbE' : '1 × SFP+ cage · 1 or 10 GbE',
      secondGeneration
        ? 'Use the designated optical management port with a supported 10 GbE optic. The second SFP+ port can connect to a line-card port as Cisco documents.'
        : 'Use supported SFP or SFP+ optics for the out-of-band path. Select the optical path or the default copper management path.',
      'SFP+',{role:'management',count:secondGeneration ? 2 : 1,x:.20,span:secondGeneration ? .22 : .10}),
    part('USB host','2 × USB 3.0 Type-A',
      'Use supported removable media or accessories through the USB host ports.',
      'USB Type-A',{role:'storage',count:2,x:.63,span:.22}),
    part('Optional SSD slot','Internal M.2 SATA',
      'The removable SATA SSD supplies local application-hosting storage. Its connector is on the supervisor board beneath the top side.',
      'M.2 SATA',{side:'top',x:.41,y:.17,span:.22,moduleHeight:.18}),
    chassisConnector,
  ];
  return module(pid,purpose,supervisorGuide,chassisModule,ports,supervisorPath);
}

const nativePortPairs = 'With C9600-SUP-1, each pair starts at 40 GbE. Selecting 100 GbE on the top port disables both 40 GbE interfaces in that pair. C9600X-SUP-2 supports 40 or 100 GbE on each cage.';
const fortyGigabitLineCard = lineCard('C9600-LC-24C',
  'Inspect 24 native QSFP cages and their odd/even port pairs. Use the front-panel labels and the installed supervisor to identify the effective port mode.',[
    portBank('Ports 1–2',2,'QSFP28','40 or 100 GbE',nativePortPairs,{x:-.79,span:.062}),
    portBank('Ports 3–4',2,'QSFP28','40 or 100 GbE',
      'For the Fast Hello lab, use the port 3 optics on both peers in native 40 GbE mode. The direct connection is separate from the StackWise Virtual Link. Port 4 shares the hardware pair.',
      {x:-.64,span:.062}),
    portBank('Ports 5–24',20,'QSFP28','40 or 100 GbE',nativePortPairs,{x:.19,span:.70}),
  ]);

const opticalDistributionCards = [
  lineCard('C9600-LC-48YL',
    'Aggregate dense optical uplinks and compare 25 GbE service with the 50 GbE modes available on Supervisor 2.',[
    portBank('Multirate optical ports',48,'SFP56','1 to 50 GbE, subject to supervisor and optic',
      'Supervisor 1 supports 1, 10 and 25 GbE. Supervisor 2 adds 50 GbE and uses matching speed settings for the two ports in each vertical pair. Check the Cisco optics matrix before using 1 GbE with Supervisor 2.',
      {x:.06,span:.85}),
  ]),
  lineCard('C9600-LC-48S',
    'Terminate Gigabit Ethernet fiber links using a Catalyst 9600 chassis with Supervisor 1.',[
    portBank('Gigabit optical ports',48,'SFP','1 GbE',
      'Use a supported Gigabit Ethernet transceiver at each end. This card requires C9600-SUP-1.',
      {x:.06,span:.85}),
  ]),
  lineCard('C9600-LC-48TX',
    'Connect copper aggregation and access links through the 48 multigigabit RJ-45 jacks.',[
    portBank('Multigigabit copper ports',48,'RJ-45','Up to 10 GbE',
      'Choose supported copper cabling and check the negotiated speed. Supervisor 1 supports 10 Mb/s through 10 Gb/s. Check the IOS XE release and supervisor before planning a lower-speed link with Supervisor 2.',
      {x:.06,span:.85}),
  ]),
];

const comboLineCards = [
  lineCard('C9600-LC-40YL4CD',
    'Compare the SFP56 access bank and separate QSFP56 and QSFP-DD uplink cages. Supervisor 2 enables the highest-rate uplink modes.',[
    portBank('Multirate optical ports',40,'SFP56','10, 25 or 50 GbE with Supervisor 2',
      'The SFP56 bank uses 1, 10 or 25 GbE with Supervisor 1. Check the peer speed, optics and port-group rules for the installed supervisor.',
      {x:-.20,span:.68}),
    portBank('QSFP56 uplinks',2,'QSFP56','40, 100 or 200 GbE with Supervisor 2',
      'Plan native 200 GbE only with C9600X-SUP-2. With Supervisor 1, use the two supported 40 or 100 GbE uplink positions.',
      {x:.61,span:.083}),
    portBank('QSFP-DD uplinks',2,'QSFP-DD','40, 100, 200 or 400 GbE',
      'These higher-rate uplink ports require C9600X-SUP-2. Match optics at both ends of the connection.',
      {x:.82,span:.083}),
  ]),
  lineCard('C9600X-LC-56YL4C',
    'Use a high-density, three-row SFP56 bank and four QSFP28 uplinks on a supported Supervisor 2 chassis.',[
    portBank('Multirate optical ports 1–56',56,'SFP56','10, 25 or 50 GbE',
      'Check optics and site cooling together. Cisco recommends ports 1–8 for transceivers that draw more than 1.5 W. Use C9600X-SUP-2 with a supported IOS XE release.',
      {x:-.17,span:.70,rows:3,rowSpacing:.30}),
    portBank('QSFP28 uplinks 57–60',4,'QSFP28','40 or 100 GbE',
      'Use a compatible native optic or a supported fanout. Verify the link modes and optics before connecting the other end.',
      {x:.71,span:.17}),
  ]),
  lineCard('C9600X-LC-32CD',
    'Choose between 32 native 40 or 100 GbE ports and up to two 400 GbE uplinks with Supervisor 2. Check which other ports share each uplink group.',[
    portBank('QSFP28 ports 1–24',24,'QSFP28','40 or 100 GbE',
      'These ports retain their default operating modes when either of the two high-speed groups changes.',
      {x:-.24,span:.61}),
    portBank('Port group 1 · ports 25–28',4,'QSFP-DD','40 or 100 GbE · 400 GbE on port 27',
      'When group 1 uses 400 GbE, port 27 is the active uplink and ports 25, 26 and 28 become inactive. Check existing links and save their configuration before changing modes.',
      {x:.56,span:.12}),
    portBank('Port group 2 · ports 29–32',4,'QSFP-DD','40 or 100 GbE · 400 GbE on port 31',
      'When group 2 uses 400 GbE, port 31 is the active uplink and ports 29, 30 and 32 become inactive. Changing the mode resets that group’s interface configuration.',
      {x:.82,span:.12}),
  ],interfaceGuide),
];

const fan = module('C9606-FAN',
  'Inspect the schematic C9606R fan tray. Its single replaceable assembly contains nine fans and supports front or rear service.',chassisGuide,fanHousing,[
  part('Fan status and locator','Front service face · status LED and locator control',
    'Compare the fan status with chassis environmental readings and confirm the blue beacon before servicing the tray.',
    'Fan status',{role:'indicator',y:.65,span:.42}),
  part('Side airflow','3 × 3 fans · right-to-left chassis airflow',
    'The remaining fans can compensate for a single fan failure. The fans are part of one field-replaceable tray. Keep the installed intake and exhaust paths clear.',
    'Fan ventilation',{side:'left',role:'vent',span:.75}),
  part('Rear service handle and locator','Rear service face',
    'The blue beacon on the rear matches the front locator. The same tray can be serviced from either end of the chassis.',
    'Service handle',{side:'rear',span:.70,moduleHeight:.38}),
],['Right-side intake','C9606R line cards','Fan tray','Left-side exhaust']);

function powerSupply(pid,type,connector,input,capacity) {
  return module(pid,'Inspect the schematic '+type+' power supply and trace the facility feed to its C9606R power bay.',dataSheet,powerHousing,[
    part('Input receptacle',input,capacity+' Check the actual feed voltage and recalculate chassis reserve in the configured power mode.',
      connector,{role:'power',x:.55,span:.30}),
    part('Cooling fan and release handle','Front service face · status and cooling',
      'The supply has its own front-to-rear airflow. Verify power supply state and reserve before following the module replacement procedure.',
      'Fan module',{x:-.54,span:.31,moduleHeight:.70}),
    part('Chassis power contacts','Internal 12 V DC output',
      'The rear supply contacts feed the chassis power bus that serves the supervisor and line cards.',
      'Power bus connector',{side:'rear',span:.68,moduleHeight:.62}),
  ],powerPath);
}

export const catalyst9600ExpansionModels = [
  supervisor(false),
  supervisor(true),
  fortyGigabitLineCard,
  ...opticalDistributionCards,
  ...comboLineCards,
  fan,
  powerSupply('C9600-PWR-2KWAC','2000 W AC','IEC C16','IEC C16 appliance inlet',
    'The hardware guide lists 1050 W output at nominal 110 V AC and 2000 W at 220 V AC.'),
  powerSupply('C9600-PWR-3KWAC','3000 W AC','IEC C20','IEC C20 appliance inlet',
    'The hardware guide lists 1500 W output at nominal 110 V AC and 3000 W at 220 V AC.'),
  powerSupply('C9600-PWR-2KWDC','2000 W DC','Amphenol DC power connector','Amphenol C10-638976-000 DC inlet',
    'This model supplies up to 2000 W with an input of −40 to −72 V DC.'),
];
