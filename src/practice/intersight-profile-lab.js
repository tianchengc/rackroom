import { check, control, diagnostic, lab, link, node, option } from './define.js';

const baseline = 'baseline';
const pilotChange = 'pilot-ab';
const sharedChange = 'shared';
const pilotAChange = 'pilot-a';
const runningOnPilot = 'pilot';
const evacuatedToPeer = 'peer';

function deployment(history) {
  let draft = baseline;
  let workloadHost = runningOnPilot;
  let reviewed = false;
  let evacuationVerified = false;
  let staged;
  let activated;
  let activity = 'The pilot profile is assigned and deployed with its baseline policies.';

  for (const [index, event] of history.entries()) {
    if (event.controlId === 'policies') {
      draft = event.value;
      reviewed = false;
    }
    if (event.controlId === 'workload') {
      workloadHost = event.value;
      evacuationVerified = false;
    }
    if (event.diagnosticId === 'impact') reviewed = true;
    if (event.diagnosticId === 'workload-health' && workloadHost === evacuatedToPeer) {
      evacuationVerified = true;
    }
    if (event.diagnosticId === 'profile' && staged) staged.observed = true;

    if (event.controlId === 'request' && event.value === 'deploy') {
      if (draft === baseline || draft === activated?.revision) {
        activity = 'Deploy held. There is no new pilot revision to stage.';
      } else if (!reviewed) {
        activity = 'Deploy held by the change ticket. Review the current policy associations and pending actions.';
      } else if (draft === sharedChange) {
        activity = 'Deploy held by the change ticket. The shared policy edit also affects the peer profile.';
      } else {
        staged = { revision: draft, observed: false };
        activity = 'Deploy completed. The staged configuration awaits activation during the maintenance window.';
      }
    }

    if (event.controlId === 'request' && event.value === 'activate') {
      if (!staged || staged.revision !== draft || !reviewed) {
        activity = 'Activate held by the change ticket. Review and deploy the selected pilot revision first.';
      } else if (!staged.observed) {
        activity = 'Activate held by the change ticket. Inspect the assigned profile and record the pending activation first.';
      } else if (!evacuationVerified) {
        activity = 'Activate held by the change ticket. Move the workload to the peer and verify its service before rebooting the pilot.';
      } else {
        activated = { ...staged, index };
        staged = undefined;
        activity = 'Activate completed after the pilot reboot. The peer served the workload during activation.';
      }
    }
  }

  return { reviewed, staged, activated, activity };
}

function probeVlan(revision, fabric) {
  return revision === pilotChange || (revision === pilotAChange && fabric === 'A');
}

function appliedVlanStatus(fabric) {
  return (_state, history) => probeVlan(deployment(history).activated?.revision, fabric) ? 'up' : 'down';
}

function pilotCanaryObserved(_state, history) {
  const { activated } = deployment(history);
  return activated?.revision === pilotChange &&
    history.slice(activated.index + 1).some(event => event.diagnosticId === 'canary');
}

export const intersightProfileLab = lab({
  id: 'intersight-server-profile-pilot',
  area: 'Compute and fabric operations',
  level: 'Professional',
  kind: 'Change',
  minutes: 14,
  title: 'Stage and activate an Intersight server profile on a UCS pilot',
  summary: 'Trace a template’s policy associations, stage a pilot-only revision, and prove both deployed vNIC paths after a guarded reboot.',
  ticket: 'A UCS X410c pilot needs the approved BIOS revision and tagged VLAN 220 for a new canary workload. Stage the change through its Intersight Managed Mode server profile, verify the existing workload is healthy on a peer before activating, and prove that each pilot vNIC carries VLAN 220 before returning the existing workload.',
  constraints: [
    'The pilot and peer have separate server profiles derived from different templates. Both templates still reference the same baseline policies. Use pilot-only copies of the LAN Connectivity, Ethernet Network Group, and BIOS policies to keep the peer on its baseline.',
    'Both UCS domain fabrics and upstream switches already allow VLAN 220. Keep existing tagged VLAN 110, the vNIC placements, and the upstream configuration. VLAN 220 is tagged on both data vNICs.',
    'VLAN 220 is additive. The bundled BIOS revision requires a reboot to activate on this pilot, so deploy without rebooting immediately and activate after confirming the existing workload runs on the peer.',
    'The lab’s activation gate represents this change ticket’s approval. The canary sends an independent request through each vNIC while both fabrics remain online.',
  ],
  nodes: [
    node('controller', 'INTERSIGHT', 'Server profiles, derived templates, and deployment activity', 'intersight'),
    node('pilot', 'UCS-PILOT', 'X410c M8 in the X9508 chassis · target for the approved change', 'ucsx-410c-m8'),
    node('peer', 'UCS-PEER', 'Unchanged X410c M8 · workload evacuation capacity', 'ucsx-410c-m8'),
    node('fia', 'FI-A', 'Fabric A · pilot data-a placement', 'ucs-fi'),
    node('fib', 'FI-B', 'Fabric B · pilot data-b placement', 'ucs-fi'),
    node('service', 'APPLICATION', 'Production health check and independent VLAN 220 canary'),
  ],
  links: [
    link('controller', 'pilot', 'Pilot template and assigned profile'),
    link('controller', 'peer', 'Fleet template and assigned profile'),
    link('pilot', 'fia', 'Applied VLAN 220 path through data-a', appliedVlanStatus('A')),
    link('pilot', 'fib', 'Applied VLAN 220 path through data-b', appliedVlanStatus('B')),
    link('fia', 'service', 'Upstream tagged VLAN 220'),
    link('fib', 'service', 'Upstream tagged VLAN 220'),
    link('peer', 'service', 'Existing workload network on VLAN 110'),
  ],
  controls: [
    control('policies', 'controller', 'Desired server template policy revision', baseline,
      option(baseline, 'Keep the shared baseline policies'),
      option(sharedChange, 'Edit the shared policies used by the pilot and fleet templates'),
      option(pilotAChange, 'Use pilot-only policy copies · add VLAN 220 on data-a'),
      option(pilotChange, 'Use pilot-only policy copies · add VLAN 220 on data-a and data-b')),
    control('request', 'controller', 'Pilot profile maintenance action', 'idle',
      option('idle', 'Prepare change'),
      option('deploy', 'Deploy without rebooting immediately'),
      option('activate', 'Activate staged changes in the maintenance window')),
    control('workload', 'pilot', 'Existing workload host', runningOnPilot,
      option(runningOnPilot, 'Run workload on UCS-PILOT'),
      option(evacuatedToPeer, 'Evacuate workload to UCS-PEER')),
  ],
  diagnostics: [
    diagnostic('impact', 'controller', 'Estimate the profile change impact and review vNIC placement', state => {
      if (state.policies === baseline) {
        return 'UCS-PILOT is derived from PILOT-X410C. UCS-PEER is derived from FLEET-X410C. Both templates reference the baseline policies. data-a on Fabric A and data-b on Fabric B allow tagged VLAN 110. No change is selected.';
      }
      const affected = state.policies === sharedChange ? 'UCS-PILOT and UCS-PEER' : 'UCS-PILOT only';
      const fabricB = probeVlan(state.policies, 'B') || state.policies === sharedChange ? '110 and 220' : '110';
      return `Policy associations affected by this draft: ${affected}. Desired data-a on Fabric A allows 110 and 220. data-b on Fabric B allows ${fabricB}. The bundled BIOS revision requires a reboot at activation.`;
    }),
    diagnostic('profile', 'controller', 'Inspect the assigned profile and pending actions', (state, history) => {
      const { staged, activated, activity } = deployment(history);
      const revision = activated?.revision;
      const fabricA = probeVlan(revision, 'A') ? '110 and 220' : '110';
      const fabricB = probeVlan(revision, 'B') ? '110 and 220' : '110';
      const pending = staged
        ? 'Profile status is Inconsistent because the staged revision is pending activation.'
        : state.policies !== (revision ?? baseline)
          ? 'The desired configuration differs from what is running and still needs deployment.'
          : 'No activation is pending.';
      return `${activity} ${pending} Runtime on UCS-PILOT: BIOS ${revision ? 'rev B' : 'rev A'}, data-a/Fabric A allowed VLANs ${fabricA}, data-b/Fabric B allowed VLANs ${fabricB}.`;
    }),
    diagnostic('workload-health', 'service', 'Run the existing workload health check', (state, history) => {
      const { activated } = deployment(history);
      const host = state.workload === evacuatedToPeer ? 'UCS-PEER' : 'UCS-PILOT';
      const maintenance = activated ? ' The availability probe recorded successful peer responses during the pilot reboot.' : '';
      return `Existing application: HTTP 200 from ${host} over VLAN 110. UCS-PEER retains its fleet BIOS revision and its baseline VLAN policy.${maintenance}`;
    }),
    diagnostic('canary', 'service', 'Run the VLAN 220 application probe on each pilot vNIC', (_state, history) => {
      const { activated } = deployment(history);
      const result = fabric => probeVlan(activated?.revision, fabric) ? 'HTTP 200' : 'no tagged VLAN 220 path';
      return `UCS-PILOT application probe: data-a/Fabric A ${result('A')}. data-b/Fabric B ${result('B')}.`;
    }),
  ],
  checks: [
    check('pilot-scope', 'Verify the reviewed policy change targeted only the pilot', (state, history) => {
      const { reviewed, staged, activated } = deployment(history);
      return state.policies === pilotChange && reviewed && (staged ?? activated)?.revision === pilotChange;
    }, 'The approved revision uses separate policies and VLAN 220 is present in both desired vNIC configurations.',
    'Use the pilot-only policy copies for both vNICs, review which profiles the policies affect, and deploy the pilot profile.'),
    check('pending-activation', 'Verify the profile was staged and the pending state was inspected', (_state, history) => {
      const { staged, activated } = deployment(history);
      const revision = staged ?? activated;
      return revision?.revision === pilotChange && revision.observed;
    }, 'The saved observation distinguished the staged configuration from the configuration running on the node.',
    'Deploy without immediate reboot and inspect the assigned profile while activation is pending.'),
    check('pilot-paths', 'Verify both deployed paths can reach the VLAN 220 application', pilotCanaryObserved,
      'The canary reached the application independently through data-a and data-b after activation.',
      'Activate the approved pilot revision with the workload healthy on the peer, then run the canary through both vNICs.'),
    check('workload-return', 'Verify the existing workload is healthy after returning it to the pilot', (state, history) => {
      if (state.workload !== runningOnPilot || !pilotCanaryObserved(state, history)) return false;
      const lastMove = history.findLastIndex(event => event.controlId === 'workload');
      const lastCanary = history.findLastIndex(event => event.diagnosticId === 'canary' && event.state.workload === evacuatedToPeer);
      return lastCanary > (deployment(history).activated?.index ?? -1) && lastMove > lastCanary &&
        history.slice(lastMove + 1).some(event => event.diagnosticId === 'workload-health');
    }, 'The peer served VLAN 110 during activation. After both pilot canaries passed, the original workload returned to the pilot and answered its health check.',
    'Keep the existing workload on the peer until both canary requests pass. Then return it to the pilot and rerun its health check.'),
  ],
  resources: [
    { label: 'Cisco Intersight Managed Mode server profiles and Deploy and Activate actions',
      url: 'https://www.cisco.com/c/en/us/td/docs/unified_computing/Intersight/b_Intersight_Managed_Mode_Configuration_Guide/m_server_profiles.html' },
    { label: 'Cisco UCS Intersight Managed Mode VLAN changes and vNIC policies',
      url: 'https://www.cisco.com/c/en/us/support/docs/servers-unified-computing/unified-computing-system/223090-add-and-remove-vlans-for-ucs-in.html' },
  ],
});
