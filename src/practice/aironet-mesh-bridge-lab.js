import { check, control, diagnostic, lab, link, node, option, patchCable } from './define.js';

const target = 'RAMP-MAP';
const root = 'HEADEND-RAP';
const reference = 'GUARD-MAP';
const pathCommand = `show mesh path ${target}`;
const joinCommand = 'show ap join stats summary all';
const bridgeCommand = 'config ap bridging';
const rampPatched = state => state.cameraLead==='map';
const rampBridgeEnabled = state => state.rampBridge==='enabled';
const rampReady = state => rampPatched(state) && rampBridgeEnabled(state);

function openControllerConsole(_hostname, api) {
  return {
    prompt:()=>'(Cisco Controller) >',
    interpret(command) {
      if (command==='?' || command==='help') {
        return [pathCommand,joinCommand,`${bridgeCommand} {enable | disable} ${target}`].join('\n');
      }
      if (command===pathCommand.toLowerCase()) return api.inspect('mesh-path');
      if (command===joinCommand) return api.inspect('joins');
      const bridgeChange = /^config ap bridging (enable|disable) (\S+)$/.exec(command);
      if (bridgeChange) {
        const [, action, ap] = bridgeChange;
        if (ap!==target.toLowerCase()) return '% This ticket authorizes changes only on RAMP-MAP.';
        return api.apply('rampBridge',action==='enable' ? 'enabled' : 'disabled').text;
      }
      return '% Command unavailable in this console. Type ? for help.';
    },
  };
}

function includesReadings(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

function observedBeforeEnable(history) {
  const enable = history.findLastIndex(event=>event.controlId==='rampBridge' && event.value==='enabled');
  const earlier = enable<0 ? history : history.slice(0,enable);
  const baseline = earlier.filter(event=>event.state && !rampBridgeEnabled(event.state));
  return includesReadings(baseline,'mesh-path','bridge-settings') &&
    baseline.some(event=>event.diagnosticId==='ramp-frame' && rampPatched(event.state));
}

function afterLastChange(history) {
  return history.slice(history.findLastIndex(event=>event.controlId)+1);
}

export const aironetMeshBridgeLab = lab({
  id:'aironet-mesh-ethernet-bridge',area:'Installed Aironet operations',level:'Professional',kind:'Incident',minutes:12,
  title:'Restore a wired camera across Aironet mesh',
  summary:'Trace a remote cabinet, patch a camera, and restore its Ethernet service across a healthy outdoor mesh link.',
  ticket:'The ramp crew replaced a junction cabinet and staged the camera’s copper lead on a parking jack. The outdoor AP still shows online, but the security desk cannot get a fresh image from RAMP-CAM. Complete the camera handoff, identify what still blocks the video path, and restore it while the gate camera stays in service.',
  constraints:[
    'HEADEND-RAP is the root access point with a wired campus uplink. RAMP-MAP and GUARD-MAP are wireless mesh access points one 5 GHz hop from that root. A Cisco 3504 running AireOS 8.10.196.0 manages the APs.',
    'RAMP-MAP has local DC power and RAMP-CAM has its own supply. Move only the camera’s copper lead in RAMP CABINET. Its live jack terminates at the AP’s single Gigabit Ethernet port. The AP’s SFP is unused.',
    'After patching, test a fresh ramp image and compare the result with the controller’s mesh path and Ethernet Bridging settings before changing anything on the controller. The approved setting applies only to RAMP-MAP. The existing untagged segment and the gate circuit stay in place.',
    'After the change, request a new image from each camera and check the ramp AP’s radio path and controller registration again.',
  ],
  nodes:[
    node('guard-camera','GUARD-CAM','Existing wired camera endpoint behind GUARD-MAP'),
    node('guard',reference,'Outdoor mesh AP serving the gate’s independent wired camera','air-ap1562i'),
    node('rap',root,'Wired root AP bridging the yard backhaul into campus','air-ap1562i'),
    node('switch','CAMPUS SWITCH','Existing campus Ethernet segment','c9200'),
    node('wlc','YARD-WLC','Cisco 3504 wireless controller running AireOS 8.10.196.0','air-ct3504-k9'),
    node('camera','RAMP-CAM','Separately powered wired camera endpoint'),
    node('cabinet','RAMP CABINET','Passive two-jack panel with a movable camera lead'),
    node('map',target,'DC-powered mesh AP with one Gigabit Ethernet port for the local wired camera','air-ap1562e'),
    node('desk','SECURITY DESK','Workstation requesting new frames from both camera endpoints'),
  ],
  links:[
    link('guard-camera','guard','Existing gate camera · copper Ethernet'),
    link('guard','rap','Gate AP · 5 GHz mesh backhaul'),
    link('map','rap','Ramp AP · 5 GHz mesh backhaul'),
    link('rap','switch','Root AP · wired campus uplink'),
    link('wlc','switch','Controller management · CAPWAP control for the APs'),
    link('desk','switch','Security desk · camera segment'),
    link('cabinet','map','J1 rear cable · MAP Gigabit Ethernet',state=>rampBridgeEnabled(state) ? 'up' : 'degraded'),
    {...link('camera','cabinet','J1 VIDEO · camera copper lead'),connected:rampPatched},
    {...link('camera','cabinet','J2 PARK · no rear cable',()=> 'down'),connected:state=>state.cameraLead==='park'},
  ],
  consoles:{wlc:{label:'AireOS',hint:pathCommand,openSession:openControllerConsole}},
  controls:[
    patchCable('cameraLead','cabinet','Ramp camera copper lead','park','copper',
      option('map','J1 VIDEO'),option('park','J2 PARK')),
    {...control('rampBridge','wlc','RAMP-MAP Ethernet Bridging','disabled',
      option('disabled','Disabled'),option('enabled','Enabled')),consoleOnly:true},
  ],
  diagnostics:[
    diagnostic('cabinet-trace','cabinet','Trace the camera lead and cabinet jacks',state=>{
      const lead = {map:'on J1 VIDEO',park:'on J2 PARK',null:'unplugged'}[state.cameraLead];
      return `The camera lead is ${lead}. J1 VIDEO has a fixed rear cable to RAMP-MAP’s Gigabit Ethernet port. J2 PARK has an empty rear jack. Both the camera and AP have separate power.`;
    }),
    diagnostic('mesh-path','wlc','Check the RAMP-MAP radio path',()=>[
      'AP Name/Radio Mac  Channel  Rate  Link-Snr  Flags  State',
      `${root}        157      54    34 dB     0x0    UPDATED NEIGH PARENT BEACON`,
      'RAMP-MAP has a single 5 GHz hop to HEADEND-RAP.',
    ].join('\n')),
    diagnostic('joins','wlc','Check AP registration on the controller',()=>[
      'Number of APs: 3',
      'AP Name       IP Address    Status',
      `${root}   192.0.2.11    Joined`,
      `${target}      192.0.2.12    Joined`,
      `${reference}     192.0.2.13    Joined`,
    ].join('\n')),
    diagnostic('bridge-settings','wlc','Read the Mesh tab’s Ethernet Bridging settings',state=>[
      'Wireless › All APs › AP details › Mesh',
      `${root} · RootAP · Ethernet Bridging enabled`,
      `${target} · MeshAP · Ethernet Bridging ${state.rampBridge}`,
      `${reference} · MeshAP · Ethernet Bridging enabled`,
    ].join('\n')),
    diagnostic('ramp-frame','desk','Request a fresh RAMP-CAM image',state=>rampReady(state)
      ? 'The HTTPS request to RAMP-CAM (192.0.2.61) returned HTTP 200 and a freshly captured frame. The wired camera path crosses RAMP-MAP and HEADEND-RAP.'
      : 'The HTTPS request to RAMP-CAM (192.0.2.61) timed out. The security desk received no new frame.'),
    diagnostic('guard-frame','desk','Request a fresh GUARD-CAM image',()=>
      'The HTTPS request to GUARD-CAM (192.0.2.62) returned HTTP 200 and a freshly captured frame through GUARD-MAP and HEADEND-RAP.'),
  ],
  checks:[
    check('camera-patch','Verify the cabinet’s camera patch',(state,history)=>{
      const patch = history.findLastIndex(event=>event.controlId==='cameraLead');
      return rampPatched(state) && includesReadings(history.slice(patch+1),'cabinet-trace');
    },'RAMP-CAM is on J1 VIDEO, which is cabled to RAMP-MAP’s Gigabit Ethernet port.',
    'Move the lead to the jack that reaches RAMP-MAP, then trace the cabinet patch again.'),
    check('fault-evidence','Record the camera fault while the radio path is up',(_state,history)=>observedBeforeEnable(history),
      'With the camera patched, the image request timed out while the one-hop radio path was healthy and Ethernet Bridging was disabled on RAMP-MAP.',
      'With the camera on J1 and RAMP-MAP bridging disabled, request a fresh ramp image and read the radio path and Ethernet Bridging settings.'),
    check('ramp-service','Verify Ethernet Bridging and a fresh ramp image',(state,history)=>
      rampReady(state) && includesReadings(afterLastChange(history),'bridge-settings','ramp-frame'),
      'RAMP-MAP Ethernet Bridging is enabled and the security desk received a new image across the bridge.',
      'Enable Ethernet Bridging for RAMP-MAP in the AireOS console, reread the setting, and request a fresh ramp image.'),
    check('protected-services','Verify mesh, registration, and the separate gate camera',(state,history)=>
      rampReady(state) && includesReadings(afterLastChange(history),'mesh-path','joins','guard-frame'),
      'RAMP-MAP still has the expected parent and remains joined to the controller. GUARD-CAM still returns a fresh image.',
      'After restoring the ramp circuit, check the radio path and AP registration, then request a new gate image.'),
  ],
  resources:[
    {label:'AireOS Ethernet bridging, mesh topology, and wired camera use',url:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/8-10/config-guide/b_cg810/connecting-mesh-aps.html'},
    {label:'AireOS config ap bridging command',url:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/8-10/cmd-ref/b-cr810/config_commands_a_to_i.html'},
    {label:'AireOS show mesh path command',url:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/8-10/cmd-ref/b-cr810/show_commands_j_to_q.html'},
    {label:'Aironet 1560 Ethernet, fiber, and power connections',url:'https://www.cisco.com/c/en/us/td/docs/wireless/access_point/1560/installation/guide/1560hig/1560_ch1.html'},
    {label:'AireOS 8.10.196.0 supported controllers and access points',url:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/release/notes/crn810mr11.html'},
  ],
});
