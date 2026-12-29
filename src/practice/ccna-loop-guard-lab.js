import { check, control, diagnostic, healthyIf, lab, link, node, option as o, patchCable } from './define.js';

const protectedAlternate = state => state.loopGuard==='alternate';
const bpduLost = state => state.backupLead==='old' && state.fault==='one-way';
const sparePath = state => state.backupLead==='spare';
const safeForwarding = state => !bpduLost(state) || protectedAlternate(state);

function observedFailure(history,id) {
  const policy = history.findLastIndex(event => event.controlId==='loopGuard');
  const outage = history.findLastIndex(event => event.controlId==='fault' && event.value==='one-way');
  return outage>policy && history.slice(outage+1).some(event =>
    event.diagnosticId===id && protectedAlternate(event.state) && bpduLost(event.state));
}

function observedRepair(history,id) {
  const lastPatch = history.findLastIndex(event => event.controlId==='backupLead');
  return history.slice(lastPatch+1).some(event => event.diagnosticId===id && sparePath(event.state));
}

export const ccnaLoopGuardLab = lab({
  id:'ccna-stp-loop-guard',area:'Campus switching',
  title:'Keep an alternate uplink blocked when it stops receiving BPDUs',
  summary:'Simulate one-way BPDU loss, observe Loop Guard, and move the backup fiber to a prepared port.',
  ticket:'ACCESS-1 has two Rapid PVST+ uplinks on the training VLAN. The alternate link can lose incoming BPDUs while Ethernet carrier stays up. Prove that Loop Guard keeps the alternate from forwarding in this condition, then move the alternate fiber to the approved spare and verify normal spanning tree and client traffic.',
  level:'Associate',kind:'Change',minutes:12,
  constraints:[
    'CORE-1 is root. ACCESS-1 uses Te1/1/1 toward CORE-1 and normally keeps Te1/1/2 toward DIST-2 as alternate. The CORE-1 and DIST-2 trunk stays operational during the test.',
    'Enable Loop Guard on ACCESS-1 Te1/1/2 for this validation. Use the replay control to simulate one-way BPDU loss only on the original DIST-2 port after the spanning-tree timer has aged.',
    'DIST-2 Te1/1/8 is an approved spare for the same VLAN and optics. Move only the alternate lead at DIST-2. The healthy primary path must keep the campus portal reachable.',
  ],
  nodes:[
    node('core','CORE-1','Catalyst 9500 · root for VLAN 20','c9500-48y4c'),
    node('dist','DIST-2','Catalyst 9300 · original and prepared fiber terminations','c9300-24t'),
    node('access','ACCESS-1','Catalyst 9300 · root and alternate ports','c9300-24t'),
    node('client','DESK-PC','VLAN 20 access client'),
    node('portal','PORTAL','Campus HTTPS application'),
  ],
  links:[
    link('core','dist','Campus trunk · VLAN 20'),
    link('access','core','ACCESS-1 Te1/1/1 · primary root port'),
    {...link('access','dist','DIST-2 Te1/1/4 · original alternate link',healthyIf(state=>!bpduLost(state))),connected:state=>state.backupLead==='old'},
    {...link('access','dist','DIST-2 Te1/1/8 · approved alternate link'),connected:sparePath},
    link('client','access','VLAN 20 access port'),
    link('core','portal','Campus portal'),
  ],
  controls:[
    control('loopGuard','access','Loop Guard attachment','off',
      o('off','Disabled'),o('alternate','Te1/1/2 · alternate uplink'),o('edge','Gi1/0/10 · desk access port')),
    control('fault','dist','Original Te1/1/4 BPDU test','normal',
      o('normal','Both directions receive BPDUs'),o('one-way','Suppress received BPDUs at ACCESS-1 while keeping carrier')),
    patchCable('backupLead','dist','ACCESS-1 Te1/1/2 alternate fiber lead','old','fiber',
      o('old','DIST-2 Te1/1/4 · original port'),o('spare','DIST-2 Te1/1/8 · approved spare')),
  ],
  diagnostics:[
    diagnostic('alternate-state','access','Compare Ethernet status, BPDU reception, and the STP role',state=>{
      if (state.backupLead===null) return 'Te1/1/2: no carrier during the patch move. Te1/1/1 remains the forwarding root port.';
      if (!bpduLost(state)) {
        const farEnd = sparePath(state) ? 'Te1/1/8' : 'Te1/1/4';
        return `Te1/1/2: carrier up, BPDUs received from DIST-2 ${farEnd}. VLAN 20 role Alternate, discarding under normal spanning tree.`;
      }
      return protectedAlternate(state)
        ? 'Te1/1/2: carrier up, no incoming BPDUs. VLAN 20 is loop-inconsistent and does not forward. The primary root port still receives BPDUs.'
        : 'Te1/1/2: carrier up, no incoming BPDUs. With the BPDU information aged out and no Loop Guard on this port, it becomes designated and forwards, creating a loop through the still-active primary path.';
    }),
    diagnostic('portal-test','client','Request the portal through the primary access path',state=>safeForwarding(state)
      ? 'DESK-PC receives HTTP 200. The primary root port carries the application path.'
      : 'DESK-PC sees intermittent loss during the simulated loop. Both access uplinks are forwarding.'),
  ],
  checks:[
    check('guarded','Verify that Loop Guard blocked an alternate during BPDU loss',(state,history)=>
      protectedAlternate(state) && observedFailure(history,'alternate-state'),
      'With carrier up and BPDUs absent, Loop Guard kept the alternate in loop-inconsistent state.',
      'Enable Loop Guard on Te1/1/2, replay the one-way loss on the original path, and read the alternate state.'),
    check('service','Verify the primary path kept the portal online during the failure',(state,history)=>
      protectedAlternate(state) && observedFailure(history,'portal-test'),
      'The portal responded over the primary path while the affected alternate remained blocked.',
      'Test the portal during one-way loss after Loop Guard is enabled.'),
    check('recover','Verify the spare restored BPDU reception and normal alternate operation',(state,history)=>
      protectedAlternate(state) && sparePath(state) && observedFailure(history,'alternate-state') &&
      observedRepair(history,'alternate-state') && observedRepair(history,'portal-test'),
      'The repaired link receives BPDUs and is an ordinary discarding alternate. The portal still responds.',
      'After testing the guarded failure, move the fiber to the spare and repeat the alternate-state and portal checks.'),
  ],
  resources:[
    {label:'Cisco IOS XE Catalyst 9300 Loop Guard configuration',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/26-x/configuration_guide/lyr2/b_26x_lyr2_9300_cg/configuring_optional_spanning_tree_features.html'},
    {label:'Cisco Campus LAN and WLAN design guide',url:'https://www.cisco.com/c/en/us/td/docs/solutions/CVD/Campus/cisco-campus-lan-wlan-design-guide.html'},
  ],
});
