const dn4Guide = 'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/3-3-x/install-guide/4thgen/cisco-catalyst-center-33x-4thgen-install-guide/review-appliance-features-33x-4thgen/front-and-rear-panels-4thgen.html';
const dn3Guide = 'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/3-3-x/install-guide/3rdgen/cisco-catalyst-center-33x-3rdgen-install-guide/g_review_appliance_features_2_x_x_3rdgen/c_front_and_rear_panels_3rdgen.html';
const dn2Guide = 'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/2-3-7/install_guide/b_cisco_catalyst_center_install_guide_237x_2ndGen/m_review_appliance_features_2_3_7_2ndgen.html';
const dn1Guide = 'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/dna-center/2-3-2/install_guide/1stgen/b_cisco_dna_center_install_guide_2_3_2_1stGen/m_review_appliance_features_2_3_2_1stgen.html';

function part(label,medium,note,placement) {
  return {details:[label,medium,note],bank:{side:'rear',count:1,...placement}};
}

function port(label,medium,note,connector,role,x,y,placement={}) {
  return part(label,medium,note,{connector,role,x,y,span:.065,moduleHeight:.22,...placement});
}

const frontKvm = port('Front KVM','Cisco VGA, serial, and USB breakout',
  'Attach the supported breakout cable for local console access.',
  'KVM','console',.91,-.45,{side:'front',span:.06});

function rearInterfaces(optical,vertical) {
  const {connector,primary,secondary} = optical;
  const opticalMedium = connector==='SFP28' ? 'SFP28 cage · 10 GbE appliance link' : 'SFP+ · 10 GbE';
  const enterprise = vertical ? {x:-.18,y:.59} : {x:-.66,y:.48};
  const cluster = vertical ? {x:-.18,y:.23} : {x:-.51,y:.48};
  const bondPorts = vertical
    ? {x:.19,y:.30,count:4,rows:4,rowSpacing:.15,span:.085}
    : {x:.01,y:.48,count:4,span:.33};
  const bondOrder = vertical
    ? 'Top to bottom: Management, Internet, Enterprise, Intracluster.'
    : 'Left to right: Intracluster, Enterprise, Internet, Management.';
  return [
    port('Primary Enterprise',opticalMedium,
      `${primary}. Connect to the network that reaches managed switches, routers, and wireless infrastructure.`,
      connector,'data',enterprise.x,enterprise.y),
    port('Primary Intracluster',opticalMedium,
      `${primary}. This port carries node-to-node Catalyst Center traffic in a clustered deployment. Follow the cabling guide for the planned cluster.`,
      connector,'ha',cluster.x,cluster.y),
    port('Secondary ports for NIC bonding',`4 × ${opticalMedium}`,
      `${secondary}. ${bondOrder} These secondary interfaces are used when NIC bonding is configured.`,
      connector,'data',bondPorts.x,bondPorts.y,bondPorts),
    port('Primary Management','RJ-45 · 1/10 GbE',
      'Connect to an optional management network for access to the Catalyst Center application and its administration interface.',
      'RJ-45','management',-.72,vertical ? -.18 : -.52),
    port('Primary Internet','RJ-45 · 1/10 GbE',
      'Use this optional interface for Internet-bound Catalyst Center traffic when the deployment uses a dedicated network for that traffic.',
      'RJ-45','data',vertical ? -.72 : -.57,vertical ? -.45 : -.52),
    port('Dedicated CIMC','RJ-45 · 1 GbE · hardware management',
      'Connect Cisco Integrated Management Controller to the hardware management network for remote console, chassis health, and power controls. Catalyst Center application access uses its configured network interfaces.',
      'RJ-45','management',vertical ? -.56 : -.41,vertical ? -.18 : -.52),
    port('Rear USB',`${vertical ? '3' : '2'} × USB Type-A`,
      'Connect supported local peripherals during installation or service.',
      'USB Type-A','console',vertical ? -.52 : -.85,vertical ? -.46 : -.52,{count:vertical ? 3 : 2,span:vertical ? .15 : .11}),
    port('Rear serial',vertical ? 'DB-9 · RS-232' : 'RJ-45 · RS-232',
      'Connect a supported serial cable for local appliance console access.',
      vertical ? 'DB-9' : 'RJ-45','console',vertical ? -.88 : -.25,vertical ? -.18 : -.52),
    port('Rear VGA','DB-15 · local monitor',
      'Connect a local monitor and attach local peripherals to the USB ports.',
      'VGA','console',vertical ? -.88 : connector==='SFP+' ? -.49 : -.08,vertical ? -.45 : -.52,{span:.09}),
  ];
}

function driveBank(first,count,capacity,raid,note,placement) {
  return part(`Bays ${first}–${first+count-1}`,`${count} × ${capacity} SSD · ${raid}`,note,
    {side:'front',connector:'Drive tray',role:'drive',count,moduleHeight:.52,...placement});
}

function frontStorage({boot,shared,analytics},rackUnits) {
  const bootNote = 'Mirrored pair for the appliance boot volume.';
  const sharedNote = 'Mirrored pair for the appliance shared-data volume.';
  const analyticsNote = 'Analytics data resides on a striped set of mirrored drives.';
  if(rackUnits===4) {
    const bayPosition = (first,count) => ({
      x:.073*(first-1+(count-1)/2-11.5),y:-.72,span:.034*count,moduleHeight:.30,
    });
    return [
      part('CPU modules','2 populated CPU modules',
        'The two front-accessible modules each hold two 28-core processors.',
        {side:'front',connector:'CPU module',role:'expansion',count:2,rows:2,rowSpacing:.28,x:0,y:.45,span:.84,moduleHeight:.23}),
      driveBank(1,2,boot,'RAID 1',bootNote,bayPosition(1,2)),
      driveBank(3,16,analytics,'RAID 10',analyticsNote,bayPosition(3,16)),
      driveBank(19,2,shared,'RAID 1',sharedNote,bayPosition(19,2)),
      part('Bays 21–24','4 unpopulated bays',
        'Keep the blanking trays installed and follow Cisco service instructions for the appliance storage configuration.',
        {side:'front',connector:'Drive blank',role:'expansion',count:4,...bayPosition(21,4)}),
    ];
  }
  const analyticsCount = rackUnits===2 ? 8 : 6;
  const pitch = rackUnits===2 ? .056 : .079;
  const bayPosition = (first,count) => ({x:-.77+(first-1+(count-1)/2)*pitch/.47,span:pitch*count});
  return [
    driveBank(1,2,boot,'RAID 1',bootNote,bayPosition(1,2)),
    driveBank(3,2,shared,'RAID 1',sharedNote,bayPosition(3,2)),
    driveBank(5,analyticsCount,analytics,'RAID 10',analyticsNote,bayPosition(5,analyticsCount)),
  ];
}

const compactPower = {count:2,x:.72,span:.25,moduleHeight:.70};
const dn4Power = {
  medium:'2 × 2300 W AC supplies · 1+1',
  note:'The Cisco installation guide lists UCSC-PSU1-2300W supplies. Low-line input limits each supply to 1200 W. Confirm the supply label and facility input before connecting both feeds.',
  placement:compactPower,
};
const dn3Power = {
  medium:'2 × 2300 W AC supplies · 1+1',
  note:'Connect both supplies for the documented 1+1 configuration. Check the voltage-dependent power ratings in the installation guide.',
  placement:compactPower,
};
const dn2Power = {
  medium:'2 × 770 W AC supplies · 1+1',
  note:'Connect both supplies for the documented 1+1 configuration.',
  placement:compactPower,
};

const dn4 = {
  source:dn4Guide,chassis:'UCS C225 M8',dimensions:{rackUnits:1,heightInches:1.7,widthInches:16.9,depthInches:30},
  optical:{connector:'SFP28',primary:'Intel E810-XXVDA2 on riser 1',secondary:'Four-port Intel E810 on riser 3'},
  boot:'960 GB',power:dn4Power,
};
const dn3 = {
  source:dn3Guide,chassis:'UCS C220 M6',dimensions:{rackUnits:1,heightInches:1.7,widthInches:16.9,depthInches:30},
  optical:{connector:'SFP28',primary:'Intel E810-XXVDA2 on riser 1',secondary:'Intel E810-XXVDA4 on riser 3'},
  boot:'960 GB',power:dn3Power,
};
const dn3Xl = {
  ...dn3,chassis:'UCS C240 M6',dimensions:{rackUnits:2,heightInches:3.4,widthInches:16.9,depthInches:30},
  optical:{connector:'SFP28',primary:'Intel E810-XXVDA2 on riser 1A',secondary:'Intel E810-XXVDA4 on riser 3A'},
  power:{...dn3Power,placement:{x:.73,y:0,count:2,rows:2,rowSpacing:.57,span:.2,moduleHeight:.30}},
};
const dn2 = {
  source:dn2Guide,chassis:'UCS C220 M5',dimensions:{rackUnits:1,heightInches:1.7,widthInches:16.9,depthInches:29.8},
  optical:{connector:'SFP+',primary:'Intel X710-DA2 on riser 1',secondary:'Intel X710-DA4 on riser 2'},
  boot:'480 GB',power:dn2Power,
};
const dn2Xl = {
  ...dn2,chassis:'UCS C480 M5',dimensions:{rackUnits:4,heightInches:6.9,widthInches:19,depthInches:32.7},
  optical:{connector:'SFP+',primary:'Intel X710-DA2 on riser 1, slot 9',secondary:'Intel X710-DA4 on riser 2, slot 12'},
  power:{medium:'4 × 1600 W AC supplies',
    note:'Cisco specifies four populated power supplies. Verify the documented 3+1 power policy in CIMC for redundancy.',
    placement:{x:.46,y:-.86,count:4,span:.47,moduleHeight:.23}},
};

function appliance(pid,platform,{cores,ram,shared,analytics}) {
  const {source,chassis,dimensions,optical,boot,power} = platform;
  const {rackUnits} = dimensions;
  const parts = [
    ...frontStorage({boot,shared,analytics},rackUnits),
    frontKvm,
    ...rearInterfaces(optical,rackUnits===4),
    part('Power supply bays',power.medium,power.note,{connector:'Power bay',role:'power',...power.placement}),
  ];
  return {
    parentId:'catalyst-center',layout:'server',
    product:{id:pid.toLowerCase(),name:pid,source,
      purpose:`Run Catalyst Center to provision, monitor, and troubleshoot the managed network. This ${rackUnits} RU ${chassis} appliance has ${cores} CPU cores and ${ram} GB RAM.`},
    interfaces:parts.map(({details})=>details),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
    path:['Network operator','Catalyst Center','Enterprise interface','Managed network device'],
  };
}

const dn1Parts = [
  part('Upper storage bays 1–3','3 × 2.5-inch SSD',
    'Cisco documents RAID 1 in bays 1–4. Use the drive activity and fault LEDs to identify an affected drive before servicing it.',
    {side:'front',connector:'Drive tray',role:'drive',count:3,x:-.42,y:.41,span:.59,moduleHeight:.34}),
  part('Lower storage bays 4–8','5 × 2.5-inch SSD',
    'Cisco documents RAID 10 in bays 5–8. Across all eight bays, the appliance has two 480 GB and six 1.9 TB SSDs.',
    {side:'front',connector:'Drive tray',role:'drive',count:5,x:0,y:-.51,span:.98,moduleHeight:.34}),
  port('Front power','Power button and status LED',
    'Read the power indicator to distinguish AC off, standby, and normal operating power.',
    'Power button','button',.54,.72,{side:'front',span:.025}),
  port('Front locator','Unit identification button and blue LED',
    'Use the locator to identify the chassis within the rack.',
    'Locate','button',.60,.72,{side:'front',span:.025}),
  port('Front health indicators','System, fan, temperature, power, and network',
    'Check the row of indicators to determine which appliance subsystem needs attention.',
    'Status LED','indicator',.70,.72,{side:'front',count:5,span:.118}),
  {...frontKvm,bank:{...frontKvm.bank,x:.89,y:.72}},
  port('Enterprise','SFP+ · 10 GbE · VIC 1227 port 1',
    'The Maglev configuration wizard identifies this jack as enp9s0 or Network Adapter 4. Connect it at 10 GbE to a network that reaches the switches, routers, and wireless infrastructure this appliance manages.',
    'SFP+','data',-.79,-.49,{span:.054}),
  port('Intracluster','SFP+ · 10 GbE · VIC 1227 port 2',
    'The Maglev configuration wizard identifies this jack as enp10s0 or Network Adapter 1. Connect it at 10 GbE to the switch that reaches the other appliance nodes.',
    'SFP+','ha',-.90,-.49,{span:.054}),
  port('Rear USB','2 × USB 3.0 Type-A',
    'Connect supported local peripherals, such as the keyboard used with the rear VGA display during setup.',
    'USB Type-A','console',-.49,-.49,{count:2,rows:2,rowSpacing:.18,span:.046}),
  port('Dedicated CIMC','RJ-45 · 1 GbE · marked M',
    'Use the hardware management network to reach Cisco Integrated Management Controller for chassis health, power control, and remote console access. The DNA Center GUI has its own application interface.',
    'RJ-45','management',-.38,-.49,{span:.046}),
  port('Rear serial','RJ-45 · RS-232',
    'Use the serial console during appliance setup or service.',
    'RJ-45','console',-.28,-.49,{span:.046}),
  port('DNA Center GUI','RJ-45 · 1 GbE · LOM 1',
    'The wizard identifies this jack as enp1s0f0 or Network Adapter 2. Connect it to the dedicated enterprise administration network to access the DNA Center application.',
    'RJ-45','management',-.17,-.49,{span:.046}),
  port('Cloud or Internet','RJ-45 · 1 GbE · LOM 2',
    'The wizard identifies this jack as enp1s0f1 or Network Adapter 3. Use it for Internet access when the 10 GbE Enterprise connection cannot provide that reachability.',
    'RJ-45','data',-.07,-.49,{span:.046}),
  port('Rear VGA','DB-15 · local monitor',
    'Connect a supported local display and attach a keyboard to a rear USB port.',
    'VGA','console',.07,-.49,{span:.082}),
  port('Rear locator','Unit identification button and blue LED',
    'Identify the appliance from behind the rack by checking its locator LED.',
    'Locate','button',.19,-.49,{span:.024}),
  port('Rear PCIe riser positions','2 × PCIe riser slots',
    'Identify the two riser positions above the motherboard connectors. The factory Enterprise and Intracluster interfaces sit in the separate VIC mLOM slot below.',
    'PCIe riser','expansion',-.15,.58,{count:2,span:.41,moduleHeight:.25}),
  port('Power supply bays','2 × 770 W AC · IEC C14 · 1+1',
    'Connect both installed supplies for the supported redundant power configuration. Use their individual status LEDs to check the supplies and feeds.',
    'IEC C14','power',.57,0,{count:2,span:.36,moduleHeight:.70}),
];

const dn1 = {
  parentId:'catalyst-center',layout:'server',
  product:{id:'dn1-hw-apl',name:'DN1-HW-APL',source:dn1Guide,
    purpose:'Identify the original Cisco DNA Center appliance in an installed campus. This 44-core UCS C220 M4 has 256 GB RAM. Cisco also sold this chassis under the promotional PID DN1-HW-APL-U.'},
  interfaces:dn1Parts.map(({details})=>details),
  panel:{faceplate:{rackUnits:1,heightInches:1.7,widthInches:16.89,depthInches:29.8,banks:dn1Parts.map(({bank})=>bank)}},
  path:['Network operator','Cisco DNA Center GUI','Enterprise 10 GbE interface','Managed network device'],
};

export const catalystCenterHardwareModels = [
  appliance('DN4-HW-APL',dn4,{cores:32,ram:256,shared:'1.9 TB',analytics:'1.9 TB'}),
  appliance('DN4-HW-APL-L',dn4,{cores:48,ram:384,shared:'3.8 TB',analytics:'3.8 TB'}),
  appliance('DN4-HW-APL-XL',dn4,{cores:72,ram:768,shared:'3.8 TB',analytics:'7.6 TB'}),
  appliance('DN3-HW-APL',dn3,{cores:32,ram:256,shared:'1.9 TB',analytics:'1.9 TB'}),
  appliance('DN3-HW-APL-L',dn3,{cores:56,ram:384,shared:'3.8 TB',analytics:'3.8 TB'}),
  appliance('DN3-HW-APL-XL',dn3Xl,{cores:80,ram:768,shared:'3.8 TB',analytics:'3.8 TB'}),
  appliance('DN2-HW-APL',dn2,{cores:44,ram:256,shared:'1.9 TB',analytics:'1.9 TB'}),
  appliance('DN2-HW-APL-L',dn2,{cores:56,ram:384,shared:'1.9 TB',analytics:'1.9 TB'}),
  appliance('DN2-HW-APL-XL',dn2Xl,{cores:112,ram:768,shared:'3.8 TB',analytics:'1.9 TB'}),
  dn1,
];
