import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const guide = 'https://www.cisco.com/c/en/us/support/docs/wireless/catalyst-9800-series-wireless-controllers/222241-configure-validate-and-troubleshoot-wire.html';
const policyReference = 'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/17-16/config-guide/b_wl_17_16_cg/m_wireless_qos_cg_vewlc1_from_17_3_1_onwards.html';
const phoneSpec = 'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/desk-phone-9800-series/wireless-phone-9821-ds.html';
const profile = 'voice-pilot-policy';
const wlan = 'voice-pilot';
const mac = '0200.0000.9821';
const reads = {
  [`show wireless profile policy detailed ${profile}`]:'policy',
  [`show wireless client mac-address ${mac} detail`]:'client',
  [`show policy-map interface wireless ssid profile-name ${wlan} radio type 5ghz ap name ap-warehouse output`]:'egress',
};

const voicePriority = state => state.pilotEnabled && state.egress==='platinum';
const current = history => history.slice(history.findLastIndex(event=>event.controlId)+1);
const observed = (history,...ids) => ids.every(id=>history.some(event=>event.diagnosticId===id));
const priorities = {
  silver:'DSCP 22 (AF22) · UP 3 · AC_BE',
  gold:'DSCP 34 (AF41) · UP 4 · AC_VI',
  platinum:'DSCP 46 (EF) · UP 6 · AC_VO',
};

export const wifiPhoneQosLab = lab({
  id:'wireless-phone-downstream-qos',area:'Mobile voice access',level:'Professional',kind:'Incident',minutes:11,
  title:'Restore downstream voice priority for a wireless handset',
  summary:'Trace a Cisco 9821 call from the wired RTP stream through the Catalyst 9800 to the AP’s wireless voice queue.',
  ticket:'The new Cisco 9821 registers to Unified CM and establishes calls, but incoming audio breaks up when the pilot AP is busy. The far end hears the handset clearly. An older phone on the same AP and a separate voice WLAN still works. Identify where the downstream media markings change and repair only the pilot WLAN’s egress policy.',
  constraints:[
    'Both handsets use centrally switched WLANs on the same 5 GHz radio. They already have correct IP addressing and call-control registration. The wired far end sends RTP marked Expedited Forwarding (EF, DSCP 46). The AP uses the default Catalyst 9800 DSCP-to-user-priority mapping.',
    'Use the scheduled pilot maintenance window to edit the SSID egress QoS attachment in the dedicated voice-pilot-policy profile. Its ingress policy is already Platinum. The reference WLAN uses a separate profile with Platinum in both directions.',
    'Repeat two-way audio checks with the controlled test traffic active. Check a known best-effort transfer to confirm it stays best effort after the voice fix.',
  ],
  nodes:[
    node('pilot','PILOT HANDSET','Cisco Wireless Phone 9821 · test extension 2810','wp-9821-bun-k9'),
    node('reference','REFERENCE HANDSET','Cisco Wireless Phone 860 · separate WLAN on the same AP','cp-860-k9'),
    node('ap','WAREHOUSE AP','Catalyst CW9166I · 5 GHz radio, wireless queue and CAPWAP','cw9166i'),
    node('wlc','WIRELESS CONTROLLER','Catalyst 9800-L · centrally switched WLANs and separate policy profiles','c9800-l-c-k9'),
    node('cucm','UNIFIED CM','Existing registrations and dial plan','cucm'),
    node('peer','WIRED TEST ENDPOINT','Known EF voice stream and best-effort comparison traffic'),
  ],
  links:[
    link('pilot','ap','Pilot WLAN · 5 GHz',upIf(state=>state.pilotEnabled)),
    link('reference','ap','Separate reference voice WLAN · same radio'),
    link('ap','wlc','CAPWAP and centrally switched media'),
    link('wlc','cucm','IP path for phone provisioning and call signaling'),
    link('wlc','peer','Wired RTP and comparison traffic'),
  ],
  consoles:{wlc:{label:'IOS XE',hint:`show wireless profile policy detailed ${profile}`,readOnly:true,
    help:Object.keys(reads).join('\n'),execute:(command,_mode,api)=>Object.hasOwn(reads,command) ? api.inspect(reads[command]) : '% Type ? for supported wireless QoS diagnostics.'}},
  controls:[
    control('pilotEnabled','wlc','Pilot policy profile state',true,option(true,'Enabled'),option(false,'Shutdown for the pilot change')),
    {...control('egress','wlc','Pilot SSID egress QoS policy','silver',
      option('silver','Silver'),option('gold','Gold'),option('platinum','Platinum')),
    blockReason:state=>state.pilotEnabled ? 'Shut down only the pilot policy profile before editing its egress attachment.' : ''},
    control('load','ap','Replayed client traffic','busy',option('busy','Controlled best-effort load'),option('idle','Idle radio comparison')),
  ],
  diagnostics:[
    diagnostic('policy','wlc','Read the pilot and reference policy profiles',state=>[
      `VOICE-PILOT-POLICY · ${state.pilotEnabled ? 'enabled' : 'shutdown'} · central switching`,
      '  SSID ingress: platinum-up',`  SSID egress: ${state.egress}`,
      'REFERENCE-VOICE-POLICY · enabled · platinum-up ingress · platinum egress',
    ].join('\n')),
    diagnostic('client','wlc','Read the pilot client association and IP status',state=>state.pilotEnabled
      ? `Client ${mac} · AP-WAREHOUSE · 5 GHz · voice-pilot-policy · VLAN 62 · policy manager Run` : 'The pilot profile is shut down and has no associated test client.'),
    diagnostic('egress','wlc','Read the active downstream policy and voice marking',state=>state.pilotEnabled ?
      `Output service policy: ${state.egress}. Incoming EF audio leaves this WLAN as ${priorities[state.egress]}.` :
      'The pilot policy profile is down. Re-enable it to read operational output markings.'),
    diagnostic('wired','peer','Verify voice and comparison markings before the controller',()=>
      'Far-end RTP input uses EF (DSCP 46). The comparison transfer uses DSCP 0. Wired capture shows no missing RTP packets before the controller.'),
    diagnostic('air','ap','Compare the over-the-air voice and data priorities',state=>state.pilotEnabled ?
      `Pilot downlink RTP: ${priorities[state.egress]}. Pilot comparison data: DSCP 0 · UP 0 · AC_BE. Reference call: EF · UP 6 · AC_VO.` :
      'Pilot radio traffic is absent during the profile shutdown. Reference voice remains in AC_VO.'),
    diagnostic('registration','cucm','Verify the pilot and reference call-control state',state=>state.pilotEnabled ?
      'Pilot extension 2810 and reference extension 2811 are registered. Both lines have valid dial plans.' :
      'The pilot handset is offline during maintenance. Reference extension 2811 stays registered.'),
    diagnostic('call','pilot','Start a fresh two-way audio test call',state=>{
      if (!state.pilotEnabled) return 'The pilot handset is offline during the profile shutdown.';
      if (state.load==='idle') return 'The new call sounds clear on an idle radio. Repeat the loaded test to verify the repair.';
      if (state.egress==='gold') return 'The test call is intelligible, but the radio capture puts its downstream audio in the video category.';
      return voicePriority(state) ? 'The call connects. The handset and far end hear the full two-way test passage under controlled load.' :
        'The call connects. The far end hears the handset, but downlink test words are lost while best-effort traffic fills the radio.';
    }),
    diagnostic('bulk','peer','Start a fresh best-effort transfer over the pilot WLAN',state=>state.pilotEnabled ?
      'New comparison transfer succeeds with DSCP 0 and uses the AP’s best-effort queue.' : 'Pilot WLAN is offline during maintenance.'),
    diagnostic('reference','reference','Place a fresh reference call over the separate WLAN',()=>
      'The reference phone remains registered and the new call has clear audio in both directions.'),
  ],
  checks:[
    check('baseline','Trace the audio fault through signaling, wired media, and radio',(_state,history)=>{
      const baseline = history.filter(event=>event.state?.pilotEnabled && event.state.egress==='silver' && event.state.load==='busy');
      return observed(baseline,'policy','client','registration','wired','air','call','reference');
    },'Registration and wired EF traffic work. The pilot downlink reaches the busy AP at best-effort priority while the reference call is clear.',
    'With the original policy and controlled load, compare registration, client association, wired markings, over-the-air priorities, and both voice calls.'),
    check('egress','Verify EF downlink audio reaches the voice access category',(state,history)=>
      voicePriority(state) && observed(current(history),'policy','client','egress','air'),
    'The pilot egress preserves EF. The AP maps the downstream RTP to UP 6 and AC_VO.',
    'Apply the voice egress policy to the pilot profile and re-enable it, then reread the active client, egress policy, and radio sample.'),
    check('fresh-calls','Prove good audio under load and preserve best-effort data',(state,history)=>
      voicePriority(state) && state.load==='busy' && observed(current(history),'registration','call','reference','bulk'),
    'Both fresh calls have two-way audio under the controlled load. The new bulk transfer is still best effort.',
    'Repeat registration, both calls, and the best-effort transfer with the controlled radio load active.'),
  ],
  resources:[{label:'Cisco Catalyst 9800 WLAN QoS configuration and packet validation',url:guide},
    {label:'Cisco IOS XE metal QoS policy markings and application',url:policyReference},
    {label:'Cisco Wireless Phone 9821 capabilities',url:phoneSpec}],
});
