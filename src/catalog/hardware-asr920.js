const compactGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/asr920/hardware/installation/guide/b-asr920-ic-hig/m-overview.html';
const modular12Guide = 'https://www.cisco.com/c/en/us/td/docs/routers/asr920/hardware/installation/guide-12sz-im/b-asr-920-12-SZ-IM/m-overview.html';
const denseGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/asr920/hardware/installation/guide-24sz-tz/b-asr-92024-SZ-TZ/m-overview.html';

function part(label, medium, note, connector, role, placement) {
  return {detail:[label,medium,note],bank:{side:'front',count:1,connector,role,...placement}};
}

function data(label, medium, note, connector, count, rows, x, y, span, rowSpacing = .32) {
  return part(label,medium,note,connector,'data',{count,rows,x,y,span,rowSpacing,markerScale:.65});
}

const controls = {
  bits:['Building Integrated Timing Supply','RJ-48 · T1/E1 timing reference',
    'Use the labeled BITS connector for a provisioned building timing source. Check the configured timing direction and reference before moving it.','RJ-48','sync'],
  tod:['Time of Day','Shielded modular timing connector',
    'Use the ToD connector with the cabling and time-of-day format specified for the timing design. Check the timing source separately from the Ethernet service links.','RJ-48','sync'],
  management:['Out-of-band management','RJ-45 · Gigabit Ethernet',
    'Connect the dedicated Ethernet management port to the operations network. Customer IPv4 and IPv6 traffic use the separate data-plane ports.','RJ-45','management'],
  console:['Serial console','Type-A receptacle wired for RS-232',
    'Use the Cisco serial console adapter and the documented terminal settings for local CLI access.','USB Type-A','console'],
  auxiliary:['Auxiliary serial','Type-A receptacle wired for RS-232 AUX',
    'Connect a supported serial device with the Cisco auxiliary adapter. Identify the AUX label before attaching a console lead.','USB Type-A','console'],
  usbConsole:['USB console','USB Type-A · peripheral console',
    'Use the documented USB Type-A to Type-A console cable to access the CLI from a host. The USB console and RS-232 console are mutually exclusive.','USB Type-A','console'],
  storage:['USB memory','USB Type-A · mass storage host',
    'Use the labeled USB memory port for supported image and configuration service operations.','USB Type-A','storage'],
  alarm:['External alarms','RJ-45 · four dry-contact inputs',
    'Connect the external alarm cable to the labeled port and check which contact is assigned to the reported alarm.','RJ-45','management'],
  ztp:['Zero Touch Provisioning','Front-panel button',
    'Use the labeled ZTP control during an approved provisioning window. Cisco documents a short press for provisioning and a longer press for reset.','ZTP','button'],
  status:['System state','Front-panel status indicator',
    'Compare board and power indications with interface status when checking a restored router.','Status LED','indicator'],
  gnss:['GNSS RF input','SMA threaded antenna connector',
    'Connect the approved GNSS antenna feed to this input and verify lock before selecting it as the timing reference.','SMA','sync'],
  frequency:['10 MHz synchronization','Coaxial timing connector',
    'Use the approved coax lead and verify the configured direction and selected timing reference.','Mini coax','sync'],
  pulse:['1 PPS synchronization','Coaxial timing connector',
    'Use the approved coax lead for the one-pulse-per-second timing signal. Verify the timing signal independently of the data network.','Mini coax','sync'],
};

function controlPorts(positions) {
  return Object.entries(positions).map(([control,[x,y,span=.041]])=>
    part(...controls[control],{x,y,span,markerScale:.51}));
}

function power(dc, removable, {x = -.77, y = 0, span = .25} = {}) {
  const kind = dc ? 'DC feeds' : 'AC feeds';
  const note = removable
    ? 'Use the supported power modules and verify the two feeds independently. The modular supplies support 1+1 redundancy and documented hot replacement.'
    : 'The power supplies are fixed in this chassis. Verify the two feeds and their status indicators before planning chassis service.';
  return part('Power inputs',`2 × ${kind} · ${removable ? 'replaceable modules' : 'fixed supplies'}`,note,
    dc ? 'DC terminal block' : 'IEC C14','power',{x,y,count:2,span,moduleHeight:.37,markerScale:.64});
}

function slot(x, y, span, note) {
  return part('Interface-module bay','1 × ASR 900-series interface module position',note,
    'Interface module bay','expansion',{x,y,span,moduleHeight:.30,markerScale:.67});
}

function cooling(removable, note, placement) {
  return part(removable ? 'Rear fan tray' : 'Rear exhaust',removable ? 'Replaceable forced-air fan tray' : 'Chassis airflow outlet',note,
    removable ? 'Fan module' : 'Exhaust',removable ? 'expansion' : 'vent',{side:'rear',moduleHeight:.62,...placement});
}

const compactExhaust = cooling(false,'Allow clearance behind this front-to-back airflow chassis. Confirm the router fans and their status when diagnosing temperature alarms.',{x:0,count:9,span:.86});
const mediumFan = cooling(true,'Keep the intake clear and confirm the rear fan tray reports healthy after service.',{x:0,span:.36});
const denseGround = part('Rear chassis grounding','Two-hole bonding lug',
  'Use the dedicated chassis bonding point as documented for the installation.',
  'Ground lug','mount',{side:'rear',x:-.91,span:.079,markerScale:.53});
const denseFanStatus = part('Fan tray status','Rear fan status LED',
  'Use the rear indicator and the router health readings to verify operation of the fan tray.',
  'Status LED','indicator',{side:'rear',x:-.16,span:.035,markerScale:.51});
const denseExhaust = cooling(true,'Keep the rear exhaust pathway clear. The five fans share a removable assembly and draw air from the front.',{x:.49,count:5,span:.48});
const denseModularRear = [
  part('Rear fan tray','Replaceable tray with five fan positions',
    'The modular chassis draws air from the front and sides. Keep the rear exhaust open and follow the replacement procedure for the whole tray.',
    'Fan tray','expansion',{side:'rear',x:.49,span:.48,moduleHeight:.80}),
  part('Upper rear fan openings','2 openings in the fan tray',
    'The removable fan tray carries both rows of fan openings.',
    'Fan module','expansion',{side:'rear',x:.13,y:.29,count:2,span:.20,moduleHeight:.49,markerScale:.54}),
  part('Lower rear fan openings','3 openings in the fan tray',
    'Check airflow on the whole rear tray while keeping space between the chassis and the rack wall.',
    'Fan module','expansion',{side:'rear',x:.68,y:-.32,count:3,span:.30,moduleHeight:.48,markerScale:.54}),
];

const copper1G = 'Connect a supported copper Gigabit Ethernet link for the routed service or local handoff.';
const optical1G = 'Connect supported Gigabit Ethernet SFP media and verify both optical levels and installed interface state.';
const uplink10G = 'Use the supported 1 or 10 GbE optic and match the peer interface speed. Confirm that the installed interface and expected traffic agree.';

function compact12(dc) {
  return [power(dc,false,{x:-.71,span:.24}),
    data('Fixed optical ports 0–3','4 × 1 GbE SFP',optical1G,'SFP',4,2,-.036,-.01,.066),
    data('Combo optical positions 4–11','8 × 1 GbE SFP · paired with copper',
      'Choose the optical position or its paired copper jack for each logical interface. A combo pair shares one logical port.',
      'SFP',8,2,.16,-.01,.13),
    data('Combo copper positions 4–11','8 × 1 GbE RJ-45 · paired with SFP',
      'Connect copper at a combo position and verify that the configured media matches the physical connection.',
      'RJ-45',8,2,.49,-.01,.13),
    data('Uplinks 12–13','2 × 1/10 GbE SFP+',uplink10G,'SFP+',2,2,.72,0,.056),
    ...controlPorts({bits:[-.28,.48],tod:[-.28,-.39],management:[-.177,.55],console:[-.177,-.55],auxiliary:[-.13,-.47,.030],
      usbConsole:[.88,-.57],alarm:[.88,.49],storage:[.88,-.01],status:[.98,.42,.024],ztp:[1.01,-.53,.024]}),
    compactExhaust];
}

function compact4(dc) {
  return [power(dc,false,{x:-.665,span:.255}),
    data('Copper ports 0–1','2 × 1 GbE RJ-45',copper1G,'RJ-45',2,2,.49,0,.047),
    data('Uplinks 2–5','4 × 1/10 GbE SFP+',uplink10G,'SFP+',4,2,.665,0,.085),
    ...controlPorts({bits:[.237,.46],tod:[.237,-.39],management:[.377,.52],console:[.377,-.56],auxiliary:[.422,-.48,.030],
      usbConsole:[.86,-.58],alarm:[.86,.49],storage:[.86,-.01],status:[.945,.44,.025],ztp:[.997,-.49,.025]}),
    compactExhaust];
}

const modular12 = [
  power(false,true,{x:-.81,span:.25}),
  data('Copper ports 0–7','8 × 1 GbE PoE-capable RJ-45',
    'Use the applicable PoE configuration for powered endpoints. Check the available budget and intended interface role before attaching a device.',
    'RJ-45',8,2,.663,-.04,.136),
  data('Optical ports 8–11','4 × 1 GbE SFP',optical1G,'SFP',4,1,.26,-.52,.13),
  data('Uplinks 12–15','4 × 1/10 GbE SFP+',uplink10G,'SFP+',4,1,-.046,-.52,.133),
  slot(.10,.57,.35,'Identify the installed module and verify the supported port-speed combination. Cisco specifies that certain Gigabit Ethernet modules require the built-in dual-rate ports to run at 10 GbE.'),
  ...controlPorts({gnss:[-.335,-.44,.034],frequency:[-.275,-.47,.032],pulse:[-.227,-.47,.032],alarm:[.45,-.44],tod:[.855,.48],
    management:[.966,.48],storage:[.966,-.02],usbConsole:[.966,-.48],ztp:[.93,-.70,.024],console:[.855,-.49],auxiliary:[.855,-.02]}),
  mediumFan,
];

const denseOpticalNote = 'Use this bank for Gigabit optical handoffs. Confirm SFP compatibility and port numbering before cabling.';

function dense24(copper) {
  const connector = copper ? 'RJ-45' : 'SFP';
  const label = copper ? 'Copper ports' : 'Optical ports';
  const note = copper ? copper1G : denseOpticalNote;
  return [power(false,true,{x:-.79,span:.22}),
    data(`${label} 0–11`,`12 × 1 GbE ${connector}`,note,connector,12,2,-.06,0,.196),
    data(`${label} 12–23`,`12 × 1 GbE ${connector}`,note,connector,12,2,.37,0,.196),
    data('Uplinks 24–27','4 × 10 GbE SFP+',
      'Use supported SFP+ media for the 10 GbE uplinks. Verify the destination handoff and interface state before moving traffic.',
      'SFP+',4,2,.70,0,.080),
    ...controlPorts({console:[-.35,-.50],management:[-.35,.50],auxiliary:[-.300,-.47,.028],
      storage:[.85,-.02],alarm:[.85,.49],usbConsole:[.85,-.55],status:[.96,.38,.022]}),
    denseGround,denseFanStatus,denseExhaust];
}

const modular24 = [
  power(false,true,{x:-.77,y:-.34,span:.23}),
  data('Optical ports 0–11','12 × fixed 1 GbE SFP',denseOpticalNote,'SFP',12,2,-.047,-.34,.194,.25),
  data('Optical ports 12–23','12 × fixed 1 GbE SFP',denseOpticalNote,'SFP',12,2,.40,-.34,.202,.25),
  data('Uplinks 24–27','4 × 10 GbE SFP+',
    'Connect the optical transit or aggregation peer to a supported 10 GbE uplink. Verify interface state and independently check IPv6 neighbor and route state.',
    'SFP+',4,2,.70,-.34,.077,.25),
  slot(.58,.69,.35,'Check the chassis and software compatibility table for the installed module. For example, Cisco documents that installing the A900-IMA8T copper module removes front optical ports 16–23 from service.'),
  ...controlPorts({tod:[-.44,-.59],bits:[-.44,.06],console:[-.347,-.55],auxiliary:[-.278,-.55,.026],management:[-.331,.07],
    alarm:[.86,.02],usbConsole:[.86,-.62],storage:[.86,-.30],pulse:[.947,-.60,.027],frequency:[1.01,-.60,.027],status:[.96,.13,.028]}),
  denseGround,denseFanStatus,...denseModularRear,
];

function model(pid, purpose, source, rackUnits, widthInches, depthInches, heightInches, parts) {
  return {
    parentId:'series-routers-asr-920-series-aggregation-services-router',layout:'aggregation',
    product:{id:pid.toLowerCase(),name:`Cisco ${pid}`,purpose,source},
    interfaces:parts.map(({detail})=>detail),
    panel:{faceplate:{rackUnits,widthInches,depthInches,heightInches,banks:parts.map(({bank})=>bank)}},
    path:['Customer or access node','ASR 920 Ethernet handoff','IOS XE routing and service policy','Provider aggregation uplink'],
  };
}

export const asr920HardwareModels = [
  model('ASR-920-12CZ-A','Aggregate 12 Gigabit Ethernet services on the AC-powered indoor chassis. Identify the shared optical/copper interfaces and two dual-rate uplinks.',compactGuide,1,17.5,9.25,1.75,compact12(false)),
  model('ASR-920-12CZ-D','Use the DC-powered 12-port compact router for Gigabit Ethernet access and two 1/10 GbE uplinks.',compactGuide,1,17.5,9.25,1.75,compact12(true)),
  model('ASR-920-4SZ-A','Use the smaller AC-powered chassis with two copper Gigabit Ethernet handoffs and four 1/10 GbE optical uplinks.',compactGuide,1,15.5,9.25,1.75,compact4(false)),
  model('ASR-920-4SZ-D','Identify the fixed DC input version of the six-interface ASR 920 compact aggregation router.',compactGuide,1,15.5,9.25,1.75,compact4(true)),
  model('ASR-920-12SZ-IM','Aggregate copper and optical access on a 1 RU modular chassis with PoE, four dual-rate uplinks, and GNSS timing input.',modular12Guide,1,17.5,9.88,1.73,modular12),
  model('ASR-920-24SZ-IM','Aggregate optical access links on a 1.5 RU router with 24 fixed Gigabit Ethernet SFP ports, four 10 GbE uplinks, network timing, and a separate interface-module bay.',denseGuide,1.5,17.5,9.43,2.6,modular24),
  model('ASR-920-24SZ-M','Use a fixed 1 RU optical aggregation chassis with 24 Gigabit Ethernet SFP ports, four 10 GbE SFP+ uplinks, and redundant power.',denseGuide,1,17.5,9.43,1.72,dense24(false)),
  model('ASR-920-24TZ-M','Aggregate 24 copper Gigabit Ethernet handoffs on a fixed 1 RU chassis with four separate 10 GbE optical uplinks.',denseGuide,1,17.5,9.43,1.72,dense24(true)),
];
