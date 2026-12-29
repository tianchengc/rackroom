import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const guide = 'https://www.cisco.com/c/en/us/td/docs/IIOT/switches/ie35xx/sw-config-guide/26-1-1/ie3500-262x-cg/m-hsr-ie9300.html';
const ringB = 'Gi1/5';
const model = 'ie-3505-8t3s-e';
const ringBUp = state => state.ringLead===ringB;
const ringAUp = state => state.replay!=='failed';
const reads = {
  'show hsr ring 1 detail':'ring',
  'show hsr vdan-table':'interlink',
  'show hsr statistics ingresspacketstatistics':'counters',
};

const fresh = history => history.slice(history.findLastIndex(event=>event.controlId)+1);
const sincePatch = history => history.slice(history.findLastIndex(event=>event.controlId==='ringLead')+1);

function proof(history,phase) {
  return history.some((event,index)=>{
    if (event.diagnosticId!=='counters' || !ringBUp(event.state) || event.state.replay!==phase) return false;
    return fresh(history.slice(0,index)).some(sample=>sample.diagnosticId==='traffic');
  });
}

function frameWindow(state) {
  const a = ringAUp(state) ? 20 : 0;
  const b = ringBUp(state) ? 20 : 0;
  return {a,b,unique:Math.max(a,b),duplicates:Math.min(a,b)};
}

export const ie3505HsrRingLab = lab({
  id:'ie3505-hsr-ring-recovery',area:'Catalyst IE3500 access operations',level:'Professional',kind:'Change',minutes:13,
  title:'Close an IE3505 HSR ring and rehearse one leg failure',
  summary:'Attach the second ring leg on a preconfigured IE3505 RedBox. Compare fresh test frames on both ring paths, during the planned fault, and after restoration.',
  ticket:'The bench ring can reach a remote HSR-capable controller through leg A. Its return cable from the other side of the ring is parked. Close the ring at the RedBox and prove that the ordinary single-attached workstation receives one response per request before, during, and after an approved leg-A interruption.',
  constraints:[
    `The stand-alone IE3505 RedBox has one HSR-SAN ring, with matching 1 GbE copper members Gi1/4 and ${ringB}. Gi1/6 connects the maintenance workstation as the ordinary Ethernet interlink. The remote controller and ring transit node already carry HSR on their ring interfaces.`,
    `Patch just the parked return lead to ring port ${ringB}. Gi1/8 is an unused, disabled spare. Keep the HSR and interlink configuration in service.`,
    'Use the isolated replay on the transit node for the approved leg-A fault. After each phase, run a new 20-request controller read and collect a matched ingress counter sample at the RedBox.',
  ],
  nodes:[
    node('workstation','MAINTENANCE WORKSTATION','Single attached Ethernet client · repeated controller reads'),
    node('redbox','HSR REDBOX','Catalyst IE-3505-8T3S-E · Ring 1 · Gi1/6 Ethernet interlink',model),
    node('transit','RING TRANSIT','Catalyst IE-3505-8T3S-E · leg-A interruption replay',model),
    node('controller','REMOTE CONTROLLER','Native doubly attached HSR endpoint'),
  ],
  links:[
    link('workstation','redbox','Gi1/6 · ordinary Ethernet interlink'),
    link('redbox','transit','Gi1/4 · HSR leg A',upIf(ringAUp)),
    link('transit','controller','Existing next hop around the HSR ring'),
    {...link('controller','redbox','Gi1/5 · HSR leg B return',upIf(ringBUp)),connected:state=>state.ringLead!==null},
  ],
  consoles:{redbox:{label:'IOS XE',readOnly:true,hint:'show hsr ring 1 detail',help:Object.keys(reads).join('\n'),
    execute:(command,_mode,api)=>Object.hasOwn(reads,command) ? api.inspect(reads[command]) : '% Type ? for supported HSR diagnostics.'}},
  controls:[
    patchCable('ringLead','redbox','Parked leg-B ring cable',null,'copper',
      option(ringB,ringB+' · ring member B'),option('Gi1/8','Gi1/8 · disabled spare')),
    {...control('replay','transit','Leg-A interruption replay','normal',
      option('normal','Return to the initial healthy leg-A checkpoint'),option('failed','Interrupt leg A'),option('restored','Restore leg A')),
    blockReason:(state,next)=>{
      if (next==='normal') return '';
      if (!ringBUp(state)) return 'Close the ring on the assigned leg-B port before rehearsing an interruption.';
      if (next==='restored' && state.replay!=='failed') return 'Interrupt leg A before running the restoration replay.';
      return '';
    }},
  ],
  diagnostics:[
    diagnostic('ring','redbox','Read the HSR ring members and link states',state=>[
      'HSR Ring 1 · mode HSR-SAN',
      `  Gi1/4 · A · ${ringAUp(state) ? 'up' : 'down'}`,
      `  ${ringB} · B · ${ringBUp(state) ? 'up' : 'down'}`,
      '  Gi1/6 · interlink · up',
    ].join('\n')),
    diagnostic('interlink','redbox','Confirm the workstation is represented by the RedBox',()=>
      'VDAN table · maintenance workstation · learned on Gi1/6. The RedBox adds and removes the ring tags for this single-attached device.'),
    diagnostic('traffic','workstation','Send a fresh 20-request controller sample',state=>{
      const {unique} = frameWindow(state);
      return unique ? `${unique}/20 controller reads returned one response per request over the workstation interlink.` :
        '0/20 reads returned a reply. Neither ring leg carries responses to the RedBox.';
    }),
    diagnostic('counters','redbox','Read the ingress deltas for the fresh sample',(state,history)=>{
      if (!fresh(history).some(event=>event.diagnosticId==='traffic')) return 'Run a fresh controller sample in this replay phase before reading its ingress deltas.';
      const {a,b,unique,duplicates} = frameWindow(state);
      return `Correlated response sample deltas\n  Leg A ingress: +${a}\n  Leg B ingress: +${b}\n  Duplicate frames discarded: +${duplicates}\n  Unique replies passed to the interlink: +${unique}`;
    }),
  ],
  checks:[
    check('closure','Prove both ring directions are active after patching',(state,history)=>
      ringBUp(state) && proof(sincePatch(history),'normal') && sincePatch(history).some(event=>
        event.diagnosticId==='ring' && ringBUp(event.state) && event.state.replay==='normal') &&
      history.some(event=>event.diagnosticId==='interlink'),
    'Both directions receive the test responses. The RedBox delivers one response per request to the ordinary workstation.',
    'Close the ring, read its member and interlink state, sample new traffic, and read the matching ingress deltas before starting the failure replay.'),
    check('failover','Prove delivery during the loss of leg A',(_state,history)=>proof(sincePatch(history),'failed'),
    'With leg A interrupted, leg B delivers all 20 replies with one copy per request.',
    'Interrupt leg A from the transit node, then run a new controller sample and read its deltas.'),
    check('restore','Prove dual-path delivery returns after restoration',(state,history)=>
      state.replay==='restored' && ringBUp(state) && proof(fresh(history),'restored'),
    'Both legs receive replies again, and duplicate suppression keeps one response per workstation request.',
    'Restore leg A and collect another matched application and ingress sample.'),
  ],
  resources:[{label:'Cisco IOS XE HSR-SAN setup, supported IE3505 ports and verification',url:guide}],
});
