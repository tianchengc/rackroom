import { lab, node, link, control, option as o, diagnostic, check, upIf, healthyIf } from './define.js';

const wireless = 'Wireless';
const security = 'Security and identity';
const enabled = o('on','Enabled');
const disabled = o('off','Disabled');

export const wirelessLabs = [
  lab({
    id:'ap-join',area:wireless,title:'Join a replacement AP to the controller',
    summary:'Separate AP power, IP connectivity, and controller discovery.',
    ticket:'A replacement AP boots but does not join WLC-01. Restore its management path through the approved AP VLAN.',
    nodes:[node('ap','AP-27','Access point'),node('sw','ASW-3','Access switch'),node('wlc','WLC-01','Wireless controller')],
    links:[link('ap','sw','PoE+ Ethernet'),link('sw','wlc','AP management to controller',upIf(apReady))],
    controls:[
      control('vlan','sw','AP management access VLAN','10',o('10','VLAN 10 staff'),o('33','VLAN 33 AP management')),
      control('discovery','ap','Controller discovery','old',o('old','Retired WLC address'),o('correct','WLC-01 10.33.0.8'),o('blank','No controller discovery')),
    ],
    diagnostics:[
      diagnostic('boot','ap','Read AP boot status',s=>'PoE granted. DHCP address '+(s.vlan==='33'?'10.33.0.27':'10.10.0.27')+'. '+(apReady(s)?'CAPWAP joined WLC-01.':'CAPWAP discovery has no valid controller response.')),
      diagnostic('join-log','wlc','Read the controller join table',s=>apReady(s)?'AP-27 joined and expected radios are up.':'No join entry for AP-27 on WLC-01.'),
    ],
    checks:[
      check('mgmt','Verify the AP management subnet',s=>s.vlan==='33','AP-27 obtains a VLAN 33 address.','AP-27 is attached to the staff VLAN.'),
      check('joined','Verify CAPWAP join',apReady,'AP-27 joined WLC-01.','Check both the management VLAN and controller address.'),
    ],
  }),
  lab({
    id:'ssid-vlan',area:wireless,title:'Repair guest Wi-Fi VLAN mapping',
    summary:'The client associates but receives no guest lease.',
    ticket:'Restore the guest SSID. It must place clients on guest VLAN 40 and keep staff on its existing VLAN 20.',
    nodes:[node('guest','GUEST','Wireless client'),node('ap','AP-04','Access point'),node('wlc','WLC','Wireless controller'),node('dhcp','DHCP','DHCP server')],
    links:[link('guest','ap','Guest SSID'),link('ap','wlc','CAPWAP'),link('wlc','dhcp','Guest client VLAN',healthyIf(guestReady))],
    controls:[
      control('guestMap','wlc','Guest policy VLAN','30',o('30','VLAN 30 retired'),o('40','VLAN 40 guests'),o('20','VLAN 20 staff')),
      control('guestPath','wlc','VLAN 40 path to gateway','blocked',o('blocked','Excluded from uplink'),o('allowed','Allowed on uplink')),
    ],
    diagnostics:[
      diagnostic('assoc','ap','Inspect client association',()=> 'Guest client associated and authenticated. RSSI –55 dBm.'),
      diagnostic('policy','wlc','Inspect VLAN assignment',s=>'Guest client assigned to VLAN '+s.guestMap+'. VLAN 40 is '+s.guestPath+' on the controller uplink.'),
    ],
    checks:[
      check('lease','Acquire a guest lease',guestReady,'Guest lease from VLAN 40 and upstream gateway reachable.','Update both the SSID policy mapping and the guest VLAN path.'),
      check('isolation','Check guest separation from staff',s=>s.guestMap!=='20','Guest policy does not place clients on VLAN 20.','Guest devices have been assigned to the staff network.'),
    ],
  }),
  lab({
    id:'wifi-channel-plan',area:wireless,title:'Reduce co-channel contention',
    summary:'Signal is strong, but adjacent cells compete for the same airtime.',
    ticket:'Two adjacent APs serve 2.4 GHz clients. Adjust AP-B and verify contention falls without putting AP-B on the nearby occupied channel.',
    level:'Professional',kind:'Design',
    nodes:[node('a','AP-A','Access point'),node('b','AP-B','Access point'),node('c','AP-C','Access point'),node('client','CLIENT','Wireless client')],
    links:[link('a','client','2.4 GHz channel 1'),link('b','client','AP-B cell',healthyIf(rfReady)),link('c','client','Nearby channel 11')],
    controls:[
      control('channel','b','AP-B primary channel','1',o('1','1'),o('6','6'),o('11','11')),
      control('width','b','AP-B channel width','40',o('20','20 MHz'),o('40','40 MHz')),
    ],
    diagnostics:[diagnostic('survey','b','Read onsite RF survey',s=>'AP-A ch 1; AP-C ch 11. AP-B ch '+s.channel+' at '+s.width+' MHz. Predicted retry rate '+(rfReady(s)?'4%':'27%')+'. RSSI is within target.')],
    checks:[
      check('airtime','Verify retry rate below 10%',rfReady,'Retry rate 4%. Adjacent cells use 1, 6 and 11 at 20 MHz.','Assign AP-B the clear 20 MHz channel in the surveyed plan.'),
      check('coverage','Check coverage at overlap boundary',()=>true,'Both surveyed client positions meet the exercise signal target.','The supplied survey covers the boundary.'),
    ],
  }),
  lab({
    id:'wifi-roaming',area:wireless,title:'Keep a voice call alive while roaming',
    summary:'Separate a radio coverage issue from a mismatched mobility profile.',
    ticket:'Handsets lose calls crossing from AP-A to AP-B. Match the profile and verify a simulated roam within the voice latency budget.',
    level:'Professional',
    nodes:[node('phone','PHONE','Wireless client'),node('a','AP-A','Access point'),node('b','AP-B','Access point'),node('wlc','WLC','Wireless controller')],
    links:[link('phone','a','Start cell'),link('phone','b','Target cell',healthyIf(roamReady)),link('a','wlc','Campus WLAN'),link('b','wlc','Campus WLAN')],
    controls:[
      control('profile','wlc','AP-B voice WLAN profile','legacy',o('legacy','Legacy profile'),o('same','Match AP-A voice profile')),
      control('ft','wlc','Fast transition for supported handsets','off',enabled,disabled),
    ],
    diagnostics:[diagnostic('walk','phone','Read corridor survey',()=> 'Both AP cells reach at least –63 dBm in the roam zone. The handsets support 802.11r.'),diagnostic('roam','wlc','Read last roam outcome',s=>roamReady(s)?'Roam completed in 52 ms.':'Full reauthentication interrupted the voice stream.')],
    checks:[
      check('compat','Verify matching voice mobility profiles',s=>s.profile==='same','Both APs serve the same voice mobility profile.','AP-B still uses the legacy profile.'),
      check('call','Simulate corridor roam below 100 ms',roamReady,'52 ms handoff. Simulated call remains active.','Match the profiles and enable supported fast transition.'),
    ],
  }),
];

function apReady(s) { return s.vlan==='33'&&s.discovery==='correct'; }
function guestReady(s) { return s.guestMap==='40'&&s.guestPath==='allowed'; }
function rfReady(s) { return s.channel==='6'&&s.width==='20'; }
function roamReady(s) { return s.profile==='same'&&s.ft==='on'; }

export const securityLabs = [
  lab({
    id:'acl-segmentation',area:security,title:'Permit an application through segmentation',
    summary:'Create a narrow policy and check both allowed and denied flows.',
    ticket:'QA users need HTTPS to the staging server. Keep SSH and other QA-to-staging traffic blocked.',
    kind:'Change',
    nodes:[node('qa','QA-CLIENT','Workstation'),node('gw','SEG-GW','Firewall'),node('stage','STAGE','Application server')],
    links:[link('qa','gw','QA VLAN'),link('gw','stage','Segment boundary',healthyIf(s=>s.policy==='https'&&s.order==='early'))],
    controls:[
      control('policy','gw','QA-to-staging rule','none',o('none','No extra permit'),o('https','Permit TCP/443 to STAGE'),o('any','Permit all ports to STAGE')),
      control('order','gw','Permit relative to deny','late',o('late','After the zone deny'),o('early','Before the zone deny')),
    ],
    diagnostics:[diagnostic('policy-trace','gw','Trace the QA flow',s=>s.order==='late'?'QA → STAGE: first-match default deny before proposed rule.':'QA → STAGE, proposed rule: '+s.policy+'. Unmatched packets continue to the zone deny.')],
    checks:[
      check('https','Allow QA HTTPS',s=>s.order==='early'&&s.policy!=='none','TCP/443 reaches STAGE and returns through the stateful firewall.','A first-match rule is blocking approved TCP/443.'),
      check('ssh','Keep QA SSH blocked',s=>s.order==='late'||s.policy!=='any','TCP/22 is denied.','The staging rule opens TCP/22 beyond the requested scope.'),
    ],
  }),
  lab({
    id:'dot1x-onboarding',area:security,title:'Restore 802.1X access for a managed laptop',
    summary:'Separate authentication success from authorization and network placement.',
    ticket:'WS-MGMT has a valid managed identity but cannot receive the staff policy. Restore EAP-TLS authentication and VLAN 20 authorization.',
    constraints:['Retain the guest/quarantine fallback for unmanaged clients.'],
    level:'Professional',minutes:12,
    nodes:[node('pc','WS-MGMT','Workstation'),node('sw','ASW-1','Access switch'),node('ise','ISE','RADIUS identity server')],
    links:[link('pc','sw','802.1X controlled port',healthyIf(dot1xReady)),link('sw','ise','RADIUS',upIf(s=>s.auth==='ise'))],
    controls:[
      control('auth','sw','AAA authentication source','old',o('old','Retired RADIUS server'),o('ise','Approved ISE server'),o('open','Open access')),
      control('policy','ise','Managed workstation authorization','guest',o('guest','Guest/quarantine VLAN'),o('staff','Permit staff VLAN 20'),o('everyone','Assign VLAN 20 to all identities')),
    ],
    diagnostics:[
      diagnostic('session','sw','Show access session',s=>s.auth==='ise'?'EAP-TLS authenticated. Authorization: '+s.policy+'.':'No approved RADIUS authentication for WS-MGMT.'),
      diagnostic('logs','ise','Read ISE Live Logs',s=>s.auth==='ise'?'Managed certificate identity matched. Authorization result '+s.policy+'.':'No request received from ASW-1 on approved ISE node.'),
    ],
    checks:[
      check('managed','Verify managed staff assignment',dot1xReady,'WS-MGMT authenticated via ISE and received VLAN 20.','Authenticate against ISE and authorize managed clients for VLAN 20.'),
      check('unmanaged','Verify an unmanaged client stays restricted',s=>s.auth!=='open'&&s.policy!=='everyone','Unmanaged clients remain outside the staff authorization.','Open access or a universal staff policy bypasses the intended restriction.'),
    ],
  }),
  lab({
    id:'dhcp-snooping',area:security,title:'Block unauthorized DHCP offers',
    summary:'Protect workstation leases and preserve the legitimate uplink path.',
    ticket:'Several clients report the wrong gateway after a device was attached to an edge port. Enable DHCP snooping for staff VLAN 20 with a single trusted uplink.',
    level:'Professional',
    nodes:[node('ws','STAFF','Workstation'),node('sw','ASW-1','Access switch'),node('legit','CORP-DHCP','DHCP server'),node('rogue','UNAPPROVED','Host')],
    links:[link('ws','sw','VLAN 20 client'),link('sw','legit','Trusted uplink',healthyIf(s=>s.trust!=='none')),link('sw','rogue','Edge port',healthyIf(s=>s.scope!=='20'||s.trust==='all'))],
    controls:[
      control('scope','sw','DHCP snooping VLAN scope','off',o('off','Disabled'),o('20','Enable on VLAN 20'),o('30','Enable on VLAN 30')),
      control('trust','sw','Trusted ports','none',o('none','None'),o('uplink','DHCP uplink only'),o('all','All switch ports')),
    ],
    diagnostics:[diagnostic('offers','sw','Inspect offers on the staff VLAN',s=>s.scope!=='20'?'Both the corporate and edge offers are visible.':s.trust==='all'?'Both offers arrive on trusted ports.':s.trust==='none'?'No offer is accepted. The approved uplink is also untrusted.':'Only the corporate offer passes. The edge offer increments a drop counter.')],
    checks:[
      check('legit','Accept the corporate lease',s=>s.scope!=='20'||s.trust!=='none','Corporate DHCP offer accepted.','DHCP snooping drops the corporate offer on the untrusted uplink.'),
      check('reject','Reject an offer from an edge port',s=>s.scope==='20'&&s.trust!=='all','Untrusted edge offer dropped on VLAN 20.','Enable inspection for the affected VLAN and restrict port trust.'),
    ],
  }),
  lab({
    id:'admin-plane',area:security,title:'Restrict access to the management plane',
    summary:'Preserve remote administration while removing broad reachability.',
    ticket:'Limit management login to approved ops hosts and require SSH. Verify the change from both operations and a user subnet.',
    kind:'Change',level:'Professional',
    nodes:[node('ops','OPS-JUMP','Jump server'),node('sw','CORE-SW','Core switch'),node('user','USER-PC','Workstation')],
    links:[link('ops','sw','Admin VRF'),link('user','sw','User VLAN',healthyIf(s=>s.sources!=='ops'))],
    controls:[
      control('sources','sw','Management login sources','all',o('all','Any subnet'),o('ops','Approved operations subnet'),o('off','No remote sources')),
      control('protocol','sw','Remote login protocols','both',o('both','SSH and Telnet'),o('ssh','SSH only')),
    ],
    diagnostics:[diagnostic('line','sw','Inspect remote login policy',s=>'VTY source policy '+s.sources+'; transports '+s.protocol+'. Console remains available in this exercise.')],
    checks:[
      check('ops-ssh','Verify operators can connect over SSH',s=>s.sources!=='off','OPS-JUMP reaches the SSH service.','Remote management was blocked for operations.'),
      check('user-block','Verify user subnet and Telnet are denied',s=>s.sources==='ops'&&s.protocol==='ssh','User subnet SSH denied. Telnet denied from any subnet.','Narrow the allowed sources and disable Telnet.'),
    ],
  }),
  lab({
    id:'vpn-routing',area:security,title:'Restore a service route through a site VPN',
    summary:'Both tunnel endpoints are up, but the branch app prefix is missing.',
    ticket:'Restore branch connectivity to the private service subnet using the existing route-based VPN. Preserve Internet breakout.',
    level:'Professional',
    nodes:[node('pc','BR-USER','Workstation'),node('vpn','BR-EDGE','VPN firewall'),node('dc','DC-EDGE','VPN firewall'),node('app','PRIVATE-APP','Application server')],
    links:[link('pc','vpn','Branch LAN'),link('vpn','dc','Existing encrypted tunnel',healthyIf(vpnReady)),link('dc','app','Private service subnet')],
    controls:[
      control('private','vpn','Private service next hop','internet',o('internet','Internet default'),o('tunnel','Existing VPN interface')),
      control('return','dc','Branch prefix next hop','none',o('none','No private branch route'),o('tunnel','Existing VPN interface')),
      control('default','vpn','Default Internet path','direct',o('direct','Local ISP'),o('tunnel','Send all traffic into tunnel')),
    ],
    diagnostics:[
      diagnostic('tunnel','vpn','Inspect existing tunnel and routes',s=>'Tunnel state up. Forward lookup for service prefix: '+s.private+'.'),
      diagnostic('ret','dc','Inspect return path',s=>'Route to branch client subnet: '+s.return+'.'),
    ],
    checks:[
      check('private-service','Reach the private service',vpnReady,'Forward and reverse routes use the tunnel.','An established tunnel cannot forward traffic without matching routes in both directions.'),
      check('internet','Preserve approved Internet breakout',s=>s.default==='direct','Public traffic still exits the branch ISP.','A default route into the private tunnel changes breakout policy.'),
    ],
  }),
  lab({
    id:'firewall-change-review',area:security,title:'Stage and verify a firewall migration',
    summary:'Review flow tests before replacing an existing rule boundary.',
    ticket:'Migrate billing HTTPS to the new firewall. Preserve the app and database paths while keeping clients away from direct database access.',
    level:'Architect',kind:'Design',minutes:15,
    nodes:[node('user','BILLING USERS','Client'),node('fw','NEW-FW','Firewall'),node('app','BILLING','Application server'),node('db','DB','Database server')],
    links:[link('user','fw','Client zone'),link('fw','app','App zone',healthyIf(s=>s.front!=='deny')),link('app','db','Data zone',healthyIf(s=>s.back!=='deny'))],
    controls:[
      control('front','fw','Client-to-app policy','deny',o('deny','Deny'),o('https','Client → app TCP/443'),o('any','Client → any service')),
      control('back','fw','App-to-database policy','deny',o('deny','Deny'),o('app-db','App identity → DB TCP/5432'),o('shared','Client and app → DB TCP/5432')),
      control('stage','fw','Cutover plan','flash',o('flash','Immediate cutover'),o('review','Shadow flow comparison and rollback checkpoint')),
    ],
    diagnostics:[diagnostic('matrix','fw','Read approved flow matrix',()=> 'BILLING USERS → BILLING TCP/443. BILLING → DB TCP/5432. Direct user to DB is explicitly denied. Existing firewall must be recoverable.')],
    checks:[
      check('service','Replay application and database probes',s=>s.front!=='deny'&&s.back!=='deny','Clients reach billing, and billing reaches its database.','One of the required dependencies is blocked.'),
      check('negative','Replay unapproved user flows',s=>s.front==='https'&&s.back==='app-db','Non-HTTPS app access and direct user-to-DB access are denied.','The migration introduces a broader rule than the approved matrix.'),
      check('rollback','Validate staged cutover and rollback evidence',s=>s.stage==='review','Old and new policy outputs can be compared before changing the path. A rollback checkpoint is recorded.','A same-window direct cutover provides neither comparison nor rollback checkpoint.'),
    ],
  }),
];

function dot1xReady(s) { return s.auth==='ise'&&s.policy==='staff'; }
function vpnReady(s) { return s.private==='tunnel'&&s.return==='tunnel'; }
