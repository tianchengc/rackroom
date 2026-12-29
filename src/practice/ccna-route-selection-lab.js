import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const orderAddress = '10.44.18.25';
const inventoryAddress = '10.44.18.26';
const payrollAddress = '10.44.34.10';
const appSubnet = '10.44.18.0/24';
const campusSummary = '10.44.0.0/16';
const primaryRoute = { prefix: appSubnet, nextHop: '192.0.2.2', source: 'O', distance: 110, metric: 20, path: 'PRIMARY' };
const campusRoute = { prefix: campusSummary, nextHop: '192.0.2.10', source: 'S', distance: 10, metric: 0, path: 'CAMPUS' };
const backupPrefixes = { host: `${orderAddress}/32`, subnet: appSubnet, summary: campusSummary };

function addressNumber(address) {
  return address.split('.').reduce((result, octet) => result * 256 + Number(octet), 0);
}

function prefixLength(prefix) {
  return Number(prefix.split('/')[1]);
}

function matchesAddress(prefix, address) {
  const blockSize = 2 ** (32 - prefixLength(prefix));
  const [network] = prefix.split('/');
  return Math.floor(addressNumber(network) / blockSize) === Math.floor(addressNumber(address) / blockSize);
}

function eligibleRoutes(state) {
  const routes = [campusRoute];
  if (state.primary === 'up') routes.push(primaryRoute);
  if (state.backupScope !== 'none') {
    routes.push({
      prefix: backupPrefixes[state.backupScope], nextHop: '192.0.2.6', source: 'S',
      distance: Number(state.distance), metric: 0, path: 'BACKUP',
    });
  }
  return routes;
}

function routingTable(routes) {
  const byPrefix = new Map();
  for (const route of routes) {
    const installed = byPrefix.get(route.prefix);
    if (!installed || route.distance < installed.distance) byPrefix.set(route.prefix, route);
  }
  return [...byPrefix.values()].sort((left, right) => prefixLength(right.prefix) - prefixLength(left.prefix));
}

function forwardingRoute(table, address) {
  return table.find(({ prefix }) => matchesAddress(prefix, address));
}

function describeRoute(route) {
  return `${route.source} ${route.prefix} [${route.distance}/${route.metric}] via ${route.nextHop} (${route.path})`;
}

function approvedBackup(state) {
  return state.backupScope === 'subnet' && state.distance === '200';
}

function phaseEvidence(history, start, end, carrier) {
  const observations = history.slice(start + 1, end);
  return ['route-lookup', 'application-probes'].every(id => observations.some(event =>
    event.diagnosticId === id && event.state.primary === carrier && approvedBackup(event.state)));
}

function latestEvents(history) {
  return {
    routeChange: history.findLastIndex(event => ['backupScope', 'distance'].includes(event.controlId)),
    outage: history.findLastIndex(event => event.controlId === 'primary' && event.value === 'down'),
    restoration: history.findLastIndex(event => event.controlId === 'primary' && event.value === 'up'),
  };
}

export const ccnaRouteSelectionLab = lab({
  id: 'ccna-route-selection-backup', area: 'Routing and resilience',
  title: 'Keep a floating static route on standby',
  summary: 'Compare administrative distance for equal prefixes, then watch a longer prefix steer actual traffic.',
  ticket: 'The branch order service at 10.44.18.25 uses the backup link even with a healthy primary circuit. The inventory service next to it uses the primary. Correct the backup route for the application subnet and prove that both services use the primary normally, use the backup during an outage, and move back when the primary returns.',
  kind: 'Change', minutes: 12,
  constraints: [
    'OSPF learns the application subnet 10.44.18.0/24 via PRIMARY with administrative distance 110. The approved floating static backup has distance 200 and uses the directly connected BACKUP next hop, 192.0.2.6.',
    'The existing campus summary, 10.44.0.0/16, carries payroll traffic. CAMPUS has no path to the application subnet. Leave the summary and return routes alone.',
    'After the route change, inspect the routing table and run the application probes with PRIMARY up, then down, then restored. The failure control simulates loss of local carrier and withdrawal of the OSPF route.',
  ],
  nodes: [
    node('client', 'BRANCH CLIENT', 'Sends separate HTTPS requests to order, inventory, and payroll'),
    node('branch', 'BR-R1', 'Catalyst 8200 branch router with three routed uplinks', 'c8200-1n-4t'),
    node('primary', 'PRIMARY', 'Catalyst 8300 · OSPF application path', 'c8300-1n1s-4t2x'),
    node('backup', 'BACKUP', 'Catalyst 8300 · standby application path', 'c8300-1n1s-4t2x'),
    node('apps', 'APPLICATIONS', 'Order and inventory HTTPS services in 10.44.18.0/24'),
    node('campus', 'CAMPUS', 'Summary route toward payroll'),
    node('payroll', 'PAYROLL', 'Existing campus HTTPS service at 10.44.34.10'),
  ],
  links: [
    link('client', 'branch', 'Branch access LAN'),
    link('branch', 'primary', '192.0.2.0/30 · primary transit', upIf(state => state.primary === 'up')),
    link('branch', 'backup', '192.0.2.4/30 · backup transit'),
    link('primary', 'apps', 'Primary path to application subnet'),
    link('backup', 'apps', 'Backup path to application subnet'),
    link('branch', 'campus', '192.0.2.8/30 · existing summary'),
    link('campus', 'payroll', 'Payroll path'),
  ],
  controls: [
    control('backupScope', 'branch', 'Static route through 192.0.2.6', 'host',
      option('host', `${orderAddress}/32 · order server only`),
      option('subnet', `${appSubnet} · application subnet`),
      option('summary', `${campusSummary} · whole campus block`),
      option('none', 'Remove the backup route')),
    control('distance', 'branch', 'Administrative distance of the static route', '200',
      option('1', '1 · default static distance'), option('200', '200 · floating static distance')),
    control('primary', 'primary', 'Primary link state', 'up',
      option('up', 'Carrier up · OSPF route available'), option('down', 'Simulate carrier loss · OSPF route removed')),
  ],
  diagnostics: [
    diagnostic('route-lookup', 'branch', 'Read eligible routes and look up each service address', state => {
      const candidates = eligibleRoutes(state);
      const table = routingTable(candidates);
      const lookups = [orderAddress, inventoryAddress, payrollAddress].map(address =>
        `${address} → ${describeRoute(forwardingRoute(table, address))}`);
      const held = candidates.filter(route => !table.includes(route));
      return [
        'Installed routes · [administrative distance/metric]',
        ...table.map(describeRoute),
        'Eligible routes held out of the table · a lower distance wins for the same prefix',
        ...(held.length ? held.map(describeRoute) : ['None']),
        'Forwarding lookups · longest installed prefix wins',
        ...lookups,
      ].join('\n');
    }),
    diagnostic('application-probes', 'client', 'Run HTTPS probes from the branch client', state => {
      const table = routingTable(eligibleRoutes(state));
      return [['Order', orderAddress], ['Inventory', inventoryAddress], ['Payroll', payrollAddress]].map(([name, address]) => {
        const { path } = forwardingRoute(table, address);
        const delivered = name === 'Payroll' ? path === 'CAMPUS' : path !== 'CAMPUS';
        return `${name} ${address}: ${delivered ? 'HTTP 200' : 'HTTPS timed out'} via ${path}.`;
      }).join('\n');
    }),
  ],
  checks: [
    check('backup-scope', 'Verify the static route covers exactly the application subnet', approvedBackup,
      'The standby route covers 10.44.18.0/24 via BACKUP with distance 200. The campus summary remains available for payroll.',
      'Replace the retired /32 with the approved /24 and set distance 200.'),
    check('primary-tested', 'Verify primary forwarding before simulating the outage', (state, history) => {
      const { routeChange, outage } = latestEvents(history);
      return approvedBackup(state) && phaseEvidence(history, routeChange,
        outage > routeChange ? outage : history.length, 'up');
    }, 'The application probes used the OSPF /24. The identical static /24 stayed out of the table.',
    'With PRIMARY up and the approved backup configured, read the routing table and run the branch HTTPS probes. Start the outage test after those observations.'),
    check('backup-tested', 'Verify forwarding during the primary outage', (state, history) => {
      const { routeChange, outage, restoration } = latestEvents(history);
      return approvedBackup(state) && outage > routeChange && phaseEvidence(history, outage,
        restoration > outage ? restoration : history.length, 'down');
    }, 'Both applications responded through the floating /24. Payroll still used the campus summary.',
    'Simulate carrier loss on PRIMARY after the route change. Check which prefix is installed and run the HTTPS probes during the outage.'),
    check('restored', 'Verify normal forwarding after restoring the primary', (state, history) => {
      const { routeChange, outage, restoration } = latestEvents(history);
      return approvedBackup(state) && state.primary === 'up' && outage > routeChange && restoration > outage &&
        phaseEvidence(history, outage, restoration, 'down') && phaseEvidence(history, restoration, history.length, 'up');
    }, 'Both applications returned to PRIMARY and the campus payroll probe still passed.',
    'Complete the outage probes, restore PRIMARY, and repeat the routing lookup and HTTPS probes.'),
  ],
  resources: [
    { label: 'Cisco administrative distance and longest-prefix matching', url: 'https://www.cisco.com/c/en/us/support/docs/ip/border-gateway-protocol-bgp/15986-admin-distance.html' },
    { label: 'Cisco static next hops and floating static routes', url: 'https://www.cisco.com/c/en/us/support/docs/dial-access/floating-static-route/118263-technote-nexthop-00.html' },
  ],
});
