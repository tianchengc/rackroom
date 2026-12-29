import { check, control, diagnostic, healthyIf, lab, link, node, option as o, patchCable, upIf } from './define.js';

const fronthaulTag = 207;
const maintenanceTag = 900;
const delayBudget = 125;
const measuredSettings = ['ruLead','attachment','fhQos'];
const patched = state => state.ruLead==='fronthaul';
const ethernetService = state => patched(state) && state.attachment!=='wrong-tag';
const scopedClass = state => state.fhQos==='ecpri';
const scopedService = state => state.attachment==='approved' && scopedClass(state);
const busy = state => state.trafficLoad==='busy';
const measuredScopes = state => ethernetService(state) && scopedService(state) && busy(state);

function observed(history,id,condition,settings=measuredSettings) {
  const lastChange = history.findLastIndex(event=>settings.includes(event.controlId));
  return history.slice(lastChange+1).some(event=>event.diagnosticId===id && condition(event.state));
}

function fronthaulMeasurement(state) {
  if (!patched(state)) return 'The DU sees no eCPRI frames from the test radio. Inspect the radio’s optical landing.';
  if (!ethernetService(state)) return `The optical link is up. Frames tagged ${fronthaulTag} miss the configured service filter and do not reach the DU.`;
  if (!busy(state)) return 'An idle test reaches the DU in both directions. Replay the approved mixed load to validate the one-way delay budget.';
  if (!scopedClass(state)) return `Both directions carry eCPRI frames. Under the mixed load, the worst one-way sample rises to 276 µs and 37 test frames are dropped or arrive late. The site limit is ${delayBudget} µs.`;
  return `At the planned mixed load, bidirectional eCPRI test frames pass with no missing sequences and a worst one-way delay of 88 µs. The ${delayBudget} µs site limit is met. Best-effort traffic continues to make progress.`;
}

export const mobileFronthaulLab = lab({
  id:'mobile-fronthaul-turnup',
  area:'Mobile networks',
  title:'Turn up an eCPRI fronthaul circuit under load',
  summary:'Patch the radio’s 10GbE fiber, restore the intended Ethernet service, and verify the eCPRI class while other traffic shares the transport.',
  ticket:'Commission the pilot radio unit’s Ethernet fronthaul to the distributed unit (DU). The radio is already managed on its separate network, but the DU sees no usable eCPRI stream. Move the fronthaul jumper to the reserved NCS 540 port, apply the agreed VLAN filter and queue policy, and prove that both directions meet the site’s delay budget during a mixed-load test.',
  level:'Professional',kind:'Change',minutes:12,
  constraints:[
    'Both optical endpoints are matched 10GBASE-LR on a qualified duplex single-mode fiber pair. Use the reserved TenGigE0/0/0/14 attachment on the NCS 540.',
    `The pilot service accepts only VLAN ${fronthaulTag}. The shared transport carries an independent maintenance service on VLAN ${maintenanceTag}, which must stay outside the pilot cross-connect.`,
    'Both endpoints expect the site’s provisioned 9,600-byte link MTU. Timing and radio management are already commissioned. The pilot uses an isolated RU/DU test fixture.',
    `At 2.2 Gb/s of eCPRI and 8.6 Gb/s of offered best-effort traffic, the test requires no missing eCPRI sequences and worst one-way delay at or below ${delayBudget} µs. Return the generator to idle after recording the evidence.`,
  ],
  nodes:[
    node('ru','PILOT-RU','Radio unit with a 10GbE eCPRI port'),
    node('bench','OPTICAL BENCH','Isolated test patch and link monitor'),
    node('site','SITE-NCS','NCS 540 cell-site fronthaul router','n540-fh-csr-sys'),
    node('aggregation','DU-AGG','NCS 540 fronthaul aggregation router','n540-fh-agg-sys'),
    node('du','PILOT-DU','Distributed unit and bidirectional eCPRI analyzer'),
    node('replay','LOAD TEST','Isolated representative eCPRI and background replay'),
    node('management','RADIO OAM','Existing radio management path'),
  ],
  links:[
    {...link('ru','bench','Isolated optical bench link',()=> 'degraded'),connected:state=>state.ruLead==='bench'},
    {...link('ru','site','10GbE eCPRI · VLAN 207',healthyIf(ethernetService)),connected:patched},
    link('site','aggregation','Shared packet transport · fronthaul and maintenance'),
    link('aggregation','du','Dedicated DU-side Ethernet service',upIf(ethernetService)),
    link('replay','site','Representative background input'),
    link('management','ru','Independent radio management'),
  ],
  controls:[
    patchCable('ruLead','ru','RU 10GBASE-LR duplex fiber','bench','fiber',
      o('bench','Optical bench jack'),o('fronthaul','SITE-NCS TenGigE0/0/0/14')),
    control('attachment','site','Radio attachment service filter','wrong-tag',
      o('wrong-tag','Accept VLAN 208 only'),
      o('approved','Accept VLAN 207 only for the pilot cross-connect'),
      o('wide','Admit all tagged traffic to the pilot cross-connect')),
    control('fhQos','site','Shared egress priority policy','default',
      o('default','Queue pilot and background together as best effort'),
      o('ecpri','Bound priority to the pilot eCPRI class at 3 Gb/s'),
      o('all','Queue pilot and background together at priority')),
    control('trafficLoad','replay','Traffic generator','idle',
      o('idle','Idle link checks'),
      o('busy','Mixed eCPRI and best-effort test traffic')),
  ],
  diagnostics:[
    diagnostic('radio-management','ru','Check the RU management session separately',state=>{
      const link = patched(state) ? 'The fronthaul lead lands on the site router.' : 'The fronthaul lead is outside the production Ethernet service.';
      return 'The radio responds to management on its separate path. '+link+' DU-side eCPRI capture is a separate observation.';
    }),
    diagnostic('ecpri-measurement','du','Capture sequences and one-way delay in both directions',fronthaulMeasurement),
    diagnostic('scope-probe','site','Check pilot priority counters and probe the maintenance tag',state=>{
      if (!ethernetService(state)) return 'The DU service receives no valid pilot traffic yet. Correct the optical attachment and VLAN match.';
      const vlan = state.attachment==='wide' ? `Maintenance VLAN ${maintenanceTag} reaches the pilot service, outside its assigned scope.`
        : `Maintenance VLAN ${maintenanceTag} stays outside the pilot service and continues on its own path.`;
      const qos = scopedClass(state) && busy(state) ? 'Loaded counters show only pilot eCPRI in the bounded priority queue.'
        : scopedClass(state) ? 'The policy selects only the pilot eCPRI class. Start the mixed load to see its queue counters advance.'
        : 'The configured queue treats the pilot and background streams alike.';
      return vlan+' '+qos;
    }),
  ],
  checks:[
    check('attachment','Verify the assigned optical link and eCPRI attachment',ethernetService,
      'The RU optical link terminates on the reserved port and VLAN 207 reaches the DU service.',
      'Patch the reserved 10GbE port and admit the pilot VLAN into its Ethernet service.'),
    check('management','Record the RU management check independently of fronthaul',(_state,history)=>
      observed(history,'radio-management',()=>true,[]),
      'The radio responded on its management path independently of the eCPRI payload measurement.',
      'Read the radio management status from the RU.'),
    check('loaded-path','Verify the eCPRI delay and sequence budget under load, then stop the replay',
      (state,history)=>ethernetService(state) && scopedClass(state) && !busy(state) &&
        observed(history,'ecpri-measurement',eventState=>ethernetService(eventState) && scopedClass(eventState) && busy(eventState)),
      'The loaded bidirectional sample met the eCPRI delay and sequence budget. The generator is idle.',
      'Use the scoped priority class, capture the busy DU measurement after changes, then return the generator to idle.'),
    check('scope','Verify Ethernet separation and bounded priority under load',(state,history)=>
      scopedService(state) && observed(history,'scope-probe',measuredScopes),
      'The maintenance tag stayed on its independent service and only approved eCPRI traffic used the bounded priority queue.',
      'Admit only VLAN 207 and bound priority to eCPRI. Record the maintenance and queue probe during the mixed load.'),
  ],
  resources:[
    {label:'Cisco NCS 540 fronthaul Ethernet tag, QoS, and MTU design',url:'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5xx/fronthaul/BestPracticesGuide-CiscoFrontHaul.html'},
    {label:'Cisco NCS 540 fronthaul port and interface guide',url:'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5xx/hardware/installation/guide/b-ncs540-fh-csr-sys/m-overview-ncs540-fh-csr-sys.html'},
    {label:'Cisco NCS 540 fronthaul router data sheet',url:'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-500-series-routers/datasheet-c78-744599.html'},
  ],
});
