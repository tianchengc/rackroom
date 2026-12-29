import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const behavior = state => state.binding==='shared' ? 'block' : state.action;
const completesImport = state => behavior(state)==='alert';
const controlBlocked = state => state.binding!=='wide' || state.action!=='alert';
const approved = state => state.binding==='pilot' && completesImport(state);

function documented(history,id) {
  const changed = history.findLastIndex(event=>event.controlId);
  return history.slice(changed+1).some(event=>event.diagnosticId===id && approved(event.state));
}

export const firewallIntrusionTuning = lab({
  id:'secure-firewall-scoped-intrusion-tuning',area:'Firewall operations',level:'Professional',kind:'Change',minutes:11,
  title:'Tune one intrusion rule without changing the shared policy',
  summary:'Correlate a failed import with an intrusion event, then verify a narrow policy adjustment and intact detection on a separate flow.',
  ticket:'An approved service import starts successfully but fails mid-transfer. The firewall’s access rule allows the clients to reach the importer. Security review confirmed that one synthetic lab signature is a false positive for the importer’s approved job. Keep other inspection rules active and retain blocking for the same signature on its original peer flow.',
  constraints:[
    'Both flows use cleartext HTTP in the isolated lab and already match allowed access rules with inline Snort 3 inspection. The lab uses synthetic fixtures without executable payloads.',
    'The approved scope covers only the designated job runner, importer, and service port. Use the dedicated importer access rule to bind a separate policy, with the single reviewed signature set to Alert.',
    'An alert for the import must remain visible. Confirm intentional blocking in the separate peer policy after the change. This exercise applies the selected policy changes directly to the simulated firewall.',
  ],
  nodes:[
    node('runner','APPROVED JOB RUNNER','Source of the reviewed import stream'),
    node('firewall','INLINE SECURE FIREWALL','Access policy and Snort 3 inspection decisions','fpr3130'),
    node('importer','IMPORT TARGET','Approved application and service port'),
    node('control','CONTROL FLOW','Separate allowed connection with a matching test marker'),
    node('fmc','FIREWALL MANAGEMENT CENTER','Rule binding and intrusion event correlation','fmc'),
  ],
  links:[
    link('runner','firewall','Existing import access rule'),
    link('firewall','importer','Inspect transfer content inline',upIf(completesImport)),
    link('control','firewall','Existing shared inspection policy'),
    link('firewall','fmc','Policy and events'),
  ],
  controls:[
    control('binding','fmc','Where the adjusted intrusion policy is attached','shared',
      option('shared','Both flows use the original shared block policy'),
      option('pilot','Separate policy on the dedicated importer access rule'),
      option('wide','Adjusted policy on both the importer and the peer flow')),
    control('action','fmc','Single reviewed signature in the adjusted policy','block',
      option('block','Block and record the intrusion event'),option('alert','Alert and preserve all other rule actions'),
      option('suppress','Keep blocking and suppress the event notification')),
  ],
  diagnostics:[
    diagnostic('import','runner','Run a new approved import',state=>completesImport(state)
      ? 'The service receives the complete import. The transfer finished successfully.'
      : 'The TCP and HTTP session opens under the existing access rule. The import fails as inline inspection blocks the matching content.'),
    diagnostic('event','fmc','Correlate the import with access and intrusion events',state=>{
      const result = behavior(state);
      if (result==='suppress') return 'The access rule allowed the connection. The import still failed. The matching intrusion notification is suppressed.';
      if (result==='alert') return 'The access rule allowed the connection. A fresh event for the reviewed signature has action Alert, and the transfer completed.';
      return 'The access rule allowed the connection. The matching intrusion event shows Block for the reviewed test signature.';
    }),
    diagnostic('control','control','Run a fresh matching test on the other flow',state=>{
      if (!controlBlocked(state)) return 'The peer flow raised an alert and completed. The adjusted policy is in scope here too.';
      if (state.binding==='wide' && state.action==='suppress') return 'The peer flow is blocked, but its intrusion notification is suppressed by the shared change.';
      return 'The peer flow retains the original Block action and reports its intrusion event.';
    }),
  ],
  checks:[
    check('baseline','Identify the original inline block from the failed transfer',(_state,history)=>
      history.some(event=>event.diagnosticId==='event' && event.state.binding==='shared'),
    'The baseline event links the transfer failure to an intrusion decision on an allowed connection.',
    'With the original shared policy selected, read the intrusion event for the blocked import.'),
    check('scope','Bind the adjusted signature to the importer rule',approved,
      'The importer rule gets the separate Alert action and the original policy continues to cover the peer.',
      'Select the dedicated importer rule and set the reviewed signature to Alert.'),
    check('import','Verify the approved import and observe its alert',(state,history)=>approved(state) &&
      documented(history,'import') && documented(history,'event'),
    'The import completed and the matching intrusion event is visible.',
    'Run the import and read the event in a fresh sample with the final settings.'),
    check('preserve','Verify blocking and logging on the unchanged peer flow',(state,history)=>approved(state) && documented(history,'control'),
      'The peer connection still triggers a logged Block.',
      'Run the peer test after binding the policy to the importer alone.'),
  ],
  resources:[
    {label:'Cisco association of intrusion policies with access control rules',url:'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/management-center/device-config/100/management-center-device-config-10-0/access-intrusion.html'},
    {label:'Cisco Snort 3 policy rule actions and event filters',url:'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/management-center/snort3/snort3-custom-policies/intrusion-performance.pdf'},
  ],
});
