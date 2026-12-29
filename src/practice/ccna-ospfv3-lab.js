import { check, control, diagnostic, healthyIf, lab, link, node, option as o } from './define.js';

const adjacent = state => state.routerId==='unique';
const hasBranchRoute = state => adjacent(state) && state.branchLan!=='off';

function observedCurrent(history, diagnosticId) {
  const lastChange = history.findLastIndex(event => event.controlId);
  return history.slice(lastChange+1).some(event => event.diagnosticId===diagnosticId);
}

export const ccnaOspfv3Lab = lab({
  id:'ccna-ospfv3-branch',area:'Routing and resilience',
  title:'Bring up a single-area OSPFv3 branch',
  summary:'Repair a duplicate router ID, advertise a passive branch LAN, and verify an IPv6 application path in both directions.',
  ticket:'A branch router can reach its HQ neighbor’s IPv6 link-local address, but the HQ test client cannot open the branch’s IPv6 inventory page. Bring up the area 0 OSPFv3 adjacency, advertise the branch LAN, and prove the application works. Keep OSPF Hello packets off the branch user LAN and check the existing IPv4 monitoring path.',
  level:'Associate',kind:'Change',minutes:10,
  constraints:[
    'The routers already forward IPv6. The transit link is point to point, uses area 0 for OSPFv3, and has working link-local addresses. There are exactly two OSPFv3 routers in the pilot.',
    'The router ID identifies an OSPF speaker and uses dotted-decimal notation. The approved IDs are 1.1.1.1 on HQ and 2.2.2.2 on BRANCH. The router ID is separate from the IPv6 next hop.',
    'HQ already advertises 2001:db8:10::/64. Add 2001:db8:20::/64 from the branch’s LAN in area 0. Passive mode advertises an attached prefix without sending Hello packets on the LAN.',
  ],
  nodes:[
    node('client','HQ-CLIENT','IPv6 workstation · 2001:db8:10::25'),
    node('hq','HQ','Catalyst 8300 · router ID 1.1.1.1','c8300-1n1s-4t2x'),
    node('branch','BRANCH','Catalyst 8200 · OSPFv3 IPv6 address family','c8200-1n-4t'),
    node('app','INVENTORY','IPv6 HTTPS endpoint · 2001:db8:20::40'),
  ],
  links:[
    link('client','hq','HQ user LAN · 2001:db8:10::/64'),
    link('hq','branch','Area 0 neighbor state over routed Ethernet',healthyIf(adjacent)),
    link('branch','app','Branch user LAN · 2001:db8:20::/64'),
  ],
  controls:[
    control('routerId','branch','OSPFv3 IPv6 router ID','duplicate',
      o('duplicate','1.1.1.1 · copied from HQ'),o('unique','2.2.2.2 · assigned to BRANCH')),
    control('branchLan','branch','LAN advertisement in the OSPFv3 IPv6 address family','off',
      o('off','Keep LAN outside OSPFv3'),o('active','Enable LAN in area 0 with active Hellos'),o('passive','Enable LAN in area 0 as a passive interface')),
  ],
  diagnostics:[
    diagnostic('link-local','hq','Ping the branch’s link-local address on the transit interface',()=>
      'ping ipv6 fe80::b, output interface GigabitEthernet0/0/0: 5/5 replies. Link-local connectivity works over this link.'),
    diagnostic('neighbor','hq','Read the IPv6 OSPFv3 neighbor and its link-local address',state=>adjacent(state)
      ? 'show ospfv3 neighbor: router ID 2.2.2.2, FULL on the area 0 point-to-point link. Neighbor address: FE80::B.'
      : 'show ospfv3 neighbor: no established neighbor. Both routers have router ID 1.1.1.1 in the IPv6 address family.'),
    diagnostic('routes','hq','Compare the installed application route and client return route',state=>{
      if (!adjacent(state)) return 'No new IPv6 prefixes learned over the transit link. The OSPFv3 neighbor has not formed.';
      const out = hasBranchRoute(state) ? 'HQ: O 2001:DB8:20::/64 [110/20] via FE80::B, GigabitEthernet0/0/0.' : 'HQ: no route to 2001:DB8:20::/64. Check whether the branch LAN participates in OSPFv3.';
      return `${out}\nBRANCH: O 2001:DB8:10::/64 [110/20] via FE80::A, GigabitEthernet0/0/0.`;
    }),
    diagnostic('app-probe','client','Send an IPv6 HTTPS request to the branch inventory page',state=>hasBranchRoute(state)
      ? 'The inventory page returns HTTP 200 over IPv6. The request and reply cross the routed transit link.'
      : 'The client reaches the HQ gateway, but HQ has no route to the inventory server’s IPv6 subnet.'),
    diagnostic('lan-guard','branch','Check for OSPF Hello packets on the branch LAN and test IPv4 monitoring',state=>{
      const hello = state.branchLan==='active' ? 'The branch LAN sees OSPFv3 Hello packets.' : 'The branch LAN sees no OSPFv3 Hello packets.';
      return `${hello} The existing IPv4 monitoring probe still receives a reply.`;
    }),
  ],
  checks:[
    check('adjacency','Verify area 0 adjacency',(state,history)=>adjacent(state) && observedCurrent(history,'neighbor'),
      'The branch’s assigned router ID appears as a FULL neighbor.',
      'Assign the branch router ID and check the current OSPFv3 neighbor state.'),
    check('routes','Verify both learned IPv6 LAN prefixes',(state,history)=>hasBranchRoute(state) && observedCurrent(history,'routes'),
      'HQ and BRANCH learned one another’s LAN prefixes with link-local next hops.',
      'Include the branch LAN in area 0 and inspect both routing directions.'),
    check('application','Verify IPv6 application reachability',(state,history)=>hasBranchRoute(state) && observedCurrent(history,'app-probe'),
      'The HQ client received the IPv6 HTTPS response.',
      'Request the inventory page after the branch LAN route is installed.'),
    check('passive','Verify passive LAN behavior and IPv4 monitoring',(state,history)=>
      state.branchLan==='passive' && observedCurrent(history,'lan-guard'),
      'The branch advertises its LAN without sending Hellos toward users. IPv4 monitoring still works.',
      'Use the passive interface setting, then run the OSPF Hello and IPv4 monitoring checks.'),
  ],
  resources:[
    {label:'Cisco IOS XE OSPFv3 configuration and verification',url:'https://www.cisco.com/c/en/us/td/docs/routers/ios-xe/ip-routing/b-ip-routing/m_ip6-route-ospfv3-xe.html'},
    {label:'Cisco IOS XE OSPFv3 address-family configuration',url:'https://www.cisco.com/c/en/us/td/docs/routers/ios-xe/ip-routing/b-ip-routing/m_ip6-route-ospfv3-add-fam-xe.html'},
  ],
});
