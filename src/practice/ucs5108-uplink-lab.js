import { check, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const equipmentPolicies = 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/ucs-manager/GUI-User-Guides/Infrastructure-Mgmt/4-2/b_UCSM_GUI_Infrastructure_Management_Guide_4_2/b_UCSM_GUI_Infrastructure_Management_Guide_chapter_011.html';
const fabricExtender = 'https://www.cisco.com/c/en/us/products/collateral/servers-unified-computing/datasheet-c78-742624.html';
const opticMatrix = 'https://tmgmatrix.cisco.com/?si=SFP-10%2F25G-CSR-S';
const memberPresent = state=>state.iomLead==='server';

function afterPatch(history,...ids) {
  const patch = history.findLastIndex(event=>event.controlId==='iomLead');
  return ids.every(id=>history.slice(patch+1).some(event=>event.diagnosticId===id));
}

export const ucs5108UplinkLab = lab({
  id:'ucs5108-uplink-recovery',area:'UCS blade and fabric operations',level:'Professional',kind:'Incident',minutes:11,
  title:'Recover a missing chassis port-channel member on UCS 5108',
  summary:'Trace one 25 GbE lead to its reserved server port, complete chassis discovery, and verify the repaired and existing application paths.',
  ticket:'A staged UCS 5108 has two cables physically attached to each 2408 I/O module, but UCS Manager has not discovered all of the new chassis and server connections. The physical inventory and recognized link count disagree. Trace the affected Fabric B port and correct the connection before handing the pilot blade over for testing.',
  constraints:[
    'The UCS Manager 4.2 domain uses two recognized chassis uplinks per fabric and groups each IOM’s links into its own port channel on a UCS 6454. The pilot chassis is new and carries no production traffic.',
    'The chassis attachment uses approved duplex multimode leads and SFP-10/25G-CSR-S optics operating at 25 GbE. Keep the UCS Manager discovery policy, existing FI port roles, both Fabric A links, and Fabric B member 1 as found.',
    'Only the FI end of IOM B uplink 2 can be moved. The staged blade’s diagnostic vNIC uses Fabric B for the pilot request. Verify the separate service on an already operational UCS chassis.',
  ],
  nodes:[
    node('manager','UCS MANAGER','Chassis discovery policy and equipment inventory','series-servers-unified-computing-ucs-manager'),
    node('pilot','PILOT UCS 5108','Staged chassis, two 2408 IOMs, and a test blade','ucsb-5108-ac2-2408'),
    node('fia','FI-A','UCS 6454 with the two assigned Fabric A server connections','ucs-fi-6454'),
    node('fib','FI-B','UCS 6454 with one correct Fabric B link and a spare port','ucs-fi-6454'),
    node('app','APPLICATION SERVICE','Receives a fresh inventory request from the staged blade'),
    node('reference','REFERENCE CHASSIS','Already-discovered chassis with independent server ports'),
  ],
  links:[
    link('manager','pilot','Chassis discovery and link inventory',upIf(memberPresent)),
    link('pilot','fia','IOM A uplinks 1 and 2 · two recognized server links'),
    link('pilot','fib','IOM B uplink 1 · FI-B Ethernet1/17'),
    {...link('pilot','fib','IOM B uplink 2 · unconfigured FI-B Ethernet1/19',()=> 'down'),connected:state=>state.iomLead==='spare'},
    {...link('pilot','fib','IOM B uplink 2 · assigned FI-B Ethernet1/18'),connected:memberPresent},
    link('fib','app','Existing Ethernet uplink toward the application'),
    link('reference','fib','Separate discovered chassis on independent FI-B server ports'),
  ],
  controls:[
    patchCable('iomLead','fib','IOM B uplink 2 · FI end of 25 GbE lead','spare','fiber',
      option('spare','Ethernet1/19 · unconfigured spare'),option('server','Ethernet1/18 · reserved server port')),
  ],
  diagnostics:[
    diagnostic('discovery-policy','manager','Read the chassis policy and latest discovery inventory',state=>memberPresent(state) ?
      'The domain still requires two chassis links per fabric, with Port Channel grouping. The next discovery poll registers the staged chassis and blade after both sets of server links qualify.' :
      'The domain requires two chassis links per fabric, with Port Channel grouping. Fabric A recognizes two links and Fabric B recognizes one. Discovery has not completed for the staged chassis and blade.'),
    diagnostic('patch-record','pilot','Trace the second IOM B lead against the cable plan',state=>{
      const position = state.iomLead==='server' ? 'Ethernet1/18' : state.iomLead==='spare' ? 'Ethernet1/19' : 'no port';
      return 'The plan pairs IOM B uplinks 1 and 2 with FI-B Ethernet1/17 and Ethernet1/18. The second lead currently reaches '+position+'. Both Fabric A leads match the plan.';
    }),
    diagnostic('port-roles','fib','Compare port roles and qualified chassis links',state=>memberPresent(state) ?
      'Ethernet1/17 and Ethernet1/18 are configured as Server ports and each reports a discovered 25 GbE chassis link. Ethernet1/19 remains unconfigured.' :
      'Ethernet1/17 and Ethernet1/18 are configured as Server ports. Ethernet1/17 reports a chassis link and Ethernet1/18 has no attached neighbor. Ethernet1/19 is an unconfigured spare and cannot count toward chassis discovery.'),
    diagnostic('members','fib','Read active members of the Fabric B chassis port channel',state=>memberPresent(state) ?
      'The Fabric B chassis port channel is operational with both Ethernet1/17 and Ethernet1/18 active at 25 GbE. The independent Fabric A port channel also reports two active links.' :
      'Only Ethernet1/17 is recognized on Fabric B. There is no operational two-member port channel for this staged chassis. Fabric A has two qualified links.'),
    diagnostic('pilot-probe','pilot','Send a fresh application request from the pilot blade on Fabric B',state=>memberPresent(state) ?
      'The discovered test blade sends a fresh inventory request over its diagnostic Fabric B vNIC. The application replies and the request and reply counters advance on the Fabric B path.' :
      'The staged blade cannot run the Fabric B request. Chassis discovery and the intended Fabric B port-channel membership are incomplete.'),
    diagnostic('reference-probe','reference','Check the existing chassis service independently',()=>
      'A fresh request from the existing chassis succeeds. Its distinct server ports and fabric port channel remained in service.'),
  ],
  checks:[
    check('baseline','Explain why two attached cables gave one discovered Fabric B link',(_state,history)=>
      ['discovery-policy','patch-record','port-roles'].every(id=>history.some(event=>event.diagnosticId===id && event.state.iomLead==='spare')),
      'The discovery threshold, cable trace, and port roles identify the unconfigured spare as the missing recognized member.',
      'Capture the original discovery, cable route, and FI-B roles before moving the lead.'),
    check('membership','Verify discovery and both active Fabric B members',(state,history)=>
      memberPresent(state) && afterPatch(history,'discovery-policy','port-roles','members'),
      'The staged chassis is discovered and Fabric B reports two active 25 GbE server members on the assigned ports.',
      'Move the FI end of IOM B uplink 2 to the reserved server port. Refresh discovery, port roles, and active membership.'),
    check('service','Verify fresh pilot and existing chassis application requests',(state,history)=>
      memberPresent(state) && afterPatch(history,'pilot-probe','reference-probe'),
      'The pilot request succeeds through Fabric B and the existing chassis still reaches its service.',
      'Run both application requests after the final patch.'),
  ],
  resources:[
    {label:'Cisco UCS Manager 4.2 chassis discovery and link grouping',url:equipmentPolicies},
    {label:'Cisco UCS 2408 I/O Module and UCS 5108 compatibility',url:fabricExtender},
    {label:'Cisco 25 GbE optic compatibility for UCS 2408 and 6454',url:opticMatrix},
  ],
});
