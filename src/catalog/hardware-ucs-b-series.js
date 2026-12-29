const hardwareGuides = 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/hw/';
const chassisGuide = hardwareGuides + 'chassis-install-guide/ucs5108_install/ucs5108_install_chapter_01.html';
const chassisSlots = hardwareGuides + 'chassis-install-guide/ucs5108_install/ucs5108_install_chapter_011.html';
const bladeGuides = hardwareGuides + 'blade-servers/';
const fex2200 = 'https://www.cisco.com/c/en/us/products/collateral/servers-unified-computing/ucs-6300-series-fabric-interconnects/data_sheet_c78-675243.html';
const fex2408 = 'https://www.cisco.com/c/en/us/products/collateral/servers-unified-computing/ucs-6300-series-fabric-interconnects/white-paper-c11-743377.html';
const chassisSize = {rackUnits:6,widthInches:17.5,heightInches:10.5,depthInches:32};

const chassisPath = ['B-Series blade VIC','UCS 5108 passive midplane','Rear chassis I/O module','External UCS Fabric Interconnect','Ethernet or storage fabric'];
const modulePath = ['B-Series blade VIC','UCS 5108 midplane','Chassis I/O module network port','UCS Fabric Interconnect server port','Ethernet or storage fabric'];

function part(label, medium, note, bank) {
  return {details:[label,medium,note],bank:{side:'front',count:1,...bank}};
}

function model(parentId, id, name, purpose, source, size, parts, path) {
  return {
    parentId,
    product:{id,name,purpose,source},
    path,
    interfaces:parts.map(({details}) => details),
    panel:{faceplate:{...size,banks:parts.map(({bank}) => bank)}},
  };
}

const chassisFront = [
  part('B-Series blade bays','8 × half-width positions · four rows of two',
    'A half-width B200 uses one position. A full-width B420, B480, or B260 spans both positions in a row. A double-height B460 occupies two adjacent rows.',
    {connector:'Blade bay',role:'expansion',count:8,rows:4,x:0,y:.23,span:.91,rowSpacing:.163,moduleHeight:.148}),
  part('Chassis power supply bays','4 × front hot-swappable supply positions',
    'Each installed supply has a corresponding input at the rear. The chosen power policy and populated bays determine redundancy.',
    {connector:'PSU bay',role:'power',count:4,x:0,y:-.94,span:.90,moduleHeight:.153}),
];

function coolingBank(label,x) {
  return part(label,'4 × fan modules',
    'The eight hot-swappable fan modules draw air from the blade side and exhaust at the rear. Verify component temperatures and fan health through UCS Manager.',
    {side:'rear',connector:'Fan module',role:'expansion',count:4,rows:2,x,y:.21,span:.36,rowSpacing:.325,moduleHeight:.285});
}

function chassisIom(port,fabric,x,populated) {
  if (populated) return part(`IOM ${port} uplinks (Fabric ${fabric})`,'8 × SFP28 · 25 GbE unified fabric',
    `Connect the installed 2408 to server ports on Fabric Interconnect ${fabric}. The blade connects to this path internally through the 5108 midplane.`,
    {side:'rear',connector:'SFP28',role:'data',count:8,rows:8,x,y:.23,span:.100,rowSpacing:.083});
  return part(`IOM ${port} bay (Fabric ${fabric})`,'Rear chassis I/O module position',
    `Install the supported matching I/O modules for this UCS release. Trace this position through the internal midplane to the blade and externally to Fabric Interconnect ${fabric}.`,
    {side:'rear',connector:'IOM bay',role:'expansion',x,y:.23,span:.116,moduleHeight:.696});
}

const powerInputs = {
  ac:{label:'Rear AC power inputs',medium:'4 × IEC C20 AC inlets',connector:'IEC C20',note:
    'Match each inlet to its front supply. With grid redundancy, pairs of supplies draw from independent feeds that can each support the configured load.'},
  dc:{label:'Rear DC power inputs',medium:'4 × −48 V DC feeds · paired positive and negative terminals',connector:'DC terminal block',note:
    'The DC chassis uses a DC power distribution assembly and compatible supplies. Use the documented feed assignments to interpret a supply or grid alarm.'},
  hvdc:{label:'Rear HVDC power inputs',medium:'4 × SAF-D-GRID · 200–380 V DC',connector:'SAF-D-GRID',note:
    'The HVDC chassis has its own input connector and compatible supplies. Trace the per-supply inputs using labels and the site power design.'},
};

function chassis(pid,name,purpose,power,populated=false) {
  const input = powerInputs[power];
  const parts = [
    ...chassisFront,
    chassisIom(1,'A',-.91,populated),
    coolingBank('Rear cooling bank 1',-.45),
    chassisIom(2,'B',.08,populated),
    coolingBank('Rear cooling bank 2',.55),
    part(input.label,input.medium,input.note,
      {side:'rear',connector:input.connector,role:'power-inlet',count:4,x:0,y:-.91,span:.84}),
  ];
  return model('ucs-5108',pid.toLowerCase(),name,purpose,populated ? fex2408 : chassisSlots,chassisSize,parts,chassisPath);
}

const iomSize = {widthInches:2.25,heightInches:7.5,mounting:'UCS 5108 rear I/O bay · Schematic module'};
const iomDevices = [
  {id:'n20-i6584',name:'Cisco UCS 2104XP I/O Module',count:4,rate:10,connector:'SFP+',internal:'8 × 10 GbE',source:
    'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/UCS_CVDs/ucs_vspex_esxi5_vm250.html'},
  {id:'ucs-iom-2204xp',name:'Cisco UCS 2204XP I/O Module',count:4,rate:10,connector:'SFP+',internal:'16 × 10 GbE',source:fex2200},
  {id:'ucs-iom-2208xp',name:'Cisco UCS 2208XP I/O Module',count:8,rate:10,connector:'SFP+',internal:'32 × 10 GbE',source:fex2200},
  {id:'ucs-iom-2304',name:'Cisco UCS 2304 I/O Module',count:4,rate:40,connector:'QSFP+',internal:'8 × 40 GbE',source:chassisGuide,service:true,
    compatibility:'Use a matched pair of original 2304s. This version cannot be mixed with 2304V2 in a chassis.'},
  {id:'ucs-iom-2304v2',name:'Cisco UCS 2304V2 I/O Module',count:4,rate:40,connector:'QSFP+',internal:'8 × 40 GbE',source:chassisGuide,service:true,
    compatibility:'Use both modules of the same version and UCS Manager 4.0(4) or later. Check the supported switch and cable combination.'},
  {id:'ucs-iom-2408',name:'Cisco UCS 2408 I/O Module',count:8,rate:25,connector:'SFP28',internal:'32 × 10 GbE',source:fex2408,service:true},
];

function iom({id,name,count,rate,connector,internal,source,service,compatibility}) {
  const uplinkNote = ['Connect these unified Ethernet/FCoE links to configured server ports on the Fabric Interconnect for the corresponding fabric.',compatibility].filter(Boolean).join(' ');
  const uplinks = count===8 ? [
    part('Uplink ports 1–4',`4 × ${connector} · ${rate} GbE`,uplinkNote,
      {connector,role:'data',count:4,rows:4,x:.23,y:.41,span:.69,rowSpacing:.088,markerScale:.55}),
    part('Uplink ports 5–8',`4 × ${connector} · ${rate} GbE`,uplinkNote,
      {connector,role:'data',count:4,rows:4,x:.23,y:-.56,span:.69,rowSpacing:.088,markerScale:.55}),
  ] : [
    part('Uplink ports 1–4',`4 × ${connector} · ${rate} GbE`,uplinkNote,
      {connector,role:'data',count:4,rows:4,x:.23,y:.04,span:.69,rowSpacing:.112,markerScale:.55}),
  ];
  const parts = [
    ...uplinks,
    part('IOM status indicator','Module health and activity LEDs',
      'Read the general module state alongside the individual uplink states reported on its parent Fabric Interconnect.',
      {connector:'Status LED',role:'indicator',x:-.56,y:1,span:.23,markerScale:.47}),
    part('Chassis midplane connectors',`${internal} · Internal blade links`,
      'These interfaces mate with the passive chassis midplane. The uplink cages are on the externally accessible face.',
      {side:'rear',connector:'Midplane connector',role:'expansion',count:2,rows:2,x:0,y:.07,span:.70,rowSpacing:.45,moduleHeight:.27}),
  ];
  if (service) parts.push(part('Local IOM service connector','HDMI-shaped service port · Cisco Y-dongle',
    'The supported service dongle breaks out maintenance Ethernet and serial. Workload links use the numbered uplink cages.',
    {connector:'HDMI',role:'console',x:-.51,y:-1.01,span:.40,markerScale:.48}));
  return model('ucs-5108-iom',id,name,`Extend the UCS fabric into a 5108 chassis with ${count} ${rate} GbE uplinks.`,source,iomSize,parts,modulePath);
}

const half = {widthInches:8,heightInches:1.95,depthInches:24.4,mounting:'1 half-width chassis position'};
const full = {widthInches:16.5,heightInches:1.95,depthInches:24.4,mounting:'2 half-width chassis positions · full width'};
const tall = {widthInches:16.5,heightInches:4.04,depthInches:25.5,mounting:'4 half-width chassis positions · full width and double height'};
const dualFabricVIC = 'Use the supported Cisco VIC and service profile. Its Ethernet and FCoE connections reach both fabrics over the chassis midplane.';

function blade({id,name,purpose,source,size=half,drives=2,storage,mezz,adapter=dualFabricVIC,scalability=false,doubleHeight=false}) {
  const parts = [
    part('Local KVM connector','Cisco blade KVM dongle · serial, VGA and USB',
      'Use the blade’s local KVM/console dongle to see OS or firmware output. UCS Manager provides the separate remote KVM path.',
      {connector:'KVM service connector',role:'console',x:.78,y:doubleHeight ? .49 : -.40,span:.13,markerScale:.59}),
    part('Front storage bays',`${drives} × front drive positions`,storage,
      {connector:'SFF drive',role:'drive',count:drives,rows:doubleHeight ? 2 : 1,x:-.20,y:0,span:doubleHeight ? .53 : .62,rowSpacing:.43,moduleHeight:doubleHeight ? .29 : .49}),
    part('Blade health and locator','Front panel LEDs and controls',
      'Use the locator indicator to confirm the intended blade before following the approved service procedure. Check link and health state through UCS Manager.',
      {connector:'Status LED',role:'indicator',count:3,x:.69,y:doubleHeight ? -.44 : .43,span:.19,markerScale:.51}),
    part('Chassis fabric connector','Rear midplane mating assembly',
      'The internal rear connector carries the blade’s fabric and management paths into the chassis. Ethernet uplink cables terminate on the I/O modules at the back of the 5108.',
      {side:'rear',connector:'Midplane connector',role:'expansion',count:doubleHeight ? 2 : 1,rows:doubleHeight ? 2 : 1,x:0,span:.70,rowSpacing:.43,moduleHeight:doubleHeight ? .27 : .47}),
    part('Internal fabric adapter',doubleHeight ? 'VIC/mLOM connectivity in both trays' : 'Modular LAN-on-motherboard VIC position',adapter,
      {side:'top',connector:'mLOM socket',role:'expansion',x:-.46,y:.56,span:.36,moduleHeight:.13}),
  ];
  if (mezz) parts.push(part('Optional adapter positions',mezz.medium,mezz.note,
    {side:'top',connector:'Mezzanine socket',role:'expansion',count:mezz.count,x:.41,y:.56,span:.48,moduleHeight:.13}));
  if (scalability) parts.push(part('Front scalability connection',doubleHeight ? 'Scalability connector between two supported trays' : 'Scalability terminator for a standalone tray',
    'The front scalability hardware links compatible B260 compute trays in the combined B460 configuration. The chassis midplane still handles external fabric connectivity.',
    {connector:'Scalability assembly',role:'expansion',x:.65,y:0,span:.23,moduleHeight:doubleHeight ? .50 : .28}));
  return model('ucs-b-series',id,name,purpose,source,size,parts,chassisPath);
}

const singleMezz = {count:1,medium:'1 × rear mezzanine position',
  note:'A qualified expansion, VIC, or storage option depends on the blade generation, installed mLOM and UCS firmware.'};
const dualMezz = {count:2,medium:'2 × optional mezzanine positions',
  note:'Select compatible VIC, port expander, or accelerator options for the chosen blade and base adapter. The rear fabric connector exposes the supported links to the chassis.'};
const legacyHalfStorage = 'Install the supported two-drive storage configuration for this generation. For Fibre Channel SAN boot, trace the assigned vHBA through the chassis fabric.';
const m4ScalableGuide = bladeGuides + 'b_B260_M4.pdf';

export const ucsBSeriesHardwareModels = [
  chassis('UCSB-5108-AC2','Cisco UCS 5108 AC2 Chassis','Identify the 6 RU AC2 blade chassis, its eight blade positions, and the rear replaceable I/O and cooling modules.','ac'),
  chassis('UCSB-5108-AC2-2408','Cisco UCS 5108 AC2 with 2408 I/O modules','Trace a dual-fabric 25 GbE deployment using a matched 2408 pair and compatible external Fabric Interconnects.','ac',true),
  chassis('UCSB-5108-DC2','Cisco UCS 5108 DC2 Chassis','Identify the 6 RU blade enclosure with a −48 V DC power distribution assembly.','dc'),
  chassis('N20-C6508','Cisco UCS 5108 Original AC Chassis','Recognize the original AC chassis and compare its rear inlets and replaceable I/O slots with other 5108 variants.','ac'),
  chassis('UCSB-5108-DC','Cisco UCS 5108 Original DC Chassis','Recognize the original −48 V DC chassis and its terminal connections.','dc'),
  chassis('UCSB-5108-HVDC','Cisco UCS 5108 HVDC Chassis','Identify the rear high-voltage DC connectors and corresponding front supply positions.','hvdc'),
  ...iomDevices.map(iom),
  blade({id:'ucsb-b200-m3',name:'Cisco UCS B200 M3 Blade Server',purpose:'Inspect the half-width M3 blade with its onboard adapter and optional mezzanine.',
    source:bladeGuides+'B200M3.html',storage:legacyHalfStorage,mezz:singleMezz}),
  blade({id:'ucsb-b200-m4',name:'Cisco UCS B200 M4 Blade Server',purpose:'Inspect the half-width M4 blade and compare its storage and adapter interfaces with newer generations.',
    source:bladeGuides+'B200M4.pdf',storage:'FlexStorage options use two local drive bays with a supported RAID or NVMe configuration.',mezz:singleMezz}),
  blade({id:'ucsb-b200-m5',name:'Cisco UCS B200 M5 Blade Server',purpose:'Use an M5 half-width blade and trace its NIC and storage access through both chassis fabrics.',
    source:bladeGuides+'B200M5/B200M5_chapter_0110.html',
    storage:'The illustrated FlexStorage module holds two 2.5-inch SAS, SATA, or NVMe drives. Compatible alternatives include front GPU or internal M.2 options.',mezz:singleMezz}),
  blade({id:'ucsb-b200-m6',name:'Cisco UCS B200 M6 Blade Server',purpose:'Use an M6 half-width blade with supported FlexStorage and a required mLOM for discovery.',
    source:bladeGuides+'B200M6/m_overview.html',size:{...half,widthInches:8.35},
    storage:'Select the supported two-drive 7 mm SATA or NVMe module or the appropriate M.2 mini-storage option. A SAN-boot configuration uses the assigned vHBA.',
    adapter:'The required rear mLOM provides discovery and fabric access. A compatible VIC such as the 1440 can operate with the supported rear port expander.',mezz:singleMezz}),
  blade({id:'ucsb-b420-m3',name:'Cisco UCS B420 M3 Blade Server',purpose:'Compare a four-socket full-width blade with the half-width B200 and trace its additional adapters.',
    source:bladeGuides+'B420M3.pdf',size:full,drives:4,storage:'The four front positions accept supported local drives and storage configurations.',mezz:dualMezz}),
  blade({id:'ucsb-b420-m4',name:'Cisco UCS B420 M4 Blade Server',purpose:'Inspect the four-socket full-width M4 blade and its optional FlexStorage and adapter positions.',
    source:'https://www.cisco.com/c/dam/en/us/products/collateral/servers-unified-computing/ucs-b-series-blade-servers/b420m4-spec-sheet.pdf',
    size:full,drives:4,storage:'The illustrated FlexStorage arrangement provides four front drive positions. A diskless configuration is also available.',mezz:dualMezz}),
  blade({id:'ucs-b260-m4',name:'Cisco UCS B260 M4 Scalable Blade Server',purpose:'Recognize a full-width, two-socket B260 that can operate as a standalone blade or as a compatible tray in the B460 assembly.',
    source:m4ScalableGuide,size:{...full,depthInches:25.5},storage:'The two front bays take supported local SAS or SATA drives.',mezz:dualMezz,scalability:true}),
  blade({id:'ucs-b460-m4',name:'Cisco UCS B460 M4 Scalable Blade Server',purpose:'Inspect a four-socket assembly made from two compatible compute trays joined by the front scalability connector.',
    source:m4ScalableGuide,size:tall,drives:4,storage:'Each tray contributes two drive positions, for up to four supported drives in the assembly.',
    adapter:'The two trays contribute fabric adapters. Check the supported configuration and the corresponding chassis fabric paths before sourcing replacement parts.',scalability:true,doubleHeight:true}),
  blade({id:'ucsb-b480-m5',name:'Cisco UCS B480 M5 Blade Server',purpose:'Inspect a full-width M5 blade with four drive positions and two optional adapter slots beside its primary mLOM.',
    source:bladeGuides+'B480M5.pdf',size:full,drives:4,
    storage:'Supported configurations provide up to four SAS, SATA, or NVMe devices. Confirm the controller and media options for the blade build.',mezz:dualMezz}),
];
