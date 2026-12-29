import { check, control, diagnostic, healthyIf, lab, link, node, option, patchCable, upIf } from './define.js';

const rawSocketGuide = 'https://www.cisco.com/c/en/us/td/docs/IIOT/routers/IR1101/software/configuration/guide/b-cisco-ir1101-scg/m-raw-socket-transport.html';
const seaGuide = 'https://www.cisco.com/c/en/us/products/collateral/security/industrial-security/secure-equipment-access/sec-equipment-access-ds.html';

function observationsAfterChange(history, settings) {
  const latest = history.findLastIndex(({controlId})=>settings.includes(controlId));
  return history.slice(latest+1).filter(({diagnosticId})=>diagnosticId);
}

const serialPatched = state => state.lead==='async';
const framingMatches = state => state.framing==='19200-8n1';
const wanReachesRelay = state => state.wan==='up';
const sessionEstablished = state => state.transport==='raw-tcp' && state.privacy==='ot-private' && wanReachesRelay(state);
const receivesReport = state => serialPatched(state) && framingMatches(state) && sessionEstablished(state);
const serialSettings = ['lead','framing','transport','privacy'];

function serialEvidence(history) {
  const observations = observationsAfterChange(history,serialSettings);
  const baseline = observations.findIndex(event=>event.diagnosticId==='report' && receivesReport(event.state));
  const isolated = observations.findIndex((event,index)=>index>baseline && event.diagnosticId==='report' &&
    !wanReachesRelay(event.state) && serialPatched(event.state) && framingMatches(event.state));
  const lastWan = history.findLastIndex(event=>event.controlId==='wan');
  return {
    baseline:baseline>=0,
    isolated:baseline>=0 && isolated>baseline,
    recovered:baseline>=0 && isolated>baseline && observations.slice(isolated+1).some(event=>
      event.diagnosticId==='report' && receivesReport(event.state)) && history.slice(lastWan+1).some(event=>
      event.diagnosticId==='report' && receivesReport(event.state)),
  };
}

const serialBridge = lab({
  id:'ir1101-serial-telemetry',area:'Industrial networks',level:'Professional',kind:'Change',minutes:12,
  title:'Commission serial telemetry across a routed WAN',
  summary:'Move an RS-232 lead to its async port, match framing, and distinguish a live serial source from a healthy WAN session.',
  ticket:'Bring a legacy cabinet temperature logger into the plant telemetry collector via a Cisco IR1101. The logger sends an ASCII report over a documented RS-232 adapter. The collector has a Raw Socket TCP relay in the protected OT routing instance. Enable the new path, observe an upstream fault, and document what recovers.',
  constraints:[
    'Use the labeled RS-232 async socket. Its RJ-45 connector resembles the LAN jacks but carries serial signaling.',
    'The logger is fixed at 19,200 baud, 8 data bits, no parity, and one stop bit. The control and management interfaces are already in service.',
    'The field router initiates TCP to the approved relay over the protected OT WAN. Keep the collector off the office and public networks.',
    'Capture a fresh report before the fault, observe both the serial input and collector during the fault, then collect a new report after recovery.',
  ],
  nodes:[
    node('logger','CABINET LOGGER','RS-232 temperature reports'),
    node('field','IR1101','Async RS-232 and routed WAN','ir1101'),
    node('wan','PRIVATE OT WAN','Carrier simulation and protected routed handoff'),
    node('relay','TELEMETRY RELAY','Preconfigured Raw Socket TCP server and report collector'),
  ],
  links:[
    {...link('logger','field','Lead parked at LAN · wrong signaling',()=> 'down'),connected:state=>state.lead==='lan'},
    {...link('logger','field','RS-232 over serial adapter',healthyIf(framingMatches)),connected:serialPatched},
    link('field','wan','Protected WAN handoff'),
    link('wan','relay','Raw TCP session via OT routing instance',upIf(sessionEstablished)),
  ],
  controls:[
    patchCable('lead','field','Cabinet logger RS-232 lead','lan','copper',
      option('lan','LAN 1 · Ethernet'),option('async','Async 0/2/0 · RS-232')),
    control('framing','field','Async line format','9600-8n1',
      option('9600-8n1','9,600 baud · 8N1'),option('19200-7e1','19,200 baud · 7E1'),option('19200-8n1','19,200 baud · 8N1')),
    control('transport','field','Serial data transport','off',
      option('off','Disabled'),option('raw-udp','Raw Socket UDP peer'),option('raw-tcp','Raw Socket TCP client to the approved relay')),
    control('privacy','field','Relay routing instance','office',
      option('office','Office routing instance'),option('ot-private','Protected OT routing instance')),
    control('wan','wan','Upstream fault simulation','up',option('up','Relay reachable'),option('down','Upstream relay unreachable')),
  ],
  diagnostics:[
    diagnostic('serial','field','Read async input and line framing',state=>{
      if (!serialPatched(state)) return 'Async input is idle. Trace the logger lead and inspect the socket label.';
      return framingMatches(state)
        ? 'Async input recognizes the logger’s 19,200 8N1 frame. The cabinet data is available at the router.'
        : 'Signal arrives at the async port but the characters do not decode with the selected line format.';
    }),
    diagnostic('session','field','Inspect Raw Socket session',state=>{
      if (state.transport!=='raw-tcp') return 'The collector is a TCP listener. No matching client session is configured here.';
      if (state.privacy!=='ot-private') return 'The office routing instance has no route to the OT relay.';
      return wanReachesRelay(state) ? 'TCP connection established to the configured relay in the OT routing instance.'
        : 'The local WAN handoff is up. The TCP connection to the relay times out upstream.';
    }),
    diagnostic('report','relay','Request a fresh report from the test logger',state=>{
      const serial = serialPatched(state) && framingMatches(state);
      if (receivesReport(state)) return 'Logger frame decoded at the cabinet. New report at collector: CAB-2 TEMP 22.4 C.';
      if (serial) return 'Logger frame decoded at the cabinet. No fresh report at the collector.';
      return 'No valid logger frame at the cabinet. The collector receives no fresh report.';
    }),
  ],
  checks:[
    check('serial-format','Verify the serial socket and matching line format',state=>serialPatched(state) && framingMatches(state),
      'The report decodes on the router’s dedicated RS-232 async port.',
      'Compare the attached socket and the logger’s complete serial format.'),
    check('protected-peer','Reach the approved TCP relay over the protected WAN',sessionEstablished,
      'The collector’s TCP listener is reached through the OT routing instance.',
      'Match the listener’s transport and routing instance, then restore WAN reachability.'),
    check('prove-isolation','Observe a live logger during an upstream interruption',(_state,history)=>serialEvidence(history).isolated,
      'Collected the baseline and observed serial frames at the cabinet without a new collector report during the upstream fault.',
      'Collect a working report, simulate the upstream fault, and repeat the end-to-end report check.'),
    check('prove-recovery','Restore the WAN and capture a new report', (state,history)=>receivesReport(state) && serialEvidence(history).recovered,
      'A fresh collector record confirms the complete path recovered.',
      'After documenting the upstream interruption, restore the WAN and request another report.'),
  ],
  resources:[{label:'Cisco IR1101 Raw Socket Transport',url:rawSocketGuide}],
});

const switchGateway = state => state.gateway==='switch';
const authorizedPolicy = state => state.policy==='scoped';
const accessSettings = ['gateway','policy','brokerRoute'];
const readyGateway = state => state.gateway!=='off' && state.brokerRoute==='outbound';
const approvedSetup = state => switchGateway(state) && authorizedPolicy(state) && readyGateway(state);
const allowedSession = state => readyGateway(state) && (state.policy==='broad' || (authorizedPolicy(state) && state.clock==='during'));

function maintenanceEvidence(history) {
  const observations = observationsAfterChange(history,accessSettings);
  const authorized = observations.findIndex(({diagnosticId,state})=>diagnosticId==='authorized' && approvedSetup(state) && allowedSession(state));
  const blockedNeighbor = observations.some(({diagnosticId,state})=>diagnosticId==='neighbor' && approvedSetup(state) && state.clock==='during');
  const expiry = observations.slice(authorized+1).some(({diagnosticId,state})=>diagnosticId==='authorized' && approvedSetup(state) && state.clock==='after');
  return { authorized:authorized>=0,blockedNeighbor,expired:authorized>=0 && expiry };
}

const timedMaintenance = lab({
  id:'sea-vendor-maintenance-window',area:'Industrial networks',level:'Architect',kind:'Change',minutes:12,
  title:'Grant timed vendor access to one machine',
  summary:'Place an outbound industrial access gateway, scope the vendor’s web session, and verify the protection before closing the ticket.',
  ticket:'Give one vendor group temporary browser access to a packaging monitor’s HTTPS status page. The IR1101 already hosts the required Cyber Vision sensor. The nearby supported Catalyst IE3400 has room for the Secure Equipment Access agent. The monitor’s local account already has read-only permissions.',
  constraints:[
    'Keep the Cyber Vision sensor running on the router. The installed IR1101 supports only one of these two agents at a time.',
    'Permit the gateway’s outbound broker session. The plant firewall continues to block unsolicited inbound sessions.',
    'Grant only the packaging monitor over HTTPS to the approved vendor group during the simulated 14:00–14:30 window. Check the unrelated asset during the window and attempt a fresh login afterward.',
  ],
  nodes:[
    node('vendor','VENDOR TEST USER','Approved vendor account in the broker'),
    node('broker','ACCESS BROKER','Secure Equipment Access cloud policy and audit','sea'),
    node('edge','OT ACCESS SWITCH','Supported Catalyst IE3400 access switch','ie3400'),
    node('sensor','FIELD ROUTER','Catalyst IR1101 with in-service Cyber Vision sensor','ir1101'),
    node('target','PACKAGING MONITOR','Approved HTTPS status page'),
    node('neighbor','QUALITY STATION','Adjacent asset outside the vendor change'),
  ],
  links:[
    link('vendor','broker','Browser sign-in'),
    {...link('broker','edge','Gateway initiates outbound broker session',upIf(readyGateway)),connected:switchGateway},
    {...link('broker','sensor','Gateway would displace the router’s sensor',upIf(readyGateway)),connected:state=>state.gateway==='replace'},
    link('edge','target','Packaging network'),
    link('edge','neighbor','Quality network'),
    link('edge','sensor','Plant network with independent asset reporting'),
  ],
  controls:[
    control('gateway','edge','SEA gateway placement','off',option('off','No gateway deployed'),
      option('switch','Activate SEA on the IE3400'),option('replace','Replace the IR1101 sensor with SEA')),
    control('brokerRoute','edge','Broker reachability change','blocked',option('blocked','Current outbound rule blocks the broker'),
      option('outbound','Permit the gateway’s approved outbound broker connection')),
    control('policy','broker','Vendor access policy','off',option('off','No vendor policy'),option('broad','Vendor group · all web assets · always'),
      option('scoped','Approved vendor · packaging monitor HTTPS · 14:00–14:30')),
    control('clock','broker','Maintenance window simulation','before',option('before','13:55 · before window'),
      option('during','14:10 · inside window'),option('after','14:35 · after window')),
  ],
  diagnostics:[
    diagnostic('authorized','vendor','Try a new session to the approved monitor',state=>{
      if (!readyGateway(state)) return 'The broker has no available gateway session to the plant.';
      return allowedSession(state) ? 'APPROVED · opened the packaging monitor HTTPS status page.'
        : 'DENIED · the current policy grants no new session to this asset at this time.';
    }),
    diagnostic('neighbor','vendor','Try a web session to the neighboring quality station',state=>{
      if (!readyGateway(state)) return 'The gateway is unavailable. This result cannot prove the asset policy.';
      return state.policy==='broad' ? 'APPROVED · the quality station is exposed by the broad policy.'
        : 'DENIED · the quality station is outside the vendor’s asset entitlement.';
    }),
    diagnostic('visibility','sensor','Check the independent OT sensor',state=>state.gateway==='replace'
      ? 'Asset reporting stopped because the in-service sensor was displaced.'
      : 'Asset reporting continues on the field router regardless of the vendor access window.'),
  ],
  checks:[
    check('gateway','Keep the OT sensor and connect the broker outbound',state=>switchGateway(state) && readyGateway(state),
      'The IE3400 has the outbound broker path and the IR1101 sensor remains in service.',
      'Choose a supported host that preserves the sensor and permits the approved outbound connection.'),
    check('approved-access','Observe the authorized HTTPS session in the window', (state,history)=>approvedSetup(state) && maintenanceEvidence(history).authorized,
      'The vendor reached the approved status page during the window.',
      'Apply the scoped policy, then try a new session during the window.'),
    check('isolated-asset','Prove the unrelated web asset is denied', (state,history)=>approvedSetup(state) && maintenanceEvidence(history).blockedNeighbor,
      'The neighboring quality station stayed outside the active vendor grant.',
      'Try the unrelated asset while the scoped policy is active and the broker connection is healthy.'),
    check('expires','Prove a new vendor session is denied after the window', (state,history)=>state.clock==='after' && maintenanceEvidence(history).expired,
      'The approved session worked during maintenance. A new attempt after the scheduled window was denied.',
      'After the successful maintenance test, advance the clock beyond the window and try a fresh session.'),
  ],
  resources:[{label:'Cisco Secure Equipment Access supported hosts and scheduled access',url:seaGuide}],
});

const copperUp = state => state.primary==='up' && state.wan0==='copper';
const fiberOnWan1 = state => state.fiberLead==='wan1' && state.wan1==='fiber';
const independentBackup = state => state.wan0==='copper' && fiberOnWan1(state) && state.route==='floating';
const mediaSettings = ['fiberLead','wan0','wan1','route'];

function fieldPath(state) {
  if (fiberOnWan1(state) && state.route==='preferred') return 'WAN 1 fiber';
  if (copperUp(state)) return 'WAN 0 copper';
  if (fiberOnWan1(state) && state.route==='floating') return 'WAN 1 fiber';
  return 'unreachable';
}

function dualMediaEvidence(history, state) {
  const probes = observationsAfterChange(history,mediaSettings).filter(({diagnosticId,state})=>diagnosticId==='service' && independentBackup(state));
  const baseline = probes.findIndex(({state})=>fieldPath(state)==='WAN 0 copper');
  const outage = probes.findIndex(({state},index)=>index>baseline && fieldPath(state)==='WAN 1 fiber');
  const lastPrimary = history.findLastIndex(({controlId})=>controlId==='primary');
  const recovered = history.slice(lastPrimary+1).some(event=>event.diagnosticId==='service' &&
    independentBackup(event.state) && fieldPath(event.state)==='WAN 0 copper');
  return baseline>=0 && outage>baseline && probes.slice(outage+1).some(({state})=>fieldPath(state)==='WAN 0 copper') &&
    recovered && fieldPath(state)==='WAN 0 copper';
}

const dualMedia = lab({
  id:'ir8340-combo-wan-backup',area:'Industrial networks',level:'Professional',kind:'Change',minutes:10,
  title:'Give an industrial site an independent fiber backup',
  summary:'Trace the shared copper and SFP sockets, bring up a separate routed WAN, and check traffic through failure and restoration.',
  ticket:'Add a second route between the field IR8140 and an IR8340 at the operations center. The IR8340 already carries the primary copper circuit on WAN 0. A qualified optical path is installed between the sites, but the fiber lead at the IR8340 is parked in the patch frame. Commission it without moving the primary cable.',
  constraints:[
    'On the IR8340, each of the two WAN interfaces offers copper and SFP sockets for one logical port. Use a separate logical port for the backup.',
    'The fiber handoff is addressed for WAN 1. The far end and return routing are staged. Select the matched routing preference for both sites and keep copper preferred.',
    'Observe a telemetry reply and its selected path before breaking the primary, during the copper fault, and after restoration.',
  ],
  nodes:[
    node('field','OUTDOOR IR8140','Field router with separate Ethernet and optical handoffs','ir8100'),
    node('copper','PRIMARY COPPER','Existing handoff and failure simulator'),
    node('fiber','BACKUP FIBER','Provisioned optical span and parked patch lead'),
    node('hub','IR8340 HUB','WAN 0 and WAN 1 are independent logical ports','ir8300'),
    node('app','TELEMETRY SERVICE','Bidirectional application probe'),
  ],
  links:[
    link('field','copper','Field copper Ethernet',upIf(copperUp)),
    link('copper','hub','WAN 0 RJ-45',upIf(copperUp)),
    link('field','fiber','Qualified optical span'),
    {...link('fiber','hub','WAN 0 SFP shares the primary interface',healthyIf(state=>state.wan0==='fiber')),connected:state=>state.fiberLead==='wan0'},
    {...link('fiber','hub','WAN 1 SFP · independent routed interface',upIf(fiberOnWan1)),connected:state=>state.fiberLead==='wan1'},
    link('hub','app','Operations network'),
  ],
  controls:[
    patchCable('fiberLead','hub','Backup duplex LC lead','parking','fiber',
      option('parking','Parking adapter'),option('wan0','WAN 0 SFP · Gi0/0/0'),option('wan1','WAN 1 SFP · Gi0/0/1')),
    control('wan0','hub','WAN 0 active media','copper',option('copper','Copper RJ-45'),option('fiber','Optical SFP')),
    control('wan1','hub','WAN 1 active media','copper',option('copper','Copper RJ-45'),option('fiber','Optical SFP')),
    control('route','hub','Route preference at both sites','off',option('off','Keep only the copper route'),
      option('preferred','Prefer fiber'),option('floating','Prefer copper, use fiber when copper fails')),
    control('primary','copper','Copper handoff simulation','up',option('up','Link available'),option('down','Link unavailable')),
  ],
  diagnostics:[
    diagnostic('media','hub','Read WAN logical ports and active media',state=>{
      if (state.fiberLead==='wan0') return 'The fiber and copper leads occupy WAN 0. Changing active media here replaces the primary attachment on that logical interface.';
      return fiberOnWan1(state) ? 'WAN 1 has an optical link. WAN 0 is a separate logical interface.'
        : 'WAN 1 has no active optical link. Check the SFP socket and selected media.';
    }),
    diagnostic('service','app','Send and receive a fresh telemetry probe',state=>{
      const path = fieldPath(state);
      return path==='unreachable' ? 'No reply. The test has no usable route.'
        : 'Telemetry replied. Forward and return traffic used '+path+'.';
    }),
  ],
  checks:[
    check('independent','Preserve the primary and commission a separate optical WAN',state=>state.wan0==='copper' && fiberOnWan1(state),
      'WAN 0 retains copper. WAN 1 has its own active SFP attachment.',
      'Check whether the chosen SFP socket shares a port number with the primary copper lead.'),
    check('preference','Keep the fiber route ready as backup',independentBackup,
      'Both sites prefer copper and retain the independent fiber route for failure.',
      'Set the two sites’ route preferences to match the change ticket.'),
    check('rehearsal','Record primary, backup, and restored telemetry paths', (state,history)=>dualMediaEvidence(history,state),
      'Recorded a bidirectional reply on copper, on fiber during the copper fault, and on copper after recovery.',
      'Run the service probe before the fault, during the fault, and again after restoration.'),
  ],
  resources:[{label:'Cisco IR8340 dual-media Gigabit WAN interfaces',url:'https://www.cisco.com/c/en/us/td/docs/routers/ir8340/software/configuration/b_ir8340_cg_17-16/m_basic_router_config.html'}],
});

export const industrialEdgeLabs = [serialBridge,timedMaintenance,dualMedia];
