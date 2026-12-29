import { check, control, diagnostic, healthyIf, lab, link, node, option, patchCable, upIf } from './define.js';

const area = 'Physical monitoring';
const streaming = 'https://documentation.meraki.com/IoT/MV_-_Smart_Cameras/Operate_and_Maintain/Viewing_Video/Video_Streaming';
const cameraDesign = 'https://documentation.meraki.com/Platform_Management/Dashboard_Administration/Design_and_Configure/Architectures_and_Best_Practices/Cisco_Meraki_Best_Practice_Design/Designing_Meraki_MV_Smart_Camera_Solutions';
const cloudArchive = 'https://documentation.meraki.com/IoT/MV_-_Smart_Cameras/Design_and_Configure/Initial_Configuration/MV_Cloud_Archive';
const senseMqtt = 'https://developer.cisco.com/meraki/mv-sense/mqtt/';

function observedAfter(history, settings, diagnosticId, predicate) {
  const latest = history.findLastIndex(event=>settings.includes(event.controlId));
  return history.slice(latest+1).some(event=>event.diagnosticId===diagnosticId && predicate(event.state));
}

const resolves = state => state.dns!=='blocked';
const direct = state => resolves(state) && state.access!=='blocked';
const scoped = state => state.dns==='camera' && state.access==='ops';
const liveSettings = ['dns','access'];

const streamingPath = lab({
  id:'meraki-mv-direct-stream',area,level:'Professional',kind:'Incident',minutes:11,
  title:'Move an on-site camera viewer off the WAN proxy',
  summary:'Verify direct browser streaming with the camera hostname and a scoped HTTPS route while remote access stays on the cloud proxy.',
  ticket:'An authorized guard station in the operations VLAN can view live footage, but every stream uses the cloud proxy and consumes WAN capacity. The camera is online and the remote operator still needs their authorized view. Restore direct LAN viewing from the guard station and preserve guest isolation.',
  constraints:[
    'The camera stays on the camera VLAN. Use its generated Meraki direct-stream hostname and preserve the resolver’s policy for unrelated domains.',
    'Permit the approved operations viewer to reach this camera’s private address on TCP 443. Keep the camera VLAN closed to the guest segment.',
    'Verify the local viewer’s actual path and the remote viewer’s cloud path. A playing video tile alone does not show how it got there.',
  ],
  nodes:[
    node('guard','ON-SITE VIEWER','Authorized browser on the operations network'),
    node('resolver','SITE DNS','Resolves the camera’s generated hostname'),
    node('edge','SITE POLICY','Routes between operations, cameras, and guest networks','mx'),
    node('cam','RECEIVING DOCK CAMERA','Online Meraki MV on the camera VLAN','mv13-hw'),
    node('cloud','MERAKI CLOUD','Dashboard authorization and cloud video proxy','dashboard'),
    node('remote','REMOTE VIEWER','Authorized operator with Internet access only'),
    node('guest','GUEST TEST CLIENT','Verification host on the guest network'),
  ],
  links:[
    link('guard','resolver','Direct-stream hostname lookup',healthyIf(resolves)),
    link('guard','edge','Operations VLAN'),
    link('edge','cam','Scoped local TCP 443 video path',upIf(direct)),
    link('cam','cloud','Existing camera cloud connectivity'),
    link('guard','cloud','Dashboard and proxy fallback'),
    link('remote','cloud','Authorized remote browser via proxy'),
    link('guest','edge','Guest VLAN · isolation test'),
  ],
  controls:[
    control('dns','resolver','Private-address replies from site DNS','blocked',option('blocked','Block Meraki direct hostname replies'),
      option('camera','Permit approved camera names under devices.meraki.direct'),option('all','Relax private-address filtering for all domains')),
    control('access','edge','Camera VLAN inbound policy','blocked',option('blocked','Deny routed viewer traffic'),
      option('ops','Allow operations viewer to camera TCP 443 only'),option('all','Allow all local VLANs to reach the camera')),
  ],
  diagnostics:[
    diagnostic('dns','resolver','Resolve the camera’s direct-stream name',state=>resolves(state)
      ? 'The camera hostname returns its private camera VLAN address.' : 'The resolver filters the private-address answer for the direct-stream name.'),
    diagnostic('local','guard','Start a fresh authorized local stream and read the path',state=>direct(state)
      ? 'Direct stream confirmed. The browser connects to the camera private address on TCP 443. Video stays on the LAN.'
      : 'Playback works through the cloud proxy. A direct connection to the camera could not be established.'),
    diagnostic('remote','remote','Verify remote authorized viewing',()=>
      'The remote operator has no private route to the camera. The authenticated cloud proxy stream plays.'),
    diagnostic('guest','guest','Probe guest access to the camera endpoint',state=>state.access==='all'
      ? 'Guest network can establish TCP to the camera. The camera VLAN boundary is too broad.'
      : 'Guest network cannot reach the camera endpoint. Viewer authentication remains separate from this network check.'),
  ],
  checks:[
    check('scoped-view','Permit only the approved DNS and viewer paths',scoped,
      'The camera hostname resolves and only the approved operations viewer has routed HTTPS access.',
      'Review resolver and inter-VLAN scope before opening the stream.'),
    check('direct-view','Record a direct local stream after the change', (state,history)=>scoped(state) && observedAfter(history,liveSettings,'local',direct),
      'The on-site browser uses direct streaming over the LAN.',
      'Start fresh playback and confirm the direct-stream indication with the final policy.'),
    check('remote-view','Verify remote proxy playback', (state,history)=>scoped(state) && observedAfter(history,liveSettings,'remote',scoped),
      'The authenticated remote viewer still uses the cloud proxy.',
      'Run the remote viewer test after changing the local path.'),
    check('guest-isolation','Prove guest traffic remains isolated', (state,history)=>scoped(state) && observedAfter(history,liveSettings,'guest',scoped),
      'The guest network cannot connect to the camera.',
      'Probe the camera endpoint from the guest network with the final policy.'),
  ],
  resources:[{label:'Cisco Meraki direct and cloud proxy streaming',url:streaming},{label:'Cisco Meraki local DNS and video design',url:cameraDesign}],
});

const isolatedPower = state => state.lead==='ups';
const wanUp = state => state.site==='normal';
const cameraPowered = state => isolatedPower(state) || (state.lead==='rack' && wanUp(state));
const archiveSettings = ['lead','recording'];
const continuityReady = state => isolatedPower(state) && state.recording==='continuous';

function recordedTrial(history) {
  const setup = history.findLastIndex(event=>archiveSettings.includes(event.controlId));
  const events = history.slice(setup+1);
  const loss = events.findLastIndex(event=>event.controlId==='site' && event.value==='outage');
  const restore = events.findLastIndex(event=>event.controlId==='site' && event.value==='normal');
  const baseline = loss>=0 && events.slice(0,loss).some(event=>event.diagnosticId==='power' && continuityReady(event.state) && wanUp(event.state));
  const during = baseline && events.slice(loss+1,restore>loss ? restore : undefined).some(event=>
    event.diagnosticId==='power' && continuityReady(event.state) && !wanUp(event.state));
  return {
    outage:during,
    recovered:during && restore>loss,
    edge:during && restore>loss && events.slice(restore+1).some(event=>event.diagnosticId==='edge-video'),
    backup:during && restore>loss && events.slice(restore+1).some(event=>event.diagnosticId==='archive-video'),
  };
}

const outageRecording = lab({
  id:'meraki-mv-archive-outage',area,level:'Architect',kind:'Change',minutes:13,
  title:'Prove what camera footage survives a 45-minute WAN outage',
  summary:'Keep an MV63 powered independently, audit on-camera recording, and verify the cloud archive’s shorter backfill window.',
  ticket:'Run the staging dock’s 45-minute WAN-rack power drill. The licensed MV63 initially receives PoE+ from a switch on the same rack feed as the WAN router. Move the camera to the approved UPS-backed PoE+ switch before the drill. Observe recording continuity and separately account for footage available on the camera and in Cloud Archive.',
  constraints:[
    'Both PoE+ ports are preprovisioned on the same camera VLAN. A brief reconnection is expected before the drill. Keep the camera powered throughout the simulated outage.',
    'The staging camera has an active Cloud Archive license and enough edge storage. Use continuous 1080p recording for this acceptance window.',
    'After recovery compare 13:05 and 13:35 from the outage that runs 13:00–13:45. The test harness can identify on-camera video and archive backlog separately.',
  ],
  nodes:[
    node('cam','STAGING MV63','Edge storage and licensed Cloud Archive','mv63-hw'),
    node('poe','CAMERA POE PATCH','WAN-rack and independent UPS-backed camera ports','ms130-24p'),
    node('wan','WAN RACK','Synthetic 45-minute common-feed outage','mx'),
    node('cloud','MERAKI CLOUD','Dashboard status and cloud video archive','mv-cloud-archive'),
    node('review','RECORDING REVIEW','Authorized playback and archive source verifier'),
  ],
  links:[
    link('cam','poe','Camera access VLAN and PoE+',upIf(cameraPowered)),
    link('poe','wan','Site network toward WAN'),
    link('wan','cloud','Cloud path',upIf(wanUp)),
    link('cloud','review','Playback status and archive verification'),
    link('cam','review','On-camera footage after WAN recovery',healthyIf(state=>cameraPowered(state) && wanUp(state))),
  ],
  controls:[
    patchCable('lead','poe','Staging camera PoE+ lead','rack','copper',option('rack','Camera VLAN · WAN-rack supply'),
      option('ups','Camera VLAN · independent UPS-backed PoE+')),
    control('recording','cam','Staging camera recording profile','motion',option('motion','Motion-only edge recording'),
      option('continuous','Continuous 1080p recording')),
    control('site','wan','WAN rack rehearsal state','normal',option('normal','WAN rack powered and upstream reachable'),
      option('outage','Simulate WAN rack off · 13:00–13:45')),
  ],
  diagnostics:[
    diagnostic('power','cam','Read independent PoE and Dashboard status',state=>{
      if (!wanUp(state) && cameraPowered(state)) return 'Independent PoE+ stays up for the 45-minute drill. The camera loses Dashboard connectivity.';
      if (!cameraPowered(state)) return 'Camera PoE+ is absent. The camera cannot produce new footage during this window.';
      return 'The camera has PoE+ and Dashboard is online. The selected edge profile is '+state.recording+'.';
    }),
    diagnostic('edge-video','review','Check both outage timestamps in on-camera storage',(state,history)=>{
      if (!wanUp(state)) return 'Restore WAN access to review the camera recording from this console.';
      return recordedTrial(history).recovered ? 'On-camera storage contains both 13:05 and 13:35 from the outage.'
        : 'There is no verified uninterrupted camera recording for this drill. Check the baseline, power, and recording profile.';
    }),
    diagnostic('archive-video','review','Read the cloud archive backlog for both timestamps',(state,history)=>{
      if (!wanUp(state)) return 'The camera cannot backfill the archive during the outage.';
      return recordedTrial(history).recovered ? 'Archive verifier: 13:35 backfilled. 13:05 is absent from the archive because the WAN-outage cache retains only the final 30 minutes.'
        : 'There is no verified camera outage sample to compare with the cloud archive.';
    }),
  ],
  checks:[
    check('prepare','Prepare independent camera power and continuous recording',continuityReady,
      'The camera uses the approved UPS-backed switch and records continuously.',
      'Select the assigned PoE+ landing and continuous video profile.'),
    check('outage','Observe the live camera power during the WAN outage',(_state,history)=>recordedTrial(history).outage,
      'Independent power is documented during WAN isolation after a healthy baseline.',
      'Read the camera baseline, simulate the WAN rack power loss, and read the independent PoE status again.'),
    check('edge','Verify both outage timestamps on the camera',(state,history)=>wanUp(state) && recordedTrial(history).edge,
      'On-camera recording contains the early and late outage samples.',
      'After the powered outage trial, restore WAN and inspect the camera’s source recording.'),
    check('archive','Verify the shorter cloud backfill window',(state,history)=>wanUp(state) && recordedTrial(history).backup,
      'The later sample exists in the archive. The earlier sample is still available on-camera.',
      'Use the archive verifier after restoration and compare the two samples.'),
  ],
  resources:[{label:'Cisco Meraki Cloud Archive and WAN outage backfill',url:cloudArchive}],
});

const countTopic = '/merakimv/DEMO-CAM-0001/0';
const brokerReady = state => state.listener==='trusted' && state.route!=='blocked';
const metricsApproved = state => brokerReady(state) && state.route==='paired' && state.channel==='counts';
const senseSettings = ['listener','route','channel'];

const telemetry = lab({
  id:'meraki-mv-sense-counts',area,level:'Professional',kind:'Change',minutes:10,
  title:'Deliver camera counts to an application through MQTT',
  summary:'Connect MV Sense to an approved broker and let the app receive aggregate counts without granting access to raw detections.',
  ticket:'An occupancy display should show aggregate test counts from one staging camera. Its licensed MV Sense analytics already generate local results, but the display has no fresh samples. Enroll the private MQTT broker, scope the camera’s connection, and authorize the display’s one count topic.',
  constraints:[
    'The camera connects outbound to the approved broker on TCP 8883 with TLS hostname verification and the approved CA-signed broker certificate.',
    'The application identity may subscribe only to the staging camera’s count topic. Raw detections and unrelated camera topics are outside the app’s authorization.',
    'Run a fresh synthetic sample and verify a disallowed subscription while the broker is reachable.',
  ],
  nodes:[
    node('cam','STAGING MV','Camera generating synthetic MV Sense counts','mv33-hw'),
    node('edge','CAMERA EGRESS','Routed policy toward the private broker','mx'),
    node('broker','MQTT BROKER','Receives published camera telemetry'),
    node('app','OCCUPANCY DISPLAY','Independent application subscription'),
  ],
  links:[
    link('cam','edge','Outbound MQTT publisher'),
    link('edge','broker','Approved secure MQTT connection',upIf(brokerReady)),
    link('broker','app','Application topic authorization',upIf(state=>brokerReady(state) && state.channel!=='old')),
  ],
  controls:[
    control('listener','cam','MV Sense broker profile','old',option('old','Retired broker hostname'),
      option('trusted','Approved hostname · TLS 8883 · verify CA and hostname')),
    control('route','edge','MQTT egress policy','blocked',option('blocked','Keep broker port blocked'),
      option('paired','Allow this camera to the approved broker on TCP 8883'),option('broad','Allow all camera VLAN egress')),
    control('channel','broker','Display identity’s subscription grant','old',option('old','Permit the previous camera count topic'),
      option('counts','Permit only the staging camera count topic'),option('wildcard','Permit all camera topics')),
  ],
  diagnostics:[
    diagnostic('local-counts','cam','Read the camera analytics source',()=>
      'The camera’s synthetic test view detects two people. A local result does not establish broker delivery.'),
    diagnostic('connection','broker','Inspect the MQTT publisher session',state=>brokerReady(state)
      ? 'The camera verifies the broker over TLS. The broker accepts the connection and receives published telemetry.'
      : 'The camera has no publisher session to the approved broker. Check hostname and routed egress.'),
    diagnostic('fresh','app','Read a fresh aggregate count sample',state=>brokerReady(state) && state.channel!=='old'
      ? 'New MQTT message on '+countTopic+' with person count 2 and vehicle count 0.'
      : 'The display did not receive a fresh count. Check publisher reachability and the granted topic.'),
    diagnostic('negative','app','Check access to raw detections and other camera topics',state=>{
      if (!brokerReady(state)) return 'The publisher is not online. Verify topic scope with the broker available.';
      return state.channel==='wildcard' ? 'The broad grant admits the raw detection topic and unrelated camera topics.'
        : 'The app identity is denied raw detections and unrelated camera topics.';
    }),
  ],
  checks:[
    check('transport','Scope and verify the broker transport',state=>brokerReady(state) && state.route==='paired',
      'The camera uses the approved verified broker session and specific egress policy.',
      'Check the TLS profile and the exact routed broker destination.'),
    check('sample','Verify a fresh count from the approved topic',(state,history)=>metricsApproved(state) && observedAfter(history,senseSettings,'fresh',metricsApproved),
      'The application consumed a fresh count from the staging camera.',
      'Set the approved subscription grant and run a fresh count sample.'),
    check('privacy','Verify the application’s topic boundary',(state,history)=>metricsApproved(state) && observedAfter(history,senseSettings,'negative',metricsApproved),
      'Raw detections and unrelated camera topics stayed outside the application grant.',
      'Probe the excluded topics from the application identity after the approved change.'),
  ],
  resources:[{label:'Cisco Meraki MV Sense broker, TLS and topics',url:senseMqtt}],
});

export const merakiCameraLabs = [streamingPath,outageRecording,telemetry];
