const shelfSheet = 'https://www.cisco.com/c/en/us/products/collateral/optical-networking/network-convergence-system-2000-series/data_sheet_c78-729221.html';
const roadmGuide = 'https://www.cisco.com/c/en/us/td/docs/optical/ncs2000/123/b-svo-config-guide-r12-3/provision-reconfigurable-optical-add-drop-cards.html';
const passiveGuide = 'https://www.cisco.com/c/en/us/td/docs/optical/spares/ncs/guides/b-optical-modules-ncs2000.html';
const controllerSheet = 'https://www.cisco.com/c/en/us/products/collateral/optical-networking/ons-15454-series-multiservice-transport-platforms/datasheet-c78-602903.html';

function part(label, detail, note, connector, placement) {
  return {
    entry:[label,detail,note],
    bank:{connector,role:'data',side:'front',count:1,...placement},
  };
}

function model(pid, purpose, source, dimensions, parts, path) {
  return {
    parentId:'ncs2000',
    product:{id:pid.toLowerCase(),name:pid,purpose,source},
    path,
    interfaces:parts.map(({entry})=>entry),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function shelfPart(label, detail, note, placement) {
  return part(label,detail,note,'Module bay',{role:'expansion',...placement});
}

const shelfPath = ['Client or transponder','Optical service card','ROADM or amplifier','DWDM line fiber'];
const serviceSlots = 'These slots hold the cards that carry or switch the wavelength. Trace line, express, and client fibers at the installed card faceplate.';
const mainController = 'The controller runs the shelf, provides timing and alarms, and maintains the circuit database. The optical service channel depends on the installed controller.';
const standbyController = 'A compatible second controller can operate in standby. The service cards occupy the bays between the controller positions.';

const ncs2002 = model('NCS2002-SA',
  'Use a compact two-service-slot shelf for a small ROADM, amplifier, or optical endpoint.',
  shelfSheet,{rackUnits:2,widthInches:17.18,heightInches:3.46,depthInches:11.02},[
    shelfPart('Service card bays','2 × service positions · slots 2 and 3',serviceSlots,
      {count:2,rows:2,x:.25,y:.25,span:.62,rowSpacing:.24,moduleHeight:.22}),
    shelfPart('Shelf controller bay','1 × controller position · slot 1',mainController,
      {x:.25,y:-.43,span:.62,moduleHeight:.22}),
    part('External management Ethernet','1 × EMS RJ-45','Connect the shelf to its element-management network.',
      'RJ-45',{role:'management',x:-.78,y:.53,span:.055}),
    part('Passive inventory and timing','USB service and BITS connections',
      'USB communicates with a supported passive optical module. The Building Integrated Timing Supply (BITS) connections carry the external timing reference.',
      'USB Type-A',{role:'management',x:-.64,y:.53,span:.057}),
    shelfPart('Power module bay','1 × AC or DC power module position',
      'Match the feed to the installed module. Cisco documents a DC module with redundant feeds and a separate newer modular DC option.',
      {role:'power',x:-.73,y:-.28,span:.24,moduleHeight:.41}),
    shelfPart('Fan tray and LCD','1 × cooling assembly with shelf status display',
      'Check shelf status locally and identify the shared fan assembly beneath the card positions.',
      {x:.25,y:-.91,span:.62,moduleHeight:.11}),
  ],shelfPath);

const ncs2006 = model('NCS2006-SA',
  'Build a metro optical node with six service slots and a pair of shelf-controller positions.',
  shelfSheet,{rackUnits:6,widthInches:17.45,heightInches:10.45,depthInches:11.02},[
    shelfPart('Service card bays','6 × service positions · slots 2 through 7',serviceSlots,
      {count:6,x:-.01,y:-.22,span:.56,moduleHeight:.69}),
    shelfPart('Shelf controller slot 1','1 × primary controller position',mainController,
      {x:-.69,y:-.22,span:.084,moduleHeight:.69}),
    shelfPart('Shelf controller slot 8','1 × redundant controller position',standbyController,
      {x:.66,y:-.22,span:.084,moduleHeight:.69}),
    shelfPart('External Connection Unit','ECU · front management, passive inventory, and timing',
      'The ECU provides two RJ-45 EMS and craft ports and six RJ-45 multishelf ports. USB serves passive inventory and BITS carries external timing.',
      {x:0,y:.86,span:.34,moduleHeight:.15}),
    shelfPart('Power module A','1 × AC or DC power module position',
      'Identify the installed power variant and its A-side feed.',
      {role:'power',x:-.60,y:.86,span:.20,moduleHeight:.22}),
    shelfPart('Power module B','1 × second power module position',
      'The second matching module supports a redundant feed arrangement.',
      {role:'power',x:.60,y:.86,span:.20,moduleHeight:.22}),
    shelfPart('Fan tray','1 × side-to-side cooling assembly',
      'The fan assembly is to the left of the card slots. The air filter and fiber routing are at the opposite side.',
      {x:-.90,y:-.22,span:.075,moduleHeight:.64}),
  ],shelfPath);

function ncs2015(supply) {
  const dc = supply==='DC';
  return model(`NCS2015-SA-${supply}`,
    `Use a 14 RU shelf with fifteen service slots for a high-degree ROADM or a dense transponder hub. This is the ${supply} shelf assembly.`,
    shelfSheet,{rackUnits:14,widthInches:17.5,heightInches:24.4,depthInches:dc ? 11.1 : 15.5},[
      shelfPart('Service card bays','15 × service positions · slots 2 through 16',serviceSlots,
        {count:15,x:-.05,y:-.35,span:.65,moduleHeight:.58}),
      shelfPart('Shelf controller slot 1','1 × TNCS-series controller position',mainController,
        {x:-.80,y:-.35,span:.048,moduleHeight:.58}),
      shelfPart('Shelf controller slot 17','1 × redundant TNCS-series controller position',standbyController,
        {x:.71,y:-.35,span:.048,moduleHeight:.58}),
      shelfPart('External Connection Unit · slot 18','ECU · EMS, multishelf management, and passive inventory',
        'EMS provides one RJ-45 and one SFP port. Multishelf management provides two RJ-45 and four SFP ports. USB serves passive-module inventory and monitoring.',
        {x:.85,y:-.35,span:.084,moduleHeight:.58}),
      shelfPart('Power module bays',`4 × ${supply} module positions`,
        dc ? 'Four installed DC modules can provide 3+1 redundancy. The termination blocks are separate from the power modules.'
          : 'Four installed AC modules can provide 2+2 redundancy. The cable connectors are separate from the power modules.',
        {role:'power',count:4,x:0,y:1.00,span:.86,moduleHeight:.13}),
      part(dc ? 'DC termination blocks' : 'AC cable connectors',dc ? 'Separate front DC termination panel' : 'Separate front AC input panel',
        'The input panel connects facility power to the matching shelf assembly. The modules plug into their bays above it.',
        dc ? 'DC terminal block' : 'AC input panel',{role:'power',x:-.54,y:.64,span:.29,moduleHeight:.068}),
      shelfPart('Fan tray and LCD','1 × replaceable fan tray and local display',
        'Read shelf alarms on the LCD. The fan tray above the service slots moves air from the bottom inlet to the upper rear exhaust.',
        {x:0,y:.39,span:.86,moduleHeight:.11}),
    ],shelfPath);
}

const smr20 = model('NCS2K-20-SMRFS',
  'Route individual wavelength channels in one service slot with a pair of wavelength-selective switches and integrated optical amplifiers.',
  roadmGuide,{widthInches:13.11,heightInches:.921,depthInches:9.84},[
    part('LINE-RX and LINE-TX','2 × LC optical line connections',
      'LINE-RX receives the composite signal from the previous node. LINE-TX sends the combined line wavelengths toward the next node.',
      'LC',{count:2,x:-.68,span:.23}),
    part('OSC-TX and OSC-RX','2 × LC optical service channel connections',
      'OSC-TX carries the separated optical service channel to the controller. OSC-RX receives the service channel from the controller for transmission toward the next node.',
      'LC',{role:'management',count:2,x:-.32,span:.22}),
    part('EXP 1–8, 9–16, and 17–20','3 × grouped MPO express connections',
      'Follow the logical EXP-TX and EXP-RX paths through the installed fiber plan. They can interconnect optical directions or connect to local add/drop paths. A compatible fan-out exposes individual LC pairs.',
      'MPO',{count:3,x:.29,span:.42}),
    part('Card status and optical monitoring','3 × status LEDs · integrated channel monitor',
      'The front LEDs report failure, active or standby state, and signal failure. Check the selected frequency and port in CTC or SVO. COM-TX and COM-RX are internal paths.',
      'Status LED',{role:'indicator',count:3,x:.82,span:.075}),
  ],['Incoming line fiber','LINE-RX and optical preamplifier','Per-channel switching and monitoring','EXP branch or outgoing line']);

const fanout = model('NCS2K-MF-MPO-16LC',
  'Break a compatible ROADM express connection out to eight LC duplex pairs while monitoring optical power on the individual fibers.',
  passiveGuide,{widthInches:7.05,heightInches:1.38,depthInches:5.77},[
    part('LC pairs 1–8','8 × LC duplex add/drop connections',
      'The LC pairs expose distinct TX and RX paths. Follow the assigned pair to the local transponder or optical cross-connect.',
      'LC duplex',{count:8,rows:2,x:-.22,span:.56,rowSpacing:.48}),
    part('COM','1 × MPO-16 grouped connection',
      'Connect the grouped fiber link to the compatible SMR20 FS EXP interface or the 16-AD-FS channel interface.',
      'MPO-16',{x:.48,span:.16}),
    part('Passive inventory and optical monitoring','1 × USB communication connection',
      'Connect the module to compatible shelf inventory and monitoring. The input photodiodes make the individual optical readings available through the shelf.',
      'USB Type-A',{role:'management',x:.79,span:.09}),
  ],['ROADM express MPO','Passive fan-out COM port','LC pair','Local transponder']);

const controller = model('NCS2K-TNCS-2O-K9',
  'Control the optical shelf, terminate the optical service channel, and perform supported span measurements through two OSC/OTDR ports.',
  controllerSheet,{widthInches:12.65,heightInches:.72,depthInches:9},[
    part('Shelf management access','RJ-45 management connection',
      'Connect to the shelf management plane for inventory, circuit provisioning, and alarms.',
      'RJ-45',{role:'management',x:-.68,span:.12}),
    part('OSC 1 and 2','2 × SFP optical service channel positions',
      'The optical service channel carries management and coordination between line nodes. Use supported SFPs for the configured rates.',
      'SFP',{role:'management',count:2,x:-.29,span:.27}),
    part('OSC 3 and 4','2 × LC optical service channel / embedded OTDR',
      'These connections provide the additional service channels and allow the embedded optical time-domain reflectometer to measure a compatible fiber span.',
      'LC',{role:'management',count:2,x:.28,span:.28}),
    part('Controller state','Active, standby, and fault indications',
      'Check whether the shelf controller is active or operating as the standby.',
      'Status LED',{role:'indicator',count:2,x:.77,span:.12}),
  ],['Operations network','Shelf controller','Optical service channel','Adjacent optical node']);

export const ncs2000HardwareModels = [ncs2002,ncs2006,ncs2015('DC'),ncs2015('AC'),smr20,fanout,controller];
