import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const opticalPort = 'ge0/5';
const siblingPort = 'ge0/0';
const controllerIp = '10.255.0.250';
const hubIp = '10.255.0.10';
const lxPart = 'FTLF1318P3BTL';
const sxPart = 'FTLF8519P3BNL';
const restored = state => state.optic === 'lx-spare' && state.lead === opticalPort;
const commands = {
  'show interface description vpn 0':'interfaces',
  ['show interface sfp detail '+opticalPort]:'optic-inventory',
  ['show interface sfp diagnostic '+opticalPort]:'dom',
  'show control connections':'control',
  'show bfd sessions':'bfd',
};

function openConsole(hostname,api) {
  return {
    prompt:()=>hostname+'#',
    interpret(command) {
      if (command==='?' || command==='help') return Object.keys(commands).join('\n');
      if (Object.hasOwn(commands,command)) return api.inspect(commands[command]);
      return '% Command unavailable in this read-only vEdge console. Type ? for help.';
    },
  };
}

function opticInventory(state) {
  if (state.optic===null) return 'sfp detail '+opticalPort+'\n Present               No';
  const sx = state.optic==='sx-spare';
  return [
    'sfp detail '+opticalPort,
    ' Present                Yes',
    ' Physical identifier    "SFP"',
    ' Connector type         "LC (Lucent connector)"',
    ' Transceiver compliance "1000 Base-'+(sx ? 'SX' : 'LX')+'"',
    ' Laser wavelength       '+(sx ? '850nm' : '1310nm'),
    ' Vendor number          "'+(sx ? sxPart : lxPart)+'"',
    ' Vendor serial number   "'+(state.optic==='failed' ? 'LXO0051' : sx ? 'SXS0091' : 'LXS0094')+'"',
  ].join('\n');
}

function opticalDiagnostics(state) {
  if (state.optic===null) return 'sfp diagnostic '+opticalPort+'\n Present               No';
  const failed = state.optic==='failed';
  const receiveLow = state.lead!==opticalPort || state.optic==='sx-spare';
  return [
    'sfp diagnostic '+opticalPort,
    ' Present               Yes',
    ' Diagnostics supported Yes',
    ' SFP control/status',
    '  Data ready         Yes',
    '  Rx LOS             '+(receiveLow ? 'Yes' : 'No'),
    '  Tx fault           '+(failed ? 'Yes' : 'No'),
    '  Tx disable         No',
    '',
    'MEASUREMENT  UNIT  LOW ALARM  LOW WARNING  HIGH WARNING  HIGH ALARM  CURRENT VALUE',
    'Rx power     mW    0.010      0.016        0.500         0.631       '+(receiveLow ? '0.001' : '0.146'),
    'Tx power     mW    0.080      0.100        0.500         0.631       '+(failed ? '0.001' : '0.230'),
  ].join('\n');
}

function controlConnections(state) {
  return [
    'PEER TYPE  PROT  PEER SYSTEM IP  SITE ID  LOCAL COLOR    STATE  UPTIME',
    'vsmart     dtls  '+controllerIp+'     900      biz-internet   up     3:04:37:56',
    ...(restored(state) ? ['vsmart     dtls  '+controllerIp+'     900      mpls           up     0:00:01:49'] : []),
  ].join('\n');
}

function bfdSessions(state) {
  return [
    'SYSTEM IP    SITE ID  STATE  SOURCE COLOR  REMOTE COLOR  SOURCE IP      DST PUBLIC IP  ENCAP  UPTIME       TRANSITIONS',
    hubIp+'  100      up     biz-internet  biz-internet  192.0.2.60     192.0.2.10    ipsec  3:04:35:12  0',
    ...(restored(state) ? [hubIp+'  100      up     mpls          mpls          198.51.100.60  198.51.100.10 ipsec  0:00:01:32  0'] : []),
  ].join('\n');
}

function observed(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

export const vedgeTransportFiberLab = lab({
  id:'vedge-transport-fiber',area:'Catalyst SD-WAN overlay operations',level:'Professional',kind:'Incident',minutes:12,
  title:'Replace a failed vEdge MPLS transport optic',
  summary:'Trace a one-way optical fault, replace the matching SFP and verify that MPLS returns while the Internet transport keeps serving the branch.',
  ticket:'A warehouse reports that its carrier-only application test has failed. Ordinary inventory requests still complete. The branch uses a classic vEdge 1000 with two active transports. Isolate the failed optical path, replace its approved field spare and prove the carrier flow works again.',
  constraints:[
    'The VEDGE-1000-AC-K9 runs native Viptela OS. Port 0/5, shown as ge0/5 in the console, carries MPLS over 1 Gb/s duplex single-mode fiber in VPN 0. The Internet transport uses a separate copper SFP in ge0/0. Port 0/5 is the third cage in the upper row.',
    'Use the approved 1310 nm 1000BASE-LX Finisar FTLF1318P3BTL. Unplug the duplex lead, replace the failed module in ge0/5, then reconnect the same lead and leave the Internet circuit and configuration in service.',
    'Before the swap, compare physical status, optical diagnostics, control sessions, BFD and both application tests. Run an inventory request with the optic removed and repeat both service tests and transport checks after the swap.',
  ],
  nodes:[
    node('edge','WAREHOUSE-VEDGE','vEdge 1000 · native Viptela console · VPN 0 transports','vedge-1000-ac-k9'),
    node('panel','CARRIER FIBER PANEL','Carrier circuit W60-MPLS · duplex single-mode fiber and LX peer'),
    node('hub','HQ SD-WAN HUB','Overlay peer · separate Internet and MPLS transports','c8500-12x'),
    node('controller','SD-WAN CONTROLLER','Control sessions over available WAN transports','sdwan-controller'),
    node('workstation','WAREHOUSE WORKSTATION','Inventory service and approved carrier-path test'),
    node('apps','HQ TEST SERVICES','Inventory reference over Internet · carrier-only test over MPLS'),
  ],
  links:[
    link('workstation','edge','Service-side VPN 10'),
    link('edge','hub',siblingPort+' · Internet IPsec over copper SFP'),
    {...link('edge','panel',opticalPort+' · 1G LX duplex lead',upIf(restored)),connected:state=>state.lead===opticalPort},
    link('panel','hub','MPLS carrier circuit · optical peer transmits'),
    link('edge','controller','Internet control session'),
    link('edge','controller','MPLS control session',upIf(restored)),
    link('hub','apps','Existing HQ service-side paths'),
  ],
  consoles:{edge:{label:'Viptela CLI',hint:'show interface sfp diagnostic '+opticalPort,openSession:openConsole}},
  controls:[
    {...patchCable('lead','edge','MPLS duplex lead · router end',opticalPort,'fiber',option(opticalPort,'Port 0/5 · MPLS optical cage')),
    blockReason:(state,value)=>value===opticalPort && state.optic===null ? 'Seat a module in ge0/5 before reconnecting its fiber.' : ''},
    {...control('optic','edge','Transceiver in port 0/5','failed',
      option('failed','Original 1000BASE-LX · serial LXO0051'),option(null,'Remove module'),
      option('lx-spare','1000BASE-LX spare · '+lxPart),option('sx-spare','1000BASE-SX stock · '+sxPart)),
    blockReason(state,value) {
      if (state.lead===opticalPort) return 'Unplug the duplex fiber before handling the transceiver.';
      if (state.optic!==null && value!==null) return 'Remove the installed transceiver before inserting the spare.';
      return '';
    }},
  ],
  diagnostics:[
    diagnostic('circuit','panel','Read the carrier handoff and trace the router-side lead',state=>
      'W60-MPLS · 1310 nm 1000BASE-LX over duplex single-mode fiber with LC. The carrier confirms its peer transmitter is active. The router-side lead is '+
      (state.lead===opticalPort ? 'seated in cage 0/5 on the upper row.' : 'unplugged from cage 0/5.')),
    diagnostic('interfaces','edge','Read transport port administrative and link state',state=>[
      'VPN  INTERFACE  IP ADDRESS        ADMIN  OPER  DESCRIPTION',
      '0    '+siblingPort+'      192.0.2.60/24     Up     Up    Internet handoff',
      '0    '+opticalPort+'      198.51.100.60/24  Up     '+(restored(state) ? 'Up  ' : 'Down')+'  MPLS carrier handoff',
    ].join('\n')),
    diagnostic('optic-inventory','edge','Read optic type and serial in ge0/5',opticInventory),
    diagnostic('dom','edge','Read transmitter fault and optical levels in ge0/5',opticalDiagnostics),
    diagnostic('control','edge','Compare active native vEdge control connections',controlConnections),
    diagnostic('bfd','edge','Read BFD sessions for the two HQ transport paths',bfdSessions),
    diagnostic('reference','workstation','Submit a fresh inventory query via the Internet reference path',()=>
      'A fresh inventory HTTPS query returned 200 OK. The flow trace shows ge0/0 (biz-internet).'),
    diagnostic('carrier-service','workstation','Submit a fresh request to the MPLS-only carrier test',state=>{
      if (restored(state)) return 'The carrier test returned 200 OK. The flow trace shows ge0/5 (mpls) and a response from the expected HQ test endpoint.';
      if (state.optic==='sx-spare' && state.lead===opticalPort) return 'The request timed out. The installed 850 nm SX transceiver does not match the 1310 nm LX carrier optics.';
      return 'The carrier test timed out. The MPLS path has no active BFD session.';
    }),
  ],
  checks:[
    check('diagnosis','Locate the failed transmitter and confirm the Internet path is live',(_state,history)=>{
      const firstChange = history.findIndex(event=>event.controlId);
      const baseline = history.slice(0,firstChange<0 ? history.length : firstChange);
      return observed(baseline,'circuit','interfaces','optic-inventory','dom','control','bfd','reference','carrier-service');
    },
    'The installed LX optic reported a transmit fault with receive light still present. MPLS had dropped out while Internet control, BFD and inventory were available.',
    'With the original module and lead in place, trace the handoff and inspect interface state, SFP inventory and diagnostics, control and BFD. Run both service tests.'),
    check('continuity','Prove the Internet reference works during the optical swap',(_state,history)=>
      observed(history.filter(event=>event.state?.optic===null && event.state.lead===null),'reference','bfd'),
    'With the MPLS module removed, the Internet BFD session was up and a new inventory transaction completed.',
    'After unplugging fiber and removing the original module, inspect BFD and submit a new inventory query before inserting the spare.'),
    check('restored','Verify the matched LX spare and both forwarding paths',(state,history)=>{
      const current = history.slice(history.findLastIndex(event=>event.controlId)+1);
      return restored(state) && observed(current,'interfaces','optic-inventory','dom','control','bfd','carrier-service','reference');
    },'The replacement’s optical levels are in range and MPLS control and BFD are up. A fresh carrier request traverses ge0/5 and the Internet inventory reference still works.',
    'Fit the approved LX spare and reconnect its duplex lead. Reread interface, optics, control and BFD, then retry both service paths.'),
  ],
  resources:[
    {label:'Cisco vEdge 1000 hardware, physical port layout and qualified optics',url:'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/vedge/hardware/vEdge-routers-hardware-installation-guide/vEdge-routers-hardware-installation-guide_chapter_0100.html'},
    {label:'Cisco native vEdge control, BFD and optical diagnostics commands',url:'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/command/sdwan-cr-book/operational-cmd.html'},
  ],
});
