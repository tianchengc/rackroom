import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const group = '232.140.20.1';
const approvedSource = '10.51.20.10';
const alternateSource = '10.51.21.10';
const receiverAddress = '10.140.0.10';
const receiverInterface = 'Vlan140';
const approvedChannel = `(${approvedSource}, ${group})`;

const reads = {
  'show running-config | include ^ip pim ssm': 'range',
  'show ip igmp interface vlan 140': 'querier',
  ['show ip igmp groups '+group+' detail']: 'membership',
  'show ip igmp groups detail': 'membership',
  ['show ip mroute '+group]: 'mroute',
};

const competitionOn = state => state.alternateTraffic === 'sending';
const nativeJoin = state => state.igmpVersion === '3' && state.subscription !== 'group-only' ? state.subscription : null;
const receivesApproved = state => nativeJoin(state) === approvedSource;
const receivesAlternate = state => competitionOn(state) && nativeJoin(state) === alternateSource;

function execute(line, mode, api) {
  const command = line.replace(/\bvlan\s*140\b/, 'vlan 140');
  if (mode === 'privileged' && Object.hasOwn(reads, command)) return api.inspect(reads[command]);
  const version = mode === 'interface' && /^ip igmp version ([23])$/.exec(command)?.[1];
  if (version) return api.apply('igmpVersion', version).text;
  return '% Command outside the permitted receiver interface or current mode. Type ? for help.';
}

function observed(history, ids, condition) {
  return ids.every(id => history.some(event => event.diagnosticId === id && condition(event.state)));
}

function currentSubscriptionEvidence(history) {
  const applied = history.findLastIndex(event => ['igmpVersion','subscription'].includes(event.controlId));
  return history.slice(applied + 1);
}

export const multicastSsmSubscriptionLab = lab({
  id: 'multicast-ssm-subscription', area: 'Multicast video and campus delivery', level: 'Professional', kind: 'Incident', minutes: 14,
  title: 'Restore a multicast video channel by source address',
  summary: 'Repair the last-hop IGMP version, verify a source-specific join, and prove that a second live source on the same group stays off the receiver port.',
  ticket: 'A training room display stopped receiving the program feed after its VLAN was rebuilt. The approved encoder is still transmitting and the routed multicast network is in service. Recover the approved source on the room display, then run a brief alternate-source rehearsal on the same multicast address.',
  constraints: [
    'Only the IGMP version on DISTRIBUTION-9500 Vlan140 is in scope. The existing SSM range, PIM sparse-mode links, and unicast routes are correct. There is no SSM mapping or other querier on this isolated receiver VLAN.',
    'Before changing the switch, record the channel manifest, active source, SSM configuration, querier version, receiver membership and a fresh failed stream capture.',
    'The replay shows post-convergence state after the receiver’s older-querier timer has expired. Verify an IGMPv3 INCLUDE for the approved source and a source-specific multicast route. Then enable the competing transmitter in the isolated rehearsal and capture both sender and receiver evidence.',
  ],
  nodes: [
    node('program', 'PROGRAM ENCODER', 'Approved sender · '+approvedSource),
    node('alternate', 'TEST ENCODER', 'Competing sender · '+alternateSource+' · same multicast group during rehearsal'),
    node('ingress', 'FIRST-HOP-8300', 'Cisco Catalyst 8300 · separate routed source networks', 'c8300-1n1s-4t2x'),
    node('distribution', 'DISTRIBUTION-9500', 'Cisco Catalyst 9500 · last-hop multicast gateway, Vlan140', 'c9500-48y4c'),
    node('receiver', 'ROOM DISPLAY', 'IGMPv3-capable decoder on the isolated subscriber VLAN'),
  ],
  links: [
    link('program', 'ingress', 'Approved encoder sends to '+group),
    link('alternate', 'ingress', 'Competing same-group test traffic', upIf(competitionOn)),
    link('ingress', 'distribution', 'Routed PIM sparse-mode transit · RPF path to both sources'),
    link('distribution', 'receiver', 'VLAN 140 multicast delivery', upIf(state => receivesApproved(state) || receivesAlternate(state))),
  ],
  consoles: { distribution: {
    label: 'IOS XE', hint: 'show ip igmp interface vlan 140', help: Object.keys(reads).join('\n'),
    configHelp: 'interface Vlan140', interfaceHelp: 'ip igmp version 3\nip igmp version 2',
    configurationInterface: [receiverInterface.toLowerCase()], execute,
  } },
  controls: [
    { ...control('igmpVersion', 'distribution', 'IGMP version on Vlan140', '2',
      option('2', 'IGMPv2'), option('3', 'IGMPv3')), consoleOnly: true },
    control('subscription', 'receiver', 'Decoder subscription', approvedSource,
      option(approvedSource, `INCLUDE ${approvedChannel}`),
      option(alternateSource, `INCLUDE (${alternateSource}, ${group})`), option('group-only', 'Group only · '+group)),
    control('alternateTraffic', 'alternate', 'Competing test encoder', 'idle',
      option('idle', 'Test output idle'), option('sending', 'Transmit to '+group)),
  ],
  diagnostics: [
    diagnostic('plan', 'program', 'Read the approved source and group from the channel manifest', () =>
      `Room program channel is ${approvedChannel}. The source IP is S and the destination multicast group is G. This campus uses the default SSM range of 232.0.0.0/8. The test encoder, ${alternateSource}, uses the same group only during the exclusion rehearsal.`),
    diagnostic('senders', 'ingress', 'Sample which sources are transmitting into the routed network now', state => [
      `SOURCE          GROUP            NEW UDP PACKETS`,
      `${approvedSource}     ${group}     120`,
      `${alternateSource}     ${group}     ${competitionOn(state) ? '120' : '0 · test encoder idle'}`,
    ].join('\n')),
    diagnostic('range', 'distribution', 'Read the configured SSM range', () => 'ip pim ssm default'),
    diagnostic('querier', 'distribution', 'Read the IGMP querier on the receiver VLAN', state => [
      `${receiverInterface} is up, line protocol is up`,
      '  Internet address is 10.140.0.1/24',
      '  IGMP is enabled on interface',
      '  Current IGMP router version is '+state.igmpVersion,
      '  IGMP querying router is 10.140.0.1 (this system)',
      '  Multicast routing is enabled on interface',
    ].join('\n')),
    diagnostic('membership', 'distribution', 'Inspect the IGMP source list for the program group', state => {
      const source = nativeJoin(state);
      if (!source) return `No source-specific IGMP membership for ${group} on ${receiverInterface}.`;
      return `Interface:      ${receiverInterface}\nGroup:          ${group}\nFlags:          SSM\nGroup mode:     INCLUDE\nLast reporter:  ${receiverAddress}\n  Source Address   Fwd\n  ${source}      Yes`;
    }),
    diagnostic('mroute', 'distribution', 'Read the group’s multicast forwarding entries and outgoing interface', state => {
      const source = nativeJoin(state);
      if (!source) return `IP Multicast Routing Table\nNo active source-specific forwarding entry for ${group}.`;
      const spt = receivesApproved(state) || receivesAlternate(state) ? 'sTI' : 'sI';
      return `IP Multicast Routing Table\n(*, ${group}), RP 224.0.0.0, flags: sSJP\n  Incoming interface: Null\n  Outgoing interface list: Null\n\n(${source}, ${group}), flags: ${spt}\n  Incoming interface: TwentyFiveGigE1/0/1, RPF nbr 10.255.14.1\n  Outgoing interface list:\n    ${receiverInterface}, Forward/Sparse`;
    }),
    diagnostic('capture', 'receiver', 'Run a fresh stream and capture both source IPs on the receiver port', state => {
      const first = receivesApproved(state);
      const second = receivesAlternate(state);
      const decoded = first ? 'The room display decodes a new frame from the approved encoder.'
        : second ? 'The room display receives the alternate encoder’s test pattern.'
          : 'The display receives no new video frame.';
      return `${receiverInterface} receiver capture to ${group}\n${approvedSource}: ${first ? 120 : 0} packets\n${alternateSource}: ${second ? 120 : 0} packets\n${decoded}`;
    }),
  ],
  checks: [
    check('baseline', 'Record the SSM channel and locate the original join failure', (_state, history) => {
      const edit = history.findIndex(event => event.controlId === 'igmpVersion');
      return observed(edit === -1 ? history : history.slice(0, edit),
        ['plan', 'senders', 'range', 'querier', 'membership', 'capture'], state => state.igmpVersion === '2' && state.subscription === approvedSource);
    }, 'The source is sending, and the group falls within the default SSM range of 232.0.0.0/8. The IGMPv2 querier is up, but the router has no source-specific membership.',
    'Before editing Vlan140, collect the approved channel, live sender count, SSM configuration, querier, membership and failed stream capture.'),
    check('join', 'Verify IGMPv3 INCLUDE and source-specific forwarding on Vlan140', (state, history) =>
      receivesApproved(state) && observed(currentSubscriptionEvidence(history), ['querier', 'membership', 'mroute'], receivesApproved),
    'Vlan140 uses IGMPv3. The receiver’s INCLUDE requests the approved source. Only the source-specific entry has Vlan140 in its outgoing interface list.',
    'Enable IGMPv3 on the receiver SVI and collect fresh querier, membership and multicast route evidence for the approved channel.'),
    check('stream', 'Decode a fresh frame from the approved encoder', (state, history) =>
      receivesApproved(state) && observed(currentSubscriptionEvidence(history), ['capture'], receivesApproved),
    'The room display receives and decodes a fresh frame from the approved encoder.',
    'After restoring the approved subscription, run a fresh receiver capture.'),
    check('exclusion', 'Prove the competing sender is active and its packets stay off Vlan140', (state, history) => {
      const finalChange = history.findLastIndex(event => event.controlId);
      const approvedOnlyWithCompetition = snapshot => competitionOn(snapshot) && receivesApproved(snapshot) && !receivesAlternate(snapshot);
      return approvedOnlyWithCompetition(state) && observed(history.slice(finalChange + 1),
        ['senders', 'mroute', 'capture'], approvedOnlyWithCompetition);
    }, 'Both encoders sent to the group. Only the approved source had a forwarding entry to Vlan140 and appeared in the receiver capture.',
    'Enable the test encoder, then collect fresh first-hop transmitter counts, the group route and receiver capture while both transmitters are active.'),
  ],
  resources: [
    { label: 'Cisco Catalyst 9500 SSM configuration and monitoring', url: 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9500/software/release/17-18/configuration_guide/ip_mcast_rtng/b_1718_ip_mcast_rtng_9500_cg/configuring_ssm.html' },
    { label: 'Cisco IOS XE default SSM address range and IGMPv3', url: 'https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ip-multicast/b-ip-multicast/m_imc_basic_cfg-0.html' },
    { label: 'IGMP compatibility and source-specific subscription behavior', url: 'https://www.rfc-editor.org/rfc/rfc4604.html' },
  ],
});
