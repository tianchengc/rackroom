import { check, control, diagnostic, healthyIf, lab, link, node, option as o } from './define.js';

const allowedVlans = {
  legacy: ['10','30'],
  approved: ['10','30','50'],
  cameraOnly: ['50'],
  all: ['10','30','50','80'],
};

function cameraVlan(state, port) {
  return state[port]==='camera50' ? '50' : state.sharedVlan;
}

function feedAvailable(state, port) {
  return allowedVlans[state.trunk].includes(cameraVlan(state,port));
}

function pilotFeed(state) {
  const vlan = cameraVlan(state,'pilotProfile');
  if (!feedAvailable(state,'pilotProfile')) {
    return 'PoE and Ethernet are up on port 14. The camera sends DHCP Discover on VLAN '+vlan+' but receives no offer. The live feed is unavailable.';
  }
  return 'Port 14 renews its address on VLAN '+vlan+'. The authorized branch viewer plays a new live stream.';
}

const readPilot = event => event.diagnosticId==='pilot-feed';

function recordedRollback(state, history) {
  const failure = history.findIndex(event => readPilot(event) && event.state.pilotProfile==='camera50' &&
    event.state.trunk==='legacy' && event.state.sharedVlan==='30');
  return failure>=0 && history.slice(failure+1).some(event => readPilot(event) &&
    event.state.pilotProfile==='camera30' && event.state.trunk==='legacy' && event.state.sharedVlan==='30');
}

function validatedBeforePromotion(state, history) {
  if (state.nextProfile!=='camera50') return false;
  const promotion = history.findLastIndex(event => event.controlId==='nextProfile' && event.value==='camera50');
  if (promotion<0) return false;
  const beforePromotion = history.slice(0,promotion);
  const lastPilotChange = beforePromotion.findLastIndex(event =>
    ['pilotProfile','trunk','sharedVlan'].includes(event.controlId));
  return beforePromotion.slice(lastPilotChange+1).some(event => readPilot(event) &&
    event.state.pilotProfile==='camera50' && event.state.trunk==='approved' && event.state.sharedVlan==='30');
}

const profileChoices = [
  o('camera30','Camera-Existing · access VLAN 30'),
  o('camera50','Camera-Secure · access VLAN 50'),
];

export const merakiSwitchStaging = lab({
  id:'meraki-ms-port-profile-staging',
  area:'Meraki branches',
  title:'Recover a failed SmartPorts pilot before migrating the next camera',
  summary:'Restore the pilot feed, check the switch uplink, then validate a scoped profile rollout to two ports.',
  ticket:'The overnight Camera-Secure SmartPorts pilot on port 14 lost its live feed. Record the fault and demonstrate that returning to Camera-Existing restores the feed. Fix the path for VLAN 50, revalidate the pilot, and only then apply the new profile to port 18.',
  level:'Professional',kind:'Change',minutes:12,
  constraints:[
    'Only ports 14 and 18 are approved for migration. Camera-Existing serves other cameras on this switch and at other sites.',
    'The distribution trunk must carry VLANs 10, 30, and 50 only. VLAN 10 is staff data, VLAN 30 serves existing cameras, and VLAN 50 is the new camera network.',
    'Camera ports stay in access mode with PoE. Matching DHCP scopes, cloud access, and viewer permissions are already in place.',
  ],
  nodes:[
    node('pilot','CAM-14','Pilot Meraki MV camera','mv'),
    node('next','CAM-18','Next scheduled Meraki MV camera','mv'),
    node('legacy','EXISTING CAMS','Cameras still using the shared profile','mv'),
    node('switch','BRANCH-MS','Meraki MS130 access switch','ms130'),
    node('distribution','BRANCH-DIST','Camera and staff trunk with VLAN gateways','c9300'),
    node('dashboard','DASHBOARD','SmartPorts profile administration','dashboard'),
  ],
  links:[
    link('pilot','switch','Port 14 · access + PoE',healthyIf(state=>feedAvailable(state,'pilotProfile'))),
    link('next','switch','Port 18 · access + PoE',healthyIf(state=>feedAvailable(state,'nextProfile'))),
    link('legacy','switch','Existing camera profile',healthyIf(state=>allowedVlans[state.trunk].includes(state.sharedVlan))),
    link('switch','distribution','802.1Q trunk',healthyIf(state=>state.trunk==='approved')),
    link('distribution','dashboard','Management and cloud access'),
  ],
  controls:[
    control('pilotProfile','switch','Port 14 SmartPorts binding','camera50',...profileChoices),
    control('nextProfile','switch','Port 18 SmartPorts binding','camera30',...profileChoices),
    control('trunk','distribution','Allowed VLANs on both trunk ends','legacy',
      o('legacy','10 and 30'),o('approved','10, 30, and 50'),o('cameraOnly','50 only'),o('all','All active VLANs')),
    control('sharedVlan','dashboard','Camera-Existing profile access VLAN','30',
      o('30','30 · existing camera network'),o('50','50 · change all bound ports')),
  ],
  diagnostics:[
    diagnostic('pilot-feed','pilot','Renew the pilot lease and open a live view',pilotFeed),
    diagnostic('port-details','switch','Compare the applied SmartPorts settings',state=>
      'Port 14: access VLAN '+cameraVlan(state,'pilotProfile')+'; PoE enabled.\n'+
      'Port 18: access VLAN '+cameraVlan(state,'nextProfile')+'; PoE enabled.'),
    diagnostic('trunk-scope','distribution','Read tagged VLANs on the access uplink',state=>
      'Frames on VLANs '+allowedVlans[state.trunk].join(', ')+' can cross the trunk. VLAN 80 is outside this change.'),
    diagnostic('binding-scope','dashboard','List the shared profile’s affected ports',state=>{
      const pilot = state.pilotProfile==='camera30' ? ', BRANCH-MS port 14' : '';
      const next = state.nextProfile==='camera30' ? ', BRANCH-MS port 18' : '';
      return 'Camera-Existing applies access VLAN '+state.sharedVlan+' to legacy cameras at multiple branches'+pilot+next+'.';
    }),
  ],
  checks:[
    check('rollback','Show the pilot failure and a working rollback',recordedRollback,
      'The pilot feed failed with Camera-Secure and the original trunk. Returning port 14 to Camera-Existing restored the feed.',
      'With the original trunk in place, try the pilot feed under Camera-Secure, then record a working feed with Camera-Existing.'),
    check('qualified','Prove the repaired pilot passed before port 18 changed',validatedBeforePromotion,
      'The pilot renewed on VLAN 50 and streamed successfully before Camera-Secure was assigned to port 18.',
      'Return port 18 to Camera-Existing. Validate a live pilot stream through the approved trunk before updating port 18.'),
    check('feeds','Verify new and existing camera feeds',state=>state.pilotProfile==='camera50' &&
      state.nextProfile==='camera50' && feedAvailable(state,'pilotProfile') && feedAvailable(state,'nextProfile') &&
      allowedVlans[state.trunk].includes(state.sharedVlan),
      'Both migrated cameras stream on VLAN 50 and the existing camera feeds are reachable.',
      'Check both target bindings and ensure the trunk still carries the existing camera VLAN.'),
    check('scope','Verify profile and trunk change scope',state=>state.sharedVlan==='30' && state.trunk==='approved',
      'The shared profile stays on VLAN 30. The trunk carries 10, 30, and 50, and excludes other VLANs.',
      'Restore the shared profile to VLAN 30 and limit the trunk to the three approved VLANs.'),
  ],
  resources:[
    {label:'Cisco Meraki SmartPorts profile binding and verification',url:'https://documentation.meraki.com/Switching/MS_-_Switches/Design_and_Configure/Configuration_Guides/Port_and_VLAN_Configuration/SmartPorts'},
    {label:'Cisco Meraki MV camera IP assignment',url:'https://documentation.meraki.com/IoT/MV_-_Smart_Cameras/Design_and_Configure/Initial_Configuration/MV_IP_Assignment'},
    {label:'Cisco Meraki MV live video paths',url:'https://documentation.meraki.com/IoT/MV_-_Smart_Cameras/Operate_and_Maintain/Viewing_Video/Video_Streaming'},
  ],
});
