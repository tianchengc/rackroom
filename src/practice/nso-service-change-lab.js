import { check, control, diagnostic, lab, link, node, option } from './define.js';

const device = 'devices device edge-b';
const service = 'services campus-handoff monitoring';
const targetVlan = '320';

function transaction(history) {
  let draft = 'none';
  let compared = false;
  let examinedLiveService = false;
  let synced = false;
  let importedAt = -1;
  let previewed = false;
  let committedAt = -1;
  let importResult = 'No sync-from requested.';
  let commitResult = 'No commit requested.';

  for (const [index,event] of history.entries()) {
    if (event.diagnosticId==='compare' && !synced) compared = true;
    if (event.diagnosticId==='deep-sync' && committedAt<0) examinedLiveService = true;
    if (event.controlId==='import' && event.value==='pull') {
      if (compared) {
        if (!synced) {
          previewed = false;
          importedAt = index;
        }
        synced = true;
        importResult = 'EDGE-B sync-from succeeded. NSO read the running configuration into CDB. The switch and the service intent are unchanged.';
      } else {
        importResult = 'The ticket review requires compare-config before accepting the out-of-band changes into CDB. No sync-from was sent.';
      }
    }
    if (event.controlId==='draft') {
      draft = event.value;
      previewed = false;
    }
    if (event.diagnosticId==='dry-run' && synced && draft===targetVlan && committedAt<0) previewed = true;
    if (event.controlId!=='submit' || event.value!=='commit') continue;

    if (draft==='none' || committedAt>=0 && draft===targetVlan) {
      commitResult = 'No pending service change.';
    } else if (!synced) {
      commitResult = 'Aborted: device EDGE-B is out of sync. The transaction was not applied to the devices.';
    } else if (draft!==targetVlan || !previewed || !examinedLiveService) {
      commitResult = 'The ticket review is incomplete. Confirm live service state and review the approved native diff. No commit was sent.';
    } else {
      committedAt = index;
      commitResult = 'Commit complete. Both switches accepted the service change.';
    }
  }

  return {draft,synced,importedAt,committedAt,importResult,commitResult};
}

function nativeDiff(history) {
  const {draft,synced,committedAt} = transaction(history);
  if (draft==='none' || committedAt>=0 && draft===targetVlan) return 'No pending service change.';
  const edgeB = synced ? `switchport trunk allowed vlan add 310,${draft}` : `switchport trunk allowed vlan add ${draft}`;
  const context = synced
    ? 'EDGE-B facilities Port-channel90 and VLAN 900 have no changes.'
    : 'Preview uses the stale CDB copy. It cannot show the repair for the missing VLAN 310 until EDGE-B is synchronized.';
  return [
    'EDGE-A · Port-channel10',`  switchport trunk allowed vlan add ${draft}`,
    'EDGE-B · Port-channel10',`  ${edgeB}`,context,
    'Dry run only. No configuration was applied.',
  ].join('\n');
}

function live(history) {
  return transaction(history).committedAt>=0;
}

function witnessedLive(history,...ids) {
  const {committedAt,draft} = transaction(history);
  return committedAt>=0 && draft===targetVlan && ids.every(id=>
    history.slice(committedAt+1).some(event=>event.diagnosticId===id));
}

const changeControls = {
  import:control('import','nso','EDGE-B sync-from action','ready',
    option('ready','Ready to read the device'),option('pull','Run EDGE-B sync-from')),
  draft:control('draft','nso','Monitoring handoff service draft','none',
    option('none','No pending service change'),option(targetVlan,'Add approved monitoring VLAN 320'),
    option('330','Add unrelated lab VLAN 330')),
  submit:control('submit','nso','NSO transaction submit','idle',
    option('idle','Ready for a new commit request'),option('commit','Submit the normal NSO commit')),
};

function openNsoSession(hostname,api) {
  let configuring = false;

  const readCommands = {
    [device+' compare-config']:'compare',
    [device+' check-sync']:'device-sync',
    [service+' check-sync']:'service-sync',
    [service+' deep-check-sync']:'deep-sync',
  };

  function action(id,value,result) {
    api.apply(id,changeControls[id].initial);
    api.apply(id,value);
    return api.inspect(result);
  }

  function interpret(command) {
    if (command==='?' || command==='help') return configuring
      ? [service+' add-vlan 320',service+' add-vlan 330','commit dry-run outformat native','commit','do <operational command>','end'].join('\n')
      : [...Object.keys(readCommands),device+' sync-from','configure'].join('\n');
    if (command==='configure' && !configuring) {
      configuring = true;
      return 'Entering configuration mode.';
    }
    if (command==='end' && configuring) {
      configuring = false;
      return '';
    }
    const doOperation = configuring && command.startsWith('do ');
    const operation = doOperation ? command.slice(3) : command;
    if ((!configuring || doOperation) && Object.hasOwn(readCommands,operation)) return api.inspect(readCommands[operation]);
    if ((!configuring || doOperation) && operation===device+' sync-from') return action('import','pull','import-result');
    if (configuring && command===service+' add-vlan '+targetVlan) return api.apply('draft',targetVlan).text;
    if (configuring && command===service+' add-vlan 330') return api.apply('draft','330').text;
    if (configuring && command==='commit dry-run outformat native') return api.inspect('dry-run');
    if (configuring && command==='commit') return action('submit','commit','commit-result');
    return '% Command unavailable in this mode. Type ? for the lab commands.';
  }

  return {prompt:()=>hostname+(configuring ? '(config)#' : '#'),interpret};
}

export const nsoServiceChangeLab = lab({
  id:'nso-service-drift-change',area:'Network automation and change control',level:'Architect',kind:'Change',minutes:14,
  title:'Stage an NSO service change across two switches after reviewing drift',
  summary:'Compare the live network with the NSO configuration database, review the native commands, and verify that approved out-of-band configuration survives.',
  ticket:'Add monitoring VLAN 320 to the site handoff service on EDGE-A and EDGE-B. EDGE-B also lost existing service VLAN 310 on its monitoring trunk and received an approved local facilities handoff on VLAN 900. Review the actual device and service drift, bring the accepted device state into NSO, and deploy a scoped change that restores VLAN 310 and adds VLAN 320 without disrupting the live facilities connection.',
  constraints:[
    'The lab’s campus-handoff service owns the two Port-channel10 monitoring allowlists. VLAN 20 is the existing shared traffic on those trunks. The separate EDGE-B Port-channel90 and its facilities VLAN 900 were approved outside NSO. All VLANs already exist on the switches.',
    'Compare EDGE-B before pulling its running configuration. Inspect live service status, then stage the service input and review the native diff before submitting the normal commit. This exercise uses synchronous deployment without a commit queue.',
    'Use Inspect and Change or the simulated NSO Console. The campus-handoff model and native output are lab fixtures. Device operations follow NSO’s usual distinction between CDB, the service model, and the live devices.',
  ],
  nodes:[
    node('nso','NSO','Service input, cached device configuration, and commit history','crosswork-nso'),
    node('a','EDGE-A','Managed IOS XE switch with its original monitoring trunk','c9300'),
    node('b','EDGE-B','Managed IOS XE switch with out-of-band changes','c9300'),
    node('monitor','MONITORING PROBES','Existing VLAN 310 and approved new VLAN 320'),
    node('facilities','FACILITIES TEST','Independent EDGE-B handoff in VLAN 900'),
  ],
  links:[
    link('nso','a','Managed device session through the IOS NED'),
    link('nso','b','Configuration read and write through the IOS NED'),
    link('a','monitor','EDGE-A · Port-channel10 monitoring VLANs',(_state,history)=>live(history) ? 'up' : 'degraded'),
    link('b','monitor','EDGE-B · Port-channel10 monitoring VLANs',(_state,history)=>live(history) ? 'up' : 'down'),
    link('b','facilities','Separate Port-channel90 and facilities VLAN 900'),
  ],
  controls:Object.values(changeControls),
  consoles:{nso:{label:'Simulated NSO',hint:device+' compare-config',openSession:openNsoSession}},
  diagnostics:[
    diagnostic('compare','nso','Compare EDGE-B with the cached configuration',(_state,history)=>transaction(history).synced
      ? 'No differences between EDGE-B running configuration and its committed CDB copy.'
      : 'Running EDGE-B differs from CDB. Port-channel10 lacks VLAN 310. Port-channel90 and VLAN 900 exist on EDGE-B only. The facilities handoff is an approved local change.'),
    diagnostic('device-sync','nso','Check the EDGE-B device synchronization signature',(_state,history)=>
      transaction(history).synced ? 'EDGE-B result in-sync. The device signature matches the committed CDB copy.' : 'EDGE-B result out-of-sync. Inspect compare-config before taking action.'),
    diagnostic('service-sync','nso','Check the service against CDB',(_state,history)=>{
      const {synced,committedAt} = transaction(history);
      return synced && committedAt<0
        ? 'in-sync false. The service still requires VLAN 310, which is absent from EDGE-B’s updated CDB configuration.'
        : 'in-sync true against CDB. Use deep-check-sync to read the actual devices.';
    }),
    diagnostic('deep-sync','nso','Check service configuration against live devices',(_state,history)=>live(history)
      ? 'in-sync true. Both switches have the expected monitoring VLANs for the committed service.'
      : 'in-sync false. EDGE-B does not forward the expected monitoring VLAN 310. This service check is limited to service-managed configuration.'),
    diagnostic('import-result','nso','Read the result of the latest sync-from request',(_state,history)=>transaction(history).importResult),
    diagnostic('dry-run','nso','Preview the native device commands',(_state,history)=>nativeDiff(history)),
    diagnostic('commit-result','nso','Read the latest transaction result',(_state,history)=>transaction(history).commitResult),
    diagnostic('service-probes','monitor','Test the existing and new monitoring VLANs on both switches',(_state,history)=>live(history)
      ? 'VLANs 310 and 320 pass on EDGE-A and EDGE-B. The existing VLAN 20 also passes on both trunks.'
      : 'EDGE-A passes the existing VLAN 310. EDGE-B lacks VLAN 310 on Port-channel10. VLAN 320 cannot pass either trunk yet.'),
    diagnostic('facility-probe','facilities','Verify the unrelated EDGE-B facilities handoff',()=>
      'The facilities endpoint reaches its gateway through VLAN 900 on EDGE-B Port-channel90.'),
  ],
  checks:[
    check('sync','Review EDGE-B drift and synchronize its CDB copy',(_state,history)=>{
      const {synced,importedAt} = transaction(history);
      return synced && history.slice(importedAt+1).some(event=>event.diagnosticId==='device-sync');
    },
    'The device comparison was reviewed and the committed CDB copy now matches EDGE-B.',
    'Compare the device, run sync-from, and check the device synchronization status.'),
    check('deploy','Review the native diff and verify the service transaction',(_state,history)=>witnessedLive(history,'commit-result','deep-sync'),
      'The reviewed service change committed to both devices and a live service check confirms it.',
      'Check the live service, stage VLAN 320, read the native dry run, and submit the commit. Inspect the job result and run a fresh live service check.'),
    check('forwarding','Verify monitoring and existing traffic on both trunks',(_state,history)=>witnessedLive(history,'service-probes'),
      'VLANs 310 and 320, plus existing VLAN 20, pass both monitoring trunks.',
      'After committing the reviewed change, rerun the monitoring probes on both switches.'),
    check('preserve','Confirm the separate facilities service survived',(_state,history)=>witnessedLive(history,'facility-probe'),
      'The approved local facilities handoff still reaches its gateway over VLAN 900.',
      'Test the separate facilities endpoint after the service commit.'),
  ],
  resources:[
    {label:'Cisco NSO device and service lifecycle operations',url:'https://nso-docs.cisco.com/guides/operation-and-usage/operations/lifecycle-operations'},
    {label:'Cisco NSO Device Manager synchronization and dry run',url:'https://nso-docs.cisco.com/guides/operation-and-usage/operations/nso-device-manager'},
  ],
});
