import { check, control, diagnostic, healthyIf, lab, link, node, option as o } from './define.js';

const settings = ['classification','ecn','pfc'];
const expectedThroughput = 350;
const metadataLimit = 4;
const loaded = state => state.workload==='mixed';
const qualifiedClass = state => state.classification==='approved' && state.pfc==='class3';

function replaySample(state) {
  const metadata = state.classification==='wide' ? 64 : 1.8;
  if (state.classification==='wrong-mark') {
    return {queue:0,ce:0,cnp:0,pause:0,pauseDuty:0,drops:12800,rate:159,metadata:7.2};
  }
  if (state.pfc==='off') {
    const marks = state.ecn==='early' ? {ce:4300,cnp:460} : {ce:0,cnp:0};
    return {queue:3,...marks,pause:0,pauseDuty:0,drops:288,rate:263,metadata};
  }
  if (state.pfc==='early-pause' || state.ecn!=='early') {
    const marks = state.ecn==='off' ? {ce:0,cnp:0} : {ce:72,cnp:9};
    return {queue:3,...marks,pause:920,pauseDuty:41,drops:0,rate:228,metadata};
  }
  return {queue:3,ce:4820,cnp:516,pause:3,pauseDuty:.2,drops:0,rate:372,metadata};
}

function observedFresh(id,history,predicate) {
  const lastConfig = history.findLastIndex(event=>settings.includes(event.controlId));
  return history.slice(lastConfig+1).some(event=>
    event.diagnosticId===id && loaded(event.state) && predicate(replaySample(event.state)));
}

const congestionControlled = sample=>sample.queue===3 && sample.ce>0 && sample.cnp>0 &&
  sample.pause>0 && sample.pauseDuty<=1 && sample.drops===0;
const jobMetTarget = sample=>sample.drops===0 && sample.rate>=expectedThroughput;

export const roceCongestionLab = lab({
  id:'roce-congestion-acceptance',
  area:'Advanced data-center fabrics',
  title:'Validate RoCEv2 congestion controls on a 400GbE leaf',
  summary:'Repair classification, check ECN and Priority Flow Control independently, and prove a shared 400GbE link still serves ordinary traffic.',
  ticket:'A pilot GPU checkpoint transfer runs cleanly at idle but loses data when two workers write to a receiving worker at once. Stage the approved RoCEv2 policies on the isolated Nexus leaf, replay the burst, and show that ECN slows the senders before sustained pause is needed. Verify the checkpoint and its companion metadata service both meet their acceptance targets.',
  level:'Professional',kind:'Change',minutes:12,
  constraints:[
    'The pilot uses native 400GbE ports on a Nexus 9332D-GX2B running NX-OS 10.6. Worker NICs are preconfigured for ECN-capable RoCEv2 and understand priority 3 PFC.',
    'The site design maps RoCEv2 data DSCP 26 to QoS group 3 and congestion notification packets (CNPs) marked DSCP 48 to group 7. Ordinary metadata uses group 0. Keep PFC on priority 3 only.',
    'The isolated replay offers two 205 Gb/s worker streams and 22 Gb/s of background traffic to a shared 400GbE receiving link. It includes both steady congestion and a short microburst.',
    'A passing sample has no RDMA drops, checkpoint throughput of at least 350 Gb/s, metadata p99 at or below 4 ms, and priority 3 paused for at most 1% of the sample. Return the replay to idle after collecting evidence.',
  ],
  nodes:[
    node('workerA','GPU-A','First GPU worker and congestion-response counters'),
    node('workerB','GPU-B','Second GPU worker'),
    node('leaf','PILOT-LEAF','Nexus 9332D-GX2B and native 400GbE ports','n9k-c9332d-gx2b'),
    node('receiver','GPU-TARGET','Checkpoint receiver on the shared 400GbE egress'),
    node('metadata','JOB-METADATA','Best-effort metadata service probe'),
    node('replay','CHECKPOINT REPLAY','Isolated mixed traffic generator'),
  ],
  links:[
    link('workerA','leaf','400GbE · RoCEv2 and CNP return'),
    link('workerB','leaf','400GbE · RoCEv2'),
    link('leaf','receiver','Shared 400GbE receiver egress',healthyIf(state=>!loaded(state) || jobMetTarget(replaySample(state)))),
    link('metadata','leaf','Best-effort traffic sharing the receiver link'),
    link('replay','workerA','Checkpoint start and burst profile'),
  ],
  controls:[
    control('classification','leaf','Ingress classification on pilot ports','wrong-mark',
      o('wrong-mark','Legacy DSCP 24 map leaves DSCP 26 in group 0'),
      o('approved','DSCP 26 → Q3, DSCP 48 → Q7, metadata → Q0'),
      o('wide','Classify RoCEv2 and metadata together into Q3')),
    control('ecn','leaf','ECN marking profile for Q3','off',
      o('off','Disable Q3 ECN marking'),
      o('early','Site-tested early ECN marking on Q3'),
      o('late','Begin marking only at deep queue occupancy')),
    control('pfc','leaf','PFC classes and pause thresholds','off',
      o('off','PFC disabled on the pilot links'),
      o('class3','Priority 3 only · verified 400GbE headroom'),
      o('early-pause','Priority 3 only · premature pause threshold')),
    control('workload','replay','Replay traffic mode','idle',
      o('idle','Idle connectivity checks'),
      o('mixed','Mixed checkpoint transfer and metadata load')),
  ],
  diagnostics:[
    diagnostic('queue-delta','leaf','Read queue, ECN, and PFC counter deltas',state=>{
      if (!loaded(state)) return 'The replay is idle. Queue deltas here do not establish behavior under congestion.';
      const sample = replaySample(state);
      const trafficScope = state.classification==='wide' ? 'Metadata shares Q3 with the checkpoint.' : 'Metadata stays in Q0.';
      return `Checkpoint traffic uses Q${sample.queue}. ${trafficScope}\nECN CE marks: ${sample.ce}. Priority 3 PFC pause frames sent: ${sample.pause}. Paused time: ${sample.pauseDuty}%. RDMA queue drops: ${sample.drops}.`;
    }),
    diagnostic('cnp-response','workerA','Check CNP feedback and sender rate response',state=>{
      if (!loaded(state)) return 'There is no loaded CNP sample. Start the mixed checkpoint replay.';
      const {cnp,pauseDuty} = replaySample(state);
      if (!cnp) return 'The sender received zero CNPs in the test window. There is no observed ECN feedback to reduce the sending rate.';
      return pauseDuty>1
        ? `GPU-A received ${cnp} CNPs, and the link was paused repeatedly. PFC dominated the response.`
        : `GPU-A received ${cnp} CNPs and reduced its sending rate after the receiving worker reported congestion.`;
    }),
    diagnostic('job-result','receiver','Measure checkpoint completion and transfer rate',state=>{
      if (!loaded(state)) return 'An idle connectivity sample cannot validate the checkpoint.';
      const sample = replaySample(state);
      return `Checkpoint throughput: ${sample.rate} Gb/s. RDMA queue drops: ${sample.drops}. ${jobMetTarget(sample) ? 'The checkpoint meets its target.' : 'The checkpoint misses its throughput or loss target.'}`;
    }),
    diagnostic('metadata-probe','metadata','Measure best-effort metadata request latency',state=>{
      if (!loaded(state)) return 'The idle metadata probe is healthy. Measure it again while the egress carries both streams.';
      const sample = replaySample(state);
      return `Metadata p99: ${sample.metadata} ms. ${sample.metadata<=metadataLimit ? 'The service meets its delay target.' : 'The service misses its delay target.'}`;
    }),
  ],
  checks:[
    check('classification','Verify the approved data, CNP, and metadata classes',
      qualifiedClass,'RoCEv2 uses Q3 and the corresponding no-drop priority alone. CNP uses Q7 and metadata remains in Q0.',
      'Match the approved host markings and use the verified 400GbE headroom with PFC scoped to priority 3.'),
    check('congestion','Record ECN feedback and bounded PFC during congestion',(state,history)=>
      state.ecn==='early' && qualifiedClass(state) &&
      observedFresh('queue-delta',history,congestionControlled) &&
      observedFresh('cnp-response',history,congestionControlled),
      'The loaded trace shows CE marks and responsive senders, with brief priority 3 pauses during the burst and no RDMA queue drops.',
      'Set the validated early ECN and PFC profiles. Record both queue counters and sender feedback under the same applied policy.'),
    check('checkpoint','Verify the loaded checkpoint and leave the replay idle',(state,history)=>
      !loaded(state) && observedFresh('job-result',history,jobMetTarget),
      'The checkpoint reached its throughput and loss targets, and the replay is now idle.',
      'Measure the checkpoint with the mixed replay active, then return it to idle.'),
    check('metadata','Verify best-effort metadata continues under load',(state,history)=>
      state.classification==='approved' && observedFresh('metadata-probe',history,sample=>sample.metadata<=metadataLimit),
      'Metadata stayed in its own class and its p99 met the target while the egress carried both workloads.',
      'Keep the metadata flow out of the no-drop class and record its latency during the mixed replay.'),
  ],
  resources:[
    {label:'Cisco AI POD design with Nexus high-capacity leafs, ECN and RoCEv2',url:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/UCS_CVDs/cisco_ai_pod_for_training_design.html'},
    {label:'Cisco Nexus Dashboard RoCEv2 DSCP and queuing profiles',url:'https://www.cisco.com/c/en/us/td/docs/dcn/nd/4x/articles-421/editing-fabric-settings-data-center-vxlan.html'},
    {label:'Cisco NX-OS priority flow control, headroom, and pause verification',url:'https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus9000/106x/configuration/qos/cisco-nexus-9000-series-nx-os-quality-of-service-configuration-guide-106x/m-configuring-priority-flow-control.html'},
  ],
});
