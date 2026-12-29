import { check, control, diagnostic, lab, link, node, option as o, patchCable, upIf } from './define.js';

const ringReady = state => state.manager === 'manager-plant' && state.client === 'client-plant';
const returnPatched = state => state.returnLead === 'ring';
const cellReachable = state => returnPatched(state)
  ? ringReady(state)
  : state.span === 'normal';

function commissionedWhileOpen(history) {
  const close = history.findLastIndex(event => event.controlId === 'returnLead' && event.value === 'ring');
  const lastRoleChange = history.findLastIndex(event => ['manager', 'client'].includes(event.controlId));
  return close > lastRoleChange;
}

const mrpRing = lab({
  id: 'industrial-mrp-ring',
  area: 'Industrial networks',
  title: 'Commission an industrial MRP ring',
  summary: 'Stage Media Redundancy Protocol with the ring open, patch the return fiber, then prove that a single cut keeps a machine cell online.',
  level: 'Professional',
  kind: 'Change',
  minutes: 13,
  ticket: 'A replacement IE switch joins an isolated training cell. Commission its three-switch Media Redundancy Protocol ring so that the cell monitor can still reach the I/O endpoint after a simulated single fiber cut.',
  constraints: [
    'Keep the return fiber open while setting RING-A as the only manager candidate and RING-C as a client in domain PLANT-1. RING-B is already a PLANT-1 client.',
    'The switches use MRP CLI mode. The assigned ring ports share a ring VLAN, and the patch frame parking position leaves the return fiber open.',
    'Observe the manager during a cut between RING-B and RING-C, then restore the span for handback.',
  ],
  nodes: [
    node('a', 'RING-A', 'Catalyst IE3400 ring manager', 'ie3400'),
    node('b', 'RING-B', 'Preconfigured Catalyst IE3300 ring client', 'ie3300'),
    node('c', 'RING-C', 'Replacement Catalyst IE3300 ring client', 'ie3300'),
    node('frame', 'PATCH-FRAME', 'Return fiber parking adapter'),
    node('monitor', 'CELL-MONITOR', 'Training cell service probe'),
    node('io', 'REMOTE-I/O', 'Simulated machine-cell endpoint'),
  ],
  links: [
    link('monitor', 'a', 'Monitor access link'),
    link('a', 'b', 'First ring fiber'),
    link('b', 'c', 'Rehearsal cut span', upIf(state => state.span === 'normal')),
    { ...link('c', 'frame', 'Return fiber parked', () => 'down'), connected: state => state.returnLead === 'parked' },
    { ...link('c', 'a', 'MRP return data path',
      state => !ringReady(state) ? 'degraded' : state.span === 'cut' ? 'up' : 'down'),
      connected: returnPatched },
    link('c', 'io', 'I/O access link'),
  ],
  controls: [
    control('manager', 'a', 'RING-A redundancy role', 'none',
      o('none', 'MRP disabled'), o('client-plant', 'Client in PLANT-1'), o('manager-plant', 'Automanager in PLANT-1')),
    control('client', 'c', 'RING-C redundancy role', 'none',
      o('none', 'MRP disabled'), o('client-wrong', 'Client in PLANT-2'), o('client-plant', 'Client in PLANT-1')),
    patchCable('returnLead', 'c', 'RING-C return fiber', 'parked', 'fiber',
      o('parked', 'PATCH-FRAME parking adapter'), o('ring', 'RING-A return port')),
    control('span', 'b', 'Training cut between RING-B and RING-C', 'normal',
      o('normal', 'Span available'), o('cut', 'Simulate a single fiber cut')),
  ],
  diagnostics: [
    diagnostic('mrp-state', 'a', 'Read manager state and the I/O probe',
      state => {
        if (!returnPatched(state)) return ringReady(state)
          ? 'PLANT-1 roles match. The ring is physically open at the parked return fiber. The series path is available while the working span is intact.'
          : 'The return fiber is open. Confirm the manager and replacement client belong to PLANT-1 before patching it.';
        if (!ringReady(state)) return 'The return fiber is patched, but the MRP roles or domain do not match. The closed topology is not protected from a loop.';
        if (state.span === 'normal') return 'Ring closed. The manager blocks data on its return port while maintaining carrier. The I/O probe gets replies through RING-B.';
        return 'Ring open at the failed span. Both manager ring ports forward, and the I/O probe gets replies over the return fiber.';
      }),
    diagnostic('client-state', 'c', 'Read replacement client assignment',
      state => ({
        none: 'MRP is disabled on RING-C.',
        'client-wrong': 'RING-C is a client in PLANT-2. Its neighboring ring belongs to PLANT-1.',
        'client-plant': 'RING-C is a client in PLANT-1. The two assigned ports serve the same ring VLAN.',
      })[state.client]),
  ],
  checks: [
    check('open-ring-staging', 'Verify the roles were staged before closing the ring',
      (state, history) => ringReady(state) && returnPatched(state) && commissionedWhileOpen(history),
      'RING-A and RING-C were assigned to PLANT-1 before the return fiber was patched.',
      'Open the return fiber, set the matching ring roles, then patch the return port.'),
    check('single-cut-proof', 'Show the manager forwarding and I/O reachable during the cut',
      (_state, history) => {
        const lastChange = history.findLastIndex(event => ['manager', 'client', 'returnLead'].includes(event.controlId));
        return history.slice(lastChange + 1).some(event => event.diagnosticId === 'mrp-state' &&
          returnPatched(event.state) && event.state.span === 'cut' && cellReachable(event.state));
      },
      'The failed span opened the ring and the manager forwarded through the intact return fiber.',
      'With PLANT-1 ready and the return fiber patched, simulate a single cut and read the manager and I/O probe.'),
    check('normal-handback', 'Restore the closed ring and its loop-free forwarding path',
      state => returnPatched(state) && ringReady(state) && state.span === 'normal',
      'The ring is closed again. MRP blocks the return data path and the I/O endpoint stays reachable.',
      'Restore the rehearsed span and leave the manager and clients in PLANT-1.'),
  ],
  resources: [
    { label: 'Cisco Industrial Ethernet MRP roles, ring states, and commissioning', url: 'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie3X00/software/17_4/b_redundancy_17-4_iot_switch_cg/m_mrp_iosxe_iotswitch_17_4.html' },
  ],
});

const handoffsReady = state => state.westRewrite === 'symmetric' && state.eastRewrite === 'symmetric';
const serviceScoped = state => state.otherCustomer === 'isolated';

const evcHandoff = lab({
  id: 'provider-evc-handoff',
  area: 'Service provider',
  title: 'Deliver an Ethernet service across two handoff VLANs',
  summary: 'Normalize the local customer tags at the provider router and validate bidirectional forwarding and customer isolation.',
  level: 'Professional',
  kind: 'Change',
  minutes: 11,
  ticket: 'A single NCS 540 bridges an Ethernet service between two customer handoffs. CE-WEST uses VLAN 110 and CE-EAST uses VLAN 230. Restore their Layer 2 service without adding unrelated VLAN 120 to the service.',
  constraints: [
    'Both intended attachment circuits already match exact single-tagged traffic and belong to bridge domain BLUE. The customer manages the local VLAN numbers.',
    'The service is a local Layer 2 bridge on the provider edge. Keep the handoff IP-free and leave the existing routed management plane alone.',
    'Each direction must exit with its destination-side VLAN. The VLAN 120 circuit already normalizes its tag for bridge domain GREEN. Keep that circuit separate.',
  ],
  nodes: [
    node('west', 'CE-WEST', 'Customer Ethernet handoff on VLAN 110'),
    node('pe', 'PE-METRO', 'NCS 540 local Layer 2 service', 'ncs540'),
    node('east', 'CE-EAST', 'Customer Ethernet handoff on VLAN 230'),
    node('other', 'CE-OTHER', 'Separate customer on VLAN 120'),
  ],
  links: [
    link('west', 'pe', 'West attachment circuit, VLAN 110', state => state.westRewrite === 'symmetric' ? 'up' : 'degraded'),
    link('pe', 'east', 'East attachment circuit, VLAN 230', state => state.eastRewrite === 'symmetric' ? 'up' : 'degraded'),
    link('other', 'pe', 'Separate customer circuit, VLAN 120', state => serviceScoped(state) ? 'up' : 'degraded'),
  ],
  controls: [
    control('westRewrite', 'pe', 'VLAN 110 attachment circuit rewrite', 'none',
      o('none', 'Keep the ingress tag'), o('symmetric', 'Pop one ingress tag, symmetric')),
    control('eastRewrite', 'pe', 'VLAN 230 attachment circuit rewrite', 'none',
      o('none', 'Keep the ingress tag'), o('symmetric', 'Pop one ingress tag, symmetric')),
    control('otherCustomer', 'pe', 'VLAN 120 attachment membership', 'isolated',
      o('isolated', 'Bridge domain GREEN only'), o('shared', 'Move VLAN 120 into bridge domain BLUE')),
  ],
  diagnostics: [
    diagnostic('east-capture', 'east', 'Capture the tagged frame sent from CE-WEST',
      state => handoffsReady(state)
        ? 'The CE-WEST probe enters PE-METRO on VLAN 110. BLUE carries the normalized frame and the CE-EAST handoff receives VLAN 230.'
        : 'The tagged handoff probe fails. Check that each attachment pops its local ingress tag and applies the inverse rewrite on egress.'),
    diagnostic('west-capture', 'west', 'Capture the tagged frame sent from CE-EAST',
      state => handoffsReady(state)
        ? 'The CE-EAST probe enters PE-METRO on VLAN 230. The CE-WEST handoff receives VLAN 110.'
        : 'CE-WEST does not receive a valid VLAN 110 probe. Compare the ingress and egress rewrite on the two attachment circuits.'),
    diagnostic('domain-members', 'pe', 'Read bridge-domain membership',
      state => 'BLUE includes VLANs 110 and 230. VLAN 120 is ' + (serviceScoped(state) ? 'assigned to GREEN.' : 'also in BLUE, exposing the unrelated customer to broadcast and unknown traffic.')),
  ],
  checks: [
    check('east-tag', 'Observe VLAN 230 at the east handoff',
      (state, history) => handoffsReady(state) && captureAfterRewrite(history, 'east-capture'),
      'The east capture proves the west probe is delivered with the east handoff tag.',
      'Apply both symmetric rewrites and capture the handoff on CE-EAST.'),
    check('west-tag', 'Observe VLAN 110 at the west handoff',
      (state, history) => handoffsReady(state) && captureAfterRewrite(history, 'west-capture'),
      'The west capture proves delivery in the reverse direction with the west handoff tag.',
      'Apply both symmetric rewrites and capture the handoff on CE-WEST.'),
    check('customer-isolation', 'Keep the unrelated attachment out of bridge domain BLUE', serviceScoped,
      'VLAN 120 remains in GREEN. BLUE forwards only between the intended attachments.',
      'Leave VLAN 120 in its own bridge domain even if the two intended handoffs already communicate.'),
  ],
  resources: [
    { label: 'Cisco NCS 540 Ethernet flow point classification and symmetric VLAN rewrite', url: 'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5xx/l2vpn/25xx/b-l2vpn-cg-25xx-ncs540/config-virtual-lans-for-layer2-vpns.html' },
  ],
});

function captureAfterRewrite(history, probe) {
  const lastRewrite = history.findLastIndex(event => ['westRewrite', 'eastRewrite'].includes(event.controlId));
  return history.slice(lastRewrite + 1).some(event => event.diagnosticId === probe && handoffsReady(event.state));
}

const frequencyLocked = state => state.frequency === 'synce';
const phaseLocked = state => frequencyLocked(state) && state.profile === 'full-24' && state.portRoles === 'boundary';

const ptpPhase = lab({
  id: 'provider-ptp-phase',
  area: 'Service provider',
  title: 'Restore phase lock on a telecom boundary clock',
  summary: 'Distinguish a healthy SyncE frequency reference from failed PTP phase synchronization and restore timing to the downstream radio.',
  level: 'Professional',
  kind: 'Incident',
  minutes: 12,
  ticket: 'The Ethernet links and payload traffic are up, but a radio controller reports loss of phase synchronization after an edge router replacement. Preserve the qualified SyncE reference and restore the NCS 540 boundary clock between the timing grandmaster and radio.',
  constraints: [
    'This full-timing-support segment uses the G.8275.1 telecom profile, PTP domain 24, and Layer 2 multicast.',
    'The upstream reference supplies both qualified SyncE frequency and PTP time. The boundary clock must receive timing on the upstream port and serve it downstream.',
    'Read frequency and PTP separately during the original fault, then take a fresh downstream timing reading after the repair.',
  ],
  nodes: [
    node('gm', 'TIMING-GM', 'Grandmaster and qualified SyncE reference'),
    node('edge', 'ACCESS-PE', 'NCS 540 telecom boundary clock', 'ncs540'),
    node('radio', 'RADIO-CTRL', 'Downstream PTP client clock'),
    node('noc', 'NOC', 'Payload and timing acceptance probe'),
  ],
  links: [
    link('gm', 'edge', 'Upstream timing and transport link', state => phaseLocked(state) ? 'up' : 'degraded'),
    link('edge', 'radio', 'Radio backhaul, payload locally reachable', state => phaseLocked(state) ? 'up' : 'degraded'),
    link('edge', 'noc', 'Operations reachability'),
  ],
  controls: [
    control('frequency', 'edge', 'Boundary clock frequency reference', 'synce',
      o('synce', 'Qualified upstream SyncE'), o('internal', 'Internal free-running oscillator')),
    control('profile', 'edge', 'PTP profile and domain', 'partial',
      o('partial', 'G.8275.2 IPv4 unicast, domain 44'),
      o('full-25', 'G.8275.1 Ethernet multicast, domain 25'),
      o('full-24', 'G.8275.1 Ethernet multicast, domain 24')),
    control('portRoles', 'edge', 'Upstream and downstream PTP port roles', 'server-only',
      o('server-only', 'Server-only on both links'), o('boundary', 'Receive upstream, server-only downstream')),
  ],
  diagnostics: [
    diagnostic('clock-state', 'edge', 'Read frequency selection and PTP state separately', state => {
      const frequency = frequencyLocked(state)
        ? 'Frequency locked to the qualified upstream SyncE reference.'
        : 'Frequency in free run. The qualified upstream reference is not selected.';
      if (phaseLocked(state)) return frequency + ' PTP phase and time of day are locked to TIMING-GM.';
      const reason = state.profile !== 'full-24' ? 'The profile, transport or domain does not match the grandmaster.'
        : state.portRoles !== 'boundary' ? 'The upstream port is restricted to serving time.' : 'The required hybrid frequency reference is absent.';
      return frequency + ' PTP phase is unlocked. ' + reason;
    }),
    diagnostic('radio-probe', 'radio', 'Measure downstream PTP lock and payload reachability',
      state => phaseLocked(state)
        ? 'Payload probe replies. The radio synchronizes to the boundary clock and reports 380 ns of phase offset, within the training limit of 1 microsecond.'
        : 'Payload probe replies, but the PTP client does not have an accepted phase lock. A live data link does not prove timing.'),
  ],
  checks: [
    check('fault-evidence', 'Record frequency lock while PTP phase was unavailable',
      (_state, history) => history.some(event => event.diagnosticId === 'clock-state' &&
        event.state.profile === 'partial' && event.state.portRoles === 'server-only' && frequencyLocked(event.state)),
      'The original reading proves the SyncE reference was good while the PTP profile and port role were incorrect.',
      'Collect the baseline with qualified SyncE selected while the original unicast profile and server-only upstream role are present.'),
    check('upstream-reference', 'Retain SyncE and lock the boundary clock to the approved timing profile', phaseLocked,
      'The NCS 540 keeps qualified SyncE and receives G.8275.1 PTP time in domain 24.',
      'Keep qualified SyncE selected, match the grandmaster profile and domain, and allow the upstream port to receive timing.'),
    check('downstream-phase', 'Prove the radio has accepted phase lock after the change',
      (state, history) => {
        const lastChange = history.findLastIndex(event => ['frequency', 'profile', 'portRoles'].includes(event.controlId));
        return phaseLocked(state) && history.slice(lastChange + 1).some(event =>
          event.diagnosticId === 'radio-probe' && phaseLocked(event.state));
      },
      'The downstream capture confirms the radio phase is within the training limit.',
      'Read the radio probe after the final clock configuration is in place. Payload reachability alone is insufficient.'),
  ],
  resources: [
    { label: 'Cisco IOS XR hybrid timing with PTP and SyncE', url: 'https://www.cisco.com/c/en/us/support/docs/ios-nx-os-software/ios-xr-software/217579-configure-ptp-and-synce-basics-with-cisc.html' },
    { label: 'Cisco NCS 540 PTP telecom profiles and boundary-clock roles', url: 'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5xx/timing-and-sync/24xx/b-network-sync-24xx-ncs540/precision-time-protocol.html' },
  ],
});

export const fieldNetworkLabs = [mrpRing, evcHandoff, ptpPhase];
