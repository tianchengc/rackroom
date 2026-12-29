import { check, diagnostic, lab, link, node, option, patchCable } from './define.js';

const hardware = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/embedded/ess3300/hardware/b-cisco-embedded-services-3300-series-switches-hardware-technical-guide/m-interface-connectors.html';
const connected = state => state.readerLead==='x07';

export const ess3300ExpansionLab = lab({
  id:'ess3300-expansion-handoff',area:'Embedded system networking',level:'Associate',kind:'Incident',minutes:10,
  title:'Trace a stopped barcode reader through an ESS3300 expansion board',
  summary:'Match the enclosure’s front jacks to switch interfaces, move a single patch lead, and verify new scans and the adjacent line console.',
  ticket:'After a barcode reader replacement, the front-panel link LED is on but the packaging station sends no new scans to the collector. The ESS3300 main board still forwards the line console traffic. Trace the carrier jack to the expansion-board interface and restore the approved attachment.',
  constraints:[
    'This enclosure’s X labels are assigned by its integrator. Use the carrier harness chart to identify the actual IOS XE interface.',
    'The reader’s approved segment is VLAN 44. X12 belongs to the service bench, and the production switchport and uplink are already configured. Move only the reader’s unpowered Ethernet data lead.',
  ],
  nodes:[
    node('reader','BARCODE READER','Externally powered packaging station reader'),
    node('carrier','ENCLOSURE CARRIER','External jacks routed to the expansion board'),
    node('board','ESS3300 SWITCH','24-port configuration with a 16-port expansion board','ess-3300-24t-con-e'),
    node('access','PLANT ACCESS','Upstream optical handoff carrying the scan and console VLANs','ie3300'),
    node('collector','SCAN COLLECTOR','Records barcode requests and new sequence numbers'),
    node('reference','LINE CONSOLE','Separate production endpoint on a main-board lane'),
  ],
  links:[
    {...link('reader','carrier','X12 · service jack',()=> 'degraded'),connected:state=>state.readerLead==='x12'},
    {...link('reader','carrier','X07 · approved reader jack'),connected:connected},
    link('carrier','board','Expansion J2 network I/O'),
    link('board','access','Main-board fiber uplink carrying VLANs 44 and 62'),
    link('access','collector','Existing routed path to the scan collector'),
    link('reference','board','Independent main-board endpoint in VLAN 62'),
  ],
  controls:[
    patchCable('readerLead','carrier','Barcode reader Ethernet lead','x12','copper',option('x07','X07'),option('x12','X12')),
  ],
  diagnostics:[
    diagnostic('harness-chart','carrier','Read the carrier label-to-interface chart',state=>
      'Carrier assembly B maps X07 to GigabitEthernet2/12 and X12 to GigabitEthernet2/9 through expansion connector J2. The reader lead is '+
      (state.readerLead ? 'on '+state.readerLead.toUpperCase()+'.' : 'unplugged.')),
    diagnostic('port-state','board','Compare link, learned reader MAC, and VLAN on the expansion ports',state=>{
      if (!state.readerLead) return 'Gi2/12 and Gi2/9 show no reader link. Gi2/12 is in access VLAN 44 and Gi2/9 is in access VLAN 90.';
      return connected(state) ? 'Gi2/12 is up and learns the reader MAC in VLAN 44. Gi2/9 is an idle port in service VLAN 90.' :
        'Gi2/9 is up and learns the reader MAC in service VLAN 90. Gi2/12 is configured in VLAN 44 and reports no link.';
    }),
    diagnostic('scan-sequence','collector','Trigger a fresh barcode scan and check receipt',state=>connected(state) ?
      'A new scan from the reader arrives in sequence. The collector records event 5148 and acknowledges the request.' :
      'The collector sees no new scan from this reader. The most recent stored event predates the replacement.'),
    diagnostic('console-probe','reference','Run a fresh line-console request',()=>
      'The main-board line console reaches its existing status service through VLAN 62. The uplink reports no additional errors.'),
  ],
  checks:[
    check('baseline','Correlate the carrier label with the wrong VLAN',(_state,history)=>
      ['harness-chart','port-state'].every(id=>history.some(event=>event.diagnosticId===id && event.state.readerLead==='x12')),
      'The carrier chart and learned reader MAC place the original attachment on the service-bench interface.',
      'Read the carrier chart and compare live learning and VLAN state while the reader is on its original jack.'),
    check('attachment','Verify the approved expansion port and its VLAN',(state,history)=>
      connected(state) && afterPatch(history,'harness-chart','port-state'),
      'The reader is on X07 and the expansion board learns it on Gi2/12 in VLAN 44.',
      'Move the lead to the documented production jack and refresh the carrier and expansion port observations.'),
    check('service','Prove fresh scan delivery and independent console traffic',(state,history)=>
      connected(state) && afterPatch(history,'scan-sequence','console-probe'),
      'The collector accepted a new scan and the separate main-board console still reached its service.',
      'Trigger a new barcode and run the independent console request after the final patch.'),
  ],
  resources:[{label:'ESS3300 main-board and expansion-board connector roles',url:hardware}],
});

function afterPatch(history,...ids) {
  const patch = history.findLastIndex(event=>event.controlId==='readerLead');
  return ids.every(id=>history.slice(patch+1).some(event=>event.diagnosticId===id));
}
