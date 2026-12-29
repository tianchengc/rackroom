import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const cardGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco9610/hardware/c9610-series-line-card-installation-note.html';
const interfaceGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/infra/interface-characteristics/interface-characteristics-configuration-guide.html';
const approved = 'Te8/0/7';
const staging = 'Te8/0/8';
const assignedInterface = ['te8/0/7','tengigabitethernet8/0/7'];
const showCommands = {
  'show module':'module',
  'show redundancy states':'supervisors',
  'show interfaces status':'ports',
  'show interfaces te8/0/7 switchport':'vlan',
  'show interfaces tengigabitethernet8/0/7 switchport':'vlan',
};

const cardReady = state => state.adapter && state.card==='online';
const collectorLink = state => cardReady(state) && (state.lead===staging || (state.lead===approved && state.enabled));
const serviceReady = state => collectorLink(state) && state.lead===approved;
const observed = (history,...ids) => ids.every(id=>history.some(event=>event.diagnosticId===id));
const fresh = history => history.slice(history.findLastIndex(event=>event.controlId)+1);

export const c9610LineCardAdapterLab = lab({
  id:'c9610-line-card-adapter',area:'Campus smart switch operations',level:'Professional',kind:'Change',minutes:13,
  title:'Commission a Catalyst 9600 copper line card in a C9610R',
  summary:'Install the compatible slot adapter, verify the legacy card comes online, and connect a nearby collector using the reserved 10 GbE copper interface.',
  ticket:'The campus core migration left the new building collector’s 10 GbE copper lead parked. Use the approved spare Catalyst 9600 copper card in reserved slot 8 of the C9610R. Verify the new slot, bring up only the assigned port, and prove the existing building service still uses its original optical card.',
  constraints:[
    'The C9610R runs IOS XE 26.1 with matched Supervisor 3 modules in slots 5 and 6. Slot 2 already hosts the production optical C9610-LC-40YL4CD. Slot 8 is reserved for the C9600-LC-48TX and requires the C9610-LC-ADPT. The lab advances installation and detection as separate checkpoints.',
    `${approved} is the approved 10 GbE interface with VLAN 206 already staged. Enable that port after the module reports OK. The neighboring ${staging} belongs to isolated staging VLAN 999.`,
    'The collector uses a short pretested copper lead and its existing static address. Verify carrier, VLAN, and a fresh collector transaction separately. Keep the existing building path on slot 2 in service.',
  ],
  nodes:[
    node('core','C9610R CORE','Ten-slot chassis · slot 8 reserved for the collector','c9610r'),
    node('spare','COPPER LINE CARD','Catalyst C9600-LC-48TX · 48 RJ-45 interfaces','c9600-lc-48tx'),
    node('adapter','LINE CARD ADAPTER','C9610-LC-ADPT · required for the retained card','c9610-lc-adpt'),
    node('collector','BUILDING COLLECTOR','10GBASE-T appliance · existing VLAN 206 addressing'),
    node('building','EXISTING BUILDING LINKS','Native C9610-LC-40YL4CD in slot 2','c9610-lc-40yl4cd'),
    node('reference','REFERENCE CLIENT','Building service probe over the existing optical path'),
  ],
  links:[
    link('adapter','core','Reserved slot 8 adapter',upIf(state=>state.adapter)),
    link('spare','adapter','Retained card hosted inside the adapter',upIf(cardReady)),
    {...link('collector','spare','New copper patch lead',upIf(collectorLink)),connected:state=>state.lead!==null},
    link('building','core','Existing optical path and slot 2 fabric attachment'),
    link('reference','building','Existing building service traffic'),
  ],
  consoles:{core:{
    label:'IOS XE',hint:'show module',help:Object.keys(showCommands).join('\n'),
    configHelp:`interface ${approved}`,interfaceHelp:'no shutdown\nshutdown',configurationInterface:assignedInterface,
    execute(command,mode,api) {
      if (Object.hasOwn(showCommands,command)) return api.inspect(showCommands[command]);
      if (mode==='interface' && ['shutdown','no shutdown'].includes(command)) {
        return api.apply('enabled',command==='no shutdown').text;
      }
      return '% Command unavailable in this mode. Type ? for help.';
    },
  }},
  controls:[
    {...control('adapter','core','Slot 8 adapter installation',false,option(false,'Slot blank or empty'),option(true,'Seat the C9610-LC-ADPT')),
      blockReason:(state,install)=>!install && state.card!=='empty' ? 'Remove the card before removing the adapter.' : ''},
    {...control('card','core','Slot 8 line card and detection', 'empty',
      option('empty','Remove the line card'),option('seated','Seat the C9600-LC-48TX'),option('online','Advance to completed line card detection')),
      blockReason:(state,target)=>{
        if (target==='empty') return state.lead!==null ? 'Unplug the collector lead before removing the card.' : '';
        if (target==='seated') return state.adapter && state.card==='empty' ? '' : 'Seat the adapter first, and use the empty adapter for this card.';
        return state.adapter && state.card==='seated' ? '' : 'Seat the retained line card before advancing its detection.';
      }},
    {...patchCable('lead','core','Collector 10GBASE-T cable',null,'copper',
      option(approved,approved+' · reserved collector port'),option(staging,staging+' · staging port')),
      blockReason:(state,port)=>port!==null && !cardReady(state) ? 'Confirm the installed card reaches OK before patching the collector.' : ''},
    {...control('enabled','core',approved+' state',false,option(false,'Shutdown'),option(true,'Enabled')),
      consoleOnly:true,blockReason:state=>cardReady(state) ? '' : 'Slot 8 needs to be online before configuring that interface.'},
  ],
  diagnostics:[
    diagnostic('compatibility','spare','Check the shelf label and supported adapter combination',()=>
      'C9600-LC-48TX · retained 48-port RJ-45 card. On the C9610R this card uses the C9610-LC-ADPT. Current chassis release: IOS XE 26.1.'),
    diagnostic('module','core','Read the chassis slot and module status',state=>[
      'Slot  Type                 State',
      '2     C9610-LC-40YL4CD      Ok',
      '5     C9610-SUP-3           Active',
      '6     C9610-SUP-3           Standby',
      state.card==='empty' ? '8     —                    No line card detected' :
        `8     C9600-LC-48TX        ${cardReady(state) ? 'Ok' : 'Initializing'}`,
    ].join('\n')),
    diagnostic('supervisors','core','Read active and standby supervisor state',()=>
      'Slot 5 active, slot 6 standby hot. Configured redundancy mode: SSO. Both supervisors are C9610-SUP-3.'),
    diagnostic('ports','core','Read the assigned and staging port states',state=>!cardReady(state)
      ? 'Slot 8 has no operational Ethernet interfaces yet.' : [
        'Port      Status      VLAN    Speed',
        `${approved}   ${state.enabled ? state.lead===approved ? 'connected   206     10G' : 'notconnect  206     auto' : 'disabled    206     auto'}`,
        `${staging}   ${state.lead===staging ? 'connected   999     10G' : 'notconnect  999     auto'}`,
      ].join('\n')),
    diagnostic('vlan','core','Read the approved access interface’s VLAN',state=>cardReady(state)
      ? `Name: ${approved}\nSwitchport: Enabled\nAdministrative Mode: static access\nAccess Mode VLAN: 206 (collector)` : 'The slot 8 interface is unavailable until the module initializes.'),
    diagnostic('collector-service','collector','Start a fresh collector HTTPS read',state=>serviceReady(state)
      ? 'The collector links at 10 Gb/s in VLAN 206. A new HTTPS request succeeds.'
      : collectorLink(state) ? 'Carrier is up in staging VLAN 999. The collector cannot reach its service there.'
        : 'There is no active Ethernet link from the collector.'),
    diagnostic('reference-service','reference','Start a fresh request from the existing building',()=>
      'Fresh HTTPS succeeds over the native optical card in slot 2. The building uplink remains active.'),
  ],
  checks:[
    check('plan','Verify the approved card, original slot state, and protected path',(_state,history)=>{
      const original = history.filter(event=>event.state?.card==='empty' && !event.state.adapter);
      return observed(original,'compatibility','module','supervisors','reference-service');
    },'Slot 8 is available for the supported card and adapter. The original building path and redundant supervisors work.',
    'With slot 8 empty, read the compatibility label, module and supervisor state, and the reference service.'),
    check('hardware','Verify the detected 48TX and its reserved copper port',(state,history)=>
      serviceReady(state) && observed(fresh(history),'module','ports','vlan'),
    'Slot 8 reports the retained card as OK. The reserved port is enabled, connects at 10 GbE, and belongs to VLAN 206.',
    'Seat the adapter and card, advance its detection, connect the reserved port, and enable it. Reread the module, interface status, and VLAN.'),
    check('service','Verify new collector service and the existing building path',(state,history)=>
      serviceReady(state) && observed(fresh(history),'collector-service','reference-service','supervisors'),
    'Fresh requests succeed over both the newly commissioned copper card and the original optical card. The standby supervisor remains ready.',
    'After the final change, start a fresh transaction from each network and recheck supervisor redundancy.'),
  ],
  resources:[{label:'Cisco C9610 line card and adapter installation',url:cardGuide},
    {label:'Cisco IOS XE interface and C9610 copper-card support',url:interfaceGuide}],
});
