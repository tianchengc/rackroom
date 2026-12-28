const dataSheets = 'https://www.cisco.com/site/us/en/products/collateral/networking/wireless/access-points/';
const installGuides = 'https://www.cisco.com/c/en/us/td/docs/wireless/access_point/cw917x/';
const sheet9176 = dataSheets + 'wireless-9176-series-access-points-ds.html';
const sheet9177 = dataSheets + 'wireless-9177-series-access-points-ds.html';

function part(kind,label,medium,note,side,x=0,z=0,details={}) {
  return {interface:[label,medium,note],feature:{kind,side,x,z,...details}};
}

function model(parentId,name,purpose,source,shape,[widthInches,depthInches,heightInches],parts) {
  return {
    parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    layout:shape==='outdoor' ? 'outdoorAp' : 'ap',
    interfaces:parts.map(part=>part.interface),
    panel:{accessPoint:{
      shape,widthInches,depthInches,heightInches,features:parts.map(part=>part.feature),
    }},
  };
}

function uplink(speed,note,side='bottom',x=-.47,z=.27) {
  return part('rj45','Copper uplink',speed + ' · RJ-45',note,side,x,z);
}

function consolePort(side='bottom',x=-.03,z=.27) {
  return part('console','Local console','RJ-45 serial · 115200 bps',
    'Use the serial console for local setup and troubleshooting. Connect the network to the Ethernet uplink.',side,x,z);
}

function accessoryUsb(watts) {
  return part('usb','USB accessory port','USB 2.0 · up to ' + watts + ' W',
    'Connect supported accessories. Available USB power depends on the AP’s power source.', 'right',0,-.12);
}

function dcInput(medium,note,side='bottom',x=.47,z=.27) {
  return part('dc','Auxiliary power',medium,note,side,x,z);
}

function radio(medium,note) {
  return part('radio','Wi-Fi antenna coverage',medium,note,'top');
}

function mount(medium,note) {
  return part('mount','Mounting surface',medium,note,'bottom',0,-.55);
}

const ceilingMount = mount('Ceiling or wall bracket',
  'Use a compatible Cisco mounting bracket. Orient the client-facing cover toward the area the AP is meant to serve.');

const compactIndoorPorts = [
  uplink('Up to 2.5 GbE','Connect to a multigigabit PoE switch port. The negotiated link rate and available radio capability depend on the power source.'),
  consolePort(),
  accessoryUsb(4.5),
  dcInput('DC power jack','Use a Cisco-approved external adapter when the installation uses local power. Ethernet carries the data connection.'),
];

const wireless9171 = model('cw9171','CW9171I',
  'Provide compact indoor coverage for lower-density branches and distributed workspaces. The second client radio can use 5 GHz or 6 GHz.',
  dataSheets + 'wireless-9171-series-acc-point-ds.html','ceiling',[7.8,7.8,2.1],[
    ...compactIndoorPorts,
    radio('Internal omnidirectional · 2.4 GHz plus 5 or 6 GHz',
      'Two client-serving radios provide up to four spatial streams total. The upper-band radio selects either 5 GHz or 6 GHz according to the deployment.'),
    ceilingMount,
  ]);

const wireless9172I = model('cw9172','CW9172I',
  'Use this compact ceiling AP in branches, classrooms, and open rooms where users need coverage around the mounting point.',
  dataSheets + 'wireless-9172-series-access-points-ds.html','ceiling',[7.8,7.8,2.1],[
    ...compactIndoorPorts,
    radio('Internal omnidirectional · 2.4, 5, and 6 GHz',
      'The AP can serve clients with three 2×2 radios. An alternate dual-band mode assigns four spatial streams to 5 GHz and leaves two on 2.4 GHz.'),
    ceilingMount,
  ]);

const wireless9172H = model('cw9172','CW9172H',
  'Mount this slim wall-plate AP in a guest room or residence. It serves local Wi-Fi clients and supplies wired access for nearby room devices.',
  installGuides + 'cw9172h/b-hig-cw9172h/hardware-features.html','wall',[5.1,7,1],[
    uplink('Up to 2.5 GbE','Connect the building switch or a supported injector to the recessed rear data and PoE input.',
      'bottom',-.36,.17),
    part('rj45','PoE-out LAN 1','1 GbE · up to 15.4 W PoE out',
      'Connect a compatible powered endpoint, such as a room phone. Cisco requires IEEE 802.3bt Class 5 input power to enable PoE out.',
      'front',-.28,0),
    part('rj45','LAN 2 and 3','Two 1 GbE wired access ports',
      'Connect nearby wired room devices. Map their traffic with the supported remote LAN configuration.',
      'front',.34,0,{count:2}),
    part('rj45','Pass-through room jack','Passive RJ-45 feed-through',
      'This bottom-edge jack connects directly to the rear pass-through jack. It carries the service patched into the other end.',
      'front',-.77,0),
    part('rj45','Pass-through wall jack','Passive RJ-45 feed-through',
      'This rear jack is the other end of the passive feed-through pair. Use the designated jumper arrangement when routing the AP uplink through it.',
      'bottom',.35,.17),
    consolePort('right',0,-.26),
    radio('Internal omnidirectional · 2.4, 5, and 6 GHz',
      'Three 2×2 client radios serve nearby wireless users from the wall position.'),
    mount('Wall-plate bracket','Fit the supported wall mounting hardware and route the building cable through the recessed rear area.'),
  ]);

function wireless9174(name,external) {
  const signal = external
    ? part('antenna','External Wi-Fi antenna','DART-8 · one multi-contact connector',
      'Attach a supported Cisco DART-8 omnidirectional or directional antenna selected for the site plan. Match the antenna and mounting orientation to the intended bands and coverage.',
      'bottom',.55,-.33,{connector:'DART-8'})
    : radio('Internal omnidirectional · 2.4, 5, and 6 GHz',
      'Integrated antennas serve clients around the AP. In tri-band mode the 5 GHz and 6 GHz radios each provide four spatial streams.');
  return model('cw9174',name,external
    ? 'Use an external antenna where placement or a specific coverage pattern is important. The AP connects to a compatible antenna through its DART-8 connector.'
    : 'Serve a medium-density workspace using integrated omnidirectional antennas and a single 5 GbE wired backhaul.',
  dataSheets + 'wireless-9174-series-access-points-ds.html','ceiling',[8.9,8.9,1.95],[
    uplink('Up to 5 GbE','Connect to a compatible multigigabit switch. Use supported Class 5 PoE or local DC for full port capability.'),
    consolePort(),
    accessoryUsb(9),
    dcInput('54 V DC power jack','Connect the compatible Cisco external adapter when powering the AP locally.'),
    signal,
    ceilingMount,
  ]);
}

function gnss(side='bottom',x=.59,z=-.13,connector='MMCX') {
  return part('antenna','External GNSS antenna',connector + ' · positioning',
    'Connect the supported external positioning antenna where the integrated GNSS receiver needs a better view of the sky. This connection serves location services.',
    side,x,z,{connector});
}

function wireless9176(name,{directional=false,secured=false}={}) {
  const purpose = directional
    ? 'Focus indoor coverage in high-ceiling areas or large spaces. The directional antenna is built into the enclosure.'
    : secured
      ? 'Deploy omnidirectional enterprise Wi-Fi 7 with Cisco’s quantum-safe secure boot option. The ports and enclosure match the CW9176I.'
      : 'Deploy enterprise Wi-Fi 7 for indoor clients distributed around the access point. Provide a suitably powered multigigabit switch port.';
  return model('cw9176',name,purpose,sheet9176,directional ? 'panel' : 'ceiling',[9.5,9.5,2],[
    uplink('Up to 10 GbE','Connect a multigigabit PoE uplink. Cisco documents 802.3bt Class 5 for full radio and USB capability.'),
    consolePort(),
    accessoryUsb(9),
    gnss(),
    directional
      ? radio('Internal directional · three 4×4 radios',
        'Aim the client-facing panel toward the service area. Cisco documents a nominal 70° × 70° beam width for 5 GHz and 6 GHz.')
      : radio('Internal omnidirectional · three 4×4 radios',
        'Provide coverage around the mounting point. Radio profiles can use 2.4, 5, and 6 GHz or two 5 GHz radios and one 6 GHz radio.'),
    directional
      ? mount('Directional mounting hardware','Use the documented bracket and aim based on height and the planned coverage footprint.')
      : ceilingMount,
  ]);
}

function wireless9177(name,pattern) {
  const external = pattern==='external';
  const directional = pattern==='directional';
  const antenna = external ? [
    part('antenna','External antenna ports A–D','Four N-type connectors · 2.4 and 5 GHz',
      'Connect the assigned low-band and 5 GHz antenna paths to the matching lettered ports. The selected radio mode determines the usable band split.',
      'rear',0,0,{count:4,connector:'N-type'}),
    part('antenna','External antenna ports E–H','Four N-type connectors · 6 GHz or upper 5 GHz',
      'Connect the remaining ports on a supported antenna system. These use 6 GHz in tri-band operation or the upper 5 GHz band in the dual-5 GHz mode.',
      'front',.46,0,{count:4,connector:'N-type'}),
  ] : [
    radio('Internal ' + pattern + ' · three 4×4 radios',directional
      ? 'Aim the radio cover toward the outdoor service area. The integrated antennas focus coverage in that direction.'
      : 'Position the AP for broad coverage around the mounting point. Use the supported horizontal bracket or orientation for this antenna pattern.'),
  ];
  const purpose = external
    ? 'Design outdoor coverage with a supported external antenna system. The weatherized enclosure exposes eight lettered RF connectors.'
    : directional
      ? 'Focus outdoor Wi-Fi coverage on an area such as bleachers, a courtyard, or the edge of a campus.'
      : 'Provide broad outdoor Wi-Fi coverage for open campus or venue spaces without a separate client antenna.';
  return model('cw9177',name,purpose,sheet9177,'outdoor',[13.8,10.6,3],[
    uplink('Up to 10 GbE','Carry network data and supported PoE from a multigigabit switch. The copper and SFP interfaces cannot both carry data at the same time.',
      'front',external ? -.52 : -.25,0),
    part('sfp','Pluggable uplink','1 or 10 GbE · SFP/SFP+',
      'Use a supported optical or copper transceiver with the outdoor gland. Supply power separately with external DC or through PoE on the Ethernet port.',
      'front',external ? -.79 : -.57,0),
    ...antenna,
    gnss(external ? 'rear' : 'front',external ? .67 : .13,0,'RP-SMA'),
    consolePort(external ? 'right' : 'front',external ? 0 : .43,external ? -.43 : 0),
    dcInput('External DC power connection','Use the compatible outdoor DC power adapter when supplying power separately from the data link.',
      external ? 'right' : 'front',external ? 0 : .74,external ? .09 : 0),
    mount('Outdoor bracket and grounding point',
      'Choose the supported outdoor mounting orientation, and use the model’s documented grounding point and cable seals.'),
  ]);
}

const wireless9178 = model('cw9178','CW9178I',
  'Handle high-density indoor Wi-Fi with four client radios and two multigigabit connections. Plan radio mode, switch capacity, and PoE together.',
  dataSheets + 'wireless-9178-series-access-points-ds.html','ceiling',[9.9,9.9,2],[
    part('rj45','Ethernet port 0','Up to 10 GbE · RJ-45 with PoE',
      'Use this main port for a single data and PoE connection. The AP can also use two switch connections for supported link or power redundancy.',
      'bottom',-.60,.28),
    part('rj45','Ethernet port 1','Up to 10 GbE · RJ-45 with PoE',
      'Use both ports for a supported link aggregation or redundant-power design. The available link speeds and USB power depend on the PoE class.',
      'bottom',-.23,.28),
    consolePort('bottom',.18,.28),
    accessoryUsb(9),
    gnss(),
    radio('Internal omnidirectional · up to four 4×4 radios',
      'The four-radio profile can serve clients on 2.4 GHz, two parts of the 5 GHz band, and 6 GHz. Use Class 6 PoE for the full radio, port, and USB capabilities.'),
    ceilingMount,
  ]);

const wireless9179 = model('cw9179','CW9179F',
  'Aim configurable directional coverage at a large public venue such as an arena, airport, or stadium. An outdoor environment pack supports appropriately planned exterior installations.',
  installGuides + 'cw9179f/b-hig-cw9179f/hardware-features.html','panel',[18.7,13,2.9],[
    part('rj45','Ethernet port 0','Up to 10 GbE · RJ-45 with PoE',
      'Use port 0 for a single uplink outside a link aggregation deployment. Cisco documents it as the active port in non-LAG mode.',
      'bottom',-.62,.25),
    part('rj45','Ethernet port 1','Up to 10 GbE · RJ-45 with PoE',
      'Use the second port as supported by the link or power redundancy design. It is on standby for data in non-LAG mode.',
      'bottom',-.27,.25),
    consolePort('bottom',.09,.25),
    gnss('bottom',.49,.23),
    radio('Internal directional · configurable beam patterns',
      'Shape the main coverage beam with the documented radio modes. Front-and-back mode can route selected radio bands to an external antenna.'),
    part('antenna','Rear antenna ports A–D','Four N-type connectors',
      'The ports add rear coverage in the supported front-and-back mode. This mode redirects the 2.4 GHz and lower 5 GHz client radios to the external antenna path.',
      'rear',0,0,{count:4,connector:'N-type'}),
    mount('Replaceable environment pack',
      'The AP ships with an indoor environment pack. Use the specified outdoor pack and cable seals for exterior deployment.'),
  ]);

export const wifi7Models = [
  wireless9171,
  wireless9172I,
  wireless9172H,
  wireless9174('CW9174I',false),
  wireless9174('CW9174E',true),
  wireless9176('CW9176I'),
  wireless9176('CW9176D1',{directional:true}),
  wireless9176('CW9176ISEC',{secured:true}),
  wireless9177('CW9177I','omnidirectional'),
  wireless9177('CW9177D','directional'),
  wireless9177('CW9177E','external'),
  wireless9178,
  wireless9179,
];
