const shelf4Guide = 'https://www.cisco.com/c/en/us/td/docs/routers/ncs5xx/hardware/installation/guide/ncs560/b-ncs560-4-hig/b-ncs560-hig_chapter_00.html';
const shelf7Guide = 'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-560-series-routers/datasheet-c78-740297.html';
const processor4Guide = 'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-560-series-routers/datasheet-c78-743416.html';
const processor7Guide = 'https://www.cisco.com/c/en/us/td/docs/routers/ncs5xx/hardware/installation/guide/ncs560/b-n560-rsp4-and-rsp4-e-hig/b-n560-rsp4-and-rsp4-e-hig_chapter_01.html';
const moduleGuide = 'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-560-series-routers/datasheet-c78-740295.html';

function part(label,medium,note,connector,placement) {
  return {
    detail:[label,medium,note],
    bank:{connector,role:'data',side:'front',count:1,...placement},
  };
}

function exhibit(pid,purpose,source,dimensions,parts,path) {
  return {
    parentId:'ncs560',
    product:{id:pid.toLowerCase(),name:'Cisco ' + pid,purpose,source},
    path,
    interfaces:parts.map(({detail})=>detail),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

const shelfPath = ['Access handoff','NCS 560 interface module','RSP and synchronized forwarding','Provider aggregation or core'];
const processorPath = ['Management or timing reference','Route Switch Processor','Chassis forwarding and timing','Installed interface module'];
const modulePath = ['Access or aggregation link','Optical transceiver','Interface module','NCS 560 chassis forwarding'];

function interfaceSlots(count,mapping,note,placement) {
  return part('Interface module bays',count + ' × front IM slots · ' + mapping,note,
    'Interface module bay',{role:'expansion',count,...placement});
}

function processorBays(processor,placement) {
  return part('Route Switch Processor bays','2 × front RSP bays · RSP0 and RSP1',
    'This system uses ' + processor + '. A matching pair can run active and standby. The installed RSPs carry the local management, console, and timing connectors.',
    'RSP bay',{role:'expansion',count:2,rows:2,...placement});
}

function powerBays(placement) {
  return part('Power supply bays','3 × front positions · AC or DC options',
    'Locate the three load-sharing supply positions. Verify remaining capacity and redundant site feeds against the installed modules.',
    'Power supply bay',{role:'power',count:3,...placement});
}

function shelf4(pid,processor,scale) {
  return exhibit(pid,
    'Aggregate provider access links in a 4 RU system with six interface module slots and redundant ' + processor + ' route processors. This configuration provides the ' + scale + ' scale tier.',
    shelf4Guide,{rackUnits:4,widthInches:17.44,heightInches:7,depthInches:9.5},[
      interfaceSlots(6,'IM0–IM5',
        'The upper rows show IM4 and IM5 at the top, IM2 and IM3 in the middle, and IM0 and IM1 below. Confirm the card’s supported slot and IOS XR release before assigning optical ports.',
        {rows:3,x:.06,y:.543,span:.71,rowSpacing:.125,moduleHeight:.104}),
      processorBays(processor,{x:.06,y:-.373,span:.71,rowSpacing:.163,moduleHeight:.145}),
      powerBays({x:.06,y:-.97,span:.71,moduleHeight:.145}),
      part('Secondary fan trays','2 × high-speed trays · N560-4-FAN-H',
        'The upper and middle removable trays cool the interface modules and route processors. Air moves across the shelf from right to left with the standard trays.',
        'Fan module',{role:'expansion',count:2,rows:2,x:-.85,y:.11,span:.112,rowSpacing:.38,moduleHeight:.29}),
      part('Primary power fan tray','N560-4-PWR-FAN · front lower left',
        'Identify the cooling tray serving the power supply section. Cisco’s hardware guide identifies the separate tray and its alarm connection.',
        'Fan module',{role:'expansion',x:-.85,y:-.97,span:.112,moduleHeight:.145}),
      part('Air filters','2 × right-side inlet filters · N560-4-FILTER',
        'The filters protect the standard right-side air inlet. Confirm the installed airflow variant before servicing the shelf.',
        'Filter tray',{role:'expansion',count:2,rows:2,x:.92,y:.17,span:.063,rowSpacing:.43,moduleHeight:.40}),
    ],shelfPath);
}

function shelf7(pid,processor,scale) {
  return exhibit(pid,
    'Aggregate higher-density provider services in a 7 RU system with sixteen interface module slots and two Route Switch Processor bays. This configuration uses ' + processor + ' for the ' + scale + ' scale tier.',
    shelf7Guide,{rackUnits:7,widthInches:17.44,heightInches:12.22,depthInches:9.22},[
      interfaceSlots(16,'IM0–IM15',
        'Verify which IM slots support the intended speed and optics. Cisco’s module specification identifies slots 7 and 9 for the N560-IMA-2C dual-rate module in this chassis.',
        {rows:8,x:-.13,y:.348,span:.75,rowSpacing:.065,moduleHeight:.052}),
      processorBays(processor,{x:-.13,y:-.57,span:.75,rowSpacing:.104,moduleHeight:.086}),
      powerBays({x:-.13,y:-.99,span:.75,moduleHeight:.133}),
      part('High-speed fan tray','1 × front fan tray · N560-FAN-H',
        'The 7 RU chassis uses one high-speed tray with multiple fans and dry-contact alarm inputs. Standard airflow enters on the right side and exits on the left.',
        'Fan module',{role:'expansion',x:.87,span:.128,moduleHeight:.85}),
    ],shelfPath);
}

function processor(pid,whichShelf,source,dimensions) {
  return exhibit(pid,
    'Run IOS XR control, forwarding, management, and synchronization functions on the Cisco NCS ' + whichShelf + '. Use matching processors for active and standby operation.',
    source,dimensions,[
      part('Frequency and phase timing','4 × mini-coax · 2.048/10 MHz and 1 PPS inputs and outputs',
        'Use the frequency pair for the timing frequency and the 1 PPS pair for the phase reference. Check the input or output direction in the timing design.',
        'Mini coax',{role:'timing',count:4,x:-.59,span:.37,markerScale:.67}),
      part('GNSS module position','RF input on the installed GNSS module',
        'Connect the supported antenna system to the fitted GNSS module when the site uses satellite timing.',
        'Coax',{role:'timing',x:-.12,span:.061,markerScale:.67}),
      part('Out-of-band management','1 × RJ-45 · 10/100/1000BASE-T',
        'Attach the RSP to the operations management network. Connect service links to interfaces on the separate IM cards.',
        'RJ-45',{role:'management',x:.14,span:.065,markerScale:.62}),
      part('Serial console and AUX','2 × RJ-45 · RS-232',
        'Use the console port for local access to the installed software. AUX provides a separate serial interface.',
        'RJ-45',{role:'console',count:2,x:.34,span:.14,markerScale:.62}),
      part('USB console and storage','2 × USB Type-A · separate roles',
        'Identify the console port for terminal access and the separate storage port for approved service media.',
        'USB Type-A',{role:'storage',count:2,x:.57,span:.125,markerScale:.62}),
      part('BITS and time-of-day','1 × RJ-48 BITS · 1 × shielded RJ-45 ToD',
        'Use BITS for a supported external timing reference and ToD for time-of-day transfer. These connections have different signals from Ethernet management.',
        'RJ-45',{role:'timing',count:2,connectors:['RJ-48','RJ-45'],x:.80,span:.12,markerScale:.62}),
    ],processorPath);
}

function hundredGigabitModule(pid,cage,mode,detail) {
  return exhibit(pid,
    'Fit a single-height, single-width interface module to connect 100 GbE links on supported NCS 560 slots.',
    moduleGuide,{widthInches:7.1,heightInches:1.0},[
      part('Optical ports 0 and 1','2 × ' + cage + ' · ' + mode,detail,
        cage,{count:2,x:.09,span:.55,markerScale:.67}),
      part('Module controls and status','Online removal switch and indicator',
        'Identify the module controls on the faceplate independently of the transceiver cages. Use the installed platform’s service procedure for planned maintenance.',
        'Status LED',{role:'indicator',count:2,x:-.63,span:.12,markerScale:.59}),
    ],modulePath);
}

export const ncs560HardwareModels = [
  shelf4('N560-4-SYS','N560-4-RSP4','L'),
  shelf4('N560-4-SYS-E','N560-4-RSP4E','XL'),
  shelf7('N560-7-SYS','N560-RSP4','L'),
  shelf7('N560-7-SYS-E','N560-RSP4-E','XL'),
  processor('N560-4-RSP4E','560-4',processor4Guide,{widthInches:14.17,heightInches:1.28,depthInches:8.66}),
  processor('N560-RSP4-E','560-7',processor7Guide,{widthInches:14.17,heightInches:1.28}),
  hundredGigabitModule('N560-IMA-2C','QSFP28','40 or 100 GbE',
    'Use supported QSFP28 100 GbE or QSFP+ 40 GbE optics. Check the card-slot matrix and port mode before connecting an access or backbone circuit.'),
  hundredGigabitModule('N560-IMA-2C-DD','QSFP-DD','100 GbE',
    'The double-density cages support compatible 100 GbE QSFP28 optics and selected QSFP-DD optics. Verify chassis, slot, optics, and IOS XR support before selecting the optical handoff.'),
];
