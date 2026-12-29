import { check, diagnostic, healthyIf, lab, link, node, option, patchCable, upIf } from './define.js';

const original = 'Tw1/0/17';
const assigned = 'Gi1/0/8';
const wrongVlan = 'Gi1/0/12';
const camera = 'Tw1/0/18';
const dataSheet = 'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-ie9300-rugged-series/catalyst-ie9300-rugged-series-ds.html';
const installationGuide = 'https://www.cisco.com/c/en/us/td/docs/IIOT/switches/ie9300/hw-install-guide/ie93xx-hig/m-product-overview.html';
const routes = {'show interfaces status':'ports','show power inline':'power'};
const sameTelemetryVlan = state => state.patch===original || state.patch===assigned;
const ptpReady = state => state.patch===assigned;
const observed = (history,...ids) => ids.every(id=>history.some(event=>event.diagnosticId===id));
const fresh = history => history.slice(history.findLastIndex(event=>event.controlId)+1);

export const ie9300PtpAccessLab = lab({
  id:'ie9300-ptp-access-port',area:'Industrial networks',level:'Associate',kind:'Incident',minutes:9,
  title:'Move an industrial recorder to a PTP-capable port',
  summary:'Trace a timing fault on a Catalyst IE9320 where telemetry and PoE still work. Move one copper lead to a prepared access port and verify fresh synchronized events.',
  ticket:'The line recorder still sends events to the collector, but its timestamps began drifting after a cabinet repatch. Identify which port the recorder actually uses and move only that lead to the reserved timing port. Check the recorder again and confirm the adjacent inspection camera keeps its stream.',
  constraints:[
    'The cabinet switch is IE-9320-16P8U4X-A on IOS XE 17.18 with 400 W supplies. The recorder supports 1 GbE and takes 13 W from the switch. The fiber timing uplink, grandmaster, and boundary clock are already configured for the default IEEE 1588 profile, domain 0. This equipment is isolated from the running control system.',
    `${assigned} is the reserved 1 GbE PoE+ port with VLAN 70 and PTP prepared. ${wrongVlan} is a spare PoE+ port in camera VLAN 43. Verify the selected connection before moving the recorder.`,
    `Keep the 4-pair PoE camera and its VLAN in service on ${camera}. The cabinet maintenance window allows a brief recorder outage while the cable is moved.`,
  ],
  nodes:[
    node('recorder','LINE RECORDER','VLAN 70 · 1 GbE and PoE · hardware-timestamped events'),
    node('switch','CABINET SWITCH','Catalyst IE-9320-16P8U4X-A · PoE+ and 4PPoE port banks','ie-9320-16p8u4x-a'),
    node('clock','PLANT GRANDMASTER','Catalyst IE-9320-22S2C4X-A · GNSS and domain 0','ie-9320-22s2c4x-a'),
    node('collector','EVENT COLLECTOR','Compares live recorder events to the plant clock'),
    node('camera','INSPECTION CAMERA','VLAN 43 · independent 4PPoE and 2.5 GbE stream'),
  ],
  links:[
    link('recorder','switch','Recorder copper patch · PoE and data',upIf(state=>state.patch!==null)),
    link('clock','switch','Timing and data across the prepared fiber uplink'),
    link('switch','collector','VLAN 70 collector path',healthyIf(sameTelemetryVlan)),
    link('camera','switch','Camera copper patch on the separate 4PPoE bank'),
  ],
  consoles:{switch:{label:'IOS XE',hint:'show interfaces status',readOnly:true,help:Object.keys(routes).join('\n'),
    execute:(command,_mode,api)=>Object.hasOwn(routes,command) ? api.inspect(routes[command]) : '% Type ? for the supported read-only commands.'}},
  controls:[patchCable('patch','switch','Line recorder copper lead',original,'copper',
    option(original,original+' · 2.5 GbE / 4PPoE'),option(assigned,assigned+' · reserved 1 GbE / PoE+'),
    option(wrongVlan,wrongVlan+' · spare 1 GbE / PoE+'))],
  diagnostics:[
    diagnostic('ports','switch','Compare the current and reserved switchports',state=>[
      'Port       Label                 Status        VLAN  Speed',
      `${original}   recorder-temporary    ${state.patch===original ? 'connected     70    1000' : 'notconnect    70    auto'}`,
      `${assigned}    recorder-time         ${state.patch===assigned ? 'connected     70    1000' : 'notconnect    70    auto'}`,
      `${wrongVlan}   camera-spare          ${state.patch===wrongVlan ? 'connected     43    1000' : 'notconnect    43    auto'}`,
      `${camera}   inspection-camera     connected     43    2500`,
    ].join('\n')),
    diagnostic('capability','switch','Read platform and port timing capabilities',state=>[
      'Chassis: IE-9320-16P8U4X-A · standalone boundary clock',
      'The 2.5 GbE port bank does not support PTP, including ports negotiated to 1 GbE.',
      `${assigned} · 1 GbE PoE+ · VLAN 70 · PTP domain 0 ${ptpReady(state) ? 'sending Sync' : 'configured, link down'}`,
      'Grandmaster-facing fiber remains synchronized in domain 0.',
    ].join('\n')),
    diagnostic('power','switch','Read inline power for both connected endpoints',state=>[
      state.patch ? `${state.patch} · recorder · 13 W · powered` : 'Recorder copper lead is disconnected.',
      `${camera} · inspection camera · 4-pair PoE · 60 W · powered`,
    ].join('\n')),
    diagnostic('collector','collector','Compare a new event with the plant reference',state=>{
      if (!sameTelemetryVlan(state)) return 'No new recorder events reach the VLAN 70 collector.';
      return ptpReady(state) ? 'Fresh event received. Recorder is locked in domain 0. Measured time offset +0.7 μs, within the ±2 μs acceptance window.' :
        'Fresh event received with unchanged network reachability. Recorder remains in holdover and is +420 μs from the plant reference.';
    }),
    diagnostic('camera','camera','Open a fresh inspection video stream',()=>
      'Inspection camera comes up in a new viewing session. It remains powered and linked at 2.5 Gb/s on VLAN 43.'),
  ],
  checks:[
    check('cause','Distinguish the timing fault from link and power',(_state,history)=>{
      const originalPath = history.filter(event=>event.state?.patch===original);
      return observed(originalPath,'ports','power','capability','collector','camera');
    },'The recorder still sends events. The switch’s 2.5 GbE port bank lacks PTP support.',
    'With the original port attached, compare switchports, inline power, model timing capabilities, and fresh recorder and camera results.'),
    check('port','Move the recorder to the prepared 1 GbE port and verify timing',(state,history)=>
      ptpReady(state) && observed(fresh(history),'ports','capability','collector'),
    'The recorder is on the reserved VLAN 70 port and new events meet the synchronization tolerance.',
    'Unplug the lead, connect it to the reserved port, and confirm the port, clock, and new event timestamps.'),
    check('reference','Verify power and the reference camera after the move',(state,history)=>
      ptpReady(state) && observed(fresh(history),'power','camera'),
    'Both endpoints are powered on their assigned banks and the reference camera still streams.',
    'Read inline power and open a new camera stream after repatching.'),
  ],
  resources:[{label:'Cisco IE9300 data sheet and 2.5 GbE PTP restriction',url:dataSheet},
    {label:'Cisco IE9300 hardware guide and port layouts',url:installationGuide}],
});
