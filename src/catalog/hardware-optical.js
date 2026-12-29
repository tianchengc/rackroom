const ncs1001Guide = 'https://www.cisco.com/c/en/us/td/docs/optical/ncs1001/hardware/installation/guide/hardware-install-guide/cisco-ncs1001-overview.html';
const ncs1002Guide = 'https://www.cisco.com/c/en/us/td/docs/optical/ncs1000/hardware-install-guide/hardware-install-guide/cisco-ncs1002-overview.html';
const ncs1004Guide = 'https://www.cisco.com/c/en/us/td/docs/optical/ncs1004/hardware/guide/b-ncs1004-hig/ncs1004-overview.html';
const ncs1010Guide = 'https://www.cisco.com/c/en/us/td/docs/optical/ncs1010/hardware/guide/b-ncs1010-hardware-guide/m-overview.html';
const ncs1014Guide = 'https://www.cisco.com/c/en/us/td/docs/optical/ncs1014/hardware/guide/b-ncs1014-hig/cisco-ncs1014-overview.html';
const ncs1020Guide = 'https://www.cisco.com/c/en/us/td/docs/optical/ncs1020/hardware/guide/b-ncs1020-hardware-guide/ncs-1020-overview.html';

function part(name, medium, note, connector, role, x, span, position = {}) {
  return {
    instruction:[name,medium,note],
    bank:{count:1,side:'front',connector,role,x,span,...position},
  };
}

function model(parentId, id, name, purpose, source, dimensions, parts) {
  return {
    parentId,
    product:{id,name,purpose,source},
    interfaces:parts.map(({instruction}) => instruction),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank}) => bank)}},
  };
}

function management(count, x, span, position = {}) {
  return part('Electrical management',`${count} × RJ-45 Ethernet`,
    'Attach the operations network for IP-based shelf management. On line systems with an interconnection link, use the designated interface when connecting another shelf.',
    'RJ-45','management',x,span,{count,...position});
}

function opticalManagement(x, position = {}) {
  return part('Optical management','1 × Gigabit Ethernet SFP',
    'Fit a supported SFP to reach the operations network over fiber.',
    'SFP','management',x,.064,position);
}

function serialConsole(x, position = {}) {
  return part('Serial console','1 × RS-232 console',
    'Attach a serial terminal for initial setup or recovery without an IP management session.',
    'RJ-45','console',x,.056,position);
}

function usb(count, version, note, x, span, position = {}, name = 'USB service ports') {
  return part(name,`${count} × USB ${version} Type-A`,note,
    'USB Type-A','storage',x,span,{count,...position});
}

function power(x, span, position = {}) {
  return part('Redundant power supply bays','2 × field-replaceable AC or DC power modules',
    'Attach power feeds to the installed supply type. A redundant pair keeps the shelf powered when one feed or supply fails.',
    'Power bay','power',x,span,{count:2,...position});
}

function cooling(count, x, span, position = {}) {
  const label = position.side === 'rear' ? 'Rear cooling bays' : 'Front cooling bays';
  return part(label,`${count} × field-replaceable fan trays`,
    'These trays move cooling air through the shelf. Keep airflow paths clear while dressing cables.',
    'Fan module','expansion',x,span,{count,...position});
}

const passiveUsb = 'Connect Cisco optical breakout or mux/demux hardware for inventory and monitoring. The controller’s boot USB serves removable media.';
const bootUsb = 'Use the installed controller’s boot port for supported removable storage, software installation, or file transfer.';
const controllerUsb = 'Use supported USB media for the controller’s boot or file transfer operations.';
const transponderDimensions = {rackUnits:2,widthInches:17.4,depthInches:19,heightInches:3.5};
const transponderRear = [
  power(-.61,.32,{side:'rear',moduleHeight:.79}),
  cooling(3,.23,.50,{side:'rear',moduleHeight:.79}),
];

function timing({gps, pulse, tod, ptp, udc}) {
  return [
    part('GPS timing','1 × GPS antenna RF input',
      'Connect the antenna feed when the shelf needs GPS as a clock reference.',
      'Coax','timing',gps.x,.055,gps),
    part('Frequency and pulse timing','1 × 10 MHz and 1 × 1 PPS coax',
      'Exchange frequency and one-pulse-per-second reference signals with external timing equipment.',
      'Coax','timing',pulse.x,.104,{count:2,...pulse}),
    part('Time of day','1 × RJ-45 Time of Day',
      'Send or receive a time-of-day reference for network synchronization.',
      'RJ-45','timing',tod.x,.056,tod),
    part('Optical timing','2 × Gigabit Ethernet SFP',
      'Use these SFP ports for Precision Time Protocol (PTP) or Synchronous Ethernet (SyncE) timing.',
      'SFP','timing',ptp.x,.103,{count:2,...ptp}),
    part('User data channel',`${udc.count} × Gigabit Ethernet SFP`,
      'Connect an optical user data channel to exchange auxiliary data across the optical network.',
      'SFP','management',udc.x,udc.count===2 ? .105 : .206,udc),
  ];
}

const ncs1014Controller = [
  usb(2,'2.0','Connect supported USB media or attach a Cisco passive optical patch panel.',.68,.108,{y:-.03}),
  serialConsole(.71,{y:-.53}),
  management(2,.45,.074,{rows:2,y:-.38,rowSpacing:.183}),
  part('Optical timing','2 × Gigabit Ethernet SFP',
    'Connect Precision Time Protocol (PTP) or Synchronous Ethernet (SyncE) timing equipment.',
    'SFP','timing',.45,.080,{count:2,rows:2,y:.30,rowSpacing:.159}),
  part('GPS timing','1 × GPS antenna RF input',
    'Connect the antenna feed when the shelf needs GPS as a clock reference.',
    'Coax','timing',.66,.058,{y:.60}),
];

const ncs1014Rear = [
  ...transponderRear,
  part('Backup SSD','1 × field-replaceable solid-state drive',
    'Stores a copy of the IOS XR image and configuration to support controller recovery.',
    'SSD bay','expansion',.85,.075,{side:'rear',moduleHeight:.79}),
];

export const opticalHardwareModels = [
  model('ncs1000','ncs1001-k9','NCS 1001',
    'Build a point-to-point dense wavelength-division multiplexing (DWDM) line between data centers. The shelf can amplify the span and use an optical protection module to select a working or protection path.',
    ncs1001Guide,{rackUnits:1,widthInches:17.44,depthInches:23.64},[
      part('Optical module bays','3 × field-replaceable module positions',
        'Install optical amplifiers as needed. In a protected section, slot 1 holds the protection amplifier, slot 2 the protection switch, and slot 3 the working amplifier. Line and common fibers terminate on the installed modules.',
        'Optical module bay','expansion',-.31,.64,{count:3,moduleHeight:.75}),
      part('User data channels','3 × Gigabit Ethernet RJ-45',
        'Each interface is associated with one optical slot. A supported amplifier transports user traffic over the optical service channel.',
        'RJ-45','management',.44,.145,{count:3,y:.43}),
      usb(4,'2.0','Use the USB ports for supported service functions.',.46,.16,{y:-.45}),
      management(1,.66,.055,{y:.42}),
      opticalManagement(.81,{y:.42}),
      serialConsole(.82,{y:-.44}),
      part('Controller and SSD','1 × rear controller and storage module',
        'The controller runs IOS XR. The SSD holds the system software and configuration.',
        'Controller bay','expansion',-.70,.28,{side:'rear',moduleHeight:.72}),
      cooling(4,-.10,.34,{side:'rear',moduleHeight:.72}),
      power(.63,.33,{side:'rear',moduleHeight:.72}),
    ]),
  model('ncs1000','ncs1002-k9','NCS 1002',
    'Aggregate Ethernet client links onto coherent wavelengths for inter-data-center transport. This fixed muxponder has four independent slices, each with five client cages and two line cages.',
    ncs1002Guide,{rackUnits:2,widthInches:17.4,depthInches:23.5,heightInches:3.45},[
      part('Client optical cages','20 × QSFP+ or QSFP28',
        'Attach supported 10, 40, or 100 GbE client optics or a supported breakout. Plan the Ethernet links within the five client cages on each slice.',
        'QSFP28','data',-.17,.56,{count:20,rows:2}),
      part('DWDM trunk cages','8 × CFP2 coherent optics',
        'Use supported coherent transceivers to carry the combined client traffic over the optical line. Two trunk cages belong to each independent slice.',
        'CFP2','data',.66,.24,{count:8,rows:2}),
      management(1,-.83,.063,{y:.49}),
      usb(1,'2.0','Use the front service port for platform management.',-.70,.058,{y:.49}),
      part('System Admin console','1 × RJ-45 serial console',
        'Connect a serial terminal for local access to the System Admin plane.',
        'RJ-45','console',-.84,.062,{y:-.43}),
      part('IOS XR console','1 × RJ-45 serial console',
        'Connect a serial terminal for local access to the IOS XR plane.',
        'RJ-45','console',-.70,.062,{y:-.43}),
      part('ETH1 optical management','1 × Gigabit Ethernet SFP',
        'Connect this rear management interface to a fiber operations network.',
        'SFP','management',-.90,.060,{side:'rear',y:.52}),
      part('ETH2 electrical Ethernet','1 × RJ-45 Ethernet',
        'Connect the rear electrical management interface to the operations network.',
        'RJ-45','management',-.76,.058,{side:'rear',y:.52}),
      cooling(3,-.11,.48,{side:'rear',y:.42,moduleHeight:.38}),
      part('Controller and SSD','1 × rear CPU and storage module',
        'Provides the control plane and storage for the shelf software.',
        'Controller bay','expansion',.69,.23,{side:'rear',y:.43,moduleHeight:.38}),
      power(0,.78,{side:'rear',y:-.50,moduleHeight:.38}),
    ]),
  model('ncs1000','ncs1004','NCS 1004',
    'Transpond metro, long-haul, or subsea traffic through a modular four-slot optical shelf. A transponder card takes in Ethernet or OTN clients and sends their traffic over a coherent DWDM line.',
    ncs1004Guide,transponderDimensions,[
      part('Transponder line-card bays','4 × field-replaceable slots',
        'Choose compatible C-band, L-band, or OTN transponder cards for the optical design. The installed card determines the client and trunk interfaces.',
        'Line-card bay','expansion',-.27,.64,{count:4,rows:2,rowSpacing:.43,moduleHeight:.38}),
      usb(2,'3.0',controllerUsb,.45,.11,{y:-.36}),
      serialConsole(.63,{y:.39}),
      management(2,.63,.11,{y:-.36}),
      opticalManagement(.74,{y:-.36}),
      ...transponderRear,
    ]),
  model('ncs1010','ncs1010-sa','NCS 1010 shelf',
    'Build an open DWDM line for coherent router optics or a transponder. Each shelf provides one optical direction when fitted with a ROADM line card, or extends a span when fitted with an in-line amplifier.',
    ncs1010Guide,{rackUnits:3,widthInches:17.5,depthInches:8.7,heightInches:5.1},[
      part('Optical line-card bay','1 × Optical Line Terminal or In-Line Amplifier',
        'An Optical Line Terminal connects line fiber and routes wavelengths toward add/drop and express paths. An In-Line Amplifier compensates for span loss. Check the chosen card for its LC and MPO connectors.',
        'Optical line-card bay','expansion',.69,.26,{moduleHeight:.78}),
      power(-.81,.16,{rows:2,y:-.30,rowSpacing:.30,moduleHeight:.27}),
      cooling(2,.01,.42,{rows:2,y:-.30,rowSpacing:.32,moduleHeight:.28}),
      part('Controller bay','1 × field-replaceable controller',
        'Runs IOS XR and exchanges control traffic internally with the External Interface Timing Unit.',
        'Controller bay','expansion',-.54,.12,{y:-.42,moduleHeight:.52}),
      usb(1,'3.0',bootUsb,-.54,.064,{y:.01},'Controller boot USB'),
      serialConsole(-.49,{y:.85}),
      management(3,-.18,.17,{y:.85}),
      usb(3,'2.0',passiveUsb,.21,.17,{y:.85},'Passive module USB'),
      ...timing({
        gps:{x:-.88,y:.86},pulse:{x:-.71,y:.86},tod:{x:-.84,y:.48},
        ptp:{x:-.58,y:.48},udc:{x:-.30,y:.48,count:2},
      }),
    ]),
  model('ncs1000','ncs1014','NCS 1014',
    'Combine optical transponders and line-system cards in a 2 RU shelf. Choose cards for coherent transmission, wavelength add/drop, or terminal amplification as the route requires.',
    ncs1014Guide,transponderDimensions,[
      part('Optical line-card bays','4 × single-slot positions',
        'Install supported transponders, optical amplifiers, or colorless mux/demux cards. Follow the selected card’s faceplate to identify client, trunk, common, or add/drop fiber.',
        'Line-card bay','expansion',-.27,.64,{count:4,rows:2,rowSpacing:.43,moduleHeight:.38}),
      ...ncs1014Controller,...ncs1014Rear,
    ]),
  model('ncs1000','ncs1014-2','NCS 1014-2',
    'Use the NCS 1014 chassis variant for double-width OXP2 optical transponder cards. It can ship with a divider and four single-slot fillers for a standard single-slot deployment.',
    ncs1014Guide,transponderDimensions,[
      part('Double-width optical line-card bays','2 × OXP2 positions with divider removed',
        'An OXP2 card occupies two adjacent single-width positions and provides its own OSFP client and trunk cages. Cisco also documents a divider-equipped configuration for four single-slot cards.',
        'Double-width line-card bay','expansion',-.27,.64,{count:2,rows:2,rowSpacing:.43,moduleHeight:.38}),
      ...ncs1014Controller,...ncs1014Rear,
    ]),
  model('ncs1010','ncs1020-sa','NCS 1020',
    'Build a higher-density optical line system for point-to-point, ring, or mesh networks. Optical terminals and colorless add/drop cards share a shelf while the IP routers and transponders source the wavelengths.',
    ncs1020Guide,{rackUnits:10,widthInches:17.75,depthInches:17.73,heightInches:17.34},[
      part('Optical Line Terminal bays','2 × Type 1 positions · slots 0–1',
        'Install the supported NCS 1010 optical line terminal cards to switch and amplify wavelengths. Line and express fibers connect to the selected card.',
        'Type 1 line-card bay','expansion',.60,.36,{count:2,rows:2,y:.61,rowSpacing:.244,moduleHeight:.219}),
      part('Colorless add/drop bays','8 × Type 2 positions · slots 2–9',
        'Install CCMD-16-C cards. Each card connects an optical line terminal to up to 16 LC add/drop pairs without assigning a fixed wavelength to each port.',
        'Type 2 line-card bay','expansion',0,.88,{count:8,rows:4,y:-.61,rowSpacing:.113,moduleHeight:.097}),
      part('Active and backup controller bays','2 × field-replaceable controller positions',
        'Use one active controller with a standby controller or a filler. The controllers are the shelf’s control plane.',
        'Controller bay','expansion',-.45,.139,{count:2,rows:2,y:.61,rowSpacing:.244,moduleHeight:.219}),
      usb(2,'3.0',bootUsb,-.42,.067,{rows:2,y:.69,rowSpacing:.244},'Controller boot USB'),
      part('Backup SSD','1 × front solid-state drive',
        'Holds a backup copy of the shelf software and configuration for controller recovery.',
        'SSD bay','expansion',-.89,.082,{y:.91,moduleHeight:.19}),
      cooling(4,.02,.26,{rows:4,y:.61,rowSpacing:.118,moduleHeight:.102}),
      serialConsole(-.66,{y:1.05}),
      part('Electrical management','5 × RJ-45 Ethernet in the pictured layout',
        'Use the management ports for IP administration or the interconnection link (ILINK) to reach another shelf. Cisco documents MGMT 3 and 4 as optical PTP SFP interfaces in the 24.2.11 guide.',
        'RJ-45','management',-.79,.144,{count:5,rows:3,y:.83,rowSpacing:.037}),
      usb(9,'2.0',passiveUsb,-.77,.155,{rows:3,y:.19,rowSpacing:.036},'Passive module USB'),
      ...timing({
        gps:{x:-.66,y:.89},pulse:{x:-.66,y:.69,rows:2,rowSpacing:.031},
        tod:{x:-.84,y:.38},ptp:{x:-.70,y:.38},
        udc:{x:-.79,y:.56,count:4,rows:2,span:.129,rowSpacing:.033},
      }),
      cooling(4,0,.86,{side:'rear',rows:2,y:-.61,rowSpacing:.224,moduleHeight:.203}),
      power(.75,.21,{side:'rear',rows:2,y:.59,rowSpacing:.232,moduleHeight:.204}),
    ]),
];
