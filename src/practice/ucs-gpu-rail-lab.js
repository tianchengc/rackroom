import { check, diagnostic, healthyIf, lab, link, node, option as o, patchCable } from './define.js';

const intendedRail = state => state.rank2Lead==='leaf2';

function observedRepair(diagnosticId, state, history) {
  const lastPatch = history.findLastIndex(event => event.controlId==='rank2Lead');
  return intendedRail(state) && history.slice(lastPatch+1).some(event => event.diagnosticId===diagnosticId && intendedRail(event.state));
}

export const ucsGpuRailLab = lab({
  id:'ucs-gpu-backend-rail-repair',area:'Compute and fabric operations',
  title:'Repair a 400G GPU backend rail',
  summary:'Trace a live fiber on the wrong leaf, move one GPU NIC to its assigned rail, and verify a two-host collective.',
  ticket:'A replacement UCS C885A M8 reaches its management and workload networks, but two-host training fails at collective initialization. Use the backend port map to identify the mispatched 400G NIC, correct one lead, and prove that the affected GPU rank reaches its peer. Verify the collective and confirm the other networks are still reachable.',
  level:'Professional',kind:'Incident',minutes:12,
  constraints:[
    'This rack represents two servers in a two-rail AI POD. For both servers, ConnectX-7 NICs 1, 3, 5, and 7 go to Leaf 1. NICs 2, 4, 6, and 8 go to Leaf 2. Only the affected NICs are shown.',
    'In this rack the rank-2 backend segment uses VLAN 332. BACKEND-2 Ethernet1/18 is preprovisioned for it. Leave healthy peer leads and the leaf VLAN configuration alone.',
    'Test a small two-host all-reduce, which combines the same result across both hosts. The front-end workload network, dedicated out-of-band management, and the first backend rail have their own paths.',
  ],
  nodes:[
    node('gpu','GPU-04','UCS C885A M8 replacement server','ucsc-885a-m8-h23'),
    node('leaf1','BACKEND-1','Nexus 9332D-GX2B · odd NICs','n9k-c9332d-gx2b'),
    node('leaf2','BACKEND-2','Nexus 9332D-GX2B · even NICs','n9k-c9332d-gx2b'),
    node('peer','GPU-03','UCS C885A M8 known-good peer','ucsc-885a-m8-h23'),
    node('frontend','FRONTEND','Workload and job orchestration network'),
    node('oob','MGMT','Dedicated out-of-band management'),
  ],
  links:[
    link('gpu','leaf1','GPU-04 NIC 1 · 400GbE'),
    {...link('gpu','leaf1','GPU-04 NIC 2 · live carrier on wrong rail',()=> 'degraded'),connected:state=>state.rank2Lead==='leaf1'},
    {...link('gpu','leaf2','GPU-04 NIC 2 · 400GbE · VLAN 332',healthyIf(intendedRail)),connected:intendedRail},
    link('leaf1','peer','GPU-03 NIC 1 · 400GbE'),
    link('leaf2','peer','GPU-03 NIC 2 · 400GbE · VLAN 332'),
    link('gpu','frontend','Front-end NIC bond'),
    link('gpu','oob','Dedicated BMC'),
  ],
  controls:[
    patchCable('rank2Lead','gpu','GPU-04 NIC 2 · 400G optical lead','leaf1','fiber',
      o('leaf1','BACKEND-1 Ethernet1/18 · odd rail'),o('leaf2','BACKEND-2 Ethernet1/18 · even rail')),
  ],
  diagnostics:[
    diagnostic('gpu-paths','gpu','Compare NIC 2 carrier and switch port labels',state=>{
      if (!state.rank2Lead) return 'GPU-04 NIC 2 has no carrier. Its lead is unplugged.';
      return intendedRail(state)
        ? 'GPU-04 NIC 2 has 400GbE carrier at BACKEND-2 Ethernet1/18. GPU-03 NIC 2 is on the same leaf and VLAN 332.'
        : 'GPU-04 NIC 2 has 400GbE carrier at BACKEND-1 Ethernet1/18. GPU-03 NIC 2 reaches BACKEND-2. The rack map calls for even NICs on BACKEND-2.';
    }),
    diagnostic('peer-path','gpu','Test an RDMA transfer from NIC 2 to the same-rank peer',state=>{
      if (!state.rank2Lead) return 'The NIC 2 RDMA test has no link.';
      return intendedRail(state)
        ? 'A test RDMA transfer completes between GPU-04 NIC 2 and GPU-03 NIC 2 on BACKEND-2 VLAN 332.'
        : 'NIC 2 has carrier, but the VLAN 332 peer is unreachable from its current switch port.';
    }),
    diagnostic('collective','frontend','Run the two-host all-reduce test',state=>intendedRail(state)
      ? 'Both hosts enter the collective over the backend. All ranks complete and agree on the result.'
      : 'The front end starts the job. The collective times out waiting for the rank-2 backend peer.'),
    diagnostic('other-networks','oob','Check BMC access and the front-end workload endpoint',()=>
      'The dedicated BMC responds and the front-end workload endpoint returns HTTP 200. These probes use separate interfaces from the GPU rail.'),
  ],
  checks:[
    check('rail','Verify the replacement’s rank-2 attachment',intendedRail,
      'GPU-04 NIC 2 is on BACKEND-2 Ethernet1/18 as recorded in the rack map.','Move the NIC 2 lead to the reserved port on BACKEND-2.'),
    check('peer','Verify a fresh same-rank RDMA transfer',(state,history)=>observedRepair('peer-path',state,history),
      'A transfer between the affected NIC and its peer completed on the repaired rail.','Run the NIC 2 peer transfer after moving the lead.'),
    check('job','Verify the collective after the repair',(state,history)=>observedRepair('collective',state,history),
      'Both hosts completed the collective on the repaired backend.','Run the two-host all-reduce test after moving the lead.'),
    check('guardrails','Verify management and front-end access',(state,history)=>observedRepair('other-networks',state,history),
      'The dedicated BMC and front-end workload endpoint both responded after the move.','Check the two independent networks after moving the lead.'),
  ],
  resources:[
    {label:'Cisco AI POD deployment guide and two-rail cabling plan',url:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/UCS_CVDs/cisco_aipod_pure.html'},
    {label:'Cisco UCS C885A M8 hardware overview',url:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/c885A/install/b_c885a-m8-server-hig/m_overview.html'},
  ],
});
