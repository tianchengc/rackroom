import { check, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const pilotId = 101;
const referenceId = 102;
const pilotIcl = 'TenGigE0/0/2/2';
const spare = 'TenGigE0/0/2/3';
const referenceIcl = 'TenGigE0/0/2/0';
const serviceUplink = 'TenGigE0/0/2/1';
const remoteRange = 'GigabitEthernet 0/0/0-9';
const pilotAccess = 'GigabitEthernet101/0/0/4';
const referenceAccess = 'GigabitEthernet102/0/0/4';
const attached = state=>state.pilotFiber==='icl';
const mispatched = state=>state.pilotFiber==='spare';
const statusCommand = 'show nv satellite status';
const discoveryCommand = 'show nv satellite protocol discovery interface '+pilotIcl;
const commands = {
  ['show interfaces '+spare]:'spare-link',
  ['show interfaces '+pilotIcl]:'icl-link',
  ['show running-config interface '+pilotIcl]:'icl-running',
  [statusCommand]:'satellite-status',
  [discoveryCommand]:'discovery',
  ['show interfaces '+pilotAccess]:'access-port',
};
const readings = Object.fromEntries(
  Object.entries(commands).map(([command,id])=>[command.toLowerCase(),id]),
);

function openSatelliteConsole(hostname,api) {
  return {
    prompt:()=> 'RP/0/RSP0/CPU0:'+hostname+'#',
    interpret(command) {
      if (command==='?' || command==='help') return Object.keys(commands).join('\n');
      if (['configure','configure terminal','conf t'].includes(command)) {
        return '% Read-only session. This ticket authorizes a host-end fiber move.';
      }
      const reading = command.replace(/^sh /,'show ')
        .replace(/^show (?:int|interface) /,'show interfaces ')
        .replace(/^show run int(?:erface)? /,'show running-config interface ')
        .replace(/\b(tengige|gigabitethernet) (?=\d)/g,'$1');
      if (Object.hasOwn(readings,reading)) return api.inspect(readings[reading]);
      return '% Command unavailable in this session. Type ? for help.';
    },
  };
}

function satelliteStatus(state) {
  return [
    'Satellite '+pilotId+' · asr9000v',
    '  State: '+(attached(state) ? 'Connected (Stable)' : 'Disconnected'),
    '  Configured fabric link: '+pilotIcl,
    '  Fabric link state: '+(attached(state) ? 'Satellite Ready' : 'Down'),
    '  Remote ports: '+remoteRange,
    '',
    'Satellite '+referenceId+' · asr9000v',
    '  State: Connected (Stable)',
    '  Configured fabric link: '+referenceIcl,
  ].join('\n');
}

function afterPatch(history,...ids) {
  const lastPatch = history.findLastIndex(event=>event.controlId==='pilotFiber');
  return ids.every(id=>history.slice(lastPatch+1).some(event=>event.diagnosticId===id));
}

export const asr9000SatelliteIclLab = lab({
  id:'asr9000-satellite-icl',area:'Carrier Ethernet operations',level:'Professional',kind:'Incident',minutes:12,
  title:'Restore discovery on an ASR 9000v satellite uplink',
  summary:'Distinguish optical carrier from satellite discovery, then move the host end of one 10 GbE jumper.',
  ticket:'An ASR 9000v-V2 pilot satellite has power and its 10 GbE uplink LED is lit. The ASR 9001 host still shows it disconnected and the pilot client cannot open the metro application. Trace the host end of the fiber and restore the approved inter-chassis link (ICL).',
  constraints:[
    'PILOT-SAT is satellite '+pilotId+' on an installed ASR 9001 running IOS XR 6.4.x. Its host ICL and remote port range are already configured. Use read-only IOS XR observations to identify the configured port.',
    'Only move the host end of the pilot duplex fiber. Keep the satellite powered, its ICL 0 end seated, and the reference satellite and application uplink connected.',
    'Capture the original patch, spare link state, pilot ICL configuration, and satellite status before moving the lead. After the move, check discovery, the pilot access interface, and both client requests.',
  ],
  nodes:[
    node('client','PILOT CLIENT','Metro application test from access port 4'),
    node('pilot','PILOT-SAT','ASR 9000v-V2 AC · satellite '+pilotId+' · 10 GbE ICL 0','a9kv-v2-ac'),
    node('host','METRO-HOST','ASR 9001 host · four fixed 10 GbE SFP+ cages','asr-9001'),
    node('sibling','REFERENCE-SAT','ASR 9000v-V2 AC · satellite '+referenceId+' · independent ICL','a9kv-v2-ac'),
    node('reference','REFERENCE CLIENT','Metro application test from the in-service satellite'),
    node('application','METRO APPLICATION','Receives separate pilot and reference transactions'),
  ],
  links:[
    link('client','pilot','Pilot access port 4 · host-managed service',upIf(attached)),
    {...link('pilot','host','ICL 0 fiber on native SFP+ 3 · optical up without nV discovery',()=> 'degraded'),connected:mispatched},
    {...link('pilot','host','ICL 0 fiber to native SFP+ 2 · satellite '+pilotId),connected:attached},
    link('sibling','host','Reference ICL via native SFP+ 0 · satellite '+referenceId),
    link('reference','sibling','Reference access port 4'),
    link('host','application','Existing application path via native SFP+ 1 · '+serviceUplink),
  ],
  controls:[
    patchCable('pilotFiber','host','PILOT-SAT ICL 0 jumper · host end','spare','fiber',
      option('icl','Native SFP+ 2 · '+pilotIcl),
      option('spare','Native SFP+ 3 · '+spare)),
  ],
  consoles:{host:{label:'Read-only IOS XR',hint:statusCommand,stackPrompt:true,openSession:openSatelliteConsole}},
  diagnostics:[
    diagnostic('trace','host','Trace the pilot jumper and read the native cage label',state=>{
      const destination = {icl:'native SFP+ 2 ('+pilotIcl+')',spare:'native SFP+ 3 ('+spare+')'};
      return state.pilotFiber
        ? 'PILOT-SAT 10 GbE ICL 0 leads to '+destination[state.pilotFiber]+'.'
        : 'The pilot fiber is unplugged at the host. The PILOT-SAT ICL 0 end stays seated.';
    }),
    diagnostic('spare-link','host','Read the physical link state on native SFP+ 3',state=>
      spare+(mispatched(state) ? ' is up, line protocol is up.\n  10 GbE optical carrier is present.' : ' is down, line protocol is down.')),
    diagnostic('icl-link','host','Read the physical link state on native SFP+ 2',state=>
      pilotIcl+(attached(state) ? ' is up, line protocol is up.\n  10 GbE optical carrier is present.' : ' is down, line protocol is down.')),
    diagnostic('icl-running','host','Read the configured pilot fabric link and remote port range',()=>
      'interface '+pilotIcl+'\n nv\n  satellite-fabric-link satellite '+pilotId+'\n   remote-ports '+remoteRange+'\n  !\n !'),
    diagnostic('satellite-status','host','Compare the pilot and reference satellite states',satelliteStatus),
    diagnostic('discovery','host','Check discovery on the configured pilot ICL',state=>attached(state) ?
      'Interface '+pilotIcl+'\n  Satellite ID: '+pilotId+'\n  Status: Satellite Ready\n  Remote ports: '+remoteRange :
      'Interface '+pilotIcl+'\n  No satellite discovered on this interface.'),
    diagnostic('access-port','host','Read the host’s view of pilot satellite access port 4',state=>attached(state) ?
      pilotAccess+' is up, line protocol is up.\n  Remote access port 0/0/4 is within the assigned range on satellite '+pilotId+'.' :
      pilotAccess+' is down, line protocol is down.\n  Pilot satellite '+pilotId+' is disconnected.'),
    diagnostic('pilot-service','client','Send a new pilot request and read the application reply',state=>attached(state) ?
      'A fresh HTTPS request returns HTTP 200. The request and reply cross '+pilotAccess+' and the approved ICL on '+pilotIcl+'.' :
      'The pilot request times out. Its access service is unavailable while satellite '+pilotId+' is disconnected.'),
    diagnostic('reference-service','reference','Send a new reference request through the second satellite',()=>
      'A fresh HTTPS request returns HTTP 200 through '+referenceAccess+' and '+referenceIcl+'. The reference ICL uses native SFP+ 0.'),
  ],
  checks:[
    check('baseline','Record the optical link and control-plane mismatch',(_state,history)=>
      ['trace','spare-link','icl-running','satellite-status'].every(id=>
        history.some(event=>event.diagnosticId===id && mispatched(event.state))),
      'The original optical link was up on SFP+ 3. IOS XR expected satellite '+pilotId+' on SFP+ 2 and showed it disconnected.',
      'Before moving the lead, trace it and read the original spare link, approved ICL configuration, and satellite status.'),
    check('discovered','Verify discovery and the assigned satellite access mapping',(state,history)=>
      attached(state) && afterPatch(history,'satellite-status','discovery','access-port'),
      'Satellite '+pilotId+' is connected on '+pilotIcl+'. Discovery shows the assigned range and the host sees access port 4 up.',
      'Move the host end to its configured ICL, then refresh status, discovery, and the pilot access port.'),
    check('services','Verify the pilot and separate reference application paths',(state,history)=>
      attached(state) && afterPatch(history,'pilot-service','reference-service'),
      'Both clients receive new replies. They use separate satellite ICLs into the same host.',
      'Send fresh requests from the pilot and reference clients after the final patch.'),
  ],
  resources:[
    {label:'Cisco nV satellite configuration and discovery on IOS XR 6.4',url:'https://www.cisco.com/c/en/us/td/docs/routers/asr9000/software/asr9k-r6-4/nV/configuration/guide/b-nv-system-cg-asr9000-64x.pdf'},
    {label:'Cisco ASR 9001 fixed SFP+ cages and interface addressing',url:'https://www.cisco.com/c/en/us/td/docs/iosxr/asr9000/hardware-install/9001-hig/b-asr9001-hardware-installation-guide.pdf'},
    {label:'Cisco ASR 9000v satellite shelf and inter-chassis ports',url:'https://www.cisco.com/c/en/us/td/docs/routers/asr9000/hardware/satellite/installation/guide/b-asr9000-satellite-hig/asr9kvsatovr.html'},
  ],
});
