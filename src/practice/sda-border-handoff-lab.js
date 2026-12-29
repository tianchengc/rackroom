import { check, control, diagnostic, healthyIf, lab, link, node, option as o } from './define.js';

const campusHandoff = state => state.handoff!=='none';
const peeringUp = state => campusHandoff(state) && state.peerTag==='310';
const forwardRoute = state => peeringUp(state) && state.servicePolicy!=='none';
const returnRoute = state => peeringUp(state) && state.returnPolicy==='campus';
const serviceWorks = state => forwardRoute(state) && returnRoute(state);
const scoped = state => state.handoff==='campus' && state.servicePolicy==='app';

function observedCurrent(diagnosticId, history) {
  const lastChange = history.findLastIndex(event => event.controlId);
  return history.slice(lastChange+1).some(event => event.diagnosticId===diagnosticId);
}

export const sdaBorderHandoffLab = lab({
  id:'sda-campus-l3-handoff',area:'Controller-managed fabrics',
  title:'Commission a scoped SD-Access Layer 3 handoff',
  summary:'Provision the campus border in Catalyst Center, bring up a matching VRF-aware eBGP peer, and check the application’s return path.',
  ticket:'A campus pilot needs HTTPS access to a reporting server outside its SD-Access fabric. Deploy the approved Layer 3 handoff on the internal fabric border, align the manually managed peer, and verify the service in both directions. Keep the BUILDING virtual network off this handoff and unrelated server prefixes out of the CAMPUS overlay.',
  level:'Architect',kind:'Change',minutes:14,
  constraints:[
    'The CAMPUS and BUILDING virtual networks already have working access ports, endpoint registrations, and fabric forwarding. The border is configured for reachability to known service prefixes through an IP-based transit.',
    'The approved handoff is CAMPUS only. Use VLAN 310, border AS 65010, and peer AS 65020. Catalyst Center provisions the border’s tagged SVI and eBGP settings. Match the 802.1Q tag on the peer’s separate VRF subinterface.',
    'The reporting server is 198.51.100.44. The services network uses the peer’s global routing table. Exchange the server /32 into CAMPUS and the approved 172.20.41.0/24 client prefix back into the services table.',
  ],
  nodes:[
    node('controller','CATALYST CENTER','Fabric provisioning and Layer 3 handoff','catalyst-center'),
    node('campus','FABRIC-EDGE','CAMPUS client and BUILDING isolation probe','c9300'),
    node('border','FABRIC-BORDER','Catalyst 9500 internal border and campus eBGP SVI','c9500-48y4c'),
    node('fusion','SERVICES-PEER','Catalyst 8300 VRF-aware BGP peer','c8300-1n1s-4t2x'),
    node('server','REPORTING','Approved HTTPS endpoint outside the fabric'),
  ],
  links:[
    link('controller','border','Catalyst Center management and provisioning'),
    link('campus','border','SD-Access overlay · endpoint forwarding'),
    link('border','fusion','CAMPUS VRF handoff · 802.1Q and eBGP',healthyIf(peeringUp)),
    link('fusion','server','Shared services · request and reply',healthyIf(serviceWorks)),
  ],
  controls:[
    control('handoff','controller','Provision Layer 3 handoff on FABRIC-BORDER','none',
      o('none','No handoff on this IP transit'),o('campus','CAMPUS on VLAN 310'),o('both','CAMPUS on VLAN 310 and BUILDING on VLAN 320')),
    control('peerTag','fusion','CAMPUS eBGP subinterface tag','311',
      o('311','802.1Q VLAN 311'),o('310','802.1Q VLAN 310')),
    control('servicePolicy','fusion','Service prefixes advertised into the fabric','none',
      o('none','Advertise no services'),o('app','Advertise reporting server 198.51.100.44/32 in CAMPUS'),
      o('any','Advertise services block 198.51.100.0/24 into participating VNs')),
    control('returnPolicy','fusion','Client prefixes installed in the services routing table','none',
      o('none','Keep client routes in their local VRFs'),o('campus','Import 172.20.41.0/24 from CAMPUS')),
  ],
  diagnostics:[
    diagnostic('border-state','border','Compare border SVI, peer tag, and eBGP state',state=>{
      if (!campusHandoff(state)) return 'Underlay and fabric access are healthy. Catalyst Center shows no Layer 3 handoff on FABRIC-BORDER.';
      const building = state.handoff==='both' ? ' BUILDING also has a provisioned handoff on VLAN 320.' : '';
      return peeringUp(state)
        ? 'CAMPUS VLAN 310 matches on both sides. eBGP from AS 65010 to AS 65020 is Established in the CAMPUS VRF.' + building
        : `CAMPUS border SVI uses VLAN 310. The peer subinterface uses VLAN ${state.peerTag}. The physical interface is up, but the BGP neighbor does not establish.${building}`;
    }),
    diagnostic('route-state','fusion','Compare campus forward and services return routes',state=>{
      if (!peeringUp(state)) return 'No new routes have crossed the CAMPUS BGP session. Check the effective border and peer handoff first.';
      const received = state.servicePolicy==='app' ? '198.51.100.44/32' : '198.51.100.0/24';
      const forward = forwardRoute(state) ? `${received} is learned through the border and available to the CAMPUS overlay.` : 'CAMPUS has no route to reporting.';
      const reverse = returnRoute(state)
        ? 'The services table routes 172.20.41.0/24 back through the CAMPUS handoff.'
        : 'The CAMPUS table on the peer has learned 172.20.41.0/24. The services table has no matching return route.';
      return `${forward} ${reverse}`;
    }),
    diagnostic('app-probe','campus','Request the reporting service from the CAMPUS client',state=>{
      if (!forwardRoute(state)) return 'The CAMPUS request has no usable route to the reporting server.';
      if (!returnRoute(state)) return 'The reporting server receives the connection attempt. The reply lacks a return route to 172.20.41.0/24, and the client times out.';
      return 'The CAMPUS client receives HTTP 200. The request leaves through the border and VRF-aware peer, and the reply returns to the client prefix.';
    }),
    diagnostic('negative-probe','campus','Check BUILDING and the adjacent unapproved server',state=>{
      const building = state.handoff==='both' ? 'BUILDING is provisioned on this transit, outside the approved scope.' : 'BUILDING has no handoff on the pilot transit.';
      const adjacent = peeringUp(state) && state.servicePolicy==='any'
        ? 'CAMPUS has a route covering the unapproved server 198.51.100.45.'
        : 'CAMPUS has no route to unapproved server 198.51.100.45.';
      return `${building} ${adjacent}`;
    }),
  ],
  checks:[
    check('established','Verify the scoped CAMPUS eBGP adjacency',(state,history)=>
      state.handoff==='campus' && peeringUp(state) && observedCurrent('border-state',history),
      'CAMPUS is the only provisioned handoff. VLAN 310 matches and its BGP neighbor is established.',
      'Provision CAMPUS on VLAN 310, align the peer tag, and inspect the current border state.'),
    check('routes','Verify the exact service route and the client return route',(state,history)=>
      scoped(state) && serviceWorks(state) && observedCurrent('route-state',history),
      'The reporting /32 is in CAMPUS, and the client /24 is installed in the services table.',
      'Advertise the reporting /32 and import the client /24. Inspect both routing decisions after applying the settings.'),
    check('application','Verify round-trip reporting access',(state,history)=>
      serviceWorks(state) && observedCurrent('app-probe',history),
      'The CAMPUS client received HTTP 200 after the change.',
      'Run the reporting request from the fabric edge after confirming the two routing directions.'),
    check('isolation','Verify approved segmentation and route scope',(state,history)=>
      scoped(state) && serviceWorks(state) && observedCurrent('negative-probe',history),
      'BUILDING has no pilot handoff. CAMPUS reaches the approved /32 without learning the rest of the services block.',
      'Limit the handoff to CAMPUS, advertise only the approved server route, and check both exclusions.'),
  ],
  resources:[
    {label:'Cisco SD-Access design guide and VRF-aware handoff',url:'https://www.cisco.com/c/en/us/td/docs/solutions/CVD/Campus/cisco-sda-design-guide.html'},
    {label:'Cisco Catalyst Center validated SD-Access deployment, internal border, and shared services',url:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/cisco-validated-solution-profiles/validated-profile-sda-deployment.html'},
  ],
});
