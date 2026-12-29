import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const modeGuide = 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/ucs-manager/GUI-User-Guides/Network-Mgmt/4-3/b_UCSM_Network_Mgmt_Guide_4_3/b_UCSM_Network_Mgmt_Guide_chapter_0100.html';
const sanGuide = 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/ucs-manager/GUI-User-Guides/Storage-Mgmt/4-3/b_ucsm_gui_storage_management_guide_4_3.pdf';
const portReady = state=>state.portMode==='first-four' && state.sanLead==='fc1';
const pathReady = state=>portReady(state) && state.uplink==='vsan22';
const admitted = state=>pathReady(state) && state.hostPath==='both';

export const ucs6454UnifiedSanLab = lab({
  id:'ucs6454-unified-san-uplink',area:'UCS blade and fabric operations',level:'Professional',kind:'Change',minutes:13,
  title:'Commission a Fibre Channel uplink on a UCS 6454',
  summary:'Preserve storage service through Fabric A, convert one contiguous port group on FI-B, and verify separate SAN logins and paths.',
  ticket:'A replacement 6454 Fabric Interconnect is in service on Fabric B for Ethernet, but it cannot yet present the planned native Fibre Channel path. Commission FC uplink 1/1 in SAN Fabric B while keeping the server’s existing storage and Ethernet services available.',
  constraints:[
    'This domain uses UCS Manager 4.3. FI-B unified ports 1–4 are reserved and empty. Ports 5–8 carry existing Ethernet connections. The approved change converts only ports 1–4 to Fibre Channel. Saving the change reloads FI-B in this replay.',
    'Before the reload, drain Fabric B for the staged workload and verify I/O through Fabric A. Keep Fabric A untouched. Use the existing vHBAs and the preprovisioned MDS-B port in VSAN 22. Fabric A remains on VSAN 12.',
  ],
  nodes:[
    node('host','BLADE STORAGE CLIENT','Uses separate vHBAs and multipath storage'),
    node('manager','UCS MANAGER','FI-B fixed unified port mode and maintenance action','series-servers-unified-computing-ucs-manager'),
    node('fia','FI-A','Existing native Fibre Channel path','ucs-fi-6454'),
    node('fib','FI-B','Replacement 6454 with flexible port group and LC patch lead','ucs-fi-6454'),
    node('mdsb','MDS-B','Preprovisioned native Fibre Channel switch port on VSAN 22','mds9300'),
    node('store','STORAGE TARGET','Verifies the existing LUN through both fabrics'),
    node('other','ETHERNET REFERENCE','Checks established service through FI-B Ethernet port 5'),
  ],
  links:[
    link('host','fia','Server vHBA A over the existing chassis fabric'),
    link('fia','store','Storage path A · VSAN 12'),
    link('host','fib','Server vHBA B over the same-side chassis fabric',upIf(admitted)),
    link('manager','fib','UCS Manager control and port-mode commit'),
    {...link('fib','mdsb','FC1/1 optical uplink to MDS-B',upIf(pathReady)),connected:state=>state.sanLead==='fc1'},
    link('mdsb','store','Storage path B · VSAN 22'),
    link('fib','other','Existing Ethernet connection on port 5'),
  ],
  controls:[
    {...control('hostPath','host','Storage workload path admission','both',option('both','Admit both healthy paths'),option('a-only','Drain Fabric B for maintenance')),
    blockReason:(state,value)=>value==='both' && !pathReady(state)
      ? 'Restore FI-B FC link and the expected VSAN login before readmitting Fabric B.' : undefined},
    {...control('portMode','manager','FI-B fixed unified-port mode','ethernet',
      option('ethernet','All reserved ports use Ethernet mode'),option('first-four','Commit Fibre Channel on ports 1–4 and reload FI-B'),
      option('first-eight','Commit Fibre Channel on ports 1–8 and reload FI-B')),
    blockReason(state,value) {
      if (value==='first-eight') return 'Ports 5–8 are existing Ethernet connections. The approved scope is ports 1–4.';
      if (state.hostPath!=='a-only') return 'Drain Fabric B from the workload and verify storage path A before committing the port-mode reload.';
      if (value==='ethernet' && (state.uplink!=='unassigned' || state.sanLead==='fc1')) return 'Remove the FC uplink assignment and detach its lead before returning the group to Ethernet mode.';
    }},
    {...control('uplink','fib','FC uplink 1/1 assignment','unassigned',
      option('unassigned','No FC uplink association'),option('vsan12','Native FC uplink · VSAN 12'),option('vsan22','Native FC uplink · VSAN 22')),
    blockReason(state) {
      if (state.portMode!=='first-four') return 'Commit native Fibre Channel mode for the assigned port group first.';
      if (admitted(state)) return 'Drain the commissioned storage path before changing its FC uplink association.';
    }},
    patchCable('sanLead','fib','SAN-B duplex LC lead','parked','fiber',
      option('parked','P01 · Maintenance park'),option('fc1','FI-B port 1 · Native FC uplink')),
  ],
  diagnostics:[
    diagnostic('port-plan','manager','Read the FI-B port groups and maintenance plan',state=>
      'UCS Manager 4.3 presents ports 1–16 as unified. The change reserves 1–4 for FC and leaves Ethernet on 5–8 and the other Ethernet ports. '+
      (state.portMode==='first-four' ? 'FI-B completed its simulated reload. Ports 1–4 are now Fibre Channel.' : 'Ports 1–4 are still in Ethernet mode.')),
    diagnostic('a-sample','host','Check active storage paths and read a fresh block through Fabric A',state=>
      'The LUN READ succeeds through Fabric A on VSAN 12. '+(state.hostPath==='a-only' ? 'The workload has explicitly drained Fabric B.' : 'The workload will use admitted storage paths that are healthy.')),
    diagnostic('fc-login','mdsb','Inspect the physical link and expected Fabric B initiator',state=>{
      if (!portReady(state)) return 'MDS-B sees no usable native FC link. Check FI-B port mode and the local end of the tagged SAN lead.';
      if (!pathReady(state)) return 'The native FC link is up. The expected boot vHBA does not log into VSAN 22 because FI-B has the wrong uplink association or no association.';
      return 'MDS-B shows FC link up and the expected vHBA-B initiator in the VSAN 22 login table. This login is separate from vHBA-A on VSAN 12.';
    }),
    diagnostic('path-sample','store','Run a fresh path-specific I/O sample through both fabrics',state=>admitted(state) ?
      'The same LUN is visible through both fabrics. Fresh path-specific READ requests succeed through A and separately through B.' :
      'Fabric A serves the existing LUN. Fabric B is still drained or fails the link and VSAN acceptance requirements.'),
    diagnostic('ethernet','other','Check the retained FI-B Ethernet connection after the reload',()=>
      'The existing Ethernet interface on FI-B port 5 carries a fresh reference request on its original network.'),
  ],
  checks:[
    check('maintenance','Confirm the authorized port boundary and storage safety before the reload',(_state,history)=>{
      const commit = history.findLastIndex(event=>event.controlId==='portMode' && event.value==='first-four');
      const before = history.slice(0,commit);
      const drain = before.findLastIndex(event=>event.controlId==='hostPath' && event.value==='a-only');
      return commit>=0 && drain>=0 && before.some(event=>event.diagnosticId==='port-plan' && event.state.portMode==='ethernet') &&
        before.slice(drain+1).some(event=>event.diagnosticId==='a-sample' && event.state.hostPath==='a-only');
    },'The operator reviewed the port allocation and proved storage path A after draining B and before the FI-B mode reload.',
      'Review the port plan, drain B, and run the Fabric A storage test before committing ports 1–4.'),
    check('native-fc','Verify port 1 is up in native FC with the expected VSAN 22 login',(state,history)=>
      admitted(state) && fresh(history,'port-plan','fc-login'),
      'FI-B reports the scoped FC group and MDS-B sees the intended independent initiator on VSAN 22.',
      'Check the post-reload port allocation, FC patch and association, and refresh login after the final path change.'),
    check('services','Verify both storage paths and the retained Ethernet connection',(state,history)=>
      admitted(state) && fresh(history,'path-sample','ethernet'),
      'Both storage paths complete independent I/O probes and FI-B port 5 still serves the Ethernet reference.',
      'Readmit Fabric B, then run fresh storage and Ethernet probes.'),
  ],
  resources:[{label:'Cisco UCS Manager 4.3 unified port modes on the UCS 6454',url:modeGuide},
    {label:'Cisco UCS Manager 4.3 SAN uplink roles and VSANs',url:sanGuide}],
});

function fresh(history,...ids) {
  const after = history.slice(history.findLastIndex(event=>event.controlId)+1);
  return ids.every(id=>after.some(event=>event.diagnosticId===id));
}
