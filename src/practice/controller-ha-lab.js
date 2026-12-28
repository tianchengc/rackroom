import { check, control, diagnostic, lab, link, node, option as o, patchCable, upIf } from './define.js';

const pairReady = state => state.redundancyLead==='peer' && state.rmi==='same-subnet';
const activeAvailable = state => state.event==='normal';
const standbyServiceReachable = state => state.service==='oob';
const changesPair = event => ['rmi','redundancyLead'].includes(event.controlId);

function peerActive(state,history) {
  return !activeAvailable(state) && pairReady(state) &&
    history.findLastIndex(event => event.controlId==='event') > history.findLastIndex(changesPair);
}

function recordedStandbyHot(state,history) {
  if (!peerActive(state,history)) return false;
  const injection = history.findLastIndex(event => event.controlId==='event');
  const before = history.slice(0,injection);
  const observation = before.findLastIndex(event => event.diagnosticId==='pair-state');
  const unchanged = event => !['rmi','redundancyLead','event'].includes(event.controlId);
  return observation >= 0 && activeAvailable(before[observation].state) && pairReady(before[observation].state) &&
    before.slice(observation+1).every(unchanged);
}

export const controllerHaLab = lab({
  id:'wireless-controller-ha',area:'Wireless',title:'Cable and verify controller high availability',
  summary:'Identify the service, data and redundancy connections, then prove a wireless session survives a controller restart.',
  ticket:'Stage two matching CW9800M controllers for a maintenance rehearsal. The AP and its pilot client are live on WLC-A. Bring WLC-B to Standby Hot, record the readiness reading, then simulate a restart of WLC-A and verify that the existing session survives.',
  constraints:[
    'Both controllers use the same IOS XE release. Their wired uplinks already carry the wireless management VLAN.',
    'Connect the copper redundancy port on each controller. Keep the dedicated service ports on the operations network.',
    'Use a unique redundancy management address per chassis in the wireless management subnet. The pilot uses centrally switched clients.',
  ],
  level:'Professional',kind:'Change',minutes:13,
  nodes:[
    node('standby','WLC-B','Catalyst CW9800M standby controller','cw9800m'),
    node('active','WLC-A','Catalyst CW9800M active controller','cw9800m'),
    node('dist','DIST','Wireless management and client network'),
    node('ap','PILOT-AP','Access point and associated WLAN client'),
    node('ops','OPS','Out-of-band service network'),
    node('bench','BENCH','Parking jack for the redundancy lead'),
  ],
  links:[
    link('ap','dist','AP wired uplink and client traffic'),
    link('dist','active','WLC-A wired data path',upIf(activeAvailable)),
    link('dist','standby','WLC-B wired data path'),
    {...link('active','bench','RP lead parked on bench',()=>'down'),connected:state => state.redundancyLead==='parked'},
    {...link('active','standby','Direct RP connection',upIf(activeAvailable)),connected:state => state.redundancyLead==='peer'},
    link('ops','active','WLC-A service port',upIf(activeAvailable)),
    link('ops','standby','WLC-B service port',upIf(standbyServiceReachable)),
  ],
  controls:[
    patchCable('redundancyLead','standby','WLC-A copper RP lead','parked','copper',
      o('parked','Bench parking jack'),o('peer','WLC-B copper redundancy port')),
    control('rmi','standby','Redundancy management addresses','unset',
      o('unset','Addresses not configured'),o('different','One chassis address outside the wireless management subnet'),
      o('same-subnet','Distinct chassis addresses in the wireless management subnet')),
    control('service','standby','WLC-B service port','oob',
      o('oob','Operations management VLAN'),o('data','Wireless data VLAN'),o('unplugged','Unplugged')),
    control('event','active','Maintenance simulation','normal',
      o('normal','Baseline with WLC-A available'),o('restart-active','Simulate WLC-A restarting')),
  ],
  diagnostics:[
    diagnostic('pair-state','standby','Read redundancy state',(state,history) => {
      if (peerActive(state,history)) return 'WLC-B is Active and has synchronized AP and client state.';
      if (!activeAvailable(state)) return 'WLC-A is unavailable. WLC-B has no synchronized session to take over.';
      if (pairReady(state)) return 'WLC-A Active. WLC-B Standby Hot. Redundancy link and management gateway reachable.';
      return 'WLC-A Active. WLC-B is not ready. Check the redundancy cable and chassis management addresses.';
    }),
    diagnostic('client-session','ap','Observe the pilot wireless session',(state,history) => {
      if (activeAvailable(state)) return 'The AP is joined to WLC-A and the pilot session is passing application traffic.';
      if (peerActive(state,history)) return 'WLC-B owns the AP tunnel and the existing client session still passes application traffic.';
      return 'The original tunnel and client session were lost when WLC-A became unavailable.';
    }),
    diagnostic('ops-probe','ops','Probe both dedicated service ports',state =>
      'WLC-A: ' + (activeAvailable(state) ? 'replies' : 'restarting') + '. WLC-B: ' +
      (standbyServiceReachable(state) ? 'replies through the operations network.' : 'unreachable from the operations network.')),
  ],
  checks:[
    check('ready','Prove the standby was hot before the restart',recordedStandbyHot,
      'The standby readiness reading was collected before the restart using the current cable and configuration.',
      'Return to baseline, ready the redundancy pair, and read the standby state before restarting WLC-A.'),
    check('session','Keep the existing AP and wireless client session through the restart',peerActive,
      'WLC-B becomes active and inherits the AP and client state.',
      'Form the redundancy pair and run the check while WLC-A is simulated unavailable.'),
    check('separate-ops','Verify operations access uses the dedicated service network',
      state => !activeAvailable(state) && standbyServiceReachable(state),
      'Operations reaches WLC-B through its dedicated service port while WLC-A restarts.',
      'Keep WLC-B’s dedicated service port on the operations network and verify it during the restart.'),
  ],
  resources:[
    {label:'Cisco CW9800M ports and management connections',
      url:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/9800-m/installation-guide/b-wlc-ig-9800-m/overview.html'},
    {label:'Cisco Catalyst 9800 HA and Stateful Switchover quick start',
      url:'https://www.cisco.com/c/en/us/support/docs/wireless/catalyst-9800-series-wireless-controllers/220277-configure-high-availability-sso-on-catal.html'},
  ],
});
