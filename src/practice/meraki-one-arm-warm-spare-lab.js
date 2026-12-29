import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const vip = '192.0.2.4';
const teleworkerNet = '198.51.100.0/27';
const primaryAvailable = state => state.primary === 'online';
const spareReady = state => state.spareLead === 'internet1';
const activeHub = state => primaryAvailable(state) ? 'HUB-A' : (spareReady(state) ? 'HUB-B' : null);
const serviceProbes = ['app-probe', 'return-path', 'reference-probe'];
const serviceReadings = ['ha-status', 'spoke-vpn', ...serviceProbes];

function hasReadings(history, ids) {
  return ids.every(id => history.some(event => event.diagnosticId === id));
}

export const merakiOneArmWarmSpareLab = lab({
  id: 'meraki-one-arm-warm-spare', area: 'Meraki teleworker and hub operations', level: 'Professional', kind: 'Incident', minutes: 13,
  title: 'Restore a one-armed MX450 VPN warm spare',
  summary: 'Correct one spare uplink, verify the virtual IP and VPN return path, then prove a teleworker can reach the data-center app on either active concentrator.',
  ticket: 'After rack recabling, the data-center MX450 pair shows a missing warm spare. The existing Z4 teleworker still reaches the case portal through HUB-A. Restore HUB-B’s approved uplink and rehearse a primary appliance outage before closing the ticket.',
  constraints: [
    'Both MX450s are already in Passthrough or VPN Concentrator mode, with HUB-B assigned as the spare. In this one-armed design each uses a single Internet 1 connection to the same upstream switch and VLAN 240.',
    'HUB-A and HUB-B use 192.0.2.2/29 and 192.0.2.3/29 for management, with shared VPN virtual IP (VIP) ' + vip + '. The existing data-center core route for ' + teleworkerNet + ' already points to the VIP. Preserve the addressing, route, perimeter gateway, and original switch endpoints.',
    'Move only the labeled HUB-B 10G SFP+ twinax cable at the appliance end. The primary outage and restoration controls represent settled results after the pair and Auto VPN reconverge.',
  ],
  nodes: [
    node('dashboard', 'MERAKI DASHBOARD', 'Existing warm-spare configuration and appliance status', 'dashboard'),
    node('primary', 'HUB-A · MX450 PRIMARY', 'One-armed Auto VPN concentrator and original active appliance', 'mx450'),
    node('spare', 'HUB-B · MX450 SPARE', 'Matching concentrator with one labeled upstream cable', 'mx450'),
    node('upstream', 'HUB TRANSIT SWITCH', 'Shared VLAN 240 broadcast domain and fixed upstream gateway path', 'ms225-48lp'),
    node('spoke', 'TELEWORKER · Z4', 'Existing split-tunnel Auto VPN spoke and portal test client', 'z4'),
    node('core', 'DATA-CENTER CORE', 'Gateway for the portal and the route back to the teleworker'),
    node('app', 'CASE PORTAL', 'Private HTTPS service in the data center'),
    node('reference', 'PRODUCTION CONTROL', 'On-site employee using the portal via independent campus access'),
  ],
  links: [
    link('dashboard', 'upstream', 'Existing path to Meraki cloud management'),
    link('primary', 'upstream', 'HUB-A Internet 1 · VLAN 240', upIf(primaryAvailable)),
    {...link('spare', 'upstream', 'HUB-B Internet 1 · VLAN 240'), connected: spareReady},
    {...link('spare', 'upstream', 'HUB-B LAN 19 · physical cable, no VPN uplink', () => 'down'),
      connected: state => state.spareLead === 'lan19'},
    link('spoke', 'upstream', 'Auto VPN through the existing perimeter gateway to the shared VIP', upIf(state => Boolean(activeHub(state)))),
    link('upstream', 'core', 'Existing routed transit toward the portal and back to the VIP'),
    link('core', 'app', 'Private application subnet'),
    link('reference', 'core', 'Existing campus access outside the MX pair'),
  ],
  controls: [
    {...patchCable('spareLead', 'spare', 'HUB-B uplink · MA-CBL-TA-1M', 'lan19', 'dac',
      option('lan19', 'HUB-B · LAN 19 SFP+'), option('internet1', 'HUB-B · Internet 1 SFP+')),
    blockReason: state => !primaryAvailable(state) ? 'Restore the primary before moving the spare’s uplink.' : undefined},
    {...control('primary', 'primary', 'Simulated primary outage', 'online',
      option('online', 'Restore primary HUB-A'), option('offline', 'Simulate loss of HUB-A')),
    blockReason: (state, value) => value === 'offline' && !spareReady(state)
      ? 'Re-establish the spare’s Internet 1 connection to the shared transit before rehearsing an outage.' : undefined},
  ],
  diagnostics: [
    diagnostic('ha-status', 'dashboard', 'Security & SD-WAN > Monitor > Appliance status · read warm-spare state', state => {
      if (!spareReady(state)) return 'Warm spare is enabled. HUB-A is active. HUB-B has no working Internet 1 uplink and is unavailable. Use virtual uplink IPs is configured for ' + vip + '.';
      if (!primaryAvailable(state)) return 'HUB-A is offline in the rehearsal. HUB-B has taken the active role and owns the shared VPN VIP ' + vip + '.';
      return 'HUB-A is active and owns the shared VPN VIP ' + vip + '. HUB-B is online and passive with a working Internet 1 uplink on VLAN 240.';
    }),
    diagnostic('patch-trace', 'spare', 'Trace the spare uplink and compare the MX450 port labels', state => {
      const position = {lan19: 'is seated in LAN 19', internet1: 'is seated in Internet 1'};
      return 'The MA-CBL-TA-1M switch end is seated in its assigned VLAN 240 SFP+ port, on the same switch and subnet as HUB-A. The HUB-B end ' + (position[state.spareLead] ?? 'is unplugged') + '. The approved MX connection uses Internet 1 for both directions.';
    }),
    diagnostic('spoke-vpn', 'spoke', 'Read VPN status from the Z4 network', state => activeHub(state)
      ? 'The data-center Auto VPN peer is reachable from the Z4 over its existing tunnel. The data-center endpoint still represents the same HA pair. The branch’s ordinary Internet traffic uses its local uplink.'
      : 'The Z4 can reach the Internet directly. Its data-center Auto VPN peer is unreachable.'),
    diagnostic('app-probe', 'spoke', 'Open a fresh case-portal HTTPS session through the Z4', (state, history) => {
      const attempt = history.filter(event => event.diagnosticId === 'app-probe').length + 1;
      return 'Session ' + attempt + ': ' + (activeHub(state)
        ? 'The private portal replies through the Z4’s Auto VPN path.'
        : 'The private portal request times out because the data-center concentrator is unavailable.');
    }),
    diagnostic('return-path', 'core', 'Look up the core route and trace a fresh reply at the transit switch', state => {
      const route = 'The installed route for ' + teleworkerNet + ' still points to the VPN VIP ' + vip + '.';
      const hub = activeHub(state);
      return route + (hub
        ? ' The transit switch capture shows a fresh portal reply going to ' + hub + ' Internet 1. The Z4 receives the reply over Auto VPN.'
        : ' The VIP has no active owner on this segment and cannot forward the return traffic.');
    }),
    diagnostic('reference-probe', 'reference', 'Open a new portal session from independent campus access', () =>
      'An on-site employee gets a fresh HTTPS reply from the same portal over the regular campus and core path, outside the one-armed VPN pair.'),
  ],
  checks: [
    check('baseline', 'Isolate the missing standby without affecting the live service', (_state, history) => {
      const firstPatch = history.findIndex(event => event.controlId === 'spareLead');
      const baseline = firstPatch === -1 ? history : history.slice(0, firstPatch);
      return hasReadings(baseline, ['ha-status', 'patch-trace', ...serviceProbes]);
    }, 'Dashboard and the cable trace show the spare’s wrong connection while the Z4 application, core return path, and campus control are healthy.',
    'Before moving the cable, inspect warm-spare status and the physical trace, then check the portal, its return path, and the campus reference.'),
    check('spare-ready', 'Verify the corrected single uplink and the restored standby role', (state, history) =>
      spareReady(state) && primaryAvailable(state) &&
      hasReadings(history.slice(history.findLastIndex(event => event.controlId) + 1), ['ha-status', 'patch-trace']),
    'The spare is online and passive after returning HUB-A to service. The cable trace confirms its one Internet 1 link on the approved subnet.',
    'Seat the spare uplink in Internet 1. With HUB-A online, refresh Dashboard status and the cable trace after the last change.'),
    check('failover-proof', 'Verify fresh VPN and return traffic during failover and after recovery', (state, history) => {
      const lastPatch = history.findLastIndex(event => event.controlId === 'spareLead');
      const events = history.slice(lastPatch + 1);
      const outage = events.findLastIndex(event => event.controlId === 'primary' && event.value === 'offline');
      const recovery = events.findLastIndex(event => event.controlId === 'primary' && event.value === 'online');
      return spareReady(state) && primaryAvailable(state) && outage >= 0 && recovery > outage &&
        hasReadings(events.slice(0, outage), serviceReadings) &&
        hasReadings(events.slice(outage + 1, recovery), serviceReadings) &&
        hasReadings(events.slice(recovery + 1), serviceReadings);
    }, 'Fresh checks show the Z4 portal and upstream return use HUB-B during the outage and HUB-A after recovery. The same VIP and campus control work throughout.',
    'After repair, read HA and Z4 VPN status and run the portal, return-path and campus checks. Repeat during the simulated outage and again after restoring the primary.'),
  ],
  resources: [
    {label: 'Cisco Meraki one-armed VPN concentrator, upstream return routing, and warm-spare deployment', url: 'https://documentation.meraki.com/SASE_and_SD-WAN/MX/Design_and_Configure/Deployment_Guides/VPN_Concentrator_Deployment_Guide'},
    {label: 'Cisco Meraki warm spare, virtual IP, and primary recovery', url: 'https://documentation.meraki.com/SASE_and_SD-WAN/MX/Design_and_Configure/Deployment_Guides/MX_Warm_Spare_-_High_Availability_Pair'},
    {label: 'Cisco Meraki MX450 WAN and LAN interfaces', url: 'https://documentation.meraki.com/SASE_and_SD-WAN/MX/Product_Information/Overviews_and_Datasheets/MX450_Datasheet'},
    {label: 'Cisco Meraki 10G SFP+ twinax compatibility', url: 'https://documentation.meraki.com/Platform_Management/Product_Information/Overviews_and_Datasheets/Small-Form_Factor_Pluggable_(SFP)_and_Stacking_Accessories'},
    {label: 'Cisco Meraki Auto VPN monitoring from the spoke', url: 'https://documentation.meraki.com/SASE_and_SD-WAN/MX/Operate_and_Maintain/Monitoring_and_Reporting/SD-WAN_Monitoring'},
    {label: 'Cisco Meraki Z4 teleworker gateway and Auto VPN', url: 'https://documentation.meraki.com/SASE_and_SD-WAN/Z-Series_Teleworker_Gateways/Product_Information/Z4_Datasheet'},
  ],
});
