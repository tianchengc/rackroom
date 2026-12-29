import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const quoteEndpoint = 'POST /api/quotes';
const labelEndpoint = 'GET /api/labels/status';
const initialRoute = 'release-42';
const primaryPath = 'primary-fabric';
const quoteRelease = state => state['fulfillment-route'] === initialRoute ? 'v42' : 'v41';
const labelRelease = state => state['fulfillment-route'] === 'all-v41' ? 'v41' : 'v42';
const keptPrimary = state => state['fabric-path'] === primaryPath;
const quoteRestored = state => quoteRelease(state) === 'v41';
const labelsStable = state => labelRelease(state) === 'v42';

function quoteTiming(state) {
  const backendMs = quoteRestored(state) ? 128 : 918;
  const tcpMs = keptPrimary(state) ? 12 : 18;
  return { backendMs, tcpMs, exitMs: backendMs + tcpMs + 4, totalMs: backendMs + tcpMs + 65 };
}

function inspectedDuringInitialState(history, diagnosticId) {
  return history.some(event => event.diagnosticId === diagnosticId &&
    event.state['fulfillment-route'] === initialRoute &&
    keptPrimary(event.state));
}

function inspectedCurrent(history, ...diagnosticIds) {
  const lastChange = history.findLastIndex(event => event.controlId);
  const readings = history.slice(lastChange + 1);
  return diagnosticIds.every(id => readings.some(event => event.diagnosticId === id));
}

export const appDynamicsDependencyLab = lab({
  id: 'appdynamics-dependency-triage',
  area: 'Service observability',
  level: 'Professional',
  kind: 'Incident',
  minutes: 12,
  title: 'Find the dependency slowing down a shipping quote',
  summary: 'Compare two transactions and trace request time through AppDynamics. Restore the quote endpoint and prove that the neighboring label lookup still works.',
  ticket: 'Warehouse staff report that the Shipping Quote request is slow after a Fulfillment release. A maintenance note also mentions a fabric change that morning. Use AppDynamics to determine where the extra time is spent, make the smallest approved change, and verify the affected and neighboring transactions.',
  constraints: [
    'The simulated replay compares both transactions at normal warehouse load. Shipping Quote must return a valid quote within 300 ms. Label Status must keep returning HTTP 200 with the current response format within 250 ms.',
    'Fulfillment v41 remains healthy and is approved as a rollback target for Shipping Quote. Label Status requires the v42 response schema and must remain on v42.',
    'Both transactions share the same path to Fulfillment. The standby fabric is available if evidence shows a transport fault. Keep the primary fabric in service when it is healthy.',
    'App agents provide a correlated downstream call graph for the selected diagnostic sample. Network Visibility agents monitor the Fulfillment link separately, and each inspection runs a fresh simulated observation.',
  ],
  nodes: [
    node('warehouse', 'WAREHOUSE CLIENT', 'Shipping Quote and Label Status test requests'),
    node('api', 'WAREHOUSE API', 'Instrumented entry tier and Fulfillment route policy'),
    node('fabric', 'DATA-CENTER FABRIC', 'Primary and standby routed paths for the Fulfillment dependency', 'nexus9300'),
    node('fulfillment-current', 'FULFILLMENT V42', 'Current dependency release with the new Label Status schema'),
    node('fulfillment-previous', 'FULFILLMENT V41', 'Previous release kept warm for the Shipping Quote rollback'),
    node('controller', 'APPDYNAMICS', 'Business transaction dashboard, snapshots, and Network Visibility', 'appdynamics'),
  ],
  links: [
    link('warehouse', 'api', 'Warehouse API response health', healthyIf(state => quoteRestored(state) && labelsStable(state))),
    link('api', 'fabric', 'Shared Fulfillment path'),
    link('fabric', 'fulfillment-current', 'Fulfillment v42 HTTPS'),
    link('fabric', 'fulfillment-previous', 'Fulfillment v41 HTTPS'),
    link('api', 'controller', 'App agent and Network Visibility metrics'),
    link('fulfillment-current', 'controller', 'Correlated downstream transaction data'),
    link('fulfillment-previous', 'controller', 'Correlated downstream transaction data'),
  ],
  controls: [
    control('fulfillment-route', 'api', 'Fulfillment route policy', initialRoute,
      option(initialRoute, 'Use v42 for Shipping Quote and Label Status'),
      option('quote-v41', 'Route Shipping Quote only to v41'),
      option('all-v41', 'Route all Fulfillment requests to v41')),
    control('fabric-path', 'fabric', 'Routed path to Fulfillment', primaryPath,
      option(primaryPath, 'Use the primary fabric'),
      option('standby-fabric', 'Move Fulfillment traffic to the standby fabric')),
  ],
  diagnostics: [
    diagnostic('business-transactions', 'controller', 'Compare business transactions with their same-hour baselines', state => {
      const { totalMs } = quoteTiming(state);
      const labelStatus = labelsStable(state) ? '194 ms average, 0% errors.' : '186 ms average, 100% errors.';
      return [
        `Shipping Quote (${quoteEndpoint}) · baseline 205 ms average · current ${totalMs} ms average, 0% errors.`,
        `Label Status (${labelEndpoint}) · baseline 190 ms average · current ${labelStatus}`,
        'Both baselines cover comparable traffic for the same hour and day of week.',
      ].join('\n');
    }),
    diagnostic('quote-snapshot', 'controller', 'Follow the Quote transaction snapshot into Fulfillment', state => {
      const { backendMs, exitMs } = quoteTiming(state);
      const cacheEvidence = quoteRestored(state)
        ? 'QuotePriceService uses the cached rate table.'
        : 'QuotePriceService spends 870 ms rebuilding the rate table synchronously in this request.';
      return [
        `Snapshot flow map: Warehouse API → Fulfillment ${quoteRelease(state)}. HTTPS exit call: ${exitMs} ms.`,
        `Correlated Fulfillment call graph: ${backendMs} ms processing on the server. ${cacheEvidence}`,
        'The HTTPS exit-call measurement includes backend processing and time in transit.',
      ].join('\n');
    }),
    diagnostic('tcp-kpis', 'controller', 'Compare TCP latency and loss on the Fulfillment link', state => {
      const { tcpMs } = quoteTiming(state);
      return [
        `Same replay window · shared Warehouse API → Fulfillment link on the ${keptPrimary(state) ? 'primary' : 'standby'} fabric.`,
        `Network Dashboard · TCP latency ${tcpMs} ms round trip · baseline 10–15 ms on the primary · TCP loss 0.02%.`,
        'The maintenance window has ended. This sample shows no TCP latency or loss spike approaching the observed transaction delay.',
      ].join('\n');
    }),
    diagnostic('route-policy', 'api', 'Read the active destinations and route scope', state =>
      `Shipping Quote → Fulfillment ${quoteRelease(state)}.\nLabel Status → Fulfillment ${labelRelease(state)}.\nTransport: ${keptPrimary(state) ? 'primary' : 'standby'} fabric.`),
    diagnostic('quote-probe', 'warehouse', 'Request a fresh shipping quote and validate the response', state => {
      const { totalMs } = quoteTiming(state);
      return `${quoteEndpoint} → HTTP 200 with the expected rate fields in ${totalMs} ms. ` +
        (totalMs < 300 ? 'Within the 300 ms target.' : 'Exceeds the 300 ms target.');
    }),
    diagnostic('label-probe', 'warehouse', 'Check the neighboring Label Status response', state => labelsStable(state)
      ? `${labelEndpoint} → HTTP 200 in 194 ms. The v42 status fields are present.`
      : `${labelEndpoint} → HTTP 502. The API rejected the Fulfillment v41 response because it lacks the v42 status fields.`),
  ],
  checks: [
    check('locate-delay', 'Identify the source of delay from the original transaction and link evidence', (_state, history) =>
      ['business-transactions', 'quote-snapshot', 'tcp-kpis'].every(id => inspectedDuringInitialState(history, id)),
      'The original Shipping Quote exceeded its baseline. Its correlated call graph showed slow server-side processing while TCP latency and loss on the shared link were low.',
      'Compare the business transactions, Quote snapshot, and TCP metrics with the original routing and fabric settings.'),
    check('restore-quote', 'Verify the shipping quote meets its latency and response targets', (state, history) =>
      quoteRestored(state) && inspectedCurrent(history, 'quote-snapshot', 'quote-probe'),
      'A fresh Quote snapshot shows the faster v41 dependency, and the warehouse request returned the expected result within 300 ms.',
      'Run a fresh Quote snapshot and warehouse probe after updating the route policy.'),
    check('preserve-labels', 'Verify the Label Status transaction still works on v42', (state, history) =>
      labelsStable(state) && inspectedCurrent(history, 'label-probe'),
      'Label Status continues to return its current schema within the 250 ms target.',
      'Keep Label Status on v42 and test its response after the last change.'),
    check('scope', 'Verify the active routing policy changed only the quote endpoint', (state, history) =>
      state['fulfillment-route'] === 'quote-v41' && keptPrimary(state) && inspectedCurrent(history, 'route-policy'),
      'The API routes only Shipping Quote to v41, with Label Status on v42 and the primary fabric in service.',
      'Read the active policy after limiting the rollback to Shipping Quote and keeping the primary path in use.'),
  ],
  resources: [
    { label: 'Splunk AppDynamics dynamic baselines', url: 'https://help.splunk.com/en/appdynamics-saas/application-performance-monitoring/25.8.0/business-transactions/monitor-the-business-transaction-performance/dynamic-baselines' },
    { label: 'Splunk AppDynamics transaction snapshots and downstream drill-down', url: 'https://help.splunk.com/en/appdynamics-saas/application-performance-monitoring/25.8.0/business-transactions/troubleshoot-business-transaction-performance-with-transaction-snapshots/view-transaction-snapshots' },
    { label: 'Splunk AppDynamics Network Visibility KPIs', url: 'https://help.splunk.com/en/appdynamics-on-premises/infrastructure-visibility/26.5.0/network-visibility/network-visibility-metrics/kpi-metrics-in-network-dashboard-and-application-flow-map' },
  ],
});
