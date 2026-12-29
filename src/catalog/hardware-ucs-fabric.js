const x9508Guide = 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/x/hw/x9508/install/b-ucs-x9508-install/m-ucsx-9508-chassis-overview.html';
const directGuide = 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/x-series-direct/hw/s9108/install/ucs-x-series-direct-9108-100g/m-overview.html';
const fiGuide = 'https://www.cisco.com/c/en/us/products/collateral/servers-unified-computing/ucs6536-fabric-interconnect-ds.html';
const x9508Size = {rackUnits:7,widthInches:17.55,heightInches:12.05,depthInches:34.81};

function part(label,medium,note,bank) {
  return {details:[label,medium,note],bank:{side:'rear',count:1,...bank}};
}

function model(parentId,id,name,purpose,source,size,parts,path) {
  return {
    parentId,product:{id,name,purpose,source},path,
    interfaces:parts.map(({details})=>details),
    panel:{faceplate:{...size,banks:parts.map(({bank})=>bank)}},
  };
}

const x9508Common = [
  part('Compute and PCIe node slots','8 × front single-slot positions',
    'Populate the chassis with a supported combination of compute and PCIe nodes. Wider nodes consume adjacent positions. Actual front ports and drives belong to the installed node.',
    {side:'front',connector:'Node bay',role:'expansion',count:8,x:-.21,span:.73,moduleHeight:.80}),
  part('Power supply bays','6 × front power supply bays',
    'The installed workload determines the supply count. In a grid configuration, supplies 1–3 and 4–6 correspond to the separate rear power groups.',
    {side:'front',connector:'PSU bay',role:'power',count:6,rows:6,x:.76,span:.20,rowSpacing:.138,moduleHeight:.119}),
  part('Power entry module 1','3 × IEC C20 inlets · supplies 1–3',
    'Connect the first set of AC inputs at the rear. Trace each inlet and its front supply together when checking the available power after a feed failure.',
    {connector:'IEC C20',role:'power-inlet',count:3,rows:3,x:-.85,y:.63,span:.092,rowSpacing:.085}),
  part('Power entry module 2','3 × IEC C20 inlets · supplies 4–6',
    'Use the second set of rear inlets for the remaining supplies. Grid redundancy requires independently fed power groups and enough capacity on either side.',
    {connector:'IEC C20',role:'power-inlet',count:3,rows:3,x:-.85,y:-.63,span:.092,rowSpacing:.085}),
  part('Chassis fans','4 × 100 mm fan modules',
    'The chassis fans draw air through the compute side and exhaust at the rear. The smaller fans in the fabric modules are separate parts.',
    {connector:'Fan module',role:'expansion',count:4,x:.11,span:.71,moduleHeight:.30}),
  part('X-Fabric module bays','2 × XFM positions',
    'Install compatible X-Fabric modules for a supported compute-to-PCIe-node design. These internal PCIe links serve accelerator expansion. The Ethernet or storage network uses the fabric interconnect path.',
    {connector:'X-Fabric module bay',role:'expansion',count:2,rows:2,x:.11,y:-.73,span:.72,rowSpacing:.14,moduleHeight:.12}),
];

const externalPath = ['Compute node','Intelligent Fabric Module','External UCS Fabric Interconnect','Ethernet or Fibre Channel fabric'];

function externalPair(connector,rate) {
  return [
    part('IFM A uplinks','8 × '+connector+' · '+rate,
      'Connect approved optics or cables from IFM A to server ports on external Fabric Interconnect A. The compute nodes use the internal chassis connector to reach this module.',
      {connector,role:'data',count:8,x:.11,y:.92,span:.70}),
    part('IFM B uplinks','8 × '+connector+' · '+rate,
      'Terminate IFM B on external Fabric Interconnect B. Verify fabric identity and the host paths through B before taking Fabric A out of service.',
      {connector,role:'data',count:8,x:.11,y:.48,span:.70}),
  ];
}

function directFabric(fabric,y) {
  return [
    part('Direct FI '+fabric+' unified ports','2 × QSFP28 · ports 1–2',
      'Use these ports for the supported Ethernet role or configure Fibre Channel breakout for the matching SAN fabric. The fabric interconnect is inside the chassis.',
      {connector:'QSFP28',role:'data',count:2,x:.58,y,span:.15}),
    part('Direct FI '+fabric+' Ethernet ports','6 × QSFP28 · ports 3–8',
      'Run these uplinks to the upstream Ethernet network using the supported optics and port roles. Compute nodes attach to the fabric internally.',
      {connector:'QSFP28',role:'data',count:6,x:.08,y,span:.43}),
    part('Direct FI '+fabric+' management','1 × RJ-45 out-of-band management',
      'Use the dedicated management network to operate this fabric interconnect separately from workload Ethernet and storage traffic.',
      {connector:'RJ-45',role:'management',x:-.37,y,span:.072}),
    part('Direct FI '+fabric+' console','1 × RJ-45 serial console',
      'Connect a serial terminal for initial configuration or local troubleshooting.',
      {connector:'RJ-45',role:'console',x:-.54,y,span:.072}),
  ];
}

export const ucsFabricHardwareModels = [
  model('ucs-x9508','ucs-x9508-bays','UCS X9508 chassis bays',
    'Identify eight front node positions and the power, cooling and fabric modules at the rear. Choose installed modules for the intended deployment.',
    x9508Guide,x9508Size,[
      ...x9508Common,
      part('Upper fabric module bays','2 × chassis fabric module positions',
        'A UCS X-Series build uses a matched pair of Intelligent Fabric Modules with external interconnects. An X-Series Direct build uses supported fabric interconnect modules in these upper positions.',
        {connector:'Fabric module bay',role:'expansion',count:2,rows:2,x:.11,y:.70,span:.72,rowSpacing:.16,moduleHeight:.14}),
    ],externalPath),
  model('ucs-x9508','ucs-x9508-ifm25','UCS X9508 with 25G IFMs',
    'Connect the chassis to external Fabric Interconnects A and B using a matched pair of 9108 25G Intelligent Fabric Modules.',
    x9508Guide,x9508Size,[...x9508Common,...externalPair('SFP28','25 GbE')],externalPath),
  model('ucs-x9508','ucs-x9508-ifm100','UCS X9508 with 100G IFMs',
    'Use paired 9108 100G Intelligent Fabric Modules and external fabric interconnects for redundant server connectivity.',
    x9508Guide,x9508Size,[...x9508Common,...externalPair('QSFP28','100 GbE')],externalPath),
  model('ucs-x9508','ucs-x9508-direct-100g','UCS X9508 with X-Series Direct 100G',
    'Connect the chassis directly to the Ethernet and storage fabrics using two embedded 9108 100G fabric interconnects. Inspect the unified ports and separate management links.',
    directGuide,x9508Size,[...x9508Common,...directFabric('A',.92),...directFabric('B',.48)],
    ['Compute node','Embedded 9108 Direct Fabric Interconnect','Ethernet or Fibre Channel fabric']),
  model('ucs-fi','ucs-fi-6536','Cisco UCS 6536 Fabric Interconnect',
    'Connect server-facing links to upstream Ethernet and Fibre Channel networks. Each cage has a configured role such as a server port, Ethernet uplink, or supported unified-port breakout.',
    fiGuide,{rackUnits:1,widthInches:17.3,heightInches:1.72,depthInches:24.7},[
      part('Ethernet and FCoE ports','32 × QSFP28 · ports 1–32',
        'Assign supported port roles for the attached equipment. For example, configure the cables to the X9508 IFMs as server ports and separate upstream links as uplinks.',
        {connector:'QSFP28',role:'data',count:32,rows:2,x:-.10,span:.76}),
      part('Unified ports','4 × QSFP28 · ports 33–36',
        'Select the supported Ethernet use or native Fibre Channel breakout. FC breakout can provide 8, 16, or 32 Gb/s links to the matching storage fabric.',
        {connector:'QSFP28',role:'data',count:4,rows:2,x:.83,span:.12}),
      part('Power supply bays','2 × field-replaceable supplies',
        'Connect the supplies to the intended power feeds and verify the remaining unit can support the interconnect after a feed failure.',
        {side:'front',connector:'Power supply',role:'power',count:2,x:0,span:.23,spread:.84}),
      part('Fan modules','6 × port-side exhaust fan modules',
        'The interconnect draws air from the fan and power side. Keep the port-side exhaust path clear.',
        {side:'front',connector:'Fan module',role:'expansion',count:6,x:-.11,span:.57}),
      part('Cluster links L1 and L2','2 × RJ-45 · 1 GbE',
        'Connect the matching cluster ports on the two fabric interconnects as documented for the management mode.',
        {side:'front',connector:'RJ-45',role:'management',count:2,rows:2,x:.62,span:.064}),
      part('Dedicated management','1 × RJ-45 · 1 GbE',
        'Connect the out-of-band management network. It provides an operating path separate from the workload uplinks.',
        {side:'front',connector:'RJ-45',role:'management',x:.50,y:.43,span:.064}),
      part('Serial console','1 × RJ-45 serial',
        'Connect a terminal for initial provisioning or recovery.',
        {side:'front',connector:'RJ-45',role:'console',x:.50,y:-.43,span:.064}),
      part('USB service port','1 × USB Type-A',
        'Use supported media for documented initialization and maintenance procedures.',
        {side:'front',connector:'USB-A',role:'peripheral',x:.72,y:.37,span:.05}),
    ],['UCS chassis or server','Fabric Interconnect','Ethernet or Fibre Channel fabric']),
];
