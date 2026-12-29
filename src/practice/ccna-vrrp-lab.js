import { check, control, diagnostic, healthyIf, lab, link, node, option as o } from './define.js';

const virtualIp = '192.0.2.1';
const virtualMac = '00:00:5e:00:01:14';
const servicePrefix = '198.51.100.0/24';
const serviceIp = '198.51.100.42';
const preferredPriority = 120;
const backupPriority = 110;
const approvedDecrement = '30';

const routeAvailable = state => state.serviceRoute==='up';
const objectDown = state => state.trackedObject==='route' && !routeAvailable(state);
const adjustedPriority = state => preferredPriority - (objectDown(state) ? Number(state.decrement) : 0);
const activeGateway = state => adjustedPriority(state)>backupPriority ? 'DIST-A' : 'DIST-B';
const approvedTracking = state => state.trackedObject==='route' && state.decrement===approvedDecrement;

function latestEvents(history) {
  return {
    config:history.findLastIndex(event => ['trackedObject','decrement'].includes(event.controlId)),
    outage:history.findLastIndex(event => event.controlId==='serviceRoute' && event.value==='down'),
    restoration:history.findLastIndex(event => event.controlId==='serviceRoute' && event.value==='up'),
  };
}

function observedPhase(history,ids,from,until,route,primary) {
  const events = history.slice(from+1,until);
  return ids.every(id => events.some(event => event.diagnosticId===id &&
    approvedTracking(event.state) && event.state.serviceRoute===route && activeGateway(event.state)===primary));
}

function verifiedOutage(state,history) {
  const {config,outage,restoration} = latestEvents(history);
  return approvedTracking(state) && outage>config && observedPhase(
    history,['track-state','vrrp-state','virtual-arp','https-probe'],outage,
    restoration>outage ? restoration : history.length,'down','DIST-B');
}

export const ccnaVrrpLab = lab({
  id:'ccna-vrrp-gateway-recovery',area:'Routing and resilience',
  title:'Keep the VRRP gateway working through an upstream route loss',
  summary:'Track reachability beyond the local link, then verify the same virtual gateway carries application traffic through VRRP failover and failback.',
  ticket:'The branch inventory page times out when DIST-A loses its upstream route. The branch host still has a resolved gateway entry and DIST-A remains reachable on the LAN. Configure VRRPv3 so DIST-B takes over when the service route is withdrawn. Verify the gateway and application before, during, and after the maintenance rehearsal.',
  kind:'Change',minutes:12,
  constraints:[
    `VLAN 20 uses VRRPv3 group 20 and virtual gateway ${virtualIp}. The routers have separate interface addresses: DIST-A uses 192.0.2.2 and DIST-B uses 192.0.2.3. The client keeps its current gateway and both routers have preemption enabled.`,
    `DIST-A has priority ${preferredPriority} and DIST-B has priority ${backupPriority}. The approved decrement is ${approvedDecrement} when tracking object 20 detects loss of the route to ${servicePrefix} on DIST-A.`,
    'The rehearsal withdraws the only service route on DIST-A while its local uplink and client VLAN stay up. DIST-B has an independent forward and return path.',
    'Take each reading after convergence. Start a new HTTPS request in each phase to check reachability after each role change.',
  ],
  nodes:[
    node('client','BRANCH-CLIENT','Workstation on VLAN 20 using the virtual gateway'),
    node('access','ACCESS-SW','Catalyst 9300 · shared client VLAN','c9300-24t'),
    node('dist-a','DIST-A','Catalyst 9500 · preferred VRRP gateway','c9500-48y4c'),
    node('dist-b','DIST-B','Catalyst 9500 · alternate VRRP gateway','c9500-48y4c'),
    node('upstream','UPSTREAM','DIST-A service route withdrawal control'),
    node('app','INVENTORY',`HTTPS application at ${serviceIp}`),
  ],
  links:[
    link('client','access','VLAN 20 access port'),
    link('access','dist-a','VLAN 20 · DIST-A real IP 192.0.2.2'),
    link('access','dist-b','VLAN 20 · DIST-B real IP 192.0.2.3'),
    link('dist-a','upstream','DIST-A uplink carrier remains up'),
    link('upstream','app','Service route from DIST-A',healthyIf(routeAvailable)),
    link('dist-b','app','Independent DIST-B service route'),
  ],
  controls:[
    control('trackedObject','dist-a','DIST-A object 20 monitors','carrier',
      o('carrier','Local uplink line protocol'),o('route',`IP route reachability · ${servicePrefix}`),o('none','No tracking object assigned')),
    control('decrement','dist-a','Priority reduction on object 20 loss','5',
      o('5','5 · DIST-A priority falls to 115'),o(approvedDecrement,`${approvedDecrement} · DIST-A priority falls to 90`)),
    control('serviceRoute','upstream','DIST-A upstream service route','up',
      o('up','Service route available'),o('down','Withdraw DIST-A service route · Ethernet stays up')),
  ],
  diagnostics:[
    diagnostic('track-state','dist-a','Check the service route and VRRP tracking object',state=>{
      const route = routeAvailable(state) ? `${servicePrefix} is in the routing table.` : `No usable route to ${servicePrefix}.`;
      if (state.trackedObject==='none') return `DIST-A uplink line protocol: UP. ${route} VRRP tracking is disabled.`;
      const object = state.trackedObject==='carrier' ? 'uplink line protocol' : `${servicePrefix} IP route reachability`;
      return `DIST-A uplink line protocol: UP. ${route}\nshow track 20: ${object} is ${objectDown(state) ? 'DOWN' : 'UP'}.\nVRRP group 20: track 20 decrement ${state.decrement}. DIST-A effective priority: ${adjustedPriority(state)}.`;
    }),
    diagnostic('vrrp-state','dist-b','Compare both VRRPv3 roles and effective priorities',state=>{
      const primary = activeGateway(state);
      return `Vlan20 · IPv4 group 20 · Virtual IP ${virtualIp}\nDIST-A: ${primary==='DIST-A' ? 'Master (active)' : 'Backup'}, priority ${adjustedPriority(state)}.\nDIST-B: ${primary==='DIST-B' ? 'Master (active)' : 'Backup'}, priority ${backupPriority}.\nBoth routers remain up on the client VLAN.`;
    }),
    diagnostic('virtual-arp','client','Inspect the client’s virtual gateway ARP entry',()=>
      `Default gateway: ${virtualIp}. ARP resolves ${virtualIp} to the VRRP MAC ${virtualMac}. The ARP entry confirms local gateway resolution. Test the application to check forwarding beyond the LAN.`),
    diagnostic('https-probe','client','Open a new HTTPS connection to inventory',state=>{
      const primary = activeGateway(state);
      if (primary==='DIST-A' && !routeAvailable(state)) {
        return 'HTTPS timed out. The client sent its request to the resolved virtual MAC, but DIST-A still handles the gateway and has no usable route to INVENTORY.';
      }
      return `HTTP 200 from ${serviceIp}. The gateway is still ${virtualIp} and the request and reply used ${primary}.`;
    }),
  ],
  checks:[
    check('tracking','Verify the tracking object and priority policy',(state,history)=>
      approvedTracking(state) && history.slice(latestEvents(history).config+1).some(event=>event.diagnosticId==='track-state'),
    'Object 20 tracks the service prefix. A loss lowers DIST-A from 120 to 90, below DIST-B at 110.',
    'Track the service prefix, set the approved decrement, and inspect the applied object.'),
    check('baseline','Verify the preferred gateway and application before the outage',(state,history)=>{
      const {config,outage} = latestEvents(history);
      return approvedTracking(state) && observedPhase(history,['vrrp-state','virtual-arp','https-probe'],config,
        outage>config ? outage : history.length,'up','DIST-A');
    },'DIST-A handles the virtual gateway with the route available and the application responds.',
    'With the approved policy and route in place, check VRRP, the client ARP entry, and HTTPS before the outage.'),
    check('failover','Verify DIST-B forwards through the same gateway during route loss',verifiedOutage,
      'The object goes down while Ethernet stays up. DIST-B takes over the virtual IP and forwards the HTTPS request and reply.',
      'Withdraw the route on DIST-A, inspect object 20 and both VRRP roles, then compare the gateway ARP entry and run HTTPS during the outage.'),
    check('failback','Verify DIST-A retakes the gateway when its route returns',(state,history)=>{
      const {outage,restoration} = latestEvents(history);
      return routeAvailable(state) && verifiedOutage(state,history) && restoration>outage &&
        observedPhase(history,['vrrp-state','virtual-arp','https-probe'],restoration,history.length,'up','DIST-A');
    },'DIST-A restores its higher priority and takes over again. The client keeps the same gateway IP and MAC, and HTTPS succeeds.',
    'Complete the outage checks, restore the route, and collect fresh VRRP, ARP, and application results.'),
  ],
  resources:[
    {label:'Cisco IOS XE Catalyst VRRP roles, priority, and preemption',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/lyr3-fwd/fhrp/fhrp-configuration-guide/vrrp.html'},
    {label:'Cisco Catalyst 9500 enhanced object tracking and route reachability',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9500/software/release/17-17/configuration_guide/ip/b_1717_ip_9500_cg/configuring_enhanced___object_tracking.html'},
    {label:'VRRPv3 virtual IP and virtual MAC behavior',url:'https://www.rfc-editor.org/rfc/rfc9568.html'},
  ],
});
