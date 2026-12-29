import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const guide = 'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/configuration/routing/ios-xe-17/routing-configuration-guide-17-x/route-leaking-between-vpns-ref/configure-route-leaking.html';
const portal = '10.20.10.40/32';
const admin = '10.20.99.50/32';
const staff = '10.10.20.0/24';
const printer = '10.10.30.0/24';
const edgeReads = {
  'show ip route vrf 10':'staff-rib',
  'show ip route vrf 20':'service-rib',
  'show ip route vrf 30':'guest-rib',
};

const portalRoute = state=>state.intoStaff!=='none';
const staffReturn = state=>state.intoServices!=='none';
const portalWorks = state=>portalRoute(state) && staffReturn(state);
const narrowlyShared = state=>state.intoStaff==='portal' && state.intoServices==='staff';

function observed(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

function afterChange(history) {
  return history.slice(history.findLastIndex(event=>event.controlId)+1);
}

function rendered(state) {
  const lines = ['CAMPUS-HUB · deployed Service VPN route sharing · single-device scope'];
  if (portalRoute(state)) lines.push('VRF 10 imports static routes from VRF 20 · '+(state.intoStaff==='portal' ? 'PORTAL-ONLY' : 'no prefix filter'));
  else lines.push('VRF 10 has no import from VRF 20.');
  if (staffReturn(state)) lines.push('VRF 20 imports static routes from VRF 10 · '+(state.intoServices==='staff' ? 'STAFF-RETURN-ONLY' : 'no prefix filter'));
  else lines.push('VRF 20 has no import from VRF 10.');
  lines.push('VRF 30: no route sharing. The existing WAN overlay policy is unchanged.');
  return lines.join('\n');
}

export const sdwanServiceVpnSharingLab = lab({
  id:'sdwan-service-vpn-sharing',area:'Catalyst SD-WAN overlay operations',level:'Professional',kind:'Change',minutes:13,
  title:'Share one application between Catalyst SD-WAN service VPNs',
  summary:'Leak one service route and its required return route at a single hub, then check that the adjacent service and guest VPN remain isolated.',
  ticket:'The staff training network needs to reach an approved enrollment portal in the local shared-services VPN. The portal and both routing instances are healthy. Configure only the two required imports on the site’s hub and test that the guest network and a separate admin endpoint stay isolated.',
  constraints:[
    'This single-tenant IOS XE SD-WAN hub has three local service VPNs. VPN 10 has static routes for the training subnet '+staff+' and the printer subnet '+printer+'. VPN 20 has static routes for the enrollment portal '+portal+' and the separate admin endpoint '+admin+'. VPN 30 is guest and remains isolated.',
    'Use the prepared service VPN feature on this hub in SD-WAN Manager. Each route import uses Static as its route protocol. Two existing route policies permit exactly the portal host and the staff training subnet. Verify the correct source and destination VPN on each import.',
    'The exercise models the applied import rows and the resulting local routing tables. Preserve the existing overlay, gateway routes, and all guest settings. Collect baseline route and service observations before deploying either import.',
  ],
  nodes:[
    node('manager','SD-WAN MANAGER','Hub-scoped Service VPN profile · directional static imports and route policies','sdwan-manager'),
    node('hub','CAMPUS-HUB','Catalyst 8300 · single-tenant VRFs 10, 20 and 30','c8300-1n1s-4t2x'),
    node('staff','STAFF TRAINING CLIENT','VPN 10 · must reach the enrollment portal only'),
    node('portal','ENROLLMENT PORTAL','VPN 20 · approved service with an independent local probe'),
    node('admin','SHARED-SERVICES ADMIN','VPN 20 · adjacent endpoint outside the approved import'),
    node('guest','GUEST CLIENT','VPN 30 · must still have no portal route'),
  ],
  links:[
    link('manager','hub','Existing management channel · configure and inspect the hub'),
    link('staff','hub','Staff service VPN 10'),
    link('hub','portal','Shared-services VPN 20 · enrollment HTTPS',healthyIf(portalWorks)),
    link('hub','admin','Shared-services VPN 20 · separate admin endpoint'),
    link('guest','hub','Guest service VPN 30 · isolated routing table'),
  ],
  consoles:{hub:{
    label:'Cisco IOS XE',readOnly:true,hint:'show ip route vrf 10',help:Object.keys(edgeReads).join('\n'),
    execute(command,_mode,api) {
      return Object.hasOwn(edgeReads,command) ? api.inspect(edgeReads[command]) : '% Type ? for the supported read-only commands.';
    },
  }},
  controls:[
    control('intoStaff','manager','VPN 10 · import static routes from VPN 20','none',
      option('none','No import'),option('portal','Static · PORTAL-ONLY'),option('all','Static · no prefix filter')),
    control('intoServices','manager','VPN 20 · import static routes from VPN 10','none',
      option('none','No import'),option('staff','Static · STAFF-RETURN-ONLY'),option('all','Static · no prefix filter')),
  ],
  diagnostics:[
    diagnostic('deployed','manager','Read the applied Service VPN imports for this hub',rendered),
    diagnostic('staff-rib','hub','Read the staff routing table and shared-services routes',state=>[
      'Routing Table: 10',`S   ${staff} via 10.10.1.2`, `S   ${printer} via 10.10.1.2`,
      ...(portalRoute(state) ? [`S+  ${portal} via 10.20.1.2 (VRF 20)`] : ['No imported portal route.']),
      ...(state.intoStaff==='all' ? [`S+  ${admin} via 10.20.1.2 (VRF 20)`] : []),
    ].join('\n')),
    diagnostic('service-rib','hub','Read the portal routing table and staff return path',state=>[
      'Routing Table: 20',`S   ${portal} via 10.20.1.2`, `S   ${admin} via 10.20.1.2`,
      ...(staffReturn(state) ? [`S+  ${staff} via 10.10.1.2 (VRF 10)`] : ['No imported staff return route.']),
      ...(state.intoServices==='all' ? [`S+  ${printer} via 10.10.1.2 (VRF 10)`] : []),
    ].join('\n')),
    diagnostic('guest-rib','hub','Check guest routes for the shared services',()=>
      'Routing Table: 30\nC   10.30.20.0/24 is directly connected\nNo portal or admin route from VPN 20 is installed.'),
    diagnostic('local-probe','portal','Check that the enrollment portal answers inside VPN 20',()=>
      'A fresh HTTPS request from the portal’s local test client returns 200 OK in VPN 20.'),
    diagnostic('staff-probe','staff','Request the portal from the staff training subnet',state=>{
      if (!portalRoute(state)) return 'No forward route to '+portal+' exists in staff VPN 10.';
      if (!staffReturn(state)) return 'The request reaches VPN 20, but the response has no route to the staff training subnet.';
      return 'A fresh enrollment request reaches the portal and returns 200 OK to the staff client.';
    }),
    diagnostic('guest-probe','guest','Attempt the same portal request from the guest subnet',()=>
      'VPN 30 has no portal route. The guest request cannot reach the shared-services VPN.'),
    diagnostic('scope-probe','admin','Check the other service and the printer route for scope creep',state=>{
      const adminCheck = state.intoStaff==='all' ? 'Staff has an unapproved route to the admin endpoint.' : 'Staff still has no route to the admin endpoint.';
      const printerCheck = state.intoServices==='all' ? 'Shared services now has an unapproved route to the printer subnet.' : 'The printer subnet remains outside shared services.';
      return adminCheck+' '+printerCheck;
    }),
  ],
  checks:[
    check('baseline','Distinguish a missing inter-VPN path from an offline application',(_state,history)=>{
      const firstChange = history.findIndex(event=>event.controlId);
      return observed(history.slice(0,firstChange<0 ? history.length : firstChange),'deployed','staff-rib','service-rib','local-probe','staff-probe');
    },'The portal serves its local client, but the staff VPN lacks the portal route. The shared-services VPN also lacks a route back to staff.',
    'Before applying any import, read the deployed profile, the staff and services route tables, and both application probes.'),
    check('reachability','Verify the approved portal route and return path',(state,history)=>
      narrowlyShared(state) && observed(afterChange(history),'deployed','staff-rib','service-rib','staff-probe'),
    'The exact portal host route and the exact staff return network are installed in their destination VPNs. A fresh request succeeds.',
    'Apply the two intended static imports with their route policies. Reread the profile and both tables, then run the staff portal request.'),
    check('isolation','Prove the guest and adjacent routes stay isolated',(state,history)=>
      narrowlyShared(state) && observed(afterChange(history),'guest-rib','guest-probe','scope-probe'),
    'Guest still cannot reach the portal. Staff has no admin route and shared services has no printer route.',
    'After applying both filtered imports, check guest routing and reachability and test the extra service and printer route for accidental import.'),
  ],
  resources:[
    {label:'Cisco Catalyst SD-WAN inter-service VPN route leaking and verification',url:guide},
    {label:'Cisco Catalyst SD-WAN route leaking restrictions',url:'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/configuration/routing/ios-xe-17/routing-configuration-guide-17-x/route-leaking-between-vpns-ref/restrictions-for-route-leaking-and-redistribution.html'},
  ],
});
