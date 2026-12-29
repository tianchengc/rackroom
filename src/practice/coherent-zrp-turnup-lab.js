import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const pilotCarrier = '193.10 THz';
const neighborCarrier = '193.20 THz';
const formatLabels = {
  zr: '400ZR · cFEC · DAC 1x1',
  open: 'OpenZR+ · oFEC · DAC 1x1',
  shaped: 'Cisco ZR+ · oFEC · DAC 1x1.25',
};
const pilotInBand = state => state.westFrequency === 'pilot';
const pilotReady = state => pilotInBand(state) && state.westMode === 'open';

function observed(history, predicate, ...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id && predicate(event.state)));
}

function observedCurrent(history, ...ids) {
  const afterChange = history.slice(history.findLastIndex(event=>event.controlId)+1);
  return observed(afterChange,()=>true,...ids);
}

export const coherentZrpTurnupLab = lab({
  id:'coherent-zrp-line-mode',
  area:'Optical transport operations',
  title:'Turn up a 400G OpenZR+ wavelength with light but no link',
  summary:'Trace an assigned DWDM slot across the line system, read coherent framing on both routers, and prove that a usable 400GbE link survives the pilot traffic check.',
  ticket:'The pilot data center interconnect has receive power at both routers, but it never established 400GbE. Compare the installed wavelength and effective line formats, correct WEST-DCI, and confirm coherent performance and bidirectional traffic. Verify the existing neighboring wavelength before and after the change.',
  level:'Professional',
  kind:'Change',
  minutes:12,
  constraints:[
    'Both Cisco 8101-32FH routers run IOS XR 7.9.1 with QDD-400G-ZRP-S modules. Both clients are already single 400GbE, with 16-QAM on the line.',
    `The pilot has a fixed 100 GHz add/drop channel centered at ${pilotCarrier}. EAST-DCI holds the approved OpenZR+ reference. Only change the west pilot optics controller.`,
    `The existing ${neighborCarrier} wavelength uses separate router ports and shares the same line fiber. Leave its optics and the line-system settings in service.`,
    'Record optical and coherent DSP readings before changing the pilot. Finish with a fresh pilot test bound to the assigned Ethernet interface.',
  ],
  nodes:[
    node('west','WEST-DCI','Cisco 8101-32FH and QDD-400G-ZRP-S pilot optics','8101-32fh'),
    node('west-line','WEST OLS','Cisco NCS 1010 line terminal with fixed-grid add/drop filter','ncs1010-sa'),
    node('east-line','EAST OLS','Cisco NCS 1010 line terminal with fixed-grid add/drop filter','ncs1010-sa'),
    node('east','EAST-DCI','Cisco 8101-32FH and the approved OpenZR+ reference','8101-32fh'),
    node('test','PILOT TEST','Coherent DSP and isolated pilot interface traffic test','qdd-400g-zrp-s'),
    node('neighbor','NEIGHBOR SERVICE',`Live ${neighborCarrier} comparison wavelength`),
  ],
  links:[
    link('west','west-line',`Pilot add/drop · ${pilotCarrier}`,healthyIf(pilotInBand)),
    link('west-line','east-line','Shared DWDM fiber · pilot and production wavelength slots'),
    link('east-line','east',`Pilot add/drop · ${pilotCarrier}`,healthyIf(pilotInBand)),
    link('east','test','Pilot interface test path',healthyIf(pilotReady)),
    link('east-line','neighbor',`Existing optical drop · ${neighborCarrier}`),
  ],
  controls:[
    control('westMode','west','WEST-DCI coherent line profile','zr',
      option('zr',formatLabels.zr),
      option('open',formatLabels.open),
      option('shaped',formatLabels.shaped)),
    control('westFrequency','west','WEST-DCI carrier frequency','pilot',
      option('pilot',pilotCarrier+' · assigned pilot slot'),
      option('spare','192.95 THz · unprovisioned on the pilot add/drop')),
  ],
  diagnostics:[
    diagnostic('line-monitor','west-line','Read the channel plan and measure both line terminals',state=>
      pilotInBand(state)
        ? `The fixed pilot filters pass ${pilotCarrier} in both directions. Per-channel power at the router drops is −8.7 dBm west and −9.2 dBm east, in the pilot’s expected range. The ${neighborCarrier} channel is present independently.`
        : `The east carrier at ${pilotCarrier} still reaches the west drop. The west laser is set to 192.95 THz, outside its fixed add filter, so the west pilot carrier is absent at the east drop. The ${neighborCarrier} channel is still present.`),
    diagnostic('west-optics','west','Read the active optics-controller settings',state=>
      `WEST-DCI optics 0/0/0/12: QDD-400G-ZRP-S, 1 × 400GbE, 16-QAM, ${formatLabels[state.westMode]}, carrier ${pilotInBand(state) ? pilotCarrier : '192.95 THz'}.`),
    diagnostic('east-reference','east','Confirm the east reference and receive state',state=>
      `EAST-DCI optics 0/0/0/12: QDD-400G-ZRP-S, 1 × 400GbE, 16-QAM, ${formatLabels.open}, carrier ${pilotCarrier}. `+
      (pilotInBand(state) ? 'An incoming carrier is measured at −9.2 dBm.' : 'The expected incoming pilot carrier is absent.')),
    diagnostic('dsp-window','test','Read both coherent DSPs for a current 30-second FEC window',state=>{
      if (!pilotInBand(state)) return 'No bidirectional pilot carrier at the assigned slot. No valid end-to-end coherent FEC window.';
      if (!pilotReady(state)) {
        const mismatch = state.westMode==='zr'
          ? 'The west 400ZR/cFEC setting differs from the east OpenZR+/oFEC setting.'
          : 'Both ends select oFEC. The west Cisco ZR+ profile uses DAC 1x1.25 while the east OpenZR+ reference uses DAC 1x1.';
        return `Both pilot drops have optical power. ${mismatch} Without usable receive frame lock, the FEC window is invalid for acceptance.`;
      }
      return 'Both coherent receivers are locked using oFEC. Valid 30-second windows: pre-FEC BER was 7.8 × 10⁻⁴ west and 9.1 × 10⁻⁴ east. Post-FEC BER and uncorrectable codewords were zero in both directions.';
    }),
    diagnostic('pilot-traffic','test','Send traffic in both directions on the pilot interface',state=>
      pilotReady(state)
        ? 'Both pilot interfaces report 400GbE up. A 60-second test at 50 Gb/s in each direction completes with zero frame loss and no new Ethernet CRC errors.'
        : 'The pilot interface is unavailable for a bidirectional test. The tester stays bound to the pilot port, so it cannot use the other wavelength.'),
    diagnostic('neighbor-traffic','neighbor','Check the existing wavelength’s service counters and traffic',()=>
      `The ${neighborCarrier} service remains up on its assigned ports. The comparison probe completes in both directions. Loss-of-frame and uncorrectable codeword counters do not increase in this window.`),
  ],
  checks:[
    check('initial-evidence','Explain the initial failure with the optical and line-format evidence',(_state,history)=>
      observed(history,state=>pilotInBand(state) && state.westMode==='zr','line-monitor','west-optics','east-reference','dsp-window'),
      'The assigned carrier reaches both drops. The west 400ZR/cFEC format is incompatible with the east OpenZR+/oFEC setting.',
      'In the original west 400ZR state, record both optics controllers, the channel monitor, and the invalid coherent receive window.'),
    check('line-lock','Confirm the assigned slot, matching configuration, and fresh FEC results',(state,history)=>
      pilotReady(state) && observedCurrent(history,'line-monitor','west-optics','east-reference','dsp-window'),
      'Both endpoints use the approved wavelength and OpenZR+ format. Each receiver reports a valid DSP window with zero uncorrectable codewords.',
      'Match the west carrier and OpenZR+ profile to the east reference. Refresh the channel monitor, both endpoint readings, and the coherent DSP window.'),
    check('pilot-service','Verify bidirectional traffic on the new interface',(state,history)=>
      pilotReady(state) && observedCurrent(history,'pilot-traffic'),
      'The single 400GbE pilot interface passes the bidirectional test at the approved load.',
      'After the final settings take effect, run a fresh test bound to the pilot interface.'),
    check('neighbor-scope','Verify the neighboring service before and after the change',(state,history)=>
      pilotReady(state) && observed(history,reading=>pilotInBand(reading) && reading.westMode==='zr','neighbor-traffic') &&
        observedCurrent(history,'neighbor-traffic'),
      'The adjacent wavelength passed independent traffic and error checks before and after the pilot change.',
      'Sample the existing service in the original west 400ZR state and repeat the check after the pilot is ready.'),
  ],
  resources:[
    {label:'Cisco 8000 coherent optics platform and DSP support',url:'https://www.cisco.com/c/en/us/td/docs/iosxr/cisco8000/optics-hardware/optics-and-hardware-configuration-guide-cisco8000/configuring-400g-optics-overview/400g-digital-coherent-qsfp-dd-optical-modules.html'},
    {label:'Cisco 8000 supported coherent line formats',url:'https://www.cisco.com/c/en/us/td/docs/iosxr/cisco8000/optics-hardware/optics-and-hardware-configuration-guide-cisco8000/configuring-400g-optics-overview/traffic-configuration.html'},
    {label:'Cisco NCS 1010 deployment guide for ZR and ZR+ channels',url:'https://www.cisco.com/c/en/us/td/docs/optical/ncs1010/77x/deployment/guide/b-ncs1010-deployment-guide.html'},
  ],
});
