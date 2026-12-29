import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const crossworkGuide = 'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/crosswork-network-controller/7-2/CNC-Traffic-Engineering/b-cnc-traffic-engineering-7-2/sr-mpls-and-srv6/create-dynamic-sr-mpls-policies-based-on-optimization-intent.html';
const xrGuide = 'https://www.cisco.com/c/en/us/td/docs/iosxr/cisco8000/segment-routing/24xx/configuration/guide/b-segment-routing-cg-cisco8000-24xx/configuring-sr-te-policy.html';
const endpoint = '192.0.2.80';
const circuits = [
  {name:'METRO',id:'metro',cost:10,delay:4,headroom:95,maintenance:true},
  {name:'NORTH',id:'north',cost:15,delay:9.9,headroom:45},
  {name:'SOUTH',id:'south',cost:20,delay:6.5,headroom:75},
];
const metro = circuits[0];
const demand = 60;
const maximumDelay = 8;

function candidate(state) {
  const eligible = state.affinity==='maintenance' ? circuits.filter(path => !path.maintenance) : circuits;
  return eligible.reduce((best,path) => path[state.metric]<best[state.metric] ? path : best);
}

const goldPath = state => state.colorScope==='none' ? metro : candidate(state);
const standardPath = state => state.colorScope==='both' ? candidate(state) : metro;
const ready = state => goldPath(state).id==='south' && state.colorScope==='gold';

function readInitialProfile(history,...ids) {
  return ids.every(id => history.some(entry => entry.diagnosticId===id &&
    entry.state.affinity==='none' && entry.state.metric==='cost' && entry.state.colorScope==='gold'));
}

function readAfterChange(history,...ids) {
  const lastChange = history.findLastIndex(event => event.controlId);
  return ids.every(id => history.slice(lastChange+1).some(entry => entry.diagnosticId===id));
}

export const crossworkSrPolicyLab = lab({
  id:'crosswork-sr-policy-steering',area:'Provider automation',level:'Professional',kind:'Change',minutes:13,
  title:'Steer a Gold service around a reserved maintenance link',
  summary:'Compare TE path metrics in Crosswork, update a scoped SR policy, and prove that the resulting packet path and service meet the change requirements.',
  ticket:'Gold Storage currently crosses METRO, which has a reserved maintenance window. Recompute only its SR-MPLS path from WEST-PE to EAST-PE. The new path must carry the planned load and meet the one-way delay target. Standard traffic sharing the EAST-PE next hop must remain on its normal IGP path while Metro is still up.',
  constraints:[
    'The approved change applies to the PCE-initiated dynamic policy for color 80 and endpoint '+endpoint+'. Color 80 is an attribute on the Gold BGP service route. The separate MAINT-04 affinity is a property of the Metro circuit.',
    'Use the existing MAINT-04 link affinity for exclusion and inspect the already-advertised TE metrics. The change does not authorize taking any links down, modifying IGP metrics, or moving the Standard route onto the Gold policy.',
    'Gold Storage needs '+demand+' Gb/s of available capacity and at most '+maximumDelay+' ms of one-way delay. Check capacity independently of the path metric. The final offered-load test, topology, and counters are all simulated.',
  ],
  nodes:[
    node('controller','CROSSWORK','Topology and dynamic SR-MPLS policy settings','crosswork-automation'),
    node('pce','SR-PCE','Computes the path from the advertised traffic engineering topology','sr-pce'),
    node('head','WEST-PE','IOS XR headend · BGP and installed forwarding paths','8101-32fh'),
    node('metro','METRO','Existing low-cost transit · MAINT-04 affinity','ncs5500'),
    node('north','NORTH','Unrestricted transit · less spare capacity','ncs5500'),
    node('south','SOUTH','Unrestricted transit · sufficient spare capacity','ncs5500'),
    node('tail','EAST-PE','Policy endpoint and both service routes’ BGP next hop','8101-32fh'),
    node('probe','SERVICE TEST','One-way path and offered-load checks for both services'),
  ],
  links:[
    link('controller','pce','Policy intent and topology'),
    link('pce','head','PCEP path installation and reporting'),
    ...circuits.flatMap(path=>[
      link('head',path.id,'Ingress transit link'),
      link(path.id,'tail','Egress transit link'),
    ]),
    link('tail','probe','Gold and Standard service handoffs',healthyIf(ready)),
  ],
  controls:[
    control('affinity','controller','Gold dynamic path affinity constraint','none',
      option('none','No link affinity constraint'),
      option('maintenance','Exclude-any: MAINT-04')),
    control('metric','controller','Gold dynamic path optimization metric','cost',
      option('cost','Minimum TE cost'),
      option('delay','Minimum TE delay')),
    control('colorScope','head','Inbound BGP route color for endpoint '+endpoint,'gold',
      option('gold','Apply color 80 only to Gold Storage'),
      option('both','Apply color 80 to Gold Storage and Standard'),
      option('none','Import both routes without color')),
  ],
  diagnostics:[
    diagnostic('topology','controller','Read advertised links, metrics, and spare capacity',()=>
      'WEST-PE can reach EAST-PE through three live transit paths. Each row gives the full path cost, one-way TE delay, and available headroom.\n'+
        circuits.map(path=>path.name+' · TE cost '+path.cost+' · '+path.delay+' ms · '+path.headroom+' Gb/s'+
          (path.maintenance ? ' · MAINT-04 advertised on the ingress link' : '')).join('\n')),
    diagnostic('preview','pce','Review candidates under the current and proposed constraints',state=>
      'Active computation: '+candidate(state).name+'. Proposed MAINT-04 exclusion removes METRO from consideration. With that exclusion, NORTH minimizes TE cost and SOUTH minimizes TE delay. Check the offered load against the selected path after calculation.'),
    diagnostic('policy','head','Read the active SR-MPLS policy on WEST-PE',state=>{
      const path = candidate(state);
      return 'Color 80 and endpoint '+endpoint+' · PCEP up · dynamic PCE-initiated candidate is active via '+path.name+
        '. Its segment list uses the WEST-PE adjacency toward '+path.name+' and the EAST-PE node SID. This reports the installed policy before checking a service route.';
    }),
    diagnostic('forwarding','head','Compare BGP colors and installed service forwarding',state=>
      'Gold Storage: '+(state.colorScope==='none' ? 'uncolored, IGP via METRO' : 'color 80, uses the installed SR policy via '+goldPath(state).name)+
      '. Standard: '+(state.colorScope==='both' ? 'color 80, uses the installed SR policy via '+standardPath(state).name : 'uncolored, IGP via METRO')+'. Both BGP routes have next hop '+endpoint+'.'),
    diagnostic('gold-probe','probe','Run the Gold offered-load and path test',state=>{
      const path = goldPath(state);
      const delivered = Math.min(path.headroom,demand);
      return 'Gold Storage follows '+path.name+' at '+path.delay+' ms one-way. The fixture delivered '+delivered+' of '+demand+' Gb/s.'+
        (path.maintenance ? ' The path still uses the circuit marked for maintenance.' : '');
    }),
    diagnostic('standard-probe','probe','Verify the Standard route with a separate test flow',state=>
      'Standard reaches EAST-PE via '+standardPath(state).name+'. Its forwarded packets '+(state.colorScope==='both'
        ? 'follow the Gold SR policy because the route also receives color 80.'
        : 'follow the existing IGP path. The route remains uncolored.')),
  ],
  checks:[
    check('baseline','Record the initial policy, forwarding, and available alternatives',(_state,history)=>
      readInitialProfile(history,'topology','preview','forwarding'),
      'The initial service used METRO. The topology and preview identify the constrained alternatives and their limits.',
      'Read Crosswork’s advertised topology, the SR-PCE preview, and WEST-PE’s initial service forwarding before making the change.'),
    check('active-policy','Verify the active policy excludes MAINT-04 and selects the approved path',(state,history)=>
      state.affinity==='maintenance' && state.metric==='delay' && candidate(state).id==='south' &&
      readAfterChange(history,'policy','forwarding'),
      'The installed color-80 policy selects SOUTH with the MAINT-04 exclusion and minimum-delay intent.',
      'Exclude MAINT-04 and select minimum TE delay, then read the active candidate and service routes on WEST-PE.'),
    check('gold-service','Verify Gold meets its load and delay targets on the selected path',(state,history)=>
      state.colorScope!=='none' && !goldPath(state).maintenance && goldPath(state).headroom>=demand &&
      goldPath(state).delay<=maximumDelay && readAfterChange(history,'gold-probe'),
      'The Gold flow meets the offered-load and delay targets without using METRO.',
      'Read which path the Gold route actually uses. Run the offered-load and delay test on the final route.'),
    check('standard-scope','Verify the uncolored Standard service still uses its original path',(state,history)=>
      state.colorScope==='gold' && readAfterChange(history,'standard-probe'),
      'The independently tested Standard route still uses IGP over METRO while that path remains in service.',
      'Keep only Gold Storage colored and run the separate Standard forwarding test.'),
  ],
  resources:[
    {label:'Cisco Crosswork dynamic SR-MPLS policies and affinity constraints',url:crossworkGuide},
    {label:'Cisco IOS XR SR-TE policy and BGP automatic steering',url:xrGuide},
  ],
});
