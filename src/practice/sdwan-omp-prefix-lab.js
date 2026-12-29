import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const appPrefix = '10.40.20.0/24';
const referencePrefix = '10.40.10.0/24';
const restrictedPrefix = '10.40.90.0/24';
const branchPrefix = '10.61.10.0/24';
const hubIp = '10.255.0.10';
const branchIp = '10.255.0.61';
const controllerIp = '10.255.0.250';
const rules = {
  original:'Original policy · no new apps rule',
  exact:'VPN 10 · accept exact '+appPrefix,
  broad:'VPN 10 · accept 10.40.0.0/16 and specifics through /24',
  'wrong-vpn':'VPN 30 · accept exact '+appPrefix,
};
const options = Object.entries(rules).map(([value,label])=>option(value,label));

function eligible(state,prefix,vpn) {
  if (vpn!==10) return false;
  if (prefix===referencePrefix) return true;
  if (state.active==='broad') {
    const [address,length] = prefix.split('/');
    return address.startsWith('10.40.') && Number(length)>=16 && Number(length)<=24;
  }
  return state.active==='exact' && prefix===appPrefix;
}

const appReachable = state => eligible(state,appPrefix,10);
const isolated = state => !eligible(state,restrictedPrefix,10) && !eligible(state,appPrefix,30);
const omp = (vpn,prefix) => 'show sdwan omp routes tenant 0 vpn '+vpn+' '+prefix;
const ipRoute = (vrf,prefix) => 'show ip route vrf '+vrf+' '+prefix.split('/')[0];
const branchCommands = {
  'show sdwan control connections':'branch-control',
  'show sdwan bfd sessions':'branch-bfd',
  [omp(10,appPrefix)]:'branch-omp',
  [ipRoute(10,appPrefix)]:'branch-rib',
  [ipRoute(10,restrictedPrefix)]:'restricted-rib',
  [ipRoute(30,appPrefix)]:'guest-rib',
};
const hubCommands = {
  'show sdwan control connections':'hub-control',
  'show sdwan bfd sessions':'hub-bfd',
  [omp(10,appPrefix)]:'hub-omp',
  [ipRoute(10,appPrefix)]:'hub-rib',
  [ipRoute(10,branchPrefix)]:'hub-return',
};

function edgeConsole(commands,hint) {
  return {label:'Cisco IOS XE',readOnly:true,hint,help:Object.keys(commands).join('\n'),
    execute(command,mode,api) {
      const lookup = command===omp(10,appPrefix.split('/')[0]) ? omp(10,appPrefix) : command;
      if (!Object.hasOwn(commands,lookup)) return '% Command unavailable in this read-only console. Type ? for help.';
      return mode==='privileged' ? api.inspect(commands[lookup]) : '% Enter enable to run this verification command.';
    }};
}

function controlConnections() {
  return 'PEER TYPE  PROTOCOL  PEER SYSTEM IP  SITE ID  LOCAL COLOR    STATE  UPTIME\n'+
    'vsmart     dtls      '+controllerIp+'     900      mpls           up     2:17:43:09\n'+
    'vsmart     dtls      '+controllerIp+'     900      biz-internet   up     2:17:42:58';
}

function bfdSessions(peer,site) {
  return 'SYSTEM IP      SITE ID  STATE  LOCAL COLOR   COLOR          ENCAP  UPTIME       TRANSITIONS\n'+
    peer.padEnd(15)+site.padEnd(9)+'up     mpls          mpls           ipsec  2:17:40:32  0\n'+
    peer.padEnd(15)+site.padEnd(9)+'up     biz-internet  biz-internet   ipsec  2:17:40:24  0';
}

function ompRoute(local) {
  const role = local ? 'C,Red,R' : 'C,I,R';
  return [
    'omp route entries for tenant-id 0 vpn 10 route '+appPrefix,
    'RECEIVED FROM:',
    ' peer            '+(local ? '0.0.0.0' : controllerIp),
    ' path-id         42',
    ' label           1010',
    ' status          '+role,
    ' Attributes:',
    '  originator     '+hubIp,
    '  tloc           '+hubIp+', mpls, ipsec',
    '  site-id        100',
    '  origin-proto   connected',
    ...(local ? ['ADVERTISED TO:',' peer            '+controllerIp] : []),
  ].join('\n');
}

function installedRoute(prefix,peer) {
  return 'Routing Table: 10\nRouting entry for '+prefix+'\n  Known via "omp", distance 251, metric 0, type omp\n  Routing Descriptor Blocks:\n  * '+peer+' (default)';
}

function activeOutboundPolicy(state) {
  return [
    'BRANCH-OUT · Centralized Control Policy',
    'Site list BRANCH-61 · site ID 61 · outbound from Controller',
    'Sequence 5 · Accept existing hub transport TLOCs',
    'Sequence 10 · VPN 10 · Accept exact '+referencePrefix,
    'Sequence 20 · Active: '+rules[state.active],
    'Draft: '+rules[state.draft],
    'Default action · Reject',
  ].join('\n');
}

function controllerRoutes(state) {
  const outbound = [referencePrefix,appPrefix,restrictedPrefix].filter(prefix=>eligible(state,prefix,10));
  return 'Controller OMP · learned from site 100 in VPN 10\n'+[referencePrefix,appPrefix,restrictedPrefix].join('\n')+
    '\nAdvertised to site 61 after BRANCH-OUT\n'+outbound.join('\n');
}

function observed(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

export const sdwanOmpPrefixLab = lab({
  id:'sdwan-omp-prefix-recovery',area:'Catalyst SD-WAN overlay operations',level:'Professional',kind:'Incident',minutes:14,
  title:'Restore a missing application prefix in the SD-WAN overlay',
  summary:'Find where the controller stops an OMP advertisement, activate an exact route match, and verify applications and segment isolation.',
  ticket:'A new headquarters app is reachable at the hub but unavailable at Branch 61. The branch’s existing inventory app still works. Trace the route from the headquarters service VRF, through Overlay Management Protocol (OMP), to the branch routing table. Restore only the approved advertisement and prove the guest segment and restricted management subnet remain isolated.',
  constraints:[
    'HQ site 100 and Branch 61 already have active Cisco IOS XE 17.15.2 SD-WAN edges. The corporate service is VPN 10 and the guest service is VPN 30. Bidirectional Forwarding Detection (BFD) monitors both IPsec paths. The app’s connected HQ network is '+appPrefix+'.',
    'BRANCH-OUT is a centralized control policy applied outbound on the SD-WAN Controller to site list BRANCH-61. Edit only the approved new route match and activate its draft through SD-WAN Manager. Keep the default reject and the existing TLOC and inventory app rules.',
    'Before editing, compare local and overlay routes, controller advertisements, and branch transport health. After activating, confirm OMP and VRF installation, fetch both corporate apps and test management and guest isolation.',
  ],
  nodes:[
    node('branch','BRANCH-61 EDGE','Catalyst C8300-1N1S-4T2X · corporate VPN 10 and guest VPN 30','c8300-1n1s-4t2x'),
    node('hub','HQ-100 EDGE','Catalyst C8500-12X · originates connected headquarters service routes','c8500-12x'),
    node('manager','SD-WAN MANAGER','Centralized control policy workspace · draft and activate BRANCH-OUT','sdwan-manager'),
    node('controller','SD-WAN CONTROLLER','vSmart · OMP routing and outbound site advertisement','sdwan-controller'),
    node('corp','BRANCH WORKSTATION','Corporate VPN 10 · existing inventory and new app probes'),
    node('guest','BRANCH GUEST CLIENT','Guest VPN 30 · isolated app probe'),
    node('apps','HQ APPLICATIONS','Corporate application networks and restricted management subnet'),
  ],
  links:[
    link('hub','controller','Up · HQ control and OMP peering'),
    link('branch','controller','Up · branch control and OMP peering'),
    link('manager','controller','Centralized policy deployment'),
    link('hub','branch','MPLS IPsec tunnel · BFD up'),
    link('hub','branch','Internet IPsec tunnel · BFD up'),
    link('corp','branch','Corporate service VPN 10 · branch edge'),
    link('guest','branch','Guest service VPN 30 · independent VRF'),
    link('hub','apps','HQ service attachment · corporate VPN 10'),
    link('controller','branch','OMP advertisement · '+appPrefix,healthyIf(appReachable)),
  ],
  consoles:{
    branch:edgeConsole(branchCommands,'enable'),
    hub:edgeConsole(hubCommands,'enable'),
  },
  controls:[
    control('draft','manager','BRANCH-OUT route match draft','original',...options),
    {...control('active','manager','Activate a policy revision','original',...options),
    blockReason:(state,value)=>value!=='original' && state.draft!==value ? 'Select the matching route draft before activating this revision.' : ''},
  ],
  diagnostics:[
    diagnostic('branch-control','branch','Inspect branch control sessions',controlConnections),
    diagnostic('branch-bfd','branch','Inspect branch BFD on both transports',()=>bfdSessions(hubIp,'100')),
    diagnostic('hub-control','hub','Inspect HQ control sessions',controlConnections),
    diagnostic('hub-bfd','hub','Inspect HQ BFD on both transports',()=>bfdSessions(branchIp,'61')),
    diagnostic('hub-rib','hub','Read the connected app route in HQ VRF 10',()=>
      'Routing Table: 10\nRouting entry for '+appPrefix+'\n  Known via "connected", distance 0, metric 0\n  Routing Descriptor Blocks:\n  * directly connected, via TenGigabitEthernet0/0/2.10'),
    diagnostic('hub-omp','hub','Verify the HQ app prefix is advertised into OMP',()=>ompRoute(true)),
    diagnostic('hub-return','hub','Check the branch client return route in HQ VRF 10',()=>installedRoute(branchPrefix,branchIp)),
    diagnostic('branch-omp','branch','Look for the application prefix in branch OMP',state=>
      appReachable(state) ? ompRoute(false) : 'No OMP route entries for tenant-id 0 vpn 10 route '+appPrefix),
    diagnostic('branch-rib','branch','Look up the app prefix in branch VRF 10',state=>
      appReachable(state) ? installedRoute(appPrefix,hubIp) : 'Routing Table: 10\n% Network not in table'),
    diagnostic('restricted-rib','branch','Look for the protected management prefix in branch VRF 10',state=>
      eligible(state,restrictedPrefix,10) ? installedRoute(restrictedPrefix,hubIp) : 'Routing Table: 10\n% Network not in table'),
    diagnostic('guest-rib','branch','Look for the corporate app prefix in guest VRF 30',()=>
      'Routing Table: 30\n% Network not in table'),
    diagnostic('policy','manager','Review the active policy, site scope and draft',activeOutboundPolicy),
    diagnostic('controller-routes','controller','Compare learned OMP routes and outbound advertisements',controllerRoutes),
    diagnostic('new-app','corp','Fetch the new headquarters app over HTTPS',state=>
      appReachable(state) ? 'A fresh session to 10.40.20.50 returned HTTP 200 and the orders service response.' :
        'A new HTTPS connection to 10.40.20.50 failed. Branch VRF 10 has no route to the app subnet.'),
    diagnostic('reference-app','corp','Fetch the existing inventory app over HTTPS',()=>
      'A fresh HTTPS request to 10.40.10.50 returned HTTP 200 over the existing corporate VPN 10 route.'),
    diagnostic('restricted-check','corp','Probe the out-of-scope HQ management service',state=>
      eligible(state,restrictedPrefix,10) ? 'The restricted management service responded. The edited export rule is too broad.' :
        'The connection did not reach the management service. The HQ management prefix has no route in the branch corporate VRF.'),
    diagnostic('guest-check','guest','Test guest isolation from the corporate app',()=>
      'The guest HTTPS connection to 10.40.20.50 cannot reach the app. There is no corporate route imported into VPN 30.'),
  ],
  checks:[
    check('diagnosis','Prove the app route exists at HQ and disappears at the outbound policy boundary',(_state,history)=>
      observed(history.filter(event=>event.state?.active==='original'),
        'branch-control','branch-bfd','hub-rib','hub-omp','hub-return','controller-routes','policy','branch-omp','branch-rib','new-app','reference-app'),
    'Branch control and both tunnels were healthy. HQ had the app and client return routes, and the controller learned the app prefix but omitted it from its Branch 61 advertisements.',
    'With the original policy active, compare HQ and branch routing, controller advertisements, active policy, both branch transports and both app requests.'),
    check('route','Verify the exact match is active and installed in branch VRF 10',(state,history)=>{
      const current = history.slice(history.findLastIndex(event=>event.controlId==='active')+1);
      return state.active==='exact' && observed(current,'policy','controller-routes','branch-omp','branch-rib');
    },'The controller advertises the exact VPN 10 prefix to Branch 61. OMP selects the path and the branch installs it in service VRF 10.',
    'Stage and activate the exact VPN 10 route, then compare the active policy, controller advertisement, branch OMP and branch VRF 10.'),
    check('service','Confirm both corporate apps work and both isolation checks pass',(state,history)=>{
      const current = history.slice(history.findLastIndex(event=>event.controlId==='active')+1);
      return appReachable(state) && isolated(state) && observed(current,'new-app','reference-app','restricted-check','guest-check');
    },'Both corporate applications answered fresh requests. The restricted management subnet is still withheld and guest VPN 30 cannot reach the corporate app.',
    'After activation, test the new and existing corporate apps, the out-of-scope management subnet and the guest client.'),
  ],
  resources:[
    {label:'Cisco Catalyst SD-WAN device compatibility',url:'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/release/compatibility/sdwan-device-compatibility.html'},
    {label:'Cisco IOS XE Catalyst SD-WAN control, BFD and scoped OMP show commands',url:'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/command/iosxe/qualified-cli-command-reference-guide/m-troubleshooting-commands.html'},
    {label:'Cisco Catalyst SD-WAN centralized control policy and outbound site scope',url:'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/configuration/policies/ios-xe-17/policies-book-xe/centralized-policy.html'},
    {label:'Cisco SD-WAN Manager centralized policy GUI examples',url:'https://developer.cisco.com/docs/sdwan/20-12/feature-use-cases/'},
    {label:'Cisco troubleshooting example for OMP routes in a service VRF',url:'https://www.cisco.com/c/en/us/support/docs/routers/sd-wan/218089-troubleshoot-omp-route-instability-in-fa.html'},
  ],
});
