import { check, control, diagnostic, lab, link, node, option } from './define.js';

const job = 'CWM-842';
const service = 'WAREHOUSE-EVC-250';
const expectedEndpoints = 'PE-WEST VLAN 250 ↔ PE-EAST VLAN 250';
const verifiedHandler = state => state.timeoutHandler==='reconcile';

function readCurrent(history,...ids) {
  const lastChange = history.findLastIndex(event => event.controlId);
  return ids.every(id => history.slice(lastChange+1).some(event => event.diagnosticId===id));
}

export const crossworkWorkflowTimeoutLab = lab({
  id:'crosswork-workflow-timeout-recovery',area:'Provider automation',level:'Professional',kind:'Incident',minutes:12,
  title:'Recover a provisioning workflow after an ambiguous timeout',
  summary:'Compare a Crosswork workflow job with the actual NSO service and forwarded traffic, then validate a read-before-retry recovery branch.',
  ticket:'Crosswork Workflow Manager job '+job+' timed out waiting for a response to an NSO service creation request. The warehouse reports that the new Ethernet circuit already works. Determine whether the original write landed and update the workflow’s timeout branch. Test the next revision against the original outcome and a conflicting service record before releasing it.',
  constraints:[
    'The ticket authorizes recovery of the workflow. The original job remains available in the job history for review.',
    'Use the same stable service key from the approved request when reading NSO. Compare both attachment circuits and the VLANs before accepting an existing service instance.',
    'Confirm a live frame test before reporting the service verified. If the record is missing or its endpoints differ, send the run for operator review. This training workflow does not write or remove a router configuration during replay.',
  ],
  nodes:[
    node('workflow','CROSSWORK WORKFLOW MANAGER','Versioned workflow definition and original job trail','crosswork-workflow'),
    node('nso','CROSSWORK NSO','Service model and RESTCONF responses','crosswork-nso'),
    node('west','PE-WEST','Provider attachment with the approved warehouse VLAN','n560-4-sys'),
    node('east','PE-EAST','Remote attachment for VLAN 250','ncs5500'),
    node('probe','ETHERNET SERVICE PROBE','Independent pilot and reference circuit tests'),
    node('replay','WORKFLOW REPLAY','Training fixtures for committed, missing, and conflicting records'),
  ],
  links:[
    link('workflow','nso','Provisioning and recovery requests'),
    link('nso','west','Service configuration and operational reads'),
    link('nso','east','Service configuration and operational reads'),
    link('west','east','Warehouse EVC · VLAN 250 handoffs'),
    link('east','probe','Bidirectional service frames'),
    link('workflow','replay','New workflow revision · isolated fixtures'),
  ],
  controls:[
    control('timeoutHandler','workflow','Recovery branch for a timed-out service create','retry',
      option('retry','Repeat the original create immediately'),
      option('accept','Mark the service verified on timeout'),
      option('reconcile','Read by service key, compare intent, then verify forwarding')),
  ],
  diagnostics:[
    diagnostic('job-record','workflow','Read the original job and timed-out step',()=>
      job+' · version 1 · Failed. RESTCONF create for '+service+' timed out before a response arrived. The log records the submitted request and '+expectedEndpoints+'. The timeout contains no proof of datastore outcome.'),
    diagnostic('service-record','nso','Read the requested service from NSO by key',()=>
      service+' exists once. The service record shows '+expectedEndpoints+'. The requested service attributes and the stored attributes agree.'),
    diagnostic('forwarding','probe','Run a frame test on the deployed warehouse EVC',()=>
      'PE-WEST VLAN 250 and PE-EAST VLAN 250 exchange all 1,000 test frames per direction through the warehouse circuit. The service is forwarding now.'),
    diagnostic('replay-committed','replay','Replay a write that committed before its response was lost',state=>{
      if (state.timeoutHandler==='retry') return 'The replayed POST receives HTTP 409 Conflict because the service key already exists. The workflow still lacks service verification.';
      if (state.timeoutHandler==='accept') return 'The replay declares success from the timeout branch without reading NSO or testing the attachment circuits.';
      return 'The replay reads the exact service key and matches its attachment circuits, then checks both directions. Result: verified. Further create requests: zero.';
    }),
    diagnostic('replay-exceptions','replay','Replay missing and conflicting service records',state=>{
      if (state.timeoutHandler==='retry') return 'Missing-record fixture: the repeat POST attempts a write without revalidation. Conflict fixture: the repeat POST receives HTTP 409.';
      if (state.timeoutHandler==='accept') return 'Both fixtures are incorrectly declared verified. The workflow never checks whether the requested circuit exists or matches the approved design.';
      return 'Missing-record fixture: hold for operator review. Conflict fixture: hold for operator review because PE-EAST uses VLAN 251. Neither fixture issues a create request or claims success.';
    }),
    diagnostic('reference-traffic','probe','Verify the established billing circuit independently',()=>
      'The existing billing service still forwards all reference frames between the existing attachment circuits. Its service record and traffic are independent of the warehouse replay.'),
  ],
  checks:[
    check('outcome','Determine whether the original timed-out write landed',(_state,history)=>
      history.some(event=>event.diagnosticId==='job-record') && readCurrent(history,'service-record','forwarding'),
      'The original job shows a timeout. NSO already has the requested service and the live EVC carries frames in both directions.',
      'Read the original job, then compare the exact NSO service record and a fresh frame test.'),
    check('committed-recovery','Verify that recovery accepts only a matching live service',(state,history)=>
      verifiedHandler(state) && readCurrent(history,'replay-committed'),
      'The new branch reads by key, compares both attachments, and verifies traffic before declaring success without another write.',
      'Choose the read-before-retry branch and replay the case where the service was already committed.'),
    check('exception-recovery','Verify holds for missing or mismatched intent',(state,history)=>
      verifiedHandler(state) && readCurrent(history,'replay-exceptions'),
      'Both exceptional cases stop for review with no new service write and no successful outcome recorded.',
      'Replay both exception fixtures after changing the branch.'),
    check('reference','Verify the established service outside the incident',(_state,history)=>
      readCurrent(history,'reference-traffic'),
      'The separate billing circuit still forwards traffic.',
      'Repeat the billing circuit frame test after the final workflow edit.'),
  ],
  resources:[
    {label:'Cisco Crosswork Workflow Manager example workflows',url:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/cwm/GetStarted/b_crosswork-workflow-manager-2-1-get-started-guide/m_example_workflows.html'},
    {label:'Cisco Workflow Manager actions and retry policies',url:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/cwm/b_cisco-crosswork-workflow-manager-2-0-workflow-creator-guide/m_create-a-workflow-tutorial1.html'},
    {label:'Cisco NSO RESTCONF service API',url:'https://nso-docs.cisco.com/guides/nso-6.5/development/core-concepts/northbound-apis/restconf-api'},
    {label:'RFC 8040 RESTCONF create behavior',url:'https://datatracker.ietf.org/doc/html/rfc8040#section-4.4.1'},
  ],
});
