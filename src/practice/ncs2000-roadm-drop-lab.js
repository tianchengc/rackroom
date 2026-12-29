import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const roadmGuide = 'https://www.cisco.com/c/en/us/td/docs/optical/ncs2000/123/b-svo-config-guide-r12-3/provision-reconfigurable-optical-add-drop-cards.html';
const passiveGuide = 'https://www.cisco.com/c/en/us/td/docs/optical/spares/ncs/guides/b-optical-modules-ncs2000.html';
const circuitGuide = 'https://www.cisco.com/c/en/us/td/docs/optical/15000r10_0/ncs/network_config/guide/b_ncs_network_configuration/b_ncs_network_configuration_chapter_01001.html';
const onApprovedDrop = state => state.dropLead==='drop08';
const onSpareDrop = state => state.dropLead==='spare07';
const serviceReady = state => onApprovedDrop(state) && state.clientState==='service';

function readCurrent(history,...ids) {
  const lastChange = history.findLastIndex(event => event.controlId);
  return ids.every(id => history.slice(lastChange+1).some(event => event.diagnosticId===id));
}

export const ncs2000RoadmDropLab = lab({
  id:'ncs2000-roadm-selective-drop',area:'Optical transport operations',level:'Professional',kind:'Change',minutes:12,
  title:'Restore one local wavelength drop at an NCS 2000 ROADM',
  summary:'Trace a live channel to its assigned add/drop branch, move one duplex jumper, and verify both the local Ethernet service and an express channel to a different site.',
  ticket:'A new pilot Ethernet circuit stopped at the Midtown optical site after its local transponder was replaced. The west span still carries both the pilot and a separate channel that continues east. Use the optical monitor and circuit records to find the correct local add/drop pair, restore only the pilot, and verify the express channel independently.',
  constraints:[
    'The Cisco NCS 2000 ROADM, a reconfigurable optical add/drop multiplexer, is already provisioned. Its west SMR20 FS degree sends the pilot wavelength toward the local fan-out. The east degree carries the through service. All wavelengths and measurements are simulated.',
    'The approved patch is one duplex LC jumper from the Midtown pilot transponder to its assigned fan-out pair. The MPO trunks, wavelength plan, and express service are outside this change.',
    'Return the pilot client port to the in-service state after verifying its assigned optical pair. Check the west-to-Midtown Ethernet service in both directions.',
  ],
  nodes:[
    node('west','WEST TERMINAL','West transponder with active pilot and through channels','ncs2000'),
    node('roadm','MIDTOWN ROADM','Cisco NCS 2006 shelf with west and east line degrees','ncs2006-sa'),
    node('fanout','MIDTOWN OPTICAL FAN-OUT','LC duplex circuit pairs on the local add/drop branch','ncs2k-mf-mpo-16lc'),
    node('local','PILOT TRANSPONDER','Midtown pilot line jumper and Ethernet client handoff','ncs2000'),
    node('east','EAST TERMINAL','Independent through service on the same west span','ncs2000'),
    node('client','MIDTOWN CLIENT','Service endpoint for the West ↔ Midtown pilot'),
  ],
  links:[
    link('west','roadm','West span · 193.10 and 193.20 THz'),
    link('roadm','east','Express service · 193.20 THz'),
    link('roadm','fanout','SMR20 FS EXP 8 · assigned local add/drop'),
    {...link('fanout','local','Pair F07 · spare',()=> 'down'),connected:onSpareDrop},
    {...link('fanout','local','Pair F08 · 193.10 THz'),connected:onApprovedDrop},
    link('local','client','Pilot Ethernet client service',upIf(serviceReady)),
  ],
  controls:[
    patchCable('dropLead','local','Pilot transponder duplex LC jumper','spare07','fiber',
      option('spare07','F07 · spare pair'),option('drop08','F08 · reserved pair')),
    control('clientState','local','Pilot Ethernet client port administrative state','held',
      option('held','OOS,DSBLD · out of service'),
      option('service','IS · in service')),
  ],
  diagnostics:[
    diagnostic('incoming-spectrum','roadm','Read per-channel power and the saved ROADM route',()=>
      'West LINE-RX carries 193.10 THz at −9.5 dBm and 193.20 THz at −9.3 dBm. Circuit record: 193.10 THz uses the Midtown local add/drop branch on west EXP 8. 193.20 THz continues through the east degree.'),
    diagnostic('fanout-map','fanout','Read the fan-out wiring record and circuit label',()=>
      'The shared MPO breakout is installed. LC pair F08 maps to west EXP-TX 8 into the local receiver and EXP-RX 8 for the return add. F07 is reserved as a spare and carries neither pilot direction.'),
    diagnostic('local-receive','local','Read the pilot line receiver and Ethernet admin state',state=>{
      if (!state.dropLead) return 'The pilot duplex jumper is unplugged. No optical signal reaches the transponder.';
      const admin = state.clientState==='held' ? 'out of service (OOS,DSBLD)' : 'in service (IS)';
      if (!onApprovedDrop(state)) return 'The pilot receiver reports loss of signal on F07. The Ethernet client port is '+admin+'.';
      return 'The pilot line receiver detects 193.10 THz at −12.0 dBm on F08, within the pilot acceptance range. The Ethernet client port is '+admin+'.';
    }),
    diagnostic('pilot-traffic','client','Run the West ↔ Midtown Ethernet service test',state=>{
      if (!onApprovedDrop(state)) return 'There is no working optical path for the pilot. No bidirectional Ethernet test frames are received.';
      if (state.clientState==='held') return 'The pilot line side has optical signal. The local Ethernet port is still administratively held and the test frames do not reach the client.';
      return 'West and Midtown each receive 10,000 of 10,000 test frames. The Ethernet service is using the two fibers of the approved pilot add/drop pair.';
    }),
    diagnostic('through-traffic','east','Verify the independent west-to-east express service',()=>
      'The east terminal confirms the expected 193.20 THz express channel. It receives all 10,000 continuity-test frames from West on its established service.'),
  ],
  checks:[
    check('drop-path','Confirm the pilot wavelength reaches the correct local receiver',(state,history)=>
      onApprovedDrop(state) && readCurrent(history,'incoming-spectrum','fanout-map','local-receive'),
      'The input spectrum, assigned fan-out pair, and transponder receiver all identify the restored pilot wavelength.',
      'Compare the live spectrum with the circuit and patch records, then inspect the transponder on the final pair.'),
    check('client-service','Verify the pilot Ethernet service in both directions',(state,history)=>
      serviceReady(state) && readCurrent(history,'pilot-traffic'),
      'West and Midtown exchange test frames through the restored pilot Ethernet circuit.',
      'Return the local client port to service on the correct optical path and run the bidirectional Ethernet test.'),
    check('express-scope','Verify the express channel independently after the pilot change',(_state,history)=>
      readCurrent(history,'through-traffic'),
      'The separate channel still crosses Midtown to East with service continuity.',
      'Repeat the express-channel check at East after applying the last pilot change.'),
  ],
  resources:[
    {label:'Cisco NCS 2000 ROADM line cards and SMR20 FS port roles',url:roadmGuide},
    {label:'Cisco NCS 2000 passive optical fan-out modules',url:passiveGuide},
    {label:'Cisco NCS 2000 optical circuits and port service states',url:circuitGuide},
  ],
});
