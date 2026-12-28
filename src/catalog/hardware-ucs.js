const guides = {
  c220m7:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/C220M7/install/b-c220-m7-installation-guide/m-overview.html',
  c220m8:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/c220m8/install/b-cisco-ucs-c220-m8-install/m-overview.html',
  c240m7:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/C240M7/install/b-cisco-c240-m7-install/m-system-overview.html',
  c240m8:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/c240m8/install/b-cisco-ucs-c240-m8-install/m-overview.html',
};

function part(label, medium, note, geometry) {
  return {instruction:[label,medium,note],bank:{count:1,side:'rear',...geometry}};
}

function drives(count,rows,type,note) {
  return part('Front drive bays',count + ' × ' + type,note,
    {connector:type,role:'drive',side:'front',count,rows,x:-.02,span:.82});
}

const frontKvm = part('Front KVM connector','Cisco KVM breakout cable',
  'Use the breakout cable for local VGA video, serial console, or USB keyboard and mouse access.',
  {connector:'KVM',role:'console',side:'front',x:.94,y:-.30,span:.055});

function networkBay(x,y,alternateBoot) {
  return part('Host network adapter bay','Optional VIC, mLOM, or supported OCP 3.0 NIC',
    'Use the installed adapter’s data ports for host, virtualization, or storage connectivity. Match the adapter and media to the upstream leaf or fabric interconnect.' +
    (alternateBoot ? ' This bay can also be configured for rear M.2 boot storage.' : ''),
    {connector:'mLOM/OCP bay',role:'expansion',x,y,span:.25});
}

function rearConsole(x) {
  return part('Serial console','RJ-45 · RS-232',
    'Use a supported serial cable for local console access. Ethernet management uses the neighboring dedicated management port.',
    {connector:'RJ-45',role:'console',x,y:-.55,span:.055});
}

function dedicatedManagement(x) {
  return part('Dedicated management','RJ-45 · 1 GbE',
    'Connect the dedicated Cisco Integrated Management Controller (CIMC) interface to the operations network for out-of-band access. Check the server’s selected CIMC access mode.',
    {connector:'RJ-45',role:'management',x,y:-.55,span:.055});
}

function localPeripherals(usbX,videoX) {
  return [
    part('Rear USB ports','2 × USB 3.0',
      'Connect locally supported media or peripherals. For keyboard and video access from the front, use the KVM connector.',
      {connector:'USB',role:'console',count:2,x:usbX,y:-.55,span:.090}),
    part('Rear VGA port','DB-15 · local monitor',
      'Connect a local monitor while commissioning or servicing the server.',
      {connector:'VGA',role:'console',x:videoX,y:-.55,span:.055}),
  ];
}

function power(x,rows,fanCount) {
  return part('Power supply bays','2 × hot-swappable PSU bays',
    'Use compatible power supplies. Check that both feeds and the installed supplies meet the planned 1+1 configuration. The ' +
    fanCount + ' internal fan modules cool the chassis from front to rear.',
    {connector:'Power bay',role:'power',count:2,rows,x,span:rows===2 ? .18 : .26});
}

function server(name,purpose,source,rackUnits,parts) {
  return {
    parentId:rackUnits===1 ? 'ucs-c220' : 'ucs-c240',
    product:{id:name.toLowerCase(),name,purpose,source},
    layout:'server',
    interfaces:parts.map(({instruction})=>instruction),
    panel:{faceplate:{rackUnits,widthInches:16.9,depthInches:rackUnits===1 ? 30 : 30.5,banks:parts.map(({bank})=>bank)}},
  };
}

function c220(name,purpose,source,frontBays,{alternateBoot=false}={}) {
  return server(name,purpose,source,1,[
    frontBays,
    frontKvm,
    networkBay(-.72,-.55,alternateBoot),
    dedicatedManagement(.06),
    rearConsole(.22),
    ...localPeripherals(-.35,.37),
    part('PCIe riser positions','Up to 3 half-height or 2 full-height risers',
      'Install supported add-in NICs, HBAs, or other PCIe devices. The installed processors and riser choices determine which slots are available. The illustration shows the three half-height positions.',
      {connector:'PCIe riser',role:'expansion',count:3,x:-.35,y:.54,span:.57}),
    power(.71,1,8),
  ]);
}

function rearDrivePair(riser,x,type) {
  return part('Optional rear drives · Riser ' + riser,'2 × ' + type,
    'The illustrated storage-centric build uses this position for additional drives. Select the correct storage riser and cabling. An I/O-centric build can use this position for PCIe cards.',
    {connector:type,role:'drive',count:2,rows:2,x,y:.43,span:.15});
}

function c240(name,purpose,source,frontBays,{rearType,m8=false}) {
  return server(name,purpose,source,2,[
    frontBays,
    frontKvm,
    networkBay(-.70,-.54,false),
    dedicatedManagement(-.20),
    rearConsole(-.04),
    ...localPeripherals(-.42,.12),
    rearDrivePair(1,-.73,rearType),
    part('Center PCIe riser bay','Riser 2 · optional PCIe cards',
      'Select a compatible riser and card for host connectivity or supported acceleration. The illustration shows one rear storage configuration with drive risers in the outer positions.',
      {connector:'PCIe riser',role:'expansion',x:-.30,y:.43,span:.22}),
    rearDrivePair(3,.14,rearType),
    ...(m8 ? [
      part('Rear boot module positions','Optional M.2 boot storage',
        'Plan boot storage independently of the application drives. Use the supported boot controller and rear module configuration for this chassis.',
        {connector:'M.2 boot module',role:'expansion',count:2,x:.40,y:-.53,span:.16}),
    ] : []),
    power(.80,2,6),
  ]);
}

export const ucsHardwareModels = [
  c220('UCSC-C220-M7S',
    'Use this 1 RU C220 M7 hybrid storage chassis for virtualization, general applications, and space-efficient compute.',
    guides.c220m7,
    drives(10,2,'2.5-inch SFF bays','Use SAS or SATA drives on the supported backplane. Up to four direct-attached NVMe drives are supported with the appropriate configuration. A supported tri-mode RAID controller allows up to ten U.3 NVMe drives.')),
  c220('UCSC-C220-M7N',
    'Use this 1 RU C220 M7 with an NVMe-only backplane where workloads benefit from local flash I/O.',
    guides.c220m7,
    drives(10,2,'2.5-inch NVMe bays','Populate the front with supported 2.5-inch NVMe SSDs. Check CPU, backplane, and cable configuration for the planned drive count.')),
  c220('UCSC-C220-M8S',
    'Use this 1 RU C220 M8 as a compact Xeon 6 application host with a hybrid SFF backplane.',
    guides.c220m8,
    drives(10,2,'2.5-inch SFF bays','Use SAS or SATA drives or configure the supported tri-mode controller for U.3 NVMe. The direct-attach NVMe configuration uses a subset of front bays.'),
    {alternateBoot:true}),
  c220('UCSC-C220-M8E3S',
    'Use this 1 RU C220 M8 for space-efficient compute with directly attached E3.S flash.',
    guides.c220m8,
    drives(16,4,'EDSFF E3.S NVMe bays','Choose supported E3.S NVMe SSDs and the matching backplane cabling. These drives attach directly to the processors.'),
    {alternateBoot:true}),
  c240('UCSC-C240-M7SX',
    'Use this 2 RU C240 M7 hybrid server when applications need more local drive bays or a choice of rear storage and expansion cards.',
    guides.c240m7,
    drives(24,1,'2.5-inch SFF bays','Use supported SAS, SATA, or U.3 NVMe drives with the required controller. Direct-attached NVMe is limited to supported bays with the applicable cabling.'),
    {rearType:'SFF SAS/SATA or NVMe bays'}),
  c240('UCSC-C240-M7SN',
    'Use this dual-CPU 2 RU C240 M7 for NVMe-only storage-intensive workloads.',
    guides.c240m7,
    drives(24,1,'2.5-inch NVMe bays','Install supported 2.5-inch NVMe SSDs in the NVMe-optimized backplane. Choose rear risers for the desired balance of NVMe storage and PCIe cards.'),
    {rearType:'2.5-inch NVMe bays'}),
  c240('UCSC-C240-M8SX',
    'Use this 2 RU C240 M8 Xeon 6 host for virtualization or applications that need a mix of local storage and expansion cards.',
    guides.c240m8,
    drives(24,1,'2.5-inch SFF bays','Use supported SAS or SATA drives. With the appropriate tri-mode RAID controller, all 24 front positions support U.3 NVMe. Direct-attached NVMe uses specific bays and cabling.'),
    {rearType:'SFF SAS/SATA or NVMe bays',m8:true}),
  c240('UCSC-C240-M8E3S',
    'Use this dual-CPU 2 RU C240 M8 for high-density direct-attached NVMe flash. Select cabling and PCIe risers together.',
    guides.c240m8,
    drives(32,8,'EDSFF E3.S NVMe bays','The front backplane supports up to 32 E3.S SSDs. Drive thickness and the selected cabling determine the usable drive count and PCIe riser combinations.'),
    {rearType:'EDSFF E3.S NVMe bays',m8:true}),
  c240('UCSC-C240-M8L',
    'Use this 2 RU C240 M8 for high-capacity local storage with up to 12 front and four optional internal 3.5-inch drives.',
    guides.c240m8,
    drives(12,3,'3.5-inch LFF SAS bays','The 12 front LFF bays and four optional internal mid-mount SAS bays are separate. Open the chassis in accordance with the service guide to access the internal cage.'),
    {rearType:'SFF storage bays',m8:true}),
];
