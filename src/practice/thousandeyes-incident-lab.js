import { check, control, diagnostic, lab, link, node, option } from './define.js';

const paired = state => state.agents === 'paired';
const primary = state => state.steering === 'primary';
const scopedTrial = state => paired(state) && state.steering === 'planner';
const target = 'planner.example.net/ready · 203.0.113.80:443';

function observations(history, sampleIsValid, ...ids) {
  const lastChange = history.findLastIndex(event => ['agents','steering'].includes(event.controlId));
  const samples = history.slice(lastChange + 1);
  return ids.every(id => samples.some(event => event.diagnosticId === id && sampleIsValid(event.state)));
}

function baseline(state, history) {
  const change = primary(state) ? history.length : history.findLastIndex(event =>
    event.controlId === 'steering' && event.before === 'primary');
  return paired(state) && observations(history.slice(0,change),
    sample => paired(sample) && primary(sample), 'http-window', 'path');
}

export const thousandEyesIncidentLab = lab({
  id:'thousandeyes-saas-path-incident',area:'Network visibility and assurance',level:'Professional',kind:'Incident',minutes:12,
  title:'Isolate a branch SaaS slowdown with two ThousandEyes vantage points',
  summary:'Compare HTTP phases and end-to-end loss, then validate a narrowly scoped ISP change at the branch.',
  ticket:'Branch 17 users report that the Planner SaaS portal often spins before opening. The scheduled Cloud Agent test is green. Add the existing branch Enterprise Agent to the same test, establish the scope of the incident, and validate the approved temporary path change. Attach before-and-after results to the incident finding.',
  constraints:[
    'The Enterprise Agent runs on the branch Catalyst 9300. It and the affected staff clients share a VLAN, DNS resolver, and egress policy. The Cloud Agent reaches Planner independently of the branch.',
    'Both vantage points test the same HTTPS readiness URL and receive the same destination address. HTTP availability and TCP network loss are separate measurements. Compare agents in the same test window.',
    'ISP B can carry new Planner TCP 443 sessions through an approved exit. Only the staff VLAN and the Planner endpoint may use that path for this trial. Keep the branch default and unrelated staff HTTPS on ISP A.',
    'Record HTTP and network path observations on ISP A before the trial. Then confirm Planner recovery and check an unrelated live HTTPS flow after the final path change.',
  ],
  nodes:[
    node('branch','BRANCH ENTERPRISE AGENT','Catalyst 9300 application hosting on the affected staff VLAN','c9300'),
    node('cloud','CLOUD AGENT','Independent outside viewpoint to the same public endpoint'),
    node('dashboard','THOUSANDEYES','Network & App Synthetics test configuration and results','thousandeyes'),
    node('edge','BRANCH WAN EDGE','Staff egress policy and two approved circuits','c8300'),
    node('primary','ISP A','Normal Internet path for the branch'),
    node('secondary','ISP B','Approved standby Internet path'),
    node('planner','PLANNER SAAS','Readiness URL for the affected public application'),
    node('control','CONTROL WEB SERVICE','Independent public HTTPS target also tested from the staff VLAN'),
  ],
  links:[
    link('branch','edge','Staff VLAN'),
    link('edge','primary','Primary handoff up'),
    link('edge','secondary','Secondary handoff up'),
    link('primary','planner','ISP A path to Planner',() => 'degraded'),
    link('secondary','planner','Alternate path to Planner'),
    {...link('primary','control','Unrelated staff HTTPS via ISP A'),connected:state => state.steering !== 'wide'},
    {...link('secondary','control','Unrelated staff HTTPS via ISP B'),connected:state => state.steering === 'wide'},
    link('cloud','planner','Independent public test path'),
    link('branch','dashboard','Enterprise Agent test results'),
    link('cloud','dashboard','Cloud Agent test results'),
  ],
  controls:[
    control('agents','dashboard','Agents on Planner’s HTTP test','cloud',
      option('cloud','Cloud Agent only'),option('branch','Branch Enterprise Agent only'),option('paired','Branch Enterprise Agent and independent Cloud Agent')),
    control('finding','dashboard','Incident finding','open',option('open','No finding recorded'),
      option('global','Planner returns an application error from both agent locations'),
      option('gap','The hop that skips a trace reply is the confirmed packet-drop point'),
      option('branch-path','Planner connection loss is specific to the branch path through ISP A')),
    control('steering','edge','New staff sessions during the trial','primary',
      option('primary','Existing branch default via ISP A'),
      option('planner','Staff to Planner 203.0.113.80 TCP 443 via ISP B'),
      option('wide','Change the branch default to ISP B')),
  ],
  diagnostics:[
    diagnostic('http-window','dashboard','Compare HTTP availability and phases by agent',state => [
      `Same test window · ${target}`,
      state.agents === 'branch' ? 'Cloud Agent: no sample.' : 'Cloud Agent: 12/12 HTTP 200 with expected content. DNS 10 ms · connect 20 ms · TLS 36 ms · server wait 42 ms.',
      state.agents === 'cloud' ? 'Branch Enterprise Agent: no sample.'
        : primary(state) ? 'Branch Enterprise Agent: 9/12 HTTP 200 with expected content. Three failures in TCP Connect after successful DNS. No TLS or HTTP response on failed requests.'
          : 'Branch Enterprise Agent: 12/12 HTTP 200 with expected content. DNS 9 ms · connect 25 ms · TLS 40 ms · server wait 42 ms.',
    ].join('\n')),
    diagnostic('path','branch','Compare TCP 443 end-to-end loss and path traces',state => {
      if (state.agents === 'cloud') return 'The branch agent is absent from the Planner test. The Cloud Agent reports 0% end-to-end loss.';
      const branch = primary(state)
        ? 'Branch: 25% end-to-end loss. Trace: branch edge → ISP A access → * → ISP A transit → Planner. The asterisk marks a missing TTL-expired reply. Downstream hops and Planner still respond to some probes.'
        : 'Branch: 0% end-to-end loss. Trace: branch edge → ISP B transit → Planner.';
      return branch + '\n' + (paired(state) ? 'Cloud Agent: 0% end-to-end loss across its independent route.' : 'Cloud Agent: no sample in this test window.');
    }),
    diagnostic('unrelated','edge','Open a new session to the unrelated HTTPS service',state => state.steering === 'wide'
      ? 'Unrelated HTTPS returned 200 via ISP B. The branch default moved and the trial is wider than approved.'
      : 'Unrelated HTTPS returned 200 via ISP A. The branch default remains on ISP A.'),
  ],
  checks:[
    check('baseline','Save the two-agent baseline on the original path',baseline,
      'The matching HTTP and TCP observations capture the branch failure alongside a healthy Cloud Agent sample before the trial.',
      'Test from both agents and record the HTTP window and branch path while Planner still uses ISP A.'),
    check('finding','Record a finding supported by the baseline',(state,history) => baseline(state,history) && state.finding === 'branch-path',
      'Only the branch view shows Connect failures and end-to-end loss. A missing TTL reply does not identify the drop point.',
      'Compare the HTTP failure phase, endpoint loss, and replies beyond the unresponsive hop before recording a finding.'),
    check('recovery','Prove Planner recovers on the scoped ISP B path',(state,history) => scopedTrial(state) &&
      observations(history,scopedTrial,'http-window','path'),
      'Fresh Planner samples show 0% branch end-to-end loss and successful HTTPS while the Cloud Agent remains healthy.',
      'Move only approved Planner traffic to ISP B and collect a fresh HTTP window and TCP path comparison.'),
    check('preserve','Verify unrelated HTTPS still uses the original exit',(state,history) => scopedTrial(state) &&
      observations(history,scopedTrial,'unrelated'),
      'The unrelated HTTPS session still works through ISP A after the narrow Planner change.',
      'After applying scoped steering, open a new unrelated HTTPS session and check its exit.'),
  ],
  resources:[
    {label:'Cisco Catalyst 9000 Enterprise Agent deployment guide',url:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-9400-series-switches/guide-c07-2431113.html'},
    {label:'ThousandEyes HTTP Server view and agent comparison',url:'https://docs.thousandeyes.com/product-documentation/internet-and-wan-monitoring/viewing-data/using-the-http-server-view'},
    {label:'ThousandEyes end-to-end and path-trace measurements',url:'https://docs.thousandeyes.com/product-documentation/tests/network-tests/network-tests-explained'},
  ],
});
