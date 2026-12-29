import { check, control, diagnostic, lab, link, node, option as o, patchCable, upIf } from './define.js';

const bundleSettings = ['secondLead','memberProfile','westLacp','eastLacp','portChannelIp'];
const correctPatch = state => state.secondLead==='member';
const lacpNegotiates = state => state.westLacp==='active' || state.eastLacp==='active';
const routedMembers = state => state.memberProfile==='routed' && lacpNegotiates(state);
const firstBundled = state => routedMembers(state) && state.firstMember==='up';
const secondBundled = state => routedMembers(state) && correctPatch(state);
const approvedBundle = state => routedMembers(state) && correctPatch(state) && state.portChannelIp==='approved';
const applicationReachable = state => state.portChannelIp==='approved' && (firstBundled(state) || secondBundled(state));

function changePoints(history) {
  return {
    configuration: history.findLastIndex(event => bundleSettings.includes(event.controlId)),
    outage: history.findLastIndex(event => event.controlId==='firstMember' && event.value==='down'),
    restore: history.findLastIndex(event => event.controlId==='firstMember' && event.value==='up'),
  };
}

function sawWorkingPhase(history, start, end, firstMember) {
  const observations = history.slice(start + 1,end);
  return ['bundle-summary','application-probe'].every(id => observations.some(event =>
    event.diagnosticId===id && event.state.firstMember===firstMember && approvedBundle(event.state)));
}

export const ccnaRoutedEtherChannelLab = lab({
  id:'ccna-routed-etherchannel',area:'Campus switching',
  title:'Turn up a routed LACP EtherChannel',
  summary:'Move a fiber lead to its assigned uplink, configure a routed port channel, and prove an application survives the loss of one member.',
  ticket:'A campus expansion needs a two-link routed connection between WEST-SW and EAST-SW. The second fiber has carrier on a spare port. Move it to the intended member, configure Port-channel10 as the IPv4 transit, and prove the new inventory service stays reachable when the first member goes down. Restore the link before closing the ticket.',
  level:'Associate',kind:'Change',minutes:12,
  constraints:[
    'Both Catalyst 9300 switches have 10-Gigabit uplinks. Cable Te1/1/1 to Te1/1/1 and Te1/1/2 to Te1/1/2. The first cable is already correct. EAST-SW Te1/1/3 is an unused staging port.',
    'EAST-SW already has its two member ports and routed Port-channel10 configured. Set both WEST-SW members to routed ports without individual addresses. Apply 192.0.2.1/30 to WEST-SW Port-channel10. The peer is 192.0.2.2/30.',
    'Use LACP. At least one side must initiate negotiation. The channel permits operation with one member. The routes to the inventory service and back to the client already point through this transit.',
    'Inspect the bundle and request the application with both links up, with the first link down, and after restoring it.',
  ],
  nodes:[
    node('client','WEST-CLIENT','Test client for the new inventory service'),
    node('west','WEST-SW','Catalyst 9300 · routed uplink under change','c9300-24t'),
    node('east','EAST-SW','Catalyst 9300 · prepared peer and fiber panel','c9300-24t'),
    node('app','INVENTORY','HTTPS inventory service on the east subnet'),
  ],
  links:[
    link('client','west','West user subnet'),
    link('west','east','Te1/1/1 ↔ Te1/1/1 · first member',upIf(firstBundled)),
    {...link('west','east','Te1/1/2 ↔ Te1/1/3 · carrier on spare port',()=> 'degraded'),connected:state=>state.secondLead==='spare'},
    {...link('west','east','Te1/1/2 ↔ Te1/1/2 · second member',upIf(secondBundled)),connected:correctPatch},
    link('east','app','East services subnet'),
  ],
  controls:[
    patchCable('secondLead','east','WEST-SW Te1/1/2 fiber lead at EAST-SW','spare','fiber',
      o('spare','EAST-SW Te1/1/3 · staging port'),o('member','EAST-SW Te1/1/2 · assigned member')),
    control('memberProfile','west','WEST-SW member port configuration','trunk',
      o('trunk','Layer 2 trunk profile'),o('routed','Routed ports · no switchport, no IP address, channel-group 10')),
    control('westLacp','west','WEST-SW LACP mode','passive',o('passive','Passive · waits for a peer'),o('active','Active · starts negotiation')),
    control('eastLacp','east','EAST-SW LACP mode','passive',o('passive','Passive · waits for a peer'),o('active','Active · starts negotiation')),
    control('portChannelIp','west','WEST-SW Port-channel10 IPv4 address','none',
      o('none','No address'),o('approved','192.0.2.1/30 · transit subnet'),o('other','192.0.2.9/30 · different subnet')),
    control('firstMember','west','WEST-SW Te1/1/1 failure simulation','up',
      o('up','Restore first member'),o('down','Simulate first member down')),
  ],
  diagnostics:[
    diagnostic('fiber-trace','east','Trace the far end of WEST-SW Te1/1/2',state=>{
      if (state.secondLead===null) return 'The second lead is unplugged. EAST-SW Te1/1/2 has no carrier.';
      return correctPatch(state)
        ? 'The second lead has carrier on EAST-SW Te1/1/2, the assigned Port-channel10 member.'
        : 'The second lead has carrier on EAST-SW Te1/1/3. The prepared Port-channel10 member at Te1/1/2 has no carrier.';
    }),
    diagnostic('bundle-summary','west','Inspect Port-channel10, its members, and IPv4 addressing',state=>{
      if (state.memberProfile!=='routed') return 'Port-channel10 is routed. The WEST-SW ports retain their old switchport trunk profile and cannot join it.';
      if (!lacpNegotiates(state)) return 'Both ends use LACP passive. The links can have carrier, but neither switch starts LACP and Port-channel10 has no bundled members.';
      const first = firstBundled(state) ? 'P' : 'D';
      const second = secondBundled(state) ? 'P' : state.secondLead===null ? 'D' : 's';
      const channel = firstBundled(state) || secondBundled(state) ? 'RU' : 'RD';
      const address = {none:'unassigned',approved:'192.0.2.1/30',other:'192.0.2.9/30'}[state.portChannelIp];
      return `show etherchannel summary\n10  Po10(${channel})  LACP  Te1/1/1(${first})  Te1/1/2(${second})\nR: Layer 3 · U: in use · P: bundled · D: down · s: suspended\nPort-channel10: ${address}. Both physical member ports are unnumbered.`;
    }),
    diagnostic('application-probe','client','Request the inventory application',state=>{
      if (!firstBundled(state) && !secondBundled(state)) return 'The HTTPS request times out. No member can forward through Port-channel10.';
      if (!applicationReachable(state)) return 'Port-channel10 is in use, but the switches cannot reach each other using the approved transit addresses. The HTTPS request times out.';
      if (!firstBundled(state)) return 'The inventory page returns HTTP 200 while Te1/1/1 is down. Te1/1/2 is the only bundled member and its forwarding counters increase.';
      if (!secondBundled(state)) return 'The inventory page returns HTTP 200 on Te1/1/1 alone. Loss of that port would interrupt this path.';
      return 'The inventory page returns HTTP 200 over routed Port-channel10. Two members are available.';
    }),
  ],
  checks:[
    check('provisioned','Verify the routed port channel configuration',approvedBundle,
      'Both fibers reach their intended ports. LACP can negotiate, the member ports are routed and unnumbered, and Port-channel10 has the approved transit IP.',
      'Correct the second patch, configure routed members, start LACP on at least one side, and set the approved Port-channel10 IP.'),
    check('baseline','Verify the bundle and application with two members',(state,history)=>{
      const {configuration,outage} = changePoints(history);
      return approvedBundle(state) && sawWorkingPhase(history,configuration,outage>configuration ? outage : undefined,'up');
    },'Recorded the two bundled members and a successful application request before the fault.',
    'After fixing the bundle, inspect WEST-SW and request the application with both members up.'),
    check('survived','Verify service on the second member during loss of the first',(state,history)=>{
      const {configuration,outage,restore} = changePoints(history);
      return approvedBundle(state) && outage>configuration && sawWorkingPhase(history,outage,restore>outage ? restore : undefined,'down');
    },'Port-channel10 stayed in use on Te1/1/2 while Te1/1/1 was down, and the application returned HTTP 200.',
    'Simulate loss of Te1/1/1, inspect the bundle, and request the inventory page while the first member is down.'),
    check('restored','Verify restoration to two bundled members',(state,history)=>{
      const {configuration,outage,restore} = changePoints(history);
      return approvedBundle(state) && state.firstMember==='up' && outage>configuration && restore>outage &&
        sawWorkingPhase(history,outage,restore,'down') && sawWorkingPhase(history,restore,undefined,'up');
    },'After the failover test, both members returned to Port-channel10 and a fresh application request succeeded.',
    'After validating failover, restore Te1/1/1 and repeat the bundle and application checks.'),
  ],
  resources:[
    {label:'Cisco IOS XE EtherChannel configuration and verification',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/lyr2/b_1718_lyr2_9300_cg/configuring_etherchannels.html'},
    {label:'Catalyst 9300 uplink module interfaces',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/hardware/install/b_c9300_hig/Installing-a-network-module.html'},
  ],
});
