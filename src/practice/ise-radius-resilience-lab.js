import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const dual = state => state.group==='dual';
const limited = state => state.fallback==='limited';
const restored = state => state.outage==='clear' && dual(state) && limited(state);
const settings = ['group','fallback'];

function provedSinceConfiguration(history,id,selection) {
  const configured = history.findLastIndex(event=>settings.includes(event.controlId));
  return history.slice(configured+1).some(event=>event.diagnosticId===id && selection(event.state));
}

function admission(state,valid) {
  if (state.outage==='clear') return valid ? 'PSN-A Access-Accept.' : 'PSN-A Access-Reject.';
  if (state.outage==='primary' && dual(state)) return valid ? 'PSN-B Access-Accept.' : 'PSN-B Access-Reject.';
  return limited(state) ? 'No RADIUS server is reachable. The switch assigns the limited critical VLAN.'
    : 'No RADIUS server is reachable. The switch assigns the configured production fallback VLAN.';
}

export const iseRadiusResilienceLab = lab({
  id:'ise-radius-psn-resilience',area:'Identity and network access',level:'Professional',kind:'Change',minutes:12,
  title:'Validate backup RADIUS and keep critical access limited',
  summary:'Compare no response with Access-Reject, prove a second ISE policy node takes over, and test the restricted fallback separately.',
  ticket:'Before taking one ISE policy service node offline for maintenance, prove that new 802.1X sessions can use the second node. The switch still has a single-node group and a legacy production fallback on the test port. Scope the critical VLAN to the remediation service, exercise a controlled outage, and prove normal authorization returns.',
  constraints:[
    'Both ISE Policy Service Nodes (PSNs) are registered to the same deployment with matching policy and trusted certificates. The switch’s previously approved RADIUS timeouts and deadtime are in place. Use the test harness to wait through the configured retry and recovery windows.',
    'Use fresh sessions on a single-host test access port. A RADIUS server that answers with Access-Reject is reachable. The reject should deny normal admission and leave the port outside the critical fallback.',
    'The approved critical VLAN can reach the isolated remediation page only. It cannot reach the production service. Restore normal RADIUS reachability and reauthenticate the test endpoint before closing the ticket.',
  ],
  nodes:[
    node('laptop','TEST LAPTOP','Fresh 802.1X attempt with an authorized credential'),
    node('control','DENIED CONTROL','Fresh 802.1X attempt with an explicitly denied identity'),
    node('switch','ACCESS C9300','RADIUS server group and critical authorization on the pilot port','c9300'),
    node('primary','ISE PSN-A','Preferred RADIUS server','sns-3855-k9'),
    node('secondary','ISE PSN-B','Authorized backup RADIUS server','sns-3855-k9'),
    node('services','SERVICE PROBES','Verify remediation and production service reachability'),
    node('harness','MAINTENANCE HARNESS','Simulate missing RADIUS replies and advance the retry window'),
  ],
  links:[
    link('laptop','switch','Wired endpoint · EAPOL'),
    link('control','switch','Independent rejected-user attempt'),
    link('switch','primary','Preferred RADIUS peer',upIf(state=>state.outage==='clear')),
    link('switch','secondary','Backup RADIUS peer',upIf(state=>dual(state) && state.outage!=='both')),
    link('switch','services','Production or restricted remediation VLAN'),
    link('harness','primary','Isolated test interruption'),
    link('harness','secondary','Isolated test interruption'),
  ],
  controls:[
    control('group','switch','802.1X RADIUS server group','single',option('single','PSN-A only'),option('dual','PSN-A with PSN-B as backup')),
    control('fallback','switch','Critical authorization for all servers unreachable','production',
      option('production','Legacy production access VLAN'),option('limited','Restricted remediation VLAN')),
    control('outage','harness','RADIUS response test window','clear',option('clear','Normal · both nodes reachable after recovery window'),
      option('primary','PSN-A does not answer after retries'),option('both','Neither PSN answers after retries')),
  ],
  diagnostics:[
    diagnostic('login','laptop','Start a fresh valid session and identify the responding node',state=>{
      const verdict = admission(state,true);
      return verdict + (state.outage==='clear' || (state.outage==='primary' && dual(state))
        ? ' The authenticated laptop receives its approved production role.' : ' This is critical authorization without an Access-Accept.');
    }),
    diagnostic('reject','control','Start a fresh denied session and read the RADIUS response',state=>{
      const verdict = admission(state,false);
      return verdict + (state.outage==='clear' || (state.outage==='primary' && dual(state))
        ? ' The port stays unauthorized. No critical authorization is triggered.' : ' This result only shows missing server responses.');
    }),
    diagnostic('services','services','Verify the two service paths from a new outage session',state=>{
      if (state.outage==='clear' || (state.outage==='primary' && dual(state))) return 'The valid laptop receives its normal production role. This observation does not establish critical VLAN scope.';
      return limited(state) ? 'The remediation page responds. The restricted VLAN denies the production service.'
        : 'The production service responds even though no RADIUS server authorized the test laptop.';
    }),
  ],
  checks:[
    check('backup','Prove normal authentication through PSN-B while PSN-A is unavailable',(state,history)=>restored(state) &&
      provedSinceConfiguration(history,'login',sample=>dual(sample) && sample.outage==='primary'),
    'PSN-B returned Access-Accept and the expected production role during the primary outage.',
    'During the primary-only outage, initiate a fresh login with both PSNs in the server group.'),
    check('reject','Prove that an explicit reject does not trigger critical access',(state,history)=>restored(state) &&
      provedSinceConfiguration(history,'reject',sample=>dual(sample) && sample.outage==='primary'),
    'The working backup server rejected the control identity. The port stayed unauthorized.',
    'Test the denied identity while only PSN-B is responding.'),
    check('critical','Prove that complete RADIUS loss exposes only remediation',(state,history)=>restored(state) &&
      provedSinceConfiguration(history,'services',sample=>limited(sample) && sample.outage==='both'),
    'A fresh critical session reached remediation and failed the production service check.',
    'Simulate both PSNs unavailable and test the restricted VLAN with a new session.'),
    check('recovery','Restore both peers and confirm a fresh normal login',(state,history)=>{
      const recovered = history.findLastIndex(event=>event.controlId==='outage' && event.value==='clear');
      return restored(state) && recovered>=0 && history.slice(recovered+1).some(event=>event.diagnosticId==='login' && restored(event.state));
    },'The outage ended and the fresh session received normal authorization from PSN-A.',
    'Restore normal RADIUS reachability and run a fresh login after recovery.'),
  ],
  resources:[
    {label:'Cisco Catalyst RADIUS dead-server detection and deadtime',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/sec/b_1718_sec_9300_cg/configuring_aaa_dead-server_detection.html'},
    {label:'Cisco Catalyst 802.1X and critical authentication',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/sec/b_1718_sec_9300_cg/configuring_ieee_8021x_port_based_authentication.html'},
  ],
});
