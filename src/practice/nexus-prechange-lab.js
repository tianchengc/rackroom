import { check, control, diagnostic, healthyIf, lab, link, node, option, upIf } from './define.js';

const analysisGuide = 'https://www.cisco.com/c/en/us/td/docs/dcn/nd/4x/articles-421/analyzing-and-troubleshooting-your-network.html';
const currentSnapshot = state => state.snapshot==='current';
const preciseCandidate = state => state.candidate==='both-clients';
const deployed = state => state.live==='both-clients';
const portalAllows = state => state.live!=='remove';
const schedulerAllows = state => state.live==='shared' || deployed(state);
const sandboxAllowed = state => state.live==='shared';

function reviewedBeforeDeploy(history) {
  const deploy = history.findLastIndex(event=>event.controlId==='live' && event.value==='both-clients');
  if (deploy<0) return false;
  const beforeDeploy = history.slice(0,deploy);
  const base = beforeDeploy.findLastIndex(event=>event.controlId==='snapshot');
  const candidate = beforeDeploy.findLastIndex(event=>event.controlId==='candidate');
  const baseline = beforeDeploy.slice(base+1).some(event=>event.diagnosticId==='baseline' && currentSnapshot(event.state));
  const analysis = beforeDeploy.slice(Math.max(base,candidate)+1).some(event=>event.diagnosticId==='analysis' &&
    currentSnapshot(event.state) && preciseCandidate(event.state) && event.state.live!=='both-clients');
  return baseline && analysis;
}

function verifiedLive(history,id) {
  const deploy = history.findLastIndex(event=>event.controlId==='live');
  return history.slice(deploy+1).some(event=>event.diagnosticId===id && deployed(event.state));
}

export const nexusPrechangeLab = lab({
  id:'nexus-dashboard-aci-prechange',area:'Network visibility and assurance',level:'Architect',kind:'Change',minutes:12,
  title:'Model an ACI policy change before retiring a shared permit',
  summary:'Compare the proposed contract against the current fabric snapshot, preserve two legitimate clients, and verify the live result after a separate deployment.',
  ticket:'Retire an interim TCP 8443 permit to the reporting service. The portal and a scheduler in its own endpoint group both need access. The sandbox may no longer use the service. Use Nexus Dashboard Pre-Change Analysis to review the exact proposed change against the current ACI snapshot. Deploy through APIC in the lab window, then prove the application results with new connections.',
  constraints:[
    'The archived snapshot predates the scheduler split into its own endpoint group. A green report on stale input can miss a real dependency.',
    'The current compliance rule set requires PORTAL and SCHEDULER to reach REPORTS on TCP 8443 and forbids SANDBOX from reaching that service. All three groups are in the same enforced VRF.',
    'In this exercise the simulation saves no changes to the fabric. Deploy the reviewed policy using the separate APIC control and retain the interim policy as a rollback option.',
  ],
  nodes:[
    node('dashboard','NEXUS DASHBOARD','Fabric snapshot, proposed changes, and compliance results','nexus-dashboard'),
    node('apic','APIC','Live fabric policy and retained rollback policy','apic'),
    node('leaf','ACI LEAF','The switch applies policy to application traffic','nexus9300'),
    node('portal','PORTAL','Interactive reporting client'),
    node('scheduler','SCHEDULER','Independent reporting client that runs batch jobs'),
    node('sandbox','SANDBOX','Control source that must be denied'),
    node('reports','REPORTS','Reporting API on TCP 8443'),
  ],
  links:[
    link('apic','dashboard','Read current ACI snapshot and policy model'),
    link('apic','leaf','Applied policy'),
    link('portal','leaf','Portal source',upIf(portalAllows)),
    link('scheduler','leaf','Batch source',upIf(schedulerAllows)),
    link('sandbox','leaf','Sandbox control probe',healthyIf(state=>!sandboxAllowed(state))),
    link('leaf','reports','Reporting endpoint'),
  ],
  controls:[
    control('snapshot','dashboard','Base snapshot','archived',option('archived','Archived snapshot · before scheduler split'),
      option('current','Current snapshot · after scheduler split')),
    control('candidate','dashboard','Candidate policy for analysis','remove',option('remove','Remove shared permit with no replacement'),
      option('portal-only','Replace with a REPORTS contract consumed by PORTAL only'),
      option('both-clients','Replace with a scoped REPORTS contract consumed by PORTAL and SCHEDULER')),
    control('live','apic','Applied fabric policy','shared',option('shared','Keep or restore the interim shared permit'),
      option('remove','Apply removal with no replacement'),option('portal-only','Apply PORTAL-only contract'),
      option('both-clients','Apply scoped PORTAL and SCHEDULER contract')),
  ],
  diagnostics:[
    diagnostic('baseline','dashboard','Inspect base snapshot and compliance scope',state=>currentSnapshot(state)
      ? 'Current snapshot. PORTAL and SCHEDULER are separate endpoint groups. Compliance checks must cover both plus SANDBOX.'
      : 'Archived snapshot. The scheduler is still represented inside PORTAL. A separate SCHEDULER check has no subject in this base.'),
    diagnostic('analysis','dashboard','Run the candidate Pre-Change Analysis and inspect compliance',state=>{
      if (state.candidate==='remove') return 'Modeled violation. The reporting service loses approved client reachability when the permit is removed without a replacement.';
      if (!currentSnapshot(state)) return 'PORTAL passes and SANDBOX is denied in the archived model. SCHEDULER has no separate coverage here. Refresh the base before approving a deployment.';
      if (!preciseCandidate(state)) return 'Modeled violation. PORTAL can use REPORTS and SANDBOX is blocked, but the separate SCHEDULER group loses TCP 8443.';
      return 'Current model passes all three compliance checks. PORTAL and SCHEDULER retain TCP 8443, and SANDBOX is denied. This job did not update APIC.';
    }),
    diagnostic('portal-probe','portal','Run a fresh portal request',state=>portalAllows(state)
      ? 'The portal retrieves a report over a new TCP 8443 connection.' : 'The portal connection is denied after removal of its only permit.'),
    diagnostic('scheduler-probe','scheduler','Run a fresh scheduled report job',state=>schedulerAllows(state)
      ? 'A new batch run downloads its report over TCP 8443.' : 'The batch job times out. Its source endpoint group has no permit to REPORTS.'),
    diagnostic('sandbox-probe','sandbox','Attempt a fresh connection from the sandbox',state=>sandboxAllowed(state)
      ? 'The interim shared permit still allows the sandbox to open TCP 8443.' : 'The sandbox cannot open TCP 8443 to REPORTS.'),
  ],
  checks:[
    check('preflight','Prove the exact policy passed against the current snapshot before deployment', (state,history)=>
      deployed(state) && reviewedBeforeDeploy(history),
      'The current model and approved candidate were reviewed before the scoped policy was applied in APIC.',
      'Review the current snapshot, run the matching candidate, then apply it in APIC. Restore the interim permit first if you applied the scoped policy early.'),
    check('portal','Verify the interactive reporting client',(state,history)=>deployed(state) && verifiedLive(history,'portal-probe'),
      'The portal made a new successful request after the policy change.',
      'Run the portal probe after applying the scoped policy.'),
    check('scheduler','Verify the separate scheduler client',(state,history)=>deployed(state) && verifiedLive(history,'scheduler-probe'),
      'The scheduler made a new successful request from its own endpoint group.',
      'Run a scheduled job after applying the scoped policy.'),
    check('sandbox','Verify the old shared access is gone',(state,history)=>deployed(state) && verifiedLive(history,'sandbox-probe'),
      'A new sandbox probe confirms TCP 8443 is blocked.',
      'Test the sandbox after the scoped policy is active.'),
  ],
  resources:[{label:'Cisco Nexus Dashboard Pre-Change Analysis and ACI compliance',url:analysisGuide}],
});
