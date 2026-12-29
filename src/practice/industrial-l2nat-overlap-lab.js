import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const model = 'ie-2000-16tc-g-n';
const insidePlc = '192.168.50.10';
const publicHmi = '10.44.90.100';
const insideHmi = '192.168.50.100';
const publicA = '10.44.90.21';
const publicB = '10.44.90.22';
const retiredB = '10.44.90.26';
const vlan = 240;
const macA = '0200.0050.001a';
const macB = '0200.0050.001b';
const repaired = state => state.publicAlias === publicB;
const insideCommand = address => 'inside from host '+insidePlc+' to '+address;
const outsideCommand = 'outside from host '+publicHmi+' to '+insideHmi;

function instanceOutput(name,address) {
  return ['l2nat instance '+name,' fixup : arp, icmp',address && ' '+insideCommand(address),' '+outsideCommand].filter(Boolean).join('\n');
}

function publicProbes(state) {
  return [
    'Supervisory HMI '+publicHmi+' · fresh ICMP probes and observed ARP neighbors',
    state.publicAlias===publicA
      ? publicA+' · two ARP responders ('+macA+' and '+macB+'). Cell A identity is ambiguous.'
      : publicA+' · reply from Cell A PLC · '+macA,
    state.publicAlias===publicB
      ? publicB+' · reply from Cell B PLC · '+macB
      : publicB+' · no ARP response or ICMP reply.',
    state.publicAlias===retiredB
      ? retiredB+' · reply from Cell B PLC · '+macB
      : retiredB+' · no ARP response or ICMP reply.',
  ].join('\n');
}

function statistics(state,history) {
  const address = state.publicAlias;
  const probes = history.slice(history.findLastIndex(event=>event.controlId==='publicAlias')+1)
    .filter(event=>event.diagnosticId==='published-probes').length;
  // Each successful probe contributes one ICMP packet in each direction to these rows.
  const count = address && address!==publicA ? probes : 0;
  return [
    'STATS FOR INSTANCE: CELL-B (IN PACKETS)',
    'PER TRANSLATION STATS (IN PACKETS)',
    'TYPE     DIRECTION SA/DA ORIGINAL IP       TRANSLATED IP     COUNT',
    ...(address ? [
      'INSIDE   INGRESS   DA    '+address.padEnd(17)+insidePlc.padEnd(18)+count,
      'INSIDE   EGRESS    SA    '+insidePlc.padEnd(17)+address.padEnd(18)+count,
    ] : []),
    'OUTSIDE  INGRESS   SA    '+publicHmi.padEnd(17)+insideHmi.padEnd(18)+count,
    'OUTSIDE  EGRESS    DA    '+insideHmi.padEnd(17)+publicHmi.padEnd(18)+count,
  ].join('\n');
}

function execDiagnostic(command,name,prefix) {
  if (['show l2nat instance','show l2nat instance '+name].includes(command)) return prefix+'-instance';
  if (['show l2nat interface','show l2nat interface gi1/1','show l2nat interface gi1/1 '+vlan].includes(command)) return prefix+'-binding';
  if (prefix==='b' && command==='show l2nat statistics') return 'b-statistics';
  return null;
}

function openCellBConsole(hostname,api) {
  const promptSuffix = {user:'>',privileged:'#',config:'(config)#',nat:'(config-l2nat)#'};
  const commonHelp = ['show l2nat instance CELL-B','show l2nat interface Gi1/1 '+vlan,'show l2nat statistics'];
  const help = {
    user:['enable',...commonHelp],privileged:['configure terminal',...commonHelp],
    config:['l2nat instance CELL-B','do <EXEC command>','exit','end'],
    nat:['inside from host <private IP> to <public alias>','no inside from host <private IP> to <public alias>','do <EXEC command>','exit','end'],
  };
  let mode = 'user';

  function interpret(command) {
    if (['?','help'].includes(command)) return help[mode].join('\n');
    if (command==='enable' && mode==='user') { mode = 'privileged'; return ''; }
    if (['configure terminal','conf t'].includes(command) && mode==='privileged') { mode = 'config'; return ''; }
    if (command==='l2nat instance cell-b' && mode==='config') { mode = 'nat'; return ''; }
    if (command==='end' && ['config','nat'].includes(mode)) { mode = 'privileged'; return ''; }
    if (command==='exit') {
      mode = {nat:'config',config:'privileged',privileged:'user',user:'user'}[mode];
      return '';
    }

    const show = command.startsWith('do ') && ['config','nat'].includes(mode) ? command.slice(3) : command;
    if (show!==command || ['user','privileged'].includes(mode)) {
      const id = execDiagnostic(show,'cell-b','b');
      if (id) return api.inspect(id);
    }

    const rule = /^(no )?inside from host (\S+) to (\S+)$/.exec(command);
    if (mode!=='nat' || !rule) return '% Command unavailable in this ticket. Type ? for help.';
    const [,remove,privateAddress,alias] = rule;
    if (privateAddress!==insidePlc || ![publicA,publicB,retiredB].includes(alias)) {
      return '% The ticket covers only the Cell B PLC host rule and the addresses on the change sheet.';
    }
    const current = api.state().publicAlias;
    if (remove && current!==alias) return '% That host translation is not configured.';
    if (!remove && current && current!==alias) return '% Remove the existing host translation before changing its alias.';
    return api.apply('publicAlias',remove ? null : alias).text;
  }

  return {prompt:()=>hostname+promptSuffix[mode],interpret};
}

export const industrialL2NatOverlapLab = lab({
  id:'industrial-l2nat-overlap',area:'Installed industrial switching',level:'Professional',kind:'Change',minutes:12,
  title:'Publish two PLCs that share an IP address',
  summary:'Update one Layer 2 NAT host map on an IE2000 and verify that the HMI still reaches each machine by its own address.',
  ticket:'Cells A and B were supplied with identical programmable logic controller (PLC) addresses. The supervisory human-machine interface (HMI) uses one plant-side address per cell. Cell B was cut over in the HMI address plan, but the IE2000 still publishes its commissioning address. Restore HMI access to Cell B without disrupting Cell A or renumbering either machine.',
  constraints:[
    'Both private cell networks use '+insidePlc+'/24 for their PLC. The unique published aliases are '+publicA+' for Cell A and '+publicB+' for Cell B. Cell B commissioning alias '+retiredB+' must be retired. These aliases are on the plant network.',
    'Each switch has a Layer 2 NAT instance on its Gi1/1 trunk in VLAN '+vlan+'. Its outside host rule presents HMI '+publicHmi+' to its PLC as the local address '+insideHmi+'. Keep both bindings and outside rules in place.',
    'Take a baseline from both PLCs, the Cell B uplink, and the HMI. Update only the inside host rule in CELL-B. Run new HMI probes after the change, then use Layer 2 NAT statistics to confirm incoming and outgoing translation.',
  ],
  nodes:[
    node('cell-b','CELL-B-IE2000','Changed switch · IE-2000-16TC-G-N with Enhanced LAN Base',model),
    node('plc-b','CELL B PLC','Cabinet-local address '+insidePlc+' · OEM label B'),
    node('cell-a','CELL-A-IE2000','Reference switch · IE-2000-16TC-G-N with Enhanced LAN Base',model),
    node('plc-a','CELL A PLC','Cabinet-local address '+insidePlc+' · OEM label A'),
    node('aggregation','SUPERVISORY SWITCH','Shared plant-side VLAN '+vlan),
    node('hmi','SUPERVISORY HMI','Plant-side client '+publicHmi+' · polls unique aliases'),
  ],
  links:[
    link('plc-b','cell-b','Fa1/1 · machine-local connection'),
    link('plc-a','cell-a','Fa1/1 · machine-local connection'),
    link('cell-a','aggregation','Gi1/1 · tagged VLAN '+vlan+' · CELL-A'),
    link('cell-b','aggregation','Gi1/1 · tagged VLAN '+vlan+' · CELL-B',healthyIf(repaired)),
    link('hmi','aggregation','HMI access port · supervisory VLAN '+vlan),
  ],
  consoles:{
    'cell-a':{
      label:'Cisco IOS',readOnly:true,hint:'show l2nat instance CELL-A',help:'show l2nat instance CELL-A\nshow l2nat interface Gi1/1 '+vlan,
      execute(command,_mode,api) {
        const id = execDiagnostic(command,'cell-a','a');
        return id ? api.inspect(id) : '% Command unavailable in this read-only console. Type ? for help.';
      },
    },
    'cell-b':{label:'Cisco IOS',hint:'show l2nat interface Gi1/1 '+vlan,openSession:openCellBConsole},
  },
  controls:[
    {...control('publicAlias','cell-b','CELL-B PLC public alias',retiredB,
      option(retiredB,retiredB+' · commissioning'),option(publicB,publicB+' · Cell B'),option(publicA,publicA+' · Cell A'),option(null,'No inside host rule')),consoleOnly:true},
  ],
  diagnostics:[
    diagnostic('a-local','plc-a','Read Cell A PLC network label',()=> 'Cell A PLC · '+insidePlc+'/24 · '+macA),
    diagnostic('b-local','plc-b','Read Cell B PLC network label',()=> 'Cell B PLC · '+insidePlc+'/24 · '+macB),
    diagnostic('a-instance','cell-a','Read the reference Layer 2 NAT instance',()=>instanceOutput('CELL-A',publicA)),
    diagnostic('b-instance','cell-b','Read the Cell B Layer 2 NAT instance',state=>instanceOutput('CELL-B',state.publicAlias)),
    diagnostic('a-binding','cell-a','Read the reference NAT binding on the uplink',()=>
      'FOLLOWING INSTANCES ARE ATTACHED TO INTERFACE Gi1/1\nINSTANCE ATTACHED TO VLAN '+vlan+'\n'+instanceOutput('CELL-A',publicA)),
    diagnostic('b-binding','cell-b','Read the Cell B NAT binding on the uplink',state=>
      'FOLLOWING INSTANCES ARE ATTACHED TO INTERFACE Gi1/1\nINSTANCE ATTACHED TO VLAN '+vlan+'\n'+instanceOutput('CELL-B',state.publicAlias)),
    diagnostic('b-statistics','cell-b','Read Cell B per-translation statistics',statistics),
    diagnostic('published-probes','hmi','Probe both approved aliases and the commissioning address',publicProbes),
  ],
  checks:[
    check('baseline','Confirm the shared private address and identify the stale published alias',(_state,history)=>{
      const firstChange = history.findIndex(event=>event.controlId==='publicAlias');
      const baseline = history.slice(0,firstChange<0 ? history.length : firstChange);
      return ['a-local','b-local','b-binding','published-probes'].every(id=>baseline.some(event=>event.diagnosticId===id));
    },
    'Both cabinets use the same PLC address. The HMI could reach Cell A and the old Cell B alias, and the Cell B uplink showed the commissioning map.',
    'Before the change, inspect both PLC labels and the Cell B uplink NAT binding, then probe the aliases from the HMI.'),
    check('publish','Verify the revised PLC alias and the existing Cell B uplink binding',(state,history)=>
      repaired(state) && history.slice(history.findLastIndex(event=>event.controlId==='publicAlias')+1).some(event=>event.diagnosticId==='b-binding'),
    'CELL-B is still bound to Gi1/1 in VLAN 240. Its inside host rule publishes the original PLC at the approved alias, and its outside HMI rule is intact.',
    'Replace the old inside host rule in CELL-B and inspect the applied Gi1/1 binding again.'),
    check('service','Prove the approved aliases reach distinct PLCs and retire the commissioning alias',(state,history)=>{
      if (!repaired(state)) return false;
      const evidence = history.slice(history.findLastIndex(event=>event.controlId==='publicAlias')+1);
      const probes = evidence.findIndex(event=>event.diagnosticId==='published-probes');
      return probes>=0 && evidence.slice(probes+1).some(event=>event.diagnosticId==='b-statistics');
    },
    'The HMI reached the two different PLC hardware addresses at the two approved aliases. The old alias did not respond. The Cell B translations handled the request and reply.',
    'After the change, probe the aliases again from the HMI and read the Cell B Layer 2 NAT statistics.'),
  ],
  resources:[
    {label:'Cisco IE 2000 Layer 2 NAT configuration and duplicate IP address example',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie2000/software/release/15_0_2_eb/configuration/guide/scg-ie2000/l2nat.html'},
    {label:'Cisco IE 2000 Layer 2 NAT show commands',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie2000/software/release/15_0_2_eb/command/reference/ie2000_cmdref/cli3.html'},
    {label:'Cisco IE 2000 model and Enhanced LAN Base support',url:'https://www.cisco.com/c/en/us/products/collateral/switches/industrial-ethernet-2000-series-switches/datasheet-c78-730729.html'},
  ],
});
