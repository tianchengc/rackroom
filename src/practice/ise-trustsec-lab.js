import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const inlineGuide = 'https://www.cisco.com/c/en/us/support/docs/switches/catalyst-9300-series-switches/220183-troubleshoot-trustsec-inline-tagging.html';
const aclGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/cts/b_1718_cts_9300_cg/configuring_security_group_acl_policies.html';
const keepsTags = state => state.propagation==='inline' && state.trust==='preserve';
const scoped = state => keepsTags(state) && state.matrix==='approved';
const applied = state => scoped(state) && state.mode==='enforce';
const pilotChanges = ['propagation','trust','matrix','mode'];

function observed(history,id,matches) {
  const latest = history.findLastIndex(event=>pilotChanges.includes(event.controlId));
  return history.slice(latest+1).some(event=>event.diagnosticId===id && matches(event.state));
}

function staged(history) {
  const cutover = history.findLastIndex(event=>event.controlId==='mode' && event.value==='enforce');
  if (cutover<0 || history.slice(cutover+1).some(event=>pilotChanges.includes(event.controlId))) return false;
  const before = history.slice(0,cutover);
  return observed(before,'tags',sample=>scoped(sample) && sample.mode==='monitor') &&
    observed(before,'counters',sample=>scoped(sample) && sample.mode==='monitor');
}

function probeResult(state, source) {
  if (!keepsTags(state)) return 'The reporting service responds through the pilot fallback. The switch cannot apply different policies to the two users because their original tags were lost.';
  if (state.matrix==='open') return 'The reporting service responds. The current matrix permits both client groups.';
  const denied = source==='contractor' || state.matrix==='deny-both';
  if (!denied) return 'The employee completes HTTPS and the permit counter for SGT 10 to destination group 40 increases.';
  if (state.mode==='monitor') return 'HTTPS still succeeds in monitor mode. The corresponding source-to-destination cell records a would-be deny.';
  return source==='contractor' ? 'The contractor cannot open HTTPS. The enforce-mode deny counter for SGT 20 to destination group 40 increases.'
    : 'The employee cannot open HTTPS. The pilot matrix blocks the approved source too.';
}

export const iseTrustSecLab = lab({
  id:'ise-trustsec-inline-enforcement',area:'Identity and network access',level:'Architect',kind:'Change',minutes:13,
  title:'Carry TrustSec tags to the enforcement switch and stage a group policy',
  summary:'Verify classification and tag transport, preview a scoped group rule in monitor mode, then prove the live policy and an unaffected service.',
  ticket:'Roll out one group-based policy to a reporting service. Employees should keep HTTPS access, contractors should lose access to Reporting, and both groups should keep their approved internal DNS service. ISE grants access at the edge already. Verify the group tags at the enforcement switch, run the pilot in monitor mode, then apply the change and test both clients.',
  constraints:[
    'Two Catalyst 9300s run IOS XE 17.18 and share a supported Ethernet link. The access switch assigns employee SGT 10 and contractor SGT 20 from existing ISE sessions. Routing and address assignments are already working.',
    'The service switch maps the Reporting and DNS destinations locally to groups 40 and 50. There is no IP-to-SGT source transport such as SXP in this lab. Use inline tags on the approved switch-to-switch link. Keep all endpoint-facing ports outside that trust relationship.',
    'The pilot matrix permits employee HTTPS to Reporting, denies contractor traffic to Reporting, and preserves DNS for both groups. Verify the would-be decision while monitor mode is active before enforcing.',
  ],
  nodes:[
    node('ise','ISE POLICY SERVICE','RADIUS authorization and the group policy matrix','ise'),
    node('employee','EMPLOYEE','Authorized client assigned SGT 10'),
    node('contractor','CONTRACTOR','Authorized network client assigned SGT 20'),
    node('access','ACCESS C9300','Classifies the authenticated sessions and sends the source tag','c9300'),
    node('service','SERVICE C9300','Receives the source tag, resolves destination group, and applies policy','trustsec'),
    node('report','REPORTING','HTTPS application in destination group 40'),
    node('dns','INTERNAL DNS','Unaffected service in destination group 50'),
  ],
  links:[
    link('employee','access','Employee access session'),
    link('contractor','access','Contractor access session'),
    link('ise','access','RADIUS authorization and source SGT'),
    link('ise','service','Downloaded group policy'),
    link('access','service','Trusted switch link carrying inline SGTs',healthyIf(keepsTags)),
    link('service','report','Local destination group 40'),
    link('service','dns','Local destination group 50'),
  ],
  controls:[
    control('propagation','access','Approved switch uplink tagging','plain',option('plain','Forward without inline SGT propagation'),
      option('inline','Propagate the authenticated source SGT on the switch uplink')),
    control('trust','service','Ingress policy from the access switch','overwrite',
      option('overwrite','Apply the transit port’s static SGT 99'),option('preserve','Trust received SGTs on the approved switch port')),
    control('matrix','ise','Reporting policy matrix','open',option('open','Permit both groups to Reporting'),
      option('deny-both','Deny both groups to Reporting'),option('approved','Permit employee HTTPS and deny contractor access to Reporting')),
    control('mode','service','Reporting pilot cells','monitor',option('monitor','Monitor the proposed decisions'),
      option('enforce','Enforce the decisions for both Reporting cells')),
  ],
  diagnostics:[
    diagnostic('sessions','access','Read both access-session authorization results',()=>
      'The employee session is authorized with SGT 10. The contractor session is authorized with SGT 20. Both learned their assigned tag at the access port.'),
    diagnostic('tags','service','Trace received source tags and local destination mapping',state=>{
      if (state.propagation!=='inline') return 'Both access sessions have tags, but the inter-switch frame arrives without an inline SGT. The ingress policy uses static SGT 99.';
      if (state.trust!=='preserve') return 'The inter-switch frame carries the original SGT, but this ingress port applies static SGT 99 to both sources.';
      return 'The service switch uses source SGT 10 for employees and 20 for contractors. Its local destinations are Reporting 40 and DNS 50.';
    }),
    diagnostic('counters','service','Replay both Reporting probes and read the SGACL counters',state=>{
      if (!keepsTags(state)) return 'No changes on the employee and contractor cells. Both samples hit the transit fallback instead.';
      if (state.matrix==='open') return 'Both Reporting cells show permits. No evaluated deny for the contractor path.';
      if (state.matrix==='deny-both') return 'Both cells show denies or would-be denies, including the employee’s approved flow.';
      return state.mode==='monitor' ? 'Employee 10→40: permit +1. Contractor 20→40: would-be deny +1. Both probes reach the server while the cells are in monitor mode.'
        : 'Employee 10→40: permit +1. Contractor 20→40: enforced deny +1. The contractor probe cannot reach the server.';
    }),
    diagnostic('employee-https','employee','Open a fresh employee HTTPS session',state=>probeResult(state,'employee')),
    diagnostic('contractor-https','contractor','Open a fresh contractor HTTPS session',state=>probeResult(state,'contractor')),
    diagnostic('dns-probe','dns','Verify a DNS query from each source group',()=>
      'Employee and contractor both receive an answer from the approved DNS server. Destination group 50 retains its existing policy.'),
  ],
  checks:[
    check('stage','Preserve source tags and review the scoped policy before enforcement',(state,history)=>applied(state) && staged(history),
      'The team observed the original tags and the contractor would-be deny before enabling enforcement.',
      'In monitor mode, trace the tags and replay both Reporting probes with the final matrix before enforcing.'),
    check('permit','Prove the employee can still use Reporting',(state,history)=>applied(state) && observed(history,'employee-https',applied),
      'The employee completed HTTPS after enforcement.',
      'Run the employee probe after enforcing the approved matrix.'),
    check('deny','Prove the contractor is blocked by the intended group rule',(state,history)=>applied(state) &&
      observed(history,'contractor-https',applied) && observed(history,'counters',applied),
      'The contractor probe failed and the matching group cell records an enforced deny.',
      'Run the contractor probe and read the SGACL counters with the final policy enforced.'),
    check('preserve','Verify DNS for both groups after enforcement',(state,history)=>applied(state) && observed(history,'dns-probe',applied),
      'Both clients still receive DNS answers.',
      'Probe both groups against the DNS service with the final policy active.'),
  ],
  resources:[{label:'Cisco inline SGT troubleshooting on Catalyst 9300',url:inlineGuide},
    {label:'Cisco IOS XE security group ACL policy, monitor mode, and counters',url:aclGuide}],
});
