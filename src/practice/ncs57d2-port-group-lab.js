import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const platformGuide = 'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5500/hardware-install/b-ncs5700-hardware-installation-guide-fixed-port/m-ncs-5700-router-overview.html';
const pilotHealthy = state=>state.assignment==='non-quad' && state.fiber==='port64';

export const ncs57d2PortGroupLab = lab({
  id:'ncs57d2-independent-400g',area:'Provider routing operations',level:'Architect',kind:'Change',minutes:11,
  title:'Turn up a 400 GbE pilot without changing a live NCS 5700 port quad',
  summary:'Read the hardware lane plan, assign a native 400 GbE non-quad port, and verify the pilot and three existing 100 GbE services.',
  ticket:'A metro edge router needs one commissioned 400 GbE pilot for an engineered 400ZR circuit. Port 12 appears free, but the other ports in its quad already carry customer traffic. Review the documented front-panel constraints and use a suitable independent port for the pilot.',
  constraints:[
    'The NCS-57D2-18DD-SYS supports four 100 GbE ports per quad or one native 400 GbE port at P0. In native 400 GbE mode, the three other ports in that quad are disabled.',
    'The pilot uses the prevalidated 400ZR optic and line plan. Ports 13–15 carry live 100 GbE services. Port 64 is available independently, and port 65 is reserved for another circuit.',
    'Use the existing assignment and jumper controls in this rehearsal. Verify fresh traffic on the untouched 100 GbE clients as well as the new 400 GbE pilot.',
  ],
  nodes:[
    node('edge','METRO NCS 5700','NCS-57D2-18DD-SYS · live 12–15 quad and independent ports 64 and 65','ncs-57d2-18dd-sys'),
    node('frame','PILOT PATCH PANEL','One designated duplex pilot fiber at the NCS end'),
    node('remote','REMOTE 400ZR','Prevalidated peer, wavelength, and line profile','qdd-400g-zr-s'),
    node('pilot','PILOT SERVICE','Sends a fresh bidirectional Ethernet test through the commissioned path'),
    node('customers','100G CUSTOMER REFERENCES','Three independent existing services through ports 13, 14, and 15'),
  ],
  links:[
    link('customers','edge','Live 100 GbE circuits · P1, P2, and P3 of quad 12–15'),
    {...link('edge','frame','Pilot parked on the affected quad · port 12',()=> 'degraded'),connected:state=>state.fiber==='port12'},
    {...link('edge','frame','Independent pilot port 64 · 400 GbE',upIf(pilotHealthy)),connected:state=>state.fiber==='port64'},
    link('frame','remote','Existing certified 400ZR line plan',upIf(pilotHealthy)),
    link('remote','pilot','Pilot Ethernet application reachability',upIf(pilotHealthy)),
  ],
  controls:[
    {...control('assignment','edge','Pilot 400 GbE interface assignment','none',
      option('none','Keep the current port modes'),option('live-quad','Use native 400 GbE on quad P0 · port 12'),
      option('non-quad','Use native 400 GbE on independent port 64')),
    blockReason:(_state,value)=>value==='live-quad' ? 'Port 12 is P0 of the active quad. This mode would disable ports 13, 14, and 15.' : undefined},
    patchCable('fiber','frame','Metro pilot duplex LC lead','parking','fiber',
      option('parking','P01 · Pilot fiber park'),option('port12','NCS port 12 · quad P0'),option('port64','NCS port 64 · non-quad')),
  ],
  diagnostics:[
    diagnostic('lane-plan','edge','Read the hardware port-group map and allocation',()=>
      'The quad starts at port 12. In 4 × 100 GbE mode all four positions are usable. In native 400 GbE mode port 12 uses the quad and disables 13–15. Ports 64 and 65 are non-quad; port 64 is the available pilot allocation.'),
    diagnostic('references','customers','Run fresh service tests on all three 100 GbE references',()=>
      'Ports 13, 14, and 15 still operate at 100 GbE. Each independent customer service returns a fresh successful response.'),
    diagnostic('port-state','edge','Check the assigned interface, neighbor, and current port modes',state=>{
      if (pilotHealthy(state)) return 'Port 64 is up at native 400 GbE with the approved 400ZR link and line profile. Ports 13–15 remain up in their 100 GbE quad mode.';
      return state.assignment==='non-quad' ? 'Port 64 is configured at native 400 GbE but has no usable pilot receive path on the approved connector.' :
        'The pilot has no assigned 400 GbE interface. The 100 GbE quad is in service.';
    }),
    diagnostic('pilot-traffic','pilot','Run a fresh Ethernet request and return test',state=>pilotHealthy(state) ?
      'New pilot requests and replies pass across port 64. Transmit and receive counters advance on the approved optical handoff without new uncorrectable blocks.' :
      'The pilot fails because the assigned 400 GbE interface and its approved patch are not both operational.'),
  ],
  checks:[
    check('scope','Document the quad constraint and baseline customer traffic',(_state,history)=>
      ['lane-plan','references'].every(id=>history.some(event=>event.diagnosticId===id && event.state.assignment==='none' && event.state.fiber==='parking')),
      'The operator identified the occupied quad, the independent port, and the baseline for all three customers.',
      'Read the allocation and test the existing customers before changing the pilot.'),
    check('interface','Verify the independent 400 GbE port and approved patch',(state,history)=>
      pilotHealthy(state) && current(history,'port-state'),
      'Port 64 is active at 400 GbE, with the pilot on its approved fiber and the live quad still at 100 GbE per port.',
      'Apply the non-quad assignment, move the lead to that port, and verify the operational interfaces.'),
    check('service','Verify pilot traffic and each existing customer circuit',(state,history)=>
      pilotHealthy(state) && current(history,'pilot-traffic','references'),
      'The pilot carries a fresh request and reply and all three separate 100 GbE references still pass.',
      'Repeat the pilot test and each customer reference after the final hardware and patch changes.'),
  ],
  resources:[{label:'Cisco NCS 5700 fixed hardware guide · NCS 57D2 quad and non-quad modes',url:platformGuide}],
});

function current(history,...ids) {
  const after = history.slice(history.findLastIndex(event=>event.controlId)+1);
  return ids.every(id=>after.some(event=>event.diagnosticId===id));
}
