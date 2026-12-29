import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const cameraGuide = 'https://www.cisco.com/c/dam/en/us/td/docs/telepresence/endpoint/camera/precisionhd/user_guide/cisco-conferencing-camera-guide.pdf#page=16';
const roomGuide = 'https://www.cisco.com/c/dam/en/us/td/docs/telepresence/endpoint/room-kit/installation-guide/room-kit-eq-installation-guide-en-fr-es-pt-it-de.pdf';
const apiGuide = 'https://www.cisco.com/c/dam/en/us/td/docs/telepresence/endpoint/roomos-2602/api-reference-guide-roomos-2602.pdf';
const powered = state=>state.roomPower==='on';
const correctInput = state=>state.cameraHdmi==='input1';
const cameraVideo = state=>powered(state) && correctInput(state);
const misplaced = state=>state.cameraHdmi==='input3';
const offline = 'The Codec EQ is powered down for the maintenance window. Restore room power before reading live RoomOS status.';
const readings = {
  'xStatus Cameras Camera 1':'camera-control',
  'xStatus Video Input Connector':'hdmi-inputs',
  'xStatus Video Input MainVideoSource':'main-source',
};
const commands = Object.fromEntries(Object.entries(readings).map(([command,id])=>[command.toLowerCase(),id]));

function openConsole(hostname,api) {
  return {
    prompt:()=>hostname+'>',
    interpret(command) {
      if (command==='?' || command==='help') return Object.keys(readings).join('\n');
      if (Object.hasOwn(commands,command)) return powered(api.state()) ? api.inspect(commands[command]) : offline;
      return '% This ticket allows read-only RoomOS status. Type ? to list available commands.';
    },
  };
}

function hasReadings(history,ids,matches=()=>true) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id && matches(event.state)));
}

function currentEvidence(history) {
  return history.slice(history.findLastIndex(event=>event.controlId)+1);
}

export const roomCameraSignalPathLab = lab({
  id:'room-camera-signal-path',area:'Installed collaboration endpoints',level:'Professional',kind:'Incident',minutes:13,
  title:'Recover the room camera without changing the meeting network',
  summary:'Separate Ethernet camera control from HDMI video and verify the people and presentation streams with a remote participant.',
  ticket:'After cabinet work, the test participant hears the room microphone and sees slides, but there is no live room camera image. The Room Navigator can still adjust the camera. Identify the missing main video input, restore the Quad Camera connection, and check both video streams before the room returns to service.',
  constraints:[
    'The Codec EQ uses RoomOS 26.2. The approved room profile selects HDMI input 1 for main video. The laptop is on HDMI input 2 and has its own presentation source. The camera has a separate power adapter and Ethernet control connection to a codec peripheral port.',
    'The pre-meeting window covers powering down the codec and camera to move one HDMI connection at the codec. Leave the camera end, the presentation lead, the Ethernet camera control cable, and the room LAN seated. RoomOS is read-only in this ticket.',
    'Before the patch, capture the camera and input statuses, check which input the room selects as main video, and reproduce the camera failure in a fresh test meeting. After powering back on, verify the room view and laptop share with the remote participant again.',
  ],
  nodes:[
    node('codec','ROOM CODEC','Codec EQ · RoomOS status, supervised power, and authorized HDMI patch','codec-eq'),
    node('camera','QUAD CAMERA','Main camera · HDMI OUT 1 and separate Ethernet control','quad-camera'),
    node('laptop','PRESENTER LAPTOP','Existing HDMI content source on input 2'),
    node('switch','ROOM ACCESS','External LAN for meeting signaling and media','c9300'),
    node('meeting','TEST MEETING','Webex test room and participant media','webex-meetings'),
    node('remote','REMOTE PARTICIPANT','Observes the live room image, audio, and separate presentation stream'),
  ],
  links:[
    link('camera','codec','Direct camera control · Ethernet',upIf(powered)),
    {...link('camera','codec','Camera HDMI OUT 1 → codec HDMI IN 3',state=>powered(state) ? 'degraded' : 'down'),connected:misplaced},
    {...link('camera','codec','Camera HDMI OUT 1 → codec main HDMI IN 1',upIf(powered)),connected:correctInput},
    link('laptop','codec','Presentation HDMI IN 2',upIf(powered)),
    link('codec','switch','External room LAN · signaling and media',upIf(powered)),
    link('switch','meeting','Existing Webex path'),
    link('meeting','remote','Independent remote test connection'),
  ],
  controls:[
    control('roomPower','codec','Codec and camera maintenance power','on',
      option('on','Power on and wait for RoomOS to return'),option('off','Power down the codec and camera')),
    {...patchCable('cameraHdmi','codec','Quad Camera HDMI lead · codec end','input3','hdmi',
      option('input3','HDMI IN 3 · spare input'),option('input1','HDMI IN 1 · designated main camera')),
    blockReason:state=>powered(state) ? 'Power down the codec and camera in Change before moving the HDMI lead.' : ''},
  ],
  consoles:{codec:{label:'Read-only RoomOS',hint:'xStatus Video Input Connector',openSession:openConsole}},
  diagnostics:[
    diagnostic('trace','camera','Trace the Quad Camera’s control and video leads',state=>{
      const destination = {input1:'HDMI IN 1',input3:'HDMI IN 3'}[state.cameraHdmi];
      return 'The camera uses its own power adapter. Its Ethernet lead goes to the codec’s camera control network. HDMI OUT 1 has a separate lead. '+
        (destination ? 'The codec end is seated in '+destination+'.' : 'The codec end is unplugged.');
    }),
    diagnostic('camera-control','codec','Read the identified camera and its detected HDMI connector',state=>powered(state) ? [
      '*s Cameras Camera 1 Connected: True',
      '*s Cameras Camera 1 Model: "Quad Camera"',
      '*s Cameras Camera 1 DetectedConnector: '+(correctInput(state) ? '1' : misplaced(state) ? '3' : '0'),
      '** end',
    ].join('\n') : offline),
    diagnostic('hdmi-inputs','codec','Compare RoomOS signal state across three HDMI inputs',state=>powered(state) ? [
      '*s Video Input Connector 1 SignalState: '+(correctInput(state) ? 'OK' : 'NotFound'),
      '*s Video Input Connector 2 SignalState: OK',
      '*s Video Input Connector 3 SignalState: '+(misplaced(state) ? 'OK' : 'NotFound'),
      '** end',
    ].join('\n') : offline),
    diagnostic('main-source','codec','Read the selected main video source',state=>powered(state)
      ? '*s Video Input MainVideoSource: 1\n** end' : offline),
    diagnostic('remote-camera','remote','Start a new test meeting and look for live room video',state=>{
      if (!powered(state)) return 'The room is offline. The remote participant is waiting for it to rejoin.';
      return 'The test meeting connects with two-way room audio and incoming participant video. '+(cameraVideo(state)
        ? 'The remote participant sees the room camera and confirms that movement in the room appears live.'
        : 'The remote participant sees the room placeholder. The selected main input supplies no camera frames.');
    }),
    diagnostic('remote-presentation','remote','Share a fresh laptop slide and confirm it at the far end',state=>powered(state)
      ? 'The remote participant confirms the new slide on the separate presentation stream from HDMI IN 2.'
      : 'The room is offline. Start a new share after restoring power.'),
  ],
  checks:[
    check('baseline','Distinguish the main camera input fault from camera control and meeting transport',(_state,history)=>
      hasReadings(history,['trace','camera-control','hdmi-inputs','main-source','remote-camera','remote-presentation'],
        state=>powered(state) && misplaced(state)),
      'The codec recognized the Quad Camera and received video on input 3, while the selected main input 1 had no signal. The meeting still carried room audio and laptop content.',
      'With the original patch in place, trace the camera, record camera and input status, read the selected source, and test both streams with the remote participant.'),
    check('local','Verify the restored camera connection and main input',(state,history)=>
      cameraVideo(state) && hasReadings(currentEvidence(history),['camera-control','hdmi-inputs','main-source']),
      'The detected camera connector and the room’s main source are both input 1. RoomOS reports a valid HDMI signal.',
      'Power down for the patch to input 1, restore room power, and then reread the camera, HDMI inputs, and selected main video source.'),
    check('remote','Verify live room video and the separate presentation at the far end',(state,history)=>
      cameraVideo(state) && hasReadings(currentEvidence(history),['remote-camera','remote-presentation']),
      'The test participant sees live room video and receives a new laptop share on the original presentation path. Two-way room audio still works.',
      'After the last change, start a fresh test meeting and verify live camera movement and a newly shared laptop slide at the far end.'),
  ],
  resources:[
    {label:'Cisco Quad Camera wiring to Codec EQ',url:cameraGuide},
    {label:'Cisco Room Kit EQ installation and connector layout',url:roomGuide},
    {label:'Cisco RoomOS 26.2 camera and video input status',url:apiGuide},
    {label:'Cisco RoomOS 26.2 peripheral connection guidance',url:'https://www.cisco.com/c/dam/en/us/td/docs/telepresence/endpoint/roomos-2602/desk-room-board-administration-guide-roomos-2602.pdf#page=76'},
  ],
});
