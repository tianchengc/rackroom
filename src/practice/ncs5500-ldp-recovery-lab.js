import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const transitPort = 'HundredGigE0/0/0/5';
const eastLoopback = '192.0.2.33';
const eastPrefix = eastLoopback + '/32';
const westPrefix = '192.0.2.11/32';
const ready = state=>state.eastLdp==='enabled';
const operational = {
  'show isis adjacency':'igp',
  ['show route '+eastPrefix]:'ip-route',
  ['ping '+eastLoopback+' source 192.0.2.22']:'ip-probe',
  'show mpls ldp discovery':'discovery',
  'show mpls ldp neighbor':'neighbor',
  ['show mpls forwarding prefix '+eastPrefix]:'forwarding',
};

function openLdpConsole(hostname,api) {
  const modes = ['exec','config','config-ldp','config-ldp-if'];
  let level = 0;
  let candidate = null;

  function interpret(command) {
    if (command==='?' || command==='help') {
      if (!level) return ['configure',...Object.keys(operational)].join('\n');
      const next = level===1 ? ['mpls ldp'] : level===2 ? ['interface '+transitPort,'no interface '+transitPort] : [];
      return [...next,'show configuration changes diff','commit','abort','exit','end',
        ...Object.keys(operational).map(reading=>'do '+reading)].join('\n');
    }
    const reading = level ? command.startsWith('do ') && command.slice(3) : command;
    if (Object.hasOwn(operational,reading)) return api.inspect(operational[reading]);
    if (!level && ['configure','configure terminal','conf t'].includes(command)) {
      level = 1;
      return 'Configuration session open. Stage changes, then commit.';
    }
    if (!level) return '% Command unavailable in EXEC mode. Type ? for help.';
    if (command==='show configuration changes diff') {
      if (candidate===null || candidate===api.state().eastLdp) return 'No candidate change.';
      const change = candidate==='enabled' ? '+ interface ' : '- interface ';
      return 'mpls ldp\n'+change+transitPort;
    }
    if (command==='commit') {
      if (candidate===null || candidate===api.state().eastLdp) {
        candidate = null;
        return '% No uncommitted change.';
      }
      api.apply('eastLdp',candidate);
      candidate = null;
      return 'Commit complete.';
    }
    if (command==='abort') {
      candidate = null;
      level = 0;
      return 'Exited configuration. Uncommitted edits discarded.';
    }
    if (command==='end' || (command==='exit' && level===1)) {
      if (candidate!==null && candidate!==api.state().eastLdp) return '% Use commit or abort before leaving configuration mode.';
      candidate = null;
      level = 0;
      return '';
    }
    if (command==='exit') {
      level--;
      return '';
    }
    if (level===1 && command==='mpls ldp') {
      level = 2;
      return '';
    }
    if (level===2) {
      const port = /^(no )?(?:interface|int) (?:hundredgige|hu)\s*(\d+\/\d+\/\d+\/\d+)$/.exec(command);
      if (port) {
        if (port[2]!=='0/0/0/5') return '% This ticket permits LDP changes only on '+transitPort+'.';
        candidate = port[1] ? 'disabled' : 'enabled';
        if (!port[1]) level = 3;
        return '';
      }
    }
    return '% Command outside the context or scope of this ticket. Type ? for help.';
  }

  return {prompt:()=> 'RP/0/RP0/CPU0:'+hostname+(level ? '('+modes[level]+')' : '')+'#',interpret};
}

function observed(history,...ids) {
  const lastChange = history.findLastIndex(event=>event.controlId==='eastLdp');
  return ids.every(id=>history.slice(lastChange+1).some(event=>event.diagnosticId===id));
}

export const ncs5500LdpRecoveryLab = lab({
  id:'ncs5500-ldp-recovery',area:'Provider routing operations',level:'Professional',kind:'Incident',minutes:12,
  title:'Restore MPLS transport after a provider core handoff',
  summary:'Reconcile the IP path, LDP discovery, and VPN labels before repairing the scoped IOS XR configuration.',
  ticket:'The METRO customer’s west workstation stopped reaching the east application after the east core circuit moved to a new 100 GbE interface. The provider NOC can still ping the east PE loopback. Find which forwarding layer failed, repair the approved core handoff, and verify the customer’s request and return path.',
  constraints:[
    'The new east link joins P-TRANSIT '+transitPort+' to PE-EAST. PE-EAST is already provisioned for LDP. Keep both ends physically connected and leave IS-IS and all other interfaces as found.',
    'This circuit uses IPv4 LDP as its only MPLS transport. This link’s IS-IS metric does not depend on LDP readiness in the starting configuration. BGP VPNv4 and both METRO attachment circuits stayed up through the handoff.',
    'Use the P-TRANSIT IOS XR console for the scoped change. The change may touch only the new interface under MPLS LDP. Verify the separate FACILITY VRF and the west-to-north reference service.',
  ],
  nodes:[
    node('client','WEST WORKSTATION','METRO client · 10.42.10.10'),
    node('west','PE-WEST','Local METRO service and MPLS ingress · Loopback0 192.0.2.11','ncs5500'),
    node('transit','P-TRANSIT','Provider core and IOS XR change console · Loopback0 192.0.2.22','ncs-55a1-36h-s'),
    node('east','PE-EAST','Remote METRO service and MPLS egress · Loopback0 '+eastLoopback,'ncs5500'),
    node('server','EAST APPLICATION','METRO server · 10.42.20.20'),
    node('facility','FACILITY CONTROL','Separate VRF and prefix visibility checks'),
    node('north','PE-NORTH REFERENCE','Existing service on an independent northbound circuit','ncs5500'),
  ],
  links:[
    link('client','west','METRO customer attachment'),
    link('west','transit','Existing IP and MPLS core link'),
    link('transit','east','New 100 GbE core handoff · IP up',healthyIf(ready)),
    link('east','server','METRO customer attachment'),
    link('east','facility','Independent FACILITY attachment'),
    link('transit','north','Independent 100 GbE MPLS reference path'),
  ],
  consoles:{transit:{label:'IOS XR',hint:'show mpls ldp discovery',stackPrompt:true,openSession:openLdpConsole}},
  controls:[{
    ...control('eastLdp','transit','Link LDP on '+transitPort,'disabled',
      option('disabled','Absent'),option('enabled','Configured')),
    consoleOnly:true,
  }],
  diagnostics:[
    diagnostic('igp','transit','Read Level 2 IS-IS adjacencies on each core port',()=>
      'System ID   Interface        State   Level\n'+
      'PE-WEST     Hu0/0/0/4        Up      2\n'+
      'PE-EAST     Hu0/0/0/5        Up      2\n'+
      'PE-NORTH    Hu0/0/0/6        Up      2'),
    diagnostic('ip-route','transit','Read the global route to PE-EAST Loopback0',()=>
      'Routing entry for '+eastPrefix+'\n  Known via IS-IS CORE, level 2\n  198.51.100.9, via '+transitPort),
    diagnostic('ip-probe','transit','Ping the east loopback from the transit loopback',()=>
      'Five of five global IPv4 probes from 192.0.2.22 reached '+eastLoopback+' via '+transitPort+'.'),
    diagnostic('discovery','transit','Compare LDP discovery on the existing and new links',state=>
      'Local LDP ID: 192.0.2.22:0\n'+
      'Hu0/0/0/4   xmit/recv   PE-WEST 192.0.2.11:0\n'+
      'Hu0/0/0/6   xmit/recv   PE-NORTH 192.0.2.44:0\n'+
      (ready(state) ? 'Hu0/0/0/5   xmit/recv   PE-EAST '+eastLoopback+':0' : 'The new Hu0/0/0/5 is absent from the local discovery sources.')),
    diagnostic('neighbor','transit','Check whether the east LDP session reached Operational',state=>
      'PE-WEST and PE-NORTH: Oper. '+(ready(state) ?
        'PE-EAST '+eastLoopback+':0: Oper. TCP session between the two loopback transport addresses.' :
        'No LDP session with '+eastLoopback+':0. The IS-IS adjacency is still up.')),
    diagnostic('forwarding','transit','Read the transport label action toward PE-EAST',state=>ready(state) ?
      'Local label 24133 for '+eastPrefix+'\nOutgoing action: Pop\nNext hop: 198.51.100.9 via '+transitPort+
      '\nPE-EAST advertises implicit null. P-TRANSIT removes the outer transport label and forwards the remaining VPN label.' :
      'The global IP next hop for '+eastPrefix+' is 198.51.100.9. No usable labeled forwarding action is installed toward PE-EAST on the new link.'),
    diagnostic('west-vpn','west','Read the VPNv4 label and transport path for the east LAN',state=>
      'METRO VPNv4 advertises 10.42.20.0/24 with next hop '+eastLoopback+' and service label 24220. The route target matches METRO. '+
      (ready(state) ? 'PE-WEST sends an outer transport label of 24133 to P-TRANSIT above service label 24220.' :
        'The service label is present in BGP. The path to its next hop does not provide usable end-to-end MPLS forwarding.')),
    diagnostic('east-vpn','east','Read the return service label and transport path for the west LAN',state=>
      'METRO VPNv4 advertises 10.42.10.0/24 with next hop 192.0.2.11 and service label 24210. The route target matches METRO. '+
      (ready(state) ? 'PE-EAST sends outer transport label 24111 toward '+westPrefix+' above service label 24210. P-TRANSIT pops the outer label before forwarding to PE-WEST.' :
        'There is no operational LDP session over the east core link for the return label path.')),
    diagnostic('metro-probe','client','Send a new METRO request and verify the application reply',state=>ready(state) ?
      'The request from 10.42.10.10 reaches 10.42.20.20. The application’s reply returns to the original customer address. Both directions use the METRO attachments and service labels.' :
      'The new METRO request times out. Global IPv4 reachability of the PE loopback does not complete this customer exchange.'),
    diagnostic('isolation','facility','Check reciprocal METRO and FACILITY prefix isolation',()=>
      'FACILITY contains 10.90.40.0/24 and neither METRO LAN. METRO does not import 10.90.40.0/24. No route-target or attachment changes were applied.'),
    diagnostic('reference-probe','north','Run a fresh reference transaction over the north circuit',()=>
      'The existing west-to-north service sends a new request and receives a reply through its original northbound MPLS link.'),
  ],
  checks:[
    check('diagnosis','Distinguish healthy IP and VPNv4 from missing link LDP',(_state,history)=>
      ['igp','ip-probe','discovery','west-vpn','metro-probe'].every(id=>history.some(event=>event.diagnosticId===id && !ready(event.state))),
      'The original evidence shows working IP, an east VPNv4 label, a missing east discovery source, and a failed customer request.',
      'Before changing LDP, capture IS-IS, the global loopback probe, discovery, the west VPNv4 route, and the failed METRO request.'),
    check('transport','Verify LDP discovery, session state, and transport forwarding',(state,history)=>
      ready(state) && observed(history,'discovery','neighbor','forwarding'),
      'The new east link exchanges LDP hellos and has an operational session. The core now has the transport action for the east PE loopback.',
      'Commit the approved interface in IOS XR, then repeat the discovery, neighbor, and transport label observations.'),
    check('return','Verify METRO label forwarding and the actual return traffic',(state,history)=>
      ready(state) && observed(history,'west-vpn','east-vpn','metro-probe'),
      'METRO has a usable labeled path in both directions. A new application request receives its reply at the originating customer address.',
      'Read the VPN path at both PEs and send a new sourced METRO request after the final LDP change.'),
    check('unchanged','Verify tenant separation and the working northbound service',(state,history)=>
      ready(state) && observed(history,'isolation','reference-probe'),
      'METRO and FACILITY prefixes stayed separate. The northbound reference transaction also passes after the repair.',
      'Repeat the reciprocal VRF isolation and reference service checks after the final change.'),
  ],
  resources:[
    {label:'Cisco NCS 5500 IOS XR MPLS LDP per-interface configuration',url:'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5500/mpls/26xx/configuration/guide/b-mpls-cg-ncs5500-26xx/implementing-mpls-ldp.html'},
    {label:'Cisco IOS XR LDP discovery and neighbor verification commands',url:'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5500/mpls/b-mpls-cr-ncs5500/b-ncs5500-mpls-cli-reference_chapter_01.html'},
    {label:'Cisco NCS 5500 IOS XR MPLS Layer 3 VPN label and forwarding verification',url:'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5500/vpn/711x/configuration/guide/b-l3vpn-cg-ncs5500-711x/implementing-mpls-layer-3-VPNs.html'},
  ],
});
