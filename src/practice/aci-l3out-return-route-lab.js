import { check, control, diagnostic, lab, link, node, option } from './define.js';

const tenantVrf = 'orders:application';
const l3out = 'PARTNER-EDGE';
const ordersPrefix = '198.51.100.0/27';
const ordersGateway = '198.51.100.1/27';
const ordersClient = '198.51.100.14';
const privatePrefix = '198.51.100.32/27';
const privateGateway = '198.51.100.33/27';
const privateHost = '198.51.100.42';
const existingPrefix = '198.51.100.128/27';
const partnerPrefix = '203.0.113.64/27';
const partnerServer = '203.0.113.70';
const leafAddress = '192.0.2.1';
const asrAddress = '192.0.2.2';
const leafAs = 65010;
const asrAs = 65020;

const exported = state => state.scope === 'public';
const exportedPrefixes = state => exported(state) ? [ordersPrefix, existingPrefix] : [existingPrefix];
const leafTenantRoute = `show ip route ${ordersPrefix} vrf ${tenantVrf}`;
const leafPartnerRoute = `show ip route ${partnerPrefix} vrf ${tenantVrf}`;
const leafAdvertisements = `show ip bgp neighbor ${asrAddress} advertised-routes vrf ${tenantVrf}`;
const asrNeighbor = `show ip bgp neighbors ${leafAddress}`;
const asrAccepted = `show ip bgp neighbors ${leafAddress} routes`;
const asrReturnRoute = `show ip route ${ordersClient}`;
const asrPrivateRoute = `show ip route ${privateHost}`;

function apicPolicy(state) {
  return [
    'Tenant orders · VRF application · Bridge Domain Orders',
    `Unicast Routing: Enabled · Associated L3 Out: ${l3out}`,
    `Subnet ${ordersGateway} · Scope: ${exported(state) ? 'Advertised Externally' : 'Private to VRF'}`,
    `Subnet ${privateGateway} · Scope: Private to VRF`,
    `Orders EPG and ${l3out} external EPG have an active TCP 443 contract for ${partnerPrefix}.`,
  ].join('\n');
}

function tenantRoute(state) {
  return [
    `IP Route Table for VRF "${tenantVrf}"`,
    "'*' denotes best ucast next-hop",
    `${ordersPrefix}, ubest/mbest: 1/0, attached, direct, pervasive`,
    `    *via 192.0.2.65%overlay-1, [1/0], static${exported(state) ? '' : ', tag 4294967294'}`,
  ].join('\n');
}

function partnerRoute() {
  return [
    `IP Route Table for VRF "${tenantVrf}"`,
    `${partnerPrefix}, ubest/mbest: 1/0`,
    `    *via ${asrAddress}, [20/0], bgp-${leafAs}, external`,
  ].join('\n');
}

function bgpTable(state, advertised) {
  const prefixes = exportedPrefixes(state);
  const peer = advertised ? asrAddress : leafAddress;
  const routerId = advertised ? leafAddress : asrAddress;
  const routeDetails = advertised ? '0.0.0.0          0      100  32768 ?' : `${leafAddress.padEnd(17)}0               0 ${leafAs} ?`;
  return [
    `Peer ${peer} routes for address family IPv4 Unicast:`,
    `BGP table version is ${exported(state) ? 19 : 18}, local router ID is ${routerId}`,
    '   Network             Next Hop         Metric LocPrf Weight Path',
    ...prefixes.map(prefix => `*> ${prefix.padEnd(19)} ${routeDetails}`),
    '',
    `Total number of prefixes ${prefixes.length}`,
  ].join('\n');
}

function externalLookup(state, prefix) {
  if (!exportedPrefixes(state).includes(prefix)) return '% Network not in table';
  return [
    `Routing entry for ${prefix}`,
    `  Known via "bgp ${asrAs}", distance 20, metric 0`,
    '  Routing Descriptor Blocks:',
    `  * ${leafAddress}, from ${leafAddress}`,
    '      Route metric is 0, traffic share count is 1',
  ].join('\n');
}

function clientRequests(history) {
  return history.filter(event => event.diagnosticId === 'client-request');
}

function externalCapture(_state, history) {
  const requests = clientRequests(history);
  const latest = requests.at(-1);
  if (!latest) return 'No partner packets captured. Start an HTTPS request at the Orders client.';
  const port = 51000 + requests.length;
  return [
    `Partner capture #${requests.length}`,
    `SYN ${ordersClient}:${port} → ${partnerServer}:443 reached the partner server.`,
    `SYN-ACK ${partnerServer}:443 → ${ordersClient}:${port} reached EDGE-ASR.`,
    exported(latest.state)
      ? `EDGE-ASR forwarded the reply via ${leafAddress} over the L3Out. HTTPS completed.`
      : `EDGE-ASR dropped the reply. There was no route to ${ordersClient}.`,
  ].join('\n');
}

function cli(label, hint, commands) {
  return {
    label, hint,
    openSession(hostname, api) {
      return {
        prompt: () => `${hostname}#`,
        interpret(command) {
          if (command === '?' || command === 'help') return Object.keys(commands).join('\n');
          if (Object.hasOwn(commands, command)) return api.inspect(commands[command]);
          return '% Use the read-only commands listed under ?.';
        },
      };
    },
  };
}

const scopeChange = event => event.controlId === 'scope';
const observed = (events, ...ids) => ids.every(id => events.some(event => event.diagnosticId === id));

function capturedRequest(events) {
  const request = events.findLastIndex(event => event.diagnosticId === 'client-request');
  const capture = events.findLastIndex(event => event.diagnosticId === 'partner-capture');
  return request >= 0 && capture > request;
}

export const aciL3OutReturnRouteLab = lab({
  id: 'aci-l3out-return-route', area: 'Cisco ACI external routing', level: 'Professional', kind: 'Incident', minutes: 15,
  title: 'Restore a tenant subnet’s return route through an ACI L3Out',
  summary: 'Find a missing tenant advertisement on an established BGP session, edit one bridge-domain subnet in APIC, and prove the return path.',
  ticket: `The Orders tenant client at ${ordersClient} times out when it connects to the partner HTTPS service at ${partnerServer}. The ${l3out} routed connection is in service. Restore partner replies to ${ordersPrefix} while the adjacent ${privatePrefix} stays private.`,
  constraints: [
    `The Orders bridge domain (BD) already has Unicast Routing enabled and is associated with ${l3out}. The Orders endpoint group (EPG) and the partner external EPG already have a working contract for TCP 443.`,
    'Before editing, compare the tenant route and outbound advertisements on BORDER-LEAF with the accepted BGP routes and return lookup on EDGE-ASR. Sample a failed HTTPS session and read the partner capture.',
    `In APIC, open Tenants > orders > Networking > Bridge Domains > Orders > Subnets > ${ordersGateway}. Submit only the approved subnet scope change. Leave the L3Out association, BGP session, contract, and private subnet scope in place.`,
    `Retest HTTPS with a new connection and compare what the leaf advertises with what the ASR learned and installed. Keep ${existingPrefix} advertised and verify that the external route lookup for ${privateHost} still fails.`,
  ],
  nodes: [
    node('client', 'ORDERS TENANT CLIENT', `${ordersClient} · Gateway ${ordersGateway}`),
    node('access', 'ACCESS-LEAF', 'Nexus 93180YC-FX3 · Orders endpoint group and distributed gateway', 'n9k-c93180yc-fx3'),
    node('border', 'BORDER-LEAF', `Nexus 93180YC-FX3 · ${l3out} · ${leafAddress}/30 · AS ${leafAs}`, 'n9k-c93180yc-fx3'),
    node('asr', 'EDGE-ASR', `ASR 1001-X · ${asrAddress}/30 · AS ${asrAs}`, 'asr1001-x'),
    node('partner', 'PARTNER HTTPS SERVICE', `${partnerServer}:443 · External capture point`),
    node('apic', 'ACI APIC', 'Orders tenant · Bridge domain scope and L3Out association', 'apic-server-l4'),
  ],
  links: [
    link('client', 'access', 'Orders EPG attachment'),
    link('access', 'border', 'ACI VXLAN through the spine fabric'),
    link('border', 'asr', `${l3out} · Routed /30 · eBGP established`),
    link('asr', 'partner', `Partner network · ${partnerPrefix}`),
    link('apic', 'access', 'APIC fabric attachment'),
  ],
  consoles: {
    border: cli('ACI NX-OS', leafTenantRoute, {
      [leafTenantRoute]: 'leaf-tenant-route', [leafPartnerRoute]: 'leaf-partner-route', [leafAdvertisements]: 'leaf-export',
    }),
    asr: cli('Cisco IOS XE', asrNeighbor, {
      [asrNeighbor]: 'asr-peer', [asrAccepted]: 'asr-accepted', [asrReturnRoute]: 'asr-return', [asrPrivateRoute]: 'asr-private',
    }),
  },
  controls: [
    control('scope', 'apic', `Orders BD · Subnet ${ordersGateway} · Scope`, 'private',
      option('private', 'Private to VRF'), option('public', 'Advertised Externally')),
  ],
  diagnostics: [
    diagnostic('apic-policy', 'apic', 'Read the Orders BD scope, L3Out association, and contract', apicPolicy),
    diagnostic('leaf-tenant-route', 'border', leafTenantRoute, tenantRoute),
    diagnostic('leaf-partner-route', 'border', leafPartnerRoute, partnerRoute),
    diagnostic('leaf-export', 'border', leafAdvertisements, state => bgpTable(state, true)),
    diagnostic('asr-peer', 'asr', asrNeighbor, state => [
      `BGP neighbor is ${leafAddress}, remote AS ${leafAs}, external link`,
      '  BGP state = Established',
      '  For address family: IPv4 Unicast',
      `    Prefixes Current: ${exportedPrefixes(state).length} received`,
      '  Connections established 1; dropped 0',
      '  Last reset never',
    ].join('\n')),
    diagnostic('asr-accepted', 'asr', asrAccepted, state => bgpTable(state, false)),
    diagnostic('asr-return', 'asr', asrReturnRoute, state => externalLookup(state, ordersPrefix)),
    diagnostic('asr-private', 'asr', asrPrivateRoute, state => externalLookup(state, privatePrefix)),
    diagnostic('client-request', 'client', 'Start a fresh partner HTTPS request', (state, history) => {
      const port = 51001 + clientRequests(history).length;
      return `${ordersClient}:${port} → ${partnerServer}:443\n${exported(state) ? 'HTTPS 200 OK' : 'TCP connection timed out while waiting for SYN-ACK.'}`;
    }),
    diagnostic('partner-capture', 'partner', 'Read the latest partner session capture', externalCapture),
  ],
  checks: [
    check('baseline', 'Isolate the failed return path before changing APIC', (_state, history) => {
      const changed = history.findIndex(scopeChange);
      const before = changed < 0 ? history : history.slice(0, changed);
      return observed(before, 'apic-policy', 'leaf-tenant-route', 'leaf-export', 'asr-peer', 'asr-accepted', 'asr-return') && capturedRequest(before);
    }, 'The contract and BGP session were healthy. The tenant route existed on the leaf, but the ASR had no return route for the client.',
    'Before changing scope, read APIC, the leaf’s tenant route and advertisements, and the ASR’s BGP neighbor, accepted routes, and return lookup. Run a client request and read the partner capture.'),
    check('return-route', 'Verify the subnet advertisement and installed ASR route', (state, history) => {
      const after = history.slice(history.findLastIndex(scopeChange) + 1);
      return exported(state) && observed(after, 'leaf-export', 'asr-peer', 'asr-accepted', 'asr-return');
    }, `The leaf advertises ${ordersPrefix}, and the established peer installed it via ${leafAddress}.`,
    'Set the approved subnet to Advertised Externally. Then reread the leaf’s advertisements and the ASR’s BGP and routing tables.'),
    check('https', 'Verify a fresh HTTPS reply over the repaired route', (state, history) =>
      exported(state) && capturedRequest(history.slice(history.findLastIndex(scopeChange) + 1)),
    'The partner saw a new request and the ASR forwarded the reply over the L3Out. HTTPS completed.',
    'After the scope change, start a new client request and then inspect that attempt at the partner.'),
    check('scope', 'Confirm the private subnet remains inside the fabric', (state, history) => {
      const after = history.slice(history.findLastIndex(scopeChange) + 1);
      return exported(state) && observed(after, 'apic-policy', 'leaf-export', 'asr-accepted', 'asr-private');
    }, `${privatePrefix} remains private and has no matching ASR route. The existing ${existingPrefix} advertisement is still present.`,
    'Reread APIC, the leaf’s export list and the ASR’s accepted prefixes, then look up the private host on the ASR.'),
  ],
  resources: [
    {label: 'Cisco ACI L3Out guide to bridge-domain subnet advertisement', url: 'https://www.cisco.com/c/en/us/solutions/collateral/data-center-virtualization/application-centric-infrastructure/guide-c07-743150.html'},
    {label: 'Cisco ACI APIC workflow for subnet scope and L3Out association', url: 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/aci/apic/white_papers/Cisco-ACI-Initial-Deployment-Cookbook.html'},
    {label: 'Cisco troubleshooting guide for ACI external forwarding', url: 'https://www.cisco.com/c/en/us/support/docs/cloud-systems-management/application-policy-infrastructure-controller-apic/218046-troubleshoot-aci-external-forwarding.html'},
    {label: 'Cisco ACI border leaf and ASR BGP verification examples', url: 'https://www.cisco.com/c/dam/en/us/solutions/collateral/data-center-virtualization/application-centric-infrastructure/aci-configuring.pdf'},
    {label: 'Cisco IOS XE BGP neighbor commands for ASR 1000', url: 'https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/iproute_bgp/configuration/xe-16-9/irg-xe-16-9-book/configuring-a-basic-bgp-network.html'},
  ],
});
