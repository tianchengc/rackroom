import { check, control, diagnostic, lab, link, node, option } from './define.js';

const guide = 'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/management-center/device-config/760/management-center-device-config-76/';
const cliGuide = 'https://www.cisco.com/c/en/us/td/docs/security/firepower/command_ref/b_Command_Reference_for_Firepower_Threat_Defense/';
const branchClient = '198.51.100.70';
const branchPrefix = '198.51.100.64/27';
const officePrefix = '198.51.100.0/27';
const ordersServer = '198.51.100.130';
const branchPeer = '203.0.113.10';
const remotePeer = '203.0.113.20';
const branchVti = '192.0.2.10';
const remoteVti = '192.0.2.9';
const officeNextHop = '192.0.2.18';
const tunnel = 'orders-vti';
const vrf = 'partner';
const routeCommand = `show route vrf ${vrf}`;
const ipsecCommand = `show crypto ipsec sa peer ${branchPeer}`;
const ikeCommand = 'show crypto ikev2 sa';
const inputControls = ['router', 'network', 'egress', 'gateway', 'selection'];

const deployed = state => state.stage === 'deployed';
const routeSelected = state => state.router === vrf && state.network === branchPrefix
  && state.egress === tunnel && state.gateway === branchVti;

function editingOnly(state) {
  if (state.stage === 'review') return 'Close the deployment review to edit the pending route or scope.';
  if (deployed(state)) return 'The deployment is complete. Reset the lab to replay the change.';
}

function stageRestriction(state, value) {
  if (deployed(state)) return 'The deployment is complete. Reset the lab to replay the change.';
  if (value === 'review' && (!state.network || !state.egress || !state.gateway || !state.selection)) {
    return 'Fill in the static route and select a deployment scope before opening Preview.';
  }
  if (value === 'deployed') {
    if (state.stage !== 'review') return 'Open Preview to review the selected deployment first.';
    if (state.selection !== 'remote-routing') return 'Select the remote firewall’s Routing changes in Policy selection.';
    if (!routeSelected(state)) return 'The pending route falls outside the change ticket. Return to Static Route and check the preview again.';
  }
}

function deploymentPreview(state) {
  if (deployed(state)) return 'Deployment complete. The remote firewall has no pending route from this ticket.';
  if (state.stage !== 'review') return 'Open Preview under Deploy > Deployment to compare the pending configuration.';
  const scope = {
    'remote-routing': 'REMOTE-FTD / Routing',
    'remote-all': 'REMOTE-FTD / All pending changes, including an unrelated access control draft',
    'both': 'REMOTE-FTD and BRANCH-FTD / All pending changes, including unrelated access control drafts',
  }[state.selection];
  return `${scope}\nVirtual Router: ${state.router}\nDeployed Version: route absent\nVersion on Firewall Management Center: add ${state.network} via ${state.gateway} on ${state.egress} (metric 1)`;
}

function remoteRoutes(state) {
  return [
    `Routing Table: ${vrf}`,
    'Codes: L - local, C - connected, S - static',
    'Gateway of last resort is not set',
    '',
    `C    192.0.2.8 255.255.255.252 is directly connected, ${tunnel}`,
    'C    192.0.2.16 255.255.255.252 is directly connected, office-transit',
    'C    198.51.100.128 255.255.255.224 is directly connected, orders-lan',
    `S    198.51.100.0 255.255.255.224 [1/0] via ${officeNextHop}, office-transit`,
    ...(deployed(state) ? [`S    198.51.100.64 255.255.255.224 [1/0] via ${branchVti}, ${tunnel}`] : []),
  ].join('\n');
}

function ikeSa(local, remote, role) {
  return [
    'IKEv2 SAs:',
    'Session-id:14, Status:UP-ACTIVE, IKE count:1, CHILD count:1',
    'Tunnel-id   Local                Remote               Status  Role',
    `14          ${local}/500     ${remote}/500     READY   ${role}`,
  ].join('\n');
}

function remoteIpsec(_state, history) {
  let encapsulated = 104;
  let decapsulated = 109;
  for (const event of history) {
    if (event.diagnosticId !== 'orders-probe') continue;
    if (deployed(event.state)) {
      encapsulated += 5;
      decapsulated += 5;
    } else {
      decapsulated += 1;
    }
  }
  return [
    `peer address: ${branchPeer}`,
    `  current_peer: ${branchPeer}`,
    `  #pkts encaps: ${encapsulated}, #pkts encrypt: ${encapsulated}, #pkts digest: ${encapsulated}`,
    `  #pkts decaps: ${decapsulated}, #pkts decrypt: ${decapsulated}, #pkts verify: ${decapsulated}`,
    '  #send errors: 0, #recv errors: 0',
    `  local crypto endpt.: ${remotePeer}, remote crypto endpt.: ${branchPeer}`,
  ].join('\n');
}

function ordersProbes(history) {
  return history.filter(event => event.diagnosticId === 'orders-probe');
}

function packetTrace(_state, history) {
  const probes = ordersProbes(history);
  const latest = probes.at(-1);
  if (!latest) return 'No orders packets sampled. Run a new HTTPS request at the branch client.';
  const port = 51000 + probes.length;
  return [
    `Orders capture #${probes.length} on REMOTE-FTD`,
    `SYN ${branchClient}:${port} → ${ordersServer}:443 arrived on ${tunnel} and left on orders-lan.`,
    `SYN-ACK ${ordersServer}:443 → ${branchClient}:${port} arrived from orders-lan.`,
    deployed(latest.state)
      ? `Reply used ${branchPrefix} via ${branchVti} on ${tunnel}. The branch received it and the session completed.`
      : `Reply dropped at the ${vrf} route lookup. There was no matching route to ${branchClient}.`,
  ].join('\n');
}

function readOnlyConsole(hint, commands) {
  return {
    label: 'Read-only Threat Defense CLI', hint,
    openSession(hostname, api) {
      return {
        prompt: () => `${hostname}>`,
        interpret(command) {
          if (command === '?' || command === 'help') return Object.keys(commands).join('\n');
          if (Object.hasOwn(commands, command)) return api.inspect(commands[command]);
          return '% This lab console supports the read-only commands listed under ?.';
        },
      };
    },
  };
}

const saw = (events, id) => events.some(event => event.diagnosticId === id);
const resultIndex = (events, id) => events.findLastIndex(event => event.diagnosticId === id);
const deploymentIndex = history => history.findIndex(event => event.controlId === 'stage' && event.value === 'deployed');

function observedTraffic(events) {
  const probe = resultIndex(events, 'orders-probe');
  return probe >= 0 && resultIndex(events, 'trace') > probe && resultIndex(events, 'ipsec') > probe;
}

export const secureFirewallVtiReturnLab = lab({
  id: 'secure-firewall-vti-return', area: 'Secure Firewall perimeter and VPN operations', level: 'Professional', kind: 'Incident', minutes: 16,
  title: 'Restore a site-to-site VPN return route',
  summary: 'Trace one-way HTTPS through an established VPN, deploy one static route from FMC, and verify traffic in both directions.',
  ticket: `The branch client at ${branchClient} times out connecting to the remote Orders service at ${ordersServer}:443. The point-to-point IKEv2 VPN already uses a numbered static Virtual Tunnel Interface (VTI) at each end. Restore service for ${branchPrefix} and confirm the existing office path to Orders still works.`,
  constraints: [
    `Capture the failed Orders request, remote ${vrf} routing table, IKEv2 status, and IPsec counters before changing the configuration. Test the office path for comparison.`,
    `Use FMC 7.6. In Devices > Device Management, edit REMOTE-FTD and go to Routing > ${vrf} > Static Route > Add Route. Keep the existing VTI, VPN, access control, and NAT settings.`,
    'Under Deploy > Deployment, use Policy selection for the remote device’s Routing change, open and inspect Preview, then deploy. Check the job result and repeat the routes, fresh HTTPS requests, packet capture, and IPsec counters.',
  ],
  nodes: [
    node('client', 'BRANCH ORDERS CLIENT', `${branchClient} in the branch ${branchPrefix} network`),
    node('branch', 'BRANCH-FTD', `Secure Firewall 1230 · VTI ${branchVti}/30 · outside ${branchPeer}`, 'csf1230'),
    node('remote', 'REMOTE-FTD', `Secure Firewall 3130 · ${vrf} virtual router · VTI ${remoteVti}/30 · outside ${remotePeer}`, 'fpr3130'),
    node('server', 'ORDERS HTTPS SERVICE', `${ordersServer}:443 on the remote orders-lan`),
    node('office', 'OFFICE COMPARISON CLIENT', `198.51.100.10 · Existing routed path via office-transit ${officeNextHop}`),
    node('fmc', 'FIREWALL MANAGEMENT CENTER', 'FMC 7.6 · Selective route deployment and job status', 'fmc1800-k9'),
  ],
  links: [
    link('client', 'branch', 'Branch LAN'),
    link('branch', 'remote', 'Established IKEv2/IPsec static VTI'),
    link('remote', 'server', `orders-lan · ${vrf}`),
    link('office', 'remote', `office-transit · ${vrf}`),
    link('fmc', 'remote', 'Registered management connection'),
    link('fmc', 'branch', 'Registered management connection'),
  ],
  consoles: {
    remote: readOnlyConsole(routeCommand, { [routeCommand]: 'remote-route', [ikeCommand]: 'ikev2', [ipsecCommand]: 'ipsec', 'show crypto ipsec sa': 'ipsec' }),
    branch: readOnlyConsole('show route', { 'show route': 'branch-route', [ikeCommand]: 'branch-ikev2' }),
  },
  controls: [
    {...control('router', 'fmc', 'Static Route · Virtual Router', 'global', option('global', 'Global'), option(vrf, vrf)), blockReason: editingOnly},
    {...control('network', 'fmc', 'Static Route · Selected Network', '', option('', 'Select a destination network'),
      option('198.51.100.0/24', '198.51.100.0/24'), option(branchPrefix, branchPrefix),
      option('198.51.100.128/27', '198.51.100.128/27')), blockReason: editingOnly},
    {...control('egress', 'fmc', 'Static Route · Interface', '', option('', 'Select an egress interface'),
      option(tunnel, tunnel), option('office-transit', 'office-transit')), blockReason: editingOnly},
    {...control('gateway', 'fmc', 'Static Route · Gateway', '', option('', 'Select the next hop'),
      option(branchPeer, `${branchPeer} · branch outside`), option(officeNextHop, `${officeNextHop} · office router`),
      option(branchVti, `${branchVti} · branch VTI`)), blockReason: editingOnly},
    {...control('selection', 'fmc', 'Deployment · Policy selection', '', option('', 'Select pending changes'),
      option('remote-all', 'All REMOTE-FTD changes'), option('remote-routing', 'REMOTE-FTD · Routing'),
      option('both', 'All changes on both firewalls')), blockReason: editingOnly},
    {...control('stage', 'fmc', 'Deploy > Deployment', 'draft', option('draft', 'Edit pending changes'),
      option('review', 'Open deployment Preview'), option('deployed', 'Deploy selected changes')), blockReason: stageRestriction},
  ],
  diagnostics: [
    diagnostic('branch-route', 'branch', 'show route', () => [
      'Codes: C - connected, S - static',
      `C    192.0.2.8 255.255.255.252 is directly connected, ${tunnel}`,
      'C    198.51.100.64 255.255.255.224 is directly connected, branch-lan',
      `S    198.51.100.128 255.255.255.224 [1/0] via ${remoteVti}, ${tunnel}`,
    ].join('\n')),
    diagnostic('branch-ikev2', 'branch', ikeCommand, () => ikeSa(branchPeer, remotePeer, 'INITIATOR')),
    diagnostic('remote-route', 'remote', routeCommand, remoteRoutes),
    diagnostic('ikev2', 'remote', ikeCommand, () => ikeSa(remotePeer, branchPeer, 'RESPONDER')),
    diagnostic('ipsec', 'remote', ipsecCommand, remoteIpsec),
    diagnostic('trace', 'remote', 'Read the latest Orders packet capture', packetTrace),
    diagnostic('orders-probe', 'client', 'Start a fresh Orders HTTPS request', (state, history) => {
      const port = 51001 + ordersProbes(history).length;
      const result = deployed(state) ? 'HTTPS 200 OK' : 'TCP SYN sent. The client timed out waiting for SYN-ACK.';
      return `${branchClient}:${port} → ${ordersServer}:443\n${result}`;
    }),
    diagnostic('office-probe', 'office', 'Start a fresh office HTTPS request', (_state, history) => {
      const port = 52001 + history.filter(event => event.diagnosticId === 'office-probe').length;
      return `198.51.100.10:${port} → ${ordersServer}:443\nHTTPS 200 OK. The reply used ${officePrefix} via ${officeNextHop} on office-transit.`;
    }),
    diagnostic('preview', 'fmc', 'Compare the deployed and pending configurations', deploymentPreview),
    diagnostic('job', 'fmc', 'Read the deployment job result', state => deployed(state)
      ? `Successful · REMOTE-FTD · Routing\nAdded ${branchPrefix} via ${branchVti} on ${tunnel} in ${vrf}. Other pending changes remain queued.`
      : 'There is no submitted job for this ticket. The new static route is pending.'),
  ],
  checks: [
    check('baseline', 'Document the failed return path and healthy VPN', (_state, history) => {
      const active = deploymentIndex(history);
      const before = active < 0 ? history : history.slice(0, active);
      return observedTraffic(before) && saw(before, 'remote-route') && saw(before, 'ikev2');
    }, 'The existing IKE and child SAs were active. The outbound request reached Orders, but the reply had no route back to the branch.',
    'Before deployment, start an Orders request and read the remote capture, routing table, IKEv2 state, and IPsec counters.'),
    check('scoped-deployment', 'Review and deploy the single approved return route', (state, history) => {
      const active = deploymentIndex(history);
      if (!deployed(state) || active < 0) return false;
      const before = history.slice(0, active);
      const review = before.findLastIndex(event => inputControls.includes(event.controlId) || event.controlId === 'stage');
      return before.slice(review + 1).some(event => event.diagnosticId === 'preview' && event.state.stage === 'review'
        && event.state.selection === 'remote-routing' && routeSelected(event.state)) && saw(history.slice(active + 1), 'job');
    }, `FMC deployed the reviewed ${branchPrefix} route in ${vrf} to REMOTE-FTD.`,
    'Inspect the configuration diff while Preview is open, deploy the REMOTE-FTD Routing change, and check its job result.'),
    check('orders', 'Prove both directions of a fresh Orders session', (state, history) => {
      const active = deploymentIndex(history);
      const after = history.slice(active + 1);
      return deployed(state) && saw(after, 'remote-route') && observedTraffic(after);
    }, 'A new HTTPS request completed. Its reply used the new VTI route and the remote IPsec counters recorded traffic in both directions.',
    'Read the deployed route, start a fresh Orders request, and then read its remote capture and IPsec counters.'),
    check('comparison', 'Verify the office route and service before and after deployment', (state, history) => {
      const active = deploymentIndex(history);
      const before = history.slice(0, active);
      const after = history.slice(active + 1);
      return deployed(state) && saw(before, 'office-probe') && saw(after, 'office-probe') && saw(after, 'remote-route');
    }, 'The office client reached Orders over the same office-transit route before and after the repair.',
    'Run the office HTTPS probe on both sides of the deployment and read the current remote routing table.'),
  ],
  resources: [
    {label: 'Cisco FMC 7.6 route-based VPNs and static VTI routing', url: guide + 'secure-connections-s2s.html'},
    {label: 'Cisco FMC 7.6 virtual routers', url: guide + 'routing-vrf.html'},
    {label: 'Cisco FMC 7.6 static routes', url: guide + 'routing-static.html'},
    {label: 'Cisco FMC 7.6 preview and selective deployment', url: guide + 'get-started-deployment.html'},
    {label: 'Cisco Threat Defense IKEv2 and IPsec show commands', url: cliGuide + 's_3.html'},
    {label: 'Cisco Threat Defense route show commands', url: cliGuide + 's_7.html'},
  ],
});
