import { check, control, diagnostic, healthyIf, lab, link, node, option, patchCable, upIf } from './define.js';

const area = 'Advanced data-center fabrics';
const dpuGuide = 'https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus9000/106x/configuration/cisco-smart-switches-configuration-guide-for-dpu-security-mode-release-106x/onboarding-and-security-enablement/configure-traffic-redirection-to-the-firewall-service.html';
const dpuOnboarding = 'https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus9000/106x/configuration/cisco-smart-switches-configuration-guide-for-dpu-security-mode-release-106x/onboarding-and-security-enablement/onboarding-security-enablement.html';
const mirrorGuide = 'https://www.cisco.com/c/en/us/td/docs/dcn/nexus3550/3550-f/sw/user-guide/cisco-nexus-3550-f-fusion-user-guide/mirror-hpt.html';
const aciGuide = 'https://www.cisco.com/c/en/us/products/collateral/networking/cloud-networking/application-centric-infrastructure/contract-guide.html';

function observed(history, settings, diagnosticId, predicate) {
  const latest = history.findLastIndex(event=>settings.includes(event.controlId));
  return history.slice(latest+1).some(event=>event.diagnosticId===diagnosticId && predicate(event.state));
}

const dpuUp = state => state.mode==='security';
const ruleReady = state => state.rules==='scoped';
const redirected = state => state.redirect!=='off';
const policyActive = state => dpuUp(state) && state.rules!=='none';
const inspected = state => policyActive(state) && redirected(state);
const pilotReady = state => inspected(state) && state.redirect==='pilot' && ruleReady(state);
const dpuSettings = ['mode','rules','redirect'];

const dpuPolicy = lab({
  id:'nexus-smart-dpu-policy-pilot',area,level:'Architect',kind:'Change',minutes:13,
  title:'Insert a stateful DPU policy into one pilot VRF',
  summary:'Prepare the embedded service before redirecting traffic, prove both directions of an allowed flow, and verify the control and production paths independently.',
  ticket:'Stage Layer 4 segmentation on a Nexus Smart Switch for the routed PILOT VRF. The switch already forwards test traffic in normal network mode. Enable service acceleration, install the approved Hypershield rule, and redirect the pilot only after the service reports ready. Legacy storage runs in a separate VRF.',
  constraints:[
    'The approved rule permits the application workload to initiate TCP 5432 to the database. Its reply belongs to the same stateful flow. An unapproved pilot source must remain denied.',
    'The Hypershield controller and management path are preconfigured. Verify service readiness before steering the pilot VRF. Keep legacy STORAGE outside redirection.',
    'Trace the actual pilot data path after change. A ping to the switch or a successful routed connection before redirection does not verify DPU inspection.',
  ],
  nodes:[
    node('app','PILOT APP','Approved origin in the routed pilot VRF'),
    node('guest','CONTROL WORKLOAD','Unapproved test source in the pilot VRF'),
    node('switch','NEXUS SMART SWITCH','Network processing and internal service redirection','n9324c-se1u'),
    node('dpu','EMBEDDED DPU','Stateful inspection inside the switch'),
    node('controller','HYPERSHIELD','Approval and policy deployment','hypershield'),
    node('db','PILOT DATABASE','TCP 5432 application target'),
    node('storage','LEGACY STORAGE','Independent production VRF probe'),
  ],
  links:[
    link('app','switch','Routed pilot network'),
    link('guest','switch','Unapproved pilot source'),
    link('switch','dpu','Internal service path',healthyIf(inspected)),
    link('controller','dpu','Policy and service registration',upIf(dpuUp)),
    link('switch','db','Database subnet and return path',upIf(state=>!redirected(state) || policyActive(state))),
    link('switch','storage','Separate routed storage VRF',upIf(state=>state.redirect!=='wide')),
  ],
  controls:[
    control('mode','switch','Switch service state','network',option('network','Network-only mode · DPU powered off'),
      option('security','Enable service acceleration and onboard the DPU')),
    control('rules','controller','Approved pilot firewall rules','none',option('none','No pilot rules installed'),
      option('scoped','Allow app to database TCP 5432 with stateful return'),option('wide','Allow any pilot source to the database')),
    control('redirect','switch','Activate firewall service and select routed VRFs','off',option('off','Keep existing routed path'),
      option('pilot','Activate service for PILOT only'),option('wide','Redirect PILOT and legacy STORAGE')),
  ],
  diagnostics:[
    diagnostic('ready','dpu','Read the internal service and accepted rule',state=>{
      if (!dpuUp(state)) return 'The switch is in network-only mode. The embedded inspection service is unavailable.';
      if (state.rules==='none') return 'DPU onboarded. No approved pilot security rule is installed.';
      return ruleReady(state) ? 'Inspection service ready for the pilot. The approved rule is installed on the DPU.'
        : 'Inspection service ready with a broad policy that admits unapproved pilot sources.';
    }),
    diagnostic('trace','switch','Trace a fresh app connection and its reply',state=>{
      if (!redirected(state)) return 'Database responds on the ordinary forwarding path. The DPU has no hits from this session.';
      if (!policyActive(state)) return 'The management probe replies, but redirected pilot packets drop while the service or rules are unavailable.';
      return 'NPU redirect → DPU accepts TCP 5432 → NPU forwards to the database. The DPU recognizes the reply as part of the same session.';
    }),
    diagnostic('denied','guest','Test the unapproved source against the database',state=>{
      if (!inspected(state)) return 'There is no active DPU inspection record for this probe.';
      return ruleReady(state) ? 'A DPU rule denies the unapproved source while the approved application session works.' : 'The broad DPU rule admits this unapproved source.';
    }),
    diagnostic('storage','storage','Verify the independent production storage path',state=>state.redirect==='wide'
      ? 'Legacy storage was redirected too. The pilot rules have no allowance for this test flow.'
      : 'The storage query succeeds over its ordinary network path. No pilot DPU rule handles it.'),
  ],
  checks:[
    check('stage','Prove service and rule readiness before the current cutover',(state,history)=>{
      const cutover = history.findLastIndex(event=>event.controlId==='redirect' && event.value==='pilot');
      return pilotReady(state) && cutover>=0 && observed(history.slice(0,cutover),dpuSettings,'ready',
        sample=>dpuUp(sample) && ruleReady(sample) && sample.redirect==='off');
    },'The pilot service was ready and its rule installed before the VRF was redirected.',
    'Keep redirection off, read the ready service with the approved rules, then steer the pilot.'),
    check('stateful','Verify inspected application traffic and its reply',(state,history)=>pilotReady(state) && observed(history,dpuSettings,'trace',pilotReady),
      'The trace shows DPU inspection and a stateful reply after the final change.',
      'Run a new application connection through the approved service path.'),
    check('deny','Verify the unapproved source is denied',(state,history)=>pilotReady(state) && observed(history,dpuSettings,'denied',pilotReady),
      'The unapproved connection is denied on the active DPU.',
      'Replay the unapproved source probe with the scoped rule and redirection active.'),
    check('preserve','Verify storage in the unaffected VRF',(state,history)=>pilotReady(state) && observed(history,dpuSettings,'storage',pilotReady),
      'The original storage traffic continues outside the pilot service.',
      'Probe storage with the final pilot redirection selected.'),
  ],
  resources:[{label:'Cisco Smart Switch service redirection and readiness',url:dpuGuide},{label:'Cisco DPU onboarding and service enablement',url:dpuOnboarding}],
});

const recorderPatched = state => state.captureLead==='monitor';
const captureActive = state => recorderPatched(state) && state.mirror!=='off';
const captureScope = state => captureActive(state) && state.mirror==='selected';
const captureReady = state => captureScope(state) && state.parser==='hpt';
const captureSettings = ['captureLead','mirror','parser'];

const timestampMirror = lab({
  id:'nexus3550-hpt-monitor-copy',area,level:'Professional',kind:'Change',minutes:11,
  title:'Capture one low-latency input with usable hardware timestamps',
  summary:'Patch a monitor output, copy only the assigned feed, and verify capture fidelity separately from live delivery.',
  ticket:'Add a capture path for lab feed A through a Cisco Nexus 3550-F Fusion HPT. Feeds A and B already pass through untouched Layer 1 patches. The analyzer has one 10 GbE intake and is still connected to its optical test jack. Keep forwarding unchanged, observe only the assigned input, and verify that the recorder decodes the hardware timestamps.',
  constraints:[
    'Use the prequalified 10 GbE lab optics and the reserved mirror output. The mirror accepts ingress sources. Its capture stream does not replace either live feed.',
    'The requested input sustains 7.2 Gb/s and the other sustains 6.1 Gb/s in the replay. Mirroring both exceeds the recorder’s single 10 GbE link.',
    'The switch clock has a verified reference. The recorder must decode the appended HPT metadata and port identity. Compare source and recorded sequence counts during the replay.',
  ],
  nodes:[
    node('source','REPLAY SOURCES','Two lab feeds at 7.2 and 6.1 Gb/s'),
    node('switch','NEXUS 3550-F HPT','Layer 1 forwarding plus a separate monitored copy','n35-fhpt-48x'),
    node('live','LIVE RECEIVERS','Existing destination for both transparently forwarded feeds'),
    node('recorder','CAPTURE HOST','One 10 GbE port and the HPT metadata decoder'),
  ],
  links:[
    link('source','switch','Input A and input B'),
    link('switch','live','Existing transparent forwarding'),
    {...link('switch','recorder','Reserved 10 GbE mirror output',healthyIf(captureScope)),connected:recorderPatched},
  ],
  controls:[
    patchCable('captureLead','recorder','Capture host duplex fiber','bench','fiber',option('bench','Optical test jack'),
      option('monitor','Reserved HPT monitor output')),
    control('mirror','switch','Capture source set','off',option('off','No active mirror'),option('selected','Mirror feed A ingress only'),
      option('both','Mirror feed A and feed B to the same recorder')),
    control('parser','recorder','Capture metadata decoder','standard',option('standard','Standard frame capture only'),
      option('hpt','Decode the appended HPT timestamp and ingress ID')),
  ],
  diagnostics:[
    diagnostic('capture','recorder','Replay both feeds and inspect the recorded copy',state=>{
      if (!captureActive(state)) return 'The analyzer receives no production copy at its assigned port.';
      if (state.mirror==='both') return 'Sustained 13.3 Gb/s of mirrored ingress exceeds the single 10 GbE output and exhausts its capture buffer. The capture has missing sequences.';
      if (state.parser!=='hpt') return 'The assigned feed has no missing sequences, but the recorder does not decode its HPT timestamp or ingress ID.';
      return 'Feed A only. Sequence check passed at replay load. Appended hardware timestamp and ingress identity decode correctly.';
    }),
    diagnostic('live','live','Compare the existing receiver sequences',()=>
      'Both existing receivers see their assigned input sequence through the transparent path. The monitor is a separate copy.'),
  ],
  checks:[
    check('physical','Land the analyzer on the separate monitor output',recorderPatched,
      'The capture host is attached to the reserved mirror output.',
      'Move the analyzer’s lead from the test jack to the correct optical output.'),
    check('source','Keep the monitor input within scope and capacity',captureScope,
      'The mirror carries only the approved feed on the single 10 GbE output.',
      'Select only the assigned ingress feed for this recorder.'),
    check('deterministic','Record a complete, timestamped capture', (state,history)=>captureReady(state) && observed(history,captureSettings,'capture',captureReady),
      'The loaded sample has complete sequence coverage and valid HPT metadata.',
      'Enable the documented decoder, then inspect a fresh replay.'),
    check('in-service','Verify unchanged transparent forwarding',(state,history)=>captureReady(state) && observed(history,captureSettings,'live',captureReady),
      'Both live feeds continued independently of the monitor output.',
      'Read the two live receiver paths after making the capture change.'),
  ],
  resources:[{label:'Cisco Nexus 3550-F HPT mirror inputs, output capacity, and timestamp format',url:mirrorGuide}],
});

const endpointReady = state => state.binding==='web';
const rolesCorrect = state => state.contract==='scoped';
const forwardRequest = state => endpointReady(state) &&
  (rolesCorrect(state) || state.contract==='wide' || state.reverse==='same');
const responseReturns = state => forwardRequest(state) && state.reverse==='reversed';
const aciApproved = state => responseReturns(state) && rolesCorrect(state);
const aciSettings = ['binding','contract','reverse'];

const aciContract = lab({
  id:'aci-epg-contract-turnup',area,level:'Professional',kind:'Incident',minutes:11,
  title:'Restore an ACI application path by checking classification and contract direction',
  summary:'Verify the Web endpoint’s EPG first, then confirm the provider, consumer, and reversed return filter on a narrow contract.',
  ticket:'A pilot web node moved to a new leaf port. The node has link and its gateway replies, but connections to APP on TCP 8443 fail. Restore its association with the WEB endpoint group and verify the WEB-to-APP contract. A separate TEST endpoint group must remain isolated from APP.',
  constraints:[
    'This is a single enforced VRF. Static path classification matches the leaf port and the existing tag 310. WEB consumes the app contract. APP provides it.',
    'The subject applies both directions with reversed filter ports so replies match source TCP 8443. Keep the allow rule scoped to the two intended EPGs.',
    'Verify learned endpoint placement, request and reply traffic, and denied access from TEST.',
  ],
  nodes:[
    node('web','WEB PILOT','Tagged endpoint on a moved access path'),
    node('leaf','ACI LEAF','Learns endpoint and applies policy to routed traffic','nexus9300'),
    node('controller','APIC','Endpoint group binding and contract policy','apic'),
    node('app','APP PROVIDER','Authorized application service on TCP 8443'),
    node('test','TEST EPG','Unapproved application probe source'),
  ],
  links:[
    link('web','leaf','Access port with VLAN tag 310',healthyIf(endpointReady)),
    link('controller','leaf','Fabric-facing policy and endpoint state'),
    link('leaf','app','WEB-to-APP contract',upIf(responseReturns)),
    link('test','leaf','Separate endpoint group'),
  ],
  controls:[
    control('binding','controller','Pilot leaf path binding','old',option('old','Tag 310 remains mapped to STAGING on this port'),
      option('web','Tag 310 on this port maps to WEB')),
    control('contract','controller','TCP 8443 contract relationships','reversed',option('reversed','APP consumes; WEB provides'),
      option('scoped','WEB consumes; APP provides'),option('wide','Allow the app service from every test EPG')),
    control('reverse','controller','Return filter for the contract','same',option('same','Both directions · same destination port'),
      option('reversed','Both directions · reverse source and destination ports')),
  ],
  diagnostics:[
    diagnostic('learned','leaf','Check the pilot endpoint and its policy group',state=>endpointReady(state)
      ? 'WEB node is learned on the new leaf path, tag 310, in EPG WEB.' : 'The endpoint is learned under STAGING on the new leaf path.'),
    diagnostic('application','web','Open a new app session and trace request and return',state=>{
      if (!forwardRequest(state)) return 'The new request is denied before reaching the APP service. Verify endpoint classification and the provider/consumer relationship.';
      if (!responseReturns(state)) return 'The request arrives at APP, but the reply fails the unchanged destination-port match on return.';
      return 'WEB-to-APP request uses destination 8443. APP-to-WEB reply uses source 8443. The service exchange succeeds.';
    }),
    diagnostic('unapproved','test','Test the APP port from the unrelated TEST endpoint',state=>{
      if (state.contract!=='wide') return 'The TEST source is denied by the intended policy boundary.';
      return state.reverse==='reversed' ? 'The broad permit authorizes the TEST request and its reply.'
        : 'The broad permit authorizes the TEST request. The reply fails the unchanged destination-port match.';
    }),
  ],
  checks:[
    check('placement','Confirm the WEB endpoint is classified on its new path',(state,history)=>endpointReady(state) &&
      observed(history,aciSettings,'learned',endpointReady),
      'The moved endpoint is learned in the WEB group with the correct tag.',
      'Fix the static path binding and inspect the leaf’s endpoint table with the final settings.'),
    check('contract','Scope the contract and its return filter',aciApproved,
      'WEB consumes the narrow contract and receives replies from the APP provider.',
      'Compare EPG roles and the return filter’s source port.'),
    check('traffic','Verify the permitted app exchange',(state,history)=>aciApproved(state) && observed(history,aciSettings,'application',aciApproved),
      'The pilot request and reply match the expected traffic directions.',
      'Start a new application exchange after applying the finished policy.'),
    check('unrelated','Prove TEST cannot use the app service',(state,history)=>aciApproved(state) && observed(history,aciSettings,'unapproved',aciApproved),
      'TEST remains denied while WEB can use the application.',
      'Verify a fresh TEST connection after fixing the narrow contract.'),
  ],
  resources:[{label:'Cisco ACI contracts, endpoint groups, and reverse filter ports',url:aciGuide}],
});

export const advancedFabricLabs = [dpuPolicy,timestampMirror,aciContract];
