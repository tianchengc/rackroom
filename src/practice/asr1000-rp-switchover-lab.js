import { check, control, diagnostic, lab, link, node, option } from './define.js';

const availabilityGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/asr1000/software/configuration/xe-17/asr1000-sw-config-xe-17/high_availability-1.html';
const nsfGuide = 'https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ha/configuration/xe-16/ha-xe-16-book/ha-config-nonstop-forwarding.html';

function replay(history) {
  const start = history.findLastIndex(event=>event.controlId==='step' && event.value==='baseline');
  const events = history.slice(start+1);
  const switched = events.findLastIndex(event=>event.controlId==='step' && event.value==='switchover');
  const settled = events.findLastIndex(event=>event.controlId==='step' && event.value==='settled');
  const ready = events.findLastIndex((event,index)=>index<switched && event.controlId==='step' && event.value==='ready');
  const tookOver = events[switched]?.before==='ready';
  const converged = tookOver && settled>switched && events[settled].before==='switchover';
  return {
    tookOver,converged,
    authorized:events.slice(0,switched).some(event=>event.diagnosticId==='change-scope'),
    before:events.slice(ready+1,switched),
    during:events.slice(switched+1,settled>switched ? settled : undefined),
    after:events.slice(settled+1),
  };
}

function phase(state,history) {
  const attempt = replay(history);
  if (state.step==='switchover') return attempt.tookOver ? 'switchover' : 'blocked';
  if (state.step==='settled') return attempt.converged ? 'settled' : 'blocked';
  return state.step;
}

function observed(events,...ids) {
  return ids.every(id=>events.some(event=>event.diagnosticId===id));
}

const forwarded = state => state.step==='reload' ? 'down' : 'up';
const consoleReads = {
  label:'ASR1006-X IOS XE',
  readOnly:true,
  help:'show redundancy states\nshow platform',
  execute(command,_mode,api) {
    if (['show redundancy states','sh redundancy states'].includes(command)) return api.inspect('rp-state');
    if (['show platform','sh platform'].includes(command)) return api.inspect('esp-state');
    return '% Command unavailable in this replay. Type ? for help.';
  },
};

export const asr1000RpSwitchoverLab = lab({
  id:'asr1000-rp-switchover',area:'Installed WAN edge operations',level:'Professional',kind:'Change',minutes:12,
  title:'Rehearse an ASR1006-X route processor switchover',
  summary:'Verify the standby processor and BGP peer, then separate forwarding continuity from routing convergence during a planned switchover.',
  ticket:'Operations has approved a route processor switchover on the WAN aggregation router during an isolated rehearsal. Confirm the second processor is ready and record the forwarding, peer, and application baseline. Show whether the service survives while BGP recovers, then confirm the router is ready for its next change.',
  constraints:[
    'The ASR1006-X runs IOS XE in autonomous routing mode with two route processors and two ESPs. Only the RP role changes in the planned event. Leave the forwarding hardware and its interfaces in service.',
    'The peer and ASR are configured for BGP graceful restart. Verify that they negotiated it for IPv4 unicast before relying on the peer to retain the return route.',
    'The replay freezes the reconvergence interval so you can collect evidence. Accept the change only after a successful 20-request application sample during the event, the peer refreshes the route, and the original processor returns as Standby Hot.',
  ],
  nodes:[
    node('ops','CHANGE DESK','Approved maintenance scope, isolated replay, and reference probe'),
    node('hub','HUB-ASR','ASR1006-X with redundant route processors and separate ESP forwarding','asr1006-x'),
    node('peer','WAN PEER','IPv4 BGP neighbor and independent return-route observer','c8500'),
    node('branch','BRANCH CLIENT','Makes inventory requests across the WAN aggregation path'),
    node('inventory','INVENTORY SERVICE','Responds over the return prefix learned from the hub'),
  ],
  links:[
    link('branch','hub','Branch client subnet · 198.51.100.0/24',forwarded),
    link('hub','peer','WAN forwarding path through ESP F0',forwarded),
    link('peer','inventory','Inventory service connection'),
    link('ops','hub','Separate router console and control observations'),
  ],
  controls:[
    control('step','ops','Rehearsal checkpoint','baseline',
      option('baseline','Open the saved starting snapshot'),
      option('ready','Open the pre-change checkpoint with the standby synchronized'),
      option('switchover','Execute the route processor switchover'),
      option('settled','Advance through reconvergence and standby resynchronization'),
      option('reload','Reload the entire chassis in the replay')),
  ],
  consoles:{hub:consoleReads},
  diagnostics:[
    diagnostic('change-scope','ops','Read the maintenance approval',()=>
      'The approved operation transfers control from RP R0 to RP R1 in the isolated replay. Keep the active ESP F0, interface modules, and WAN patch in service. The approval excludes a full chassis reload.'),
    diagnostic('rp-state','hub','Read operational redundancy mode and both RP roles',(state,history)=>{
      const now = phase(state,history);
      if (now==='reload') return 'The router shell disappears while both route processors and the chassis restart. No standby handoff was observed.';
      if (now==='blocked') return 'The replay rejected the requested transition. Open the saved starting snapshot and confirm standby synchronization before requesting a new switchover.';
      if (now==='switchover') return 'Redundancy mode operational: SSO. R1: ACTIVE. R0: restarting after the operator-initiated switchover.';
      if (now==='settled') return 'Redundancy mode operational: SSO. R1: ACTIVE. R0: STANDBY HOT. Communications: Up.';
      if (now==='ready') return 'Redundancy mode configured and operational: SSO. R0: ACTIVE. R1: STANDBY HOT. Communications: Up.';
      return 'Redundancy mode configured: SSO. R0: ACTIVE. R1: still synchronizing. Standby Hot has not been reached.';
    }),
    diagnostic('esp-state','hub','Read the active forwarding processor and WAN interface',state=>
      state.step==='reload'
        ? 'ESP F0 and the WAN interface are unavailable during the simulated chassis reload.'
        : 'ESP F0 is Active. ESP F1 is standby. The WAN interface carried by the installed interface module is up and the F0 forwarding sample shows no reset.'),
    diagnostic('bgp-neighbor','peer','Read the peer session and branch return route',(state,history)=>{
      const now = phase(state,history);
      if (now==='reload') return 'The peer cannot reach the restarting chassis. The application has no usable forwarding path during the reload.';
      if (now==='switchover') return 'The old BGP session has closed and the new session is being established. The peer marks the branch prefix 198.51.100.0/24 stale and keeps its next hop installed during the graceful restart interval.';
      if (now==='settled') return 'IPv4 unicast BGP is Established again. The peer received the refreshed 198.51.100.0/24 route and End-of-RIB. The stale indication is cleared and the forwarding next hop is present.';
      return 'IPv4 unicast BGP is Established. The OPEN exchange advertised and received graceful restart for this address family. The branch return prefix 198.51.100.0/24 is present and current.';
    }),
    diagnostic('app-sample','branch','Run a fresh 20-request inventory probe',(state,history)=>{
      const now = phase(state,history);
      if (now==='reload') return '0 of 20 inventory requests completed across the offline chassis.';
      if (now==='switchover') return '20 of 20 inventory requests completed during the captured BGP reconvergence interval. Request and reply samples crossed the HUB-ASR WAN interface.';
      if (now==='settled') return '20 of 20 inventory requests completed after BGP reconverged. The samples crossed the retained WAN handoff.';
      return '20 of 20 inventory requests completed over the current WAN path.';
    }),
    diagnostic('outside-reference','ops','Run the independent reference request',()=>
      'The control client reaches its test service over a separate edge. This validates the probe runner outside the ASR maintenance scope.'),
  ],
  checks:[
    check('preflight','Prove the scope, standby readiness, and baseline before switching',(_state,history)=>{
      const attempt = replay(history);
      return attempt.tookOver && attempt.authorized &&
        observed(attempt.before,'rp-state','esp-state','bgp-neighbor','app-sample');
    },
      'The approved RP-only event started after a fresh Standby Hot, ESP, graceful restart, and application baseline.',
      'Read the approval and capture the router, peer, and application baseline after standby synchronization and before the switchover.'),
    check('during','Prove the active RP changed while forwarding continued',(state,history)=>{
      const attempt = replay(history);
      return ['switchover','settled'].includes(phase(state,history)) &&
        observed(attempt.during,'rp-state','esp-state','bgp-neighbor','app-sample');
    },
      'R1 assumed control and ESP F0 kept forwarding. The peer kept the stale return route in use while the inventory requests succeeded.',
      'Collect the RP, ESP, peer, and application readings during the switchover checkpoint.'),
    check('recovery','Verify recovered BGP, redundant RP roles, and both services',(state,history)=>
      phase(state,history)==='settled' &&
      observed(replay(history).after,'rp-state','bgp-neighbor','app-sample','outside-reference'),
      'The peer refreshed the branch route, R0 returned as Standby Hot, and fresh application and reference probes succeeded.',
      'After the switchover, advance the replay and collect fresh RP, BGP, application, and reference readings.'),
  ],
  resources:[
    {label:'Cisco ASR 1000 hardware redundancy and IOS XE high availability',url:availabilityGuide},
    {label:'Cisco IOS XE BGP Nonstop Forwarding and graceful restart',url:nsfGuide},
    {label:'Cisco IOS XE Stateful Switchover commands and verification',
      url:'https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ha/configuration/xe-16/ha-xe-16-book/ha-config-stateful-switchover.html'},
  ],
});
