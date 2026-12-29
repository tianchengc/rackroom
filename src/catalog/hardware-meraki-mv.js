const datasheets = 'https://documentation.meraki.com/IoT/MV_-_Smart_Cameras/Product_Information/MV_Overviews_and_Datasheets/';
const installation = 'https://documentation.meraki.com/IoT/MV_-_Smart_Cameras/Install_and_Get_Started/MV44X_Installation_Guide/';

function part(name,medium,note,connector,role,placement={}) {
  return {
    interface:[name,medium,note],
    bank:{side:'front',count:1,x:0,connector,role,...placement},
  };
}

function inches(mm) {
  return Number((mm/25.4).toFixed(2));
}

function dimensions(width,height,depth) {
  return {widthInches:inches(width),heightInches:inches(height),depthInches:inches(depth)};
}

function circular(diameter,depth) {
  return dimensions(diameter,diameter,depth);
}

function profile(name,cameraShape,purpose,source,mounting,size,parts) {
  const pid = name + '-HW';
  return {
    parentId:'mv',
    product:{id:pid.toLowerCase(),name:'Meraki ' + pid,purpose,source},
    path:['Scene','Meraki MV camera','Site network','Meraki Dashboard','Operator'],
    interfaces:parts.map(({interface:detail}) => detail),
    panel:{faceplate:{cameraShape,mounting,...size,banks:parts.map(({bank}) => bank)}},
  };
}

function lens(name,medium,note,placement={}) {
  return part(name,medium,note,'Camera lens','camera',{span:.34,...placement});
}

function ethernet(power,note,placement={}) {
  return part('Network and power','RJ-45 · up to 1 GbE · ' + power,note,'RJ-45','data',
    {side:'rear',x:.36,y:-.30,span:.15,...placement});
}

function mount(name,medium,note,placement={}) {
  return part(name,medium,note,'Mounting plate','mount',
    {side:'rear',x:-.25,y:.20,span:.44,...placement});
}

function waterSeal(name,note,placement={}) {
  return part(name,'Replaceable cable seal assembly',note,'Cable gland','gland',
    {side:'rear',x:.64,y:-.34,span:.17,...placement});
}

const wiredNote = 'One powered Ethernet link carries camera traffic to the site network. ';
const indoorMount = mount('Mounting plate','Removable wall or ceiling mounting plate',
  'Attach the camera to the supplied plate. The MA-MNT-MV-18 is a replacement plate kit, and the MA-MNT-MV-68 adapts the camera to a compatible ceiling T-rail.');
const outdoorMount = mount('Mounting plate','Removable wall or ceiling mounting plate',
  'Attach the camera to the mounting plate. The MA-MNT-MV-28 supports pole mounting and the MA-MNT-MV-58 is a separate conduit back box.');
const sealedPigtail = waterSeal('Pigtail cable gland',
  'Fit the documented gland around the cable-to-pigtail connection. The compression seal keeps moisture out of the Ethernet coupling.');
const fisheyeNote = 'Use the fixed 360° image to inspect a wide area. Digital pan, tilt and zoom changes the view within that image.';
const domeNote = 'Aim the camera during installation and use the optical zoom and focus settings to adjust the selected field of view.';

function generationThree(spec,variants) {
  return variants.map(([name,storage]) => profile(
    name,spec.shape,spec.purpose + ' The camera records to ' + storage + ' of internal solid-state storage.',
    datasheets+spec.sheet,spec.mounting,spec.size,spec.parts,
  ));
}

const mv13 = {
  shape:'mini-dome',sheet:'MV13_Datasheet',mounting:'Indoor wall or ceiling mount',size:circular(120,83.5),
  purpose:'Cover an indoor area with a compact fixed-lens dome and infrared illumination.',
  parts:[
    lens('Fixed camera lens','3.3 mm fixed lens','Choose a mounting position that covers the desired indoor area. Infrared illumination supports low-light use.'),
    ethernet('802.3af PoE',wiredNote + 'Route the cable through the indoor mounting plate.'),
    indoorMount,
  ],
};

const mv23 = {
  shape:'dome',sheet:'MV23_Series_Datasheet',mounting:'Indoor wall or ceiling mount',size:circular(148.54,95.8),
  purpose:'Adjust optical framing for an indoor lobby, aisle or other general coverage area.',
  parts:[
    lens('Varifocal camera lens','3–9 mm varifocal lens',domeNote),
    ethernet('802.3at PoE+',wiredNote + 'Use a PoE+ source as specified in the MV23 installation guide.'),
    indoorMount,
  ],
};

const mv33 = {
  shape:'fisheye',sheet:'MV33_Datasheet',mounting:'Indoor ceiling mount',size:circular(120.66,49.8),
  purpose:'Capture a 360° overhead view of an indoor room using a single fisheye lens.',
  parts:[
    lens('Fisheye lens','1.6 mm fixed fisheye',fisheyeNote),
    ethernet('802.3af PoE',wiredNote + 'Route the cable through the mounting position.'),
    mount('Ceiling plate','Removable plate · MA-MNT-MV-18 replacement kit',
      'Use a downward-facing ceiling installation for the overhead view. The optional MA-MNT-MV-78 telescopic mount can lower the camera from a high ceiling.'),
  ],
};

const mv63 = {
  shape:'mini-dome',sheet:'MV63_Series_Datasheet',mounting:'Outdoor wall or ceiling mount',size:circular(130.98,95),
  purpose:'Cover an outdoor area with a compact fixed-lens dome, weather-sealed Ethernet connection and infrared illumination.',
  parts:[
    lens('Fixed camera lens','3.3 mm fixed lens',
      'Select the mounting position and manually aim the camera to cover the intended outdoor area.'),
    ethernet('802.3at PoE+',wiredNote + 'Connect the site cable to the camera’s Ethernet pigtail.'),
    sealedPigtail,
    outdoorMount,
  ],
};

const mv73 = {
  shape:'dome',sheet:'MV73_Series_Datasheet',mounting:'Outdoor wall or ceiling mount',size:circular(166.39,103),
  purpose:'Cover an outdoor area with a varifocal dome and narrow the optical framing where more detail is needed.',
  parts:[
    lens('Varifocal camera lens','3–9 mm varifocal lens',domeNote),
    ethernet('802.3at PoE+',wiredNote + 'Connect the site cable to the camera’s Ethernet pigtail.'),
    sealedPigtail,
    outdoorMount,
  ],
};

const mv93 = {
  shape:'fisheye',sheet:'MV93_Series_Datasheet',mounting:'Outdoor ceiling mount',size:circular(137.68,67.9),
  purpose:'Cover a broad area with an outdoor-rated overhead fisheye camera and infrared illumination.',
  parts:[
    lens('Fisheye lens','1.6 mm fixed fisheye',fisheyeNote),
    ethernet('802.3at PoE+',wiredNote + 'Connect the site cable to the camera’s Ethernet pigtail.'),
    sealedPigtail,
    mount('Ceiling plate','Removable plate · MA-MNT-MV-18 replacement kit',
      'Use a downward-facing installation for the overhead view. Mount at a suitable height using the optional MA-MNT-MV-78 telescoping pendant if needed.'),
  ],
};

const mv2 = profile('MV2','flex',
  'Use a compact indoor camera for live video. It can sit on a shelf or attach to a wall or ceiling. Historical video is available with a Cloud Archive license.',
  installation+'MV2_Installation_Guide','Indoor tabletop, wall or ceiling mount',dimensions(76,129,76),[
    lens('Flex camera lens','Fixed lens · up to 1080p',
      'Set the view by moving the hinged camera head during installation.',{y:.39,span:.30}),
    part('USB-C connection','USB-C · adapter-dependent power and Ethernet',
      'Use MA-PWR-ETH for wired Ethernet and power from an 802.3af PoE link. A regional MA-PWR-USB AC adapter powers the camera for Wi-Fi.',
      'USB Type-C','data',{side:'rear',y:-.63,span:.14}),
    mount('Magnetic screw mount','Removable base · ¼-inch tripod screw',
      'Use the supplied mount on a suitable wall or ceiling. The hinged stand also supports tabletop placement.',
      {side:'bottom',x:0,y:0,span:.54}),
  ]);

const mv44x = profile('MV44X','dual',
  'Aim two imagers in different directions from a single mounting point and one Ethernet cable. The camera records to 1 TB of internal solid-state storage.',
  datasheets+'MV44X_Datasheet','Indoor or outdoor wall or ceiling mount',dimensions(214.4,124.4,89.4),[
    lens('Two independently aimed imagers','2 × 5 MP · 3.30–7.02 mm varifocal lenses',
      'Aim each imager during installation. Adjust optical zoom in Dashboard to frame the chosen view from each lens.',
      {count:2,span:.72}),
    ethernet('802.3at PoE+',wiredNote + 'The two imagers share one chassis Ethernet jack.'),
    waterSeal('Ethernet port gasket','Route the network cable through the replaceable RJ-45 seal before seating the connector.'),
    mount('Removable mounting plate','Ceiling base plate or optional wall arm',
      'Use the supplied base plate. The MA-MNT-MV-48 wall arm is an optional mounting accessory.'),
  ]);

const mv53x = profile('MV53X','bullet',
  'Frame a distant outdoor subject with a telephoto varifocal bullet camera. The camera records to 1 TB of internal solid-state storage.',
  datasheets+'MV53X_Datasheet','Outdoor wall or ceiling mount',{},[
    lens('Telephoto camera lens','12.5–38 mm varifocal lens',
      'Aim the articulated mount during installation and use optical zoom to frame the distant part of the scene.',
      {span:.45}),
    ethernet('802.3at PoE+',wiredNote + 'Use a port budgeted for 30 W and connect the site cable to the pigtail.',
      {y:-.44}),
    sealedPigtail,
    mount('Articulated mounting base','Wall or ceiling base · optional MA-MNT-MV-28 pole mount',
      'Route the pigtail through the center of the mounting plate or through the cable guard at the lower edge of the base.'),
  ]);

const mv84x = profile('MV84X','quad',
  'Cover four directions from one mounting point with four independently aimed imagers. The camera records to 4 TB of internal solid-state storage.',
  datasheets+'MV84X_Datasheet','Indoor or outdoor ceiling or pendant mount',circular(267,114),[
    lens('Four independently aimed imagers','4 × 5 MP · 3.42–6.85 mm varifocal lenses',
      'Aim each imager during installation and set optical zoom separately. All four imagers share one network cable.',
      {count:4,rows:2,rowSpacing:.40,span:.70}),
    ethernet('PoE++ with IR · PoE+ without IR',
      wiredNote + 'Use 802.3bt Type 3 power for infrared illumination, with up to 60 W at the source port. The data sheet lists 802.3at for operation with IR disabled.'),
    waterSeal('Ethernet port cable gland','The removable gland includes a gasket and compression ring that seal the network cable at the camera base.'),
    mount('Removable mounting plate','Surface plate · optional pendant hardware',
      'Twist the housing onto the mounting plate after connecting the built-in support cable. MA-MNT-MV-19 is an optional pendant head.'),
  ]);

export const merakiMvModels = [
  mv2,
  ...generationThree(mv13,[['MV13','256 GB'],['MV13M','512 GB']]),
  ...generationThree(mv23,[['MV23M','512 GB'],['MV23X','1 TB']]),
  ...generationThree(mv33,[['MV33','256 GB'],['MV33M','512 GB']]),
  mv44x,
  mv53x,
  ...generationThree(mv63,[['MV63','256 GB'],['MV63M','512 GB'],['MV63X','1 TB']]),
  ...generationThree(mv73,[['MV73M','512 GB'],['MV73X','1 TB']]),
  mv84x,
  ...generationThree(mv93,[['MV93','256 GB'],['MV93M','512 GB'],['MV93X','1 TB']]),
];
