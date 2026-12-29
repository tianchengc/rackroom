const data3100v = 'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-3000-series-switches/datasheet-c78-736608.html';
const data3232c = 'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-3232c-switch/datasheet-c78-734883.html';
const breakoutGuide = 'https://www.cisco.com/c/en/us/support/docs/switches/nexus-3000-series-switches/200381-Nexus-3000-9000-Consolidated-Interface.html';
const hardwareGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus3000/hw/installation/guide/b_n3000_hardware_install_guide/b_n3000_hardware_install_guide_chapter_01.html';

function part(label,medium,note,bank) {
  return {interface:[label,medium,note],bank};
}

function model(parentId,name,purpose,source,dimensions,parts) {
  return {
    parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    interfaces:parts.map(item=>item.interface),
    panel:{faceplate:{rackUnits:1,widthInches:17.3,...dimensions,banks:parts.map(item=>item.bank)}},
  };
}

function data(label,media,note,connector,count,x,span,rows=2) {
  return part(label,count+' × '+connector+' · '+media,note,{side:'front',role:'data',connector,count,x,span,rows});
}

function servicePorts(side,{optical=false,usb=1,compact=false}={}) {
  const x = compact ? .29 : side==='front' ? -.89 : -.61;
  const offset = compact ? .17 : .15;
  return [
    part('Copper management','RJ-45 · out-of-band Ethernet',
      'Connect the switch to the operations network. Check the management link independently of the host and fabric links.',
      {side,role:'management',connector:'RJ-45',count:1,x,y:-.42,span:.06}),
    ...(optical ? [part('Optical management','SFP · out-of-band Ethernet',
      'Use a supported SFP if the management network is presented over fiber. Verify which physical connection carries the management interface.',
      {side,role:'management',connector:'SFP',count:1,x:x+offset,y:-.42,span:.06})] : []),
    part('Serial console','RJ-45 · RS-232',
      'Use the local serial console for initial setup and recovery while the management network is unavailable.',
      {side,role:'console',connector:'RJ-45',count:1,x,y:.42,span:.062}),
    part('USB storage',usb+' × USB Type-A',
      'Connect approved removable storage for local files or recovery media.',
      {side,role:'storage',connector:'USB-A',count:usb,x:x+offset,y:.42,span:.06,rows:usb,rowSpacing:.23}),
  ];
}

function cooling(fans,{stacked=false,power='AC or DC',serviceOnFront=false}={}) {
  const airflow = 'Match the fan and power supply airflow to each other and to the rack. Port-side intake draws air in through the network ports.';
  const powerNote = 'Fit the power supplies approved for this chassis. Use independent feeds when the installed configuration supports redundancy.';
  const supply = (name,count,x,span,rows) => part(name,power+' · hot-swappable',powerNote,
    {side:'rear',role:'power',connector:'Power bay',count,x,span,rows,moduleHeight:stacked ? .36 : .74,rowSpacing:.46});
  return [
    part('Rear fan modules',fans+' replaceable module positions',airflow,
      {side:'rear',role:'expansion',connector:'Fan module',count:fans,x:stacked ? -.47 : serviceOnFront ? 0 : .14,span:stacked ? .49 : .43}),
    ...(stacked ? [supply('Stacked power supply bays',2,.83,.16,2)] : [
      supply('Power supply bay 1',1,-.86,.12,1),
      supply('Power supply bay 2',1,.87,.12,1),
    ]),
  ];
}

function model31108(name,{copper=false,licensed32=false}={}) {
  const hostMedia = copper ? 'RJ-45' : 'SFP+';
  const hostNote = copper
    ? 'Connect server NICs over rated twisted-pair copper. The host speed depends on both link ends and the cabling.'
    : 'Connect server NICs with a supported optical transceiver or direct-attach cable. Confirm the speed and module compatibility at both ends.';
  const licenseNote = licensed32
    ? ' This chassis has 48 physical jacks. The factory license enables 32 ports, and the N3K-16T-UPG adds the other 16.'
    : '';
  return model('nexus3100v',name,
    'Connect rack servers over '+(copper ? 'BASE-T copper' : 'SFP+ Ethernet')+' and aggregate their traffic on six QSFP28 uplinks.'+licenseNote,
    data3100v,{depthInches:22.3},[
      data('Host ports 1–48',copper ? '100 Mb/s and 1/10 GbE' : 'up to 10 GbE',
        hostNote+licenseNote,hostMedia,48,-.21,.67),
      data('QSFP28 uplinks 49–52','40/100 GbE or 4 × 10 GbE',
        'These four cages support 100 or 40 GbE and 4 × 10 GbE breakout in either documented chassis port mode. Check the deployed transceiver and interface configuration.',
        'QSFP28',4,.58,.13),
      data('Mode-dependent uplinks 53–54','40/100 GbE or 40 GbE with 4 × 10 GbE',
        'These two cages use the active hardware port mode. One mode supports 100 and 40 GbE, and the other supports 40 GbE and 4 × 10 GbE breakout. Changing mode requires a reboot.',
        'QSFP28',2,.81,.064),
      ...servicePorts('rear',{optical:true}),
      ...cooling(4),
    ]);
}

const model3132qv = model('nexus3100v','N3K-C3132Q-V',
  'Aggregate 40 GbE rack links and break out selected cages into 10 GbE lanes. The first QSFP+ cage shares its lanes with the four dedicated SFP+ cages.',
  data3100v,{depthInches:19.7},[
    data('Alternate SFP+ bank','4 × 10 GbE lanes from port 1',
      'This bank and QSFP+ port 1 are two physical access paths to the same lanes. Check the active front port selection before attaching the four links.',
      'SFP+',4,-.80,.15),
    data('QSFP+ ports 1–2','40 GbE and profile-dependent breakout',
      'Only port 1 is multiplexed with the dedicated SFP+ cages. A two-port adapter in cages 1 and 2 cannot be used when the SFP+ bank makes port 1 inactive.',
      'QSFP+',2,-.52,.051),
    data('QSFP+ ports 3–24','40 GbE and 4 × 10 GbE breakout',
      'Read the chassis port mode before selecting native 40 GbE or individual 10 GbE lanes. Validate the matching peer media and interface.',
      'QSFP+',22,.09,.563),
    data('Profile-dependent QSFP+ ports 25–32','40 GbE or model-specific breakout',
      'The 32-port mixed mode limits breakout to ports 1–24. The 104 × 10 GbE mode breaks out ports 1–26 and leaves ports 27–32 unavailable.',
      'QSFP+',8,.86,.17),
    ...servicePorts('rear'),...cooling(4),
  ]);

const model3232c = model('nexus3200','N3K-C3232C',
  'Use 32 QSFP28 cages for native fabric links or supported Ethernet breakout. Two separate SFP+ cages provide 10 GbE connectivity.',
  data3232c,{depthInches:22.4},[
    data('Fixed SFP+ data ports','10 GbE',
      'Use these front cages for an independent 10 GbE Ethernet attachment. Use the separate management port for out-of-band access.',
      'SFP+',2,-.82,.067),
    data('QSFP28 fabric ports 1–32','40/100 GbE · supported breakout',
      'Use a qualified cable for native Ethernet, 4 × 10 GbE, 4 × 25 GbE, or 2 × 50 GbE as supported by the selected speed and NX-OS release. A documented two-cage adapter maps its upper and lower groups to the corresponding QSFP28 cages.',
      'QSFP28',32,.06,.77),
    ...servicePorts('rear',{usb:2}),...cooling(4),
  ]);

const model3264q = model('nexus3200','N3K-C3264Q',
  'Connect a high-density 40 GbE leaf or spine. Cisco documents two 10 GbE breakout interfaces per cage on supported software.',
  breakoutGuide,{rackUnits:2,widthInches:17.41,depthInches:22.32},[
    data('Fixed SFP+ data ports','separate Ethernet attachment',
      'These are separate front-panel SFP+ cages. Identify the port in NX-OS and verify supported media before patching.',
      'SFP+',2,-.58,.066),
    data('QSFP+ fabric ports 1–64','40 GbE native or 2 × 10 GbE breakout',
      'Cisco documents at most 128 logical ports with 2 × 10 GbE breakout. A supported QSA and SFP+ can also present a single 10 GbE link. Check the interface and software before moving a circuit.',
      'QSFP+',64,.24,.68,4),
    ...servicePorts('front',{usb:2}),...cooling(2,{serviceOnFront:true}),
  ]);

const model3264ce = model('nexus3200','N3K-C3264C-E',
  'Plan native and breakout Ethernet across 64 QSFP28 cages. The active port template determines which cages are available and which can split into lower-speed lanes.',
  hardwareGuide,{rackUnits:2,widthInches:17.4,depthInches:23.5},[
    data('Fixed SFP+ data ports 65–66','1/10 GbE',
      'Connect a slower data endpoint here. Copper and SFP out-of-band management are on the rear.',
      'SFP+',2,-.90,.061),
    data('QSFP28 ports 1–24','native and template-dependent breakout',
      'Template 2 enables 4 × 10 or 4 × 25 GbE breakout here. Check the configured template, target lane, and approved cable before commissioning.',
      'QSFP28',24,-.51,.28,4),
    data('QSFP28 ports 25–28','template-dependent availability',
      'These cages are unavailable in Template 2. Confirm current mode before trying to enable a circuit.',
      'QSFP28',4,-.17,.049,4),
    data('QSFP28 ports 29–32','template-dependent availability',
      'Template 2 allows 40 or 100 GbE on these cages. Template 3 leaves them unavailable.',
      'QSFP28',4,-.061,.049,4),
    data('QSFP28 ports 33–36','template-dependent availability',
      'These cages are unavailable in Template 2 and operational in Template 3. Verify the active port mode before reconnecting a service.',
      'QSFP28',4,.048,.049,4),
    data('QSFP28 ports 37–48','template-dependent availability',
      'Template 2 allows 40 or 100 GbE on these cages. Template 3 leaves them unavailable.',
      'QSFP28',12,.255,.145,4),
    data('QSFP28 ports 49–64','40/100 GbE · MACsec-capable bank',
      'These cages support 40 and 100 GbE in Templates 1 and 2 and are unavailable in Template 3. Check the peer requirements before selecting a cage.',
      'QSFP28',16,.62,.192,4),
    ...servicePorts('rear',{optical:true,compact:true}),...cooling(3,{stacked:true}),
  ]);

export const nexus3100vModels = [
  model31108('N3K-C31108PC-V'),
  model31108('N3K-C31108TC-V',{copper:true}),
  model31108('N3K-C31108TCV-32T',{copper:true,licensed32:true}),
  model3132qv,
];

export const nexus3200Models = [model3232c,model3264q,model3264ce];
