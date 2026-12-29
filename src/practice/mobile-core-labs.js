import { check, control, diagnostic, healthyIf, lab, link, node, option, upIf } from './define.js';

const area = 'Mobile networks';
const amf = 'support-wireless-ultra-cloud-core-access-mobility-management-function';
const smf = 'support-wireless-ultra-cloud-core-session-management-function';
const upf = 'support-wireless-ultra-cloud-core-user-plane-function';
const sessionGuide = 'https://www.cisco.com/c/en/us/td/docs/wireless/ucc/smf/2026-04/config-and-admin/ucc-5g-smf-configuration-and-administration-guide-release-2026-04/m_5g-smf-overview.html';
const selectionGuide = 'https://www.cisco.com/c/en/us/td/docs/wireless/ucc/smf/2025-01/config-and-admin/b_ucc-5g-smf-config-and-admin-guide_2025-01/m_policy-and-user-plane-management.html';
const handoverGuide = 'https://www.cisco.com/c/en/us/td/docs/wireless/ucc/smf/b_SMF/SMF_chapter_01000.html';
const voiceGuide = 'https://www.cisco.com/c/en/us/td/docs/wireless/quantum-policy-suite/R24-2-0/CPS-MobileConfigurationGuide/cps24-2-0mobileconfigurationguide/m_rxservices_1910.html';

function observationsSinceChange(history, settings) {
  const latest = history.findLastIndex(({controlId})=>settings.includes(controlId));
  return history.slice(latest+1).filter(({diagnosticId})=>diagnosticId);
}

const entitled = state => state.entitlement!=='default';
const correctCore = state => state.anchor==='plant';
const plantSession = state => entitled(state) && correctCore(state) && state.n4!=='blocked';
const approvedProvision = state => plantSession(state) && state.entitlement==='pilot' && state.n4==='paired';
const provisioning = ['entitlement','anchor','n4'];

function provisionEvidence(history,id) {
  return observationsSinceChange(history,provisioning).some(event=>event.diagnosticId===id && approvedProvision(event.state));
}

const pduActivation = lab({
  id:'five-g-private-pdu-session',area,level:'Professional',kind:'Incident',minutes:12,
  title:'Restore a registered 5G device’s private data session',
  summary:'Follow a 5G standalone device from registration to DNN authorization, UPF programming, and a live application reply.',
  ticket:'A registered 5G standalone test sensor cannot reach its factory telemetry service. The device requests plant.telemetry on the pilot slice. The radio and registration checks already pass. Restore its data session using the approved subscription and the factory user plane.',
  constraints:[
    'Keep the existing radio and registration setup. The data network name (DNN) and slice identify the requested service.',
    'Authorize only the named pilot subscription. Select the factory UPF for this DNN, and restore N4 PFCP between the approved session manager and user plane.',
    'Verify a new application exchange from the pilot and confirm that the unentitled control device cannot access the factory data network.',
  ],
  nodes:[
    node('ue','PILOT SENSOR','Registered 5G standalone user equipment'),
    node('ran','PILOT gNodeB','Radio access and N2 control / N3 subscriber traffic'),
    node('amf','ACCESS AND MOBILITY','Registration and control signaling',amf),
    node('smf','SESSION MANAGEMENT','DNN selection and N4 programming',smf),
    node('udm','SUBSCRIBER DATA','Pilot entitlement and unentitled control record'),
    node('upf','FACTORY USER PLANE','N3 tunnel ingress and N6 data network',upf),
    node('service','TELEMETRY SERVICE','Approved factory data network endpoint'),
  ],
  links:[
    link('ue','ran','5G NR access'),
    link('ran','amf','N2 signaling'),
    link('amf','smf','Session control exchange'),
    link('smf','udm','Subscription lookup'),
    link('smf','upf','N4 state programming',upIf(state=>correctCore(state) && state.n4!=='blocked')),
    link('ran','upf','N3 subscriber GTP-U',upIf(plantSession)),
    link('upf','service','N6 factory data network'),
  ],
  controls:[
    control('entitlement','udm','Private DNN entitlement','default',option('default','General Internet profile only'),
      option('pilot','Allow plant.telemetry on the approved pilot subscription'),option('all','Allow plant.telemetry on every test subscription')),
    control('anchor','smf','UPF selection for plant.telemetry','default',option('default','Use the default Internet UPF group'),
      option('plant','Select the factory UPF group for the pilot DNN and slice')),
    control('n4','smf','N4 reachability policy','blocked',option('blocked','PFCP blocked after transport change'),
      option('paired','Allow PFCP between the approved SMF and factory UPF'),option('open','Allow PFCP through the whole control subnet')),
  ],
  diagnostics:[
    diagnostic('registration','amf','Inspect registration and requested service',()=>
      'The device is registered. It requests DNN plant.telemetry on the pilot slice. Check the session and user-plane paths separately.'),
    diagnostic('pdu','smf','Inspect private PDU session establishment',state=>{
      if (!entitled(state)) return 'The subscription does not authorize plant.telemetry on the pilot slice.';
      if (!correctCore(state)) return 'The DNN is authorized, but the default Internet UPF group is ineligible for this factory data network.';
      if (state.n4==='blocked') return 'The factory UPF is selected. N4 session programming times out before data forwarding starts.';
      return 'N4 session programming succeeded. The factory UPF has the N3 tunnel and N6 forwarding rules for the assigned device address.';
    }),
    diagnostic('telemetry','ue','Start a fresh private telemetry exchange',state=>plantSession(state)
      ? 'The factory service acknowledges the sensor. N3 uplink and downlink counters both increment for the pilot.'
      : 'The registered sensor receives no private service response. Inspect the requested PDU session.'),
    diagnostic('unentitled','service','Probe the unentitled control device',state=>{
      if (plantSession(state) && state.entitlement==='all') return 'The unentitled device is admitted by the broad subscription policy.';
      return approvedProvision(state) ? 'The control device is denied a private session while the pilot service remains active.'
        : 'The approved pilot path has not been established, so this probe cannot verify selective access.';
    }),
  ],
  checks:[
    check('subscriber','Scope the DNN to the pilot subscription',state=>state.entitlement==='pilot',
      'Only the pilot subscriber has the approved DNN and slice combination.',
      'Check subscription scope for the requested DNN.'),
    check('anchor','Install forwarding through the approved UPF and N4 pair',approvedProvision,
      'The factory UPF is programmed through its approved N4 relationship.',
      'Check UPF selection and the N4 endpoint scope.'),
    check('data','Observe a bidirectional application exchange', (state,history)=>approvedProvision(state) && provisionEvidence(history,'telemetry'),
      'The pilot received the application acknowledgment and forwarded packets both ways.',
      'Start a fresh telemetry session with the approved control configuration in place.'),
    check('negative','Deny the unentitled subscriber with service in operation', (state,history)=>approvedProvision(state) && provisionEvidence(history,'unentitled'),
      'The test subscriber has no private session while the pilot can use the service.',
      'Keep the pilot in service, then run the unentitled subscriber test.'),
  ],
  resources:[{label:'Cisco 5G Session Management Function overview',url:sessionGuide},{label:'Cisco DNN policy and UPF selection',url:selectionGuide}],
});

const targetActive = state => state.cell==='target';
const targetPackets = state => state.n3==='paired' || state.n3==='open';
const maintenancePath = state => !targetActive(state) || targetPackets(state);

function handoverEvidence(history) {
  const samples = history.filter(({diagnosticId})=>diagnosticId==='traffic');
  const original = samples.findIndex(({state})=>!targetActive(state));
  const failed = samples.findIndex(({state},index)=>index>original && targetActive(state) && !targetPackets(state));
  const rollback = samples.findIndex(({state},index)=>index>failed && !targetActive(state));
  const lastChange = history.findLastIndex(({controlId})=>Boolean(controlId));
  return {
    failure:original>=0 && failed>original && rollback>failed,
    recovery:rollback>=0 && samples.slice(rollback+1).some(({state})=>targetActive(state) && state.n3==='paired') &&
      history.slice(lastChange+1).some(({diagnosticId})=>diagnosticId==='traffic'),
  };
}

const mobility = lab({
  id:'five-g-handover-n3-transport',area,level:'Architect',kind:'Incident',minutes:12,
  title:'Recover 5G traffic after a handover to a new cell',
  summary:'Compare successful path switch signaling with real GTP-U forwarding, then retest the same device and address on the target cell.',
  ticket:'A pilot device works on the source cell. Its intra-5G handover to a neighboring gNodeB completes, but its application hangs. The AMF and UPF anchor stay in place. Test the source path, reproduce the target failure, and repair the target’s N3 transport without rebuilding the subscriber session.',
  constraints:[
    'The two cells use Xn-based handover. A successful path switch updates the UPF with the target gNodeB’s tunnel information through N4.',
    'The target gNodeB can ping the UPF, but its new transport policy admits only the health probe. Permit GTP-U between the approved target gNodeB and UPF endpoints.',
    'Verify the failed target attempt, recover the live test on the source cell, and retest on the target with the original PDU session and device address.',
  ],
  nodes:[
    node('ue','MOBILE TEST DEVICE','Pilot device with PDU session M32'),
    node('source','SOURCE gNodeB','Initial serving radio and known-good N3 path'),
    node('target','TARGET gNodeB','Adjacent radio and new N3 transport'),
    node('smf','CORE SESSION CONTROL','AMF and SMF path switch handling',smf),
    node('wan','RAN TRANSPORT','Target N3 network and scoped GTP-U policy','ncs540'),
    node('upf','UNCHANGED UPF','Same session anchor before and after handover',upf),
    node('app','TEST APPLICATION','Bidirectional continuous traffic monitor'),
  ],
  links:[
    {...link('ue','source','Source radio link'),connected:state=>!targetActive(state)},
    {...link('ue','target','Target radio link'),connected:targetActive},
    link('source','target','Xn coordination'),
    link('target','smf','Path switch signaling via AMF'),
    link('smf','upf','N4 session modification'),
    link('source','upf','Known-good source N3'),
    link('target','wan','Target N3 underlay'),
    link('wan','upf','Target N3 GTP-U',healthyIf(targetPackets)),
    link('upf','app','N6 application path'),
  ],
  controls:[
    control('cell','ue','Pilot serving cell','source',option('source','Source cell'),option('target','Move the pilot to the target cell')),
    control('n3','wan','Target N3 transport policy','icmp',option('icmp','Permit the existing ICMP health check only'),
      option('paired','Permit GTP-U for the approved target and UPF pair'),option('open','Permit GTP-U from all radio transport subnets')),
  ],
  diagnostics:[
    diagnostic('path-switch','smf','Read the session anchor and current tunnel endpoint',state=>targetActive(state)
      ? 'Path switch accepted. N4 modification installs the target gNodeB tunnel for M32. UE address and UPF anchor are unchanged.'
      : 'M32 uses the source gNodeB tunnel. The device retains its assigned address and UPF anchor.'),
    diagnostic('underlay','wan','Compare health probe and encapsulated traffic',state=>targetPackets(state)
      ? 'The target and UPF can exchange GTP-U. Review the permitted endpoint scope.'
      : 'ICMP replies. GTP-U matching the target gNodeB and UPF is dropping at the transport boundary.'),
    diagnostic('traffic','app','Measure both directions on the live subscriber session',state=>maintenancePath(state)
      ? 'M32, device 192.0.2.32. Application replies and both N3 counters increment on the '+(targetActive(state) ? 'target' : 'source')+' cell.'
      : 'M32 remains established on the target. The application receives no reply over the target tunnel.'),
  ],
  checks:[
    check('reproduce','Demonstrate target failure and recovery on the source',(_state,history)=>handoverEvidence(history).failure,
      'The application worked on the source, failed on the target, and resumed after returning to the source.',
      'Capture the three application observations in order before the successful target test.'),
    check('scoped-n3','Permit the intended target N3 traffic',state=>state.n3==='paired',
      'The target and UPF have a scoped GTP-U path.',
      'Match both N3 endpoints and the required user-plane protocol.'),
    check('continuous','Retest the target on the same session and address',(state,history)=>targetActive(state) && state.n3==='paired' &&
      handoverEvidence(history).failure && handoverEvidence(history).recovery,
      'The application replies on the target radio using the original session M32 and the same device address.',
      'After the rollback and transport repair, move to the target and measure the application again.'),
  ],
  resources:[{label:'Cisco Xn handover and N4 path switch behavior',url:handoverGuide}],
});

const voiceMedia = state => state.pcc!=='signal' && state.admission==='enabled';
const approvedVoice = state => voiceMedia(state) && state.pcc==='media';
const voiceSettings = ['pcc','admission'];

function voiceEvidence(history,id) {
  return observationsSinceChange(history,voiceSettings).some(event=>event.diagnosticId===id && approvedVoice(event.state) && event.state.load==='busy');
}

const volte = lab({
  id:'volte-dedicated-voice-bearer',area,level:'Professional',kind:'Incident',minutes:12,
  title:'Restore the dedicated media bearer for a VoLTE pilot call',
  summary:'Separate SIP signaling from voice media, restore narrowly matched policy, and prove voice and ordinary data remain usable during load.',
  ticket:'The LTE pilot can register with IMS and exchange SIP messages, but its test calls lose media when the cell is busy. The downlink test scheduler shares capacity with ordinary data. Restore the dedicated voice treatment and verify the policy under load.',
  constraints:[
    'This lab uses QCI 5 for IMS signaling, QCI 1 for admitted voice media, and QCI 9 for the pilot Internet service. Roles remain separate throughout the change.',
    'Use the PCRF policy decision requested over Rx and installed at the packet gateway over Gx. Match the negotiated voice media flow, and verify the pilot cell admits its dedicated bearer.',
    'Run a fresh test call and a simultaneous ordinary data probe with the cell under the defined replay load.',
  ],
  nodes:[
    node('ue','LTE TEST PHONE','VoLTE pilot subscriber'),
    node('cell','PILOT LTE CELL','Radio bearer admission and replay scheduler'),
    node('pgw','PACKET GATEWAY','StarOS packet gateway and policy enforcement','asr55-chs-sys'),
    node('pcrf','POLICY CONTROL','Authorization for a dedicated voice bearer','mobile-policy'),
    node('ims','IMS SIGNALING','P-CSCF signaling and media description'),
    node('peer','CALL TEST PEER','RTP loopback measurement'),
  ],
  links:[
    link('ue','cell','LTE radio access'),
    link('cell','pgw','LTE bearer path via the serving gateway'),
    link('pgw','ims','IMS SIP signaling bearer'),
    link('ims','pcrf','Rx authorization request'),
    link('pcrf','pgw','Gx policy and charging rule'),
    link('pgw','peer','Voice media and data replay',healthyIf(state=>state.load==='quiet' || approvedVoice(state))),
  ],
  controls:[
    control('pcc','pcrf','Pilot QoS rule scope','signal',option('signal','IMS signaling policy only'),
      option('media','Match negotiated voice RTP for dedicated QCI 1'),option('broad','Apply QCI 1 to all pilot traffic')),
    control('admission','cell','Dedicated bearer admission','blocked',option('blocked','Pilot dedicated bearer is not admitted'),
      option('enabled','Admit the authorized voice bearer on the pilot cell')),
    control('load','cell','Replay load','quiet',option('quiet','Quiet-cell baseline'),option('busy','Concurrent voice and data replay')),
  ],
  diagnostics:[
    diagnostic('signal','ims','Check IMS registration and SIP call setup',()=>
      'IMS registration succeeds and SIP setup signaling completes on QCI 5. Media quality still needs a separate test.'),
    diagnostic('bearer','pgw','Inspect dedicated bearer and packet classifiers',state=>{
      if (state.pcc==='signal') return 'The packet gateway has the signaling policy, but no QCI 1 rule for negotiated RTP.';
      if (state.admission==='blocked') return 'The PCRF supplies a voice rule, but the pilot cell does not admit the dedicated bearer.';
      return state.pcc==='broad' ? 'The dedicated policy matches voice and unrelated traffic.'
        : 'Voice uses the admitted QCI 1 bearer. Signaling remains QCI 5 and ordinary data remains QCI 9.';
    }),
    diagnostic('voice','peer','Start a new call and measure RTP under current load',state=>{
      if (state.load==='quiet') return 'The cell is quiet. This sample does not establish performance during competition for resources.';
      if (!voiceMedia(state)) return 'SIP signaling completes. The RTP replay shows loss under load without the admitted dedicated bearer.';
      return approvedVoice(state) ? 'Dedicated QCI 1 admitted. Two-way RTP passes within the pilot loss target under load.'
        : 'RTP replies, but the policy also elevates the data replay. Review policy scope.';
    }),
    diagnostic('scope','ue','Check SIP and data alongside the test call',state=>{
      if (state.load!=='busy') return 'Enable concurrent replay to verify voice, signaling, and data together.';
      if (state.pcc==='broad') return 'Ordinary data is misclassified into the voice rule.';
      return approvedVoice(state) ? 'SIP stays on QCI 5 and the data probe passes on QCI 9 while voice uses QCI 1.'
        : 'Signaling and data are reachable. The pilot’s dedicated media bearer is not verified.';
    }),
  ],
  checks:[
    check('bearer','Match and admit only the approved voice media bearer',approvedVoice,
      'The call’s RTP receives its dedicated voice bearer while normal service classifications stay separate.',
      'Inspect the negotiated media policy and pilot cell admission.'),
    check('rtp','Verify two-way RTP with the cell under load', (state,history)=>approvedVoice(state) && voiceEvidence(history,'voice'),
      'The dedicated voice replay passed the loss target under concurrent load.',
      'Start a new call and run the media replay while the cell is busy.'),
    check('scope','Verify data and signaling retain the expected treatment',(state,history)=>approvedVoice(state) && voiceEvidence(history,'scope'),
      'The parallel data and signaling checks confirmed that the new voice rule was narrowly scoped.',
      'Test both the data flow and SIP signaling alongside the loaded test call.'),
  ],
  resources:[{label:'Cisco Policy Suite VoLTE policy and Rx bearer requests',url:voiceGuide}],
});

export const mobileCoreLabs = [pduActivation,mobility,volte];
