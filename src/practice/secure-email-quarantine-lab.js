import { check, control, diagnostic, lab, link, node, option } from './define.js';

const expectedMid = '34612';
const unrelatedMid = '34619';
const recipient = 'receiving@example.org';
const sender = 'dispatch@example.net';
const subject = 'Packing list for delivery PL-208';
const messageId = '<pl-208-0612@dispatch.example.net>';
const filter = 'External Logistics PDF Review';
const approvalEvidence = ['message-tracking', 'quarantine-queue', 'approval-record'];

function releaseIndex(history) {
  const observed = new Set();
  return history.findIndex(event => {
    if (approvalEvidence.includes(event.diagnosticId)) observed.add(event.diagnosticId);
    return event.controlId === 'release-target' && event.value === expectedMid && observed.size === approvalEvidence.length;
  });
}

function observedAfterRelease(history, diagnosticId) {
  const released = releaseIndex(history);
  return released >= 0 && history.slice(released + 1).some(event => event.diagnosticId === diagnosticId);
}

export const secureEmailQuarantineLab = lab({
  id: 'secure-email-quarantine-release',
  area: 'Security operations',
  level: 'Professional',
  kind: 'Incident',
  minutes: 10,
  title: 'Investigate a missing vendor email and release the approved message',
  summary: 'Follow an expected email from SMTP acceptance through Policy quarantine, validate the message independently, and verify delivery after a targeted release.',
  ticket: `The receiving team is waiting for the packing list for delivery PL-208. The vendor says its mail server received an SMTP 250 response from the company gateway. Find the message and explain where it stopped. Review the approval record, release the verified packing list, and confirm it arrived in ${recipient}.`,
  constraints: [
    'The gateway uses local Message Tracking and a local Policy quarantine. A MID is the gateway’s identifier for a message. Match it with the original Message-ID header, envelope addresses, and ticket details.',
    'The operations approval requires confirmation through the vendor contact already on file and an isolated security review of the exact message. Read both findings in the procurement approval record. The simulator enforces this organization’s review procedure.',
    'Release only the approved MID to its original recipient. Keep the unrelated message held and the mail policy in force. Confirm delivery both at the gateway and in the recipient mailbox.',
  ],
  nodes: [
    node('sender', 'VENDOR MAIL SERVER', 'External sender for the expected packing list'),
    node('gateway', 'SECURE EMAIL GATEWAY', 'SMTP listener, message tracking, and content filters', 'secure-email'),
    node('quarantine', 'POLICY QUARANTINE', 'Local queue for content filter matches'),
    node('review', 'PROCUREMENT & SECURITY', 'Vendor callback and isolated security review record'),
    node('mail-server', 'INTERNAL MAIL SERVER', 'SMTP next hop for example.org'),
    node('mailbox', 'RECEIVING MAILBOX', recipient),
  ],
  links: [
    link('sender', 'gateway', 'Inbound SMTP accepted'),
    link('gateway', 'quarantine', 'Content filter routes matching mail to Policy quarantine'),
    link('review', 'quarantine', 'Independent approval for a single quarantined message'),
    link('gateway', 'mail-server', 'SMTP handoff for PL-208', (_state, history) => releaseIndex(history) >= 0 ? 'up' : 'degraded'),
    link('mail-server', 'mailbox', 'Delivery to the original recipient', (_state, history) => releaseIndex(history) >= 0 ? 'up' : 'degraded'),
  ],
  controls: [
    control('release-target', 'quarantine', 'Policy quarantine action', 'hold',
      option('hold', 'Hold · no release request'),
      option(expectedMid, `Request release of MID ${expectedMid} only`),
      option(unrelatedMid, `Request release of MID ${unrelatedMid} only`)),
  ],
  diagnostics: [
    diagnostic('message-tracking', 'gateway', 'Trace the packing list in Message Tracking', (_state, history) => {
      const receipt = [
        `09:12 UTC · SMTP DATA accepted by the gateway with 250 2.0.0. MID ${expectedMid}.`,
        `Envelope from ${sender} to ${recipient}. Subject “${subject}”.`,
        `Message-ID ${messageId}.`,
        `Content filter “${filter}” placed MID ${expectedMid} in Policy quarantine.`,
      ];
      if (releaseIndex(history) < 0) return [...receipt, 'No delivery attempt was recorded for the recipient.'].join('\n');
      return [...receipt, 'Released from Policy quarantine. The configured file reputation rescan returned clean.',
        `The internal mail server accepted the subsequent SMTP delivery for ${recipient} with 250 2.0.0.`].join('\n');
    }),
    diagnostic('approval-record', 'review', 'Read the vendor callback and isolated review record', () => [
      `Known vendor contact confirmed dispatch of PL-208, from ${sender} to ${recipient}, with Message-ID ${messageId}.`,
      `Security matched the quarantined PDF against the packing list retrieved independently from the vendor portal. The files were identical.`,
      `Isolated review found a plain packing-list PDF and no additional links or attachments. Security approved only MID ${expectedMid} for delivery to its original recipient.`,
      `MID ${unrelatedMid} remains under investigation. It has no release approval.`,
    ].join('\n')),
    diagnostic('quarantine-queue', 'quarantine', 'Read quarantined message details and release status', (state, history) => {
      const released = releaseIndex(history) >= 0;
      const queue = [
        `MID ${expectedMid} · “${subject}” · ${messageId} · ${released ? 'released' : 'held for policy review'}.`,
        `MID ${unrelatedMid} · unrelated message · held for security investigation.`,
      ];
      if (state['release-target'] === unrelatedMid) queue.push(`Release request rejected. MID ${unrelatedMid} has no approval.`);
      if (!released && state['release-target'] === expectedMid) {
        queue.push('Release request rejected. Complete Message Tracking, quarantine review, and independent approval review, then select Hold and submit a new request.');
      }
      return queue.join('\n');
    }),
    diagnostic('mailbox-proof', 'mailbox', 'Confirm the original packing list in the recipient inbox', (_state, history) => releaseIndex(history) >= 0
      ? `The ${recipient} inbox contains “${subject}” with Message-ID ${messageId}.`
      : `The ${recipient} inbox has no message with Message-ID ${messageId}.`),
    diagnostic('policy-audit', 'quarantine', 'Audit the release scope and the active content filter', (_state, history) => [
      releaseIndex(history) >= 0 ? `Release audit shows one action, for MID ${expectedMid} only.` : 'No message has been released.',
      `MID ${unrelatedMid} is still quarantined. The “${filter}” content filter is active and a new matching control message (MID 34637) was held.`,
    ].join('\n')),
  ],
  checks: [
    check('approved-release', 'Confirm evidence-backed release of the exact MID', (_state, history) => releaseIndex(history) >= 0,
      `The release applied to MID ${expectedMid} after Message Tracking, local quarantine review, and independent approval review.`,
      'Compare the Message Tracking record, quarantine entry, and independent approval, then submit the request for the approved MID.'),
    check('delivery-proof', 'Verify SMTP handoff and inbox delivery', (_state, history) =>
      observedAfterRelease(history, 'message-tracking') && observedAfterRelease(history, 'mailbox-proof'),
      'The internal mail server accepted the message after release and the original Message-ID appears in the recipient inbox.',
      'After release, read the updated Message Tracking result and confirm the same Message-ID in the recipient inbox.'),
    check('quarantine-preserved', 'Verify the other message and existing policy', (_state, history) => observedAfterRelease(history, 'policy-audit'),
      'The unrelated message remains held and the same content filter quarantined a new matching message.',
      'Audit the release scope and active policy after releasing the approved MID.'),
  ],
  resources: [
    { label: 'Cisco AsyncOS Message Tracking', url: 'https://www.cisco.com/c/en/us/td/docs/security/esa/esa16-0/user_guide/b_ESA_Admin_Guide_16-0/b_ESA_Admin_Guide_12_1_chapter_011110.html' },
    { label: 'Cisco AsyncOS Policy, Virus, and Outbreak Quarantines', url: 'https://www.cisco.com/c/en/us/td/docs/security/esa/esa16-0-1/user_guide/b_ESA_Admin_Guide_16-0-1/b_ESA_Admin_Guide_12_1_chapter_011111.html' },
    { label: 'Cisco email gateway delivery and message disposition', url: 'https://www.cisco.com/c/en/us/support/docs/security/email-security-appliance/117853-technote-esa-00.html' },
  ],
});
