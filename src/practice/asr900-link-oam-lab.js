import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const guide = 'https://www.cisco.com/c/en/us/td/docs/routers/asr903/software/guide/ce/17x/b-ce-xe-17-1-asr900/m_ce-oam.html';
const reference = 'https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/cether/command/ce-cr-book/ce-e1.html';
const port = 'GigabitEthernet0/0/1';
const discovery = 'show ethernet oam discovery interface '+port.toLowerCase();
const loopCommand = 'ethernet oam remote-loopback ';
const loop = state => state.loopback==='active';
const discovered = state => state.localMode==='active';
const remoteAllows = state => state.remoteSupport==='supported';
const observed = (history,...ids) => ids.every(id=>history.some(event=>event.diagnosticId===id));

function discoveryStatus(state, remote) {
  const activeMode = remote ? 'passive' : state.localMode;
  const peerMode = discovered(state) ? remote ? 'active' : 'passive' : 'undiscovered';
  const support = remoteAllows(state) ? 'supported' : 'not supported';
  return [
    port+'  ·  Ethernet carrier: up',
    'Local client mode: '+activeMode,
    'Remote client mode: '+peerMode,
    'OAM discovery: '+(discovered(state) ? 'operational; peer capability exchange complete' : 'waiting; both ends are passive'),
    'Far-end loopback capability: '+(discovered(state) ? support : 'pending peer discovery'),
    'Loopback status: '+(loop(state) ? remote ? 'remote port reflecting frames' : 'remote loopback active' : 'no loopback'),
  ].join('\n');
}

function oamConsole(remote) {
  const actionHelp = action => loopCommand+action+' interface '+port.toLowerCase();
  return {
    label:'IOS XE', hint:discovery, help:discovery,
    configurationInterface:['gi0/0/1','gigabitethernet0/0/1'],
    configHelp:'interface '+port,
    interfaceHelp:remote ? 'ethernet oam remote-loopback supported' : 'ethernet oam mode active',
    privilegedHelp:remote ? '' : [actionHelp('start'),actionHelp('stop')].join('\n'),
    execute(command,mode,api) {
      if (command.replace('gigabitethernet ','gigabitethernet')===discovery && ['user','privileged'].includes(mode)) {
        return api.inspect(remote ? 'peer-discovery' : 'local-discovery');
      }
      if (mode==='interface' && remote && command==='ethernet oam remote-loopback supported') {
        return api.apply('remoteSupport','supported').text;
      }
      if (mode==='interface' && !remote && ['ethernet oam mode active','ethernet oam mode passive'].includes(command)) {
        return api.apply('localMode',command.endsWith('active') ? 'active' : 'passive').text;
      }
      if (mode==='privileged' && !remote) {
        const operation = /^ethernet oam remote-loopback (start|stop) interface (?:gigabitethernet|gi)\s*0\/0\/([12])$/.exec(command);
        if (operation?.[2]==='2') return '% Gi0/0/2 carries the reference service. Only the pilot port is cleared for loopback.';
        if (operation) return api.apply('loopback',operation[1]==='start' ? 'active' : 'off').text;
      }
      return '% Use ? for the OAM commands available in this mode.';
    },
  };
}

export const asr900LinkOamLab = lab({
  id:'asr900-link-oam-loopback',area:'ASR 900 metro and circuit operations',level:'Professional',kind:'Change',minutes:11,
  title:'Commission a metro Ethernet link with remote OAM loopback',
  summary:'Bring up single-hop OAM, prove the test frames return across the intended link, and release loopback before handover.',
  ticket:'The new dark-fiber handoff has carrier but both Ethernet OAM clients are waiting. The pilot application is available and the link is cleared for a brief disruptive loopback test. Test only the assigned port and restore ordinary forwarding before closing the ticket.',
  constraints:[
    'Both ASR 903 routers use supported RSP2 modules. Ethernet OAM and near-side loopback support are already configured. The near side may initiate OAM and the far side may accept loopback on Gi0/0/1 only.',
    'The pilot link is directly connected without a bridged hop. Remote loopback temporarily interrupts ordinary forwarding. A line-side test head injects approved frames and captures the far port’s reflection before the near router discards it.',
    'Gi0/0/2 carries a separate live service. Keep it in service and repeat a fresh pilot application request after releasing loopback.',
  ],
  nodes:[
    node('local','METRO-NEAR','ASR 903 · RSP2 and pilot Gigabit Ethernet port','asr-903'),
    node('peer','METRO-FAR','ASR 903 · RSP2 remote loopback target','asr-903'),
    node('tester','LINE-SIDE TEST HEAD','Injects Ethernet test frames on the pilot fiber and captures the far port’s reflection','iosxe-asr900-link-oam'),
    node('pilot','PILOT ENDPOINT','Application carried over the tested metro link'),
    node('reference','REFERENCE SERVICE','Independent traffic via Gi0/0/2 on METRO-NEAR'),
  ],
  links:[
    link('tester','local','Line-side optical test access at the near end'),
    link('local','peer','Pilot Gi0/0/1 · single-hop Ethernet OAM',healthyIf(state=>discovered(state) && !loop(state))),
    link('peer','pilot','End-to-end pilot traffic',healthyIf(state=>!loop(state))),
    link('local','reference','Gi0/0/2 · separate live service'),
  ],
  consoles:{local:oamConsole(false),peer:oamConsole(true)},
  controls:[
    {...control('localMode','local','Near port Ethernet OAM role','passive',option('passive','Passive'),option('active','Active')),
      consoleOnly:true,blockReason:state=>loop(state) ? 'Stop the remote loopback before changing OAM roles.' : ''},
    {...control('remoteSupport','peer','Far port remote loopback capability','off',
      option('off','Disabled'),option('supported','Supported')),consoleOnly:true},
    {...control('loopback','local','Pilot remote loopback','off',option('off','Released'),option('active','Active')),
      consoleOnly:true,blockReason:(state,next)=>{
        if (next==='off') return '';
        if (!discovered(state)) return 'OAM discovery has no session. One endpoint must be active.';
        if (!remoteAllows(state)) return 'The far-end peer has not advertised remote loopback support.';
        return '';
      }},
  ],
  diagnostics:[
    diagnostic('local-discovery','local','Read near-side carrier, discovery, and loopback state',state=>discoveryStatus(state,false)),
    diagnostic('peer-discovery','peer','Read far-side OAM role and advertised capability',state=>discoveryStatus(state,true)),
    diagnostic('reflection','tester','Inject 20 test frames and check the line-side capture',state=>loop(state)
      ? 'The line-side capture records all 20 far-port reflections with matching identifiers and payloads. The near router discards the reflected frames.'
      : 'The far port is in ordinary forwarding mode. No matching loopback return is observed.'),
    diagnostic('pilot-probe','pilot','Run a fresh end-to-end pilot transaction',state=>loop(state)
      ? 'The pilot service is interrupted while the far port reflects frames. Release loopback to return it to service.'
      : 'A new end-to-end transaction returns the expected response over Gi0/0/1.'),
    diagnostic('reference-probe','reference','Run a fresh transaction over the independent service',()=>
      'The service over Gi0/0/2 returns the expected response. No loopback is active on that port.'),
  ],
  checks:[
    check('isolate','Identify the waiting OAM endpoint and record working pilot forwarding',(_state,history)=>
      observed(history.filter(event=>event.state?.localMode==='passive' && event.state.loopback==='off'),'local-discovery','peer-discovery','pilot-probe'),
      'Carrier and pilot forwarding were up while the two passive OAM endpoints waited for discovery.',
      'Read both OAM roles and run the pilot service before activating OAM.'),
    check('segment','Verify remote loopback and protect the independent link',(state,history)=>{
      const lastStart=history.findLastIndex(event=>event.controlId==='loopback' && event.value==='active');
      return discovered(state) && remoteAllows(state) && lastStart>=0 &&
        observed(history.slice(lastStart+1).filter(event=>event.state?.loopback==='active'),'local-discovery','reflection','reference-probe');
    },'The across-link frame test returned all identifiers during remote loopback, and the adjacent service still responded.',
    'Enable discovery and the far-end capability. Start the pilot loopback, read its state, send test frames, and check the reference service while it runs.'),
    check('release','Release the loopback and prove ordinary forwarding is restored',(state,history)=>{
      const stop=history.findLastIndex(event=>event.controlId==='loopback' && event.value==='off');
      const lastChange=history.findLastIndex(event=>event.controlId);
      return !loop(state) && discovered(state) && stop>=0 &&
        observed(history.slice(lastChange+1),'local-discovery','pilot-probe','reference-probe');
    },'The OAM session stays operational with loopback released. Fresh pilot and reference transactions both succeed.',
    'Stop loopback on the near port, reread OAM state, and verify both application paths again.'),
  ],
  resources:[
    {label:'Cisco ASR 900 Ethernet OAM discovery and RSP restrictions',url:guide},
    {label:'Cisco Ethernet OAM remote loopback CLI commands',url:reference},
  ],
});
