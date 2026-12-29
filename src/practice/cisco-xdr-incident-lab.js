import { check, control, diagnostic, lab, link, node, option } from './define.js';

const responseGuide = 'https://docs.xdr.security.cisco.com/Content/Incidents/incident-response.htm';
const isolateHost = 'https://connect.xdr.security.cisco.com/automation/atomic/cisco-secure-endpoint-isolate-host';
const isolationBehavior = 'https://www.cisco.com/c/en/us/support/docs/security/secure-endpoint/218064-troubleshoot-secure-endpoint-stuck-in-is.html';

function request(history) {
  const index = history.findLastIndex(event => event.controlId==='response');
  if (history[index]?.value!=='submit') return null;
  const target = history.slice(0,index).findLast(event => event.controlId==='target');
  return {index, target:target?.value ?? 'none'};
}

function financeIsolated(history) {
  let target;
  for (const event of history) {
    if (event.controlId==='target') target = event.value;
    if (event.controlId==='response' && event.value==='submit' && target==='finance') return true;
  }
  return false;
}

function verifiedBeforeSubmit(history, sent) {
  return Boolean(sent?.target==='finance' && ['incident-context','connector-identity'].every(id =>
    history.slice(0,sent.index).some(event => event.diagnosticId===id)));
}

function observedCurrent(history, ...ids) {
  const lastEdit = history.findLastIndex(event => event.controlId);
  return ids.every(id => history.slice(lastEdit+1).some(event => event.diagnosticId===id));
}

export const ciscoXdrIncidentLab = lab({
  id:'xdr-scoped-endpoint-containment',area:'Security operations',level:'Professional',kind:'Incident',minutes:11,
  title:'Contain one verified endpoint from a Cisco XDR incident',
  summary:'Correlate the incident with a stable connector identity, then prove that isolation stopped user traffic on the intended device while a neighboring user kept working.',
  ticket:'SOC ticket SEC-208 authorizes isolation of one Finance workstation after a correlated detection. The incident includes a historical office IP address that has since been leased to another workstation. Review the source event, verify the matching Secure Endpoint connector, then run the approved isolation action and record the result before handing off.',
  constraints:[
    'The ticket authorizes isolation of the connector associated with the Finance detection. The Shipping workstation and all other devices are outside scope.',
    'This training workflow uses Cisco’s connector identifier as its target and rejects requests outside the ticket scope. Choose Prepare a new request if you need to submit another action.',
    'Leave the approved workstation isolated for the next responder. Keep its Cisco cloud management channel available. This exercise uses simulated hosts, events, and application requests.',
  ],
  nodes:[
    node('xdr','CISCO XDR','Incident evidence, response task, and worklog','xdr'),
    node('endpoint','SECURE ENDPOINT','Connector inventory, action delivery, and device status','secure-endpoint'),
    node('finance','FIN-WS-17','Finance workstation under investigation'),
    node('shipping','SHIP-WS-08','Shipping workstation and current holder of the old address'),
    node('app','INTERNAL PORTAL','Known-good HTTPS application for between-host comparison'),
  ],
  links:[
    link('xdr','endpoint','Integrated Secure Endpoint response'),
    link('endpoint','finance','Connector management channel'),
    link('endpoint','shipping','Separate connector management channel'),
    link('finance','app','Ordinary business HTTPS',(_state,history) => financeIsolated(history) ? 'down' : 'up'),
    link('shipping','app','Ordinary business HTTPS'),
  ],
  controls:[
    control('target','xdr','Connector for the response request','none',
      option('none','Choose a connector'),option('finance','FIN-WS-17 · FIN-17 connector'),
      option('shipping','SHIP-WS-08 · current holder of the incident IP'),option('both','Both workstation connectors')),
    control('response','xdr','Isolation response','prepare',
      option('prepare','Prepare a new request'),option('submit','Submit isolation for the selected connector')),
  ],
  diagnostics:[
    diagnostic('incident-context','xdr','Open the original incident evidence',() =>
      '09:14 UTC: a correlated endpoint event identifies FIN-WS-17 and connector ending c017 at 192.0.2.44. A DHCP lease audit shows that the address was reassigned at 09:28 UTC. Use the original event and the enrolled connector identity for this response.'),
    diagnostic('connector-identity','endpoint','Compare enrolled connector records',() =>
      'FIN-WS-17 | connector alias FIN-17 | GUID ends c017 | Finance | responds to cloud management | isolation available.\nSHIP-WS-08 | GUID ends d008 | Shipping | current lease 192.0.2.44 | responds to cloud management.'),
    diagnostic('action-result','xdr','Read the response run and worklog',(_state,history) => {
      const sent = request(history);
      if (!sent) return 'No submitted response is open. Review the incident, compare the connector records, and submit the approved request.';
      if (sent.target!=='finance') return 'The training playbook rejected the request. The submitted target falls outside the single-connector approval. Review the original evidence, select the approved connector, and prepare a new request.';
      return 'Response worklog: Secure Endpoint accepted the isolation request for FIN-WS-17, connector ending c017. Confirm what the connector applied from its device record.';
    }),
    diagnostic('endpoint-status','endpoint','Refresh the Finance connector’s isolation status',(_state,history) =>
      financeIsolated(history)
        ? 'FIN-WS-17 | connector ending c017 | Isolation: Isolated | recent management heartbeat received.'
        : 'FIN-WS-17 | connector ending c017 | Isolation: Not isolated | recent management heartbeat received.'),
    diagnostic('finance-https','finance','Request the internal portal from Finance',(_state,history) =>
      financeIsolated(history)
        ? 'FIN-WS-17: a fresh request to the internal portal is blocked by local connector isolation. No HTTPS response is received.'
        : 'FIN-WS-17: the internal portal returns HTTP 200. Ordinary application traffic is still available.'),
    diagnostic('shipping-https','shipping','Request the same portal from Shipping',() =>
      'SHIP-WS-08: the same internal portal returns HTTP 200. Secure Endpoint reports that this connector is active and outside isolation.'),
  ],
  checks:[
    check('identity','Verify the incident and connector before submission',(_state,history) =>
      verifiedBeforeSubmit(history,request(history)),
      'The source event and enrolled device record confirm FIN-WS-17 before its response was submitted.',
      'Read the incident evidence and connector inventory, select the Finance connector, and submit a new request.'),
    check('containment','Verify the approved response and applied isolation',(_state,history) => {
      const sent = request(history);
      return sent?.target==='finance' && financeIsolated(history) &&
        observedCurrent(history,'action-result','endpoint-status','finance-https');
    },
      'The response named the approved connector. Its isolation blocks application traffic while a fresh cloud heartbeat confirms that management remains available.',
      'Read the response worklog, refresh the Finance connector status, and request the portal from Finance after submission.'),
    check('scope','Verify that Shipping can still reach the same portal',(_state,history) =>
      request(history)?.target==='finance' && observedCurrent(history,'shipping-https'),
      'The out-of-scope Shipping workstation still reaches the portal and its connector is outside isolation.',
      'With the Finance response submitted, run a fresh portal request from Shipping.'),
  ],
  resources:[
    {label:'Cisco XDR incident response tasks and workflow history',url:responseGuide},
    {label:'Cisco XDR Secure Endpoint Isolate Host action',url:isolateHost},
    {label:'Cisco Secure Endpoint isolation and cloud management behavior',url:isolationBehavior},
  ],
});
