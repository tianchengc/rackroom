const hardware = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus9000/hw/';
const guides = {
  9408:hardware+'9408-hig/nxos/b_n9408-nx-os-mode-switch-hardware-installation-guide/n9408-hardware-installation-guide_chapter_01.html',
  9504:hardware+'n9504_hig/guide/b_n9504_nxos_mode_hardware_install_guide/b_n9504_hardware_install_guide_chapter_01.html',
  9508:hardware+'n9508_hig/guide/b_n9508_nxos-mode_hardware_install_guide/b_n9508_hardware_install_guide_chapter_01010.html',
  9516:hardware+'n9516_hig/guide/b_n9516_hardware_installation_guide/b_n9516_hardware_installation_guide_chapter_01.html',
  9804:hardware+'9800/9804/nx-os/cisco-nexus-9804-nx-os-mode-switch-hardware-installation-guide/m-8000-modular-overview-ph2.html',
  9808:hardware+'9800/9808/nx-os/cisco-nexus-9808-nx-os-mode-switch-hardware-installation-guide/m-8000-modular-overview-ph2.html',
};

function feature(label, detail, note, connector, {role='expansion',side='front',x=0,count=1,...position}) {
  return {
    details:[label,detail,note],
    bank:{connector,role,side,x,count,...position},
  };
}

function chassis(parentId, model, purpose, dimensions, features) {
  return {
    parentId,
    product:{id:'n9k-c'+model,name:'Cisco Nexus '+model,purpose,source:guides[model]},
    interfaces:features.map(({details})=>details),
    panel:{faceplate:{...dimensions,banks:features.map(({bank})=>bank)}},
  };
}

const portSlots = 'Populate the bays with supported line cards. Patch network links into ports on the installed cards.';
const matchingSupervisors = 'The supervisor runs the control plane and carries console and management access. Use matching supported supervisors for active and standby redundancy.';
const fabricSlot = 'Select a fabric module type and count compatible with the installed line cards.';
const powerBudget = 'Size the installed power modules and feeds for the line cards, supervisors and fabric. Verify the remaining power budget after the loss of a supply or feed.';

function rearFabric(fanCount, center, height, detail) {
  const span = .91;
  const coverIndex = 1;
  const traySpan = span/fanCount;
  const pairCenter = (coverIndex-(fanCount-1)/2)*traySpan/.47;
  return [
    feature('Fan trays',fanCount+' rear fan trays',
      'Each tray cools the chassis and covers two fabric positions. The port side faces the cold aisle in the documented front-to-back airflow arrangement.',
      'Fan module',{side:'rear',count:fanCount,span,y:center,moduleHeight:height,covers:'fabric',coverIndex}),
    feature('Fabric module bays',(fanCount*2)+' rear slots · exposed pair behind fan tray 2',
      'The cutaway exposes the two bays behind the second fan tray from the left. '+detail,
      'Fabric module bay',{side:'rear',count:2,x:pairCenter,span:traySpan,y:center,moduleHeight:height,layer:'fabric'}),
  ];
}

function nexus9500(model, purpose, rackUnits, heightInches, depthInches, cards, supplies) {
  const cardPitch = .92/rackUnits;
  const cardCenter = (.40-cardPitch*(cards-1)/2)/.39;
  const supervisorCenter = (.40-cardPitch*cards)/.39;
  return chassis('nexus9500',model,purpose,{rackUnits,heightInches,widthInches:17.5,depthInches},[
    feature('Line-card bays','LC 1–'+cards+' · horizontal front slots',portSlots+' On Nexus 9500, the installed cards and fabric modules must be compatible.',
      'Line-card bay',{count:cards,rows:cards,span:.92,y:cardCenter,rowSpacing:cardPitch,moduleHeight:cardPitch*.88}),
    feature('Supervisor bays','SUP 1 and SUP 2 · below the line cards',matchingSupervisors,
      'Supervisor bay',{count:2,span:.92,y:supervisorCenter,moduleHeight:cardPitch*.84}),
    ...nexus9500Power(model,supplies,rackUnits),
    ...rearFabric(3,.23,.68,fabricSlot+' The exposed slots are FM 3 and FM 4.'),
    feature('System controller bays','SC 1 and SC 2 · rear · modules 29 and 30',
      'System controllers handle chassis-level coordination such as power and fan management. The supervisors host switch management and control.',
      'System controller bay',{side:'rear',count:2,span:.86,y:-.83,moduleHeight:.15}),
  ]);
}

function nexus9500Power(model, supplies, rackUnits) {
  if (model===9504) {
    const dimensions = {count:2,rows:2,span:.32,y:-.83,rowSpacing:.13,moduleHeight:.11};
    return [
      feature('Left power supply bays','PS 1 and PS 2 · stacked below SUP 1',
        'These bays use the first feed in a grid-redundant configuration. '+powerBudget,
        'Power supply bay',{...dimensions,x:-.67}),
      feature('Right power supply bays','PS 3 and PS 4 · stacked below SUP 2',
        'These bays use the second feed in a grid-redundant configuration. '+powerBudget,
        'Power supply bay',{...dimensions,x:.67}),
    ];
  }
  const moduleHeight = 2.9/rackUnits;
  return [
    feature('Power supply bays','PS 1–'+supplies+' · bottom front row',powerBudget,
      'Power supply bay',{count:supplies,span:.92,y:(-.46+moduleHeight/2)/.39,moduleHeight}),
  ];
}

function nexus9800(model, purpose, rackUnits, heightInches, depthInches, cards, trays) {
  const cardPitch = .57/cards;
  const trayPitch = .23/trays;
  return chassis('nexus9800',model,purpose,{rackUnits,heightInches,widthInches:17.45,depthInches},[
    feature('Line-card bays',cards+' horizontal front slots · below the supervisors',
      portSlots+' The Nexus 9800 is midplane-free: line cards mate directly to the rear fabric modules.',
      'Line-card bay',{count:cards,rows:cards,span:.92,y:-.37,rowSpacing:cardPitch,moduleHeight:cardPitch*.88}),
    feature('Supervisor bays','2 half-width bays · between power and line cards',
      matchingSupervisors+' Console, management and timing connectors depend on the fitted supervisor.',
      'Supervisor bay',{count:2,span:.92,y:.474,moduleHeight:.11}),
    feature('Power supply trays',trays+' front trays · '+trays*3+' AC/high-voltage or '+trays*4+' DC positions',
      'The front view shows three AC/high-voltage positions per tray. The compatible DC tray has four positions. Plan available capacity for the installed tray type and redundancy mode.',
      'Power module bay',{count:trays*3,rows:trays,span:.94,y:.92,rowSpacing:trayPitch,moduleHeight:trayPitch*.85}),
    ...rearFabric(4,-.32,.68,fabricSlot+' Data crosses the internal Clos fabric between line cards.'),
    feature('Power tray feed area',trays+' rear tray feed areas',
      'Power modules are serviced from the front. Feed connections are on the back of the power trays and depend on the installed tray and supply types.',
      'Power tray feed bay',{side:'rear',count:trays,rows:trays,span:.93,y:.92,rowSpacing:trayPitch,moduleHeight:trayPitch*.78}),
  ]);
}

function nexus9408() {
  return chassis('nexus9400',9408,
    'Build a compact modular data-center leaf or spine with eight line-card expansion bays and a single rear switch card.',
    {rackUnits:4,widthInches:17.30,depthInches:23.62,heightInches:6.97},[
      feature('Line-card expansion bays','8 vertical front LEM slots',
        portSlots+' The selected LEM determines port speed, media and density.',
        'Line-card expansion bay',{count:8,x:.13,span:.82,moduleHeight:.83}),
      feature('Supervisor module','N9K-C9408-SUP-A · single front slot',
        'The left-hand supervisor provides local console, management and timing. This view shows the supervisor installed.',
        'Supervisor module',{x:-.90,span:.13,moduleHeight:.83}),
      feature('Supervisor management','1 × RJ-45 and 1 × SFP',
        'Use either supported supervisor management interface to reach the switch on the operations network.',
        'RJ-45',{role:'management',count:2,connectors:['RJ-45','SFP'],x:-.90,y:.44,span:.12}),
      feature('Fixed SFP+ Ethernet','2 × 1/10 GbE · Eth10/1 and Eth10/2',
        'These two fixed Ethernet interfaces are separate from the ports on installed line-card expansion modules.',
        'SFP+',{role:'data',count:2,x:-.90,y:-.46,span:.12}),
      feature('Power supply bays','4 rear bays · 2+2 power grid redundancy',
        'The rear upper row holds the supported AC, DC, or high-voltage power supplies. Size the grid feeds for the installed hardware.',
        'Power supply bay',{side:'rear',count:4,span:.92,y:.87,moduleHeight:.23}),
      feature('Switch card','1 rear field-replaceable switch card',
        'This card hosts the internal forwarding ASICs and connects the LEMs. It slides out below the fan row.',
        'Switch card',{side:'rear',span:.94,y:-1.08,moduleHeight:.085}),
      feature('Fan modules','5 rear fans · 4+1 redundancy',
        'The fans sit between the power supplies and switch card. Air enters from the port side and exhausts at the rear.',
        'Fan module',{side:'rear',count:5,span:.92,y:-.15,moduleHeight:.55}),
    ]);
}

export const nexusChassisHardwareModels = [
  nexus9408(),
  nexus9500(9504,'Use a four-card chassis for a smaller data-center aggregation or spine deployment. Size the fabric and power for the cards you choose.',7,12.25,33.15,4,4),
  nexus9500(9508,'Mix compatible line cards in an eight-slot spine or aggregation chassis. Verify fabric capacity and redundant power before installing new cards.',13,22.70,31.76,8,8),
  nexus9500(9516,'Consolidate high-density data-center connectivity in a sixteen-slot chassis. Plan fabric compatibility, airflow and power capacity for the full configuration.',21,36.70,31.76,16,10),
  nexus9800(9804,'Build a compact high-speed spine using four line cards and eight fabric positions. Separate the front supervisor and power areas from rear fabric access.',10,17.5,33,4,2),
  nexus9800(9808,'Build a high-density spine or super-spine with eight line-card bays, dual supervisors, and up to eight fabric modules.',16,28,33.73,8,3),
];
