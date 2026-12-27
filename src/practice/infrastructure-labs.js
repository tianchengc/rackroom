import { lab, node, link, control, option as o, diagnostic, check, upIf, healthyIf } from './define.js';

const wan = 'WAN and cloud';
const dc = 'Data center';

export const wanLabs = [
  lab({
    id:'sdwan-sla',area:wan,title:'Steer voice around WAN degradation',
    summary:'A path remains up even after loss and jitter breach the voice SLA.',
    ticket:'Preserve voice quality during intermittent packet loss on the primary circuit. Keep bulk replication on its existing path.',
    level:'Professional',minutes:12,
    nodes:[node('phone','VOICE','Client'),node('edge','BR-EDGE','WAN edge router'),node('isp1','ISP-A','WAN cloud'),node('isp2','ISP-B','WAN cloud'),node('hub','HUB','WAN router')],
    links:[link('phone','edge','Voice LAN'),link('edge','isp1','Primary path',()=> 'degraded'),link('edge','isp2','Secondary path'),link('isp1','hub','Overlay A'),link('isp2','hub','Overlay B')],
    controls:[
      control('trigger','edge','Path failover trigger','link',o('link','Carrier down only'),o('sla','Voice loss or jitter above SLA')),
      control('scope','edge','Traffic selection','all',o('all','All branch traffic'),o('voice','Voice only')),
      control('backup','edge','Eligible alternate transport','none',o('none','None'),o('isp-b','ISP-B')),
    ],
    diagnostics:[diagnostic('sla','edge','Read transport probes',()=> 'ISP-A: link up, 4.8% loss, 52 ms jitter. ISP-B: link up, 0.1% loss, 9 ms jitter. Voice SLA: ≤1% loss and ≤30 ms jitter.')],
    checks:[
      check('steer','Fail voice traffic to the SLA-eligible path',s=>s.trigger==='sla'&&s.backup==='isp-b','Voice switched to ISP-B even though ISP-A carrier stayed up.','Carrier-down failover does not cover this event. Select an alternate that meets the voice SLA.'),
      check('bulk','Verify bulk flow policy is unchanged',s=>s.scope==='voice','Replication retains its existing WAN policy.','The path policy was applied beyond voice.'),
    ],
  }),
  lab({
    id:'wan-failover',area:wan,title:'Handle a live WAN upstream failure',
    summary:'An Ethernet link can stay up while the ISP can no longer carry traffic.',
    ticket:'Improve default route failover so the backup works when upstream connectivity fails. Keep the primary preferred during healthy service.',
    level:'Professional',kind:'Change',
    nodes:[node('office','OFFICE','Client network'),node('br','BR-RTR','Router'),node('primary','ISP-A','WAN cloud'),node('backup','ISP-B','WAN cloud')],
    links:[link('office','br','Branch LAN'),link('br','primary','Primary default'),link('br','backup','Backup default',upIf(s=>s.pref!=='missing'))],
    controls:[
      control('probe','br','Primary route tracking','carrier',o('carrier','Local carrier only'),o('remote','Reachability through ISP-A')),
      control('pref','br','Default route preference','missing',o('missing','No backup'),o('backup','ISP-B preferred'),o('primary','ISP-A preferred, ISP-B floating')),
    ],
    diagnostics:[
      diagnostic('failure','br','Read provider fault report',()=> 'Ethernet carrier stays up. The ISP-A next hop responds, but an agreed remote target through ISP-A is unreachable.'),
      diagnostic('routes','br','Inspect default route design',s=>'Primary tracking '+s.probe+'. Route preference '+s.pref+'.'),
    ],
    checks:[
      check('idle','Simulate normal provider service',s=>s.pref!=='backup','ISP-A is preferred when healthy.','Normal routing currently prefers the backup.'),
      check('simulate','Simulate failed ISP-A transit',s=>s.probe==='remote'&&s.pref==='primary','Tracking withdraws the primary route. The floating default via ISP-B takes over.','Remote-path tracking and an available floating default are both required.'),
    ],
  }),
  lab({
    id:'wan-qos',area:wan,title:'Protect real-time traffic on a constrained WAN',
    summary:'A backup transfer fills the circuit and disrupts calls.',
    ticket:'Keep calls within jitter tolerance during nightly backups while guaranteeing that replication continues to make progress.',
    level:'Professional',kind:'Change',
    nodes:[node('call','PHONES','Voice clients'),node('backup','BACKUP','Backup server'),node('edge','EDGE','WAN router'),node('hub','HQ','WAN router')],
    links:[link('call','edge','EF voice'),link('backup','edge','Best-effort backup'),link('edge','hub','20 Mb/s provider link',healthyIf(qosReady))],
    controls:[
      control('shaper','edge','Provider-facing shaper','off',o('off','Disabled'),o('20','20 Mb/s'),o('100','100 Mb/s')),
      control('queue','edge','Priority queue scope','none',o('none','No priority service'),o('voice','Bounded priority for EF voice'),o('all','Priority for all traffic')),
    ],
    diagnostics:[diagnostic('queue-stats','edge','Inspect loaded egress counters',s=>qosReady(s)?'Shaper queues locally. Voice jitter 16 ms and backup throughput 14 Mb/s.':'Provider queue overload. Measured loaded voice jitter 65 ms.')],
    checks:[
      check('voice','Run a voice probe during backup',qosReady,'Jitter 16 ms during concurrent replication.','Shape at the carrier rate and apply a bounded voice priority.'),
      check('backup','Confirm the backup still progresses',s=>s.queue!=='all','Bulk traffic retains scheduling capacity.','A broad priority class provides no consistent protection or fair scheduling.'),
    ],
  }),
  lab({
    id:'cloud-hybrid-route',area:wan,title:'Bring a private cloud workload online',
    summary:'Advertisements from the cloud must pass routing and security checks.',
    ticket:'Reach a new cloud application from on-prem. Import and export only the agreed prefixes, then permit HTTPS to the workload.',
    level:'Professional',minutes:12,
    nodes:[node('pc','CORP','Workstation'),node('edge','ON-PREM EDGE','Router'),node('hub','CLOUD HUB','Cloud router'),node('app','CLOUD APP','Application server')],
    links:[link('pc','edge','10.11.0.0/16'),link('edge','hub','Private transit',healthyIf(s=>s.routes==='scoped')),link('hub','app','10.82.4.0/24',healthyIf(s=>s.sg==='https'))],
    controls:[
      control('routes','edge','BGP route exchange scope','none',o('none','No workload exchange'),o('scoped','10.11.0.0/16 and 10.82.4.0/24 only'),o('all','All RFC1918 networks')),
      control('sg','app','Workload ingress','deny',o('deny','Deny'),o('https','TCP/443 from corporate CIDR'),o('any','Any source and port')),
    ],
    diagnostics:[diagnostic('prefix','edge','Check private transit routing',s=>'Peer up. Agreed route targets: corporate 10.11.0.0/16 and workload 10.82.4.0/24. Current policy '+s.routes+'.'),diagnostic('flow','app','Inspect application ingress decision',s=>'Workload policy '+s.sg+'. Service listening on TCP/443.')],
    checks:[
      check('application','Reach private cloud HTTPS',s=>s.routes!=='none'&&s.sg!=='deny','Corporate test client opens HTTPS on the private address.','Both directions need explicit routes and the service needs an ingress permit.'),
      check('blast','Verify narrow route and security scope',s=>s.routes==='scoped'&&s.sg==='https','Only approved CIDRs and service traffic are admitted.','The change overexposes routes or workload ports.'),
    ],
  }),
  lab({
    id:'migration-drain',area:wan,title:'Drain a primary circuit for maintenance',
    summary:'Prepare a planned cutover with explicit capacity and rollback evidence.',
    ticket:'Move site traffic off a 500 Mb/s circuit before maintenance. Peak load is 320 Mb/s. Preserve management and prepare a verified rollback.',
    level:'Architect',kind:'Design',minutes:15,
    nodes:[node('site','BRANCH','WAN edge router'),node('old','PRIMARY','WAN cloud'),node('new','SECONDARY','WAN cloud'),node('hq','HQ','WAN edge router')],
    links:[link('site','old','500 Mb/s primary',healthyIf(s=>s.drain==='none')),link('site','new','Secondary path',healthyIf(s=>Number(s.capacity)>=320)),link('old','hq','Primary carrier'),link('new','hq','Secondary carrier')],
    controls:[
      control('capacity','new','Verified secondary capacity','200',o('200','200 Mb/s'),o('500','500 Mb/s provisioned')),
      control('drain','site','Traffic drain approach','none',o('none','No drain'),o('shutdown','Shut primary before validation'),o('graceful','Adjust route preference and confirm drain')),
      control('rollback','hq','Rollback and management plan','none',o('none','None'),o('checkpoint','Record old preference and test out-of-band access')),
    ],
    diagnostics:[diagnostic('traffic','site','Review utilization and drain status',s=>'Observed peak 320 Mb/s, planned secondary '+s.capacity+' Mb/s, drain mode '+s.drain+'.')],
    checks:[
      check('capacity-check','Verify peak traffic fits the secondary',s=>Number(s.capacity)>=320,'The 500 Mb/s secondary carries the 320 Mb/s peak.','The current alternate has insufficient capacity.'),
      check('safe-change','Validate drain sequencing and rollback',s=>s.capacity==='500'&&s.drain==='graceful'&&s.rollback==='checkpoint','Traffic shifts with the primary still available, and management can restore the previous preference.','Provide capacity and validated out-of-band rollback before the circuit is taken down.'),
    ],
  }),
];

function qosReady(s) { return s.shaper==='20'&&s.queue==='voice'; }

export const dataCenterLabs = [
  lab({
    id:'server-redundancy',area:dc,title:'Restore redundant server attachment',
    summary:'Detect a server bundle whose backup NIC lands in the wrong network.',
    ticket:'Restore two independent links for VM-HOST-7. Its active and standby uplinks must carry the same workload VLAN to different switches.',
    level:'Professional',
    nodes:[node('host','VM-HOST-7','Virtualization server'),node('la','LEAF-A','Data center switch'),node('lb','LEAF-B','Data center switch'),node('sp','SPINE','Spine switch')],
    links:[link('host','la','NIC 1 primary'),link('host','lb','NIC 2 standby',upIf(serverReady)),link('la','sp','Fabric'),link('lb','sp','Fabric')],
    controls:[
      control('path','host','NIC 2 physical patch','leaf-a',o('leaf-a','LEAF-A'),o('leaf-b','LEAF-B')),
      control('vlan','lb','Standby interface workload VLAN','11',o('11','VLAN 11'),o('22','VLAN 22')),
    ],
    diagnostics:[
      diagnostic('lldp','host','Read NIC discovery and teaming',s=>'NIC 1 → LEAF-A VLAN 22. NIC 2 → '+s.path.toUpperCase()+' with configured LEAF-B VLAN '+s.vlan+'. Mode active/standby.'),
      diagnostic('fabric','lb','Compare workload network on both leaves',s=>'LEAF-B standby access port VLAN '+s.vlan+'. Workload VLAN 22 must be present across the fabric.'),
    ],
    checks:[
      check('independent-paths','Verify distinct switch attachment',s=>s.path==='leaf-b','The two NICs terminate on different leaves.','Both NICs share LEAF-A as a point of failure.'),
      check('fail-leaf','Simulate loss of LEAF-A',serverReady,'The standby leg carries VLAN 22 through LEAF-B.','Check the physical patch and workload VLAN on the standby switch.'),
    ],
  }),
  lab({
    id:'vxlan-vni',area:dc,title:'Restore VXLAN segment reachability',
    summary:'Underlay IP reachability works, but tenant endpoints disappear across leaves.',
    ticket:'Restore tenant Blue networking between two VTEPs. The gateway leaf expects VNI 10120 and an approved tenant import target.',
    level:'Professional',minutes:14,
    nodes:[node('host','VM-BLUE','Virtual machine'),node('l1','LEAF-A','VTEP switch'),node('s','SPINE','Spine switch'),node('l2','LEAF-B','VTEP switch'),node('app','BLUE-APP','Application server')],
    links:[link('host','l1','VLAN 120'),link('l1','s','IP underlay'),link('s','l2','IP underlay'),link('l2','app','Tenant overlay',healthyIf(vxlanReady))],
    controls:[
      control('vni','l1','VLAN 120 VNI mapping','10121',o('10121','10121'),o('10120','10120')),
      control('rt','l1','Tenant route-target import','red',o('red','65000:220'),o('blue','65000:120'),o('all','Import all tenant targets')),
    ],
    diagnostics:[
      diagnostic('underlay','l1','Ping remote VTEP',()=> 'Remote VTEP loopback reachable. Underlay forwarding and tunnel endpoint reachability are healthy.'),
      diagnostic('evpn','l1','Inspect EVPN tenant route import',s=>'Local VLAN 120 maps to VNI '+s.vni+'. Import target '+s.rt+'. LEAF-B announces the Blue endpoint for VNI 10120 / RT 65000:120.'),
    ],
    checks:[
      check('mac-ip','Learn remote Blue endpoint and forward',s=>s.vni==='10120'&&s.rt!=='red','Remote endpoint installed in Blue forwarding table.','Align the local VNI and import target with Blue.'),
      check('rt-scope','Verify Red endpoint remains isolated',s=>s.rt==='blue','Red route target 65000:220 is not imported into Blue.','The route-target policy must select Blue only.'),
    ],
  }),
  lab({
    id:'vrf-shared-services',area:dc,title:'Expose one shared service to isolated tenants',
    summary:'Leak a narrow shared-services prefix while isolating application networks.',
    ticket:'VRF BLUE needs corporate DNS at 10.90.0.5. Provide reachability in both directions while keeping BLUE and RED workload spaces isolated.',
    level:'Professional',kind:'Change',
    nodes:[node('blue','BLUE','Tenant client'),node('red','RED','Tenant client'),node('edge','VRF-GW','Router'),node('dns','SHARED-DNS','DNS server')],
    links:[link('blue','edge','VRF BLUE'),link('red','edge','VRF RED'),link('edge','dns','Shared-services VRF',healthyIf(s=>s.imports==='dns'&&s.returns==='blue'))],
    controls:[
      control('imports','edge','BLUE imports','none',o('none','None'),o('dns','DNS server /32 only'),o('all','All tenant and shared routes')),
      control('returns','edge','Shared DNS return routes','none',o('none','None'),o('blue','Approved BLUE client prefix only')),
    ],
    diagnostics:[diagnostic('lookup','edge','Inspect per-VRF routing decisions',s=>'BLUE resolves the shared DNS destination via '+s.imports+'. Shared services return route: '+s.returns+'. Overlapping tenant networks remain valid only when isolated.')],
    checks:[
      check('dns-flow','Resolve a DNS query from BLUE',s=>s.imports!=='none'&&s.returns==='blue','The DNS request and reply both have a usable route.','Import the service prefix and add the approved return route.'),
      check('tenant-isolation','Verify BLUE cannot route to RED',s=>s.imports!=='all','RED prefixes remain outside BLUE.','Broad route leaking compromises tenant isolation.'),
    ],
  }),
  lab({
    id:'leaf-spine-capacity',area:dc,title:'Size a leaf-spine uplink design',
    summary:'Compare peak load and remaining capacity after losing one spine.',
    ticket:'A leaf needs to carry 140 Gb/s at peak. Provision independent uplinks to survive loss of either spine without oversubscribing that peak.',
    level:'Architect',kind:'Design',minutes:12,
    nodes:[node('servers','RACK HOSTS','Server group'),node('leaf','LEAF','Leaf switch'),node('sa','SPINE-A','Spine switch'),node('sb','SPINE-B','Spine switch')],
    links:[link('servers','leaf','140 Gb/s peak'),link('leaf','sa','Uplink A'),link('leaf','sb','Uplink B',upIf(s=>s.path==='separate'))],
    controls:[
      control('rate','leaf','Usable capacity per uplink path','100',o('100','100 Gb/s'),o('200','200 Gb/s'),o('400','400 Gb/s')),
      control('path','leaf','Uplink termination','shared',o('shared','Both paths on SPINE-A'),o('separate','One path to each spine')),
      control('budget','leaf','Approved design capacity limit','200',o('200','200 Gb/s per path approved'),o('400','Request unapproved 400 Gb/s transceivers')),
    ],
    diagnostics:[diagnostic('capacity','leaf','Calculate surviving path capacity',s=>'Demand: 140 Gb/s. Worst-case single-spine failure capacity: '+(s.path==='separate'?s.rate:'0')+' Gb/s.')],
    checks:[
      check('loss','Simulate loss of either spine',s=>s.path==='separate'&&Number(s.rate)>=140,'Surviving independent spine carries the 140 Gb/s peak.','Independent paths must each carry the full documented peak.'),
      check('approved','Validate against approved hardware',s=>s.budget==='200'&&Number(s.rate)<=200,'The selected uplinks are within the approved 200 Gb/s-per-path design limit.','400 Gb/s paths are outside the approved bill of materials.'),
    ],
  }),
  lab({
    id:'microseg-east-west',area:dc,title:'Contain east-west workload traffic',
    summary:'Validate expected service dependencies before enforcing an allowlist.',
    ticket:'Enforce APP-to-DB policy for tenant BLUE. The web tier needs APP on TCP/8443 and APP needs DB on TCP/5432. A peer workload must not reach DB.',
    level:'Architect',kind:'Design',
    nodes:[node('web','WEB','Virtual machine'),node('app','APP','Application server'),node('db','DB','Database server'),node('peer','PEER','Virtual machine')],
    links:[link('web','app','TCP/8443',healthyIf(s=>s.front!=='none')),link('app','db','TCP/5432',healthyIf(s=>s.back!=='none')),link('peer','db','Unapproved',healthyIf(s=>s.back!=='all'))],
    controls:[
      control('front','app','APP inbound contract','none',o('none','No Web contract'),o('web','WEB group TCP/8443')),
      control('back','db','DB inbound contract','all',o('all','Whole tenant TCP/5432'),o('none','No database contract'),o('app','APP group TCP/5432')),
      control('mode','db','Enforcement mode','monitor',o('monitor','Monitor only'),o('enforce','Enforced after validation')),
    ],
    diagnostics:[diagnostic('flow-map','app','Review discovered service flows',()=> 'WEB → APP TCP/8443. APP → DB TCP/5432. PEER traffic to DB is not an application dependency.')],
    checks:[
      check('positive','Replay both required application flows',s=>s.front==='web'&&s.back!=='none','Both approved service paths pass.','Declare the web and database dependencies before enforcement.'),
      check('negative','Replay unauthorized peer to database',s=>s.back==='app'&&s.mode==='enforce','PEER is denied at the database policy boundary.','Scope the database permit to APP and enforce the policy.'),
    ],
  }),
];

function serverReady(s) { return s.path==='leaf-b'&&s.vlan==='22'; }
function vxlanReady(s) { return s.vni==='10120'&&s.rt==='blue'; }
