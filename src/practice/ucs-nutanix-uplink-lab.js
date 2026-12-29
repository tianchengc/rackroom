import { check, control, diagnostic, healthyIf, lab, link, node, option as o, upIf } from './define.js';

const fabricAOnline = state => state.fabricA==='online';
const clusterOnB = state => state.clusterVlan==='allowed';
const currentFabric = state => fabricAOnline(state) ? 'Fabric A' : 'Fabric B';

function verifiedFailover(diagnosticId, state, history) {
  const lastPolicyChange = history.findLastIndex(event => event.controlId==='clusterVlan');
  const lastIsolation = history.findLastIndex(event => event.controlId==='fabricA' && event.value==='isolated');
  return clusterOnB(state) && lastIsolation>lastPolicyChange && history.slice(lastIsolation+1).some(event =>
    event.diagnosticId===diagnosticId && !fabricAOnline(event.state) && clusterOnB(event.state));
}

function verifiedRestoration(state, history) {
  const lastChange = history.findLastIndex(event => event.controlId);
  return fabricAOnline(state) && clusterOnB(state) && verifiedFailover('cvm-io',state,history) &&
    history.slice(lastChange+1).some(event => event.diagnosticId==='uplink-state');
}

export const ucsNutanixUplinkLab = lab({
  id:'ucs-nutanix-redundant-uplink',area:'Compute and fabric operations',
  title:'Verify Nutanix cluster traffic on a standby UCS uplink',
  summary:'Find a missing cluster VLAN on the standby vNIC, then prove that storage I/O and a guest VM survive a scoped uplink change.',
  ticket:'The AHV pilot host and its Controller VM (CVM) are healthy until the pilot host’s Fabric A uplink fails. The guest network still has a link on Fabric B. Find what stops the CVM from reaching its cluster peers, restore the supported standby path, and verify replicated test I/O and the guest app before returning the primary path to service.',
  level:'Professional',kind:'Change',minutes:13,
  constraints:[
    'The lab shows one AHV host of a four-node UCS X215c M8 cluster. Its paired vNICs lead through different Fabric Interconnects. The virtual switch uses an active-backup bond with Fabric A preferred.',
    'VLAN 210 is the tagged host-and-CVM network. VLAN 310 is the tagged guest network. The upstream switch trunks and the guest VLAN on both vNICs are already provisioned.',
    'Stage the approved VLAN addition on the pilot’s standby vNIC while A is available. Simulate the loss only on the pilot. Another host and the management control plane remain reachable.',
  ],
  nodes:[
    node('ahv','AHV-04','UCS X215c M8 · Nutanix AHV host','ucsx-215c-m8'),
    node('fia','FI-A','Primary host vNIC path','ucs-fi'),
    node('fib','FI-B','Standby host vNIC path','ucs-fi'),
    node('cluster','CVM-CLUSTER','Peer Controller VMs and replicated storage','ucs-nutanix'),
    node('guest','GUEST-APP','Guest endpoint on VLAN 310'),
    node('prism','PRISM','Cluster health and workload view','ucs-nutanix'),
  ],
  links:[
    link('ahv','fia','AHV vNIC A · VLANs 210 and 310',upIf(fabricAOnline)),
    link('ahv','fib','AHV vNIC B · tagged VLANs',healthyIf(clusterOnB)),
    link('fia','cluster','Host and CVM network · VLAN 210'),
    link('fib','cluster','Host and CVM network · VLAN 210'),
    link('fia','guest','Guest network · VLAN 310'),
    link('fib','guest','Guest network · VLAN 310'),
    link('prism','cluster','Management through healthy peers'),
  ],
  controls:[
    control('clusterVlan','fib','Pilot vNIC B tagged VLANs','guest-only',
      o('guest-only','Allow 310 only'),o('allowed','Allow 210 and 310')),
    control('fabricA','fia','Pilot Fabric A uplink simulation','online',
      o('online','Fabric A available'),o('isolated','Simulate loss of pilot vNIC A')),
  ],
  diagnostics:[
    diagnostic('uplink-state','ahv','Compare active uplink, carrier, and allowed VLANs',state=>{
      const aState = fabricAOnline(state) ? 'UP, VLANs 210 and 310' : 'DOWN (simulated loss)';
      const bVlans = clusterOnB(state) ? '210 and 310' : '310 only';
      return `Active-backup bond currently uses ${currentFabric(state)}. vNIC A: ${aState}. vNIC B: UP, VLANs ${bVlans}.`;
    }),
    diagnostic('cvm-io','cluster','Check the pilot CVM peer and run the replicated I/O probe',state=>{
      if (!fabricAOnline(state) && !clusterOnB(state)) return 'The standby vNIC has carrier but the pilot CVM cannot reach its peer on VLAN 210. The replicated write and read-back cannot complete.';
      return `The pilot CVM reaches a peer through ${currentFabric(state)} on VLAN 210. The test write is acknowledged by the peer and its read-back matches.`;
    }),
    diagnostic('guest-service','guest','Read the guest application response and its disk check',state=>{
      if (!fabricAOnline(state) && !clusterOnB(state)) return 'VLAN 310 delivers the request to the guest on Fabric B. The application returns HTTP 503 when its test datastore operation cannot complete.';
      return `The guest returns HTTP 200 and completes its test datastore operation through ${currentFabric(state)}.`;
    }),
    diagnostic('prism-health','prism','Compare Prism access with the pilot node’s status',state=>
      fabricAOnline(state) || clusterOnB(state)
        ? 'Prism responds and the pilot’s Controller VM is reachable from the cluster.'
        : 'Prism responds through a healthy node. The pilot’s Controller VM is unreachable from the remaining nodes.'),
  ],
  checks:[
    check('allowed-vlan','Verify the scoped policy change occurred with the primary available',(state,history)=>{
      const lastPolicyChange = history.findLastIndex(event => event.controlId==='clusterVlan');
      const previousIsolation = history.slice(0,lastPolicyChange).findLast(event => event.controlId==='fabricA');
      return clusterOnB(state) && (!previousIsolation || previousIsolation.value==='online');
    },'Pilot vNIC B allows VLANs 210 and 310. The policy was updated while the pilot still had Fabric A.',
      'Make the approved VLAN addition while Fabric A is available.'),
    check('storage','Verify CVM peer connectivity and replicated I/O on Fabric B',(state,history)=>verifiedFailover('cvm-io',state,history),
      'The pilot CVM reached a peer and completed the I/O probe during simulated isolation of Fabric A.',
      'With the policy in place, isolate the pilot’s Fabric A uplink and run the I/O probe.'),
    check('guest','Verify the guest application on Fabric B',(state,history)=>verifiedFailover('guest-service',state,history),
      'The guest and its datastore responded on Fabric B while the pilot’s Fabric A uplink was isolated.',
      'Run the guest application check during the failover test.'),
    check('restored','Verify restored bond state after the failover test',verifiedRestoration,
      'Both vNICs are available and the bond uses its preferred Fabric A uplink again.',
      'After the failover I/O test, restore Fabric A and read the current bond state.'),
  ],
  resources:[
    {label:'Cisco X-Series Nutanix Intersight Managed Mode deployment guide',url:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/UCS_CVDs/CCHC_Nutanix_IMM.html'},
    {label:'Cisco Compute Hyperconverged X215c M8 All NVMe Node data sheet',url:'https://www.cisco.com/c/en/us/products/collateral/hyperconverged-infrastructure/compute-hyperconverged/x215c-m8-all-nvme-node-ds.html'},
  ],
});
