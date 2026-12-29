import { check, control, diagnostic, lab, link, node, option } from './define.js';

const networks = {
  staging:{vlan:'STAGING_V4', id:920, vn:'STAGING', instance:4099, address:'203.0.113.23', gateway:'203.0.113.1'},
  design:{vlan:'DESIGN_V4', id:220, vn:'DESIGN', instance:4100, address:'198.51.100.23', gateway:'198.51.100.1'},
};
const edgeLocator = '192.0.2.11';

function deployedPort(history) {
  const deployed = history.findLastIndex(event=>event.controlId==='port-action' && event.value==='deploy');
  const changes = deployed<0 ? [] : history.slice(0,deployed);
  const pool = changes.findLast(event=>event.controlId==='port-pool')?.value ?? 'staging';
  const auth = changes.findLast(event=>event.controlId==='port-auth')?.value ?? 'inherit';
  return {deployed,pool,auth};
}

function clientRegistration(history) {
  const port = deployedPort(history);
  const lastRenewal = history.findLastIndex(event=>event.diagnosticId==='renew-lease');
  return lastRenewal>=port.deployed ? networks[port.pool] : null;
}

function sawAfter(history,index,id) {
  return history.slice(index+1).some(event=>event.diagnosticId===id);
}

function approvedPort(state,history) {
  const {deployed,pool,auth} = deployedPort(history);
  return deployed>=0 && pool==='design' && auth==='inherit' && state['port-pool']===pool && state['port-auth']===auth;
}

export const sdaEdgeLab = lab({
  id:'sda-edge-endpoint-registration',area:'Controller-managed fabrics',level:'Professional',kind:'Incident',minutes:12,
  title:'Restore a wired endpoint to the right SD-Access virtual network',
  summary:'Compare the deployed access VLAN with the endpoint registration, then correct one Catalyst Center port assignment and test authorization.',
  ticket:'A managed design workstation on EDGE-01 Gi1/0/18 passes 802.1X and gets an IP address, but the project portal on another fabric edge is unreachable. Find what virtual network the workstation actually joined. Deploy the approved port assignment and prove the workstation is registered and can reach the portal through the DESIGN virtual network.',
  constraints:[
    'EDGE-01 is already managed by Catalyst Center. Both edge switches, the routed underlay, and LISP sessions to CTRL-01 are in service.',
    'The site already has DESIGN_V4 on the DESIGN virtual network and STAGING_V4 on STAGING. Both have working DHCP. The portal lives on a separate DESIGN subnet behind EDGE-02.',
    'Change only Gi1/0/18 on the Port Assignment tab. Keep the site’s inherited Closed Authentication template. Cisco ISE authorizes the managed workstation by EAP-TLS without returning a VLAN override.',
    'There are no other pending port changes. After deployment, reconnect the workstation and renew its lease before checking the new endpoint registration.',
  ],
  nodes:[
    node('workstation','WORKSTATION','Managed design endpoint on Gi1/0/18'),
    node('edge','EDGE-01','Catalyst 9300 fabric edge and anycast gateway','c9300'),
    node('center','CATALYST CENTER','Fabric Sites, Port Assignment, and deployment task','catalyst-center'),
    node('ise','ISE','Workstation 802.1X authorization','ise'),
    node('lisp','CTRL-01','LISP control plane and registered endpoint locations','c9500'),
    node('remote','EDGE-02','Remote Catalyst 9300 fabric edge','c9300'),
    node('portal','PROJECT PORTAL','HTTPS service on a second DESIGN subnet'),
  ],
  links:[
    link('workstation','edge','Gi1/0/18 access link'),
    link('center','edge','Catalyst Center management'),
    link('edge','ise','RADIUS access requests'),
    link('edge','lisp','Routed underlay and LISP control plane'),
    link('remote','lisp','Routed underlay and LISP control plane'),
    link('edge','remote','DESIGN routed VXLAN path',(_state,history)=>clientRegistration(history)===networks.design ? 'up' : 'degraded'),
    link('remote','portal','DESIGN portal subnet'),
  ],
  controls:[
    control('port-pool','center','Gi1/0/18 · VLAN Name (Data)','staging',
      option('staging','STAGING_V4 · STAGING virtual network'),option('design','DESIGN_V4 · DESIGN virtual network')),
    control('port-auth','center','Gi1/0/18 · Authentication Template','inherit',
      option('inherit','Inherit · site Closed Authentication'),option('none','None · admit without 802.1X')),
    control('port-action','center','Port Assignment deployment','review',
      option('review','Review and update the saved port assignment'),option('deploy','Deploy All · only Gi1/0/18 is pending')),
  ],
  diagnostics:[
    diagnostic('underlay','edge','Check management, routed underlay, and LISP sessions',()=>
      `Catalyst Center can manage EDGE-01. Its fabric locator ${edgeLocator} has routed connectivity to EDGE-02 and CTRL-01. The edge’s LISP session to CTRL-01 is established.`),
    diagnostic('deployment','center','Compare saved and deployed port assignments', (state,history)=>{
      const {deployed,pool,auth} = deployedPort(history);
      const deployedNetwork = networks[pool];
      const savedNetwork = networks[state['port-pool']];
      const changed = pool!==state['port-pool'] || auth!==state['port-auth'];
      return `Gi1/0/18 saved data VLAN: ${savedNetwork.vlan}. Deployed: ${deployedNetwork.vlan} (VLAN ${deployedNetwork.id}, ${deployedNetwork.vn} VN). Deployed authentication: ${auth==='inherit' ? 'inherited Closed Authentication' : 'None'}. ${changed ? 'Saved settings differ from runtime. Deploy the port assignment.' : deployed<0 ? 'Current assignment is from the previous task.' : 'The latest deployment task completed.'}`;
    }),
    diagnostic('session','ise','Compare 802.1X authorization with the edge port assignment',(_state,history)=>{
      const port = deployedPort(history);
      const network = networks[port.pool];
      if (port.auth==='none') return `The port is configured with no authentication. An ISE Access-Accept is no longer required for access to ${network.vn}.`;
      if (!clientRegistration(history)) return `Gi1/0/18 still inherits Closed Authentication. Reconnect the managed workstation to establish a fresh session in ${network.vn}.`;
      return `The workstation’s EAP-TLS session is authorized on Gi1/0/18. ISE returned no VLAN override. The deployed ${network.vlan} port assignment places the session in ${network.vn}.`;
    }),
    diagnostic('renew-lease','workstation','Reconnect the managed workstation and renew its DHCP lease',(_state,history)=>{
      const port = deployedPort(history);
      const network = networks[port.pool];
      const session = port.auth==='inherit' ? '802.1X authorized.' : 'The port admitted the client without requiring 802.1X.';
      return `${session} DHCP ACK: ${network.address}/24. Default gateway: ${network.gateway}. The edge learns the lease on VLAN ${network.id}.`;
    }),
    diagnostic('registration','lisp','Read the local IPv4 LISP database and control-plane registration',(_state,history)=>{
      const network = clientRegistration(history);
      if (!network) return 'There is no current IPv4 registration for the client after the port deployment. Reconnect the workstation and obtain a lease.';
      const prefix = `${network.address}/32`;
      return `EDGE-01 IPv4 mapping database: ${prefix} in ${network.vn}, instance ${network.instance}, locally reachable via ${edgeLocator}.\nCTRL-01: ${prefix} registered in instance ${network.instance} from ${edgeLocator}. ${network.vn==='DESIGN' ? 'This matches the expected virtual network and edge locator.' : 'The endpoint has a valid registration in STAGING. DESIGN has no registration for it.'}`;
    }),
    diagnostic('application','workstation','Open the project portal on the other fabric edge',(_state,history)=>{
      const network = clientRegistration(history);
      if (!network) return 'The client has no current lease after the port deployment. The HTTPS request cannot start.';
      return network===networks.design ? 'HTTP 200 from 192.0.2.54. The DESIGN portal is on a different subnet behind EDGE-02. Its reply returned over the DESIGN VXLAN path.'
        : 'The workstation reaches the STAGING gateway. The STAGING virtual network has no route to the DESIGN project portal at 192.0.2.54.';
    }),
    diagnostic('unknown-endpoint','edge','Run a simulated unknown endpoint test on Gi1/0/18',(_state,history)=>deployedPort(history).auth==='inherit'
      ? 'The unknown endpoint cannot complete 802.1X. Closed Authentication prevents it from obtaining a DHCP lease or reaching the project portal.'
      : 'The endpoint joins the port’s virtual network and obtains a lease without presenting a certificate.'),
  ],
  checks:[
    check('target-port','Verify the approved port assignment reached EDGE-01',(state,history)=>approvedPort(state,history) &&
      sawAfter(history,deployedPort(history).deployed,'deployment'),
      'The completed Catalyst Center task deployed DESIGN_V4 only on Gi1/0/18 and retained the inherited authentication template.',
      'Set Gi1/0/18 to the DESIGN data VLAN, retain inherited Closed Authentication, deploy the saved assignment, and check the task.'),
    check('endpoint-map','Verify DHCP and the current DESIGN endpoint registration',(state,history)=>{
      const renewal = history.findLastIndex(event=>event.diagnosticId==='renew-lease');
      return approvedPort(state,history) && renewal>deployedPort(history).deployed && sawAfter(history,renewal,'registration');
    },'The new DESIGN lease has a matching IPv4 EID at EDGE-01 and a registered location on CTRL-01.',
      'After deploying the port assignment, reconnect the workstation and renew DHCP. Verify its IPv4 EID and edge locator.'),
    check('design-path','Verify the remote portal across the fabric',(state,history)=>{
      const renewal = history.findLastIndex(event=>event.diagnosticId==='renew-lease');
      return approvedPort(state,history) && renewal>deployedPort(history).deployed &&
        sawAfter(history,renewal,'application') && sawAfter(history,deployedPort(history).deployed,'underlay');
    },'The routed underlay is healthy and the DESIGN client receives an HTTPS response from the other fabric edge.',
      'Check the underlay and repeat the portal request after the workstation obtains its new DESIGN lease.'),
    check('authorization','Verify that the closed-access policy still applies',(state,history)=>{
      const renewal = history.findLastIndex(event=>event.diagnosticId==='renew-lease');
      return approvedPort(state,history) && renewal>deployedPort(history).deployed &&
        sawAfter(history,renewal,'session') && sawAfter(history,deployedPort(history).deployed,'unknown-endpoint');
    },'The managed workstation remains authorized and an unknown endpoint cannot obtain a lease on Gi1/0/18.',
    'Inspect the managed endpoint’s session after renewing its lease, and run the unknown endpoint check against the deployed policy.'),
  ],
  resources:[
    {label:'Cisco Catalyst Center SD-Access fabric port assignments and virtual networks',url:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/2-3-7/user_guide/b_cisco_catalyst_center_user_guide_237/b_cisco_dna_center_ug_2_3_7_chapter_01110.html'},
    {label:'Cisco Software-Defined Access Design Guide',url:'https://www.cisco.com/c/en/us/td/docs/solutions/CVD/Campus/cisco-sda-design-guide.html'},
    {label:'Cisco SD-Access Fabric Troubleshooting Guide for wired clients',url:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/dna-center/tech_notes/sda_fabric_troubleshooting/b_cisco_sda_fabric_troubleshooting_guide.html'},
  ],
});
