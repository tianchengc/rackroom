import { check, control, diagnostic, lab, link, option as o, node, patchCable, upIf } from './define.js';

const dataCenter = 'Data center';
const keepaliveReady = state => state.keepaliveLead === 'management' && state.keepaliveVrf === 'management';
const peerLinkUp = state => state.peerLink !== 'both';
const secondarySuspended = state => !peerLinkUp(state) && keepaliveReady(state);

function observedPeerLinkFailure(history, failure) {
  const lastChange = history.findLastIndex(event => ['keepaliveLead', 'keepaliveVrf'].includes(event.controlId));
  return history.slice(lastChange + 1).some(event =>
    event.diagnosticId === 'vpc-health' && event.state.peerLink === failure && keepaliveReady(event.state));
}

const peerLinkDrill = lab({
  id: 'vpc-peer-link-drill',
  area: dataCenter,
  title: 'Verify safe vPC peer-link failure',
  summary: 'Restore the dedicated keepalive path and observe how the two peers react to different peer-link faults.',
  level: 'Professional',
  kind: 'Change',
  minutes: 14,
  ticket: 'The Nexus pair is carrying a dual-attached host, but LEAF-B stopped receiving peer keepalives after a rack change. Restore the keepalive path, rehearse losing one and then both peer-link members, and return the pair to normal operation.',
  constraints: [
    'This vPC domain is already formed. LEAF-A stays alive and remains primary throughout the rehearsal.',
    'Use the independent operations switch and its management VRF for the keepalive. The peer-link carries vPC synchronization and data.',
    'Observe both fault states on LEAF-B before restoring the peer-link. The host must retain a forwarding leg.',
  ],
  nodes: [
    node('a', 'LEAF-A', 'Primary vPC peer', 'nexus9300'),
    node('b', 'LEAF-B', 'Secondary vPC peer', 'nexus9300'),
    node('ops', 'OPS-SW', 'Independent management switch'),
    node('bench', 'PATCH-FRAME', 'Staging jack'),
    node('host', 'DC-HOST', 'Server with a two-member LACP bundle', 'ucs-c220'),
  ],
  links: [
    link('a', 'b', 'Peer-link member Ethernet1/49', upIf(state => state.peerLink === 'normal')),
    link('a', 'b', 'Peer-link member Ethernet1/50', upIf(peerLinkUp)),
    link('a', 'ops', 'Primary peer management connection'),
    { ...link('b', 'bench', 'Secondary management lead at staging jack', () => 'down'),
      connected: state => state.keepaliveLead === 'staging' },
    { ...link('b', 'ops', 'Secondary peer keepalive path', upIf(keepaliveReady)),
      connected: state => state.keepaliveLead === 'management' },
    link('host', 'a', 'Host bundle via primary'),
    link('host', 'b', 'Host bundle via secondary', state => peerLinkUp(state) ? 'up' : secondarySuspended(state) ? 'down' : 'degraded'),
  ],
  controls: [
    patchCable('keepaliveLead', 'b', 'LEAF-B management copper lead', 'staging', 'copper',
      o('staging', 'PATCH-FRAME staging jack'), o('management', 'OPS-SW management port')),
    control('keepaliveVrf', 'b', 'VRF for peer-keepalive reachability', 'default',
      o('default', 'Default VRF'), o('management', 'Management VRF')),
    control('peerLink', 'a', 'Peer-link fault rehearsal', 'normal',
      o('normal', 'Both members available'), o('one', 'Simulate losing Ethernet1/49'), o('both', 'Simulate losing both members')),
  ],
  diagnostics: [
    diagnostic('vpc-health', 'b', 'Read vPC roles, keepalive and host members', state => {
      const keepalive = keepaliveReady(state) ? 'peer alive on management VRF' : 'peer keepalive unavailable';
      if (peerLinkUp(state)) {
        const members = state.peerLink === 'normal' ? '2' : '1';
        return 'LEAF-B is secondary. Peer-link is up with ' + members +
          ' active member(s). Host vPC forwards on both peers. Keepalive status: ' + keepalive + '.';
      }
      if (secondarySuspended(state)) return 'Peer-link is down. LEAF-A still answers the independent keepalive. LEAF-B suspends its vPC member and the host keeps forwarding through LEAF-A.';
      return 'Both peer-link members are down and the keepalive is unavailable. Both leaves are still running. The domain is exposed to dual-active forwarding.';
    }),
    diagnostic('server-links', 'host', 'Read the server bundle during the rehearsal', state =>
      secondarySuspended(state) ? 'LEAF-B leg suspended. The LEAF-A leg still carries traffic.'
        : peerLinkUp(state) ? 'Both links forward in one host bundle.'
        : 'The physical links are present, but both peers may claim the primary role. Forwarding is unsafe.'),
  ],
  checks: [
    check('independent-keepalive', 'Confirm the independent keepalive and healthy final state',
      state => keepaliveReady(state) && state.peerLink === 'normal',
      'Both peer-link members are available again. The keepalive remains on the separate management path.',
      'Verify the management patch and VRF, then restore both peer-link members.'),
    check('one-member', 'Record both host legs forwarding with one peer-link member down',
      (_state, history) => observedPeerLinkFailure(history, 'one'),
      'The surviving peer-link member retained vPC adjacency and both host links kept forwarding.',
      'After restoring the keepalive, simulate one member failing and read vPC health on LEAF-B.'),
    check('secondary-suspension', 'Record safe suspension after the entire peer-link fails',
      (_state, history) => observedPeerLinkFailure(history, 'both'),
      'With the primary still visible over keepalive, the secondary suspended its host leg and traffic stayed on the primary.',
      'Simulate loss of both peer-link members. Read vPC health on LEAF-B with the independent keepalive available.'),
  ],
  resources: [
    { label: 'Cisco Nexus 9000 vPC peer-link and keepalive behavior', url: 'https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus9000/104x/configuration/interfaces/cisco-nexus-9000-series-nx-os-interfaces-configuration-guide-release-104x/m_configuring_vpcs_9x.html' },
  ],
});

const servicePrefix = '10.72.40.0/24';
const maintenancePrefix = '10.72.99.0/24';
const serviceImported = state => state.evpnExport === 'enabled' && state.redistribution !== 'none';
const maintenanceImported = state => state.evpnExport === 'enabled' && state.redistribution === 'all';

const typeFiveExport = lab({
  id: 'evpn-type5-export',
  area: dataCenter,
  title: 'Publish a routed service prefix through EVPN',
  summary: 'Trace a static route from the border VRF into BGP and confirm that only the approved prefix reaches the compute leaf.',
  level: 'Professional',
  kind: 'Change',
  minutes: 11,
  ticket: 'VM-APPS can reach other workloads in the VXLAN fabric, but it cannot reach the external app at 10.72.40.25. Publish only the service subnet as an EVPN Type 5 prefix in the APPS VRF.',
  constraints: [
    'The routed service handoff, return path, Layer 3 VNI and APPS import target are already working.',
    'The border leaf also has a static route to the maintenance subnet. Keep it local to the border.',
    'Validate the installed route on the compute leaf before checking application reachability.',
  ],
  nodes: [
    node('vm', 'VM-APPS', 'Tenant workload probe'),
    node('compute', 'COMPUTE-LEAF', 'APPS ingress VTEP', 'nexus9300'),
    node('spine', 'SPINE-RR', 'EVPN route reflector and IP underlay', 'nexus9300'),
    node('border', 'BORDER-LEAF', 'APPS border VTEP', 'nexus9300'),
    node('apps', 'EXT-SERVICES', 'Routed external app and maintenance networks'),
  ],
  links: [
    link('vm', 'compute', 'APPS tenant VLAN'),
    link('compute', 'spine', 'Healthy underlay and EVPN peering'),
    link('spine', 'border', 'Healthy underlay and EVPN peering'),
    link('border', 'apps', 'Routed service handoff'),
  ],
  controls: [
    control('redistribution', 'border', 'APPS static route redistribution policy', 'none',
      o('none', 'No static routes redistributed'),
      o('approved', 'Permit ' + servicePrefix + ' only'),
      o('all', 'Permit every APPS static route')),
    control('evpnExport', 'border', 'APPS IPv4 unicast EVPN advertisement', 'disabled',
      o('disabled', 'IPv4 routes stay in the local BGP address family'),
      o('enabled', 'Advertise IPv4 routes into L2VPN EVPN')),
  ],
  diagnostics: [
    diagnostic('border-rib', 'border', 'Compare the APPS routing table with the local BGP table', state => {
      const prefixes = state.redistribution === 'none' ? 'no redistributed static prefixes'
        : state.redistribution === 'approved' ? servicePrefix : servicePrefix + ', ' + maintenancePrefix;
      return 'APPS has two static routes: ' + servicePrefix + ' and ' + maintenancePrefix +
        '. Local BGP IPv4 contains ' + prefixes + '. IPv4 export into EVPN is ' + state.evpnExport + '.';
    }),
    diagnostic('compute-rib', 'compute', 'Read imported EVPN IP prefixes and next hops', state => {
      if (!serviceImported(state)) return 'Existing Type 2 workload MAC/IP routes are present. There is no imported Type 5 route to the external app.';
      const service = 'APPS received Type 5 ' + servicePrefix + ' via the BORDER-LEAF VTEP.';
      return maintenanceImported(state) ? service + ' It also received the unapproved ' + maintenancePrefix + '.'
        : service + ' The maintenance subnet is absent from the compute leaf.';
    }),
  ],
  checks: [
    check('service-reachability', 'Reach the external application from VM-APPS', serviceImported,
      'The application and its established return path are reachable through the border leaf.',
      'Confirm that the service static route enters BGP and is advertised into EVPN.'),
    check('export-scope', 'Publish only the approved service prefix',
      state => serviceImported(state) && !maintenanceImported(state),
      'The APPS advertisement includes the approved service subnet and omits the maintenance subnet.',
      'Apply an exact prefix filter to static route redistribution before exporting into EVPN.'),
    check('remote-evidence', 'Record the Type 5 route on the compute leaf',
      (state, history) => serviceImported(state) && history.slice(history.findLastIndex(event => event.controlId) + 1)
        .some(event => event.diagnosticId === 'compute-rib'),
      'The remote lookup shows a Type 5 route to the service through the border VTEP.',
      'After changing the export, inspect the imported IP prefixes on COMPUTE-LEAF.'),
  ],
  resources: [
    { label: 'Cisco NX-OS redistribution and EVPN Type 5 service routing', url: 'https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus9000/103x/configuration/vxlan/cisco-nexus-9000-series-nx-os-vxlan-configuration-guide-release-103x/m-configuring-l4-l7-network-services-integration.html' },
  ],
});

const workloadOnline = state => state.ocpState === 'online';
const dedicatedImc = state => state.imcMode === 'dedicated' &&
  state.imcLead === 'imc' && state.opsVlan === '260';
const imcOnline = state => state.imcMode === 'shared' ? workloadOnline(state) : dedicatedImc(state);

const imcDedicated = lab({
  id: 'ucs-imc-dedicated',
  area: dataCenter,
  title: 'Keep UCS management reachable during an adapter outage',
  summary: 'Move Cisco IMC off the shared host adapter and verify that it survives a separate interruption to the workload uplink.',
  level: 'Professional',
  kind: 'Change',
  minutes: 13,
  ticket: 'Prepare a UCS C220 M7 for an approved OCP adapter maintenance window. Cisco IMC is currently reachable through the shared OCP connection. Move management to the dedicated rear port, then rehearse a host-link outage and restore both services.',
  constraints: [
    'The existing IMC address remains in the operations subnet. The dedicated interface sends untagged traffic and its switch port must be an access port in VLAN 260.',
    'The workload uplink serves the hypervisor and application network. Keep the local console available when changing the IMC NIC mode.',
    'Record the operations probe while the host connection is isolated, then bring the normal host link back up.',
  ],
  nodes: [
    node('ucs', 'UCS-RACK7', 'C220 M7 rack server with dedicated IMC and OCP data ports', 'ucs-c220'),
    node('ops', 'OPS-SW', 'Out-of-band access switch and operations probe'),
    node('leaf', 'LEAF-A', 'Host application leaf', 'nexus9300'),
    node('vm', 'APP-CHECK', 'Application reachability probe'),
  ],
  links: [
    { ...link('ops', 'ucs', 'Dedicated management copper path', upIf(dedicatedImc)),
      connected: state => state.imcLead === 'imc' },
    { ...link('ops', 'ucs', 'Management lead on an unused OCP port', () => 'down'),
      connected: state => state.imcLead === 'ocp' },
    link('ops', 'leaf', 'Routed path to legacy shared IMC VLAN'),
    link('ucs', 'leaf', 'Shared OCP adapter uplink', upIf(workloadOnline)),
    link('leaf', 'vm', 'Workload network'),
  ],
  controls: [
    patchCable('imcLead', 'ucs', 'Operations switch server copper lead', 'ocp', 'copper',
      o('ocp', 'Unused OCP Ethernet port'), o('imc', 'Dedicated IMC management RJ-45')),
    control('imcMode', 'ucs', 'Cisco IMC network settings', 'shared',
      o('shared', 'Shared OCP'), o('dedicated', 'Dedicated')),
    control('opsVlan', 'ops', 'Operations switch port access VLAN', '1',
      o('1', 'Default VLAN 1'), o('260', 'Operations VLAN 260')),
    control('ocpState', 'leaf', 'Host uplink maintenance rehearsal', 'online',
      o('online', 'OCP workload link online'), o('isolated', 'Simulate OCP workload link loss')),
  ],
  diagnostics: [
    diagnostic('management-mode', 'ucs', 'Trace the server management interface', state => {
      if (state.imcMode === 'shared') return 'The IMC network settings show Shared OCP. IMC still follows the active host adapter.';
      return 'The IMC network settings show Dedicated. The management lead is on ' +
        (state.imcLead === 'imc' ? 'the dedicated RJ-45.' : state.imcLead === 'ocp' ? 'the unused OCP port.' : 'neither port.');
    }),
    diagnostic('ops-probe', 'ops', 'Probe Cisco IMC and the application separately', state =>
      'Cisco IMC: ' + (imcOnline(state) ? 'reachable via ' + (dedicatedImc(state) ? 'the dedicated management port' : 'the shared OCP uplink') : 'unreachable') +
      '. Application: ' + (workloadOnline(state) ? 'reachable' : 'unreachable during OCP isolation') + '.'),
  ],
  checks: [
    check('management-path', 'Verify the independent IMC configuration', dedicatedImc,
      'Dedicated mode uses the correct rear port and the operations access VLAN.',
      'Check the IMC NIC mode, physical patch and operations switch access VLAN.'),
    check('outage-probe', 'Prove IMC access survived isolation of the host uplink',
      (_state, history) => {
        const lastChange = history.findLastIndex(event => ['imcLead', 'imcMode', 'opsVlan'].includes(event.controlId));
        return history.slice(lastChange + 1).some(event =>
          event.diagnosticId === 'ops-probe' && event.state.ocpState === 'isolated' && dedicatedImc(event.state));
      },
      'The recorded probe shows that Cisco IMC stayed reachable while the application network was isolated.',
      'With dedicated management working, isolate the host link and run the probe on OPS-SW.'),
    check('normal-service', 'Confirm the application and Cisco IMC are reachable after restoring the uplink',
      state => workloadOnline(state) && imcOnline(state),
      'The restored host adapter carries application traffic and operations can still reach Cisco IMC.',
      'Restore the host uplink after the rehearsal and verify management connectivity.'),
  ],
  resources: [
    { label: 'Cisco UCS IMC dedicated and shared networking modes', url: 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/sw/gui/config/guide/4_3/b_cisco_ucs_c-series_gui_configuration_guide_43_new_final/m-configuring-network-related-settings.html' },
    { label: 'Cisco UCS C220 M7 OCP and VIC replacement considerations', url: 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/C220M7/install/b-c220-m7-installation-guide/m-servicing.html' },
  ],
});

export const fabricLabs = [peerLinkDrill, typeFiveExport, imcDedicated];
