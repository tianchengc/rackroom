const interfacesGuide = 'https://www.cisco.com/c/en/us/td/docs/wireless/asr_900/hardware/installation/b-asr903u-hig/overview.html';
const guide902 = 'https://www.cisco.com/c/en/us/td/docs/routers/asr902/hardware/guide/b-asr902-hig/cisco_asr_902_router_overview.html';

function part(label, medium, note, connector, role, placement) {
  return {detail:[label,medium,note],bank:{side:'front',count:1,connector,role,...placement}};
}

const portDetails = [
  ['USB memory','USB Type-A · MEM',
    'Connect supported USB storage for software image and configuration service. Identify the MEM label before inserting a drive.','USB Type-A','storage',-.56,.039],
  ['USB console','USB Type-A · console access',
    'Connect a local service computer with the documented USB console cable. This connector is grouped with the RJ-45 serial console.','USB Type-A','console',-.456,.039],
  ['Serial console','RJ-45 · RS-232 CONSOLE',
    'Use the documented Cisco serial console cable for local CLI and recovery.','RJ-45','console',-.304,.073],
  ['1 PPS input','Mini coax · 1PPS IN',
    'Connect the approved one-pulse-per-second reference to the dedicated input. Compare the configured timing source and synchronization state before relying on it.','Mini coax','sync',-.116,.059],
  ['1 PPS output','Mini coax · 1PPS OUT',
    'Feed a downstream device that expects the RSP’s one-pulse-per-second output. Verify the receiving equipment recognizes the timing reference.','Mini coax','sync',-.004,.059],
  ['Frequency input','Mini coax · 10MHz IN',
    'Connect the approved external frequency reference. Cisco documents 2.048 MHz and 10 MHz options for this timing interface.','Mini coax','sync',.133,.059],
  ['Frequency output','Mini coax · 10MHz OUT',
    'Use the output connector to distribute the configured frequency reference, then verify it at the receiving device.','Mini coax','sync',.24,.059],
  ['Time of Day','Shielded modular jack · RS-422',
    'Use the documented shielded cable for serial Time of Day input or output. The pinout also lists a 1 PPS input pair. Follow the timing guide for the installed release when selecting the pulse input. Dedicated 1PPS IN and 1PPS OUT have their own mini-coax jacks.','RJ-48','sync',.43,.073],
  ['BITS','RJ-48 · building timing reference',
    'Use the BITS connector with the approved input and output timing configuration. Identify the timing lead by the BITS label.','RJ-48','sync',.613,.073],
  ['Ethernet management','RJ-45 · 10/100/1000BASE-T',
    'Connect MGMT ENET to the out-of-band operations network. User Ethernet connects to a separate chassis interface module.','RJ-45','management',.812,.073],
];

function front(rsp3) {
  return [
    ...portDetails.map(([label,medium,note,connector,role,x,span])=>{
      const timingCoax = connector==='Mini coax';
      const y = rsp3 ? (timingCoax ? .51 : .34) : (timingCoax ? -.69 : -.49);
      return part(label,medium,note,connector,role,{x,y,span,markerScale:.53});
    }),
    part('RSP state indicators','SYNC, ACT, PWR, and STAT LEDs',
      'Read synchronization and active state separately. Check power and card health before changing timing sources or servicing a standby processor.',
      'Status LED','indicator',{x:.94,y:rsp3 ? .14 : -.24,count:4,rows:4,rowSpacing:.13,span:.022,markerScale:.52}),
    part('Card retainers','Two front retaining screws',
      'Seat and retain the card using the documented chassis procedure. A dual-RSP chassis uses matching supported processors for redundancy.',
      'Retainer','button',{x:0,y:-.48,count:2,span:.068,spread:.96,buttonSize:.027,markerScale:.51}),
  ];
}

const rsp2aFront = front(false);
const rsp3Front = front(true);

const gnssSlot = part('Optional GNSS module bay','A900-CM-GNSS position',
  'This bay accepts the optional GNSS module for an external antenna reference. The RSP3C-400-S exhibit shows the bay cover. Follow Cisco’s service procedure for the module.',
  'GNSS module bay','expansion',{x:-.793,y:.33,span:.172,moduleHeight:.55,markerScale:.58});

const gnssInstalled = [
  part('Optional GNSS module bay','A900-CM-GNSS installed in this example',
    'The fitted GNSS module receives the antenna reference. Cisco documents the module as a separate field-replaceable option that requires the prescribed service procedure for removal.',
    'GNSS module bay','expansion',{x:-.793,y:.33,span:.172,moduleHeight:.55,markerScale:.58}),
  part('GNSS antenna input','Coaxial RF input on the optional card',
    'Connect the approved GNSS antenna feed to the installed module. Verify the reported antenna and timing lock before using it as the reference.',
    'Coax','sync',{x:-.737,y:.12,span:.046,markerScale:.50}),
];

const matingEdge = part('Chassis mating edge','Internal RSP-to-chassis connection',
  'The slot seats the processor into the chassis backplane for power and internal forwarding and control connectivity. Leave external cables on the labeled front interfaces.',
  'Backplane seating','expansion',{side:'rear',x:0,y:0,span:.72,moduleHeight:.55,markerScale:.56});

function model(pid, purpose, parts, source = interfacesGuide) {
  const features = [...parts,matingEdge];
  return {
    parentId:'asr900-route-processors',layout:'embedded',
    product:{id:pid.toLowerCase(),name:`Cisco ${pid}`,purpose,source},
    interfaces:features.map(({detail})=>detail),
    panel:{faceplate:{widthInches:8.75,heightInches:1.7,depthInches:8.6,standaloneModule:true,approximateDimensions:true,
      banks:features.map(({bank})=>bank)}},
    path:['Operations or timing source','RSP front-panel interface','Chassis forwarding and timing','Installed Ethernet or transport module'],
  };
}

export const asr900RouteProcessorModels = [
  model('A900-RSP2A-64','Use the 64 Gbps standard RSP2A in a supported ASR 902 or 903 chassis. Locate its separate console, management, and timing connections.',rsp2aFront,guide902),
  model('A900-RSP2A-128','Use the 128 Gbps standard RSP2A in a supported ASR 902 or 903 chassis. Identify which timing input or output the attached lead uses.',rsp2aFront,guide902),
  model('A900U-RSP2A-64','Use the 64 Gbps utility RSP2A with the supported ASR 902U or 903U chassis. The documented front connector layout is shared with standard RSP2A modules.',rsp2aFront,guide902),
  model('A900U-RSP2A-128','Use the 128 Gbps utility RSP2A with the supported ASR 902U or 903U chassis. Verify the exact RSP and interface-module compatibility for the deployed service.',rsp2aFront,guide902),
  model('A900-RSP3C-200-S','Use the compact 200 Gbps RSP3C in a supported ASR 902 or 903 chassis. This exhibit shows the optional GNSS module fitted beside the wired timing interfaces.',[...gnssInstalled,...rsp3Front]),
  model('A900-RSP3C-400-S','Use the compact 400 Gbps RSP3C in a supported ASR 903 chassis. Identify its optional GNSS bay and separate dedicated timing, management, and console connections.',[gnssSlot,...rsp3Front]),
];
