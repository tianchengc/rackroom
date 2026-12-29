import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const internalName = 'inventory.ops.example.com';
const publicName = 'updates.example.com';
const blockedName = 'www.internetbadguys.com';
const identity = 'FIELD-WS07';
const pilotPolicy = 'Field Pilot DNS';

const protectedDns = state => state.egress!=='blocked';
const encryptedDns = state => state.egress==='encrypted';
const pilotAssigned = state => state.policy==='pilot';
const internalUsesLocal = state => !protectedDns(state) || state.domains!=='missing';
const publicUsesUmbrella = state => protectedDns(state) && state.domains!=='parent';
const policyName = state => pilotAssigned(state) ? pilotPolicy : 'Default DNS policy';

function recentObservations(history) {
  const changed = history.findLastIndex(event=>event.controlId);
  return history.slice(changed+1).filter(event=>event.diagnosticId);
}

function observed(history,id,test=()=>true) {
  return recentObservations(history).some(event=>event.diagnosticId===id && test(event.state));
}

function witnessed(history,query,report) {
  const evidence = recentObservations(history);
  const sample = evidence.findLastIndex(event=>event.diagnosticId===query);
  const result = evidence.findLastIndex(event=>event.diagnosticId===report);
  return sample>=0 && result>sample;
}

export const umbrellaDnsSecurityLab = lab({
  id:'umbrella-roaming-dns-policy',area:'Cloud and web security',level:'Professional',kind:'Incident',minutes:12,
  title:'Restore Umbrella DNS protection and keep internal names on private DNS',
  summary:'Distinguish registration from resolver reachability, then verify which resolver and policy handle fresh internal and public queries.',
  ticket:'A registered Cisco Secure Client laptop at a remote test site can still browse, but its roaming DNS probes stopped reaching Umbrella after a firewall change. Restore the approved encrypted DNS path. The new inventory service resolves through private DNS, while the public update service and a benign Cisco phishing test must both use the Field Pilot DNS policy.',
  constraints:[
    'The site provides its private resolver through DHCP. The resolver can serve the ops.example.com zone and resolve public names through its normal upstream. The laptop does not have ops.example.com as an adapter search suffix. There is no Umbrella network identity or VPN on this test segment.',
    'Keep the existing registration and private DNS paths. Add only the approved Cisco resolver destinations to the roaming DNS firewall allowance. Site policy requires encrypted DNS on the public leg.',
    'The inventory zone is ops.example.com. Other example.com names, including the update service, are public. The approved Field Pilot DNS policy is intended for this roaming computer only. Run fresh A queries with the synchronized configuration. Probe names and reports are simulated.',
  ],
  nodes:[
    node('laptop','FIELD-WS07','Cisco Secure Client with the Umbrella Roaming Security module','secure-client'),
    node('edge','REMOTE SITE EDGE','Controls access to the approved internet resolver destinations','c8300'),
    node('privateDns','SITE DNS','DHCP-supplied resolver with the private inventory zone'),
    node('umbrella','UMBRELLA','Roaming identity, Internal Domains list, DNS policies, and Activity Search','umbrella'),
    node('inventory','INVENTORY PORTAL','Private application reached using its internal name'),
    node('public','UPDATE SERVICE','Public corporate name that still needs Umbrella policy'),
  ],
  links:[
    link('laptop','edge','Public query path'),
    link('edge','umbrella','Public resolver probes and DNS',state=>encryptedDns(state) ? 'up' : protectedDns(state) ? 'degraded' : 'down'),
    link('laptop','privateDns','Inventory lookup via the DHCP-supplied resolver',upIf(internalUsesLocal)),
    link('privateDns','inventory','Private zone answer'),
    link('umbrella','public','Public answers evaluated under the active DNS policy',upIf(publicUsesUmbrella)),
  ],
  controls:[
    control('egress','edge','Approved roaming DNS resolver egress','blocked',
      option('blocked','Registration HTTPS only · Umbrella resolver probes blocked'),
      option('standard','Approved Umbrella resolver addresses · standard DNS only'),
      option('encrypted','Approved Umbrella resolver addresses · DNS and encrypted DNS')),
    control('domains','umbrella','Internal Domains list for the pilot','missing',
      option('missing','Keep the existing list with the inventory zone missing'),
      option('parent','Add the full example.com parent zone as internal'),
      option('inventory','Add only ops.example.com to the existing list')),
    control('policy','umbrella','Policy applied to the field laptop','default',
      option('default','Keep FIELD-WS07 on the default DNS policy'),
      option('pilot','Match FIELD-WS07 to the approved Field Pilot DNS policy')),
  ],
  diagnostics:[
    diagnostic('module','laptop','Read the registered identity and DNS protection state',state=>{
      const mode = encryptedDns(state) ? 'Protected with encrypted DNS.' : protectedDns(state)
        ? 'Protected with unencrypted DNS.' : 'Unprotected. The system has fallen back to the resolver from DHCP.';
      return identity+' is registered in the expected organization. '+mode;
    }),
    diagnostic('resolver-path','edge','Compare registration and resolver probe results',state=>{
      if (!protectedDns(state)) return 'Registration HTTPS succeeds. Both UDP/53 and UDP/443 resolver probes time out. Ordinary public queries still get answers through site DNS.';
      return encryptedDns(state)
        ? 'UDP/53 and UDP/443 probes to the approved Umbrella resolver addresses succeed. The public DNS session uses encrypted transport.'
        : 'Standard DNS to the approved addresses succeeds. UDP/443 to those addresses is still blocked, so public queries are protected without encryption.';
    }),
    diagnostic('private-query','laptop','Resolve the inventory portal by its private name',state=>{
      if (!internalUsesLocal(state)) return internalName+' went to Umbrella and returned NXDOMAIN. The private DNS server was never queried.';
      const reason = protectedDns(state) ? 'The Internal Domains list sent the query to site DNS.' : 'The unprotected client currently uses site DNS for all queries.';
      return internalName+' resolved to 10.64.8.41. The inventory portal responds. '+reason;
    }),
    diagnostic('private-witness','privateDns','Read the private resolver evidence for the inventory lookup',(state,history)=>{
      if (!observed(history,'private-query')) return 'No fresh inventory lookup recorded. Run the laptop probe first.';
      return internalUsesLocal(state)
        ? 'Site DNS answered '+internalName+' from its private zone.'
        : 'No fresh query for '+internalName+' reached the private resolver.';
    }),
    diagnostic('public-query','laptop','Resolve the public update service',state=>publicUsesUmbrella(state)
      ? publicName+' resolved to 198.51.100.42 via Umbrella.'
      : publicName+' resolves through site DNS. '+(protectedDns(state)
        ? 'The broad internal list matched a public name, so the expected policy did not see this query.'
        : 'Umbrella DNS protection is inactive.')),
    diagnostic('block-query','laptop','Run Cisco’s benign phishing test',state=>protectedDns(state)
      ? 'Umbrella returned the block-page address for '+blockedName+'. Compare the policy name in Activity Search.'
      : 'Site DNS returned the ordinary test destination address. No Umbrella DNS decision was applied.'),
    diagnostic('activity','umbrella','Correlate the fresh public queries in Activity Search',(state,history)=>{
      const rows = [];
      const auditLabel = 'A query · '+identity+' · '+policyName(state)+' · ';
      if (observed(history,'public-query') && publicUsesUmbrella(state)) rows.push(auditLabel+'Allowed · '+publicName);
      if (observed(history,'block-query') && protectedDns(state)) rows.push(auditLabel+'Blocked · Phishing · '+blockedName);
      if (observed(history,'private-query') && !internalUsesLocal(state)) rows.push(auditLabel+'NXDOMAIN · '+internalName);
      return rows.length ? rows.join('\n') : 'No matching fresh events for '+identity+'. Run the laptop’s queries and check which resolver received them.';
    }),
  ],
  checks:[
    check('resolver','Verify encrypted DNS separately from successful enrollment',(state,history)=>encryptedDns(state) &&
      observed(history,'module',encryptedDns) && observed(history,'resolver-path',encryptedDns),
    'The correct roaming identity is registered and fresh resolver probes confirm the approved encrypted DNS path.',
    'Check the laptop’s DNS protection mode and the resolver probes after fixing only the approved egress.'),
    check('internal','Keep the inventory zone on private DNS',(state,history)=>encryptedDns(state) && state.domains==='inventory' &&
      witnessed(history,'private-query','private-witness'),
    'The inventory service is reachable by name and the site resolver confirms the private lookup.',
    'Add the inventory zone, then resolve the name from the laptop and read the private resolver evidence.'),
    check('allow','Verify the approved public service under the pilot policy',(state,history)=>encryptedDns(state) &&
      publicUsesUmbrella(state) && pilotAssigned(state) && witnessed(history,'public-query','activity'),
    'The update service uses Umbrella and has a fresh Allowed event for the intended identity and policy.',
    'Resolve the public update service and confirm its event in Activity Search under the Field Pilot DNS policy.'),
    check('block','Verify the public block under the same policy and identity',(state,history)=>encryptedDns(state) &&
      pilotAssigned(state) && witnessed(history,'block-query','activity'),
    'The benign test was blocked and Activity Search ties the result to the same roaming identity and pilot policy.',
    'Run the Cisco phishing test and confirm its Blocked event under the Field Pilot DNS policy.'),
  ],
  resources:[
    {label:'Cisco Umbrella resolver transport and protection modes',url:'https://www.cisco.com/c/en/us/support/docs/security/umbrella/224762-resolve-unprotected-or-unencrypted.html'},
    {label:'Cisco Umbrella roaming computer identities and Internal Domains behavior',url:'https://www.cisco.com/c/en/us/support/docs/security/umbrella/224693-configure-umbrella-roaming-client-on-a.html'},
    {label:'Cisco Secure Client Umbrella Roaming Security module',url:'https://www.cisco.com/c/en/us/td/docs/security/vpn_client/anyconnect/Cisco-Secure-Client-5/admin/guide/b-cisco-secure-client-admin-guide-5-1/umbrella-roaming.html'},
    {label:'Cisco Umbrella benign test names and policy verification',url:'https://www.cisco.com/c/en/us/support/docs/security/umbrella/224734-verify-umbrella-is-configured-correctly.html'},
  ],
});
