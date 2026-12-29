const installation = 'https://www.cisco.com/c/en/us/td/docs/iosxr/cisco8000/hardware/hig-modular/b-8800-hardware-installation-guide-modular/unpack_and_install_the_chassis.html';

function bay(label, detail, note, connector, position) {
  return {
    details:[label,detail,note],
    bank:{connector,role:'expansion',side:'front',x:0,...position},
  };
}

function exposedFabric(fanHeight, fanCenter) {
  const fanCount = 4;
  const span = .91;
  const coverIndex = 1;
  const pairSpan = span/fanCount;
  const pairCenter = (coverIndex-(fanCount-1)/2)*pairSpan/.47;
  return [
    bay('Fan trays','FT0–FT3 · four rear trays',
      'Air enters from the port side and exits through the rear. Each tray covers two fabric positions. Match cooling capability to the installed cards and optics.',
      'Fan module',{side:'rear',count:fanCount,span,y:fanCenter,moduleHeight:fanHeight,covers:'fabric',coverIndex}),
    bay('Fabric card bays','FC0–FC7 · exposed pair behind FT1',
      'In this cutaway, the second fan tray from the left is removed to show FC2 and FC3. The vertical fabric cards connect directly to the horizontal line cards. Select a supported fabric generation and population for the intended line cards and IOS XR release.',
      'Fabric card bay',{side:'rear',count:2,x:pairCenter,span:pairSpan,y:fanCenter,moduleHeight:fanHeight,layer:'fabric'}),
  ];
}

function modularRouter(model,{cards,trays,rackUnits,heightInches,depthInches,fanInches,purpose}) {
  // The mounting drawings place all four chassis in the same top-to-bottom order.
  const upperEdge = .455;
  const lowerEdge = -.448;
  const trayPitch = 2.18/heightInches;
  const trayHeight = trays*trayPitch;
  const rpHeight = 2.35/heightInches;
  const trayCenter = (upperEdge-trayHeight/2)/.39;
  const processorCenter = (upperEdge-trayHeight-rpHeight/2)/.39;
  const cardHeight = upperEdge-trayHeight-rpHeight-lowerEdge;
  const cardCenter = (lowerEdge+cardHeight/2)/.39;
  const cardPitch = cardHeight/cards;
  const fanHeight = fanInches/heightInches;
  const fanCenter = (-.46+fanHeight/2)/.39;
  const features = [
    bay('Line-card bays','LC0–LC'+(cards-1)+' · '+cards+' horizontal front slots',
      'Install line cards that match the intended interfaces and supported chassis configuration. Patch network links to transceiver cages or Ethernet ports on the installed cards.',
      'Line-card bay',{count:cards,rows:cards,span:.92,y:cardCenter,rowSpacing:cardPitch,moduleHeight:cardPitch*.87}),
    bay('Route processor bays','RP0 and RP1 · above the line cards',
      'Route processors run IOS XR and distribute forwarding state to the line cards. Install two compatible RPs for active and standby operation. Console, management, and timing ports belong to the fitted RP.',
      'Route processor bay',{count:2,span:.93,y:processorCenter,moduleHeight:rpHeight*.88}),
    bay('Power module positions','PT0–PT'+(trays-1)+' · '+(trays*3)+' AC/high-voltage or '+(trays*4)+' DC positions',
      'The front view depicts the AC/high-voltage arrangement with three modules per tray. The compatible DC arrangement has four per tray. Size capacity for the installed modules and the intended redundancy mode.',
      'Power module bay',{count:trays*3,rows:trays,span:.94,y:trayCenter,rowSpacing:trayPitch,moduleHeight:trayPitch*.85}),
    ...exposedFabric(fanHeight,fanCenter),
    bay('Power tray feed areas',trays+' rear feed areas · top of chassis',
      'Power modules are serviced from the front. The feed enters the rear end of each tray. Plan independent feeds and verify remaining capacity for the selected AC, high-voltage, or DC configuration.',
      'Power tray feed area',{side:'rear',count:trays,rows:trays,span:.94,y:trayCenter,rowSpacing:trayPitch,moduleHeight:trayPitch*.78}),
  ];
  return {
    parentId:'cisco8800',
    product:{id:model+'-sys',name:'Cisco '+model,purpose,source:installation},
    interfaces:features.map(({details})=>details),
    panel:{faceplate:{rackUnits,widthInches:17.45,depthInches,heightInches,banks:features.map(({bank})=>bank)}},
  };
}

export const cisco8800ChassisHardwareModels = [
  modularRouter(8804,{
    cards:4,trays:2,rackUnits:10,heightInches:17.5,depthInches:33,fanInches:12.75,
    purpose:'Build a compact service-provider aggregation or core router with four line-card slots. Choose line cards for the intended copper or optical handoffs.',
  }),
  modularRouter(8808,{
    cards:8,trays:3,rackUnits:16,heightInches:28,depthInches:33.73,fanInches:21.39,
    purpose:'Aggregate more optical and Ethernet connections in eight line-card slots. Plan the fabric and power population alongside the line cards.',
  }),
  modularRouter(8812,{
    cards:12,trays:3,rackUnits:21,heightInches:36.75,depthInches:35.43,fanInches:30.03,
    purpose:'Use the twelve-slot chassis for higher-density core or peering connectivity. Check compatibility and power headroom for the selected cards.',
  }),
  modularRouter(8818,{
    cards:18,trays:6,rackUnits:33,heightInches:57.75,depthInches:35.43,fanInches:44.29,
    purpose:'Consolidate large-scale core and peering links across eighteen line cards. The 33 RU system has six power trays and rear access to the fabric cards.',
  }),
];
