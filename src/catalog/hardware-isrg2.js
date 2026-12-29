const guide1900 = 'https://www.cisco.com/c/en/us/td/docs/routers/access/1900/hardware/installation/guide/1900_HIG/19over.html';
const guide2900 = 'https://www.cisco.com/c/en/us/td/docs/routers/access/2900/hardware/installation/guide/Hardware_Installation_Guide/Overview.html';
const guideSwitchCards = 'https://www.cisco.com/c/en/us/td/docs/routers/access/interfaces/ic/hardware/installation/guide/oview_ic.pdf#page=13';
const guideSwitchModules = 'https://www.cisco.com/c/en/us/td/docs/routers/access/interfaces/nm/hardware/installation/guide/eesm_hw.html';
const guideSerial = 'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/high-speed-wan-interface-cards/datasheet_c78-491363.html';

const branchPath = ['Branch LAN or provider circuit','Onboard routed port or installed WAN card','Cisco IOS routing and services','Remote network'];
const switchedPath = ['Phone, AP, or access endpoint','EtherSwitch module port and VLAN','Router gateway or local switch forwarding','Branch service'];
const modularPath = ['Branch circuit','Installed interface card','ISR G2 expansion connector','Cisco IOS route or service'];

function part(name,medium,description,connector,role,x,y,span,details={}) {
  return {
    guide:[name,medium,description],
    bank:{connector,role,x,y,span,side:'rear',count:1,markerScale:.52,...details},
  };
}

function exhibit(parentId,id,name,purpose,source,dimensions,parts,path=branchPath) {
  return {
    parentId,layout:'router',product:{id,name,purpose,source},path,
    interfaces:parts.map(({guide})=>guide),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function copper(index,x,y) {
  return part('GE 0/'+index+' · Copper','RJ-45 · 10/100/1000BASE-T',
    'Trace this onboard routed interface to its LAN or carrier peer. Check addressing and interface state independently of any VLAN on an EtherSwitch module.',
    'RJ-45','data',x,y,.064);
}

function combo(index,x,y) {
  return part('GE 0/'+index+' · Combo','RJ-45 or SFP · One routed interface',
    'The copper jack and SFP cage share one logical Gigabit Ethernet interface. Check the selected medium before moving a cable or treating the other connector as a spare port.',
    'RJ-45','data',x,y,.110,{count:2,connectors:['RJ-45','SFP']});
}

function localAccess(consoleX,auxX,usbX,y,usbCount=2) {
  return [
    part('CONSOLE','RJ-45 serial or USB Mini-B',
      'Connect a terminal to the router for local operations. The RJ-45 console carries serial signals, so identify the label before patching.',
      'RJ-45','console',consoleX,y,.114,{count:2,connectors:['RJ-45','Mini-USB']}),
    part('AUX','RJ-45 asynchronous serial',
      'Use the AUX port only for the deployment’s configured auxiliary serial service. The adjacent console and the Ethernet interfaces have different roles.',
      'RJ-45','console',auxX,y,.058),
    part('USB host',usbCount+' × USB Type-A',
      'Use supported removable storage, for example to carry an IOS image. The Type-A host jack is separate from the Mini-B serial console.',
      'USB-A','storage',usbX,y,.059,{count:usbCount,rows:usbCount}),
  ];
}

function flash(x,y) {
  return part('CompactFlash 0 and 1','Two Advanced Capability CompactFlash slots',
    'Identify the flash device that holds the boot image using the console. Check flash activity and follow the approved maintenance procedure for removal.',
    'CompactFlash','storage',x,y,.19,{count:2});
}

function ehwic(count,x,y,span,detail) {
  return part(count === 1 ? 'EHWIC 1' : 'EHWIC bays',count+' × Enhanced High-Speed WAN Interface Card position'+(count===1 ? '' : 's'),
    detail+' Match the installed card to the slot number in IOS interface names. Use an approved power-down procedure before changing an EHWIC.',
    'EHWIC','expansion',x,y,span,{count,moduleHeight:.42});
}

function serviceBay(name,x,y,span,detail) {
  return part(name,'Service module position',detail+' Confirm the chassis, slot width, and IOS support for the installed module.',
    'Service module','expansion',x,y,span,{moduleHeight:.64});
}

function acInput(side,x,y,detail) {
  return part('AC power input','AC inlet and power switch',detail,'AC inlet','power',x,y,.113,{side,moduleHeight:.40});
}

function status(x,count=3) {
  return part('Chassis status','Front status LEDs',
    'Read system and activity indications on the bezel. Verify module power and the selected network link separately.',
    'LED','indicator',x,0,.086,{count,side:'front'});
}

const compactDimensions = {rackUnits:1,widthInches:13.5,depthInches:11.5,heightInches:1.75};
const tallCompactDimensions = {rackUnits:2,widthInches:13.5,depthInches:11.5,heightInches:3.5};
const rackDimensions = {rackUnits:2,widthInches:17.25,depthInches:18.5,heightInches:3.5};
const headendDimensions = {rackUnits:3,widthInches:17.25,depthInches:18.75,heightInches:5.25};

function compactPorts(serialInstalled) {
  const cards = serialInstalled ? [
    ehwic(1,.35,.54,.18,'The left-hand position accepts a compatible optional card.'),
    part('Serial 0/0/0 · Factory HWIC-1T','Smart Serial · Synchronous WAN',
      'The permanently fitted right-hand card serves a serial circuit through the appropriate transition cable. Verify both circuit framing and IP reachability after installation.',
      'Smart Serial','data',.72,.54,.080),
  ] : [ehwic(2,.52,.54,.40,'Left EHWIC 1 and right EHWIC 0 can accept two single-wide cards or a supported double-wide card.')];
  return [copper(0,.01,-.45),copper(1,.17,-.45),...cards,
    ...localAccess(-.42,-.18,.34,-.45,1),
    acInput('rear',-.85,0,'Supply chassis power at the main inlet. The external PoE power connection is separate.'),
    part('External PoE supply','Optional external PoE input',
      'A supported external PoE supply powers eligible endpoints through an installed PoE switch card. Confirm the supply before diagnosing a nonpowered endpoint.',
      'DC','power',-.65,0,.085),status(.68),
  ];
}

function tallCompactPorts(wireless) {
  const wirelessPanel = wireless ? [part('WLAN antenna connectors','3 × RP-TNC · Integrated Wi-Fi',
    'Connect the approved antennas for the integrated WLAN. Trace client association to the local AP separately from the router’s Ethernet WAN circuit.',
    'RP-TNC','antenna',0,0,.57,{count:3,side:'front',antennaSpread:.68})] : [];
  return [copper(0,.53,-.47),copper(1,-.53,-.47),
    ehwic(1,.60,.55,.21,'EHWIC 0 is a single-wide position.'),
    part('EHWIC 1 · Double-wide position','EHWIC · Compatible single- or double-wide cards',
      'A supported single-wide card fits into the left half of this position. Confirm the module geometry before reserving both card positions.',
      'EHWIC','expansion',-.37,.55,.42,{moduleHeight:.42}),
    ...localAccess(-.25,-.02,-.72,-.47),flash(.21,.18),
    acInput('rear',.86,0,'Use the documented chassis supply. A compatible PoE supply is required to power endpoints through a PoE-equipped switch card.'),
    status(.76,wireless ? 5 : 3),...wirelessPanel,
  ];
}

const fourEhwic = ehwic(4,.16,.56,.76,'EHWIC 0 is at the right. Supported double-wide cards use slot pair 0/1 or 2/3.');
const ac2900 = acInput('front',.75,0,'Match the installed supply to the site feed. Optional PoE service requires the proper power configuration as well as a PoE module.');
const rps = part('RPS adapter position','Optional external redundant power adapter',
  'Check whether the adapter and compatible external redundancy equipment are installed. A blank panel provides no secondary power path.',
  'RPS adapter','power',-.7,0,.18,{side:'front',moduleHeight:.50});

function taller2900Ports(secondServiceBay) {
  const service = secondServiceBay ? [
    serviceBay('SM slot 2',-.49,-.48,.24,'The left-hand service module position of the 2951 sits next to SM 1.'),
    serviceBay('SM slot 1',-.19,-.48,.24,'The 2951 also supports approved double-wide modules across both positions.'),
  ] : [serviceBay('SM slot 1',-.49,-.48,.24,'Use the left-hand position for a single-wide module or prepare the adjacent space for a supported double-wide module.')];
  return [copper(0,.49,-.48),copper(1,.65,-.48),combo(2,.78,.03),fourEhwic,...service,
    ...localAccess(-.44,-.68,.28,.06),flash(.12,-.52),ac2900,rps,status(-.24,5),
  ];
}

function headendPorts(spe,expanded) {
  const enhanced = spe===200 || spe===250;
  const media = enhanced
    ? [copper(0,.21,-.45),copper(1,.21,.02),copper(2,.40,-.45),copper(3,.40,.02),
      part('SFP 1 and SFP 2','Two SFP cages · Alternate Gigabit Ethernet media',
        'These cages provide an optical option for the adjacent dual-media Gigabit Ethernet interfaces. Check the chassis labels and the configured medium before repatching a circuit.',
        'SFP','data',.52,-.21,.058,{count:2,rows:2})]
    : [copper(0,.18,-.45),combo(1,.37,-.45),combo(2,.37,.02)];
  const service = expanded ? [
    serviceBay('SM slot 4',-.71,.27,.24,'This top-left slot can pair with the adjacent top slot for a supported double-wide module.'),
    serviceBay('SM slot 3',-.40,.27,.24,'This top-right slot accepts a supported single-wide module when the pair is separate.'),
    serviceBay('SM slot 2',-.71,-.32,.24,'This lower-left slot is one of four service positions.'),
    serviceBay('SM slot 1',-.40,-.32,.24,'This lower-right slot is one of four service positions.'),
  ] : [
    serviceBay('SM slot 2',-.56,.27,.24,'The upper service row accepts supported single-wide or double-wide arrangements.'),
    serviceBay('SM slot 1',-.56,-.32,.24,'The lower row has a single service position. The neighboring panel is fixed.'),
  ];
  const cards = enhanced ? ehwic(3,.31,.64,.46,'The SPE 200 or 250 retains three positions, numbered 2, 1, and 0. The supported double-wide pair is 0/1.')
    : ehwic(4,.29,.64,.58,'The SPE 100 or 150 provides positions 3, 2, 1, and 0. Supported double-wide cards use slot pair 0/1 or 2/3.');
  return [...media,cards,...service,...localAccess(.69,.87,.63,-.45),flash(.75,.21),
    part('SPE '+spe+' assembly','Removable Services Performance Engine',
      'This assembly carries the onboard routing interfaces and internal processor and memory resources. Identify the fitted SPE during hardware recovery and follow the maintenance procedure for access.',
      'SPE latch','expansion',.91,.68,.072,{moduleHeight:.28}),
    acInput('front',-.69,0,'Supply bay PS2 accepts the compatible option. Check the power mode and resilience of the installation.'),
    acInput('front',.69,0,'Supply bay PS1 accepts the compatible option. Verify each installed feed before a power maintenance window.'),
    status(0,6),
  ];
}

function card(id,purpose,source,dimensions,ports,path=modularPath) {
  return exhibit('isrg2-modules',id.toLowerCase(),'Cisco '+id,purpose,source,dimensions,ports,path);
}

const singleCard = {widthInches:3.1,heightInches:.8,depthInches:4.8,mounting:'Single-wide EHWIC'};
const doubleCard = {widthInches:6.2,heightInches:.8,depthInches:4.8,mounting:'Double-wide EHWIC'};

function etherSwitchCard(id,count,poe) {
  const connections = count+' Gigabit Ethernet access ports';
  const power = poe ? ' The PoE variant powers compatible endpoints when the router has the supported power option.' : '';
  return card(id,'Add '+connections.toLowerCase()+' to a branch ISR G2.'+power,
    guideSwitchCards,count===4 ? singleCard : doubleCard,[
      part(connections,count+' × RJ-45 · 10/100/1000BASE-T'+(poe ? ' with 802.3af PoE' : ''),
        'Use the module’s Layer 2 access or trunk configuration. The VLAN interface on the router provides the Layer 3 gateway when needed.'+power,
        'RJ-45','data',.04,0,.91,{count,side:'front',markerScale:.30}),
    ],switchedPath);
}

function serialCard(id,count) {
  return card(id,'Add '+count+' synchronous serial WAN '+(count===1 ? 'circuit' : 'circuits')+' on a supported ISR G2 interface-card slot.',
    guideSerial,{widthInches:3.1,heightInches:.8,depthInches:5.6,mounting:'Single-wide HWIC'},[
      part('Serial port'+(count===1 ? '' : 's'),count+' × Smart Serial',
        'Use the appropriate interface cable and check the end role and clocking against the circuit design. Verify encapsulation and link state before testing an application.',
        'Smart Serial','data',0,0,.63,{count,side:'front',markerScale:.30}),
    ]);
}

function switchServiceModule(id,gigabit) {
  const purpose = gigabit ? 'Add sixteen Gigabit Ethernet ports with PoE and a dedicated Layer 2 and Layer 3 switch module.'
    : 'Add fifteen Fast Ethernet ports and one Gigabit Ethernet port on a PoE-capable Layer 2 and Layer 3 switch module.';
  const access = part('Access Ethernet bank',(gigabit ? '16 × 10/100/1000' : '15 × 10/100')+' · RJ-45',
    'Use the service module’s IOS session for its local switchport and VLAN configuration. Check that the host router supplies sufficient PoE for the connected endpoints.',
    'RJ-45','data',gigabit ? 0 : -.07,0,gigabit ? .86 : .75,{count:gigabit ? 16 : 15,rows:2,side:'front',markerScale:.34});
  const ports = gigabit ? [access] : [access,
    part('Gigabit Ethernet','1 × RJ-45 · 10/100/1000BASE-T','Trace a switch uplink through the higher-speed jack when it is assigned by the branch design.',
      'RJ-45','data',.81,0,.09,{side:'front',markerScale:.34}),
  ];
  return card(id,purpose,guideSwitchModules,{widthInches:8.11,heightInches:1.57,depthInches:8.15,mounting:'Single-wide service module'},ports,switchedPath);
}

export const isrG2HardwareModels = [
  exhibit('isr1900','cisco1905-k9','Cisco 1905','Connect an installed small branch using the factory-fitted serial WAN card and two routed Gigabit Ethernet links. Inspect the remaining expansion bay before planning a change.',
    'https://www.cisco.com/c/en/us/products/routers/1905-serial-integrated-services-router-isr/data_sheet_c78-598372.html',compactDimensions,compactPorts(true)),
  exhibit('isr1900','cisco1921-k9','Cisco 1921','Provide compact branch routing with two onboard copper links and two card positions for approved branch service options.',
    guide1900,compactDimensions,compactPorts(false)),
  exhibit('isr1900','cisco1941-k9','Cisco 1941','Connect a small office to routed Ethernet or a circuit on a supported interface card. Compare its differently sized slot positions and removable flash storage.',
    guide1900,tallCompactDimensions,tallCompactPorts(false)),
  exhibit('isr1900','cisco1941w-a-k9','Cisco 1941W · FCC variant','Combine installed branch routing with local WLAN access. Identify the antenna connectors and distinguish the WLAN role from the WAN ports.',
    'https://www.cisco.com/c/en/us/products/collateral/routers/1900-series-integrated-services-routers-isr/data_sheet_c78_556319.html',tallCompactDimensions,tallCompactPorts(true),
    ['Wireless client','Integrated 1941W access point','Branch router or local LAN','WAN circuit or local service']),

  exhibit('isr2900','cisco2901-k9','Cisco 2901','Rack a 1 RU ISR G2 with two routed copper ports and four EHWIC positions. Map expansion and the router’s local recovery interfaces before a branch change.',
    guide2900,{rackUnits:1,widthInches:17.25,depthInches:17.3,heightInches:1.75},[
      copper(0,.67,-.43),copper(1,.82,-.43),fourEhwic,...localAccess(-.20,-.42,.47,-.43),flash(-.66,-.43),ac2900,status(-.59),
    ]),
  exhibit('isr2900','cisco2911-k9','Cisco 2911','Route branch and provider traffic through three onboard copper interfaces. Inspect the four EHWIC positions and the separate single-wide service module bay.',
    guide2900,{...rackDimensions,depthInches:12},[
      copper(0,.50,-.48),copper(1,.66,-.48),copper(2,.82,-.48),fourEhwic,
      serviceBay('SM slot 1',-.50,-.45,.26,'Fit a compatible single-wide service module, such as an approved Enhanced EtherSwitch module.'),
      ...localAccess(-.34,-.60,.26,.05),flash(.06,-.44),ac2900,rps,status(-.24,5),
    ]),
  exhibit('isr2900','cisco2921-k9','Cisco 2921','Use three routed interfaces, including a dual-media uplink, and one single-wide service module position for branch expansion.',
    guide2900,rackDimensions,taller2900Ports(false)),
  exhibit('isr2900','cisco2951-k9','Cisco 2951','Add two service module positions to the three-port branch router layout. Confirm the width and role of the installed modules before planning a change.',
    guide2900,rackDimensions,taller2900Ports(true)),

  exhibit('isr3900','cisco3925-k9','Cisco 3925','Use the SPE 100 interfaces and two service positions on this modular branch or WAN aggregation router. Compare the optical and copper connectors on each combo port.',
    guide2900,headendDimensions,headendPorts(100,false)),
  exhibit('isr3900','cisco3925e-k9','Cisco 3925E','Inspect the four routed interfaces on SPE 200, three EHWIC positions, and two service slots. Check which slot number is visible before moving a module from an earlier platform.',
    guide2900,headendDimensions,headendPorts(200,false)),
  exhibit('isr3900','cisco3945-k9','Cisco 3945','Aggregate branch services through SPE 150 and four service module positions. Inspect the separately powered chassis and the shared copper and fiber interfaces.',
    guide2900,headendDimensions,headendPorts(150,true)),
  exhibit('isr3900','cisco3945e-k9','Cisco 3945E','Use the SPE 250 layout with four onboard routed interfaces, three EHWIC positions, and four service module positions.',
    guide2900,headendDimensions,headendPorts(250,true)),

  etherSwitchCard('EHWIC-4ESG',4,false),
  etherSwitchCard('EHWIC-4ESG-P',4,true),
  etherSwitchCard('EHWIC-D-8ESG',8,false),
  etherSwitchCard('EHWIC-D-8ESG-P',8,true),
  card('EHWIC-1GE-SFP-CU','Add one routed Gigabit Ethernet interface with fiber and copper attachment choices.',
    'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/high-speed-wan-interface-cards/data_sheet_c78-660124.html',singleCard,[
      part('Routed Gigabit Ethernet','SFP or RJ-45 · Dual-purpose 1 GbE',
        'Choose the supported optical or copper medium and configure the IP address on the routed interface. Only one connector is active at a time.',
        'RJ-45','data',0,0,.70,{count:2,connectors:['SFP','RJ-45'],side:'front',markerScale:.30}),
    ]),
  serialCard('HWIC-1T',1),
  serialCard('HWIC-2T',2),
  switchServiceModule('SM-ES3-16-P',false),
  switchServiceModule('SM-ES3G-16-P',true),
];
