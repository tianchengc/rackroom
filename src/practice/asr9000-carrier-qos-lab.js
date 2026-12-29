import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const handoff = 'TenGigE0/0/0/4';
const pilot = { id:'pilotPolicy', port:handoff+'.120', vlan:120, initial:'ACCESS100-FLAT' };
const sibling = { id:'siblingPolicy', port:handoff+'.130', vlan:130, initial:'ACCESS250-FLAT' };
const circuits = [pilot,sibling];
const approvedPolicy = 'ACCESS100-HQOS';
const childPolicy = 'ACCESS-VOICE-BACKUP';
const voiceClass = 'VOICE-EF';
const rates = { 'ACCESS100-FLAT':100, [approvedPolicy]:100, 'ACCESS250-FLAT':250 };
const limits = { pilot:100, sibling:250 };
const offered = { voice:6, backup:140, sibling:180 };
const replayActive = state=>state.workload==='mixed';

function pilotSample(state) {
  const configuredRate = rates[state.pilotPolicy] ?? Infinity;
  const priority = state.pilotPolicy===approvedPolicy;
  const tailDrops = configuredRate>limits.pilot;
  const forwarded = Math.min(offered.voice+offered.backup,configuredRate,limits.pilot);
  // The same scripted 30-second window drives both the PE counters and receiver report.
  const totalVoiceFrames = 90000;
  const voiceDrops = priority ? 0 : tailDrops ? 7200 : 3600;
  return {
    totalVoiceFrames,voiceDrops,tailDrops,priority,
    p95:priority ? 8 : tailDrops ? 74 : 68,
    backup:Math.floor(forwarded-offered.voice*(1-voiceDrops/totalVoiceFrames)),
  };
}

const siblingRate = state=>Math.min(offered.sibling,rates[state.siblingPolicy] ?? Infinity,limits.sibling);
const pilotPassed = sample=>sample.voiceDrops===0 && sample.p95<=20 && sample.backup>=90;
const scoped = state=>state.pilotPolicy===approvedPolicy && state.siblingPolicy===sibling.initial;

function policyOutput(name) {
  if (name===voiceClass) return ['class-map match-any '+voiceClass,' match dscp ipv4 ef',' end-class-map'].join('\n');
  if (name===childPolicy) return [
    'policy-map '+childPolicy,' class '+voiceClass,'  priority level 1','  police rate 10 mbps',
    '   conform-action transmit','   exceed-action drop','  !',
    ' !',' class class-default','  bandwidth remaining ratio 1',' !',' end-policy-map',
  ].join('\n');
  return [
    'policy-map '+name,' class class-default','  shape average '+rates[name]+' mbps',
    ...(name===approvedPolicy ? ['  service-policy '+childPolicy] : []),' !',' end-policy-map',
  ].join('\n');
}

function attachment(circuit,state) {
  return [
    'interface '+circuit.port,' encapsulation dot1q '+circuit.vlan,
    ...(state[circuit.id] ? [' service-policy output '+state[circuit.id]] : []),
    '!',
  ].join('\n');
}

function programmed(circuit,state) {
  const name = state[circuit.id];
  if (!name) return circuit.port+' output: no service policy installed.';
  return [
    'Interface: '+circuit.port+' output',
    'Level: 0  Policy: '+name+'  Class: class-default',
    ' Shape programmed: '+rates[name]*1000+' kbps',
    ...(name===approvedPolicy ? [
      'Level: 1  Policy: '+childPolicy+'  Class: '+voiceClass,
      ' Priority level: 1  Policer configured: 10000 kbps',
      'Level: 1  Policy: '+childPolicy+'  Class: class-default',
      ' Bandwidth remaining ratio: 1',
    ] : [' All traffic uses the same shaped class.']),
  ].join('\n');
}

function pilotCounters(state) {
  const heading = pilot.port+' output · '+(state.pilotPolicy ?? 'no service policy');
  if (!replayActive(state)) return heading+'\nNo loaded queue-counter window. Start the mixed replay.';
  const {totalVoiceFrames,tailDrops,priority} = pilotSample(state);
  if (priority) return heading+'\n'+voiceClass+': '+totalVoiceFrames+' matched frames, 0 policer drops.\nclass-default: backup frames queued; drops under sustained offered load.';
  if (tailDrops) return heading+'\nNo local policy drops for the target. The downstream 100 Mb/s access policer drops out-of-contract traffic.';
  return heading+'\nclass-default: both RTP and backup matched; drops increment in the shared queue. No separate EF counters.';
}

const operational = Object.fromEntries(circuits.flatMap(circuit=>[
  ['show running-config interface '+circuit.port,'running-'+circuit.vlan],
  ['show qos interface '+circuit.port+' output','qos-'+circuit.vlan],
]).concat([['show policy-map interface '+pilot.port+' output','queue-120']]));
const library = Object.fromEntries([...Object.keys(rates),childPolicy,voiceClass].map(name=>[
  'show running-config '+(name===voiceClass ? 'class-map ' : 'policy-map ')+name, name,
]));
const readings = Object.keys(operational).concat(Object.keys(library));
const normalizePort = command=>command.replace(/((?:tengige|te)) (?=0\/)/,'$1').replace(/\bte(?=0\/)/,'tengige');
const readCommand = (command, map)=>Object.keys(map).find(key=>key.toLowerCase()===command);

function openQosConsole(hostname,api) {
  let configuring = false;
  let selected = null;
  const candidate = new Map();
  const effective = circuit=>candidate.has(circuit.id) ? candidate.get(circuit.id) : api.state()[circuit.id];
  const pending = ()=>circuits.filter(circuit=>effective(circuit)!==api.state()[circuit.id]);

  function interpret(raw) {
    const command = normalizePort(raw);
    if (command==='?' || command==='help') {
      if (!configuring) return ['configure',...readings].join('\n');
      const actions = selected ? [
        'no service-policy output <current-policy>','service-policy output <policy-map>',
      ] : circuits.map(circuit=>'interface '+circuit.port);
      return [...actions,'show configuration changes diff','commit','abort','end','exit',
        ...readings.map(reading=>'do '+reading)].join('\n');
    }
    const read = !configuring ? command : command.startsWith('do ') ? command.slice(3) : '';
    const observed = readCommand(read,operational);
    if (observed) return api.inspect(operational[observed]);
    const policy = readCommand(read,library);
    if (policy) return policyOutput(library[policy]);
    if (!configuring && ['configure','configure terminal','conf t'].includes(command)) {
      configuring = true;
      return 'Configuration session open. Changes take effect at commit.';
    }
    if (!configuring) return '% Command unavailable in EXEC mode. Type ? for help.';
    if (command==='show configuration changes diff') {
      const changes = pending().map(circuit=>[
        'interface '+circuit.port,
        ...(api.state()[circuit.id] ? ['- service-policy output '+api.state()[circuit.id]] : []),
        ...(effective(circuit) ? ['+ service-policy output '+effective(circuit)] : []),
      ].join('\n'));
      return changes.join('\n') || 'No uncommitted change.';
    }
    if (command==='commit') {
      const changes = pending();
      if (!changes.length) return '% No uncommitted change.';
      for (const circuit of changes) api.apply(circuit.id,effective(circuit));
      candidate.clear();
      return 'Commit complete.';
    }
    if (command==='abort') {
      candidate.clear();
      configuring = false;
      selected = null;
      return 'Exited configuration. Uncommitted edits discarded.';
    }
    if (command==='end' || (command==='exit' && !selected)) {
      if (pending().length) return '% Review and commit or abort the candidate before leaving configuration.';
      configuring = false;
      selected = null;
      return '';
    }
    if (command==='exit') {
      selected = null;
      return '';
    }
    const circuit = circuits.find(circuit=>['interface ','int '].some(prefix=>command===prefix+circuit.port.toLowerCase()));
    if (circuit) {
      selected = circuit;
      return '';
    }
    const policyEdit = /^(no )?service-policy output ([a-z0-9-]+)$/.exec(command);
    if (selected && policyEdit) {
      const [,remove,target] = policyEdit;
      const policy = target.toUpperCase();
      if (!Object.hasOwn(rates,policy)) return '% No attachable service policy with that name in the lab.';
      const existing = effective(selected);
      if (remove && existing!==policy) return '% That service policy is not attached in the candidate.';
      if (!remove && existing && existing!==policy) return '% Remove the current output policy in the candidate before attaching another.';
      candidate.set(selected.id,remove ? null : policy);
      return '';
    }
    if (selected && /^(?:no )?service-policy input\b/.test(command)) {
      return '% Apply these prequalified shapers in the output direction.';
    }
    return '% Command outside the context or scope of this lab. Type ? for help.';
  }

  return {
    prompt:()=> 'RP/0/RSP0/CPU0:'+hostname+(selected ? '(config-subif)' : configuring ? '(config)' : '')+'#',
    interpret,
  };
}

const baseline = state=> replayActive(state) && state.pilotPolicy===pilot.initial && state.siblingPolicy===sibling.initial;
const observedAfter = (history,index,predicate,...ids)=>ids.every(id=>
  history.slice(index+1).some(event=>event.diagnosticId===id && predicate(event.state)));
const lastAttachment = history=>history.findLastIndex(event=>circuits.some(circuit=>event.controlId===circuit.id));
const startOfLatestLoad = history=>history.findLastIndex(event=>event.controlId==='workload' && event.value==='mixed');

export const asr9000CarrierQosLab = lab({
  id:'asr9000-carrier-egress-qos',area:'Carrier Ethernet operations',level:'Professional',kind:'Change',minutes:15,
  title:'Protect customer voice during a carrier Ethernet backup burst',
  summary:'Compare the flat and hierarchical egress policies on an ASR 9904, then retest voice, backup and the neighboring circuit under the same load.',
  ticket:'Calls on customer circuit 120 break up during a nightly backup. The routed carrier handoff and optics are up. Check the current scheduler and capture a loaded baseline, then use the approved policy library to protect voice on circuit 120 without changing circuit 130.',
  constraints:[
    'CARRIER-PE uses IOS XR 7.11 and the A9K-24X10GE-1G-SE line card in 10 GbE mode. These are routed VLAN subinterfaces. The approved change applies to traffic leaving CARRIER-PE for the customer on TenGigE0/0/0/4.120.',
    'Circuit 120 has a downstream 100 Mb/s access policer. Keep a 100 Mb/s parent shaper and use the prequalified child policy’s prioritized and rate-limited EF voice class. The backup uses the default class. Keep circuit 130 at its existing 250 Mb/s service.',
    'The mixed replay sends 6 Mb/s of EF-marked RTP and 140 Mb/s of backup toward circuit 120, alongside 180 Mb/s of traffic toward circuit 130. Pass with no RTP losses, p95 at or below 20 ms, backup at or above 90 Mb/s, and the sibling replay delivering all 180 Mb/s. Return the replay to idle when done.',
  ],
  nodes:[
    node('replay','TRAFFIC GENERATOR','Sends the same voice, backup and sibling load before and after the change'),
    node('core','PROVIDER CORE','Routes the offered traffic to the customer-facing edge'),
    node('pe','CARRIER-PE','ASR 9904 · 10 GbE service-edge line card and IOS XR console','asr-9904'),
    node('pilot','CUSTOMER 120','Measures RTP and backup behind a 100 Mb/s access policer'),
    node('sibling','CUSTOMER 130','Measures independent service behind the same 10 GbE physical handoff'),
  ],
  links:[
    link('replay','core','Concurrent 30-second synthetic service replay'),
    link('core','pe','Provider-routed traffic ingress'),
    link('pe','pilot','VLAN 120 · 100 Mb/s contracted egress',healthyIf(state=>!replayActive(state) || pilotPassed(pilotSample(state)))),
    link('pe','sibling','VLAN 130 · independent 250 Mb/s service',healthyIf(state=>!replayActive(state) || siblingRate(state)===offered.sibling)),
  ],
  consoles:{pe:{label:'IOS XR',hint:'show qos interface '+pilot.port+' output',stackPrompt:true,openSession:openQosConsole}},
  controls:[
    ...circuits.map(circuit=>({
      ...control(circuit.id,'pe',circuit.port+' egress policy',circuit.initial,
        ...Object.keys(rates).map(name=>option(name,name)),option(null,'No service policy')),
      consoleOnly:true,
    })),
    control('workload','replay','Synthetic replay','idle',option('idle','Idle · baseline connectivity only'),
      option('mixed','Mixed · RTP, backup and sibling traffic')),
  ],
  diagnostics:[
    diagnostic('policy-library','pe','Read the prequalified policy definitions',()=>[
      ...Object.keys(rates).map(policyOutput),policyOutput(childPolicy),policyOutput(voiceClass),
    ].join('\n!\n')),
    ...circuits.flatMap(circuit=>[
      diagnostic('running-'+circuit.vlan,'pe','Read VLAN '+circuit.vlan+' running attachment',state=>attachment(circuit,state)),
      diagnostic('qos-'+circuit.vlan,'pe','Read VLAN '+circuit.vlan+' programmed egress policy',state=>programmed(circuit,state)),
    ]),
    diagnostic('queue-120','pe','Read VLAN 120 queue counters during replay',pilotCounters),
    diagnostic('traffic-pilot','pilot','Measure voice and backup together',state=>{
      if (!replayActive(state)) return 'Idle connectivity succeeds. Start the mixed replay to measure voice and backup together.';
      const {totalVoiceFrames,voiceDrops,p95,backup,tailDrops} = pilotSample(state);
      return `30-second replay: RTP p95 ${p95} ms; ${voiceDrops} of ${totalVoiceFrames} RTP frames lost; delivered backup ${backup} Mb/s.`+
        (tailDrops ? '\nThe downstream access policer drops traffic above the 100 Mb/s contract.' : '');
    }),
    diagnostic('traffic-sibling','sibling','Measure independent circuit 130 during the same replay',state=>{
      if (!replayActive(state)) return 'Circuit 130 is reachable. Run the mixed replay for a throughput comparison.';
      return `Circuit 130 delivered ${siblingRate(state)} of 180 offered Mb/s while circuit 120 carried voice and backup.`;
    }),
  ],
  checks:[
    check('capture-baseline','Capture the flat queue and voice loss under load',(_state,history)=>
      observedAfter(history,-1,baseline,'qos-120','queue-120','traffic-pilot'),
      'The loaded baseline showed one shaped queue, rising queue drops and lost voice frames.',
      'With the original attachments in place, start the mixed replay and inspect the target programming, queue counters and receiver measurements. Restore the original policies to repeat the baseline if needed.'),
    check('programming','Verify both egress policy attachments and compiled classes',(state,history)=>
      scoped(state) && observedAfter(history,lastAttachment(history),scoped,'running-120','qos-120','qos-130'),
      'The target has a 100 Mb/s parent and a bounded priority child. The neighboring circuit retained its 250 Mb/s policy.',
      'Apply the approved hierarchical policy to VLAN 120 output only. Refresh its running attachment and the programmed policy on both VLANs.'),
    check('loaded-target','Meet the voice and backup targets during mixed traffic',(state,history)=>
      scoped(state) && observedAfter(history,Math.max(lastAttachment(history),startOfLatestLoad(history)),
        sample=>scoped(sample) && replayActive(sample) && pilotPassed(pilotSample(sample)),'queue-120','traffic-pilot'),
      'The EF queue forwarded all voice frames within the latency target, while default-class backup sustained at least 90 Mb/s.',
      'With the scoped policy committed, collect fresh queue and receiver evidence during the mixed replay.'),
    check('sibling-service','Verify the sibling circuit under load and leave the replay idle',(state,history)=>
      scoped(state) && !replayActive(state) && observedAfter(history,Math.max(lastAttachment(history),startOfLatestLoad(history)),
        sample=>scoped(sample) && replayActive(sample) && siblingRate(sample)===offered.sibling,'traffic-sibling'),
      'Circuit 130 delivered all 180 Mb/s during the same load, and the replay is now idle.',
      'Measure circuit 130 with the mixed replay active after the scoped change, then return the replay to idle.'),
  ],
  resources:[
    {label:'Cisco IOS XR 7.11 hierarchical policies and subinterface attachment',url:'https://www.cisco.com/c/en/us/td/docs/routers/asr9000/software/711x/qos/configuration/guide/b-qos-cg-asr9k-711x/config-hierarchical-mod-qos.html'},
    {label:'Cisco IOS XR 7.11 egress priority queues and shaping',url:'https://www.cisco.com/c/en/us/td/docs/routers/asr9000/software/711x/qos/configuration/guide/b-qos-cg-asr9k-711x/config-mod-qos-congestion-management.html'},
    {label:'Cisco IOS XR ASR 9000 QoS operational command reference',url:'https://www.cisco.com/c/en/us/td/docs/routers/asr9000/software/qos/command/reference/b-qos-cr-asr9k/Congestion_Management_Commands.html'},
    {label:'Cisco ASR 9000 service-edge line-card specifications and compatibility',url:'https://www.cisco.com/c/en/us/products/collateral/routers/asr-9000-series-aggregation-services-routers/datasheet-c78-738704.html'},
  ],
});
