const endpointDocs = 'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/';
const docs8800 = endpointDocs+'unified-ip-phone-8800-series/';
const docs7800 = endpointDocs+'unified-ip-phone-7800-series/';
const guide7800 = docs7800+'data-sheet-c78-729488.html';
const guide8875 = docs8800+'video-phone-8875-ds.html';
const deskPath = ['Handset, headset, or speaker','Desk phone and voice VLAN','Call control and media path','Called party'];
const conferencePath = ['Room microphones and speaker','Conference phone and voice LAN','Registered calling service','Remote participants'];

function point(label, medium, note, kind, side, x, z) {
  return {details:[label,medium,note],feature:{kind,side,x,z}};
}

function port(label, medium, note, kind, x, z) {
  return point(label,medium,note,kind,'bottom',x,z);
}

function ethernet(speed,power) {
  return [
    port('Network Ethernet (SW)',`RJ-45 · ${speed} · ${power}`,
      'Connect the phone to the access switch or wall jack. The switch-facing port can carry the phone’s LAN traffic and supply inline power.',
      'rj45',.19,-.40),
    port('PC Ethernet',`RJ-45 · ${speed}`,
      'Connect the nearby workstation to the phone’s internal switch when the PC port is enabled. Verify PC data and the phone’s voice VLAN separately.',
      'rj45',-.055,-.40),
  ];
}

function handsetPower(series) {
  return port('Local power input','48 V DC',
    series==='7800' ? 'Use the Cisco power adapter listed for this phone when the access switch does not supply PoE.'
      : 'Use Cisco Power Cube 4 and the matching AC power cord for local power. Plan for local power when the phone uses Wi-Fi.',
    'dc',.54,-.40);
}

const cord = port('Handset','RJ-9 handset cable',
  'Seat the handset cord in the handset jack and route it through the case channel. Check this connection if speakerphone audio works while the handset is silent.',
  'rj9',-.66,.18);
const headset = port('Analog headset','RJ-9 headset jack',
  'Attach a supported analog headset and select the headset audio path on the phone.',
  'rj9',-.40,.18);
const auxiliary = port('Auxiliary headset control','AUX · electronic hook switch',
  'Connect the compatible headset hook-switch control lead here. Connect the headset’s audio lead to the supported audio jack.',
  'aux',-.30,-.40);
const supportAudio = port('Audio line in/out','3.5 mm stereo audio',
  'Connect a compatible external audio accessory to the phone’s stereo audio jack.',
  'audio',.39,.18);
const bluetooth = point('Bluetooth audio','Integrated Bluetooth radio',
  'Pair a supported headset and select its audio path in the phone settings. The Bluetooth connection carries accessory audio.',
  'radio','top',.75,-.72);
const wifi = point('Wi-Fi network access','2.4 / 5 GHz Wi-Fi client',
  'Connect local power and use the approved WLAN profile. Verify association, addressing, call registration, and media independently.',
  'radio','top',.75,-.43);
const hdCamera = point('Front video camera','Integrated 720p camera',
  'Open the camera shutter and use self-view before starting a video call. Remote media also depends on the negotiated session.',
  'camera','top',.22,-.90);
const video8875Camera = point('Front video camera','1080p autofocus · privacy shutter',
  'Open the privacy shutter and check self-view before a call or meeting. The shutter controls the local camera view.',
  'camera','top',.22,-.90);
const usbSide = point('Side USB-A','USB-A · headset or charging',
  'Use a supported USB headset or charge an accessory within the available power budget.',
  'usb-a','right',0,-.18);
const usbBack = port('Rear USB-A','USB-A · supports accessory charging',
  'Use the rear USB jack for supported accessories. Check the power source and expansion-module load before relying on higher-power charging.',
  'usb-a',.21,.18);

function expansion(count) {
  return point('Key Expansion Module connection',`Side spine connector · up to ${count} compatible modules`,
    'Attach the supported expansion-module spine and verify the permitted module count for the phone hardware version, firmware, and power budget.',
    'aux','right',0,.38);
}

function displayPoint(display,keys) {
  const format = display.touch ? 'color touchscreen' : display.color ? 'color display' : 'monochrome display';
  return point('Display and line controls',`${display.diagonal}-inch ${format} · ${display.resolution.join(' × ')}`,
    'Read call and registration state here. '+keys,'display','top',.22,-.43);
}

function deskPhone(parentId, pid, model, purpose, source, hardware, connectors) {
  return {
    parentId,
    product:{id:pid.toLowerCase(),name:`Cisco ${model}`,purpose,source},
    interfaces:connectors.map(({details})=>details),
    path:deskPath,
    panel:{deskPhone:{...hardware,features:connectors.map(({feature})=>feature)}},
  };
}

const display7800 = {diagonal:3.5,resolution:[396,162],color:false};
const base7800 = [
  {model:7811,width:7.68,thickness:1.30,display:{diagonal:3.28,resolution:[384,106],color:false},lineKeys:0,
    keys:'Use the fixed controls for its single line.',
    purpose:'Recognize a basic single-line office or common-area phone. The switched PC jack is available alongside the handset and speakerphone.'},
  {model:7821,width:8.11,thickness:1.10,lineKeys:2,lineKeySide:'left',keys:'Use its two physical line keys.',
    purpose:'Serve a user needing two programmable line keys and Fast Ethernet access. Inspect the separate handset, headset, and auxiliary jacks.'},
  {model:7841,width:8.11,thickness:1.10,lineKeys:4,keys:'Use its four physical line keys.',
    purpose:'Keep a co-located PC on a Gigabit Ethernet path while providing four programmable line keys for the phone.'},
  {model:7861,width:10.43,thickness:1.10,lineKeys:16,lineKeySide:'right',keys:'The physical phone has 16 programmable buttons at its right edge.',
    purpose:'Provide a larger bank of programmable keys to an attendant or high-call-volume desk. The attached PC still uses a Fast Ethernet connection.'},
].map(({model,width,thickness,display=display7800,lineKeys,lineKeySide,keys,purpose})=>
  deskPhone('phone7800',`CP-${model}-K9`,`IP Phone ${model}`,purpose,guide7800,
    {widthInches:width,depthInches:8.15,heightInches:thickness,display,lineKeys,...(lineKeySide ? {lineKeySide} : {})},[
      displayPoint(display,keys),...ethernet(model===7841 ? '1 GbE' : '10/100 Mb/s','PoE Class 1'),handsetPower('7800'),cord,
      ...(model===7811 ? [] : [headset,auxiliary]),
    ]));

const audio8800Size = {widthInches:10.13,depthInches:9.02,heightInches:1.57};
const video8800Size = {widthInches:10.13,depthInches:9.01,heightInches:3.87};
const poe8851 = 'PoE Class 3 or 4 by hardware revision';
const base8800 = [
  {model:'8811',data:'datasheet-c78-731637.html',poe:'PoE Class 2',grayscale:true,
    purpose:'Recognize the grayscale 8800 desk phone and trace office voice and workstation traffic over the Gigabit Ethernet switch.'},
  {model:'8841',data:'datasheet-c78-731638.html',poe:'PoE Class 2',
    purpose:'Provide wired calling with a color display and analog headset options. Check the line appearance and call registration independently of the Ethernet link.'},
  {model:'8845',data:'datasheet-c78-734730.html',poe:'PoE Class 2',video:true,bt:true,
    purpose:'Identify the wired 8800 model with an integrated video camera and Bluetooth accessories. Validate camera self-view and call media after it registers.'},
  {model:'8851',data:'ip-phone-8851-ds.html',poe:poe8851,usb:1,bt:true,kem:2,
    purpose:'Connect an audio desk phone with Bluetooth, one USB port, and optional key expansion. Confirm installed firmware before provisioning call control.'},
  {model:'8851',variant:'MPP',pid:'CP-8851-3PCC-K9',data:'ip-phone_8800-multiplatform-firmware-ds.html',poe:poe8851,usb:1,bt:true,kem:2,
    purpose:'Register the 8851 that ships with Multiplatform Firmware to a compatible service such as Webex Calling. Check the device assignment and line appearance after synchronization.'},
  {model:'8851NR',data:'ip-phone-8851nr-ds.html',poe:poe8851,usb:1,kem:2,
    purpose:'Use wired peripherals and optional key expansion on the non-radio 8851. This hardware variant omits Bluetooth.'},
  {model:'8861',data:'datasheet-c78-731668.html',poe:'PoE Class 4 capable',usb:2,bt:true,wlan:true,kem:3,audio:true,
    purpose:'Deploy audio calling over Gigabit Ethernet or an approved WLAN. Inspect front line controls, side and rear USB, and optional key expansion.'},
  {model:'8865',data:'datasheet-c78-734731.html',poe:'PoE Class 4 capable',usb:2,bt:true,wlan:true,kem:3,video:true,audio:true,
    purpose:'Use wired or Wi-Fi connectivity for video calling. Trace the integrated camera, local accessories, call signaling, and negotiated media.'},
  {model:'8865NR',data:'datasheet-c78-734731.html',poe:'PoE Class 4 capable',usb:2,kem:3,video:true,audio:true,
    purpose:'Keep the 8865 video camera, USB, and key expansion features in a non-radio deployment using wired Ethernet.'},
].map(({model,variant,pid=`CP-${model}-K9`,data,poe,grayscale,video,usb=0,bt,wlan,kem,audio,purpose})=>{
  const display={diagonal:5,resolution:[800,480],color:!grayscale};
  return deskPhone('phone8800',pid,`IP Phone ${model}${variant ? ` · ${variant}` : ''}`,purpose,docs8800+data,
    {...(video ? video8800Size : audio8800Size),display,lineKeys:10},[
      displayPoint(display,'Line and session buttons flank the display. Provisioning determines the features assigned to them.'),
      ...ethernet('1 GbE',poe),handsetPower('8800'),cord,headset,auxiliary,
      ...(video ? [hdCamera] : []),...(audio ? [supportAudio] : []),
      ...(usb ? [usbSide] : []),...(usb===2 ? [usbBack] : []),
      ...(kem ? [expansion(kem)] : []),...(bt ? [bluetooth] : []),...(wlan ? [wifi] : []),
    ]);
});

const touchVideo = {diagonal:7,resolution:[1024,600],color:true,touch:true};
const video8875 = [false,true].map(noRadio=>{
  const model = `8875${noRadio ? 'NR' : ''}`;
  return deskPhone('phone8875',`CP-${model}-K9`,`Video Phone ${model}`,noRadio
    ? 'Use the 8875 touchscreen and integrated video camera on a wired network. The non-radio model omits Wi-Fi and Bluetooth.'
    : 'Use a touchscreen calling endpoint with built-in video for a desk or supported shared workspace. Verify how the phone is assigned and which calling or meeting services are active.',guide8875,
  {widthInches:10.139,depthInches:10.79,heightInches:4.32,display:touchVideo,lineKeys:0},[
    displayPoint(touchVideo,'Use the touchscreen to choose lines and join supported meetings.'),
    ...ethernet('1 GbE','PoE Class 4'),handsetPower('8875'),cord,headset,auxiliary,video8875Camera,usbSide,
    port('Rear USB-C','USB-C · headset or charging',
      'Connect a supported USB-C headset. Check the device’s power budget when using the USB ports for charging.','usb-c',.30,.18),
    ...(!noRadio ? [bluetooth,wifi] : []),
  ]);
});

function tabletopPort(label,medium,note,connector,role,side,x,y,span,count=1) {
  return {details:[label,medium,note],bank:{connector,role,side,x,y,span,count,markerScale:.48}};
}

function conferencePhone(parentId,id,model,purpose,source,widthInches,heightInches,banks) {
  return {
    parentId,layout:'phone',product:{id,name:`Cisco IP Conference Phone ${model}`,purpose,source},
    interfaces:banks.map(({details})=>details),path:conferencePath,
    panel:{faceplate:{widthInches,depthInches:widthInches,heightInches,mounting:'Tabletop sound base',videoBar:true,
      banks:banks.map(({bank})=>bank)}},
  };
}

const roomAudio = tabletopPort('Integrated room audio','Speaker and microphone assembly',
  'Use the base for local pickup and playback. Check mute and speaker placement before diagnosing an IP or remote media problem.',
  'Speaker','speaker','top',0,.18,.70);
const muteKey = tabletopPort('Mute control','Tabletop call-audio control',
  'Verify the mute state during a send and receive audio test. Muting affects the local microphones while the call can remain connected.',
  'Mute button','button','top',0,-.68,.15);
const wiredMic = tabletopPort('Extension microphone inputs','Two compatible wired microphone inputs',
  'Connect the approved wired microphone kit to extend pickup around the table. Verify the chosen microphone configuration before testing audio coverage.',
  'Extension microphone','data','rear',.56,0,.27,2);
const conference7832 = conferencePhone('phone7800','cp-7832-k9','7832',
  'Connect a tabletop audio endpoint for a small meeting room. Check the PoE Ethernet link, registration, and two-way room audio.',
  docs7800+'ip-conference-phone-7832-ds.html',8.90,2.14,[
    tabletopPort('Network Ethernet','RJ-45 · 10/100 Mb/s · PoE Class 2',
      'Plug the phone directly into the PoE switch or connect a Cisco-supported injector when the LAN port cannot supply power.',
      'RJ-45','data','rear',0,0,.16),roomAudio,muteKey,
  ]);
const conference8831 = [false,true].map(noRadio=>conferencePhone('phone8800',noRadio ? 'cp-8831-nr-k9' : 'cp-8831-k9',
  noRadio ? '8831NR' : '8831',noRadio
    ? 'Use this installed non-radio conference base with its detachable controls and supported wired expansion microphones.'
    : 'Identify a tabletop conference base with separate wired controls and support for wired or DECT extension microphones.',
  'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cuipph/8831/10_3_1/english/AdminGuide/CS38_BK_AD57597A_00_adminguide-8831/CS38_BK_AD57597A_00_adminguide-8831_appendix_01100.html',10.38,2.00,[
    tabletopPort('Network Ethernet','RJ-45 · 10/100 Mb/s · PoE Class 3',
      'Connect the sound base to the voice network. Use the approved external supply for linked bases.',
      'RJ-45','data','rear',-.65,0,.13),
    tabletopPort('Display control unit','Mini-USB · wired control panel',
      'Connect the separate display and dial pad to the base. Check this connection if the control panel is unavailable.',
      'Mini-USB','data','rear',-.34,0,.12),
    tabletopPort('Linked Mode connection','Cisco sound-base linking cable',
      'Use the documented linked-mode cable and power arrangement when a larger room needs a second sound base.',
      'Link connector','data','rear',-.04,0,.12),
    wiredMic,roomAudio,muteKey,
  ]));
const conference8832 = [false,true].map(noRadio=>conferencePhone('phone8800',noRadio ? 'cp-8832-nr-k9' : 'cp-8832-k9',
  noRadio ? '8832NR' : '8832',noRadio
    ? 'Use the non-radio tabletop base with a wired network and compatible wired microphones. The standard 8832 adds Wi-Fi and wireless microphone options.'
    : 'Follow power and call traffic from an external Cisco adapter to the tabletop base. Wi-Fi and optional expansion microphones are available on this radio-equipped model.',
  'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cuipph/8832/english/userguide/cs88_b_conference-8832-user-guide/cs88_b_conference-8832-user-guide_chapter_00.html',10.90,2.40,[
    tabletopPort('USB-C base connection','USB-C · power and wired network via adapter',
      'Use the Cisco 8832 PoE injector or the supported Ethernet and power adapter. The LAN cable attaches to the adapter. For a supported Wi-Fi setup, use the local power adapter.',
      'USB-C','data','rear',-.30,0,.11),
    wiredMic,roomAudio,muteKey,
  ]));

export const installedPhoneModels = [
  ...base7800,conference7832,...base8800,...conference8831,...conference8832,...video8875,
];
