import { check, control, diagnostic, healthyIf, lab, link, node, option, patchCable, upIf } from './define.js';

const area = 'Broadband access';
const sessionsGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/asr9000/software/26xx/bng/configuration/guide/b-bng-cg-asr9000-26xx/establishing-subscriber-sessions.html';
const associationGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/cnBNG/cnBNG-CP/2026-04-x/config-guide/b_cnbng-cp-config-guide-2026-04-0/cp-up-association.html';

function observeAfter(history, settings) {
  const lastChange = history.findLastIndex(({controlId})=>settings.includes(controlId));
  return history.slice(lastChange+1).filter(({diagnosticId})=>diagnosticId);
}

const accessPatched = state => state.uplink==='pilot';
const tagsMatch = state => state.qinq==='pilot';
const verifiedIdentity = state => state.identity==='port';
const scopedAccess = state => verifiedIdentity(state) && state.admission==='registered';
const pilotActive = state => accessPatched(state) && tagsMatch(state) && (scopedAccess(state) || state.admission==='open');
const pilotSettings = ['uplink','qinq','identity','admission'];

function pilotEvidence(history) {
  const observations = observeAfter(history,pilotSettings);
  return {
    pilot:observations.some(({diagnosticId,state})=>diagnosticId==='renew' && pilotActive(state) && scopedAccess(state)),
    neighbor:observations.some(({diagnosticId,state})=>diagnosticId==='unregistered' && pilotActive(state) && scopedAccess(state)),
    existing:observations.some(({diagnosticId,state})=>diagnosticId==='legacy-session' && pilotActive(state) && scopedAccess(state)),
  };
}

const ipoeTurnup = lab({
  id:'bng-ipoe-circuit-activation',area,level:'Professional',kind:'Change',minutes:13,
  title:'Activate one IPoE subscriber on a new access handoff',
  summary:'Trace a double-tagged access circuit, verify access-inserted identity, and prove that only the approved home gateway gets service.',
  ticket:'Commission one residential test line on the new access shelf. The home gateway uses ordinary Ethernet and DHCP. The access network adds an outer service tag and supplies a circuit identifier for subscriber authorization. The ASR 9000 BNG already has a residential DHCP pool and a working RADIUS server.',
  constraints:[
    'Move the pilot fiber from its isolated test loop to the new aggregation handoff. Preserve customer VLAN 37 and use service VLAN 2100.',
    'Authorize the registered line PON-7/11 from the access shelf’s Option 82 circuit ID. An unregistered test line on the same service must remain denied.',
    'Check the address, subscriber policy, and application reachability for the pilot. Confirm that the existing service keeps forwarding throughout the change.',
  ],
  nodes:[
    node('home','PILOT HOME GATEWAY','IP over Ethernet subscriber with DHCP'),
    node('access','ACCESS SHELF','Subscriber VLAN handoff and access-inserted circuit identity'),
    node('bng','ASR 9000 BNG','IPoE termination, DHCP, and service policy','asr9000'),
    node('aaa','RADIUS','Authorized circuit inventory and residential profile'),
    node('web','SERVICE TEST','Provider-hosted HTTPS probe and existing subscriber monitor'),
  ],
  links:[
    link('home','access','Customer VLAN 37'),
    {...link('access','bng','Pilot test loop · no BNG handoff',()=> 'down'),connected:state=>state.uplink==='loop'},
    {...link('access','bng','Pilot aggregation fiber · double-tagged Ethernet',healthyIf(tagsMatch)),connected:accessPatched},
    link('bng','aaa','RADIUS authorization'),
    link('bng','web','Provider IP routing'),
  ],
  controls:[
    patchCable('uplink','access','Pilot shelf fiber lead','loop','fiber',
      option('loop','Staging loop adapter'),option('pilot','Pilot aggregation handoff')),
    control('qinq','access','Pilot service-tag mapping','default',
      option('default','Outer VLAN 2110 · keep customer tag'),option('pilot','Outer VLAN 2100 · keep customer tag'),
      option('single','Strip customer tag · send VLAN 2100 only')),
    control('identity','access','DHCP circuit identification','none',
      option('none','Forward without circuit identity'),option('port','Insert circuit ID from the access port')),
    control('admission','bng','IPoE authorization policy','staged',
      option('staged','Pilot authorization inactive'),option('registered','Authorize registered circuit IDs through RADIUS'),
      option('open','Admit any test line to the residential pool')),
  ],
  diagnostics:[
    diagnostic('tags','access','Read frame tags and relay-agent information',state=>{
      if (!accessPatched(state)) return 'The pilot lead ends at the staging loop. No DHCP frames reach the aggregation handoff.';
      const tags = state.qinq==='pilot' ? 'S-VLAN 2100 / C-VLAN 37' : state.qinq==='single' ? 'VLAN 2100 only' : 'S-VLAN 2110 / C-VLAN 37';
      return tags + '. ' + (verifiedIdentity(state) ? 'Circuit ID inserted from access port PON-7/11.' : 'No circuit ID in DHCP Option 82.');
    }),
    diagnostic('policy','bng','Inspect subscriber authorization and DHCP binding',state=>{
      if (!accessPatched(state) || !tagsMatch(state)) return 'The pilot request does not reach the assigned BNG subinterface.';
      if (state.admission==='open') return 'A DHCP binding exists, but this policy admitted the line without verifying the circuit inventory.';
      if (!verifiedIdentity(state)) return 'DHCP reaches the BNG. RADIUS cannot match the registered line without its circuit ID.';
      if (state.admission==='staged') return 'The circuit ID is present, but the registered-line policy is still inactive.';
      return 'RADIUS authorized PON-7/11. The BNG installed the residential profile and bound 192.0.2.41 to the pilot subscriber.';
    }),
    diagnostic('renew','home','Renew the test lease and open the service URL',state=>pilotActive(state)
      ? 'Lease 192.0.2.41. The test service replies on the new IPoE session.'
      : 'No usable subscriber session. Check the access handoff and the BNG admission information.'),
    diagnostic('unregistered','aaa','Check a second line with no approved circuit record',state=>{
      if (state.admission==='open' && pilotActive(state)) return 'An unregistered line gets an address and service. The current admission policy is too broad.';
      return pilotActive(state) && scopedAccess(state) ? 'The unregistered line is denied by circuit authorization while the registered pilot stays active.'
        : 'No approved pilot session is in service. This result cannot verify line-level isolation.';
    }),
    diagnostic('legacy-session','web','Probe the existing subscriber service',()=>
      'The existing subscriber remains on its original handoff. Its application probe succeeds.'),
  ],
  checks:[
    check('handoff','Deliver both expected tags to the BNG',state=>accessPatched(state) && tagsMatch(state),
      'The new fiber carries S-VLAN 2100 and preserves C-VLAN 37.',
      'Check the physical endpoint and both VLAN tags.'),
    check('pilot','Verify the authorized pilot through application traffic', (state,history)=>pilotActive(state) && pilotEvidence(history).pilot,
      'The approved access-port identity selects the residential profile and the test service replies.',
      'Enable circuit authorization, then renew and probe the pilot.'),
    check('subscriber-scope','Deny the unregistered line', (state,history)=>scopedAccess(state) && pilotEvidence(history).neighbor,
      'The unregistered circuit failed authorization while the pilot stayed in service.',
      'Probe a second line after enabling scoped admission.'),
    check('legacy','Confirm the original subscriber still forwards', (_state,history)=>pilotEvidence(history).existing,
      'The existing subscriber passed its application probe with the new pilot active.',
      'Run the existing service probe with the final pilot configuration.'),
  ],
  resources:[{label:'Cisco ASR 9000 IPoE sessions, VLAN tags, and relay-agent information',url:sessionsGuide}],
});

const stateControlUp = state => state.statePath==='approved' || state.statePath==='open';
const redirectUp = state => state.redirectPath==='approved' || state.redirectPath==='open';
const scopedPaths = state => state.statePath==='approved' && state.redirectPath==='approved';
const existingUp = state => state.forwarding==='intact';
const newSession = state => stateControlUp(state) && redirectUp(state) && existingUp(state);
const pathSettings = ['statePath','redirectPath'];
const resetOccurred = history => history.some(event=>event.controlId==='forwarding' && event.value==='restarted');

function continuityEvidence(history) {
  const outage = history.findIndex(event=>event.diagnosticId==='new-session' && !stateControlUp(event.state) && existingUp(event.state));
  const preserved = history.some(event=>event.diagnosticId==='existing-session' && !stateControlUp(event.state) && existingUp(event.state));
  const restored = observeAfter(history,pathSettings);
  return {
    outage:outage>=0 && preserved && !resetOccurred(history),
    newSession:restored.some(({diagnosticId,state})=>diagnosticId==='new-session' && newSession(state) && scopedPaths(state)),
    reconciled:restored.some(({diagnosticId,state})=>diagnosticId==='reconcile' && newSession(state) && scopedPaths(state)),
  };
}

const controlRecovery = lab({
  id:'cnbng-control-path-recovery',area,level:'Architect',kind:'Incident',minutes:13,
  title:'Restore new subscriber activation without interrupting active sessions',
  summary:'Differentiate control-plane signaling from data forwarding and verify a live user plane through a cloud BNG control-path incident.',
  ticket:'New sessions stopped after a control-network firewall refresh. Existing customers appear to be online. This site uses a single Cloud Native BNG user plane without subscriber redundancy groups. Identify what still works, restore the approved control paths, and confirm a new subscriber can come online while the live customer keeps the same session.',
  constraints:[
    'Existing test session S417 has installed forwarding and an unexpired lease. Keep user-plane links and session state in service.',
    'The State Control Interface uses PFCP to program the user plane. The Control Packet Redirect Interface carries subscriber control packets to the control plane. Restore only the approved endpoints on both interfaces.',
    'Record both old and new subscriber behavior while the state-control path is down. After restoration, verify the session comparison and new customer forwarding.',
  ],
  nodes:[
    node('current','ACTIVE CUSTOMER','Existing, unexpired subscriber session S417'),
    node('activation','NEW CUSTOMER','Fresh subscriber activation test'),
    node('up','BNG USER PLANE','ASR 9000 subscriber forwarding','asr9000'),
    node('cp','BNG CONTROL PLANE','Cloud Native BNG authentication and session management','cloud-bng'),
    node('policy','CONTROL TRANSIT','Allowlisted state-control and packet-redirect paths'),
    node('core','PROVIDER SERVICE','Test application through the user plane'),
  ],
  links:[
    link('current','up','Existing subscriber session',upIf(existingUp)),
    link('activation','up','Access circuit with fresh subscriber requests'),
    link('up','policy','State control · PFCP',upIf(stateControlUp)),
    link('up','policy','Subscriber control packet redirect',upIf(redirectUp)),
    link('policy','cp','Dedicated control transport'),
    link('up','core','Subscriber user traffic',upIf(existingUp)),
  ],
  controls:[
    control('statePath','policy','State Control Interface policy','blocked',
      option('blocked','Current rule blocks PFCP'),option('approved','Permit PFCP for the approved CP and UP pair'),option('open','Permit the full control subnet')),
    control('redirectPath','policy','Control Packet Redirect Interface policy','blocked',
      option('blocked','Current rule blocks packet redirect'),option('approved','Permit redirect for the approved CP and UP pair'),option('open','Permit the full control subnet')),
    control('forwarding','up','User plane recovery action','intact',
      option('intact','Keep installed forwarding'),option('restarted','Simulate a reset of live forwarding state')),
  ],
  diagnostics:[
    diagnostic('paths','policy','Compare control path health',state=>
      'PFCP association '+(stateControlUp(state) ? 'established' : 'down')+'. Redirect transport '+(redirectUp(state) ? 'reachable' : 'blocked')+'.'),
    diagnostic('existing-session','current','Verify the active subscriber session and traffic',(state,history)=>{
      if (!existingUp(state)) return 'The live session was disrupted by the forwarding reset.';
      return resetOccurred(history) ? 'A replacement session responds. The original session S417 was interrupted by the reset.'
        : 'Subscriber S417 remains active. Forwarded packets and application replies increment on the user plane.';
    }),
    diagnostic('new-session','activation','Start a fresh subscriber session and probe the service',state=>{
      if (!stateControlUp(state)) return 'Activation fails. The state-control association is unavailable.';
      if (!redirectUp(state)) return 'The PFCP association is up, but the subscriber control packets cannot reach the control plane.';
      return newSession(state) ? 'Authorized a new subscriber, installed its forwarding state, and received an application reply.'
        : 'The user plane is reset. The service probe cannot use installed forwarding.';
    }),
    diagnostic('reconcile','cp','Compare control and user plane subscriber state',(state,history)=>{
      if (!newSession(state)) return 'Reconciliation is incomplete. Both control paths and the user plane are needed for this comparison.';
      return resetOccurred(history) ? 'The control and user planes agree on the replacement sessions. S417 was lost during the reset.'
        : 'Session reconciliation completed. Existing S417 remains installed, subscriber statistics have been reported, and the control and user planes agree.';
    }),
  ],
  checks:[
    check('observe-outage','Record working forwarding and failed activation during the control fault',(_state,history)=>continuityEvidence(history).outage,
      'The active subscriber still forwarded packets while new activation lacked state-control connectivity.',
      'Collect separate probes from existing and new customers while the PFCP association is down.'),
    check('scoped-association','Restore both approved control paths',scopedPaths,
      'Both control paths work within the approved endpoint pairs.',
      'Inspect PFCP and packet redirect separately, then check the endpoint scope.'),
    check('new-subscriber','Verify new subscriber forwarding after recovery', (state,history)=>scopedPaths(state) && newSession(state) && continuityEvidence(history).newSession,
      'A fresh activation installed subscriber state and forwarded traffic.',
      'With both control paths repaired, start a new session and run the service probe.'),
    check('preserve-live','Preserve the live session and verify reconciliation', (state,history)=>scopedPaths(state) && existingUp(state) &&
      !resetOccurred(history) && continuityEvidence(history).reconciled,
      'S417 remained in service, and its subscriber state and statistics reconciled after recovery.',
      'Preserve forwarding and compare state on both planes. If S417 was cleared, reset the ticket to rehearse from a clean baseline.'),
  ],
  resources:[{label:'Cisco Cloud Native BNG association and non-SRG outage behavior',url:associationGuide}],
});

const delegated = state => state.ipv6Profile==='pd';
const returnRoute = state => state.export==='pilot' || state.export==='broad';
const lanV6 = state => delegated(state) && state.ra==='delegated';
const pilotV6 = state => lanV6(state) && returnRoute(state);
const pdSettings = ['ipv6Profile','ra','export'];

const prefixDelegation = lab({
  id:'bng-pppoe-prefix-delegation',area,level:'Professional',kind:'Incident',minutes:11,
  title:'Restore IPv6 to a home LAN behind an active PPPoE session',
  summary:'Identify the missing delegated prefix, verify a LAN router advertisement, and fix the provider return route for the pilot pool.',
  ticket:'A dual-stack pilot customer can reach IPv4 services, and the home gateway’s PPPoE session is established. The home LAN has no working IPv6 Internet access. Restore DHCPv6 prefix delegation for this pilot and verify the return path without disturbing IPv4.',
  constraints:[
    'The live PPPoE session carries both address families. The home router needs a delegated /56 for its downstream networks. The pilot LAN uses one /64 from that block.',
    'Advertise that LAN /64 from the customer gateway and export only the pilot delegated-pool aggregate into the provider core.',
    'Test IPv6 from a LAN client and verify IPv4 still works. A WAN address or a provider-side ping alone does not prove the LAN works.',
  ],
  nodes:[
    node('client','HOME LAN CLIENT','Dual-stack test device behind the customer router'),
    node('cpe','HOME GATEWAY','PPPoE client and router advertisements for the LAN'),
    node('bng','ASR 9000 BNG','PPPoE session termination and DHCPv6 delegation','asr9000'),
    node('core','PROVIDER CORE','Return route to the approved pilot delegated pool'),
    node('web','TEST SERVICE','IPv4 and IPv6 service probes'),
  ],
  links:[
    link('client','cpe','LAN · IPv4 and IPv6',healthyIf(lanV6)),
    link('cpe','bng','Established dual-stack PPPoE session'),
    link('bng','core','Core reachability · delegated-prefix return route',healthyIf(returnRoute)),
    link('core','web','Provider IP services'),
  ],
  controls:[
    control('ipv6Profile','bng','Pilot DHCPv6 profile','off',option('off','No IPv6 delegation'),
      option('address','WAN address pool only · IA_NA'),option('pd','Pilot /56 prefix pool · IA_PD')),
    control('ra','cpe','IPv6 router advertisement on the LAN','off',option('off','LAN advertisements disabled'),
      option('delegated','Advertise a /64 from the delegated block')),
    control('export','bng','IPv6 return-route export','none',option('none','No delegated-pool route export'),
      option('pilot','Export only the pilot pool aggregate'),option('broad','Export every subscriber pool')),
  ],
  diagnostics:[
    diagnostic('prefix','cpe','Read WAN state, delegated prefix, and LAN advertisement',state=>{
      if (state.ipv6Profile==='address') return 'WAN address 2001:db8:1::41 assigned. No delegated prefix was returned for the LAN.';
      if (!delegated(state)) return 'PPPoE is up. No /56 is delegated to this customer.';
      return 'Delegated 2001:db8:4100:2100::/56. ' + (lanV6(state) ? 'LAN receives an advertisement for 2001:db8:4100:2101::/64.' : 'LAN advertisement is disabled.');
    }),
    diagnostic('return-route','core','Inspect reachability to the delegated pool',state=>{
      if (state.export==='pilot') return 'The core learns only pilot aggregate 2001:db8:4100::/40 toward the BNG.';
      if (state.export==='broad') return 'The core learns the pilot aggregate and unrelated subscriber pools.';
      return 'The core has no route back to the pilot delegated pool.';
    }),
    diagnostic('dual-stack','client','Probe IPv4 and IPv6 from the LAN client',state=>{
      if (pilotV6(state)) return 'IPv4 replies. IPv6 replies from the downstream LAN using its delegated /64.';
      return 'IPv4 replies. IPv6 fails: ' + (lanV6(state) ? 'no provider return route.' : 'no usable delegated LAN prefix.');
    }),
  ],
  checks:[
    check('prefix-delegated','Delegate a prefix and advertise the downstream LAN',lanV6,
      'The gateway received a /56 and the LAN learned one /64 from it.',
      'Check the DHCPv6 allocation type and the LAN advertisement.'),
    check('return-scope','Export only the pilot delegated pool',state=>state.export==='pilot',
      'The provider core can return traffic to the pilot without learning unrelated pools.',
      'Limit the return route to the approved pilot aggregate.'),
    check('lan-dual-stack','Record working IPv4 and IPv6 from the same LAN client',(state,history)=>pilotV6(state) && state.export==='pilot' &&
      observeAfter(history,pdSettings).some(event=>event.diagnosticId==='dual-stack' && pilotV6(event.state)),
      'The client received replies over both address families after the final policy.',
      'Run fresh probes from the LAN after correcting the prefix and return route.'),
  ],
  resources:[{label:'Cisco ASR 9000 subscriber sessions and DHCPv6 prefix delegation',url:sessionsGuide}],
});

export const broadbandSubscriberLabs = [ipoeTurnup,prefixDelegation,controlRecovery];
