import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const source = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/embedded/ess9300/config/b-cisco-embedded-service-9300-series-switches-configuration-guide/m-ESS9300-overview.html';
const approved = state=>state.management==='ops';

export const ess9300CarrierManagementLab = lab({
  id:'ess9300-carrier-management',area:'Embedded system networking',level:'Professional',kind:'Change',minutes:10,
  title:'Restore operator access after an ESS9300 carrier migration',
  summary:'Identify the new board’s management capabilities, stage an isolated management VLAN from the service console, and prove the workload path still forwards.',
  ticket:'A lab team moved an inspection workload from a custom ESS9300 board to an XMC+ ESS9300 carrier. The optical workload path already passes traffic. The jump host can no longer reach the switch after the integrator copied its former dedicated management settings. Verify the hardware difference and restore the approved operator path from the local service console.',
  constraints:[
    'The integrator wires carrier Ethernet jack CX10 to Gi2/10 for isolated operations access. Its upstream switchport is already in operations VLAN 92.',
    'Use the reviewed VLAN 92 management profile. It sets 192.0.2.19/24 and permits the approved jump host. Leave the optical inspection VLAN 220 and its links in service.',
  ],
  nodes:[
    node('old','PREVIOUS 10X BOARD','Custom-form-factor ESS9300 with an exported management port','ess-9300-10x-e'),
    node('switch','XMC+ ESS9300','Replacement on the VPX3-623 carrier','ess-9300-8x16t-w-a'),
    node('console','LOCAL SERVICE CONSOLE','Local serial access provided by this enclosure’s carrier'),
    node('admin','OPS JUMP HOST','Approved operator source on management VLAN 92'),
    node('camera','INSPECTION SOURCE','Sends an image sample over the rear optical workload path'),
    node('review','REVIEW SERVICE','Confirms new image records and checks workload separation'),
  ],
  links:[
    link('console','switch','Carrier local serial management'),
    link('admin','switch','CX10 → Gi2/10 · operations VLAN 92',healthyIf(approved)),
    link('camera','switch','Fixed optical workload path · VLAN 220'),
    link('switch','review','Inspection sample delivery · VLAN 220'),
  ],
  controls:[
    control('management','console','Reviewed management profile','legacy',
      option('legacy','Previous template · dedicated GigabitEthernet0/0'),
      option('workload','Use inspection VLAN 220 for management'),
      option('ops','Use carrier Gi2/10 and isolated operations VLAN 92')),
  ],
  diagnostics:[
    diagnostic('old-management','old','Compare the previous carrier’s physical management path',()=>
      'The ESS-9300-10X-E site build exported GigabitEthernet0/0 as a dedicated Ethernet management connection. It kept inspection traffic on separate 10 Gigabit Ethernet ports.'),
    diagnostic('carrier-inventory','switch','Read the replacement hardware inventory and carrier map',()=>
      'The ESS-9300-8X16T-W-A partner carrier has switched copper interfaces Gi2/1 through Gi2/10 and no dedicated GigabitEthernet0/0. This enclosure exports Gi2/10 at CX10. The operations cable and VLAN 92 port are present.'),
    diagnostic('active-profile','console','Check management interface state and workload settings',state=>{
      if (approved(state)) return 'CX10 maps to Gi2/10, up in access VLAN 92. The VLAN 92 SVI owns 192.0.2.19 with access scoped to the jump host. Workload forwarding remains on VLAN 220.';
      return state.management==='legacy' ? 'The copied management template refers to GigabitEthernet0/0, which is absent in this carrier. No management SVI is active.' :
        'A management address is active on workload VLAN 220, outside the approved management network.';
    }),
    diagnostic('operator-session','admin','Start a new SSH session from the authorized jump host',state=>approved(state) ?
      'The jump host opens a new SSH session to 192.0.2.19 on VLAN 92 and reads the replacement switch hostname.' :
      'The jump host cannot reach the authorized management address through VLAN 92.'),
    diagnostic('workload-check','review','Submit a new inspection image and probe management from the workload side',state=>
      'The service records a fresh image through VLAN 220. '+(state.management==='workload' ?
        'The review host also reaches the workload-side management listener, which violates the separation requirement.' :
        'The review host cannot reach the management listener from the workload VLAN.')),
  ],
  checks:[
    check('hardware','Compare the old and replacement management paths',(_state,history)=>
      ['old-management','carrier-inventory','active-profile'].every(id=>history.some(event=>event.diagnosticId===id && event.state.management==='legacy')),
      'The comparison shows that the former dedicated management interface does not exist on the replacement carrier.',
      'Read the original build, replacement carrier map, and active profile before applying a change.'),
    check('ops','Verify isolated operations access',(state,history)=>
      approved(state) && afterProfile(history,'active-profile','operator-session'),
      'The isolated VLAN 92 SVI is active and the jump host established a fresh SSH session to the replacement switch.',
      'Install the reviewed management profile, then inspect it and open a new operator session.'),
    check('workload','Verify image delivery and management separation',(state,history)=>
      approved(state) && afterProfile(history,'workload-check'),
      'A new inspection image traverses the unchanged workload path and the workload host cannot reach management.',
      'Repeat the image and isolation check after applying the final profile.'),
  ],
  resources:[
    {label:'Cisco ESS9300 model-specific management and port roles',url:source},
    {label:'Cisco ESS9300 hardware and VPX3-623 carrier interfaces',url:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-ess9300-embedded-series/datasheet-c78-744825.html'},
  ],
});

function afterProfile(history,...ids) {
  const latestChange = history.findLastIndex(event=>event.controlId==='management');
  return ids.every(id=>history.slice(latestChange+1).some(event=>event.diagnosticId===id));
}
