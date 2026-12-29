import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const lanAUp = state => state.lanA === 'in-service';
const lanBUp = state => state.lanBLead === 'b-live';
const dualAttached = state => lanAUp(state) && lanBUp(state);
const readsPerBatch = 5;
const clientMac = '0200.0000.0010';
const controllerMac = '0200.0000.0020';
const ingressCommand = 'show prp statistics ingressPacketStatistics';
const commands = {
  'show prp channel 1 detail': 'channel',
  'show prp vdan-table': 'vdan',
  'show prp node-table': 'nodes',
  [ingressCommand.toLowerCase()]: 'ingress',
};

function channelDetail(state) {
  const portState = up => up ? 'Inuse' : 'Not-Inuse (link down)';
  return [
    'PRP-channel: PR1',
    'Layer type = L2',
    'Ports: 2 Maxports = 2',
    'Port state = prp-channel is Inuse',
    'Protocol = Enabled',
    'Ports in the group:',
    '1) Port: Gi1/1',
    'Logical slot/port = 1/1 Port state = '+portState(lanAUp(state)),
    'Protocol = Enabled',
    '2) Port: Gi1/2',
    'Logical slot/port = 1/2 Port state = '+portState(lanBUp(state)),
    'Protocol = Enabled',
  ].join('\n');
}

function counterSnapshot(_state,history) {
  let receivedA = 240;
  let receivedB = 238;
  let accepted = 240;
  let discarded = 238;
  for (const {diagnosticId,state} of history) {
    if (diagnosticId !== 'read-batch') continue;
    const aUp = lanAUp(state);
    const bUp = lanBUp(state);
    if (aUp) receivedA += readsPerBatch;
    if (bUp) receivedB += readsPerBatch;
    if (aUp || bUp) accepted += readsPerBatch;
    if (aUp && bUp) discarded += readsPerBatch;
  }
  return [
    'PRP channel-group 1 INGRESS STATS:',
    'ingress pkt lan a: '+receivedA,
    'ingress pkt lan b: '+receivedB,
    'ingress danp pkt acpt: '+accepted,
    'ingress danp pkt dscrd: '+discarded,
    'ingress wrong lan id a: 0',
    'ingress wrong lan id b: 0',
  ].join('\n');
}

function operatingPeriods(history) {
  const periods = [[]];
  for (const event of history) {
    if (event.controlId) periods.push([]);
    else periods.at(-1).push(event);
  }
  return periods;
}

function measuredBatch(period,condition,...observations) {
  if (!period.length || !condition(period[0].state)) return false;
  const ids = period.map(event=>event.diagnosticId);
  const samples = ids.filter(id=>id==='ingress' || id==='read-batch');
  return observations.every(id=>ids.includes(id)) && samples.some((id,index)=>
    id==='read-batch' && samples[index-1]==='ingress' && samples[index+1]==='ingress');
}

export const industrialPrpRedboxLab = lab({
  id:'industrial-prp-redbox-lan-b',area:'Installed industrial switching',level:'Professional',kind:'Incident',minutes:12,
  title:'Restore LAN B on an industrial PRP RedBox',
  summary:'Repatch an IE4000 fiber jumper and prove that both isolated networks deliver the same frames without duplicate application replies.',
  ticket:'A cabinet inspection flagged the packaging cell RedBox after patch work. The single-port maintenance workstation can still read the controller. Restore the missing redundant path, then prove the workstation can continue reading the controller on LAN B alone.',
  constraints:[
    'The IE-4000-8GT4G-E is already configured as a RedBox. It forwards the first copy of every PRP frame it receives and discards the second. PRP channel 1 uses Gi1/1 on LAN A and Gi1/2 on LAN B. The single-attached workstation connects to the Gi1/5 interlink, and the controller has two native PRP interfaces.',
    'Move only the panel end of the duplex fiber from Gi1/2. Keep LAN A and LAN B separate. Use the read-only console to inspect the PRP channel and ingress counters.',
    'On each topology, take an ingress counter snapshot, run five fresh read-only controller requests from the workstation, then take another snapshot. After both paths are verified, use the LAN A maintenance control for the approved single-lane test and restore it before closing the ticket.',
  ],
  nodes:[
    node('redbox','CELL REDBOX','IE-4000-8GT4G-E · PRP channel 1 and workstation interlink','ie-4000-8gt4g-e'),
    node('panel','FIBER PANEL','LAN B duplex jumper · source end stays on RedBox Gi1/2'),
    node('lan-a','LAN A','Isolated Ethernet transport A · controlled test disconnect'),
    node('lan-b','LAN B','Isolated Ethernet transport B'),
    node('workstation','MAINTENANCE WORKSTATION','Single-attached node (SAN) · read-only controller client'),
    node('controller','PACKAGING CONTROLLER','Doubly attached node (DAN) · native PRP responder'),
  ],
  links:[
    link('workstation','redbox','Gi1/5 · copper interlink'),
    link('redbox','lan-a','Gi1/1 SFP · PRP LAN A',upIf(lanAUp)),
    link('redbox','panel','Gi1/2 SFP · duplex fiber jumper',upIf(lanBUp)),
    {...link('panel','lan-b','B-LIVE · independent LAN B'),connected:lanBUp},
    link('lan-a','controller','Controller port A · dedicated LAN A'),
    link('lan-b','controller','Controller port B · dedicated LAN B'),
  ],
  controls:[
    {...patchCable('lanBLead','panel','LAN B jumper · move the panel end','b-park','fiber',
      option('b-park','B-PARK · parked jack'),option('b-live','B-LIVE · independent LAN B')),
    blockReason:state=>lanAUp(state) ? '' : 'Restore LAN A before handling the LAN B jumper.'},
    {...control('lanA','lan-a','LAN A continuity test','in-service',
      option('in-service','In service'),option('isolated','Isolated for test')),
    blockReason:(state,value)=>value==='isolated' && !lanBUp(state) ? 'Restore the LAN B jumper before the continuity test.' : ''},
  ],
  consoles:{redbox:{
    label:'Cisco IOS',readOnly:true,hint:'show prp channel 1 detail',
    help:Object.keys(commands).map(command=>command===ingressCommand.toLowerCase()?ingressCommand:command).join('\n'),
    execute(command,_mode,api) {
      if (Object.hasOwn(commands,command)) return api.inspect(commands[command]);
      return '% Command unavailable in this read-only console. Type ? for help.';
    },
  }},
  diagnostics:[
    diagnostic('trace','panel','Trace the jumper and confirm LAN isolation',state=>{
      const ends = {'b-park':'B-PARK, a parking jack without a live circuit.','b-live':'B-LIVE, the patch through to LAN B.'};
      return 'Gi1/2 is seated at the RedBox. The panel end is '+(ends[state.lanBLead] ? 'on '+ends[state.lanBLead] : 'unplugged.')+
        ' The two LANs have independent paths and no link between them.';
    }),
    diagnostic('channel','redbox','Show PRP channel 1 member states',channelDetail),
    diagnostic('vdan','redbox','Show the RedBox virtual doubly attached node table',()=>
      'PRP Channel 1 VDAN Table\nMac Address       Dyn  TTL\n'+clientMac+'    Y    59'),
    diagnostic('nodes','redbox','Show the remote PRP controller in the node table',()=>
      'PRP Channel 1 Node Table\nMac Address       Type  Dyn  TTL\n'+controllerMac+'    dan   Y    59'),
    diagnostic('ingress','redbox','Snapshot PRP channel 1 ingress counters',counterSnapshot),
    diagnostic('read-batch','workstation','Run five fresh read-only controller requests',(state,history)=>{
      const batch = history.filter(event => event.diagnosticId === 'read-batch').length+1;
      const replies = lanAUp(state) || lanBUp(state) ? readsPerBatch : 0;
      return 'Read batch '+batch+' · '+replies+'/'+readsPerBatch+' controller responses received. '+
        (replies ? 'The workstation received one fresh sample per request.' : 'All requests timed out.');
    }),
  ],
  checks:[
    check('baseline','Identify the failed path while controller traffic continues',(_state,history)=>
      measuredBatch(operatingPeriods(history)[0],state=>state.lanBLead==='b-park','channel','trace'),
    'The workstation received five replies over LAN A while Gi1/2 was down. LAN B and the duplicate discard count did not advance.',
    'With the jumper in its original position, trace it, check PRP channel 1, and take ingress snapshots before and after a fresh workstation batch.'),
    check('duplicate-discard','Prove both separate LANs carry replies and the RedBox discards duplicates',(_state,history)=>
      operatingPeriods(history).some(period=>measuredBatch(period,dualAttached,'channel','vdan')),
    'Both LAN ingress counts increased by five. Five unique replies passed and five duplicate copies were discarded. The workstation appears as a virtual doubly attached node.',
    'Patch to B-LIVE and bring LAN A into service. Read channel 1 and the VDAN table, then compare ingress snapshots around a fresh batch.'),
    check('lan-b-only','Demonstrate uninterrupted reads using only LAN B',(_state,history)=>
      operatingPeriods(history).some(period=>measuredBatch(period,state=>!lanAUp(state) && lanBUp(state),'channel')),
    'All five requests completed with LAN A isolated. Only LAN B and the accepted reply count increased.',
    'Isolate LAN A at its test control, check the channel state, and take ingress snapshots before and after a fresh batch.'),
    check('return-to-service','Return LAN A to service and verify both paths again',(state,history)=>
      dualAttached(state) && history.some(event=>event.controlId==='lanA' && event.before==='isolated' && event.value==='in-service') &&
      measuredBatch(operatingPeriods(history).at(-1),dualAttached,'channel'),
    'Both members are active again. A fresh batch produced five unique replies and five discarded duplicates.',
    'Return LAN A to service, check both members, and repeat the ingress snapshots around a new workstation batch.'),
  ],
  resources:[
    {label:'Cisco IE 4000, IE 4010 and IE 5000 PRP configuration and channel assignments',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/industrial/software/configuration/guide/b_prp_ie4k_5k.html'},
    {label:'Cisco CPwE PRP monitoring and troubleshooting',url:'https://www.ciscoventurelabs.com/c/en/us/td/docs/solutions/Verticals/CPwE/5-1/PRP/DIG/CPwE-5-1-PRP-DIG/CPwE-5-1-PRP-DIG4.pdf'},
    {label:'Cisco IE 4000 hardware overview and port layout',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie4000/hardware/installation/guide/xml/b-cisco-ie-4000-hig/m-product-overview.html'},
  ],
});
