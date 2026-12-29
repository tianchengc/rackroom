const hardwareGuides = 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/x/hw';
const overview = modelPath => `${hardwareGuides}/${modelPath}/m-overview.html`;

const networkPath = ['Compute node VIC','X9508 direct fabric connector','X9508 IFM or Direct fabric interconnect','Ethernet or storage fabric'];
const acceleratorPath = ['Compute node PCIe mezzanine','Pair of X9416 X-Fabric modules','X440p rear connector','GPU risers'];

const singleSlotSize = {widthInches:11.28,heightInches:1.8,depthInches:22.44};
const twoSlotSize = {widthInches:11.28,heightInches:3.67,depthInches:23.8};

function part(label,medium,note,bank) {
  return {details:[label,medium,note],bank:{side:'front',count:1,...bank}};
}

function model(parentId,pid,purpose,source,size,parts,path) {
  return {
    parentId,
    product:{id:pid.toLowerCase(),name:pid,purpose,source},
    path,
    interfaces:parts.map(({details})=>details),
    panel:{faceplate:{...size,banks:parts.map(({bank})=>bank)}},
  };
}

function computeNode({parentId,pid,purpose,source,size=singleSlotSize,storage,nic,rearCard,twoSlots=false}) {
  const frontY = twoSlots ? .57 : 0;
  const parts = [
    part('Local console','1 × OCuLink service connector',
      'The separately ordered UCSX-C-DEBUGCBL links a VGA monitor, host serial terminal and USB keyboard or mouse to the node for operating system or BIOS access.',
      {connector:'OCuLink',role:'console',x:-.89,y:frontY-.24,span:.085,markerScale:.60}),
    part('Power and system indicators','Power, activity, health and locator indicators',
      'Match the locator light to the node before servicing it. Check the health and activity lights alongside the system inventory in Cisco Intersight.',
      {connector:'Status LED',role:'indicator',count:4,x:-.73,y:frontY+.31,span:.13,markerScale:.60}),
    part('Front drive carriers','6 × 2.5-inch drive bays, as illustrated',storage,
      {connector:'SFF drive',role:'drive',count:6,rows:2,x:.02,y:frontY,span:.63,
        rowSpacing:twoSlots ? .22 : .42,moduleHeight:twoSlots ? .18 : .34}),
    part('Primary tray intake','Front ventilation grille',
      'The X9508 fans pull air through the node. Cover each unused drive bay with the specified blank to maintain cooling airflow.',
      {connector:'Ventilation grille',role:'vent',count:12,rows:3,x:.79,y:frontY,span:.16,rowSpacing:twoSlots ? .12 : .23}),
  ];
  if (twoSlots) {
    parts.push(part('Secondary compute tray','Second adjacent chassis position',
      'The two trays form one compute node that installs upright. The secondary carries CPUs 3 and 4 and their memory. Use the primary tray for the node’s local console, drives and fabric options.',
      {connector:'Secondary tray',role:'expansion',x:0,y:-.63,span:.88,moduleHeight:.37}));
  }
  parts.push(
    part('Direct chassis connector','Internal orthogonal fabric mating interface',
      'The blade enters the X9508 vertically. Its rear fabric connection mates directly to the installed chassis fabric hardware. Ethernet or storage cables attach at the appropriate fabric uplinks.',
      {side:'rear',connector:'Direct fabric connector',role:'expansion',x:-.31,y:frontY,span:.46,
        moduleHeight:twoSlots ? .29 : .64}),
    part('Modular LAN on motherboard','1 × internal modular VIC position',nic,
      {side:'top',connector:'mLOM socket',role:'expansion',x:-.48,y:.82,span:.33,moduleHeight:.14}),
    part('Rear mezzanine slot','1 × internal mezzanine option',rearCard,
      {side:'top',connector:'Mezzanine socket',role:'expansion',x:.48,y:.82,span:.33,moduleHeight:.14}),
  );
  return model(parentId,pid,purpose,source,size,parts,networkPath);
}

const standardStorage = 'Select a compatible front storage controller for up to six hot-pluggable SAS, SATA or NVMe drives. The drive and controller combination determines pass-through and RAID support.';
const m8IntelStorage = 'The illustrated 2.5-inch front module supports up to six drives with a compatible controller. The alternate E3.S pass-through module supports up to nine E3.S NVMe drives.';
const x440pMezzanine = 'Select the supported VIC and bridge to add network capacity, or install the PCIe mezzanine card to reach a paired X440p through the X9416 X-Fabric modules inside the chassis.';
const xSeriesM8Mezzanine = 'A compatible NIC mezzanine can extend the Ethernet fabric with the required bridge. Select the Gen 4 PCIe mezzanine for a supported X440p configuration or the Gen 5 PCIe mezzanine for a supported X580p configuration.';

export const ucsXComputeHardwareModels = [
  computeNode({
    parentId:'ucs-x210c',pid:'UCSX-210C-M6',
    purpose:'Explore the first X210c generation, a single-slot compute node for third-generation Intel Xeon Scalable processors in the UCS X9508 chassis.',
    source:overview('210c-m6/install/b-cisco-ucs-x210c-m6-install'),
    size:{widthInches:11.79,heightInches:1.93,depthInches:24.97},
    storage:standardStorage,
    nic:'Choose a supported Cisco Virtual Interface Card (VIC), such as the 14425 or 15420. The adapter carries server traffic toward the two chassis network fabrics over internal links.',
    rearCard:x440pMezzanine,
  }),
  computeNode({
    parentId:'ucs-x210c',pid:'UCSX-210C-M7',
    purpose:'Inspect the single-slot node for fourth- or fifth-generation Intel Xeon Scalable processors. It shares the X9508 chassis power, fans and network fabrics.',
    source:overview('x210c-m7/install/b-cisco-ucs-x210c-m7-install-guide'),
    storage:standardStorage,
    nic:'Compatible examples include the Cisco VIC 15420 and 15231. The selected VIC and chassis fabric module determine the available links to fabrics A and B.',
    rearCard:x440pMezzanine,
  }),
  computeNode({
    parentId:'ucs-x210c',pid:'UCSX-210C-M8',
    purpose:'Inspect the single-slot Intel Xeon 6 node and trace its connection from the onboard VIC to both chassis fabrics.',
    source:overview('x210c-m8/install/b-x210c-m8-install'),
    storage:m8IntelStorage,
    nic:'Install a compatible VIC such as the 15420 or 15230. Use Cisco’s VIC and fabric compatibility information to size the links to each fabric.',
    rearCard:xSeriesM8Mezzanine,
  }),
  computeNode({
    parentId:'ucs-x215c',pid:'UCSX-215C-M8',
    purpose:'Explore the single-slot AMD EPYC node for the X9508. Follow its chassis fabric connections and compare its storage options with the Intel X210c.',
    source:overview('x215c-m8/install/b-cisco-ucs-x215c-m8-install'),
    storage:'The 2.5-inch front module supports up to six drives. The optional E3.S pass-through front module provides up to eight supported E3.S NVMe drive positions on this node.',
    nic:'Cisco lists the VIC 15420 and 15230. The adapter sends server traffic to the two intelligent fabric modules through the chassis connection.',
    rearCard:xSeriesM8Mezzanine,
  }),
  computeNode({
    parentId:'ucs-x410c',pid:'UCSX-410C-M7',
    purpose:'See how the two X410c trays form one compute node with up to four Intel Xeon Scalable processors across two adjacent X9508 slots.',
    source:overview('x410c-m7/install/b-cisco-ucs-x410c-m7-install-guide'),
    size:twoSlotSize,twoSlots:true,
    storage:standardStorage,
    nic:'Install a supported Cisco VIC such as the 15420 or 15231 on the primary tray. This node receives its network connectivity through the primary tray’s fabric connection.',
    rearCard:x440pMezzanine,
  }),
  computeNode({
    parentId:'ucs-x410c',pid:'UCSX-410C-M8',
    purpose:'Explore the two-slot node for up to four Intel Xeon 6 processors. Its primary tray provides local storage, console and network connectivity for the complete node.',
    source:overview('x410c-m8/install/b-cisco-ucs-x410c-m8-install'),
    size:twoSlotSize,twoSlots:true,
    storage:m8IntelStorage,
    nic:'Supported examples include the Cisco VIC 15420 and 15230. Workload traffic travels from the primary tray’s adapter to the matching chassis fabric modules.',
    rearCard:'The optional Cisco VIC 15422 connects to the VIC 15420 mLOM through the associated UCS VIC 15000 bridge. Check the fabric and adapter combination when sizing the node’s network capacity.',
  }),
  model('ucs-x440p','UCSX-440P',
    'Inspect the single-slot PCIe expansion node adding GPU capacity to a compatible paired X-Series compute node over the Gen 4 X-Fabric.',
    overview('x440p/install/b-cisco-ucs-x440p-gen4-pcie-install-guide'),
    {...singleSlotSize,depthInches:24},[
      part('PCIe node indicators','2 × locator and health LEDs',
        'The blue locator identifies the accelerator and follows the paired compute node’s locator. The health LED indicates power and faults.',
        {connector:'Status LED',role:'indicator',count:2,x:-.82,y:.32,span:.105}),
      part('Node ejector','Front release and two handles',
        'After following the service procedure for the paired host and checking the health LED, use the ejector to release the node from its chassis slot.',
        {connector:'Ejector button',role:'button',x:.02,y:-.68,span:.09,buttonSize:.037}),
      part('Accelerator ventilation','Front air intake',
        'The chassis cooling system draws air across the GPUs. Use the specified blanks in unused GPU positions so air follows the intended path.',
        {connector:'Ventilation grille',role:'vent',count:32,rows:4,x:.08,y:.18,span:.69,rowSpacing:.17}),
      part('GPU riser cages','2 × internal riser positions',
        'A Type A riser accepts one supported x16 GPU. A Type B riser accepts up to two supported x8 GPUs. With two risers the node supports up to two Type A or four Type B GPUs.',
        {side:'top',connector:'GPU riser cage',role:'expansion',count:2,x:0,y:.35,span:.72,moduleHeight:.34}),
      part('PCIe fabric connector','PCIe Gen 4 · two x16 host paths',
        'The mating assembly connects to the X9508’s two X9416 X-Fabric modules. Those modules carry PCIe to the mezzanine card in the paired host. Host Ethernet takes the separate VIC and network fabric path.',
        {side:'rear',connector:'PCIe fabric assembly',role:'expansion',x:.23,span:.59,moduleHeight:.64}),
    ],acceleratorPath),
];
