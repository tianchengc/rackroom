import { check, control, diagnostic, lab, link, node, option } from './define.js';

const migrationGuide = 'https://www.cisco.com/c/en/us/td/docs/net_mgmt/prime/infrastructure/3-9/migration/guide/bk_Cisco_Prime_Infrastructure_to_DNAC_Co-existence_guide/';
const inventoryGuide = 'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/3-1-x/user_guide/b_cisco_catalyst_center_user_guide_3_1_x/b_cisco_catalyst_center_ug_3_1_x_chapter_011.html';
const floor = 'Global / North Campus / East Building / Floor 2';
const eastSwitch = 'EAST-ASW-02';
const eastController = 'EAST-WLC-01';
const eastAp = 'EAST-AP-21';
const westSwitch = 'WEST-ASW-01';
const transferred = state=>state.job==='completed';
const refreshed = state=>state.inventory==='pilot';
const observed = (history,...ids)=>ids.every(id=>history.some(event=>event.diagnosticId===id));
const changeIndex = (history,controlId,value)=>history.findLastIndex(event=>event.controlId===controlId && event.value===value);
const priorToMigration = state=>state.job!=='draft' ? 'The transfer selection is frozen for this pilot. Reset the exercise to replay it.' : '';

function transferRestriction(state,value) {
  if (value==='completed') return state.job==='running' ? '' : 'Start the approved transfer before waiting for its result.';
  if (value!=='running' || state.job!=='draft') return 'Continue with the current pilot job.';
  if (state.tool!=='08.01') return 'The installed PDMT release does not match the target Catalyst Center release.';
  if (state.wlcCli!=='verified') return 'The positioned AP depends on the source WLC having working CLI credentials. Review the source inventory.';
  if (state.scope!=='floor') return 'Select only the East floor and its site map, disable automatic synchronization, and leave template imports unchecked.';
  return '';
}

export const primeInfrastructurePdmtLab = lab({
  id:'prime-infrastructure-pdmt-pilot',area:'Brownfield campus operations',level:'Professional',kind:'Change',minutes:14,
  title:'Migrate one Prime Infrastructure floor to Catalyst Center',
  summary:'Prepare a compatible PDMT run, transfer one floor’s site and managed inventory, then prove the target can collect live data.',
  ticket:'Migrate East Building Floor 2 from Prime Infrastructure to the existing Catalyst Center cluster. One East controller is already in target inventory, and the pilot AP’s location matters to the wireless team. Confirm readiness, transfer only the approved floor, and verify its map and both live device records without disrupting the West Building reference site.',
  constraints:[
    'The source is Prime Infrastructure 3.10.6 with Security Update 03 and its system patch installed. The target is Catalyst Center 3.1.6. Both administrators and the management path between the platforms are already authorized for the lab.',
    'Transfer the existing Prime floor group, its associated floor map, and its device records. The target East Building already exists. Leave automatic synchronization, new-data inclusion, CLI templates, ISE, and CMX outside this one-time transfer.',
    'Keep Prime monitoring and campus forwarding in service. The pilot controller has approved coexistence capacity. Catalyst Center already has the approved device collection policy. After the transfer checks, resync the two pilot devices only.',
  ],
  nodes:[
    node('prime','PRIME INFRASTRUCTURE','Prime source inventory and the PDMT wizard','pi-ucsm5-apl-k9'),
    node('center','CATALYST CENTER','Existing Catalyst Center cluster and target inventory','catalyst-center'),
    node('east-switch',eastSwitch,'Catalyst 9300 switch assigned to the pilot floor','c9300-48p'),
    node('east-controller',eastController,'Existing Catalyst Center controller record and owner of the positioned AP','c9800-l-c-k9'),
    node('east-ap',eastAp,'Positioned 9164I access point and wireless service check','cw9164i'),
    node('west',westSwitch,'West Building reference switch and application check','c9300-48p'),
  ],
  links:[
    link('prime','center','Management network · scoped PDMT job'),
    link('prime','east-controller','Prime controller collection'),
    link('center','east-controller','Catalyst Center controller inventory and collection'),
    link('center','east-switch','Catalyst Center switch inventory and collection'),
    link('east-ap','east-switch','Live switchport and AP management network'),
    link('east-ap','east-controller','AP association and floor-map inventory'),
    link('center','west','Existing West inventory and monitoring'),
  ],
  controls:[
    {...control('tool','prime','Installed Prime Data Migration Tool update','08',
      option('08','Keep Update 08'),option('08.01','Apply approved Update 08.01')),
     blockReason:priorToMigration},
    {...control('wlcCli','prime','Source management for '+eastController,'snmp-only',
      option('snmp-only','Keep only the existing SNMPv3 profile'),
      option('verified','Verify the approved Prime CLI credential on the controller')),
     blockReason:priorToMigration},
    {...control('scope','prime','PDMT location and Sync Settings selection','none',
      option('none','No location selected'),
      option('floor','East Floor 2 only · maps and inventory · manual transfer'),
      option('campus','Every location in North Campus'),
      option('dynamic','East Floor 2 with automatic synchronization and new data'),
      option('templates','East Floor 2 with CLI template migration')),
     blockReason:priorToMigration},
    {...control('job','prime','PDMT pilot job','draft',
      option('draft','Review the wizard Summary'),
      option('running','Start the selected migration'),
      option('completed','Wait for the migration job to complete')),
     blockReason:transferRestriction},
    {...control('inventory','center','Inventory → Resync Device','idle',
      option('idle','Keep current inventory collection'),
      option('pilot','Resync '+eastSwitch+' and '+eastController+' only'),
      option('all','Resync every device in the campus inventory')),
     blockReason(state,value) {
       if (!transferred(state)) return 'Wait for the PDMT job and reconcile the target inventory before attempting the post-migration resync.';
       if (value==='all') return 'The approved verification covers the East access switch and controller. Leave the West reference site outside the resync job.';
       if (value==='idle') return 'The scoped collection has already completed. Reset the exercise before replaying the resync.';
       return '';
     }},
  ],
  diagnostics:[
    diagnostic('versions','prime','Compare the installed releases with the approved migration matrix',state=>
      'Prime Infrastructure 3.10.6 Security Update 03 and its system patch are present. Catalyst Center 3.1.6 is reachable. Installed PDMT Update '+state.tool+'. '+
      (state.tool==='08.01' ? 'The version combination matches the compatibility matrix.' : 'For this target release, use the approved Update 08.01 package.')),
    diagnostic('source-floor','prime','Inspect the floor group, device membership, and AP map dependency',state=>
      'East Building Floor 2 is a Floor-type group with a valid civic location on its building. It contains '+eastSwitch+', '+eastController+', and one positioned unified AP, '+eastAp+'. '+
      (state.wlcCli==='verified'
        ? 'Prime’s approved CLI credentials are verified on the controller, so the positioned AP is eligible for the selected floor migration.'
        : 'The controller is visible through SNMPv3. Prime has no verified CLI credentials for it, so the AP position is not eligible for migration.')),
    diagnostic('target-inventory','center','Reconcile the target inventory and existing controller by management address',state=>{
      if (!transferred(state)) return eastController+' already exists at 10.50.20.12 in target inventory and is unassigned. '+eastSwitch+' at 10.50.20.22 has no target record. '+westSwitch+' remains assigned to West Building / Floor 1.';
      const status = refreshed(state)
        ? 'Both East devices are Reachable and Managed. Last Sync on both records is after the migration.'
        : 'The two rows are visible. A live inventory collection after the migration has not yet been verified.';
      return floor+': '+eastSwitch+' at 10.50.20.22 was added. The existing '+eastController+' record at 10.50.20.12 was assigned here once. '+status;
    }),
    diagnostic('summary','prime','Review the PDMT location, maps, devices, and Sync Settings summary',state=>{
      if (state.scope==='none') return 'No Prime location group is marked for migration.';
      if (state.scope==='campus') return 'The selection includes West Building and other locations outside the pilot. Reduce the selection to East Building Floor 2.';
      if (state.scope==='dynamic') return 'The East floor is selected along with automatic synchronization and newly added data. This expands the change beyond the one-time pilot.';
      if (state.scope==='templates') return 'The floor is selected with a CLI template import. The pilot covers only the floor map and device inventory.';
      return 'Marked for Migration: East Building Floor 2 under the existing target East Building. The summary lists the floor map, '+eastSwitch+', '+eastController+', and '+eastAp+' in the unified AP details. '+(state.wlcCli==='verified'
        ? 'The position for '+eastAp+' is eligible. '
        : 'Verify Prime CLI management on '+eastController+' to migrate the position of '+eastAp+'. ')+
        'Automatic synchronization and new-data inclusion are off. No CLI templates, ISE, or CMX are selected.';
    }),
    diagnostic('job-history','prime','Open the migration job history and inspect Groups/Maps and Devices',state=>{
      if (state.job==='draft') return 'There is no job for this pilot.';
      if (state.job==='running') return 'The East floor pilot is in progress. Wait for an outcome before using the import as evidence.';
      return 'Pilot job status: Completed. Groups/Maps lists East Building Floor 2 and its associated floor plan. Devices lists '+eastSwitch+' and '+eastController+'. The migration summary includes '+eastAp+'. There are no West Building objects or CLI template updates in the job.';
    }),
    diagnostic('target-map','center','Open the migrated floor map and compare the AP position',state=>transferred(state)
      ? floor+' contains the imported floor plan. '+eastAp+' matches the source position in the east corridor. West Building remains under its existing parent.'
      : 'The target East Building exists. The pilot floor plan and positioned AP have not been transferred.'),
    diagnostic('east-service','east-ap','Associate a fresh East pilot client and load the inventory portal',()=>
      'The client associates to '+eastAp+' on the existing staff WLAN, receives its normal VLAN and gateway, and opens the inventory portal over HTTPS.'),
    diagnostic('west-reference','west','Verify original West site assignment, current reachability, and a portal request',()=>
      westSwitch+' remains managed and reachable under West Building / Floor 1. A new workstation session on its existing access VLAN opens the reference portal.'),
  ],
  checks:[
    check('preflight','Prove release compatibility, AP map readiness, and pilot-only scope',(state,history)=>{
      if (!transferred(state)) return false;
      const before = history.slice(0,changeIndex(history,'job','running'));
      const approved = before.filter(event=>event.state?.tool==='08.01' && event.state.wlcCli==='verified' && event.state.scope==='floor');
      return observed(before,'target-inventory') && observed(approved,'versions','source-floor','summary');
    },
      'You confirmed the compatible PDMT build, working source controller CLI management, pilot-only summary, and the existing target controller row.',
      'Reconcile the existing target inventory and read the supported versions, source floor, and approved summary with the final settings before starting the job.'),
    check('transfer-result','Verify the transfer history, target floor map, and merged inventory',(state,history)=>{
      if (!transferred(state)) return false;
      const completed = changeIndex(history,'job','completed');
      const resync = changeIndex(history,'inventory','pilot');
      return observed(history.slice(completed+1,resync < 0 ? undefined : resync),'job-history','target-map','target-inventory');
    },
      'The completed job is limited to the approved floor. The map, positioned AP, added switch, and existing controller assignment match the expected target.',
      'Wait for job completion, then read its history and compare the target floor map and inventory before starting the resync.'),
    check('live-collection','Verify fresh target collection and independent East and West service',(state,history)=>{
      if (!refreshed(state)) return false;
      const after = history.slice(changeIndex(history,'inventory','pilot')+1);
      return observed(after,'target-inventory','east-service','west-reference');
    },
      'Catalyst Center collected live data from both pilot devices. New East and West application sessions succeed, and the West site assignment is unchanged.',
      'Resync just the two pilot devices. Reread their current target status and run fresh East and West checks.'),
  ],
  resources:[
    {label:'Cisco Prime Infrastructure and Catalyst Center release compatibility matrix',url:migrationGuide+'m_introduction.html'},
    {label:'Cisco PDMT Update 08.01 prerequisites, scope, and job history',
      url:migrationGuide+'m-migrate-cisco-prime-infrastructure-data-to-cisco-dna-center-using-prime-data-migration-tool-update-08-01.html'},
    {label:'Cisco Catalyst Center 3.1.x inventory and targeted device resynchronization',url:inventoryGuide},
  ],
});
