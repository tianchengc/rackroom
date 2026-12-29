import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const replacement = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus9000/hw/n9164E-NS4-O/cisco-n9164e-ns4-o-hardware-installation-guide/replace-components/replace-fan-tray.html';
const overview = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus9000/hw/n9164E-NS4-O/cisco-n9164e-ns4-o-hardware-installation-guide/overview/n9164e-ns4-o-overview.html';
const showGuide = 'https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus9000/105x/command-reference/show/b_n9k_show_commands_1051/m_e_showcmds.html';
const part = 'NXASFAN-190CFMPI';
const restored = state => state.fan==='running';
const observed = (events,...ids) => ids.every(id=>events.some(event=>event.diagnosticId===id));
const fresh = history => history.slice(history.findLastIndex(event=>event.controlId)+1);
const commands = {'show environment fan':'fans','show environment power':'power','show environment temperature':'temperature'};
const status = {failed:'failed',open:'absent',seated:'seated, starting',running:'operating'};

export const nexusN9100FanRecoveryLab = lab({
  id:'nexus-n9100-fan-recovery',area:'N9100 fabric operations',level:'Professional',kind:'Incident',minutes:11,
  title:'Restore redundant cooling on a live N9100 spine',
  summary:'Identify one failed rear fan module and match its replacement to the chassis airflow. Verify cooling and fresh workload traffic before closing.',
  ticket:'An N9164E spine shows an amber environmental indicator during a storage replication run. The workload still works. Identify the failed component, qualify an airflow-compatible spare, and recover the full cooling complement while the spine keeps forwarding.',
  constraints:[
    'This N9164E-NS4-O runs NX-OS and has port-side intake. Three fan modules must circulate air throughout the in-service replacement. Only the failed fan position is covered by the change.',
    'The spare shelf contains different fan directions. Read the labels and choose the part documented for this chassis before changing the failed slot. Use the installed power feeds and existing optical links throughout.',
    'The simulator separates seating a spare from confirming that it is operating. Collect new temperature, power, and traffic checks after the final hardware state.',
  ],
  nodes:[
    node('spine','N9100 SPINE','N9164E-NS4-O · front OSFP and rear cooling access','n9164e-ns4-o'),
    node('spares','COOLING SPARES','Port-side intake and exhaust variants on the service shelf'),
    node('leaf-a','SOURCE LEAF','Existing replication path enters the spine on a live OSFP link'),
    node('leaf-b','STORAGE LEAF','Existing replication path leaves the same spine through a different interface'),
    node('replication','REPLICATION SERVICE','Run a new bidirectional service transfer'),
    node('reference','REFERENCE SPINE','Independent service path outside this chassis','n9k-c9808'),
  ],
  links:[
    link('leaf-a','spine','Live 800 GbE ingress'),
    link('spine','leaf-b','Live 800 GbE egress'),
    link('leaf-b','replication','Existing service-facing link'),
    link('reference','replication','Independent service reference'),
    link('spares','spine','Cooling redundancy',healthyIf(restored)),
  ],
  consoles:{spine:{
    label:'Nexus NX-OS',hint:'show environment fan',help:Object.keys(commands).join('\n'),readOnly:true,
    execute(command,mode,api){
      if (['user','privileged'].includes(mode) && Object.hasOwn(commands,command)) return api.inspect(commands[command]);
      return '% Read the environment with show commands. Type ? for help.';
    },
  }},
  controls:[
    {...control('spare','spares','Select a qualified fan module','none',
      option('none','No spare selected'),option('intake',part+' · port-side intake'),option('exhaust','Port-side exhaust fan from the adjacent platform')),
    blockReason:state=>state.fan==='seated' || restored(state) ? 'The installed replacement is already associated with fan position 2.' : ''},
    {...control('fan','spine','Rear fan position 2','failed',
      option('failed','Original failed fan installed'),option('open','Remove the failed fan from position 2'),
      option('seated','Seat the qualified spare in position 2'),option('running','Wait for the replacement to come online')),
    blockReason:(state,value)=>{
      if (value==='failed') return 'The failed module is marked for return. Use the qualified spare.';
      if (value==='open') {
        if (state.fan!=='failed') return 'Leave the seated replacement and the other operating fans in service.';
        if (state.spare!=='intake') return 'Stage the documented port-side intake spare before opening the failed position.';
      }
      if (value==='seated' && (state.fan!=='open' || state.spare!=='intake')) return 'Open position 2 and select the matching port-side intake fan before seating it.';
      if (value==='running' && state.fan!=='seated') return 'First seat the qualified replacement in position 2.';
      return '';
    }},
  ],
  diagnostics:[
    diagnostic('fans','spine','Read all rear fan states',state=>
      `Fan 1: operating · Fan 2: ${status[state.fan]} · Fan 3: operating · Fan 4: operating. ${restored(state) ? 'Four fans are circulating air.' : 'Three fans circulate air. Cooling is degraded.'}`),
    diagnostic('power','spine','Read the two supplies and the environmental indicator',state=>
      `Both PSU3KW-HVPI modules are available in 1+1. No supply fault reports. The front ENV indicator is ${restored(state) ? 'green' : 'amber'}.`),
    diagnostic('temperature','spine','Read live inlet and switch thermal state',state=>
      `Port-side inlet stays in the allowed operating range. The current sensors report no shutdown alarm. ${restored(state) ? 'Normal fan operation has returned.' : 'The remaining fans are sustaining airflow with no spare cooling capacity.'}`),
    diagnostic('aisle','spine','Trace cold-aisle intake and rear exhaust',()=>
      'Cool air enters through the port face. The fan and power-supply exhaust is at the rear of the chassis. Rear fan position 2 shows the failed module.'),
    diagnostic('spare-label','spares','Compare part numbers and airflow labels',()=>
      `The documented ${part} has a red or burgundy port-side-intake marking. The separate port-side exhaust spare belongs to another platform.`),
    diagnostic('transfer','replication','Replay a new workload transfer through this spine',()=>
      'A fresh transfer crosses both original 800 GbE ports and validates at the destination. Application payload and the Ethernet link profiles remain active.'),
    diagnostic('reference','reference','Run a separate fresh reference request',()=>
      'The independent path through the other spine returns a new successful service response.'),
  ],
  checks:[
    check('identify','Isolate the single failed fan and qualify the spare',(_state,history)=>
      observed(history.filter(event=>event.state?.fan==='failed'),'fans','power','temperature','aisle','spare-label','transfer','reference'),
    'The baseline identifies the failed fan, three circulating fans, normal supply state, and the correct airflow and spare.',
    'Before changing position 2, inspect fans, power, and temperature, trace the airflow, read the spare labels, and test both paths.'),
    check('cooling','Verify the replacement and all four fans',(state,history)=>
      restored(state) && observed(fresh(history),'fans','power','temperature'),
    'Position 2 is operational. All four fans and both power supplies read healthy, and temperature is within range.',
    'Install the matching fan in position 2, let it come online, and reread fan, power, and temperature data.'),
    check('service','Confirm fresh traffic on the affected and reference paths',(state,history)=>
      restored(state) && observed(fresh(history),'transfer','reference'),
    'A new transfer crosses the serviced spine and a separate reference still succeeds.',
    'Repeat both traffic tests after the replacement has come online.'),
  ],
  resources:[{label:'Cisco N9164E overview and rear component layout',url:overview},
    {label:'Cisco N9164E in-service fan replacement',url:replacement},
    {label:'Cisco NX-OS environmental show commands',url:showGuide}],
});
