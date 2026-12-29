import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const comboWanGuide = 'https://www.cisco.com/c/en/us/td/docs/IIOT/routers/embedded/6300/software/config/b_ESR6300_config/b_ESR6300_config_chapter_011000.html';
const interfaceGuide = 'https://www.cisco.com/c/en/us/td/docs/IIOT/routers/embedded/6300/software/config/b_ESR6300_config/b_ESR6300_config_chapter_010.html';
const carrierDiagram = 'https://www.cisco.com/c/dam/en/us/td/docs/routers/embedded/6300/hardware/blk-diag/BH_Router_no_poe_3.pdf';
const wan = 'GigabitEthernet0/0/0';
const wanAliases = ['g0/0/0','gi0/0/0','gigabitethernet0/0/0'];

const productionPatched = state => state.plantFiber==='wan0';
const productionReady = state => productionPatched(state) && state.wanMedia==='sfp';
const originalFault = state => state.plantFiber==='wan1' && state.wanMedia==='rj45';

function readAfterChange(history,...ids) {
  const lastChange = history.findLastIndex(event=>event.controlId);
  const observations = history.slice(lastChange+1);
  return ids.every(id=>observations.some(event=>event.diagnosticId===id));
}

function showWan(state) {
  if (state.wanMedia==='rj45') return `${wan} is up, line protocol is up. Active medium is native RJ45. The peer is the isolated bench handoff.`;
  if (state.wanMedia==='auto-select') return `${wan} is up, line protocol is up. In this replay the bench RJ45 carrier comes up first, so auto-select uses it.`;
  if (!productionPatched(state)) return `${wan} is down, line protocol is down. SFP is selected. This cage has no live fiber handoff.`;
  return `${wan} is up, line protocol is up. Active medium is 1000BASE-LX over the carrier SFP. The plant peer at 192.0.2.1 responds.`;
}

const routerConsole = {
  label:'ESR6300 IOS XE',
  hint:'show interfaces Gi0/0/0',
  help:'show interfaces Gi0/0/0',
  privilegedHelp:'show running-config interface Gi0/0/0',
  configHelp:'interface GigabitEthernet0/0/0',
  interfaceHelp:'media-type {rj45|sfp|auto-select}',
  configurationInterface:wanAliases,
  execute(command,mode,api) {
    const read = /^(?:show|sh) (run(?:ning-config)? int(?:erface)?|int(?:erfaces)?) (.+)$/.exec(command);
    if (read && wanAliases.includes(read[2].replaceAll(' ',''))) {
      const config = read[1].startsWith('run');
      if (mode==='privileged' || (mode==='user' && !config)) return api.inspect(config ? 'wan-config' : 'wan-link');
    }
    const media = /^media-type (rj45|sfp|auto-select)$/.exec(command);
    if (mode==='interface' && media) return api.apply('wanMedia',media[1]).text;
    return '% Command unavailable in this mode. Type ? for help.';
  },
};

export const esr6300CarrierWanLab = lab({
  id:'esr6300-carrier-wan',area:'Embedded system networking',level:'Associate',kind:'Incident',minutes:11,
  title:'Restore the optical WAN on an embedded ESR6300',
  summary:'Trace a carrier-board fiber lead, configure the correct combo interface, and verify both production telemetry and independent maintenance access.',
  ticket:'A replacement vehicle telemetry cabinet reaches its bench gateway, but the plant collector sees no updates from the cabinet. Trace the plant fiber through the host carrier, commission the approved optical handoff, and verify the separate maintenance service.',
  constraints:[
    'The cabinet vendor’s carrier board exports a native RJ45 and an SFP cage for each of the router’s two combination WAN interfaces. Each pair shares one logical interface and can forward through one connector at a time.',
    'The tested plant handoff uses 1 GbE optics and belongs on Gi0/0/0. Its existing address and routes are ready. Select SFP explicitly for this handoff. The temporary bench copper lead can stay attached for rollback.',
    'Gi0/0/1 uses its own native copper connection for maintenance. The production move may reset Gi0/0/0. Use the approved maintenance interval and leave the Gi0/0/1 settings and copper lead in place.',
  ],
  nodes:[
    node('logger','CABINET LOGGER','Source of a fresh HTTPS telemetry submission over its onboard LAN'),
    node('router','CABINET-ESR','ESR6300 board · routed combo WANs and switched LAN','esr-6300-con-k9'),
    node('carrier','HOST CARRIER','Cabinet vendor’s two optical cages and paired copper connections'),
    node('plant','PLANT COLLECTOR','Approved optical handoff and production telemetry endpoint'),
    node('bench','BENCH HANDOFF','Temporary isolated copper peer on the production logical WAN'),
    node('maintenance','MAINTENANCE STATION','Independent service using the second routed WAN'),
  ],
  links:[
    link('logger','router','Switched Gi0/1/0 · onboard telemetry LAN'),
    link('router','carrier','Board-to-board connector carrying WAN signals'),
    link('carrier','bench','Gi0/0/0 native RJ45 · isolated bench',upIf(state=>state.wanMedia!=='sfp')),
    {...link('carrier','plant','Gi0/0/1 SFP cage · maintenance interface in RJ45 mode',()=> 'degraded'),connected:state=>state.plantFiber==='wan1'},
    {...link('carrier','plant','Gi0/0/0 SFP cage · plant optical path',upIf(productionReady)),connected:productionPatched},
    link('carrier','maintenance','Gi0/0/1 native RJ45 · independent maintenance path'),
  ],
  controls:[
    patchCable('plantFiber','carrier','Plant optical jumper at the host carrier','wan1','fiber',
      option('wan1','WAN 1 SFP cage · Gi0/0/1'),option('wan0','WAN 0 SFP cage · Gi0/0/0')),
    control('wanMedia','router','Gi0/0/0 media selection','rj45',
      option('rj45','Native RJ45 · media-type rj45'),option('auto-select','First active connector · media-type auto-select'),
      option('sfp','Fiber SFP · media-type sfp')),
  ],
  consoles:{router:routerConsole},
  diagnostics:[
    diagnostic('carrier-trace','carrier','Trace the plant fiber to the logical WAN label',state=>{
      const connection = {wan1:'is connected to WAN 1 SFP, which shares Gi0/0/1 with the working maintenance RJ45 lead.',
        wan0:'is connected to WAN 0 SFP, which shares Gi0/0/0 with the bench RJ45 lead.'};
      return 'The plant jumper '+(connection[state.plantFiber] ?? 'is unplugged at the carrier.')+
        ' Carrier labels map WAN 0 to Gi0/0/0 and WAN 1 to Gi0/0/1.';
    }),
    diagnostic('wan-config','router','Read the Gi0/0/0 configuration',state=>
      `interface ${wan}\n description Plant telemetry transit\n ip address 192.0.2.2 255.255.255.252\n media-type ${state.wanMedia}`),
    diagnostic('wan-link','router','Check Gi0/0/0 for active media and peer reachability',showWan),
    diagnostic('telemetry','logger','Send a fresh telemetry sample and read the response',state=>{
      if (productionReady(state)) return 'The plant collector returns HTTP 202 for the new sample. The recorded request and response both cross the Gi0/0/0 SFP handoff.';
      return state.wanMedia==='sfp' ? 'The collector receives no sample. The cabinet LAN gateway responds, but Gi0/0/0 has no optical carrier.'
        : 'The collector receives no sample. The cabinet LAN gateway responds and Gi0/0/0 has copper link on the bench circuit. That circuit has no path to the plant collector.';
    }),
    diagnostic('maintenance-probe','maintenance','Open a new maintenance status session',()=>
      'The cabinet status endpoint returns HTTP 200 over Gi0/0/1 native RJ45. Its maintenance circuit remains available independently of the plant handoff.'),
  ],
  checks:[
    check('baseline','Identify the active media and original fiber termination',(_state,history)=>
      ['carrier-trace','wan-link'].every(id=>history.some(event=>event.diagnosticId===id && originalFault(event.state))),
      'The original fiber enters the second logical WAN, while the plant logical WAN forwards only on its bench copper circuit.',
      'Trace the host carrier jumper and read the original Gi0/0/0 link state before making a change.'),
    check('optical-wan','Verify the assigned SFP path and logical interface',(state,history)=>
      productionReady(state) && readAfterChange(history,'carrier-trace','wan-config','wan-link'),
      'The fiber reaches the assigned SFP cage. Gi0/0/0 uses the selected SFP, retains its IP configuration, and reaches the plant peer.',
      'Move the fiber to the correct cage, select its media mode, and refresh the cable, configuration, and link observations.'),
    check('production-service','Verify production telemetry from the onboard LAN',(state,history)=>
      productionReady(state) && readAfterChange(history,'telemetry'),
      'A new sample reaches the plant collector and its response returns through the optical handoff.',
      'Send a fresh sample from CABINET LOGGER after the optical WAN is in service.'),
    check('independent-path','Verify the second WAN still serves maintenance',(state,history)=>
      productionReady(state) && readAfterChange(history,'maintenance-probe'),
      'A fresh maintenance status session succeeds over the second WAN’s copper path.',
      'Open a new maintenance session after completing the plant handoff.'),
  ],
  resources:[
    {label:'Cisco ESR6300 combination WAN ports and media selection',url:comboWanGuide},
    {label:'Cisco ESR6300 WAN and switched LAN interface names',url:interfaceGuide},
    {label:'Cisco ESR6300 reference carrier board Ethernet design',url:carrierDiagram},
  ],
});
