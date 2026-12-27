import { lab, node, link, control, option as o, diagnostic, check, upIf, healthyIf } from './define.js';

const operations = 'Network operations';
const design = 'Architecture and design';

export const operationsLabs = [
  lab({
    id:'span-capture',area:operations,title:'Capture a failed client connection',
    summary:'Mirror the correct source and identify the first missing protocol response.',
    ticket:'A client cannot open the application. Collect a bidirectional capture on its access port and identify the point at which the connection stalls.',
    level:'Professional',
    nodes:[node('client','CLIENT','Workstation'),node('sw','ASW-1','Access switch'),node('app','APP','Application server'),node('cap','ANALYZER','Capture workstation')],
    links:[link('client','sw','Gi1/0/14 client access'),link('sw','app','Uplink'),link('sw','cap','SPAN destination',upIf(s=>s.source==='client'))],
    controls:[
      control('source','sw','Mirror source','uplink',o('uplink','Server-side trunk'),o('client','Gi1/0/14 client port')),
      control('direction','sw','Mirror direction','rx',o('rx','Ingress only'),o('tx','Egress only'),o('both','Both directions')),
      control('finding','cap','Incident finding','none',o('none','Unclassified'),o('dns','Missing DNS answer'),o('tcp','TCP SYN sent, no SYN-ACK'),o('tls','Application TLS alert')),
    ],
    diagnostics:[diagnostic('capture','cap','Capture a client request',s=>s.source!=='client'?'Trunk capture includes mixed flows and unrelated clients.':s.direction==='both'?'DNS A query and response. Client sends SYN 192.0.2.20:443 three times. No SYN-ACK seen.':'Partial trace. Direction is insufficient to establish whether the reply reaches the client.')],
    checks:[
      check('path','Verify authorized capture placement',s=>s.source==='client'&&s.direction==='both','Capture is scoped to one access port and includes both directions.','Select the requested source and both directions.'),
      check('trace-finding','Correlate finding with capture', (s,h)=>s.source==='client'&&s.direction==='both'&&s.finding==='tcp'&&h.some(event=>event.diagnosticId==='capture'&&event.state.source==='client'&&event.state.direction==='both'),'The trace pins the failure to TCP establishment.','Run the scoped capture and classify its first missing response.'),
    ],
  }),
  lab({
    id:'snmp-telemetry',area:operations,title:'Restore monitored interface telemetry',
    summary:'Fix a monitoring outage without relaxing the management boundary.',
    ticket:'OPS-COLLECTOR has stale interface counters after switch replacement. Restore the approved telemetry path without exposing monitoring to user subnets.',
    level:'Professional',
    nodes:[node('sw','ASW-1','Access switch'),node('ops','OPS-COLLECTOR','Monitoring server'),node('user','USER-01','Workstation')],
    links:[link('sw','ops','Read-only management queries',healthyIf(telemetryReady)),link('sw','user','User VLAN')],
    controls:[
      control('version','sw','Monitoring profile','off',o('off','Disabled'),o('v2c','Legacy v2c community'),o('v3','Approved read-only SNMPv3 profile')),
      control('source','sw','Allowed management source','retired',o('retired','Retired collector'),o('ops','Current OPS-COLLECTOR'),o('all','Any source')),
    ],
    diagnostics:[diagnostic('monitor','ops','Read last collector response',s=>telemetryReady(s)?'Latest interface counter scrape accepted from the approved collector.':'Collector receives no accepted response with the current profile and source restriction.')],
    checks:[
      check('scrape','Read interface counters from the approved collector',telemetryReady,'Read-only interface counters arrive through the management path.','Match the approved profile and current collector source.'),
      check('user','Verify a user subnet query is denied',s=>s.source!=='all','User subnet is outside the telemetry source list.','The change exposes monitoring beyond the management plane.'),
    ],
  }),
  lab({
    id:'flow-export',area:operations,title:'Identify a congesting flow',
    summary:'Use ingress flow records to attribute a spike to a workload.',
    ticket:'Utilization alerts show repeated spikes. Enable approved flow export on the branch ingress and classify the largest flow.',
    level:'Professional',
    nodes:[node('br','BR-RTR','Router'),node('backup','BACKUP','Backup server'),node('wan','WAN','WAN router'),node('nms','FLOW-COLLECTOR','Monitoring server')],
    links:[link('backup','br','Branch ingress'),link('br','wan','WAN egress',()=> 'degraded'),link('br','nms','Flow records',upIf(s=>s.export==='approved'))],
    controls:[
      control('export','br','Flow export placement','off',o('off','Disabled'),o('approved','Ingress monitor → approved collector'),o('egress','Egress outside NAT → collector')),
      control('finding','nms','Largest source traffic','none',o('none','Unknown'),o('dns','DNS requests'),o('backup','10.77.0.40 replication'),o('voice','Voice media')),
    ],
    diagnostics:[diagnostic('flows','nms','Read top branch talkers',s=>s.export==='approved'?'10.77.0.40 → 192.0.2.90, replication: 420 Mb/s. Next highest source: 12 Mb/s.':s.export==='egress'?'Post-NAT traffic combined under a shared source. Branch workload attribution is unavailable.':'No flow records from BR-RTR.')],
    checks:[
      check('records','Collect identifiable source flow records',s=>s.export==='approved','Collector records original branch source IPs.','Choose the approved pre-NAT ingress monitor.'),
      check('talker','Record the largest observed source',(s,h)=>s.export==='approved'&&s.finding==='backup'&&h.some(event=>event.diagnosticId==='flows'&&event.state.export==='approved'),'Replication host 10.77.0.40 accounts for the spike.','Collect flow observations and identify the dominant source.'),
    ],
  }),
  lab({
    id:'safe-config-rollout',area:operations,title:'Roll out a controlled config change',
    summary:'Limit blast radius and demonstrate that config drift is corrected safely.',
    ticket:'Move branch NTP settings to the approved reference. Stage a change that preserves the management path and produces evidence for rollback.',
    level:'Professional',kind:'Change',minutes:12,
    nodes:[node('runner','NETOPS','Automation server'),node('canary','BR-01','Canary switch'),node('fleet','BR-FLEET','Fleet of switches')],
    links:[link('runner','canary','Canary configuration'),link('runner','fleet','Controlled batch',healthyIf(s=>s.target==='staged'&&s.method==='merge'))],
    controls:[
      control('target','runner','Rollout scope','fleet',o('fleet','All devices immediately'),o('staged','Select canary, then approved batches')),
      control('method','runner','Configuration operation','replace',o('replace','Replace full configuration'),o('merge','Apply intended NTP diff only')),
      control('rollback','canary','Before-change snapshot','none',o('none','None'),o('saved','Save running config and rollback reference')),
    ],
    diagnostics:[diagnostic('diff','runner','Review candidate diff',s=>s.method==='merge'?'One intended NTP setting changes. Management lines and access policy unchanged.':'Full replacement changes NTP and removes existing management/access lines.'),diagnostic('preflight','canary','Run canary reachability and time checks',s=>s.target==='staged'&&s.method==='merge'?'Canary retains management and reaches the approved NTP server.':'Canary safety proof is missing.')],
    checks:[
      check('guardrails','Validate narrow change with canary evidence',(s,h)=>s.target==='staged'&&s.method==='merge'&&h.some(event=>event.diagnosticId==='preflight'&&event.state.target==='staged'&&event.state.method==='merge'),'Canary remains reachable and the intended diff is suitable for batch rollout.','Stage the intended diff and collect canary verification before rollout.'),
      check('rollback-plan','Verify rollback reference',s=>s.rollback==='saved','A pre-change snapshot can restore the NTP configuration.','No recoverable before-change reference exists.'),
    ],
  }),
  lab({
    id:'firmware-staged',area:operations,title:'Plan a safe switch software upgrade',
    summary:'Prepare compatible images, redundant throughput, and fallback.',
    ticket:'Upgrade a redundant switch pair. Keep critical traffic online and ensure that the operator can roll back if one switch fails validation.',
    level:'Professional',kind:'Change',
    nodes:[node('ops','NETOPS','Management server'),node('a','DSW-A','Distribution switch'),node('b','DSW-B','Distribution switch'),node('srv','SERVICE','Application server')],
    links:[link('ops','a','Out-of-band'),link('ops','b','Out-of-band'),link('a','srv','Primary service path'),link('b','srv','Redundant path')],
    controls:[
      control('image','ops','Software image readiness','unchecked',o('unchecked','Unverified image'),o('verified','Approved model, upgrade path and integrity verified')),
      control('window','ops','Upgrade sequencing','parallel',o('parallel','Reload both switches together'),o('rolling','Upgrade and validate standby first')),
      control('fallback','b','Recovery preparation','none',o('none','None'),o('ready','Retain prior image, configs and OOB access')),
    ],
    diagnostics:[diagnostic('redundancy','srv','Run standby-path preflight',()=> 'Remaining switch can carry the 1900 Mb/s observed peak. Application health probes can run through either switch.'),diagnostic('support','ops','Review approved compatibility record',s=>s.image==='verified'?'Platform model, approved release train, upgrade path and signed image record match.':'No verified compatibility record is attached.')],
    checks:[
      check('availability','Simulate a rolling reboot',s=>s.window==='rolling','One validated service path remains available throughout each reboot.','Parallel reboot removes both paths at once.'),
      check('recovery','Verify image readiness and rollback',s=>s.image==='verified'&&s.fallback==='ready','Compatible release, previous image and OOB recovery are present.','Verify compatibility and prepare a recoverable fallback before proceeding.'),
    ],
  }),
  lab({
    id:'incident-triage',area:operations,title:'Triage an application connectivity incident',
    summary:'Use evidence from different layers and hand off the first failed dependency.',
    ticket:'Users report that the payroll app is down. Bound the scope and hand off the isolated fault without changing a healthy network.',
    nodes:[node('u','USERS','Workstation'),node('gw','CORE','Router'),node('fw','FW','Firewall'),node('app','PAYROLL','Application server')],
    links:[link('u','gw','LAN'),link('gw','fw','Routed transit'),link('fw','app','App flow',()=> 'degraded')],
    controls:[
      control('owner','u','Incident owner','undecided',o('undecided','Unassigned'),o('network','Routing operations'),o('firewall','Firewall team'),o('app','Payroll application team')),
      control('response','gw','Immediate action','investigate',o('investigate','Preserve network state and collect evidence'),o('bounce','Reload core router')),
    ],
    diagnostics:[
      diagnostic('network','gw','Check affected subnet and routed reachability',()=> 'Clients on all tested subnets can ping the application address. Other services work.'),
      diagnostic('decision','fw','Check TCP/443 flow decision',()=> 'Firewall allowed the flow. The app host replied with TCP RST.'),
      diagnostic('host','app','Read local service status',()=> 'The host is alive. No process is listening on 443 after the application deployment.'),
    ],
    checks:[
      check('handoff','Record a handoff backed by Layer 3 and Layer 4 evidence',(s,h)=>s.owner==='app'&&['network','decision','host'].every(id=>h.some(event=>event.diagnosticId===id)),'Application team receives the scope, TCP reset and missing listener evidence.','Collect the routing, firewall and service observations before classifying the owning team.'),
      check('blast','Preserve availability for unrelated services',s=>s.response==='investigate','No change to healthy routing infrastructure.','Reloading CORE introduces a second incident.'),
    ],
  }),
  lab({
    id:'disaster-restore',area:operations,title:'Recover a failed distribution switch',
    summary:'Restore the right config and verify recovery before reconnecting production.',
    ticket:'A spare has replaced DSW-7. Recover the approved configuration and validate management and service routes while the spare is isolated.',
    level:'Professional',
    nodes:[node('repo','CONFIG-VAULT','Backup server'),node('sw','DSW-7','Distribution switch'),node('mgmt','OOB','Management switch'),node('core','CORE','Core router')],
    links:[link('repo','mgmt','Backup management'),link('mgmt','sw','Out-of-band'),link('sw','core','Production uplink',upIf(s=>s.uplink==='live'))],
    controls:[
      control('snapshot','sw','Configuration source','factory',o('factory','Factory default'),o('other','Last backup from another switch'),o('verified','Last known-good DSW-7 snapshot')),
      control('uplink','sw','Production connection','isolated',o('isolated','Isolated'),o('live','Connected')),
    ],
    diagnostics:[diagnostic('staged','sw','Compare staged addressing and routes',s=>s.snapshot==='verified'&&s.uplink==='isolated'?'Device identity DSW-7, expected uplink addresses, management route and service prefixes.':'The staged state is missing the expected config or is already in production.')],
    checks:[
      check('rehydrate','Verify DSW-7 backup configuration',s=>s.snapshot==='verified','Restored per-device management and network configuration.','Use the verified DSW-7 backup.'),
      check('activate','Verify isolation check preceded production connection',(s,h)=>s.uplink==='live'&&stagedBeforeProduction(h),'Staged config checked while isolated. Production uplink is now connected.','Stage the correct snapshot, inspect while isolated, then reconnect.'),
    ],
  }),
];

function telemetryReady(s) { return s.version==='v3'&&s.source==='ops'; }
function stagedBeforeProduction(history) {
  let validSnapshot = false;
  let isolated = true;
  let inspected = false;
  let approvedActivation = false;
  for (const event of history) {
    if (event.controlId === 'snapshot') {
      validSnapshot = event.value === 'verified';
      inspected = false;
    }
    if (event.diagnosticId === 'staged' && isolated && validSnapshot) inspected = true;
    if (event.controlId === 'uplink') {
      isolated = event.value === 'isolated';
      approvedActivation = !isolated && inspected;
    }
  }
  return approvedActivation;
}

export const designLabs = [
  lab({
    id:'campus-failure-domain',area:design,title:'Design a resilient campus block',
    summary:'Choose an access and distribution pattern that limits the outage domain.',
    ticket:'Two buildings need reliable access. A distribution failure may degrade capacity but must retain external reachability, and an access broadcast must remain inside its building.',
    level:'Architect',kind:'Design',minutes:15,
    nodes:[node('a','BLDG-A','Access switch'),node('b','BLDG-B','Access switch'),node('da','DIST-A','Distribution switch'),node('db','DIST-B','Distribution switch'),node('core','CORE','Core router')],
    links:[link('a','da','Access uplink A'),link('a','db','Redundant uplink',upIf(s=>s.up==='dual')),link('b','db','Access uplink B'),link('b','da','Redundant uplink',upIf(s=>s.up==='dual')),link('da','core','Routed core'),link('db','core','Routed core')],
    controls:[
      control('up','a','Building upstream attachment','single',o('single','Single distribution switch'),o('dual','Independent distribution paths')),
      control('boundary','da','Building broadcast boundary','stretched',o('stretched','Stretched Layer 2 across buildings'),o('local','Building-local VLANs with routed boundaries')),
    ],
    diagnostics:[diagnostic('blast-radius','core','Review logical blast radius',s=>'Distribution failover '+(s.up==='dual'?'available':'unavailable')+'. Broadcast extends '+(s.boundary==='local'?'within one building.':'across both buildings.'))],
    checks:[
      check('availability','Simulate failure of either distribution switch',s=>s.up==='dual','Both buildings retain an independent upstream path.','The building with only one attachment loses service.'),
      check('limit','Inject a building access broadcast',s=>s.boundary==='local','Broadcast stays within the issuing building.','The stretched VLAN extends the failure domain to both buildings.'),
    ],
  }),
  lab({
    id:'ip-plan',area:design,title:'Allocate and summarize branch subnets',
    summary:'Fit each department into a forwardable and non-overlapping allocation.',
    ticket:'Use 10.25.8.0/23 for a branch with 180 office devices, 90 lab devices and 24 management devices. Advertise one aggregate to HQ.',
    level:'Architect',kind:'Design',
    nodes:[node('office','OFFICE','Client network'),node('lab','LAB','Client network'),node('mgmt','MANAGEMENT','Management network'),node('br','BR-GW','Router'),node('hq','HQ','Router')],
    links:[link('office','br','Office segment'),link('lab','br','Lab segment'),link('mgmt','br','Management segment'),link('br','hq','Summarized routing',healthyIf(planReady))],
    controls:[
      control('office','br','Office subnet','small',o('small','10.25.8.0/25'),o('fit','10.25.8.0/24')),
      control('lab','br','Lab subnet','overlap',o('overlap','10.25.8.128/25'),o('fit','10.25.9.0/25')),
      control('mgmt','br','Management subnet','small',o('small','10.25.9.128/28'),o('fit','10.25.9.128/27')),
      control('aggregate','hq','Branch route advertisement','narrow',o('narrow','10.25.8.0/24'),o('cover','10.25.8.0/23'),o('wide','10.25.0.0/16')),
    ],
    diagnostics:[diagnostic('demand','hq','Review host demand and allocations',s=>'Demand office 180, lab 90, management 24. Usable office capacity '+(s.office==='fit'?254:126)+', lab 126, management '+(s.mgmt==='fit'?30:14)+'. '+(s.lab==='overlap'?'Lab allocation overlaps the potential /24 office block.':'Lab and office blocks are distinct.'))],
    checks:[
      check('sizes','Validate sizes and disjoint networks',s=>s.office==='fit'&&s.lab==='fit'&&s.mgmt==='fit','254, 126 and 30 usable host addresses with no overlap.','Size each subnet for the stated demand and place it outside the other allocations.'),
      check('aggregate-check','Verify exact upstream aggregate',planReady,'One /23 covers all three approved allocations and no extra branch ranges.','Choose the exact aggregate covering the approved non-overlapping networks.'),
    ],
  }),
  lab({
    id:'wireless-capacity',area:design,title:'Design Wi-Fi for a high-density room',
    summary:'Meeting room sizing depends on usable capacity and uplink power.',
    ticket:'Support 140 active clients while keeping modeled average load no higher than 40 clients per AP. The closet has a 150 W usable PoE budget for these APs.',
    level:'Architect',kind:'Design',
    nodes:[node('room','EVENT ROOM','Wireless clients'),node('aps','AP GROUP','Access point group'),node('sw','ACCESS','PoE switch'),node('ctrl','WLC','Wireless controller')],
    links:[link('room','aps','Client airtime',healthyIf(s=>seatLoad(s)<=40)),link('aps','sw','PoE uplinks',healthyIf(s=>watts(s)<=150)),link('sw','ctrl','AP management')],
    controls:[
      control('count','aps','AP count','2',o('2','2 APs'),o('3','3 APs'),o('4','4 APs'),o('6','6 APs')),
      control('poe','sw','Power reservation per AP','30',o('30','30 W approved model'),o('60','60 W high-draw model')),
      control('planning','ctrl','Channel planning','repeat',o('repeat','All APs use one channel'),o('survey','Use distinct channels based on RF survey')),
    ],
    diagnostics:[diagnostic('calculate','ctrl','Model demand and power',s=>'Estimated '+seatLoad(s)+' clients per AP and '+watts(s)+' W reserved in the closet. Shared channels increase contention beyond this seat model.')],
    checks:[
      check('client-load','Verify ≤40 clients per AP and usable airtime',s=>seatLoad(s)<=40&&s.planning==='survey','Client count per AP meets the model, with independently planned channels.','Increase AP count within power capacity and plan channels from the survey.'),
      check('power-budget','Verify ≤150 W reserved PoE',s=>watts(s)<=150,'Requested AP power fits the allocated PoE budget.','Total AP power exceeds 150 W.'),
    ],
  }),
  lab({
    id:'branch-template',area:design,title:'Standardize a small branch rollout',
    summary:'Build a reusable deployment pattern with management and guest separation.',
    ticket:'Design a template for 25 branches with 35 staff devices, six phones, guest Wi-Fi and a shared WAN access policy. Keep guest traffic out of enterprise segments.',
    level:'Architect',kind:'Design',
    nodes:[node('staff','STAFF','Workstations'),node('guest','GUEST','Wireless clients'),node('edge','BR-EDGE','Router'),node('ops','OPS','Management server'),node('hq','HQ','WAN router')],
    links:[link('staff','edge','Staff VLAN'),link('guest','edge','Guest VLAN',healthyIf(s=>s.guest==='internet')),link('edge','ops','Management',upIf(s=>s.management==='dedicated')),link('edge','hq','Approved WAN routes')],
    controls:[
      control('guest','edge','Guest forwarding','shared',o('shared','Share corporate routing'),o('internet','Isolated guest Internet breakout')),
      control('management','ops','Management placement','shared',o('shared','Staff VLAN'),o('dedicated','Dedicated management segment')),
      control('address','edge','Address allocation method','duplicate',o('duplicate','Reuse identical branch routed prefixes'),o('unique','Unique site prefixes from central allocation')),
    ],
    diagnostics:[diagnostic('requirements','ops','Review branch template dependencies',()=> 'Corporate addresses are routed to HQ. No duplicate branch prefixes are permitted. Guest uses public Internet only. Operators manage devices from an approved network.')],
    checks:[
      check('guest-path','Verify staff/guest and management controls',s=>s.guest==='internet'&&s.management==='dedicated','Guests exit directly and management is reachable only on its approved segment.','Separate guest forwarding and management.'),
      check('second-site','Simulate registration of a second branch',s=>s.address==='unique','HQ installs distinct routes for both branches.','Identical routed prefixes cannot identify the intended site.'),
    ],
  }),
  lab({
    id:'rto-rpo',area:design,title:'Design recovery for a branch service',
    summary:'Translate service limits into a tested redundant path and backup cadence.',
    ticket:'The billing service must resume within 15 minutes and lose at most 10 minutes of changes after a site failure. Design and exercise recovery.',
    level:'Architect',kind:'Design',minutes:12,
    nodes:[node('client','BILLING-OPS','Workstation'),node('primary','SITE-A','Primary application server'),node('secondary','SITE-B','Recovery application server'),node('store','REPLICA','Backup server')],
    links:[link('client','primary','Normal service path'),link('client','secondary','Recovery path',upIf(s=>s.failover==='warm')),link('primary','store','Replication'),link('store','secondary','Restore')],
    controls:[
      control('failover','secondary','Recovery method','cold',o('cold','Cold restore, 45 min'),o('warm','Warm standby and verified DNS, 8 min')),
      control('interval','store','Replication interval','60',o('60','60 min'),o('15','15 min'),o('5','5 min')),
      control('test','client','Recovery checklist','none',o('none','No rehearsal'),o('runbook','Rehearse routing, authentication, application and rollback')),
    ],
    diagnostics:[diagnostic('budget','secondary','Read service recovery objectives',s=>'Modeled recovery '+(s.failover==='warm'?8:45)+' min versus RTO 15 min. Interval '+s.interval+' min versus RPO 10 min.')],
    checks:[
      check('recovery-time','Simulate primary failure and measure RTO',s=>s.failover==='warm'&&s.test==='runbook','Warm recovery succeeds in 8 minutes with application and authentication verified.','Recovery needs an approved warm path and a rehearsed end-to-end procedure.'),
      check('recovery-point','Check worst-case lost changes',s=>Number(s.interval)<=10,'Replication age stays within a 10 minute loss budget.','The replication interval exceeds the RPO.'),
    ],
  }),
];

function planReady(s) { return s.office==='fit'&&s.lab==='fit'&&s.mgmt==='fit'&&s.aggregate==='cover'; }
function seatLoad(s) { return Math.ceil(140 / Number(s.count)); }
function watts(s) { return Number(s.count) * Number(s.poe); }
