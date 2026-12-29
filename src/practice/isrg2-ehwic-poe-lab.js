import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const port = 'GigabitEthernet0/1/2';
const guide = 'https://www.cisco.com/c/en/us/td/docs/routers/access/interfaces/software/feature/guide/geshwic_cfg.html';
const patched = state=>state.phoneLead==='ehwic';
const automatic = state=>state.speed==='auto' && state.duplex==='auto';
const powered = state=>patched(state) && automatic(state);
const reads = {
  'show inventory':'inventory',
  'show power inline':'poe',
  ['show running-config interface '+port.toLowerCase()]:'port-config',
};

function execute(line,mode,api) {
  const command = line.replace(/\b(?:gi|gigabitethernet)\s*0\/1\/2\b/g,port.toLowerCase());
  if (['user','privileged'].includes(mode) && Object.hasOwn(reads,command)) return api.inspect(reads[command]);
  if (mode==='interface') {
    const speed = /^speed (100|auto)$/.exec(command);
    const duplex = /^duplex (full|auto)$/.exec(command);
    if (speed) return api.apply('speed',speed[1]).text;
    if (duplex) return api.apply('duplex',duplex[1]).text;
  }
  return '% Command unavailable in this mode. Type ? for help.';
}

function observationsMatch(history,ids,condition=()=>true) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id && condition(event.state)));
}

export const isrG2EhwicPoeLab = lab({
  id:'isrg2-ehwic-poe-negotiation',area:'Installed integrated branch routing',level:'Professional',kind:'Incident',minutes:13,
  title:'Restore inline power on an ISR G2 EtherSwitch port',
  summary:'Trace a phone to a PoE-capable EHWIC and recover inline power with the correct Ethernet settings.',
  ticket:'The counter phone has been dark since a branch rack change. Its copper lead now lands on an unused native Ethernet port. Move it to the approved EtherSwitch port, diagnose the remaining power failure, and verify calls from both the repaired and reference handsets.',
  constraints:[
    'The Cisco 2911 uses Cisco IOS and has a PWR-2911-POE supply and EHWIC-4ESG-P in slot 1. The native routed Ethernet ports are separate. The approved switchport is Gi0/1/2.',
    'The approved switchport already has the correct data and voice VLANs and power inline auto. A previous test fixture used fixed Ethernet settings. Only the counter lead and the target port’s speed and duplex are in scope.',
    'After patching, compare the module and supply, current Power over Ethernet (PoE) state, and port configuration with the powered reference phone before changing settings. Keep both the original voice network and branch WAN in service.',
  ],
  nodes:[
    node('router','BRANCH 2911','Installed IOS router · native WAN and internal PoE supply','cisco2911-k9'),
    node('card','ETHER SWITCH SLOT 1','EHWIC-4ESG-P · four GbE switchports with supported inline power','ehwic-4esg-p'),
    node('counter','COUNTER PHONE','PoE-only IP handset · needs registration and a fresh call'),
    node('reference','OFFICE PHONE','Independent PoE port and call path on the same EHWIC'),
    node('call-control','CALL CONTROL','Existing registration and voice service'),
    node('client','ORDER TERMINAL','Checks the unaffected branch WAN application'),
  ],
  links:[
    link('router','card','Slot 1 · EtherSwitch module data and PoE supply'),
    {...link('counter','router','Gi0/2 · native Ethernet without PoE',()=> 'down'),connected:state=>state.phoneLead==='native'},
    {...link('counter','card','Gi0/1/2 · target phone switchport',upIf(powered)),connected:patched},
    link('reference','card','Gi0/1/0 · independent PoE phone port'),
    link('router','call-control','Existing voice VLAN and routed reachability'),
    link('client','router','Independent data network and WAN session'),
  ],
  consoles:{router:{label:'IOS',hint:'show power inline',help:Object.keys(reads).join('\n'),
    configHelp:'interface '+port,interfaceHelp:'speed {auto|100}\nduplex {auto|full}',
    configurationInterface:[port.toLowerCase(),'gi0/1/2'],execute}},
  controls:[
    patchCable('phoneLead','router','Counter handset copper lead','native','copper',
      option('native','Gi0/2 · native routed Ethernet'),option('ehwic','Gi0/1/2 · slot 1 EtherSwitch')),
    {...control('speed','router',port+' speed','100',option('100','Forced 100 Mb/s'),option('auto','Auto')),consoleOnly:true},
    {...control('duplex','router',port+' duplex','full',option('full','Forced full duplex'),option('auto','Auto')),consoleOnly:true},
  ],
  diagnostics:[
    diagnostic('inventory','router','Identify the physical cards and available Power over Ethernet',()=>
      'Chassis: CISCO2911/K9\nSlot 1: EHWIC-4ESG-P\nPower supply: PWR-2911-POE, operational. Available PoE capacity covers both handsets.\nNative routed Gi0/2 is outside the EtherSwitch module.'),
    diagnostic('trace','router','Trace the handset lead to the port label',state=>{
      if (!state.phoneLead) return 'The counter phone lead is unplugged.';
      return patched(state) ? 'The counter lead is patched to slot 1 port 2, Gi0/1/2.'
        : 'The counter lead is on Gi0/2, an unused native router jack without PoE.';
    }),
    diagnostic('poe','router','Compare inline power on the target and reference ports',state=>
      'Interface    Config  Device    Powered  State\n'+
      'Gi0/1/0      auto    IEEE PD   On       PHONE\n'+
      'Gi0/1/2      auto    '+(powered(state) ? 'IEEE PD   On       PHONE' : 'Unknown   Off      UNKNOWN')),
    diagnostic('port-config','router','Read the target port’s speed, duplex, and voice settings',state=>
      'interface '+port+'\n switchport mode access\n switchport access vlan 62\n switchport voice vlan 63\n power inline auto\n speed '+state.speed+'\n duplex '+state.duplex),
    diagnostic('counter-call','counter','Check power, registration, and a fresh call on the counter phone',state=>
      powered(state) ? 'The handset boots on inline power, registers on the existing voice VLAN, and completes a new call with two-way audio.'
        : 'The handset has no inline power. It cannot boot, register, or place a call.'),
    diagnostic('reference-call','reference','Place a fresh call from the independent handset',()=>
      'The office phone remains powered on its original port and completes a fresh call with two-way audio.'),
    diagnostic('order-test','client','Start a new transaction across the branch WAN',()=>
      'The order terminal receives a fresh application response across the existing WAN.'),
  ],
  checks:[
    check('locate','Identify the PoE-capable slot and the original patch fault',(_state,history)=>
      observationsMatch(history,['inventory','trace'],state=>state.phoneLead==='native'),
      'The approved EHWIC and supply support PoE, and the handset was initially patched to native Ethernet.',
      'Capture the module and supply inventory and trace where the original lead lands before moving it.'),
    check('diagnose','Confirm the phone is patched and record the remaining power fault',(_state,history)=>
      observationsMatch(history,['trace','poe','port-config'],state=>patched(state) && state.speed==='100' && state.duplex==='full'),
      'The handset was on the correct module and configured for automatic inline power, but fixed speed and duplex prevented PoE on that port.',
      'Move the lead to Gi0/1/2 and capture a fresh trace, power reading, and original port configuration before changing negotiation.'),
    check('service','Verify restored power and calls while the branch stays online',(state,history)=>{
      const recent=history.slice(history.findLastIndex(event=>event.controlId)+1);
      return powered(state) && observationsMatch(recent,['poe','port-config','counter-call','reference-call','order-test']);
    },'The repaired port supplies inline power and both handsets complete new calls. The branch WAN transaction also succeeds.',
    'Set both speed and duplex to auto only on the approved port. Refresh power and configuration, run both calls, and check the branch application.'),
  ],
  resources:[
    {label:'Cisco Gigabit EtherSwitch EHWIC inline power operation and configuration',url:guide},
    {label:'Cisco ISR G2 chassis, native ports, and expansion slots',url:'https://www.cisco.com/c/en/us/td/docs/routers/access/2900/hardware/installation/guide/Hardware_Installation_Guide/Overview.html'},
    {label:'Cisco ISR G2 PoE supply ordering guide',url:'https://www.cisco.com/c/en/us/products/collateral/routers/1900-series-integrated-services-routers-isr/ordering_guide_c07_557736.html'},
  ],
});
