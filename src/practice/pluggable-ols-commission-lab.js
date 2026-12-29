import { check, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const coherentPatched = state => state.comLead === 'coherent';
const spanPatched = state => state.lineLead === 'training-pair';
const circuitReady = state => coherentPatched(state) && spanPatched(state);

function inspectedSincePatch(history, ...ids) {
  const lastPatch = history.findLastIndex(event => event.controlId === 'comLead' || event.controlId === 'lineLead');
  return ids.every(id => history.slice(lastPatch + 1).some(event => event.diagnosticId === id));
}

export const pluggableOlsCommissionLab = lab({
  id: 'pluggable-ols-com-line',
  area: 'Optical transport operations',
  title: 'Patch a single-channel pluggable optical line system',
  summary: 'Use the COM and LINE mappings to attach the coherent optic and approved fiber pair, then verify receive lock and bidirectional test traffic.',
  ticket: 'Commission the WEST end of PENINSULA-18, a pre-engineered single-channel span. At each site a Cisco 8201-32FH hosts a coherent optic in one cage and an ONS-QDD-OLS amplifier in another. EAST is already patched. Trace the labeled WEST cords, connect their LC ends, and verify the new circuit and the separate reference service.',
  level: 'Professional',
  kind: 'Change',
  minutes: 11,
  constraints: [
    'This simulated link uses one coherent channel. The approved optic mode, frequency, span design, and amplifier profiles are already loaded.',
    'Both Cisco 8201-32FH hosts run a supported IOS XR release. Cisco lists ONS-QDD-OLS support on this router beginning with IOS XR 24.1.1.',
    'The two ONS-CAB-CS-LC-5 hybrid cords have their CS ends attached to the corresponding COM and LINE receptacles. Move only their duplex LC ends through the approved WEST connections.',
    'Use the service record to distinguish PENINSULA-18 from the dark spare pair. The reference service uses a separate fiber pair and dedicated ports.',
  ],
  nodes: [
    node('west', 'WEST COHERENT', 'Cisco 8201-32FH with the assigned 400G coherent optic', '8201-32fh'),
    node('ols', 'WEST OLS', 'ONS-QDD-OLS hosted separately in the same Cisco 8201-32FH', 'ons-qdd-ols'),
    node('frame', 'WEST FIBER FRAME', 'Labeled LC handoffs for the engineered pair and a dark spare', 'optical-passive'),
    node('east', 'EAST ENDPOINT', 'Coherent optic and pluggable OLS with both sides already patched', '8201-32fh'),
    node('test', 'SERVICE TEST', 'Far-end coherent receive and independent framed traffic tests'),
  ],
  links: [
    { ...link('west','ols','Coherent LC to OLS COM · subport 0'),connected:coherentPatched },
    { ...link('ols','frame','OLS LINE · subport 1 to PENINSULA-18 LC'),connected:spanPatched },
    link('frame','east','Engineered PENINSULA-18 fiber pair'),
    link('east','test','Commissioning traffic fixture',upIf(circuitReady)),
    link('west','east','Independent production reference'),
  ],
  controls: [
    patchCable('comLead','west','LC end of the cord on OLS COM','parked-com','fiber',
      option('parked-com','Local commissioning holder'),option('coherent','Assigned WEST coherent optic LC')),
    patchCable('lineLead','frame','LC end of the cord on OLS LINE','spare','fiber',
      option('spare','Unlit spare LC pair'),option('training-pair','Approved PENINSULA-18 LC pair')),
  ],
  diagnostics: [
    diagnostic('port-map','ols','Read the OLS faceplate and controller map',() =>
      'COM is OTS subport 0. The local coherent transmitter feeds COM-RX, the booster input. The preamplifier returns light through COM-TX to the local coherent receiver.\n'+
      'LINE is OTS subport 1. LINE-TX is the booster output toward the span. LINE-RX receives the incoming span signal for the preamplifier.'),
    diagnostic('design-record','frame','Review the approved fiber and cord schedule',() =>
      'PENINSULA-18 is the engineered LC span pair for the commissioning link. The adjacent spare pair has no far-end termination.\n'+
      'The approved single-channel layout uses two CS-to-duplex-LC cords per endpoint. COM faces the local coherent optic and LINE faces the span.'),
    diagnostic('west-patch','west','Trace both WEST cords end to end',state => {
      const com = coherentPatched(state) ? 'local coherent optic LC' : state.comLead === null ? 'disconnected' : 'commissioning holder';
      const line = spanPatched(state) ? 'PENINSULA-18 LC pair' : state.lineLead === null ? 'disconnected' : 'dark spare LC pair';
      return 'COM cord: '+com+'. LINE cord: '+line+'. EAST’s COM and LINE cords match the approved schedule.';
    }),
    diagnostic('remote-lock','east','Check the coherent receivers at both endpoints',state => {
      if (!spanPatched(state)) return 'The WEST LINE path does not extend to PENINSULA-18. EAST has no lock for the commissioning channel.';
      if (!coherentPatched(state)) return 'The engineered span is connected. The WEST coherent optic still has no path to its OLS COM port, so the circuit has no bidirectional lock.';
      return 'The WEST and EAST coherent receivers both report line lock on the approved channel.';
    }),
    diagnostic('service-test','test','Run fresh traffic on the commissioning circuit and reference',state => circuitReady(state)
      ? 'PENINSULA-18: WEST → EAST and EAST → WEST test frames passed. The independent production reference still passes on its separate pair.'
      : 'PENINSULA-18 cannot carry the bidirectional frame test. The independent production reference still passes on its separate pair.'),
  ],
  checks: [
    check('patch-map','Trace the coherent and span connections to the proper OLS ports',
      (state,history)=>circuitReady(state) && inspectedSincePatch(history,'west-patch'),
      'The coherent optic reaches COM and PENINSULA-18 reaches LINE through the two scheduled hybrid cords.',
      'Review the OLS port map and the approved fiber schedule, then trace both LC ends after patching.'),
    check('coherent-lock','Verify coherent lock at WEST and EAST',
      (state,history)=>circuitReady(state) && inspectedSincePatch(history,'remote-lock'),
      'Both coherent receivers lock on the commissioned optical channel.',
      'Connect both WEST cords to their approved endpoints, then take a fresh coherent receiver reading.'),
    check('traffic-proof','Verify bidirectional commissioning traffic and the reference',
      (state,history)=>circuitReady(state) && inspectedSincePatch(history,'service-test'),
      'The new pair carried test frames in both directions, and the independent production reference passed.',
      'Run the commissioning frame test and the separate production reference after the final patch change.'),
  ],
  resources: [
    {label:'Cisco QSFP-DD pluggable OLS data sheet and single-channel wiring',url:'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/qsfp-dd-plug-open-line-system-ds.html'},
    {label:'Cisco 8000 COM and LINE optical port mapping',url:'https://www.cisco.com/c/en/us/td/docs/iosxr/cisco8000/optics-hardware/optics-and-hardware-configuration-guide-cisco8000/qdd-optical-line-systems-overview/port-mapping-for-qdd-ols-pluggable.html'},
  ],
});
