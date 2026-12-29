import { check, control, diagnostic, healthyIf, lab, link, node, option as o, patchCable, upIf } from './define.js';

const area = 'Collaboration and voice';

const sharedDeskVoice = state => state.hostMode !== 'single-host';
const pcBehindPhone = state => state.pcLead === 'phone-pc';
const sharedDeskData = state => pcBehindPhone(state) && sharedDeskVoice(state);

const deskPhonePassThrough = lab({
  id: 'desk-phone-pass-through',
  area,
  title: 'Secure a desk phone and workstation on one wall jack',
  kind: 'Change',
  minutes: 9,
  summary: 'Patch a workstation through the phone and give each device its own authenticated session.',
  ticket: 'Set up the new reception workstation behind the Cisco Desk Phone 9800. The assigned desk jack is already connected to the phone. Limit this shared switch port to one authorized phone and one authorized workstation, then verify both services.',
  constraints: [
    'The switch port already uses untagged data VLAN 10, tagged voice VLAN 40, and PoE. Keep these settings and the phone uplink in place.',
    'Cisco ISE returns voice authorization for the phone using its approved MAC authentication bypass (MAB) policy. The workstation uses 802.1X with its corporate certificate.',
    'The bench jack is isolated. Put the workstation on the phone’s PC port for the desk move.',
  ],
  nodes: [
    node('pc', 'RECEPTION-PC', 'Certificate-authenticated workstation'),
    node('phone', 'RECEPTION-PHONE', 'Cisco Desk Phone 9800 with PC passthrough', 'phone9800'),
    node('bench', 'BENCH', 'Isolated staging jack'),
    node('sw', 'ACCESS-1', 'PoE access switch on Gi1/0/14', 'c9300'),
    node('ise', 'ISE', 'Network access authorization', 'ise'),
    node('cucm', 'CUCM', 'Call control', 'cucm'),
  ],
  links: [
    { ...link('pc', 'bench', 'Staging Ethernet'), connected: state => state.pcLead === 'bench' },
    { ...link('pc', 'phone', 'Phone PC passthrough', healthyIf(sharedDeskData)), connected: pcBehindPhone },
    link('phone', 'sw', 'One jack · data and voice VLANs', healthyIf(sharedDeskVoice)),
    link('sw', 'ise', 'RADIUS'),
    link('sw', 'cucm', 'Voice VLAN 40 registration', upIf(sharedDeskVoice)),
  ],
  controls: [
    patchCable('pcLead', 'pc', 'Workstation Ethernet lead', 'bench', 'copper',
      o('bench', 'Isolated bench jack'), o('phone-pc', 'RECEPTION-PHONE PC port')),
    control('hostMode', 'sw', 'Gi1/0/14 host mode', 'multi-auth',
      o('multi-auth', 'Multi-auth · multiple data sessions'),
      o('single-host', 'Single-host · one client only'),
      o('multi-domain', 'Multi-domain · one voice and one data session')),
  ],
  diagnostics: [
    diagnostic('port-map', 'phone', 'Read the two Ethernet port labels', () =>
      'SW: connected to desk jack 14 and receiving PoE. PC: dedicated workstation passthrough port.'),
    diagnostic('policy', 'ise', 'Check both endpoint authorization policies', () =>
      'RECEPTION-PHONE: approved MAB record with device-traffic-class=voice.\nRECEPTION-PC: corporate 802.1X certificate approved in the DATA domain.'),
    diagnostic('sessions', 'sw', 'Read Gi1/0/14 authorization sessions', state => [
      'Voice capability: ' + (sharedDeskVoice(state) ? 'VOICE authorized by MAB, VLAN 40.' : 'Single-host mode does not support the active voice and data design.'),
      'Data session: ' + (sharedDeskData(state) ? 'DATA authorized by 802.1X, VLAN 10.' : 'No authorized workstation session on Gi1/0/14.'),
      'Port capacity: ' + ({'multi-auth': 'One voice session and multiple data sessions.', 'single-host': 'One client.', 'multi-domain': 'One voice session and one data session.'})[state.hostMode],
    ].join('\n')),
  ],
  checks: [
    check('voice', 'Place a test call from reception', sharedDeskVoice,
      'The phone is authorized in VLAN 40, registers, and connects a test call.',
      'Use a host mode that supports the voice domain on the shared port.'),
    check('data', 'Verify the workstation session and staff access', sharedDeskData,
      'RECEPTION-PC authenticates independently through the phone and reaches the staff application from VLAN 10.',
      'Connect the workstation to the phone’s PC port and check the shared port mode.'),
    check('scope', 'Verify the port limits additional data sessions', state => sharedDeskData(state) && state.hostMode === 'multi-domain',
      'The authorized phone and workstation occupy the two domains. The port does not authorize a second data session.',
      'Multi-auth allows multiple authenticated data sessions. Use one session per domain.'),
  ],
  resources: [
    { label: 'Cisco Desk Phone 9800 Series network and PC ports', url: 'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/ip-phones/desk-phone-9800-series-ds.html' },
    { label: 'Cisco Catalyst 9300 port authentication modes', url: 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/26-x/configuration_guide/sec/b_26x_sec_9300_cg/configuring_ieee_802_1x_port_based_authentication/c_information_about_8021x.html' },
  ],
});

const directPair = state => state.navigatorLead === 'direct' && state.navigatorMode === 'controller';
const roomUdpMedia = state => state.mediaRule !== 'blocked';

const roomNavigatorTurnup = lab({
  id: 'room-navigator-turnup',
  area,
  title: 'Commission room controls and verify Webex meeting media',
  kind: 'Change',
  minutes: 10,
  summary: 'Move the Room Navigator to the Room Bar’s PoE controller port and prove audio and video use the approved UDP path.',
  ticket: 'Prepare the training room for a meeting. The Room Bar is registered in Webex, but the Room Navigator is on the temporary setup jack and opens the booking screen. Commission direct local control, then verify a two-way audio and video meeting over UDP.',
  constraints: [
    'Use the Room Bar’s dedicated PoE touch-controller port and select Controller mode in the Navigator pairing wizard.',
    'Keep the Room Bar’s external LAN connected. Existing HTTPS signaling and TLS media fallback remain available.',
    'Use the approved Webex media destination list from the change record. The rooms VLAN must still deny UDP to other external destinations.',
  ],
  nodes: [
    node('navigator', 'ROOM-NAV', 'Cisco Room Navigator', 'room-navigator'),
    node('stage', 'SETUP', 'Temporary PoE staging jack'),
    node('bar', 'ROOM-BAR', 'Room endpoint on rooms VLAN 60', 'room-bar'),
    node('edge', 'ROOM-EGRESS', 'Rooms internet egress policy', 'sf1200'),
    node('cloud', 'WEBEX', 'Cloud registration and media', 'webex-meetings'),
  ],
  links: [
    { ...link('navigator', 'stage', 'Staging PoE', () => 'degraded'), connected: state => state.navigatorLead === 'staging' },
    { ...link('navigator', 'bar', 'Direct controller PoE', healthyIf(directPair)), connected: state => state.navigatorLead === 'direct' },
    link('bar', 'edge', 'External LAN · rooms VLAN 60'),
    link('edge', 'cloud', 'HTTPS signaling'),
    link('edge', 'cloud', 'UDP media', upIf(roomUdpMedia)),
  ],
  controls: [
    patchCable('navigatorLead', 'navigator', 'Room Navigator Ethernet lead', 'staging', 'copper',
      o('staging', 'Temporary PoE setup jack'), o('direct', 'ROOM-BAR touch-controller PoE port')),
    control('navigatorMode', 'navigator', 'Navigator setup mode', 'booking',
      o('booking', 'Room Booking'), o('controller', 'Controller')),
    control('mediaRule', 'edge', 'UDP media egress from VLAN 60', 'blocked',
      o('blocked', 'Deny direct media UDP'),
      o('approved', 'Permit UDP to approved Webex media services'),
      o('any', 'Permit UDP to any external destination')),
  ],
  diagnostics: [
    diagnostic('pairing', 'navigator', 'Read controller power and pairing status', state => {
      if (state.navigatorLead === null) return 'No power. Connect the PoE lead.';
      if (state.navigatorLead === 'staging') return 'Powered by the staging switch. The direct connection to ROOM-BAR is absent.';
      return directPair(state) ? 'Powered and paired to ROOM-BAR in Controller mode.' : 'Direct Room Bar power is present. The panel is still in Room Booking mode.';
    }),
    diagnostic('meeting', 'bar', 'Inspect a two-way meeting and check transport', state =>
      'Webex registration is healthy over HTTPS. Remote audio and video are available over ' +
      (roomUdpMedia(state) ? 'UDP.' : 'TLS fallback. Direct UDP media checks timed out.')),
    diagnostic('scope-log', 'edge', 'Compare approved media and arbitrary UDP probes', state =>
      'Approved Webex media UDP: ' + (roomUdpMedia(state) ? 'permitted.' : 'denied.') +
      '\nOther external UDP: ' + (state.mediaRule === 'any' ? 'permitted.' : 'denied.')),
  ],
  checks: [
    check('local-control', 'Start a meeting from the locally paired Navigator', directPair,
      'The Navigator controls ROOM-BAR over its dedicated local PoE connection.',
      'Confirm the direct controller lead and choose Controller mode in the pairing wizard.'),
    check('udp', 'Verify two-way audio and video using direct Webex UDP media', roomUdpMedia,
      'The Room Bar’s meeting reports UDP in both directions while cloud signaling remains healthy.',
      'The Room Bar can register and use TLS fallback without the preferred UDP path. Check rooms egress.'),
    check('scope', 'Verify arbitrary external UDP is still denied', state => state.mediaRule === 'approved',
      'Approved Webex media passes and unrelated external UDP is denied.',
      'Limit the egress change to the approved Webex media destinations and services.'),
  ],
  resources: [
    { label: 'Cisco Room Navigator direct and network pairing', url: 'https://www.cisco.com/c/en/us/support/docs/collaboration-endpoints/webex-room-navigator/217265-how-to-setup-a-webex-room-navigator.html' },
    { label: 'Cisco Room Bar network and controller ports', url: 'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/webex-room-series/webex-room-bar-ds.html' },
    { label: 'Cisco Webex signaling and media requirements', url: 'https://help.webex.com/article/WBX000028782' },
  ],
});

const branchToHqAudio = state => state.rtpPolicy === 'site-pair' || state.rtpPolicy === 'any';
const voiceFaultMeasured = (_, history) => ['signaling', 'hq-stream', 'acl-hits'].every(id =>
  history.some(event => event.diagnosticId === id && event.state.rtpPolicy === 'signal-only'));

const oneWayCallAudio = lab({
  id: 'one-way-call-audio',
  area,
  title: 'Restore one-way audio on a connected call',
  level: 'Professional',
  minutes: 9,
  summary: 'Compare working SIP call setup with the separate endpoint-to-endpoint RTP path.',
  ticket: 'Calls between HQ and the branch ring, answer, and stay connected. Branch users hear HQ, but HQ hears silence. Record the SIP trace, HQ stream counters, and branch ACL hits with the fault present. Restore the missing media path and keep the voice and staff networks separated.',
  constraints: [
    'This internal call uses Unified Communications Manager for signaling and direct RTP between phones. No media resource is inserted in the call.',
    'The negotiated HQ receiver port is UDP 24006 in the ticket’s approved media range. The approved exception covers branch voice 10.60.40.0/24 to HQ voice 10.50.40.0/24.',
    'Keep the existing signaling permit and return path. Change only the inbound ACL on the branch voice interface.',
  ],
  nodes: [
    node('hq', 'HQ-PHONE', 'HQ voice VLAN endpoint', 'phone9800'),
    node('br', 'BR-PHONE', 'Branch voice VLAN endpoint', 'phone9800'),
    node('brRoute', 'BR-VOICE-GW', 'Branch voice interface ACL', 'c8300'),
    node('call', 'CUCM', 'Unified Communications Manager call control', 'cucm'),
    node('staff', 'HQ-STAFF', 'Unrelated staff subnet'),
  ],
  links: [
    link('br', 'brRoute', 'Branch voice VLAN'),
    link('brRoute', 'call', 'Branch SIP signaling'),
    link('call', 'hq', 'HQ SIP signaling'),
    link('brRoute', 'hq', 'RTP · Branch to HQ', upIf(branchToHqAudio)),
    link('hq', 'brRoute', 'RTP · HQ to Branch stays up'),
    link('brRoute', 'staff', 'Unrelated traffic probe', upIf(state => state.rtpPolicy === 'any')),
  ],
  controls: [
    control('rtpPolicy', 'brRoute', 'Branch voice inbound ACL', 'signal-only',
      o('signal-only', 'Existing SIP permit · deny direct media'),
      o('cucm-only', 'Existing SIP permit · permit media to CUCM'),
      o('site-pair', 'Existing SIP permit · approved RTP to HQ voice only'),
      o('any', 'Existing SIP permit · permit all UDP to HQ')),
  ],
  diagnostics: [
    diagnostic('signaling', 'call', 'Read the answered call’s SIP trace', () =>
      'The call completed INVITE, 200 OK, and ACK. The agreed media endpoints are BR-PHONE and HQ-PHONE. HQ receives on UDP 24006.'),
    diagnostic('hq-stream', 'hq', 'Read both directions of the HQ stream', state =>
      'HQ transmitted 420 RTP packets. HQ received ' + (branchToHqAudio(state) ? '420' : '0') +
      ' RTP packets. Branch receives the HQ stream.'),
    diagnostic('acl-hits', 'brRoute', 'Check branch ACL hits for the negotiated media', state =>
      'Branch voice 10.60.40.21 → HQ voice 10.50.40.22 UDP/24006: ' + (branchToHqAudio(state) ? 'permitted.' : 'denied.') +
      '\nBranch voice → HQ staff UDP probe: ' + (state.rtpPolicy === 'any' ? 'permitted.' : 'denied.')),
  ],
  checks: [
    check('baseline', 'Record the failed media direction alongside working call setup', voiceFaultMeasured,
      'The SIP trace, HQ stream counters, and branch ACL hits identify a connected call with missing Branch-to-HQ RTP.',
      'With the original policy in effect, inspect CUCM signaling, HQ stream counters, and the branch ACL.'),
    check('audio', 'Verify speech in both directions on the endpoint call', branchToHqAudio,
      'Both phones receive RTP and the connected call has two-way audio.',
      'The media destination is the receiving HQ phone. Confirm the ACL permits its negotiated RTP.'),
    check('scope', 'Verify the staff network remains outside the media permit', state => state.rtpPolicy === 'site-pair',
      'The scoped RTP exception restores the approved voice path and the HQ staff probe is still denied.',
      'Scope the RTP exception to the approved HQ voice subnet and media range.'),
  ],
  resources: [
    { label: 'Cisco Unified Communications Manager one-way voice troubleshooting', url: 'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cucm/trouble/12_5_1/cucm_b_troubleshooting-guide-1251/cucm_b_troubleshooting-guide-1251_chapter_0100.html' },
    { label: 'Cisco collaboration troubleshooting examples for one-way audio', url: 'https://community.cisco.com/t5/collaboration-knowledge-base/how-to-troubleshoot-one-way-no-audio-issues/ta-p/3164442' },
  ],
});

export const collaborationLabs = [deskPhonePassThrough, roomNavigatorTurnup, oneWayCallAudio];
