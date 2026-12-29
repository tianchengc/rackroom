import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const guide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst_digital_building_series_switches/software/15-2_7_e/configuration_guide/b_1527e_consolidated_cdb_cg/m_1526e_poe_cg_cdb.html';
const port = 'FastEthernet1/0/5';
const portKey = port.toLowerCase();
const lightingVlan = '182';
const powered = state=>state.fixtureLead==='upoe';
const reachable = state=>powered(state) && state.vlan===lightingVlan;
const newReads = {'show power inline':'new-power','show interfaces status':'port-status'};

function execute(line,mode,api) {
  const command = line.replace(/\b(?:fa|fastethernet)\s*1\/0\/5\b/g,portKey);
  if (mode==='user' || mode==='privileged') {
    if (Object.hasOwn(newReads,command)) return api.inspect(newReads[command]);
    if (command==='show power inline '+portKey) return api.inspect('new-power');
    if (command==='show running-config interface '+portKey) return api.inspect('config');
  }
  if (mode==='interface') {
    const vlan = /^switchport access vlan (1|182)$/.exec(command)?.[1];
    if (vlan) return api.apply('vlan',vlan).text;
  }
  return '% Command outside the approved fixture port or current mode. Type ? for help.';
}

function observed(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

export const catalystBuildingLightingLab = lab({
  id:'catalyst-building-lighting',area:'Compact campus and building edge',level:'Professional',kind:'Change',minutes:11,
  title:'Move a high-power lighting fixture to the correct switch',
  summary:'Recover a 42 W lighting node by moving it from a PoE+ switch to UPOE and assigning the new port to the lighting network.',
  ticket:'A replacement luminaire fails its full-output test in a building training zone. Its Ethernet lead still goes to the CDB-8P installed for the older fixture. Move only the affected fixture to its approved CDB-8U port and verify that the controller can operate both it and its neighbor.',
  constraints:[
    'The replacement fixture’s commissioning sheet specifies 42 W at the switch and negotiated Cisco UPOE. The same manufacturer’s reference fixture operates at 16 W and must stay on CDB-8P Fa1/0/4.',
    'The target, CDB-8U Fa1/0/5, has a 60 W limit and capacity in its existing budget. This port is already an access port with negotiated PoE enabled and is still in the staging VLAN. Both uplinks already carry lighting VLAN 182.',
    'Only the affected fixture patch and target access VLAN can change. Record the source and target port power before moving the lead, then verify allocated power, the VLAN, a fresh command and acknowledgment, and the independent fixture.',
  ],
  nodes:[
    node('old','LIGHTING SWITCH P','Catalyst CDB-8P · PoE+ supply for the original and reference ports','cdb-8p'),
    node('new','LIGHTING SWITCH U','Catalyst CDB-8U · target UPOE port and existing trunk','cdb-8u'),
    node('panel','FIXTURE PATCH','Move the affected fixture lead only'),
    node('fixture','REPLACEMENT FIXTURE','42 W reserved for full lighting output'),
    node('reference','REFERENCE FIXTURE','16 W on its original CDB-8P port'),
    node('controller','LIGHTING CONTROLLER','Lighting VLAN 182 · fresh fixture commands and acknowledgments'),
  ],
  links:[
    {...link('panel','old','CDB-8P Fa1/0/5 · up to 30 W',()=> 'degraded'),connected:state=>state.fixtureLead==='poe-plus'},
    {...link('panel','new','CDB-8U Fa1/0/5 · up to 60 W'),connected:powered},
    link('panel','fixture','Fixture drop · full power requires UPOE',upIf(powered)),
    link('old','reference','CDB-8P Fa1/0/4 · 16 W reference fixture'),
    link('old','controller','Original trunk carries VLAN 182'),
    link('new','controller','Qualified UPOE switch trunk carries VLAN 182'),
  ],
  consoles:{
    old:{label:'Cisco IOS',readOnly:true,hint:'show power inline',help:'show power inline',
      execute:(line,_mode,api)=>line==='show power inline' ? api.inspect('old-power') : '% Type ? for read-only commands.'},
    new:{label:'Cisco IOS',hint:'show power inline',help:Object.keys(newReads).join('\n')+'\nshow running-config interface '+port,
      configurationInterface:[portKey,'fa1/0/5'],configHelp:'interface '+port,interfaceHelp:'switchport access vlan {1|182}',execute},
  },
  controls:[
    patchCable('fixtureLead','panel','Replacement fixture lead','poe-plus','copper',
      option('poe-plus','CDB-8P Fa1/0/5 · PoE+'),option('upoe','CDB-8U Fa1/0/5 · UPOE')),
    {...control('vlan','new','Target access VLAN','1',option('1','VLAN 1 · staging'),option(lightingVlan,'VLAN 182 · lighting')),consoleOnly:true},
  ],
  diagnostics:[
    diagnostic('requirement','fixture','Read the replacement fixture’s label and commissioning sheet',()=>
      'This fixture needs a 42 W PSE allocation for full output and supports negotiated Cisco UPOE. The existing cable passed all four pairs.'),
    diagnostic('old-power','old','Read the original switch’s power report',state=>
      'Interface  Oper       Allocated  Port max\nFa1/0/4    on         16.0 W     30.0 W\nFa1/0/5    '+
      (state.fixtureLead==='poe-plus' ? 'power-deny  0.0 W     30.0 W · 42 W requested' : 'off         0.0 W     30.0 W · no fixture')),
    diagnostic('new-power','new','Read the target switch’s power report',state=>
      'Available: 480.0 W. Other allocations: 118.0 W.\nInterface  Oper     Allocated  Port max\nFa1/0/5    '+
      (powered(state) ? 'on       42.0 W     60.0 W · negotiated UPOE' : 'off       0.0 W     60.0 W · no fixture')),
    diagnostic('port-status','new','Read the target port’s link and access VLAN',state=>
      'Port       Status       Vlan  Duplex  Speed\nFa1/0/5    '+(powered(state) ? 'connected    ' : 'notconnect   ')+state.vlan+'   auto    auto'),
    diagnostic('config','new','Read the target access port configuration',state=>
      'interface '+port+'\n switchport mode access'+(state.vlan==='1' ? '' : '\n switchport access vlan '+state.vlan)),
    diagnostic('fixture-test','controller','Send a fresh test command to the replacement fixture',state=>{
      if (reachable(state)) return 'The identified fixture acknowledges over VLAN 182 and returns the expected full-output level.';
      if (powered(state)) return 'The fixture has UPOE but the controller receives no acknowledgment in VLAN 182. Check the target access VLAN.';
      return 'The replacement fixture is offline. The controller receives no acknowledgment.';
    }),
    diagnostic('reference-test','controller','Send an independent test command to the reference fixture',()=>
      'The reference fixture on CDB-8P Fa1/0/4 acknowledges and returns its expected output level.'),
  ],
  checks:[
    check('baseline','Show why the original switch cannot serve the replacement',(_state,history)=>{
      const firstChange = history.findIndex(event=>event.controlId);
      return observed(history.slice(0,firstChange<0 ? history.length : firstChange),'requirement','old-power','new-power','fixture-test','reference-test');
    },'The affected fixture requests 42 W, the PoE+ port caps at 30 W, and the reference fixture still works.',
    'Before the change, read the fixture requirement and both power reports, then test both fixtures from the controller.'),
    check('attachment','Verify the new power allocation and the lighting VLAN',(state,history)=>{
      const lastChange = history.findLastIndex(event=>event.controlId);
      return reachable(state) && observed(history.slice(lastChange+1),'new-power','port-status');
    },'The CDB-8U allocated 42 W through its 60 W port, and Fa1/0/5 is connected in VLAN 182.',
    'Move the fixture to the approved port, configure its lighting VLAN, and reread link and power.'),
    check('service','Prove both fixtures respond after the change',(state,history)=>{
      const lastChange = history.findLastIndex(event=>event.controlId);
      return reachable(state) && observed(history.slice(lastChange+1),'fixture-test','reference-test');
    },'Fresh command acknowledgments confirm both the migrated and unchanged fixtures operate through the controller.',
    'After the final change, send a new controller command to each fixture.'),
  ],
  resources:[
    {label:'Cisco Catalyst Digital Building Cisco UPOE and PoE show commands',url:guide},
    {label:'Cisco CDB-8U and CDB-8P hardware and power budgets',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst_digital_building_series_switches/hardware/install/b-cdb-hig/b-cdb-hig_chapter_01.html'},
  ],
});
