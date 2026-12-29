import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const perfGuide = 'https://www.cisco.com/c/en/us/support/docs/routers/4000-series-integrated-services-routers/217135-performance-license-on-cisco-isr4000.html';
const base = '100000';
const performance = '300000';
const currentLevel = state=>state.active===performance;

const readings = {
  'show interfaces gigabitethernet0/0/0':'physical',
  'show platform hardware throughput level':'platform',
  'show running-config | include throughput':'running',
  'show license summary':'entitlement',
};

const console = {
  label:'ISR4331 IOS XE',
  hint:'show platform hardware throughput level',
  help:Object.keys(readings).join('\n'),
  privilegedHelp:'write memory\nreload',
  configHelp:'platform hardware throughput level {100000|300000}',
  execute(command,mode,api) {
    const state = api.state();
    if (Object.hasOwn(readings,command) && ['user','privileged'].includes(mode)) return api.inspect(readings[command]);
    const value = /^platform hardware throughput level (100000|300000)$/.exec(command)?.[1];
    if (value && mode==='config') {
      api.apply('requested',value);
      return '% Please write mem and reload';
    }
    if (command==='write memory' && mode==='privileged') {
      api.apply('saved',state.requested);
      return 'Building configuration... [OK]';
    }
    if (command==='reload' && mode==='privileged') {
      api.apply('requested',state.saved);
      api.apply('active',state.saved);
      return 'Simulated maintenance reload complete. The router booted with the saved throughput level. Check the active level and run fresh traffic tests.';
    }
    return '% Command unavailable in this mode. Type ? for help.';
  },
};

function level(id,label) {
  return {...control(id,'edge',label,base,option(base,'100 Mbps'),option(performance,'300 Mbps')),consoleOnly:true};
}

export const isr4000ThroughputLab = lab({
  id:'isr4000-throughput-recovery',area:'Installed WAN edge operations',level:'Professional',kind:'Incident',minutes:11,
  title:'Restore licensed throughput on a replacement ISR4331',
  summary:'Separate a 1 GbE physical handoff from a lower forwarding limit, apply the approved performance level, and prove service over a fresh transfer.',
  ticket:'Backup jobs slow down after a replacement ISR4331 is installed. The WAN hands off at 1 GbE and the provider circuit supports 250 Mb/s. A maintenance window allows one planned branch reload. Find the active router limit, apply the entitlements already assigned to the replacement, and validate real traffic.',
  constraints:[
    'Use the authorized ISR4331 Performance level of 300000 kb/s. The Smart Licensing Using Policy record for this replacement has already been reviewed and approved.',
    'Keep the application routing and existing interface QoS unchanged. The same 240 Mb/s offered-load replay must deliver at least 200 Mb/s of backup traffic and complete the separate order status request.',
  ],
  nodes:[
    node('backup','BRANCH BACKUP HOST','Replays the same backup upload to compare before and after'),
    node('edge','BR-ISR4331','Replacement Cisco ISR4331 with two operating levels','isr4000'),
    node('remote','WAN BACKUP SERVICE','Receives the test upload over the existing provider circuit'),
    node('orders','ORDER STATUS CLIENT','Independent interactive service on the branch LAN'),
  ],
  links:[
    link('backup','edge','Branch Ethernet and existing routed VLAN'),
    link('edge','remote','1 GbE handoff · 250 Mb/s circuit',healthyIf(currentLevel)),
    link('orders','edge','Independent branch application client'),
  ],
  consoles:{edge:console},
  controls:[level('requested','Running throughput configuration'),level('saved','Startup throughput configuration'),level('active','Operating forwarding level')],
  diagnostics:[
    diagnostic('physical','edge','Check the physical WAN handoff and interface counters',()=>
      'Gi0/0/0 is up, full duplex at 1 Gb/s. Under the same replay no new CRC errors or interface policy drops appear.'),
    diagnostic('platform','edge','Read the active platform forwarding limit',state=>
      'The current throughput level is '+state.active+' kb/s. The running configuration requests '+state.requested+' kb/s.'),
    diagnostic('running','edge','Check the running throughput setting',state=>'platform hardware throughput level '+state.requested),
    diagnostic('entitlement','edge','Confirm the replacement’s provisioned performance tier',()=>
      'The maintenance record confirms the network account has assigned the ISR4331 Performance entitlement. The approved forwarding tier is 300000 kb/s.'),
    diagnostic('transfer','backup','Replay a new backup transfer',state=>currentLevel(state) ?
      'The offered upload remains 240 Mb/s. The remote service sees 223 Mb/s and acknowledges the new backup segment.' :
      'The offered upload is 240 Mb/s. The remote service receives 98 Mb/s, matching the platform’s 100 Mb/s tier.'),
    diagnostic('order','orders','Open a new order status request during the replay',state=>currentLevel(state) ?
      'The order API returns HTTP 200 within the branch latency target during the backup replay.' :
      'The order API replies, but the measured response exceeds the branch latency target under the same replay.'),
  ],
  checks:[
    check('cause','Document the original platform limit and authorized tier',(_state,history)=>
      ['physical','platform','entitlement','transfer'].every(id=>history.some(event=>event.diagnosticId===id && event.state.active===base)),
      'The physical handoff is healthy. The original replay is capped near the operating platform limit and the higher tier is authorized.',
      'Capture interface, platform and entitlement readings and run the transfer while the original tier is active.'),
    check('running-tier','Verify the new saved and operating performance tier',(state,history)=>
      currentLevel(state) && state.saved===performance && state.requested===performance && afterChange(history,'platform'),
      'The router booted with the saved 300000 kb/s tier and reports it as the current forwarding level.',
      'Configure the approved tier, save and reload, then reread the active platform limit.'),
    check('application','Verify backup throughput and the independent order service',(state,history)=>
      currentLevel(state) && afterChange(history,'transfer','order'),
      'The backup transfer exceeds 200 Mb/s and the independent order status request meets its target during the replay.',
      'Run both application checks again after the router boots at the new forwarding level.'),
  ],
  resources:[{label:'Cisco ISR4000 Performance entitlement and operating-throughput checks',url:perfGuide}],
});

function afterChange(history,...ids) {
  const change = history.findLastIndex(event=>event.controlId);
  return ids.every(id=>history.slice(change+1).some(event=>event.diagnosticId===id));
}
