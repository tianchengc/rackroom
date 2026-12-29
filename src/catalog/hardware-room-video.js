const roomBarSource = 'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/webex-room-series/webex-room-bar-ds.html';
const roomBarProSource = 'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/webex-room-series/room-bar-pro-ds.html';
const roomKitPlusSource = 'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/spark-room-kit-series/datasheet-c78-738752.html';
const roomKitEqSource = 'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/spark-room-kit-series/room-kit-eq-ds.html';
const roomKitProSource = 'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/webex-room-series/datasheet-c78-741052.html';
const roomKitProG2Source = 'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/webex-room-series/room-kit-pro-g2-ds.html';
const navigatorTableSource = 'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/webex-room-series/datasheet-c78-744227.html';
const navigatorWallSource = 'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/webex-room-series/datasheet-c78-744228.html';

function part(label, medium, note, connector, role, x, span, layout = {}) {
  return {
    instruction:[label,medium,note],
    bank:{side:'rear',count:1,connector,role,x,span,...layout},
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

function barFront({lenses, camera, microphone, speakers}) {
  return [
    part('Integrated camera',camera,
      'Frames people in the room for the outgoing video stream. In USB passthrough mode, the connected computer can use this camera.',
      'Camera lens','camera',0,lenses === 1 ? .11 : .18,{side:'front',count:lenses}),
    part('Integrated microphone array',microphone,
      'Picks up room speech for remote participants. Check local microphone levels before troubleshooting the media path.',
      'Microphone array','microphone',0,.10,{side:'front',y:-.70}),
    part('Integrated loudspeakers',speakers,
      'Play far-end audio through the bar. Confirm the active audio output before troubleshooting a quiet room.',
      'Speaker grille','speaker',0,.80,{side:'front',count:2}),
  ];
}

function lan(x, layout, link = '10/100/1000 Mbps') {
  return part('Room LAN uplink','RJ-45 · ' + link,
    'Connect the site network here for IP addressing, device registration, and meetings. Room peripherals have separate connections.',
    'RJ-45','data',x,.065,layout);
}

function navigator(x, layout, medium = 'RJ-45 · PoE output', note) {
  return part('Room Navigator',medium,
    note ?? 'Connect and power the directly paired touch controller. A powered and paired controller verifies the local room link.',
    'RJ-45','control',x,.07,layout);
}

function displays(count, x, span, mode = 'HDMI 2.0 · up to 4K at 60 Hz', layout) {
  return part('HDMI display outputs',count + ' × ' + mode,
    'Connect the primary display to output 1. Use additional outputs for the room layout and verify the input selected on each display.',
    'HDMI','video',x,span,{count,...layout});
}

function hdmiInput(count, x, span, note, layout) {
  return part('HDMI sources',count + ' × HDMI input',note,'HDMI','video',x,span,{count,...layout});
}

function laptopUsb(x, note, layout) {
  return part('Laptop passthrough','USB-C · DisplayPort Alternate Mode',note,'USB-C','video',x,.052,layout);
}

function usbA(count, x, span, note, layout) {
  return part('USB peripherals',count + ' × USB Type-A',note,'USB-A','peripheral',x,span,{count,...layout});
}

function serial(x, layout) {
  return part('Maintenance','Micro-USB serial',
    'Connect a local maintenance computer for supported service procedures.',
    'Micro-USB','console',x,.04,layout);
}

function micMiniJacks(count, x, span) {
  return part('Analog microphones',count + ' × 3.5 mm four-contact mini-jack',
    'Connect supported analog room microphones to extend voice pickup. Use the input meter to verify pickup locally.',
    '3.5 mm mini-jack','audio',x,span,{count});
}

function lineOut(x) {
  return part('Analog audio output','3.5 mm stereo line output',
    'Connect an active speaker system or compatible amplifier. The line connection carries audio to the amplifier.',
    '3.5 mm mini-jack','audio',x,.044);
}

function power(x, kind, detail, layout) {
  return part('Power input',detail,
    'Connect the Cisco specified power supply or mains cable for the unit. Confirm the codec has power before inspecting the peripheral links.',
    kind,'power',x,.095,layout);
}

function avPorts(count, x, span, budget, note, layout) {
  return part('Local AV peripheral network',count + ' × RJ-45 · ' + budget,note,
    'RJ-45','control',x,span,{count,...layout});
}

function cameras(count, x, span, layout) {
  return part('Camera control',count + ' × RJ-45 Ethernet',
    'Connect compatible cameras for control. Patch the separate video output from the camera into the assigned codec video input.',
    'RJ-45','control',x,span,{count,...layout});
}

function audioTerminal(count, label, x, span, note, layout) {
  return part(label,count + ' × Euroblock',note,
    'Euroblock terminal block','audio',x,span,{count,...layout});
}

function antennas(label, x, span, medium, layout) {
  return part(label,medium,
    'Attach the supplied antennas on the radio-equipped version. Follow the connector labels for Wi-Fi and Bluetooth.',
    'SMA antenna','radio',x,span,layout);
}

function navigatorParts(screenNote, statusLabel, statusNote) {
  return [
    part('Touch display','10.1-inch capacitive LCD · 1920 × 1200',screenNote,
      'Touch display','display',0,.83,{side:'front'}),
    part('Network and power','1 × RJ-45 · 100 Mbps · 802.3af Class 0 PoE input',
      'One cable powers the panel and carries its data. Use a supported room endpoint port for direct pairing or the site PoE LAN for remote pairing or standalone operation.',
      'RJ-45','data',.15,.105,{y:-.82}),
    part('Maintenance','Micro-USB service port',
      'Use the recessed Micro-USB port for supported debug and service procedures.',
      'Micro-USB','console',-.08,.066,{y:-.82}),
    part('Factory reset','Recessed service control',
      'Service access for resetting the panel configuration, including its pairing.',
      'Status pinhole','button',-.21,.025,{y:-.82}),
    part(statusLabel,'Integrated indicator light',statusNote,
      'Status LED','indicator',-.84,.042,{side:'front',y:-.98}),
  ];
}

const barLaptop = 'Use a video-capable USB-C cable for laptop presentations, or select the bar as the camera, microphone, and speakers in the laptop meeting app.';
const codecLaptop = 'Connect a compatible computer for content sharing or to use the room cameras and audio from its meeting app.';
const usbAudio = 'Connect a compatible USB audio device, touch display control cable, or other supported room accessory.';

export const roomVideoHardwareModels = [
  model('room-bar','room-bar-standard','Cisco Room Bar',
    'Equip a small meeting room with a single video bar and one or two HDMI displays. Trace the room LAN, display, and touch controller separately.',
    roomBarSource,{widthInches:21,heightInches:3.2,depthInches:2.5,videoBar:true},[
      ...barFront({lenses:1,camera:'Single wide-angle camera',microphone:'4-element beamforming array',speakers:'Stereo loudspeakers'}),
      micMiniJacks(1,-.83,.055),
      power(-.69,'DC','12 V DC · external 86 W adapter'),
      displays(2,-.39,.17),
      hdmiInput(1,-.14,.068,'Connect a laptop or another content source by HDMI. To use the bar as a laptop camera and microphone, connect USB-C.'),
      laptopUsb(-.01,barLaptop),
      serial(.14),
      usbA(1,.33,.066,usbAudio),
      lan(.53,{},'100/1000 Mbps'),
      navigator(.72,{},'RJ-45 · PoE output',
        'Connect and power the directly paired touch controller. This physical port can also support an IP microphone in a compatible room setup.'),
    ]),
  model('room-bar','room-bar-pro','Cisco Room Bar Pro',
    'Equip a medium meeting room with a dual-camera bar, up to three displays, and extensions for local microphones or another camera.',
    roomBarProSource,{widthInches:37.8,heightInches:4.3,depthInches:3.5,videoBar:true},[
      ...barFront({lenses:2,camera:'Wide-angle and telephoto lenses',microphone:'16-element beamforming array',speakers:'Three-channel loudspeaker system'}),
      power(-.86,'AC','100–240 V AC · internal power supply'),
      displays(3,-.62,.19),
      hdmiInput(1,-.39,.064,'Connect an HDMI presentation source or a supported external camera as documented for the room configuration.'),
      laptopUsb(-.26,barLaptop),
      usbA(2,-.08,.115,usbAudio),
      lan(.10),
      navigator(.23,{},'RJ-45 · 802.3af PoE out'),
      avPorts(2,.42,.13,'802.3af PoE',
        'Connect supported IP microphones or AV devices. Each port provides up to 15.4 W. Plan an external PoE switch when more connections are required.'),
      lineOut(.60),
      micMiniJacks(2,.73,.095),
      serial(.86),
    ]),
  model('room-kit','codec-plus','Cisco Codec Plus',
    'Identify the codec used in existing Room Kit Plus systems. The camera uses separate Ethernet control and HDMI video links.',
    roomKitPlusSource,{widthInches:14.1,heightInches:1.7,depthInches:5.6},[
      power(-.81,'DC','12 V DC · external adapter'),
      cameras(1,-.62,.085),
      lan(-.46),
      navigator(-.30),
      hdmiInput(3,-.07,.205,'Use input 1 for the main camera, including the Quad Camera. Inputs 2 and 3 can accept content sources or additional cameras.'),
      displays(2,.20,.135),
      part('USB connections','USB 2.0 · Type A and Type B',
        'Check the documented port purpose before connecting a compatible USB accessory.',
        'USB-A','peripheral',.38,.115,{count:2,connectors:['USB-B','USB-A']}),
      serial(.53),
      micMiniJacks(3,.67,.114),
      lineOut(.82),
    ]),
  model('room-kit','codec-eq','Cisco Codec EQ',
    'Build a meeting room around an external codec. Trace local PoE peripherals and displays independently of the LAN uplink.',
    roomKitEqSource,{widthInches:18.6,heightInches:1.7,depthInches:8},[
      antennas('Wi-Fi antennas',-.59,.65,'2 × RP-SMA',{count:2,y:.75}),
      antennas('Bluetooth antenna',.59,.05,'1 × RP-SMA',{y:.75}),
      power(-.83,'AC','100–240 V AC · internal power supply'),
      avPorts(3,-.58,.175,'802.3bt PoE++',
        'Connect compatible IP cameras, digital microphones, or room peripherals. The three ports share a 90 W budget with the touch controller port.'),
      navigator(-.37,{},'RJ-45 · 802.3bt PoE++ out'),
      lan(-.24),
      displays(3,-.015,.17),
      hdmiInput(3,.22,.17,'Use input 1 for a Cisco Quad Camera. Additional inputs can receive other cameras or presentation sources.'),
      laptopUsb(.38,codecLaptop),
      usbA(4,.54,.17,usbAudio),
      serial(.65),
      micMiniJacks(3,.77,.11),
      lineOut(.89),
    ]),
  model('room-kit','codec-pro','Cisco Codec Pro',
    'Integrate a larger room by tracing external cameras, multiple displays, and balanced analog audio to a rack-mountable codec.',
    roomKitProSource,{widthInches:17.1,heightInches:2.6,depthInches:9.1},[
      antennas('External antennas',-.91,.08,'2 × antenna connectors',{count:2,y:.65}),
      audioTerminal(6,'Balanced audio outputs',-.63,.27,
        'Send separate line-level outputs to amplifiers or an external audio system.',{y:.62}),
      audioTerminal(8,'Microphone and line inputs',-.02,.34,
        'Accept balanced analog microphones or line-level sources. Confirm the input mode and phantom power setting for each connection.',{y:.62}),
      part('Room control GPIO','6-pin Euroblock',
        'Connect supported external room controls using the documented pinout.',
        'Euroblock terminal block','control',.44,.068,{y:.62}),
      part('Serial room control','3-pin Euroblock COM',
        'Connect a compatible serial room-control system.',
        'Euroblock terminal block','control',.56,.066,{y:.62}),
      power(.81,'AC','100–240 V AC · internal power supply',{y:.62}),
      displays(3,-.78,.19,'HDMI 2.0 · up to 4K at 60 Hz',{y:-.56}),
      hdmiInput(5,-.47,.275,'Use inputs 1 and 2 for cameras as configured. Accept other cameras, computers, or content sources on inputs 3–5.',{y:-.56}),
      part('SDI camera input','1 × HD-BNC · 3G-SDI / HD-SDI',
        'Connect a compatible broadcast-style camera video feed. Camera control uses a separate connection.',
        'BNC','video',-.25,.055,{y:-.56}),
      usbA(2,-.105,.10,usbAudio,{y:-.56}),
      part('USB Type-B','USB 2.0 Type-B',
        'Use this connector for the supported host-side USB configurations described in the device guide.',
        'USB-B','peripheral',.04,.05,{y:-.56}),
      serial(.14,{y:-.56}),
      lan(.30,{y:-.56}),
      cameras(2,.49,.13,{y:-.56}),
      avPorts(1,.67,.065,'PoE','Connect a compatible local network peripheral, such as an IP microphone.',{y:-.56}),
      navigator(.81,{y:-.56}),
    ]),
  model('room-kit','codec-pro-g2','Cisco Codec Pro G2',
    'Integrate a large meeting room with IP cameras, powered microphones, HDMI sources, and a distinct high-speed peripheral uplink.',
    roomKitProG2Source,{widthInches:16.9,heightInches:2.6,depthInches:9.9},[
      power(-.87,'AC','100–240 V AC · internal power supply',{y:.58}),
      antennas('Wi-Fi antenna',-.71,.06,'1 × antenna connector',{y:.58}),
      avPorts(8,-.44,.31,'PoE, PoE+, and PoE++',
        'Attach IP cameras, microphones, or a Room Navigator. Check the 120 W shared budget across these eight ports.',{rows:2,y:-.12,rowSpacing:.40}),
      part('High-speed AV peripheral uplink','1 × RJ-45 · up to 10 GbE',
        'Connect a compatible local network for room peripherals. Use the separate room LAN port for registration and meeting traffic.',
        'RJ-45','control',-.22,.055,{y:-.58}),
      lan(-.105,{y:-.58}),
      displays(3,.10,.17,'HDMI output with audio and video',{y:-.58}),
      hdmiInput(5,.40,.25,'Connect cameras and presentation sources to the assigned HDMI inputs. Verify the local routing to each screen.',{y:-.58}),
      audioTerminal(2,'Balanced audio outputs',.18,.13,
        'Send analog line-level audio to a compatible amplifier or active speakers.',{y:.64}),
      audioTerminal(4,'Microphone and line inputs',.44,.19,
        'Connect balanced analog inputs, choosing microphone or line level and phantom power as needed.',{y:.64}),
      antennas('Wi-Fi and Bluetooth antenna',.62,.06,'1 × antenna connector',{y:.64}),
      laptopUsb(.60,codecLaptop,{y:-.58}),
      usbA(2,.73,.11,usbAudio,{y:-.58}),
      part('Programmable GPIO','Euroblock control connector',
        'Connect supported room-control signals using the documented pinout.',
        'Euroblock terminal block','control',.82,.075,{y:.64}),
      serial(.86,{y:-.58}),
    ]),
  {
    ...model('room-navigator','room-navigator-table','Cisco Room Navigator for Table',
      'Use the tabletop touch controller to run meetings or room controls. Its PoE connection can pair directly to a room endpoint or reach it across the local network.',
      navigatorTableSource,{widthInches:9.53,heightInches:6.42,depthInches:2.8,touchPanel:'table'},[
        ...navigatorParts('Join calls, change layout, or adjust the paired endpoint. The table stand supports two viewing positions.',
          'Status indicator','Check the panel indicator during startup or when reviewing the touch controller connection.'),
        part('Built-in microphone','Integrated microphone',
          'This microphone is part of the touch panel. Check the paired room endpoint and its selected inputs for meeting audio pickup.',
          'Microphone','microphone',.43,.042,{side:'front',y:-.96}),
      ]),
    path:['Room Navigator','Direct Ethernet link','Paired room endpoint'],
  },
  {
    ...model('room-navigator','room-navigator-wall','Cisco Room Navigator for Wall',
      'Mount the touch panel outside a room for booking, or inside for meeting controls. The wall bracket positions the display at a 15° tilt.',
      navigatorWallSource,{widthInches:9.53,heightInches:6.46,depthInches:2.75,touchPanel:'wall'},[
        ...navigatorParts('Use the panel to check room availability and book or check into a meeting. It can also serve as an in-room controller.',
          'Room availability light','In the default booking color scheme, green signals availability, yellow signals an upcoming reservation, and red signals an occupied room.'),
      ]),
    path:['Room Navigator','PoE access switch','Room scheduling service'],
  },
];
