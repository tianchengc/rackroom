import { check, control, diagnostic, lab, link, node, option } from './define.js';

const nat64Guide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9500/software/release/17-12/configuration_guide/ip/b_1712_ip_9500_cg/configuring_stateful_network_address_translation64.html';
const sourcePrefix = '2001:db8:10:40::/64';
const synthPrefixes = {retired:'2001:db8:64:20::',active:'2001:db8:64:10::'};
const app = 'orders.lab.example';
const native = 'portal.lab.example';
const nativeIpv6 = '2001:db8:200:20::80';
const server = '198.51.100.40';
const embeddedServer = 'c633:6428';
const poolPrefix = '192.0.2.128/28';
const translatorV4 = '192.0.2.2';
const clients = [
  {name:'A',probe:'orders-client-a',ipv6:'2001:db8:10:40::44',ipv4:'192.0.2.130',port:50130},
  {name:'B',probe:'orders-client-b',ipv6:'2001:db8:10:40::45',ipv4:'192.0.2.131',port:50131},
];
const poolRoute = 'ip route 192.0.2.128 255.255.255.240 '+translatorV4;
const hostRoute = 'ip route '+clients[0].ipv4+' 255.255.255.255 '+translatorV4;
const latest = history=>history.slice(history.findLastIndex(event=>event.controlId)+1);
const observed = (history,...ids)=>ids.every(id=>history.some(event=>event.diagnosticId===id));
const matchesPrefix = state=>state.resolver==='active';
const hasReturn = (state,client)=>state.returnRoute==='pool' || (state.returnRoute==='host' && client===clients[0]);

function probeOrders(state,client) {
  if (state.resolver==='off') return app+' has no AAAA answer. The IPv6-only client cannot start the HTTPS connection.';
  if (!matchesPrefix(state)) return app+' resolves to '+synthPrefixes.retired+embeddedServer+'. The IPv6 destination misses the active translation prefix. No translated SYN reaches ORDERS-V4.';
  const flow = 'A new TCP session from ['+client.ipv6+']:'+client.port+' to ['+synthPrefixes.active+embeddedServer+']:443 is translated into IPv4 from '+client.ipv4+':'+client.port+' to '+server+':443. ';
  return flow+(hasReturn(state,client)
    ? 'The SYN-ACK returns through NAT64. TLS completes for '+app+' and the order request returns HTTP 200.'
    : 'The IPv4 server sends a SYN-ACK, but the service router has no specific return route for '+client.ipv4+'. The client times out.');
}

function allocatedClients(state,history) {
  return matchesPrefix(state) ? clients.filter(client=>observed(latest(history),client.probe)) : [];
}

function returnLookup(state,client) {
  if (state.returnRoute==='pool') return client.ipv4+' matches '+poolPrefix+' via '+translatorV4+'.';
  if (state.returnRoute==='host' && client===clients[0]) return client.ipv4+' matches only the temporary /32 via '+translatorV4+'.';
  return client.ipv4+' has no specific route toward NAT64. The general default points away from the translator.';
}

const translatorConsole = {
  label:'Catalyst 9500 IOS XE',
  readOnly:true,
  hint:'show nat64 prefix stateful global',
  help:'show nat64 prefix stateful global\nshow nat64 translations',
  execute(command,_mode,api) {
    if (command==='show nat64 prefix stateful global') return api.inspect('translator-prefix');
    if (command==='show nat64 translations') return api.inspect('translation-table');
    return '% Type ? for the available show commands.';
  },
};

const servicesConsole = {
  label:'Catalyst 8300 IOS XE',
  hint:'show ip route 192.0.2.130',
  help:'show ip route 192.0.2.130\nshow ip route 192.0.2.131',
  configHelp:poolRoute+'\nno '+hostRoute,
  execute(command,mode,api) {
    const lookup = /^(?:show|sh) ip route 192\.0\.2\.(130|131)$/.exec(command);
    if (lookup && (mode==='user' || mode==='privileged')) return api.inspect('return-'+lookup[1]);
    if (mode==='config' && command===poolRoute) {
      if (api.state().returnRoute==='host') return '% Remove the temporary host route before installing the planned pool route.';
      return api.apply('returnRoute','pool').text;
    }
    if (mode==='config' && command==='no '+hostRoute && api.state().returnRoute==='host') return api.apply('returnRoute','missing').text;
    return '% Type ? for the commands available in this mode.';
  },
};

export const ipv6Nat64Dns64Lab = lab({
  id:'ipv6-nat64-dns64',area:'Enterprise IPv6 operations',level:'Professional',kind:'Incident',minutes:13,
  title:'Restore DNS64 and the NAT64 return path for an IPv6-only pilot',
  summary:'Compare the synthesized AAAA with the active translation prefix, route the IPv4 pool back to NAT64, and prove two new HTTPS sessions.',
  ticket:'After retiring an old translator, the IPv6-only campus pilot cannot open the IPv4-only orders service. Native IPv6 and the direct IPv4 reference still work. Find the two breaks in the translated path and restore the pilot without modifying its authoritative DNS records or the two reference networks.',
  constraints:[
    'The pilot uses IPv6 only. ORDERS-V4 has an A record and no native AAAA. Keep its authoritative records unchanged and use the separate, approved pilot DNS64 resolver.',
    'The C9500-48Y4C runs IOS XE 17.12.x with stateful NAT64 configured on both routed interfaces. The approved network-specific /96 and IPv4 source pool on the translator stay in place.',
    'The services router must route the complete NAT64 pool prefix back to 192.0.2.2. Create fresh sessions from both IPv6-only clients, and rerun the native IPv6 and direct IPv4 references after the change.',
  ],
  nodes:[
    node('pilot','IPV6-ONLY PILOT','Two staff clients with IPv6 and no IPv4 address'),
    node('resolver','PILOT DNS64','Recursive DNS64 service for the isolated pilot view','iosxe-nat64-dns64'),
    node('translator','CAMPUS-NAT64','Catalyst C9500-48Y4C translating the pilot IPv6 flows','c9500-48y4c'),
    node('services','SERVICES-EDGE','Catalyst 8300 forwarding IPv4 replies to the translated source pool','c8300-1n1s-4t2x'),
    node('orders','ORDERS-V4','IPv4-only HTTPS endpoint and server-side flow observer'),
    node('native','NATIVE IPV6 PORTAL','Existing native AAAA and separate IPv6 service path'),
    node('reference','IPV4 CONTROL','Direct IPv4 client using the same orders application'),
  ],
  links:[
    link('pilot','resolver','AAAA queries over IPv6'),
    link('pilot','translator','IPv6-only client network · '+sourcePrefix),
    link('translator','services','IPv4 handoff · 192.0.2.2 to 192.0.2.1'),
    link('services','orders','IPv4 HTTPS and return path'),
    link('pilot','native','Native IPv6 path to the portal'),
    link('reference','services','Independent direct IPv4 path'),
  ],
  consoles:{translator:translatorConsole,services:servicesConsole},
  controls:[
    control('resolver','resolver','Pilot DNS64 synthesis','retired',
      option('retired','Use retired prefix '+synthPrefixes.retired+'/96'),
      option('active','Use installed prefix '+synthPrefixes.active+'/96'),
      option('off','Disable DNS64 synthesis')),
    control('returnRoute','services','Return route for translated IPv4 sources','missing',
      option('missing','No specific route'),
      option('host','Route a single test host 192.0.2.130/32 via '+translatorV4),
      option('pool','Route the full '+poolPrefix+' via '+translatorV4)),
  ],
  diagnostics:[
    diagnostic('authoritative-orders','orders','Read the authoritative records for the orders endpoint',()=>
      app+' · A '+server+' · no AAAA record. Existing IPv4 clients use the A record for HTTPS.'),
    diagnostic('recursive-orders','resolver','Query the pilot resolver for A and AAAA',state=>
      app+' · A '+server+' · '+(state.resolver==='off' ? 'AAAA NODATA. Synthesis is disabled.'
        : 'synthesized AAAA '+synthPrefixes[state.resolver]+embeddedServer+'.')),
    diagnostic('translator-prefix','translator','Read the installed NAT64 prefix and source pool',()=>
      'IOS XE 17.12.x · global stateful NAT64 prefix '+synthPrefixes.active+'/96.\n'+
      'nat64 enable on both routed sides.\nnat64 v4 pool PILOT-V4 192.0.2.130 192.0.2.142\n'+
      'nat64 v6v4 list PILOT-V6 pool PILOT-V4\nPILOT-V6 permits '+sourcePrefix+'.'),
    diagnostic('return-130','services','Look up the return path for 192.0.2.130',state=>returnLookup(state,clients[0])),
    diagnostic('return-131','services','Look up the return path for 192.0.2.131',state=>returnLookup(state,clients[1])),
    diagnostic('orders-client-a','pilot','Open a new orders HTTPS session from IPv6-only client A',state=>probeOrders(state,clients[0])),
    diagnostic('orders-client-b','pilot','Open a new orders HTTPS session from IPv6-only client B',state=>probeOrders(state,clients[1])),
    diagnostic('translation-table','translator','Inspect fresh NAT64 entries for the pilot HTTPS sessions',(state,history)=>{
      const assigned = allocatedClients(state,history);
      if (!assigned.length) return 'No NAT64 session for an orders probe after the last change. Start a new HTTPS connection from the IPv6-only pilot.';
      return assigned.map(client=>'TCP ['+client.ipv6+']:'+client.port+' → '+client.ipv4+':'+client.port+
        ' · destination '+server+':443 · '+(hasReturn(state,client) ? 'established' : 'awaiting reply')).join('\n');
    }),
    diagnostic('server-capture','orders','Confirm the server saw the translated requests and sent replies',(state,history)=>{
      const assigned = allocatedClients(state,history);
      if (!assigned.length) return 'The server has no translated TCP request from the pilot in the current capture.';
      return assigned.map(client=>client.ipv4+' reached '+server+':443. '+(hasReturn(state,client)
        ? 'The server exchanged HTTPS traffic and returned a response.'
        : 'The server sent a SYN-ACK with no completed handshake.')).join('\n');
    }),
    diagnostic('native-aaaa','resolver','Query the existing native IPv6 portal record',()=>
      native+' returns its authoritative AAAA '+nativeIpv6+'. The resolver uses that native answer without synthesis.'),
    diagnostic('native-https','native','Open a fresh native IPv6 portal session',()=>
      'The IPv6-only client reaches ['+nativeIpv6+']:443 and receives HTTP 200 on the native IPv6 path. The connection does not use the NAT64 prefix.'),
    diagnostic('ipv4-reference','reference','Open a fresh direct IPv4 session to the same orders endpoint',()=>
      'The IPv4 reference resolves '+app+' to '+server+' and receives HTTP 200 over its own IPv4 route.'),
  ],
  checks:[
    check('baseline','Identify the original prefix mismatch and missing pool return route',(_state,history)=>{
      const original = history.filter(event=>event.state?.resolver==='retired' && event.state.returnRoute==='missing');
      return observed(original,'recursive-orders','translator-prefix','return-130','return-131','orders-client-a','ipv4-reference');
    },
      'The resolver returned the retired prefix and the IPv4 router had no return route for the pool. The IPv4 reference proved the application was up.',
      'Read the original synthesized answer, translator prefix, and return routes. Record the failed pilot session and working IPv4 reference.'),
    check('synthesis','Verify the resolver embeds the correct A record in the active prefix',(state,history)=>
      matchesPrefix(state) && observed(latest(history),'authoritative-orders','recursive-orders','translator-prefix'),
      'The authoritative A record is unchanged. DNS64 embeds that IPv4 address in the translator’s installed /96.',
      'After the last change, compare the authoritative A record, current synthesized AAAA, and installed NAT64 prefix.'),
    check('return-and-translation','Verify the full return prefix and two new translated HTTPS sessions',(state,history)=>{
      if (!matchesPrefix(state) || state.returnRoute!=='pool') return false;
      const reads = latest(history);
      return observed(reads,'return-130','return-131','orders-client-a','orders-client-b') &&
        ['translation-table','server-capture'].every(id=>{
          const observation = reads.findLastIndex(event=>event.diagnosticId===id);
          return observation>=0 && observed(reads.slice(0,observation),'orders-client-a','orders-client-b');
        });
    },
      'Both translated addresses use the full return route. The two new sessions appear in NAT64 and the server capture, and both applications return HTTP 200.',
      'Install the complete pool return route, verify both address lookups, then run both fresh sessions before reading NAT64 and the server capture.'),
    check('references','Protect native IPv6 and direct IPv4 service',(_state,history)=>
      observed(latest(history),'native-aaaa','native-https','ipv4-reference'),
      'The real AAAA is intact. A fresh native IPv6 request and the independent IPv4 orders request both pass.',
      'After the last change, read the native AAAA and run the direct IPv6 and IPv4 reference requests.'),
  ],
  resources:[
    {label:'Cisco Catalyst 9500 IOS XE 17.12 stateful NAT64 setup and verification',url:nat64Guide},
    {label:'Cisco IOS XE static routing and next-hop commands',
      url:'https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/iproute_pi/command/iri-cr-book/iri-cr-a1.html'},
    {label:'RFC 6147 DNS64 synthesis and handling of real AAAA records',url:'https://www.rfc-editor.org/rfc/rfc6147.html'},
    {label:'RFC 6052 network-specific prefixes and IPv4-embedded IPv6 address format',url:'https://www.rfc-editor.org/rfc/rfc6052.html'},
  ],
});
