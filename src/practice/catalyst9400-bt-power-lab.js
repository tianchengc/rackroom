import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const pilotPort = 'GigabitEthernet5/0/12';
const allocation = {legacy:30,restarting:0,bt:60};
const converting = state=>state.powerMode==='bt' && state.replay==='restart';
const pilotMode = state=>converting(state) ? 'restarting' : state.powerMode;
const runningBt = state=>pilotMode(state)==='bt';
const reads = {
  'show module':'modules',
  'show power inline':'budget',
  ['show power inline '+pilotPort.toLowerCase()+' detail']:'pilot-power',
};

function openPowerConsole(hostname,api) {
  let mode = 'exec';
  return {
    prompt:()=>hostname+(mode==='config' ? '(config)#' : '#'),
    interpret(line) {
      const command = line.replace(/\b(?:gi|gigabitethernet)\s*5\/0\/12\b/,'gigabitethernet5/0/12');
      if (command==='?' || command==='help') return mode==='exec' ? ['configure terminal',...Object.keys(reads)].join('\n') :
        ['hw-module slot <slot> upoe-plus','end','exit',...Object.keys(reads).map(read=>'do '+read)].join('\n');
      const read = mode==='exec' ? command : command.startsWith('do ') && command.slice(3);
      if (Object.hasOwn(reads,read)) return api.inspect(reads[read]);
      if (mode==='exec' && ['configure terminal','conf t','config t'].includes(command)) {
        mode = 'config';
        return '';
      }
      if (mode==='config' && ['end','exit'].includes(command)) {
        mode = 'exec';
        return '';
      }
      const slot = mode==='config' && /^hw-module slot (\d+) upoe-plus$/.exec(command)?.[1];
      if (slot==='2') return '% Slot 2 is a Type 4 line card with native IEEE 802.3bt. Mode conversion is unsupported.';
      if (slot==='5') {
        if (api.state().powerMode==='bt') return '% Slot 5 is already configured for IEEE 802.3bt.';
        api.apply('powerMode','bt');
        mode = 'exec';
        return 'Performing OIR to update PoE firmware on chassis 1 slot 5.\n%IOSXE_OIR-6-REMSPA: SPA removed from subslot 5/0, interfaces disabled';
      }
      return '% Command outside the approved line card or current mode. Type ? for help.';
    },
  };
}

function observed(history,ids,condition) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id && condition(event.state)));
}

export const catalyst9400BtPowerLab = lab({
  id:'catalyst9400-bt-power-mode',area:'Catalyst modular campus operations',level:'Professional',kind:'Change',minutes:12,
  title:'Enable IEEE 802.3bt on a Catalyst 9400 line card',
  summary:'Verify a whole-card maintenance window, convert one Type 3 line card, and compare camera service across its restart.',
  ticket:'A pilot loading-dock camera on the Catalyst 9407R can stream basic video, but its motor and heater test refuses to start. The camera supports IEEE 802.3bt Class 6 and is using its two-pair fallback. Verify the planned slot-only change, exercise the camera under load, and prove the independent lobby camera stays in service.',
  constraints:[
    'The pilot cabled to slot 5 is the only device on that C9400-LC-48UX. The approved window covers all of its ports. The reference camera uses a C9400-LC-48HX in slot 2, and both cards run with C9400X-SUP-2 supervisors on IOS XE 17.17.',
    'Confirm the existing PoE mode and available budget before changing slot 5. Its approved copper run uses all four pairs. The camera has an IEEE two-pair fallback and requires a 60 W PSE allocation for its full profile. Leave all port policies, patching, power feeds, and slot 2 as found.',
    'Changing a supported card’s power mode triggers an online insertion and removal (OIR) restart of that slot. Observe the window while slot 5 is restarting, then advance the replay to the recovery interval and verify again.',
  ],
  nodes:[
    node('access','CAMPUS ACCESS','C9407R with dual C9400X-SUP-2 supervisors and redundant feeds','c9407r'),
    node('pilot-card','SLOT 5','C9400-LC-48UX · configurable IEEE 802.3bt Type 3','c9400-lc-48ux'),
    node('reference-card','SLOT 2','C9400-LC-48HX · native Type 4 reference card','c9400-lc-48hx'),
    node('pilot-camera','DOCK PILOT','IEEE Type 3 Class 6 motor and heater camera'),
    node('reference-camera','LOBBY CAMERA','Continuity check on an independent line card'),
    node('recorder','VIDEO SERVICE','Operator station for fresh camera tests'),
  ],
  links:[
    link('access','pilot-card','Slot 5 chassis backplane',upIf(state=>!converting(state))),
    link('pilot-card','pilot-camera','Gi5/0/12 · PoE and camera data',state=>converting(state) ? 'down' : runningBt(state) ? 'up' : 'degraded'),
    link('access','reference-card','Slot 2 chassis backplane remains available'),
    link('reference-card','reference-camera','Independent camera power and data'),
    link('access','recorder','Existing uplinks to video service'),
  ],
  consoles:{access:{label:'IOS XE',hint:'show module',openSession:openPowerConsole}},
  controls:[
    {...control('powerMode','access','Slot 5 configured power mode','legacy',
      option('legacy','802.3at / Cisco UPOE'),option('bt','IEEE 802.3bt Type 3')),consoleOnly:true},
    {...control('replay','pilot-card','Change window replay','restart',
      option('restart','During slot 5 restart'),option('ready','After slot 5 returns')),
    blockReason:state=>state.powerMode!=='bt' ? 'Begin the approved line-card change before reviewing its recovery.' : undefined},
  ],
  diagnostics:[
    diagnostic('modules','access','Check line-card inventory and operational status',state=>[
      'Slot   Card             Status',
      '2      C9400-LC-48HX    ok',
      '3      C9400X-SUP-2     active',
      '4      C9400X-SUP-2     standby',
      '5      C9400-LC-48UX    '+(converting(state) ? 'restarting' : 'ok'),
    ].join('\n')),
    diagnostic('budget','access','Check available PoE power before adding the pilot load',state=>{
      const budget = 2320;
      const used = 1590+allocation[pilotMode(state)];
      return 'PoE budget: '+budget+' W · allocated: '+used+' W · remaining: '+(budget-used)+' W.';
    }),
    diagnostic('pilot-power','access','Read the pilot port’s negotiated class and pair status',state=>{
      const mode = pilotMode(state);
      if (mode==='restarting') return pilotPort+' is unavailable while slot 5 completes OIR.';
      const negotiatedBt = mode==='bt';
      return 'Interface: Gi5/0/12\nInline power mode: auto\n'+
        'Card power mode: '+(negotiatedBt ? 'IEEE 802.3bt Type 3' : '802.3at / Cisco UPOE')+'\n'+
        'Operational status (Alt-A,B): '+(negotiatedBt ? 'on,on' : 'on,off')+'\n'+
        'IEEE assigned class: '+(negotiatedBt ? '6' : '4')+'\n'+
        'Power allocated at the switch port: '+allocation[mode]+' W.';
    }),
    diagnostic('pilot-service','pilot-camera','Run a fresh stream and simultaneous pan and heater test',state=>{
      if (converting(state)) return 'The pilot is unreachable while slot 5 restarts. The video and camera controls are temporarily unavailable.';
      return runningBt(state) ? 'A new stream starts and the camera completes the pan and heater test together. No power fault or stream drop appears under this load.' :
        'The camera starts a fresh basic stream, but refuses the simultaneous pan and heater test on its negotiated two-pair power profile.';
    }),
    diagnostic('reference-service','reference-camera','Start a new stream from the independent lobby camera',()=>
      'The lobby camera remains powered on slot 2 and opens a fresh stream to the same video service.'),
  ],
  checks:[
    check('baseline','Record the power mode, capacity, and pilot limitation before conversion',(_state,history)=>
      observed(history,['modules','budget','pilot-power','pilot-service'],state=>state.powerMode==='legacy'),
      'The pilot slot is eligible for Type 3 conversion and has available capacity. The camera’s current assignment only supports its basic profile.',
      'Capture the inventory, budget, negotiated class, and limited camera test before modifying slot 5.'),
    check('scope','Verify the card restart and reference path during the change',(_state,history)=>
      observed(history,['modules','pilot-service','reference-service'],converting),
      'Slot 5 restarted and its pilot path was interrupted. The camera on slot 2 kept serving new streams.',
      'Run the permitted slot 5 conversion, then check module status and both camera paths in the restart interval.'),
    check('service','Confirm four-pair power and video under load after recovery',(state,history)=>{
      const recent=history.slice(history.findLastIndex(event=>event.controlId)+1);
      return runningBt(state) && observed(recent,['modules','pilot-power','pilot-service','reference-service'],runningBt);
    },'Slot 5 is online with a 60 W Class 6 allocation over four pairs. The pilot passes its load test and the reference camera still streams.',
    'Review the recovered interval and collect fresh slot, port, and service evidence from both cameras.'),
  ],
  resources:[
    {label:'Cisco Catalyst 9400 Type 3 PoE mode and its slot restart behavior',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9400/software/release/17-17/configuration_guide/int_hw/b_1717_int_and_hw_9400_cg/configuring_poe.html'},
    {label:'Cisco Catalyst 9400 line-card and supervisor compatibility',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9400/hardware/sw_mod_install/b-c9400-mod-note.html'},
    {label:'Cisco IEEE PoE class, four-pair cabling, and conversion example',url:'https://www.cisco.com/c/en/us/solutions/collateral/enterprise-networks/nb-06-upoe-plus-it-ot-wp-cte-en.html'},
  ],
});
