import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const candidates = {
  'c9200cx-12t-2x2g':{label:'C9200CX-12T-2X2G',ports:12,budget:0,rate:10,routed:true},
  'c9200cx-8p-2x2g':{label:'C9200CX-8P-2X2G',ports:8,budget:240,rate:10,routed:true},
  'c1000-16p-2g-l':{label:'C1000-16P-2G-L',ports:16,budget:120,rate:1,routed:false},
  'c9200cx-12p-2x2g':{label:'C9200CX-12P-2X2G',ports:12,budget:240,rate:10,routed:true},
};
const endpointGroups = [
  {label:'Wireless AP',ports:1,watts:30},
  {label:'Room camera',ports:1,watts:30},
  {label:'IP phones',ports:2,watts:15.4},
  {label:'Badge reader',ports:1,watts:15.4},
  {label:'Wired workstations',ports:2,watts:0},
];
const activePorts = endpointGroups.reduce((total,group)=>total+group.ports,0);
const allocatedWatts = endpointGroups.reduce((total,group)=>total+(group.ports*group.watts),0);
const sparePorts = 2;
const reserveWatts = 30;
const requiredWatts = allocatedWatts+reserveWatts;
const approvedRate = 10;
const approvedJumper = 'sr10';
const approvedRole = 'routed';

function chassisFacts(model) {
  return model.label+' · '+model.ports+' access ports · '+model.budget+' W PoE · '+model.rate+
    'G optical uplink · '+(model.routed ? 'OSPF routed access with Network Essentials' : 'Layer 2 campus access');
}

function shortages(model) {
  const problems = [];
  if (model.ports < activePorts+sparePorts) problems.push('Only '+(model.ports-activePorts)+' spare access port remains. The plan requires '+sparePorts+'.');
  if (model.budget < allocatedWatts) problems.push('Endpoint power is insufficient. The staged load needs '+allocatedWatts.toFixed(1)+' W.');
  else if (model.budget < requiredWatts) problems.push('Only '+(model.budget-allocatedWatts).toFixed(1)+' W remains after allocation. The plan requires '+reserveWatts+' W in reserve.');
  if (model.rate < approvedRate) problems.push('The SFP uplink is limited to 1G. The approved distribution peer is 10GBASE-SR.');
  if (!model.routed) problems.push('This platform does not support the required OSPF routed-access profile.');
  return problems;
}

function capacity(state) {
  const model = candidates[state.chassis];
  if (!model) return 'Select a candidate chassis at the design bench to calculate spare ports and PoE reserve.';
  const problems = shortages(model);
  const assessment = problems.length ? problems : [
    (model.ports-activePorts)+' spare access ports after patching.',
    (model.budget-allocatedWatts).toFixed(1)+' W PoE reserve after all PSE allocations.',
    'The staged optical pair and routed-access feature set meet the room requirements.',
  ];
  return [chassisFacts(model),...assessment].join('\n');
}

function opticalCarrier(state) {
  const rate = candidates[state.chassis]?.rate;
  return (state.jumper===approvedJumper && rate===approvedRate) || (state.jumper==='sx1' && rate===1);
}

function routeReady(state) {
  return state.jumper===approvedJumper && opticalCarrier(state) && state.role===approvedRole && candidates[state.chassis].routed;
}

function routedPath(state) {
  const model = candidates[state.chassis];
  if (!model) return 'The rehearsal has no chassis installed.';
  if (!state.jumper || state.jumper==='park') return 'The far end has no live optical peer. No routes are exchanged.';
  if (!opticalCarrier(state)) return 'The staged '+model.rate+'G optic and the selected distribution optic have different line rates. Link is down.';
  if (state.jumper==='sx1') return 'The 1G optical link is up in the isolated switching bay. Its port has no routed campus peer.';
  if (state.role==='bridged') return 'The 10G optical link is up. The candidate sends VLAN trunks to a Layer 3 distribution port. No OSPF neighbor or remote service routes appear.';
  return '10GBASE-SR link up. Point-to-point OSPF neighbor 198.51.100.0 is FULL, and distribution has learned the room prefixes.';
}

function roomServices(state) {
  const model = candidates[state.chassis];
  if (!model) return 'The room endpoints are staged. Choose a chassis to run the rehearsal.';
  if (model.budget < allocatedWatts) return 'The access ports carry data, but the selected model cannot power the staged PoE endpoints. The AP, camera, phones and badge reader failed to start.';
  if (!routeReady(state)) return 'All five PoE endpoints start. Fresh campus service checks failed: '+routedPath(state);
  return 'A wireless client joined and obtained a new lease. The recorder opened a new camera stream. Both phones registered and completed a two-way test call. The badge reader reported a fresh event and both workstations retrieved the room timetable.';
}

function readAll(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

export const catalystCompactRefreshLab = lab({
  id:'catalyst-compact-refresh',area:'Compact campus and building edge',level:'Architect',kind:'Design',minutes:14,
  title:'Design and rehearse a compact classroom access refresh',
  summary:'Size the replacement for real endpoint power and growth, then rehearse the optical routed handoff and verify room services.',
  ticket:'The training centre plans to retire a Catalyst 2960-C room switch. The new classroom needs faster service and spare capacity for future devices. Inventory the existing room and planned load, select a replacement from the shortlist, then rehearse the proposed handoff while the original room remains in service.',
  constraints:[
    'The approved room design uses a fanless AC-powered switch, seven endpoint outlets and two free access ports. Add a 30 W PoE reserve above the sum of switch-side power allocations. Use the equipment schedule for each endpoint’s allocation.',
    'The new demarcation is a 10GBASE-SR duplex multimode connection over OM3. Distribution supplies a preconfigured routed link with a point-to-point OSPF peer. The rehearsal profile places the room VLAN gateways on the candidate switch.',
    'Place a baseline call from the original classroom before staging a candidate. Compare the shortlist at the bench and move only the rehearsal fiber in the patch field. Test the new room services and place a fresh call from the original classroom after the rehearsal.',
  ],
  nodes:[
    node('original','EXISTING CLASSROOM','WS-C2960C-8PC-L · current room and reference voice service','ws-c2960c-8pc-l'),
    node('design','DESIGN BENCH','Endpoint schedule, candidate selection and proposed forwarding profile'),
    ...Object.entries(candidates).map(([id,model])=>node(id,model.label,'Candidate chassis · inspect its access, power and uplink interfaces',id)),
    node('panel','REHEARSAL PATCH FIELD','Far-end duplex fiber · staged OM3 drop'),
    node('distribution','DISTRIBUTION HANDOFF','SR-10 OSPF peer and isolated SX-1 switching bay'),
    node('room','REHEARSAL CLASSROOM','Wireless, video, voice, badge reader and wired service tests'),
  ],
  links:[
    link('original','distribution','Existing Layer 2 trunk · dedicated original-room path'),
    ...Object.keys(candidates).flatMap(id=>[
      {...link(id,'panel','Candidate optical uplink',upIf(opticalCarrier)),connected:state=>state.chassis===id},
      {...link(id,'room','Seven staged room outlets'),connected:state=>state.chassis===id},
    ]),
    {...link('panel','distribution','SR-10 · approved 10G routed peer',upIf(opticalCarrier)),connected:state=>state.jumper===approvedJumper},
    {...link('panel','distribution','SX-1 · isolated 1G switching bay',upIf(opticalCarrier)),connected:state=>state.jumper==='sx1'},
  ],
  controls:[
    control('chassis','design','Rehearsal switch',null,option(null,'No chassis selected'),
      ...Object.entries(candidates).map(([id,model])=>option(id,model.label))),
    control('role','design','Distribution handoff profile','bridged',
      option('bridged','Layer 2 trunk · gateways upstream'),option(approvedRole,'Layer 3 routed access · local gateways and OSPF')),
    patchCable('jumper','panel','Rehearsal fiber · distribution end','park','fiber',
      option('park','PARK · passive position'),option('sx1','SX-1 · isolated 1G switching bay'),option(approvedJumper,'SR-10 · 10G routed distribution peer')),
  ],
  diagnostics:[
    diagnostic('original-inventory','original','Confirm the installed classroom switch and current handoff',()=>
      'WS-C2960C-8PC-L · eight Fast Ethernet PoE downlinks, 124 W available PoE, dual-purpose Gigabit uplinks. The existing classroom uses a 1G Layer 2 uplink. Cisco’s last date of support for this PID was October 31, 2025.'),
    diagnostic('reference','original','Place a fresh call on the original classroom phone',()=>
      'The original classroom phone completed a fresh call with two-way audio through its independent access connection.'),
    diagnostic('endpoint-survey','design','Read endpoint counts and switch-side PoE allocations',()=>[
      ...endpointGroups.map(group=>group.label+' · '+group.ports+' port'+(group.ports===1 ? '' : 's')+' · '+group.watts.toFixed(1)+' W each'),
      activePorts+' active ports, '+sparePorts+' required spare ports, '+allocatedWatts.toFixed(1)+' W allocated and '+reserveWatts+' W reserve required.',
    ].join('\n')),
    diagnostic('capacity','design','Evaluate the selected chassis against the room requirements',capacity),
    ...Object.entries(candidates).map(([id,model])=>diagnostic(id+'-spec',id,'Read '+model.label+' capacity and uplink specs',()=>chassisFacts(model))),
    diagnostic('uplink-survey','panel','Survey the two optical patch positions',()=>
      'SR-10 is the approved 10GBASE-SR distribution handoff over duplex OM3. Its peer expects a routed access link. SX-1 uses the same LC connector but reaches an isolated 1GBASE-SX switching bay.'),
    diagnostic('adjacency','distribution','Check optical carrier and the rehearsal OSPF peer',routedPath),
    diagnostic('services','room','Run fresh wireless, video, voice, badge and wired tests',roomServices),
  ],
  checks:[
    check('survey','Record the original room, planned endpoint load and approved optics',(_state,history)=>{
      const firstChange = history.findIndex(event=>event.controlId);
      return readAll(history.slice(0,firstChange<0 ? history.length : firstChange),'original-inventory','endpoint-survey','uplink-survey','reference');
    },
    'The survey identifies the original Fast Ethernet switch, seven active outlets, two spares, and 136.2 W including reserve. The intended campus handoff uses the SR-10 fiber position.',
    'Read the original platform, endpoint schedule, and optical patch survey. Place a baseline call from the original room with no candidate staged.'),
    check('fit','Select a chassis that fits the port, PoE and routed uplink requirements',(state,history)=>{
      const model = candidates[state.chassis];
      const current = history.slice(history.findLastIndex(event=>event.controlId==='chassis')+1);
      return !!model && shortages(model).length===0 && readAll(current,'capacity');
    },'The 12-port PoE+ switch leaves five access ports and 133.8 W of PoE capacity free. Its optical uplink and routing feature set meet the design.',
    'Compare the candidate specifications, select a chassis and run the capacity check at the design bench.'),
    check('handoff','Prove the optical routed handoff and fresh classroom services',(state,history)=>{
      const current = history.slice(history.findLastIndex(event=>event.controlId)+1);
      return routeReady(state) && candidates[state.chassis].budget>=allocatedWatts && readAll(current,'adjacency','services','reference');
    },'The rehearsal reaches its 10G optical peer and exchanges routes. New room service tests pass, and a fresh call from the original room succeeds.',
    'Patch SR-10 and select the routed profile. After the final change, verify distribution adjacency, run the rehearsal room tests and place a new reference call.'),
  ],
  resources:[
    {label:'Cisco Catalyst 2960-C compact hardware and PoE budget',url:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-2960-c-series-switches/data_sheet_c78-639705.html'},
    {label:'Cisco Catalyst 2960-C end-of-life notice',url:'https://www.cisco.com/c/en/us/products/switches/catalyst-2960-c-series-switches/eos-eol-notice-c51-743071.html'},
    {label:'Cisco Catalyst 9200CX compact port and power differences',url:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-9200-series-switches/catalyst-9200cx-architecture-wp.html'},
    {label:'Cisco Catalyst 9200 Series routing and licensing',url:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-9200-series-switches/nb-06-cat9200-ser-data-sheet-cte-en.html'},
    {label:'Cisco Catalyst 1000 Series model, PoE and Gigabit uplink specifications',url:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-1000-series-switches/nb-06-cat1k-ser-switch-ds-cte-en.html'},
  ],
});
