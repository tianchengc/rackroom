import { check, control, diagnostic, lab, link, node, option as o, patchCable, upIf } from './define.js';

const platforms = {
  'c8200-1n-4t': {rack:1,optical:1,sm:0,supplies:1},
  'c8300-1n1s-6t': {rack:1,optical:1,sm:1,supplies:2},
  'c8300-1n1s-4t2x': {rack:1,optical:10,sm:1,supplies:2},
  'c8300-2n2s-4t2x': {rack:2,optical:10,sm:2,supplies:2},
};

function suitable(state) {
  const {rack,optical,sm,supplies} = platforms[state.platform];
  return rack===1 && optical===10 && sm>=1 && supplies===2;
}

function powered(state) {
  if (state.outage !== 'feed-a') return true;
  return state.power==='split' && platforms[state.platform].supplies===2;
}

function pilotLink(state) {
  return state.handoff==='candidate' && suitable(state) && powered(state);
}

function provedFailover(history) {
  // A chassis, feed, or cable change means the recorded drill covers an earlier setup.
  const lastBuild = history.findLastIndex(event => ['platform','power','handoff'].includes(event.controlId));
  const drill = history.findLastIndex(event => event.controlId==='outage' && event.value==='feed-a');
  return drill>lastBuild && history.slice(drill+1).some(event => event.diagnosticId==='wan-probe' &&
    event.state.outage==='feed-a' && pilotLink(event.state));
}

export const branchEdgeRefresh = lab({
  id:'branch-edge-refresh',area:'WAN and cloud',title:'Choose and stage a branch WAN edge',
  summary:'Size the router for the real rack, handoff, module, and power feeds. Move a pilot lead and rehearse a feed loss.',
  ticket:'Stage a replacement router for the branch. There is one free rack unit and two independent AC feeds. The pilot circuit requires a built-in 10 Gigabit SFP+ handoff, with a second built-in SFP+ port reserved. The existing approved Service Module must remain in the design.',
  constraints:[
    'Use a chassis that fits the 1 RU space and accepts the approved Service Module. A Network Interface Module bay serves a different purpose.',
    'The provider supplied compatible 10G optics for the pilot. Keep the production customer circuit on the legacy edge during the rehearsal.',
    'Prove the pilot path under normal power and with feed A simulated offline. Restore both feeds when finished.',
  ],
  level:'Architect',kind:'Design',minutes:14,
  nodes:[
    node('candidate','BR-NEW','Catalyst 8200 or 8300 candidate','c8300'),
    node('legacy','BR-OLD','Existing ISR4461 branch edge','isr4461'),
    node('peer','CARRIER-LAB','Pilot carrier handoff'),
    node('feeds','PDU A/B','Independent rack power feeds'),
    node('lan','PILOT-CLIENT','Isolated branch workstation'),
  ],
  links:[
    link('lan','candidate','Isolated test LAN'),
    link('legacy','peer','Existing production carrier path'),
    {...link('legacy','peer','Pilot fiber on legacy edge'),connected:state => state.handoff==='legacy'},
    {...link('candidate','peer','Pilot fiber on candidate',upIf(pilotLink)),connected:state => state.handoff==='candidate'},
    link('feeds','candidate','Chassis power',upIf(powered)),
  ],
  controls:[
    control('platform','candidate','Candidate router','c8200-1n-4t',
      o('c8200-1n-4t','C8200-1N-4T'),o('c8300-1n1s-6t','C8300-1N1S-6T'),
      o('c8300-1n1s-4t2x','C8300-1N1S-4T2X'),o('c8300-2n2s-4t2x','C8300-2N2S-4T2X')),
    patchCable('handoff','peer','Pilot fiber lead','legacy','fiber',
      o('legacy','Legacy pilot port'),o('candidate','Candidate pilot port')),
    control('power','feeds','Candidate PSU inputs','shared',
      o('shared','All installed supplies on feed A'),o('split','One supply per independent feed')),
    control('outage','feeds','Power rehearsal','none',
      o('none','Both feeds live'),o('feed-a','Simulate feed A offline')),
  ],
  diagnostics:[
    diagnostic('rack-audit','candidate','Read candidate capabilities',state => {
      const {rack,optical,sm,supplies} = platforms[state.platform];
      return state.platform.toUpperCase() + ': ' + rack + ' RU, two onboard ' + optical +
        'G optical cages, ' + sm + ' Service Module slots, ' + supplies + ' chassis power supplies.';
    }),
    diagnostic('wan-probe','lan','Measure link speed and probe the remote pilot',state => {
      if (!powered(state)) return 'No pilot replies. The candidate lost chassis power.';
      if (!pilotLink(state)) return 'No pilot replies. Confirm chassis fit, the approved module, and the pilot fiber path.';
      return 'The port reports 10 Gigabit Ethernet. The pilot client reached the remote test service' +
        (state.outage==='feed-a' ? ' with feed A offline.' : ' with both feeds live.');
    }),
  ],
  checks:[
    check('platform-fit','Match the rack, optical, service module, and PSU requirements',suitable,
      'The selected chassis fits one rack unit, accepts the approved module, and has the required built-in optics cages and two supplies.',
      'Inspect the chassis dimensions, native port media, Service Module bays, and chassis power supplies together.'),
    check('power-resilience','Prove the pilot still works when feed A goes offline',
      (state,history) => state.power==='split' && provedFailover(history),
      'The pilot probe succeeded after losing feed A on the final hardware and cable configuration.',
      'Connect the two supplies to separate feeds and run the pilot probe while feed A is simulated down.'),
    check('handoff','Verify the pilot on the replacement with normal power restored',
      state => state.outage==='none' && pilotLink(state),
      'The pilot responds across the replacement’s 10G handoff. Both feeds are live and production remains on the legacy edge.',
      'Move the pilot lead onto the staged chassis and restore normal power.'),
  ],
  resources:[
    {label:'Cisco Catalyst 8200 and 8300 chassis and module ordering guide',
      url:'https://www.cisco.com/c/en/us/products/collateral/routers/catalyst-8300-series-edge-platforms/cat-8300-8200-series-edge-plat-og.html'},
    {label:'Cisco Catalyst 8300 physical and electrical specifications',
      url:'https://www.cisco.com/c/en/us/products/collateral/routers/catalyst-8300-series-edge-platforms/datasheet-c78-744088.html'},
  ],
});
