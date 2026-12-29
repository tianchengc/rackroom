import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const pilotPort = 'Ethernet3/10';
const requestedPort = 'Ethernet3/2';
const productionPort = 'Ethernet3/6';
const vlan = 240;
const groupOne = 'Ethernet3/1–8';
const groupTwo = 'Ethernet3/9–16';
const vdcGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus7000/sw/vdc/config/cisco_nexus7000_vdc_config_guide_8x/managing-vdc.html';

const pilotConfigured = state=>state.portRole==='access' && state.accessVlan===String(vlan) && state.portAdmin==='up';
const pilotReady = state=>state.allocation==='pilot' && state.pilotLead==='reserved' && pilotConfigured(state);
const untouched = state=>state.allocation==='pool' && state.pilotLead==='requested';

function openVdcConsole(hostname,api) {
  let context = 'admin';
  let mode = 'exec';
  let confirmation = 0;
  const prompt = ()=>hostname + (context==='admin' ? '' : '-'+context) +
    {exec:'#',config:'(config)#',allocation:'(config-vdc)#',interface:'(config-if)#'}[mode];

  function interpret(raw) {
    const command = raw.replace(/\b(?:ethernet|eth|e)\s*(3\/\d+)\b/g,'ethernet$1');
    if (confirmation) {
      if (!['y','yes','n','no'].includes(command)) return 'Answer y or n to the allocation prompt.';
      const group = confirmation;
      confirmation = 0;
      if (['n','no'].includes(command)) return 'Allocation cancelled.';
      if (group===1) return 'Change guard: group 1 carries production on '+productionPort+'. The exercise stopped the move.';
      api.apply('allocation','pilot');
      return groupTwo+' is now assigned to pilot. The new interfaces have no inherited configuration and are administratively down.';
    }
    if (command==='?' || command==='help') {
      if (mode==='allocation') return 'allocate interface ethernet 3/<port>\nexit\nend';
      if (mode==='interface') return 'switchport\nswitchport mode access\nswitchport access vlan <id>\nshutdown\nno shutdown\nexit\nend';
      if (mode==='config') return (context==='admin' ? 'vdc pilot' : 'interface '+pilotPort)+'\nexit\nend';
      if (context==='admin') return 'show module\nshow vdc membership\nswitchto vdc prod\nswitchto vdc pilot\nconfigure terminal';
      return 'show interface status\nshow vlan brief\nswitchback'+(context==='pilot' ? '\nconfigure terminal' : '');
    }
    if (mode==='exec') {
      if (context==='admin') {
        if (command==='show module') return api.inspect('module');
        if (command==='show vdc membership') return api.inspect('membership');
        const destination = /^switchto vdc (pilot|prod)$/.exec(command);
        if (destination) {
          context = destination[1];
          return '';
        }
      } else {
        if (command==='show interface status') return api.inspect(context==='prod' ? 'prod-status' : 'pilot-status');
        if (command==='show vlan brief') return api.inspect(context==='prod' ? 'prod-vlan' : 'pilot-vlan');
        if (command==='switchback') {
          context = 'admin';
          return '';
        }
      }
      if (context!=='prod' && ['configure terminal','conf t','config t'].includes(command)) {
        mode = 'config';
        return '';
      }
      return '% Command unavailable in the current VDC. Type ? for context-specific commands.';
    }
    if (command==='end' || command==='exit') {
      mode = command==='end' || mode==='config' ? 'exec' : 'config';
      return '';
    }
    if (mode==='config' && context==='admin' && command==='vdc pilot') {
      mode = 'allocation';
      return '';
    }
    if (mode==='allocation') {
      const port = Number(/^allocate interface ethernet3\/(\d+)$/.exec(command)?.[1]);
      if (port>=1 && port<=16) {
        const group = port<=8 ? 1 : 2;
        if (group===2 && api.state().allocation==='pilot') return 'Group 2 is already allocated to pilot.';
        confirmation = group;
        const ports = group===1 ? groupOne : groupTwo;
        return 'This allocation affects port group '+group+' ('+ports+'). Configuration on moved interfaces is removed. Continue (y/n)?';
      }
    }
    if (mode==='config' && context==='pilot' && /^(?:interface|int) ethernet3\/10$/.test(command)) {
      if (api.state().allocation!=='pilot') return '% Ethernet3/10 is not allocated to this VDC.';
      mode = 'interface';
      return '';
    }
    if (mode==='interface') {
      if (command==='switchport' || command==='switchport mode access') {
        api.apply('portRole','access');
        return '';
      }
      const target = /^switchport access vlan (240|241)$/.exec(command);
      if (target) {
        if (api.state().portRole!=='access') return '% Enable switching on the interface first.';
        api.apply('accessVlan',target[1]);
        return '';
      }
      if (command==='shutdown' || command==='no shutdown') {
        api.apply('portAdmin',command==='no shutdown' ? 'up' : 'down');
        return '';
      }
    }
    return '% Command outside the approved port or current VDC mode. Type ? for help.';
  }

  return {prompt,interpret};
}

function recent(history,...ids) {
  const observations = history.slice(history.findLastIndex(event=>event.controlId)+1);
  return ids.every(id=>observations.some(event=>event.diagnosticId===id));
}

export const nexusVdcPortGroupLab = lab({
  id:'nexus-vdc-port-group-allocation',area:'Installed Nexus operations',level:'Professional',kind:'Change',minutes:15,
  title:'Connect a pilot network without moving a production port group',
  summary:'Review a Nexus 7000 line card’s allocation boundaries, patch to a spare group, and configure the interface in its owning VDC.',
  ticket:'A pilot host needs access to an isolated service on Nexus 7009. The staging jumper is on '+requestedPort+' as originally requested. Before accepting that port, verify the effect of allocating it from the admin virtual device context (VDC). If it shares resources with production, use the alternate in the change record.',
  constraints:[
    'A VDC is a logical switch inside the same chassis. The admin context assigns interfaces to VDCs. The owning context then configures those interfaces.',
    'The approved alternate is '+pilotPort+' if its whole group is free. The production backup link on '+productionPort+' must stay up. Do not reassign any occupied group.',
    'The pilot and production contexts each already have a separate VLAN 240 and service endpoint. Configure only the approved pilot interface. Verify application access and separation.',
  ],
  nodes:[
    node('pilot-host','PILOT WORKSTATION','New 10 GbE attachment and pilot application probes'),
    node('core','N7K-CORE','Nexus 7009 · admin, pilot, and prod VDCs','n7k-c7009'),
    node('card','SLOT 3 LINE CARD','F3 48 × 10 GbE SFP+ · hardware port groups','n7k-f348xp-25'),
    node('pilot-app','PILOT APPLICATION','VLAN 240 in the pilot VDC'),
    node('prod-host','PRODUCTION BACKUP','Existing connected interface '+productionPort),
    node('prod-app','PRODUCTION SERVICE','VLAN 240 in the separate prod VDC'),
  ],
  links:[
    {...link('pilot-host','core','Staging fiber on '+requestedPort+' · prod group, spare socket',()=> 'down'),
      connected:state=>state.pilotLead==='requested'},
    {...link('pilot-host','core','Pilot host fiber on '+pilotPort,upIf(pilotReady)),
      connected:state=>state.pilotLead==='reserved'},
    link('core','card','Slot 3 · physical resource allocation'),
    link('core','pilot-app','Existing pilot application attachment'),
    link('prod-host','core','Protected production backup link · '+productionPort),
    link('core','prod-app','Existing production application attachment'),
  ],
  consoles:{core:{label:'NX-OS',hint:'show vdc membership',openSession:openVdcConsole}},
  controls:[
    patchCable('pilotLead','core','Pilot workstation fiber · slot 3','requested','fiber',
      option('requested','Ethernet3/2 · original request'),
      option('reserved','Ethernet3/10 · approved alternate')),
    {...control('allocation','core','Group 2 ownership','pool',option('pool','Unallocated'),option('pilot','Pilot VDC')),consoleOnly:true},
    {...control('portRole','core',pilotPort+' mode','routed',option('routed','Routed'),option('access','Access')),consoleOnly:true},
    {...control('accessVlan','core',pilotPort+' access VLAN','1',option('1','1'),option('240','240'),option('241','241')),consoleOnly:true},
    {...control('portAdmin','core',pilotPort+' administrative state','down',option('down','Shutdown'),option('up','Enabled')),consoleOnly:true},
  ],
  diagnostics:[
    diagnostic('module','core','Identify the installed card and its allocation groups',()=>
      'Slot 3: N7K-F348XP-25 · 48-port F3 Ethernet module · ok\n'+
      'Allocation groups contain eight consecutive ports. Group 1: '+groupOne+'. Group 2: '+groupTwo+'.'),
    diagnostic('membership','core','Read physical interface ownership from the admin VDC',state=>
      'vdc_id: 1   vdc_name: admin   No data interfaces\n'+
      'vdc_id: 2   vdc_name: prod    '+groupOne+'\n'+
      'vdc_id: 3   vdc_name: pilot   Existing application attachment'+(state.allocation==='pilot' ? ', '+groupTwo : '')+'\n'+
      'Unallocated: '+(state.allocation==='pool' ? groupTwo+', ' : '')+'other unused groups.'),
    diagnostic('prod-status','core','Read the protected production interface from its context',()=>
      productionPort+'    Production backup    connected    access VLAN 240'),
    diagnostic('prod-vlan','core','Read the production VLAN membership',()=>
      'VLAN 240    prod-backup    active    '+productionPort),
    diagnostic('pilot-status','core','Read the alternate interface from the pilot context',state=>{
      if (state.allocation!=='pilot') return pilotPort+' is absent from the pilot interface inventory.';
      const status = state.portAdmin==='down' ? 'disabled' : state.pilotLead==='reserved' ? 'connected' : 'notconnect';
      return pilotPort+'    '+status+'    '+(state.portRole==='access' ? 'access VLAN '+state.accessVlan : 'routed');
    }),
    diagnostic('pilot-vlan','core','Read the pilot VLAN membership',state=>
      'VLAN 240    pilot-service    active    existing application attachment'+
      (state.allocation==='pilot' && state.portRole==='access' && state.accessVlan===String(vlan) ? ', '+pilotPort : '')),
    diagnostic('trace','card','Trace the current pilot jumper to its physical socket',state=>
      state.pilotLead===null ? 'Pilot jumper unplugged at the switch.' :
        'Pilot jumper terminates on '+(state.pilotLead==='requested' ? requestedPort : pilotPort)+'.'),
    diagnostic('pilot-probe','pilot-host','Open a new connection to the pilot application',state=>pilotReady(state)
      ? 'HTTPS 200 from the pilot application through '+pilotPort+' and pilot VLAN 240.'
      : 'The pilot request times out. Its switch port does not yet provide the approved service.'),
    diagnostic('production-probe','prod-host','Run a new production backup service transaction',()=>
      'Production transaction succeeds on '+productionPort+' in prod VLAN 240. The protected port group remains allocated to prod.'),
    diagnostic('isolation','pilot-host','Check that the pilot cannot reach the production service',state=>pilotReady(state)
      ? 'The pilot application responds. The production target is unreachable from the pilot VDC. Both VLAN 240 instances remain in separate switching domains.'
      : 'The pilot path is not in service yet. This result cannot validate separation.'),
  ],
  checks:[
    check('scope-plan','Identify the original request’s effect on the live group',(_state,history)=>
      ['module','membership','prod-status','trace','production-probe'].every(id=>history.some(event=>event.diagnosticId===id && untouched(event.state))),
      'The original socket and production link share group 1. The documented alternate belongs to the unused group 2.',
      'Capture the line-card, VDC allocation, production port, patch trace, and production traffic before moving the jumper or allocating its group.'),
    check('handoff','Verify the spare group and the live pilot interface',(state,history)=>
      pilotReady(state) && recent(history,'membership','pilot-status','pilot-vlan','trace','pilot-probe'),
      'The entire unused group is owned by pilot. The approved alternate is patched, enabled in VLAN 240, and serves the pilot application.',
      'Use the free group, configure the alternate in the pilot context, and repeat ownership, port, VLAN, trace, and application checks after the last change.'),
    check('verify-scope','Verify the protected production link and VDC separation',(state,history)=>
      pilotReady(state) && recent(history,'prod-status','production-probe','isolation'),
      'The production link and transaction stayed available. The pilot context cannot reach the separate production service.',
      'Collect fresh production interface and traffic evidence plus the isolation probe after the final change.'),
  ],
  resources:[
    {label:'Cisco Nexus 7000 VDC allocation and F3 port group tables',url:vdcGuide},
    {label:'Cisco Nexus 7000 VDC roles and interfaces',url:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus7000/sw/vdc/config/cisco_nexus7000_vdc_config_guide/overview.html'},
  ],
});
