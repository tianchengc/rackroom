import { check, control, diagnostic, lab, link, node, option, patchCable } from './define.js';

const demand = 18;
const serviceNetwork = '203.0.113.0/24';
const buildingNetwork = '10.66.20.0/24';
const routed = 'routed';
const north = {
  lead: 'northLead', rate: 'northRate', neighbor: 'DIST-NORTH', routerId: '192.0.2.11',
  port: 'Twe1/1/1', address: '198.51.100.0', peer: '198.51.100.1',
};
const south = {
  lead: 'southLead', rate: 'southRate', neighbor: 'DIST-SOUTH', routerId: '192.0.2.12',
  port: 'Twe1/1/2', address: '198.51.100.2', peer: '198.51.100.3',
};
const uplinks = [north, south];
const routes = { north: 'north', south: 'south', 'south-via-north': 'north' };
const designControls = ['northLead', 'southLead', 'northRate', 'southRate', 'accessMode'];
const phaseReadings = ['forwarding', 'science-probe', 'library-probe'];

const duct = (state, uplink) => routes[state[uplink.lead]];
const capacity = (state, active) => active.reduce((total, uplink) => total + Number(state[uplink.rate]), 0);
const physicalLinks = (state, fault = state.ductFault) => uplinks.filter(uplink => duct(state, uplink) && duct(state, uplink) !== fault);
const activeLinks = (state, fault = state.ductFault) => state.accessMode === routed ? physicalLinks(state, fault) : [];

function fiberStatus(uplink) {
  return state => {
    if (!physicalLinks(state).includes(uplink)) return 'down';
    return state.accessMode === routed ? 'up' : 'degraded';
  };
}

function nMinusOne(state) {
  return Math.min(...['north', 'south'].map(fault => capacity(state, activeLinks(state, fault))));
}

function approvedDesign(state) {
  return state.northLead === 'north' && state.southLead === 'south' && nMinusOne(state) >= demand;
}

function rateControl(uplink, nodeId) {
  return control(uplink.rate, nodeId, uplink.neighbor + ' optic profile · both ends', '10',
    option('10', '10 GbE · matched LR pair'), option('25', '25 GbE · matched LR pair and RS-FEC'));
}

function patchAndPlan(state) {
  const pathCount = physicalLinks(state, 'none').length;
  const pathIssue = pathCount < 2 ? 'One or both building leads are parked or unplugged.' :
    duct(state, north) === duct(state, south) ? 'Both fibers run through the North conduit. Losing it removes both uplinks.' : 'The two handoffs terminate on separate peers through separate conduits.';
  const mode = state.accessMode === routed ? 'Both uplinks use individual IPv4 routed interfaces and point-to-point OSPF.' :
    'The current Layer 2 profile has no IPv4 OSPF adjacencies to the two routed peers.';
  const surviving = nMinusOne(state);
  const margin = surviving - demand;
  return [
    pathIssue, mode,
    'Selected line rates: North ' + state.northRate + ' GbE, South ' + state.southRate + ' GbE.',
    'Worst-case surviving routed capacity: ' + surviving + ' Gb/s. Required: ' + demand + ' Gb/s.',
    margin >= 0 ? margin + ' Gb/s of line-rate headroom at the measured load.' : 'Capacity shortfall: ' + Math.abs(margin) + ' Gb/s.',
  ].join('\n');
}

function neighbors(state) {
  const direct = activeLinks(state);
  return [
    'Neighbor ID       Pri   State        Dead Time   Address          Interface',
    ...direct.map(uplink => uplink.routerId.padEnd(18) + '0     FULL/-       00:00:37    ' + uplink.peer.padEnd(17) + uplink.port),
    ...(direct.length ? [] : ['No OSPF neighbors.']),
  ].join('\n');
}

function forwarding(state) {
  const direct = activeLinks(state);
  const carrier = physicalLinks(state);
  const rates = uplinks.map(uplink => uplink.port + ' to ' + uplink.neighbor + ': ' +
    (carrier.includes(uplink) ? state[uplink.rate] + ' GbE carrier' : 'no carrier'));
  if (!direct.length) return rates.concat('OSPF has no FULL neighbors or route to the service. The campus has no installed return path to the new building.').join('\n');
  return rates.concat([
    'OSPF FULL: ' + direct.map(uplink => uplink.neighbor).join(', ') + '.',
    'Science route to ' + serviceNetwork + ': ' + direct.map(uplink => uplink.peer + ' via ' + uplink.port).join(', ') + '.',
    'Campus return route to ' + buildingNetwork + ': ' + direct.map(uplink => uplink.neighbor + ' via ' + uplink.address).join(', ') + '.',
  ]).join('\n');
}

function scienceProbe(state) {
  const direct = activeLinks(state);
  if (!direct.length) return 'A new Science application request timed out. No routed building uplink is available.';
  const available = capacity(state, direct);
  const servicePath = direct.map(uplink => uplink.neighbor).join(' and ');
  if (available < demand) return 'A new Science HTTPS request returned 200 through ' + servicePath +
    '. The ' + demand + ' Gb/s load test overruns the ' + available + ' Gb/s surviving link capacity. The loss rehearsal fails even though HTTPS responds.';
  return 'A new Science HTTPS request returned 200 through ' + servicePath + '. The controlled multi-flow test delivered the full ' + demand +
    ' Gb/s and observed no drops during the sample. ' + (direct.length === 1 ? 'The sole surviving uplink carried the entire sample.' : 'The test distributed its flows across both uplinks.');
}

function hasReadings(history, ids) {
  return ids.every(id => history.some(event => event.diagnosticId === id));
}

function currentDesign(history) {
  return history.slice(history.findLastIndex(event => designControls.includes(event.controlId)) + 1);
}

function failureEvidence(history, fault) {
  const loss = history.findLastIndex(event => event.controlId === 'ductFault' && event.value === fault);
  const restore = history.findIndex((event, index) => index > loss && event.controlId === 'ductFault' && event.value === 'none');
  if (loss < 0 || restore < 0) return null;
  const evidence = history.slice(loss + 1, restore).filter(event => event.state?.ductFault === fault &&
    activeLinks(event.state).length === 1 && capacity(event.state, activeLinks(event.state)) >= demand);
  return hasReadings(evidence, phaseReadings) ? { loss, restore } : null;
}

function rehearsals(history) {
  const northTrial = failureEvidence(history, 'north');
  const southTrial = failureEvidence(history, 'south');
  if (!northTrial || !southTrial) return null;
  const firstLoss = Math.min(northTrial.loss, southTrial.loss);
  const before = history.slice(0, firstLoss).filter(event => event.state?.ductFault === 'none' && activeLinks(event.state).length === 2);
  return hasReadings(before, phaseReadings) ? Math.max(northTrial.restore, southTrial.restore) : null;
}

const ospf = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-15/configuration_guide/rtng/b_1715_rtng_9300_cg/configuring_ospf.html';

export const campusRoutedBuildingLab = lab({
  id: 'campus-routed-building', area: 'Campus commissioning and maintenance', level: 'Architect', kind: 'Design', minutes: 14,
  title: 'Commission a building with two diverse routed uplinks',
  summary: 'Size two independent optical routes for the measured campus load, patch the building, and prove service during each single-conduit loss.',
  ticket: 'The Science building is ready for handover. Its pilot measured 18 Gb/s toward the campus services, and the building must carry that demand after losing either fiber route. Commission two separately routed uplinks to the two distribution switches. Test each failure independently and keep the Library service online.',
  constraints: [
    'SCIENCE-ACCESS is a C9300X-48HX with a C9300X-NM-8Y module. Both C9500-48Y4C peers and the access uplinks use qualified SFP-10/25G-LR-S optics over tested duplex OS2. The 25 GbE profile sets matching RS-FEC at both ends.',
    'The approved design uses two individual routed links with equal OSPF cost in area 10. Science VLAN 620 stays local to the access switch, which owns its gateway. The distribution peers and service network are already staged.',
    'A single-link loss may interrupt convergence briefly. After convergence, repeat the 18 Gb/s Science test and an independent Library transaction. Restore the selected conduit before testing the other one.',
  ],
  nodes: [
    node('science', 'SCIENCE BUILDING', 'Multi-flow commissioning test and new HTTPS requests'),
    node('access', 'SCIENCE-ACCESS', 'C9300X-48HX · local VLAN 620 gateway and two routed uplinks', 'c9300x-48hx'),
    node('panel', 'SCIENCE FIBER PANEL', 'C9300X-NM-8Y handoffs · passive LC patch choices', 'c9300x-nm-8y'),
    node('north', 'DIST-NORTH', 'C9500-48Y4C · independent routed peer on the North conduit', 'c9500-48y4c'),
    node('south', 'DIST-SOUTH', 'C9500-48Y4C · independent routed peer with two available fiber routes', 'c9500-48y4c'),
    node('service', 'CAMPUS SERVICES', 'Existing service network and campus return routing'),
    node('library', 'LIBRARY BUILDING', 'Reference users on an independent building route'),
  ],
  links: [
    link('science', 'access', 'Building-local VLAN 620 · gateway 10.66.20.1'),
    link('access', 'panel', 'Module ports Twe1/1/1 and Twe1/1/2'),
    { ...link('panel', 'north', 'N-25 · North conduit', fiberStatus(north)), connected: state => state.northLead === 'north' },
    { ...link('panel', 'south', 'S-25 · South conduit', fiberStatus(south)), connected: state => state.southLead === 'south' },
    { ...link('panel', 'south', 'S-ALT · North conduit shared with DIST-NORTH', fiberStatus(south)), connected: state => state.southLead === 'south-via-north' },
    link('north', 'service', 'Existing routed campus path'),
    link('south', 'service', 'Existing routed campus path'),
    link('library', 'service', 'Existing Library circuit · outside the North and South conduits'),
  ],
  controls: [
    patchCable('northLead', 'panel', 'Science uplink A · Twe1/1/1 far end', 'park', 'fiber',
      option('park', 'PARK-A · passive parking point'), option('north', 'N-25 · DIST-NORTH optical handoff')),
    patchCable('southLead', 'panel', 'Science uplink B · Twe1/1/2 far end', 'park', 'fiber',
      option('park', 'PARK-B · passive parking point'), option('south-via-north', 'S-ALT · DIST-SOUTH alternate optical pair'),
      option('south', 'S-25 · DIST-SOUTH approved optical handoff')),
    rateControl(north, 'north'), rateControl(south, 'south'),
    control('accessMode', 'access', 'Science access configuration', 'trunk',
      option('trunk', 'Layer 2 trunk staging profile'), option(routed, 'Separate routed uplinks · point-to-point OSPF area 10')),
    { ...control('ductFault', 'panel', 'Conduit loss rehearsal', 'none',
      option('none', 'Both conduits available'), option('north', 'Simulate loss of the North conduit'), option('south', 'Simulate loss of the South conduit')),
    blockReason: (state, value) => {
      if (value === 'none') return undefined;
      if (state.ductFault !== 'none') return 'Restore the current conduit before starting a separate loss rehearsal.';
      if (activeLinks(state).length !== 2) return 'Bring up both routed peers before running a single-conduit loss rehearsal.';
    } },
  ],
  consoles: { access: {
    label: 'Read-only IOS XE', readOnly: true, hint: 'show ip ospf neighbor', help: 'show ip ospf neighbor',
    execute: (command, _mode, api) => command === 'show ip ospf neighbor' ? api.inspect('ospf-neighbors') : '% Use show ip ospf neighbor to inspect the staged peers.',
  } },
  diagnostics: [
    diagnostic('demand', 'science', 'Read the measured outbound campus load', () =>
      'Science measured an 18 Gb/s peak aggregate across many flows toward campus services. The same offered load must pass after either single-conduit loss. The test server and campus uplinks already have sufficient capacity.'),
    diagnostic('fiber-register', 'panel', 'Trace the conduits and the distribution endpoints', () => [
      'N-25 runs through the North conduit and lands at DIST-NORTH.',
      'S-ALT reaches DIST-SOUTH through the North conduit, sharing the first path’s physical risk.',
      'S-25 reaches the same DIST-SOUTH handoff through the separate South conduit.',
      'All three candidate paths use tested OS2 fiber. The two B-side pairs are alternate patch choices for one routed uplink.',
    ].join('\n')),
    diagnostic('capacity', 'access', 'Evaluate selected paths, line rates and capacity after a loss', patchAndPlan),
    diagnostic('ospf-neighbors', 'access', 'Read the operational OSPF neighbors', neighbors),
    diagnostic('forwarding', 'access', 'Check carrier and both directions of campus routing', forwarding),
    diagnostic('science-probe', 'science', 'Run a fresh Science request and the 18 Gb/s load test', scienceProbe),
    diagnostic('library-probe', 'library', 'Run an independent Library application transaction', () =>
      'A fresh Library checkout returned HTTPS 200. The Library path uses its existing separate circuit and remains in service.'),
  ],
  checks: [
    check('design', 'Choose diverse paths with enough surviving capacity', (state, history) =>
      approvedDesign(state) && hasReadings(history, ['demand', 'fiber-register']) && hasReadings(currentDesign(history), ['capacity']),
    'The two paths land at independent peers via separate conduits. Either 25 GbE uplink can carry the measured 18 Gb/s load.',
    'Inspect the load and fiber records. Patch N-25 and S-25, select 25 GbE at both ends of each path, apply the routed profile, and reread capacity.'),
    check('two-losses', 'Prove service through loss of each conduit', (state, history) =>
      approvedDesign(state) && rehearsals(currentDesign(history)) !== null,
    'Each rehearsal left one routed uplink carrying 18 Gb/s. The Library check succeeded during both failures.',
    'Record routing and both service checks with both conduits up. Repeat all three checks during North-only and South-only loss, restoring each conduit after its test.'),
    check('handover', 'Restore both OSPF next hops and verify both buildings', (state, history) => {
      const evidence = currentDesign(history);
      const restore = rehearsals(evidence);
      return approvedDesign(state) && state.ductFault === 'none' && restore !== null &&
        hasReadings(evidence.slice(restore + 1), phaseReadings);
    }, 'Both next hops and the return routes are available. Fresh Science and Library requests passed after the final restoration.',
    'Restore the last conduit. Recheck carrier and routes, rerun the Science load, and make a fresh Library request.'),
  ],
  resources: [
    { label: 'Cisco campus LAN design guide and routed access model', url: 'https://www.cisco.com/c/en/us/td/docs/solutions/CVD/Campus/cisco-campus-lan-wlan-design-guide.html' },
    { label: 'Cisco high-availability campus design with routed access and OSPF', url: 'https://www.cisco.com/c/en/us/td/docs/solutions/Enterprise/Campus/routed-ex.html' },
    { label: 'Cisco Catalyst 9300X uplink modules and port numbering', url: 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/hardware/install/b_c9300_hig/Installing-a-network-module.html' },
    { label: 'Cisco Catalyst 9500 high-performance SFP28 hardware', url: 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9500/hardware/install/b_catalyst_9500_hig/9500_product-overview.html' },
    { label: 'Cisco dual-rate LR optical modules and 25G FEC', url: 'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/datasheet-c78-736950.html' },
    { label: 'Cisco IOS XE Catalyst 9300 OSPF configuration and neighbor verification', url: ospf },
  ],
});
