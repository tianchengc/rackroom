import { check, control, diagnostic, healthyIf, lab, link, node, option, upIf } from './define.js';

const returnsNumber = '+1 202-555-0144';
const billingNumber = '+1 202-555-0151';
const returnsAgent = 'AGT-41';
const billingAgent = 'AGT-64';

const queueName = state => state['queue-target'] === 'returns' ? 'Returns Voice' : 'Billing Voice';

const distributionTeams = {
  training: 'Returns Training',
  returns: 'Returns Operations',
  shared: 'Returns Operations and Billing Operations',
};

function offeredAgent(state) {
  if (state['queue-target'] === 'billing' || state['returns-group'] === 'shared') return billingAgent;
  if (state['returns-group'] === 'returns') return returnsAgent;
  return null;
}

function currentEvidence(history) {
  const lastChange = history.findLastIndex(event => event.controlId);
  return history.slice(lastChange + 1).map(event => event.diagnosticId);
}

function inspected(history, ...ids) {
  const observed = currentEvidence(history);
  return ids.every(id => observed.includes(id));
}

export const webexContactCenterLab = lab({
  id: 'webex-contact-center-queue',
  area: 'Voice edge and contact center',
  level: 'Professional',
  kind: 'Incident',
  minutes: 12,
  title: 'Restore agent routing for the Webex Contact Center Returns line',
  summary: 'Trace a recorded greeting back to the correct entry point, repair the queue’s team assignment, and verify a live handoff using a test call and Agent Desktop.',
  ticket: 'Returns callers hear the normal greeting and hold music during business hours, but no one answers. A Returns agent reports being available. Restore the handoff to the Returns team and verify the caller and agent can hear each other.',
  constraints: [
    'The Returns support number is mapped to the Returns Inbound Telephony entry point. During business hours the flow must use its Returns Voice Queue Contact activity. The approved primary Call Distribution Group contains Returns Operations only.',
    'The Billing line must retain its own queue and team. Keep the existing Returns after-hours announcement and disconnect behavior. The contact-center flow and queue are the only configuration controls in this ticket.',
    'Each call replays a separate synthetic test with the same available agents and local time. The Returns queue uses Longest Available routing and has no skill requirements.',
  ],
  nodes: [
    node('caller', 'TEST CALLER', 'Controlled telephone probes to both public numbers'),
    node('entry', 'TELEPHONY ENTRY POINTS', 'Dialed number and active flow mapping', 'webex-cc'),
    node('flow', 'RETURNS FLOW', 'Business Hours and Queue Contact activities', 'webex-cc'),
    node('returns-queue', 'RETURNS VOICE QUEUE', 'Primary Call Distribution Group and eligible teams', 'webex-cc'),
    node('billing-queue', 'BILLING VOICE QUEUE', 'Separate customer line and Billing Operations team', 'webex-cc'),
    node('agents', 'AGENT DESKTOPS', 'Team, Available state, and offers from the queue', 'webex-cc'),
  ],
  links: [
    link('caller', 'entry', 'Incoming telephony call'),
    link('entry', 'flow', 'Returns support number → Returns flow'),
    link('flow', 'returns-queue', 'Working hours → Returns Voice', upIf(state => state['queue-target'] === 'returns')),
    link('flow', 'billing-queue', 'Alternative Queue Contact target', upIf(state => state['queue-target'] === 'billing')),
    link('entry', 'billing-queue', 'Separate Billing number and flow'),
    link('returns-queue', 'agents', 'Call Distribution Group and agent offer',
      healthyIf(state => state['returns-group'] !== 'training')),
    link('billing-queue', 'agents', 'Billing Operations agent offer'),
  ],
  controls: [
    control('queue-target', 'flow', 'Published working-hours Queue Contact target', 'returns',
      option('returns', 'Returns Voice'),
      option('billing', 'Billing Voice')),
    control('returns-group', 'returns-queue', 'Teams in the first Returns Voice Call Distribution Group', 'training',
      option('training', 'Returns Training only'),
      option('returns', 'Returns Operations only'),
      option('shared', 'Returns Operations and Billing Operations')),
  ],
  diagnostics: [
    diagnostic('intake', 'entry', 'Read the inbound telephony number mappings', () =>
      `${returnsNumber} → Returns entry point → Returns Intake flow.\n${billingNumber} → Billing entry point → Billing Intake flow.\nA Returns test call reached the Returns entry point and the caller heard its greeting.`),
    diagnostic('flow-trace', 'flow', 'Trace the published flow at both sample times', state =>
      `10:15 local → Working Hours → Returns greeting → Queue Contact: ${queueName(state)}.\n19:15 local → Non-Working Hours → closed announcement → Disconnect Contact.`),
    diagnostic('distribution', 'returns-queue', 'Read Returns Voice distribution and eligible agents', state => {
      const group = state['returns-group'];
      const eligible = group === 'training' ? '0 (no Available voice agents on Returns Training)'
        : group === 'shared' ? `2 (${returnsAgent} and ${billingAgent})` : `1 (${returnsAgent})`;
      return `Returns Voice · Telephony · Longest Available.\nGroup 1 at 0 seconds: ${distributionTeams[group]}.\nEligible voice agents: ${eligible}.`;
    }),
    diagnostic('availability', 'agents', 'Compare team membership and voice availability', () =>
      `${returnsAgent} · Returns Operations · Available for voice · 7 minutes since last contact.\n${billingAgent} · Billing Operations · Available for voice · 15 minutes since last contact.\nReturns Training has no Available agent.`),
    diagnostic('returns-call', 'caller', 'Dial the Returns line at 10:15', state => {
      const agent = offeredAgent(state);
      const path = `${returnsNumber} → Returns entry point → greeting → ${queueName(state)}.`;
      if (!agent) return path + ' The caller hears hold music and no agent answers during the test interval.';
      const team = agent === returnsAgent ? 'Returns Operations' : 'Billing Operations';
      return `${path} ${agent} from ${team} answers. The agent hears the caller’s test phrase and the caller hears the agent repeat it.`;
    }),
    diagnostic('desktop-offer', 'agents', 'Look up the Returns test offer in Agent Desktop', (state, history) => {
      if (!inspected(history, 'returns-call')) return 'Run a fresh Returns test call to capture its agent offer.';
      const agent = offeredAgent(state);
      if (!agent) return 'There was no voice offer for the Returns test. The contact remained in queue.';
      return `${agent} received and accepted the voice offer from ${queueName(state)} for the caller that reached the Returns entry point.`;
    }),
    diagnostic('billing-call', 'caller', 'Dial the separate Billing line at 10:15', () =>
      `${billingNumber} → Billing entry point → Billing Intake → Billing Voice. ${billingAgent} from Billing Operations accepts the call. Both participants hear the test exchange.`),
    diagnostic('closed-call', 'caller', 'Dial the Returns line at 19:15', () =>
      `${returnsNumber} → Returns entry point → Non-Working Hours. The caller hears the closed announcement and the flow disconnects the call. The flow creates no queue entry or voice offer.`),
  ],
  checks: [
    check('returns-ingress', 'Confirm the Returns number uses the right flow and queue', (state, history) =>
      state['queue-target'] === 'returns' && inspected(history, 'intake', 'flow-trace'),
      'The number and published flow lead to Returns Voice during business hours.',
      'Read the number mapping and published flow. Check where the working-hours Queue Contact activity sends callers.'),
    check('team-scope', 'Verify eligibility and keep the Returns group scoped', (state, history) =>
      state['returns-group'] === 'returns' && inspected(history, 'distribution', 'availability'),
      'The Returns queue can offer calls to the available Returns agent through the approved group.',
      'Compare the group membership with current voice availability. Only Returns Operations belongs in the primary group.'),
    check('live-handoff', 'Verify a fresh Returns call and its accepted offer', (state, history) => {
      const observed = currentEvidence(history);
      const offer = observed.lastIndexOf('desktop-offer');
      return offeredAgent(state) === returnsAgent && observed.includes('returns-call') &&
        offer > observed.lastIndexOf('returns-call');
    },
      'The Returns agent accepted the offer from Returns Voice and both participants heard the test exchange.',
      'Call Returns during business hours. Check who answered and read the corresponding Agent Desktop offer after the call.'),
    check('comparison-calls', 'Verify Billing and the Returns after-hours branch', (_state, history) =>
      inspected(history, 'billing-call', 'closed-call'),
      'Billing has a live agent and two-way audio. Returns played its closure message without queuing a call.',
      'Run both comparison calls after the final configuration change.'),
  ],
  resources: [
    {label:'Cisco Webex Contact Center architecture and voice entry points',url:'https://help.webex.com/en-us/article/utqcm7/Webex-Contact-Center-Architecture'},
    {label:'Cisco Webex Contact Center queue configuration and distribution groups',url:'https://help.webex.com/en-us/article/ubg5qd/Create-queues-and-configure-routing-patterns'},
    {label:'Cisco Webex Contact Center routing and Queue Contact behavior',url:'https://help.webex.com/en-us/article/np2fdx/Understand-Routing-and-Queueing-in-Webex-Contact-Center'},
    {label:'Cisco Webex Contact Center Business Hours',url:'https://help.webex.com/en-us/article/dqekw4/Webex-Contact-Center-business-hours'},
  ],
});
