import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const trackerGuide = 'https://www.cisco.com/c/en/us/support/docs/routers/xe-sd-wan-routers/222299-configure-and-verify-dia-nat-tracker-and.html';
const scoped = state => state.scope === 'staff';
const approvedPolicy = state => scoped(state) && state.tracking === 'reachability' && state.fallback === 'inspected';
const hubAvailable = state => state.hub === 'ready';

function staffEgress(state) {
  if (state.scope === 'off') return hubAvailable(state) ? 'hub' : 'blocked';
  if (state.local === 'ready') return 'local';
  if (state.tracking === 'carrier') return 'blackhole';
  if (state.fallback !== 'off' && hubAvailable(state)) return 'hub';
  return state.fallback === 'any' ? 'uninspected' : 'blocked';
}

function paymentEgress(state) {
  if (state.scope === 'both') return staffEgress(state);
  return hubAvailable(state) ? 'hub' : 'blocked';
}

const outcome = {
  local:'HTTPS OK · local ISP NAT after branch inspection',
  hub:'HTTPS OK · overlay to inspected hub NAT',
  blocked:'BLOCKED · no approved egress',
  blackhole:'TIMEOUT · local NAT route still installed',
  uninspected:'HTTPS OK · uninspected transit · POLICY VIOLATION',
};

function evidence(history) {
  const lastPolicyChange = history.findLastIndex(({ controlId }) => ['scope','tracking','fallback'].includes(controlId));
  const expected = [
    ['ready','ready','local','hub'],
    ['unreachable','ready','hub','hub'],
    ['unreachable','unavailable','blocked','blocked'],
    ['ready','ready','local','hub'],
  ];
  let verified = 0;
  for (const { diagnosticId, state } of history.slice(lastPolicyChange + 1)) {
    if (diagnosticId !== 'replay' || verified === expected.length || !approvedPolicy(state)) continue;
    const [local,hub,staff,payment] = expected[verified];
    if (state.local === local && state.hub === hub && staffEgress(state) === staff && paymentEgress(state) === payment) verified++;
  }
  return verified;
}

function restored(state, history) {
  if (state.local !== 'ready' || !hubAvailable(state) || evidence(history) !== 4) return false;
  const lastFaultChange = history.findLastIndex(({ controlId }) => controlId === 'local' || controlId === 'hub');
  return history.slice(lastFaultChange + 1).some(({ diagnosticId }) => diagnosticId === 'replay');
}

export const secureBranchBreakout = lab({
  id:'secure-branch-scoped-breakout',area:'Secure branches',level:'Architect',kind:'Design',minutes:12,
  title:'Keep secure Internet breakout scoped during an outage',
  summary:'Scope direct Internet access to staff and verify both service VPNs use approved exits through failover and recovery.',
  ticket:'Authorize local Internet breakout for staff at Branch 42. The branch and hub already have inspected Internet exits. The local ISP can lose upstream reachability while its Ethernet port stays up. The overlay runs over a separate private WAN. A third, uninspected standby exit serves unrelated traffic.',
  constraints:[
    'Scope local breakout to staff in service VPN 10. Payments in service VPN 20 must always use the inspected hub.',
    'For staff, permit fallback through the inspected hub. If both approved exits fail, block the traffic.',
    'Replay both HTTPS sessions at baseline, with the local upstream fault, with both inspected exits unavailable, and after restoration.',
  ],
  nodes:[
    node('staff','Staff','Staff web client in VPN 10'),
    node('payment','Payments','Payment client in VPN 20'),
    node('edge','Branch edge','Secure 8300 WAN router','secure8300'),
    node('local','Local inspected exit','Branch inspection and local provider handoff'),
    node('hub','Hub inspected exit','Secure 8500 WAN hub and inspected Internet exit','secure8500'),
    node('transit','Uninspected transit','Standby egress outside the approved policy'),
    node('web','Internet services','Public web and payment endpoints'),
  ],
  links:[
    link('staff','edge','Service VPN 10'),
    link('payment','edge','Service VPN 20'),
    link('edge','local','Local ISP · Ethernet up'),
    link('edge','hub','Overlay on private WAN'),
    link('hub','web','Inspected hub exit',upIf(hubAvailable)),
    link('local','web','Local ISP upstream',upIf(state => state.local === 'ready')),
    link('edge','transit','Uninspected standby'),
    link('transit','web','Standby Internet access'),
  ],
  controls:[
    control('scope','edge','Local breakout match','off',option('off','Disabled'),option('staff','Staff VPN 10 only'),option('both','Both VPNs')),
    control('tracking','edge','Local path detection','carrier',option('carrier','Ethernet carrier'),option('reachability','Upstream reachability tracker')),
    control('fallback','edge','Staff fallback rule','off',option('off','No fallback'),option('inspected','Inspected hub only'),option('any','Inspected hub, then any transit')),
    control('local','local','Local upstream drill','ready',option('ready','Healthy'),option('unreachable','Upstream unreachable, Ethernet up')),
    control('hub','hub','Hub inspection drill','ready',option('ready','Inspection available'),option('unavailable','Inspection unavailable')),
  ],
  diagnostics:[
    diagnostic('routes','edge','Inspect VPN egress policy',state => [
      'Local interface: up / up',
      'Local path test: ' + (state.tracking === 'carrier' ? 'carrier up' : state.local === 'ready' ? 'upstream reachable' : 'upstream unreachable'),
      'VPN 10 action: ' + outcome[staffEgress(state)],
      'VPN 20 action: ' + outcome[paymentEgress(state)],
    ].join('\n')),
    diagnostic('replay','edge','Replay both HTTPS sessions',state => [
      'STAFF    VPN 10  ' + outcome[staffEgress(state)],
      'PAYMENTS VPN 20  ' + outcome[paymentEgress(state)],
    ].join('\n')),
  ],
  checks:[
    check('scope-approved','Only staff matches local breakout',scoped,
      'Staff has a local breakout policy. Payments keep their hub route.',
      'Check the service VPNs matched by the branch policy.'),
    check('approved-fallback','Approved exits and upstream tracking',state => state.tracking === 'reachability' && state.fallback === 'inspected',
      'The upstream probe detects failure and the inspected hub is the sole fallback.',
      'Test beyond the ISP handoff and review the fallback’s trust boundary.'),
    check('baseline','Baseline replay over both exits',(_state,history) => evidence(history) >= 1,
      'Observed staff locally and payments at the hub with both exits healthy.',
      'With the final policy in place, record both HTTPS probes with the exits healthy.'),
    check('failover','Staff fails over to the inspected hub',(_state,history) => evidence(history) >= 2,
      'Observed both flows at the inspected hub with local upstream reachability lost.',
      'After baseline, simulate a local upstream failure and replay the traffic.'),
    check('fail-closed','Both flows stop when inspection is unavailable',(_state,history) => evidence(history) >= 3,
      'Observed both flows blocked with the local path and hub inspection unavailable.',
      'After the first failover, make hub inspection unavailable and replay the traffic.'),
    check('restored','Restore both inspected paths',restored,
      'Restored both exits and observed the original egress choices again.',
      'Restore both exits after the failure drills and collect a fresh replay.'),
  ],
  resources:[{ label:'Cisco DIA NAT tracker and fallback',url:trackerGuide }],
});
