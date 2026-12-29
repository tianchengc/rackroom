import { check, control, diagnostic, lab, link, node, option } from './define.js';

const westPort = 'TenGigE0/0/0/4.320';
const eastPort = 'TenGigE0/0/0/5.320';
const oldPeer = 102;
const newPeer = 202;
const scope = [
  'ethernet cfm',
  'domain metro level 3',
  'service pilot down-meps',
  'mep crosscheck',
];
const modes = ['exec','config','config-cfm','config-cfm-dmn','config-cfm-dmn-svc','config-cfm-xcheck'];
const groups = {
  retired:[oldPeer],
  approved:[newPeer],
  both:[oldPeer,newPeer],
  disabled:[],
};
const isApproved = state => state.expectedPeer === 'approved';
const pingCommand = 'ping ethernet cfm domain metro service pilot mep-id '+newPeer+' source interface '+westPort;
const reads = {
  'show ethernet cfm peer meps domain metro service pilot':'peers',
  'show running-config ethernet cfm':'west-config',
  [pingCommand.toLowerCase()]:'loopback',
};

function openCfmConsole(hostname,api) {
  let level = 0;
  let candidate = null;

  function interpret(command) {
    const configured = api.state().expectedPeer;
    const dirty = candidate !== null && candidate !== configured;
    if (command==='?' || command==='help') {
      const operational = Object.keys(reads).map(read=>level ? 'do '+read : read);
      if (!level) return ['configure',...operational].join('\n');
      const available = level===5 ? ['mep-id <id>','no mep-id <id>'] : [scope[level-1]];
      return [...available,'show configuration changes diff','commit','abort','exit','end',...operational].join('\n');
    }
    const read = !level ? command : command.startsWith('do ') && command.slice(3);
    if (Object.hasOwn(reads,read)) return api.inspect(reads[read]);
    if (!level) {
      if (['configure','configure terminal','conf t'].includes(command)) {
        level = 1;
        return 'Configuration session open. Commit to apply candidate changes.';
      }
      return '% Command unavailable in EXEC mode. Type ? for help.';
    }
    if (command==='show configuration changes diff') {
      if (!dirty) return 'No candidate change.';
      const current = groups[configured];
      const next = groups[candidate];
      return [
        ...scope.map((line,index)=>' '.repeat(index)+line),
        ...current.filter(id=>!next.includes(id)).map(id=>'-    mep-id '+id),
        ...next.filter(id=>!current.includes(id)).map(id=>'+    mep-id '+id),
      ].join('\n');
    }
    if (command==='commit') {
      if (!dirty) return '% No uncommitted change.';
      api.apply('expectedPeer',candidate);
      candidate = null;
      return 'Commit complete.';
    }
    if (command==='abort') {
      level = 0;
      candidate = null;
      return 'Candidate changes discarded.';
    }
    if (command==='end' || command==='exit') {
      if (command==='end' || level===1) {
        if (dirty) return '% Commit or abort outstanding candidate changes first.';
        level = 0;
        candidate = null;
      } else level--;
      return '';
    }
    if (level<=scope.length && command===scope[level-1]) {
      level++;
      return '';
    }
    const peer = level===5 && /^(no )?mep-id (102|202)$/.exec(command);
    if (peer) {
      const selected = new Set(groups[candidate ?? configured]);
      const id = Number(peer[2]);
      if (peer[1]) selected.delete(id);
      else selected.add(id);
      candidate = Object.keys(groups).find(key=>groups[key].length===selected.size && groups[key].every(id=>selected.has(id)));
      return '';
    }
    return '% Command outside the CFM context or change scope for this ticket. Type ? for help.';
  }

  return {prompt:()=> 'RP/0/RSP0/CPU0:'+hostname+(level ? '('+modes[level]+')' : '')+'#',interpret};
}

function observedSinceChange(history,...ids) {
  const reading = history.slice(history.findLastIndex(event=>event.controlId==='expectedPeer')+1);
  return ids.every(id=>reading.some(event=>event.diagnosticId===id));
}

export const asr9000CfmLab = lab({
  id:'asr9000-cfm-crosscheck',area:'Carrier Ethernet operations',level:'Professional',kind:'Incident',minutes:12,
  title:'Clear a Carrier Ethernet alarm after a provider-edge swap',
  summary:'Reconcile the received maintenance endpoint with the circuit record and confirm that the customer circuit is still carrying traffic.',
  ticket:'The NOC reports a continuity alarm on the PILOT Ethernet circuit after PE-EAST was replaced overnight. The customer has not reported an outage. Determine whether the alarm is a forwarding failure or a mismatch in the monitoring configuration, make the approved WEST-side correction, and collect final service evidence.',
  constraints:[
    'Ethernet Connectivity Fault Management (CFM) sends continuity-check messages between maintenance endpoints (MEPs). Cross-check compares the endpoints heard with the service’s expected IDs.',
    'Use the signed EAST replacement record and live peer data before editing. Only the PILOT expected peer list on PE-WEST is in scope. Keep cross-check enabled and preserve the service binding, VLANs, and all links.',
    'The PILOT maintenance endpoints face the inter-PE transport. Verify a CFM loopback from PE-WEST and a fresh customer application transaction. FACILITY is the comparison circuit on the same link.',
  ],
  nodes:[
    node('client','PILOT CLIENT','Customer application test source'),
    node('west','PE-WEST','Cisco ASR 9906 · writable IOS XR console','asr-9906'),
    node('east','PE-EAST','Cisco ASR 9910 · replacement record and observed local endpoint','asr-9910'),
    node('server','PILOT APPLICATION','Application response across the customer circuit'),
    node('facility','FACILITY COMPARISON','Independent service and continuity observations'),
  ],
  links:[
    link('client','west','PILOT customer attachment'),
    link('west','east','Metro 10 GbE transport · PILOT VLAN 320 and FACILITY VLAN 420'),
    link('east','server','PILOT application attachment'),
    link('east','facility','FACILITY comparison path'),
  ],
  consoles:{west:{label:'IOS XR',hint:'show ethernet cfm peer meps domain metro service pilot',stackPrompt:true,openSession:openCfmConsole}},
  controls:[{
    ...control('expectedPeer','west','PILOT CFM expected endpoints','retired',
      option('retired','102'),option('approved','202'),option('both','102 and 202'),option('disabled','Cross-check disabled')),
    consoleOnly:true,
  }],
  diagnostics:[
    diagnostic('record','east','Read the approved circuit record and the EAST local endpoint',()=>
      'Circuit record METRO-320: PE-EAST replacement accepted with MEP 202 (MAC 0200.0000.0202). MEP 102 was retired.\n'+
      'Local inventory confirms MEP 202 on '+eastPort+' facing PE-WEST. Domain metro level 3, service pilot, interval 1s.'),
    diagnostic('west-config','west','Read the running CFM cross-check configuration',state=>
      ['ethernet cfm',' domain metro level 3','  service pilot down-meps','   continuity-check interval 1s',
        ...(groups[state.expectedPeer].length ? ['   mep crosscheck',...groups[state.expectedPeer].map(id=>'    mep-id '+id)] : []),
      ].join('\n')),
    diagnostic('peers','west','Read the live PILOT peer and the current CFM alarm',state=>{
      const ids = groups[state.expectedPeer];
      const rows = ['Domain metro · level 3 · service pilot','Local Down MEP 101 on '+westPort];
      if (ids.includes(oldPeer)) rows.push('M  102  Missing from cross-check');
      rows.push((ids.length && !ids.includes(newPeer) ? 'U' : '>')+'  202  0200.0000.0202  CCM received at 1s');
      if (!ids.length) rows.push('Cross-check is disabled. The peer is learned, but its ID is no longer enforced.');
      return rows.join('\n');
    }),
    diagnostic('loopback','west','Send five CFM loopbacks from PE-WEST to the approved EAST endpoint',()=>
      'Source MEP 101 on '+westPort+' → target MEP 202 at 0200.0000.0202.\n'+
      '5 loopback messages sent, 5 replies received. This confirms Layer 2 OAM reachability to the EAST endpoint.'),
    diagnostic('application','client','Send a new customer request and record the response',()=>
      'The PILOT client receives a new application response over its original circuit. Customer frames use VLAN 320 across the metro transport.'),
    diagnostic('facility','facility','Verify FACILITY CFM and send a new reference transaction',()=>
      'FACILITY VLAN 420 reports its original expected peer present. A fresh application transaction receives a response over its original path.'),
  ],
  checks:[
    check('diagnose','Distinguish the initial CFM alarm from a failed customer service',(_state,history)=>
      ['record','west-config','peers','application'].every(id=>history.some(event=>event.diagnosticId===id && event.state.expectedPeer==='retired')),
      'The agreed EAST endpoint is sending CCMs while the old expectation remains configured. The customer application still responds.',
      'Capture the replacement record, the WEST running configuration and peers, and a customer transaction before changing the cross-check.'),
    check('crosscheck','Commit the approved expectation and verify the live peer',(state,history)=>
      isApproved(state) && observedSinceChange(history,'west-config','peers'),
      'PE-WEST expects only the approved peer and receives its periodic CCMs. The retired peer no longer causes an alarm.',
      'Commit the replacement ID in the PILOT cross-check, then repeat the running configuration and live peer checks.'),
    check('proof','Collect new OAM, application, and comparison evidence',(state,history)=>
      isApproved(state) && observedSinceChange(history,'loopback','application','facility'),
      'The approved endpoint answers fresh Layer 2 loopbacks. PILOT and the independent FACILITY application both respond.',
      'Run the EAST CFM loopback, PILOT transaction, and FACILITY comparison again after the final commit.'),
  ],
  resources:[
    {label:'Cisco ASR 9000 IOS XR Ethernet OAM configuration',url:'https://www.cisco.com/c/en/us/td/docs/routers/asr9000/software/26xx/interfaces/configuration/guide/b-interfaces-hardware-component-cg-asr9000-26xx/configuring-ethernet-oam.html'},
    {label:'Cisco ASR 9000 Ethernet OAM command reference',url:'https://www.cisco.com/c/en/us/td/docs/routers/asr9000/software/interfaces/command/reference/b-interfaces-hardware-component-cr-asr9000/ethernet-oam-commands.html'},
  ],
});
