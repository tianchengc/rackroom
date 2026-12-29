import { check, control, diagnostic, healthyIf, lab, link, node, option as o, patchCable, upIf } from './define.js';

const cellularPatched = state => state.cellLead==='wan2';
const wiredHealthy = state => state.wiredState==='healthy';
const primaryTracked = state => state.backupRoute==='tracked';
const essentialPolicy = state => state.cellPolicy==='orders';
const cellularSetup = ['cellLead','backupRoute','cellPolicy'];

function selectedWan(state) {
  if (state.backupRoute==='cell-first' && cellularPatched(state)) return 'cellular';
  if (wiredHealthy(state) || !primaryTracked(state)) return 'wired';
  return cellularPatched(state) ? 'cellular' : null;
}

function currentObservations(history, settings) {
  const lastSetup = history.findLastIndex(event=>settings.includes(event.controlId));
  return history.slice(lastSetup+1).filter(event=>event.diagnosticId);
}

function observedCellularCycle(history) {
  const observations = currentObservations(history,cellularSetup);
  const outage = observations.findIndex(event=>event.diagnosticId==='order-probe' && !wiredHealthy(event.state) &&
    primaryTracked(event.state) && selectedWan(event.state)==='cellular' && event.state.cellPolicy!=='deny');
  return {
    outage:outage!==-1,
    recovery:outage!==-1 && observations.slice(outage+1).some(event=>
      event.diagnosticId==='order-probe' && wiredHealthy(event.state) && selectedWan(event.state)==='wired'),
    bounded:observations.some(event=>event.diagnosticId==='nonessential-probe' &&
      !wiredHealthy(event.state) && selectedWan(event.state)==='cellular' && essentialPolicy(event.state)),
  };
}

const cellularBranch = lab({
  id:'secure-branch-5g-essential',
  area:'Secure branches',
  title:'Keep branch orders running over a metered 5G backup',
  summary:'Connect an external 5G gateway to the correct routed interface and prove that failover carries only approved order traffic.',
  ticket:'Commission the CG522-E as an emergency WAN for the Secure 8200 branch router. The carrier has approved a simulated loss of upstream Internet while the wired Ethernet port stays up. Keep new order sessions working during that fault, block guest browsing and software updates from the cellular plan, and prove new orders return to the wired path after recovery.',
  level:'Professional',kind:'Change',minutes:12,
  constraints:[
    'The CG522-E has local power and is already registered on 5G. Its dedicated Ethernet connection passes the cellular address to the router by DHCP.',
    'The wired and cellular WANs already have separate translation and security zones. Limit the cellular zone to the POS subnet’s HTTPS order endpoint. The branch’s local resolver already has the approved order name.',
    'Test new sessions during the simulated outage and after recovery. Use a health probe pinned to the wired transport to judge wired reachability.',
  ],
  nodes:[
    node('pos','ORDER-POS','Branch order terminal'),
    node('edge','SECURE-8200','Cisco C8231-G2 with two routed copper WAN interfaces','secure8200'),
    node('isp','WIRED-ISP','Primary wired circuit and upstream test control'),
    node('cell','CG522-E','Cisco 5G gateway and DHCP passthrough','series-routers-catalyst-cellular-gateways'),
    node('guest','GUEST + UPDATE','Guest and software-update test clients'),
    node('orders','ORDER-SERVICE','Approved HTTPS order endpoint'),
  ],
  links:[
    link('pos','edge','Point-of-sale subnet'),
    link('guest','edge','Guest and managed-client networks'),
    link('edge','isp','Wired carrier stays up',healthyIf(wiredHealthy)),
    {...link('edge','cell','Backup routed Ethernet leased from cellular carrier'),connected:cellularPatched},
    {...link('edge','cell','Isolated bench connector',()=> 'down'),connected:state=>state.cellLead==='bench'},
    link('isp','orders','Wired HTTPS service path',upIf(wiredHealthy)),
    link('cell','orders','5G packet service'),
  ],
  controls:[
    patchCable('cellLead','edge','CG522-E Ethernet handoff','bench','copper',
      o('bench','Isolated bench connector'),o('wan2','Secure 8200 · reserved routed WAN 2')),
    control('backupRoute','edge','Default route and wired health tracking','carrier-only',
      o('carrier-only','Prefer wired · monitor local carrier only'),
      o('tracked','Prefer wired · track pinned upstream probe, 5G floating'),
      o('cell-first','Prefer cellular whenever connected')),
    control('cellPolicy','edge','Cellular zone egress policy','deny',
      o('deny','Deny client egress'),
      o('orders','Inspect approved POS HTTPS to order service only'),
      o('any','Allow branch clients to any HTTPS destination')),
    control('wiredState','isp','Wired upstream simulation','healthy',
      o('healthy','Wired upstream reachable'),o('upstream-fault','Upstream outage with carrier still up')),
  ],
  diagnostics:[
    diagnostic('cell-handoff','cell','Verify 5G registration and WAN lease',state=>
      cellularPatched(state) ? '5G is registered. The Secure 8200 received the cellular WAN lease by DHCP passthrough.'
        : '5G is registered. The router’s reserved backup WAN has no lease from this gateway.'),
    diagnostic('wired-health','edge','Compare local carrier and the pinned upstream probe',state=>
      'Wired Ethernet carrier is up. The remote probe over that circuit '+(wiredHealthy(state) ? 'replies.' : 'times out. A carrier-only track still reports the local link up.')),
    diagnostic('order-probe','pos','Open a fresh HTTPS order session',state=>{
      const wan = selectedWan(state);
      if (wan==='wired') return wiredHealthy(state)
        ? 'The new order succeeds. The session exits via the wired ISP.'
        : 'The route still selects the wired ISP, but the upstream cannot carry the order. Check the route-tracking decision.';
      if (wan!=='cellular') return 'The order fails. Reachability has not moved to the eligible backup interface.';
      if (state.cellPolicy==='deny') return 'The route selects 5G, but the cellular zone denies the new order session.';
      return 'The new order succeeds. The translation and security counters show HTTPS over 5G.';
    }),
    diagnostic('nonessential-probe','guest','Try guest browsing and software downloads during failover',state=>{
      if (selectedWan(state)!=='cellular') return 'Run these probes on the active 5G path to observe the cellular policy decision.';
      return state.cellPolicy==='any'
        ? 'Both sessions pass over 5G. The policy admits traffic beyond the order service.'
        : 'The cellular zone drops both sessions. No guest browsing or software update transfer uses the backup.';
    }),
  ],
  checks:[
    check('handoff','Verify the dedicated 5G handoff and primary routing preference',
      state=>cellularPatched(state) && primaryTracked(state),
      'The backup WAN has the cellular address while the healthy wired circuit remains the preferred route.',
      'Connect the gateway to the reserved WAN and use wired upstream reachability to control the floating backup.'),
    check('outage','Record a successful order over 5G during wired upstream failure',
      (_state,history)=>observedCellularCycle(history).outage,
      'A fresh order succeeded through the cellular interface with the wired upstream unavailable.',
      'Simulate the upstream outage and open a fresh order through the eligible backup.'),
    check('scope','Verify guest and update traffic are denied on the active backup',
      (state,history)=>essentialPolicy(state) && observedCellularCycle(history).bounded,
      'The backup admits only approved POS HTTPS. Guest and update probes were dropped while 5G was active.',
      'Limit the cellular policy to the order service and retest guest and update sessions during the outage.'),
    check('failback','Restore wired service and record a fresh wired order',
      (state,history)=>wiredHealthy(state) && observedCellularCycle(history).recovery,
      'A new order returned to the preferred wired path after recovery. The 5G handoff remains available for another outage.',
      'After recording a working cellular order, restore the wired upstream and open a new order session.'),
  ],
  resources:[
    {label:'Cisco CG522-E Ethernet and IP passthrough provisioning',url:'https://www.cisco.com/c/en/us/support/docs/routers/catalyst-cellular-gateways/222733-configure-day-zero-cellular-gateway-522.html'},
    {label:'Cisco Secure 8200 routing and security capabilities',url:'https://www.cisco.com/site/us/en/products/collateral/networking/sdwan-routers/8000-secure-routers/8200-series-secure-routers-ds.html'},
    {label:'Cisco ISP failover with IP SLA tracking and floating routes',url:'https://www.cisco.com/c/en/us/support/docs/ip/ip-routing/200785-ISP-Failover-with-default-routes-using-I.html'},
    {label:'Cisco IOS XE zone-based firewall policy',url:'https://www.cisco.com/c/en/us/support/docs/security/ios-firewall/98628-zone-design-guide.html'},
  ],
});

const candidateUp = state => state.candidateWan==='up';
const approvedRoot = state => state.edgeTrust==='approved';
const approvedVpn0 = state => state.vpn0Policy==='approved';
const controlsEstablished = state => candidateUp(state) && approvedRoot(state) && state.vpn0Policy!=='validator-only';
const candidateSelected = state => state.pilotPath==='candidate';
const candidateServing = state => controlsEstablished(state) && candidateSelected(state);
const stagingSettings = ['edgeTrust','vpn0Policy'];

function stagedCutover(_state,history) {
  const promotion = history.findLastIndex(event=>event.controlId==='pilotPath' && event.value==='candidate');
  if (promotion===-1) return false;
  const prepared = history.slice(0,promotion);
  const observations = currentObservations(prepared,[...stagingSettings,'candidateWan']);
  return observations.some(event=>event.diagnosticId==='control-plane' &&
    controlsEstablished(event.state) && approvedVpn0(event.state));
}

function rehearsalChain(history) {
  const events = currentObservations(history,stagingSettings).filter(event=>event.diagnosticId==='pilot-service');
  const healthyPilot = events.findIndex(event=>candidateServing(event.state) && approvedVpn0(event.state));
  const failedPilot = events.findIndex((event,index)=>index>healthyPilot && candidateSelected(event.state) && !candidateUp(event.state));
  const legacyRecovery = events.findIndex((event,index)=>index>failedPilot &&
    !candidateSelected(event.state) && !candidateUp(event.state));
  return {
    rolledBack:healthyPilot!==-1 && failedPilot!==-1 && legacyRecovery!==-1,
    recommissioned:healthyPilot!==-1 && failedPilot!==-1 && legacyRecovery!==-1 &&
      events.slice(legacyRecovery+1).some(event=>candidateServing(event.state) && approvedVpn0(event.state)),
  };
}

const validatedCutover = lab({
  id:'secure-sdwan-validated-cutover',
  area:'Secure branches',
  title:'Validate SD-WAN control before cutting over a branch pilot',
  summary:'Install the approved trust chain, validate the transport and control sessions, and prove a rollback to the live legacy path.',
  ticket:'Stage an IOS XE Catalyst SD-WAN Secure 8300 for one branch pilot group. Its signed device certificate is already enrolled, but the bootstrap still trusts the staging CA and the VPN 0 firewall only reaches the Validator. Install the approved enterprise trust chain, limit the required control and overlay transport traffic, and validate the overlay before moving the pilot. Rehearse a rollback during a candidate circuit outage, then restore and revalidate the pilot.',
  level:'Professional',kind:'Change',minutes:13,
  constraints:[
    'The organization name, site ID, edge certificate identity, authorized serial record, and synchronized time are already verified. Keep certificate verification enabled.',
    'The firewall change is limited to the approved controller endpoints and services for this pilot, including peer transport for the IPsec data tunnel. VPN 0 carries the overlay transport, while application forwarding uses the pilot service VPN.',
    'The existing production traffic and local console stay on the legacy setup. The outage control removes the candidate transport for both control and data traffic.',
  ],
  nodes:[
    node('pilot','PILOT-PC','Single test group eligible for migration'),
    node('legacy','LEGACY-EDGE','Existing production and rollback path'),
    node('edge','SECURE-8300','IOS XE Catalyst SD-WAN candidate','secure8300'),
    node('transport','STAGING-WAN','Candidate transport with VPN 0 firewall'),
    node('controllers','SD-WAN CONTROL','Validator, Manager, and Controller endpoints','sdwan-manager'),
    node('hub','SECURE-8500','Hub edge with approved pilot application route','secure8500'),
    node('app','PILOT-APP','Test application behind the hub'),
  ],
  links:[
    {...link('pilot','legacy','Legacy pilot path'),connected:state=>!candidateSelected(state)},
    {...link('pilot','edge','SD-WAN pilot path',healthyIf(candidateServing)),connected:candidateSelected},
    link('legacy','app','Existing branch path'),
    link('edge','transport','Candidate VPN 0 transport',upIf(candidateUp)),
    link('transport','controllers','Validated DTLS/TLS control sessions',upIf(controlsEstablished)),
    link('transport','hub','Encrypted overlay data path',upIf(controlsEstablished)),
    link('hub','app','Approved pilot service VPN'),
  ],
  controls:[
    control('edgeTrust','edge','Candidate trust bundle','staging',
      o('staging','Staging CA'),o('approved','Approved enterprise chain')),
    control('vpn0Policy','transport','VPN 0 firewall policy','validator-only',
      o('validator-only','Validator access only'),o('approved','Approved controller and peer transport endpoints'),
      o('any','Any destination and service')),
    control('pilotPath','pilot','Pilot group forwarding path','legacy',
      o('legacy','Keep pilot on legacy path'),o('candidate','Move pilot to the SD-WAN overlay')),
    control('candidateWan','transport','Candidate WAN simulation','up',
      o('up','Candidate transport reachable'),o('isolated','Isolate the candidate upstream')),
  ],
  diagnostics:[
    diagnostic('identity','edge','Read edge identity and local trust status',state=>{
      const trust = approvedRoot(state) ? 'The approved enterprise certificate chain is installed.' : 'The local trust bundle is still the staging CA.';
      return 'Router identity and organization match the authorized record. Clock synchronized. '+trust;
    }),
    diagnostic('control-plane','edge','Check Validator authentication, control sessions, and the pilot route',state=>{
      if (!candidateUp(state)) return 'The candidate underlay is isolated. The control and data transports have no reachability.';
      if (!approvedRoot(state)) return 'Transport IP is reachable, but the router cannot validate the production Validator certificate with the current trust chain.';
      if (!controlsEstablished(state)) return 'Validator authentication succeeds. The transport policy blocks sessions to Manager and Controller. The pilot overlay route is unavailable.';
      const scope = approvedVpn0(state) ? 'VPN 0 allows only the approved endpoints and services.' : 'The current VPN 0 permit extends beyond the approved peers.';
      return 'The initial Validator exchange succeeded. Manager and Controller sessions are established, and the pilot route is learned through OMP. '+scope;
    }),
    diagnostic('pilot-service','pilot','Start a new pilot application request and identify the path',state=>{
      if (!candidateSelected(state)) return 'The pilot gets a reply through the legacy path. Production users on the existing path are unaffected.';
      if (!candidateServing(state)) return 'The new pilot connection fails on the candidate path. The existing legacy path can still serve the pilot.';
      return 'The pilot gets a reply through the SD-WAN service VPN. The transport carries the encrypted tunnel to the hub.';
    }),
    diagnostic('vpn0-scope','transport','Check allowed and unrelated transport probes',state=>{
      if (!candidateUp(state)) return 'The candidate transport is isolated. A failed probe cannot verify the configured firewall scope.';
      if (state.vpn0Policy==='any') return 'Controller and peer transport are permitted. The unrelated destination is also permitted.';
      if (approvedVpn0(state)) return 'Approved controller and peer transport is permitted. An unrelated connection from VPN 0 is denied.';
      return 'The Validator endpoint replies. The remaining approved controller and overlay peer destinations are denied.';
    }),
  ],
  checks:[
    check('control','Verify trusted and scoped SD-WAN control connectivity',
      (state,history)=>controlsEstablished(state) && approvedVpn0(state) && stagedCutover(state,history),
      'The approved trust chain and scoped transport were verified before moving the pilot.',
      'Install the enterprise trust chain, apply the scoped VPN 0 policy, and record the control-plane check before cutting over the pilot.'),
    check('rollback','Show a successful rollback with the candidate circuit isolated',
      (_state,history)=>rehearsalChain(history).rolledBack,
      'The pilot originally worked on the overlay, failed during candidate transport isolation, and succeeded after moving it back to the legacy path.',
      'Record a working overlay pilot, isolate the candidate and record the failed pilot, then return it to legacy and record the reply during isolation.'),
    check('return','Restore the transport and verify the pilot on the approved overlay',
      (state,history)=>candidateServing(state) && approvedVpn0(state) && rehearsalChain(history).recommissioned,
      'After rollback, the candidate transport recovered and the pilot passed again over the scoped SD-WAN overlay.',
      'Bring the candidate transport back, verify controls, and record a new successful request after returning the pilot to the overlay.'),
  ],
  resources:[
    {label:'Cisco SD-WAN hardware edge bootstrap and trust chain',url:'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/configuration/sdwan-xe-gs-book/hardware-and-software-installation.html'},
    {label:'Cisco SD-WAN control authentication and overlay bring-up',url:'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/configuration/sdwan-xe-gs-book/cisco-sd-wan-overlay-network-bringup.html'},
    {label:'Cisco SD-WAN scoped transport firewall guidance',url:'https://www.cisco.com/c/en/us/td/docs/solutions/CVD/SDWAN/cisco-sdwan-design-guide.html'},
  ],
});

export const secureBranchLabs = [cellularBranch,validatedCutover];
