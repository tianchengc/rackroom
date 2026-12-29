import { check, diagnostic, lab, link, node, option, patchCable } from './define.js';

const baseModel = 'c9350-48hxn';
const moduleModel = 'c9350-nm-8y';
const lowerPort = 'Twe1/1/6';
const pilotPort = 'Fif1/1/2';
const sparePort = 'Fif1/1/3';
const livePort = 'Fif1/1/1';
const pilotVlan = 241;
const liveVlan = 62;
const stagingVlan = 399;
const modeCommand = 'show running-config | include hw-module';
const statusCommand = 'show interfaces status';
const pilotLinkCommand = `show interfaces ${pilotPort.toLowerCase()}`;
const liveLinkCommand = `show interfaces ${livePort.toLowerCase()}`;
const trunkCommand = 'show interfaces trunk';
const modeConfig = 'hw-module switch 1 network-module C9350-NM-8Y mode 50G';

const onPilot = state => state.pilotLead === pilotPort;
const onSpare = state => state.pilotLead === sparePort;

function interfaceStatus(state) {
  function topPort(port, description, connected) {
    return `${port.padEnd(11)}${description.padEnd(18)}${(connected ? 'connected' : 'notconnect').padEnd(13)}trunk   full    50G    50GBase-SR`;
  }
  return [
    'Port       Name              Status       Vlan    Duplex  Speed  Type',
    topPort(livePort, 'Existing campus', true),
    topPort(pilotPort, 'Media pilot', onPilot(state)),
    topPort(sparePort, 'Staging', onSpare(state)),
    'Fif1/1/4                     notconnect   1       auto    auto   Not Present',
    'Twe1/1/5                     inactive',
    'Twe1/1/6                     inactive',
    'Twe1/1/7                     inactive',
    'Twe1/1/8                     inactive',
  ].join('\n');
}

function trunkStatus(state) {
  const entries = [[livePort, liveVlan]];
  if (onPilot(state)) entries.push([pilotPort, pilotVlan]);
  if (onSpare(state)) entries.push([sparePort, stagingVlan]);
  return [
    'Port        Mode       Encapsulation  Status     Native vlan',
    ...entries.map(([port]) => `${port.padEnd(12)}on         802.1q         trunking   1`),
    '',
    'Port        Vlans allowed and active in management domain',
    ...entries.map(([port,vlan]) => `${port.padEnd(12)}${vlan}`),
  ].join('\n');
}

function operationalLink(port, connected) {
  const longName = port.replace(/^Fif/,'FiftyGigE');
  return [
    `${longName} is ${connected ? 'up, line protocol is up (connected)' : 'down, line protocol is down (notconnect)'}`,
    '  Full-duplex, 50Gb/s, media type is 50GBase-SR',
    '  0 input errors, 0 CRC, 0 output errors',
  ].join('\n');
}

function pilotProbe(state, history) {
  const attempt = 1 + history.filter(event => event.diagnosticId === 'pilot-probe').length;
  if (onPilot(state)) return `Pilot request #${attempt}: 198.51.100.101 and 198.51.100.102 exchange replies on VLAN ${pilotVlan} through ${pilotPort}. Transmit and receive counters advance.`;
  if (onSpare(state)) return `Pilot request #${attempt}: The optical link is up on ${sparePort}, but its local trunk allows only staging VLAN ${stagingVlan}. The pilot test receives no replies.`;
  return `Pilot request #${attempt}: No replies. The pilot uplink has no carrier on the assigned interface.`;
}

const reads = {
  [modeCommand]:'mode', [statusCommand]:'status', [pilotLinkCommand]:'pilot-link',
  [liveLinkCommand]:'reference-link', [trunkCommand]:'trunks',
};
const observed = (history, ...ids) => ids.every(id => history.some(event => event.diagnosticId === id));
const isPatch = event => event.controlId === 'pilotLead';
const afterMove = history => history.slice(history.findLastIndex(isPatch) + 1);

export const c9350UplinkPairingLab = lab({
  id:'c9350-uplink-pairing', area:'Campus smart switch operations', level:'Professional', kind:'Incident', minutes:13,
  title:'Restore a 50 GbE uplink on the correct C9350 module row',
  summary:'Read the installed module’s active cages, move the pilot fiber, and verify the 50 GbE campus link already in service.',
  ticket:'A campus media pilot cannot reach the distribution test endpoint after a closet turn-up. The pilot fiber was patched using the old 25 GbE map. The approved 50 GbE module mode is already active and the existing campus uplink is carrying traffic. Restore the pilot without disturbing that link.',
  constraints:[
    'The C9350-48HXN runs IOS XE 26.1.1a with a C9350-NM-8Y in 50G mode. This mode enables the top row, cages 1–4, and makes the bottom row, cages 5–8, inactive. Bottom-row interfaces can still appear and retain configuration.',
    `The ready pilot circuit uses approved 50GBASE-SR optics, matching FEC, and a certified duplex LC OM4 span. Move only its closet-end lead. The prepared local trunk for VLAN ${pilotVlan} is listed on the new port map.`,
    `Keep ${livePort} and its campus VLAN ${liveVlan} in service. Read the module mode and interface state before the move, then verify speed, trunk allowance, and traffic on both circuits.`,
  ],
  nodes:[
    node('switch','CAMPUS C9350','C9350-48HXN · IOS XE console and campus access ports',baseModel),
    node('module','C9350 UPLINK MODULE','C9350-NM-8Y · Two rows of SFP cages',moduleModel),
    node('distribution','DISTRIBUTION SWITCH','Separate 50 GbE optical terminations for the campus and pilot circuits'),
    node('pilot','MEDIA PILOT ENDPOINT',`Bidirectional test · VLAN ${pilotVlan} · 198.51.100.101/30 and 198.51.100.102/30`),
    node('reference','CAMPUS REFERENCE',`Existing service on VLAN ${liveVlan} through ${livePort}`),
  ],
  links:[
    link('switch','module','Installed C9350 modular uplink connector'),
    link('module','distribution',`${livePort} · live campus 50 GbE trunk`),
    {...link('module','distribution',`${lowerPort} · bottom row inactive`,()=> 'down'), connected:state=>state.pilotLead===lowerPort},
    {...link('module','distribution',`${pilotPort} · approved 50 GbE pilot uplink`), connected:onPilot},
    {...link('module','distribution',`${sparePort} · separate staging trunk`,()=> 'degraded'), connected:onSpare},
    link('distribution','reference',`Existing campus service handoff · VLAN ${liveVlan}`),
    link('distribution','pilot',`Distribution test endpoint · VLAN ${pilotVlan}`),
  ],
  controls:[
    patchCable('pilotLead','module','Media pilot duplex LC fiber · closet end',lowerPort,'fiber',
      option(lowerPort,`${lowerPort} · lower cage 6`), option(pilotPort,`${pilotPort} · upper cage 2`),
      option(sparePort,`${sparePort} · upper cage 3`)),
  ],
  consoles:{
    switch:{
      label:'Cisco IOS XE', hint:modeCommand, readOnly:true, help:Object.keys(reads).join('\n'),
      execute(command, _mode, api) {
        return Object.hasOwn(reads,command) ? api.inspect(reads[command]) : '% Use the read-only commands listed under ?.';
      },
    },
  },
  diagnostics:[
    diagnostic('port-map','module','Read the replacement port map and circuit labels',state=>[
      'C9350-NM-8Y · 50G mode',
      `Top row: ${livePort} existing campus, ${pilotPort} media pilot, ${sparePort} isolated staging, Fif1/1/4 spare.`,
      'Bottom row: Twe1/1/5–8 retain interface names but are inactive in this mode.',
      `Pilot fiber at this end: ${state.pilotLead ?? 'unplugged'}.`,
    ].join('\n')),
    diagnostic('mode','switch',modeCommand,()=>modeConfig),
    diagnostic('status','switch',statusCommand,interfaceStatus),
    diagnostic('pilot-link','switch',pilotLinkCommand,state=>operationalLink(pilotPort,onPilot(state))),
    diagnostic('reference-link','switch',liveLinkCommand,()=>operationalLink(livePort,true)),
    diagnostic('trunks','switch',trunkCommand,trunkStatus),
    diagnostic('pilot-probe','pilot','Start a fresh bidirectional pilot request',pilotProbe),
    diagnostic('reference-probe','reference','Start a fresh campus service request',(_state,history)=>{
      const attempt = 1 + history.filter(event=>event.diagnosticId==='reference-probe').length;
      return `Campus request #${attempt}: The campus service responds on VLAN ${liveVlan} through the original ${livePort} trunk.`;
    }),
  ],
  checks:[
    check('baseline','Identify why the old cage is inactive and verify the live reference',(_state,history)=>{
      const original = history.filter(event=>event.state?.pilotLead===lowerPort);
      return observed(original,'port-map','mode','status','pilot-probe','reference-probe');
    },`${lowerPort} is on the inactive bottom row. The pilot failed while the existing campus link passed.`,
    'With the original patch in place, read the port map, configured module mode, and interface status. Test the pilot and the campus service.'),
    check('pilot','Verify the approved 50 GbE attachment and pilot trunk',(state,history)=>
      onPilot(state) && observed(afterMove(history),'pilot-link','trunks','pilot-probe'),
    `${pilotPort} negotiated 50 GbE, trunked VLAN ${pilotVlan}, and carried a fresh test in both directions.`,
    'Unplug the pilot lead and attach it to the approved upper-row cage. Verify its speed and trunk, then run the pilot request again.'),
    check('reference','Prove the campus uplink still carries traffic',(state,history)=>
      onPilot(state) && observed(afterMove(history),'reference-link','trunks','reference-probe'),
    `${livePort} stayed up at 50 GbE, carrying the original campus VLAN and a fresh service request.`,
    'After the pilot is restored, reread the live reference link and trunk, then start a new campus service request.'),
  ],
  resources:[
    {label:'Cisco C9350-NM-8Y hardware mode and active port rows',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco9350/hig/c9350-smart-hig/install-a-switch/installing-a-network-module-on-the-switch.html'},
    {label:'Cisco IOS XE C9350 interface names and 50G module mode',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/infra/interface-characteristics/interface-characteristics-configuration-guide.html'},
    {label:'Cisco C9350-48HXN software and network module support',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/release-notes/c9350-series-smart-switches-release-notes-261x.html'},
    {label:'Cisco 50GBASE SFP56 optics and fiber cabling',url:'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/50gbase-sfp56-modules-ds.html'},
  ],
});
