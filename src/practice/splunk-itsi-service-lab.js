import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const entityRulesGuide = 'https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/visualize-and-assess-service-health/4.21/create-services/define-entity-rules-for-a-service-in-itsi';
const entityFilterGuide = 'https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/visualize-and-assess-service-health/4.20/create-kpis/split-and-filter-a-kpi-by-entities-in-itsi';
const serviceAnalyzerGuide = 'https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/visualize-and-assess-service-health/4.20/service-analyzer/monitor-your-services-with-the-itsi-service-analyzer';

const samples = [
  {host:'orders-prod-01', latency:116},
  {host:'orders-prod-02', latency:128},
  {host:'orders-load-01', latency:924},
];
const slowHost = 'orders-prod-02';
const criticalLatency = 350;
const entityRules = {
  broad: host => host.startsWith('orders-'),
  production: host => host.startsWith('orders-prod-'),
  primary: host => host==='orders-prod-01',
  wrong: host => host.startsWith('checkout-prod-'),
};

function matchedEntities(state) {
  return samples.filter(({host}) => entityRules[state.entityRule](host));
}

function kpiSamples(state) {
  return state.kpiFilter==='service' ? matchedEntities(state) : samples;
}

function maxSeverity(rows) {
  if (!rows.length) return 'Unknown · No data';
  return rows.some(({latency}) => latency>=criticalLatency) ? 'Critical' : 'Normal';
}

function currentObservations(history,...ids) {
  const lastChange = history.findLastIndex(event => event.controlId);
  return ids.every(id => history.slice(lastChange+1).some(event => event.diagnosticId===id));
}

export const splunkItsiServiceLab = lab({
  id:'splunk-itsi-service-health',
  area:'Service observability',
  level:'Professional',
  kind:'Incident',
  minutes:12,
  title:'Correct a false checkout health alarm in Splunk ITSI',
  summary:'Compare customer checkout, a network dependency, and per-host KPI readings. Fix service membership and replay a controlled slowdown to prove it still alerts.',
  ticket:'The morning shift sees a Critical orders latency KPI in Splunk IT Service Intelligence (ITSI). Yesterday the load-test harness started producing records in the shared telemetry index. Investigate whether customers are affected, repair the Checkout service model, and demonstrate that the dashboard still detects slow production nodes.',
  constraints:[
    'Checkout runs on orders-prod-01 and orders-prod-02 behind the shared application network. Load Test runs on orders-load-01 and has a separate ITSI service.',
    'Change only Checkout’s entity rule or its local latency KPI entity filter. Keep the load-test records, the separate Load Test service, and the existing WAN dependency in place.',
    'The approved per-entity Critical threshold for Checkout latency is 350 ms. Use Max Severity to review the worst contributing entity. The slow-node replay uses an isolated preview and does not change production traffic or indexed records.',
  ],
  nodes:[
    node('probe','CUSTOMER PROBE','Independent synthetic checkout with test accounts','support-observability-synthetics'),
    node('network','APP FABRIC','Routed path used by Checkout and the WAN dependency probe','nexus9300'),
    node('checkout','CHECKOUT API','Two production backends serving customer requests'),
    node('load','LOAD TEST','Isolated harness reporting to its own monitored service'),
    node('index','SPLUNK INDEX','Shared application telemetry indexed by host alias','support-observability-enterprise'),
    node('itsi','SPLUNK ITSI','Checkout entity rule, latency KPI, and service dependency','support-observability-itsi'),
  ],
  links:[
    link('probe','network','Synthetic customer HTTPS'),
    link('network','checkout','Production orders route'),
    link('checkout','index','Per-host production order latency'),
    link('load','index','Independent test telemetry'),
    link('network','itsi','WAN latency dependency'),
    link('index','itsi','Checkout KPI entity view',healthyIf(state=>maxSeverity(kpiSamples(state))==='Normal')),
  ],
  controls:[
    control('entityRule','itsi','Checkout service entity rule','broad',
      option('broad','host matches orders-*'),
      option('production','host matches orders-prod-*'),
      option('primary','host equals orders-prod-01 only'),
      option('wrong','host matches checkout-prod-*')),
    control('kpiFilter','itsi','Checkout latency KPI · Filter to Entities in Service','service',
      option('service','On · filter using host aliases'),
      option('all','Off · include all records in the Orders search')),
  ],
  diagnostics:[
    diagnostic('checkout-probe','probe','Run an independent synthetic checkout',()=>
      'Two current checkout requests completed successfully with test accounts. orders-prod-01 responded HTTP 200 at 119 ms and orders-prod-02 responded HTTP 200 at 134 ms. Both confirmations include a test order ID.'),
    diagnostic('source-rows','index','Compare the source events in the current KPI interval',()=>
      samples.map(({host,latency})=>`host=${host} · mean order latency ${latency} ms · ${host.startsWith('orders-prod-') ? 'production Checkout' : 'isolated Load Test'}`).join('\n')),
    diagnostic('wan-dependency','network','Check the separate WAN dependency probe',()=>
      'The production path has 0% loss and normal RTT. ITSI’s WAN Access dependency is Normal in the same interval. The customer probe and WAN probe use the production path.'),
    diagnostic('entity-preview','itsi','Preview Checkout’s matched host aliases',state=>
      'Matched Entities: '+(matchedEntities(state).map(({host})=>host).join(', ') || 'none')+'.\n'+
      (state.kpiFilter==='service' ? 'The KPI filters and splits the source results by the host alias.' :
        'The KPI splits by host, but filtering is off. Source records can contribute outside this membership list.')),
    diagnostic('service-analyzer','itsi','Refresh Checkout in Service Analyzer · Max Severity',state=>{
      const rows = kpiSamples(state);
      const worst = rows.reduce((highest,row)=>!highest || row.latency>highest.latency ? row : highest,null);
      return 'Checkout latency · Max Severity: '+maxSeverity(rows)+'. '+
        (worst ? `Worst contributing host: ${worst.host} at ${worst.latency} ms.` : 'The KPI has no contributing host and cannot confirm service health.')+
        ' WAN Access dependency: Normal.';
    }),
    diagnostic('slow-replay','itsi','Preview the KPI with a slow production host',state=>{
      const rows = kpiSamples(state).map(sample=>sample.host===slowHost ? {...sample,latency:710} : sample);
      const confirmsSlowHost = rows.some(({host,latency})=>host===slowHost && latency>=criticalLatency);
      return 'Isolated preview: '+slowHost+' reports 710 ms. '+
        (confirmsSlowHost ? 'That host crosses the Critical per-entity threshold in the preview.' :
          'That host contributes no data to this KPI under the current filter.')+
        ' Max Severity: '+maxSeverity(rows)+'.';
    }),
    diagnostic('load-control','load','Check the separate Load Test service and its source data',()=>
      'orders-load-01 still reports 924 ms in the shared index and still contributes to the separate Load Test service. Its measurements remain available to the load-test team.'),
  ],
  checks:[
    check('baseline','Correlate the original dashboard alarm with independent customer and network checks',(_state,history)=>
      history.some(event=>event.diagnosticId==='service-analyzer' && maxSeverity(kpiSamples(event.state))==='Critical') &&
      currentObservations(history,'checkout-probe','wan-dependency','source-rows'),
      'Checkout requests and the WAN dependency are healthy. The source rows show that the high latency came from Load Test.',
      'Record the broad KPI’s Critical observation and compare fresh Checkout, WAN, and source readings.'),
    check('service-scope','Confirm the KPI uses both and only the production host aliases',(state,history)=>
      state.entityRule==='production' && state.kpiFilter==='service' && currentObservations(history,'entity-preview','service-analyzer'),
      'Both production hosts contribute to Checkout and Max Severity is Normal in the current interval.',
      'Use the rule that matches both production hosts and enable the service filter. Confirm matched entities and refresh Service Analyzer.'),
    check('detect-regression','Verify the existing threshold still catches a slow production host',(state,history)=>
      state.entityRule==='production' && state.kpiFilter==='service' && currentObservations(history,'slow-replay'),
      'The isolated preview still reports Critical for orders-prod-02 at 710 ms with the same threshold.',
      'Keep both production hosts covered and run the slow-host preview after the last configuration change.'),
    check('control-service','Verify the separate Load Test service remains monitored',(_state,history)=>
      currentObservations(history,'load-control'),
      'Load Test retains its current host measurements and its own monitored service.',
      'Check the Load Test telemetry and service after the change to Checkout.'),
  ],
  resources:[
    {label:'Splunk ITSI service entity rules and matched entities',url:entityRulesGuide},
    {label:'Splunk ITSI KPI entity filtering and breakdown',url:entityFilterGuide},
    {label:'Splunk ITSI Service Analyzer and Max Severity',url:serviceAnalyzerGuide},
  ],
});
