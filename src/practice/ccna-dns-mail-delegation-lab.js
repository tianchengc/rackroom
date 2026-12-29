import { check, control, diagnostic, healthyIf, lab, link, node, option as o } from './define.js';

const registrar = 'series-cloud-systems-management-prime-network-registrar';
const zone = 'notify.example.net.';
const mail = 'mail.notify.example.net.';
const mailAddress = '198.51.100.24';
const nameserver = 'ns1.dns.example.net.';
const delegated = state => state.parentNs==='current';
const inboundWorks = state => delegated(state) && state.mailMx==='current';
const reverseMatches = state => delegated(state) && state.mailPtr==='current';

function observedCurrent(history,id) {
  const lastChange = history.findLastIndex(event => event.controlId);
  return history.slice(lastChange+1).some(event => event.diagnosticId===id);
}

export const ccnaDnsMailDelegationLab = lab({
  id:'ccna-dns-mail-delegation',area:'Network services',
  title:'Restore DNS delegation and mail delivery',
  summary:'Follow an NS referral, an MX lookup, and a reverse lookup to restore a delegated notification service.',
  ticket:'The notification domain moved to a new authoritative DNS server and mail relay. Incoming notifications time out or go to the retired relay. The validation receiver rejects mail from the new relay because its reverse name fails the receiver’s policy. Repair the DNS records and prove delivery in both directions.',
  level:'Associate',kind:'Incident',minutes:12,
  constraints:[
    'The parent example.net. zone delegates only notify.example.net. to the new authoritative server. The child already publishes its approved apex NS. The new server’s address record is managed in the parent zone outside the child delegation.',
    'The approved MX for notify.example.net. is preference 10 and target mail.notify.example.net. The target has a working A record at 198.51.100.24. Use a hostname as the MX target.',
    'You can edit the delegated child’s zone and the reverse zone for the new relay address. The test receiver checks that the PTR name resolves forward to the sender’s IP. Use uncached diagnostic lookups to check the deployed record values.',
  ],
  nodes:[
    node('resolver','TEST-RESOLVER','Uncached DNS and synthetic SMTP tests'),
    node('parent','PARENT-DNS','Authoritative parent zone · example.net',registrar),
    node('child','CHILD-DNS','Authoritative notification zone · notify.example.net',registrar),
    node('reverse','REVERSE-DNS','Reverse zone for 198.51.100.0/24',registrar),
    node('relay','MAIL-RELAY','New SMTP relay · 198.51.100.24'),
    node('receiver','TEST-RECEIVER','Receiver that requires forward-confirmed reverse DNS'),
  ],
  links:[
    link('resolver','parent','Parent NS referral lookup'),
    link('parent','child','Delegation to the new authoritative server',healthyIf(delegated)),
    link('resolver','relay','Inbound SMTP to the MX target',healthyIf(inboundWorks)),
    link('relay','receiver','Outbound SMTP validation',healthyIf(reverseMatches)),
    link('receiver','reverse','PTR and forward confirmation'),
  ],
  controls:[
    control('parentNs','parent',`${zone} delegation NS`,'old',
      o('old','ns-old.dns.example.net. · retired'),o('current',`${nameserver} · current child authority`)),
    control('mailMx','child',`${zone} MX target`,'old',
      o('old','10 relay-old.notify.example.net. · retired'),o('current',`10 ${mail} · new relay`)),
    control('mailPtr','reverse',`${mailAddress} reverse PTR target`,'old',
      o('old','relay-old.notify.example.net. · forward address differs'),o('current',`${mail} · forward address matches sender`)),
  ],
  diagnostics:[
    diagnostic('delegation-trace','resolver','Trace the parent referral and compare the child apex NS',state=>delegated(state)
      ? `Parent referral: ${zone} NS ${nameserver}\n${nameserver} answers authoritatively. The child zone apex NS agrees.`
      : 'The parent delegates the child zone to ns-old.dns.example.net. That nameserver no longer serves the child. The new server answers when queried directly, so compare the parent referral with the child apex NS.'),
    diagnostic('mail-lookup','child','Read the authoritative MX and its target address',state=>
      state.mailMx==='current' ? `${zone} MX 10 ${mail}\n${mail} A ${mailAddress}`
        : `${zone} MX 10 relay-old.notify.example.net.\nrelay-old.notify.example.net. A 198.51.100.19 (retired relay)`),
    diagnostic('inbound-message','resolver','Deliver a test notification using an uncached MX lookup',state=>{
      if (!delegated(state)) return 'No usable MX answer. The resolver receives a referral to a retired authority and cannot complete lookup for the notification domain.';
      if (!inboundWorks(state)) return 'The MX lookup succeeds, but SMTP times out at the retired relay’s address.';
      return `The resolver finds ${mail} at ${mailAddress}. The new SMTP relay accepts the test notification with status 250.`;
    }),
    diagnostic('reverse-lookup','reverse','Compare the relay PTR with the address of the returned name',state=>
      state.mailPtr==='current' ? `24.100.51.198.in-addr.arpa. PTR ${mail}\n${mail} A ${mailAddress}`
        : '24.100.51.198.in-addr.arpa. PTR relay-old.notify.example.net.\nThe old name resolves to 198.51.100.19. It does not match the sender at 198.51.100.24.'),
    diagnostic('outbound-message','receiver','Send a test notification and read the receiver status',state=>{
      if (!delegated(state)) return 'The receiver cannot resolve a forward name inside the child zone through its delegated path.';
      if (state.mailPtr!=='current') return '550 from the test receiver. Its forward-confirmed reverse DNS check sees a different IP when it resolves the sender’s PTR name.';
      return '250 from the test receiver. Its reverse lookup and forward address agree with the sender at 198.51.100.24.';
    }),
  ],
  checks:[
    check('authority','Verify that the parent referral reaches the new zone authority',(state,history)=>
      delegated(state) && observedCurrent(history,'delegation-trace'),
      'The parent delegates to the authorized server and the child apex agrees.',
      'Correct the parent delegation and trace it through the test resolver.'),
    check('delivery','Verify inbound mail follows the approved MX',(state,history)=>
      inboundWorks(state) && observedCurrent(history,'mail-lookup') && observedCurrent(history,'inbound-message'),
      'MX resolves to the new relay and the relay accepts the notification.',
      'Check the authoritative MX and try a fresh notification using the corrected delegation.'),
    check('sender','Verify the new relay’s reverse DNS and outbound test delivery',(state,history)=>
      reverseMatches(state) && observedCurrent(history,'reverse-lookup') && observedCurrent(history,'outbound-message'),
      'The relay address and its reverse name agree, and the validation receiver accepts delivery.',
      'Correct the PTR, compare reverse and forward results, and send a new outbound notification.'),
  ],
  resources:[
    {label:'Cisco Prime Network Registrar 11.4 zone delegation and reverse zones',url:'https://www.cisco.com/c/en/us/td/docs/net_mgmt/prime/network_registrar/11-4/dns/guide/DNS_Guide/DNS_Guide_chapter_01010.html'},
    {label:'Cisco Prime Network Registrar 11.4 DNS record types',url:'https://www.cisco.com/c/en/us/td/docs/net_mgmt/prime/network_registrar/11-4/dns/guide/DNS_Guide/DNS_Guide_appendix_01111.html'},
  ],
});
