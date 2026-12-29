import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const reference = 'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/gigabit-ethernet-gbic-sfp-modules/datasheet-c78-366584.html';
const ready = state=>state.localOptic==='bx-u' && state.strand==='service';
const optics = {
  'bx-d':'GLC-BX-D · transmit 1490 nm, receive 1310 nm',
  'bx-u':'GLC-BX-U · transmit 1310 nm, receive 1490 nm',
  'lx':'GLC-LH-SMD · duplex 1000BASE-LX/LH',
};

export const ethernetBidiLinkLab = lab({
  id:'ethernet-bx10-strand',area:'Ethernet optics and cabling',level:'Associate',kind:'Incident',minutes:10,
  title:'Recover a 1 GbE BiDi link over one fiber strand',
  summary:'Identify the fixed far-end wavelength pair, choose the complementary local module, and reconnect the approved single fiber.',
  ticket:'A building meter gateway stopped reporting after its closet SFP was replaced. The central switch remains accessible, and the closet jumper is parked for testing. Recover the meter’s Ethernet uplink on the documented single-mode strand and verify that the other building service remains available.',
  constraints:[
    'The fixed central optic is a 1000BASE-BX10 module. Use the one assigned G.652 single-mode strand over the 4 km route. The tested span loss is 4.7 dB and is within this circuit’s approved budget.',
    'Select a local module for the recorded central wavelengths. Reconnect the simplex LC jumper to the assigned service cross-connect and leave the separate reference circuit as found.',
  ],
  nodes:[
    node('meter','METER GATEWAY','Sends a fresh building meter reading over the affected uplink'),
    node('local','CLOSET SFP','Replaceable local transceiver in a supported 1 GbE host cage','sfp'),
    node('frame','CLOSET FIBER FRAME','Assigned service strand and isolated parking position'),
    node('far','CENTRAL SFP','Fixed transceiver at the far side of the documented span','glc-bx-d'),
    node('collector','METER COLLECTOR','Records new meter sequence numbers'),
    node('control','REFERENCE BUILDING','Uses a separate fiber circuit and the same service'),
  ],
  links:[
    link('meter','local','Existing building LAN'),
    {...link('local','frame','Simplex LC at maintenance park',()=> 'down'),connected:state=>state.strand==='parked'},
    {...link('local','frame','Assigned single-mode strand · J07',upIf(ready)),connected:state=>state.strand==='service'},
    link('frame','far','4 km single-mode fiber with measured 4.7 dB loss',upIf(ready)),
    link('far','collector','Central Ethernet transport'),
    link('control','collector','Independent reference circuit'),
  ],
  controls:[
    control('localOptic','local','Local 1 GbE optic','bx-d',
      option('bx-d','GLC-BX-D · 1490 nm transmit'),option('bx-u','GLC-BX-U · 1310 nm transmit'),option('lx','GLC-LH-SMD · duplex LX/LH')),
    patchCable('strand','frame','Closet simplex LC jumper','parked','fiber-simplex',
      option('parked','P01 · Maintenance park'),option('service','J07 · Building meter strand')),
  ],
  diagnostics:[
    diagnostic('central-optic','far','Read the central optic and wavelength label',()=>
      '1000BASE-BX10-D, PID GLC-BX-D. The optic transmits on 1490 nm and receives on 1310 nm. One simplex LC port carries both directions.'),
    diagnostic('local-optic','local','Read the installed local module and current link',state=>
      optics[state.localOptic]+'. '+(ready(state) ? 'The local interface is up at 1 GbE.' : 'The local interface is down.')),
    diagnostic('strand-plan','frame','Compare the physical plant label and loss record',state=>
      'J07 is the approved 4 km G.652 strand, with a measured insertion loss of 4.7 dB. The jumper is '+
      (state.strand==='service' ? 'seated at J07.' : state.strand==='parked' ? 'in the isolated P01 parking position.' : 'unplugged.')),
    diagnostic('duplex-service','collector','Read both links and send a new meter sample',state=>{
      if (ready(state)) return 'Both ports report an up 1 GbE link. Central receives the closet’s 1310 nm transmission and the closet receives the central 1490 nm transmission. The collector acknowledges new reading 18462.';
      if (state.strand!=='service') return 'No meter reply. The simplex jumper does not reach the approved building strand.';
      return state.localOptic==='bx-d' ? 'Both ends transmit 1490 nm and listen for 1310 nm. The receivers do not recover a usable signal and no new reading arrives.' :
        'The duplex LX/LH module needs separate transmit and receive fibers. The assigned strand and central module use BX10, and no reading arrives.';
    }),
    diagnostic('reference','control','Request a new reading from the other building',()=>
      'The reference building delivers a new reading through its existing independent connection.'),
  ],
  checks:[
    check('baseline','Identify the strand and the original wavelength mismatch',(_state,history)=>
      ['central-optic','local-optic','strand-plan'].every(id=>history.some(event=>
        event.diagnosticId===id && event.state.localOptic==='bx-d' && event.state.strand==='parked')),
      'The original pair used the same WDM wavelengths at both ends. The approved fiber and its measured loss were identified.',
      'Capture the local, central, and strand evidence while the original optic and parking arrangement are still present.'),
    check('pair','Verify the complementary optic on the correct strand',(state,history)=>
      ready(state) && observedAfterChange(history,'local-optic','strand-plan'),
      'The closet module’s wavelengths complement the central optic and the patch uses the approved single strand.',
      'Install the matching local optic, reattach J07, then refresh the local interface and strand readings.'),
    check('service','Verify fresh readings from both buildings',(state,history)=>
      ready(state) && observedAfterChange(history,'duplex-service','reference'),
      'The restored bidirectional link carries a new meter sample, and the separate reference building also reports.',
      'Send fresh samples from the restored and independent reference paths after the final change.'),
  ],
  resources:[{label:'Cisco 1000BASE-BX10 wavelength pairs and fiber specifications',url:reference}],
});

function observedAfterChange(history,...ids) {
  const after = history.slice(history.findLastIndex(event=>event.controlId)+1);
  return ids.every(id=>after.some(event=>event.diagnosticId===id));
}
