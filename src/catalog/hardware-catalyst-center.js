const dn4Guide = 'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/3-3-x/install-guide/4thgen/cisco-catalyst-center-33x-4thgen-install-guide/review-appliance-features-33x-4thgen/front-and-rear-panels-4thgen.html';
const dn3Guide = 'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/3-3-x/install-guide/3rdgen/cisco-catalyst-center-33x-3rdgen-install-guide/g_review_appliance_features_2_x_x_3rdgen/c_front_and_rear_panels_3rdgen.html';
const dn2Guide = 'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/2-3-7/install_guide/b_cisco_catalyst_center_install_guide_237x_2ndGen/m_review_appliance_features_2_3_7_2ndgen.html';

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
];
