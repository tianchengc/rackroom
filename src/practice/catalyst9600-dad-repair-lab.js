import { check, diagnostic, lab, link, node, option, patchCable } from './define.js';

const guide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9600/software/release/17-14/configuration_guide/ha/b_1714_ha_9600_cg/configuring_cisco_stackwise_virtual.html';
const dadA = 'Fo1/1/0/3';
const dadB = 'Fo2/1/0/3';
const spare = 'Fo2/1/0/4';
const ready = state=>state.helloLead==='dad';
const staged = state=>state.helloLead==='spare';
const observations = {
  'show stackwise-virtual dual-active-detection':'dad',
  'show stackwise-virtual link':'svl',
  'show redundancy states':'roles',
  'show etherchannel summary':'mec',
};

function execute(command,mode,api) {
  if (['user','privileged'].includes(mode) && Object.hasOwn(observations,command)) return api.inspect(observations[command]);
  return '% Command unavailable in this read-only console. Type ? for help.';
}

function current(history,...ids) {
  const evidence=history.slice(history.findLastIndex(event=>event.controlId==='helloLead')+1);
  return ids.every(id=>evidence.some(event=>event.diagnosticId===id));
}

export const catalyst9600DadRepairLab = lab({
  id:'catalyst9600-direct-dad-repair',area:'Catalyst modular campus operations',level:'Professional',kind:'Incident',minutes:13,
  title:'Restore the independent Fast Hello path between two Catalyst 9600 chassis',
  summary:'Repair the dual-active detection circuit while the StackWise Virtual pair continues forwarding over both interchassis links.',
  ticket:'A patch audit found that the campus core pair lost its direct dual-active detection link after cabinet work. Both StackWise Virtual Links are up and applications are still reachable. Find the intended Fast Hello peer port and restore the protection before the next maintenance window.',
  constraints:[
    'The two C9606R chassis use C9600-SUP-1 and C9600-LC-24C cards. The installed IOS XE release is 17.14. Both the dedicated Fast Hello circuit and both StackWise Virtual Links have distinct ports.',
    'Only move the switch 2 end of the dedicated 40 GbE optical circuit. Switch 1 remains on '+dadA+'. The SVLs, downstream multichassis EtherChannel (MEC), and configuration must stay in service. The console provides read-only verification.',
    'Record the DAD status, both SVL members, the patch trace, and a fresh cross-chassis request before repatching. Prove that both DAD ports are active afterward and confirm application and access bundle continuity.',
  ],
  nodes:[
    node('core1','CORE CHASSIS 1','C9606R · active StackWise Virtual switch and shared console','c9606r'),
    node('core2','CORE CHASSIS 2','C9606R · SSO standby with operational data ports','c9606r'),
    node('card','SWITCH 2 SLOT 1','C9600-LC-24C · authorized Fast Hello optical patch position','c9600-lc-24c'),
    node('probe','CROSS-CHASSIS PROBE','Single-attached to switch 2. Sends a request to a server on switch 1.'),
    node('service','CAMPUS APPLICATION','A single-homed campus server on switch 1'),
    node('access','CAMPUS DISTRIBUTION','Dual-attached access path through Po30','c9500'),
    node('reference','DISTRIBUTION CLIENT','An independent transaction through the access bundle'),
  ],
  links:[
    link('core1','core2','SVL member A · Hu1/2/0/25 ↔ Hu2/2/0/25'),
    link('core1','core2','SVL member B · Hu1/5/0/25 ↔ Hu2/5/0/25'),
    link('core2','card','Switch 2 slot 1 line card'),
    {...link('core1','card','Fast Hello lead landed on shutdown spare '+spare,()=> 'down'),connected:staged},
    {...link('core1','card','Direct Fast Hello · '+dadA+' ↔ '+dadB),connected:ready},
    link('probe','core2','Independent single-homed test port'),
    link('core1','service','Single-homed application segment'),
    link('core1','access','Po30 · active chassis member'),
    link('core2','access','Po30 · standby chassis member'),
    link('access','reference','Independent client access link'),
  ],
  controls:[patchCable('helloLead','card','Dedicated Fast Hello jumper · switch 2 end','spare','fiber',
    option('spare',spare+' · shutdown spare'),option('dad',dadB+' · configured direct DAD'))],
  consoles:{core1:{label:'IOS XE',readOnly:true,hint:'show stackwise-virtual dual-active-detection',help:Object.keys(observations).join('\n'),execute}},
  diagnostics:[
    diagnostic('trace','card','Trace the dedicated Fast Hello lead and its peer socket',state=>{
      if (state.helloLead===null) return 'The switch 2 end is unplugged. Its other end stays seated on '+dadA+'.';
      return 'Lead DAD-1 runs from '+dadA+' to '+(ready(state) ? dadB+' on the slot 1 line card.' : spare+', the shutdown spare beside the configured DAD port.');
    }),
    diagnostic('dad','core1','Read the configured Fast Hello interfaces and link states',state=>
      'Dual-Active-Detection Configuration:\nSwitch Dad port                        Status\n'+
      '1      FortyGigabitEthernet1/1/0/3      '+(ready(state) ? 'up' : 'down')+'\n'+
      '2      FortyGigabitEthernet2/1/0/3      '+(ready(state) ? 'up' : 'down')),
    diagnostic('svl','core1','Confirm both operational StackWise Virtual Link members',()=>
      'StackWise Virtual links are up. SVL member A on the slot 2 cards and member B on the slot 5 cards both report bidirectional link and ready protocol state.'),
    diagnostic('roles','core1','Check active and hot standby redundancy roles',()=>
      'Operational redundancy mode: SSO\nChassis 1: ACTIVE\nChassis 2: STANDBY HOT\nCommunications: Up'),
    diagnostic('mec','core1','Verify the two chassis members of the distribution bundle',()=>
      'Po30(SU) · LACP · both members bundled in forwarding state. Traffic from distribution can use either chassis.'),
    diagnostic('cross-probe','probe','Send a fresh request across the chassis pair',()=>
      'HTTPS 200 from the campus application. The request entered chassis 2 and crossed an operational SVL to the server on chassis 1.'),
    diagnostic('access-probe','reference','Send a new transaction through the distribution bundle',()=>
      'HTTPS 200 on a fresh session through Po30. The existing client route and return path are intact.'),
  ],
  checks:[
    check('baseline','Identify lost protection while forwarding remains healthy',(_state,history)=>
      ['dad','svl','trace','cross-probe'].every(id=>history.some(event=>event.diagnosticId===id && staged(event.state))),
      'Both SVL members and the cross-chassis application path were healthy. The Fast Hello pair had lost its dedicated physical link.',
      'With the lead still on the spare, compare the initial DAD and SVL readings, trace the jumper, and record a new cross-chassis request.'),
    check('protected','Verify Fast Hello and preserve the SSO roles',(state,history)=>
      ready(state) && current(history,'trace','dad','roles','svl'),
      'Both configured DAD interfaces are up on their own circuit. Both SVLs still work and the original active and standby roles are intact.',
      'Patch to the configured Fast Hello port and reread the circuit, DAD, redundancy, and SVLs.'),
    check('service','Verify the cross-chassis and distribution paths',(state,history)=>
      ready(state) && current(history,'mec','cross-probe','access-probe'),
      'Po30 remains bundled and both fresh requests succeed through their original paths.',
      'After the physical repair, confirm Po30 and run fresh requests from both client locations.'),
  ],
  resources:[
    {label:'Cisco Catalyst 9600 StackWise Virtual and direct Fast Hello configuration',url:guide},
    {label:'Cisco Catalyst 9600 line-card installation and C9600-LC-24C native speeds',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9600/hardware/install/b-c9600-lc-installation-note.html'},
  ],
});
