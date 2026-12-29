import { check, control, diagnostic, healthyIf, lab, link, node, option as o, patchCable } from './define.js';

const paired = state => state.reportingLead==='pair-1';
const deployedRelay = state => state.bypass==='pair-1';
const inspecting = state => state.power==='up';
const relayClosed = state => !inspecting(state) && paired(state) && deployedRelay(state);
const reportingPath = state => state.reportingLead!==null && (inspecting(state) || relayClosed(state));

function recentRehearsal(history) {
  const ready = history.findLastIndex(event => event.controlId==='reportingLead' || event.controlId==='bypass');
  const outage = history.findLastIndex(event => event.controlId==='power' && event.value==='down');
  if (outage<=ready) return {before:[],during:[],after:[]};
  const recovery = history.findLastIndex(event => event.controlId==='power' && event.value==='up');
  return {
    before:history.slice(ready+1,outage).filter(event => event.state && inspecting(event.state)),
    during:history.slice(outage+1,recovery>outage ? recovery : undefined),
    after:recovery>outage ? history.slice(recovery+1) : [],
  };
}

function saw(events,id) {
  return events.some(event => event.diagnosticId===id);
}

export const isa3000BypassRehearsalLab = lab({
  id:'isa3000-hardware-bypass-rehearsal',area:'Industrial networks',
  title:'Rehearse ISA3000 hardware bypass and return to inspection',
  summary:'Patch a historian path onto a real copper bypass pair and verify both reporting continuity and restored firewall inspection.',
  ticket:'A cabinet test requires the historian to reconnect if its ISA3000 loses power. At present, the copper cables land on two different relay pairs. Repatch the reporting lead, deploy automatic power-fail bypass on the approved pair, and compare what happens while the firewall is unpowered and after inspection returns.',
  level:'Professional',kind:'Change',minutes:14,
  constraints:[
    'The isolated rehearsal cabinet uses the all-copper ISA3000 in transparent mode. Cell-side copper is fixed on Gi1/1. The reporting-side lead currently lands on Gi1/4. Attach it to Gi1/2 to use relay pair 1/1–1/2.',
    'Both switches use approved access ports in the reporting network. The current and reserved firewall interfaces are already in its bridge group. Deploy bypass for the chosen pair using the power-down Enable setting so it releases automatically when the firewall finishes booting.',
    'A separate boundary enforces the reporting segment’s access policy throughout the test. Verify its deny case during the outage. Start a fresh historian request after each transition because an existing connection can drop during relay switchover.',
  ],
  nodes:[
    node('cell','CELL-SW','Industrial Ethernet reporting access port','ie3400'),
    node('firewall','ISA3000','Copper ISA3000 transparent firewall and relay pairs','isa-3000-4c-ftd'),
    node('boundary','ZONE-GATEWAY','Independent boundary policy for the reporting segment'),
    node('historian','HISTORIAN','Approved reporting application probe'),
    node('ops','CABINET-OPS','Separate management and simulated power controls'),
  ],
  links:[
    link('cell','firewall','Copper reporting path · fixed Gi1/1',healthyIf(reportingPath)),
    {...link('firewall','boundary','Copper reporting path · movable lead',healthyIf(reportingPath)),connected:state=>state.reportingLead!==null},
    link('boundary','historian','Independent boundary to historian'),
    link('ops','firewall','Dedicated management interface',healthyIf(inspecting)),
  ],
  controls:[
    patchCable('reportingLead','firewall','Reporting-side copper lead','other','copper',
      o('other','Gi1/4 · current reporting port'),o('pair-1','Gi1/2 · paired with cell-side Gi1/1')),
    control('bypass','firewall','Deployed power-down hardware bypass setting','off',
      o('off','Disabled'),o('pair-1','Enable on copper pair 1/1–1/2'),o('pair-2','Enable on copper pair 1/3–1/4')),
    control('power','ops','Cabinet power rehearsal','up',
      o('up','Power available · firewall boot complete'),o('down','Simulate complete power loss on ISA3000')),
  ],
  diagnostics:[
    diagnostic('port-inventory','firewall','Compare patch labels and deployed relay settings',state=>{
      const outside = paired(state) ? 'Gi1/2' : state.reportingLead==='other' ? 'Gi1/4' : 'unplugged';
      const relay = {off:'disabled','pair-1':'enabled for 1/1–1/2','pair-2':'enabled for 1/3–1/4'}[state.bypass];
      return `Cell-side lead: Gi1/1. Reporting-side lead: ${outside}. Power-down bypass is ${relay}. Both external switch ports belong to the approved access network.`;
    }),
    diagnostic('inspection','ops','Compare firewall and relay state',state=>{
      if (inspecting(state)) return 'ISA3000 management responds. The power-down relay has released. Reporting frames cross the running transparent firewall and active policy.';
      return relayClosed(state)
        ? 'ISA3000 management is offline. The hardware relay bridges Gi1/1 to Gi1/2 at Layer 1. The unpowered firewall cannot inspect the frames.'
        : 'ISA3000 management is offline. No enabled relay connects the two cabled ports.';
    }),
    diagnostic('hist-probe','historian','Start a fresh historian HTTPS request',state=>{
      if (!reportingPath(state)) return 'The historian request fails. There is no usable bridge path through the two cabled ports.';
      return inspecting(state)
        ? 'A fresh historian request returns HTTP 200 through the running ISA3000 policy.'
        : 'A fresh historian request returns HTTP 200 across the physical relay. The new connection uses the independent boundary and receives no inspection from ISA3000.';
    }),
    diagnostic('boundary-policy','boundary','Verify the unrelated office path remains denied',()=>
      'The independent zone gateway permits the approved historian service and denies the simulated office probe to the reporting network.'),
  ],
  checks:[
    check('ready','Verify the correct pair and the inspected baseline',(state,history)=>{
      const {before} = recentRehearsal(history);
      return paired(state) && deployedRelay(state) && saw(before,'port-inventory') && saw(before,'inspection') && saw(before,'hist-probe');
    },'The two leads and power-down setting agree. The historian worked while the firewall was inspecting.',
      'Match the physical pair, deploy its relay setting, and verify the running state and historian before losing power.'),
    check('outage','Verify historian continuity and the independent boundary during power loss',(state,history)=>{
      const {during} = recentRehearsal(history);
      return paired(state) && deployedRelay(state) && saw(during,'inspection') && saw(during,'hist-probe') && saw(during,'boundary-policy');
    },'The historian opened a new connection over the Layer 1 relay. The independent boundary still denied office access.',
      'Simulate power loss and check the relay state, fresh historian request, and the independent deny case.'),
    check('restored','Verify the relay released and inspection resumed',(state,history)=>{
      const {after} = recentRehearsal(history);
      return inspecting(state) && paired(state) && deployedRelay(state) && saw(after,'inspection') && saw(after,'hist-probe');
    },'After startup completed, the relay released and a new historian request crossed the running firewall policy.',
      'Restore power, read the running firewall state, and start a fresh historian request.'),
  ],
  resources:[
    {label:'Cisco ISA3000 power-fail relay behavior and status indicators',url:'https://www.cisco.com/c/en/us/td/docs/security/Firewalls/ISA3000/hardware/b-isa-3000-hardware-installation-guide/m-hardware-bypass.html'},
    {label:'Cisco Secure Firewall Device Manager automatic ISA3000 hardware bypass',url:'https://www.cisco.com/c/en/us/td/docs/security/firepower/760/fdm/fptd-fdm-config-guide-760/fptd-fdm-interfaces.html'},
  ],
});
