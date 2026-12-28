import { check, control, diagnostic, lab, link, node, option as o, patchCable } from './define.js';

function deskPortStatus(state, history) {
  if (state.admin === 'down') return 'administratively down';

  // BPDU Guard latches the port even if the device that sent the BPDU has been disconnected.
  let admin = 'up';
  let guard = 'on';
  let attachment = 'bridge';
  let errorDisabled = true;
  for (const {controlId, value} of history) {
    switch (controlId) {
      case 'attachment':
        attachment = value;
        break;
      case 'guard':
        guard = value;
        break;
      case 'admin':
        admin = value;
        if (admin === 'up') errorDisabled = false;
        break;
    }
    if (admin === 'up' && guard === 'on' && attachment === 'bridge') errorDisabled = true;
  }
  if (errorDisabled) return 'err-disabled';
  return state.attachment === null ? 'notconnect' : 'connected';
}

const deskPortUp = (state, history) => deskPortStatus(state, history) === 'connected';
const deskLinkStatus = (state, history) => deskPortUp(state, history) ? 'up' : 'down';

const bpduGuardRecovery = lab({
  id: 'bpdu-guard-recovery', area: 'Campus switching', title: 'Recover a desk port shut down by BPDU Guard',
  summary: 'Read the err-disable cause, remove the unexpected bridge, and recover the protected edge port.',
  ticket: 'WS-23 lost network access just after a desk move. Restore VLAN 23 through the authorized desk jack on ASW-23 Gi1/0/23. Read the switch log while the interface is error-disabled and leave the edge protection in service.',
  constraints: [
    'Only WS-23 is authorized on the desk jack. The approved path is a direct patch from the desk jack to its NIC.',
    'Gi1/0/23 uses manual error recovery. Keep PortFast and BPDU Guard enabled on this access port.',
  ],
  level: 'Associate', minutes: 10,
  nodes: [
    node('pc', 'WS-23', 'Workstation and approved desk NIC'),
    node('bridge', 'DESK-SW', 'Unapproved desktop bridge'),
    node('sw', 'ASW-23', 'Campus access switch'),
    node('gw', 'VLAN 23 GW', 'Campus gateway'),
  ],
  links: [
    {...link('pc', 'bridge', 'Temporary desk jumper'), connected: state => state.attachment === 'bridge'},
    {...link('bridge', 'sw', 'Desk run to Gi1/0/23', deskLinkStatus), connected: state => state.attachment === 'bridge'},
    {...link('pc', 'sw', 'Direct desk run to Gi1/0/23', deskLinkStatus), connected: state => state.attachment === 'workstation'},
    link('sw', 'gw', 'Existing VLAN 23 uplink'),
  ],
  controls: [
    patchCable('attachment', 'pc', 'Desk jack patch', 'bridge', 'copper',
      o('bridge', 'DESK-SW uplink'), o('workstation', 'WS-23 NIC')),
    control('admin', 'sw', 'Gi1/0/23 administrative state', 'up',
      o('up', 'Enabled (no shutdown)'), o('down', 'Shutdown')),
    control('guard', 'sw', 'Gi1/0/23 BPDU Guard', 'on',
      o('on', 'Enabled'), o('off', 'Disabled')),
  ],
  diagnostics: [
    diagnostic('port-log', 'sw', 'Read Gi1/0/23 status and last error', (state, history) => {
      const status = deskPortStatus(state, history);
      return 'Gi1/0/23: ' + status + ', access VLAN 23. BPDU Guard: ' + state.guard + '.' +
        '\nLast protection event: received a spanning-tree BPDU on Gi1/0/23. Cause: bpduguard.';
    }),
    diagnostic('trace', 'pc', 'Trace the desk patch lead', state => ({
      bridge: 'Wall jack D23 goes to DESK-SW. A second jumper connects WS-23 to DESK-SW.',
      workstation: 'Wall jack D23 goes directly to WS-23. DESK-SW is disconnected from the campus port.',
    })[state.attachment] ?? 'The desk run is disconnected from both devices.'),
  ],
  checks: [
    check('cause', 'Record the original BPDU Guard fault', (_state, history) => history.some(event =>
      event.diagnosticId === 'port-log' && event.state.attachment === 'bridge' && event.state.guard === 'on' && event.state.admin === 'up'),
    'The switch log records a BPDU on the edge port while the desktop bridge is attached.',
    'Collect the switch event with DESK-SW attached and BPDU Guard active. The port should be enabled administratively.'),
    check('service', 'Renew the lease and reach the VLAN 23 gateway', deskPortUp,
      'WS-23 is online in VLAN 23 and the gateway responds.',
      'With a valid desk patch in place, cycle Gi1/0/23 through shutdown and no shutdown.'),
    check('policy', 'Verify the desk has a protected direct patch',
      state => state.attachment === 'workstation' && state.guard === 'on',
      'WS-23 connects directly and BPDU Guard remains enabled.',
      'Use the workstation NIC as the desk jack endpoint and retain BPDU Guard.'),
  ],
  resources: [
    {label: 'Cisco Catalyst 9300 BPDU Guard behavior', url: 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-17/configuration_guide/lyr2/b_1717_lyr2_9300_cg/configuring_optional_spanning_tree_features.html'},
    {label: 'Cisco err-disable diagnosis and manual recovery', url: 'https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol/69980-errdisable-recovery.html'},
  ],
});

function kioskRetries(state) {
  if (state.radio === 'off') return null;
  if (state.radio === '11') return 16;
  return state.av === 'wireless' ? 31 : 4;
}

const wifiSpectrumInterference = lab({
  id: 'wifi-spectrum-interference', area: 'Wireless', title: 'Find what is interfering with the lobby Wi-Fi',
  summary: 'Compare a wired probe, WLAN retries, and a spectrum observation during the same event.',
  ticket: 'The 2.4 GHz check-in kiosks stutter during meetings. The wired check-in desk uses the same application. Capture evidence while the fault is present, restore the kiosk retry rate below 10%, and keep the lobby display usable.',
  constraints: [
    'The kiosks support 2.4 GHz only. The surveyed channel plan has occupied cells on channels 1 and 11.',
    'The AV team has approved a wired replacement for the legacy video sender. The scheduled display feed must remain available.',
  ],
  level: 'Professional', minutes: 10,
  nodes: [
    node('kiosk', 'KIOSK', '2.4 GHz wireless client'),
    node('ap', 'AP-LOBBY', 'Access point with spectrum analysis'),
    node('av', 'AV-SENDER', 'Lobby display feed'),
    node('wired', 'WIRED-DESK', 'Wired client on the same application'),
    node('app', 'CHECK-IN', 'Check-in application server'),
  ],
  links: [
    link('kiosk', 'ap', 'Kiosk radio path', state => {
      const retries = kioskRetries(state);
      return retries === null ? 'down' : retries < 10 ? 'up' : 'degraded';
    }),
    link('ap', 'app', 'Campus wired path'),
    link('wired', 'app', 'Wired comparison path'),
    {...link('av', 'ap', 'Overlapping RF energy', () => 'degraded'), connected: state => state.av === 'wireless'},
  ],
  controls: [
    control('radio', 'ap', 'Lobby 2.4 GHz radio', '6',
      o('6', 'Keep surveyed channel 6 at 20 MHz'), o('11', 'Move to occupied channel 11'), o('off', 'Disable 2.4 GHz')),
    control('av', 'av', 'Video path for the lobby display', 'wireless',
      o('wireless', 'Legacy wireless sender'), o('wired', 'Approved wired video feed'), o('off', 'Turn off the display feed')),
  ],
  diagnostics: [
    diagnostic('spectrum', 'ap', 'Read the onsite 2.4 GHz spectrum capture', state => state.av === 'wireless'
      ? 'Channel 6 shows a sustained non-802.11 video sender signature while the lobby display is active. Nearby AP beacons appear separately on channels 1 and 11.'
      : 'The video sender signature has disappeared from channel 6. Existing APs still use channels 1 and 11.'),
    diagnostic('wired-probe', 'wired', 'Run wired and kiosk application probes', state => {
      const retries = kioskRetries(state);
      return 'Wired desk: no loss and normal application response. Kiosk: ' +
        (retries === null ? 'no association.' : '–59 dBm with ' + retries + '% transmit retries.');
    }),
    diagnostic('source', 'av', 'Read Facilities video activity', state => ({
      wireless: 'The old 2.4 GHz video sender transmits during the reported interruptions.',
      wired: 'The display is receiving its scheduled feed over the new cable.',
      off: 'There is no video feed to the display.',
    })[state.av]),
  ],
  checks: [
    check('evidence', 'Correlate retry spikes with spectrum and wired evidence', (_state, history) =>
      history.some(event => event.diagnosticId === 'spectrum' && event.state.av === 'wireless') &&
      history.some(event => event.diagnosticId === 'wired-probe' && event.state.av === 'wireless' && event.state.radio === '6'),
    'The original spectrum capture shows non-Wi-Fi energy. The wired application probe succeeds while the kiosk has high retries.',
    'Capture spectrum and run the wired versus kiosk comparison while the wireless video sender and channel 6 are active.'),
    check('kiosk-service', 'Serve the 2.4 GHz kiosks below 10% retries', state => kioskRetries(state) === 4,
      'Kiosks stay on channel 6 and transmit retries fall to 4%.',
      'Keep kiosk Wi-Fi on the surveyed channel and remove the competing radio transmission.'),
    check('display-service', 'Verify the display still plays its scheduled feed', state => state.av !== 'off',
      'The scheduled display feed remains available.',
      'Use the approved wired feed to keep display service after turning off the legacy transmitter.'),
  ],
  resources: [
    {label: 'Cisco Catalyst 9800 Spectrum Intelligence and interference types', url: 'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/26-1/configuration-guide/wl-26-1-cg/spect-intelli/spectrum-intelligence.html'},
  ],
});

const newRadiusAccepted = state => state.trust === 'skip' ||
  (['new', 'overlap'].includes(state.trust) && state.chain === 'approved');
const oldRadiusAccepted = state => state.trust !== 'new';

const eapTlsServerRotation = lab({
  id: 'eap-tls-server-rotation', area: 'Security and identity', title: 'Recover EAP-TLS after a RADIUS certificate change',
  summary: 'Inspect what ISE presents and stage trust for both certification authorities during a phased rollout.',
  ticket: 'Managed endpoints reject ISE-NEW after an EAP server certificate change. Restore mutual EAP-TLS authentication to both ISE nodes for the duration of the migration and verify that the client rejects a test certificate with an unapproved server name.',
  constraints: [
    'Both ISE nodes can receive requests during the change. The older node still uses the old approved root.',
    'The endpoint identity certificate, network path, and RADIUS authorization stay in service. Validate certificate chains and configured RADIUS DNS names on clients.',
  ],
  level: 'Professional', kind: 'Change', minutes: 11,
  nodes: [
    node('pc', 'PILOT-PC', 'Managed 802.1X supplicant'),
    node('sw', 'ASW-PILOT', '802.1X authenticator'),
    node('new', 'ISE-NEW', 'RADIUS server using the new CA'),
    node('old', 'ISE-OLD', 'RADIUS server using the old CA'),
  ],
  links: [
    link('pc', 'sw', '802.1X port', state => newRadiusAccepted(state) && oldRadiusAccepted(state) ? 'up' : 'degraded'),
    link('sw', 'new', 'RADIUS on the new node'),
    link('sw', 'old', 'RADIUS on the old node'),
  ],
  controls: [
    control('trust', 'pc', 'Managed supplicant trust policy', 'old',
      o('old', 'Old CA root and approved server names'), o('new', 'New CA root and approved server names'),
      o('overlap', 'Both approved CA roots and server names'), o('skip', 'Skip server validation')),
    control('chain', 'new', 'ISE-NEW server certificate presentation', 'leaf',
      o('leaf', 'ise-new.campus.example leaf only'),
      o('wrong-name', 'Approved chain for staging.campus.example'),
      o('approved', 'ise-new.campus.example leaf and required intermediate')),
  ],
  diagnostics: [
    diagnostic('exchange', 'new', 'Inspect the ISE-NEW EAP exchange', state => {
      const chain = {
        leaf: 'SAN ise-new.campus.example. Certificate message contains the leaf only.',
        'wrong-name': 'SAN staging.campus.example. Certificate message includes the issuing intermediate.',
        approved: 'SAN ise-new.campus.example. Certificate message includes the issuing intermediate.',
      }[state.chain];
      return 'ISE-NEW receives the RADIUS Access-Request. ' + chain + ' Result: ' +
        (newRadiusAccepted(state) ? 'client identity accepted.' : 'client halts during server certificate validation.');
    }),
    diagnostic('profile', 'pc', 'Read the pilot client trust profile', state => ({
      old: 'Trust anchor: old CA root. The new CA is missing from the pilot profile.',
      new: 'Trust anchor: new CA root. ISE-OLD will fail validation while it presents its old certificate.',
      overlap: 'Trust anchors: old and new CA roots. Allowed DNS names: ise-old.campus.example and ise-new.campus.example.',
      skip: 'The profile allows a server certificate without checking its CA or name.',
    })[state.trust]),
  ],
  checks: [
    check('new-node', 'Authenticate through ISE-NEW', newRadiusAccepted,
      'ISE-NEW accepts the managed client certificate and returns the approved access policy.',
      'Check the server DNS name, the intermediate sent in EAP, and the client’s trusted root.'),
    check('old-node', 'Authenticate through ISE-OLD during the overlap', oldRadiusAccepted,
      'The approved access policy is available through ISE-OLD during the migration.',
      'Keep the old approved CA root in the client profile during the overlap.'),
    check('reject', 'Reject the test certificate with an unapproved DNS name', state => state.trust !== 'skip',
      'Server certificate validation rejects the alternate test name.',
      'Use the configured CA roots and allowed RADIUS server names to validate the server.'),
  ],
  resources: [
    {label: 'Cisco ISE EAP-TLS certificate configuration and troubleshooting', url: 'https://www.cisco.com/c/en/us/support/docs/security/identity-services-engine/214975-configure-eap-tls-authentication-with-is.html'},
    {label: 'RFC 9190 guidance on EAP server identity', url: 'https://www.rfc-editor.org/rfc/rfc9190.html#section-2.2'},
  ],
});

const dropsDuringBackup = state => state.jobs === 'overlap';

const egressMicroburst = lab({
  id: 'egress-microburst', area: 'Network operations', title: 'Find the egress microburst that average polling misses',
  summary: 'Correlate interface errors, queue drops, and short bursts from two synchronized jobs.',
  ticket: 'Interactive storage sessions stall whenever two scheduled jobs begin. The 10 Gb/s output interface averages 22% utilization. Show what happens at millisecond scale, remove the queue drops, and prove both backups still complete inside the approved window.',
  constraints: [
    'The output interface, optics, and forwarding policy are under a change freeze.',
    'Storage approved separate start slots so that both jobs can complete within the current window.',
  ],
  level: 'Professional', minutes: 12,
  nodes: [
    node('backup', 'BACKUP', 'Backup scheduler and workload sources'),
    node('sw', 'AGG-SW', 'Catalyst aggregation switch'),
    node('array', 'ARRAY', 'Storage and application sessions'),
    node('collector', 'PERF-COLLECTOR', 'Approved queue and ingress capture tooling'),
  ],
  links: [
    link('backup', 'sw', 'Parallel backup ingress paths'),
    link('sw', 'array', '10 Gb/s egress', state => dropsDuringBackup(state) ? 'degraded' : 'up'),
    link('sw', 'collector', 'Out-of-band measurements'),
  ],
  controls: [
    control('sample', 'collector', 'Observation window', '5m',
      o('5m', 'Five-minute utilization only'), o('ms', 'Millisecond ingress capture and egress queue counters')),
    control('jobs', 'backup', 'Backup schedule', 'overlap',
      o('overlap', 'Start both jobs together'), o('stagger', 'Stagger both jobs within the approved window'),
      o('paused', 'Pause the second backup')),
  ],
  diagnostics: [
    diagnostic('counters', 'sw', 'Compare CRC and output discard deltas', state => dropsDuringBackup(state)
      ? 'Link up at 10 Gb/s. No new CRC input errors. Egress discard counter rises when backups start.'
      : 'Link up at 10 Gb/s. No new input CRC errors or egress discards during the replay.'),
    diagnostic('sample', 'collector', 'Replay the queue and ingress measurement', state => {
      if (state.sample === '5m') return 'The five-minute average is below link capacity. This view has no information about individual bursts.';
      if (dropsDuringBackup(state)) return 'Backup streams offer 7 Gb/s each for the same 4 ms, plus 1 Gb/s of foreground traffic. Aggregate ingress demand hits 15 Gb/s. Excess data over this burst exceeds the 1 MB of free egress buffer.';
      return 'The busiest observed interval is 8 Gb/s including foreground traffic. Egress discard delta is zero.';
    }),
    diagnostic('jobs', 'backup', 'Read the window completion report', state => state.jobs === 'paused'
      ? 'Backup A completed. Backup B was paused and missed the window.'
      : 'Both backups complete this window. Their start slots are ' + (state.jobs === 'stagger' ? 'separate.' : 'synchronized.')),
  ],
  checks: [
    check('evidence', 'Show that a short burst filled the output queue', (_state, history) =>
      history.some(event => event.diagnosticId === 'sample' && event.state.sample === 'ms' && dropsDuringBackup(event.state)) &&
      history.some(event => event.diagnosticId === 'counters' && dropsDuringBackup(event.state)),
    'The original ingress capture shows 15 Gb/s of offered load. Output discards rise and input CRC stays flat.',
    'Sample at millisecond resolution and read the interface counters while both backups are starting together.'),
    check('drops', 'Replay backup startup without new output discards', state => !dropsDuringBackup(state),
      'Peak offered load stays under 10 Gb/s at startup. No new output discards.',
      'Prevent both demand spikes from reaching the same egress queue at once.'),
    check('backups', 'Complete both backup jobs in the approved window', state => state.jobs !== 'paused',
      'Both backup jobs run to completion inside the approved window.',
      'Keep the second backup in the schedule and use separate approved start slots.'),
  ],
  resources: [
    {label: 'Cisco Catalyst 9000 output drops and microburst capture', url: 'https://www.cisco.com/c/en/us/support/docs/switches/catalyst-9600-series-switches/220491-understand-output-drops-on-high-speed-in.html'},
  ],
});

export const dailyOperationsLabs = [bpduGuardRecovery, wifiSpectrumInterference, eapTlsServerRotation, egressMicroburst];
