const sheets = {
  fx3: 'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-9000-series-switches/datasheet-c78-744052.html',
  fx3h: 'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-9000-series-switches/datasheet-c78-743149.html',
  fx3s: 'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-9000-series-switches/datasheet-c78-744874.html',
  gx: 'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-9000-series-switches/nexus-9300-gx-series-switches-ds.html',
  gx2: 'https://www.cisco.com/site/us/en/products/collateral/networking/switches/nexus-9000-series-switches/nexus-9300-gx2-series-fixed-switches-data-sheet.html',
};

function dataPorts(label, count, connector, speeds, note, {x,span,rows=2}) {
  return {
    description: [label, count + ' × ' + connector + ' · ' + speeds, note],
    bank: {side:'front',role:'data',count,connector,x,span,rows},
  };
}

function servicePort(label, medium, note, {side,role,connector,x,y,span=.055}) {
  return {
    description: [label,medium,note],
    bank: {side,role,count:1,connector,x,y,span},
  };
}

function serviceConnections(side, hasOpticalManagement, stackOnRight) {
  const left = side === 'front' || stackOnRight;
  const leftColumn = left ? -.89 : .40;
  const rightColumn = left ? -.74 : .58;
  const ports = [
    servicePort('Copper management','RJ-45 · 10/100/1000BASE-T',
      'Connect the out-of-band management network here. Host and fabric traffic use the separate data ports.',
      {side,role:'management',connector:'RJ-45',x:leftColumn,y:-.40}),
    servicePort('Serial console','RJ-45 · RS-232',
      'Use a compatible serial console cable for local setup and recovery.',
      {side,role:'console',connector:'RJ-45',x:leftColumn,y:.42}),
    servicePort('USB storage','USB Type-A',
      'Use supported removable media for local software or configuration files.',
      {side,role:'storage',connector:'USB-A',x:rightColumn,y:-.40}),
  ];
  if (hasOpticalManagement) ports.push(
    servicePort('Optical management','1 Gbps SFP',
      'Use a supported SFP when the out-of-band management link requires an optical handoff.',
      {side,role:'management',connector:'SFP',x:rightColumn,y:.42}),
  );
  return ports;
}

function coolingAndPower(fanCount, stackedSupplies, stackOnRight) {
  const fanWidth = stackedSupplies ? .61 : .47;
  const powerNote = 'Choose model-supported power supplies with the required airflow. Use separate sources for feed redundancy when both supplies are installed.';
  const powerBay = (label,count,x,span,rows=1) => ({
    description: [label,count + ' replaceable rear power supply ' + (count===1 ? 'bay' : 'bays'),powerNote],
    bank: {side:'rear',role:'power',connector:'Power bay',count,x,span,rows},
  });
  const bays = stackedSupplies
    ? [powerBay('Power supply bays',2,.76,.18,2)]
    : [powerBay('Power supply bay 1',1,-.84,.13),powerBay('Power supply bay 2',1,.83,.13)];
  return [
    {
      description: ['Fan modules',fanCount + ' replaceable rear fans',
        'Match the fan modules to the chassis airflow and power supplies. Port-side intake draws from the data-port side. Port-side exhaust blows toward the data-port side.'],
      bank: {side:'rear',role:'expansion',connector:'Fan module',count:fanCount,x:stackOnRight ? .04 : -.16,span:fanWidth},
    },
    ...bays,
  ];
}

function model(name, purpose, source, {rackUnits=1,widthInches=17.3,depthInches}, ports, {
  fanCount,serviceSide='rear',hasOpticalManagement=true,stackedSupplies=false,
}) {
  const stackOnRight = stackedSupplies && serviceSide === 'rear';
  const parts = [
    ...ports,
    ...serviceConnections(serviceSide,hasOpticalManagement,stackOnRight),
    ...coolingAndPower(fanCount,stackedSupplies,stackOnRight),
  ];
  return {
    parentId:'nexus9300',
    product:{id:name.toLowerCase(),name,purpose,source},
    interfaces:parts.map(part => part.description),
    panel:{faceplate:{rackUnits,widthInches,depthInches,banks:parts.map(part => part.bank)}},
  };
}

const fxUplinks = dataPorts('Uplinks 49–54',6,'QSFP28','40/100 Gbps',
  'Connect to spines or other upstream switches. Check the interface, optic and port-group restrictions before using a breakout cable.',
  {x:.74,span:.19});

function fxLeaf(name, purpose, source, dimensions, {connector, speeds, downlinkNote, hasOpticalManagement}) {
  return model(name,purpose,source,dimensions,[
    dataPorts('Downlink cages 1–48',48,connector,speeds,downlinkNote,{x:-.20,span:.70}),
    fxUplinks,
  ],{fanCount:4,hasOpticalManagement});
}

function fxGigabit(name, purpose, legacyHalfDuplex) {
  const copper = legacyHalfDuplex
    ? [
      dataPorts('Copper downlinks 1–40',40,'RJ-45','10/100/1000 Mbps',
        'Connect copper devices and provision the switch power budget before using PoE.',
        {x:-.34,span:.46}),
      dataPorts('Legacy downlinks 41–48',8,'RJ-45','10/100 Mbps half-duplex',
        'These ports support legacy half-duplex devices. Select the documented duplex and link speed for the endpoint.',
        {x:.28,span:.12}),
    ]
    : [
      dataPorts('Copper downlinks 1–48',48,'RJ-45','10/100/1000 Mbps',
        'Connect copper devices at the data-center access or management edge.',
        {x:-.23,span:.64}),
    ];
  return model(name,purpose,sheets.fx3,{depthInches:19.7},[
    ...copper,
    dataPorts('SFP28 uplinks',4,'SFP28','1/10/25 Gbps',
      'Use these cages for intermediate-speed Ethernet uplinks. Check the model’s transceiver matrix before selecting the cable or optics.',
      {x:.57,span:.105}),
    dataPorts('QSFP28 uplinks',2,'QSFP28','40/100 Gbps',
      'Use the higher-speed uplinks when the attached fabric needs 40 or 100 GbE.',
      {x:.80,span:.10}),
  ],{fanCount:3});
}

const fxOptical = {
  connector:'SFP28',speeds:'1/10/25 Gbps',hasOpticalManagement:false,
  downlinkNote:'Match the port speed to the workload NIC and supported optics or direct-attach cable.',
};
const fxCopper = {
  connector:'RJ-45',speeds:'100 Mbps and 1/10 Gbps',
  downlinkNote:'Connect existing copper servers with BASE-T cabling rated for the selected speed and distance.',
};
const fxMultiGig = {
  connector:'RJ-45',speeds:'100 Mbps and 1/2.5/5/10 Gbps',
  downlinkNote:'Use multigigabit BASE-T for compatible endpoints. Compare endpoint draw, available PoE and the installed power supplies.',
};
const license24 = 'Cisco documents a 24-port entitlement for these downlinks. Check which ports are enabled before cabling the rack.';

const gxBreakout = 'Use a supported breakout cable and confirm the active breakout profile and compatible optic before counting the resulting logical links.';
const gx2Sfp = dataPorts('Fixed SFP+ data ports',2,'SFP+','1/10 Gbps',
  'Use these separate data cages for slower Ethernet attachments. The out-of-band management ports are distinct.',
  {x:-.54,span:.09});

function gx2(name, purpose, dimensions, count, compact = false) {
  return model(name,purpose,sheets.gx2,dimensions,[
    dataPorts('Fabric cages 1–' + count,count,'QSFP-DD','100/400 Gbps',
      'The data sheet lists 4×10G, 4×25G, 4×50G, 4×100G and 2×200G breakout options. ' + gxBreakout,
      compact ? {x:.12,span:.68} : {x:.27,span:.60}),
    compact ? {...gx2Sfp,bank:{...gx2Sfp.bank,x:-.78}} : gx2Sfp,
  ],{fanCount:compact ? 6 : 4,serviceSide:compact ? 'rear' : 'front',stackedSupplies:!compact});
}

export const nexusHardwareModels = [
  fxLeaf('N9K-C93180YC-FX3',
    'Connect 10 or 25 GbE workloads to a top-of-rack leaf, then use the six faster uplinks for fabric capacity.',
    sheets.fx3,{depthInches:19.6},fxOptical),
  fxLeaf('N9K-C93180YC-FX3H',
    'Use the 24-licensed-port version of the 93180YC-FX3 for a smaller host rack while keeping six fabric uplinks.',
    sheets.fx3h,{depthInches:19.6},{...fxOptical,
      downlinkNote:fxOptical.downlinkNote + ' ' + license24,
    }),
  fxLeaf('N9K-C93180YC-FX3S',
    'Connect mixed-speed optical or direct-attach hosts to a fixed 1 RU switch with 40 or 100 GbE fabric uplinks.',
    sheets.fx3s,{depthInches:19.6},{...fxOptical,
      downlinkNote:fxOptical.downlinkNote + ' Cisco documents Ethernet on this SKU. Native Fibre Channel is unsupported.',
    }),
  fxLeaf('N9K-C93108TC-FX3',
    'Keep existing copper server connections while handing off to the fabric on 40 or 100 GbE.',
    sheets.fx3,{depthInches:17.9},fxCopper),
  fxLeaf('N9K-C93108TC-FX3P',
    'Attach multigigabit copper or PoE devices where the access design needs faster copper and separate optical uplinks.',
    sheets.fx3,{depthInches:18},fxMultiGig),
  fxLeaf('N9K-C93108TC-FX3H',
    'Use the 24-licensed-port member of the 93108TC-FX3P hardware platform for a smaller copper deployment.',
    sheets.fx3h,{widthInches:17.2,depthInches:18},{...fxMultiGig,
      downlinkNote:'Verify the supported BASE-T speed for the installed software. ' + license24,
    }),
  fxGigabit('N9K-C9348GC-FX3',
    'Connect gigabit copper equipment and choose between SFP28 and QSFP28 uplinks at the rack or management edge.',false),
  fxGigabit('N9K-C9348GC-FX3PH',
    'Connect copper devices that need PoE and reserve the documented eight 10/100-Mbps half-duplex ports for legacy equipment.',true),
  model('N9K-C9316D-GX',
    'Build a compact fabric spine with 16 400-GbE-capable cages. Compare native links and breakouts before allocating capacity.',
    sheets.gx,{widthInches:17.37,depthInches:25.5},[
      dataPorts('Fabric cages 1–16',16,'QSFP-DD','40/100/400 Gbps',
        'The switch supports breakout on all 16 ports. The data sheet lists examples including 2×200G, 4×100G, 8×50G and 4×25G. ' + gxBreakout,
        {x:0,span:.81}),
    ],{fanCount:6}),
  model('N9K-C93600CD-GX',
    'Keep 40 or 100 GbE rack links while using a separate bank for higher-speed fabric connections.',
    sheets.gx,{widthInches:17.37,depthInches:25.5},[
      dataPorts('Data cages 1–28',28,'QSFP28','40/100 Gbps',
        'Ports 1–24 support 2×50G on all ports. Using 4×10G or 4×25G on odd ports disables the neighboring even ports. Ports 25–28 have separate breakout rules.',
        {x:-.23,span:.61}),
      dataPorts('Fabric cages 29–36',8,'QSFP-DD','40/100/400 Gbps',
        'Use QSFP-DD for the faster fabric links. Cisco documents more breakout modes when these ports are assigned a compatible downlink profile.',
        {x:.68,span:.24}),
    ],{fanCount:6}),
  model('N9K-C9364C-GX',
    'Aggregate many 40 or 100 GbE links in a fixed 2 RU fabric switch. Plan port-speed groups when mixing endpoint types.',
    sheets.gx,{rackUnits:2,widthInches:17.41,depthInches:22.59},[
      dataPorts('Fabric cages 1–64',64,'QSFP28','40/100 Gbps',
        'The NX-OS installation guide documents shared speed across each group of four adjacent ports. Verify the allowed breakout profiles and which neighboring ports must remain unused.',
        {x:0,span:.91,rows:4}),
    ],{fanCount:4,stackedSupplies:true}),
  gx2('N9K-C9332D-GX2B',
    'Deploy a 1 RU 400 GbE fabric switch with 32 GB of memory. Check the permitted optic power against the airflow and power supply options.',
    {depthInches:23.9},32,true),
  gx2('N9K-C9332D-GX2B-M',
    'Use the 64 GB memory SKU when the design calls for it. Its physical port layout matches the 32 GB N9332D-GX2B.',
    {depthInches:23.9},32,true),
  gx2('N9K-C9348D-GX2A',
    'Use the 48-port 2 RU option for higher 400 GbE density, with the management and serial connections on the port face.',
    {rackUnits:2,widthInches:17.41,depthInches:29.83},48),
  gx2('N9K-C9364D-GX2A',
    'Use the 64-port 2 RU switch as a high-density spine where many racks or fabric links meet.',
    {rackUnits:2,depthInches:29.78},64),
];
