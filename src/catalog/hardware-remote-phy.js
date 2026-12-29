const rpd120Sheet = 'https://www.cisco.com/c/en/us/products/collateral/video/cbr-series-converged-broadband-routers/datasheet-c78-738696.html';
const rpd220Sheet = 'https://www.cisco.com/c/en/us/products/collateral/video/gs7000-node/datasheet-c78-741958.html';
const rpdCompatibility = 'https://www.cisco.com/c/en/us/td/docs/cable/remote-phy-devices/configuration/guide/b_rpd_full_book_10_x/bring_up_rpd.html';
const iNodeSheet = 'https://www.cisco.com/c/en/us/products/collateral/video/gs7000-node/datasheet-c78-740828.html';
const compactGuide = 'https://www.cisco.com/c/en/us/td/docs/cable/remote-phy-devices/installation/guide/b_cbr_rphy_shelf_hardware_install_guide/overview.html';
const shelf7200Guide = 'https://www.cisco.com/c/en/us/td/docs/cable/remote-phy-devices/installation/guide/b_ha_rphy_shelf_hig/m_ha_overview.html';

const shelvesParent = 'support-video-remote-phy-devices';
const legacy = 'Cisco ended sales in November 2022 and lists November 30, 2027 as the last hardware support date.';
const compactLifecycle = 'Cisco ended sales in April 2025 and lists April 30, 2030 as the last hardware support date.';

function part(label,detail,note,connector,geometry) {
  return {
    entry:[label,detail,note],
    bank:{connector,role:'data',side:'front',count:1,...geometry},
  };
}

function model(parentId,id,name,purpose,source,dimensions,parts) {
  return {
    parentId,
    product:{id,name,purpose,source},
    interfaces:parts.map(({entry})=>entry),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

const nodeModuleSize = {widthInches:10,heightInches:3,depthInches:5.75};
const opticalNote = 'Fit supported optics and carry DOCSIS traffic and timing between the RPD and CCAP core over the Ethernet Converged Interconnect Network (CIN).';
const rfDown = 'The RPD generates downstream RF and sends it to the node’s Optical Interface Board (OIB) and amplifier for coax distribution.';
const rfUp = 'The RPD receives the return RF from the node’s coax plant and sends it toward the core over the Ethernet backhaul.';

const nodeOptics = part('Digital Ethernet backhaul','2 × 10 GbE SFP+ cages',opticalNote,
  'SFP+',{count:2,x:.51,span:.22});

const moduleConsole = part('Local service console','1 × CONSOLE serial service interface',
  'Use the internal module service interface while diagnosing the device.',
  'Serial console',{role:'console',x:.12,span:.09});

function rpd120(id,pid,intelligent,powerKey) {
  const location = intelligent ? 'GS7000 Intelligent Node' : 'GS7000 Super High Output node';
  const purpose = 'Convert Ethernet and DOCSIS signals inside the Cisco ' + location + '. ' +
    (powerKey ? 'This PowerKEY PID supports SCTE 55-2 out-of-band signaling. ' : '') + legacy;
  return model('remote-phy',id,'Smart PHY 120 · ' + pid,purpose,
    powerKey ? rpdCompatibility : (intelligent ? iNodeSheet : rpd120Sheet),nodeModuleSize,[
      nodeOptics,
      part('Downstream RF','1 × internal downstream RF output · F',
        rfDown,'Coax F',{role:'rf',side:'top',x:-.66,y:.48,span:.12}),
      part('Upstream RF','2 × internal upstream RF inputs · F',
        rfUp + ' Choose the node’s combined or segmented return mode to match the plant.',
        'Coax F',{role:'rf',side:'top',count:2,x:-.32,y:.48,span:.24}),
      moduleConsole,
      part('Node board interface','50-pin board-to-board connection to the Optical Interface Board',
        intelligent ? 'The node board connects the RPD to the host electronics. The intelligent variant adds control and diagnostics for the node RF section.'
          : 'Seat the module on the compatible node board to connect it to the host electronics.',
        'Board connector',{role:'expansion',side:'bottom',x:.02,y:.18,span:.53,moduleHeight:.23}),
    ]);
}

const rpd220 = model('remote-phy','rpd-2x2','Remote PHY 220 · RPD-2X2=',
  'Convert between digital Ethernet and two downstream and two upstream RF paths in a Cisco GS7000 2×2-compatible node. Cisco lists the GS7000 family as end of sale.',
  rpd220Sheet,nodeModuleSize,[
    nodeOptics,
    part('Downstream RF','2 × internal downstream RF outputs · AFI-HD',
      rfDown + ' The two paths allow separate downstream service groups.',
      'Coax AFI-HD',{role:'rf',side:'top',count:2,x:-.56,y:.48,span:.26}),
    part('Upstream RF','2 × internal upstream RF inputs · AFI-HD',
      rfUp,'Coax AFI-HD',{role:'rf',side:'top',count:2,x:.27,y:.48,span:.26}),
    part('Node module connection','Internal GS7000 node board interface',
      'Fit the device in the supported GS7000 2×2-segmentable node. The host supplies power and routes RF to its outdoor coax connectors.',
      'Board connector',{role:'expansion',side:'bottom',x:.02,y:.18,span:.53,moduleHeight:.23}),
  ]);

function fiberEntry(side,label) {
  return part(label,'Threaded fiber cable entry',
    'Bring the optical cable into the fiber tray. With an iRPD installed the internal fibers reach its Ethernet SFP+ transceivers.',
    'Fiber entry',{side,x:-.21,y:.68,span:.085});
}

function nodeCoax(side,port,x) {
  return part('Coax port ' + port,'RF and plant AC · housing base port',
    'With the launch amplifier fitted, this port delivers forward RF to the coax plant and receives the upstream return. The power routing can also use this port.',
    'Coax hardline',{role:'rf',side,x,y:-.15,span:.09});
}

function nodePower(side,port) {
  return part('Power-only port ' + port,'Plant AC · housing base port',
    'Use this connection for line power with the compatible installed supply and power routing.',
    'Coax power entry',{role:'power',side,x:.61,y:-.15,span:.09});
}

const iNodeHousing = model('support-video-gs7000-node','gs7ki-hsg-1-2g','GS7000 iNode Housing · GS7KI-HSG-1.2G=',
  'Route fiber and coax through the outdoor GS7000 Intelligent Node enclosure. The housing is supplied with the Optical Interface Board and fiber tray. A working node also needs its iRPD, launch amplifier, and power supply. ' + legacy,
  iNodeSheet,{widthInches:21.3,heightInches:11.6,depthInches:11.1},[
    fiberEntry('left','Main fiber entry'),
    fiberEntry('right','Alternate fiber entry'),
    nodeCoax('left',1,-.63),
    nodeCoax('left',2,.02),
    nodeCoax('right',4,-.63),
    nodeCoax('right',5,.02),
    nodePower('left',3),
    nodePower('right',6),
  ]);

function compactShelf(groups,dc) {
  const larger = groups===6;
  const modelNumber = larger ? '600' : '300';
  const type = dc ? 'DC' : 'AC';
  const ports = larger ? '6X12' : '3X6';
  const pid = 'RPHYSHLF_' + ports + type;
  const cluster = larger ? .14 : .13;
  return model(shelvesParent,pid.toLowerCase().replace('_','-'),'Smart PHY ' + modelNumber + ' · ' + pid + '=',
    'Place ' + groups + ' DOCSIS service groups in a compact hub shelf with two ' + type + ' power supplies. The front carries digital Ethernet and the rear connects RF to the distribution plant. ' + compactLifecycle,
    compactGuide,{rackUnits:1,widthInches:17.45,heightInches:1.75,depthInches:23.6},[
      part('Digital Ethernet backhaul',2*groups + ' × 10 GbE SFP+ cages · two per service group',
        opticalNote,'SFP+',{count:2*groups,x:-.28,y:.65,span:larger ? .58 : .40}),
      part('Management Ethernet',groups + ' × RJ-45 ETH jacks',
        'Attach the module management port to the management network. The SFP+ pairs carry the DOCSIS transport.',
        'RJ-45',{role:'management',count:groups,x:-.28,y:-.10,span:larger ? .58 : .40}),
      part('Module consoles',groups + ' × RJ-45 RS-232 CON jacks',
        'Use the console belonging to the service group being diagnosed.',
        'RJ-45',{role:'console',count:groups,x:-.28,y:-.85,span:larger ? .58 : .40}),
      part('Front ' + type + ' power','2 × removable ' + (dc ? 'DC supplies · two-wire inputs' : 'AC supplies · IEC C16 inputs'),
        'This factory configuration has two hot-swappable supplies. Connect them to separate feeds for redundancy.',
        dc ? 'Terminal block' : 'IEC C16',{role:'power',count:2,x:.65,span:.28}),
      part('Downstream RF cluster',groups + ' × downstream RF paths · UCH.8 cluster',
        'Use the red multi-coax harness to deliver the assigned downstream signals to the HFC distribution equipment.',
        'UCH.8',{role:'rf',side:'rear',x:-.73,span:cluster}),
      part('Upstream RF ' + (larger ? 'cluster 1' : 'cluster'),
        larger ? 'US0–US7 positions · UCH.8 cluster' : '6 × upstream RF paths · UCH.8 cluster',
        'Use the blue multi-coax harness to carry upstream RF from the plant.',
        'UCH.8',{role:'rf',side:'rear',x:-.50,span:cluster}),
      ...(larger ? [
        part('Upstream RF cluster 2','US8–US15 positions · UCH.8 cluster',
          'The two blue harnesses serve 12 upstream paths across the 6×12 shelf. Use the active path assignments for the installation.',
          'UCH.8',{role:'rf',side:'rear',x:-.27,span:cluster}),
      ] : []),
      part('Rear cooling','5 × front-to-back cooling fans',
        'Keep this airflow path clear. Fan modules can be replaced individually.',
        'Fan module',{role:'expansion',side:'rear',count:5,x:.48,span:.44,moduleHeight:.72}),
    ]);
}

const shelf7200 = model(shelvesParent,'ha-rphy-chassis','Remote PHY Shelf 7200 · HA-RPHY-CHASSIS',
  'Inspect the 7 RU chassis of a modular headend shelf. A fully populated shelf serves 72 DOCSIS service groups through separate Ethernet and RF cards. ' + legacy,
  shelf7200Guide,{rackUnits:7,widthInches:17.45,heightInches:12.25,depthInches:28.83},[
    part('Working RPD slots 0–5','6 × front line-card bays',
      'Fit 6×12 Remote PHY line cards. Each card connects to the Ethernet CIN through its eight SFP+ cages and to the RF plant through the rear interface cards.',
      'RPD card',{role:'expansion',count:6,x:-.47,y:.48,span:.40,moduleHeight:.48}),
    part('Protection RPD slot 6','1 × front line-card bay',
      'The protection RPD can take over the paths of a failed working RPD without moving the coax harnesses.',
      'RPD card',{role:'expansion',x:0,y:.48,span:.07,moduleHeight:.48}),
    part('Working RPD slots 7–12','6 × front line-card bays',
      'These working cards add another six sets of downstream and upstream service groups.',
      'RPD card',{role:'expansion',count:6,x:.47,y:.48,span:.40,moduleHeight:.48}),
    part('Power shelf interface','Up to 4 removable supply positions · 2+2 redundancy',
      'Fit the AC or DC power shelf and its matching supplies at the front. The chassis uses a single supply type.',
      'Power supply bay',{role:'expansion',count:4,x:0,y:-.65,span:.82,moduleHeight:.28}),
    part('Plant interface card bays','6 × rear RF physical interface card bays',
      'The RF cards connect the RPD paths to the plant-side coax harnesses. Each can also switch over to the protection line card.',
      'RF interface card',{role:'expansion',side:'rear',count:6,x:0,y:.51,span:.90,moduleHeight:.48}),
    part('Fan tray positions','5 × rear fan module bays',
      'Fit the rear tray and fan modules for front-to-rear cooling.',
      'Fan module',{role:'expansion',side:'rear',count:5,x:0,y:-.62,span:.76,moduleHeight:.30}),
  ]);

export const remotePhyHardwareModels = [
  rpd120('rpd-1x2','RPD-1X2=',false,false),
  rpd120('rpd-1x2-pkey','RPD-1X2-PKEY=',false,true),
  rpd120('irpd-1x2','IRPD-1X2=',true,false),
  rpd120('irpd-1x2-pkey','IRPD-1X2-PKEY=',true,true),
  rpd220,
  iNodeHousing,
  compactShelf(3,false),
  compactShelf(3,true),
  compactShelf(6,false),
  compactShelf(6,true),
  shelf7200,
];
