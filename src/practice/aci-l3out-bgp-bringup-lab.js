import { check, control, diagnostic, healthyIf, lab, link, node, option, patchCable, upIf } from './define.js';

const vrf = 'Operations:Services';
const leafPort = 'Ethernet1/47';
const peerPort = 'TenGigabitEthernet0/0/0';
const leafRid = '10.255.0.101';
const peerRid = '10.255.20.1';
const leafIp = '192.0.2.9';
const peerIp = '192.0.2.10';
const localAs = '65010';
const peerAs = '65120';
const outsideSubnet = '198.51.100.0/24';
const reportsSubnet = '10.60.24.0/24';
const reportsServer = '10.60.24.18';

const carrier = state => state.jumper==='leaf47';
const routedPath = state => carrier(state) && state.nodeProfile==='leaf101' && state.interfaceProfile==='routed';
const bgpUp = state => routedPath(state) && state.remoteAs===peerAs;
const hasReturnRoute = state => bgpUp(state) && state.contract!=='unbound';
const httpsReady = state => hasReturnRoute(state) && state.contract==='https';

const leafCommands = {
  'show interface ethernet1/47':'leaf-link',
  ['show bgp ipv4 unicast summary vrf '+vrf.toLowerCase()]:'leaf-bgp',
  ['show ip route '+outsideSubnet+' vrf '+vrf.toLowerCase()]:'leaf-route',
};
const peerCommands = {
  'show interfaces tengigabitethernet0/0/0':'peer-link',
  'show ip bgp summary':'peer-bgp',
  'show ip route 10.60.24.0':'peer-route',
};

function readOnly(label,commands,hint) {
  return {label,readOnly:true,hint,help:Object.keys(commands).join('\n'),
    openSession(hostname,api) {
      return {prompt:()=>hostname+'#',interpret(command) {
        if (command==='?' || command==='help') return Object.keys(commands).join('\n');
        if (Object.hasOwn(commands,command)) return api.inspect(commands[command]);
        return '% Command unavailable in this read-only console. Use APIC for L3Out configuration.';
      }};
    }};
}

function profile(state) {
  const selector = state.nodeProfile==='leaf101' ? 'pod-1/node-101 · router ID '+leafRid :
    state.nodeProfile==='leaf102' ? 'pod-1/node-102 · outside the reserved path' : 'unassigned';
  const attachment = state.interfaceProfile==='routed' ? leafPort+' · routed interface · '+leafIp+'/30 · untagged' :
    state.interfaceProfile==='svi' ? leafPort+' · SVI · tagged VLAN 340' : 'unassigned';
  return [
    'Tenant Operations · VRF Services · L3Out PARTNER-REPORTS',
    'External routed domain PARTNER-10G · IPv4 BGP enabled',
    'Logical Node Profile: '+selector,
    'Logical Interface Profile: '+attachment,
    'BGP Peer Connectivity Profile: '+(state.remoteAs ? peerIp+' · remote AS '+state.remoteAs+' · directly connected' : 'unassigned'),
    'ACI fabric AS: '+localAs+' · no peer-specific Local AS override',
  ].join('\n');
}

function leafBgp(state) {
  const configured = state.nodeProfile==='leaf101' && state.interfaceProfile!=='unset' && state.remoteAs!==null;
  return [
    'BGP summary information for VRF '+vrf+', address family IPv4 Unicast',
    'BGP router identifier '+leafRid+', local AS number '+localAs,
    'Neighbor        V    AS    MsgRcvd MsgSent  TblVer InQ OutQ Up/Down  State/PfxRcd',
    ...(configured ? [peerIp.padEnd(16)+'4    '+state.remoteAs+(bgpUp(state) ? '  12      11       8      0   0   00:02:10 1' : '  0       0        0      0   0   00:00:00 '+(routedPath(state) ? 'Active' : 'Idle'))] : []),
  ].join('\n');
}

function peerBgp(state) {
  return [
    'BGP router identifier '+peerRid+', local AS number '+peerAs,
    'Neighbor        V    AS    MsgRcvd MsgSent  TblVer InQ OutQ Up/Down  State/PfxRcd',
    leafIp.padEnd(16)+'4    '+localAs+(bgpUp(state) ? '  11      12       8      0   0   00:02:10 '+(hasReturnRoute(state) ? '1' : '0') :
      '  0       0        0      0   0   00:00:00 '+(carrier(state) ? 'Active' : 'Idle')),
  ].join('\n');
}

function reportingRequest(state) {
  if (!carrier(state)) return 'The approved optical connection is down. The outside client cannot reach the reporting network.';
  if (!routedPath(state)) return 'Optical carrier is present. The untagged ASR port has no working routed interface on leaf 101.';
  if (!bgpUp(state)) return 'The routed link is up, but the approved eBGP session has not established. The application route is unavailable at the ASR.';
  if (!hasReturnRoute(state)) return 'BGP is established and the leaf learns the external network. The ASR still has no route to the reports bridge domain.';
  if (state.contract!=='https') return 'Both routers have the expected prefixes. The current external EPG contract does not permit TCP/443.';
  return 'The partner test client opened a fresh HTTPS session to '+reportsServer+'. The reports endpoint returned HTTP 200 through PARTNER-REPORTS.';
}

function observed(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

export const aciL3OutBgpBringupLab = lab({
  id:'aci-l3out-bgp-bringup',area:'Cisco ACI external routing',level:'Professional',kind:'Change',minutes:14,
  title:'Commission a routed-port eBGP L3Out in Cisco ACI',
  summary:'Patch an approved optical handoff, bind the L3Out profiles in APIC, and prove both route exchange and contract-scoped external service access.',
  ticket:'An outside partner is ready to consume the reporting service in the Operations tenant. Bring the staged 10G handoff into service on border leaf 101, establish the approved eBGP session to the external ASR, and prove reporting traffic passes while the existing monitoring path stays live.',
  constraints:[
    'Use only pod 1 leaf 101 Ethernet1/47 and the ASR 1001-X’s licensed '+peerPort+'. The approved multimode duplex 10GBASE-SR jumper is parked at the leaf end. The ASR end is seated and configured as an untagged routed interface.',
    'PARTNER-REPORTS is in '+vrf+' with the external routed domain and BGP already selected. Bind leaf 101 and router ID '+leafRid+', attach '+leafPort+' as a routed port with '+leafIp+'/30, and set the BGP Peer Connectivity Profile to '+peerIp+' in AS '+peerAs+'. The fabric AS is '+localAs+'.',
    'PARTNER-NET classifies '+outsideSubnet+' as an External Subnet for the External EPG. REPORTS-BD is marked Advertised Externally and associated to this L3Out. Attach only the approved TCP/443 contract between external consumer PARTNER-NET and provider REPORTS. Prefix controls already limit the exchange to the two approved networks.',
    'Record the working reference before changing the port. After commissioning, compare both sides of the BGP session and both route tables. Test a fresh HTTPS response, an out-of-scope TCP/22 connection and the separate monitoring service.',
  ],
  nodes:[
    node('leaf','BORDER LEAF 101','Nexus 93180YC-FX3 in ACI mode · reserved Eth1/47','n9k-c93180yc-fx3'),
    node('peer','PARTNER ASR','ASR 1001-X · directly connected eBGP peer in AS '+peerAs,'asr1001-x'),
    node('apic','APIC','Operations tenant L3Out and external EPG policy','apic-server-m4'),
    node('client','PARTNER TEST CLIENT','198.51.100.42 · outside reporting and negative checks'),
    node('reports','REPORTS APPLICATION','REPORTS EPG on a separate compute leaf · '+reportsServer),
    node('reference','MONITORING REFERENCE','Existing L3Out on Eth1/45 in Operations:Monitoring'),
  ],
  links:[
    link('apic','leaf','Policy deployment · Operations tenant'),
    {...link('leaf','peer','Partner optical jumper at passive park',()=> 'down'),connected:state=>state.jumper==='park'},
    {...link('leaf','peer','Eth1/47 ↔ Te0/0/0 · duplex 10GBASE-SR',upIf(carrier)),connected:carrier},
    {...link('leaf','peer','PARTNER-REPORTS eBGP adjacency · AS '+localAs+' ↔ '+peerAs,healthyIf(bgpUp)),connected:carrier},
    link('peer','client','External client network '+outsideSubnet),
    link('leaf','reports','Fabric path to the reporting endpoint group'),
    link('leaf','reference','Eth1/45 · independent monitoring L3Out'),
  ],
  consoles:{
    leaf:readOnly('ACI switch CLI',leafCommands,'show bgp ipv4 unicast summary vrf '+vrf),
    peer:readOnly('Cisco IOS XE',peerCommands,'show ip bgp summary'),
  },
  controls:[
    patchCable('jumper','leaf','Partner duplex fiber · leaf end','park','fiber',
      option('park','PARK-47 · passive parking jack'),option('leaf47','Leaf 101 Eth1/47 · reserved routed port')),
    control('nodeProfile','apic','PARTNER-REPORTS Logical Node Profile','unset',option('unset','Unassigned'),
      option('leaf101','pod-1/node-101 · router ID '+leafRid),option('leaf102','pod-1/node-102 · other leaf')),
    control('interfaceProfile','apic','Logical Interface Profile · Ethernet1/47','unset',option('unset','Unassigned'),
      option('routed','Routed interface · '+leafIp+'/30'),option('svi','Tagged SVI · VLAN 340')),
    control('remoteAs','apic','BGP Peer Connectivity Profile · '+peerIp,null,option(null,'No peer configured'),
      option(peerAs,'Direct eBGP peer · remote AS '+peerAs),option('65121','Direct eBGP peer · remote AS 65121')),
    control('contract','apic','External EPG PARTNER-NET consumed contract','unbound',option('unbound','No reporting contract'),
      option('https','REPORTS-HTTPS · TCP/443'),option('legacy','REPORTS-LEGACY · TCP/8443')),
  ],
  diagnostics:[
    diagnostic('trace','leaf','Trace the reserved optical path at leaf 101',state=>
      'The ASR 1001-X end is connected to '+peerPort+'. The leaf end is '+
      (carrier(state) ? 'connected to '+leafPort+'.' : state.jumper==='park' ? 'parked in the passive PARK-47 position.' : 'unplugged.')),
    diagnostic('leaf-link','leaf','Read leaf optical link status',state=>
      leafPort+' is '+(carrier(state) ? 'up' : 'down (Link not connected)')+'\n  admin state is up, Dedicated Interface\n  Hardware: 1000/10000/25000 Ethernet, media type is 10G'),
    diagnostic('peer-link','peer','Read the ASR routed-port physical state',state=>
      peerPort+' is '+(carrier(state) ? 'up, line protocol is up' : 'down, line protocol is down')+'\n  Internet address is '+peerIp+'/30'),
    diagnostic('profile','apic','Review the L3Out node, routed port and peer profile',profile),
    diagnostic('contract','apic','Review prefix classification, bridge-domain export and the provider/consumer contract',state=>[
      'PARTNER-NET · External Subnets for the External EPG: '+outsideSubnet,
      'REPORTS-BD · '+reportsSubnet+' · Advertised Externally · associated to PARTNER-REPORTS',
      'PARTNER-NET consumes: '+({unbound:'no reports contract',https:'REPORTS-HTTPS TCP/443',legacy:'REPORTS-LEGACY TCP/8443'}[state.contract]),
      'REPORTS EPG supplies the reporting service. The approved subject permits TCP/443 from the external consumer.',
    ].join('\n')),
    diagnostic('leaf-bgp','leaf','Read the leaf eBGP state in the Services VRF',leafBgp),
    diagnostic('peer-bgp','peer','Read the ASR view of the eBGP session',peerBgp),
    diagnostic('leaf-route','leaf','Check the partner route in the leaf Services VRF',state=>
      'IP Route Table for VRF "'+vrf+'"\n'+(bgpUp(state) ? outsideSubnet+', ubest/mbest: 1/0\n    *via '+peerIp+', [20/0], 00:02:06, bgp-'+localAs+', external' : 'Route not found')),
    diagnostic('peer-route','peer','Check the reporting subnet on the external peer',state=>
      hasReturnRoute(state) ? 'Routing entry for '+reportsSubnet+'\n  Known via "bgp '+peerAs+'", distance 20, metric 0\n  Routing Descriptor Blocks:\n  * '+leafIp : '% Network not in table'),
    diagnostic('https','client','Open a fresh HTTPS connection to reports',reportingRequest),
    diagnostic('blocked','client','Probe TCP/22 to the same reporting endpoint',state=>
      hasReturnRoute(state) ? 'The client has a route to '+reportsServer+' but TCP/22 is denied by the external EPG policy.' : 'The reporting route is missing. This timeout does not establish a contract denial.'),
    diagnostic('reference-service','reference','Fetch fresh monitoring health over the existing L3Out',()=>
      'The existing monitoring client received HTTP 200 over Eth1/45 in Operations:Monitoring. Its eBGP path is independent of the new reporting handoff.'),
  ],
  checks:[
    check('baseline','Confirm the reserved path is parked and the existing reference works',(_state,history)=>{
      const firstChange = history.findIndex(event=>event.controlId);
      const baseline = history.slice(0,firstChange<0 ? history.length : firstChange);
      return observed(baseline,'trace','leaf-link','profile','reference-service');
    },
    'The new handoff was parked with no node binding. The existing monitoring path still served a fresh request.',
    'Before staging changes, trace the parked lead, inspect the leaf link and APIC profile, and fetch the monitoring reference.'),
    check('adjacency','Verify the routed-port L3Out and learned partner prefix',(state,history)=>{
      const fresh = history.slice(history.findLastIndex(event=>event.controlId)+1);
      return bgpUp(state) && observed(fresh,'trace','profile','leaf-link','leaf-bgp','peer-bgp','leaf-route');
    },'Eth1/47 has optical carrier and the scoped profile binds leaf 101, the routed interface and the approved eBGP peer. Both neighbors agree and the leaf learns the partner network.',
    'Patch to Eth1/47, bind leaf 101 and the routed interface, and configure the correct remote AS. Refresh the trace, profile, link, both BGP summaries and the leaf route.'),
    check('service','Verify report advertisement, scoped application access and monitoring continuity',(state,history)=>{
      const fresh = history.slice(history.findLastIndex(event=>event.controlId)+1);
      return httpsReady(state) && observed(fresh,'contract','peer-route','https','blocked','reference-service');
    },'The ASR learns the reports subnet. HTTPS returns fresh data, TCP/22 stays blocked and the independent monitoring service still responds.',
    'Apply REPORTS-HTTPS and reread the contract and ASR route. Run fresh HTTPS, TCP/22 and monitoring checks.'),
  ],
  resources:[
    {label:'Cisco APIC routed connectivity, bridge-domain export and external EPG contracts',url:'https://www.cisco.com/c/en/us/td/docs/dcn/aci/apic/6x/l3-configuration/cisco-apic-layer-3-networking-configuration-guide-63x/routed-connectivity-to-external-nets-layer3-config-63x.html'},
    {label:'Cisco APIC BGP L3Out GUI and interface peer profiles',url:'https://www.cisco.com/c/en/us/td/docs/dcn/aci/apic/6x/l3-configuration/cisco-apic-layer-3-networking-configuration-guide-63x/routing-protocol-support-layer3-config-63x.html'},
    {label:'Cisco ACI external forwarding and leaf CLI verification',url:'https://www.cisco.com/c/en/us/support/docs/cloud-systems-management/application-policy-infrastructure-controller-apic/218046-troubleshoot-aci-external-forwarding.html'},
    {label:'Cisco Nexus 9300 FX3 ACI-mode platform support',url:'https://www.cisco.com/c/en/us/td/docs/dcn/aci/apic/6x/release-notes/cisco-aci-nx-os-release-notes-1609.html'},
    {label:'Cisco ASR 1001-X 10 GbE ports and supported SR optics',url:'https://www.cisco.com/c/en/us/td/docs/routers/asr1000/install/guide/1001-x/asr1hig-book/asr1hig-book_chapter_011.html'},
  ],
});
