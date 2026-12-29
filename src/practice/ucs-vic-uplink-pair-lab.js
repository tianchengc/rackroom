import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const server = 'ucsc-c240-m6sx';
const card = 'ucsc-m-v25-04';
const torPort = 'Ethernet1/8';
const vicGuide = 'https://www.cisco.com/c/en/us/support/docs/servers-unified-computing/ucs-c-series-rack-servers/214564-vic-14xx-in-standalone-and-ucsm-integra.html';
const correctlyPatched = state=>state.backupCable==='port3';
const backupUp = state=>correctlyPatched(state) && state.torB==='enabled';
const primaryUp = state=>state.torA==='enabled';
const forwarding = state=>primaryUp(state) || backupUp(state);

function consoleFor(edge) {
  return {
    label:'NX-OS',hint:'show interface ethernet 1/8',help:'show interface '+torPort,
    configHelp:'interface '+torPort,interfaceHelp:'shutdown\nno shutdown',
    configurationInterface:[torPort.toLowerCase(),'eth1/8','e1/8'],
    execute(line,mode,api) {
      const command = line.replace(/\b(?:e|eth|ethernet)\s*1\/8\b/,'ethernet1/8');
      if (['user','privileged'].includes(mode) && command==='show interface ethernet1/8') return api.inspect(edge==='torA' ? 'port-a' : 'port-b');
      if (mode==='interface' && ['shutdown','no shutdown','shut','no shut'].includes(command)) {
        return api.apply(edge,command.startsWith('no ') ? 'enabled' : 'disabled').text;
      }
      return '% Command outside the assigned host interface or current mode. Type ? for help.';
    },
  };
}

function readAll(history,ids,condition=()=>true) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id && condition(event.state)));
}

export const ucsVicUplinkPairLab = lab({
  id:'ucs-vic-1467-uplink-pair',area:'Installed UCS rack operations',level:'Professional',kind:'Change',minutes:15,
  title:'Connect a standby UCS VIC uplink to the independent hardware group',
  summary:'Match a VIC’s physical sockets to its host vNICs, then prove a controlled failover with Cisco IMC still reachable.',
  ticket:'A standalone UCS C240 M6 server reached production on one top-of-rack link. Its staged standby DAC lands on a second socket in the same VIC hardware group. Restore the independent standby arm, verify the host can fail over, and return it to the preferred path.',
  constraints:[
    'This C240 M6SX uses a VIC 1467 with hardware port-channel mode enabled. Physical ports 1 and 2 map to the first hardware group. Ports 3 and 4 map to the second. Keep the existing vNIC and VIC mode settings. The OS bond uses active-backup, with the first vNIC preferred on recovery.',
    'Use one qualified 25 GbE DAC per hardware group. The first ToR and VIC port 1 are already serving the application. The standby DAC end at ToR B is fixed and the preprovisioned switchport is initially shut. Move only the server end and then enable that specific switchport.',
    'Once the standby group is verified, briefly shut the assigned host port on ToR A for a scheduled failover check. Confirm a fresh application request through ToR B and independent Cisco IMC reachability, then restore ToR A and verify failback.',
  ],
  nodes:[
    node('server','UCS RACK SERVER','Standalone C240 M6SX · host active-backup bond and dedicated management',server),
    node('vic','VIC 1467','Four-port mLOM · two existing hardware port groups',card),
    node('a','TOP-OF-RACK A','Preferred host member · NX-OS Ethernet1/8','n9k-c93180yc-fx3'),
    node('b','TOP-OF-RACK B','Staged standby member · NX-OS Ethernet1/8','n9k-c93180yc-fx3'),
    node('imc','CISCO IMC','Dedicated chassis management on its own Ethernet interface','cimc'),
    node('client','APPLICATION CLIENT','Fresh lookup on the existing service network'),
  ],
  links:[
    link('server','vic','Host vNICs presented to the active-backup bond'),
    link('vic','a','VIC physical port 1 · hardware group 1',upIf(primaryUp)),
    {...link('vic','b','Staged standby DAC on physical port 2 · same hardware group',()=> 'down'),connected:state=>state.backupCable==='port2'},
    {...link('vic','b','VIC physical port 3 · hardware group 2',upIf(backupUp)),connected:correctlyPatched},
    link('imc','server','Dedicated management cable and management network'),
    link('client','a','Existing application VLAN via preferred arm',upIf(primaryUp)),
    link('client','b','Existing application VLAN via standby arm',upIf(backupUp)),
  ],
  consoles:{a:consoleFor('torA'),b:consoleFor('torB')},
  controls:[
    {...patchCable('backupCable','vic','Standby 25 GbE DAC · VIC end','port2','dac',
      option('port2','VIC port 2 · hardware group 1'),option('port3','VIC port 3 · hardware group 2')),
    blockReason:state=>state.torB==='enabled' ? 'Shut the standby switchport before moving its DAC again.' : undefined},
    {...control('torB','b','ToR B host switchport','disabled',option('disabled','Administratively down'),option('enabled','Enabled')),
    consoleOnly:true,blockReason:(state,value)=>value==='enabled' && !correctlyPatched(state)
      ? 'Patch the standby DAC to the second VIC hardware group before enabling ToR B.' :
      value==='disabled' && !primaryUp(state) ? 'Restore the preferred switchport before shutting the only active arm.' : undefined},
    {...control('torA','a','ToR A host switchport','enabled',option('enabled','Enabled'),option('disabled','Administratively down')),
    consoleOnly:true,blockReason:(state,value)=>value==='disabled' && !backupUp(state)
      ? 'The independent standby path must be up before isolating the preferred switchport.' : undefined},
  ],
  diagnostics:[
    diagnostic('adapter','imc','Compare VIC port-channel mode and each vNIC’s assigned hardware group',()=>
      'Cisco IMC is reachable on dedicated Ethernet. VIC 1467 Port Channel: Enabled. Uplink 0 / group 1: physical ports 1–2, host vNIC uplink-a. Uplink 1 / group 2: physical ports 3–4, host vNIC uplink-b.'),
    diagnostic('trace','vic','Trace both physical adapter sockets to their ToRs',state=>
      'VIC port 1 reaches ToR A. '+(state.backupCable===null ? 'The standby DAC is unplugged at the server.' :
        'The standby DAC to ToR B is on port '+(correctlyPatched(state) ? '3, which belongs to the second group.' : '2, which belongs to the first group.'))),
    diagnostic('port-a','a','Read the preferred ToR switchport state',state=>
      torPort+' · '+(primaryUp(state) ? 'up, 25 GbE, approved application VLAN' : 'administratively down for the scheduled check')),
    diagnostic('port-b','b','Read the standby ToR switchport state',state=>
      torPort+' · '+(backupUp(state) ? 'up, 25 GbE, same approved application VLAN' : 'administratively down while the DAC is staged')),
    diagnostic('bond','server','Read the OS bond members and preferred active path',state=>
      'Bond mode: active-backup. Preferred: uplink-a. Uplink-a: '+(primaryUp(state) ? 'up' : 'down')+
      '. Uplink-b: '+(backupUp(state) ? 'up' : 'down')+'. Active: '+(primaryUp(state) ? 'uplink-a' : forwarding(state) ? 'uplink-b' : 'none')+'.'),
    diagnostic('app','client','Run a new application lookup',state=>
      forwarding(state) ? 'The application completes a fresh request over '+(primaryUp(state) ? 'uplink-a via ToR A.' : 'uplink-b via ToR B.') :
        'The fresh request cannot reach the host.'),
  ],
  checks:[
    check('identify','Distinguish the VIC hardware groups before the move',(_state,history)=>
      readAll(history,['adapter','trace','bond','app'],state=>state.backupCable==='port2'),
      'The primary vNIC was serving requests. The staged DAC was on a second socket in its same hardware group, which could not serve the independent standby vNIC.',
      'Before moving the DAC, capture the adapter mapping, physical trace, bond status and a current request.'),
    check('failover','Prove traffic over the independent standby path',(_state,history)=>
      readAll(history,['trace','port-b','bond'],state=>backupUp(state) && primaryUp(state)) &&
      readAll(history,['adapter','port-a','bond','app'],state=>backupUp(state) && !primaryUp(state)),
      'The standby port came up on the second group. When ToR A was isolated, a fresh request took ToR B and the dedicated Cisco IMC path remained available.',
      'Observe the new patch, ToR B and both bond members. Shut ToR A Ethernet1/8, then refresh its port status, the host bond, Cisco IMC, and application traffic.'),
    check('failback','Verify the preferred arm returned while the standby stays ready',(state,history)=>{
      const recent=history.slice(history.findLastIndex(event=>event.controlId)+1);
      const restored=history.some(event=>event.controlId==='torA' && event.before==='disabled' && event.value==='enabled');
      return restored && primaryUp(state) && backupUp(state) && readAll(recent,['port-a','port-b','bond','app']);
    },'The application returned to its preferred uplink. Both hardware groups still have a working path.',
    'Enable the original switchport and collect fresh status from both ToRs, the host bond, and the application.'),
  ],
  resources:[
    {label:'Cisco VIC 1400 port groups in standalone mode',url:vicGuide},
    {label:'Cisco UCS VIC 1400 adapters and supported servers',url:'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/unified-computing-system-adapters/datasheet-c78-741130.html'},
  ],
});
