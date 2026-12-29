import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const switches = 'https://www.cisco.com/c/en/us/td/docs/dcn/hyperfabric/software/cisco-nexus-hyperfabric-configure-switches.html';
const fabrics = 'https://www.cisco.com/c/en/us/td/docs/dcn/hyperfabric/software/cisco-nexus-hyperfabric-configure-fabrics.html';
const terminology = 'https://www.cisco.com/c/en/us/td/docs/dcn/hyperfabric/software/cisco-nexus-hyperfabric-terminology.html';
const works = state => state.applied && state.lead==='independent';
const observed = (events,...ids) => ids.every(id=>events.some(event=>event.diagnosticId===id));
const fresh = history => history.slice(history.findLastIndex(event=>event.controlId)+1);

export const hyperfabricAccessPortGroupLab = lab({
  id:'hyperfabric-access-port-group',area:'Nexus Hyperfabric operations',level:'Professional',kind:'Change',minutes:12,
  title:'Commission a 50 GbE host without changing its 25 GbE neighbor',
  summary:'Read the HF6100 port group, stage a Hyperfabric blueprint change, and move the host to an independently configurable cage.',
  ticket:'A new storage worker is cabled to a spare SFP56 position next to a live 25 GbE telemetry server. The new NIC is staged for 50 GbE and shows no link. Bring it into the fabric on the approved separate host port while keeping the telemetry server at 25 GbE.',
  constraints:[
    'The HF6100-60L4D service worksheet labels the occupied 25G port and its spare paired port as Group A. Its two ports share a speed setting. The reserved bottom-row SFP56 position is outside the group.',
    'Use the qualified 50 GbE optics and tested duplex patch. The intended host VLAN 216 and endpoint configuration are already approved and available in the fabric blueprint.',
    'Review the port impact in Hyperfabric before pushing. Leave the live 25 GbE telemetry link, its cabling, and the existing spine fabric links in service.',
  ],
  nodes:[
    node('portal','HYPERFABRIC PORTAL','Fabric blueprint, pending changes, and running port state','nexus-hyperfabric'),
    node('leaf','HF6100 ACCESS LEAF','Panel with paired and independent SFP56 positions','hf6100-60l4d'),
    node('worker','NEW STORAGE WORKER','50 GbE NIC and one labeled duplex patch'),
    node('reference','25G TELEMETRY','Production endpoint on the occupied member of Group A'),
    node('spine','FABRIC SPINE','Existing QSFP-DD fabric uplink','hf6100-32d'),
    node('cluster','STORAGE SERVICE','Runs a new integrity-checked transfer over VLAN 216'),
  ],
  links:[
    link('portal','leaf','Management and deployed blueprint state'),
    {...link('worker','leaf','Pilot duplex LC patch',upIf(works)),connected:state=>state.lead!==null},
    link('reference','leaf','Existing 25 GbE access · Group A'),
    link('leaf','spine','Existing 400 GbE fabric link'),
    link('spine','cluster','Existing fabric service attachment'),
  ],
  controls:[
    {...control('draft','portal','Draft 50 GbE host assignment','none',option('none','No pending assignment'),
      option('paired','Group A spare socket · 50 GbE Host'),option('independent','Reserved independent socket · 50 GbE Host')),
    blockReason:state=>state.applied ? 'The reviewed pilot assignment has already been pushed for this ticket.' : ''},
    {...control('applied','portal','Review and push fabric design',false,option(false,'Review pending configuration'),option(true,'Push reviewed pilot port')),
    blockReason:(state,apply)=>{
      if (!apply) return 'Use the current committed revision to verify the deployed state.';
      if (state.draft==='paired') return 'The draft would set both Group A ports to 50 GbE. The live 25 GbE endpoint is outside this change.';
      return state.draft==='independent' ? '' : 'Stage the approved host port and speed before pushing.';
    }},
    patchCable('lead','leaf','Storage worker · duplex fiber at the switch','paired','fiber',
      option('paired','Group A spare socket · paired'),option('independent','Reserved bottom-row socket · independent')),
  ],
  diagnostics:[
    diagnostic('patch-map','leaf','Trace the two candidate sockets and the occupied neighbor',state=>
      `Group A has the live 25 GbE telemetry port and the spare paired socket. The bottom-row socket is independent. The worker lead is ${state.lead==='paired' ? 'in Group A’s spare socket' : state.lead==='independent' ? 'in the reserved bottom-row socket' : 'unplugged'}.`),
    diagnostic('running','portal','Read current roles, link, and port-group speed',state=>
      `Group A stays at 25 GbE. The reserved bottom-row socket is ${state.applied ? 'configured at 50 GbE in the Host role with VLAN 216' : 'unassigned with the previous speed setting'}. Worker link: ${works(state) ? 'up at 50 GbE' : 'down'}.`),
    diagnostic('preview','portal','Read the candidate change and affected ports',state=>{
      if (state.draft==='paired') return 'The draft changes the existing telemetry port and its paired spare to the same 50 GbE speed. The telemetry NIC is fixed at 25 GbE.';
      if (state.draft==='independent') return 'The candidate assigns only the independent bottom-row port to the 50 GbE Host role and VLAN 216. Group A remains at 25 GbE.';
      return 'The running fabric has no pending worker port assignment.';
    }),
    diagnostic('worker','cluster','Run a fresh transfer to the storage worker',state=>works(state)
      ? 'The worker joins VLAN 216 through the approved port. A new integrity-checked storage transfer passes through the existing fabric uplink.'
      : 'The new transfer cannot run. The worker has no live host attachment on the approved port.'),
    diagnostic('telemetry','reference','Verify the production endpoint and its 25 GbE link',()=>
      'The original endpoint still reports 25 GbE and sends a fresh telemetry sample that the collector receives.'),
  ],
  checks:[
    check('preflight','Identify the speed group and review the protected port scope',(_state,history)=>{
      const before = history.filter(event=>event.state?.lead==='paired' && !event.state.applied);
      return observed(before,'patch-map','running','worker','telemetry') &&
        observed(history.filter(event=>event.state?.draft==='independent' && !event.state.applied),'preview');
    },'The baseline identifies the coupled pair and the live 25G link. The reviewed candidate changes only the reserved bottom-row port.',
    'Before moving the lead or pushing, read the patch map and current roles and run both service checks. Stage and inspect the independent port draft.'),
    check('link','Verify the deployed 50 GbE attachment and correct patch',(state,history)=>
      works(state) && observed(fresh(history),'patch-map','running'),
    'The worker link has negotiated 50 GbE on the independent Host port with VLAN 216. The paired 25 GbE group is still intact.',
    'Push the reviewed port configuration, move the lead to the reserved socket, and refresh the physical and running views.'),
    check('traffic','Verify fresh worker traffic and protected 25 GbE telemetry',(state,history)=>
      works(state) && observed(fresh(history),'worker','telemetry'),
    'The worker completes a fresh transfer and the production telemetry sample arrives on the original 25 GbE link.',
    'After the final change, rerun the worker transfer and the live telemetry check.'),
  ],
  resources:[{label:'Cisco Hyperfabric switch configuration and coupled port speeds',url:switches},
    {label:'Cisco Hyperfabric port-group and Host role terminology',url:terminology},
    {label:'Cisco Hyperfabric blueprint review and push workflow',url:fabrics}],
});
