import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const trusted = state => state.inventory==='refresh';
const enforces = state => state.policy!=='report';
const scoped = state => state.policy==='payroll';
const ready = state => trusted(state) && scoped(state);

function observed(history,id,verify) {
  const changed = history.findLastIndex(event=>event.controlId);
  return history.slice(changed+1).some(event=>event.diagnosticId===id && verify(event.state));
}

function observedPilot(history) {
  const cutover = history.findLastIndex(event=>event.controlId==='policy' && event.value==='payroll');
  if (cutover<0 || history.slice(cutover+1).some(event=>event.controlId)) return false;
  const baseline = history.slice(0,cutover);
  const staged = sample => trusted(sample) && sample.policy==='report';
  return observed(baseline,'managed',staged) && observed(baseline,'unmanaged',staged);
}

export const duoTrustedEndpointLab = lab({
  id:'duo-trusted-endpoints-payroll-pilot',area:'Cloud and web security',level:'Professional',kind:'Change',minutes:12,
  title:'Pilot Duo Trusted Endpoints for one sensitive application',
  summary:'Verify device trust in report mode before you enforce it, then check that an unrelated application keeps its existing access policy.',
  ticket:'The finance team requires managed endpoints for its Payroll application. Duo MFA already works. A pilot employee’s replacement laptop has Duo Desktop but is missing from Duo’s approved managed-device inventory. Validate both devices in report mode, enforce device trust on Payroll only for the finance pilot, and preserve the Training Portal’s existing policy.',
  constraints:[
    'The pilot uses approved Duo Desktop verification data from the organization’s device inventory. The personal laptop also has Duo Desktop but does not appear in the managed inventory.',
    'Both devices use the same enrolled pilot user with an available factor. Open a new sign-in for each test. Duo evaluates device trust during its protected browser prompt.',
    'Apply the stricter policy to the finance pilot group on Payroll. The separate Training Portal continues to allow the enrolled user with MFA under its original policy.',
  ],
  nodes:[
    node('managed','MANAGED LAPTOP','Approved replacement laptop with Duo Desktop'),
    node('personal','PERSONAL LAPTOP','Unmanaged device used for the negative control'),
    node('inventory','DEVICE INVENTORY','Approved endpoint records used for trust checks'),
    node('duo','DUO','Application policy assignment and device trust results','duo'),
    node('payroll','PAYROLL','Sensitive browser application protected by Duo'),
    node('training','TRAINING PORTAL','Out-of-scope browser application protected by Duo'),
  ],
  links:[
    link('inventory','duo','Approved managed device entries',upIf(trusted)),
    link('managed','payroll','Fresh browser sign-in',upIf(state=>trusted(state) || !enforces(state))),
    link('personal','payroll','Test of unmanaged access',upIf(state=>!enforces(state))),
    link('personal','training','Control sign-in on a separate app',upIf(state=>state.policy!=='global')),
    link('payroll','duo','Application policy and Universal Prompt'),
    link('training','duo','Existing MFA policy'),
  ],
  controls:[
    control('inventory','inventory','Managed device authorization records','old',option('old','Keep the retired device record only'),
      option('refresh','Import the approved replacement-device record')),
    control('policy','duo','Trusted Endpoints policy assignment','report',option('report','Report trust and retain existing MFA access'),
      option('payroll','Block untrusted devices for the Payroll finance pilot only'),
      option('global','Block untrusted devices across both applications')),
  ],
  diagnostics:[
    diagnostic('managed','managed','Run a fresh Payroll sign-in on the managed laptop',state=>{
      if (!trusted(state)) return enforces(state) ? 'Payroll denies the laptop. Duo Desktop reports a device that is missing from the trusted inventory.'
        : 'Payroll allows this sign-in under MFA. Trusted Endpoint: No. Duo does not recognize this replacement laptop yet.';
      return 'Payroll sign-in succeeds with MFA. Trusted Endpoint: Yes. Duo recognizes the replacement laptop.';
    }),
    diagnostic('unmanaged','personal','Run a fresh Payroll sign-in on the personal laptop',state=>enforces(state)
      ? 'Trusted Endpoint: No. The Payroll policy denies the personal device during the protected sign-in.'
      : 'Trusted Endpoint: No. Report mode records the personal device and allows the enrolled user through MFA.'),
    diagnostic('audit','duo','Review the effective policy and endpoint evidence',state=>{
      if (!trusted(state)) return 'The replacement endpoint does not match an approved managed-device record.';
      if (state.policy==='global') return 'The global device trust rule affects both Payroll and Training Portal.';
      return scoped(state) ? 'The finance pilot on Payroll requires a trusted endpoint. Training Portal retains its existing MFA policy.'
        : 'Both applications retain their previous access policy. Device trust is currently reported for the pilot.';
    }),
    diagnostic('training','training','Test Training Portal from the personal laptop',state=>state.policy==='global'
      ? 'Training Portal also denies the unmanaged device because the block was assigned globally.'
      : 'Training Portal accepts the fresh MFA sign-in under the original policy.'),
  ],
  checks:[
    check('baseline','Verify trusted and unmanaged reports before enforcement',(state,history)=>ready(state) && observedPilot(history),
      'Both endpoint trust results were observed in report mode before the scoped block took effect.',
      'Import the approved record, return to report mode, and compare fresh Payroll sign-ins from both devices before enforcing.'),
    check('managed','Prove the managed laptop can still sign in',(state,history)=>ready(state) && observed(history,'managed',ready),
      'Duo recognizes the managed laptop and the enrolled user can sign in to Payroll.',
      'Open a new Payroll session from the managed laptop with the scoped policy active.'),
    check('deny','Prove the untrusted endpoint is denied by the scoped policy',(state,history)=>ready(state) &&
      observed(history,'unmanaged',ready) && observed(history,'audit',ready),
    'The personal laptop was denied and the assigned rule is limited to the finance pilot on Payroll.',
    'Test Payroll from the personal laptop and check the effective application policy in Duo.'),
    check('training','Preserve access to the unrelated application',(state,history)=>ready(state) && observed(history,'training',ready),
      'Training Portal still accepts an MFA sign-in from the personal laptop.',
      'Run the fresh Training Portal sign-in after applying the Payroll policy.'),
  ],
  resources:[
    {label:'Cisco Duo Trusted Endpoints report and enforcement policies',url:'https://duo.com/docs/trusted-endpoints'},
    {label:'Cisco Duo application-group policy assignments',url:'https://duo.com/docs/policy'},
  ],
});
