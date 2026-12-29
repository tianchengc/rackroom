import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const profileGuide = 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/ucs-manager/GUI-User-Guides/Server-Mgmt/4-3/b_cisco_ucs_manager_server_mgmt_guide_4_3/m_service_profile_configuraiton.html';
const bootGuide = 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/ucs-manager/GUI-User-Guides/Server-Mgmt/4-3/b_cisco_ucs_manager_server_mgmt_guide_4_3/m_server_boot_configuration.html';
const replacement = state=>state.assignment==='replacement';
const primary = state=>state.assignment==='original' && state.originalPower==='serving';
const originalReleased = state=>state.originalPower==='shutdown' && state.assignment==='unassigned';

export const ucsmSanProfileMoveLab = lab({
  id:'ucsm-san-profile-move',area:'UCS blade and fabric operations',level:'Professional',kind:'Change',minutes:12,
  title:'Move a UCS Manager service profile and verify the same SAN boot image',
  summary:'Quiesce one blade, move its existing logical server profile to a compatible blade, and verify the boot LUN and initiator identities.',
  ticket:'The B200 blade in chassis 1 slot 2 has a recurring hardware fault. Move its PAYROLL-01 service profile to the qualified standby in chassis 1 slot 5. The operating system boots from a Fibre Channel LUN. Verify that the replacement boots that same volume with the existing logical identities before returning the application to service.',
  constraints:[
    'Both candidate B200 M6 blades in this rehearsal already run the approved firmware. Slot 5 has the required adapter and is unassigned. Slot 7 is a lab blade reserved for another service.',
    'Quiesce the application and shut down slot 2, then release the existing service profile. Preserve its vNIC and vHBA identities, boot policy, and SAN zoning when moving the profile.',
  ],
  nodes:[
    node('manager','UCS MANAGER','Logical service-profile assignment and association status','series-servers-unified-computing-ucs-manager'),
    node('original','CHASSIS 1 · SLOT 2','Faulted original Cisco UCS B200 M6 running PAYROLL-01','ucsb-b200-m6'),
    node('standby','CHASSIS 1 · SLOT 5','Approved replacement B200 M6 with compatible VIC','ucsb-b200-m6'),
    node('san','DUAL-FABRIC SAN','Existing target and boot volume through Fabrics A and B','mds9300'),
    node('app','PAYROLL SERVICE','Checks instance state and a fresh read-only payroll request'),
    node('neighbor','REFERENCE BLADE','Independent service on the same UCS domain'),
  ],
  links:[
    {...link('manager','original','Original service-profile association'),connected:state=>state.assignment==='original'},
    {...link('manager','standby','Service profile reassociated to the replacement'),connected:replacement},
    link('original','san','Original vHBA boot connectivity',upIf(primary)),
    link('standby','san','Replacement vHBA boot connectivity',upIf(replacement)),
    link('original','app','Original application path',upIf(primary)),
    link('standby','app','Replacement application path',upIf(replacement)),
    link('neighbor','san','Independent existing reference blade path'),
  ],
  controls:[
    {...control('originalPower','original','Original blade workload and power','serving',
      option('serving','Serving requests'),option('shutdown','Quiesce payroll and shut down slot 2')),
    blockReason:(state,value)=>value==='serving' && state.assignment!=='original'
      ? 'Reassociate PAYROLL-01 with slot 2 before starting it there.' : undefined},
    {...control('assignment','manager','PAYROLL-01 service profile assignment','original',
      option('original','Chassis 1, slot 2'),option('unassigned','Disassociate the service profile'),
      option('replacement','Associate with chassis 1, slot 5'),option('reserved','Associate with chassis 1, slot 7')),
    blockReason(state,value) {
      if (value==='reserved') return 'Slot 7 is reserved for another service. Use the approved qualified blade.';
      if (value==='unassigned' && primary(state)) return 'Quiesce the application and shut down slot 2 before disassociating this profile.';
      if (value==='replacement' && !originalReleased(state)) return 'Complete the original blade shutdown and confirm PAYROLL-01 is unassigned before moving it.';
      if (state.assignment==='replacement') return 'The replacement is in service. This ticket does not authorize another service-profile move.';
    }},
  ],
  diagnostics:[
    diagnostic('inventory','manager','Compare the chassis slots, VICs, and available targets',()=>
      'Slots 2 and 5 have the same supported B200 M6 and VIC configuration. Slot 5 is the approved target and starts unassigned. Slot 7 is reserved.'),
    diagnostic('profile','manager','Read the association FSM and the logical identities',state=>{
      const placement = {original:'associated with slot 2',unassigned:'unassociated. No blade is presenting its logical interfaces',replacement:'associated with slot 5. The association FSM completed'};
      return 'PAYROLL-01 is '+placement[state.assignment]+'. The profile retains the pay-eth vNIC, pay-a/pay-b vHBAs, their assigned identities, and the SAN boot policy.';
    }),
    diagnostic('original-state','original','Confirm the old blade has stopped presenting the service',state=>primary(state) ?
      'Slot 2 still serves PAYROLL-01 and presents its vHBA initiators to the SAN.' :
      'Slot 2 is powered off after its graceful application shutdown and presents no PAYROLL-01 initiators.'),
    diagnostic('boot-lun','san','Check the initiator logins, target, and boot volume',state=>replacement(state) ?
      'The original pay-a and pay-b WWPNs appear on their expected separate fabrics. The array presents the same boot volume PAYROLL-BOOT as LUN 0. The replacement console reports boot from that SAN volume.' :
      primary(state) ? 'The original blade uses pay-a and pay-b to access PAYROLL-BOOT as LUN 0.' :
        'PAYROLL-01 has no active initiator logins during the handoff. The existing boot LUN mapping is preserved.'),
    diagnostic('application','app','Run a new read-only payroll query and identify its server',state=>replacement(state) ?
      'The new query succeeds. PAYROLL-01 reports chassis 1 slot 5 and the expected data volume.' :
      primary(state) ? 'The original instance answers from chassis 1 slot 2.' : 'The application is unavailable during the planned handoff.'),
    diagnostic('reference','neighbor','Verify the separate blade application and its SAN paths',()=>
      'The reference blade returns a fresh application result and retains both of its storage paths.'),
  ],
  checks:[
    check('readiness','Identify the original boot policy and compatible replacement',(_state,history)=>
      ['inventory','profile','boot-lun'].every(id=>history.some(event=>event.diagnosticId===id && primary(event.state))),
      'The original profile and LUN 0 boot path were recorded while the original blade was active, and the compatible replacement was identified.',
      'Before shutting down slot 2, record its association, boot path, and compatible replacement.'),
    check('handoff','Verify that the original identity was released before reassociation',(state,history)=>
      replacement(state) && observedRelease(history) &&
        fresh(history,'original-state','profile'),
      'The service profile was observed unassigned after shutdown. The replacement is associated and the original remains powered off.',
      'Read the unassigned profile before associating it with slot 5. Refresh association and original power state after the move.'),
    check('boot-and-service','Verify the same SAN boot image and both services',(state,history)=>
      replacement(state) && fresh(history,'boot-lun','application','reference'),
      'Slot 5 boots the same LUN with the existing initiator identities. Fresh payroll and reference requests pass.',
      'After association, verify the SAN logins and LUN, run a new payroll query, and repeat the control check.'),
  ],
  resources:[{label:'Cisco UCS Manager 4.3 service profile association and disassociation',url:profileGuide},
    {label:'Cisco UCS Manager SAN boot policy and boot-order verification',url:bootGuide}],
});

function observedRelease(history) {
  const release = history.findLastIndex(event=>event.controlId==='assignment' && event.value==='unassigned');
  const moved = history.findLastIndex(event=>event.controlId==='assignment' && event.value==='replacement');
  return release>=0 && moved>release && history.slice(release+1,moved).some(event=>
    event.diagnosticId==='profile' && originalReleased(event.state));
}

function fresh(history,...ids) {
  const after = history.slice(history.findLastIndex(event=>event.controlId)+1);
  return ids.every(id=>after.some(event=>event.diagnosticId===id));
}
