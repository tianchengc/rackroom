import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const hardware = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus3000/hw/installation/guide/b_n3000_hardware_install_guide/b_n3000_hardware_install_guide_chapter_01.html';
const interfaces = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus3000/sw/interfaces/93x/configuration/guide/b-cisco-nexus-3000-nx-os-interfaces-configuration-guide-93x/b-cisco-nexus-3000-nx-os-interfaces-configuration-guide-93x_chapter_010.html';
const mixedTemplate = '96x25g+32x100g';
const allChildrenUp = state => state.fanout==='17' && state.portMode==='4x25g';
const currentEvidence = (history,...ids) => {
  const recent = history.slice(history.findLastIndex(event => event.controlId)+1);
  return ids.every(id => recent.some(event => event.diagnosticId===id));
};
const childInterfaces = [1,2,3,4].map(lane => 'Eth1/17/'+lane);

export const nexus3264cBreakoutLab = lab({
  id:'nexus-3264c-breakout-template',area:'Installed Nexus 3000 operations',level:'Professional',kind:'Change',minutes:10,
  title:'Recover four 25 GbE hosts under a live port template',
  summary:'Find why a physical socket has no interface, move the host fanout, and confirm the adjacent 100 GbE service stays live.',
  ticket:'Four new storage workers need 25 GbE links in Rack D12. Their labeled fanout is landed on Eth1/27, but the switch has no active interface there. Work on the installed Nexus 3264C-E and find a compatible socket in its current port template. Bring up all four workers while the existing replication service remains on its assigned path.',
  constraints:[
    'Keep the current hardware template and leave the active 100 GbE replication uplink on Eth1/29. A change to the whole platform template is outside this window.',
    'Use the reserved host-facing cage. The approved QSFP28-to-four-SFP28 direct-attach fanout and all four far-end connections are already installed. Move its switch-side plug only.',
    'Run a fresh workload on all four workers and a separate transfer over the production uplink after you finish.',
  ],
  nodes:[
    node('tor','D12-TOR','Nexus 3264C-E · installed mixed-rate hardware template','n3k-c3264c-e'),
    node('workers','STORAGE WORKERS','Four labeled SFP28 adapters on one qualified fanout'),
    node('replication','REPLICATION SERVICE','Independent production test on native 100 GbE Eth1/29'),
  ],
  links:[
    {...link('workers','tor','Fanout in Eth1/27 · removed by the active template',()=> 'down'),connected:state => state.fanout==='27'},
    {...link('workers','tor','Fanout in Eth1/17 · four 25 GbE links',upIf(allChildrenUp)),connected:state => state.fanout==='17'},
    link('tor','replication','Eth1/29 · existing 100 GbE service'),
  ],
  consoles:{tor:{
    label:'NX-OS',hint:'show running-config | include portmode',readOnly:true,
    help:'show running-config | include portmode\nshow interface brief',
    execute(command,_mode,api) {
      if (command==='show running-config | include portmode') return api.inspect('template');
      if (command==='show interface brief') return api.inspect('operational');
      return '% Type ? for the available show commands.';
    },
  }},
  controls:[
    patchCable('fanout','tor','Switch-side QSFP28 plug for the workers','27','dac',
      option('27','Eth1/27 · original fanout position'),option('17','Eth1/17 · reserved host-facing cage')),
    {...control('template','tor','Chassis port template',mixedTemplate,
      option(mixedTemplate,'96 × 25 GbE and 32 × 100 GbE'),
      option('128x25g','128 × 25 GbE across 32 cages'),option('64x100g','64 × 100 GbE across 64 cages')),
    blockReason:() => 'The chassis template is frozen for this ticket. A template change can remove interfaces and requires a separate maintenance window.'},
    control('portMode','tor','Per-port breakout on Eth1/17','unset',
      option('unset','No breakout assigned'),option('4x10g','4 × 10 GbE'),option('4x25g','4 × 25 GbE')),
  ],
  diagnostics:[
    diagnostic('template','tor','Read the active hardware template',state =>
      'hardware profile portmode '+state.template+'\nEth1/1–24 support four-lane 10 or 25 GbE breakout. Eth1/25–28 and Eth1/33–36 are removed. Eth1/29 is active at 100 GbE.'),
    diagnostic('trace','tor','Trace the fanout and read the rack port plan',state => {
      const location = state.fanout === null ? 'unplugged' : 'in the Eth1/'+state.fanout+' cage';
      return 'Switch-side QSFP28 plug '+location+'. The four ends are labeled worker-1 through worker-4. The port plan assigns Eth1/17 to these hosts and reserves Eth1/29 for the active 100 GbE uplink.';
    }),
    diagnostic('operational','tor','Read current child interfaces and the existing uplink',state => {
      const children = state.portMode==='unset' ? 'No children are assigned under Eth1/17.' :
        childInterfaces.map(port => port+'  '+(allChildrenUp(state) ? 'up  25 GbE' : 'down  '+(state.portMode==='4x10g' ? '10' : '25')+' GbE')).join('\n');
      return children+'\nEth1/27  removed\nEth1/29  up  100 GbE';
    }),
    diagnostic('worker-transfer','workers','Run a read and write from each of the four workers',state => allChildrenUp(state)
      ? childInterfaces.map((port,index) => 'Worker '+(index+1)+' matched its test write and read on '+port+'.').join('\n')
      : 'The workers cannot complete their transfers. The switch-side fanout location and lane speed must both match their assignment.'),
    diagnostic('reference','replication','Run a fresh production replication transfer',() =>
      'The reference transfer crosses the existing Eth1/29 link at 100 GbE. The application verifies the destination payload.'),
  ],
  checks:[
    check('isolate','Identify the removed socket and preserve the hardware template',(_state,history) =>
      ['template','trace'].every(id => history.some(event => event.diagnosticId===id && event.state.fanout==='27')),
      'You matched the original fanout position with a socket removed by the current template.',
      'Read the installed template and trace the switch-side plug while it is still in Eth1/27.'),
    check('lanes','Verify all four assigned 25 GbE interfaces', (state,history) =>
      allChildrenUp(state) && currentEvidence(history,'operational','worker-transfer'),
      'All four child interfaces are up at 25 GbE. All four workers completed their new storage exchanges.',
      'Connect the fanout to the reserved cage, match its lane speed, then reread interface status and run the worker transfers.'),
    check('production','Verify the existing production uplink',(state,history) =>
      state.template===mixedTemplate && currentEvidence(history,'operational','reference'),
      'The mixed template is still active. A new transfer crosses the original 100 GbE uplink.',
      'Read the current interface status and run a fresh replication transfer after the last change.'),
  ],
  resources:[
    {label:'Cisco Nexus 3264C-E port templates and physical cage positions',url:hardware},
    {label:'Cisco NX-OS installed port profiles and interface status',url:interfaces},
  ],
});
