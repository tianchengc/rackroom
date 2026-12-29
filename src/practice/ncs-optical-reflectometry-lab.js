import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const repaired = state => state.repairLocation === 'juniper';
const originalTraceIds = ['west-trace', 'east-trace', 'route-record'];

function hasObservations(history, ids) {
  return ids.every(id => history.some(event => event.diagnosticId === id));
}

function hasCurrentObservations(history, ids) {
  const lastChange = history.findLastIndex(event => event.controlId === 'repairLocation');
  return hasObservations(history.slice(lastChange + 1), ids);
}

export const ncsOpticalReflectometryLab = lab({
  id: 'ncs-optical-span-reflectometry',
  area: 'Optical transport operations',
  title: 'Locate a passive span loss using traces from both ends',
  summary: 'Compare two archived reflectometer traces for the same strand, identify the affected patch point, then verify optical levels and test traffic after a scoped repair replay.',
  ticket: 'The isolated 24 km WEST–EAST training pair passed acceptance last week. A new loss now affects test traffic from WEST to EAST while the return direction remains healthy. Compare the saved OTDR traces and route record, select the passive connection to repair, then verify the span and the test service.',
  level: 'Professional',
  kind: 'Incident',
  minutes: 12,
  constraints: [
    'The training fiber pair carries test traffic only. Production uses a separate route.',
    'Both saved traces describe the affected strand in the same maintenance interval. Distances start at the node that acquired each trace, with test leads excluded.',
    'The replay supports one passive connection repair. Keep optical line settings and amplifier targets at their accepted values.',
    'The handoff requires fresh OTDR loss, receive power in each direction, and a bidirectional frame test on the training pair.',
  ],
  nodes: [
    node('test','SERVICE TEST','Bidirectional Ethernet test endpoints on the isolated pair'),
    node('west','WEST-OLS','NCS 1010 line terminal and archived west-origin trace','ncs1010-sa'),
    node('route','SPAN REGISTER','As-built distances and passive repair replay','optical-passive'),
    node('east','EAST-OLS','NCS 1010 line terminal and archived east-origin trace','ncs1010-sa'),
  ],
  links: [
    link('test','west','Isolated Ethernet test handoff'),
    link('west','route','Training strand A · WEST to EAST',healthyIf(repaired)),
    link('route','east','Training strand A · WEST to EAST',healthyIf(repaired)),
    link('east','west','Training strand B · EAST to WEST control'),
    link('east','test','Isolated Ethernet test handoff'),
  ],
  controls: [
    control('repairLocation','route','Passive repair to replay','none',
      option('none','No repair · original fault'),
      option('juniper','Restore the strand A connection at JUNIPER'),
      option('brick','Restore the strand A connection at BRICK')),
  ],
  diagnostics: [
    diagnostic('route-record','route','Read the fiber route and accepted loss',() =>
      'Strand A carries WEST to EAST. Strand B carries EAST to WEST. Both run 24.0 km.\n'+
      'From WEST: JUNIPER 8.4 km, BRICK 15.6 km. Accepted strand A loss: 6.4 dB west-origin and 6.5 dB east-origin.\n'+
      'Minimum accepted line receive power in this replay: −8.0 dBm at each endpoint.'),
    diagnostic('west-trace','west','Open WEST’s saved strand A trace',() =>
      'Archived WEST-origin OTDR result · strand A · end of span 24.0 km.\n'+
      'Reflective event at 8.4 km: 3.0 dB measured event loss. The 15.6 km event remains within its baseline. Total span loss: 9.2 dB.'),
    diagnostic('east-trace','east','Open EAST’s saved trace of the same strand',() =>
      'Archived EAST-origin OTDR result · strand A · end of span 24.0 km.\n'+
      'Reflective event at 15.6 km: 2.8 dB measured event loss. The 8.4 km event remains within its baseline. Total span loss: 9.1 dB.'),
    diagnostic('current-traces','route','Compare the current replayed OTDR results',state => repaired(state)
      ? 'Strand A: WEST-origin loss 6.5 dB, EAST-origin loss 6.5 dB. The JUNIPER event returned to its accepted range.\n'+
        'Strand B control: 6.6 dB with no new loss event.'
      : 'Strand A: WEST-origin loss 9.2 dB, EAST-origin loss 9.1 dB. The reflective loss event persists.\n'+
        'Strand B control: 6.6 dB with no new loss event.'),
    diagnostic('east-power','east','Read EAST line receive power and monitor state',state => repaired(state)
      ? 'Strand A receives −6.5 dBm, above the −8.0 dBm acceptance threshold. Line input power and amplifier target are within their accepted values.'
      : 'Strand A receives −9.2 dBm, below the −8.0 dBm acceptance threshold. The amplifier target is unchanged.'),
    diagnostic('west-power','west','Read WEST line receive power on the return strand',() =>
      'Strand B receives −6.6 dBm at WEST, above the −8.0 dBm acceptance threshold. The amplifier target is unchanged.'),
    diagnostic('frame-test','test','Run a fresh frame test on the training circuit',state => repaired(state)
      ? 'WEST → EAST: 100,000 sent, 100,000 received. EAST → WEST: 100,000 sent, 100,000 received.\n'+
        'Independent production reference still passes on its separate path.'
      : 'WEST → EAST: 100,000 sent, 97,420 received. EAST → WEST: 100,000 sent, 100,000 received.\n'+
        'Independent production reference still passes on its separate path.'),
  ],
  checks: [
    check('locate-loss','Correlate the two archived traces to the correct repair point',
      (state,history)=>repaired(state) && hasObservations(history,originalTraceIds),
      'The event is 8.4 km from WEST and 15.6 km from EAST on the same strand. Both distances identify JUNIPER.',
      'Read the route register and both saved traces. Convert EAST’s origin to the WEST distance before selecting a repair.'),
    check('optical-proof','Verify restored span loss and receive power at both ends',
      (state,history)=>repaired(state) && hasCurrentObservations(history,['current-traces','east-power','west-power']),
      'Both strand A traces return to the accepted loss range. The line receivers and return-strand control are within limits.',
      'Apply the scoped passive repair, then read the current traces and the line receive power at each endpoint.'),
    check('service-proof','Verify bidirectional frames and the independent reference',
      (state,history)=>repaired(state) && hasCurrentObservations(history,['frame-test']),
      'The isolated training pair has no frame loss in either direction, and the independent production reference still passes.',
      'Run a fresh test on the repaired training pair and compare both directions with the independent reference.'),
  ],
  resources: [
    {label: 'Cisco NCS 1010 fiber link monitoring and OTDR trace results',url:'https://www.cisco.com/c/en/us/td/docs/optical/ncs1010/26xx/optical-apps/guide/optical-apps-config-guide-26xx/otdr/c-otdr-overview.html'},
    {label: 'Cisco NCS 1020 built-in OTDR and SOR measurement examples',url:'https://www.cisco.com/c/en/us/td/docs/optical/ncs1020/25xx/configuration/guide/b-ncs1020-optical-application-config-guide-25xx/m-otdr.html'},
  ],
});
