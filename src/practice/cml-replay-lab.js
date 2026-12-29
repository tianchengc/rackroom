import { check, control, diagnostic, lab, link, node, option } from './define.js';

const old = 'r1 · access VLAN 10';
const current = 'r2 · access VLAN 20';

function workflow(history) {
  let startup = old;
  let exported = {version:old,index:-1};
  let extracted;
  let rehearsal;
  for (const [index,event] of history.entries()) {
    if (event.controlId==='save' && event.value==='write') startup = current;
    if (event.controlId==='capture' && event.value==='extract') {
      const version = extracted ? current : startup;
      extracted = {version,index};
    }
    if (event.controlId==='download' && event.value==='export') exported = {version:extracted?.version ?? old,index};
    if (event.controlId==='boot' && ['isolated','bridge'].includes(event.value)) {
      rehearsal = {mode:event.value,version:exported.version,exportIndex:exported.index,index};
    }
  }
  return {startup,extracted,exported,rehearsal};
}

function verifiedCopy(history) {
  const {exported,rehearsal} = workflow(history);
  return rehearsal?.mode==='isolated' && rehearsal.version===current && rehearsal.exportIndex===exported.index;
}

export const cmlReplayLab = lab({
  id:'cml-reproducible-lab-export',area:'Network automation and change control',level:'Professional',kind:'Change',minutes:11,
  title:'Export a working CML rehearsal and verify it from a fresh import',
  summary:'Compare running, startup, and bootstrap configuration before exporting a lab. Start a separate isolated copy and prove that the application still runs.',
  ticket:'A lab handed to the change team boots, but its test client lands on an obsolete VLAN. The original CML instance has the corrected switch configuration running. Save the original node’s startup configuration, extract the corrected node configuration into the Workbench, then export and test a new import. Keep the original lab and the production network separate from the rehearsal copy.',
  constraints:[
    'The virtual switch is already running the approved VLAN 20 revision. Both its startup configuration and the Workbench’s stored bootstrap initially contain VLAN 10. Preserve the original lab and save the approved running revision before the first extraction.',
    'The simulated download contains the topology and the stored node configurations. The receiving team will start a fresh import with the same supported node images.',
    'Use internal lab links for the new rehearsal. Connecting a System Bridge can attach a virtual segment to the host’s network. This approval covers the isolated lab only.',
  ],
  nodes:[
    node('workbench','CML WORKBENCH','Bootstrap view, configuration extraction, and YAML download','cml'),
    node('source','ORIGINAL SWITCH','Approved running configuration and old startup configuration','iosxe'),
    node('archive','TOPOLOGY YAML','Download with the topology and embedded stored node configuration','cml'),
    node('copy','FRESH IMPORT','Separate lab instance with the selected connection boundary','cml'),
    node('probe','TEST CLIENT','Fresh application probe in the imported topology'),
    node('server','LAB SERVER','Isolated target on the approved VLAN 20 path'),
  ],
  links:[
    link('source','workbench','Extract configuration from the running node'),
    link('workbench','archive','Download topology and stored bootstrap'),
    link('archive','copy','Fresh import'),
    link('copy','probe','Imported client'),
    link('copy','server','Internal application segment',(_state,history)=>verifiedCopy(history) ? 'up' : 'degraded'),
  ],
  controls:[
    control('save','source','Original switch startup config','unchanged',option('unchanged','Leave startup configuration unchanged'),
      option('write','Save the approved running configuration to startup')),
    control('capture','workbench','CML node configuration capture','idle',option('idle','Prepare a new capture'),
      option('extract','Extract Config from the running switch')),
    control('download','workbench','Topology YAML','idle',option('idle','Keep the previous download'),
      option('export','Download the lab with the stored node configuration')),
    control('boot','copy','Start a new import of the current download','idle',option('idle','Leave the next import stopped'),
      option('isolated','Start a separate lab with internal links only'),
      option('bridge','Request the host System Bridge for the lab client segment')),
  ],
  diagnostics:[
    diagnostic('source-config','source','Compare the switch running and startup configurations',(_state,history)=>
      'Running configuration: '+current+'. Startup configuration: '+workflow(history).startup+'.'),
    diagnostic('stored','workbench','Read the stored switch bootstrap',(_state,history)=>
      'Workbench Config tab: '+(workflow(history).extracted?.version ?? old)+'. This is the revision embedded by the next download.'),
    diagnostic('archive-config','archive','Inspect the configuration embedded in the latest YAML',(_state,history)=>
      'Latest downloaded topology includes '+workflow(history).exported.version+' for the switch. New virtual nodes will boot from the imported configuration.'),
    diagnostic('boundary','copy','Inspect the fresh import and external links',(_state,history)=>{
      const {rehearsal} = workflow(history);
      if (!rehearsal) return 'No fresh import has been started.';
      if (rehearsal.mode==='bridge') return 'The requested System Bridge crosses the authorized lab boundary. The rehearsal stays stopped at preflight.';
      return 'The imported lab runs separately from the original. Its switch and clients use internal CML links only.';
    }),
    diagnostic('probe','probe','Run an application probe from the fresh import',(_state,history)=>{
      const {rehearsal} = workflow(history);
      if (rehearsal?.mode!=='isolated') return 'There is no running isolated import to test.';
      return rehearsal.version===current ? 'The imported switch starts with access VLAN 20. The isolated client reaches the expected lab server.'
        : 'The imported switch started with access VLAN 10 from the previous archive. This client cannot reach the VLAN 20 lab server.';
    }),
  ],
  checks:[
    check('startup','Save and verify the approved startup revision',(_state,history)=>{
      const save = history.findLastIndex(event=>event.controlId==='save' && event.value==='write');
      return save>=0 && history.slice(save+1).some(event=>event.diagnosticId==='source-config');
    },'The original switch has the approved running and startup settings.',
    'Save the working config and verify both switch revisions.'),
    check('artifact','Export and inspect the corrected lab YAML',(_state,history)=>{
      const {extracted,exported,startup} = workflow(history);
      return startup===current && extracted?.version===current && exported.version===current && exported.index>extracted.index &&
        history.slice(exported.index+1).some(event=>event.diagnosticId==='archive-config');
    },'The exported topology contains the corrected stored bootstrap.',
    'Extract the corrected config, download after extraction, and inspect the archived revision.'),
    check('isolation','Verify an isolated import of the current archive',(_state,history)=>verifiedCopy(history) &&
      history.slice(workflow(history).rehearsal.index+1).some(event=>event.diagnosticId==='boundary'),
    'The fresh import uses internal links and keeps the original instance separate.',
    'Create a fresh isolated import of the corrected download and inspect its boundary.'),
    check('replay','Verify the application from the fresh import',(_state,history)=>verifiedCopy(history) &&
      history.slice(workflow(history).rehearsal.index+1).some(event=>event.diagnosticId==='probe'),
    'The client reaches the lab server after booting a fresh copy from the exported configuration.',
    'Probe the isolated client and server after importing the final archive.'),
  ],
  resources:[
    {label:'Cisco Modeling Labs configuration extraction and YAML export',url:'https://developer.cisco.com/docs/modeling-labs/extracting-configurations/'},
    {label:'Cisco Modeling Labs topology import',url:'https://developer.cisco.com/docs/modeling-labs/importing-labs/'},
    {label:'Cisco Modeling Labs external connector modes',url:'https://developer.cisco.com/docs/modeling-labs/external-connectors/'},
  ],
});
