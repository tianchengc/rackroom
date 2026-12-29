import { check, control, diagnostic, lab, link, node, option as o, upIf } from './define.js';

const routers = {
  'core-a':{name:'CORE-A',id:'1.1.1.1',rank:1,priority:150,address:'192.0.2.1'},
  'core-b':{name:'CORE-B',id:'2.2.2.2',rank:2,priority:120,address:'192.0.2.2'},
  client:{name:'CLIENT-EDGE',id:'3.3.3.3',rank:3,priority:80,address:'192.0.2.3'},
  app:{name:'APP-EDGE',id:'4.4.4.4',rank:4,address:'192.0.2.4'},
};

const coreConnected = state => state.transit==='connected';
const approvedPriority = state => state.appPriority==='80';

function priorityFor(router,appPriority) {
  return router==='app' ? appPriority : routers[router].priority;
}

function election(history) {
  let dr = 'core-a';
  let bdr = 'core-b';
  let coreAvailable = true;
  let appPriority = 20;

  for (const event of history) {
    if (event.controlId==='appPriority') appPriority = Number(event.value);
    else if (event.controlId==='transit') coreAvailable = event.value==='connected';
    else continue;

    const eligible = Object.keys(routers).filter(router =>
      (router!=='core-a' || coreAvailable) && priorityFor(router,appPriority)>0);

    // The existing BDR succeeds a lost DR. An already elected router keeps an eligible role.
    if (!eligible.includes(dr)) dr = bdr;
    if (dr===bdr || !eligible.includes(bdr)) {
      bdr = eligible.filter(router => router!==dr).sort((left,right) =>
        priorityFor(right,appPriority)-priorityFor(left,appPriority) || routers[right].rank-routers[left].rank)[0];
    }
  }
  return {dr,bdr};
}

function neighborRole(router,{dr,bdr}) {
  if (router===dr) return 'DR';
  if (router===bdr) return 'BDR';
  return 'DROTHER';
}

function observedPhase(history,start,end,{dr,bdr,connected}) {
  const current = history.slice(start+1,end);
  return ['neighbor-table','route-evidence','app-probe'].every(id => current.some((event,index) => {
    if (event.diagnosticId!==id || !approvedPriority(event.state) || coreConnected(event.state)!==connected) return false;
    const roles = election(history.slice(0,start+1+index));
    return roles.dr===dr && roles.bdr===bdr;
  }));
}

function checkpoints(history) {
  return {
    priority:history.findLastIndex(event => event.controlId==='appPriority'),
    isolation:history.findLastIndex(event => event.controlId==='transit' && event.value==='isolated'),
    restoration:history.findLastIndex(event => event.controlId==='transit' && event.value==='connected'),
  };
}

export const ccnaOspfElectionLab = lab({
  id:'ccna-ospf-broadcast-election',area:'Routing and resilience',
  title:'Verify an OSPF DR handoff on shared Ethernet',
  summary:'Read router priorities and neighbor roles, stage a candidate, and verify that the application stays reachable during a DR maintenance rehearsal.',
  ticket:'CORE-A needs maintenance on a four-router OSPFv2 broadcast VLAN. Stage APP-EDGE as the intended next backup designated router (BDR), then isolate only CORE-A’s transit port. Inspect the election and prove that the client can still open the inventory app. Return CORE-A to the segment and document the resulting roles.',
  level:'Associate',kind:'Change',minutes:12,
  constraints:[
    'The area 0 Ethernet segment starts with CORE-A as the designated router (DR) and CORE-B as BDR. Client and application edge routers already advertise their own LANs. The investigation concerns this shared VLAN only.',
    'The approved transit priority for both edge routers is 80. APP-EDGE has router ID 4.4.4.4, while CLIENT-EDGE has 3.3.3.3. Before isolation, check the roles and test the inventory path with the new priority in place.',
    'The maintenance switch simulates the transit port going down and OSPF converging on the shared VLAN. Leave CORE-B and the two edge routers online. Repeat the neighbor, route, and application checks during isolation and after restoring CORE-A.',
    'If the rehearsal starts with the wrong priority, reset the lab to replay from the captured baseline.',
  ],
  nodes:[
    node('client','CLIENT-EDGE','Catalyst 8200 · client gateway and OSPF observer','c8200-1n-4t'),
    node('segment','TRANSIT-SW','Catalyst 9300 · shared OSPF broadcast VLAN','c9300-24t'),
    node('core-a','CORE-A','Catalyst 8300 · original designated router','c8300-1n1s-4t2x'),
    node('core-b','CORE-B','Catalyst 8300 · original backup designated router','c8300-1n1s-4t2x'),
    node('app','APP-EDGE','Catalyst 8200 · inventory gateway and planned BDR','c8200-1n-4t'),
    node('workstation','BRANCH-CLIENT','Inventory HTTPS test client'),
    node('inventory','INVENTORY','Inventory HTTPS endpoint · 203.0.113.40'),
  ],
  links:[
    link('workstation','client','Branch client subnet'),
    link('client','segment','192.0.2.3/24 · transit VLAN'),
    link('core-a','segment','192.0.2.1/24 · maintenance attachment',upIf(coreConnected)),
    link('core-b','segment','192.0.2.2/24 · transit VLAN'),
    link('app','segment','192.0.2.4/24 · transit VLAN'),
    link('app','inventory','203.0.113.0/24 · inventory subnet'),
  ],
  controls:[
    control('appPriority','app','APP-EDGE transit OSPF priority','20',
      o('20','20 · existing setting'),o('80','80 · approved edge priority'),
      o('200','200 · above both core routers'),o('0','0 · ineligible for DR or BDR')),
    control('transit','core-a','CORE-A transit port during maintenance','connected',
      o('connected','Transit port connected'),o('isolated','Isolate this transit port')),
  ],
  diagnostics:[
    diagnostic('neighbor-table','client','Read broadcast neighbors and their OSPF roles',(state,history)=>{
      const roles = election(history);
      const localRole = neighborRole('client',roles);
      const neighbors = Object.keys(routers).filter(router => router!=='client' && (router!=='core-a' || coreConnected(state)));
      const lines = neighbors.map(router => {
        const {name,id,address} = routers[router];
        const role = neighborRole(router,roles);
        const adjacency = localRole==='DROTHER' && role==='DROTHER' ? '2WAY' : 'FULL';
        return `${name}  ${id}  ${priorityFor(router,Number(state.appPriority))}  ${adjacency}/${role}  ${address}`;
      });
      return ['CLIENT-EDGE: show ip ospf neighbor',`Local state: ${localRole}. DR: ${routers[roles.dr].name}. BDR: ${routers[roles.bdr].name}.`,
        'Neighbor  Router ID  Pri  State  Address',...lines,
        'Two DROTHER routers remain 2-WAY with each other. They each synchronize with the DR and BDR.'].join('\n');
    }),
    diagnostic('route-evidence','client','Look up the advertised inventory subnet',()=>
      'CLIENT-EDGE: show ip route 203.0.113.40\nO 203.0.113.0/24 [110/2] via 192.0.2.4, GigabitEthernet0/0/0. The installed next hop is APP-EDGE on the transit VLAN.'),
    diagnostic('app-probe','workstation','Open the inventory page from the client',state=>
      `HTTPS returned HTTP 200 from 203.0.113.40 with CORE-A ${coreConnected(state) ? 'connected' : 'isolated'}. Client traffic crosses the shared switch directly from CLIENT-EDGE to APP-EDGE.`),
  ],
  checks:[
    check('baseline','Verify the staged priority and pre-maintenance roles',(state,history)=>{
      const {priority,isolation} = checkpoints(history);
      return approvedPriority(state) && observedPhase(history,priority,isolation>priority ? isolation : undefined,
        {dr:'core-a',bdr:'core-b',connected:true});
    },'With priority 80 on both edge routers, the existing DR and BDR remained in place and HTTPS worked.',
      'Set APP-EDGE to priority 80. Before isolation, read the neighbor table and the inventory route, then run the HTTPS test.'),
    check('handoff','Verify the BDR promotion and service during isolation',(state,history)=>{
      const {priority,isolation,restoration} = checkpoints(history);
      return approvedPriority(state) && isolation>priority &&
        observedPhase(history,isolation,restoration>isolation ? restoration : undefined,{dr:'core-b',bdr:'app',connected:false});
    },'CORE-B became DR and APP-EDGE won the BDR tie on router ID. The client received HTTP 200 over the same route.',
      'Isolate CORE-A after staging APP-EDGE. While isolated, check the roles, inventory route, and HTTPS response.'),
    check('reintegration','Verify CORE-A rejoins without preempting the election',(state,history)=>{
      const {priority,isolation,restoration} = checkpoints(history);
      return approvedPriority(state) && coreConnected(state) && isolation>priority && restoration>isolation &&
        observedPhase(history,isolation,restoration,{dr:'core-b',bdr:'app',connected:false}) &&
        observedPhase(history,restoration,undefined,{dr:'core-b',bdr:'app',connected:true});
    },'CORE-A rejoined as a DROTHER. CORE-B stayed DR, APP-EDGE stayed BDR, and the client received HTTP 200.',
      'After observing the handoff, reconnect CORE-A and repeat the neighbor, route, and HTTPS checks.'),
  ],
  resources:[
    {label:'Cisco OSPF interface output, priorities, and DR selection',url:'https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/13689-17.html'},
    {label:'Cisco OSPF neighbor states and DROTHER behavior',url:'https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/13685-13.html'},
    {label:'OSPFv2 broadcast election algorithm, RFC 2328 section 9.4',url:'https://www.rfc-editor.org/rfc/rfc2328.html#section-9.4'},
  ],
});
