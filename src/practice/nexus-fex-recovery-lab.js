import { check, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const pilotId = 101;
const siblingId = 102;
const pilotSerial = 'FOC1832F101';
const siblingSerial = 'FOC1832F102';
const stagingPort = 'Ethernet1/20';
const pilotPort = 'Ethernet1/21';
const siblingPort = 'Ethernet1/22';
const pilotHost = 'Ethernet101/1/12';
const siblingHost = 'Ethernet102/1/7';
const fabricCommand = 'show interface fex-fabric';
const extenderModel = 'N2K-C2248TP-E-1GE';
const connected = state => state.pilotUplink === 'pilot';
const staged = state => state.pilotUplink === 'staging';
const readings = {
  [fabricCommand]:'fabric',
  ['show running-config interface '+stagingPort.toLowerCase()]:'staging-config',
  ['show running-config interface '+pilotPort.toLowerCase()]:'pilot-config',
  'show fex':'fex-status',
  ['show fex '+pilotId+' detail']:'pilot-detail',
  ['show interface '+pilotHost.toLowerCase()+' status']:'host-port',
};

function openParentConsole(hostname,api) {
  return {
    prompt:() => hostname+'#',
    interpret(command) {
      if (command==='?' || command==='help') return Object.keys(readings).join('\n');
      if (['configure','configure terminal','conf t'].includes(command)) {
        return '% Read-only session. This ticket authorizes moving one fabric lead.';
      }
      const normalized = command.replace(/^sh /,'show ')
        .replace(/^show run /,'show running-config ')
        .replace(/^(show (?:running-config )?)int /,'$1interface ')
        .replace(/\b(?:eth|ethernet)\s*(?=\d)/g,'ethernet');
      if (Object.hasOwn(readings,normalized)) return api.inspect(readings[normalized]);
      return '% Command unavailable in this session. Type ? to list available readings.';
    },
  };
}

function fabricStatus(state) {
  const pilot = connected(state)
    ? [pilotId,'Eth1/21','Active',1,extenderModel,pilotSerial]
    : ['---','Eth1/20','Discovered',1,extenderModel,pilotSerial];
  const columns = [5,10,12,7,24,0];
  const format = row => row.map((value,index) => String(value).padEnd(columns[index])).join('');
  const rows = [format(['FEX','Port','State','Uplink','Model','Serial'])];
  if (connected(state) || staged(state)) rows.push(format(pilot));
  rows.push(format([siblingId,'Eth1/22','Active',1,extenderModel,siblingSerial]));
  return rows.join('\n');
}

function afterPatch(history,...diagnostics) {
  const patch = history.findLastIndex(event=>event.controlId==='pilotUplink');
  return diagnostics.every(id=>history.slice(patch+1).some(event=>event.diagnosticId===id));
}

export const nexusFexRecoveryLab = lab({
  id:'nexus-fex-fabric-recovery',area:'Installed Nexus operations',level:'Professional',kind:'Incident',minutes:12,
  title:'Restore a discovered Nexus Fabric Extender to service',
  summary:'Trace a 10 GbE fabric lead, distinguish discovery from an active association, and verify the parent-managed server port.',
  ticket:'After a rack repatch, PILOT-FEX has power and its fabric optic is receiving light, but the server on host port 12 cannot reach the inventory API. Reconcile the cable label and the NX-OS discovery table with the parent’s approved configuration. Restore service without disrupting the reference rack.',
  constraints:[
    'The Nexus 5548UP runs NX-OS 7.x. Both Nexus 2248TP-E shelves extend that parent switch, which configures their server-facing interfaces.',
    'PILOT-FEX is assigned chassis ID '+pilotId+'. Leave the shelf end at fabric uplink 1 and move only the parent end of its duplex LC fiber. The compatible 10 GbE optics are already in place.',
    'The reference shelf uses its own fabric link on '+siblingPort+'. Keep that link and all host-side cables seated and both shelves powered. NX-OS configuration changes are outside the approved change.',
    'Before moving the lead, read the pilot serial label, capture the parent’s discovery and port configurations, and reproduce the pilot application failure. After the move, verify the registered chassis, host port, and both application paths.',
  ],
  nodes:[
    node('pilot-server','PILOT SERVER','Inventory API client on the rack’s copper host port 12'),
    node('pilot-fex','PILOT-FEX','Nexus 2248TP-E · expected chassis ID '+pilotId+' · '+pilotSerial,'n2k-c2248tp-e'),
    node('parent','N5K-ROW-A','Nexus 5548UP · parent switch and NX-OS console','n5k-c5548up'),
    node('ref-fex','REFERENCE-FEX','Nexus 2248TP-E · chassis ID '+siblingId+' · independent fabric lead','n2k-c2248tp-e'),
    node('ref-server','REFERENCE SERVER','Inventory API client on the reference rack’s host port 7'),
    node('api','INVENTORY API','Receives separate pilot and reference requests through the existing uplink'),
  ],
  links:[
    link('pilot-server','pilot-fex','1 GbE copper · host port 12',upIf(connected)),
    {...link('pilot-fex','parent','10 GbE fabric link · discovery only at '+stagingPort,()=> 'degraded'),connected:staged},
    {...link('pilot-fex','parent','10 GbE fabric link · FEX '+pilotId+' at '+pilotPort),connected},
    link('ref-fex','parent','10 GbE fabric link · FEX '+siblingId+' at '+siblingPort),
    link('ref-server','ref-fex','1 GbE copper · host port 7'),
    link('parent','api','Existing routed path through the data-center uplink'),
  ],
  controls:[
    patchCable('pilotUplink','parent','PILOT-FEX fabric uplink 1 · parent end','staging','fiber',
      option('staging','SFP+ cage 20 · '+stagingPort),
      option('pilot','SFP+ cage 21 · '+pilotPort)),
  ],
  consoles:{parent:{label:'Read-only NX-OS',hint:fabricCommand,openSession:openParentConsole}},
  diagnostics:[
    diagnostic('shelf-label','pilot-fex','Read the chassis serial and trace uplink 1',state=>{
      const port = connected(state) ? pilotPort : stagingPort;
      const trace = state.pilotUplink ? 'The labeled lead is seated at '+port+'.' : 'The lead is unplugged at the parent.';
      return 'PILOT-FEX '+pilotSerial+' has power. Fabric uplink 1 carries its labeled duplex LC lead to N5K-ROW-A. '+trace;
    }),
    diagnostic('fabric','parent','Read detected fabric links, serials, and assigned IDs',fabricStatus),
    diagnostic('staging-config','parent','Read the running configuration of '+stagingPort,()=>
      'interface '+stagingPort+'\n  description FEX DISCOVERY STAGING\n  switchport mode fex-fabric'),
    diagnostic('pilot-config','parent','Read the running configuration of '+pilotPort,()=>
      'interface '+pilotPort+'\n  description PILOT-FEX FABRIC UPLINK 1\n  switchport mode fex-fabric\n  fex associate '+pilotId),
    diagnostic('fex-status','parent','Compare registration of both fabric extenders',state=>
      'FEX  Description     State\n'+
      pilotId+'  PILOT-FEX       '+(connected(state) ? 'Online' : 'Offline')+'\n'+
      siblingId+'  REFERENCE-FEX   Online'),
    diagnostic('pilot-detail','parent','Verify FEX 101 chassis identity and active fabric port',state=>connected(state)
      ? 'FEX '+pilotId+' Online\nModel '+extenderModel+'  Serial '+pilotSerial+'\nFabric interface '+pilotPort+'  Active'
      : 'FEX '+pilotId+' has no active fabric interface.'),
    diagnostic('host-port','parent','Read the parent’s status for '+pilotHost,state=>connected(state)
      ? 'Port         Status      Vlan  Duplex  Speed\nEth101/1/12  connected   310   full    1000'
      : pilotHost+' is unavailable while FEX '+pilotId+' is offline.'),
    diagnostic('pilot-api','pilot-server','Run a fresh inventory API request from the pilot server',state=>connected(state)
      ? 'HTTPS returned HTTP 200. Request and response crossed '+pilotHost+' on VLAN 310 and the active fabric link on '+pilotPort+'.'
      : 'HTTPS timed out. The parent cannot forward for this host port while FEX '+pilotId+' is offline.'),
    diagnostic('reference-api','ref-server','Run a fresh inventory API request from the reference server',()=>
      'HTTPS returned HTTP 200 over '+siblingHost+' on VLAN 320. FEX '+siblingId+' still forwards over '+siblingPort+'.'),
  ],
  checks:[
    check('baseline','Explain the original discovery and association mismatch',(_state,history)=>
      ['shelf-label','fabric','staging-config','pilot-config','pilot-api'].every(id=>
        history.some(event=>event.diagnosticId===id && staged(event.state))),
      'The pilot serial was visible on '+stagingPort+' without an assigned FEX ID. The approved association was on '+pilotPort+'. The pilot request failed.',
      'Capture the pilot label, fabric discovery, both port configurations, and the failing pilot request with the cable in its original position.'),
    check('registered','Verify the pilot chassis and parent-managed host port',(state,history)=>
      connected(state) && afterPatch(history,'fabric','pilot-detail','host-port'),
      'The expected chassis registered as FEX '+pilotId+' on '+pilotPort+' and the parent reports '+pilotHost+' connected on VLAN 310.',
      'Connect the pilot lead to its approved port. Repeat the fabric table, FEX 101 detail, and host-port status after the move.'),
    check('service','Verify pilot service and preserve the reference path',(state,history)=>
      connected(state) && afterPatch(history,'pilot-api','reference-api'),
      'Fresh requests from both racks succeed. FEX '+siblingId+' kept its original fabric link.',
      'Run both application requests after the final cable move.'),
  ],
  resources:[
    {label:'Cisco Nexus 5500 NX-OS 7.x Fabric Extender configuration and show commands',url:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus5500/sw/layer2/7x/b_5500_Layer2_Config_7x/configuring_the_fabric_extender.html'},
    {label:'Cisco Nexus 2000 hardware guide and Nexus 2248TP-E port layouts',url:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus2000/hw/installation/guide/nexus_2000_hig/overview_all.html'},
  ],
});
