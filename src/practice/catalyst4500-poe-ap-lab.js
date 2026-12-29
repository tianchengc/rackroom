import { check, control, diagnostic, lab, link, node, option, patchCable } from './define.js';

const oldPort = 'GigabitEthernet2/17';
const newPort = 'GigabitEthernet5/17';
const idleLoad = 1220;
const budget = 1400;
const isFullPower = state=>state.apLead==='poe-plus' && state.portCap==='30000';
const initial = state=>state.apLead==='classic' && state.portCap==='15400';
const allocation = state=>!state.apLead ? 0 : isFullPower(state) ? 30 : 15.4;
const portReadings = {
  'show module':'modules',
  'show power':'budget',
  ['show power inline '+oldPort.toLowerCase()]:'old-power',
  ['show power inline '+newPort.toLowerCase()]:'new-power',
  ['show running-config interface '+newPort.toLowerCase()]:'new-config',
};

function openPoeConsole(hostname,api) {
  let mode = 'exec';
  const prompt = ()=>hostname + {exec:'#',config:'(config)#',interface:'(config-if)#'}[mode];
  function interpret(line) {
    const command = line.replace(/\b(?:gi|gigabitethernet)\s*([25]\/17)\b/g,'gigabitethernet$1');
    if (command==='?' || command==='help') {
      if (mode==='exec') return ['configure terminal',...Object.keys(portReadings)].join('\n');
      const local = mode==='config' ? 'interface '+newPort : 'power inline auto max <milliwatts>';
      return [local,'exit','end',...Object.keys(portReadings).map(reading=>'do '+reading)].join('\n');
    }
    const read = mode==='exec' ? command : command.startsWith('do ') && command.slice(3);
    if (Object.hasOwn(portReadings,read)) return api.inspect(portReadings[read]);
    if (mode==='exec' && ['configure terminal','conf t','config t'].includes(command)) {
      mode = 'config';
      return '';
    }
    if (mode!=='exec' && command==='end') {
      mode = 'exec';
      return '';
    }
    if (mode!=='exec' && command==='exit') {
      mode = mode==='interface' ? 'config' : 'exec';
      return '';
    }
    if (mode!=='exec' && /^(?:interface|int) gigabitethernet5\/17$/.test(command)) {
      mode = 'interface';
      return '';
    }
    const cap = mode==='interface' && /^power inline auto max (15400|30000)$/.exec(command);
    if (cap) {
      api.apply('portCap',cap[1]);
      return '';
    }
    return '% Command outside the approved interface or current mode. Type ? for help.';
  }
  return {prompt,interpret};
}

function recent(history,...ids) {
  const readings = history.slice(history.findLastIndex(event=>event.controlId)+1);
  return ids.every(id=>readings.some(event=>event.diagnosticId===id));
}

export const catalyst4500PoeApLab = lab({
  id:'catalyst4500-poe-ap-move',area:'Installed Catalyst operations',level:'Professional',kind:'Change',minutes:13,
  title:'Restore full AP radio operation on a modular switch',
  summary:'Separate chassis power capacity, line-card power capability, and the per-port allocation limit.',
  ticket:'A Catalyst 9120AXI access point joined the controller after a closet rebuild, but both radios report reduced capacity. Trace the AP patch to a qualified PoE+ port, correct that port’s power limit, and verify the AP and the neighboring voice service.',
  constraints:[
    'The 4507R+E runs IOS XE with a Supervisor 7-E. Slot 2 offers legacy IEEE 802.3af PoE. Slot 5 has a PoE+ capable card and one approved port with the matching AP trunk already provisioned.',
    'Only move the AP jumper and change the approved '+newPort+' power setting. Keep the dual supplies in redundant mode. Leave both trunks and every other port as found.',
    'The AP may stay joined at 802.3af power while both radios are reduced. The PoE+ switch port can allocate 30 W, and the AP can receive up to 25.5 W. Verify radio capability and a fresh client connection over the existing 1 GbE trunk.',
  ],
  nodes:[
    node('closet','C4507E','Catalyst 4507R+E · IOS XE and duplex power feeds','ws-c4507r+e'),
    node('legacy','SLOT 2','Classic line card · IEEE 802.3af','ws-x4548-gb-rj45v'),
    node('alternate','SLOT 5','E-series access card · IEEE 802.3at PoE+','ws-x4748-rj45v+e'),
    node('ap','PILOT AP','Catalyst 9120AXI · registered, radio capacity check','c9120axi'),
    node('wlc','WIRELESS CONTROLLER','Existing management and registration path','c9800'),
    node('client','PILOT WI-FI CLIENT','Association and application check'),
    node('phone','REFERENCE PHONE','Independent powered port and voice service'),
  ],
  links:[
    link('closet','legacy','Classic 48-port installed line card'),
    link('closet','alternate','PoE+ 48-port installed line card'),
    {...link('legacy','ap',oldPort+' · legacy 15.4 W PoE'),connected:state=>state.apLead==='classic'},
    {...link('alternate','ap',newPort+' · PoE+ capable AP trunk'),connected:state=>state.apLead==='poe-plus'},
    link('closet','wlc','AP management VLAN and controller path'),
    link('ap','client','Pilot radio and client association',state=>!state.apLead ? 'down' : isFullPower(state) ? 'up' : 'degraded'),
    link('closet','phone','Untouched voice VLAN and powered port'),
  ],
  consoles:{closet:{label:'IOS XE',hint:'show power inline gigabitethernet 2/17',openSession:openPoeConsole}},
  controls:[
    patchCable('apLead','closet','Pilot AP copper patch lead','classic','copper',
      option('classic','Gi2/17 · classic PoE card'),option('poe-plus','Gi5/17 · PoE+ card')),
    {...control('portCap','closet',newPort+' automatic power limit','15400',
      option('15400','15.4 W'),option('30000','30 W')),consoleOnly:true},
  ],
  diagnostics:[
    diagnostic('modules','closet','Inventory each line card’s supported power mode',()=>
      'Slot 2 · WS-X4548-GB-RJ45V · 802.3af, 15.4 W maximum per port\nSlot 3 · WS-X45-SUP7-E · IOS XE\n'+
      'Slot 5 · WS-X4748-RJ45V+E · 802.3at, 30 W maximum per port'),
    diagnostic('budget','closet','Check the available PoE budget with the supplies redundant',state=>{
      const used = idleLoad + allocation(state);
      return 'Configured mode: redundant · PS1 and PS2: good\nPoE budget from one supply: '+budget+
        ' W · allocated: '+used.toFixed(1)+' W · remaining: '+(budget-used).toFixed(1)+' W.';
    }),
    diagnostic('old-power','closet','Read power and class on the original classic port',state=>
      'Interface   Admin  Oper  Alloc (W)  Max (W)\nGi2/17      auto   '+
      (state.apLead==='classic' ? 'on    15.4       15.4' : 'off   0.0        15.4')),
    diagnostic('new-power','closet','Read the port’s current allocation and administrative maximum',state=>
      'Interface   Admin  Oper  Alloc (W)  Max (W)\nGi5/17      auto   '+
      (state.apLead!=='poe-plus' ? 'off   0.0        ' : isFullPower(state) ? 'on    30.0       ' : 'on    15.4       ')+
      (Number(state.portCap)/1000).toFixed(1)),
    diagnostic('new-config','closet','Read the approval target’s trunk and per-port power setting',state=>
      'interface '+newPort+'\n switchport mode trunk\n switchport trunk allowed vlan 55,120'+
      '\n power inline auto max '+state.portCap),
    diagnostic('radio','ap','Read the AP’s reported power and radio capabilities',state=>{
      if (!state.apLead) return 'AP disconnected. No controller status from the current patch state.';
      return isFullPower(state)
        ? 'AP joined. Power source: 802.3at. Both radios report the approved full-power profile. Wired uplink: 1 GbE.'
        : 'AP joined. Power source: 802.3af. Both radios reduced to 1×1 and USB disabled. Wired uplink: 1 GbE.';
    }),
    diagnostic('client-traffic','client','Run a fresh association and application check at the pilot AP',state=>
      isFullPower(state) ? 'The pilot client negotiates two spatial streams and receives an application response through this AP.' :
        state.apLead ? 'The client reaches the application, but the reduced AP profile supports only one spatial stream.' :
          'The pilot BSSID is unavailable and the client cannot associate.'),
    diagnostic('voice-probe','phone','Place a fresh call on the independent reference port',()=>
      'The reference phone remains powered on its original port. A new call establishes signaling and bidirectional audio.'),
  ],
  checks:[
    check('baseline','Identify hardware and per-port power limits before changing the patch',(_state,history)=>
      ['modules','budget','old-power','new-config','radio'].every(id=>history.some(event=>event.diagnosticId===id && initial(event.state))),
      'The AP was working at legacy power. The chassis had redundant capacity, but the spare PoE+ port still had a 15.4 W limit.',
      'Capture card inventory, redundant power budget, original port allocation, approved alternate configuration, and AP radio state before changing anything.'),
    check('poe-plus','Verify the new physical port negotiates full AP power',(state,history)=>
      isFullPower(state) && recent(history,'budget','old-power','new-power','radio'),
      'The AP uses the approved PoE+ port, the original port is clear, and the redundant supply budget covers the higher allocation.',
      'Move the lead and set a 30 W automatic limit on the approved port. Rerun the chassis, both port, and AP power observations.'),
    check('service','Verify the client and the unchanged voice path',(state,history)=>
      isFullPower(state) && recent(history,'client-traffic','voice-probe'),
      'A fresh client connection exercises the restored radio profile, and a call on the reference port has bidirectional audio.',
      'After the last change, run a new client session from this AP and a new call from the reference phone.'),
  ],
  resources:[
    {label:'Cisco Catalyst 4500-E chassis and supervisor slots',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst4500/hardware/catalyst4500e/installation/guide/Eseries/01intro.html'},
    {label:'Cisco Catalyst 4500 line-card capabilities',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst4500/hardware/configuration/notes/OL_25315.html'},
    {label:'Cisco Catalyst 4500 IOS XE power inline command reference',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst4500/XE3-11-0E/command/reference/xe-311-cmd/int_sess.html'},
    {label:'Cisco Catalyst 9120AX AP power and radio requirements',url:'https://www.cisco.com/c/en/us/td/docs/wireless/access_point/9120ax/quick/guide/ap9120ax-getstart.html'},
  ],
});
