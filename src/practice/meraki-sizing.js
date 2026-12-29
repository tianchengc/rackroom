import { check, control, diagnostic, healthyIf, lab, link, node, option as o } from './define.js';

const demand = {internet:720,vpn:480};
const minimum = {internet:demand.internet*1.25,vpn:demand.vpn*1.25};

const candidates = {
  mx85:{
    firewall:1000, prevention:500, detection:1000, vpn:1000,
    pilot:{prevention:{internet:455,vpn:570}, detection:{internet:920,vpn:615}},
  },
  mx95:{
    firewall:3000, prevention:1500, detection:2000, vpn:2500,
    pilot:{prevention:{internet:995,vpn:660}, detection:{internet:1080,vpn:695}},
  },
  mx105:{
    firewall:5000, prevention:2000, detection:2500, vpn:3500,
    pilot:{prevention:{internet:1120,vpn:725}, detection:{internet:1190,vpn:760}},
  },
};

function meetsDemand({internet,vpn}) {
  return internet>=minimum.internet && vpn>=minimum.vpn;
}

const smallestCandidate = Object.entries(candidates).find(([,spec]) =>
  meetsDemand({internet:spec.prevention,vpn:spec.vpn}) && meetsDemand(spec.pilot.prevention))[0];
const pilotRates = state => candidates[state.platform].pilot[state.security];
const carryingLoad = state => state.traffic==='mixed';

function provedMixedLoad(state,history) {
  const lastDesignChange = history.findLastIndex(event => ['platform','security'].includes(event.controlId));
  return state.security==='prevention' && meetsDemand(pilotRates(state)) &&
    history.slice(lastDesignChange+1).some(event => event.diagnosticId==='pilot-result' && carryingLoad(event.state));
}

export const merakiSizing = lab({
  id:'meraki-branch-sizing',
  area:'Meraki branches',
  title:'Size a secure branch edge with a mixed-load pilot',
  summary:'Compare firewall, prevention, and VPN throughput, then test the two traffic classes together.',
  ticket:'Size a Meraki MX for an expanding branch. Forecast simultaneous peaks of 720 Mb/s of inspected Internet traffic and 480 Mb/s of Auto VPN traffic. Select the smallest MX on the shortlist that meets both targets with 25% headroom, then record a representative mixed-load pilot.',
  constraints:[
    'Keep intrusion prevention enabled. Detection mode alerts but does not block the traffic.',
    'Use the separate Cisco benchmark columns to shortlist candidates. Validate simultaneous performance with the simulated pilot before choosing a model.',
    'The candidate is on an isolated bench. Leave the traffic generator idle after capturing the loaded result.',
  ],
  level:'Architect',kind:'Design',minutes:12,
  nodes:[
    node('generator','TRAFFIC-LAB','Isolated traffic generator'),
    node('edge','PILOT-MX','Candidate MX security appliance','mx'),
    node('internet','WEB-TEST','Inspected Internet service'),
    node('hub','HUB-TEST','Auto VPN peer and private test service','mx'),
  ],
  links:[
    link('generator','edge','Mixed branch traffic'),
    link('edge','internet','Direct Internet with inspection',healthyIf(state =>
      !carryingLoad(state) || pilotRates(state).internet>=minimum.internet)),
    link('edge','hub','Auto VPN return path',healthyIf(state =>
      !carryingLoad(state) || pilotRates(state).vpn>=minimum.vpn)),
  ],
  controls:[
    control('platform','edge','Candidate appliance','mx85',...Object.keys(candidates).map(id=>o(id,id.toUpperCase()))),
    control('security','edge','Intrusion protection','prevention',
      o('prevention','Prevention · block threats'),o('detection','Detection · alert only')),
    control('traffic','generator','Traffic replay','idle',
      o('idle','Idle'),o('mixed','Concurrent Internet and Auto VPN load')),
  ],
  diagnostics:[
    diagnostic('forecast','generator','Read the forecast and required headroom',()=>[
      'Forecast peak: Internet '+demand.internet+' Mb/s and Auto VPN '+demand.vpn+' Mb/s.',
      'Pilot acceptance with 25% headroom: at least '+minimum.internet+
        ' Mb/s Internet and '+minimum.vpn+' Mb/s Auto VPN at the same time.',
    ].join('\n')),
    diagnostic('published-ratings','edge','Read the Cisco sizing benchmarks',state=>{
      const {firewall,prevention,detection,vpn} = candidates[state.platform];
      return [
        state.platform.toUpperCase()+' · MX 26.1.x · enterprise traffic mix',
        'Basic firewall '+firewall+' Mb/s. Advanced Security prevention '+prevention+' Mb/s, detection '+detection+' Mb/s.',
        'VPN '+vpn+' Mb/s. These are separate benchmark results.',
      ].join('\n');
    }),
    diagnostic('pilot-result','generator','Record throughput for both traffic classes',state=>{
      if (!carryingLoad(state)) return 'Idle sample. Run the concurrent traffic replay to measure branch capacity.';
      const {internet,vpn} = pilotRates(state);
      return [
        'Simulated pilot · '+state.platform.toUpperCase()+' · '+state.security+' mode',
        'Delivered concurrently: '+internet+' Mb/s inspected Internet; '+vpn+' Mb/s Auto VPN.',
      ].join('\n');
    }),
  ],
  checks:[
    check('platform','Select the smallest appliance that meets the branch targets',state=>state.platform===smallestCandidate,
      'The selected model is the lowest tier on the shortlist that meets both targets with prevention enabled.',
      'Compare the prevention rating, the VPN rating, and the loaded pilot. Choose the smallest qualifying model.'),
    check('security','Keep intrusion prevention enabled',state=>state.security==='prevention',
      'The final design keeps prevention and blocks matching threats.',
      'Use prevention mode for both the pilot and the final design.'),
    check('pilot','Record a passing mixed-load pilot on the final design',provedMixedLoad,
      'The pilot recorded both targets concurrently on the selected appliance with prevention enabled.',
      'Run the concurrent replay and record its results after the final model or security change.'),
    check('cleanup','Return the bench to idle',state=>!carryingLoad(state),
      'The generator is idle and the loaded reading stays in the activity log.',
      'Stop the test traffic after you record a passing sample.'),
  ],
  resources:[{
    label:'Cisco Meraki MX sizing guide and mixed-traffic benchmarks',
    url:'https://documentation.meraki.com/SASE_and_SD-WAN/MX/Design_and_Configure/Architectures_and_Best_Practices/MX_Sizing_Guide_%26_Principles',
  }],
});
