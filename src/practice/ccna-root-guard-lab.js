import { check, control, diagnostic, healthyIf, lab, link, node, option as o } from './define.js';

const guarded = state => state.rootGuard==='lab';
const superior = state => state.bpdu==='superior';
const coreRetained = state => state.rootGuard!=='core' && (guarded(state) || !superior(state));
const labForwarding = state => coreRetained(state) && !superior(state);

function replayed(history,id,receiveMode) {
  const policyChange = history.findLastIndex(event => event.controlId==='rootGuard');
  const lastProbe = history.findLastIndex(event => event.controlId==='bpdu' && event.value==='superior');
  return lastProbe>policyChange && history.slice(lastProbe+1).some(event =>
    event.diagnosticId===id && event.state.bpdu===receiveMode && guarded(event.state));
}

export const ccnaRootGuardLab = lab({
  id:'ccna-stp-root-guard',area:'Campus switching',
  title:'Protect a campus spanning-tree root at a lab handoff',
  summary:'Apply Root Guard at a downstream switch handoff, verify that a superior BPDU is contained, and see the port recover.',
  ticket:'A test switch in the training room previously advertised itself as a better spanning-tree root. Preserve the campus root when the test switch sends a superior BPDU again. Keep ordinary lab traffic available once the test is withdrawn. Verify a production workstation that does not use the lab handoff.',
  level:'Associate',kind:'Change',minutes:10,
  constraints:[
    'The isolated validation VLAN uses Rapid PVST+. CORE-1 is the intended root. DIST-1 Te1/1/1 faces the core, and Gi1/0/18 faces the lab switch. The lab switch normally participates in spanning tree.',
    'Change Root Guard only on the designated downstream port. That port carries VLAN 20 only. The test switch can send ordinary BPDUs or replay the approved superior-BPDU example.',
    'Keep the lab port connected. Root-inconsistent is a spanning-tree block. After the test switch stops advertising a superior root, allow the protocol to reconverge before checking the lab service.',
  ],
  nodes:[
    node('core','CORE-1','Approved Rapid PVST+ root for VLAN 20','c9500-48y4c'),
    node('dist','DIST-1','Catalyst distribution and lab-facing port','c9300-48p'),
    node('lab','LAB-SW','Downstream switch and BPDU test source'),
    node('staff','STAFF-PC','Production comparison client on DIST-1'),
    node('portal','PORTAL','Campus HTTPS service across the core uplink'),
  ],
  links:[
    link('core','dist','Te1/1/1 · intended root-facing uplink',healthyIf(coreRetained)),
    link('dist','lab','Gi1/0/18 · designated downstream handoff',healthyIf(labForwarding)),
    link('staff','dist','Staff access port outside the lab handoff'),
    link('core','portal','Campus services'),
  ],
  controls:[
    control('rootGuard','dist','Root Guard attachment','off',
      o('off','Disabled'),o('core','Te1/1/1 · core-facing'),o('lab','Gi1/0/18 · downstream handoff')),
    control('bpdu','lab','Lab switch BPDU replay','ordinary',
      o('ordinary','Ordinary downstream BPDUs'),o('superior','Replay a superior root advertisement')),
  ],
  diagnostics:[
    diagnostic('root-state','dist','Read VLAN 20 root and inconsistent ports',state=>{
      if (state.rootGuard==='core') return 'Te1/1/1 receives superior BPDUs from the intended campus root. Root Guard on the core-facing interface puts this uplink into root-inconsistent.';
      if (superior(state) && !guarded(state)) return 'The advertised root is LAB-SW. Gi1/0/18 has become the root-facing port on DIST-1.';
      if (superior(state)) return 'CORE-1 remains root. Gi1/0/18 has Ethernet carrier and is root-inconsistent for VLAN 20. The lab handoff is blocked.';
      return 'CORE-1 is root, Te1/1/1 is the root port, and Gi1/0/18 is designated and forwarding. No ports are root-inconsistent.';
    }),
    diagnostic('staff-test','staff','Check the production workstation’s portal access',state=>coreRetained(state)
      ? 'STAFF-PC receives HTTP 200 through the core-facing uplink.'
      : 'The current spanning-tree topology diverges from the approved campus path. The production path test cannot confirm normal forwarding.'),
    diagnostic('lab-test','lab','Test the lab client’s access to the campus portal',state=>labForwarding(state)
      ? 'The lab client receives HTTP 200 with Gi1/0/18 forwarding and the campus root retained.'
      : 'The lab client has no verified portal path. Check the spanning-tree root and handoff state.'),
  ],
  checks:[
    check('root','Verify the superior BPDU was contained at the handoff',(state,history)=>
      guarded(state) && replayed(history,'root-state','superior'),
      'While the test BPDU was active, the lab port was root-inconsistent and CORE-1 was still root.',
      'Apply Root Guard to the lab-facing port, replay the superior BPDU, and inspect root and port state.'),
    check('staff','Verify production service during the lab test',(state,history)=>
      guarded(state) && replayed(history,'staff-test','superior'),
      'The production workstation stayed online during the test.',
      'Check the production workstation while the superior BPDU replay is active.'),
    check('recovery','Verify automatic recovery and restored lab access',(state,history)=>
      guarded(state) && labForwarding(state) && replayed(history,'root-state','ordinary') && replayed(history,'lab-test','ordinary'),
      'After ordinary BPDUs resumed, the lab handoff returned to forwarding and the lab client reached the portal.',
      'After the guarded test, withdraw the superior BPDU and check the handoff and lab service again.'),
  ],
  resources:[
    {label:'Cisco IOS XE Catalyst 9300 Root Guard configuration',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/26-x/configuration_guide/lyr2/b_26x_lyr2_9300_cg/configuring_optional_spanning_tree_features.html'},
  ],
});
