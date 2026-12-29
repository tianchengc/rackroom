import { check, control, diagnostic, healthyIf, lab, link, node, option, upIf } from './define.js';

const guide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9500/software/release/26-x/configuration_guide/ip_mcast_rtng/b_26x_ip_mcast_rtng_9500_cg/configuring_basic_ip___multicast_routing.html';
const source = '10.44.8.20';
const group = '232.44.8.20';
const multicastPeer = '10.0.12.1';
const unicastPeer = '10.0.13.1';
const multicastPort = 'TwentyFiveGigE1/0/1';
const unicastPort = 'TwentyFiveGigE1/0/2';
const mroute = 'ip mroute '+source+' 255.255.255.255 ';
const fixed = state=>state.multicastNextHop===multicastPeer;
const reads = {
  ['show ip route '+source]:'unicast',
  ['show ip rpf '+source]:'rpf',
  ['show ip mroute '+group]:'tree',
  'show ip pim neighbor':'neighbors',
  'show ip igmp groups detail':'membership',
};

function execute(line,mode,api) {
  if ((mode==='user' || mode==='privileged') && Object.hasOwn(reads,line)) return api.inspect(reads[line]);
  if (mode==='config') {
    if (line.startsWith(mroute)) {
      const nextHop = line.slice(mroute.length);
      if ([multicastPeer,unicastPeer].includes(nextHop)) return api.apply('multicastNextHop',nextHop).text;
    }
    if (line==='no '+mroute+multicastPeer || line==='no '+mroute+unicastPeer) {
      if (line!=='no '+mroute+api.state().multicastNextHop) return '% No matching static multicast route.';
      return api.apply('multicastNextHop','unicast').text;
    }
  }
  return '% Only the approved source host’s multicast route is in scope. Type ? for help.';
}

function observed(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

export const multicastRpfRecoveryLab = lab({
  id:'multicast-rpf-recovery',area:'Multicast video and campus delivery',level:'Professional',kind:'Incident',minutes:13,
  title:'Restore multicast when the best unicast path points elsewhere',
  summary:'Trace reverse-path forwarding at the last-hop switch, direct a single source’s multicast path to the PIM transit, and keep unicast forwarding intact.',
  ticket:'A training video stops at the building edge after a campus routing change. The receiver still asks for the right source and group, and unicast probes to the source pass. Find the path that the multicast join uses and restore the authorized stream without changing the campus unicast routes.',
  constraints:[
    'The source '+source+' sends to SSM group '+group+'. The receiver’s IGMPv3 subscription on Vlan140 is already correct. The only upstream PIM neighbor toward the source is '+multicastPeer+' on '+multicastPort+'.',
    'The new best unicast route for the source network uses '+unicastPeer+' on '+unicastPort+'. That transit carries unicast only. Policy allows a host-specific static multicast route for '+source+' through the existing PIM transit. Control and forwarding for all other sources stay in place.',
    'Read the source, receiver, unicast route, RPF result, and PIM neighbor before editing. Then verify the incoming and outgoing multicast interfaces and test both the live stream and a fresh unicast request.',
  ],
  nodes:[
    node('source','VIDEO SOURCE','Multicast encoder sends the approved test stream'),
    node('pim','MULTICAST TRANSIT','Existing PIM neighbor '+multicastPeer+' with a path to the source','c9500-48y4c'),
    node('unicast','UNICAST TRANSIT','Preferred unicast next hop '+unicastPeer+' · PIM deliberately disabled'),
    node('edge','BUILDING LAST HOP','Catalyst C9500-48Y4C · routes Vlan140 and selects upstream RPF interface','c9500-48y4c'),
    node('receiver','TRAINING VIDEO RECEIVER','Vlan140 · existing IGMPv3 INCLUDE subscription'),
    node('client','UNICAST TEST CLIENT','Existing application request to the source host'),
  ],
  links:[
    link('source','pim','Existing multicast source path'),
    link('source','unicast','Existing unicast path to the source network'),
    link('pim','edge','PIM adjacency up · selected multicast path',healthyIf(fixed)),
    link('unicast','edge','Preferred unicast uplink · no PIM'),
    link('edge','receiver','Vlan140 · subscribed receiver',upIf(fixed)),
    link('edge','client','Independent unicast check'),
  ],
  consoles:{edge:{
    label:'Cisco IOS XE',hint:'show ip rpf '+source,help:Object.keys(reads).join('\n'),
    configHelp:mroute+'<rpf-address>\nno '+mroute+'<rpf-address>',execute,
  }},
  controls:[{
    ...control('multicastNextHop','edge','Static multicast next hop for '+source,'unicast',
      option('unicast','Use the unicast routing table'),option(multicastPeer,'PIM neighbor '+multicastPeer),option(unicastPeer,'Unicast-only neighbor '+unicastPeer)),
    consoleOnly:true,
  }],
  diagnostics:[
    diagnostic('sending','source','Verify the encoder is sending the expected source and group',()=>
      'The active source test packet counter increments for ('+source+', '+group+') at the encoder. The encoder is attached to the PIM-enabled source network.'),
    diagnostic('membership','edge','Verify IPv4 group membership on the receiver VLAN',()=>
      'IGMP Connected Group Membership\nGroup Address  Interface  Last Reporter\n'+group+'   Vlan140    10.140.0.42\nReceiver report: IGMPv3 INCLUDE '+source),
    diagnostic('unicast','edge','Read the current unicast route to the source',()=>
      'Routing entry for 10.44.8.0/24\n  Known via "ospf 10"\n  * '+unicastPeer+', via '+unicastPort),
    diagnostic('rpf','edge','Read the multicast reverse path to the source',state=>
      'RPF information for '+source+'\n  RPF interface: '+(fixed(state) ? multicastPort : unicastPort)+
      '\n  RPF neighbor: '+(fixed(state) ? multicastPeer : unicastPeer)+
      '\n  RPF type: '+(state.multicastNextHop==='unicast' ? 'unicast (ospf)' : 'static mroute')),
    diagnostic('neighbors','edge','Read the PIM neighbor on the qualified transit',()=>
      'PIM Neighbor Table\nNeighbor Address  Interface\n'+multicastPeer+'        '+multicastPort+'\nNo PIM neighbor on '+unicastPort+'.'),
    diagnostic('tree','edge','Read the multicast incoming interface and outgoing list',state=>
      '('+source+', '+group+'), flags: s\n  Incoming interface: '+(fixed(state) ? multicastPort : unicastPort)+
      ', RPF nbr '+(fixed(state) ? multicastPeer : unicastPeer)+
      '\n  Outgoing interface list:\n    Vlan140, Forward/Sparse\n'+
      (fixed(state) ? 'A fresh observation shows increasing forwarded packets.' : 'No active PIM neighbor on the selected RPF uplink. The receiver entry is present without stream delivery.')),
    diagnostic('video','receiver','Decode a fresh sample on the subscribed receiver',state=>
      fixed(state) ? 'The receiver decodes new frames for ('+source+', '+group+') on Vlan140.' :
        'The receiver retains the correct subscription but receives no new frames during this sample.'),
    diagnostic('http','client','Open a fresh unicast request to the source host',()=>
      'The source status endpoint returns 200 OK via the original unicast transit '+unicastPeer+'.'),
  ],
  checks:[
    check('diagnosis','Distinguish a wrong multicast reverse path from a dead source',(_state,history)=>{
      const firstChange = history.findIndex(event=>event.controlId);
      return observed(history.slice(0,firstChange<0 ? history.length : firstChange),
        'sending','membership','unicast','rpf','neighbors','video','http');
    },'The source sends and the receiver subscribes, but RPF points to a unicast-only transit. The independent unicast request succeeds.',
    'Before changing the switch, read the source and membership, the unicast and RPF results, PIM neighbors, and both endpoint tests.'),
    check('tree','Verify the source-specific incoming interface and receiver VLAN',(state,history)=>
      fixed(state) && observed(history.slice(history.findLastIndex(event=>event.controlId)+1),'rpf','tree'),
    'The exact host static mroute selects the PIM transit. The current tree forwards toward Vlan140.',
    'Configure the authorized host-specific mroute, then refresh RPF and the multicast tree for this group.'),
    check('service','Verify fresh video and preserve the unicast path',(state,history)=>
      fixed(state) && observed(history.slice(history.findLastIndex(event=>event.controlId)+1),'video','unicast','http'),
    'A fresh video sample succeeds and the unicast route and endpoint request still use the original transit.',
    'After the repair, decode a new sample and reread the unicast RIB and application response.'),
  ],
  resources:[
    {label:'Cisco Catalyst 9500 static multicast routes and RPF verification',url:guide},
    {label:'Cisco Catalyst 9500 PIM multicast tree verification',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9500/software/release/26-x/configuration_guide/ip_mcast_rtng/b_26x_ip_mcast_rtng_9500_cg/configuring_pim.html'},
  ],
});
