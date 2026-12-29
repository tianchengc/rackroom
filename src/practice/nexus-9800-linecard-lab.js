import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const chassis = 'n9k-c9808';
const originalCard = 'n9k-x9836dm-a';
const candidateCard = 'n9k-x9836e-sp2r-o';
const fabricModule = 'n9k-c9808-fm-a';
const originalPort = 'Eth2/7';
const referencePort = 'Eth2/1';
const stagingPort = 'Eth2/8';
const workloadVlan = 218;
const referenceVlan = 62;
const stagingVlan = 399;
const cardOnline = state => state.enabled && state.lead === originalPort;
const stagingOnline = state => state.lead === stagingPort;
const observed = (history,...ids) => ids.every(id => history.some(event => event.diagnosticId === id));
const changed = event => event.controlId === 'lead' || event.controlId === 'enabled';
const afterChange = history => history.slice(history.findLastIndex(changed) + 1);

const reads = {
  'show module':'modules',
  'show running-config interface ethernet2/7':'baseline-config',
  'show interface ethernet2/7':'baseline-link',
  'show interface trunk':'trunks',
};

function moduleState() {
  return [
    'Mod Ports Module-Type                      Model                 Status',
    '2   36    36-port 400G QSFP-DD Line Card    N9K-X9836DM-A          ok',
    '7   36    36-port 800G OSFP Line Card      N9K-X9836E-SP2R-O       inserted',
    ...Array.from({length:8},(_,index)=>`${19 + index}  0     8-slot Fabric Module             N9K-C9808-FM-A         ok`),
    '27  0     Supervisor Module               N9K-C9800-SUP-B        active *',
    '28  0     Supervisor Module               N9K-C9800-SUP-B        ha-standby',
  ].join('\n');
}

function trunkState(state) {
  const trunks = [[referencePort,referenceVlan]];
  if (cardOnline(state)) trunks.push([originalPort,workloadVlan]);
  if (stagingOnline(state)) trunks.push([stagingPort,stagingVlan]);
  return [
    'Port       Native  Status        Port',
    '           Vlan                  Channel',
    ...trunks.map(([port])=>`${port.padEnd(11)}1       trunking      --`),
    '',
    'Port       Vlans Allowed on Trunk',
    ...trunks.map(([port,vlan])=>`${port.padEnd(11)}${vlan}`),
  ].join('\n');
}

function workloadProbe(state,history) {
  const attempt = 1 + history.filter(event => event.diagnosticId === 'workload-probe').length;
  if (cardOnline(state)) return `Workload request #${attempt}: Bidirectional test traffic succeeds on VLAN ${workloadVlan} through ${originalPort}. Transmit and receive counters advance on the restored 400 GbE path.`;
  if (stagingOnline(state)) return `Workload request #${attempt}: The staging port has carrier but carries only VLAN ${stagingVlan}. The workload gets no reply.`;
  return `Workload request #${attempt}: No reply. The candidate slot is unpowered and the original workload trunk is unavailable.`;
}

function openConsole(hostname,api) {
  const suffix = {exec:'#',config:'(config)#',interface:'(config-if)#'};
  let mode = 'exec';
  return {
    prompt:()=>hostname+suffix[mode],
    interpret(line) {
      if (line==='?' || line==='help') {
        if (mode==='config') return 'interface ethernet2/7\nend\nexit';
        if (mode==='interface') return 'no shutdown\nshutdown\nend\nexit';
        return ['configure terminal',...Object.keys(reads)].join('\n');
      }
      if (mode==='exec' && (line==='configure terminal' || line==='conf t')) {
        mode='config';
        return 'Enter configuration commands, one per line.';
      }
      if (mode==='config' && /^interface (?:ethernet|eth|e) ?2\/7$/.test(line)) {
        mode='interface';
        return '';
      }
      if (mode==='interface' && (line==='no shutdown' || line==='shutdown')) return api.apply('enabled',line==='no shutdown').text;
      if (line==='end' && mode!=='exec') {
        mode='exec';
        return '';
      }
      if (line==='exit' && mode!=='exec') {
        mode=mode==='interface' ? 'config' : 'exec';
        return '';
      }
      const command = line.replace(/\b(?:ethernet|eth|e) ?2\/7\b/,'ethernet2/7');
      if (mode==='exec' && Object.hasOwn(reads,command)) return api.inspect(reads[command]);
      return '% This ticket scopes changes to Ethernet2/7. Type ? for available commands.';
    },
  };
}

export const nexus9800LineCardLab = lab({
  id:'nexus-9800-linecard-admission', area:'Modular Nexus operations', level:'Professional', kind:'Incident', minutes:14,
  title:'Roll back a Nexus 9808 workload after an 800G card fails admission',
  summary:'Compare the inserted OSFP card with the live fabric inventory, then restore the known 400G QSFP-DD trunk and test an independent service.',
  ticket:'The pilot workload stopped responding during a Nexus 9808 migration. The new 800G OSFP card is seated in slot 7, but its ports are unavailable. The existing 400G baseline is still installed in slot 2. Identify the missing compatibility requirement and restore the pilot over its original circuit.',
  constraints:[
    'The N9808 runs NX-OS 10.7(1)F with two SUP-B supervisors and eight working N9K-C9808-FM-A modules. The migration candidate needs FM-B. A fabric conversion, module power change, or chassis restart is outside this ticket.',
    `The original N9K-X9836DM-A card is healthy. Its approved workload trunk on ${originalPort} allows VLAN ${workloadVlan} and was shut for the change window. The approved 400GBASE-FR4 QSFP-DD pair and duplex LC single-mode span are still available. The OSFP path has its own optical hardware.`,
    `${stagingPort} is an isolated 400G test trunk. The independent ${referencePort} trunk carries VLAN ${referenceVlan}. Use the original workload jumper and bring up only the approved port.`,
  ],
  nodes:[
    node('core','NEXUS 9808 SPINE','N9K-C9808 · NX-OS console and fabric inventory',chassis),
    node('candidate','CANDIDATE 800G CARD','Slot 7 · N9K-X9836E-SP2R-O · OSFP · unpowered',candidateCard),
    node('original','ORIGINAL 400G CARD','Slot 2 · N9K-X9836DM-A · QSFP-DD · installed and online',originalCard),
    node('fabric','ORIGINAL FABRIC BANK','Eight N9K-C9808-FM-A modules installed in the chassis',fabricModule),
    node('workload','PILOT WORKLOAD','Dedicated 400G rollback cross-connect and bidirectional test'),
    node('reference','LIVE REFERENCE',`Independent traffic through ${referencePort} on VLAN ${referenceVlan}`),
  ],
  links:[
    link('core','candidate','Physically inserted card · no operational fabric attachment',()=> 'down'),
    link('core','original','Operational slot 2 line card'),
    link('fabric','core','Existing eight-module FM-A switch fabric'),
    {...link('workload','original',`${originalPort} · original QSFP-DD workload trunk`,upIf(cardOnline)),connected:state=>state.lead===originalPort},
    {...link('workload','original',`${stagingPort} · isolated QSFP-DD test trunk`,()=> 'degraded'),connected:stagingOnline},
    link('original','reference',`${referencePort} · independent original 400G path`),
  ],
  controls:[
    patchCable('lead','original','Original 400G duplex LC jumper · spine end','park','fiber',
      option('park','Fiber parking position'),option(originalPort,`${originalPort} · workload QSFP-DD`),
      option(stagingPort,`${stagingPort} · staging QSFP-DD`)),
    {...control('enabled','core',`${originalPort} administrative state`,false,option(false,'Shutdown'),option(true,'Enabled')),consoleOnly:true},
  ],
  consoles:{core:{label:'Cisco NX-OS',hint:'show module',openSession:openConsole}},
  diagnostics:[
    diagnostic('modules','core','Read the line cards, supervisors, and fabric modules',moduleState),
    diagnostic('admission','candidate','Compare the card label and the Cisco compatibility table',()=>[
      'Slot 7 · N9K-X9836E-SP2R-O · OSFP. Faceplate seated; status LED dark. No usable ports.',
      'This 800G card requires N9K-C9800-SUP-B and N9K-C9808-FM-B. SUP-B is already installed. The original FM-A modules do not support this card.',
      'The approved 400G N9K-X9836DM-A is supported with FM-A and is already online in slot 2.',
    ].join('\n')),
    diagnostic('rollback-map','original','Read the 400G rollback patch map',state=>[
      `${originalPort} · 400GBASE-FR4 QSFP-DD · workload VLAN ${workloadVlan}`,
      `${stagingPort} · 400GBASE-FR4 QSFP-DD · isolated VLAN ${stagingVlan}`,
      `${referencePort} · existing reference path on VLAN ${referenceVlan}`,
      `Original duplex LC single-mode jumper: ${state.lead==='park' ? 'parked' : state.lead ?? 'unplugged'}.`,
    ].join('\n')),
    diagnostic('baseline-config','core','Read the original workload trunk configuration',state=>[
      'interface Ethernet2/7','  description WORKLOAD BASELINE 400G','  switchport','  switchport mode trunk',
      `  switchport trunk allowed vlan ${workloadVlan}`,state.enabled ? '  no shutdown' : '  shutdown',
    ].join('\n')),
    diagnostic('baseline-link','core','Read the original workload port status and speed',state=>[
      `Ethernet2/7 is ${!state.enabled ? 'down (Administratively down)' : cardOnline(state) ? 'up' : 'down (Link not connected)'}`,
      `  Hardware: 40000/100000/400000 Ethernet, media type is 400GBASE-FR4`,
      `  ${cardOnline(state) ? 'full-duplex, 400 Gb/s' : 'No operational link'}`,
    ].join('\n')),
    diagnostic('trunks','core','Read active trunks and their VLANs',trunkState),
    diagnostic('workload-probe','workload','Start a fresh bidirectional workload request',workloadProbe),
    diagnostic('reference-probe','reference','Start a fresh reference transaction',(_state,history)=>{
      const attempt = 1 + history.filter(event => event.diagnosticId === 'reference-probe').length;
      return `Reference request #${attempt}: The existing service responds through ${referencePort} at 400 Gb/s on VLAN ${referenceVlan}.`;
    }),
  ],
  checks:[
    check('identify','Identify the failed admission and establish the reference path',(_state,history)=>{
      const first = history.findIndex(changed);
      return observed(first<0 ? history : history.slice(0,first),'modules','admission','rollback-map','workload-probe','reference-probe');
    },'Slot 7 was inserted without an operational card because the FM-A generation is incompatible. The existing 400G card and reference service were healthy.',
    'Before changing the jumper or interface, read the modules, card compatibility, rollback map, and both service results.'),
    check('baseline','Restore the approved 400G QSFP-DD workload circuit',(state,history)=>
      cardOnline(state) && observed(afterChange(history),'baseline-config','baseline-link','trunks'),
    `The original optics and fiber are active on ${originalPort} at 400 Gb/s. Its trunk carries the approved VLAN ${workloadVlan}.`,
    'Move the original jumper to the reserved QSFP-DD port, enable that interface, and recheck its configuration, speed, and VLAN.'),
    check('services','Verify fresh workload traffic and continuity of the reference',(state,history)=>
      cardOnline(state) && observed(afterChange(history),'workload-probe','reference-probe','modules'),
    'The workload and reference both pass fresh traffic. The existing fabric bank stays operational and slot 7 remains out of service.',
    'After the final change, recheck the modules and run new tests on the restored workload and the existing reference.'),
  ],
  resources:[
    {label:'Cisco N9808 hardware overview and chassis module placement',url:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus9000/hw/9800/9808/nx-os/cisco-nexus-9808-nx-os-mode-switch-hardware-installation-guide/m-8000-modular-overview-ph2.html'},
    {label:'Cisco Nexus 9800 line-card, supervisor, and fabric compatibility',url:'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-9000-series-switches/nexus9800-series-switches-ds.html'},
    {label:'Cisco NX-OS 10.7(1)F restrictions for the FM-B fabric',url:'https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus9000/107x/release-notes/cisco-n9000-series-nxos-release-notes-1071F.html'},
    {label:'Cisco 400GBASE-FR4 QSFP-DD optics and duplex LC cabling',url:'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/datasheet-c78-743172.html'},
  ],
});
