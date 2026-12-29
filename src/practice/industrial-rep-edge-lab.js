import { check, control, diagnostic, lab, link, node, option, patchCable } from './define.js';

const port = 'GigabitEthernet1/2';
const guide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie2000/software/release/15_0_2_eb/configuration/guide/scg-ie2000/swrep.html';
const placed = state=>state.edgeFiber==='secondary';
const protectedRing = state=>placed(state) && state.rep==='edge' && state.admin==='up';
const original = state=>state.edgeFiber==='parked' && state.rep==='unset' && state.admin==='down';
const reads = {
  'show rep topology segment 31':'topology',
  ['show interfaces '+port.toLowerCase()+' rep detail']:'edge-status',
  ['show running-config interface '+port.toLowerCase()]:'edge-config',
};

function execute(line,mode,api) {
  const command = line.replace(/\b(?:gi|gigabitethernet)\s*1\/2\b/g,port.toLowerCase());
  if (['user','privileged'].includes(mode) && Object.hasOwn(reads,command)) return api.inspect(reads[command]);
  if (mode==='interface') {
    if (command==='rep segment 31 edge') return api.apply('rep','edge').text;
    if (command==='shutdown' || command==='no shutdown') return api.apply('admin',command==='shutdown' ? 'down' : 'up').text;
  }
  return '% Command outside the approved secondary port or current mode. Type ? for help.';
}

function readAll(history,ids,stateMatch=()=>true) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id && stateMatch(event.state)));
}

export const industrialRepEdgeLab = lab({
  id:'industrial-rep-secondary-edge',area:'Installed industrial switching',level:'Professional',kind:'Change',minutes:14,
  title:'Restore the secondary link of an industrial REP ring',
  summary:'Stage REP on a shut trunk, reconnect the return fiber, and verify loop protection and industrial traffic when the ring closes.',
  ticket:'A cabinet refresh left the secondary return of an industrial Resilient Ethernet Protocol (REP) ring open. The test cells still report through the primary edge. Rebuild the authorized secondary edge on the new switch port and show that ring protection returns without losing the cell traffic.',
  constraints:[
    'The IE2000 edge has primary Gi1/1 and secondary Gi1/2 on the same ring. Two IE3000 access switches are regular members of segment 31. Their existing links, REP Administrative VLAN 99, and cell VLAN 140 stay in place.',
    'A label-marked duplex fiber from the last cell is parked. Gi1/2 has the correct Layer 2 trunk and is administratively shut. Assign the secondary REP role while shut, reconnect its fiber, and then enable the port. The primary edge and both cells stay in scope for observation only.',
    'Before changing the port, record the open segment, secondary trunk settings, and both cells’ working telemetry. After the return, verify the operational alternate port and fresh reports from both endpoints. The alternate role in this replay is the result of the REP election.',
  ],
  nodes:[
    node('edge','RING EDGE','Cisco IE2000 · primary and secondary ports for segment 31','ie-2000-16tc-g-e'),
    node('cell-a','CELL A SWITCH','Cisco IE3000 · regular member and test-cell access','ie-3000-8tc'),
    node('cell-b','CELL B SWITCH','Cisco IE3000 · last member and secondary return jumper','ie-3000-8tc'),
    node('sampler-a','CELL A SAMPLER','Isolated test process reporting on VLAN 140'),
    node('sampler-b','CELL B SAMPLER','Separate test process reporting on the same ring'),
    node('monitor','TELEMETRY COLLECTOR','Receives both cells over the original upstream path'),
  ],
  links:[
    link('edge','cell-a','Primary Gi1/1 → Cell A Gi1/1 · regular path'),
    link('cell-a','cell-b','Cell A Gi1/2 → Cell B Gi1/1 · existing segment member'),
    {...link('cell-b','edge','Secondary return staged on a parking jack',()=> 'down'),connected:state=>state.edgeFiber==='parked'},
    {...link('cell-b','edge','Cell B Gi1/2 → secondary Gi1/2 · carrier up, REP alternate blocks data in steady state',state=>protectedRing(state) ? 'up' : 'down'),connected:placed},
    link('sampler-a','cell-a','VLAN 140 test-cell port'),
    link('sampler-b','cell-b','VLAN 140 test-cell port'),
    link('edge','monitor','Original upstream telemetry path'),
  ],
  consoles:{edge:{label:'IOS',hint:'show rep topology segment 31',help:Object.keys(reads).join('\n'),
    configHelp:'interface '+port,interfaceHelp:'rep segment 31 edge\nshutdown\nno shutdown',
    configurationInterface:[port.toLowerCase(),'gi1/2'],execute}},
  controls:[
    {...patchCable('edgeFiber','edge','Secondary return fiber · IE2000 end','parked','fiber',
      option('parked','PARK · passive staging jack'),option('secondary','Gi1/2 · secondary edge')),
    blockReason(state,value) {
      if (state.admin==='up') return 'Shut Gi1/2 before moving its return fiber again.';
      if (value==='secondary' && state.rep!=='edge') return 'Assign the secondary REP edge role on Gi1/2 before seating the fiber.';
    }},
    {...control('rep','edge','Gi1/2 REP membership','unset',option('unset','Unassigned'),option('edge','Segment 31 secondary edge')),consoleOnly:true},
    {...control('admin','edge','Gi1/2 administrative state','down',option('down','Shutdown'),option('up','Enabled')),
    consoleOnly:true,blockReason:(state,value)=>value==='up' && (!placed(state) || state.rep!=='edge')
      ? 'Assign segment 31 secondary edge and connect the return fiber before enabling the port.' : undefined},
  ],
  diagnostics:[
    diagnostic('trace','edge','Trace the return jumper and identify the edge sockets',state=>
      'The working primary uses Gi1/1. The Cell B return is '+(placed(state) ? 'seated in Gi1/2.' :
        state.edgeFiber==='parked' ? 'staged on the passive PARK jack.' : 'unplugged at the edge.')),
    diagnostic('topology','edge','Read the segment, primary edge, and alternate path roles',state=>
      'REP Segment 31\nBridge        Port      Edge  Role\nRING-EDGE     Gi1/1     Pri   Open\nCELL-A        Gi1/1           Open\nCELL-A        Gi1/2           Open\nCELL-B        Gi1/1           Open\n'+
      (protectedRing(state) ? 'CELL-B        Gi1/2           Open\nRING-EDGE     Gi1/2     Sec   Alt' :
        'CELL-B        Gi1/2           Fail\nSecondary edge path is open.')),
    diagnostic('edge-config','edge','Read the target trunk and its configured REP role',state=>
      'interface '+port+'\n switchport mode trunk\n switchport trunk allowed vlan 99,140\n '+
      (state.admin==='down' ? 'shutdown' : 'no shutdown')+(state.rep==='edge' ? '\n rep segment 31 edge' : '')),
    diagnostic('edge-status','edge','Compare operational carrier, REP membership, and blocking state',state=>{
      if (state.rep==='unset') return 'REP is disabled on Gi1/2. The configured trunk is administratively down.';
      if (!protectedRing(state)) return 'Gi1/2 is prepared for segment 31 as Secondary Edge. The repair link is still down.';
      return 'Gi1/2 REP enabled\nSegment-id: 31 (Secondary Edge)\nOperational Link Status: TWO_WAY\nPort Role: Alternate\nBlocked VLAN: 1-4094';
    }),
    diagnostic('sample-a','sampler-a','Send a fresh sample from Cell A',()=>
      'A fresh Cell A sample reaches the collector on VLAN 140 through the primary edge.'),
    diagnostic('sample-b','sampler-b','Send a fresh sample from Cell B',state=>
      'A fresh Cell B sample reaches the collector through Cell A. '+(protectedRing(state)
        ? 'Both physical paths exist and REP blocks the alternate loop path.' : 'The existing primary path still forwards with the return open.')),
  ],
  checks:[
    check('baseline','Locate the open return while the primary path carries telemetry',(_state,history)=>{
      const firstChange=history.findIndex(event=>event.controlId);
      return readAll(history.slice(0,firstChange<0 ? history.length : firstChange),['trace','topology','edge-config','sample-a','sample-b'],original);
    },
      'The secondary return was parked and shut, and both cell samples still reached the collector over the primary edge.',
      'With the starting patch in place, trace the return, read the original trunk and REP topology, and test both cell paths.'),
    check('protected','Verify the closed ring and its operational alternate port',(state,history)=>{
      const fresh=history.slice(history.findLastIndex(event=>event.controlId)+1);
      return protectedRing(state) && readAll(fresh,['trace','topology','edge-status']);
    },'The new secondary edge participates in segment 31. The restored path has carrier and REP elected an alternate to prevent a loop.',
    'Stage REP on Gi1/2, connect its return fiber, enable the port, and reread the physical trace and REP states.'),
    check('traffic','Verify fresh telemetry from both cells',(state,history)=>{
      const fresh=history.slice(history.findLastIndex(event=>event.controlId)+1);
      return protectedRing(state) && readAll(fresh,['sample-a','sample-b']);
    },'Both cells’ fresh samples reach the collector while REP protects the closed ring.',
    'After the final port change, send new samples from both cell endpoints.'),
  ],
  resources:[
    {label:'Cisco IE2000 REP edge roles, segments, and show commands',url:guide},
    {label:'Cisco IE3000 REP configuration on industrial trunks',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie3000/software/release/15-0_2_se/configuration/guide/scg_ie3000/swrep.html'},
  ],
});
