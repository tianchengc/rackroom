import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const managementHost = 'mgmt.amp.cisco.com';
const policyHost = 'policy.amp.cisco.com';
const eventHost = 'intake.amp.cisco.com';
const pilot = 'WIN-PILOT-07';
const pilotIp = '10.42.20.17';
const retiredIp = '10.42.10.17';
const approvedPolicy = 'Managed Windows v42';
const cachedPolicy = 'Managed Windows v41';

const policyReachable = state => state['proxy-source'] !== 'retired';
const eventsReachable = state => policyReachable(state) && state['proxy-destinations'] !== 'management-policy';
const scoped = state => state['proxy-source'] === 'pilot' && state['proxy-destinations'] === 'services';

function inspected(history, diagnosticId) {
  const lastChange = history.findLastIndex(event => event.controlId);
  return history.slice(lastChange + 1).some(event => event.diagnosticId === diagnosticId);
}

export const secureEndpointConnectorLab = lab({
  id: 'secure-endpoint-connector-restore',
  area: 'Security operations',
  level: 'Professional',
  kind: 'Incident',
  minutes: 12,
  title: 'Restore Secure Endpoint reporting for a Windows pilot',
  summary: 'Compare workstation access with connector health, trace cloud requests through the proxy, and confirm fresh telemetry for the approved endpoint.',
  ticket: 'After a pilot network move, the security team no longer sees new Cisco Secure Endpoint events for WIN-PILOT-07. The user can still open the operations portal. Restore the connector’s cloud access through the managed proxy and verify that the assigned policy reaches the workstation and a fresh event reaches the console.',
  constraints: [
    'The approved pilot endpoint is WIN-PILOT-07 at 10.42.20.17, assigned to the Endpoint Reporting Pilot group and Managed Windows v42 policy. The proxy still has the retired pilot address object.',
    'The incident covers the North America management, policy, and event endpoints on TCP 443. Other connector services already have separate approved rules. Keep certificate validation and the existing end-to-end TLS on the connector path.',
    'Limit the repair to the pilot address and approved cloud hostnames. Keep the default denial for other sources and destinations and retain the assigned endpoint protection policy.',
    'Each diagnostic uses a fresh simulated observation. The console view includes the connector’s normal retry and reporting interval.',
  ],
  nodes: [
    node('workstation', 'WIN-PILOT-07', 'Windows workstation with the installed Secure Endpoint connector'),
    node('portal', 'OPERATIONS PORTAL', 'Internal HTTPS application on a separate routed path'),
    node('proxy', 'MANAGED EGRESS PROXY', 'Connector source object and cloud destination rules'),
    node('cloud', 'SECURE ENDPOINT', 'North America public cloud and Secure Endpoint console', 'secure-endpoint'),
    node('comparison', 'COMPARISON HOST', 'Unmanaged workstation outside the pilot'),
  ],
  links: [
    link('workstation', 'portal', 'Internal HTTPS application'),
    link('workstation', 'proxy', 'Policy-defined connector proxy'),
    link('proxy', 'cloud', 'Cloud management, policy, and events', healthyIf(eventsReachable)),
    link('comparison', 'proxy', 'Unmanaged-source comparison'),
  ],
  controls: [
    control('proxy-source', 'proxy', 'Source match for the connector rule', 'retired',
      option('retired', `Retired pilot address · ${retiredIp}`),
      option('pilot', 'Current approved pilot address · 10.42.20.17'),
      option('all', 'All workstation addresses')),
    control('proxy-destinations', 'proxy', 'Destination match for the connector rule', 'management-policy',
      option('management-policy', 'TCP 443 to management and policy only'),
      option('services', 'TCP 443 to approved management, policy, and event hostnames'),
      option('all', 'TCP 443 to any hostname')),
  ],
  diagnostics: [
    diagnostic('application', 'workstation', 'Open a fresh request to the internal operations portal', () =>
      'GET https://ops.rackroom.example/health → HTTP 200. The browser reaches the origin on the internal application path.'),
    diagnostic('inventory', 'cloud', 'Look up the workstation in Management → Computers', state => {
      const lastSeen = policyReachable(state) ? 'within this check window' : '09:12 UTC, before the address change';
      const recordedIp = policyReachable(state) ? pilotIp : retiredIp;
      return `${pilot} · Windows · ${recordedIp}\nGroup: Endpoint Reporting Pilot\nAssigned policy: ${approvedPolicy}\nLast seen: ${lastSeen}.`;
    }),
    diagnostic('connector', 'workstation', 'Read the Windows connector status and applied policy', state => {
      const policy = policyReachable(state) ? approvedPolicy : cachedPolicy;
      return `Cisco Secure Endpoint service: Running.\nApplied policy: ${policy}.\nProxy: managed connector listener.\nManagement connection: ${policyReachable(state) ? 'connected' : 'unreachable'}.`;
    }),
    diagnostic('proxy-log', 'proxy', 'Read the connector’s current proxy transactions', state => {
      const managementDecision = policyReachable(state) ? 'TUNNEL ALLOWED' : 'DENY · source did not match';
      const eventDecision = policyReachable(state) && !eventsReachable(state)
        ? 'DENY · event hostname outside current destination match' : managementDecision;
      return [`${pilotIp} → ${managementHost}:443 · ${managementDecision}`,
        `${pilotIp} → ${policyHost}:443 · ${managementDecision}`,
        `${pilotIp} → ${eventHost}:443 · ${eventDecision}`].join('\n');
    }),
    diagnostic('connectivity', 'workstation', 'Run the Windows Connectivity Tool policy and upload tests', state => {
      const policy = policyReachable(state) ? 'PASS' : 'FAIL · managed proxy denied the request';
      const upload = eventsReachable(state) ? 'PASS' : 'FAIL · managed proxy denied the request';
      return `Policy pull to ${policyHost}:443 · ${policy}\nEvent upload to ${eventHost}:443 · ${upload}`;
    }),
    diagnostic('trajectory', 'cloud', 'Look for a fresh policy update in Device Trajectory', state => {
      if (!policyReachable(state)) return `The connector has yet to receive ${approvedPolicy}. The most recent event is still from before the move.`;
      if (!eventsReachable(state)) return 'The connector has a working policy path. Device Trajectory shows no new policy update in the current reporting window.';
      return `${pilot} · Device Trajectory · Policy updated to ${approvedPolicy} during the current reporting window.`;
    }),
    diagnostic('scope', 'comparison', 'Compare an unmanaged source and an unapproved destination', state => {
      const otherWorkstation = state['proxy-source'] === 'all' ? 'ALLOWED' : 'DENIED';
      const unrelatedHost = policyReachable(state) && state['proxy-destinations'] === 'all' ? 'ALLOWED' : 'DENIED';
      return `Unmanaged workstation → ${eventHost}:443 · ${otherWorkstation}\n${pilot} → unrelated.rackroom.example:443 · ${unrelatedHost}\nThe pilot’s approved path must work when you collect these comparisons.`;
    }),
  ],
  checks: [
    check('policy', 'Confirm the registered endpoint uses its assigned policy', (state, history) =>
      policyReachable(state) && inspected(history, 'inventory') && inspected(history, 'connector'),
    'The console inventory and the active workstation policy agree for WIN-PILOT-07.',
    'Compare the console’s assigned policy and the installed connector’s applied policy after restoring the management and policy paths.'),
    check('cloud-path', 'Verify cloud policy and event transport', (state, history) =>
      eventsReachable(state) && inspected(history, 'proxy-log') && inspected(history, 'connectivity'),
    'The proxy permits all three approved connections and both connector tests pass.',
    'Check the proxy decisions and run the connector tests after correcting the source and destination rules.'),
    check('event', 'Find a fresh connector event in the cloud', (state, history) =>
      eventsReachable(state) && inspected(history, 'trajectory'),
    'The console received a policy-update event in the current reporting window.',
    'Look up a fresh policy-update event for the pilot in Device Trajectory.'),
    check('scope-preserved', 'Verify that the rule stays within pilot scope', (state, history) =>
      scoped(state) && inspected(history, 'scope'),
    'The pilot reaches the approved services, and the comparison source and destination are denied.',
    'Use the approved pilot source and cloud hostnames, then repeat both comparison probes.'),
    check('service', 'Verify the normal application path independently', (_state, history) => inspected(history, 'application'),
    'A fresh request received HTTP 200 from the internal operations portal.',
    'Open the internal operations portal after the final change.'),
  ],
  resources: [
    { label: 'Cisco Secure Endpoint required cloud hostnames and ports', url: 'https://www.cisco.com/c/en/us/support/docs/security/sourcefire-amp-appliances/118121-technote-sourcefire-00.html' },
    { label: 'Cisco Secure Endpoint best practices and Windows connectivity tests', url: 'https://www.cisco.com/c/en/us/products/collateral/security/fireamp-endpoints/secure-endpoint-og.html' },
    { label: 'Cisco Secure Endpoint console and Device Trajectory user guide', url: 'https://docs.amp.cisco.com/en/SecureEndpoint/Secure%20Endpoint%20User%20Guide.pdf' },
  ],
});
