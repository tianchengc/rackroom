import { check, control, diagnostic, healthyIf, lab, link, node, option, patchCable, upIf } from './define.js';

const profile = 'https://www.cisco.com/c/en/us/td/docs/routers/asr903/software/guide/timing/17-1-1/b-timing-sync-xe-17-1-asr900/g-dot-8275-2.html';
const connectors = 'https://www.cisco.com/c/en/us/td/docs/wireless/asr_900/hardware/installation/b-asr903u-hig/troubleshooting.html';
const clockCommand = 'ptp clock boundary domain 44 hybrid';
const portCommand = 'virtual-port vp1 profile g8275.2';
const virtualShow = 'show ptp port virtual domain 44';
const clockConfig = 'show running-config | section ptp clock';
const synced = state => state.todLead==='r0' && state.todFormat==='ntp';
const latest = history => history.slice(history.findLastIndex(event=>event.controlId)+1);
const observed = (history,...ids) => ids.every(id=>history.some(event=>event.diagnosticId===id));

function openClock(host,api) {
  let mode = 'user';
  const parent = {user:'user',exec:'user',config:'exec',clock:'config',virtual:'clock'};
  const prompt = {user:'>',exec:'#',config:'(config)#',clock:'(config-ptp-clk)#',virtual:'(config-ptp-virtual-port)#'};
  const reads = {[virtualShow]:'virtual-state',[clockConfig]:'clock-state'};
  return {
    prompt:() => host+prompt[mode],
    interpret(command) {
      if (command==='?' || command==='help') {
        const choices = {
          user:['enable',...Object.keys(reads)],
          exec:['configure terminal',...Object.keys(reads)],
          config:[clockCommand,'end','exit'],
          clock:[portCommand,'end','exit'],
          virtual:['input tod R0 ntp','end','exit'],
        };
        return choices[mode].join('\n');
      }
      if (command==='exit') {
        mode=parent[mode];
        return '';
      }
      if (command==='end' && ['config','clock','virtual'].includes(mode)) {
        mode='exec';
        return '';
      }
      if (mode==='user' && command==='enable') {
        mode='exec';
        return '';
      }
      if (mode==='exec' && ['conf t','configure terminal'].includes(command)) {
        mode='config';
        return '';
      }
      if (mode==='config' && command===clockCommand) {
        mode='clock';
        return '';
      }
      if (mode==='clock' && command===portCommand) {
        mode='virtual';
        return '';
      }
      if (['user','exec'].includes(mode) && Object.hasOwn(reads,command)) return api.inspect(reads[command]);
      if (mode==='virtual' && command==='input tod r0 ntp') {
        return api.apply('todFormat','ntp').text;
      }
      return '% Use ? for the available timing commands.';
    },
  };
}

export const asr900PtpTodRecoveryLab = lab({
  id:'asr900-ptp-time-of-day',area:'ASR 900 metro and circuit operations',level:'Professional',kind:'Incident',minutes:11,
  title:'Restore electrical time of day to an ASR 903 PTP clock',
  summary:'Separate usable frequency and pulse inputs from the serial time messages, then verify the recovered time at the downstream receiver.',
  ticket:'A lab timing receiver stopped accepting its original source after clock-shelf maintenance. Data forwarding still works and the ASR 903 can read the shelf’s 10 MHz and 1 PPS signals. Trace the outstanding time-of-day input and restore its existing virtual port in the G.8275.2 timing domain.',
  constraints:[
    'R0 is the active A900-RSP3C-400-S. The clock is already hybrid boundary mode in domain 44 with an external reference on virtual port vp1. Its 37-second UTC offset is already configured for this exercise.',
    'The 10 MHz and 1 PPS coax leads remain in service. Only the shielded electrical Time of Day lead at R0 and its message format are in scope. The installed clock shelf sends the NTP format over the serial ToD connection.',
    'Compare the recovered receiver time with the independent analyzer. Confirm fresh data forwarding through the router during the exercise.',
  ],
  nodes:[
    node('shelf','GNSS CLOCK SHELF','External timing source · separate 10 MHz, 1 PPS, and signed-off serial output'),
    node('rsp','ASR 903 R0','A900-RSP3C-400-S · active timing connectors and PTP console','a900-rsp3c-400-s'),
    node('peer','PILOT TIMING RECEIVER','G.8275.2 domain 44 client and observed parent'),
    node('analyzer','REFERENCE ANALYZER','Independent UTC and phase reference'),
    node('data','METRO DATA CLIENT','Fresh application traffic through the same ASR 903','asr-903'),
  ],
  links:[
    link('shelf','rsp','10 MHz frequency and 1 PPS phase inputs'),
    link('shelf','rsp','Shielded serial ToD to active R0',upIf(state=>state.todLead==='r0')),
    link('rsp','peer','IPv4 unicast PTP on domain 44',healthyIf(synced)),
    link('analyzer','peer','Independent time comparison'),
    link('rsp','data','Existing routed data path'),
  ],
  consoles:{rsp:{label:'IOS XE',hint:virtualShow,openSession:openClock}},
  controls:[
    patchCable('todLead','rsp','Clock-shelf ToD serial lead · move the router end','park','copper',
      option('park','Tagged maintenance parking point'),option('r1','R1 · standby ToD input'),option('r0','R0 · active ToD input')),
    {...control('todFormat','rsp','PTP port vp1 electrical ToD format','unconfigured',
      option('unconfigured','Serial ToD input unconfigured'),option('ntp','NTP serial format')),consoleOnly:true},
  ],
  diagnostics:[
    diagnostic('shelf','shelf','Read the three clock outputs and the approved serial format',()=>
      'The clock shelf is locked to its reference. Its 10 MHz and 1 PPS outputs are valid. The separate shielded ToD connection carries serial NTP-format time messages.'),
    diagnostic('signals','rsp','Inspect the active RSP physical timing connections',state=>{
      const path = {r0:'arrives on active R0',r1:'arrives at standby R1',park:'is parked after maintenance'};
      return '10 MHz frequency: locked. Dedicated 1 PPS coax: pulse present on R0. The serial ToD lead '+(path[state.todLead] ?? 'is unplugged')+'.';
    }),
    diagnostic('virtual-state','rsp','Read the operational PTP virtual port',state=>[
      'PTP virtual port information for domain 44',
      'VPName: vp1',
      'State: '+(synced(state) ? 'UP' : 'DOWN'),
      'Signal-fail: '+(synced(state) ? 'False' : 'True'),
    ].join('\n')),
    diagnostic('clock-state','rsp','Read the existing boundary clock and UTC parameters',state=>{
      const config = [clockCommand,' utc-offset 37',' '+portCommand,'  input 1pps R0'];
      if (state.todFormat==='ntp') config.push('  input tod R0 ntp');
      return config.join('\n');
    }),
    diagnostic('peer-clock','peer','Read the downstream receiver and selected timing source',state=>synced(state)
      ? 'The receiver accepts the expected ASR 903 source in domain 44 and reports time synchronized.'
      : 'The receiver still does not accept the ASR 903 external reference. Ethernet carrier and IP reachability are available.'),
    diagnostic('phase','analyzer','Compare the receiver against the independent UTC reference',state=>synced(state)
      ? 'The simulated acceptance sample stays within 1 µs of the independent reference and reports the correct UTC second.'
      : 'The independent reference is stable. The receiver has no valid time sample from the ASR 903 to accept.'),
    diagnostic('data-probe','data','Run a fresh application transaction through the ASR 903',()=>
      'The existing routed Metro Ethernet path remains available. A new application transaction returns the expected response.'),
  ],
  checks:[
    check('inputs','Separate physical frequency and pulse lock from time-of-day input',(_state,history)=>
      observed(history.filter(event=>event.state?.todLead==='park'),'shelf','signals','virtual-state','peer-clock'),
      'The shelf has a valid reference and R0 already reads frequency and phase. The missing serial ToD path leaves its virtual port without usable time.',
      'Read the shelf, active RSP inputs, PTP virtual port, and downstream client before moving the lead.'),
    check('restore','Verify the active R0 virtual port and correct input format',(state,history)=>
      synced(state) && observed(latest(history),'signals','virtual-state','clock-state'),
      'The existing clock remains on domain 44. R0 receives the serial ToD messages in the format configured on the healthy virtual port.',
      'Connect the ToD lead to active R0, match the existing vp1 format to the shelf, and refresh the inputs and PTP reads.'),
    check('verify','Confirm receiver time and continued data forwarding',(state,history)=>
      synced(state) && observed(latest(history),'peer-clock','phase','data-probe'),
      'The receiver selects the repaired source and meets the simulated UTC and phase target. The data transaction still succeeds.',
      'After the final change, refresh the receiver, reference comparison, and data probe.'),
  ],
  resources:[
    {label:'Cisco ASR 900 G.8275.2 profile, external timing, and virtual port commands',url:profile},
    {label:'Cisco ASR 903 RSP electrical timing connector pinouts',url:connectors},
  ],
});
