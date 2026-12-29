import { check, control, diagnostic, lab, link, node, option as o, upIf } from './define.js';

const interfaces = {
  primary: 'GigabitEthernet0/0/0',
  backup: 'GigabitEthernet0/0/1',
};
const neighborAddress = 'FE80::1';
const branchPrefix = '2001:DB8:70::/64';
const clientAddress = '2001:DB8:70::25';
const appAddress = '2001:DB8:90::40';
const ospfDistance = 110;
const backupDistance = '200';

const primaryUp = state => state.primaryCarrier==='up';
const approvedBackup = state => state.staticInterface==='backup' && state.staticDistance===backupDistance;
const hasReturnRoute = state => state.returnRoute==='branch';

function installedDefault(state) {
  const hasStatic = state.staticInterface==='backup' || (state.staticInterface==='primary' && primaryUp(state));
  if (primaryUp(state) && (!hasStatic || ospfDistance<Number(state.staticDistance))) {
    return { code:'OE2', path:'primary', distance:ospfDistance, metric:1 };
  }
  if (hasStatic) return { code:'S', path:state.staticInterface, distance:state.staticDistance, metric:0 };
  return null;
}

function observed(history, diagnostics, from, until = history.length) {
  const events = history.slice(from+1,until);
  return diagnostics.every(id => events.some(event => event.diagnosticId===id));
}

function latestConfig(history) {
  return history.findLastIndex(event => ['staticInterface','staticDistance','returnRoute'].includes(event.controlId));
}

function lastCarrierChange(history,value) {
  return history.findLastIndex(event => event.controlId==='primaryCarrier' && event.value===value);
}

function testedBackup(state,history) {
  const outage = lastCarrierChange(history,'down');
  const restored = lastCarrierChange(history,'up');
  return approvedBackup(state) && hasReturnRoute(state) && outage>=0 && observed(
    history,['route-table','backup-return','https-probe'],Math.max(outage,latestConfig(history)),
    restored>outage ? restored : history.length);
}

export const ccnaIpv6StaticLab = lab({
  id:'ccna-ipv6-link-local-static',area:'Routing and resilience',
  title:'Restore IPv6 failover with a link-local next hop',
  summary:'Match a floating IPv6 default to its Ethernet interface and verify that HTTPS replies return through the backup router.',
  ticket:'The branch inventory page works while the primary uplink is up. During a maintenance rehearsal the primary Ethernet link lost carrier and the page timed out. Correct the IPv6 standby route, confirm the backup has a route back to the branch LAN, and prove that the page works during a simulated outage and after recovery.',
  kind:'Incident',minutes:11,
  constraints:[
    'IPv6 forwarding is already enabled. The primary and backup Ethernet links have different adjacent routers. Each neighbor uses FE80::1 on its own link, so identify the next hop by both address and outgoing interface.',
    'The primary supplies an OSPFv3 default route with administrative distance 110. The floating static default (::/0) should use the backup at distance 200 so the primary remains preferred when both paths are available.',
    'The backup needs only the branch LAN prefix for return traffic. The upstream service routes and the return route over the primary are already in place.',
    'The outage control simulates local Ethernet carrier loss. The primary OSPFv3 route is withdrawn when that link goes down.',
  ],
  nodes:[
    node('client','BRANCH-CLIENT',`IPv6 workstation · ${clientAddress}`),
    node('branch','BRANCH-R1','Catalyst 8200 · IPv6 edge with two routed uplinks','c8200-1n-4t'),
    node('primary','PRIMARY',`Catalyst 8300 · OSPFv3 neighbor at ${neighborAddress}`,'c8300-1n1s-4t2x'),
    node('backup','BACKUP',`Catalyst 8300 · standby next hop at ${neighborAddress}`,'c8300-1n1s-4t2x'),
    node('reports','INVENTORY',`Inventory HTTPS service · ${appAddress}`),
  ],
  links:[
    link('client','branch',`Branch user LAN · ${branchPrefix}`),
    link('branch','primary',`${interfaces.primary} · primary transit`,upIf(primaryUp)),
    link('branch','backup',`${interfaces.backup} · backup transit`),
    link('primary','reports','Primary uplink to inventory'),
    link('backup','reports','Backup uplink to inventory'),
  ],
  controls:[
    control('staticInterface','branch','Outgoing interface for static ::/0 via FE80::1','primary',
      o('primary',`${interfaces.primary} · primary Ethernet`),
      o('backup',`${interfaces.backup} · backup Ethernet`),o('none','Remove the floating static route')),
    control('staticDistance','branch','Administrative distance of the static default',backupDistance,
      o('1','1 · preferred static default'),o(backupDistance,'200 · floating static default')),
    control('returnRoute','backup','BACKUP route for the branch LAN','none',
      o('none','No branch LAN route'),o('branch',`${branchPrefix} via FE80::70 on GigabitEthernet0/0/0`)),
    control('primaryCarrier','primary','Primary Ethernet carrier','up',
      o('up','Carrier up · OSPFv3 default available'),o('down','Simulate carrier loss · OSPFv3 default withdrawn')),
  ],
  diagnostics:[
    diagnostic('neighbors','branch','Compare the interface-scoped IPv6 neighbors',state=>
      `show ipv6 neighbors\n${neighborAddress} on ${interfaces.primary}: ${primaryUp(state) ? 'PRIMARY reachable' : 'primary link down'}\n${neighborAddress} on ${interfaces.backup}: BACKUP reachable.\nThese two entries refer to different routers on separate links.`),
    diagnostic('route-table','branch','Compare the configured static default and the installed route',state=>{
      const configured = state.staticInterface==='none' ? 'No floating static default configured.'
        : `Configured: ipv6 route ::/0 ${interfaces[state.staticInterface]} ${neighborAddress} ${state.staticDistance}`;
      const route = installedDefault(state);
      const table = route ? `${route.code} ::/0 [${route.distance}/${route.metric}] via ${neighborAddress}, ${interfaces[route.path]}`
        : 'No IPv6 default installed.';
      return `${configured}\nshow ipv6 route ::/0\n${table}`;
    }),
    diagnostic('backup-return','backup','Look up the branch client’s IPv6 return route',state=>hasReturnRoute(state)
      ? `S ${branchPrefix} [1/0] via FE80::70, GigabitEthernet0/0/0. The reply to ${clientAddress} can reach BRANCH-R1.`
      : `No matching return route to ${clientAddress}. BACKUP can forward the request to INVENTORY, but it has no usable path back to the branch client.`),
    diagnostic('https-probe','client','Request the inventory page and inspect both directions',state=>{
      const route = installedDefault(state);
      if (!route) return 'HTTPS timed out. BRANCH-R1 has no route to the inventory service, so the request does not leave the branch.';
      if (route.path==='backup' && !hasReturnRoute(state)) {
        return 'The HTTPS request reached INVENTORY through BACKUP. The reply stopped at BACKUP because its route to the branch LAN was missing.';
      }
      const path = route.path.toUpperCase();
      return `HTTP 200 over IPv6. The request and response both used ${path}.`;
    }),
  ],
  checks:[
    check('specified-default','Verify the floating default has the right interface and next hop',(state,history)=>
      approvedBackup(state) && observed(history,['neighbors'],history.findLastIndex(event=>event.controlId==='staticInterface')),
      'The standby default points to FE80::1 on the backup link at distance 200. The neighbor observation identifies both routers by interface.',
      'Point the floating default to the backup Ethernet link at distance 200 and inspect the neighbor table.'),
    check('backup-path','Verify the installed backup route and round-trip HTTPS during loss',testedBackup,
      'The floating default is installed on the backup link during primary loss. The backup return route carries replies to the branch LAN.',
      'After configuring both directions, simulate primary loss. Inspect the branch default, inspect the backup return route, and request the inventory page.'),
    check('primary-restored','Verify the OSPFv3 default and application recover',(state,history)=>{
      const restored = lastCarrierChange(history,'up');
      return testedBackup(state,history) && primaryUp(state) && restored>lastCarrierChange(history,'down') &&
        observed(history,['route-table','https-probe'],restored);
    },'The OSPFv3 default is preferred again and the IPv6 application responds through PRIMARY.',
    'Complete the outage observations, restore the primary carrier, and repeat the default route inspection and the HTTPS request.'),
  ],
  resources:[
    {label:'Cisco IOS XE IPv6 static route types and floating routes',url:'https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ip-routing/b-ip-routing/m_ip6-route-static-xe.html'},
    {label:'Cisco IOS IPv6 route and interface-scoped link-local next-hop syntax',url:'https://www.cisco.com/c/en/us/td/docs/ios/ipv6/command/reference/ipv6_book/ipv6_08.html'},
  ],
});
