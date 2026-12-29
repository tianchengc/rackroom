import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const vlanGuide = 'https://documentation.meraki.com/Platform_Management/Dashboard_Administration/Design_and_Configure/Configuration_Guides/Routing_and_Firewall/VLAN_Profiles';
const namedPorts = 'https://documentation.meraki.com/Switching/MS_-_Switches/Design_and_Configure/Configuration_Guides/Port_and_VLAN_Configuration/Named_VLANs_in_MS_Configurations';
const ready = state=>state.profile==='floor-two';
const vlanMap = {
  default:{staff:10,voice:110},
  'floor-two':{staff:20,voice:120},
  bench:{staff:90,voice:190},
};

export const merakiVlanProfileLab = lab({
  id:'meraki-named-vlan-profile',area:'Cloud-managed campus switching',level:'Professional',kind:'Incident',minutes:10,
  title:'Restore the data and voice VLANs on one Meraki access switch',
  summary:'Trace named VLANs to the switch’s assigned profile, apply the site-specific mapping, and test the phone, workstation, and unaffected floor.',
  ticket:'A replacement Meraki MS350 came online in Dashboard on Floor 2. Its access port already references STAFF for data and VOICE for the handset, but the workstation cannot reach the Floor 2 staff service and the phone does not register to the correct line. Identify the live numeric VLANs behind those names and restore both clients.',
  constraints:[
    'This existing non-template Dashboard network supports named VLANs on directly configured switchports. The Default profile is used on Floor 1. The prebuilt Floor 2 profile maps STAFF to VLAN 20 and VOICE to VLAN 120.',
    'Change the profile assignment of the one Floor 2 switch. Keep the shared name definitions, existing uplink, device management VLAN, and the Floor 1 switch intact.',
  ],
  nodes:[
    node('dashboard','MERAKI DASHBOARD','Shows profile definitions and individual switch assignment','dashboard'),
    node('floor2','FLOOR 2 MS350','Replacement switch with a directly configured named access and voice port','ms350-24p'),
    node('floor1','FLOOR 1 MS350','Reference switch using the unchanged Default profile','ms350-24p'),
    node('phone','FLOOR 2 PHONE','Uses the tagged voice VLAN and bridges the attached workstation','phone8800'),
    node('workstation','FLOOR 2 WORKSTATION','Uses the untagged data VLAN through the phone’s pass-through Ethernet'),
    node('services','STAFF AND VOICE SERVICES','Verifies application registration and client network scope'),
  ],
  links:[
    link('dashboard','floor1','Default profile and independent management path'),
    link('dashboard','floor2','Device-specific VLAN profile assignment'),
    link('workstation','phone','Untagged workstation Ethernet'),
    link('phone','floor2','Untagged STAFF and tagged VOICE traffic',upIf(ready)),
    link('floor2','services','Existing upstream trunk'),
    link('floor1','services','Unaffected Floor 1 access and voice paths'),
  ],
  controls:[
    control('profile','dashboard','VLAN profile for FLOOR 2 MS350','default',
      option('default','Default · Floor 1 VLANs'),option('floor-two','Floor 2 · Assigned operations VLANs'),option('bench','Bench · Isolated test VLANs')),
  ],
  diagnostics:[
    diagnostic('profile-list','dashboard','Compare the named VLAN maps and their assignments',state=>
      'STAFF/VOICE map to 10/110 in Default, 20/120 in Floor 2, and 90/190 in Bench. Floor 1 uses Default. The Floor 2 switch currently uses '+
      {default:'Default','floor-two':'Floor 2',bench:'Bench'}[state.profile]+'.'),
    diagnostic('port-resolution','floor2','Read the effective data and voice VLANs on the desk port',state=>
      'The port still references STAFF and VOICE. The assigned profile resolves untagged data to VLAN '+vlanMap[state.profile].staff+
      ' and the voice tag to VLAN '+vlanMap[state.profile].voice+'. The numeric management VLAN stays 99.'),
    diagnostic('staff-request','workstation','Renew the workstation lease and request the Floor 2 staff application',state=>ready(state) ?
      'The workstation receives the Floor 2 data lease over VLAN 20 and a fresh staff application reply.' :
      'The workstation sees an access network resolved to VLAN '+vlanMap[state.profile].staff+', so it does not receive the authorized Floor 2 data lease or staff service.'),
    diagnostic('phone-call','phone','Check voice registration and place a new test call',state=>ready(state) ?
      'The handset obtains its Floor 2 voice configuration over VLAN 120, registers the assigned line, and completes a bidirectional test call.' :
      'The phone is powered but it receives the wrong voice network mapping. It does not complete the authorized Floor 2 test call.'),
    diagnostic('reference','floor1','Check the reference desk and both management connections',()=>
      'A reference workstation and handset on Floor 1 still use VLANs 10 and 110 and both complete their service tests. Both switches remain online on the unchanged management VLAN.'),
  ],
  checks:[
    check('baseline','Identify the correct named port and the wrong device profile',(_state,history)=>
      ['profile-list','port-resolution'].every(id=>history.some(event=>event.diagnosticId===id && event.state.profile==='default')),
      'Both names were correct, but the original switch assignment resolved them to the Floor 1 numbers.',
      'Before applying a new profile, compare the current assignment with the values resolved on the desk port.'),
    check('resolution','Verify the scoped profile and effective VLAN mapping',(state,history)=>
      ready(state) && fresh(history,'profile-list','port-resolution'),
      'The Floor 2 switch uses data VLAN 20 and voice VLAN 120. Floor 1 still uses its existing profile.',
      'Assign the prebuilt Floor 2 profile to the one switch and refresh the device assignment and port resolution.'),
    check('services','Verify the two Floor 2 clients and the unaffected Floor 1 paths',(state,history)=>
      ready(state) && fresh(history,'staff-request','phone-call','reference'),
      'Floor 2 data and voice passed fresh tests while the Floor 1 and management paths stayed available.',
      'Repeat the staff, voice, and reference checks after the profile change.'),
  ],
  resources:[{label:'Cisco Meraki VLAN Profiles and supported switch models',url:vlanGuide},
    {label:'Cisco Meraki named VLAN resolution for MS switchports',url:namedPorts}],
});

function fresh(history,...ids) {
  const after = history.slice(history.findLastIndex(event=>event.controlId==='profile')+1);
  return ids.every(id=>after.some(event=>event.diagnosticId===id));
}
