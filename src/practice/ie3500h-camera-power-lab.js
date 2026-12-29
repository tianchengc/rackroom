import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const original = 'Gi1/4';
const approved = 'Tw1/13';
const isolated = 'Tw1/14';
const reference = 'Gi1/5';
const model = 'ie-3500h-12p2mu2xa';
const dataSheet = 'https://www.cisco.com/c/en/us/products/collateral/networking/industrial-switches/ie3500-heavy-duty-series/ie3500-heavy-duty-series-ds.html';
const hardwareGuide = 'https://www.cisco.com/c/en/us/td/docs/IIOT/switches/ie3500h/hw-install-guide/b-ie3500h-hig/m-overview.html';
const interfaceGuide = 'https://www.cisco.com/c/en/us/td/docs/IIOT/switches/ie35xx/sw-config-guide/26-1-1/b_ie3500_2611-cg/configuring_interface_characteristics.html';
const reads = {
  'show interfaces status':'interfaces',
  'show power inline':'power',
  'show running-config interface tw1/13':'port-config',
  'show running-config interface twogigabitethernet1/13':'port-config',
};

const powered = state => state.lead !== null && (state.lead !== approved || state.enabled);
const highPower = state => powered(state) && state.lead !== original;
const cameraVlan = state => powered(state) && state.lead !== isolated;
const observed = (history,...ids) => ids.every(id=>history.some(event=>event.diagnosticId===id));
const current = history => history.slice(history.findLastIndex(event=>event.controlId)+1);

export const ie3500hCameraPowerLab = lab({
  id:'ie3500h-camera-power',area:'Catalyst IE3500 access operations',level:'Associate',kind:'Incident',minutes:10,
  title:'Restore full camera service on a sealed IE3500H switch',
  summary:'Use a 3D X-coded M12 patch panel and the switch console to move a powered camera to the correct 4-pair PoE port.',
  ticket:'The yard camera comes online after a field switch replacement, but the camera’s combined heater and PTZ self-test will not start. The adjacent overview camera is healthy. Trace the M12 lead, verify the per-port power class, and move only the yard camera to the prepared 4-pair PoE port.',
  constraints:[
    `The sealed IE-3500H-12P2MU2XA has a commissioned 54 V DC source and a 240 W PoE budget. Its regular Gigabit X-coded ports support PoE+. ${approved} and ${isolated} are the two 2.5 GbE X-coded ports with up to 60 W of 4-pair PoE each.`,
    `This lab’s yard camera accepts a 30 W PSE allocation for basic video. Its combined heater and PTZ test requires 45 W at the device, which this lab’s camera negotiates using a 60 W allocation. Other connected loads reserve 72 W, including the reference camera.`,
    `${approved} already has the correct access VLAN 62 and automatic inline power. It is administratively down until this change. ${isolated} is reserved for isolated staging in VLAN 64. Enable only the assigned port and leave the reference camera and optical uplink in service.`,
  ],
  nodes:[
    node('camera','YARD CAMERA','X-coded M12 · low-power video and full-power heater/PTZ self-test'),
    node('switch','SEALED FIELD SWITCH','Catalyst IE-3500H-12P2MU2XA · two high-power M12 ports',model),
    node('reference','OVERVIEW CAMERA','Independent reference camera on '+reference+' · VLAN 62'),
    node('distribution','PLANT DISTRIBUTION','Existing 10 GbE fiber uplink · VLAN 62 carried to the recorder'),
    node('recorder','VIDEO RECORDER','Runs a fresh video request and the yard camera diagnostic'),
  ],
  links:[
    {...link('camera','switch','Sealed X-coded M12 · data and power',upIf(powered)),connected:state=>state.lead!==null},
    link('reference','switch','Independent X-coded M12 · PoE and data'),
    link('switch','distribution','Sealed SFP+ handoff on Te1/15'),
    link('distribution','recorder','Video VLAN 62'),
  ],
  consoles:{switch:{
    label:'IOS XE',hint:'show power inline',help:'show interfaces status\nshow power inline',
    privilegedHelp:'show running-config interface '+approved,configHelp:'interface '+approved,
    interfaceHelp:'no shutdown\nshutdown',configurationInterface:['tw1/13','twogigabitethernet1/13'],
    execute(command,mode,api) {
      if (Object.hasOwn(reads,command)) return api.inspect(reads[command]);
      if (mode==='interface' && ['no shutdown','shutdown'].includes(command)) {
        return api.apply('enabled',command==='no shutdown').text;
      }
      return '% Command unavailable in this mode. Type ? for help.';
    },
  }},
  controls:[
    patchCable('lead','switch','Yard camera X-coded M12 lead',original,'m12-x',
      option(original,original+' · Gigabit PoE+'),option(approved,approved+' · 2.5 GbE / 4-pair PoE'),
      option(isolated,isolated+' · 2.5 GbE / staging VLAN')),
    {...control('enabled','switch',approved+' administrative state',false,option(false,'Shutdown'),option(true,'Enabled')),
    consoleOnly:true},
  ],
  diagnostics:[
    diagnostic('interfaces','switch','Read access VLANs, the current patch and uplink carrier',state=>[
      'Port       Status        VLAN    Endpoint',
      `${original}      ${state.lead===original ? 'connected     62      Yard camera' : 'notconnect    62      —'}`,
      `${reference}      connected     62      Overview camera`,
      `${approved}     ${!state.enabled ? 'disabled      62      —' : state.lead===approved ? 'connected     62      Yard camera' : 'notconnect    62      —'}`,
      `${isolated}     ${state.lead===isolated ? 'connected     64      Yard camera' : 'notconnect    64      —'}`,
      'Te1/15     connected     trunk   Plant distribution (10G)',
    ].join('\n')),
    diagnostic('port-config','switch','Read the prepared interface configuration',state=>[
      'interface TwoGigabitEthernet1/13',' description RESERVED YARD CAMERA',' switchport mode access',' switchport access vlan 62',
      ' power inline auto',state.enabled ? ' no shutdown' : ' shutdown',
    ].join('\n')),
    diagnostic('power','switch','Read negotiated port power and chassis budget',state=>{
      const allocation = highPower(state) ? 60 : powered(state) ? 30 : 0;
      return [
        `Available 240 W · Allocated ${72+allocation} W · Remaining ${168-allocation} W`,
        'Existing 72 W includes the overview camera on '+reference+'.',
        allocation ? `${state.lead} · yard camera · ${allocation} W PSE allocation · ${highPower(state) ? '4-pair PoE' : 'PoE+'}` : 'Yard camera has no active PoE allocation.',
      ].join('\n');
    }),
    diagnostic('capability','switch','Identify the X-coded port banks and power limits',()=>
      `IE-3500H-12P2MU2XA · Gi1/1–12: Gigabit X-coded M12 PoE+ (30 W). ${approved} and ${isolated}: multigigabit X-coded M12 4-pair PoE (60 W). Each bank shares the available chassis budget.`),
    diagnostic('yard-test','recorder','Open a new yard video session and run the camera self-test',state=>{
      if (!powered(state)) return 'Yard camera is offline. The recorder cannot open a live session.';
      if (!cameraVlan(state)) return 'Yard camera has power in isolated VLAN 64. The recorder in the plant video network cannot reach it.';
      return highPower(state) ? 'Fresh yard video succeeds. The simultaneous heater and PTZ diagnostic passes with the full-power grant.' :
        'Fresh basic video succeeds. The camera declines the simultaneous heater and PTZ diagnostic and reports low-power mode.';
    }),
    diagnostic('reference-test','recorder','Open a fresh overview camera video stream',()=>
      `Overview video succeeds through VLAN 62. The reference camera is still powered on ${reference} and the distribution trunk is up.`),
  ],
  checks:[
    check('baseline','Correlate partial camera service with its port power',(_state,history)=>{
      const baseline = history.filter(event=>event.state?.lead===original);
      return observed(baseline,'interfaces','capability','power','yard-test','reference-test');
    },'The yard camera has basic video on a 30 W port. Its higher-load diagnostic needs the reserved 4-pair PoE port.',
    'With the original patch in place, inspect the switchport, port bank and PoE allocation, then test both cameras.'),
    check('power-and-path','Verify the assigned port, video VLAN, and higher power grant',(state,history)=>
      state.lead===approved && state.enabled && observed(current(history),'port-config','interfaces','power'),
    'The original X-coded lead is seated at the assigned port, which is enabled in VLAN 62 and grants 60 W.',
    'Move the lead to the approved port and enable it in the console. Reread the interface, VLAN, and PoE allocation.'),
    check('fresh-service','Verify full yard service and the adjacent camera',(state,history)=>
      cameraVlan(state) && highPower(state) && observed(current(history),'yard-test','reference-test'),
    'Fresh yard video and the full-power diagnostic pass. The overview camera still streams.',
    'Run fresh video and diagnostic checks after the cable and interface changes.'),
  ],
  resources:[{label:'Cisco IE3500 Heavy Duty data sheet and PoE capabilities',url:dataSheet},
    {label:'Cisco IE3500H X-coded M12 and optical connectors',url:hardwareGuide},
    {label:'Cisco IOS XE supported hardware and interface naming',url:interfaceGuide}],
});
