import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const guide = 'https://www.cisco.com/c/en/us/td/docs/dcn/aci/apic/6x/l3-configuration/cisco-apic-layer-3-networking-configuration-guide-62x/g_shared_l3out/inter-vrf-route-leaking-between-layer-3-Outs.html';
const tac = 'https://www.cisco.com/c/en/us/support/docs/cloud-systems-management/application-policy-infrastructure-controller-apic/218046-troubleshoot-aci-external-forwarding.html';
const dns = '198.51.100.53/32';
const admin = '198.51.100.90/32';
const clients = '10.43.10.0/24';
const returns = state=>state.clientScope==='external';
const dnsWorks = state=>state.routeShare && state.securityShare && returns(state);
const showCommands = {
  'show ip route vrf training:services':'service-rib',
  'show ip route vrf training:apps':'app-rib',
  'show ip route vrf training:guest':'guest-rib',
};

function observed(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

function fresh(history) {
  return history.slice(history.findLastIndex(event=>event.controlId)+1);
}

export const aciSharedL3OutDnsLab = lab({
  id:'aci-shared-l3out-dns',area:'Cisco ACI external routing',level:'Professional',kind:'Change',minutes:14,
  title:'Share one external DNS service between ACI VRFs',
  summary:'Use an existing tenant-scoped contract and exact subnet scopes to share DNS through an L3Out without giving a guest VRF or an adjacent service broader access.',
  ticket:'The application team needs its new App VRF to use the training DNS resolver behind the Services VRF’s L3Out. The resolver already responds from Services. Complete route sharing, external EPG classification across VRFs, and the App subnet’s return advertisement.',
  constraints:[
    'Apps, Services, and Guest are enforced VRFs in the same Training tenant. The Services L3Out learns the exact resolver host '+dns+' and an unrelated admin host '+admin+' over working BGP. The resolver is already classified in SHARED-DNS in Services.',
    'SHARED-DNS provides the existing tenant-scoped DNS contract for UDP and TCP 53. APP-CLIENTS consumes it, and no other VRF consumes it. Edit only the resolver host’s shared route and security scopes and the Apps client bridge-domain subnet '+clients+'.',
    'Keep the external L3Out, BGP, and guest classification in place. Verify the route in each VRF, the installed cross-VRF security identity, the external return route, a fresh DNS query, and both excluded paths.',
  ],
  nodes:[
    node('app','APP CLIENT','Apps VRF · inv.training.example test lookup'),
    node('guest','GUEST TEST CLIENT','Guest VRF · no shared DNS contract'),
    node('leaf','ACI BORDER LEAF','Nexus 93180YC-FX3 · Services L3Out and relevant VRF forwarding','n9k-c93180yc-fx3'),
    node('apic','CISCO APIC','Training tenant’s shared route, subnet scope, and external EPG security','apic-server-m4'),
    node('external','SERVICE ROUTER','Cisco ASR 1001-X · existing Services L3Out eBGP peer','asr1001-x'),
    node('dns','SHARED DNS RESOLVER','Existing reachable DNS in Services · '+dns),
    node('admin','ADJACENT ADMIN SERVICE','Stays outside both the App and Guest routing tables · '+admin),
  ],
  links:[
    link('app','leaf','App bridge domain and its VRF'),
    link('guest','leaf','Independent Guest VRF'),
    link('apic','leaf','APIC applies scoped route and security intent'),
    link('leaf','external','Existing Services L3Out BGP and attached networks'),
    link('external','dns','DNS service path for App clients',healthyIf(dnsWorks)),
    link('external','admin','Existing admin attachment in Services'),
  ],
  consoles:{leaf:{
    label:'ACI NX-OS',readOnly:true,hint:'show ip route vrf Training:Apps',help:Object.keys(showCommands).join('\n'),
    execute:(line,_mode,api)=>Object.hasOwn(showCommands,line) ? api.inspect(showCommands[line]) : '% Type ? for the supported VRF views.',
  }},
  controls:[
    control('routeShare','apic','SHARED-DNS '+dns+' · Shared Route Control Subnet',false,
      option(false,'Disabled'),option(true,'Share this host route')),
    control('securityShare','apic','SHARED-DNS '+dns+' · Shared Security Import Subnet',false,
      option(false,'Disabled'),option(true,'Import this external EPG security identity')),
    control('clientScope','apic','APP-CLIENTS bridge-domain subnet · '+clients,'private',
      option('private','Private to VRF'),option('shared','Shared between VRFs'),option('external','Shared between VRFs and Advertised Externally')),
  ],
  diagnostics:[
    diagnostic('contract','apic','Read the existing DNS contract, scopes, and attachments',state=>[
      'Training · SHARED-DNS provides DNS-ONLY · tenant scope · UDP/53 and TCP/53.',
      'APP-CLIENTS consumes DNS-ONLY. Guest has no relationship to DNS-ONLY.',
      'Resolver '+dns+': External Subnets for the External EPG enabled; Shared Route Control '+(state.routeShare ? 'enabled' : 'disabled')+
        '; Shared Security Import '+(state.securityShare ? 'enabled.' : 'disabled.'),
    ].join('\n')),
    diagnostic('service-rib','leaf','Read DNS, admin, and any shared client route in Services',state=>[
      'IP Route Table for VRF "Training:Services"',
      dns+', best route via 192.0.2.2, BGP external', admin+', best route via 192.0.2.2, BGP external',
      state.clientScope!=='private' ? clients+', shared from Training:Apps' : 'No shared client route for '+clients+'.',
    ].join('\n')),
    diagnostic('app-rib','leaf','Check the Apps VRF for the resolver and excluded routes',state=>[
      'IP Route Table for VRF "Training:Apps"',
      clients+', attached bridge domain',
      state.routeShare ? dns+', shared from Training:Services via the Services border leaf' : 'No route to '+dns+'.',
      'No route to the adjacent admin host '+admin+'.',
    ].join('\n')),
    diagnostic('guest-rib','leaf','Confirm Guest has no shared service route',()=>
      'IP Route Table for VRF "Training:Guest"\nNo route to '+dns+' or '+admin+'. Guest did not consume the shared contract.'),
    diagnostic('security','leaf','Read the resolver’s imported security identity in Apps',state=>{
      if (!state.routeShare) return 'There is no imported resolver route in Apps.';
      if (!state.securityShare) return 'The Apps VRF has the resolver route. The external prefix has no shared security-import identity for the DNS contract.';
      return 'Shared security import assigns '+dns+' to SHARED-DNS. APP-CLIENTS can use the existing UDP and TCP DNS contract.';
    }),
    diagnostic('return','external','Check the externally advertised client subnet',state=>
      returns(state) ? clients+' is received and installed via the Services L3Out border leaf.' :
        'The external BGP session is established. No return route for '+clients+' is advertised from the shared L3Out.'),
    diagnostic('local-query','dns','Verify the DNS service inside its established Services VRF',()=>
      'The existing Services-side test client receives a fresh reply from the training resolver for inv.training.example.'),
    diagnostic('app-query','app','Query the resolver from the Apps client',state=>{
      if (!state.routeShare) return 'There is no resolver route in the Apps VRF.';
      if (!state.securityShare) return 'The resolver route is present, but the imported service prefix has no applicable external EPG contract classification.';
      if (!returns(state)) return 'The resolver receives the request. The ASR has no externally advertised return route to the Apps subnet.';
      return 'The resolver answers a fresh UDP query and a TCP DNS query for inv.training.example from the Apps client.';
    }),
    diagnostic('admin-probe','app','Try the unrelated external admin service from Apps',()=>
      'The Apps client has no route to '+admin+'. The admin prefix stays in the Services VRF.'),
    diagnostic('guest-query','guest','Run a fresh guest query against the same resolver',()=>
      'Guest has no imported resolver route and the query receives no reply.'),
  ],
  checks:[
    check('baseline','Confirm a healthy resolver and missing inter-VRF path',(_state,history)=>{
      const firstChange = history.findIndex(event=>event.controlId);
      const baseline = history.slice(0,firstChange<0 ? history.length : firstChange);
      return observed(baseline,'contract','service-rib','app-rib','return','local-query','app-query');
    },'The resolver works from its own VRF. The contract already exists, but Apps lacks the shared resolver route and the ASR lacks the client return route.',
    'Before editing, compare the contract, Services and Apps routes, external return route, and both DNS tests.'),
    check('routing','Verify exact route sharing and external return advertisement',(state,history)=>
      state.routeShare && returns(state) && observed(fresh(history),'service-rib','app-rib','return'),
    'The resolver host route is in Apps, the client subnet is shared into Services, and the ASR learns the return route.',
    'Enable the resolver host’s shared route and set the Apps subnet to shared and externally advertised. Reread the three routing views.'),
    check('security','Confirm the DNS contract works for Apps only',(state,history)=>
      dnsWorks(state) && observed(fresh(history),'contract','security','app-query','guest-rib','guest-query','admin-probe'),
    'The resolver host inherits the intended shared security identity. New DNS queries work from Apps, while Guest and the admin service stay outside the change.',
    'Enable shared security import for the host, read the contract and imported classification, and run both DNS tests and the excluded admin probe.'),
  ],
  resources:[
    {label:'Cisco APIC Layer 3 guide for inter-VRF route leaking over L3Outs',url:guide},
    {label:'Cisco TAC shared L3Out route, security, and return verification',url:tac},
  ],
});
