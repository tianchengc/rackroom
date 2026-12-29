import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const ledger = 'ledger.corp.example:8443';
const productionAddress = '10.24.8.40';
const inProduction = state => state.group==='production';
const backendReachable = state => state.backend!=='old-address';
const scopedPolicy = state => state.policy==='finance-managed';
const scopedBackend = state => state.backend==='ledger-only';

function observed(history,id,predicate=()=>true) {
  const change = history.findLastIndex(event=>event.controlId);
  return history.slice(change+1).some(event=>event.diagnosticId===id && predicate(event.state));
}

export const secureAccessPrivateAppLab = lab({
  id:'secure-access-private-app-connector',area:'Cloud and web security',level:'Professional',kind:'Incident',minutes:13,
  title:'Restore a private app through both Secure Access connectors',
  summary:'Separate authorization from backend reachability, repair the connector group path, and verify the original identity and posture boundaries.',
  ticket:'Finance users on enrolled Cisco Secure Client endpoints cannot open the Ledger application after it moved to the new production subnet. The dashboard shows that the connectors are online. Restore Ledger access through the approved production Resource Connector Group and close the temporary pilot fallback rule. Keep neighboring applications outside this change.',
  constraints:[
    'Ledger is defined as a client-based Zero Trust private resource on ledger.corp.example TCP 8443. Enrollment, identity sign-in, Traffic Steering, and the private DNS record are already correct.',
    'The approved rule allows the Finance group when the Corporate Managed posture profile matches. Evaluation continues when posture does not match. The temporary rule below it allows any enrolled user to Ledger, and the default private action is Block.',
    'Production has two active connectors. Connector A already reaches the moved Ledger listener. Connector B still has an ACL for the retired address. Permit only 10.24.8.40 TCP 8443 from B. The connector group must keep both members usable.',
    'The paired app replay uses separate fresh sessions and associates their outcomes with the connectors that served them. Connector checks measure the production network path independently of user authorization.',
  ],
  nodes:[
    node('laptop','FINANCE LAPTOP','Enrolled Cisco Secure Client with approved posture','secure-client'),
    node('control','BOUNDARY TESTS','Separate identities, posture profiles, and an unrelated app'),
    node('cloud','CISCO SECURE ACCESS','Private resource, access policy and Connector Group assignment','secure-access'),
    node('staging','STAGING CONNECTOR','Connected to Secure Access in the retired lab segment','secure-access-resource-connector'),
    node('a','PRODUCTION CONNECTOR A','Active connector with the correct backend path','secure-access-resource-connector'),
    node('b','PRODUCTION CONNECTOR B','Active connector with outdated backend ACL','secure-access-resource-connector'),
    node('edge','BACKEND FIREWALL','Controls the connector-to-resource path','sf3100'),
    node('app','LEDGER','Private HTTPS listener in the production subnet'),
  ],
  links:[
    link('laptop','cloud','Client-based Zero Trust Access'),
    link('control','cloud','Policy-negative verification sessions'),
    link('cloud','staging','Staging connector is online'),
    link('cloud','a','Production connector A is online'),
    link('cloud','b','Production connector B is online'),
    link('a','edge','Connector A allowed to Ledger'),
    link('b','edge','Connector B backend ACL',healthyIf(backendReachable)),
    link('edge','app','Ledger listener · TCP 8443'),
  ],
  controls:[
    control('group','cloud','Ledger Resource Connector Group','staging',
      option('staging','Retain the lab staging group'),option('production','Assign the production group with connectors A and B')),
    control('policy','cloud','Ledger Private Access rule order','pilot-fallback',
      option('pilot-fallback','Finance with Corporate Managed posture, then allow any enrolled user'),
      option('finance-managed','Finance with Corporate Managed posture, then default private Block')),
    control('backend','edge','Connector B backend ACL','old-address',
      option('old-address','Retain TCP 8443 permission to the old address'),
      option('ledger-only','Permit TCP 8443 from connector B to the new Ledger address only'),
      option('app-vlan','Permit TCP 8443 from connector B to the entire application subnet')),
  ],
  diagnostics:[
    diagnostic('status','cloud','Inspect the resource, policy, and assigned connector group',state=>[
      'Ledger: '+ledger+' · client-based Zero Trust enabled.',
      'Finance laptop: identity and Corporate Managed posture match the Ledger allow rule.',
      inProduction(state) ? 'Assigned group: Production. Both connectors are connected to Secure Access.' :
        'Assigned group: Staging. Its connector is connected to Secure Access in the retired lab segment.',
      scopedPolicy(state) ? 'After the Finance rule, unmatched requests hit the default private Block.' :
        'A lower-priority pilot rule still allows other enrolled users when Finance identity or posture does not match.',
    ].join('\n')),
    diagnostic('staging-path','staging','Check the staging connector’s Ledger path',()=>
      'The staging connector is online. Private DNS returns '+productionAddress+', but TCP 8443 is unreachable from this segment.'),
    diagnostic('path-a','a','Run a direct HTTPS check from connector A',()=>
      'Private DNS returns '+productionAddress+'. Connector A receives HTTP 200 on TCP 8443.'),
    diagnostic('path-b','b','Run a direct HTTPS check from connector B',state=>backendReachable(state) ?
      'Private DNS returns '+productionAddress+'. Connector B receives HTTP 200 on TCP 8443.' :
      'Private DNS returns '+productionAddress+'. Connector B times out on TCP 8443. The backend ACL still points at the retired address.'),
    diagnostic('backend-scope','edge','Test connector B against the nearby payroll listener',state=>state.backend==='app-vlan' ?
      'The neighboring payroll listener also answers from connector B under the broad subnet rule.' :
      'Connector B cannot reach the neighboring payroll listener. Its backend ACL does not permit that destination.'),
    diagnostic('boundary','control','Replay unmatched identity, posture, and destination requests',state=>scopedPolicy(state) ? [
      'Enrolled contractor to Ledger: unmatched identity, default private Block.',
      'Finance user on an enrolled but noncompliant device to Ledger: posture mismatch, default private Block.',
      'Managed Finance device to the separate payroll resource: unmatched destination, default private Block.',
    ].join('\n') : [
      'Enrolled contractor to Ledger: allowed by the pilot fallback rule.',
      'Finance user on an enrolled but noncompliant device to Ledger: posture misses, then the pilot fallback rule allows it.',
      'Managed Finance device to the separate payroll resource: default private Block.',
    ].join('\n')),
    diagnostic('application','laptop','Replay fresh Ledger sessions and correlate each connector',state=>{
      if (!inProduction(state)) return 'Policy: Allow. Staging connector: APP_UNREACHABLE. No Ledger response.';
      if (!backendReachable(state)) return 'Policy: Allow for both sessions. Connector A: HTTP 200. Connector B: APP_UNREACHABLE.';
      return 'Policy: Allow through the Finance rule on both sessions. Connector A: HTTP 200. Connector B: HTTP 200.';
    }),
  ],
  checks:[
    check('assignment','Verify the production group is assigned and online', (state,history)=>inProduction(state) &&
      observed(history,'status',inProduction),
    'Ledger selects the two connected production connectors.',
    'Assign the production group and inspect the resource again after the final change.'),
    check('backend','Verify both backend paths and keep the exception narrow',(state,history)=>scopedBackend(state) &&
      observed(history,'path-a') && observed(history,'path-b',scopedBackend) && observed(history,'backend-scope',scopedBackend),
    'Both connectors can reach Ledger. Connector B cannot reach neighboring payroll.',
    'Scope the backend permission to Ledger and retest from both connectors, including the neighboring listener.'),
    check('policy','Verify identity, posture, and destination restrictions',(state,history)=>scopedPolicy(state) &&
      observed(history,'boundary',scopedPolicy),
    'The default private rule blocks all three unmatched requests.',
    'Remove the temporary fallback and replay the three policy-negative sessions.'),
    check('service','Verify eligible Finance access through both connectors',(state,history)=>inProduction(state) &&
      scopedBackend(state) && scopedPolicy(state) && observed(history,'application',sample=>
        inProduction(sample) && scopedBackend(sample) && scopedPolicy(sample)),
    'Both eligible sessions completed HTTPS through the approved production path.',
    'After the final policy and backend change, repeat the eligible-user replay and compare both connector outcomes.'),
  ],
  resources:[
    {label:'Cisco Secure Access private resource and connector group configuration',url:'https://www.cisco.com/c/en/us/td/docs/security/secure-access/secure-access-help/CiscoSecureAccessHelp/private-resources-intro/manage_private_resources.html'},
    {label:'Cisco Secure Access per-connector reachability troubleshooting',url:'https://www.cisco.com/c/en/us/td/docs/security/secure-access/secure-access-help/CiscoSecureAccessHelp/resource-connectors-groups-intro/troubleshoot_resource_connectors_and_connector_groups.html'},
    {label:'Cisco Secure Access rule order and endpoint posture evaluation',url:'https://www.cisco.com/c/en/us/td/docs/security/secure-access/secure-access-help/CiscoSecureAccessHelp/private-access-rules-intro/about-zta-enforcement.html'},
  ],
});
