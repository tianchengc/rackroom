import { check, control, diagnostic, lab, link, node, option, patchCable } from './define.js';

const cclPatched = state => state.cclLead==='fabric';
const jumboReady = state => state.cclMtu==='jumbo';
const maintenance = state => state.membership==='disabled';
const changes = ['cclLead','cclMtu','membership'];

function latestActivation(history) {
  return history.findLastIndex(event=>event.controlId==='membership' && event.value==='enabled');
}

function memberJoined(state,history) {
  const lastPatch = history.findLastIndex(event=>event.controlId==='cclLead');
  return !maintenance(state) && cclPatched(state) && latestActivation(history)>lastPatch;
}

function preparedBeforeJoin(history) {
  const enable = latestActivation(history);
  if (enable<0) return false;
  const beforeEnable = history.slice(0,enable);
  const lastChange = beforeEnable.findLastIndex(event=>changes.includes(event.controlId));
  const disabled = beforeEnable.findLastIndex(event=>event.controlId==='membership' && event.value==='disabled');
  const documentedPath = beforeEnable.slice(lastChange+1).some(event=>event.diagnosticId==='switchport' &&
    cclPatched(event.state) && jumboReady(event.state) && maintenance(event.state));
  const provenCapacity = beforeEnable.slice(disabled+1).some(event=>event.diagnosticId==='replay' && maintenance(event.state));
  return documentedPath && provenCapacity;
}

function recordedAfterChanges(history,id) {
  const lastChange = history.findLastIndex(event=>changes.includes(event.controlId));
  return history.slice(lastChange+1).some(event=>event.diagnosticId===id);
}

export const firewallClusterLab = lab({
  id:'secure-firewall-cluster-rejoin',area:'Firewall operations',level:'Architect',kind:'Change',minutes:14,
  title:'Return a Firepower 9300 node to a live cluster',
  summary:'Patch the cluster control link, verify its full packet size, and confirm the rejoined node carries new production flows.',
  ticket:'Restore FW-B after optical maintenance. It remains registered in Firewall Management Center with clustering disabled. FW-A is still the control node and carries production traffic. Move the staged fiber onto the isolated cluster network, validate its switch settings, re-enable FW-B, and prove both cluster health and production service.',
  constraints:[
    'Each Firepower 9300 has one SM-40 running a native Firewall Threat Defense 10.0 instance. Port-channel48 on each chassis has one active 100 GbE QSFP28 physical member in the lab, on a Firepower 2-port 100 GbE network module.',
    'The cluster switch joins the two device-local CCL port channels on one isolated Layer 2 VLAN. FW-B belongs on the switch’s Ethernet1/22, which joins Port-channel148. The connector is compatible with the staging test jack, so carrier alone is insufficient.',
    'The approved cluster control link (CCL) MTU is 9000 bytes. The isolated Cisco Nexus switch uses its 9216-byte jumbo profile for this link. Keep the inside and outside spanned data EtherChannels and their 1500-byte MTU in place.',
    'Replay the approved peak while FW-B is disabled. Allow the cluster to settle after rejoin, confirm a full-size CCL ping, then repeat the HTTPS and bulk transfer checks with both members participating.',
  ],
  nodes:[
    node('client','TRAFFIC TESTER','HTTPS and bulk-transfer replay across the firewall zones'),
    node('upstream','INSIDE SWITCH PAIR','Inside spanned EtherChannel toward both firewalls','nexus9300'),
    node('outside','OUTSIDE SWITCH PAIR','Outside spanned EtherChannel toward both firewalls','nexus9300'),
    node('a','FW-A','Firepower 9300 control node carrying traffic','firepower9300'),
    node('b','FW-B','Firepower 9300 data node with the staged 100 GbE cluster lead','firepower9300'),
    node('ccl','CCL SWITCH','Isolated Layer 2 fabric for device-local cluster EtherChannels','nexus9300'),
    node('fmc','FIREWALL MANAGEMENT CENTER','Per-member management reachability and cluster status','fmc'),
    node('server','PROTECTED SERVICE','Approved HTTPS and bulk-transfer endpoints'),
  ],
  links:[
    link('client','upstream','Inside test traffic'),
    link('upstream','a','FW-A inside data members'),
    link('upstream','b','FW-B inside data members',(state,history)=>memberJoined(state,history) ? 'up' : 'down'),
    link('a','outside','FW-A outside data members'),
    link('b','outside','FW-B outside data members',(state,history)=>memberJoined(state,history) ? 'up' : 'down'),
    link('a','ccl','FW-A device-local CCL'),
    {...link('b','ccl','FW-B device-local CCL',state=>jumboReady(state) ? 'up' : 'degraded'),connected:cclPatched},
    link('a','fmc','FW-A dedicated management'),
    link('b','fmc','FW-B dedicated management'),
    link('outside','server','Outside service path'),
  ],
  controls:[
    patchCable('cclLead','b','FW-B Port-channel48 member fiber','staging','fiber',
      option('staging','Staging optical test jack'),option('fabric','CCL switch Ethernet1/22 · Port-channel148')),
    control('cclMtu','ccl','FW-B CCL switchport MTU','standard',
      option('standard','Default 1500-byte switchport profile'),option('jumbo','Existing 9216-byte jumbo profile on FW-B’s CCL')),
    control('membership','fmc','Clustering on FW-B','disabled',
      option('disabled','Disable clustering · retain registration for maintenance'),option('enabled','Enable clustering · rejoin FW-B')),
  ],
  diagnostics:[
    diagnostic('switchport','ccl','Check the reserved CCL member and its MTU',state=>{
      if (!cclPatched(state)) return 'CCL switch Ethernet1/22 is down. Check where FW-B’s Port-channel48 fiber lands.';
      return jumboReady(state)
        ? 'Ethernet1/22 is up and bundled in device-local Port-channel148 on the isolated CCL VLAN. Switch MTU 9216 accommodates the configured 9000-byte CCL packets.'
        : 'Ethernet1/22 is up and bundled in device-local Port-channel148. Its 1500-byte MTU is smaller than the configured 9000-byte CCL packets.';
    }),
    diagnostic('cluster','fmc','Inspect Cluster Live Status and run CCL Ping',(state,history)=>{
      if (maintenance(state)) return 'FW-A: Control. FW-B: administratively Disabled. Both management addresses respond. CCL Ping between active members is unavailable until FW-B joins.';
      if (!memberJoined(state,history)) return 'FW-A: Control. FW-B is not a cluster participant. Restore the CCL path and issue a fresh Enable Clustering action.';
      return jumboReady(state) ? 'FW-A: Control. FW-B: Data Node. CCL Ping at the configured 9000-byte size succeeds between the two nodes.'
        : 'FW-A: Control. FW-B: Data Node. The 9000-byte CCL Ping fails. A smaller probe succeeds. Membership is up with an MTU warning.';
    }),
    diagnostic('bundles','upstream','Read the inside and outside production EtherChannels',(state,history)=>
      memberJoined(state,history) ? 'Both spanned data EtherChannels show members on FW-A and FW-B collecting and distributing. Both have the original 1500-byte interface MTU.'
        : 'The spanned data EtherChannels are up through FW-A. FW-B data members are not collecting or distributing. Both have the original 1500-byte interface MTU.'),
    diagnostic('replay','client','Replay approved peak and check HTTPS and bulk transfer',(state,history)=>{
      if (!memberJoined(state,history)) return 'FW-A alone handles the 6 Gb/s replay at 64% forwarding utilization, below the site’s 75% limit. HTTPS and bulk transfers succeed. This sample proves single-node headroom only.';
      return jumboReady(state) ? 'After the rejoin settles, HTTPS and bulk transfers meet their targets. New flow ownership appears on FW-A and FW-B, and the 6 Gb/s replay meets the site’s loss target.'
        : 'Small HTTPS requests succeed, but some bulk transfers stall. The CCL switch drops oversized redirected packets when traffic is delivered to the node that does not own the flow.';
    }),
  ],
  checks:[
    check('preflight','Capture safe single-node load and prepare the CCL before rejoin', (state,history)=>
      memberJoined(state,history) && jumboReady(state) && preparedBeforeJoin(history),
    'The replay proved FW-A could hold the peak, and the reserved CCL path was checked at jumbo MTU while FW-B was disabled.',
    'Keep FW-B disabled while you replay peak traffic on FW-A. Check the patched CCL switchport and MTU before re-enabling FW-B.'),
    check('membership','Verify FW-B joined and the full-size CCL probe passes',(state,history)=>
      memberJoined(state,history) && jumboReady(state) && recordedAfterChanges(history,'cluster'),
    'FW-B is active as a data node and the full-size CCL ping succeeds.',
    'Check Cluster Live Status and run CCL Ping after the final rejoin.'),
    check('data-bundles','Verify both production EtherChannels distribute through both nodes',(state,history)=>
      memberJoined(state,history) && recordedAfterChanges(history,'bundles'),
    'Both chassis participate in the original spanned data EtherChannels.',
    'Inspect the upstream data bundles after FW-B joins.'),
    check('service','Verify the application workload with the cluster restored',(state,history)=>
      memberJoined(state,history) && jumboReady(state) && recordedAfterChanges(history,'replay'),
    'The final replay confirms healthy service and new flow ownership on both chassis.',
    'Run the HTTPS and bulk-transfer replay with FW-B active and its full-size CCL path working.'),
  ],
  resources:[
    {label:'Cisco Firepower 4100/9300 cluster deployment, CCL MTU, and rejoin procedure',url:'https://www.cisco.com/c/en/us/td/docs/security/firepower/fxos/clustering/ftd-4100-9300-cluster.html'},
    {label:'Cisco Firepower 9300 chassis and 100 GbE module interfaces',url:'https://www.cisco.com/c/en/us/td/docs/security/firepower/9300/hw/guide/b_install_guide_9300/b_install_guide_9300_chapter_01.html'},
    {label:'Cisco Nexus 9000 Layer 2 MTU configuration',url:'https://www.cisco.com/c/en/us/support/docs/switches/nexus-9000-series-switches/118994-config-nexus-00.html'},
  ],
});
