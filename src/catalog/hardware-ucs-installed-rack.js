const guides = {
  c220m4:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/C220M4/install/C220M4/overview.html',
  c220m5:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/C220M5/install/C220M5/C220M5_chapter_00.html',
  c220m6:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/c220m6/install/c220m6/m_overview.html',
  c240m4:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/C240M4/install/C240M4/overview.html',
  c240m5:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/C240M5/install/C240M5/C240M5_chapter_00.html',
  c240sdm5:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/c240sdm5/install/c240sdm5/C240M5_chapter_00.html',
  c240m6:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/c240m6/install/b-c240-m6-install-guide/m-overview.html',
};

function part(label,medium,note,geometry) {
  return {detail:[label,medium,note],bank:{count:1,side:'rear',...geometry}};
}

const frontKvm = part('Front KVM port','Cisco KVM breakout connector',
  'Attach local video, keyboard, mouse, or serial access with the supported breakout cable. The breakout is separate from remote Cisco IMC management.',
  {connector:'KVM',role:'console',side:'front',x:.87,y:-.45,span:.057});

function identify(side,x,y) {
  return part(side==='front' ? 'Front locator and status' : 'Rear locator','Unit identification button and LED',
    'Match the illuminated server with its rack position and inventory before touching a drive, link, or feed. The locator is available on both faces.',
    {connector:'Status LED',role:'indicator',side,x,y,span:.027,markerScale:.34});
}

function drives(label,count,rows,medium,note,placement={}) {
  return part(label,count+' × '+medium,note,{connector:medium,role:'drive',side:'front',count,rows,
    x:-.025,span:.82,...placement});
}

function mLom(x,y,side='rear') {
  return part('mLOM adapter bay','Dedicated modular LAN-on-motherboard socket',
    'A supported Cisco Virtual Interface Card (VIC) or NIC fits in this bay without using a general-purpose PCIe riser slot. Check which adapter is installed before selecting media or an upstream port.',
    {connector:'mLOM bay',role:'expansion',side,x,y,span:.185});
}

function ioPorts(lomSpeed,positions,side='rear') {
  const [usb,lan,imc,serial,vga] = positions;
  return [
    part('Dedicated Cisco IMC management','RJ-45 · 1 GbE',
      'Connect the dedicated server-management jack to the intended operations network and check the Cisco IMC NIC mode. Cisco IMC can also use a supported shared LOM or VIC in the appropriate mode.',
      {connector:'RJ-45',role:'management',side,x:imc,y:-.56,span:.055}),
    part('Onboard host LAN','2 × RJ-45 · '+lomSpeed,
      'Connect LAN 1 and LAN 2 to their assigned host-network links. These motherboard ports are separate from the dedicated server-management jack and the optional mLOM data adapter.',
      {connector:'RJ-45',role:'data',side,count:2,x:lan,y:-.56,span:.12}),
    part('USB host ports','2 × USB 3.0','Attach an approved local peripheral or recovery medium.',
      {connector:'USB Type A',role:'console',side,count:2,x:usb,y:-.56,span:.09}),
    part('Serial console','RJ-45 · RS-232','Use the supported serial lead for local console access. An Ethernet cable from an access switch belongs in the network interface.',
      {connector:'RJ-45',role:'console',side,x:serial,y:-.56,span:.055}),
    part('VGA output','DB-15 · local display','Attach a local monitor for provisioning or maintenance. The front KVM connector is another local option on full-depth chassis.',
      {connector:'VGA',role:'console',side,x:vga,y:-.56,span:.06}),
  ];
}

function supplies(rows,side='rear') {
  return part('Power supply bays','2 × hot-swappable power supply bays',
    'Verify installed supply compatibility, system load, and both feed paths before servicing a 1+1 redundant pair.',
    {connector:'Power supply',role:'power',side,count:2,rows,x:.72,span:rows===2 ? .18 : .26});
}

function riser(label,count,x,note,side='rear') {
  return part(label,count+' × PCIe positions',note,
    {connector:'PCIe expansion',role:'expansion',side,count,rows:count,x,y:.42,span:.24,rowSpacing:.18,moduleHeight:.125});
}

const sff = '2.5-inch SFF bays';
const sffNvme = '2.5-inch SFF NVMe bays';
const lff = '3.5-inch LFF bays';
const riserNote = 'Match the installed riser, CPU count, form factor, and link width to a supported NIC, HBA, or other expansion card.';
const addedRiserNote = 'Space and processor requirements depend on the installed riser and devices. Check the hardware inventory for the actual numbering.';
const older220Rear = [
  mLom(-.76,-.55),
  ...ioPorts('1 GbE BASE-T',[-.48,-.22,.04,.22,.38]),
  riser('PCIe riser 1',1,-.62,'Use the supported first riser for an add-in adapter. '+riserNote),
  riser('PCIe riser 2',1,-.04,'Use the supported second riser for an add-in adapter. '+addedRiserNote),
  identify('rear',.42,.55),supplies(1),
];
const c220m5Rear = [
  mLom(-.76,-.55),
  ...ioPorts('1/10 GbE BASE-T',[-.48,-.22,.04,.22,.38]),
  riser('PCIe riser 1',1,-.62,'The first slot supports the full-height riser layout. '+riserNote),
  riser('PCIe riser 2',1,-.04,'The second slot is half-height. The second CPU is required for this riser and for the front NVMe cabling it provides.'),
  identify('rear',.42,.55),supplies(1),
];
const c220m6Rear = [
  mLom(-.76,-.55),
  ...ioPorts('1/10 GbE BASE-T',[-.48,-.22,.04,.22,.38]),
  part('PCIe riser slots 1–3','3 × half-height, three-quarter-length positions',
    'The illustrated layout has three half-height risers. Slot 3 requires the second CPU. A different supported build uses one half-height or two full-height positions instead.',
    {connector:'PCIe expansion',role:'expansion',count:3,x:-.28,y:.47,span:.62,moduleHeight:.17}),
  identify('rear',.41,.58),supplies(1),
];

const older240Rear = [
  mLom(-.73,-.57),
  ...ioPorts('1 GbE BASE-T',[-.45,-.18,.08,.25,.43]),
  riser('PCIe riser 1',3,-.65,'The illustrated riser exposes slots 1–3. Slot 3 is unavailable with some riser choices. '+riserNote),
  riser('PCIe riser 2',3,-.08,'The second riser carries slots 4–6. '+addedRiserNote),
  identify('rear',.43,.52),supplies(2),
];

function c240m5Rear(nvmeOnly) {
  return [
    mLom(-.73,-.57),
    ...ioPorts('1/10 GbE BASE-T',[-.45,-.18,.08,.25,.43]),
    riser('PCIe riser 1',3,-.65,'Riser 1 exposes slots 1–3. '+riserNote),
    riser('PCIe riser 2',3,-.16,nvmeOnly
      ? 'The NVMe-optimized model uses a supported NVMe-switch card and riser. Slot 4 is dedicated to that switch card when riser 2D is fitted.'
      : 'Riser 2 exposes slots 4–6. Use the appropriate NVMe-capable riser when cabling front or rear NVMe drives.'),
    drives('Optional rear drives',2,2,sff,nvmeOnly
      ? 'This NVMe-optimized backplane supports up to two rear NVMe drives.'
      : 'An optional backplane gives access to two rear drives. The supported media depends on the installed controller and riser cabling.',
    {side:'rear',x:.28,y:.30,span:.145}),
    identify('rear',.45,.64),supplies(2),
  ];
}

function c240m6Rear(riserThree=true) {
  return [
    mLom(-.73,-.57),
    ...ioPorts('1/10 GbE BASE-T',[-.47,-.24,-.025,.15,.31]),
    riser('PCIe riser 1A',3,-.71,'This I/O-centric build uses riser 1A for slots 1–3. '+riserNote),
    riser('PCIe riser 2A',3,-.24,'This I/O-centric build uses riser 2A for slots 4–6. The second CPU owns this riser.'),
    ...(riserThree ? [riser('PCIe riser 3A',2,.24,
      'The illustrated two-position riser uses slots 7 and 8. A supported alternative can take a GPU or rear drives, depending on the build.')] : []),
    identify('rear',.45,-.56),supplies(2),
  ];
}

const c240m6LffRear = [
  mLom(-.73,-.57),
  ...ioPorts('1/10 GbE BASE-T',[-.47,-.24,-.025,.15,.31]),
  drives('Rear bays 101–102',2,2,sff,'These rear positions occupy riser 1B. Match the supported drive type to the installed controller and cabling.',
    {side:'rear',x:-.70,y:.34,span:.18}),
  riser('PCIe riser 2A',3,-.23,'Use PCIe slots 4–6 in the center of the LFF chassis. '+riserNote),
  drives('Rear bays 103–104',2,2,sff,'These rear drive positions occupy riser 3B and are separate from the larger front and optional mid-plane drive bays.',
    {side:'rear',x:.21,y:.34,span:.18}),
  identify('rear',.45,-.56),supplies(2),
];

function rack(productId,generation,purpose,banks,rear) {
  const compact = generation.startsWith('c220');
  const heightInches = compact ? 1.7 : generation==='c240m6' ? 3.42 : 3.4;
  const widthInches = generation==='c240m4' ? 17.65 : 16.9;
  const depthInches = generation.endsWith('m6') ? 30 : generation==='c220m4' ? 29.8 : generation==='c240m4' ? 29 : 29.5;
  const parts = [...banks,frontKvm,identify('front',.88,.55),...rear];
  return exhibit(compact ? 'ucs-c220' : 'ucs-c240',productId,purpose,guides[generation],
    {rackUnits:compact ? 1 : 2,widthInches,heightInches,depthInches},parts);
}

function exhibit(parentId,productId,purpose,source,dimensions,parts) {
  return {
    parentId,product:{id:productId.toLowerCase(),name:productId,purpose,source},layout:'server',
    interfaces:parts.map(part=>part.detail),
    panel:{faceplate:{...dimensions,banks:parts.map(part=>part.bank)}},
  };
}

const oldSff = 'Front SAS/SATA attachment depends on the selected controller. Only the first two front positions also accept NVMe with the required PCIe hardware and cabling.';
const m6Mixed = 'Use the installed controller and backplane to select SAS/SATA drives. The first four positions also accept NVMe in a supported dual-CPU configuration.';
const nvme = 'The front positions accept supported NVMe SSDs only. Verify processor, PCIe cabling, and backplane requirements before changing the drive population.';
const chassisLff = 'The larger front carriers take 3.5-inch disks. Identify the carrier and bay number before servicing storage.';
const halfFront = {x:-.44,span:.41};
const thirdFront = {x:-.56,span:.28};

function shortDepth240() {
  return exhibit('ucs-c240','UCSC-C240-M5SD',
    'Recognize the short-depth edge server by its service-facing front data, management, storage, and power connections. This exhibit shows the two-drive, six-slot riser build.',guides.c240sdm5,
    {rackUnits:2,widthInches:17.48,heightInches:3.4,depthInches:21.16},[
      identify('front',-.87,.65),
      drives('Front vertical drives 01–02',2,1,sff,
        'The pictured I/O-centric build exposes two vertical drive positions. Confirm the installed SAS/SATA or NVMe backplane. The alternate riser build provides up to four additional front drives in exchange for PCIe positions.',
        {x:.22,span:.13,y:.40,moduleHeight:.33}),
      riser('Front PCIe riser 1',3,-.64,'I/O-centric riser 1 provides slots 1–3. The storage-centric replacement provides drive bays 03 and 05.', 'front'),
      riser('Front PCIe riser 2B',3,-.20,'I/O-centric riser 2B exposes slots 4–6. Its storage-centric alternative provides drive bays 04 and 06.', 'front'),
      mLom(-.78,-.36,'front'),
      ...ioPorts('1/10 GbE BASE-T',[-.47,-.23,.07,.25,.41],'front'),
      part('Front USB 2.0 port','USB Type A · USB 2.0','Use this separate front port for supported local peripherals.',
        {connector:'USB Type A',role:'console',side:'front',x:-.81,y:-.65,span:.04}),
      supplies(2,'front'),
    ]);
}

export const installedUcsRackModels = [
  rack('UCSC-C220-M4S','c220m4','Identify the early compact SFF chassis by its eight front bays, two onboard Gigabit Ethernet ports, and optional mLOM adapter.',[
    drives('Front bays 1–8',8,2,sff,oldSff),
  ],older220Rear),
  rack('UCSC-C220-M4L','c220m4','Inspect the model with four 3.5-inch bays for installed capacity-oriented workloads.',[
    drives('Front bays 1–4',4,1,lff,'Use the documented SAS drive options in the 3.5-inch backplane. Check the drive type and controller before replacing a carrier.'),
  ],older220Rear),
  rack('UCSC-C220-M5SX','c220m5','Compare the ten-bay compact general-purpose server with its NVMe-only sibling. Trace host networking separately from Cisco IMC.',[
    drives('Front bays 1–10',10,2,sff,oldSff),
  ],c220m5Rear),
  rack('UCSC-C220-M5SN','c220m5','Use the ten-bay NVMe-optimized chassis for direct PCIe storage while retaining separate management and host data connections.',[
    drives('Front bays 1–10',10,2,sffNvme,nvme+' The factory NVMe switch serves bays 3–10.'),
  ],c220m5Rear),
  rack('UCSC-C220-M5L','c220m5','Identify compact large-form-factor storage and the two front positions that can accept a supported NVMe configuration.',[
    drives('Front bays 1–4',4,1,lff,chassisLff+' Bays 1 and 2 also support NVMe with the required riser and, for a 2.5-inch SSD, the correct size-converter sled.'),
  ],c220m5Rear),
  rack('UCSC-C220-M6S','c220m6','Trace management on a popular 1 RU rack host with a ten-drive hybrid backplane. Compare local KVM, Cisco IMC, onboard LAN, and optional adapters.',[
    drives('Front bays 1–10',10,2,sff,m6Mixed),
  ],c220m6Rear),
  rack('UCSC-C220-M6N','c220m6','Identify the all-NVMe C220 M6 and compare its front storage and separate Ethernet paths to the SAS/SATA-capable model.',[
    drives('Front bays 1–10',10,2,sffNvme,nvme),
  ],c220m6Rear),
  rack('UCSC-C240-M4S','c240m4','Recognize the C240 M4 with eight small-form-factor bays on a direct-connect, eight-drive backplane.',[
    drives('Front bays 1–8',8,2,sff,oldSff,{x:-.40,span:.45}),
  ],older240Rear),
  rack('UCSC-C240-M4S2','c240m4','Compare the sixteen-drive M4 front backplane with the eight- and twenty-four-drive options.',[
    drives('Front bays 1–16',16,4,sff,oldSff),
  ],older240Rear),
  rack('UCSC-C240-M4SX','c240m4','Trace storage on the high-density twenty-four-drive C240 M4 and compare onboard Ethernet with its optional mLOM bay.',[
    drives('Front bays 1–24',24,1,sff,oldSff),
  ],older240Rear),
  rack('UCSC-C240-M4L','c240m4','Identify the twelve-drive M4 configuration using larger 3.5-inch front carriers.',[
    drives('Front bays 1–12',12,3,lff,chassisLff),
  ],older240Rear),
  rack('UCSC-C240-M5S','c240m5','Compare the reduced eight-drive front on this 2 RU C240 M5 with the optional rear SFF positions and optical media bay.',[
    drives('Front bays 1–8',8,1,sff,oldSff,thirdFront),
    part('Optional media bay','Front DVD drive position','The eight-drive model can take the optional front media drive in this area.',
      {connector:'Optical drive bay',role:'expansion',side:'front',x:.31,y:-.16,span:.26,moduleHeight:.12}),
  ],c240m5Rear(false)),
  rack('UCSC-C240-M5SX','c240m5','Inspect the dense twenty-four-drive backplane used for general compute and local storage. Follow the separate rear management and data links.',[
    drives('Front bays 1–24',24,1,sff,oldSff),
  ],c240m5Rear(false)),
  rack('UCSC-C240-M5SN','c240m5','Compare the dedicated front NVMe bank with the adjoining SAS/SATA drive bank. The separate optional rear pair is also NVMe-only.',[
    drives('Front bays 1–8',8,1,sffNvme,nvme,thirdFront),
    drives('Front bays 9–24',16,1,sff,'Use these positions for the SAS/SATA side of the mixed storage backplane.',{x:.325,span:.554}),
  ],c240m5Rear(true)),
  rack('UCSC-C240-M5L','c240m5','Compare twelve 3.5-inch front carriers with the separately configured rear small-form-factor pair.',[
    drives('Front bays 1–12',12,3,lff,chassisLff+' The first two front bays support NVMe in the documented dual-CPU build.'),
  ],c240m5Rear(false)),
  shortDepth240(),
  rack('UCSC-C240-M6S','c240m6','Recognize the twelve-bay SAS/SATA-capable model. The unused right half of the front drive bank is blocked off. This exhibit shows the I/O-centric rear.',[
    drives('Front bays 1–12',12,1,sff,m6Mixed,halfFront),
  ],c240m6Rear()),
  rack('UCSC-C240-M6SX','c240m6','Compare twenty-four front drive bays with the separate network and management connections. This exhibit shows the I/O-centric rear with three PCIe riser positions.',[
    drives('Front bays 1–24',24,1,sff,m6Mixed+' Read the controller inventory and the drive LED to match a fault to its exact front bay.'),
  ],c240m6Rear()),
  rack('UCSC-C240-M6N','c240m6','Identify the twelve-bay NVMe-only configuration. This I/O-centric rear uses two supported PCIe risers and a blank third position.',[
    drives('Front bays 1–12',12,1,sffNvme,nvme,halfFront),
  ],c240m6Rear(false)),
  rack('UCSC-C240-M6SN','c240m6','Identify the twenty-four-bay NVMe-only configuration and its two supported PCIe riser positions in the illustrated I/O-centric arrangement.',[
    drives('Front bays 1–24',24,1,sffNvme,nvme),
  ],c240m6Rear(false)),
  rack('UCSC-C240-M6L','c240m6','Compare the front LFF bank with the optional mid-plane cage and four rear SFF positions. The latter share the rear panel with a PCIe riser.',[
    drives('Front bays 1–12',12,3,lff,'The front panel uses supported 3.5-inch SAS drives. A separate optional mid-plane cage holds up to four 3.5-inch SAS drives.'),
  ],c240m6LffRear),
];
