import { check, diagnostic, lab, link, node, option, patchCable } from './define.js';

const activeVsl = ['Te1/1/1','Te1/1/9'];
const standbyVsl = ['Te2/1/1','Te2/1/9'];
const spare = 'Te2/1/10';
const fastHello = ['Te1/2/1','Te2/2/1'];
const restored = state=>state.vslFiber==='vsl';
const mispatched = state=>state.vslFiber==='spare';
const vslGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst4500/XE3-11-0E/configuration/guide/xe-311-cg/vss.html';
const commands = {
  'show switch virtual role':'roles',
  'show switch virtual link':'vsl-status',
  'show switch virtual link port-channel':'vsl-bundle',
  'show switch virtual link ports':'vsl-members',
  'show switch virtual dual-active fast-hello':'fast-hello',
  'show etherchannel summary':'mec',
};

function openVslConsole(hostname,api) {
  return {
    prompt:()=>hostname+'#',
    interpret(command) {
      if (command==='?' || command==='help') return Object.keys(commands).join('\n');
      if (['configure','configure terminal','conf t','config t'].includes(command)) {
        return '% Read-only session. The work order authorizes a fiber move at switch 2.';
      }
      const reading = command.replace(/^sh /,'show ').replace(/^show switch virtual link port$/,'show switch virtual link ports');
      if (Object.hasOwn(commands,reading)) return api.inspect(commands[reading]);
      return '% Command unavailable in this session. Type ? for help.';
    },
  };
}

function vslBundle(state) {
  const flag = restored(state) ? 'P' : 'D';
  return [
    'Flags: P = bundled, D = down, R = Layer 3, U = in use',
    'Group  Port-channel  Protocol    Ports',
    '10     Po10(RU)      -           '+activeVsl[0]+'(P) '+activeVsl[1]+'('+flag+')',
    '20     Po20(RU)      -           '+standbyVsl[0]+'(P) '+standbyVsl[1]+'('+flag+')',
  ].join('\n');
}

function vslMembers(state) {
  const follower = restored(state) ? 'operational' : 'down';
  return [
    'VSL Link Management Protocol (LMP)',
    'Switch 1: 2 configured, '+(restored(state) ? 2 : 1)+' operational',
    activeVsl[0]+'   operational   peer '+standbyVsl[0],
    activeVsl[1]+'   '+follower+'   '+(restored(state) ? 'peer '+standbyVsl[1] : 'no carrier'),
    'Switch 2: 2 configured, '+(restored(state) ? 2 : 1)+' operational',
    standbyVsl[0]+'   operational   peer '+activeVsl[0],
    standbyVsl[1]+'   '+follower+'   '+(restored(state) ? 'peer '+activeVsl[1] : 'no carrier'),
  ].join('\n');
}

function afterPatch(history,...ids) {
  const observations = history.slice(history.findLastIndex(event=>event.controlId==='vslFiber')+1);
  return ids.every(id=>observations.some(event=>event.diagnosticId===id));
}

export const catalyst4500xVslRepairLab = lab({
  id:'catalyst4500x-vsl-member-recovery',area:'Installed Catalyst operations',level:'Professional',kind:'Incident',minutes:12,
  title:'Restore the second member of a Catalyst 4500-X VSL',
  summary:'Trace a mispatched fiber while a surviving Virtual Switch Link (VSL) member keeps the pair in service.',
  ticket:'After a rack cleanup, CAMPUS-DIST reports an up VSL with only one operational member. The Catalyst 4500-X pair still functions as a Virtual Switching System (VSS), and the campus applications respond. Restore the second member under the approved physical change and verify that the protections and services are healthy.',
  constraints:[
    'Only move the switch 2 end of the duplex LC jumper from '+activeVsl[1]+'. Use the VSL port and peer readings to verify its intended destination.',
    'Leave the live VSL control member and the separate Fast Hello dual-active detection link connected. Keep the access switch’s multichassis EtherChannel (MEC) in service. The IOS XE session is read-only.',
    'Record the initial rollup, per-port state, physical trace, and a fresh request from the transit probe. After moving the jumper, verify both VSL members, the VSS roles, Fast Hello, the MEC, and both application paths.',
  ],
  nodes:[
    node('active','CAMPUS-DIST','Catalyst 4500-X · switch 1 active · shared IOS XE console','ws-c4500x-40x-es'),
    node('standby','DIST SWITCH 2','Catalyst 4500-X · switch 2 hot standby · authorized patch point','ws-c4500x-40x-es'),
    node('probe','TRANSIT PROBE','Single-attached to switch 2 on Te2/1/24 · validates forwarding across the VSL'),
    node('service','INVENTORY SERVICE','Inventory API attached to switch 1 on Te1/1/24'),
    node('access','CAMPUS ACCESS','Dual-attached Catalyst 9300 · LACP MEC Po30','c9300'),
    node('reference','REFERENCE CLIENT','Inventory API transaction from the downstream access switch'),
  ],
  links:[
    link('active','standby','Live VSL control member · '+activeVsl[0]+' ↔ '+standbyVsl[0]),
    {...link('active','standby','Repair jumper · '+activeVsl[1]+' ↔ '+spare+' · no carrier',()=> 'down'),connected:mispatched},
    {...link('active','standby','Restored VSL member · '+activeVsl[1]+' ↔ '+standbyVsl[1]),connected:restored},
    link('active','standby','Dedicated Fast Hello over expansion modules · '+fastHello.join(' ↔ ')),
    link('active','service','Inventory server link · Te1/1/24'),
    link('standby','probe','Transit probe access link · Te2/1/24'),
    link('active','access','MEC Po30 · LACP member Te1/1/30'),
    link('standby','access','MEC Po30 · LACP member Te2/1/30'),
    link('access','reference','Existing reference access port'),
  ],
  controls:[
    patchCable('vslFiber','standby','Second VSL jumper · switch 2 end','spare','fiber',
      option('vsl','Fixed SFP+ 9 · '+standbyVsl[1]),
      option('spare','Fixed SFP+ 10 · '+spare)),
  ],
  consoles:{active:{label:'Read-only IOS XE',hint:'show switch virtual link ports',openSession:openVslConsole}},
  diagnostics:[
    diagnostic('trace','standby','Trace the standby end of the second VSL jumper',state=>
      state.vslFiber===null ? 'The switch 2 end of the duplex fiber is unplugged. '+activeVsl[1]+' at switch 1 stays seated.' :
        'Fiber label VSL-B runs from '+activeVsl[1]+' to the switch 2 socket '+(restored(state) ? standbyVsl[1]+'.' : spare+' (administratively shut spare).')),
    diagnostic('roles','active','Read the VSS peer roles and recovery state',()=>
      'Virtual switch domain 100\nSwitch 1   UP   ACTIVE\nSwitch 2   UP   STANDBY\nIn dual-active recovery mode: No'),
    diagnostic('vsl-status','active','Read overall VSL status and its control port',()=>
      'VSL Status: UP\nActive control link: '+activeVsl[0]+'\nPeer control link: '+standbyVsl[0]),
    diagnostic('vsl-bundle','active','Read which interfaces are bundled on each chassis',vslBundle),
    diagnostic('vsl-members','active','Compare configured VSL members with live peer ports',vslMembers),
    diagnostic('fast-hello','active','Verify the dedicated Fast Hello links on both chassis',()=>
      'Fast-hello dual-active detection enabled: Yes\n'+
      'Local port  State                 Peer port\n'+
      fastHello[0]+'     Dual Active Capable  '+fastHello[1]+'\n'+
      fastHello[1]+'     Dual Active Capable  '+fastHello[0]),
    diagnostic('mec','active','Check the separate access EtherChannel on both switches',state=>
      vslBundle(state)+'\n30     Po30(SU)      LACP        Te1/1/30(P) Te2/1/30(P)'),
    diagnostic('pilot-probe','probe','Run a fresh inventory request across the pair',state=>
      'HTTPS 200 from the inventory service. The probe entered switch 2; its server is attached to switch 1. '+
      (restored(state) ? 'Both 10 GbE VSL members are available for traffic hashing.' : 'The request crossed the sole operational 10 GbE VSL member.')),
    diagnostic('reference-probe','reference','Run a fresh inventory request through the access MEC',()=>
      'HTTPS 200 from the inventory service over the access uplink. Both Po30 LACP members are still bundled.'),
  ],
  checks:[
    check('baseline','Identify the degraded VSL without confusing it with an outage',(_state,history)=>
      ['trace','vsl-status','vsl-members','pilot-probe'].every(id=>history.some(event=>event.diagnosticId===id && mispatched(event.state))),
      'The aggregate was up through its control member, and the cross-chassis request worked. The second configured member had no link and its fiber landed on the spare.',
      'Capture the initial physical trace, aggregate status, member states, and transit probe while the jumper is still on the spare.'),
    check('restored','Verify both VSL members and the original switch roles',(state,history)=>
      restored(state) && afterPatch(history,'vsl-bundle','vsl-members','roles'),
      'Both configured members have the expected peers and are bundled on Po10 and Po20. Switch 1 remains active and switch 2 remains standby.',
      'Move the switch 2 fiber end to the configured VSL port, then repeat the bundle, per-port, and role checks.'),
    check('service','Verify Fast Hello, the access MEC, and both application paths',(state,history)=>
      restored(state) && afterPatch(history,'fast-hello','mec','pilot-probe','reference-probe'),
      'Fast Hello remains capable on its separate ports, both access members are bundled, and both fresh inventory requests succeeded.',
      'After the final patch, reread Fast Hello and the access EtherChannel and send both inventory requests.'),
  ],
  resources:[
    {label:'Cisco Catalyst 4500 IOS XE 3.11 VSS, VSL, MEC, and Fast Hello guide',url:vslGuide},
    {label:'Cisco Catalyst 4500-X VSS interface numbering and migration guide',
      url:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-9500-series-switches/catalyst-migration-4500x-6880x-to-9500-switches.pdf'},
    {label:'Cisco Catalyst 4500-X VSS member and channel-group example',
      url:'https://www.cisco.com/c/en/us/support/docs/switches/catalyst-4500-series-switches/117640-configure-vss-00.html'},
  ],
});
