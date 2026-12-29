import { check, control, diagnostic, lab, link, node, option as o } from './define.js';

const detached = 'detached';
const leafOnly = 'leaf-only';
const hostPort = 'host-port';
const extraTrunk = 'extra-trunk';
const vni = 10340;
const leaves = {
  east: {name:'LEAF-EAST',vlan:340,port:'Ethernet1/11'},
  west: {name:'LEAF-WEST',vlan:348,port:'Ethernet1/12'},
};

function matchesAttachments(left, right) {
  return left.east===right.east && left.west===right.west;
}

function hasHost(attachment) {
  return attachment===hostPort || attachment===extraTrunk;
}

function deployment(history) {
  let draft = {east:detached,west:detached};
  let applied = draft;
  let previewed = false;
  let deployedAt = -1;
  let activity = 'No BUILD-CACHE attachment has been deployed.';

  for (const [index,event] of history.entries()) {
    if (Object.hasOwn(leaves,event.controlId)) {
      draft = {...draft,[event.controlId]:event.value};
      previewed = false;
    } else if (event.diagnosticId==='network-preview') {
      previewed = true;
    } else if (event.controlId==='deploy' && event.value==='switches') {
      activity = 'The change window blocks full-switch deployment. It includes an unrelated OPS-TOOLS change on LEAF-WEST.';
    } else if (event.controlId==='deploy' && event.value==='network') {
      if (!previewed) {
        activity = 'The change ticket requires a fresh BUILD-CACHE preview before deployment.';
      } else if (matchesAttachments(draft,applied)) {
        activity = 'BUILD-CACHE has no pending attachment changes.';
      } else {
        applied = draft;
        deployedAt = index;
        previewed = false;
        activity = 'The selected BUILD-CACHE network deployment completed. OPS-TOOLS is still pending.';
      }
    }
  }

  return {applied,deployedAt,activity};
}

function pendingLines(side, next, previous) {
  const {name,vlan,port} = leaves[side];
  if (next===previous) return `${name}: no BUILD-CACHE changes.`;

  const lines = [`${name}:`];
  if (previous===detached) lines.push(`Add the VLAN ${vlan} mapping to Layer 2 VNI ${vni}.`);
  if (hasHost(next)!==hasHost(previous)) {
    lines.push(hasHost(next) ? `${port}: access VLAN ${vlan}.` : `${port}: remove the BUILD-CACHE access attachment.`);
  }
  if ((next===extraTrunk)!==(previous===extraTrunk)) {
    lines.push(next===extraTrunk
      ? `Ethernet1/48: add VLAN ${vlan} to the OPS-TOOLS trunk.`
      : `Ethernet1/48: remove VLAN ${vlan} from the OPS-TOOLS trunk.`);
  }
  if (next===detached) lines.push(`Remove the VLAN ${vlan} mapping to Layer 2 VNI ${vni}.`);
  return lines.join('\n');
}

function preview(state, history) {
  const {applied} = deployment(history);
  return `Selected network: BUILD-CACHE (Layer 2 VNI ${vni})\n`+
    Object.keys(leaves).map(side=>pendingLines(side,state[side],applied[side])).join('\n');
}

function switchStatus(side, history) {
  const {applied} = deployment(history);
  const {name,vlan,port} = leaves[side];
  const attachment = applied[side];
  if (attachment===detached) return `${name}: the underlay and EVPN control session are up. VNI ${vni} has no local attachment.`;
  const portStatus = hasHost(attachment) ? `up, access VLAN ${vlan}` : 'up, outside BUILD-CACHE';
  const hasBothLeaves = applied.east!==detached && applied.west!==detached;
  const remote = hasBothLeaves ? 'Remote VTEP present for this VNI.' : 'No remote VTEP is participating in this VNI.';
  return `${name}: show nve vni -> ${vni} Up, L2 [${vlan}]. ${port}: ${portStatus}. ${remote}`;
}

function hasApprovedDeployment(state, history) {
  const {applied} = deployment(history);
  return applied.east===hostPort && applied.west===hostPort && matchesAttachments(state,applied);
}

function observedAfterDeploy(diagnosticId, state, history) {
  if (!hasApprovedDeployment(state,history)) return false;
  const {deployedAt} = deployment(history);
  return history.slice(deployedAt+1).some(event=>event.diagnosticId===diagnosticId);
}

export const ndfcVxlanAttachmentLab = lab({
  id:'ndfc-staged-vxlan-attachment',
  area:'Controller-managed fabrics',
  title:'Stage and deploy a Nexus Dashboard VXLAN attachment',
  summary:'Preview a Layer 2 overlay on two leaves, deploy the selected network, and verify application traffic independently of the controller.',
  ticket:'A build worker and cache server have live links on separate leaves. The BUILD-CACHE network exists in Nexus Dashboard, but traffic between the hosts is failing. Attach the approved ports, review the pending changes, deploy only BUILD-CACHE, and verify a cache fetch while the existing OPS-TOOLS service stays reachable.',
  level:'Professional',kind:'Change',minutes:13,
  constraints:[
    'BUILD-CACHE has Layer 2 VNI 10340. The fabric inventory reserves local VLAN 340 at LEAF-EAST and 348 at LEAF-WEST. The hosts share a subnet and need no gateway for this test.',
    'The approved access ports are LEAF-EAST Ethernet1/11 for the worker and LEAF-WEST Ethernet1/12 for the cache. The OPS-TOOLS trunk on LEAF-WEST Ethernet1/48 carries only VLAN 350.',
    'The fabric underlay and BGP EVPN sessions are already healthy. An unrelated OPS-TOOLS change is pending on LEAF-WEST. The ticket requires a preview of the edited attachments and approves individual BUILD-CACHE network deployment.',
  ],
  nodes:[
    node('dashboard','NEXUS DASHBOARD','Manage fabrics · Network attachments','ndfc'),
    node('east-leaf','LEAF-EAST','Nexus 9300 · VTEP and worker access','nexus9300'),
    node('west-leaf','LEAF-WEST','Nexus 9300 · VTEP and cache access','nexus9300'),
    node('worker','WORKER','Build worker · 192.0.2.21'),
    node('cache','CACHE','Cache server · 192.0.2.42'),
    node('tools','OPS-TOOLS','Existing service on the shared trunk'),
  ],
  links:[
    link('dashboard','east-leaf','Controller management'),
    link('dashboard','west-leaf','Controller management'),
    link('east-leaf','west-leaf','VXLAN VNI 10340 over the routed fabric',(_state,history)=>{
      const {applied} = deployment(history);
      return applied.east!==detached && applied.west!==detached ? 'up' : 'down';
    }),
    link('worker','east-leaf','Ethernet1/11 · access'),
    link('west-leaf','cache','Ethernet1/12 · access'),
    link('west-leaf','tools','Ethernet1/48 · OPS-TOOLS trunk'),
  ],
  controls:[
    control('east','dashboard','LEAF-EAST BUILD-CACHE attachment',detached,
      o(detached,'Detached'),o(leafOnly,'Attach VLAN 340 to the leaf only'),o(hostPort,'VLAN 340 and Ethernet1/11')),
    control('west','dashboard','LEAF-WEST BUILD-CACHE attachment',detached,
      o(detached,'Detached'),o(leafOnly,'Attach VLAN 348 to the leaf only'),o(hostPort,'VLAN 348 and Ethernet1/12'),
      o(extraTrunk,'VLAN 348, Ethernet1/12 and Ethernet1/48')),
    control('deploy','dashboard','Deployment action','review',
      o('review','Prepare or review pending changes'),o('network','Deploy the selected BUILD-CACHE network'),
      o('switches','Deploy all pending changes on both switches')),
  ],
  diagnostics:[
    diagnostic('network-preview','dashboard','Preview pending BUILD-CACHE lines',preview),
    diagnostic('switch-preview','dashboard','Compare pending lines in a full-switch preview',(state,history)=>
      `${preview(state,history)}\nLEAF-WEST Ethernet1/48: pending OPS-TOOLS change would remove VLAN 350.`),
    diagnostic('deployment-history','dashboard','Read deployment history and applied attachment state',(state,history)=>{
      const {applied,activity} = deployment(history);
      const status = side => state[side]!==applied[side] ? 'Pending' : applied[side]===detached ? 'Not applicable' : 'Deployed';
      return `${activity}\nLEAF-EAST: ${status('east')}. LEAF-WEST: ${status('west')}.`;
    }),
    diagnostic('east-running','east-leaf','Inspect the running VLAN, access port, and NVE VNI',(_state,history)=>switchStatus('east',history)),
    diagnostic('west-running','west-leaf','Inspect the running VLAN, access port, and NVE VNI',(_state,history)=>switchStatus('west',history)),
    diagnostic('cache-fetch','worker','Resolve the cache with ARP and fetch a test object',(_state,history)=>{
      const {applied} = deployment(history);
      if (!hasHost(applied.east)) return 'The worker has Ethernet carrier. Its ARP request cannot enter BUILD-CACHE from Ethernet1/11.';
      if (!hasHost(applied.west)) return 'The worker sends an ARP request on VLAN 340. The cache server never responds because its access port has no BUILD-CACHE attachment.';
      return '192.0.2.42 resolves to the cache MAC. The cache returns HTTP 200 and the requested object. The endpoint ports use local VLANs 340 and 348 over VNI 10340.';
    }),
    diagnostic('ops-probe','tools','Test the existing service and read the shared trunk',(_state,history)=>{
      const {applied} = deployment(history);
      if (applied.west===extraTrunk) return 'OPS-TOOLS responds on VLAN 350. The trunk also carries VLAN 348, extending BUILD-CACHE to an unapproved switch port.';
      return 'OPS-TOOLS responds on VLAN 350. Ethernet1/48 carries only VLAN 350, and no BUILD-CACHE frames egress this trunk.';
    }),
  ],
  checks:[
    check('selected-deploy','Verify the previewed BUILD-CACHE network deployment',hasApprovedDeployment,
      'The deployed network has the approved per-leaf VLANs and just the two host access attachments.',
      'Stage the two host attachments, preview the selected network, and deploy only BUILD-CACHE.'),
    check('vni-running','Verify the VNI and local access VLAN on both switches',(state,history)=>
      observedAfterDeploy('east-running',state,history) && observedAfterDeploy('west-running',state,history),
      'Both leaves show the running Layer 2 VNI and their local access VLAN after deployment.',
      'Inspect the running VLAN and VNI on each leaf after applying the approved change.'),
    check('cache-reachability','Verify an actual worker-to-cache fetch',(state,history)=>observedAfterDeploy('cache-fetch',state,history),
      'The worker resolved the remote cache and received the object across VXLAN.',
      'Run the cache fetch from the worker after both port attachments are deployed.'),
    check('ops-scope','Verify service continuity and that BUILD-CACHE stays off the shared trunk',(state,history)=>
      observedAfterDeploy('ops-probe',state,history),
      'OPS-TOOLS is reachable on VLAN 350. Its trunk does not carry BUILD-CACHE.',
      'Keep Ethernet1/48 out of the BUILD-CACHE attachment and rerun the OPS-TOOLS probe.'),
  ],
  resources:[
    {label:'Cisco Nexus Dashboard 4.2.1 VXLAN network attachments, preview, and deployment',url:'https://www.cisco.com/c/en/us/td/docs/dcn/nd/4x/articles-421/working-with-fabric-segmentation-and-security-vxlan.html'},
    {label:'Cisco Nexus 9000 VXLAN EVPN forwarding and verification',url:'https://www.cisco.com/c/en/us/support/docs/switches/nexus-9000-series-switches/118978-config-vxlan-00.html'},
  ],
});
