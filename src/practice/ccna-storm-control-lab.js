import { check, control, diagnostic, lab, link, node, option as o } from './define.js';

const windows = {
  normal: {broadcast:60,multicast:18},
  burst: {broadcast:3200,multicast:18},
  settling: {broadcast:70,multicast:18},
  recovered: {broadcast:25,multicast:18},
};
const thresholds = {
  early: {rise:50,fall:20},
  one: {rise:100,fall:100},
  band: {rise:100,fall:40},
  high: {rise:4000,fall:2000},
};

function currentPolicyEvents(history) {
  const lastEdit = history.findLastIndex(event => event.controlId && event.controlId!=='window');
  return history.slice(lastEdit+1);
}

function filterState(state,history) {
  if (state.trafficClass==='off') return {blocking:false,trap:false};

  const {rise,fall} = thresholds[state.threshold];
  const changes = currentPolicyEvents(history).filter(event => event.controlId==='window');
  const samples = [changes[0]?.before ?? state.window,...changes.map(event => event.value)];
  let blocking = false;
  let trap = false;

  for (const sample of samples) {
    const rate = windows[sample][state.trafficClass];
    const suppress = rate>=(blocking ? fall : rise);
    if (suppress && !blocking && state.action==='trap') trap = true;
    blocking = suppress;
  }

  return {blocking,trap};
}

function observed(state,history,id) {
  return currentPolicyEvents(history).some(event => event.diagnosticId===id && event.state.window===state.window);
}

function replayObserved(history) {
  const events = currentPolicyEvents(history);
  const order = [ ['normal',false], ['burst',true], ['settling',true], ['recovered',false] ];
  let next = 0;
  for (const [index,event] of events.entries()) {
    if (event.diagnosticId!=='filter') continue;
    const [window,blocking] = order[next];
    if (event.state.window===window && filterState(event.state,events.slice(0,index)).blocking===blocking) next++;
    if (next===order.length) return true;
  }
  return false;
}

const approvedPolicy = state => state.trafficClass==='broadcast' && state.threshold==='band' && state.action==='trap';

export const ccnaStormControlLab = lab({
  id:'ccna-storm-control',area:'Campus switching',level:'Associate',kind:'Change',minutes:10,
  title:'Contain a broadcast storm on one access port',
  summary:'Read a traffic capture, tune separate rising and falling storm-control thresholds, and show that ordinary traffic stays online.',
  ticket:'A lab cart on Gi1/0/15 is intermittently flooding the shared access VLAN. Use the saved traffic capture and the approved replay to contain the burst. Keep normal cart traffic working, leave other access ports alone, and report the suppression event to the operations collector.',
  constraints:[
    'Change storm control only on ACCESS-SW Gi1/0/15. The replay uses measured one-second receive windows and generates no real traffic.',
    'Pass the 60 pps normal window. Suppress the burst, keep suppression while the burst settles at 70 pps, and resume normal forwarding in the 25 pps recovery window.',
    'Generate an SNMP notification while keeping the interface up. Use the cart’s established unicast HTTPS session and the staff port’s ordinary broadcast probe to confirm the scope.',
  ],
  nodes:[
    node('cart','LAB-CART','Approved source replay on Gi1/0/15'),
    node('switch','ACCESS-SW','Catalyst 9300 access switch','c9300-24t'),
    node('staff','STAFF-PC','Ordinary access traffic on Gi1/0/16'),
    node('ops','OPS-MON','SNMP notification collector'),
    node('app','INVENTORY','Established HTTPS session from the lab cart'),
  ],
  links:[
    link('cart','switch','Gi1/0/15 · affected ingress'),
    link('staff','switch','Gi1/0/16 · separate ingress'),
    link('switch','ops','Management link for notifications'),
    link('switch','app','Campus application path'),
  ],
  controls:[
    control('trafficClass','switch','Gi1/0/15 storm-control traffic class','off',
      o('off','Disabled'),o('multicast','Multicast'),o('broadcast','Broadcast')),
    control('threshold','switch','Gi1/0/15 rising and falling rates','one',
      o('early','50 pps rising · 20 pps falling'),o('one','100 pps rising · omit falling'),
      o('band','100 pps rising · 40 pps falling'),o('high','4,000 pps rising · 2,000 pps falling')),
    control('action','switch','Gi1/0/15 storm-control action','filter',
      o('filter','Filter only'),o('trap','Filter and send an SNMP trap')),
    control('window','cart','Captured traffic replay window','normal',
      o('normal','Normal baseline'),o('burst','Peak burst'),o('settling','Settling burst'),o('recovered','Quiet recovery')),
  ],
  diagnostics:[
    diagnostic('capture','cart','Read saved ingress traffic samples',()=>
      'Gi1/0/15 receive rates:\nNormal: 60 broadcast pps. Peak: 3,200 broadcast pps. Settling: 70 broadcast pps. Recovery: 25 broadcast pps.\nMulticast was steady at 18 pps. The established unicast HTTPS flow was present in each window.'),
    diagnostic('filter','switch','Read Gi1/0/15 storm-control state and thresholds',(state,history)=>{
      if (state.trafficClass==='off') return 'Gi1/0/15 storm control is disabled. The switch is forwarding the captured traffic.';

      const {rise,fall} = thresholds[state.threshold];
      const {blocking} = filterState(state,history);
      const rate = windows[state.window][state.trafficClass];
      const falling = state.threshold==='one' ? ' (inherits rising)' : '';
      return `Gi1/0/15 ${state.trafficClass}: ${blocking ? 'Blocking' : 'Forwarding'}. Current receive rate: ${rate} pps. Rising: ${rise} pps. Falling: ${fall} pps${falling}. Interface stays up.`;
    }),
    diagnostic('notification','ops','Check the storm notification collector',(state,history)=>
      filterState(state,history).trap ? 'The collector received a storm-control trap for Gi1/0/15 in this replay.'
        : 'The collector has no storm-control trap for Gi1/0/15 in this replay.'),
    diagnostic('scope-probe','staff','Check cart HTTPS and staff-port ordinary broadcast forwarding',(state,history)=>{
      const suppressed = state.trafficClass==='broadcast' && filterState(state,history).blocking;
      return `The lab cart receives HTTP 200 over its established unicast session. The staff broadcast probe entering Gi1/0/16 is forwarded. Gi1/0/15 broadcast suppression: ${suppressed ? 'active' : 'inactive'}.`;
    }),
  ],
  checks:[
    check('containment','Verify the scoped broadcast and notification policy',(state,history)=>
      approvedPolicy(state) && observed(state,history,'filter'),
    'Gi1/0/15 has broadcast storm control at 100 pps rising and 40 pps falling, with SNMP notification.',
    'Use the broadcast class, select thresholds that meet all four traffic windows, enable traps, and inspect the current port.'),
    check('scope','Verify the burst notification and ordinary traffic during suppression', (state,history)=>{
      const events = currentPolicyEvents(history);
      const burstIndex = events.findLastIndex(event => event.controlId==='window' && event.value==='burst');
      if (!approvedPolicy(state) || burstIndex<0) return false;

      const duringBurst = events.slice(burstIndex+1);
      return ['notification','scope-probe'].every(id => duringBurst.some(event =>
        event.diagnosticId===id && event.state.window==='burst'));
    },'The collector recorded the event. Cart unicast and broadcast on the separate staff ingress continued to pass.',
    'Replay the peak burst. Check the collector and the scoped traffic probe while the burst is active.'),
    check('recovery','Verify the full filter replay and recovery',(state,history)=>
      approvedPolicy(state) && state.window==='recovered' && replayObserved(history),
    'The normal window forwarded, the peak and settling windows were suppressed, and forwarding resumed in the recovery window.',
    'With the final policy in place, inspect the filter at the normal, peak, settling, and recovery windows in order.'),
  ],
  resources:[
    {label:'Catalyst 9300 IOS XE port-based traffic control',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/sec/b_1718_sec_9300_cg/configuring_port_based_traffic_control.html'},
    {label:'Catalyst 9300 IOS XE storm-control command and display reference',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/command_reference/b_1718_9300_cr/security_commands.html'},
  ],
});
