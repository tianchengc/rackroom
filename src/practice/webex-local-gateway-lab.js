import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const pilotNational = '2025550146';
const pilotDid = '+12025550146';
const serviceNational = '2025550147';
const serviceDid = '+12025550147';
const callerDid = '+12025550112';
const callbackDid = '+12025550150';

function calledForCloud(state, digits) {
  if (state['cloud-profile'] === 'pilot-called' && digits === pilotNational) return pilotDid;
  if (state['cloud-profile'] === 'all-called' && /^\d{10}$/.test(digits)) return '+1' + digits;
  return digits;
}

const pilotRings = state => calledForCloud(state, pilotNational) === pilotDid;
const serviceRings = (state, digits) => calledForCloud(state, digits) === serviceDid;

function recentlyInspected(history, ...ids) {
  const lastChange = history.findLastIndex(event => event.controlId);
  return ids.every(id => history.slice(lastChange + 1).some(event => event.diagnosticId === id));
}

export const webexLocalGatewayLab = lab({
  id: 'webex-local-gateway-pstn',
  area: 'Voice edge and contact center',
  level: 'Professional',
  kind: 'Incident',
  minutes: 11,
  title: 'Restore an inbound Webex Calling number at the Local Gateway',
  summary: 'Follow a failed public phone call across CUBE, normalize one dialed number, and verify two-way speech and the existing service number.',
  ticket: 'The carrier has activated a new reception number for a branch that uses Webex Calling with a premises-based phone carrier. The reception phone can call out, but outside callers cannot reach it. Trace a fresh inbound call, repair the dialed number on the Local Gateway, and verify both directions and the existing service desk line.',
  constraints: [
    'The registration-based Local Gateway trunk is online. Use a scoped number translation on CUBE’s Webex-facing outbound dial peer 210. Keep trunk registration, its secure transport, caller identity, and carrier-side routing in place.',
    `Control Hub assigns reception ${pilotDid} in E.164 format, with + and the country code. The carrier’s staged feed sends its dialed number as ${pilotNational}. The existing service desk number ${serviceDid} already arrives in E.164. The carrier’s ten-digit variant ${serviceNational} is outside this change and must still be rejected.`,
    'Complete a fresh callback and check that both parties can hear each other. All calls, records, and results here are simulated.',
  ],
  nodes: [
    node('caller', 'PSTN TEST PHONE', 'Carrier-side origin and callback destination'),
    node('carrier', 'CARRIER SBC', 'SIP trunk to the public telephone network'),
    node('cube', 'BRANCH LOCAL GATEWAY', 'Cisco CUBE on a Catalyst 8300', 'c8300-1n1s-4t2x'),
    node('cloud', 'WEBEX CALLING', 'Registration-based trunk and assigned phone numbers', 'webex-calling'),
    node('reception', 'RECEPTION PHONE', 'Webex Calling number ' + pilotDid, 'phone9800'),
    node('service', 'SERVICE DESK PHONE', 'Existing Webex Calling number ' + serviceDid, 'phone9800'),
  ],
  links: [
    link('caller', 'carrier', 'Public phone network test line'),
    link('carrier', 'cube', 'Carrier SIP signaling and media'),
    link('cube', 'cloud', 'Registered Webex trunk · SIP over TLS and SRTP'),
    link('cloud', 'reception', 'Inbound call routing for reception', upIf(pilotRings)),
    link('cloud', 'service', 'Existing service desk E.164 route'),
  ],
  controls: [
    control('cloud-profile', 'cube', 'Outgoing translation profile on Webex dial peer 210', 'pass',
      option('pass', 'Pass through the received numbers'),
      option('pilot-called', `Translate only called ${pilotNational} to ${pilotDid}`),
      option('calling-only', 'Apply the pilot translation to the calling number field'),
      option('all-called', 'Add +1 to every ten-digit called number')),
  ],
  diagnostics: [
    diagnostic('trunk-status', 'cloud', 'Read the trunk status and reception assignment', () =>
      `Control Hub: branch Local Gateway trunk is Online. The location uses Premises-based PSTN. Reception is assigned ${pilotDid}. The service desk is assigned ${serviceDid}.`),
    diagnostic('inbound-legs', 'cube', 'Trace a new outside call across both SIP legs', state => {
      const called = calledForCloud(state, pilotNational);
      const response = pilotRings(state) ? 'Webex responds 180 Ringing and 200 OK when reception answers.' : 'Webex returns 404 Not Found for this test call. Check the called number sent by dial peer 210.';
      return `Carrier to CUBE, ingress dial peer 110: INVITE called ${pilotNational}, calling ${callerDid}.\nCUBE to Webex, egress dial peer 210: INVITE called ${called}, calling ${callerDid}.\n${response}`;
    }),
    diagnostic('inbound-audio', 'reception', 'Answer the outside test call and check speech in both directions', state =>
      pilotRings(state)
        ? `${pilotDid} rings and answers. Reception hears the outside caller, and the caller hears reception. The test records receive media in both directions.`
        : 'Reception stays idle. The incoming SIP attempt never reached this assigned number, so there is no speech session to measure.'),
    diagnostic('callback', 'caller', 'Place a fresh callback from reception and compare both audio directions', () =>
      `Reception dials ${callbackDid}. Webex sends the call to the Local Gateway, and the existing carrier peer delivers it to the outside test phone. The carrier records the expected caller ID ${pilotDid}. Both parties hear each other.`),
    diagnostic('comparison', 'service', 'Compare the assigned service desk number and its ten-digit variant', state => [
      `Existing call to ${serviceDid} reaches the service desk and carries two-way speech.`,
      serviceRings(state, serviceNational)
        ? `A separate carrier call to ${serviceNational} also rings the desk after translation. That number was outside the approved change.`
        : `A separate carrier call to ${serviceNational} is rejected because Webex has no route for that unnormalized destination.`,
    ].join('\n')),
  ],
  checks: [
    check('baseline', 'Distinguish a registered trunk from a failed number lookup', (_state, history) =>
      history.some(event => event.diagnosticId === 'trunk-status') && history.some(event =>
        event.diagnosticId === 'inbound-legs' && event.state['cloud-profile'] === 'pass'),
      'The trunk was Online while Webex rejected the national-format called number sent on the CUBE egress leg.',
      'Read Control Hub and capture the original failed SIP attempt with the passthrough profile active.'),
    check('inbound', 'Verify SIP routing and two-way speech on a new inbound call', (state, history) =>
      pilotRings(state) && recentlyInspected(history, 'inbound-legs', 'inbound-audio'),
      'CUBE sent the assigned E.164 number to Webex. Reception answered and both parties heard each other.',
      'Normalize the called reception number, then collect the SIP trace and answer a fresh inbound test call.'),
    check('outbound', 'Verify the carrier callback and caller ID after the change', (_state, history) =>
      recentlyInspected(history, 'callback'),
      'The existing carrier egress peer delivered the callback with the expected caller ID and two-way speech.',
      'Place a fresh callback from reception after the latest change and check the outside phone.'),
    check('scope', 'Verify that the existing number works and its unapproved variant is rejected', (state, history) =>
      pilotRings(state) && serviceRings(state, serviceDid) && !serviceRings(state, serviceNational) &&
      recentlyInspected(history, 'comparison'),
      'The existing service desk number still rings. Its unapproved ten-digit variant is rejected.',
      'Compare the two service desk inputs after the repair. Limit the translation to the pilot’s called number.'),
  ],
  resources: [
    { label: 'Cisco IOS XE Local Gateway configuration for Webex Calling', url: 'https://help.webex.com/en-us/article/jr1i3r' },
    { label: 'Webex Calling trunks, route groups, and dial plans', url: 'https://help.webex.com/en-us/article/n0xb944' },
    { label: 'Cisco IOS voice translation profiles and rule checks', url: 'https://www.cisco.com/c/en/us/support/docs/voice/call-routing-dial-plans/64020-number-voice-translation-profiles.html' },
  ],
});
