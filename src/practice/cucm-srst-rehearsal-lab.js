import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const localRegistrar = '10.42.40.1';
const primaryOnline = state => state.wan==='primary';
const srstGuide = 'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cusrst/admin/sccp_sip_srst/configuration/guide/SCCP_and_SIP_SRST_Admin_Guide/srst_overview.html';

function downloadedReference(state,history) {
  if (primaryOnline(state)) return state.reference;
  const outage = history.findLastIndex(event => event.controlId==='wan');
  return history.slice(0,outage).findLast(event => event.controlId==='reference')?.value ?? 'disabled';
}

function usingFallback(state,history) {
  return !primaryOnline(state) && downloadedReference(state,history)==='branch';
}

function rehearsalEvidence(history,...ids) {
  const outage = history.findLastIndex(event => event.controlId==='wan' && event.value==='isolated');
  if (outage===-1) return false;
  const prior = history.slice(0,outage);
  const reference = history.findLastIndex(event => event.controlId==='reference');
  if (reference>outage || !prior.slice(reference+1).some(event =>
    event.diagnosticId==='branch-registration' && event.state.wan==='primary' && event.state.reference==='branch')) return false;
  const restoration = history.findIndex((event,index) => index>outage && event.controlId==='wan' && event.value==='primary');
  const samples = restoration===-1 ? history.slice(outage+1) : history.slice(outage+1,restoration);
  return ids.every(id => samples.some(event => event.diagnosticId===id));
}

export const cucmSrstRehearsalLab = lab({
  id:'cucm-branch-srst-rehearsal',area:'Voice edge and contact center',level:'Professional',kind:'Change',minutes:13,
  title:'Rehearse local branch calling during a Unified CM WAN outage',
  summary:'Deliver a branch-local SRST reference, isolate only the branch’s Unified CM path, and verify branch calls, local PSTN access, and return to central call control.',
  ticket:'The branch phones register with the headquarters Unified CM cluster, but they lost all call service in the last WAN exercise. The Catalyst 8300 local SIP registrar and carrier dial peers have been commissioned. Check the reference delivered to the Branch Voice device pool, then document a controlled failure and recovery.',
  constraints:[
    'The change window authorizes only the Branch Voice device pool and the branch path to central Unified CM. Leave the headquarters device pool and branch carrier handoff online.',
    'Check the configuration delivered to the two branch phones while Unified CM is available. The simulator includes the phone provisioning, registration, and failback waiting intervals in each fresh observation.',
    'Use local extensions and the simulated carrier test number. During WAN isolation, require local branch calls and local carrier access. Restore the branch WAN path and confirm central registration before closing.',
  ],
  nodes:[
    node('branch','BRANCH PHONES','Two Cisco Desk Phone 9861 devices in the Branch Voice device pool','dp-9861'),
    node('gateway','BRANCH-SRST','Catalyst 8300 with local SIP registrar and approved dial peers','c8300-1n1s-4t2x'),
    node('cucm','HQ UNIFIED CM','Branch device pool, provisioning, and primary call control','cucm'),
    node('hq','HQ PHONE','Comparison endpoint outside the branch change'),
    node('carrier','LOCAL CARRIER','Separate branch SIP trunk and test announcement'),
  ],
  links:[
    link('branch','cucm','Primary SIP registration across the branch WAN',upIf(primaryOnline)),
    link('branch','gateway','Local fallback SIP registration',(state,history)=>usingFallback(state,history) ? 'up' : 'down'),
    link('gateway','carrier','Independent local SIP trunk'),
    link('hq','cucm','Headquarters call control'),
  ],
  controls:[
    control('reference','cucm','Branch Voice device pool SRST reference','disabled',
      option('disabled','Disabled'),option('hq','HQ staging registrar · 10.90.40.1'),
      option('branch','Local BRANCH-SRST · '+localRegistrar)),
    control('wan','gateway','Rehearsal isolation of branch Unified CM reachability','primary',
      option('primary','Branch Unified CM WAN path available'),option('isolated','Isolate the branch Unified CM WAN path')),
  ],
  diagnostics:[
    diagnostic('registrar','gateway','Read local SIP registrar and carrier readiness',()=>
      'BRANCH-SRST is listening on '+localRegistrar+' on the branch voice network. The local carrier trunk responds to SIP OPTIONS. The branch extension and test-number routes are provisioned.'),
    diagnostic('branch-registration','branch','Read effective phone configuration and registration',(state,history)=>{
      const reference = downloadedReference(state,history);
      const fallback = {disabled:'None',hq:'10.90.40.1 (HQ staging)',branch:localRegistrar}[reference];
      const registration = primaryOnline(state) ? 'HQ Unified CM' :
        usingFallback(state,history) ? 'local BRANCH-SRST' : 'no active call-control server';
      return 'Branch phones 2411 and 2412 · active registrar: '+registration+'.\nProvisioned SRST reference: '+fallback+'.';
    }),
    diagnostic('local-test','branch','Place a fresh call from extension 2411 to 2412',(state,history)=>{
      if (primaryOnline(state)) return 'The branch phones connect through Unified CM call control and both hear the readback.';
      if (usingFallback(state,history)) return 'BRANCH-SRST sets up 2411 → 2412. Both phones stay on the branch LAN and hear the readback.';
      return 'Both branch phones lost their primary registrar and have no reachable fallback. The extension call fails.';
    }),
    diagnostic('carrier-test','carrier','Dial the branch carrier test announcement',(state,history)=>{
      if (primaryOnline(state)) return 'The test number connects. Unified CM handled setup while its WAN path was available.';
      if (usingFallback(state,history)) return 'BRANCH-SRST matches the approved test-number dial peer. The local carrier answers and receives the return test audio.';
      return 'The independent carrier trunk is online, but the branch phone has no active call control and cannot place the test call.';
    }),
    diagnostic('hq-test','hq','Verify headquarters call service during the rehearsal',state=>
      'The HQ phone is registered to Unified CM and a local test call works. Branch WAN status: '+(primaryOnline(state) ? 'available.' : 'isolated.')),
  ],
  checks:[
    check('fallback-registration','Confirm the branch moved from central to local registration',(_state,history)=>
      rehearsalEvidence(history,'branch-registration'),
      'Both phones received the branch reference from Unified CM and registered to BRANCH-SRST during the isolated interval.',
      'With WAN available, choose the branch reference and read both phones. Isolate the branch path and read registration again.'),
    check('fallback-calls','Confirm branch extension and local carrier calls during isolation',(_state,history)=>
      rehearsalEvidence(history,'local-test','carrier-test'),
      'A local extension call and the branch carrier test both connected with the HQ path isolated.',
      'During the same outage, place a fresh branch extension call and a fresh call through the local carrier.'),
    check('hq-scope','Verify headquarters remained online during isolation',(_state,history)=>
      rehearsalEvidence(history,'hq-test'),
      'The headquarters phone remained registered and passed its test call during the branch outage.',
      'Call a local headquarters extension during the branch outage.'),
    check('failback','Restore the WAN and verify return to Unified CM',(state,history)=>{
      const restored = history.findLastIndex(event => event.controlId==='wan' && event.value==='primary');
      const samples = history.slice(restored+1);
      return primaryOnline(state) && rehearsalEvidence(history,'branch-registration','local-test','carrier-test') &&
        restored>=0 && ['branch-registration','local-test'].every(id => samples.some(event => event.diagnosticId===id));
    },
      'Both branch phones returned to Unified CM and a fresh branch extension call passed.',
      'Restore the branch WAN after collecting the outage evidence, refresh branch registration, and place a new branch call.'),
  ],
  resources:[
    {label:'Cisco Unified SRST feature overview and failover behavior',url:srstGuide},
    {label:'Cisco Unified SRST and supported router platforms',url:'https://www.cisco.com/c/en/us/products/collateral/unified-communications/unified-survivable-remote-site-telephony/data-sheet-c78-744126.html'},
    {label:'Cisco Unified SRST 15.0 supported router and phone models',url:'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cusrst/release/notes/release-notes-for-cisco-unified-survivable-remote-site-telephony.html'},
    {label:'Cisco Unified SIP SRST on IOS XE',url:'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cusrst/admin/sccp_sip_srst/configuration/guide/SCCP_and_SIP_SRST_Admin_Guide/srst_sip_isr4000.html'},
  ],
});
