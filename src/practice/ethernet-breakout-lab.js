import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const aciGuide = 'https://www.cisco.com/c/en/us/td/docs/dcn/aci/apic/5x/layer-2-configuration/cisco-apic-layer-2-networking-configuration-guide-53x/breakout-ports-53x.html';
const opticsGuide = 'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/datasheet-c78-743172.html';
const harnessGuide = 'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/whitepaper-c11-744077.html';
const breakout = state => state.portMode === 'breakout';
const laneThreeUp = state => breakout(state) && state.laneThree === 'dr';

function readAfterChange(history,...ids) {
  const change = history.findLastIndex(event => event.controlId);
  return ids.every(id => history.slice(change+1).some(event => event.diagnosticId===id));
}

export const ethernetBreakoutLab = lab({
  id:'ethernet-dr4-breakout',area:'Ethernet optics and cabling',level:'Professional',kind:'Change',minutes:12,
  title:'Turn up four 100 GbE links from one 400G DR4 port',
  summary:'Verify the parallel single-mode fanout, apply a port-specific breakout profile, and correct a far-end LC connection that fits the wrong optic.',
  ticket:'The test rack needs four independent 100 GbE handoffs from spare ACI leaf access port Eth1/17. The DR4 transceiver and fanout are installed, but the panel labels and current port mode still need verification. Prepare the four links and prove that the assigned test endpoints can exchange traffic.',
  constraints:[
    'LEAF 101 is a Nexus 9332D-GX2B in an ACI 5.3 fabric. Eth1/17 is an unused access port. Scope the APIC breakout policy to leaf 101, port 17. The separate native 400 GbE production link on Eth1/25 stays in service.',
    'The QDD-400G-DR4-S end uses the approved MPO-12 APC single-mode fanout, with four labeled duplex LC/UPC tails at the test rack. The intended far-end optics are QSFP-100G-DR-S. The installed route is 90 m.',
    'Leave the MPO end and the other LC tails connected. The test network and child interface access policies are already approved and are applied to their assigned ports when the four child interfaces exist.',
  ],
  nodes:[
    node('apic','APIC','Leaf access interface selector for the reserved port','apic'),
    node('leaf','LEAF 101','Nexus 9332D-GX2B · Eth1/17 access cage and Eth1/25 production path','n9k-c9332d-gx2b'),
    node('harness','DR4 FANOUT','MPO-12 APC at the DR4 module, four labeled duplex LC tails at the rack','qdd-400g-dr4-s'),
    node('peer','TEST RACK SWITCH','100 GbE QSFP28 cages · assigned QSFP-100G-DR-S endpoint','qsfp-100g-dr-s'),
    node('test','STORAGE TEST ENDPOINT','Sends a fresh storage read/write test through child 3'),
    node('control','CONTROL ENDPOINT','Runs an independent test across child 1 and a trace across the separate production path'),
  ],
  links:[
    link('apic','leaf','Access interface policy · leaf 101 only'),
    link('leaf','harness','Eth1/17 QDD-400G-DR4-S · MPO-12 APC'),
    link('harness','peer','Duplex LC tails 1, 2, and 4',upIf(breakout)),
    {...link('harness','peer','Tail 3 in the 100GBASE-LR4 spare cage',() => 'degraded'),connected:state => state.laneThree==='lr4'},
    {...link('harness','peer','Tail 3 in the assigned 100GBASE-DR cage',upIf(laneThreeUp)),connected:state => state.laneThree==='dr'},
    link('peer','test','Child 3 storage path',upIf(laneThreeUp)),
    link('peer','control','Independent child 1 test',upIf(breakout)),
    link('leaf','control','Separate production test · Eth1/25 remains native 400 GbE'),
  ],
  controls:[
    control('portMode','apic','Leaf 101 Eth1/17 interface policy','native',
      option('native','Single native 400 GbE parent'),option('breakout','Break out into 4 × 100 GbE access subports')),
    patchCable('laneThree','peer','Duplex LC tail 3 at the test rack','lr4','fiber',
      option('lr4','Eth1/50 · 100GBASE-LR4 spare'),option('dr','Eth1/51 · assigned 100GBASE-DR')),
  ],
  diagnostics:[
    diagnostic('port-plan','apic','Read the approved selector and current parent port policy',state =>
      'Leaf 101 Eth1/17 is reserved for the four test rack circuits. Eth1/25 is a separate in-service 400 GbE interface. '+
      (breakout(state) ? 'The selector for Eth1/17 now applies the 4 × 100 GbE breakout policy.' :
        'The selector for Eth1/17 still applies the native 400 GbE policy. No child interfaces exist.')),
    diagnostic('harness-audit','harness','Trace the optical module and four physical tails',() =>
      'Eth1/17 has a QDD-400G-DR4-S. The approved MPO-12 APC fanout routes each transmit fiber to its paired receive fiber on the four numbered duplex LC ends. The certified 90 m single-mode route meets the DR4 link budget.'),
    diagnostic('tail-three','peer','Trace tail 3 to the far-end transceiver label',state => {
      if (state.laneThree==='dr') return 'Tail 3 reaches Eth1/51 with QSFP-100G-DR-S. This is the approved single-lambda DR endpoint for one DR4 child.';
      if (state.laneThree==='lr4') return 'Tail 3 reaches spare Eth1/50 with QSFP-100G-LR4-S. The duplex LC fits, but LR4 uses four wavelengths and expects a different line signal from a single DR4 child. The cabling plan assigns tail 3 to Eth1/51.';
      return 'Tail 3 is unplugged at the test rack. The MPO trunk and the other three LC tails remain connected.';
    }),
    diagnostic('child-links','leaf','Read operational child ports and link counters',state => {
      if (!breakout(state)) return 'Eth1/17 is a native 400 GbE parent. Eth1/17/1–4 are absent. Eth1/25 remains operational at 400 GbE.';
      const lane = laneThreeUp(state) ? 'Eth1/17/3 is up at 100 GbE, with no new uncorrectable FEC blocks in the sample.' :
        'Eth1/17/3 is down with no Ethernet link lock.';
      return 'Eth1/17/1, /2, and /4 are up at 100 GbE. '+lane+' Eth1/25 remains operational at 400 GbE.';
    }),
    diagnostic('storage-traffic','test','Run a fresh read/write exchange through child 3',state => laneThreeUp(state) ?
      'The storage endpoint completes a new write and matching read back, with ingress and egress counters increasing on Eth1/17/3.' :
      'The storage endpoint cannot complete a write and read exchange over the assigned child 3 path.'),
    diagnostic('control-traffic','control','Test child 1 and the separate production path',state =>
      (breakout(state) ? 'Child 1 completes a fresh upload over Eth1/17/1. ' : 'The child 1 test has no interface under the native parent. ')+
      'The reference flow on Eth1/25 completes over its unchanged 400 GbE path.'),
  ],
  checks:[
    check('baseline','Identify the native parent and the mismatched far-end optic',(_state,history) =>
      ['port-plan','harness-audit','tail-three'].every(id => history.some(event =>
        event.diagnosticId===id && event.state.portMode==='native' && event.state.laneThree==='lr4')),
      'The port plan, harness, and far-end transceiver establish both the native parent state and the wrong endpoint for tail 3.',
      'Inspect the active parent policy, fanout, and current tail 3 optic before making a change.'),
    check('children','Verify four 100 GbE children and the assigned tail', (state,history) =>
      laneThreeUp(state) && readAfterChange(history,'port-plan','tail-three','child-links'),
      'All four 100 GbE child interfaces exist and are up. The corrected tail reaches the assigned DR optic and Eth1/25 is still at 400 GbE.',
      'Apply the scoped breakout, repatch tail 3 to the approved DR cage, and refresh the policy, patch, and interface observations.'),
    check('service','Prove the repaired child and both control paths', (state,history) =>
      laneThreeUp(state) && readAfterChange(history,'storage-traffic','control-traffic'),
      'The storage exchange succeeds on child 3, the child 1 control upload succeeds, and the separate 400 GbE production reference remains reachable.',
      'After the final cable and policy change, repeat the storage and control tests.'),
  ],
  resources:[
    {label:'Cisco APIC breakout ports and supported Nexus 9300 GX2 leaf configurations',url:aciGuide},
    {label:'Cisco 400G QSFP-DD optic data sheet and DR4 interoperability',url:opticsGuide},
    {label:'Cisco parallel-fiber breakout wiring and patch cord examples',url:harnessGuide},
  ],
});
