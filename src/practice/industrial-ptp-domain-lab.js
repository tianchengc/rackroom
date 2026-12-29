import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const approvedDomain = '24';
const clockIdentity = '00:11:22:FF:FE:33:44:24';
const guide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie4000/software/release/15-2_4_e/b_ptp_ie4k.html';
const synchronized = state=>state.domain===approvedDomain;
const reads = {
  'show ptp clock':'clock',
  'show ptp parent':'parent',
  'show ptp port gigabitethernet 1/1':'upstream-port',
  'show ptp port gigabitethernet 1/2':'recorder-port',
  'show interfaces status':'ethernet',
};

function execute(line,mode,api) {
  if (['user','privileged'].includes(mode) && Object.hasOwn(reads,line)) return api.inspect(reads[line]);
  if (mode==='config') {
    const domain = /^ptp domain (0|24)$/.exec(line)?.[1];
    if (domain) return api.apply('domain',domain).text;
  }
  return '% Command outside the approved PTP setting or current mode. Type ? for help.';
}

function readAll(history,ids,stateMatch=()=>true) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id && stateMatch(event.state)));
}

export const industrialPtpDomainLab = lab({
  id:'industrial-ptp-boundary-domain',area:'Installed industrial switching',level:'Professional',kind:'Incident',minutes:13,
  title:'Recover precision timing through an IE5000 boundary clock',
  summary:'Distinguish a live data path from a timing path, match the PTP domain, and verify the selected clock and endpoint offset.',
  ticket:'An isolated production-test recorder still uploads events after an aggregation switch replacement, but its event timestamps are outside the approved synchronization threshold. Trace the time source through the replacement boundary clock and restore synchronized timestamps while data traffic continues.',
  constraints:[
    'The Cisco IE5000 is configured as a boundary clock using the IEEE 1588 Default Profile and the end-to-end delay-request mechanism. The upstream time source and both recipients are provisioned for the same approved site clock domain. Check the source record and clock state to identify it.',
    'Only the replacement switch’s PTP domain is in scope. Preserve the timing profile, source priority, port roles, Ethernet configuration, and cabling. The independent lab clock receiver uses a separate path to the same grandmaster.',
    'Verify live Ethernet and timestamp behavior separately. After the mode settles in the replay, check the matching grandmaster identity, both port roles, fresh timestamp offset within ±500 ns, and the independent receiver.',
  ],
  nodes:[
    node('source','SITE GRANDMASTER','Existing IEEE 1588 Default Profile source and approved identity'),
    node('boundary','TIMING AGGREGATION','Cisco IE5000 · boundary clock between source and lab recorder','ie-5000-12s12p-10g'),
    node('target','EVENT RECORDER','Lab subscriber records event timestamps and current offset'),
    node('reference','REFERENCE RECEIVER','Independent receiver using the same grandmaster'),
    node('collector','DATA COLLECTOR','Ordinary Ethernet receiver for uploaded events'),
  ],
  links:[
    link('source','boundary','Source-facing PTP link over GigabitEthernet1/1',healthyIf(synchronized)),
    link('boundary','target','Downstream PTP and live Ethernet on GigabitEthernet1/2',healthyIf(synchronized)),
    link('source','reference','Independent synchronized timing path'),
    link('boundary','collector','Ordinary switched Ethernet and application path'),
  ],
  consoles:{boundary:{label:'IOS',hint:'show ptp clock',help:Object.keys(reads).join('\n'),
    configHelp:'ptp domain <domain-number>',execute}},
  controls:[{...control('domain','boundary','Boundary clock domain','0',
    option('0','Domain 0'),option(approvedDomain,'Domain '+approvedDomain)),consoleOnly:true}],
  diagnostics:[
    diagnostic('source-record','source','Read the commissioned grandmaster identity and clock domain',()=>
      'Approved site grandmaster: '+clockIdentity+'. Domain '+approvedDomain+'. Default Profile, E2E delay request. The source advertises and supplies stable time.'),
    diagnostic('ethernet','boundary','Verify the upstream and recorder Ethernet links',()=>
      'Gi1/1 · to grandmaster network · connected\nGi1/2 · to lab event recorder · connected. Both ports still forward application traffic.'),
    diagnostic('clock','boundary','Read the switch PTP type, profile, domain, and master offset',state=>
      'PTP CLOCK INFO\nPTP Device Type: Boundary clock\nPTP Device Profile: Default Profile\nClock Domain: '+state.domain+
      (synchronized(state) ? '\nOffset From Master(ns): 35' : '\nOffset From Master(ns): N/A · no upstream parent acquired in this domain')),
    diagnostic('parent','boundary','Read the selected grandmaster identity',state=>
      'PTP PARENT PROPERTIES\nGrandmaster Clock Identity: '+(synchronized(state) ? clockIdentity : 'local clock in domain 0. The approved upstream clock is absent from this domain.')),
    diagnostic('upstream-port','boundary','Read the source-facing PTP port role',state=>
      'PTP PORT DATASET: GigabitEthernet1/1\nPort state: '+(synchronized(state) ? 'SLAVE, following the approved grandmaster.' : 'MASTER, no better source in the local domain.')),
    diagnostic('recorder-port','boundary','Read the recorder-facing PTP port role',state=>
      'PTP PORT DATASET: GigabitEthernet1/2\nPort state: MASTER, announcing domain '+state.domain+' toward the recorder.'),
    diagnostic('offset','target','Measure a fresh recorder timestamp against the site clock',state=>
      synchronized(state) ? 'Recorder is locked to domain 24 through the boundary clock. A fresh timestamp comparison shows +86 ns, within the ±500 ns limit.' :
        'Recorder is in holdover awaiting domain 24 on its link. A fresh timestamp is out of tolerance at +21,400 ns.'),
    diagnostic('data','collector','Collect a fresh recorder upload',()=>
      'The collector accepts a new event batch over the existing Ethernet path. Check the clock observation separately to validate the timestamp.'),
    diagnostic('reference','reference','Verify the independent receiver and its source',()=>
      'The independent receiver remains locked to '+clockIdentity+' in domain '+approvedDomain+'. A new offset sample is +71 ns.'),
  ],
  checks:[
    check('diagnose','Separate a PTP mismatch from an Ethernet or source failure',(_state,history)=>{
      const firstChange=history.findIndex(event=>event.controlId==='domain');
      return readAll(history.slice(0,firstChange<0 ? history.length : firstChange),
        ['source-record','ethernet','clock','offset','data','reference'],state=>!synchronized(state));
    },
      'Ethernet, uploads, and the independent timing path worked. The boundary clock advertised the wrong domain and the affected receiver was out of tolerance.',
      'Capture the original grandmaster, Ethernet links, switch clock, recorder offset, data upload, and reference receiver before changing the domain.'),
    check('clock-path','Verify the approved grandmaster and boundary-clock roles',(state,history)=>{
      const fresh=history.slice(history.findLastIndex(event=>event.controlId)+1);
      return synchronized(state) && readAll(fresh,['clock','parent','upstream-port','recorder-port']);
    },'The switch is in the site domain, follows the approved upstream grandmaster, and distributes that time toward the recorder.',
    'Configure the approved domain on the replacement switch. Refresh the clock, parent, and two PTP port states.'),
    check('service','Verify timing, ordinary traffic, and the independent reference',(state,history)=>{
      const fresh=history.slice(history.findLastIndex(event=>event.controlId)+1);
      return synchronized(state) && readAll(fresh,['offset','data','reference']);
    },'The recorder’s fresh timestamp is within tolerance, a new event upload succeeds, and the independent receiver retains its original source.',
    'After the change, collect a new timestamp offset, recorder upload, and independent receiver observation.'),
  ],
  resources:[
    {label:'Cisco IE4000, IE4010 and IE5000 PTP clock profiles, domains, and status',url:guide},
    {label:'Cisco IE5000 network and hardware timing interfaces',url:'https://www.cisco.com/c/en/us/products/collateral/switches/industrial-ethernet-5000-series-switches/datasheet-c78-734967.html'},
  ],
});
