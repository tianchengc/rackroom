const installation = 'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5500/hardware-install/b-ncs5500-hardware-installation-guide/b-ncs5500-hardware-install-guide_chapter_01.html';
const fabricData = 'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-5500-series/datasheet-c78-742015.html';
const mod55Data = 'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-5500-series/datasheet-c78-741081.html';
const lowSpeed55Data = 'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-5500-series/datasheet-c78-744777.html';
const macsec55Data = 'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-5000-series/datasheet-c78-738461.html';
const line57Data = 'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-5500-series/datasheet-c78-742016.html';
const mpa57Data = 'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-5500-series/ncs-5700-series-mpa-ds.html';

const chassisPath = ['Attachment circuit','Ingress line card','Chassis switch fabric','Egress line card','Next router or customer edge'];
const adapterPath = ['Access or transport handoff','Transceiver on the modular port adapter','Host router or line card','Routed Ethernet service'];
const processorPath = ['Operator or timing source','Route processor','Control plane and chassis synchronization','Installed line cards'];

function part(name,medium,note,connector,placement) {
  return {
    detail:[name,medium,note],
    bank:{side:'front',role:'expansion',count:1,x:0,connector,...placement},
  };
}

function model(parentId,id,name,purpose,source,dimensions,parts,path) {
  return {
    parentId,
    product:{id,name,purpose,source},
    path,
    interfaces:parts.map(({detail})=>detail),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function module(pid,purpose,source,dimensions,parts,path=chassisPath) {
  return model('ncs5500-line-cards',pid.toLowerCase(),'Cisco '+pid,purpose,source,dimensions,parts,path);
}

function chassis(number,rackUnits,heightInches,depthInches,slots,powerSlots) {
  const small = number===5504;
  const fan = small ? 'FAN' : 'FT';
  const fabric = small ? 'FM' : 'FC';
  const powerHeight = 2.5/heightInches;
  const rpHeight = 1.5/heightInches;
  const shelfBottom = -.45;
  const rpBottom = shelfBottom+powerHeight;
  const lineCardBottom = rpBottom+rpHeight;
  const lineCardArea = .455-lineCardBottom;
  const lineCardPitch = lineCardArea/slots;
  const scHeight = 2.05/heightInches;
  const fabricArea = .905-scHeight;
  const fabricCenter = (shelfBottom+scHeight+fabricArea/2)/.39;
  const fanWidth = .90/3;
  const only5504 = small ? ' With the three-card Gen 2 minimum, the documented positions are FM1, FM3 and FM5 with all three FAN2 trays.' : '';

  return model('ncs5500','ncs-'+number+'-sys','Cisco NCS '+number+' Modular Router',
    'Aggregate or route high-capacity services in a '+rackUnits+' RU chassis with '+slots+' line-card slots and separate control, switching fabric, and power modules.',
    installation,{rackUnits,widthInches:17.50,heightInches,depthInches},[
      part('Line-card slots',slots+' front slots · 0 through '+(slots-1),
        'Slot 0 is at the top. Use a supported card, optics or adapter for the planned handoff. Check the installed fabric generation and software before adding an NC57 line card.',
        'Line-card bay',{count:slots,rows:slots,span:.91,y:(lineCardBottom+lineCardArea/2)/.39,rowSpacing:lineCardPitch,moduleHeight:lineCardPitch*.85}),
      part('Route processor slots','RP0 and RP1 · front, below the line cards',
        'The route processors run IOS XR, exchange routes, and distribute forwarding state. The fitted RP exposes the management, console, and supported timing connectors.',
        'Route processor bay',{count:2,span:.91,y:(rpBottom+rpHeight/2)/.39,moduleHeight:rpHeight*.82}),
      part('Power supply positions',powerSlots+' front positions · PM0 through PM'+(powerSlots-1),
        'The fitted AC, DC, or universal modules take their feeds at the front power shelf. Validate input type and remaining capacity for the installed supplies and redundancy plan.',
        'Power supply bay',{role:'power',count:powerSlots,span:.91,y:(shelfBottom+powerHeight/2)/.39,moduleHeight:powerHeight*.76}),
      part('Rear fan trays',fan+'0–'+fan+'2 · three fan trays',
        'Air moves from the network-port side to the rear. Each fan tray covers two fabric positions. Use the matching fan-tray generation for the installed fabric cards.',
        'Fan module',{side:'rear',count:3,span:.90,y:fabricCenter,moduleHeight:fabricArea*.93,covers:'fabric',coverIndex:1}),
      part('Fabric card bays behind center fan tray',fabric+'0–'+fabric+'5 · exposed center pair '+fabric+'2 and '+fabric+'3',
        'The cutaway shows two of six fabric positions. Fabric cards attach directly to the line cards. Gen 2 cards and matching FAN2 trays support qualified NC57 builds. Check the chassis-specific card and software combination.'+only5504,
        'Fabric card bay',{side:'rear',count:2,span:fanWidth,y:fabricCenter,moduleHeight:fabricArea*.91,layer:'fabric'}),
      part('System controller slots','SC0 and SC1 · rear, below the fabric cards',
        'The system controllers support internal chassis communication between route processors, line cards, and fabric modules. External traffic and management use their own card interfaces.',
        'System controller bay',{side:'rear',count:2,span:.90,y:(shelfBottom+scHeight/2)/.39,moduleHeight:scHeight*.82}),
    ],chassisPath);
}

function cageBank(name,medium,note,count,connector,placement) {
  return part(name,count+' × '+connector+' · '+medium,note,connector,{role:'data',count,rows:2,...placement});
}

function adapterBays() {
  return part('Modular port adapter bays','2 × MPA positions at the ends of the line card',
    'Select a supported MPA and check the network port or breakout combination on that card. The two bays are separate from the built-in Ethernet port groups.',
    'MPA bay',{count:2,spread:.72,span:.44,moduleHeight:.71});
}

function earlierModularCard(pid,scale) {
  const dimensions = {widthInches:16.89,heightInches:1.68,depthInches:16.74,mounting:'NCS 5500 line card'};
  return module(pid,'Build a '+scale+' line-card configuration with fixed Ethernet and two modular port adapter positions.',mod55Data,dimensions,[
    adapterBays(),
    cageBank('Fixed 1/10 GbE ports','1 or 10 GbE',
      'Check the host speed and supported SFP or SFP+ optics before patching the service.',12,'SFP/SFP+',{x:-.061,span:.38}),
    cageBank('Fixed 40 GbE ports','40 GbE',
      'These are independent fixed optical ports. Use the capabilities of the selected MPA separately from these ports.',2,'QSFP+',{x:.45,span:.074}),
  ]);
}

const lineCard57 = {widthInches:16.89,heightInches:1.69,depthInches:17.89,mounting:'NCS 5500 line card'};
const generation57 = 'Requires the chassis-specific Gen 2 fabric cards and matching FAN2 trays. Verify compatible or native mode, card support, and the installed IOS XR release.';

function aggregation57(pid,scale) {
  return module(pid,'Use a '+scale+' aggregation line card with 48 SFP-family access ports and two 400 GbE-capable front ports.',line57Data,lineCard57,[
    cageBank('Lower-rate Ethernet bank','1/10/25 GbE',
      'Check the qualified transceiver and speed for the access circuit.',32,'SFP28',{x:-.26,span:.50}),
    cageBank('Higher-rate Ethernet bank','10/25/50 GbE',
      'Use this bank for 50 GbE when qualified. Check whether the installed IOS XR release also enables 1 GbE on these ports.',16,'SFP56',{x:.47,span:.25}),
    cageBank('400 GbE uplink ports','40/100/400 GbE',
      'Check the supported high-speed optical position for the intended transport, particularly with coherent modules. '+generation57,2,'QSFP-DD',{x:.84,span:.10}),
  ]);
}

const adapterSize = {widthInches:7.4,heightInches:1.68,mounting:'NCS modular port adapter · schematic'};
function adapterPorts(hostNote) {
  return part('Internal MPA connector','Host line card or fixed-router MPA slot',
    hostNote,'Internal connector',{side:'rear',span:.81,moduleHeight:.55});
}

function modularAdapter(pid,purpose,source,parts,hostNote) {
  return module(pid,purpose,source,adapterSize,[...parts,adapterPorts(hostNote)],adapterPath);
}

function fabricCard(chassisId,widthInches,heightInches,depthInches) {
  const iid = 'NC55-'+chassisId+'-FC2';
  return module(iid,'Expand switch-fabric capacity in the NCS '+chassisId+' with its own second-generation fabric card.',
    fabricData,{widthInches,heightInches,depthInches,mounting:'NCS '+chassisId+' rear fabric bay'},[
      part('Rear service face','Internal switch fabric card · accessible behind the fan tray',
        'Identify the slot and installed generation through chassis inventory. The fabric cards carry traffic between line cards and use the matching '+chassisId+' FAN2 trays.',
        'Fabric module face',{span:.86,moduleHeight:.78}),
      part('Line-card mating connectors','Internal connection to the installed line cards',
        'The vertical fabric card mates directly to the horizontal line-card connectors. Data and optical cables terminate on the line cards.',
        'Internal fabric connector',{side:'rear',span:.78,moduleHeight:.72}),
    ]);
}

function timingPort(name,medium,note,connector,placement) {
  return part(name,medium,note,connector,{role:'timing',...placement});
}

function routeProcessor(pid,timingClass,hasTimingPorts,hasReset) {
  const management = [
    part('Local console','RJ-45 serial console','Use the route processor console to observe local IOS XR operation and recovery.','RJ-45',{role:'console',x:-.86,span:.075}),
    part('USB storage','2 × USB Type-A','Connect supported removable storage for documented maintenance.','USB Type-A',{role:'storage',count:2,x:-.65,span:.14}),
    part('Management Ethernet','RJ-45 out-of-band Ethernet','Use this separate interface to reach the IOS XR control plane. Service circuits terminate on line cards.','RJ-45',{role:'management',x:-.43,span:.075}),
  ];
  const timing = hasTimingPorts ? [
    timingPort('PTP Ethernet','RJ-45 · IEEE 1588 Precision Time Protocol','Use the designated timing reference interface. Read synchronization state independently of the management session.','RJ-45',{x:-.21,span:.075}),
    timingPort('Time-of-day timing','Shielded RJ-45 · ToD', 'Trace the site time-of-day reference to the designated connector.','RJ-45',{x:.01,span:.075}),
    timingPort('10 MHz reference','1 × mini-coax · Frequency timing','Verify the 10 MHz source and observed reference state.','Mini coax',{x:.24,span:.095}),
    timingPort('1 PPS reference','1 × mini-coax · Phase timing','Use the specified phase reference for the deployed timing design.','Mini coax',{x:.44,span:.095}),
    timingPort('BITS timing','RJ-48 BITS interface','Check the timing mode and approved reference source.','RJ-48',{x:.65,span:.085}),
  ] : [timingPort('1 PPS reference','1 × mini-coax · Phase timing',
    'This route processor provides a 1 PPS reference interface. Compare model-specific timing features before replacing it.','Mini coax',{x:.25,span:.11})];
  if (hasReset) timing.push(part('Recessed reset','Reset button','Identify the reset control separately from the timing and console interfaces.','Button',{role:'button',x:.84,span:.045}));
  return module(pid,'Run the IOS XR control plane and chassis management. '+timingClass,installation,
    {widthInches:8.30,heightInches:1.69,mounting:'NCS 5500 route processor · schematic'},[...management,...timing],processorPath);
}

export const ncsModularHardwareModels = [
  chassis(5504,7,12.25,33.15,4,4),
  chassis(5508,13,22.70,31.76,8,8),
  chassis(5516,21,36.70,31.76,16,10),
  module('NC55-24X100-SE','Use a scale-enhanced NCS 5500 line card with 24 front 100 GbE-capable ports.',installation,
    {widthInches:16.89,heightInches:1.68,mounting:'NCS 5500 line card'},[
      cageBank('100 GbE-capable ports','40 or 100 GbE',
        'Verify supported 40 GbE, 100 GbE, or 4 × 10 GbE breakout connections for the installed port configuration.',24,'QSFP28',{span:.88}),
    ]),
  module('NC55-36X100G-S','Use 36 front 100 GbE-capable ports with supported MACsec on an NCS 5500 line card.',macsec55Data,
    {widthInches:16.89,heightInches:1.68,depthInches:17.05,mounting:'NCS 5500 line card'},[
      cageBank('100 GbE-capable ports','40 or 100 GbE',
        'Verify supported optics and the configured Ethernet or breakout mode. Cisco documents 4 × 10 GbE and 4 × 25 GbE breakout on this card.',36,'QSFP28',{span:.88}),
    ]),
  module('NC55-32T16Q4H-A','Aggregate mixed-rate access circuits and use separate 40/100 GbE connections toward the core.',lowSpeed55Data,
    {widthInches:16.89,heightInches:1.68,mounting:'NCS 5500 line card'},[
      cageBank('1/10 GbE access bank','1 or 10 GbE',
        'Check the hardware guide for qualified 1 GbE or 10 GbE optics on ports 0–31.',32,'SFP/SFP+',{x:-.29,span:.49}),
      cageBank('10/25 GbE access bank','10 or 25 GbE',
        'Use ports 32–47 for approved 10 or 25 GbE links. This bank does not support 1 GbE modules.',16,'SFP28',{x:.49,span:.24}),
      cageBank('40/100 GbE network bank','40 or 100 GbE',
        'Trace the higher-rate transport ports independently of the two access banks.',4,'QSFP28',{x:.85,span:.108}),
    ]),
  earlierModularCard('NC55-MOD-A-S','base'),
  earlierModularCard('NC55-MOD-A-SE-S','scale-enhanced'),
  module('NC57-24DD','Terminate up to 24 native 400 GbE circuits in an NCS 5500 modular chassis equipped for NC57 line cards.',line57Data,lineCard57,[
    cageBank('400 GbE-capable ports','Up to 400 GbE',
      'Check the selected rate and optic. Cisco limits coherent QDD-400G-ZR-S and QDD-400G-ZRP-S population to twelve top-row even-numbered positions. '+generation57,
      24,'QSFP-DD',{span:.88}),
  ]),
  module('NC57-18DD-SE','Use a scale-enhanced card with thirty physical cages and port modes for either 18 native 400 GbE ports or 30 lower-rate ports.',line57Data,lineCard57,[
    cageBank('Flexible QSFP-DD port bank','Up to 18 × 400 GbE or 30 × 100/200 GbE',
      'The 400 GbE map uses the even positions plus 19, 21 and 23. Check paired-port restrictions, the coherent optic population limits, and the required host scheduler mode. '+generation57,
      30,'QSFP-DD',{span:.88}),
  ]),
  module('NC57-36H-SE','Use scale-enhanced 100 GbE forwarding on a chassis with Gen 2 fabric and fan equipment.',line57Data,lineCard57,[
    cageBank('100 GbE port bank','Up to 100 GbE',
      'Check the port quad rules before breakout. Even-numbered ports 24–34 also support qualified 100G ZR QSFP-DD optics. This card has no 400 GbE mode. '+generation57,
      36,'QSFP28',{span:.88}),
  ]),
  module('NC57-36H6D-S','Assign a combination of 100 GbE, 200 GbE, or 400 GbE modes on a single NC57 line card.',line57Data,lineCard57,[
    cageBank('Ports 0–23','100 GbE-capable ports',
      'For 4 × 10 or 4 × 25 GbE breakout in this bank, choose a supported even-numbered top port and follow the quad rules.',24,'QSFP28',{x:-.30,span:.57}),
    cageBank('Ports 24–35','100/200 GbE or six 400 GbE positions',
      'The 400 GbE and 4 × 100 GbE breakout positions are the even-numbered ports from 24 to 34. Verify the selected configuration leaves the corresponding disabled positions unused. '+generation57,
      12,'QSFP-DD',{x:.61,span:.29}),
  ]),
  module('NC57-MOD-S','Combine fixed 50/400 GbE access with two supported modular port adapter bays.',line57Data,lineCard57,[
    adapterBays(),
    cageBank('Fixed SFP56 ports','10, 25 or 50 GbE',
      'Trace these fixed access ports separately from the modular adapter sockets.',8,'SFP56',{x:-.11,span:.265}),
    cageBank('Fixed QSFP-DD ports','40, 100 or 400 GbE',
      'Match the installed optic and use only a qualified port mode or breakout. '+generation57,2,'QSFP-DD',{x:.25,span:.11}),
  ]),
  aggregation57('NC57-48Q2D-S','base'),
  aggregation57('NC57-48Q2D-SE-S','scale-enhanced'),
  modularAdapter('NC55-MPA-4H-S','Add four qualified 40/100 GbE optical ports to a compatible host.',installation,[
    cageBank('Adapter Ethernet ports','40 or 100 GbE',
      'Verify the qualified QSFP+ or QSFP28 optics and host support for 4 × 25 GbE breakout.',4,'QSFP28',{rows:1,span:.85}),
  ],'Check the qualified host and specific MPA slot. Its interfaces appear separately from the host’s fixed ports.'),
  modularAdapter('NC55-MPA-12T-S','Add twelve SFP+ access ports on a supported MPA host.',installation,[
    cageBank('Adapter SFP+ ports','10 GbE',
      'Check the host’s lower-speed support before using 1 GbE optics. Cisco documents specific slot and port restrictions on NCS-57C3 hosts.',12,'SFP+',{span:.86}),
  ],'Match this adapter to the supported fixed router or line card and confirm the enabled port-speed profile for the slot.'),
  modularAdapter('NC55-MPA-2TH-S','Attach two supported CFP2-DCO optics to a compatible host module.',installation,[
    cageBank('Adapter coherent ports','100 or 200 GbE',
      'Select the supported DCO line mode and the corresponding engineered optical parameters.',2,'CFP2-DCO',{rows:1,span:.84}),
  ],'Use an MPA slot whose host and IOS XR release support this adapter and its coherent optics.'),
  modularAdapter('NC57-MPA-2D4H-S','Add four physical QSFP-DD cages with slot-specific 400 and 100 GbE configurations.',mpa57Data,[
    cageBank('Adapter QSFP-DD cages','Four physical positions · selected 400 GbE modes',
      'For a supported 800 GbE slot, the two native 400 GbE interfaces use ports 0 and 2. A 400 GbE MPA slot has different supported modes. Check the table for the deployed host.',4,'QSFP-DD',{rows:1,span:.84}),
  ],'Verify the capability of the actual host and MPA slot before allocating the four cages.'),
  modularAdapter('NC57-MPA-12L-S','Add twelve SFP-family access positions with supported 10, 25, or 50 GbE profiles.',mpa57Data,[
    cageBank('Adapter Ethernet ports','10, 25 or 50 GbE',
      'Check the allowed port group and rate. On the 57C3, enabling 50 GbE on an even position disables the following odd position.',12,'SFP56',{span:.86}),
  ],'Confirm the IOS XR and host slot support and verify the actual speed profile before deploying the adapter.'),
  modularAdapter('NC57-MPA-1FH1D-S','Provide separate CFP2 coherent and QSFP-DD handoffs on a compatible 800 GbE MPA slot.',mpa57Data,[
    cageBank('QSFP-DD Ethernet port','400 GbE',
      'Use a qualified optical module and check the 4 × 100 GbE breakout option on the intended host.',1,'QSFP-DD',{rows:1,x:-.46,span:.32}),
    cageBank('CFP2-DCO coherent port','400 GbE',
      'Match the supported coherent optic and optical line application for the span.',1,'CFP2-DCO',{rows:1,x:.42,span:.40}),
  ],'Cisco documents this adapter on supported NC57-MOD-S slots and supported 800 GbE positions on the 57C3. Verify the intended slot and release.'),
  fabricCard(5504,2.43,10.3,11.89),
  fabricCard(5508,2.46,17.36,11.43),
  fabricCard(5516,2.46,31.42,11.43),
  routeProcessor('NC55-RP','This version includes a 1 PPS interface.',false,false),
  routeProcessor('NC55-RP-E','This version supports Class B timing.',true,false),
  routeProcessor('NC55-RP2-E','This version supports Class B and Class C timing. Use a matched RP pair.',true,true),
];
