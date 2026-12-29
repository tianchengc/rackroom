import { check, control, diagnostic, lab, link, node, option, patchCable } from './define.js';

const collectorIp = '10.22.10.60';
const insideClient = '10.22.10.42';
const outsideApp = '198.51.100.25';
const patIp = '203.0.113.18';
const asaPaired = state => state.insideLead==='asa' && state.outsideLead==='asa';
const ftdPaired = state => state.insideLead==='ftd' && state.outsideLead==='ftd';
const perimeter = state => asaPaired(state) ? 'ASA-EDGE' : ftdPaired(state) ? 'FTD-EDGE' : null;

const migrationSteps = {saved:'parsed',parsed:'validated',validated:'pushed'};
const loggingProfiles = [
  option('missing','Syslog destination missing'),
  option('inside','UDP/514 · '+collectorIp+' via inside'),
  option('outside','UDP/514 · '+collectorIp+' via outside'),
];

function cableDestination(state,value,peer) {
  if (value===null) return '';
  if (state[peer]!==null && state[peer]!==value) return 'Disconnect the other lead from the current firewall before connecting this one to the replacement.';
  if (value==='ftd' && !state.deployed) return 'Deploy the reviewed policies and inside syslog configuration before connecting any production lead to Threat Defense.';
  return '';
}

function patchTrace(state) {
  const port = {
    inside:{asa:'ASA GigabitEthernet1/2',ftd:'Threat Defense Ethernet1/2'},
    outside:{asa:'ASA GigabitEthernet1/1',ftd:'Threat Defense Ethernet1/1'},
  };
  return 'Inside lead · '+(port.inside[state.insideLead] ?? 'unplugged')+
    '\nOutside lead · '+(port.outside[state.outsideLead] ?? 'unplugged')+
    '\nThreat Defense Management 1/1 stays connected to Management Center on the separate management network.';
}

function checkApplication(state) {
  const device = perimeter(state);
  if (!device) return 'The firewall path is open at the patch panel. No HTTPS session reached '+outsideApp+'.';
  return device+' · a fresh TCP/443 request returned HTTP 200. The outside server observed source '+patIp+' from interface PAT.';
}

function checkBlockedFlow(state) {
  const device = perimeter(state);
  if (!device) return 'The firewall path is open. This timeout does not prove a policy block.';
  return device+' · TCP/22 to '+outsideApp+' was blocked by the inside-to-outside deny rule. The outside test server received no SSH connection.';
}

function observedDenial(state,history) {
  const device = perimeter(state);
  if (!device) return 'No complete perimeter path is in service for a fresh denial event.';
  const current = history.slice(history.findLastIndex(event=>['insideLead','outsideLead'].includes(event.controlId))+1);
  if (!current.some(event=>event.diagnosticId==='deny-test')) return 'Generate the new TCP/22 test on the active firewall before reading the collector.';
  return 'Collector '+collectorIp+':514 · new UDP syslog from '+device+' · block · '+insideClient+' → '+outsideApp+':22.';
}

function servicePeriods(history) {
  const periods = [[]];
  for (const event of history) {
    if (['insideLead','outsideLead'].includes(event.controlId)) periods.push([]);
    else if (event.diagnosticId) periods.at(-1).push(event);
  }
  return periods;
}

function testedPath(period,condition) {
  if (!period.length || !condition(period[0].state)) return false;
  const deny = period.findIndex(event=>event.diagnosticId==='deny-test');
  return deny>=0 && period.some(event=>event.diagnosticId==='allow-test') &&
    period.slice(deny+1).some(event=>event.diagnosticId==='collector');
}

export const secureFirewallAsaMigrationLab = lab({
  id:'secure-firewall-asa-migration',area:'Secure Firewall perimeter and VPN operations',level:'Professional',kind:'Change',minutes:18,
  title:'Migrate a routed ASA perimeter to Secure Firewall Threat Defense',
  summary:'Preview and map the ASA configuration, restore a skipped syslog destination, then rehearse a two-lead cutover and verify rollback.',
  ticket:'The branch is replacing its standalone ASA 5508-X with a Secure Firewall 3130 running Threat Defense. The approved policy allows the application over HTTPS, blocks SSH to the same destination and translates inside clients to the firewall’s outside address. Rehearse the migration and demonstrate that the original firewall can still carry and log traffic if the cutover is rolled back.',
  constraints:[
    'The standalone ASA runs 9.16. The standalone 3130 runs Threat Defense 7.4 and is already registered to Management Center 7.4 over Management 1/1. Its two production data ports remain disconnected during migration and deployment. Use the saved ASA configuration in the Migration Tool.',
    'Map ASA GigabitEthernet1/1 outside to Threat Defense Ethernet1/1 and ASA GigabitEthernet1/2 inside to Ethernet1/2. Preserve the source and destination zones, routes, access rules and interface PAT. Review the pre- and post-migration reports before deployment.',
    'The device syslog destination is a manual step. Use Devices > Platform Settings > Syslog and the inside interface for UDP/514 to '+collectorIp+'. The migrated SSH denial logs at the beginning of the connection. Use the deployed Platform Settings syslog destination for that rule.',
    'Move only the two labelled production leads. Remove both from the current firewall before connecting either to the other chassis. After verifying Threat Defense, rehearse the same move back to ASA, test again, then finish with both leads on Threat Defense and fresh results.',
  ],
  nodes:[
    node('asa','ASA-EDGE','ASA 5508-X · source policy and retained rollback firewall','asa5508-k9'),
    node('ftd','FTD-EDGE','Secure Firewall 3130 · Threat Defense 7.4 replacement','fpr3130'),
    node('tool','MIGRATION TOOL','Parse saved ASA, map interface zones and validate policy','series-security-secure-firewall-migration-tool'),
    node('fmc','MANAGEMENT CENTER','Stage device Platform Settings and deploy via Management 1/1','fmc'),
    node('patch','PERIMETER PATCH POINT','Both production leads · labelled inside and outside'),
    node('client','INSIDE WORKSTATION','Application and block probes from '+insideClient),
    node('outside','OUTSIDE TEST SERVER','Known HTTPS endpoint · dedicated denial test at '+outsideApp),
    node('siem','LOG COLLECTOR','Approved inside UDP/514 receiver · '+collectorIp),
  ],
  links:[
    link('tool','fmc','Migration Tool policy push to Management Center'),
    link('fmc','ftd','Dedicated management network · Management 1/1'),
    {...link('client','asa','ASA GigabitEthernet1/2 · inside'),connected:state=>state.insideLead==='asa'},
    {...link('asa','outside','ASA GigabitEthernet1/1 · outside'),connected:state=>state.outsideLead==='asa'},
    {...link('client','ftd','Threat Defense Ethernet1/2 · inside'),connected:state=>state.insideLead==='ftd'},
    {...link('ftd','outside','Threat Defense Ethernet1/1 · outside'),connected:state=>state.outsideLead==='ftd'},
    link('client','siem','Inside network · scoped collector destination'),
  ],
  controls:[
    {...control('migration','tool','Migration Tool workflow','saved',option('saved','Saved ASA source configuration'),
      option('parsed','Upload and parse saved ASA configuration'),option('validated','Review and validate mapped policy'),
      option('pushed','Push validated migration to Management Center')),
    blockReason(state,value) {
      if (migrationSteps[state.migration]!==value) return 'Complete the migration stages in order.';
      if (!asaPaired(state)) return 'Keep both production leads on the source ASA while staging the target.';
      if (value==='validated' && state.mapping!=='matched') return 'Map the ASA interfaces to their matching inside and outside ports and zones before validation.';
      return '';
    }},
    {...control('mapping','tool','ASA → Threat Defense interface and zone mapping','unmapped',
      option('unmapped','Unmapped'),option('matched','Match outside 1/1 and inside 1/2'),option('reversed','Swap inside and outside target ports')),
    blockReason:state=>state.migration==='parsed' ? '' : 'Set interface and zone mapping after parsing and before validation.'},
    {...control('logging','fmc','Draft Threat Defense syslog destination','missing',...loggingProfiles),
    blockReason:state=>state.migration==='pushed' && !state.deployed ? '' : 'Review the migration push before editing the target Platform Settings.'},
    {...control('deployed','fmc','Deploy to isolated Threat Defense',false,
      option(false,'Awaiting reviewed deployment'),option(true,'Deploy imported policy and completed Platform Settings')),
    blockReason(state,value) {
      if (!value) return 'This control deploys the reviewed configuration. Rehearse rollback by moving the production leads.';
      if (state.migration!=='pushed') return 'Push the validated configuration from the Migration Tool first.';
      if (state.logging!=='inside') return 'Complete the approved inside UDP/514 syslog destination first.';
      return asaPaired(state) ? '' : 'Keep the replacement data ports isolated and both production leads on the ASA during deployment.';
    }},
    {...patchCable('insideLead','patch','Inside lead','asa','copper',
      option('asa','ASA GigabitEthernet1/2 · inside'),option('ftd','3130 Ethernet1/2 · inside')),
    blockReason:(state,value)=>cableDestination(state,value,'outsideLead')},
    {...patchCable('outsideLead','patch','Outside lead','asa','copper',
      option('asa','ASA GigabitEthernet1/1 · outside'),option('ftd','3130 Ethernet1/1 · outside')),
    blockReason:(state,value)=>cableDestination(state,value,'insideLead')},
  ],
  diagnostics:[
    diagnostic('source','asa','Inspect the saved ASA policy, interfaces and logging destination',()=>[
      'ASA-EDGE · 5508-X · ASA 9.16 · standalone routed mode',
      'GigabitEthernet1/1 outside '+patIp+'/24 · upstream gateway 203.0.113.1',
      'GigabitEthernet1/2 inside 10.22.10.1/24 · client subnet 10.22.10.0/24',
      'INSIDE-IN · allow TCP/443 to '+outsideApp+' · deny log TCP/22 to the same destination',
      'Inside subnet uses outside interface PAT. Device syslog: logging host inside '+collectorIp,
    ].join('\n')),
    diagnostic('compatibility','tool','Preview source and target migration compatibility',()=>
      'Supported pair · standalone routed ASA 5508-X running ASA 9.16 → standalone Secure Firewall 3130 running Threat Defense 7.4. Two copper data interfaces available. Target registered to Management Center 7.4 via the separate management interface.'),
    diagnostic('pre-report','tool','Read the Pre-Migration Report and review skipped settings',state=>{
      if (state.migration==='saved') return 'Upload and parse the saved ASA configuration to produce the Pre-Migration Report.';
      return 'Parsed two data interfaces, inside-to-outside access rules, one interface PAT rule and an outside default route. Manual completion: the ASA syslog host destination was skipped. Preserve the collector '+collectorIp+' via inside with UDP/514.';
    }),
    diagnostic('post-report','tool','Read the Post-Migration Report for pushed policy and remaining work',state=>{
      if (state.migration!=='pushed') return 'The post-migration report is available after the validated push to Management Center.';
      return 'Pushed to Management Center · zones and IPv4 routes mapped, HTTPS allow and SSH block migrated, interface PAT preserved. The deny rule logs at connection beginning. Device syslog destination needs manual completion.';
    }),
    diagnostic('fmc-policy','fmc','Inspect mapped rules, logging settings and deployment',state=>{
      if (state.migration!=='pushed') return 'The target is registered. Imported policy is not available until the Migration Tool push completes.';
      const draft = loggingProfiles.find(profile=>profile.value===state.logging).label;
      return [
        'Target FTD-EDGE · outside Ethernet1/1 · inside Ethernet1/2',
        'Inside → outside · allow TCP/443 to '+outsideApp+' · block TCP/22 with log at beginning',
        'PAT on Ethernet1/1 to '+patIp+' · default route via 203.0.113.1',
        'Devices > Platform Settings > Syslog · '+draft,
        state.deployed ? 'Deployment succeeded. The deny rule uses the deployed Platform Settings syslog destination.' : 'Reviewed changes pending deployment.',
      ].join('\n');
    }),
    diagnostic('patch-trace','patch','Trace both labelled production leads',patchTrace),
    diagnostic('allow-test','client','Send a fresh HTTPS request and verify the translated source',checkApplication),
    diagnostic('deny-test','client','Send a fresh SSH denial probe to the same test server',checkBlockedFlow),
    diagnostic('collector','siem','Look for the new connection denial at the inside collector',observedDenial),
  ],
  checks:[
    check('baseline','Confirm compatibility and record the source firewall behavior',(_state,history)=>
      ['source','compatibility','pre-report'].every(id=>history.some(event=>
        event.diagnosticId===id && asaPaired(event.state) && (id!=='pre-report' || event.state.migration!=='saved'))) &&
      testedPath(servicePeriods(history)[0],asaPaired),
    'The source/target pair is supported. The source allowed and translated HTTPS, denied SSH and sent its event to the inside collector. The pre-migration report identified the manual syslog step.',
    'With ASA still serving, inspect its saved configuration and the compatible targets, run both traffic probes and read the new collector event. Parse the saved source and open the report.'),
    check('staged','Review imported settings and deploy the completed target in isolation',(state,history)=>
      state.deployed && history.some(event=>event.diagnosticId==='post-report' && event.state.migration==='pushed' && asaPaired(event.state)) &&
      history.some(event=>event.diagnosticId==='fmc-policy' && event.state.deployed && asaPaired(event.state)),
    'The mapped access rules, routes, zones and PAT were reviewed. The inside syslog destination was added and the target was deployed with its production data ports isolated.',
    'Map and validate the import, push it, read the post-migration report, set the approved inside collector in Management Center, deploy and inspect the resulting policy before moving the cables.'),
    check('rollback','Rehearse moving both leads back and test the original ASA again',(_state,history)=>{
      const periods = servicePeriods(history);
      const rehearsal = periods.findIndex(period=>testedPath(period,ftdPaired));
      return rehearsal>=0 && periods.slice(rehearsal+1).some(period=>testedPath(period,asaPaired));
    },'After validating Threat Defense, both production leads were returned to the original ASA. Fresh HTTPS, SSH denial, and collector results confirmed the rollback.',
    'First verify HTTPS, SSH denial and the collector on Threat Defense. Remove both leads, reconnect them to the ASA and repeat the tests.'),
    check('service','Verify the final Threat Defense cutover with fresh probes and logs',(state,history)=>{
      const current = servicePeriods(history).at(-1);
      return state.deployed && ftdPaired(state) && testedPath(current,ftdPaired) && current.some(event=>event.diagnosticId==='patch-trace');
    },'Both production leads are on their mapped Threat Defense ports. A new HTTPS session uses the expected PAT address, SSH is blocked and the inside collector received the new denial.',
    'Finish with both leads on Threat Defense. Trace both links, rerun HTTPS and the SSH denial, then verify the new denial at the collector.'),
  ],
  resources:[
    {label:'Cisco Secure Firewall Migration Tool support, target requirements and migration behavior',url:'https://www.cisco.com/c/en/us/td/docs/security/firepower/migration-tool/migration-guide/ASA2FTD-with-FP-Migration-Tool/m-getting-started-with-the-secure-firewall-migration-tool.html'},
    {label:'Cisco ASA to Threat Defense reports, mappings, validation and manual syslog work',url:'https://www.cisco.com/c/en/us/td/docs/security/firepower/migration-tool/migration-guide/ASA2FTD-with-FP-Migration-Tool/m-asa-to-threat-defense-migration-workflow.html'},
    {label:'Cisco Management Center 7.4 Threat Defense Platform Settings and syslog destinations',url:'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/management-center/device-config/740/management-center-device-config-74/interfaces-settings-platform.html'},
    {label:'Cisco Management Center 7.4 connection logging and syslog selection',url:'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/management-center/admin/740/management-center-admin-74/events-connection-logging.html'},
  ],
});
