import { check, control, diagnostic, lab, link, node, option as o } from './define.js';

const portal = 'portal.lab.example';
const canonical = 'portal-web.lab.example';
const ipv4 = '192.0.2.40';
const ipv6 = {retired:'2001:db8:90::20', live:'2001:db8:90::40', spare:'2001:db8:90::60'};
const registrar = 'series-cloud-systems-management-prime-network-registrar';
const ipv6Queries = ['recursive-answer','https-ipv6'];

function cachedAaaa(history) {
  const expiry = history.findLastIndex(event => event.diagnosticId==='expire-aaaa');
  if (expiry<0) return 'retired';
  return history.slice(expiry+1).find(event => ipv6Queries.includes(event.diagnosticId))?.state.aaaa;
}

const recursiveAaaa = (state,history) => cachedAaaa(history) ?? state.aaaa;

function currentClientEvidence(history, id) {
  const lastChange = history.findLastIndex(event => event.controlId==='aaaa' || event.diagnosticId==='expire-aaaa');
  return history.slice(lastChange+1).some(event => event.diagnosticId===id);
}

export const ccnaDnsDualStackLab = lab({
  id:'ccna-dns-dual-stack',area:'Network services',
  title:'Restore IPv6 access to a dual-stack portal',
  summary:'Follow a CNAME to its A and AAAA records, compare authoritative and cached answers, then test HTTPS with each address family.',
  ticket:'Users can still open the inventory portal over IPv4 after a service move, but an IPv6-only test client times out. Find which name and record govern the IPv6 connection, correct the DNS entry, and prove that both IPv4 and IPv6 HTTPS work through the normal branch resolver.',
  level:'Associate',kind:'Incident',minutes:10,
  constraints:[
    `Clients open https://${portal}. This name is a CNAME. Use the canonical name’s address records when applying the repair.`,
    'The application team has updated the approved endpoint in its service inventory. The routed client path to the new endpoint is already provisioned.',
    'Only the faulty authoritative record is in scope. An older answer already exists in the branch resolver’s cache. Use the wait action on DNS-RECURSOR to simulate that AAAA entry expiring.',
    'Test HTTPS once against each address family. A dual-stack browser can fall back to IPv4 and obscure a continuing IPv6 failure.',
  ],
  nodes:[
    node('client','BRANCH-CLIENT','Runs DNS lookups and address-family-specific HTTPS probes'),
    node('resolver','DNS-RECURSOR','Prime Network Registrar caching DNS',registrar),
    node('authority','DNS-AUTH','Prime Network Registrar authoritative zone',registrar),
    node('gateway','BRANCH-GW','Catalyst 8200 dual-stack branch router','c8200-1n-4t'),
    node('portal','PORTAL-WEB','Approved dual-stack HTTPS endpoint'),
  ],
  links:[
    link('client','resolver','Client DNS lookup · A or AAAA'),
    link('resolver','authority','Authoritative lookup after cache expiry'),
    link('client','gateway','Routed branch LAN'),
    link('gateway','portal','IPv4 and IPv6 routes to the approved endpoint'),
  ],
  controls:[
    control('aaaa','authority',`AAAA record for ${canonical}`,'retired',
      o('retired',ipv6.retired),o('live',ipv6.live),o('spare',ipv6.spare)),
  ],
  diagnostics:[
    diagnostic('inventory','portal','Read the approved portal addresses and pin an IPv6 test',()=>
      `${portal} is served at IPv4 ${ipv4} and IPv6 ${ipv6.live}. A test pinned to ${ipv6.live} with the original HTTPS hostname returns HTTP 200, bypassing only DNS.`),
    diagnostic('authoritative-answer','authority','Query the CNAME, A, and AAAA at authoritative DNS',state=>
      `Authoritative zone lab.example.\n${portal}. CNAME ${canonical}.\n${canonical}. A ${ipv4}\n${canonical}. AAAA ${ipv6[state.aaaa]}`),
    diagnostic('recursive-answer','resolver','Resolve the portal name as the client does', (state,history)=>{
      const cached = cachedAaaa(history);
      return `${portal}. CNAME ${canonical}.\nA ${ipv4}\nAAAA ${ipv6[recursiveAaaa(state,history)]} (${cached ? 'recursive cache' : 'fresh authoritative lookup'})`;
    }),
    diagnostic('expire-aaaa','resolver','Wait out the cached AAAA record’s TTL in the simulator',(_state,history)=>{
      const old = cachedAaaa(history);
      return old
        ? `Simulated TTL expired for ${canonical}. AAAA ${ipv6[old]} was evicted. The next AAAA query will use the authoritative server.`
        : `No AAAA entry for ${canonical} is cached. The next AAAA query will use the authoritative server.`;
    }),
    diagnostic('https-ipv4','client','Open the portal over IPv4',()=>
      `${portal} follows the CNAME, resolves A ${ipv4}, and returns HTTP 200 over IPv4.`),
    diagnostic('https-ipv6','client','Open the portal over IPv6', (state,history)=>{
      const record = recursiveAaaa(state,history);
      if (record==='live') return `${portal} follows the CNAME, resolves AAAA ${ipv6.live}, and returns HTTP 200 over IPv6.`;
      return `${portal} follows the CNAME and resolves AAAA ${ipv6[record]}. DNS succeeded, but the resulting IPv6 HTTPS connection ${record==='retired' ? 'timed out on the retired address' : 'failed on an address outside the portal service'}.`;
    }),
  ],
  checks:[
    check('authoritative-aaaa','Verify the repaired AAAA on the canonical name',(state,history)=>
      state.aaaa==='live' && history.slice(history.findLastIndex(event=>event.controlId==='aaaa')+1)
        .some(event=>event.diagnosticId==='authoritative-answer'),
      'The authoritative CNAME reaches the canonical name and its AAAA points to the approved IPv6 endpoint.',
      'Correct the canonical name’s AAAA and query the authoritative zone after applying the change.'),
    check('client-resolution','Verify the branch resolver returns both approved address records',(state,history)=>
      recursiveAaaa(state,history)==='live' && currentClientEvidence(history,'recursive-answer'),
      'A client-side lookup follows the CNAME and returns the approved A and AAAA answers.',
      'Allow the older AAAA to age out in the simulator, then resolve the portal through DNS-RECURSOR.'),
    check('dual-stack-https','Verify fresh IPv4 and IPv6 HTTPS requests by hostname',(state,history)=>
      recursiveAaaa(state,history)==='live' && currentClientEvidence(history,'https-ipv4') && currentClientEvidence(history,'https-ipv6'),
      'Independent IPv4 and IPv6 requests to the portal’s usual hostname both returned HTTP 200.',
      'Once the resolver returns the approved records, run both address-family-specific HTTPS probes.'),
  ],
  resources:[
    {label:'Cisco Prime Network Registrar resource records and TTLs',url:'https://www.cisco.com/c/en/us/td/docs/net_mgmt/prime/network_registrar/11-4/dns/guide/DNS_Guide/DNS_Guide_appendix_01111.html'},
    {label:'RFC 1034 DNS aliases and resolution',url:'https://www.rfc-editor.org/rfc/rfc1034.html'},
    {label:'RFC 3596 DNS AAAA records for IPv6',url:'https://www.rfc-editor.org/rfc/rfc3596.html'},
  ],
});
