import { check, control, diagnostic, lab, link, node, option } from './define.js';

const groupGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/configuration/config-groups/configuration-group-guide/using-config-groups.html';
const serviceProfile = 'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/configuration/config-groups/configuration-group-guide/m-service-profile-config-group.html';
const quickStart = 'https://www.cisco.com/c/en/us/support/docs/routers/sd-wan/222297-quick-start-guide-simplified-configura.html';
const monitoring = 'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/configuration/Monitor-And-Maintain/monitor-maintain-book/m-network.html';

const group = 'Retail Branch Edge';
const port = 'GigabitEthernet0/0/1';
const variable = 'inventory_lan_description';
const descriptions = {
  original: 'Store 42 access switch',
  pilot: 'Store 42 inventory pilot handoff',
  reference: 'Store 43 access switch',
};
const devices = {
  none: [],
  pilot: ['BR-PILOT'],
  reference: ['BR-REFERENCE'],
  both: ['BR-PILOT', 'BR-REFERENCE'],
};
const baseline = ['group-detail', 'pilot-running', 'reference-running'];
const serviceEvidence = ['deploy-result', 'pilot-running', 'pilot-overlay', 'pilot-service', 'reference-service'];

function includesAll(observed, required) {
  return required.every(id => observed.has(id));
}

function deployment(history) {
  let selected = 'none';
  let saved = 'original';
  let applied = 'original';
  let previewed = false;
  let baselineRead = false;
  let restored = false;
  let jobNumber = 0;
  let task = 'No deployment has been submitted in this run.';
  let successfulTask = '';
  const observed = new Set();

  for (const event of history) {
    if (event.diagnosticId) {
      observed.add(event.diagnosticId);
      if (event.diagnosticId === 'preview') previewed = true;
      if (jobNumber === 0 && includesAll(observed, baseline)) baselineRead = true;
      continue;
    }
    if (event.controlId === 'target') {
      selected = event.value;
      previewed = false;
    }
    if (event.controlId === 'device-value') {
      saved = event.value;
      previewed = false;
    }
    if (event.controlId !== 'request' || event.value === 'ready') continue;

    const restoring = saved === 'original';
    if (selected !== 'pilot') {
      task = 'The ticket allows only BR-PILOT in this deployment. No configuration was sent.';
    } else if (applied === saved) {
      task = 'The saved device value already matches the running interface description. There is no pending change.';
    } else if (event.value !== (restoring ? 'restore' : 'pilot')) {
      task = 'Choose the deployment request that matches the saved BR-PILOT value.';
    } else if (!baselineRead) {
      task = 'Read the Configuration Group and both running interface configurations before starting the pilot.';
    } else if (!previewed) {
      task = 'Preview the configuration for the current selection and saved value before deploying.';
    } else if (restoring && !includesAll(observed, serviceEvidence)) {
      task = 'Record the pilot task result, live interface, overlay health, and both fresh inventory requests before rehearsing the rollback.';
    } else {
      applied = saved;
      restored = restoring;
      jobNumber += 1;
      task = `Task ${jobNumber} · ${restoring ? 'Rollback redeployment' : 'Pilot deployment'} successful\n`
        + `Configuration Group ${group} · BR-PILOT only\n`
        + `Applied ${variable} = ${descriptions[applied]}\nBR-REFERENCE was outside the deployment scope.`;
      successfulTask = task;
      previewed = false;
      observed.clear();
    }
  }

  const taskResult = successfulTask && successfulTask !== task ? `${task}\n\nLatest successful deployment\n${successfulTask}` : task;
  return { selected, saved, applied, baselineRead, restored, taskResult, observed };
}

function preview(history) {
  const { selected, saved, applied } = deployment(history);
  if (selected === 'none') return 'Select at least one device in the Deploy Configuration Group workflow to generate its preview.';
  const lines = [`${group} · device configuration preview`, `Selected for deployment · ${devices[selected].join(', ')}`];
  if (selected !== 'reference') {
    lines.push('', `BR-PILOT · Service VPN 10`, `  interface ${port}`);
    if (saved === applied) {
      lines.push(`    description ${descriptions[applied]}`);
    } else {
      lines.push(`-   description ${descriptions[applied]}`, `+   description ${descriptions[saved]}`);
    }
    lines.push('    vrf forwarding 10', '    ip address 10.42.1.1 255.255.255.0');
  }
  lines.push('', selected === 'pilot'
    ? 'BR-REFERENCE · outside deployment scope'
    : `BR-REFERENCE · description ${descriptions.reference} · no delta`);
  lines.push('Preview only. The running configuration will update after a successful deployment.');
  return lines.join('\n');
}

function running(host, description, address) {
  return `${host} · running interface\ninterface ${port}\n description ${description}\n vrf forwarding 10\n ip address ${address} 255.255.255.0\nOperational state · up/up`;
}

export const sdwanConfigGroupPilotLab = lab({
  id: 'sdwan-config-group-pilot',
  area: 'Catalyst SD-WAN overlay operations',
  title: 'Deploy and roll back a device value in a Catalyst SD-WAN Configuration Group',
  summary: 'Preview one branch’s interface description, deploy it from SD-WAN Manager, then restore the previous value and retest both branches.',
  ticket: 'Store 42 is piloting a standard description so operations can identify its inventory handoff in the interface inventory. Update the description on BR-PILOT’s service VPN 10 LAN port to “Store 42 inventory pilot handoff.” Confirm the new value and both branches’ inventory service, then rehearse a rollback to the original value captured before the change.',
  level: 'Professional', kind: 'Change', minutes: 12,
  constraints: [
    'Both edges already belong to Retail Branch Edge in SD-WAN Manager. In its Service Profile, the Ethernet Interface Description field for GigabitEthernet0/0/1 uses the Device Specific key inventory_lan_description.',
    'Use Change Device Values for BR-PILOT, then preview and deploy to that device alone. Preserve the shared profile, BR-REFERENCE, VPN 10 addressing and VPN 0 transport.',
    'For rollback, save the original BR-PILOT value, review the reverse diff, and deploy again. If you need to repeat a rejected request, return the deployment action to Ready before resubmitting.',
  ],
  nodes: [
    node('manager', 'SD-WAN MANAGER', 'Configuration Groups, device values, preview and task status', 'sdwan-manager'),
    node('pilot', 'BR-PILOT', 'Store 42 routed service interface and overlay state', 'c8200-1n-4t'),
    node('reference', 'BR-REFERENCE', 'Store 43 reference edge in the same Configuration Group', 'c8200-1n-4t'),
    node('pilot-client', 'STORE 42 CLIENT', 'Fresh end-to-end inventory request from Service VPN 10'),
    node('hub', 'HUB EDGE', 'Existing encrypted SD-WAN data tunnels from both branches', 'c8300-1n1s-4t2x'),
    node('inventory', 'INVENTORY SERVICE', 'Internal application behind the hub in Service VPN 10'),
  ],
  links: [
    link('manager', 'pilot', 'Existing configuration and management session'),
    link('manager', 'reference', 'Same Configuration Group · independent device values'),
    link('pilot-client', 'pilot', 'Store 42 LAN · GigabitEthernet0/0/1'),
    link('pilot', 'hub', 'Store 42 SD-WAN data tunnel'),
    link('reference', 'hub', 'Store 43 SD-WAN data tunnel'),
    link('hub', 'inventory', 'Service VPN 10 · existing route and return path'),
  ],
  controls: [
    control('target', 'manager', 'Deploy Configuration Group · selected devices', 'none',
      option('none', 'Select devices'), option('pilot', 'BR-PILOT only'), option('reference', 'BR-REFERENCE only'), option('both', 'Both associated devices')),
    control('device-value', 'manager', 'Change Device Values · BR-PILOT description', 'original',
      option('original', descriptions.original), option('pilot', descriptions.pilot)),
    control('request', 'manager', 'Deploy selected devices', 'ready',
      option('ready', 'Ready for a new request'), option('pilot', 'Submit the pilot deployment'), option('restore', 'Submit the rollback redeployment')),
  ],
  diagnostics: [
    diagnostic('group-detail', 'manager', 'Read the Configuration Group and saved device values', (_state, history) => {
      const { saved } = deployment(history);
      return `${group} · associated devices BR-PILOT and BR-REFERENCE\n`
        + `Service Profile › Service VPN 10 › Ethernet Interface ${port}\n`
        + `Description · Device Specific · ${variable}\n`
        + `Saved BR-PILOT value · ${descriptions[saved]}\nSaved BR-REFERENCE value · ${descriptions.reference}`;
    }),
    diagnostic('preview', 'manager', 'Preview the selected devices’ configuration diff', (_state, history) => preview(history)),
    diagnostic('deploy-result', 'manager', 'Read the latest deployment task result', (_state, history) => deployment(history).taskResult),
    diagnostic('pilot-running', 'pilot', 'Read BR-PILOT’s running service interface', (_state, history) =>
      running('BR-PILOT', descriptions[deployment(history).applied], '10.42.1.1')),
    diagnostic('pilot-overlay', 'pilot', 'Check current control, BFD, and service route state', () =>
      'The Manager and Controller sessions are established. BFD to the hub is up on the existing IPsec tunnel. Service VPN 10 still installs the inventory subnet through the hub via OMP.'),
    diagnostic('reference-running', 'reference', 'Read BR-REFERENCE’s running service interface', () =>
      running('BR-REFERENCE', descriptions.reference, '10.43.1.1')),
    diagnostic('reference-service', 'reference', 'Run a new inventory request from Store 43', () =>
      `A Store 43 client receives HTTP 200 from inventory through BR-REFERENCE. The running description is still “${descriptions.reference}” and the Manager reports the edge online.`),
    diagnostic('pilot-service', 'pilot-client', 'Run a new inventory request from Store 42', () =>
      'The Store 42 client opens a fresh HTTPS session through BR-PILOT and the hub in Service VPN 10. The requested stock count returns HTTP 200.'),
  ],
  checks: [
    check('scope', 'Capture the group scope and both original running interface descriptions',
      (_state, history) => deployment(history).baselineRead,
      'The profile uses a device-specific variable. The original values are recorded for both branches.',
      'Inspect the Configuration Group in Manager, then read the running interface on each edge before the first deployment.'),
    check('pilot', 'Deploy the reviewed pilot value and verify both branches', (_state, history) => {
      const { applied, restored, observed } = deployment(history);
      return restored || (applied === 'pilot' && includesAll(observed, serviceEvidence));
    },
    'The BR-PILOT deployment and its live value were verified. The overlay and both fresh inventory requests also passed.',
    'Select BR-PILOT, save the approved device value, preview the diff, and deploy. Read the task result and repeat the live interface, overlay and inventory checks.'),
    check('rollback', 'Restore the previous device value and verify the live rollback', (_state, history) => {
      const { restored, saved, observed } = deployment(history);
      return restored && saved === 'original' && includesAll(observed, serviceEvidence);
    },
    'The rollback task succeeded, the original device value is live again, and fresh tests confirm both inventory paths.',
    'After verifying the pilot, restore the original value, preview the reverse diff and redeploy BR-PILOT. Recheck the rollout task, running interface, overlay and both inventory requests.'),
  ],
  resources: [
    { label: 'Cisco Configuration Groups device selection, device values and deployment', url: groupGuide },
    { label: 'Cisco Service Profile Ethernet interface settings', url: serviceProfile },
    { label: 'Cisco simplified configuration and deployment preview', url: quickStart },
    { label: 'Cisco SD-WAN Manager real-time transport and route monitoring', url: monitoring },
  ],
});
