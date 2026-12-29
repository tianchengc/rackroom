const endpointDocs = 'https://www.cisco.com/en/us/products/collateral/collaboration-endpoints/';
const cameraGuide = 'https://www.cisco.com/c/dam/en/us/td/docs/telepresence/endpoint/camera/precisionhd/user_guide/cisco-conferencing-camera-guide.pdf';
const boardPro = endpointDocs+'webex-board/webex-board-pro-ds.html';
const boardG2 = endpointDocs+'webex-board/board-pro-g2-ds.html';
const boardG3 = endpointDocs+'webex-board/board-pro-g3-ds.html';
const deskMini = endpointDocs+'webex-desk-mini/webex-desk-mini.html';
const desk = endpointDocs+'webex-desk-series/webex-desk-ds.html';
const deskPro = endpointDocs+'webex-desk-pro/datasheet-c78-743105.html';
const deskProG2 = endpointDocs+'webex-desk-series/desk-pro-g2.html';
const eqx = endpointDocs+'spark-room-kit-series/room-kit-eqx-ds.html';

const cameraPath = ['People in the room','Camera','Room codec','Room LAN and meeting service','Remote participant'];
const boardPath = ['People, touchscreen, or cabled presenter','Board Pro','Room LAN','Meeting service','Remote participant'];
const deskPath = ['Desk user or attached laptop','Desk device','Site LAN or laptop network','Meeting service'];
const eqxPath = ['Meeting participants','Quad Camera and room audio','Integrated Codec EQ','Room LAN','Meeting service'];

function port(label,medium,note,connector,role,x,span,position={}) {
  return {instruction:[label,medium,note],bank:{side:'rear',count:1,connector,role,x,span,...position}};
}

function exhibit(parentId,id,name,purpose,source,path,dimensions,parts) {
  return {parentId,product:{id,name,purpose,source},path,
    interfaces:parts.map(({instruction})=>instruction),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function cameraLens(count,medium,note,x=0,span=.25,position={}) {
  return port('Camera optics',medium,note,'Camera lens','camera',x,span,{side:'front',count,...position});
}

function microphone(medium,note,x=0,position={}) {
  return port('Integrated microphone array',medium,note,'Microphone array','microphone',x,.08,{side:'front',...position});
}

function speaker(medium,note,span=.80,position={}) {
  return port('Integrated loudspeakers',medium,note,'Speaker grille','speaker',0,span,{side:'front',count:2,...position});
}

function localControl(x,position={},medium='RJ-45 · Ethernet control') {
  return port('Camera control',medium,
    'Connect to the codec camera or AV network. This link carries control and camera updates. Trace the separate HDMI path if control responds but the image is missing.',
    'RJ-45','control',x,.09,position);
}

function dcInput(x,medium,position={}) {
  return port('Power input',medium,'Connect the specified Cisco power adapter and confirm device power before diagnosing signal paths.',
    'DC','power',x,.075,position);
}

function lan(x,position={}) {
  return port('Site LAN uplink','1 × RJ-45 · Gigabit Ethernet',
    'Use the approved access-network jack for IP addressing, device registration, and native calls. Verify this independently of local presentation and peripheral links.',
    'RJ-45','data',x,.066,position);
}

function hdmiIn(x,medium,note,position={}) {
  return port('HDMI input',medium,note,'HDMI','video',x,.076,position);
}

function hdmiOut(x,medium,note,position={}) {
  return port('HDMI output',medium,note,'HDMI','video',x,.076,position);
}

function laptop(x,medium,note,position={}) {
  return port('Laptop connection',medium,note,'USB-C','peripheral',x,.062,position);
}

function usbA(x,count,note,position={}) {
  return port('USB-A accessories',count+' × USB Type-A',note,'USB-A','peripheral',x,count*.065,{count,...position});
}

function maintenance(x,position={}) {
  return port('Maintenance','Micro-USB serial','Use this connector for the documented local service procedure.',
    'Micro-USB','console',x,.043,position);
}

const codecVideo = 'Connect to the assigned codec input. Check that the expected camera appears in local preview and in a remote call.';
const byod = 'Use a video-capable USB-C cable for display extension, touch forwarding, and local camera and audio passthrough to the laptop meeting app.';
const presentation = 'Connect a laptop for wired content or display extension. Use USB-C when the laptop app also needs the device camera and audio.';
const secondScreen = 'Connect the supported second display and select its corresponding input. Check room layout and local content independently of the meeting connection.';
const trackingLens = 'Use the motorized pan, tilt, and zoom controls to position the image. A responding control path does not verify the video path.';
const ptzBase = {y:-1.17};

function ptz(id,name,purpose,source,widthInches,heightInches,depthInches,optics,parts) {
  return exhibit('room-cameras',id,name,purpose,source,cameraPath,{widthInches,heightInches,depthInches,cameraShape:'flex'},[
    cameraLens(1,optics,trackingLens,0,.50,{y:.35}),...parts,
  ]);
}

const cameraModels = [
  exhibit('room-cameras','quad-camera','Cisco Quad Camera',
    'Frame participants with a four-lens camera. Trace Ethernet control, HDMI video, and local power as three separate paths.',
    cameraGuide,cameraPath,{widthInches:37.4,heightInches:4.7,depthInches:4.0,videoBar:true},[
      cameraLens(4,'One wide and three telephoto lenses',
        'The camera combines its sensors for framing and sends one video feed to the codec. Camera movement and software status can remain available over Ethernet while video is missing.',0,.21),
      microphone('Integrated array · speaker tracking','The array helps locate speakers for intelligent framing.',-.42,{y:-.72}),
      speaker('Integrated loudspeakers','Listen for far-end meeting audio and check the codec audio route.',.62,{spread:.72}),
      port('Subwoofer output','Dedicated subwoofer connection','Connect the documented optional audio equipment for this camera.',
        'Coax','audio',-.71,.066),
      port('Line input','3.5 mm mini-jack','Connect the codec line output when the installed design uses an analog feed to the camera loudspeakers.',
        '3.5 mm mini-jack','audio',-.57,.062),
      maintenance(-.42),
      usbA(-.26,1,'Use the connector only for documented camera accessory and service functions.'),
      hdmiOut(.03,'2 × HDMI · up to 1080p60',
        'Use camera HDMI output 1 to codec HDMI input 1 in the Room Kit EQ wiring. Read the socket numbers on the installed camera.',{count:2,span:.15}),
      localControl(.29),
      dcInput(.51,'12 V DC · external supply'),
    ]),
  ptz('precision-60-camera','Cisco Precision 60 Camera',
    'Find the two video output choices and the dedicated control Ethernet connection on this installed camera.',
    cameraGuide,10.56,5.98,6.4,'Pan-tilt-zoom · 10× optical',[
      port('SDI output','3G-SDI · BNC · up to 1080p60',
        'Run this secondary video feed to a compatible codec SDI input and keep the camera-control cable connected.',
        'BNC','video',-.62,.11,ptzBase),
      port('Reserved connector','DisplayPort · reserved',
        'Cisco labels this connector for future use. Use the documented HDMI or SDI outputs for the room camera.',
        'DisplayPort','disabled',-.34,.09,ptzBase),
      hdmiOut(-.10,'HDMI 1.4 · up to 1080p60',codecVideo,ptzBase),
      dcInput(.25,'12 V DC · 3 A',ptzBase),
      localControl(.60,ptzBase,'RJ-45 · 10/100 Mb/s'),
    ]),
  exhibit('room-cameras','speakertrack-60','Cisco SpeakerTrack 60',
    'Trace the two camera outputs and the Ethernet link from an installed speaker-tracking assembly to its codec.',
    cameraGuide,cameraPath,{widthInches:31.51,heightInches:11.5,depthInches:8.56,cameraShape:'dual'},[
      cameraLens(2,'Dual Precision 60 PTZ cameras',
        'The system can prepare a view on one camera while sending video from the other.',0,.68,{y:-.18}),
      microphone('Integrated tracking microphone panel','The microphone panel supplies location cues to the camera system.',0,{y:.68}),
      port('Camera power outputs','2 × DC · internal wiring',
        'The base powers the two installed cameras. Keep the internal leads seated during codec-side checks.',
        'DC','power',-.72,.15,{count:2,y:-.37}),
      dcInput(-.46,'12 V DC · 6.5 A',{y:-.37}),
      port('Internal camera control','2 × RJ-45 · camera control',
        'These two sockets connect the base to the mounted cameras. The separately labeled Ethernet jack connects to the codec.',
        'RJ-45','control',-.22,.15,{count:2,y:-.37}),
      port('Codec-facing control','1 × RJ-45 · Ethernet',
        'Connect the codec to this port for system control. The codec receives each HDMI feed directly from its camera.',
        'RJ-45','control',.07,.08,{y:-.37}),
      hdmiOut(.23,'2 × HDMI · one per camera',
        'Connect both camera HDMI outputs to the assigned video inputs on the compatible codec.',{count:2,span:.19,y:.54}),
      port('Microphone panel connection','Internal microphone-panel harness',
        'Keep the factory microphone connection intact. Verify tracking separately from the selected video output.',
        'Microphone block','control',.55,.16,{y:-.37}),
    ]),
  ptz('ptz-12','Cisco PTZ-12 Camera',
    'Identify the 1080p camera in an installed Codec Plus system and trace its local power, Ethernet control, and HDMI feed.',
    cameraGuide,6.02,6.14,6.02,'Motorized PTZ · 12× optical',[
      hdmiOut(-.42,'HDMI Type A · up to 1080p60',codecVideo,ptzBase),
      localControl(.03,ptzBase,'RJ-45 · 10/100 Mb/s'),
      dcInput(.47,'12 V DC · 1.4 A',ptzBase),
    ]),
  ptz('ptz-4k','Cisco PTZ 4K Camera',
    'Use optical zoom for a presenter or stage view. Inspect the codec-facing HDMI feed and the Ethernet camera control link separately.',
    cameraGuide,6.25,7,8,'Motorized PTZ · 20× optical',[
      hdmiOut(-.49,'HDMI Type A · 4K output',codecVideo,ptzBase),
      localControl(.02,ptzBase,'RJ-45 · VISCA over IP · PoE+ on supported setups'),
      dcInput(.49,'12 V DC · 3 A · optional local feed',ptzBase),
    ]),
  ptz('room-vision-ptz','Cisco Room Vision PTZ',
    'Use one powered Ethernet link for control and video on a compatible codec, or add HDMI for installations that require a direct video cable.',
    endpointDocs+'conferencing-cameras/room-vision-ptz-ds.html',6.5,7.7,6.93,'4K PTZ · 12× optical',[
      port('IP video, control, and power','RJ-45 · 100/1000 Mb/s · PoE+ input',
        'Connect to the supported AV network. This link supplies power and control and can carry the camera video on compatible RoomOS systems.',
        'RJ-45','control',-.35,.14,ptzBase),
      hdmiOut(.36,'HDMI 2.0 · up to 2160p30',
        'Use a supported codec input when the installation uses HDMI video. The Ethernet link remains responsible for power and camera control.',ptzBase),
    ]),
];

function touchDisplay(size,resolution,y=0) {
  return port('Touch display',size+'-inch · '+resolution,
    'Use the touchscreen for native meetings and room controls. In supported laptop connections it also works as an external display with touch forwarding.',
    'Touch display','display',0,.80,{side:'front',y});
}

function board(size,generation) {
  const first = generation===1;
  const third = generation===3;
  const bottom = {side:'bottom'};
  const name = 'Cisco Board Pro '+size+(first ? '' : ' G'+generation);
  const selection = first ? '4K wide and main lenses' : 'Dual 48 MP sensors · wide and main lenses';
  const purpose = first ? 'Trace the original Board Pro’s network, touch controller, and wired presentation connections.'
    : third ? 'Equip a collaboration space with an integrated board. Compare its site LAN, PoE controller, external PTZ links, and wired laptop connection.'
    : 'Use a second-generation interactive board. Find the extra camera-control socket and trace HDMI or USB-C presentation independently of meeting connectivity.';
  const source = first ? boardPro : third ? boardG3 : boardG2;
  return exhibit('board-pro','board-pro-'+size+(first ? '' : '-g'+generation),name,purpose,source,boardPath,
    {widthInches:size===55 ? 50.3 : 67.7,heightInches:size===55 ? 33.7 : 43.4,
      depthInches:size===55 ? 3.62 : 3.74,mounting:'Wall mount'},[
      touchDisplay(size,'4K LCD',-.03),
      cameraLens(2,selection,'The lenses provide room video to the integrated codec for meetings and supported USB camera mode.',0,.085,{y:1.17}),
      microphone('14-element beamforming array','Check local pickup and mute state before troubleshooting the network.',.62,{y:-1.12}),
      port('Room Navigator','RJ-45 · PoE output','Power and connect the local touch panel on the designated connector.',
        'RJ-45','control',-.83,.066,bottom),
      ...(!first ? [port('External room peripheral','RJ-45 · AV Ethernet',
        third ? 'Use a compatible external camera or other AV device. Room Vision PTZ can send video over IP or use a separate HDMI feed.'
          : 'Connect compatible room peripherals, such as the PTZ 4K control path. Connect the camera video to the assigned HDMI input.',
        'RJ-45','control',-.70,.066,bottom)] : []),
      lan(-.56,bottom),
      hdmiIn(-.42,'HDMI 2.0 · wired content or camera',presentation,bottom),
      laptop(-.27,'USB-C · 4K DisplayPort Alt Mode · up to 60 W charging',byod,bottom),
      hdmiOut(-.12,generation===2 ? '2 × HDMI 2.0 · external display outputs' : 'HDMI 2.0 · external display',
        secondScreen,generation===2 ? {...bottom,count:2,span:.13} : bottom),
      ...(!third ? [maintenance(.05,bottom)] : []),
      usbA(.19,1,'Connect a supported USB accessory.',bottom),
      port('External analog microphones','2 × 3.5 mm mini-jack · balanced microphone input',
        'Connect compatible room microphones and confirm the selected audio source locally.',
        '3.5 mm mini-jack','audio',.36,.11,{...bottom,count:2}),
      port('Line audio output','3.5 mm stereo mini-jack','Send audio to a supported active speaker or amplifier.',
        '3.5 mm mini-jack','audio',.53,.054,bottom),
      port('AC power','100–240 V AC · mains power','Power the board from its approved outlet. The local PoE output powers the associated peripheral.',
        'IEC C14','power',.74,.082,bottom),
    ]);
}

const boardModels = [1,2,3].flatMap(generation=>[55,75].map(size=>board(size,generation)));

function desktop(id,name,purpose,source,size,resolution,dimensions,optics,parts) {
  return exhibit('desk-series',id,name,purpose,source,deskPath,dimensions,[
    touchDisplay(size,resolution,-.03),
    cameraLens(optics.startsWith('Dual') ? 2 : 1,optics,
      'Check local preview or choose the Desk camera in the laptop meeting application.',0,.12,{y:1.17}),
    microphone('Built-in microphone array','Confirm pickup and mute state before diagnosing the native call or USB session.',.36,{y:-1.10}),
    ...parts,
  ]);
}

const deskLower = {y:-.68};
const deskModels = [
  desktop('desk-mini','Cisco Desk Mini',
    'Use the compact touch display for calls or as a USB-C laptop companion. The single Ethernet port serves the Desk Mini LAN connection.',
    deskMini,15.6,'1080p LCD',{widthInches:14.6,heightInches:16.25,depthInches:5.3},'Integrated camera with sliding shutter',[
      maintenance(-.22,{y:.26}),
      usbA(-.22,1,'Connect a supported USB headset or handset.',{y:.02}),
      lan(-.22,{y:-.22}),
      laptop(-.22,'USB-C · up to 1080p60 DisplayPort Alt Mode',byod,{y:-.49}),
      port('Mains input','100–240 V AC · inlet under the base',
        'Connect the power cord to the underside inlet. Verify that the unit is powered even when it is used as a laptop display.',
        'AC','power',.19,.092,{side:'bottom'}),
    ]),
  desktop('cisco-desk','Cisco Desk',
    'Use the 24-inch interactive desktop device for native meetings or wired laptop presentations.',
    desk,24,'1080p LCD',{widthInches:22.2,heightInches:18.7,depthInches:2.8,touchPanel:'table'},'Integrated camera with privacy shutter',[
      maintenance(-.56,deskLower),
      usbA(-.36,1,'Connect a supported USB headset or handset.',deskLower),
      lan(-.15,deskLower),
      hdmiIn(.06,'HDMI 2.0 · up to 1080p60',presentation,deskLower),
      laptop(.30,'USB-C · up to 1080p60 DisplayPort Alt Mode',byod,deskLower),
      dcInput(.56,'12 V DC · external 70 W adapter',deskLower),
    ]),
  desktop('desk-pro','Cisco Desk Pro',
    'Use its 27-inch 4K screen, separate PC Ethernet switchport, and external display connection to build a personal video workspace.',
    deskPro,27,'4K LCD',{widthInches:24.8,heightInches:20.1,depthInches:7.1,touchPanel:'table'},'Integrated wide-angle camera',[
      usbA(-.70,2,'Connect supported USB accessories behind the cable cover.',deskLower),
      maintenance(-.52,deskLower),
      hdmiOut(-.35,'HDMI 2.0 · up to 4Kp60 external display',secondScreen,deskLower),
      port('PC Ethernet','RJ-45 · 10/100/1000 Mb/s',
        'Connect a co-located PC to the integrated switch when the site design permits a shared LAN connection.',
        'RJ-45','data',-.18,.067,deskLower),
      lan(-.02,deskLower),
      hdmiIn(.16,'HDMI 2.0 · up to 4Kp60',presentation,deskLower),
      laptop(.35,'USB-C · 4K DisplayPort Alt Mode · up to 60 W charging',byod,deskLower),
      dcInput(.56,'External power supply · 200 W maximum',deskLower),
      port('Side USB-A headset','1 × USB Type-A','Connect a supported USB headset on the side of the device.',
        'USB-A','peripheral',-.12,.07,{side:'right',y:-.50}),
      port('Headphone output','3.5 mm stereo mini-jack','Connect compatible headphones for local audio.',
        '3.5 mm mini-jack','audio',.16,.085,{side:'right',y:-.50}),
    ]),
  desktop('desk-pro-g2','Cisco Desk Pro G2',
    'Use the dual-camera desktop device as a USB-C dock and collaboration endpoint. Trace the PC peripherals and native LAN separately.',
    deskProG2,27,'4K LCD',{widthInches:24.8,heightInches:19.7,depthInches:7.3,touchPanel:'table'},'Dual 48 MP cameras · wide and main lenses',[
      port('PC docking peripherals','1 × USB-C and 2 × USB-A',
        'Connect a keyboard, mouse, or supported storage to the rear docking sockets for the computer attached through the primary USB-C cable.',
        'USB-A','peripheral',-.77,.14,{...deskLower,count:3,connectors:['USB-C','USB-A','USB-A']}),
      hdmiOut(-.54,'HDMI · secondary laptop display',
        'Connect an external monitor for the supported PC docking workflow. Check the laptop and monitor display selection.',deskLower),
      port('PC Ethernet','RJ-45 · 10/100/1000 Mb/s',
        'Use the co-located PC connection if the site allows sharing the physical LAN uplink.',
        'RJ-45','data',-.37,.067,deskLower),
      lan(-.20,deskLower),
      hdmiIn(-.02,'HDMI 2.0 · up to 4Kp60',presentation,deskLower),
      laptop(.18,'USB-C · 4K DisplayPort Alt Mode · up to 80 W charging',byod,deskLower),
      usbA(.35,1,'Use the rear application USB port for a supported device accessory.',deskLower),
      maintenance(.50,deskLower),
      dcInput(.66,'20 V DC · external adapter',deskLower),
      port('Side USB accessories','1 × USB-C · headset or document camera',
        'These are Desk Pro application ports. Use the rear docking bank to connect peripherals to the laptop.',
        'USB-C','peripheral',-.12,.07,{side:'right',y:-.51}),
      port('Side USB-A accessories','1 × USB Type-A','Connect a supported headset or document camera to the side USB-A application port.',
        'USB-A','peripheral',.17,.07,{side:'right',y:-.51}),
    ]),
];

const eqxAssembly = exhibit('room-kit','room-kit-eqx','Cisco Room Kit EQX',
  'Inspect the wall-mount frame behind the customer-supplied displays. Follow its integrated camera, audio assembly, and Codec EQ to the room network.',
  eqx,eqxPath,{widthInches:110.2,heightInches:48.4,depthInches:5.4,mounting:'Wall mount'},[
    cameraLens(4,'Integrated Cisco Quad Camera · 4 lenses',
      'The integrated camera is prewired to Codec EQ. Inspect camera control and video separately if the camera is reachable but its view is missing.',0,.10,{y:.77}),
    microphone('Integrated 8-element tracking array','The microphone array identifies speakers for camera framing.',.23,{y:.79}),
    speaker('Integrated 6-channel loudspeaker assembly + bass unit',
      'The internal Natural Audio Module IV supports room playback. Check codec audio and its Ethernet link to the amplifier.',.61,{count:6,y:-.34}),
    lan(-.27,{y:-.35}),
    port('Room Navigator connection','RJ-45 · PoE · integrated Codec EQ',
      'Use the approved controller connector or LAN topology for the paired Navigator.',
      'RJ-45','control',-.14,.069,{y:-.35}),
    hdmiOut(.03,'3 × HDMI outputs on Codec EQ',
      'Connect the installed external displays to the assigned outputs. This frame exhibit omits the customer-supplied screens.',
      {count:3,span:.13,y:-.35}),
    hdmiIn(.17,'HDMI input on Codec EQ',
      'Use the assigned free HDMI input for a laptop or supported presentation source. The integrated Quad Camera uses its own connection.',{y:-.35}),
    laptop(.29,'USB-C · DisplayPort Alt Mode · codec BYOD',byod,{y:-.35}),
    port('Internal amplifier link','RJ-45 · 1000BASE-T',
      'The Codec EQ and Natural Audio Module IV use this Ethernet path for audio streaming, management, and updates.',
      'RJ-45','control',.35,.064,{y:-.65}),
  ]);

export const roomExpansionModels = [...cameraModels,eqxAssembly,...boardModels,...deskModels];
