import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const colors = {
  body: 0x475d68, face: 0x657986, frame: 0x293e4c,
  dark: 0x121d25, tray: 0x344b59, metal: 0x97a6ad,
  light: 0xcadadd, sky: 0x9be3ff, amber: 0xf7ba6f,
};

function piece(parent, size, position, color, segments = null) {
  const geometry = segments
    ? new T.CylinderGeometry(size[0], size[0], size[1], segments)
    : new T.BoxGeometry(...size);
  const material = new T.MeshStandardMaterial({ color, roughness: .73, metalness: .14 });
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function frontPort(device, x, y, z, width = .24, height = .145, direction = 1) {
  piece(device, [width, height, .067], [x, y, z], colors.dark);
  piece(device, [width * .74, .018, .009], [x, y + height * .26, z+.04*direction], colors.metal);
  piece(device, [.029,.014,.014], [x - width*.36*direction, y + height*.78,z+.018*direction], colors.sky);
}

function strip(device, x, y, z, width, count) {
  for (let n = 0; n < count; n++) piece(device,[width,.026,.04],[x,y+n*.047,z],colors.dark);
}

function detailedPorts(device, panel, front, width) {
  const scale = width / 4.2;
  const heights = panel.rows === 1 ? [0] : [.09,-.09];
  const columnsFor = bank => bank.alternateConnector ? bank.count : Math.ceil(bank.count/heights.length);
  function place(bank,x,spacing) {
    const portWidth = Math.min(spacing*.86,bank.connector.startsWith('QSFP') ? .235 : .191);
    for (let col=0;col<columnsFor(bank);col++) {
      if (bank.alternateConnector) {
        const portX = (x+col*spacing)*scale;
        frontPort(device,portX,.09,front+.05,portWidth*scale,.08);
        frontPort(device,portX,-.09,front+.05,portWidth*scale,.128);
        continue;
      }
      for (const [row,y] of heights.entries()) {
        if (col*heights.length+row < bank.count) frontPort(device,(x+col*spacing)*scale,y,front+.05,portWidth*scale,.116);
      }
    }
    return [x*scale,heights[0],front+.12];
  }

  const points = [];
  const fixedUplink = panel.separateUplink;
  const labeledUplinks = panel.banks.filter(bank => bank.uplink);
  const mainBanks = labeledUplinks.length ? panel.banks.filter(bank => !bank.uplink)
    : fixedUplink ? panel.banks.slice(0,-1) : panel.banks;
  const total = mainBanks.reduce((value,bank) => value + bank.count,0);
  const span = panel.frontManagement && fixedUplink ? 2.64 : fixedUplink || panel.modularBay ? 2.87 : 3.56;
  const columns = total / heights.length;
  const spacing = Math.min(panel.compact ? .42 : .27,span / columns);
  let x = panel.frontManagement || panel.frontConsole ? -1.47 : -1.75;
  if (panel.centerBank) {
    const [native,fast] = panel.banks;
    const half = {...native,count:native.count/2};
    points.push(place(half,x,spacing));
    x += Math.ceil(half.count/heights.length) * spacing;
    points.push(place(fast,x,spacing));
    x += Math.ceil(fast.count/heights.length) * spacing;
    place(half,x,spacing);
  } else {
    for (const bank of mainBanks) {
      points.push(place(bank,x,spacing));
      x += Math.ceil(bank.count/heights.length) * spacing;
    }
  }
  if (labeledUplinks.length) {
    const uplinkColumns = labeledUplinks.reduce((value,bank) => value + columnsFor(bank),0);
    const pitch = .69 / Math.max(uplinkColumns,2);
    let uplinkX = 1.34;
    for (const bank of labeledUplinks) {
      points.push(place(bank,uplinkX,pitch));
      uplinkX += columnsFor(bank) * pitch;
    }
  } else if (fixedUplink) {
    const uplink = panel.banks.at(-1);
    const pitch = .62 / Math.max(Math.ceil(uplink.count/heights.length)-1,2);
    points.push(place(uplink,1.33,pitch));
  }
  if (panel.modularBay) {
    piece(device,[.87,.32,.04],[1.48,0,front+.05],colors.frame);
    piece(device,[.68,.21,.018],[1.48,0,front+.079],colors.dark);
    points.push([1.48,0,front+.13]);
  }
  const frontService = panel.frontManagement || panel.frontConsole || panel.compact;
  const managementZ = frontService ? front : -front;
  const direction = frontService ? 1 : -1;
  const serviceY = panel.frontConsole ? 0 : panel.compact ? -.16 : .085;
  frontPort(device,-1.87*scale,serviceY,managementZ+.064*direction,panel.compact && !panel.frontConsole ? .095 : .17,.118);
  if (panel.frontManagement) frontPort(device,-1.87,-.085,front+.055,.17,.114);
  points.push([-1.87*scale,serviceY,managementZ+.124*direction]);
  return points;
}

const rackUnit = .387;

function modularChassis(device, chassis) {
  const {rackUnits,slots,powerSupplyBays,powerPosition,fanSide,powerRows=1} = chassis;
  const width = 4.2;
  const height = rackUnits * rackUnit;
  const depth = 2.4;
  const front = depth / 2;
  piece(device,[width,height,depth],[0,0,0],colors.body);
  piece(device,[width-.14,height-.14,.08],[0,0,front],colors.frame);
  for (const side of [-1,1]) {
    piece(device,[.10,height,.16],[side*width/2,0,front-.03],colors.metal);
    for (const y of [-height/2+.22,height/2-.22]) {
      piece(device,[.052,.052,.02],[side*width/2,y,front+.063],colors.dark);
    }
  }

  const powerHeight = powerRows * rackUnit;
  const powerSide = powerPosition === 'top' ? 1 : -1;
  const powerZ = chassis.powerAccess === 'rear' ? -front : front;
  const powerDirection = Math.sign(powerZ);
  const powerCenter = powerSide * (height - powerHeight) / 2;
  const powerColumns = Math.ceil(powerSupplyBays / powerRows);
  const bayWidth = (width-.36)/powerColumns;
  for (let bay=0;bay<powerSupplyBays;bay++) {
    const x = (bay%powerColumns - (powerColumns-1)/2) * bayWidth;
    const y = powerCenter + ((powerRows-1)/2 - Math.floor(bay/powerColumns)) * rackUnit;
    piece(device,[bayWidth-.06,rackUnit-.055,.062],[x,y,powerZ+.05*powerDirection],colors.tray);
    strip(device,x-.14,y-.075,powerZ+.09*powerDirection,bayWidth*.48,4);
    piece(device,[.11,.09,.04],[x+bayWidth*.33,y,powerZ+.09*powerDirection],colors.dark);
  }

  const slotHeight = (height - powerHeight - .20)/slots.length;
  const slotCenter = -powerSide * powerHeight/2;
  const fanSign = fanSide === 'left' ? -1 : 1;
  const slotX = -fanSign*.40;
  const fanX = fanSign*1.62;
  const frontMarker = front+.16;
  const slotMarkers = {};
  for (const [index,type] of slots.entries()) {
    const y = slotCenter + ((slots.length-1)/2-index)*slotHeight;
    const supervisor = type === 'supervisor';
    piece(device,[3.04,slotHeight-.045,.074],[slotX,y,front+.05],supervisor ? colors.metal : colors.tray);
    piece(device,[2.45,.07,.035],[slotX,y,front+.10],supervisor ? colors.frame : colors.dark);
    for (const side of [-1,1]) {
      piece(device,[.17,.12,.05],[slotX+side*1.38,y,front+.11],colors.dark);
    }
    slotMarkers[type] ??= [slotX,y,frontMarker];
  }

  const fanZ = chassis.fanAccess === 'rear' ? -front : front;
  const fanDirection = Math.sign(fanZ);
  const fanHeight = slotHeight*slots.length;
  piece(device,[.68,fanHeight,.07],[fanX,slotCenter,fanZ+.055*fanDirection],colors.tray);
  for (const side of [-1,1]) {
    piece(device,[.08,fanHeight-.20,.04],[fanX+side*.20,slotCenter,fanZ+.10*fanDirection],colors.metal);
  }
  return [
    slotMarkers['line-card'],
    slotMarkers.supervisor,
    [0,powerCenter,powerZ+.16*powerDirection],
    [fanX,slotCenter,fanZ+.16*fanDirection],
  ];
}

function faceplateSize({widthInches,depthInches,heightInches,rackUnits=1,cameraShape}) {
  const bullet = cameraShape==='bullet';
  return [(widthInches ?? (bullet ? 4 : 17.5))*.24,
    heightInches ? heightInches*.24 : bullet ? .96 : rackUnits*.53,
    (depthInches ?? (bullet ? 8 : 16))*.24];
}

function roundedHousing(device,width,height,depth,color) {
  const radius = Math.min(width,height,depth)*.22;
  const shell = new T.Mesh(new RoundedBoxGeometry(width,height,depth,4,radius),
    new T.MeshStandardMaterial({color,roughness:.78}));
  device.add(shell);
  return shell;
}

function cameraHousing(device,shape,width,height,depth) {
  const shell = 0xc6d0d2;
  function trim(diameter,thickness,y,z,color) {
    const plate = piece(device,[diameter/2,thickness],[0,y,z],color,40);
    plate.scale.z = height/width;
    plate.rotation.x = Math.PI/2;
  }
  function bubble(xRadius,yRadius,zRadius,y,z,color) {
    const dome = new T.Mesh(new T.SphereGeometry(1,36,24),
      new T.MeshStandardMaterial({color,roughness:.32,metalness:.13}));
    dome.scale.set(xRadius,yRadius,zRadius);
    dome.position.set(0,y,z);
    device.add(dome);
  }
  if (shape==='bullet') {
    trim(width,depth*.87,0,-depth*.06,shell);
    trim(width*.88,depth*.12,0,depth*.43,colors.frame);
    piece(device,[width*.67,height*.16,depth*.37],[0,height*.46,depth*.36],shell);
    const mount = roundedHousing(device,width*.33,height*.64,depth*.18,colors.metal);
    mount.position.set(0,-height*.34,-depth*.36);
  } else if (shape==='flex') {
    const headHeight = height*.66;
    const head = roundedHousing(device,width,headHeight,depth*.86,shell);
    head.position.set(0,height*.14,depth*.07);
    piece(device,[width*.19,height*.31,depth*.32],[0,-height*.29,-depth*.13],colors.metal);
    piece(device,[width*.86,height*.075,depth*.80],[0,-height*.462,-depth*.04],shell);
  } else if (shape==='dual') {
    roundedHousing(device,width,height,depth,shell);
    const lensPlate = roundedHousing(device,width*.87,height*.62,depth*.10,colors.frame);
    lensPlate.position.z = depth*.46;
  } else {
    const dome = shape==='dome' || shape==='mini-dome';
    trim(width,depth*(dome ? .62 : .83),0,-depth*.13,shell);
    trim(width*.94,depth*.13,0,depth*(dome ? .17 : .39),colors.frame);
    if (dome) bubble(width*.43,height*.43,depth*.33,0,depth*.16,0x263f4b);
  }
}

function iecConnector(device,connector,x,y,z,availableWidth,direction=1) {
  const inletWidth = Math.min(availableWidth*.82,.32);
  const openingHeight = inletWidth*.69;
  if (connector==='IEC C6') {
    for (const [dx,dy] of [[-.23,-.18],[.23,-.18],[0,.20]]) {
      const localX = x+dx*inletWidth;
      const localY = y+dy*inletWidth;
      piece(device,[inletWidth*.27,.044],[localX,localY,z+.06*direction],colors.frame,20).rotation.x = Math.PI/2;
      piece(device,[inletWidth*.11,.022],[localX,localY,z+.09*direction],colors.dark,16).rotation.x = Math.PI/2;
    }
    return;
  }
  piece(device,[inletWidth,openingHeight,.044],[x,y,z+.06*direction],colors.frame);
  piece(device,[inletWidth*.82,openingHeight*.76,.029],[x,y,z+.082*direction],colors.dark);
  const contact = connector==='IEC C13' ? colors.tray : colors.metal;
  for (const [dx,dy] of [[-.24,-.14],[.24,-.14],[0,.19]]) {
    piece(device,[inletWidth*.10,openingHeight*.20,.016],
      [x+dx*inletWidth,y+dy*openingHeight,z+.10*direction],contact);
  }
}

function faceplateDevice(device,faceplate,layerParts) {
  const [width,height,enclosureDepth] = faceplateSize(faceplate);
  const depth = faceplate.touchPanel ? enclosureDepth*.33 : enclosureDepth;
  const points = [];
  if (faceplate.openCarrier) {
    piece(device,[width,height*.12,depth],[0,-height*.44,0],colors.body);
    for (const end of [-1,1]) piece(device,[width*.06,height,depth],[end*width*.47,0,0],colors.metal);
  } else if (faceplate.cameraShape) {
    cameraHousing(device,faceplate.cameraShape,width,height,depth);
  } else if (faceplate.sensorShell) {
    roundedHousing(device,width,height,depth,0xc6d0d2);
  } else if (faceplate.videoBar) {
    device.add(new T.Mesh(new RoundedBoxGeometry(width,height,depth,4,.13),
      new T.MeshStandardMaterial({color:colors.frame,roughness:.78})));
  } else {
    piece(device,[width,height,depth],[0,0,0],colors.body);
  }
  const indexedBanks = faceplate.banks.map((bank,index) => ({...bank,index}));
  function buildFace(device, banks, side, direction, height, z, depthDirection = 1) {
    const positioned = banks.every(bank => Number.isFinite(bank.x));
    const slotWidth = bank => bank.role === 'expansion' ? .62 : bank.role === 'power' ? .50 : bank.role === 'drive' ? .42 : .26;
    const groupWidth = bank => slotWidth(bank) * Math.ceil(bank.count/(bank.rows ?? 1));
    const preferredWidth = banks.reduce((sum,bank) => sum + groupWidth(bank) + .13,0);
    const ratio = Math.min(1,width*.91 / (preferredWidth || 1));
    let cursor = -preferredWidth*ratio/2;
    for (const bank of banks) {
      const rows = bank.rows ?? 1;
      const columns = Math.ceil(bank.count/rows);
      const span = positioned
        ? Math.min(bank.span === undefined ? groupWidth(bank) : width*bank.span,width*.96)
        : groupWidth(bank)*ratio;
      const center = positioned ? width*.47*bank.x : cursor + span/2;
      const y = positioned ? (bank.y ?? 0)*height*.39*depthDirection : 0;
      if (bank.role==='antenna' && bank.connector!=='GNSS puck') {
        const spacing = width*(bank.antennaSpread ?? .84)/Math.max(1,bank.count-1);
        const firstX = center-(bank.count-1)/2*spacing;
        const antennaZ = z+.15*direction;
        for (let port=0;port<bank.count;port++) {
          const x = (firstX+port*spacing)*direction;
          piece(device,[.072,.15],[x,y+.06,antennaZ],colors.dark,18);
          piece(device,[.062,.81],[x,y+.51,antennaZ],colors.frame,18);
          piece(device,[.060,.038],[x,y+.93,antennaZ],colors.dark,18);
        }
        points[bank.index] = [firstX*direction,y+.53,antennaZ+.09*direction];
        cursor += span + .13*ratio;
        continue;
      }
      const pitch = span/columns;
      const spacing = bank.spread === undefined ? pitch : width*bank.spread/Math.max(1,columns-1);
      const drive = bank.role === 'drive';
      const module = drive || bank.role === 'expansion' || (bank.role === 'power' && !/USB|RJ-45/i.test(bank.connector));
      const defaultRowSpacing = drive ? height*(side==='front' ? .82 : .48)/rows : Math.min(module ? .30 : .19,height*.70/rows);
      const rowSpacing = bank.rowSpacing === undefined ? defaultRowSpacing : height*bank.rowSpacing;
      for (let port=0;port<bank.count;port++) {
        const covers = port===(bank.coverIndex ?? 0) ? bank.covers : undefined;
        const firstMesh = device.children.length;
        const column = Math.floor(port/rows);
        const row = port%rows;
        const x = (center + (column-(columns-1)/2)*spacing)*direction;
        const portY = y + ((rows-1)/2-row)*rowSpacing;
        const connector = bank.connectors?.[port] ?? bank.connector ?? '';
        if (bank.role==='camera') {
          const radius = Math.min(height*.25,pitch*.40);
          piece(device,[radius,.065],[x,portY,z+.034],colors.dark,28).rotation.x = Math.PI/2;
          piece(device,[radius*.66,.037],[x,portY,z+.076],0x35576a,24).rotation.x = Math.PI/2;
          piece(device,[radius*.36,.021],[x,portY,z+.101],0x1b2c3d,20).rotation.x = Math.PI/2;
        } else if (bank.role==='speaker') {
          piece(device,[pitch*.78,height*.55,.028],[x,portY,z+.015],0x222e37);
          strip(device,x,portY-height*.16,z+.031,pitch*.72,Math.floor(height*.34/.047)+1);
        } else if (bank.role==='microphone') {
          for (const offset of [-.11,0,.11]) {
            piece(device,[.018,.025],[x+pitch*offset,portY,z+.028],colors.dark,12).rotation.x = Math.PI/2;
          }
        } else if (bank.role==='display') {
          piece(device,[width*.88,height*.83,.028],[x,portY,z+.052],colors.dark);
          piece(device,[width*.80,height*.73,.021],[x,portY,z+.069],0x31536a);
          piece(device,[width*.31,.024,.017],[x-width*.17,portY+height*.20,z+.087],0xacc3d2);
          piece(device,[width*.17,.023,.017],[x-width*.24,portY+height*.14,z+.087],0x7d9cb0);
        } else if (bank.role==='indicator') {
          if (bank.indicatorShape==='ring') {
            const ring = new T.Mesh(new T.TorusGeometry(pitch*.39,.019,10,30),new T.MeshBasicMaterial({color:colors.sky}));
            ring.position.set(x,portY,z+.066*direction);
            device.add(ring);
          } else {
            piece(device,[pitch*.87,.025,.021],[x,portY,z+.061*direction],colors.sky);
          }
        } else if (bank.role==='button') {
          piece(device,[bank.buttonSize ?? .022,.025],[x,portY,z+.063*direction],colors.dark,24).rotation.x = Math.PI/2;
        } else if (bank.role==='vent') {
          for (const offset of [-.19,0,.19]) {
            piece(device,[pitch*.12,.055,.024],[x+pitch*offset,portY,z+.038*direction],colors.frame);
          }
        } else if (bank.role==='mount') {
          const radius = Math.min(pitch*.48,height*.29);
          piece(device,[radius,.070],[x,portY,z+.031*direction],colors.metal,28).rotation.x = Math.PI/2;
          for (const offset of [-.61,.61]) {
            piece(device,[radius*.12,.020],[x+radius*offset,portY,z+.071*direction],colors.dark,12).rotation.x = Math.PI/2;
          }
        } else if (bank.role==='gland') {
          const radius = Math.min(pitch*.45,.16);
          piece(device,[radius,.10],[x,portY,z+.070*direction],colors.frame,18).rotation.x = Math.PI/2;
          piece(device,[radius*.61,.03],[x,portY,z+.124*direction],colors.dark,18).rotation.x = Math.PI/2;
        } else if (connector==='GNSS puck') {
          piece(device,[Math.min(.24,pitch*.44),.09],[x,portY,z+.050*direction],colors.frame,24).rotation.x = Math.PI/2;
        } else if (/^(M12|Mini-Change|Mini coax|SMB|SMA|BNC|Coax|Circular AC|3\.5 mm)/i.test(connector)) {
          const radius = Math.min(.122,pitch*.42,rowSpacing*.42);
          piece(device,[radius,.052],[x,portY,z+.062*direction],colors.metal,16).rotation.x = Math.PI/2;
          piece(device,[radius*.63,.018],[x,portY,z+.096*direction],colors.dark,16).rotation.x = Math.PI/2;
        } else if (/terminal block/i.test(connector)) {
          const blockWidth = Math.min(pitch*.91,.48);
          piece(device,[blockWidth,.17,.075],[x,portY,z+.06*direction],0x356b5a);
          for (const offset of [-.24,.24]) {
            piece(device,[blockWidth*.23,.065,.022],[x+blockWidth*offset,portY,z+.105*direction],colors.dark);
          }
        } else if (connector==='UCH.8') {
          const blockWidth = Math.min(pitch*.91,.43);
          const blockHeight = Math.min(rowSpacing*.81,.20);
          piece(device,[blockWidth,blockHeight,.066],[x,portY,z+.055*direction],colors.tray);
          for (const dx of [-.30,-.10,.10,.30]) {
            for (const dy of [-.22,.22]) {
              const radius = Math.min(blockWidth*.080,blockHeight*.19);
              piece(device,[radius,.035],[x+dx*blockWidth,portY+dy*blockHeight,z+.091*direction],colors.metal,10).rotation.x = Math.PI/2;
            }
          }
        } else if (connector==='RJ-21') {
          const socketWidth = Math.min(pitch*.9,.46);
          const socketHeight = Math.min(height*.24,.13);
          piece(device,[socketWidth,socketHeight,.05],[x,portY,z+.055*direction],colors.metal);
          piece(device,[socketWidth*.72,socketHeight*.65,.028],[x,portY,z+.085*direction],colors.dark);
          for (const offset of [-.41,.41]) {
            piece(device,[socketWidth*.075,.019],[x+offset*socketWidth,portY,z+.089*direction],colors.frame,12).rotation.x = Math.PI/2;
          }
          for (const offset of [-.12,.12]) {
            piece(device,[socketWidth*.62,socketHeight*.07,.015],
              [x,portY+offset*socketHeight,z+.103*direction],colors.metal);
          }
        } else if (connector==='RJ-11') {
          const jackWidth = Math.min(pitch*.82,.145);
          piece(device,[jackWidth,.093,.042],[x,portY,z+.061*direction],colors.metal);
          piece(device,[jackWidth*.79,.069,.024],[x,portY,z+.088*direction],colors.dark);
          for (const offset of [-.12,.12]) {
            piece(device,[jackWidth*.085,.028,.014],[x+offset*jackWidth,portY+.019,z+.102*direction],colors.metal);
          }
        } else if (/^MPO(?:-|$)/.test(connector)) {
          const socketWidth = Math.min(pitch*.82,.25);
          piece(device,[socketWidth,.10,.045],[x,portY,z+.056*direction],colors.metal);
          piece(device,[socketWidth*.81,.061,.028],[x,portY,z+.083*direction],colors.dark);
          piece(device,[socketWidth*.60,.025,.016],[x,portY,z+.102*direction],colors.tray);
        } else if (/^LC(?: |$)/.test(connector)) {
          const duplex = connector==='LC duplex';
          const socketWidth = Math.min(pitch*.82,duplex ? .21 : .12);
          piece(device,[socketWidth,.11,.045],[x,portY,z+.056*direction],colors.metal);
          for (const offset of duplex ? [-.22,.22] : [0]) {
            piece(device,[socketWidth*(duplex ? .16 : .24),.031],
              [x+offset*socketWidth,portY,z+.085*direction],colors.dark,16).rotation.x = Math.PI/2;
          }
        } else if (/^IEC C(6|13|14|16|20)$/.test(connector)) {
          iecConnector(device,connector,x,portY,z,pitch,direction);
        } else if (bank.role === 'power' && connector === 'DC') {
          piece(device,[.083,.045],[x,portY,z+.064*direction],colors.dark,16).rotation.x = Math.PI/2;
        } else if (module) {
          const defaultModuleHeight = drive || rows>1 ? rowSpacing*.82 : Math.min(.32,height*.60);
          const moduleHeight = bank.moduleHeight === undefined ? defaultModuleHeight : height*bank.moduleHeight;
          piece(device,[pitch*.90,moduleHeight,.064],[x,portY,z+.055*direction],colors.tray);
          if (drive) {
            piece(device,[pitch*.69,moduleHeight*.22,.025],[x,portY-moduleHeight*.24,z+.096*direction],colors.dark);
            piece(device,[Math.min(.033,pitch*.10),.018,.02],[x+pitch*.28*direction,portY+moduleHeight*.27,z+.102*direction],colors.sky);
          } else if (bank.connector === 'Fan module') {
            strip(device,x,portY-.065,z+.102*direction,pitch*.62,4);
          } else {
            piece(device,[pitch*.58,moduleHeight*.45,.025],[x,portY,z+.096*direction],colors.dark);
          }
        } else if (connector==='HDMI') {
          const portWidth = Math.min(pitch*.82,.25);
          const portHeight = Math.min(rowSpacing*.62,.075);
          piece(device,[portWidth,portHeight,.043],[x,portY,z+.060*direction],colors.metal);
          piece(device,[portWidth*.81,portHeight*.65,.026],[x,portY,z+.085*direction],colors.dark);
        } else {
          const wideOptic = /^(OSFP|CFP|X2\b|XENPAK)/.test(connector);
          const optic = wideOptic || /^(QSFP|SFP)/.test(connector);
          const usb = /usb/i.test(connector);
          const portWidth = Math.min(pitch*.82,wideOptic ? .27 : optic ? .23 : usb ? .13 : .19);
          const portHeight = Math.min(rows > 1 ? rowSpacing*.70 : .14,wideOptic ? .105 : optic ? .085 : usb ? .065 : .12);
          frontPort(device,x,portY,z+.064*direction,portWidth,portHeight,direction);
        }
        if (bank.layer || covers) {
          const part = new T.Group();
          part.add(...device.children.slice(firstMesh));
          part.visible = !bank.layer;
          device.add(part);
          layerParts.push({part,layer:bank.layer,covers});
        }
      }
      const markerColumn = bank.covers ? Math.floor((bank.coverIndex ?? 0)/rows) : (columns-1)/2;
      points[bank.index] = [(center+(markerColumn-(columns-1)/2)*spacing)*direction,y,z+.16*direction];
      cursor += span + .13*ratio;
    }
  }
  for (const [side,direction] of [['front',1],['rear',-1]]) {
    const z = direction*depth/2;
    if (!faceplate.openCarrier && !faceplate.cameraShape && !faceplate.sensorShell && (!faceplate.videoBar || side==='rear')) {
      piece(device,[width*.98,height*.92,.08],[0,0,z],side === 'front' ? colors.face : colors.frame);
    }
    buildFace(device,indexedBanks.filter(bank=>bank.side===side),side,direction,height,z);
  }
  for (const [side,direction] of [['top',1],['bottom',-1]]) {
    const banks = indexedBanks.filter(bank=>bank.side===side);
    if (!banks.length) continue;
    const surface = new T.Group();
    surface.rotation.x = -direction*Math.PI/2;
    surface.position.y = direction*height/2;
    surface.updateMatrix();
    device.add(surface);
    if (!faceplate.cameraShape && !faceplate.sensorShell) piece(surface,[width*.98,depth*.96,.066],[0,0,0],colors.face);
    buildFace(surface,banks,side,1,depth,0,direction);
    for (const {index} of banks) {
      points[index] = new T.Vector3(...points[index]).applyMatrix4(surface.matrix).toArray();
    }
  }
  for (const [index,bank] of faceplate.banks.entries()) {
    if (bank.side!=='right' && bank.side!=='left') continue;
    const direction = bank.side==='right' ? 1 : -1;
    const x = width/2*direction;
    const y = (bank.y ?? 0)*height*.39;
    const z = -(bank.x ?? 0)*depth*.47;
    if (bank.accessorySizeMm) {
      const [accessoryWidth,accessoryHeight,accessoryDepth] = bank.accessorySizeMm.map(value=>value*.24/25.4);
      const accessory = roundedHousing(device,accessoryWidth,accessoryHeight,accessoryDepth,0xc6d0d2);
      const center = x+direction*(.10+accessoryWidth/2);
      accessory.position.set(center,y,z);
      points[index] = [center+direction*(accessoryWidth/2+.08),y,z];
      continue;
    }
    if (bank.role==='vent') {
      for (const offset of [-.20,-.10,0,.10,.20]) {
        piece(device,[.027,height*.48,.022],[x+.025*direction,y,z+offset*depth],colors.frame);
      }
    } else if (bank.role==='peripheral' || bank.role==='sim' || /usb/i.test(bank.connector)) {
      const slotHeight = bank.role==='sim' ? .032 : .064;
      const slotWidth = bank.role==='sim' ? .078 : .14;
      piece(device,[.030,slotHeight,slotWidth],[x+.017*direction,y,z],colors.metal);
      piece(device,[.025,slotHeight*.61,slotWidth*.79],[x+.034*direction,y,z],colors.dark);
    } else if (/^IEC C(13|14)$/.test(bank.connector)) {
      const surface = new T.Group();
      surface.rotation.y = direction*Math.PI/2;
      surface.position.set(x,y,z);
      device.add(surface);
      iecConnector(surface,bank.connector,0,0,0,depth*(bank.span ?? .53));
    } else if (/^(Coax|Fiber entry)/i.test(bank.connector)) {
      const radius = Math.min(.20,depth*(bank.span ?? .12)*.46);
      piece(device,[radius,.072],[x+.029*direction,y,z],colors.metal,18).rotation.z = Math.PI/2;
      piece(device,[radius*.61,.040],[x+.069*direction,y,z],colors.dark,18).rotation.z = Math.PI/2;
    } else if (bank.connector==='DC' || bank.role==='ground') {
      const ground = bank.role==='ground';
      const radius = ground ? .039 : .066;
      piece(device,[radius,.038],[x+.031*direction,y,z],colors.metal,16).rotation.z = Math.PI/2;
      piece(device,[radius*.51,.021],[x+.054*direction,y,z],colors.dark,16).rotation.z = Math.PI/2;
    } else if (/terminal block/i.test(bank.connector)) {
      const slotWidth = depth*(bank.span ?? .15);
      piece(device,[.055,height*.32,slotWidth],[x+.034*direction,y,z],0x356b5a);
      for (const offset of [-.24,.24]) {
        piece(device,[.021,.060,slotWidth*.23],[x+.067*direction,y,z+slotWidth*offset],colors.dark);
      }
    } else {
      const slotWidth = depth*(bank.span ?? .42);
      piece(device,[.069,height*.40,slotWidth],[x+.047*direction,y,z],colors.tray);
      piece(device,[.026,height*.26,slotWidth*.73],[x+.091*direction,y,z],colors.dark);
    }
    points[index] = [x+.15*direction,y,z];
  }
  if (faceplate.touchPanel==='table') {
    piece(device,[width*.66,.09,enclosureDepth*.76],[0,-height*.50,-enclosureDepth*.30],colors.frame);
    const stand = piece(device,[width*.39,height*.52,.11],[0,-height*.23,-enclosureDepth*.39],colors.frame);
    stand.rotation.x = -.42;
  } else if (faceplate.touchPanel==='wall') {
    piece(device,[width*.66,height*.64,enclosureDepth*.34],[0,height*.04,-enclosureDepth*.28],colors.frame);
  } else if (faceplate.mounting==='DIN rail') {
    piece(device,[width*.74,height*.23,.08],[0,0,-depth/2-.055],colors.metal);
    piece(device,[width*.62,height*.10,.042],[0,0,-depth/2-.11],colors.frame);
    for (const side of [-1,1]) piece(device,[width*.57,.055,.048],[0,side*height*.13,-depth/2-.10],colors.metal);
  } else if (faceplate.mounting==='Wall mount') {
    for (const y of [-height*.33,height*.33]) {
      piece(device,[width*.82,.105,.071],[0,y,-depth/2-.052],colors.frame);
    }
  }
  if (!faceplate.videoBar && !faceplate.touchPanel && !faceplate.cameraShape && !faceplate.sensorShell) {
    piece(device,[width*.19,.036,.025],[-width*.35,-height*.36,depth/2+.053],colors.metal);
  }
  return points;
}

function rackDevice(device, form, panel) {
  if (panel?.chassis) return modularChassis(device,panel.chassis);
  const tall = ['chassis','coreChassis','serverChassis'].includes(form);
  const isServer = ['server','serverChassis'].includes(form);
  const dense = ['switch','aggregation','coreChassis','chassis'].includes(form);
  const width = form === 'compact' || form === 'gateway' ? 2.5 : 4.2;
  const height = tall ? 1.62 : isServer || form === 'firewall' ? .72 : .57;
  const depth = isServer ? 1.67 : 1.19;
  const front = depth / 2;
  piece(device,[width,height,depth],[0,0,0],colors.body);
  piece(device,[width*.98,height*.91,.07],[0,0,front],colors.face);
  piece(device,[width*.95,height*.85,.055],[0,0,-front],colors.frame);
  for (const side of [-1,1]) {
    piece(device,[.108,height,.25],[side*(width+.13)/2,0,front-.07],colors.frame);
    piece(device,[.042,.06,.014],[side*(width+.13)/2,height*.27,front+.065],colors.dark);
  }
  const points = panel ? detailedPorts(device,panel,front,width) : [];
  if (panel) {
    piece(device,[.09,.045,.03],[-width*.43,-.20,front+.05],colors.sky);
  } else if (isServer) {
    for (const y of tall ? [-.39,.26] : [-.15,.13]) {
      for (let n=0;n<8;n++) {
        const x = -1.78+n*.4;
        piece(device,[.34,tall?.46:.21,.05],[x,y,front+.048],colors.tray);
        piece(device,[.265,.06,.014],[x,y-.037,front+.08],colors.dark);
      }
    }
  } else if (dense && tall) {
    for (const y of [-.48,-.16,.16,.48]) {
      piece(device,[3.49,.268,.075],[-.13,y,front],colors.tray);
      for(let n=0;n<12;n++) frontPort(device,-1.64+n*.222,y,front+.062,.187,.128);
      for(let n=0;n<2;n++) frontPort(device,1.1+n*.36,y,front+.062,.26,.125);
    }
    points[0] = [-.84,.16,front+.13];
    points[1] = [1.46,.16,front+.13];
  } else if (dense) {
    const optics = form === 'aggregation';
    for (const y of [-.10,.10]) {
      for (let n=0;n<12;n++) frontPort(device,-1.76+n*.215,y,front+.05,optics?.175:.186,.116);
    }
    for (let n=0;n<4;n++) frontPort(device,1.05+n*.235,0,front+.05,.18,.152);
    points[0] = [-1.33,.10,front+.12];
    points[1] = [1.285,0,front+.12];
  } else {
    const ports = width < 3 ? 5 : 8;
    const origin = width < 3 ? -.96 : -1.76;
    for (let n=0;n<ports;n++) frontPort(device,origin+n*.28,.03,front+.05);
    strip(device,width*.33,-.138,front+.035,.73,6);
    points[0] = [origin+.28,.03,front+.12];
    points[1] = [origin+(ports-2)*.28,.03,front+.12];
  }

  if (isServer) {
    for (let n=0;n<6;n++) frontPort(device,-1.4+n*.29,-.04,-front-.068);
    points[0] = [-1.4,-.04,-front-.14];
    points[1] = [-.53,-.04,-front-.14];
  } else if (!panel) {
    frontPort(device,-width*.4,-height*.34,-front-.057,.18,.12);
  }
  if (!panel) {
    frontPort(device,isServer ? .65 : -width*.4,height*.22,-front-.065,.195,.128);
    points[2] = [isServer?.65:-width*.4,height*.22,-front-.137];
  }
  if (panel?.powerInput) {
    const x = width*.32;
    if (panel.powerInput === 'dc') {
      piece(device,[.095,.045],[x,0,-front-.043],colors.dark,16).rotation.x = Math.PI/2;
    } else {
      piece(device,[.28,.17,.055],[x,0,-front-.058],colors.dark);
    }
    points.push([x,0,-front-.14]);
  } else {
    for (let n=0;n<2;n++) {
      const x = width*.21+n*.46;
      piece(device,[.405,height*.72,.065],[x,0,-front-.035],colors.tray);
      frontPort(device,x,-height*.13,-front-.078,.22,.16);
    }
    if (!panel) points[3] = [width*.21,-height*.13,-front-.16];
  }
  return points;
}

function embeddedModule(device) {
  const pcb = 0x286452;
  piece(device,[2.83,.069,1.84],[0,0,0],pcb);
  for (const x of [-1.23,1.23]) {
    for (const z of [-.74,.74]) piece(device,[.079,.028],[x,.045,z],colors.metal,20);
  }
  for (let lane=0;lane<6;lane++) {
    piece(device,[1.18,.012,.012],[-.46,.043,-.40+lane*.114],0x98a96a);
  }
  piece(device,[.69,.10,.68],[.14,.082,-.06],colors.dark);
  for (let n=0;n<10;n++) {
    const x = -.145+n*.063;
    piece(device,[.017,.014,.093],[x,.052,.31],colors.metal);
    piece(device,[.017,.014,.093],[x,.052,-.43],colors.metal);
  }
  for (const z of [-.33,.03,.38]) piece(device,[.29,.05,.21],[-.60,.06,z],colors.frame);
  piece(device,[.31,.109,.74],[-1.04,.08,.04],colors.dark);
  piece(device,[.74,.15,.38],[.83,.103,.48],colors.metal);
  piece(device,[.65,.10,.03],[.83,.109,.68],colors.dark);
  piece(device,[.56,.10,.106],[.86,.075,-.64],colors.dark);
  for (let n=0;n<5;n++) piece(device,[.036,.028,.04],[.68+n*.083,.126,-.64],colors.amber);
  piece(device,[.35,.087,.195],[-.59,.082,-.682],colors.light);
  return [[-1.06,.193,.04],[.92,.126,.739],[.89,.166,-.64],[-.59,.168,-.682]];
}

const deviceSideNormals = {
  front:[0,0,1], rear:[0,0,-1], left:[-1,0,0], right:[1,0,0], top:[0,1,0], bottom:[0,-1,0],
};

const handheldSize = ({widthInches,heightInches,depthInches}) =>
  [widthInches*.54,heightInches*.54,depthInches*.54];

function handheldDevice(device,handheld) {
  const [width,height,depth] = handheldSize(handheld);
  const shell = handheld.accentColor ?? 0x2e353c;
  roundedHousing(device,width,height,depth,shell);
  return handheld.features.map(({side='front',kind,x=0,y=0,w=.22,h=.08,color})=>{
    const outward = new T.Vector3(...deviceSideNormals[side]);
    const horizontal = side==='top' || side==='bottom';
    const narrow = side==='left' || side==='right';
    const across = narrow ? new T.Vector3(0,0,1) : new T.Vector3(1,0,0);
    const vertical = horizontal ? new T.Vector3(0,0,1) : new T.Vector3(0,1,0);
    const faceWidth = narrow ? depth : width;
    const faceHeight = horizontal ? depth : height;
    const faceDepth = horizontal ? height : narrow ? width : depth;
    const point = outward.clone().multiplyScalar(faceDepth/2)
      .addScaledVector(across,x*faceWidth/2).addScaledVector(vertical,y*faceHeight/2);
    const surface = new T.Group();
    surface.position.copy(point);
    if (across.clone().cross(vertical).dot(outward)<0) across.negate();
    surface.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(across,vertical,outward));
    device.add(surface);
    const featureWidth = w*faceWidth;
    const featureHeight = h*faceHeight;
    const tile = (sx,sy,dx,dy,fill,z=.014) => piece(surface,[sx,sy,.024],[dx,dy,z],fill);
    function lens(radius,fill,z=.018) {
      piece(surface,[radius,.026],[0,0,z],fill,24).rotation.x = Math.PI/2;
    }
    if (kind==='display') {
      tile(featureWidth,featureHeight,0,0,colors.dark);
      tile(featureWidth*.91,featureHeight*.95,0,0,color ?? 0x1d3c4b,.029);
      tile(featureWidth*.69,featureHeight*.018,0,featureHeight*.36,0x628595,.044);
      tile(featureWidth*.44,featureHeight*.019,-featureWidth*.125,featureHeight*.28,0x476777,.044);
    } else if (kind==='keypad') {
      for (let row=0;row<4;row++) for (let column=0;column<3;column++) {
        tile(featureWidth*.239,featureHeight*.175,(column-1)*featureWidth*.305,(1.5-row)*featureHeight*.25,color ?? colors.dark);
      }
    } else if (kind==='navigation' || kind==='fingerprint' || kind==='camera' || kind==='headset') {
      const radius = Math.min(featureWidth,featureHeight)/2;
      lens(radius,color ?? colors.dark);
      lens(radius*.59,kind==='camera' ? 0x32536d : kind==='headset' ? 0x0b1117 : colors.metal,.039);
    } else if (kind==='speaker' || kind==='microphone') {
      const holes = kind==='microphone' ? 3 : 5;
      for (let index=0;index<holes;index++) {
        tile(featureWidth/(holes*1.5),featureHeight*.6,(index-(holes-1)/2)*featureWidth/holes,0,colors.dark);
      }
    } else if (kind==='charging') {
      tile(featureWidth,featureHeight,0,0,colors.dark);
      for (const offset of [-.3,0,.3]) tile(featureWidth*.14,featureHeight*.66,offset*featureWidth,0,colors.amber,.031);
    } else if (kind==='touch-controls') {
      for (const offset of [-.3,0,.3]) tile(featureWidth*.16,featureHeight*.40,offset*featureWidth,0,color ?? colors.metal);
    } else if (kind!=='radio') {
      const fill = kind==='battery' ? 0x252a30 : kind==='flash' ? 0xfff0d2 : kind==='indicator' ? colors.sky : colors.dark;
      tile(featureWidth,featureHeight,0,0,color ?? fill);
    }
    return point.addScaledVector(outward,.085).toArray();
  });
}

function embeddedBoardDevice(device,board) {
  const pcb = 0x286452;
  const boardScale = .023;
  const mainDepth = board.depthMm*boardScale;
  const layers = [
    {name:'main',spec:board,y:0,z:board.expansion ? mainDepth*.44 : 0},
  ];
  if (board.expansion) {
    layers.push({name:'expansion',spec:board.expansion,y:.32,z:-mainDepth*.59});
  }
  const positions = new Array(board.features.length);
  const forward = new T.Vector3(0,0,1);
  for (const layer of layers) {
    const width = layer.spec.widthMm*boardScale;
    const depth = layer.spec.depthMm*boardScale;
    const deck = new T.Group();
    deck.position.set(0,layer.y,layer.z);
    device.add(deck);
    piece(deck,[width,.065,depth],[0,0,0],pcb);
    for (const x of [-.43,.43]) {
      for (const z of [-.43,.43]) {
        piece(deck,[.068,.012],[x*width,.036,z*depth],colors.metal,18);
        piece(deck,[.039,.016],[x*width,.042,z*depth],colors.dark,16);
      }
    }
    piece(deck,[width*.20,.047,depth*.22],[0,.057,0],colors.dark);
    for (const z of [-.24,.24]) {
      piece(deck,[width*.16,.038,depth*.12],[width*.21,.051,depth*z],colors.frame);
      piece(deck,[width*.11,.032,depth*.13],[-width*.28,.049,depth*z],colors.dark);
    }
    for (let lane=0;lane<5;lane++) {
      piece(deck,[width*.26,.004,.012],[-width*.17,.036,depth*(lane-2)*.035],0x98a96a);
    }
    board.features.forEach(({board:target='main',kind,side='top',x=0,z=0,width:span=.26,depth:reach=.16},index) => {
      if (target!==layer.name) return;
      const outward = new T.Vector3(...deviceSideNormals[side]);
      const position = new T.Vector3(x*width*.46,0,z*depth*.46);
      if (outward.y) position.y = outward.y*.035;
      if (outward.x) position.x = outward.x*width*.5;
      if (outward.z) position.z = outward.z*depth*.5;
      const w = width*span;
      const d = depth*reach;
      if (kind==='thermal') {
        const contact = position.clone().addScaledVector(outward,.075);
        piece(deck,[w,.14,d],contact.toArray(),colors.metal);
      } else if (kind!=='signal') {
        const part = new T.Group();
        part.position.copy(position);
        part.quaternion.setFromUnitVectors(forward,outward);
        deck.add(part);
        if (kind==='connector') {
          piece(part,[w,d,.090],[0,0,.050],colors.dark);
          for (const y of [-d*.24,d*.24]) piece(part,[w*.84,.015,.027],[0,y,.101],colors.metal);
        } else {
          piece(part,[.069,.031],[0,0,.024],colors.frame,16).rotation.x = Math.PI/2;
        }
      }
      positions[index] = position.add(deck.position).addScaledVector(outward,kind==='thermal' ? .20 : .15).toArray();
    });
  }
  return positions;
}

function accessPointSize({widthInches,depthInches,heightInches}) {
  return [widthInches*.32,heightInches*.32,depthInches*.32];
}

function accessPointDevice(device,ap) {
  const [width,height,depth] = accessPointSize(ap);
  const outdoor = ap.shape==='outdoor';
  const wall = ap.shape==='wall';
  const rounded = ap.shape==='ceiling' || wall;
  const coverColor = outdoor ? 0xd6dede : 0xe1e8e5;
  function shell(size,color,y,radius) {
    const geometry = new RoundedBoxGeometry(...size,3,radius);
    const material = new T.MeshStandardMaterial({color,roughness:.77});
    const mesh = new T.Mesh(geometry,material);
    mesh.position.y = y;
    device.add(mesh);
  }
  shell([width,height*.45,depth],outdoor ? colors.body : colors.frame,-height*.24,rounded ? .10 : .045);
  shell([width,height*.61,depth],coverColor,height*.19,rounded ? .12 : .05);
  piece(device,[Math.min(.34,width*.12),.015,.046],[width*.31,height*.50,depth*.28],colors.sky);
  if (outdoor) {
    for (let fin=0;fin<9;fin++) {
      const x = width*(-.38+fin*.095);
      piece(device,[.047,.093,depth*.58],[x,-height*.46,0],colors.metal);
    }
  }
  const frontAxis = new T.Vector3(0,0,1);
  return ap.features.map(({kind,side,x=0,z=0,y=0,count=1,connector}) => {
    const exposed = new T.Vector3(...deviceSideNormals[side]);
    const location = new T.Vector3(x*width*.46,y*height*.38,z*depth*.46);
    if (exposed.x) location.x = exposed.x*width/2;
    if (exposed.y) location.y = exposed.y*height/2;
    if (exposed.z) location.z = exposed.z*depth/2;
    const terminal = new T.Group();
    terminal.position.copy(location);
    terminal.quaternion.setFromUnitVectors(frontAxis,exposed);
    device.add(terminal);
    if (kind==='mount') {
      piece(terminal,[width*.43,depth*.25,.05],[0,0,.031],colors.metal);
      for (const x of [-width*.15,width*.15]) {
        piece(terminal,[.08,.08,.035],[x,0,.066],colors.frame);
      }
    } else if (kind==='power-plug') {
      piece(terminal,[.44,.30,.045],[0,0,.026],colors.frame);
      if (connector==='EU') {
        for (const x of [-.13,.13]) {
          piece(terminal,[.035,.20],[x,0,.13],colors.metal,16).rotation.x = Math.PI/2;
        }
      } else {
        const pins = connector==='UK' ? [[-.15,-.06,Math.PI/2],[.15,-.06,Math.PI/2],[0,.095,0]]
          : [[-.13,0,connector==='AU' ? -.32 : 0],[.13,0,connector==='AU' ? .32 : 0]];
        for (const [x,y,angle] of pins) {
          const pin = piece(terminal,[.044,.11,.20],[x,y,.13],colors.metal);
          pin.rotation.z = angle;
        }
      }
    } else if (kind==='button') {
      piece(terminal,[.038,.022],[0,0,.045],colors.dark,16).rotation.x = Math.PI/2;
    } else if (kind!=='radio') {
      const pitch = kind==='antenna' ? .29 : .26;
      for (let port=0;port<count;port++) {
        const x = (port-(count-1)/2)*pitch;
        if (kind==='dc' || (kind==='antenna' && !connector?.startsWith('DART'))) {
          const radius = kind==='dc' ? .064 : .082;
          piece(terminal,[radius,.073],[x,0,.042],colors.metal,14).rotation.x = Math.PI/2;
          piece(terminal,[radius*.52,.02],[x,0,.088],colors.dark,14).rotation.x = Math.PI/2;
        } else {
          const wide = kind==='sfp' || kind==='antenna';
          const height = kind==='usb' || kind==='disabled' ? .078 : wide ? .10 : .137;
          frontPort(terminal,x,0,.043,wide ? .255 : .208,height);
        }
      }
    }
    return location.addScaledVector(exposed,.105).toArray();
  });
}

const phoneIncline = .25;
const deskPhoneSize = ({widthInches,depthInches,heightInches}) =>
  [widthInches*.33,heightInches*.33,depthInches*.33];

function deskPhoneDevice(device,phone) {
  const [width,height,depth] = deskPhoneSize(phone);
  const bodyHeight = height*.41;
  const deck = new T.Group();
  deck.rotation.x = phoneIncline;
  deck.updateMatrix();
  device.add(deck);
  const deckColor = 0x333e44;
  const handsetColor = 0x242f34;
  const keyColor = 0x52636a;
  const screenColor = phone.display.color ? 0x39708b : 0x8a9f9e;
  function rounded(parent,size,position,color,radius) {
    const mesh = new T.Mesh(new RoundedBoxGeometry(...size,3,radius),
      new T.MeshStandardMaterial({color,roughness:.75}));
    mesh.position.set(...position);
    parent.add(mesh);
  }
  rounded(deck,[width,bodyHeight,depth],[0,0,0],handsetColor,.09);
  rounded(deck,[width*.96,bodyHeight*.37,depth*.96],[0,bodyHeight*.39,0],deckColor,.055);
  const top = bodyHeight*.58;
  const [pixelsWide,pixelsHigh] = phone.display.resolution;
  const screenWidth = phone.display.diagonal*.33*pixelsWide/Math.hypot(pixelsWide,pixelsHigh);
  const screenDepth = screenWidth*pixelsHigh/pixelsWide;
  const screenX = width*.102;
  const screenZ = -depth*.198;
  rounded(deck,[screenWidth+.12,.045,screenDepth+.12],[screenX,top,screenZ],colors.dark,.035);
  piece(deck,[screenWidth,.015,screenDepth],[screenX,top+.029,screenZ],screenColor);
  for (const [index,span] of [.54,.38,.66].entries()) {
    piece(deck,[screenWidth*span,.006,.025],
      [screenX-screenWidth*(.43-span/2),top+.039,screenZ+(index-1)*screenDepth*.24],colors.light);
  }
  if (phone.lineKeySide==='right') {
    for (let index=0;index<phone.lineKeys;index++) {
      piece(deck,[.088,.026,.054],[width*.415,top+.018,depth*(-.40+(index+.5)*.77/phone.lineKeys)],keyColor);
    }
  } else {
    const sides = phone.lineKeySide==='left' ? [-1] : [-1,1];
    const keysPerSide = phone.lineKeys/sides.length;
    for (const side of sides) {
      for (let index=0;index<keysPerSide;index++) {
        piece(deck,[.088,.026,.054],
          [screenX+side*(screenWidth/2+.105),top+.018,
            screenZ+(.5+index-keysPerSide/2)*screenDepth/keysPerSide],keyColor);
      }
    }
  }
  for (let row=0;row<4;row++) {
    for (let column=0;column<3;column++) {
      rounded(deck,[width*.088,.034,depth*.056],
        [screenX+(column-1)*width*.108,top+.023,depth*(.13+row*.071)],keyColor,.012);
    }
  }
  const navigation = phone.display.touch ? .064 : .14;
  piece(deck,[navigation,.027],[screenX,top+.026,depth*.033],colors.dark,24);
  piece(deck,[navigation*.50,.02],[screenX,top+.046,depth*.033],keyColor,20);
  const baseX = -width*.341;
  rounded(deck,[width*.137,height*.36,depth*.66],[baseX,top+.12,depth*.02],handsetColor,.09);
  for (const side of [-1,1]) {
    rounded(deck,[width*.219,height*.51,depth*.216],[baseX,top+.116,side*depth*.29],handsetColor,.095);
  }
  piece(deck,[width*.34,.018,.027],[screenX,top-.018,depth*.499],colors.sky);
  for (const x of [-width*.19,width*.19]) {
    const foot = piece(device,[width*.095,.10,depth*.30],[x,-height*.54,depth*.20],handsetColor);
    foot.rotation.x = -.55;
  }
  piece(device,[width*.47,.071,.18],[0,-height*.72,depth*.29],handsetColor);

  const frontAxis = new T.Vector3(0,0,1);
  return phone.features.map(({kind,side,x,z}) => {
    const outward = new T.Vector3(...deviceSideNormals[side]);
    const position = new T.Vector3(x*width*.46,0,z*depth*.46);
    if (side==='top') {
      position.y = top+.027;
      if (kind==='camera') {
        rounded(deck,[.23,.043,.12],[position.x,top+.034,position.z],colors.dark,.018);
        piece(deck,[.044,.014],[position.x,top+.061,position.z],colors.metal,18);
        piece(deck,[.028,.011],[position.x,top+.071,position.z],0x182c42,16);
      }
    } else {
      if (side==='bottom') position.y = -bodyHeight*.50;
      if (side==='right') position.x = width*.50;
      const jack = new T.Group();
      jack.position.copy(position);
      jack.quaternion.setFromUnitVectors(frontAxis,outward);
      deck.add(jack);
      if (kind==='dc') {
        piece(jack,[.061,.034],[0,0,.028],colors.metal,18).rotation.x = Math.PI/2;
        piece(jack,[.043,.023],[0,0,.050],colors.dark,18).rotation.x = Math.PI/2;
      } else if (kind==='rj45') {
        frontPort(jack,0,0,.030,.19,.14);
      } else {
        const narrow = kind==='usb-c';
        const usb = narrow || kind==='usb-a';
        const portWidth = narrow ? .128 : usb ? .174 : .127;
        const portHeight = narrow ? .044 : usb ? .065 : .104;
        piece(jack,[portWidth,portHeight,.044],[0,0,.026],colors.metal);
        piece(jack,[portWidth*.82,portHeight*.76,.018],[0,0,.051],colors.dark);
      }
    }
    return position.addScaledVector(outward,.10).applyMatrix4(deck.matrix).toArray();
  });
}

function opticalModuleDevice(device,{ports,form='qsfp-dd',connector='lc-duplex'}) {
  const sfp = form==='sfp';
  const width = sfp ? .47 : form==='qsfp' ? .63 : .70;
  const depth = sfp ? 1.93 : 2.45;
  const front = depth/2;
  piece(device,[width,.32,depth],[0,0,0],colors.metal);
  piece(device,[width*.95,.055,.97],[0,.187,-.24],colors.frame);
  for (const offset of [-.33,-.16,0,.16,.33]) {
    piece(device,[width*.064,.041,.86],[offset*width,.23,-.24],colors.metal);
  }
  piece(device,[width*.96,.29,.14],[0,0,front+.015],colors.frame);
  piece(device,[width*.72,.043,.41],[0,-.04,-front-.085],0x365c50);
  for (const offset of [-.28,-.19,-.094,0,.094,.19,.28]) {
    piece(device,[width*.039,.014,.15],[offset*width,-.008,-front-.215],0xb68b54);
  }
  const centers = ports===2 ? [-width*.23,width*.23] : [0];
  const socketWidth = width*(ports===2 ? .38 : connector==='lc-simplex' ? .43 : .78);
  for (const x of centers) {
    const mouth = front+.125;
    piece(device,[socketWidth,.19,.075],[x,0,mouth],colors.metal);
    piece(device,[socketWidth*.82,.138,.041],[x,0,mouth+.049],colors.dark);
    if (connector.startsWith('mpo')) {
      const count = connector==='mpo-16' ? 16 : 12;
      piece(device,[socketWidth*.68,.054,.024],[x,0,mouth+.072],colors.tray);
      for (let index=0;index<count;index++) {
        const offset = index/(count-1)-.5;
        piece(device,[socketWidth*.017,.014],[x+socketWidth*.59*offset,0,mouth+.086],colors.metal,8).rotation.x = Math.PI/2;
      }
    } else if (connector==='rj45') {
      for (let contact=0;contact<8;contact++) {
        piece(device,[socketWidth*.046,.028,.017],[x+socketWidth*.091*(contact-3.5),.038,mouth+.075],0xb68b54);
      }
      piece(device,[socketWidth*.26,.027,.031],[x,-.064,mouth+.069],colors.dark);
    } else {
      const offsets = connector==='lc-simplex' ? [0] : [-.23,.23];
      for (const offset of offsets) {
        piece(device,[socketWidth*.102,.048],[x+socketWidth*offset,0,mouth+.070],colors.tray,16).rotation.x = Math.PI/2;
      }
    }
  }
  return [...centers.map(x=>[x,0,front+.335]),[0,.04,-front-.365]];
}

function appliance(device, form) {
  if (form === 'embedded') return embeddedModule(device);
  if (form === 'headset') {
    const headband = new T.Mesh(
      new T.TorusGeometry(.94,.075,12,36,Math.PI),
      new T.MeshStandardMaterial({color:colors.frame,roughness:.73,metalness:.14}),
    );
    headband.position.y=.16;
    device.add(headband);
    for (const side of [-1,1]) {
      piece(device,[.12,.45,.18],[side*.94,-.04,0],colors.metal);
      piece(device,[.45,.24],[side*.96,-.45,0],colors.body,28).rotation.z=Math.PI/2;
      piece(device,[.40,.29],[side*.84,-.45,0],colors.dark,28).rotation.z=Math.PI/2;
    }
    const boom=piece(device,[.68,.08,.07],[-.63,-.58,.27],colors.frame);
    boom.rotation.y=-.6;
    piece(device,[.18,.11,.12],[-.34,-.58,.47],colors.light);
    return [[1.06,-.54,.30],[-.32,-.51,.54],[-1.05,-.42,.40],[.96,.16,.14]];
  }
  if (form === 'ap' || form === 'outdoorAp' || form === 'sensor') {
    const outdoor = form === 'outdoorAp';
    const width = form === 'sensor' ? 1.65 : 2.27;
    piece(device,[width,.19,1.91],[0,-.08,0],colors.frame);
    piece(device,[width+.13,.25,2.03],[0,.105,0],colors.light);
    if (outdoor) for (let n=0;n<10;n++) piece(device,[.058,.09,1.78],[-.98+n*.215,.25,0],colors.metal);
    for (const x of [-.44,-.22,0,.22,.44]) {
      piece(device,[.115,.011,.034],[x,.238,.2],colors.sky);
    }
    frontPort(device,-.37,-.095,1,.30,.16);
    return [[-.37,-.095,1.10],[0,.26,.25]];
  }
  if (form === 'rugged') {
    piece(device,[1.57,1.91,.74],[0,0,0],colors.frame);
    for (let n=0;n<9;n++) piece(device,[1.56,.036,.8],[0,-.83+n*.206,0],colors.tray);
    piece(device,[1.27,1.78,.12],[0,0,.423],colors.face);
    for (const x of [-.25,.25]) for (const y of [-.56,-.26,.06,.36]) frontPort(device,x,y,.49,.32,.19);
    frontPort(device,-.25,.67,.49,.28,.14);
    frontPort(device,.28,.67,.49,.28,.14);
    return [[-.25,.06,.56],[.25,.36,.56],[-.25,.67,.56],[.28,.67,.56]];
  }
  if (form === 'transceiver') {
    piece(device,[2.52,.35,.68],[0,0,0],colors.metal);
    piece(device,[1.77,.05,.53],[-.29,.175,0],colors.face);
    piece(device,[.21,.34,.57],[1.27,0,0],colors.frame);
    piece(device,[.16,.127,.49],[-1.33,0,0],colors.amber);
    for (const z of [-.115,.115]) piece(device,[.06,.13,.13],[1.397,0,z],colors.dark);
    piece(device,[.065,.4,.65],[1.44,0,0],colors.sky);
    return [[-1.43,.026,0],[1.48,.02,0]];
  }
  if (form === 'camera') {
    piece(device,[2.76,.67,.63],[0,0,0],colors.light);
    piece(device,[2.63,.47,.09],[0,0,.35],colors.frame);
    const lens = piece(device,[.19,.08],[0,0,.41],colors.dark,24);
    lens.rotation.x=Math.PI/2;
    const glass = piece(device,[.112,.036],[0,0,.469],colors.sky,24);
    glass.rotation.x=Math.PI/2;
    frontPort(device,-.73,-.10,.38,.27,.14);
    return [[-.73,-.10,.47],[0,0,.50]];
  }
  if (form === 'room') {
    piece(device,[3.6,1.98,.19],[0,0,0],colors.frame);
    piece(device,[3.47,1.83,.074],[0,0,.12],colors.dark);
    piece(device,[3.33,1.69,.014],[0,0,.166],colors.tray);
    for (const x of [-1.26,0,1.26]) {
      piece(device,[.77,.55,.02],[x,.115,.18],colors.face);
      piece(device,[.24,.11,.021],[x,.014,.196],colors.sky);
    }
    piece(device,[2.89,.12,.44],[0,-1,0],colors.frame);
    return [[1.32,-.75,.19],[-1.32,-.75,.19],[0,.90,.22]];
  }
  if (form === 'phone') {
    const body = piece(device,[2.12,.30,1.76],[0,0,0],colors.frame);
    body.rotation.x=.12;
    piece(device,[1.15,.07,.65],[.35,.16,-.40],colors.face);
    piece(device,[1.02,.018,.51],[.35,.20,-.40],colors.sky);
    piece(device,[.36,.27,1.52],[-.74,.22,0],colors.body);
    for (let x=0;x<3;x++) for(let z=0;z<4;z++) piece(device,[.15,.043,.124],[.06+x*.24,.17,.05+z*.16],colors.metal);
    frontPort(device,.73,-.026,.91,.30,.14);
    frontPort(device,.24,-.026,.91,.23,.14);
    return [[.73,-.026,1],[.35,.26,-.4],[.24,-.026,1]];
  }
  for (let n=0;n<3;n++) {
    const y=-.63+n*.53;
    piece(device,[2.61,.37,.98],[0,y,0],colors.frame);
    piece(device,[2.37,.06,.80],[0,y+.21,0],colors.body);
    for(let i=0;i<4;i++) piece(device,[.10,.026,.025],[-.93+i*.17,y,.52],colors.sky);
    piece(device,[.68,.049,.03],[.63,y,.508],colors.metal);
  }
  piece(device,[.06,1.25,.061],[-1.04,-.01,.56],colors.metal);
  piece(device,[.06,1.25,.061],[1.04,-.01,.56],colors.metal);
  return [[-.75,.43,.59],[.74,-.10,.59],[-.75,-.63,.59]];
}

const rackForms = new Set(['switch','router','chassis','coreChassis','aggregation','firewall','server','serverChassis','optical','compact','gateway']);
const logicalForms = new Set(['service','virtualRouter']);
const passiveForms = new Set(['service','virtualRouter','sensor','headset']);

export function createDeviceModel(container, onInspect, onView) {
  const renderer = new T.WebGLRenderer({antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.domElement.setAttribute('aria-label','Interactive device illustration');
  container.prepend(renderer.domElement);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(37,1,.1,50);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.minDistance = 2.7;
  controls.maxDistance = 13;
  controls.minPolarAngle = .20;
  controls.maxPolarAngle = 2.1;
  const render = () => renderer.render(scene,camera);
  controls.addEventListener('change',render);

  scene.add(new T.HemisphereLight(0xdaf1ff,0x4b5969,2.25));
  const light = new T.DirectionalLight(0xd1e8ff,3.4);
  light.position.set(2,5,5);
  scene.add(light);
  const fill = new T.DirectionalLight(0xa8c5fa,1.9);
  fill.position.set(-3,2,-4);
  scene.add(fill);
  const undersideLight = new T.DirectionalLight(0xc4def1,1.8);
  undersideLight.position.set(.5,-4,2);
  undersideLight.visible = false;
  scene.add(undersideLight);

  const model = new T.Group();
  const markerLayer = new T.Group();
  scene.add(model,markerLayer);
  const grid = new T.GridHelper(7,18,0x3b5c6c,0x253e4d);
  grid.position.y = -1.23;
  scene.add(grid);
  const markerGeometry = new T.SphereGeometry(.092,16,12);
  const normal = new T.MeshBasicMaterial({color:colors.sky});
  const selected = new T.MeshBasicMaterial({color:colors.amber});
  const cableMaterial = new T.MeshStandardMaterial({color:colors.amber,roughness:.48});
  const markers = [];
  const layerParts = [];
  let layout;
  let chassis;
  let faceplate;
  let accessPoint;
  let embedded;
  let opticalModule;
  let deskPhone;
  let handheld;
  let cable;
  let face = 'front';
  const caster = new T.Raycaster();
  const pointer = new T.Vector2();
  let dragStart;

  function resize() {
    const {clientWidth:w,clientHeight:h} = container;
    if (!w || !h) return;
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    pose(face);
  }
  function pose(side) {
    face=side;
    onView(side);
    const apSize = accessPoint && accessPointSize(accessPoint);
    const phoneSize = deskPhone && deskPhoneSize(deskPhone);
    const portableSize = handheld && handheldSize(handheld);
    const plateSize = faceplate && faceplateSize(faceplate);
    const standaloneModule = faceplate?.standaloneModule;
    const sensor = layout==='sensor' && plateSize;
    const fit = apSize ? Math.max(.78,apSize[0]/3.40,apSize[2]/3)
      : phoneSize ? Math.max(.69,phoneSize[0]/3.85,phoneSize[2]/3.85)
      : portableSize ? Math.max(.60,portableSize[1]/3.20)
      : embedded ? Math.max(.69,embedded.widthMm/146,embedded.depthMm/(embedded.expansion ? 87 : 122))
      : chassis ? Math.max(1,chassis.rackUnits*rackUnit/3.1)
      : opticalModule ? .82
      : sensor ? Math.max(.36,plateSize[0]/3.15,plateSize[1]/2.7,plateSize[2]/2.75)
      : standaloneModule ? Math.max(.25,plateSize[0]/3.1,plateSize[1]/1.55,plateSize[2]/4.15)
      : faceplate?.mounting ? Math.max(.52,plateSize[0]/3.6,plateSize[1]/2.6,plateSize[2]/3)
      : plateSize ? Math.max(.72,plateSize[0]/4.2,plateSize[1]/2.35,plateSize[2]/3.65) : 1;
    const viewScale = side==='bottom' ? (deskPhone ? 1.36 : 1.08) : 1;
    const distance = Math.max(1,1.32/camera.aspect) * fit * viewScale;
    const lowProfile = rackForms.has(layout) && !['chassis','coreChassis','serverChassis'].includes(layout);
    const front = handheld ? [1.05,.55,5.75] : deskPhone ? [2.5,4.1,5.6]
      : standaloneModule ? [1.7,1.26,5.62]
      : faceplate?.mounting ? [1.7,1.5,5.8] : [3,lowProfile?2.4:2.45,5.8];
    const rear = [-2.7,1.35,-5.9];
    const profile = embedded ? [.8,5.9,2.85] : accessPoint || deskPhone ? [1.2,5.4,2.9] : [1.85,4.75,4.65];
    const bottom = [1.25,-5.25,2.5];
    const right = sensor ? [4.9,1.3,3.8] : [6.1,1.3,2];
    const left = [-right[0],right[1],right[2]];
    camera.position.fromArray({front,rear,profile,bottom,left,right}[side]).multiplyScalar(distance);
    controls.target.set(0,accessPoint || deskPhone || handheld || embedded || sensor ? 0 : -.10,0);
    controls.minDistance = standaloneModule ? 1 : sensor ? 1.25 : 2.7;
    controls.maxDistance = Math.max(chassis || faceplate ? 21 : 13,camera.position.distanceTo(controls.target)*1.45);
    camera.far = Math.max(50,controls.maxDistance+15);
    camera.updateProjectionMatrix();
    controls.update();
    render();
  }
  function set(entry) {
    model.traverse(mesh => {
      mesh.geometry?.dispose();
      mesh.material?.dispose();
    });
    model.clear();
    markerLayer.remove(...markers);
    markers.length=0;
    layerParts.length=0;
    layout=entry.layout;
    chassis=entry.panel?.chassis;
    faceplate=entry.panel?.faceplate;
    accessPoint=entry.panel?.accessPoint;
    embedded=entry.panel?.embedded;
    opticalModule=entry.panel?.opticalModule;
    deskPhone=entry.panel?.deskPhone;
    handheld=entry.panel?.handheld;
    const bottomPorts = faceplate?.banks.some(bank=>bank.side==='bottom');
    const underside = accessPoint || deskPhone || handheld || embedded || bottomPorts;
    undersideLight.visible = Boolean(underside);
    grid.position.y = chassis ? -chassis.rackUnits*rackUnit/2-.12
      : faceplate ? -faceplateSize(faceplate)[1]/2-.12 : opticalModule ? -.28 : -1.23;
    controls.maxPolarAngle = underside ? 2.88 : 2.1;
    const positions = accessPoint ? accessPointDevice(model,accessPoint)
      : deskPhone ? deskPhoneDevice(model,deskPhone)
      : handheld ? handheldDevice(model,handheld)
      : opticalModule ? opticalModuleDevice(model,opticalModule)
      : embedded ? embeddedBoardDevice(model,embedded)
      : faceplate ? faceplateDevice(model,faceplate,layerParts)
      : rackForms.has(layout) ? rackDevice(model,layout,entry.panel) : appliance(model,layout);
    positions.slice(0,entry.interfaces.length).forEach((position,index) => {
      const marker = new T.Mesh(markerGeometry,normal);
      marker.position.fromArray(position);
      if (faceplate) {
        const bank = faceplate.banks[index];
        marker.scale.setScalar(bank?.markerScale ?? Math.min(.86,(faceplate.widthInches ?? 17.5)/14));
        if (faceplate.standaloneModule) marker.scale.multiplyScalar(.58);
        marker.visible = !bank?.layer;
      }
      if (handheld) marker.scale.setScalar(.48);
      if (accessPoint || deskPhone || opticalModule || embedded) marker.scale.setScalar(.67);
      marker.userData.index = index;
      markers.push(marker);
      markerLayer.add(marker);
    });
    grid.visible = !underside && layout!=='sensor' && !logicalForms.has(layout);
    const firstConnectionSide = embedded?.features[0]?.side ?? faceplate?.banks[0]?.side;
    pose(firstConnectionSide==='bottom' ? 'bottom' : accessPoint || embedded ? 'profile' : 'front');
  }
  function select(index, reframe = false) {
    const activeLayer = faceplate?.banks[index]?.layer;
    for (const {part,layer,covers} of layerParts) part.visible = layer ? layer===activeLayer : covers!==activeLayer;
    for (const [markerIndex, marker] of markers.entries()) {
      marker.material = markerIndex===index ? selected : normal;
      const bank = faceplate?.banks[markerIndex];
      marker.visible = bank?.layer ? bank.layer===activeLayer : !bank?.covers || bank.covers!==activeLayer;
    }
    if (cable) {
      scene.remove(cable);
      cable.geometry.dispose();
      cable = null;
    }
    const marker = markers[index];
    if (!marker) return;
    const endpoint = ['phone','room','camera','ap','outdoorAp'].includes(layout);
    const feature = (accessPoint ?? deskPhone ?? handheld ?? embedded)?.features[index];
    const bank = faceplate?.banks[index];
    const canPatch = !embedded && (opticalModule ? index<opticalModule.ports
      : handheld ? ['headset','usb-c'].includes(feature?.kind)
      : feature ? !['radio','mount','display','nfc','power-plug','button','disabled'].includes(feature.kind)
      : !chassis && !['accessory','drive','expansion','storage','camera','microphone','speaker','display','indicator','button','antenna','sim','vent','radio','mount','gland','disabled'].includes(bank?.role) &&
      !passiveForms.has(layout) && (bank || !endpoint || index===0));
    if (canPatch) {
      const start = marker.position.clone();
      const side = feature?.side ?? bank?.side ?? (start.z < 0 ? 'rear' : 'front');
      const outward = new T.Vector3(...deviceSideNormals[side]);
      if (deskPhone) outward.applyAxisAngle(new T.Vector3(1,0,0),phoneIncline);
      const end = start.clone().addScaledVector(outward,.60).add(new T.Vector3(layout === 'transceiver' ? .68 : .51,-.93,0));
      const curve = new T.CatmullRomCurve3([
        start, start.clone().addScaledVector(outward,.30),
        end.clone().add(new T.Vector3(-.05,.32,0)), end,
      ]);
      cable = new T.Mesh(new T.TubeGeometry(curve,26,.031,8,false),cableMaterial);
      scene.add(cable);
    }
    if (reframe) {
      const side = feature?.side ?? bank?.side ?? (layout === 'embedded' || (layout === 'ap' && marker.position.y > .18) ? 'top'
        : marker.position.z < -.2 ? 'rear' : 'front');
      pose(side==='top' ? 'profile' : side);
    }
    else render();
  }

  function pick(event) {
    const rect=renderer.domElement.getBoundingClientRect();
    pointer.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);
    caster.setFromCamera(pointer,camera);
    const candidate = caster.intersectObjects(markers.filter(marker=>marker.visible))[0];
    if (!candidate) return null;
    const occluder = caster.intersectObjects(model.children.filter(part=>part.visible))[0];
    return occluder && occluder.distance+.05 < candidate.distance ? null : candidate;
  }
  const canvas=renderer.domElement;
  canvas.addEventListener('pointerdown',event=>{dragStart=[event.clientX,event.clientY]});
  canvas.addEventListener('pointerup',event=>{
    if (!dragStart || Math.hypot(event.clientX-dragStart[0],event.clientY-dragStart[1])>6) return;
    const hit=pick(event);
    if (hit) onInspect(hit.object.userData.index);
  });
  canvas.addEventListener('pointermove',event=>{canvas.style.cursor=pick(event)?'pointer':'';});
  new ResizeObserver(resize).observe(container);
  resize();
  return {set,select,pose};
}
