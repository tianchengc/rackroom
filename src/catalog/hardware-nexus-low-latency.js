const fusionData = 'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-3550-series/datasheet-c78-743963.html';
const fusionL2Data = 'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-3550-series/nexus-3550-f-program-app-platform-ds.html';
const fusionHptData = 'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-3550-series/datasheet-c78-743875.html';
const hydraData = 'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-3550-series/datasheet-c78-743831.html';
const tritonGuide = 'https://www.cisco.com/c/en/us/td/docs/dcn/nexus3550/3550-t/hw/hig/cisco-nexus-3550-t-hardware-installation-guide/b_n3500_hardware_install_guide_chapter_01.html';
const fixedData = 'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-3548-switch/data_sheet_c78-707001.html';
const fusionLifecycle = ' Cisco ended sales on April 10, 2023 and lists April 30, 2028 as the last support date.';

function part(name, medium, note, connector, role, layout) {
  return {
    instruction:[name,medium,note],
    bank:{count:1,side:'front',y:0,connector,role,...layout},
  };
}

function model(parentId, name, purpose, source, parts, dimensions={}) {
  return {
    parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    interfaces:parts.map(({instruction}) => instruction),
    panel:{faceplate:{rackUnits:1,...dimensions,banks:parts.map(({bank}) => bank)}},
  };
}

function dataPorts(name, medium, note, connector, count, x, span, role='data') {
  return part(name,medium,note,connector,role,{count,x,span,rows:2});
}

function management(x, y, speed, connector='RJ-45') {
  return part('Out-of-band management',`${connector} · ${speed}`,
    'Connect the management interface to the operations network for configuration and monitoring.',
    connector,'management',{x,y,span:.062});
}

function serialConsole(x, y, connector='RJ-45') {
  const usb = connector==='Micro-USB';
  return part(usb ? 'USB serial console' : 'Serial console',usb ? connector : 'RJ-45 · RS-232',
    'Attach a local console for initial setup or recovery when IP management is unavailable.',
    connector,'console',{x,y,span:.056});
}

function storage(x, y, count=1, span=.064) {
  return part('USB storage',`${count} × USB Type-A`,
    'Connect supported removable media for software updates or local file transfer.',
    'USB Type-A','storage',{x,y,count,span});
}

function clock(name, medium, note, x, y, connector='SMA', role='timing') {
  return part(name,medium,note,connector,role,{x,y,span:.058});
}

function rearModules(fanCount, powerType, {fansAtEnds=false}={}) {
  const rear = {side:'rear',x:0};
  return [
    part('Dual power supply bays',`2 hot-swappable bays · ${powerType}`,
      'Fit supported power supplies with airflow that matches the fan modules. Two installed supplies provide redundancy.',
      'Power bay','power',{...rear,count:2,span:.32,spread:fansAtEnds ? .31 : .76}),
    part('Fan modules',`${fanCount} rear hot-swappable fans`,
      'Match the modules to the port-side intake or exhaust airflow configuration used in the rack.',
      'Fan module','expansion',{...rear,count:fanCount,span:fansAtEnds ? .28 : .55,spread:fansAtEnds ? .78 : undefined}),
  ];
}

function timing3550(gpsLabel='GPS antenna input') {
  return [
    clock('Pulse per second','SMA · PPS clock input/output',
      'Attach a supported pulse-per-second reference to align hardware timestamps across the monitoring path. Check the software image for timing capabilities.',.91,.43),
    clock(gpsLabel,'SMA · receiver RF input',
      'Connect a compatible antenna to the receiver when using satellite time as the timestamp reference. Check the software image for timing capabilities.',.91,-.43),
  ];
}

const fusionOptions = 'The bay accepts a 16-port SFP+ or 4-port QSFP+ line card. Choose the optics and configure the circuit roles on installed ports.';

function fusion(name, purpose, source, bayUse) {
  const bays = ['A','B','C'].map((letter,index) => part(`Line-card bay ${letter}`,'Front module slot · 16 SFP+ or 4 QSFP+',
    `${fusionOptions} ${bayUse[index]}`,
    'Line card bay','expansion',{x:[-.73,-.20,.33][index],span:.237,moduleHeight:.75}));
  return model('nexus3550',name,purpose+fusionLifecycle,source,[
    ...bays,
    management(.65,.42,'10/100 Mb/s'),serialConsole(.65,-.42),storage(.78,0),
    ...timing3550(name==='N35-FHPT-48X' ? 'GNSS antenna input' : 'GPS antenna input'),
    ...rearModules(2,'AC or DC',{fansAtEnds:true}),
  ]);
}

const layer1 = 'Configure a bidirectional patch to keep the live path connected, then fan out a copy to an analyzer on a separate installed port.';

const fusionModels = [
  fusion('N35-F-48X',
    'Create electrical Layer 1 patches, transparent taps and one-to-many fan-out with the Fusion matrix switch. The chassis has three bays for interchangeable data line cards.',
    fusionData,[layer1,layer1,layer1]),
  fusion('N35-FM-48X',
    'Use the Fusion multiplexer to combine traffic from several ports onto one uplink. The FPGA supports low-latency FastMux and a buffered Mux mode for different rates or traffic patterns.',
    fusionData,[
      'Assign populated ports as downstream Mux inputs where appropriate.',
      'The uplink is selected in software for each Mux object.',
      'Installed ports can also be used for Layer 1 patches and tap copies.',
    ]),
  fusion('N35-FS-48X',
    'Use a programmable Layer 2 forwarding application on the Fusion platform. FPGA functions can add switching, multiplexing or timestamped monitoring to the Layer 1 matrix.',
    fusionL2Data,[
      'Add installed ports to a Layer 2 switch object.',
      'Programmable switching and multiplexing use the internal FPGA module.',
      'Assign a separate installed port to send a mirror stream to analysis equipment.',
    ]),
  fusion('N35-FHPT-48X',
    'Timestamp monitoring copies at 70 ps resolution while the live traffic follows a transparent Layer 1 patch. Combine captured streams for a downstream analyzer and synchronize the clock using PPS, GNSS or PTP.',
    fusionHptData,[
      'Configure a bidirectional Layer 1 patch for the live link and tap only the required ingress directions.',
      'Select the populated ports that feed the capture aggregation function. Cisco documents up to 40 ingress ports.',
      'Assign populated ports to send timestamped copies to analysis equipment. Cisco documents up to eight 10 Gb/s monitor egress ports.',
    ]),
];

function hydra(name, connector, cages, lanesPerCage) {
  return model('nexus3550',name,
    `Patch or replicate signals in the Hydra Layer 1 matrix across ${cages*lanesPerCage} lanes. A configured tap copies traffic to analysis equipment while the live patch remains in use.`+fusionLifecycle,
    hydraData,[
      dataPorts('Layer 1 matrix connections',`${cages} × ${connector} · ${lanesPerCage} lanes per cage`,
        `Break out a supported optic or cable to ${lanesPerCage} individually configurable 1/10 Gb/s lanes. Configure which lanes are used for live paths, tap destinations or fan-out.`,
        connector,cages,-.21,.734),
      management(.65,.43,'1 GbE'),management(.65,-.43,'10 GbE','SFP+'),
      serialConsole(.78,.54),serialConsole(.78,0,'Micro-USB'),storage(.78,-.58),
      ...timing3550(),...rearModules(3,'AC or DC'),
    ]);
}

const triton = model('nexus3550','N35-T-48X',
  'Run low-latency switching or other supported FPGA applications on the fixed-port Triton chassis. The loaded software determines which ports and speeds are available.',
  tritonGuide,[
    dataPorts('FPGA data ports 1–40','40 × SFP28',
      'NX-OS 10.6(3)F supports 25 GbE on the first 40 cages. A supported 1/10 GbE image such as 10.2(3v) makes all 48 available at those lower speeds.',
      'SFP28',40,-.33,.63),
    dataPorts('FPGA data ports 41–48','8 × SFP28',
      'These cages work with the documented 48-port 1/10 GbE image. They are disabled in the 40-port 25 GbE release.',
      'SFP28',8,.473,.127),
    management(.67,.42,'10/100/1000 Mb/s'),management(.67,-.42,'1 GbE','SFP+'),
    serialConsole(.79,.56),serialConsole(.79,0,'Micro-USB'),storage(.79,-.56),
    ...timing3550(),...rearModules(2,'AC or DC',{fansAtEnds:true}),
  ]);

const fixedSize = {widthInches:17.3,heightInches:1.72,depthInches:18.38};
const fixedGeneration = {
  original:{suffix:'10G',name:'',lifecycle:' Cisco lists October 7, 2016 as end of sale and October 31, 2021 as the last support date.'},
  x:{suffix:'10GX',name:'-X',lifecycle:' Cisco lists January 31, 2022 as end of sale and January 31, 2027 as the last support date.'},
  xl:{suffix:'XL',name:'-XL',lifecycle:''},
};

function fixed3500(portLicense, generation) {
  const {suffix,name,lifecycle} = fixedGeneration[generation];
  const base24 = portLicense===24;
  const original = generation==='original';
  const dataNote = 'Use compatible 1/10 GbE optics or direct-attach cables. A configured SPAN destination receives mirrored traffic and is separate from normal forwarding.';
  const warp = ' Warp SPAN copies ingress on dedicated Ethernet1/36 to selected groups of egress ports while original traffic forwards normally.';
  const data = base24 ? [
    dataPorts('Licensed data ports','24 × SFP+ · enabled by the base license',dataNote,'SFP+',24,-.137,.37),
    dataPorts('Additional data cages','24 × SFP+ · license upgrade required',
      'The 48-cage chassis is populated with SFP+ cages. The additional group becomes usable when the 48-port upgrade is licensed.'+warp,
      'SFP+',24,.661,.37,'disabled'),
  ] : [
    dataPorts('Data ports','48 × SFP+ · 1/10 GbE',dataNote+warp,'SFP+',48,.262,.746),
  ];
  const variant = generation==='xl' ? ' The XL revision has more system memory and bootflash for NX-OS management.' :
    generation==='x' ? ' The X revision adds hardware multicast NAT and latency monitoring.' : '';
  return model('nexus3500',`N3K-C35${portLicense}P-${suffix}`,
    `Use the Nexus 35${portLicense}${name} for low-latency Layer 2 and Layer 3 switching. ${base24 ? 'The base license enables 24 of the 48 SFP+ cages.' : 'All 48 fixed SFP+ cages are available for forwarding and monitoring.'}${variant}${lifecycle}`,
    fixedData,[
      ...data,
      management(-.92,.4,'10/100/1000 Mb/s'),serialConsole(-.8,.4),
      ...(original ? [part('Inactive management jack','RJ-45 · disabled on the original chassis',
        'Use the adjacent enabled management port. Cisco identifies this second jack as unavailable.',
        'RJ-45','disabled',{x:-.92,y:-.4,span:.049})] : []),
      original ? storage(-.8,-.45,1,.049) : storage(-.855,-.45,2,.12),
      clock('Pulse-per-second connector','RF1.0/2.3 QuickConnect coax · 1 PPS',
        'Cisco documents the physical timing connector. Check your NX-OS release before relying on PPS output.',
        -.67,.12,'Mini coax RF1.0/2.3'),
      ...rearModules(4,'AC or DC'),
    ],fixedSize);
}

export const nexusLowLatencyModels = [
  triton,...fusionModels,
  hydra('N35-H-144X','QSFP+',36,4),
  hydra('N35-H-160X','QSFP-DD',20,8),
  ...Object.keys(fixedGeneration).flatMap(generation => [fixed3500(48,generation),fixed3500(24,generation)]),
];
