import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const spanGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst6500/ios/15-5SY/config_guide/sup2T/15_4_sy_swcg_2T/span_rspan_erspan.html';
const authorizedVlan = '920';
const previousVlan = '921';
const analyzerPort = 'GigabitEthernet3/7';
const ready = state=>state.mirrorVlan===authorizedVlan && state.targetPort==='analyzer';
const initial = state=>state.mirrorVlan===previousVlan && state.targetPort==='analyzer';

function openRspanConsole(hostname,api,writable) {
  let configuring = false;
  const readings = writable ? {
    'show monitor session 7':'destination-session',
    'show monitor session 8':'reference-session',
    'show interfaces trunk':'destination-trunk',
    'show vlan remote-span':'destination-rspan-vlans',
  } : {
    'show monitor session 7':'source-session',
    'show interfaces trunk':'source-trunk',
    'show vlan remote-span':'source-rspan-vlans',
  };

  function interpret(line) {
    const command = line.replace(/\b(?:gi|gigabitethernet)\s*3\/7\b/g,'gigabitethernet3/7');
    if (command==='?' || command==='help') {
      if (!configuring) return [...Object.keys(readings),...(writable ? ['configure terminal'] : [])].join('\n');
      return ['no monitor session 7','monitor session 7 source remote vlan <id>',
        'monitor session 7 destination interface '+analyzerPort,'end','exit',...Object.keys(readings).map(reading=>'do '+reading)].join('\n');
    }
    const read = !configuring ? command : command.startsWith('do ') && command.slice(3);
    if (Object.hasOwn(readings,read)) return api.inspect(readings[read]);
    if (!configuring && ['configure terminal','conf t','config t'].includes(command)) {
      if (!writable) return '% Read-only session. Changes are approved on the collector only.';
      configuring = true;
      return '';
    }
    if (configuring && ['end','exit'].includes(command)) {
      configuring = false;
      return '';
    }
    if (configuring && command==='no monitor session 7') {
      api.apply('mirrorVlan','none');
      api.apply('targetPort','none');
      return '';
    }
    const source = configuring && /^monitor session 7 source remote vlan (920|921)$/.exec(command)?.[1];
    if (source) {
      const current = api.state().mirrorVlan;
      if (current!=='none' && source!==current) return '% Clear the old source for session 7 before installing a different RSPAN VLAN.';
      api.apply('mirrorVlan',source);
      return '';
    }
    if (configuring && command==='monitor session 7 destination interface gigabitethernet3/7') {
      api.apply('targetPort','analyzer');
      return '';
    }
    return '% Command outside the approved destination session or configuration mode. Type ? for help.';
  }

  return {prompt:()=> hostname+(configuring ? '(config)#' : '#'),interpret};
}

function taggedProbe(history, increment = 0) {
  const count = history.filter(event=>event.diagnosticId==='pilot-probe').length;
  return 'PILOT-'+String(count+increment).padStart(2,'0');
}

function afterChange(history) {
  return history.slice(history.findLastIndex(event=>event.controlId)+1);
}

function capturedMostRecentProbe(history) {
  const lastProbe = history.findLastIndex(event=>event.diagnosticId==='pilot-probe');
  return lastProbe>=0 && history.slice(lastProbe+1).some(event=>event.diagnosticId==='capture');
}

export const catalyst6500RspanLab = lab({
  id:'catalyst6500-rspan-destination',area:'Installed Catalyst operations',level:'Professional',kind:'Incident',minutes:12,
  title:'Restore a remote packet capture without changing the traffic path',
  summary:'Trace a synthetic test transaction and its copied frames through separate RSPAN source, transit, and destination stages.',
  ticket:'A packet analyzer stopped seeing the approved pilot traffic after its collector switch was replaced. The pilot application still responds. Locate where its packet copies stop, repair only the analyzer’s destination session, and prove that it receives the next test transaction.',
  constraints:[
    'Remote SPAN (RSPAN) copies packets into a dedicated Layer 2 VLAN and sends those copies to an analyzer on a different switch. This ticket uses synthetic test frames from one approved source port.',
    'Only destination monitor session 7 on CAPTURE-6509 may be rebuilt. Keep its assigned receive-only analyzer port, source switch configuration, both transit trunks, application VLAN, and reference session 8 intact.',
    'Send a fresh marked request before reading the analyzer. The pilot application path and comparison capture should both be checked after the change.',
  ],
  nodes:[
    node('client','PILOT CLIENT','Generator for scoped synthetic traffic on VLAN 40'),
    node('source','EDGE-6509','RSPAN source · Catalyst 6509-E with Supervisor 2T','ws-c6509-e'),
    node('collector','CAPTURE-6509','RSPAN destination · IOS 15SY Supervisor 2T console','vs-s2t-10g'),
    node('analyzer','PILOT ANALYZER','Receive-only connection to '+analyzerPort),
    node('application','PILOT APPLICATION','Routed destination beyond VLAN 40’s Layer 2 attachment'),
    node('reference','REFERENCE CAPTURE','Independent session 8 and VLAN 922'),
  ],
  links:[
    link('client','source','Pilot VLAN 40 · Gi3/12'),
    link('source','collector','Working 802.1Q trunk · VLAN 40 and monitoring VLANs 920, 921, 922'),
    link('collector','application','Production forwarding path through VLAN 40'),
    link('collector','analyzer','Session 7 mirrored frames · Gi3/7',upIf(ready)),
    link('collector','reference','Session 8 mirrored frames · Gi3/8'),
  ],
  consoles:{
    source:{label:'Read-only IOS',hint:'show monitor session 7',openSession:(hostname,api)=>openRspanConsole(hostname,api,false)},
    collector:{label:'IOS',hint:'show monitor session 7',openSession:(hostname,api)=>openRspanConsole(hostname,api,true)},
  },
  controls:[
    {...control('mirrorVlan','collector','Session 7 source RSPAN VLAN',previousVlan,
      option(previousVlan,'VLAN 921'),option(authorizedVlan,'VLAN 920'),option('none','Unconfigured')),consoleOnly:true},
    {...control('targetPort','collector','Session 7 receive-only destination','analyzer',
      option('analyzer',analyzerPort),option('none','Unconfigured')),consoleOnly:true},
  ],
  diagnostics:[
    diagnostic('source-session','source','Read the source port, copy direction, and transit VLAN',()=>
      'Session 7 · Remote Source Session\nSource ports, RX only: Gi3/12\nDestination RSPAN VLAN: 920'),
    diagnostic('source-trunk','source','Verify that the source trunk forwards the monitoring VLAN',()=>
      'Gi5/1 trunking, 802.1Q.\nAllowed and STP forwarding: 40,920,921,922.'),
    diagnostic('source-rspan-vlans','source','Read the source switch’s designated RSPAN VLANs',()=>
      'Remote SPAN VLANs\n920,921,922'),
    diagnostic('destination-session','collector','Read the analyzer session’s source VLAN and destination',state=>
      'Session 7 · Remote Destination Session\nSource RSPAN VLAN: '+state.mirrorVlan+
      '\nDestination ports: '+(state.targetPort==='analyzer' ? 'Gi3/7 (ingress disabled)' : 'none')),
    diagnostic('destination-trunk','collector','Verify the receiving trunk and RSPAN forwarding',()=>
      'Gi5/1 trunking, 802.1Q.\nAllowed and STP forwarding: 40,920,921,922.'),
    diagnostic('destination-rspan-vlans','collector','Read the collector’s designated RSPAN VLANs',()=>
      'Remote SPAN VLANs\n920,921,922'),
    diagnostic('reference-session','collector','Read the unchanged comparison session',()=>
      'Session 8 · Remote Destination Session\nSource RSPAN VLAN: 922\nDestination ports: Gi3/8 (ingress disabled)'),
    diagnostic('pilot-probe','client','Send a fresh marked test request and check the reply',(_state,history)=>
      'Synthetic transaction '+taggedProbe(history,1)+' sent on VLAN 40. The application returned a response.'),
    diagnostic('capture','analyzer','Read the capture for the most recent synthetic transaction',(state,history)=>{
      if (!afterChange(history).some(event=>event.diagnosticId==='pilot-probe')) {
        return 'No new pilot transaction in this configuration. Send a request before evaluating the capture.';
      }
      const marker = taggedProbe(history);
      return ready(state) ? marker+' found in the captured client-to-application request. The approved RX-only mirror excludes the return packet.' :
        'No frames for '+marker+' reached the assigned pilot analyzer.';
    }),
    diagnostic('reference-probe','reference','Send marker traffic on the comparison session and read its analyzer',()=>
      'The new reference marker appears at Gi3/8 via source VLAN 922. No pilot frames are present in the comparison capture.'),
  ],
  checks:[
    check('baseline','Locate the fault while the application still works',(_state,history)=>{
      const baseline = history.filter(event=>event.state && initial(event.state));
      return ['source-session','source-trunk','source-rspan-vlans','destination-session','destination-trunk','destination-rspan-vlans'].every(id=>
        baseline.some(event=>event.diagnosticId===id)) && capturedMostRecentProbe(baseline);
    },'The pilot request and transit VLAN worked. Session 7 collected a different monitoring VLAN and missed the pilot request.',
    'Read both monitor sessions, both trunks, and their RSPAN VLAN lists. Send a new client request and check the empty analyzer before changing the collector.'),
    check('capture-proof','Verify the corrected destination with a fresh matching request',(state,history)=>{
      const current = afterChange(history);
      return ready(state) && current.some(event=>event.diagnosticId==='destination-session') && capturedMostRecentProbe(current);
    },'The analyzer receives the most recent approved request through the recovered session. The application independently returned a response.',
    'Rebuild session 7 with the source switch’s RSPAN VLAN and assigned analyzer port. Then read the session, send a fresh request, and look for its new marker.'),
    check('scope','Verify the independent comparison session',(state,history)=>
      ready(state) && ['reference-session','reference-probe'].every(id=>afterChange(history).some(event=>event.diagnosticId===id)),
    'The comparison capture still receives its own marker through session 8 on the original destination port.',
    'Read session 8 and repeat the comparison capture after the final collector change.'),
  ],
  resources:[
    {label:'Cisco Catalyst 6500 Supervisor 2T SPAN and RSPAN guide',url:spanGuide},
    {label:'Cisco IOS monitor session commands',url:'https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/lanswitch/command/lsw-cr-book/lsw-m1.html'},
    {label:'Cisco IOS show vlan remote-span command',url:'https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/lanswitch/command/lsw-cr-book/lsw-s2.html'},
  ],
});
