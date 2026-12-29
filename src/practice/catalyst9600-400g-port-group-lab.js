import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const interfaceName = 'FourHundredGigabitEthernet1/0/31';
const descriptionCommand = 'description 400G PILOT LEAF';
const addressCommand = 'ip address 198.51.100.9 255.255.255.252';
const groupShow = 'show hw-module slot 1 port-group mode';
const at400G = state=>state.portGroup==='400g';
const hasLight = state=>at400G(state) && state.pilotFiber==='port31';
const inService = state=>hasLight(state) && state.role==='routed' && state.address==='approved';
const readCommands = {
  [groupShow]:'groups',
  'show running-config interface fou1/0/31':'pilot-config',
  'show interfaces fou1/0/31':'pilot-link',
};

function execute(line,mode,api) {
  const command = line.replace(/\b(?:fou|fourhundredgige|fourhundredgigabitethernet)\s*1\/0\/31\b/,'fou1/0/31');
  if (mode==='privileged' && Object.hasOwn(readCommands,command)) return api.inspect(readCommands[command]);
  if (mode==='config' && command.startsWith('hw-module ')) {
    if (command!=='hw-module slot 1 port-group 2 mode 400g') {
      return '% Only slot 1 port group 2 is approved. Group 1 carries live 100 GbE services.';
    }
    if (at400G(api.state())) return 'Slot 1 port group 2 is already in 400G mode.';
    api.apply('portGroup','400g');
    api.apply('description','none');
    api.apply('role','switchport');
    api.apply('address','none');
    return 'Ports Hu1/0/29, Hu1/0/30, and Hu1/0/32 are now inactive.\nSlot 1 group 2 is in 400G mode. Interface settings in this group returned to defaults.';
  }
  if (mode==='interface') {
    if (!at400G(api.state())) return '% Enable the approved 400G hardware mode before rebuilding this interface.';
    if (command==='no switchport') {
      api.apply('role','routed');
      return '';
    }
    if (command===addressCommand) {
      if (api.state().role!=='routed') return '% Convert the interface to routed mode first.';
      api.apply('address','approved');
      return '';
    }
    if (command===descriptionCommand.toLowerCase()) {
      api.apply('description','pilot');
      return '';
    }
  }
  return '% Command outside the approved interface or current mode. Type ? for help.';
}

function observed(history,ids,condition=()=>true) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id && condition(event.state)));
}

export const catalyst9600400gPortGroupLab = lab({
  id:'catalyst9600-400g-port-group',area:'Catalyst modular campus operations',level:'Professional',kind:'Change',minutes:14,
  title:'Commission a 400 GbE core uplink on the unoccupied Catalyst 9600 port group',
  summary:'Compare the two port groups, reapply the routed interface settings after the hardware change, and verify the existing 100 GbE services.',
  ticket:'Commission a routed 400 GbE pilot from the campus core to an analytics leaf. Two cages are 400 GbE-capable, but turning up either one affects three other ports. Identify the group that has no live circuits, inspect its configuration after converting it, and verify the pilot without interrupting existing services.',
  constraints:[
    'The standalone C9606R runs IOS XE 17.16.1 with C9600X-SUP-2 and C9600X-LC-32CD in slot 1. The pilot has an approved pair of QDD-400G-LR4-S optics and a certified duplex LC single-mode link. Move only the loose pilot jumper.',
    'Inventory both groups and baseline the existing services before the change. Capture the pilot interface configuration before and after conversion to confirm what was cleared. Configure only the unoccupied group and its designated 400 GbE port.',
    'Port 31 currently has the approved pilot description, routed mode, and 198.51.100.9/30 staged with its fiber disconnected. The far end already uses 198.51.100.10/30. The three 100 GbE service paths are outside the change.',
  ],
  nodes:[
    node('core','CAMPUS CORE','Standalone C9606R running IOS XE 17.16.1','c9606r'),
    node('supervisor','SUPERVISOR 2','Compatible control plane for this line card','c9600x-sup-2'),
    node('card','SLOT 1','C9600X-LC-32CD · two port groups with one 400 GbE position each','c9600x-lc-32cd'),
    node('frame','PILOT PATCH PANEL','Duplex LC jumper parked until the target port is ready'),
    node('leaf','ANALYTICS LEAF','Approved 400 GbE peer and routed test endpoint · 198.51.100.10','qdd-400g-lr4-s'),
    node('reference','100G SERVICES','Three independent live references on group 1'),
  ],
  links:[
    link('core','supervisor','Chassis supervision and module control'),
    link('core','card','Slot 1 chassis backplane'),
    link('reference','card','Protected group 1 · Hu1/0/25, Hu1/0/26, and Hu1/0/28'),
    {...link('card','frame','Fou1/0/31 · duplex LC jumper',upIf(hasLight)),connected:state=>state.pilotFiber==='port31'},
    link('frame','leaf','Certified single-mode span to the analytics leaf',upIf(hasLight)),
  ],
  consoles:{core:{label:'IOS XE',hint:groupShow,privilegedHelp:Object.keys(readCommands).join('\n'),
    configHelp:'hw-module slot 1 port-group <group> mode 400g\ninterface '+interfaceName,
    interfaceHelp:descriptionCommand+'\nno switchport\n'+addressCommand,
    configurationInterface:['fou1/0/31','fourhundredgige1/0/31',interfaceName.toLowerCase()],execute}},
  controls:[
    {...control('portGroup','core','Slot 1 group 2 hardware mode','100g',
      option('100g','Default 100G mode'),option('400g','400G on port 31')),consoleOnly:true},
    {...control('description','core','Pilot interface description','pilot',
      option('pilot','400G PILOT LEAF'),option('none','Unset')),consoleOnly:true},
    {...control('role','core','Pilot interface role','routed',
      option('switchport','Default switchport'),option('routed','Routed')),consoleOnly:true},
    {...control('address','core','Pilot interface IPv4 address','approved',
      option('none','Unset'),option('approved','198.51.100.9/30')),consoleOnly:true},
    patchCable('pilotFiber','frame','Pilot duplex LC single-mode jumper','park','fiber',
      option('park','PARK · isolated jack'),option('port31','Slot 1 port 31 · 400 GbE optic')),
  ],
  diagnostics:[
    diagnostic('inventory','card','Read the cage map and circuit assignments',()=>
      'Group 1 covers ports 25–28, with 400 GbE available on 27. Ports 25, 26, and 28 carry the occupied 100 GbE circuits. Group 2 covers ports 29–32, with 400 GbE available on 31. No group 2 port carries traffic.'),
    diagnostic('groups','core','Inspect the hardware operating mode of both port groups',state=>[
      'Slot    Group    Port         Mode',
      '1       1        Hu1/0/25     100G',
      '                 Hu1/0/26     100G',
      '                 Fou1/0/27    100G',
      '                 Hu1/0/28     100G',
      '1       2        Hu1/0/29     '+(at400G(state) ? 'Inactive' : '100G'),
      '                 Hu1/0/30     '+(at400G(state) ? 'Inactive' : '100G'),
      '                 Fou1/0/31    '+(at400G(state) ? '400G' : '100G'),
      '                 Hu1/0/32     '+(at400G(state) ? 'Inactive' : '100G'),
    ].join('\n')),
    diagnostic('pilot-config','core','Read the pilot port running configuration',state=>[
      'interface '+interfaceName,
      ...(state.description==='pilot' ? [' '+descriptionCommand] : []),
      ...(state.role==='routed' ? [' no switchport'] : []),
      ...(state.address==='approved' ? [' '+addressCommand] : []),
      'end',
    ].join('\n')),
    diagnostic('pilot-link','core','Check the pilot port’s operational link and data rate',state=>{
      if (!at400G(state)) return 'Fou1/0/31 has no link. Its port group is still in the default 100G mode.';
      return hasLight(state) ? 'Fou1/0/31 is up at 400 GbE with the approved QSFP-DD optic and no new uncorrectable blocks.' :
        'Fou1/0/31 is enabled for 400 GbE, but there is no receive light from the approved leaf.';
    }),
    diagnostic('pilot-traffic','leaf','Run a fresh bidirectional routed test over the pilot',state=>{
      if (!hasLight(state)) return 'The routed test cannot pass while the 400 GbE optical link is down.';
      return inService(state) ? 'Fresh requests and replies pass between 198.51.100.9 and 198.51.100.10. Both transmit and receive counters advance on the 400 GbE link.' :
        'The 400 GbE link is up, but the local routed configuration is incomplete. The approved pilot test cannot pass.';
    }),
    diagnostic('reference-service','reference','Run fresh traffic checks on all three 100 GbE circuits',()=>
      'Hu1/0/25, Hu1/0/26, and Hu1/0/28 each remain up at 100 GbE. All three live circuits return a new successful application response.'),
  ],
  checks:[
    check('baseline','Document port occupancy and establish working reference services',(_state,history)=>
      observed(history,['inventory','groups','pilot-config','reference-service'],state=>!at400G(state)),
      'Group 1 has three active references. Group 2 has no live circuits, and the staged routed interface settings were recorded before the change.',
      'Inspect both groups, the original pilot configuration, and all three reference paths before applying the hardware change.'),
    check('mode','Prove the scoped mode change cleared the pilot interface settings',(state,history)=>
      at400G(state) && observed(history,['groups','pilot-config'],reading=>at400G(reading) && reading.description==='none' && reading.role==='switchport' && reading.address==='none'),
      'Port 31 is set to 400 GbE, the other three group 2 ports are inactive, and the pilot’s staged interface settings were cleared.',
      'Convert only slot 1 group 2. Read the group mode and original defaults before reapplying the pilot template.'),
    check('service','Verify the configured pilot and all protected 100 GbE references',(state,history)=>{
      const recent=history.slice(history.findLastIndex(event=>event.controlId)+1);
      return inService(state) && state.description==='pilot' && observed(recent,['pilot-config','pilot-link','pilot-traffic','reference-service']);
    },'The routed pilot passes bidirectional traffic at 400 GbE. All three protected 100 GbE circuits still pass fresh traffic checks.',
    'Patch port 31, reapply the approved routed interface settings, and collect fresh interface, pilot, and reference evidence.'),
  ],
  resources:[
    {label:'Cisco IOS XE 17.16 Catalyst 9600 port-group modes and configuration reset',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9600/software/release/17-16/configuration_guide/int_hw/b_1716_int_and_hw_9600_cg/configuring_interface_characteristics.html'},
    {label:'Cisco Catalyst 9600 IOS XE 17.16 command reference and interface labels',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9600/software/release/17-16/command_reference/b_1716_9600_cr/interface_and_hardware_commands.html'},
    {label:'Cisco Catalyst 9600 line-card and supervisor compatibility',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9600/hardware/install/b-c9600-lc-installation-note.html'},
    {label:'Cisco Catalyst 9600 IOS XE 17.16.1 supported 400 GbE optics',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9600/software/release/17-16/release_notes/ol-17-16-9600.html'},
  ],
});
