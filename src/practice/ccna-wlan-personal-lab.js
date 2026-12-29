import { check, control, diagnostic, healthyIf, lab, link, node, option as o } from './define.js';

const securityModes = {
  'retired-psk':'WPA2-Personal · AES · retired pilot key',
  'approved-psk':'WPA2-Personal · AES · approved pilot key',
  enterprise:'WPA2-Enterprise · 802.1X',
  open:'Open · no Layer 2 authentication',
};
const wlanPolicies = {
  staging:{name:'STAGING-POLICY', vlan:41},
  onboarding:{name:'SETUP-POLICY', vlan:42},
};

const advertisedOnPilot = state => state.scope!=='disabled';
const pilotAuthenticates = state => advertisedOnPilot(state) && state.security==='approved-psk';
const workingDhcpPath = state => pilotAuthenticates(state) && state.mapping==='onboarding';

function observedInOrder(history, ...steps) {
  let position = history.findLastIndex(event=>event.controlId);
  return steps.every(id=>{
    position = history.findIndex((event,index)=>index>position && event.diagnosticId===id);
    return position!==-1;
  });
}

export const ccnaWlanPersonalLab = lab({
  id:'ccna-wlan-personal',area:'Wireless',level:'Associate',kind:'Change',minutes:11,
  title:'Bring up a WPA2-Personal pilot WLAN on a Catalyst 9800',
  summary:'Match the pilot client’s key, map the WLAN to its onboarding VLAN, and verify the pilot stays on one AP.',
  ticket:'The setup laptop can see PILOT-SETUP but cannot open the device enrollment portal. Fix the pilot WLAN’s security and policy assignment. Prove that the managed laptop obtains an address and reaches the portal, and that the pilot SSID is absent on the office AP while its corporate WLAN still works.',
  constraints:[
    'PILOT-SETUP is approved only on AP-PILOT, on 2.4 and 5 GHz. This lab client supports WPA2-Personal with AES (CCMP). Its managed profile already has the current pilot key. Use the approved key without displaying it.',
    'AP-PILOT uses the PILOT-ROOM policy tag. Use the tag to map the PILOT-SETUP WLAN profile to SETUP-POLICY. That policy uses central switching on VLAN 42, which already has DHCP and a route to the portal.',
    'The office AP uses OFFICE-DEFAULT. Retain its CORP-STAFF WLAN and policy. Keep the AP uplinks, controller uplink, and wired gateway configuration as they are.',
  ],
  nodes:[
    node('client','SETUP-LAPTOP','Managed profile with the approved pilot key'),
    node('pilot','AP-PILOT','Catalyst AP in the enrollment room','cw9172i'),
    node('office','AP-OFFICE','Office AP and corporate Wi-Fi probe','cw9172i'),
    node('controller','CAMPUS-WLC','Catalyst 9800-L WLAN profiles and policy tags','c9800-l-c-k9'),
    node('distribution','CAMPUS-SW','Controller uplink and routed client VLANs','c9500-48y4c'),
    node('portal','ENROLLMENT','HTTPS device enrollment portal'),
  ],
  links:[
    link('client','pilot','PILOT-SETUP · 5 GHz client association',healthyIf(pilotAuthenticates)),
    link('pilot','controller','AP management and centrally switched CAPWAP traffic'),
    link('office','controller','Office AP and separate corporate WLAN'),
    link('controller','distribution','Controller trunk · VLANs 41, 42 and corporate VLAN'),
    link('distribution','portal','Routed enrollment access from VLAN 42'),
  ],
  controls:[
    control('security','controller','PILOT-SETUP WLAN Layer 2 security','retired-psk',
      ...Object.entries(securityModes).map(([value,label])=>o(value,label))),
    control('mapping','controller','Policy profile mapped to PILOT-SETUP','staging',
      o('staging','STAGING-POLICY · VLAN 41'),o('onboarding','SETUP-POLICY · VLAN 42')),
    control('scope','controller','Policy tags that advertise PILOT-SETUP','both',
      o('both','PILOT-ROOM and OFFICE-DEFAULT'),o('pilot','PILOT-ROOM only'),o('disabled','Neither policy tag')),
  ],
  diagnostics:[
    diagnostic('wlan-readback','controller','Read WLAN security and applied policy mapping',state=>{
      const {name,vlan} = wlanPolicies[state.mapping];
      return `PILOT-SETUP: ${securityModes[state.security]}.\nMapped policy: ${name}, central switching, VLAN ${vlan}.\nTags advertising PILOT-SETUP: ${state.scope==='both' ? 'PILOT-ROOM and OFFICE-DEFAULT' : state.scope==='pilot' ? 'PILOT-ROOM only' : 'none'}.`;
    }),
    diagnostic('join','client','Reconnect the managed setup laptop to PILOT-SETUP',state=>{
      if (!advertisedOnPilot(state)) return 'The pilot AP does not advertise PILOT-SETUP. Check the WLAN mapping in its policy tag.';
      if (state.security==='retired-psk') return 'PILOT-SETUP is visible on 5 GHz. WPA2 key negotiation failed, and the client cannot proceed to DHCP.';
      if (!pilotAuthenticates(state)) return 'PILOT-SETUP is visible on 5 GHz. The configured security method does not match the managed WPA2-Personal client profile.';
      return 'The setup laptop completed WPA2-Personal authentication with AES on AP-PILOT at 5 GHz. Check the client’s addressing separately.';
    }),
    diagnostic('lease','client','Request a DHCP lease and read the assigned network',(state,history)=>{
      if (!pilotAuthenticates(state) || !observedInOrder(history,'join')) return 'Reconnect and complete WLAN authentication before checking the lease.';
      if (state.mapping==='staging') return 'The controller places the authenticated client on VLAN 41. DHCP discovers go out, but the staging network has no active scope.';
      return 'DHCP ACK on VLAN 42. Lease 10.42.0.52/24, default gateway 10.42.0.1.';
    }),
    diagnostic('portal-probe','client','Open the enrollment portal from the connected laptop',(state,history)=>
      workingDhcpPath(state) && observedInOrder(history,'join','lease')
        ? 'HTTPS returned HTTP 200 from the enrollment portal over the pilot WLAN.'
        : 'No verified enrollment path. Reconnect the laptop and obtain the VLAN 42 lease.'),
    diagnostic('office-probe','office','Check the office SSIDs and the corporate test client',state=>{
      const pilot = state.scope==='both' ? 'PILOT-SETUP is visible on AP-OFFICE outside the test room.' : 'PILOT-SETUP is absent from AP-OFFICE.';
      return `${pilot} The corporate test client still authenticates on CORP-STAFF and opens its office application.`;
    }),
  ],
  checks:[
    check('security','Verify WPA2-Personal and a fresh pilot client connection',(state,history)=>
      pilotAuthenticates(state) && observedInOrder(history,'wlan-readback','join'),
      'The controller shows the approved WPA2-Personal profile and the managed laptop completes authentication.',
      'Use the approved pilot key with WPA2-Personal, inspect the controller settings, and reconnect the client.'),
    check('client-vlan','Verify the pilot policy and DHCP on VLAN 42',(state,history)=>
      workingDhcpPath(state) && observedInOrder(history,'join','lease'),
      'The authenticated client obtained a VLAN 42 lease from the onboarding network.',
      'Map PILOT-SETUP to SETUP-POLICY, reconnect the laptop, and request a fresh DHCP lease.'),
    check('enrollment','Verify enrollment access after the connection and lease',(state,history)=>
      workingDhcpPath(state) && observedInOrder(history,'join','lease','portal-probe'),
      'The newly connected pilot client reaches the HTTPS enrollment portal.',
      'Open the enrollment portal after the laptop has joined and obtained its lease.'),
    check('pilot-scope','Verify pilot isolation and the existing corporate WLAN',(state,history)=>
      state.scope==='pilot' && observedInOrder(history,'office-probe'),
      'AP-OFFICE does not advertise PILOT-SETUP, and CORP-STAFF still works there.',
      'Keep the pilot mapping in PILOT-ROOM only and rerun the office test.'),
  ],
  resources:[
    {label:'Cisco Catalyst 9800 WLAN security',url:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/17-18/config-guide/b_wl_17_18_cg/m_wlan_security_9800.html'},
    {label:'Cisco Catalyst 9800 WLAN policy profiles and AP policy tags',url:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/17-18/config-guide/b_wl_17_18_cg/m_config_model.html'},
  ],
});
