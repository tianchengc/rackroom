import { lab, node, link, control, option as o, diagnostic, check, upIf, healthyIf } from './define.js';
import { branchRoutingConsoles } from './static-routing-console.js';
import { staffTrunkWorks, trunkAllowedOptions, trunkSwitchConsoles } from './trunk-switch-console.js';

const access = 'Campus switching';
const routing = 'Routing and resilience';
const services = 'Network services';

export const accessLabs = [
  lab({
    id: 'bad-patch', area: access, title: 'Replace a failing workstation patch lead',
    summary: 'Find a duplex-full link that still drops frames under load.',
    ticket: 'WS-14 is slow when it sends backups to FILE-01. Restore a clean link and demonstrate that the next backup transfer can complete.',
    constraints: ['Keep the client on its assigned switch port.', 'Retain autonegotiation and the original uplink.'],
    nodes: [node('pc','WS-14','Workstation'),node('sw','ASW-1','Access switch'),node('files','FILE-01','File server')],
    links: [link('pc','sw','Gi1/0/14',healthyIf(s=>s.lead==='new'&&s.speed==='auto')),link('sw','files','Server uplink')],
    controls: [
      control('lead','pc','Patch lead','old',o('old','Existing lead'),o('new','Certified Cat6 lead'),o('port','Move to a spare port')),
      control('speed','sw','Port speed and duplex','auto',o('auto','Autonegotiate'),o('100','Force 100 Mb/s full')),
    ],
    diagnostics: [
      diagnostic('counters','sw','Read Gi1/0/14 counters',s=>s.lead==='port'?'Gi1/0/14: no carrier. The MAC is learned on the spare port.':s.lead==='old'?'Gi1/0/14: carrier up. CRC errors rose from 31 to 466 during the transfer.':'Gi1/0/14: 0 new CRC errors on the new lead.'),
      diagnostic('negotiation','pc','Check NIC negotiation',s=>s.speed==='auto'?'1000 Mb/s, full duplex, negotiated.':'Link negotiation is incomplete. The restricted speed cannot meet the transfer target.'),
    ],
    checks: [
      check('backup','Transfer 1 GB without CRC errors',s=>s.lead==='new'&&s.speed==='auto','Transfer finished. Gi1/0/14 recorded 0 new CRC errors.','Transfer target missed. Check the physical lead, port assignment and negotiation.'),
      check('assignment','Confirm correct patch endpoint',s=>s.lead!=='port','WS-14 remains on Gi1/0/14.','The workstation has been moved off its assigned interface.'),
    ],
  }),
  lab({
    id: 'trunk-allow-list', area: access, title: 'Restore a missing VLAN on a trunk',
    summary: 'Local hosts work, while the same VLAN fails across a switch boundary.',
    ticket: 'Staff devices on the second floor cannot reach their default gateway. Restore VLAN 30 between ASW-2 Gi1/0/48 and DSW-1 Te1/0/1.',
    constraints: ['Change the ASW-2 uplink. Keep native VLAN 999 and existing VLANs 10 and 20.'],
    nodes:[node('pc','STAFF-2','Workstation'),node('asw','ASW-2','Access switch','c9300'),node('dsw','DSW-1','Distribution switch','c9500'),node('srv','APP','Application server')],
    links:[link('pc','asw','Access VLAN 30'),link('asw','dsw','802.1Q trunk',healthyIf(staffTrunkWorks)),link('dsw','srv','Campus core')],
    controls:[
      control('allowed','asw','Trunk allowed VLANs','10,20',...trunkAllowedOptions),
      control('native','asw','Native VLAN','999',o('999','999'),o('30','30')),
    ],
    consoles:trunkSwitchConsoles,
    diagnostics:[
      diagnostic('mac','asw','Read staff MAC learning',()=> 'ASW-2 learns the endpoint MAC on an access port in VLAN 30.'),
      diagnostic('trunk','asw','Show trunk settings',s=>'ASW-2 uplink allows '+s.allowed+' with native VLAN '+s.native+'. DSW-1 allows 10, 20, 30 with native VLAN 999.'),
    ],
    checks:[
      check('gateway','Reach the staff gateway',staffTrunkWorks,'STAFF-2 receives a reply from its VLAN 30 gateway.','VLAN 30 traffic is dropped or mistagged across the trunk.'),
      check('scope','Validate the approved allow list',s=>s.allowed==='10,20,30'&&s.native==='999','Allowed VLANs are 10, 20 and 30. Native VLAN remains 999.','The trunk either removes another VLAN, allows extra VLANs or changes the native VLAN.'),
    ],
    resources:[{
      label:'Cisco Catalyst 9300 VLAN trunk configuration',
      url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-14/configuration_guide/vlan/b_1714_vlan_9300_cg/configuring_vlan_trunks.html',
    }],
  }),
  lab({
    id: 'stp-root', area: access, title: 'Move the spanning-tree root to distribution',
    summary: 'Inspect an unexpected blocking link and correct bridge priority.',
    ticket: 'VLAN 20 currently elects ASW-1 as root. Make DSW-1 the primary and DSW-2 the secondary without removing the redundant links.',
    level:'Professional', kind:'Change',
    nodes:[node('d1','DSW-1','Distribution switch'),node('d2','DSW-2','Distribution switch'),node('asw','ASW-1','Access switch')],
    links:[link('d1','d2','Peer trunk',healthyIf(s=>bridgeRoot(s)!=='ASW-1')),link('d1','asw','Uplink A'),link('d2','asw','Uplink B',healthyIf(s=>bridgeRoot(s)!=='DSW-1'))],
    controls:[
      control('p1','d1','VLAN 20 bridge priority','32768',o('32768','32768'),o('4096','4096'),o('8192','8192')),
      control('p2','d2','VLAN 20 bridge priority','32768',o('32768','32768'),o('8192','8192'),o('0','0')),
    ],
    diagnostics:[diagnostic('root','asw','Show spanning tree VLAN 20',s=>[bridgeRoot(s)+' is root.','ASW-1 advertises priority 16384. DSW-1 '+s.p1+', DSW-2 '+s.p2+'.'].join('\n'))],
    checks:[
      check('primary','Confirm DSW-1 is root',s=>bridgeRoot(s)==='DSW-1','VLAN 20 root bridge is DSW-1.','Compare configured bridge priorities.'),
      check('secondary','Simulate loss of DSW-1',stpPrepared,'With DSW-1 absent, DSW-2 becomes root and ASW-1 keeps its second path.','DSW-2 needs a higher priority than DSW-1 numerically, and lower than ASW-1.'),
    ],
  }),
  lab({
    id: 'lacp-bundle', area: access, title: 'Recover a two-member EtherChannel',
    summary: 'Bring a suspended bundle member back and validate member failure.',
    ticket: 'Po1 still forwards, but application throughput is half of baseline. Rejoin both links using LACP and prove that the bundle tolerates one member loss.',
    level:'Professional', minutes:10,
    nodes:[node('edge','ASW-4','Access switch'),node('agg','DSW-1','Distribution switch'),node('host','WS-21','Workstation')],
    links:[link('host','edge','Access'),link('edge','agg','Po1 member 1'),link('edge','agg','Po1 member 2',upIf(lacpReady))],
    controls:[
      control('neg','edge','ASW-4 aggregation mode','on',o('on','Static on'),o('passive','LACP passive'),o('active','LACP active')),
      control('member','edge','Second member settings','access',o('access','Access VLAN 20'),o('trunk','Match Po1 trunk'),o('disabled','Administratively down')),
    ],
    diagnostics:[
      diagnostic('peer','agg','Check far-end configuration',()=> 'DSW-1 uses LACP passive. Both member ports inherit the Po1 trunk settings.'),
      diagnostic('bundle','edge','Show EtherChannel summary',s=>lacpReady(s)?'Po1(SU): Gi1/0/47(P) Gi1/0/48(P).':'Po1: second port is outside the bundle. Compare LACP mode and member trunk settings.'),
    ],
    checks:[
      check('members','Verify two bundled ports',lacpReady,'Po1 negotiates both links with LACP.','Both ends must agree on channel protocol and port settings.'),
      check('simulate','Simulate failure of member 1',lacpReady,'Member 2 stays bundled and carries the traffic.','No working second bundle member is available.'),
    ],
  }),
  lab({
    id:'poe-budget',area:access,title:'Restore power to an access point',
    summary:'An AP link never starts because the switch has exhausted its PoE budget.',
    ticket:'A new lobby AP failed to come online. Restore its power while retaining existing phone and camera service.',
    constraints:['Keep the camera and all phones powered.', 'AP-NEW reserves 30 W.'],
    nodes:[node('sw','ASW-1','PoE access switch'),node('ap','AP-NEW','Access point'),node('phone','PHONE-01','IP phone'),node('cam','CAM-01','Security camera')],
    links:[link('sw','ap','PoE+ uplink',upIf(s=>poeAvailable(s)>=30)),link('sw','phone','PoE voice'),link('sw','cam','PoE camera',upIf(s=>s.camera==='on'))],
    controls:[
      control('budget','sw','Switch supply capacity','370',o('370','370 W'),o('740','740 W approved PSU')),
      control('camera','sw','Camera port power','on',o('on','Enabled'),o('off','Disabled')),
    ],
    diagnostics:[
      diagnostic('power','sw','Show power inline',s=>'Available: '+s.budget+' W. Reserved: '+(Number(s.budget)-poeAvailable(s))+' W. Free: '+poeAvailable(s)+' W. AP-NEW requested 30 W.'),
      diagnostic('port','ap','Inspect AP status',s=>poeAvailable(s)>=30?'Booted. Ethernet link up.':'No power. The port cannot allocate the requested class.'),
    ],
    checks:[
      check('ap-online','Confirm AP-NEW boots',s=>poeAvailable(s)>=30,'AP-NEW has power and a live uplink.','The switch cannot reserve 30 W for AP-NEW.'),
      check('existing','Confirm camera stays powered',s=>s.camera==='on','Existing camera and phones remain powered.','CAM-01 was taken offline.'),
    ],
  }),
  lab({
    id:'inter-vlan',area:access,title:'Bring up the guest VLAN gateway',
    summary:'Build routed access without moving the staff gateway.',
    ticket:'Guest laptops associate and get addresses but lack a usable gateway. Provide routing for VLAN 40 and retain the management gateway.',
    kind:'Change',
    nodes:[node('guest','GUEST-1','Client'),node('dist','DSW-1','Distribution switch'),node('edge','EDGE','Router')],
    links:[link('guest','dist','VLAN 40',healthyIf(guestGateway)),link('dist','edge','Layer 3 uplink')],
    controls:[
      control('svi','dist','VLAN 40 interface address','unset',o('unset','Unconfigured'),o('192.168.40.1/24','192.168.40.1/24'),o('192.168.1.1/24','192.168.1.1/24')),
      control('routing','dist','IP routing','off',o('off','Disabled'),o('on','Enabled')),
      control('mgmt','dist','VLAN 1 management SVI','on',o('on','Up'),o('off','Shut down')),
    ],
    diagnostics:[diagnostic('lease','guest','Inspect DHCP lease',()=> 'Guest address 192.168.40.21/24. Default gateway 192.168.40.1.'),diagnostic('svi-show','dist','Show VLAN interfaces',s=>'Vlan40 '+s.svi+'; management SVI '+s.mgmt+'; IP routing '+s.routing+'.')],
    checks:[
      check('forward','Reach the upstream router',guestGateway,'Guest traffic routes through 192.168.40.1.','Match the guest subnet and enable forwarding on the distribution switch.'),
      check('manage','Reach management SVI',s=>s.mgmt==='on','Management SVI remains up.','Management was disabled.'),
    ],
  }),
];

function stpPrepared(s) { return Number(s.p1) < Number(s.p2) && Number(s.p2) < 16384; }
function bridgeRoot(s) {
  if (Number(s.p1)<16384 && Number(s.p1)<=Number(s.p2)) return 'DSW-1';
  return Number(s.p2)<16384?'DSW-2':'ASW-1';
}
function lacpReady(s) { return s.neg==='active' && s.member==='trunk'; }
function poeAvailable(s) { return Number(s.budget) - (s.camera==='on'?355:335); }
function guestGateway(s) { return s.svi==='192.168.40.1/24' && s.routing==='on'; }

export const routingLabs = [
  lab({
    id:'static-branch-route',area:routing,title:'Restore a branch route and return path',
    summary:'The next hop responds, while a new site subnet remains unreachable.',
    ticket:'HQ clients in 10.10.10.0/24 cannot reach the new branch application at 10.24.0.50. Restore forwarding in both directions and keep the existing default route.',
    constraints:[
      'The router transit uses 172.16.0.0/30. HQ-R1 has 172.16.0.1 and BR-R1 has 172.16.0.2.',
      'Select each router and use its Console or Change panel. Test from the HQ LAN source 10.10.10.1 as well as the transit interface.',
    ],
    nodes:[node('hq','HQ-R1','HQ router','c8300'),node('branch','BR-R1','Branch router','c8200'),
      node('server','BR-APP','Application server at 10.24.0.50')],
    links:[link('hq','branch','172.16.0.0/30',healthyIf(staticReady)),link('branch','server','10.24.0.0/24')],
    consoles:branchRoutingConsoles,
    controls:[
      control('forward','hq','Route to 10.24.0.0/24','none',o('none','No specific route'),o('wan','Via 172.16.0.2'),o('internet','Via ISP')),
      control('return','branch','Route to HQ client subnet','none',o('none','No specific route'),o('hq','Via 172.16.0.1'),o('local','Via branch LAN')),
    ],
    diagnostics:[
      diagnostic('hq-rib','hq','Inspect forward lookup',s=>s.forward==='wan'?'10.24.0.0/24 via 172.16.0.2.':s.forward==='internet'?'10.24.0.0/24 points at the public ISP.':'No matching branch prefix. Lookup falls to the existing Internet default.'),
      diagnostic('branch-rib','branch','Inspect return lookup',s=>s.return==='hq'?'HQ client subnet via 172.16.0.1.':'Return traffic has no usable route to HQ.'),
    ],
    checks:[
      check('branch-ping','Ping the branch WAN interface',()=>true,'172.16.0.2 responded. This tests the directly connected transit only.','The transit should be directly connected.'),
      check('app-ping','Ping BR-APP from the HQ LAN',staticReady,'Branch application replies reached the HQ source subnet.','Inspect both forwarding lookups. A transit ping tests only one segment.'),
    ],
    resources:[
      {label:'Cisco IOS XE static routing configuration',url:'https://www.cisco.com/c/en/us/td/docs/routers/ios-xe/ip-routing/b-ip-routing/m_iri-iprouting.html'},
      {label:'Cisco extended ping and source interface selection',url:'https://www.cisco.com/c/en/us/support/docs/ip/routing-information-protocol-rip/13730-ext-ping-trace.html'},
    ],
  }),
  lab({
    id:'ospf-neighbor',area:routing,title:'Recover an OSPF adjacency',
    summary:'Fix a mismatched routed interface and recover learned prefixes.',
    ticket:'R1 and R2 can ping over the transit network, but the HQ application prefix disappeared from the branch. Restore OSPF in area 0.',
    nodes:[node('r1','R1','Branch router'),node('r2','R2','HQ router'),node('app','HQ-APP','Application server')],
    links:[link('r1','r2','OSPF transit',healthyIf(ospfReady)),link('r2','app','10.10.40.0/24')],
    controls:[
      control('area','r1','Transit OSPF area','10',o('0','Area 0'),o('10','Area 10')),
      control('hello','r1','Transit hello/dead interval','30/120',o('10/40','10 s / 40 s'),o('30/120','30 s / 120 s')),
    ],
    diagnostics:[
      diagnostic('peer','r2','Read healthy peer parameters',()=> 'R2 Gi0/0: area 0, 10 s hello, 40 s dead. HQ-APP is advertised in OSPF.'),
      diagnostic('adjoining','r1','Show OSPF neighbor',s=>ospfReady(s)?'R2 2.2.2.2 FULL.':'No adjacency. Local area '+s.area+' with hello/dead '+s.hello+'.'),
    ],
    checks:[
      check('full','Verify FULL adjacency',ospfReady,'Neighbor 2.2.2.2 is FULL.','OSPF peers must agree on area and timers on this link.'),
      check('route','Verify OSPF-learned application route',ospfReady,'O 10.10.40.0/24 via R2. A branch-sourced ping returned.','R1 is missing the OSPF route to 10.10.40.0/24.'),
    ],
  }),
  lab({
    id:'ipv6-router-advertisements',area:routing,title:'Bring up IPv6 client reachability',
    summary:'A dual-stack LAN has working IPv4 and broken IPv6.',
    ticket:'Keep IPv4 service running. Give the test workstation a global IPv6 address and a default route through the router.',
    kind:'Change',
    nodes:[node('pc','WS-6','Dual-stack workstation'),node('gw','GW-6','Router'),node('srv','APP-6','Dual-stack server')],
    links:[link('pc','gw','Dual-stack LAN',healthyIf(ipv6Ready)),link('gw','srv','Routed core')],
    controls:[
      control('prefix','gw','Advertised LAN prefix','none',o('none','No prefix'),o('expected','2001:db8:40::/64'),o('bad','2001:db8:41::/64')),
      control('ra','gw','Router advertisement lifetime','0',o('0','0 s'),o('1800','1800 s')),
      control('ipv4','gw','IPv4 SVI','on',o('on','Enabled'),o('off','Disabled')),
    ],
    diagnostics:[
      diagnostic('hosts','pc','Inspect IPv6 addresses and routes',s=>ipv6Ready(s)?'Global address in 2001:db8:40::/64. Default via fe80::1.':'Expected global address or default route missing. Link-local reachability alone is insufficient.'),
      diagnostic('advert','gw','Inspect router advertisement',s=>'Prefix '+s.prefix+'; router lifetime '+s.ra+' s.'),
    ],
    checks:[
      check('ipv6','Reach APP-6 over IPv6',ipv6Ready,'IPv6 ping returned through fe80::1.','Correct the advertised prefix and provide a nonzero router lifetime.'),
      check('ipv4-service','Confirm existing IPv4 service',s=>s.ipv4==='on','IPv4 reachability remains healthy.','The IPv4 interface is disabled.'),
    ],
  }),
  lab({
    id:'first-hop-redundancy',area:routing,title:'Make the first-hop gateway resilient',
    summary:'A client loses service when its current gateway is drained.',
    ticket:'Move the workstation to the shared HSRP address and verify that loss of its preferred router does not strand it.',
    level:'Professional',kind:'Change',
    nodes:[node('pc','WS-01','Workstation'),node('r1','GW-A','Router'),node('r2','GW-B','Router'),node('app','APP','Application server')],
    links:[link('pc','r1','Client VLAN'),link('pc','r2','Backup gateway',upIf(hsrpReady)),link('r1','app','Primary core'),link('r2','app','Secondary core')],
    controls:[
      control('gateway','pc','Default gateway','physical',o('physical','172.20.10.2'),o('virtual','172.20.10.1')),
      control('group','r2','GW-B HSRP group','11',o('10','Group 10'),o('11','Group 11')),
      control('track','r1','GW-A core uplink tracking','off',o('off','Disabled'),o('on','Reduce priority if uplink fails')),
    ],
    diagnostics:[
      diagnostic('h-a','r1','Inspect GW-A standby group',s=>'Group 10, VIP 172.20.10.1, state Active, tracking '+s.track+'.'),
      diagnostic('h-b','r2','Inspect GW-B standby group',s=>'Configured group '+s.group+'. '+(s.group==='10'?'Standby for 172.20.10.1.':'No shared group with GW-A.')),
    ],
    checks:[
      check('fail-router','Simulate GW-A router loss',hsrpReady,'GW-B becomes active and responds to the same virtual IP.','The client must use the shared address and GW-B must join group 10.'),
      check('fail-upstream','Simulate loss of GW-A’s core uplink',s=>hsrpReady(s)&&s.track==='on','GW-A loses priority and GW-B takes over forwarding.','Without core uplink tracking, GW-A can remain active with no upstream path.'),
    ],
  }),
  lab({
    id:'bgp-import-policy',area:routing,title:'Correct a BGP import policy',
    summary:'The session is Established, but routes are missing or too permissive.',
    ticket:'Accept the partner API prefix 198.51.100.0/24. Block unexpected partner prefixes and keep HQ from advertising private subnets to the peer.',
    level:'Professional',minutes:12,
    nodes:[node('hq','HQ-EDGE','BGP edge router'),node('peer','PARTNER','BGP router'),node('api','API','Application server')],
    links:[link('hq','peer','eBGP 65001 ↔ 65002',healthyIf(s=>s.imports==='api'&&s.exports==='approved')),link('peer','api','Partner service network')],
    controls:[
      control('imports','hq','Inbound prefix policy','none',o('none','Deny all'),o('api','Permit 198.51.100.0/24 only'),o('any','Permit all')),
      control('exports','hq','Outbound advertisements','all',o('all','All local prefixes'),o('approved','Approved public aggregate only')),
    ],
    diagnostics:[
      diagnostic('advertised','peer','Inspect received advertisements',()=> 'Peer offers 198.51.100.0/24 and unexpected 203.0.113.0/24. Session state: Established.'),
      diagnostic('installed','hq','Inspect installed BGP routes',s=>({none:'No partner routes accepted.',api:'198.51.100.0/24 via PARTNER.',any:'198.51.100.0/24 and 203.0.113.0/24 via PARTNER.'})[s.imports]),
    ],
    checks:[
      check('api-path','Reach the permitted API prefix',s=>s.imports!=='none','Partner API has a route via the established peer session.','The route is rejected by the import policy.'),
      check('clamp','Run import and export policy probes',s=>s.imports==='api'&&s.exports==='approved','Unexpected partner routes and private export advertisements are filtered.','At least one direction permits routes beyond the approved scope.'),
    ],
  }),
  lab({
    id:'redistribution-loop',area:routing,title:'Prevent a route feedback loop',
    summary:'A dual-boundary redistribution change is feeding routes back into their origin.',
    ticket:'Keep EIGRP and OSPF exchanging local networks across two borders. Prevent already redistributed routes from being reintroduced to their original domain.',
    level:'Professional',minutes:14,
    nodes:[node('legacy','LEGACY','EIGRP router'),node('b1','BORDER-1','Router'),node('b2','BORDER-2','Router'),node('modern','CORE','OSPF router')],
    links:[link('legacy','b1','EIGRP'),link('legacy','b2','EIGRP'),link('b1','modern','OSPF',healthyIf(redistributionReady)),link('b2','modern','OSPF',healthyIf(redistributionReady))],
    controls:[
      control('tagging','b1','Origin marking','none',o('none','No tags'),o('origin','Set distinct tags by origin')),
      control('filter','b2','Return redistribution policy','permit',o('permit','Permit all'),o('deny','Deny all'),o('origin','Deny routes tagged as destination domain')),
    ],
    diagnostics:[diagnostic('path','modern','Trace redistributed prefix',s=>redistributionReady(s)?'Route advertisements carry an origin tag. Return imports reject origin-domain matches.':'A route received through one border can be readvertised through the other without origin protection.')],
    checks:[
      check('routes','Verify legitimate domain reachability',s=>s.filter!=='deny','Each domain receives the other domain’s allowed local routes.','Deny all also blocks legitimate redistribution.'),
      check('feedback','Simulate primary boundary failure',redistributionReady,'Origin-tagged routes do not reenter their original domain through BORDER-2.','Mark routes at redistribution and filter them on return.'),
    ],
  }),
];

function staticReady(s) { return s.forward==='wan'&&s.return==='hq'; }
function ospfReady(s) { return s.area==='0'&&s.hello==='10/40'; }
function ipv6Ready(s) { return s.prefix==='expected'&&s.ra==='1800'; }
function hsrpReady(s) { return s.gateway==='virtual'&&s.group==='10'; }
function redistributionReady(s) { return s.tagging==='origin'&&s.filter==='origin'; }

export const servicesLabs = [
  lab({
    id:'dhcp-relay',area:services,title:'Restore leases on a new subnet',
    summary:'Clients self-assign an address when DHCP broadcasts never reach the server.',
    ticket:'VLAN 50 uses centralized DHCP. Fix the relay and pool so the workstation receives a lease in 10.50.0.0/24.',
    nodes:[node('ws','WS-50','Workstation'),node('gw','GW-50','Router'),node('dhcp','DHCP-01','DHCP server')],
    links:[link('ws','gw','VLAN 50'),link('gw','dhcp','DHCP unicast relay',upIf(s=>s.helper==='correct'))],
    controls:[
      control('helper','gw','VLAN 50 relay destination','none',o('none','No relay'),o('correct','10.10.4.5'),o('wrong','10.10.4.6')),
      control('pool','dhcp','Scope for 10.50.0.0/24','off',o('off','Inactive'),o('on','Active / gateway 10.50.0.1'),o('wrong','Active / gateway 10.10.4.1')),
    ],
    diagnostics:[
      diagnostic('client','ws','Renew workstation lease',s=>s.helper!=='correct'?'DHCPDISCOVER repeated with no offer.':s.pool==='off'?'DISCOVER relayed. DHCP-01 has no active scope for relay address 10.50.0.1.':'10.50.0.47/24 offered with a '+(s.pool==='on'?'local':'foreign')+' gateway.'),
      diagnostic('svc','dhcp','Inspect addressing plan',()=> 'DHCP-01 listens at 10.10.4.5. The VLAN 50 router interface is 10.50.0.1/24.'),
    ],
    checks:[
      check('lease','Acquire a VLAN 50 lease',s=>s.helper==='correct'&&s.pool!=='off','DHCP ACK received. Address 10.50.0.47/24.','The relay address or DHCP scope is missing.'),
      check('gateway','Reach the assigned default gateway',s=>s.helper==='correct'&&s.pool==='on','Gateway 10.50.0.1 responds from the leased client.','The lease lacks the correct on-subnet gateway.'),
    ],
  }),
  lab({
    id:'dns-cutover',area:services,title:'Fix a failed DNS application cutover',
    summary:'The new endpoint answers by IP, but clients still get the retired address.',
    ticket:'Move app.lab.example to 192.0.2.40. Restore service for a branch resolver that cached the old record before the change.',
    nodes:[node('ws','CLIENT','Workstation'),node('rec','DNS-CACHE','Recursive DNS server'),node('auth','DNS-AUTH','Authoritative server'),node('app','APP-NEW','Application server')],
    links:[link('ws','rec','DNS queries',healthyIf(dnsReady)),link('rec','auth','Authoritative lookup'),link('ws','app','HTTPS by IP')],
    controls:[
      control('record','auth','app.lab.example A record','old',o('old','192.0.2.20'),o('new','192.0.2.40')),
      control('cache','rec','Cached old answer','keep',o('keep','Keep cached record'),o('expire','Invalidate outstanding answer')),
    ],
    diagnostics:[
      diagnostic('lookup','rec','Compare cached and authoritative answers',s=>'Authoritative: '+(s.record==='new'?'192.0.2.40':'192.0.2.20')+'. Recursive: '+(dnsReady(s)?'192.0.2.40':'192.0.2.20')+'.'),
      diagnostic('direct','app','Probe application by IP',()=> '192.0.2.40 returns HTTP 200. The retired endpoint at 192.0.2.20 is unavailable.'),
    ],
    checks:[
      check('canonical','Query the authoritative record',s=>s.record==='new','app.lab.example. IN A 192.0.2.40','Authoritative DNS points at the retired host.'),
      check('app','Open the application by hostname',dnsReady,'The branch resolver returns 192.0.2.40 and HTTPS returns 200.','A stale recursive answer can survive a correct authoritative update.'),
    ],
  }),
  lab({
    id:'nat-pat',area:services,title:'Enable branch Internet access with PAT',
    summary:'Return traffic needs a translation at the branch edge.',
    ticket:'Provide outbound Internet access for 10.60.0.0/24 via the edge address. Keep the private management subnet outside this policy.',
    kind:'Change',
    nodes:[node('client','WS-60','Workstation'),node('edge','EDGE','Router'),node('isp','ISP','Internet router')],
    links:[link('client','edge','NAT inside LAN'),link('edge','isp','NAT outside WAN',healthyIf(s=>s.enabled==='on'&&s.source!=='mgmt'))],
    controls:[
      control('enabled','edge','Overload translation','off',o('off','Disabled'),o('on','Use WAN interface address')),
      control('source','edge','Source matching policy','mgmt',o('mgmt','Management only'),o('users','10.60.0.0/24 only'),o('all','All private sources')),
    ],
    diagnostics:[diagnostic('table','edge','Read NAT translations',s=>s.enabled==='off'?'No active translation.':s.source==='mgmt'?'Management subnet matches, but user traffic is unclassified.':'10.60.0.11:49160 → 203.0.113.10:51006.')],
    checks:[
      check('web','Open an Internet site from WS-60',s=>s.enabled==='on'&&s.source!=='mgmt','Return traffic maps to 10.60.0.11 through the translated source port.','The source is not translated by PAT.'),
      check('scope','Verify management is outside PAT',s=>s.source==='users','Only 10.60.0.0/24 matches.','The active source policy does not match the approved subnet scope.'),
    ],
  }),
  lab({
    id:'ntp-syslog',area:services,title:'Reconstruct an incident timeline',
    summary:'Switch event timestamps differ from the collector by several minutes.',
    ticket:'Synchronize access switch time to the approved internal source and restore event delivery to the collector.',
    level:'Professional',
    nodes:[node('sw','ASW-9','Access switch'),node('ntp','NTP-01','Time server'),node('log','LOG-01','Syslog server')],
    links:[link('sw','ntp','Time sync',upIf(s=>s.clock==='internal')),link('sw','log','Syslog',upIf(s=>s.logging==='internal'))],
    controls:[
      control('clock','sw','NTP source','local',o('local','Local clock'),o('internal','10.25.2.20 approved source'),o('public','Public Internet source')),
      control('logging','sw','Remote syslog destination','none',o('none','Unset'),o('internal','10.25.2.30 collector')),
    ],
    diagnostics:[diagnostic('timing','sw','Inspect time and logging',s=>'Clock offset from collector: '+(s.clock==='internal'?'8 ms':'186 s')+'. Remote syslog '+(s.logging==='internal'?'configured.':'unset.'))],
    checks:[
      check('sync','Verify time offset below 100 ms',s=>s.clock==='internal','Offset 8 ms from approved time source.','The switch is unsynchronized with the approved source.'),
      check('event','Correlate a link event at the collector',s=>s.clock==='internal'&&s.logging==='internal','Link event arrives with a timestamp 8 ms from collector time.','Align the source clock and forward events to LOG-01.'),
    ],
  }),
  lab({
    id:'mtu-black-hole',area:services,title:'Fix a path MTU black hole',
    summary:'Small probes pass while large transfers through a tunnel stall.',
    ticket:'Restore HTTPS file transfers over the branch tunnel. Preserve the underlay MTU and permit the required discovery feedback.',
    level:'Professional',
    nodes:[node('pc','CLIENT','Workstation'),node('gw','TUNNEL-EDGE','Router'),node('svc','API','Application server')],
    links:[link('pc','gw','1500-byte LAN'),link('gw','svc','1380-byte tunnel',healthyIf(s=>s.icmp==='allowed'&&s.mss==='1340'))],
    controls:[
      control('icmp','gw','IPv4 ICMP fragmentation-needed','drop',o('drop','Drop'),o('allowed','Permit required feedback')),
      control('mss','gw','TCP MSS clamp for this tunnel','1460',o('1460','1460 bytes'),o('1340','1340 bytes'),o('1200','1200 bytes')),
    ],
    diagnostics:[
      diagnostic('probe','pc','Probe with DF set',s=>'1320-byte IP packet delivered. 1500-byte packet exceeds path MTU. '+(s.icmp==='allowed'?'ICMP fragmentation-needed received.':'No ICMP feedback.')),
      diagnostic('tunnel','gw','Check effective tunnel IP MTU',()=> 'Effective IP MTU 1380 bytes. For this IPv4/TCP exercise, base headers total 40 bytes.'),
    ],
    checks:[
      check('feedback','Verify PMTUD feedback',s=>s.icmp==='allowed','The sender learns the lower MTU.','Required ICMP feedback is filtered.'),
      check('file','Verify full-sized legal TCP segments',s=>s.mss==='1340','The 1340-byte MSS fits the path MTU and meets the exercise throughput target.','The clamp must fit 1380 bytes after the base headers without unnecessary reduction.'),
    ],
  }),
];

function dnsReady(s) { return s.record==='new'&&s.cache==='expire'; }
