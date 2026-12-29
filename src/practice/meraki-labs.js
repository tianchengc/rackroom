import { check, control, diagnostic, healthyIf, lab, link, node, option as o, patchCable, upIf } from './define.js';

const merakiDocs = 'https://documentation.meraki.com/SASE_and_SD-WAN/MX/';
const area = 'Meraki branches';

const ispAOnline = state => state.primaryCircuit === 'online';
const backupPatched = state => state.backupLead === 'port4';
const wan2Ready = state => backupPatched(state) && state.wan2Address === 'allocated' && state.wan2Tag === '208';
const originalPreference = state => state.preferred === 'wan1';

function activeUplink(state) {
  if (originalPreference(state)) {
    if (ispAOnline(state)) return 'wan1';
    return wan2Ready(state) ? 'wan2' : null;
  }
  if (wan2Ready(state)) return 'wan2';
  return ispAOnline(state) ? 'wan1' : null;
}

function observedFailover(history) {
  const lastSetup = history.findLastIndex(event => ['backupLead','wan2Address','wan2Tag','preferred'].includes(event.controlId));
  const probes = history.slice(lastSetup + 1).filter(event => event.diagnosticId === 'fresh-flow' &&
    wan2Ready(event.state) && originalPreference(event.state));
  const usedWan2 = probes.findIndex(event => !ispAOnline(event.state) && activeUplink(event.state) === 'wan2');
  return {
    failedOver:usedWan2 >= 0,
    recovered:usedWan2 >= 0 && probes.slice(usedWan2 + 1).some(event => activeUplink(event.state) === 'wan1'),
  };
}

const wanTurnup = lab({
  id:'meraki-wan2-turnup',
  area,
  title:'Turn up the second ISP on a Meraki MX95',
  summary:'Move the backup copper lead, set the carrier handoff, and observe live failover and recovery.',
  ticket:'Commission the backup ISP-B circuit on BRANCH-MX. ISP-A currently serves the branch over fiber. Leave that service in place, then rehearse an ISP-A outage and show that new connections return to ISP-A once it is healthy.',
  constraints:[
    'The MX95 uses automatic SFP/copper pairing. Its boot-time hardware has an SFP in physical port 1, with port 2 empty. Leave the fiber and the pairing mode in place.',
    'Use ISP-B’s documented static addressing and tagged handoff on WAN 2. Preserve WAN 1 as the preferred uplink.',
    'Use new branch connections for the outage and recovery checks. The outage and restoration controls represent the settled results of link monitoring.',
  ],
  level:'Professional',kind:'Change',minutes:12,
  nodes:[
    node('branch','BRANCH-MX','MX95 with dual wired uplinks','mx'),
    node('ispA','ISP-A','Existing fiber carrier'),
    node('ispB','ISP-B','New copper carrier'),
    node('workstation','BRANCH-PC','Branch workstation'),
    node('web','WEB-TEST','Public HTTPS test endpoint'),
    node('dashboard','DASHBOARD','Meraki configuration and monitoring','dashboard'),
  ],
  links:[
    link('workstation','branch','Branch LAN'),
    link('branch','ispA','WAN 1 · SFP+ port 1',upIf(ispAOnline)),
    {...link('branch','ispB','Copper port 3 · inactive WAN 1 partner',()=>'down'),
      connected:state=>state.backupLead==='port3'},
    {...link('branch','ispB','WAN 2 · copper port 4',healthyIf(wan2Ready)),connected:backupPatched},
    link('ispA','web','ISP-A public transit',upIf(ispAOnline)),
    link('ispB','web','ISP-B public transit'),
    link('branch','dashboard','Management reachability',upIf(state=>Boolean(activeUplink(state)))),
  ],
  controls:[
    patchCable('backupLead','branch','ISP-B copper lead','port3','copper',
      o('port3','Copper port 3 · paired with SFP 1'),o('port4','Copper port 4 · WAN 2')),
    control('wan2Address','branch','WAN 2 addressing','dhcp',
      o('dhcp','DHCP'),o('allocated','203.0.113.10/29 · gateway 203.0.113.9'),
      o('wrong','203.0.113.18/29 · gateway 203.0.113.17')),
    control('wan2Tag','branch','WAN 2 handoff tag','untagged',
      o('untagged','Untagged'),o('208','VLAN 208'),o('209','VLAN 209')),
    control('preferred','dashboard','Preferred uplink','wan1',
      o('wan1','WAN 1 · original fiber'),o('wan2','WAN 2 · new copper')),
    control('primaryCircuit','ispA','ISP-A maintenance simulation','online',
      o('online','ISP-A available'),o('outage','Simulate ISP-A fiber outage')),
  ],
  diagnostics:[
    diagnostic('port-status','branch','Inspect WAN port pairing and circuit state',state=>{
      const active = activeUplink(state);
      let backup = 'WAN 2: IP connectivity is not ready. Compare the IP profile and VLAN tag with the carrier handoff.';
      if (state.backupLead === 'port3') backup = 'Port 3: disabled partner of SFP 1. WAN 2 has no carrier.';
      if (state.backupLead === null) backup = 'WAN 2: ISP-B lead is unplugged.';
      if (wan2Ready(state)) backup = active === 'wan2' ? 'WAN 2: active through ISP-B.' : 'WAN 2: ready and awaiting failover.';
      return (ispAOnline(state) ? 'WAN 1: SFP 1 has carrier and Internet connectivity.' : 'WAN 1: SFP 1 lost fiber carrier.') +
        '\n' + backup;
    }),
    diagnostic('carrier-sheet','ispB','Read the ISP-B acceptance sheet',()=>
      'Copper Ethernet handoff. Tagged VLAN 208. Static 203.0.113.10/29, gateway 203.0.113.9. ISP-B’s handoff does not offer DHCP.'),
    diagnostic('fresh-flow','workstation','Open a new HTTPS connection and record its egress',state=>{
      const active = activeUplink(state);
      if (active === 'wan1') return 'WEB-TEST replied. The new connection exited on WAN 1 through ISP-A.';
      if (active === 'wan2') return 'WEB-TEST replied. The new connection exited on WAN 2 through ISP-B.';
      return 'WEB-TEST did not reply. The branch has no eligible Internet uplink.';
    }),
  ],
  checks:[
    check('backup-ready','Commission ISP-B while preserving the primary preference',
      state=>wan2Ready(state) && originalPreference(state),
      'MX95 port 4 has the correct ISP-B handoff and the preferred uplink is still WAN 1.',
      'Patch ISP-B to the eligible copper WAN 2 port, apply the carrier’s static IPv4 and VLAN settings, and retain WAN 1 as preferred.'),
    check('outage-proof','Record a working WAN 2 connection during the ISP-A outage',
      (_state,history)=>observedFailover(history).failedOver,
      'A new connection succeeded through ISP-B with the preferred circuit unavailable.',
      'With ISP-B commissioned, simulate the ISP-A outage and open a new HTTPS connection from BRANCH-PC.'),
    check('recovery-proof','Restore ISP-A and observe new traffic returning to WAN 1',
      (state,history)=>originalPreference(state) && ispAOnline(state) && observedFailover(history).recovered,
      'ISP-A is back in service, new traffic returned to WAN 1, and the backup remains ready.',
      'After recording WAN 2 during the outage, restore ISP-A and open a new HTTPS connection from BRANCH-PC.'),
  ],
  resources:[
    {label:'Cisco Meraki MX75/85/95/105 WAN port pairing and SFP priority',
      url:merakiDocs+'Product_Information/Overviews_and_Datasheets/WAN_Behavior_on_MX75%2F%2F85%2F%2F95%2F%2F105'},
    {label:'Cisco Meraki uplink addressing and status',
      url:merakiDocs+'Operate_and_Maintain/Monitoring_and_Reporting/How_to_Configure_MX_and_Z-Series_Uplink_Settings'},
    {label:'Cisco Meraki connection monitoring and failback',
      url:merakiDocs+'Design_and_Configure/Configuration_Guides/Firewall_and_Traffic_Shaping/Connection_Monitoring_for_WAN_Failover'},
  ],
});

const branchStaff = '10.42.10.0/24';
const branchGuest = '10.42.30.0/24';
const hubApp = '10.70.20.0/24';
const staffAdvertised = state => state.branchExport !== 'none';
const appAdvertised = state => state.hubExport !== 'none';
const coreReturnsStaff = state => ['staff','branch-summary'].includes(state.coreReturn);
const staffAppWorks = state => staffAdvertised(state) && appAdvertised(state) && coreReturnsStaff(state);
const splitTunnel = state => state.defaultRoute === 'local';

const vpnSubnets = lab({
  id:'meraki-auto-vpn-subnets',
  area,
  title:'Deliver one application over split-tunnel Auto VPN',
  summary:'Keep the tunnel up, publish only the approved networks, and trace the application’s return path through the data-center core.',
  ticket:'The branch spoke and data-center hub already show a healthy Auto VPN peer. Give branch staff access to ORDERS-APP over that tunnel. Keep ordinary Internet traffic on the branch ISP and keep the guest and data-center management subnets out of the VPN route exchange.',
  constraints:[
    'The approved VPN subnets are branch staff 10.42.10.0/24 and the data-center application 10.70.20.0/24. Guest is 10.42.30.0/24. An existing guest VLAN group policy blocks access to private services.',
    'DC-CORE is the application server’s default gateway. HUB-MX has a local static route for the application subnet through DC-CORE. Its inside transit IP is 172.20.0.2.',
    'Add only the approved branch return prefix on DC-CORE. The existing peer, hub-list membership, and security policy are already in place.',
  ],
  level:'Professional',kind:'Change',minutes:13,
  nodes:[
    node('staff','STAFF-PC','Branch staff workstation'),
    node('guest','GUEST-CLIENT','Guest VLAN endpoint'),
    node('spoke','BRANCH-MX','Meraki spoke in routed mode','mx'),
    node('hub','HUB-MX','Meraki Auto VPN hub in routed mode','mx'),
    node('core','DC-CORE','Application gateway and return routing','c9500'),
    node('app','ORDERS-APP','Private application test endpoint'),
    node('internet','BRANCH-ISP','Local public Internet path'),
  ],
  links:[
    link('staff','spoke','Staff VLAN 10'),
    link('guest','spoke','Guest VLAN 30'),
    link('spoke','hub','Auto VPN peer established'),
    link('spoke','internet','Direct public egress',healthyIf(splitTunnel)),
    link('hub','core','Routed LAN transit',healthyIf(coreReturnsStaff)),
    link('core','app','Application subnet'),
  ],
  controls:[
    control('branchExport','spoke','Branch local networks in Auto VPN','none',
      o('none','Neither branch VLAN'),o('staff','Staff VLAN only'),o('staff-guest','Staff and guest VLANs')),
    control('defaultRoute','spoke','Use selected hub as default route','hub',
      o('hub','Enabled · full tunnel'),o('local','Disabled · local Internet egress')),
    control('hubExport','hub','Hub local networks in Auto VPN','none',
      o('none','Neither data-center subnet'),o('app','Application subnet only'),
      o('app-management','Application and management subnets')),
    control('coreReturn','core','Return routing for branch traffic','none',
      o('none','Existing default route only'),o('staff',branchStaff+' via 172.20.0.2'),
      o('branch-summary','10.42.0.0/16 via 172.20.0.2'),o('wrong-hop',branchStaff+' via the Internet edge')),
  ],
  diagnostics:[
    diagnostic('peer','spoke','Read Auto VPN peer and destination routes',state=>{
      const appRoute = appAdvertised(state) ? hubApp+' via the Auto VPN hub.' : 'No specific Auto VPN route for '+hubApp+'.';
      const defaultRoute = splitTunnel(state) ? 'Default route through the local ISP.' : 'Default route through HUB-MX.';
      return 'HUB-MX peer is up. '+appRoute+' '+defaultRoute;
    }),
    diagnostic('branch-prefixes','hub','Review the prefixes learned from the branch',state=>{
      if (state.branchExport === 'staff-guest') return 'Learned '+branchStaff+' and '+branchGuest+' from BRANCH-MX.';
      return staffAdvertised(state) ? 'Learned '+branchStaff+' only.' : 'The peer is up. No branch prefixes are enabled for VPN.';
    }),
    diagnostic('return-lookup','core','Look up the reply destination 10.42.10.25',state=>{
      const result = {none:'only the existing default route matches.', staff:branchStaff+' via HUB-MX at 172.20.0.2.',
        'branch-summary':'10.42.0.0/16 via HUB-MX at 172.20.0.2. The route covers more than the approved prefix.',
        'wrong-hop':branchStaff+' via the Internet edge.'};
      return 'DC-CORE lookup for 10.42.10.25: '+result[state.coreReturn];
    }),
    diagnostic('orders','staff','Probe the application and a public site',state=>{
      let orders = 'The private HTTPS request timed out. Check the two VPN advertisements and the core return route.';
      if (staffAppWorks(state)) orders = 'ORDERS-APP replied over Auto VPN.';
      if (appAdvertised(state) && staffAdvertised(state) && !coreReturnsStaff(state)) {
        orders = 'The request reached ORDERS-APP. DC-CORE did not return the reply through HUB-MX.';
      }
      return orders+' The public connection exits through '+(splitTunnel(state) ? 'BRANCH-ISP.' : 'the configured VPN hub.');
    }),
  ],
  checks:[
    check('application','Open ORDERS-APP from staff on a bidirectional VPN path',staffAppWorks,
      'The application’s HTTPS reply returned to STAFF-PC through the same Auto VPN hub.',
      'Advertise the app and staff prefixes, and point DC-CORE’s return lookup for staff to HUB-MX.'),
    check('split-tunnel','Keep ordinary Internet traffic on the branch ISP',splitTunnel,
      'Private application traffic can follow its specific route. The default remains the local Internet uplink.',
      'Remove the hub default-route choice while retaining the selected hub and tunnel.'),
    check('only-approved','Verify the guest stays isolated and both sites export only approved prefixes',
      state=>state.branchExport === 'staff' && state.hubExport === 'app' && state.coreReturn === 'staff',
      'The guest and management prefixes are absent from the VPN exchange, and DC-CORE returns only the approved branch prefix through HUB-MX.',
      'Exclude guest and management from VPN mode and avoid a broad return summary on the core.'),
  ],
  resources:[
    {label:'Cisco Meraki Auto VPN settings and split tunneling',
      url:merakiDocs+'Design_and_Configure/Configuration_Guides/Site-to-site_VPN/Site-to-Site_VPN_Settings'},
    {label:'Cisco Meraki VPN concentrator design and symmetric return routes',
      url:merakiDocs+'Design_and_Configure/Deployment_Guides/VPN_Concentrator_Deployment_Guide'},
  ],
});

export const merakiLabs = [wanTurnup,vpnSubnets];
