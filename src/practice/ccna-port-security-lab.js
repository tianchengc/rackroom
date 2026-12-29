import { check, control, diagnostic, lab, link, node, option as o } from './define.js';

const retiredMac = '0200.0018.0101';
const replacementMac = '0200.0018.0102';
const extraMac = '0200.0018.0199';
const onApprovedBinding = state => state.binding==='replacement' && state.maximum==='one';

function observedCurrent(history,diagnosticId) {
  const lastChange = history.findLastIndex(event => event.controlId);
  return history.slice(lastChange + 1).some(event => event.diagnosticId===diagnosticId);
}

export const ccnaPortSecurityLab = lab({
  id:'ccna-port-security-move',area:'Campus switching',
  title:'Authorize a replacement dock on a secured access port',
  summary:'Replace one retired sticky MAC binding, preserve the single-device limit, and verify how the switch records a violation.',
  ticket:'Helpdesk replaced a desk dock on Gi1/0/18. The link is up, but the workstation cannot reach the helpdesk portal. Use the approved inventory record to update this port’s sticky MAC binding. The port should pass traffic from the replacement and discard unexpected sources. The operations team needs a violation record without losing service to the approved endpoint.',
  level:'Associate',kind:'Change',minutes:9,
  constraints:[
    `The access VLAN, user subnet, and uplinks are already correct. Only Gi1/0/18 is in scope. The retired dock presents ${retiredMac}. The authorized replacement presents ${replacementMac}.`,
    'Retain the one-address limit. Remove only the retired sticky entry on this port and configure the replacement address from the approval record. Verify the effective table before testing the endpoint.',
    'Use a mode that drops violating frames and records violations while keeping the interface available. The additional-source probe is simulated and uses only this lab’s fictional endpoints.',
  ],
  nodes:[
    node('dock','DESK-18','Managed workstation through the replacement dock'),
    node('switch','ACCESS-SW','Catalyst 9300 · secured access port Gi1/0/18','c9300-24t'),
    node('portal','HELPDESK','Internal HTTPS portal on the campus network'),
  ],
  links:[
    link('dock','switch','Gi1/0/18 · physical carrier'),
    link('switch','portal','Campus uplink and portal path'),
  ],
  controls:[
    control('binding','switch','Sticky MAC on Gi1/0/18','retired',
      o('retired',`Keep the retired dock entry · ${retiredMac}`),
      o('replacement',`Remove retired entry and configure the approved dock · ${replacementMac}`)),
    control('maximum','switch','Secure MAC address limit','one',o('one','One address'),o('two','Two addresses')),
    control('violation','switch','Port-security violation mode','protect',
      o('protect','Protect · drop unexpected frames without recording a violation'),
      o('restrict','Restrict · drop unexpected frames and record the violation')),
  ],
  diagnostics:[
    diagnostic('inventory','dock','Compare the replacement MAC with the approved inventory',()=>
      `Approved work order: replace ${retiredMac} with ${replacementMac} on ACCESS-SW Gi1/0/18. The dock is linked and presents ${replacementMac}.`),
    diagnostic('port-state','switch','Read Gi1/0/18 port security and the configured sticky entry',state=>{
      const mac = state.binding==='replacement' ? replacementMac : retiredMac;
      const maximum = state.maximum==='one' ? '1' : '2';
      return `Gi1/0/18 is secure-up. Configured sticky MAC: ${mac}.\n`+
        `switchport port-security maximum ${maximum}\n`+
        `switchport port-security mac-address sticky ${mac}\n`+
        `switchport port-security violation ${state.violation}`;
    }),
    diagnostic('portal-test','dock','Open the helpdesk portal from the replacement dock',state=>{
      if (state.binding==='replacement') return `HTTP 200 from HELPDESK. ${replacementMac} matches the sticky entry on Gi1/0/18.`;
      if (state.maximum==='two') return 'The replacement can use the spare secure MAC slot and reach the portal. The retired address is still authorized by the existing sticky entry.';
      return `The HTTPS request times out despite link carrier. The retired address occupies the only secure slot and frames from ${replacementMac} are dropped.`;
    }),
    diagnostic('unexpected-source','switch','Test the retired dock and a second unexpected source',state=>{
      if (state.binding==='retired') return `Frames from ${retiredMac} still match the sticky entry and are admitted. The port still authorizes the retired dock.`;
      if (state.maximum==='two') return `Frames from ${extraMac} can occupy a spare secure address slot. The current limit allows a second source.`;
      if (state.violation==='protect') return 'Both attempts are dropped and the port stays up. The violation counter does not increase in protect mode.';
      return `The retired MAC ${retiredMac} and additional MAC ${extraMac} are both dropped. The security violation counter increases and the port remains secure-up.`;
    }),
  ],
  checks:[
    check('one-approved','Verify the authorized binding and one-address limit',(state,history)=>
      onApprovedBinding(state) && observedCurrent(history,'port-state'),
    'Gi1/0/18 has just the approved replacement configured, with a maximum of one secure address.',
    'Replace the retired sticky entry by its approved MAC. Keep the limit at one and inspect the current port state.'),
    check('replacement-access','Verify service from the approved dock',(state,history)=>
      onApprovedBinding(state) && observedCurrent(history,'portal-test'),
    'The replacement matched the configured entry and the helpdesk portal responded.',
    'Open the portal from the approved replacement after applying the scoped change.'),
    check('denied-and-recorded','Verify service-preserving violation handling',(state,history)=>
      onApprovedBinding(state) && state.violation==='restrict' && observedCurrent(history,'unexpected-source'),
    'The retired and additional sources were dropped and recorded. The access port remained up.',
    'Keep just the approved address, use the mode that records violations without shutting the port, and run the unexpected-source probe.'),
  ],
  resources:[
    {label:'Cisco Catalyst 9300 port security and violation modes',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/sec/b_1718_sec_9300_cg/port_security.html'},
    {label:'Cisco Catalyst 9300 port-security command reference',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/command_reference/b_1718_9300_cr/security_commands.html'},
  ],
});
