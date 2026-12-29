import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const oobConnected = state => state.managementLead === 'mgmt';
const pilotBound = state => state.binding === 'pilot';
const applied = state => state.configuration === 'applied';
const intendedPatch = state => state.fabricLead === 'port1';
const fabricUp = state => applied(state) && intendedPatch(state);
const dataReadings = ['peer-status', 'pilot-app', 'reference-app'];

function hasReadings(history, ids) {
  return ids.every(id => history.some(event => event.diagnosticId === id));
}

function editPeerRestriction(state) {
  if (state.configuration !== 'draft') return 'Return to the draft before editing the reviewed configuration.';
  if (!pilotBound(state) || !oobConnected(state)) return 'Bind the secondary and keep its independent management connection online.';
}

function portEdit(id, nodeId, label) {
  return {...control(id, nodeId, label, 'default',
    option('default', '400G · default speed'), option('host100', '1x100G(4) · Host'), option('fabric100', '1x100G(4) · Fabric')),
  blockReason: editPeerRestriction};
}

export const hyperfabricSecondaryOnboardingLab = lab({
  id: 'hyperfabric-secondary-100g', area: 'Nexus Hyperfabric operations', level: 'Professional', kind: 'Change', minutes: 16,
  title: 'Bring up a 100G secondary switch in Nexus Hyperfabric',
  summary: 'Claim and bind a new switch using independent management, stage both ends of a 100G fabric link, and verify the pilot app across the intended adjacency.',
  ticket: 'The pilot fabric’s primary switch is already serving a reference workload. A new HF6100-32D is installed and has an approved 100G peer connection to that primary. Onboard it without changing the working service. Prove the pilot application works after returning the temporary management cable.',
  constraints: [
    'Pilot blueprint: HF6100-60L4D PRIMARY port 1_31 to HF6100-32D PILOT-SECONDARY port 1_1. The 100G direct-attach assembly is already approved, and host attachments are defined in the blueprint.',
    'Use the temporary copper management drop for the secondary’s initial HTTPS cloud connection. Read the console claim menu, then confirm that the bound switch uses its management port before pushing. Keep the primary’s permanent management connection in service.',
    'Restrict the change to the new switch and this peer connection. Run both app probes before review and push. Verify the peer and repeat both probes before removing temporary management.',
  ],
  nodes: [
    node('controller', 'NEXUS HYPERFABRIC', 'Cloud inventory, fabric blueprint and physical topology views', 'nexus-hyperfabric'),
    node('staging', 'OOB MANAGEMENT', 'Permanent primary cloud connection and a temporary independent DHCP drop'),
    node('primary', 'PRIMARY · HF6100-60L4D', 'Existing fabric switch and cloud exit node', 'hf6100-60l4d'),
    node('secondary', 'PILOT-SECONDARY · HF6100-32D', 'Unclaimed switch with a dedicated RJ45 management port', 'hf6100-32d'),
    node('client', 'PILOT CLIENT', 'Workload endpoint already attached to the primary'),
    node('app', 'PILOT APPLICATION', 'Pilot API endpoint attached to the new switch'),
    node('reference', 'REFERENCE APPLICATION', 'Separate working client and application on existing primary ports'),
  ],
  links: [
    link('controller', 'staging', 'Existing HTTPS cloud path'),
    link('staging', 'primary', 'Permanent primary management RJ45'),
    {...link('staging', 'secondary', 'Temporary independent management RJ45'), connected: oobConnected},
    {...link('primary', 'secondary', '100G Fabric link · PRIMARY 1_31 to PILOT-SECONDARY 1_1', upIf(fabricUp)), connected: intendedPatch},
    {...link('primary', 'secondary', 'Mispatch · PRIMARY 1_31 to PILOT-SECONDARY 1_2', () => 'down'),
      connected: state => state.fabricLead === 'port2'},
    link('client', 'primary', 'Existing pilot-client host attachment'),
    link('secondary', 'app', 'Pilot application host attachment', upIf(applied)),
    link('primary', 'reference', 'Existing reference workload on separate host ports'),
  ],
  controls: [
    {...patchCable('managementLead', 'secondary', 'Temporary OOB copper lead', null, 'copper',
      option('mgmt', 'PILOT-SECONDARY · RJ45 management')),
    blockReason: (state, value) => value === null && !fabricUp(state)
      ? 'Keep the temporary management path while the fabric adjacency is unavailable.' : undefined},
    {...control('claim', 'controller', 'Inventory > Device Inventory > Claim devices', 'unclaimed',
      option('unclaimed', 'Device has no organization'), option('claimed', 'Claim with the secondary’s console code')),
    blockReason: (state, value) => {
      if (value === 'unclaimed') return 'Leave the secondary registered to the pilot organization.';
      if (!oobConnected(state)) return 'Connect the secondary’s independent RJ45 management lead so it can reach the cloud.';
    }},
    {...control('binding', 'controller', 'Fabrics > Topology > Bind', 'none',
      option('none', 'No assigned blueprint position'), option('pilot', 'PILOT-SECONDARY · use blueprint configuration'),
      option('other', 'Reserve switch position · outside the pilot')),
    blockReason: (state, value) => {
      if (pilotBound(state)) return 'The switch is already assigned to the approved pilot position.';
      if (value === 'other') return 'The serial number in this ticket is assigned to PILOT-SECONDARY.';
      if (state.claim !== 'claimed' || !oobConnected(state)) return 'Claim the secondary and keep its management link online before binding it.';
    }},
    {...control('peerPlan', 'controller', 'Manual fabric connection in the blueprint', 'none',
      option('none', 'No planned fabric connection'), option('approved', 'PRIMARY 1_31 ↔ PILOT-SECONDARY 1_1'),
      option('other', 'PRIMARY 1_31 ↔ PILOT-SECONDARY 1_2')), blockReason: editPeerRestriction},
    portEdit('primaryPort', 'primary', 'Port configurations · PRIMARY 1_31'),
    portEdit('secondaryPort', 'secondary', 'Port configurations · PILOT-SECONDARY 1_1'),
    {...control('configuration', 'controller', 'Commit the pilot configuration', 'draft',
      option('draft', 'Edit the blueprint'), option('reviewed', 'Review configuration'),
      option('applied', 'Comment and push · Push configuration')),
    blockReason: (state, value) => {
      if (applied(state)) return 'The pilot configuration has already been pushed.';
      if (value === 'draft') return;
      if (value === 'applied' && state.configuration !== 'reviewed') return 'Review the changes before pushing the configuration.';
      if (!pilotBound(state) || !oobConnected(state)) return 'The bound secondary must still be connected over independent management.';
      if (state.peerPlan !== 'approved') return 'Match the blueprint connection to the assigned port pair in the ticket.';
      if (state.primaryPort !== 'fabric100' || state.secondaryPort !== 'fabric100') {
        return 'Both endpoints need the Fabric role at 1x100G(4) for the approved 100G cable.';
      }
    }},
    {...patchCable('fabricLead', 'secondary', 'Approved 100G pilot assembly from PRIMARY 1_31', null, 'dac',
      option('port1', 'PILOT-SECONDARY · QSFP-DD 1_1'), option('port2', 'PILOT-SECONDARY · QSFP-DD 1_2')),
    blockReason: (state, value) => value !== null && !applied(state)
      ? 'Review and push the 100G Fabric port configuration on both switches before cabling the peer link.' : undefined},
  ],
  diagnostics: [
    diagnostic('claim-code', 'secondary', 'Check management and read the serial-console claim menu', state => {
      if (!oobConnected(state)) return 'The temporary management jack is empty. A 100G assembly on a default 400G port cannot bootstrap the fabric adjacency.';
      if (state.claim === 'claimed') return 'The management interface has a working DHCP lease and cloud connectivity. The secondary is already claimed.';
      return 'Management has a DHCP lease and can reach the Hyperfabric cloud over HTTPS. The serial console shows the simulated claim code for this HF6100-32D. Use it from Inventory > Device Inventory > Claim devices.';
    }),
    diagnostic('blueprint', 'controller', 'Read the pilot blueprint and deployed port assignments', state => {
      const description = 'The approved logical position is PILOT-SECONDARY. The cable map joins PRIMARY QSFP-DD 1_31 to PILOT-SECONDARY QSFP-DD 1_1. Both ports use one 100G link over four lanes. The spare 1_2 stays at its default.';
      return description + (applied(state) ? ' The pilot revision has been pushed.' : ' The peer settings are still pending a configuration push.');
    }),
    diagnostic('peer-status', 'controller', 'Fabrics > Topology > Port configurations · verify both ends', state => {
      if (!applied(state)) return 'The approved fabric link is not deployed yet. The 100G cable needs both QSFP-DD ends configured below their default 400G speed.';
      if (state.fabricLead === 'port2') return 'The intended 1_31 and 1_1 ports have Admin up and role Fabric, but Link is down. The cable terminates at secondary 1_2, outside the approved peer.';
      if (!fabricUp(state)) return 'Both intended interfaces are configured as Fabric at 1x100G(4). Admin is up and Link is down while the cable is unplugged.';
      return 'Both topology positions have green outlines. PRIMARY 1_31 and PILOT-SECONDARY 1_1 each show Admin up, Link up, and role Fabric at 1x100G(4). They are the observed peer pair.';
    }),
    diagnostic('cloud-path', 'controller', 'Physical Topology > Cloud connectivity · read connection path', state => {
      if (!pilotBound(state)) return 'PRIMARY uses its permanent management port. There is no assigned secondary in the fabric topology yet.';
      if (oobConnected(state)) return 'PILOT-SECONDARY connection path: Management port. Its independent out-of-band link reaches the cloud.';
      if (fabricUp(state)) return 'PILOT-SECONDARY connection path: PRIMARY. The secondary reaches the cloud through the 100G adjacency and PRIMARY’s permanent management link.';
      return 'PILOT-SECONDARY has no current cloud path. PRIMARY is still reachable through its own management port.';
    }),
    diagnostic('pilot-app', 'client', 'Open a fresh connection to the pilot application', (state, history) => {
      const request = history.filter(event => event.diagnosticId === 'pilot-app').length + 1;
      return 'Request ' + request + ': ' + (fabricUp(state)
        ? 'The pilot API replies across PRIMARY 1_31 and PILOT-SECONDARY 1_1. The client and API use their intended host attachments.'
        : 'The pilot API times out. There is no forwarding adjacency to the application’s switch.');
    }),
    diagnostic('reference-app', 'reference', 'Run a fresh request to the existing reference application', () =>
      'The existing client gets a new application reply using the original production host ports on PRIMARY.'),
  ],
  checks: [
    check('onboarding', 'Prove the secondary was claimed and bound through independent management', (state, history) => {
      const claimed = history.findIndex(event => event.controlId === 'claim' && event.value === 'claimed');
      const pushed = history.findIndex(event => event.controlId === 'configuration' && event.value === 'applied');
      return pilotBound(state) && claimed >= 0 && pushed > claimed &&
        history.slice(0, claimed).some(event => event.diagnosticId === 'claim-code' && oobConnected(event.state)) &&
        history.slice(claimed + 1, pushed).some(event => event.diagnosticId === 'cloud-path' && pilotBound(event.state) && oobConnected(event.state));
    }, 'The serial menu and cloud-path readings show the switch was claimed and bound with its own management connection before the push.',
    'With temporary management connected, read the console claim menu, claim and bind, then check the secondary’s Management port cloud path before pushing.'),
    check('peer', 'Verify the actual 100G peer and service without the temporary cable', (state, history) => {
      const lastChange = history.findLastIndex(event => event.controlId);
      return fabricUp(state) && !oobConnected(state) && hasReadings(history.slice(lastChange + 1), ['cloud-path', ...dataReadings]);
    }, 'The intended peer interfaces are up at 100G. Cloud connectivity uses PRIMARY, and fresh app checks pass after the temporary cable is removed.',
    'Verify and unplug only the temporary management lead, then refresh the cloud path, both peer ports and both application probes.'),
    check('scope', 'Compare the pilot and existing workloads during the change', (state, history) => {
      const connected = event => event.controlId === 'fabricLead' && event.value === 'port1';
      const firstPatch = history.findIndex(connected);
      const lastPatch = history.findLastIndex(connected);
      const oobRemoved = history.findLastIndex(event => event.controlId === 'managementLead' && event.value === null);
      return fabricUp(state) && !oobConnected(state) && firstPatch >= 0 && oobRemoved > lastPatch &&
        hasReadings(history.slice(0, firstPatch), ['blueprint', 'pilot-app', 'reference-app']) &&
        hasReadings(history.slice(lastPatch + 1, oobRemoved), dataReadings);
    }, 'The reference workload passes before and during the pilot work. The pilot app succeeds and the peer is verified before temporary management is removed.',
    'Read the blueprint and run both app probes before patching. After patching, verify the peer and run both probes again while temporary management is still connected.'),
  ],
  resources: [
    {label: 'Cisco Nexus Hyperfabric 100G fabric secondary-switch bring-up', url: 'https://www.cisco.com/c/en/us/td/docs/dcn/hyperfabric/software/cisco-nexus-hyperfabric-bringing-up-100g-fabric-non-seed-switches.html'},
    {label: 'Cisco Nexus Hyperfabric device claiming, binding, and cloud connectivity', url: 'https://www.cisco.com/c/en/us/td/docs/dcn/hyperfabric/software/cisco-nexus-hyperfabric-getting-started.html'},
    {label: 'Cisco Nexus Hyperfabric switch port configuration', url: 'https://www.cisco.com/c/en/us/td/docs/dcn/hyperfabric/software/cisco-nexus-hyperfabric-configure-switches.html'},
    {label: 'Cisco Nexus Hyperfabric exit-node and out-of-band management behavior', url: 'https://www.cisco.com/c/en/us/products/collateral/data-center-networking/nexus-hyperfabric/nexus-hyperfabric-security-wp.html'},
  ],
});
