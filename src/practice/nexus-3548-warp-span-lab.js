import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const warpGuide = 'https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus3548/105x/configuration/system-mgmt/cisco-nexus-3548-switch-nx-os-system-management-configuration-guide-105x/m-configuring-warp-span.html';
const destinationPorts = [33, 34, 35];
const analyzerPort = destinationPorts[0];
const sourcePort = 36;
const group = '9';
const portControl = port => 'warpPort' + port;
const portName = port => 'Eth1/' + port;
const monitorPort = (state, port) => state[portControl(port)].endsWith('-monitor');
const enabledPort = (state, port) => state[portControl(port)].startsWith('up-');
const groupPrepared = state => destinationPorts.every(port => monitorPort(state, port) && enabledPort(state, port));
const sessionUp = state => state.warpGroup === group && state.warpSession === 'enabled';
const copiesToAnalyzer = state => sessionUp(state) && state.analyzerLead === 'approved' && enabledPort(state, analyzerPort) && monitorPort(state, analyzerPort);

function showWarp(state) {
  if (state.warpSession === 'absent') return 'No Warp SPAN session is configured.';
  const destinations = state.warpGroup === group ? destinationPorts.map(portName).join(' ') : '';
  return [
    'session warp',
    '---------------',
    'type : local',
    'state : ' + (sessionUp(state) ? 'up' : 'down'),
    'source intf :',
    '    rx : ' + portName(sourcePort),
    '    tx :',
    '    both :',
    'source VLANs :',
    '    rx :',
    'destination ports : ' + destinations,
  ].join('\n');
}

function showPortConfig(state, port) {
  if (port === sourcePort) return 'interface Ethernet1/36\n  description LAB-CLIENT\n  switchport\n  switchport access vlan 240\n  no shutdown';
  return [
    'interface Ethernet1/' + port,
    '  description RESERVED-WARP-9',
    '  switchport',
    ...(monitorPort(state, port) ? ['  switchport monitor'] : []),
    '  ' + (enabledPort(state, port) ? 'no shutdown' : 'shutdown'),
  ].join('\n');
}

function openConsole(hostname, api) {
  let mode = 'exec';
  let selected = [];
  function prompt() {
    const suffix = { exec: '#', config: '(config)#', interfaces: selected.length > 1 ? '(config-if-range)#' : '(config-if)#', monitor: '(config-monitor)#' };
    return hostname + suffix[mode];
  }

  function applyToPorts(command) {
    const state = api.state();
    if (command === 'no switchport monitor' && state.warpGroup === group) return '% Remove destination group 9 before returning its interfaces to switching.';
    for (const port of selected) {
      const monitor = command.endsWith('switchport monitor') ? command === 'switchport monitor' : monitorPort(state, port);
      const enabled = command.endsWith('shutdown') ? command === 'no shutdown' : enabledPort(state, port);
      api.apply(portControl(port), (enabled ? 'up' : 'down') + (monitor ? '-monitor' : '-switching'));
    }
    return '';
  }

  function interpret(command) {
    if (command === '?' || command === 'help') {
      const help = {
        exec: 'show monitor session warp\nshow running-config interface ethernet 1/<port>\nconfigure terminal',
        config: 'interface ethernet 1/33-35\nmonitor session warp\nshow monitor session warp\nend',
        interfaces: 'switchport monitor\nno switchport monitor\nno shutdown\nshutdown\nexit\nend',
        monitor: 'no shutdown\nshutdown\ndestination group 9\nno destination group 9\nshow monitor session warp\nexit\nend',
      };
      return help[mode];
    }
    const read = command.startsWith('do ') ? command.slice(3) : command;
    if (['show monitor session warp', 'show monitor session all'].includes(read)) return api.inspect('warp-state');
    const configPort = /^(?:show running-config|show run) interface (?:ethernet|eth|e)\s*1\/(3[3-6])$/.exec(read)?.[1];
    if (configPort) return api.inspect('running-' + configPort);
    if (mode === 'exec' && ['configure terminal', 'conf t', 'config t'].includes(command)) {
      mode = 'config';
      return '';
    }
    if (command === 'end' || command === 'exit') {
      mode = command === 'end' || mode === 'config' ? 'exec' : 'config';
      return '';
    }
    const range = mode === 'config' && /^(?:interface|int) (?:range )?(?:ethernet|eth|e)\s*1\/(\d+)(?:\s*-\s*(?:1\/)?(\d+))?$/.exec(command);
    if (range) {
      const start = Number(range[1]);
      const finish = Number(range[2] ?? range[1]);
      if (start < 33 || finish > 35 || start > finish) return '% Change scope allows only reserved Ethernet1/33–35. Ethernet1/36 is the live fixed source.';
      selected = destinationPorts.filter(port => port >= start && port <= finish);
      mode = 'interfaces';
      return '';
    }
    if (mode === 'interfaces' && ['switchport monitor', 'no switchport monitor', 'shutdown', 'no shutdown'].includes(command)) return applyToPorts(command);
    if (mode === 'config' && command === 'monitor session warp') {
      if (api.state().warpSession === 'absent') api.apply('warpSession', 'shutdown');
      mode = 'monitor';
      return '';
    }
    if (mode === 'monitor') {
      if (command === 'no shutdown' || command === 'shutdown') {
        api.apply('warpSession', command === 'no shutdown' ? 'enabled' : 'shutdown');
        return '';
      }
      if (command === 'no destination group 9') {
        api.apply('warpGroup', 'none');
        return '';
      }
      const requested = /^destination group (\d+)$/.exec(command)?.[1];
      if (requested) {
        if (requested === '10') return '% Group 10 contains live Ethernet1/37 through Ethernet1/40. The approved destination is group 9.';
        if (requested !== group) return '% The destination group is outside the approved change.';
        const state = api.state();
        if (!destinationPorts.every(port => enabledPort(state, port))) return 'ERROR: Cannot configure group with member interfaces in admin DOWN state';
        if (!groupPrepared(state)) return '% All three destination interfaces must be in switchport monitor mode.';
        api.apply('warpGroup', group);
        return '';
      }
      if (command.startsWith('source ')) return '% Warp SPAN source is fixed to ingress Ethernet1/36.';
    }
    return '% Command unavailable in this configuration context. Type ? for help.';
  }

  return { prompt, interpret };
}

function currentEvidence(history) {
  return history.slice(history.findLastIndex(event => event.controlId) + 1);
}

function hasReadings(history, ...ids) {
  return ids.every(id => history.some(event => event.diagnosticId === id));
}

function captureAfterProbe(history) {
  const probe = history.findLastIndex(event => event.diagnosticId === 'live-probe');
  return probe >= 0 && hasReadings(history.slice(probe + 1), 'analyzer-capture');
}

function readBaselineCapture(history) {
  return history.some((event, index) => event.diagnosticId === 'analyzer-capture' &&
    event.state?.warpGroup === 'none' && hasReadings(currentEvidence(history.slice(0, index)), 'live-probe'));
}

function marker(history, next = 0) {
  return 'WARP-' + String(history.filter(event => event.diagnosticId === 'live-probe').length + next).padStart(2, '0');
}

export const nexus3548WarpSpanLab = lab({
  id: 'nexus-3548-warp-span', area: 'Installed Nexus 3000 operations', level: 'Professional', kind: 'Change', minutes: 12,
  title: 'Mirror a live flow with Nexus 3548 Warp SPAN',
  summary: 'Patch an analyzer into a reserved Warp SPAN group and verify the copied ingress frames alongside live Ethernet forwarding.',
  ticket: 'The latency team needs a local copy of synthetic test requests entering a Nexus 3548-XL. The application already responds. Identify the fixed source and reserved destination group, patch the analyzer, and enable the mirror without changing the application path.',
  constraints: [
    'The Nexus 3548-XL uses NX-OS 10.5(4)M in normal forwarding mode. Warp SPAN copies frames as they enter 10 GbE Ethernet1/36. Its source and ingress direction are fixed.',
    'Use only reserved group 9, Ethernet1/33–35. All three ports must be in monitor mode and administratively up before group assignment. The analyzer uses tested 10 GbE fiber on Ethernet1/33.',
    'Group 10 includes live application and reference links. Reserve the analyzer for synthetic traffic, and leave source, application and reference cabling in service.',
  ],
  nodes: [
    node('switch', 'NEXUS 3548-XL', 'N3K-C3548P-XL · 10 GbE Warp SPAN in NX-OS 10.5(4)M', 'n3k-c3548p-xl'),
    node('source', 'LAB CLIENT', 'Synthetic marker generator on VLAN 240 · Ethernet1/36'),
    node('app', 'PILOT APPLICATION', 'Live application on Ethernet1/37 · returns each marker response'),
    node('analyzer', 'PACKET ANALYZER', 'Receive-only capture port with a tested 10 GbE fiber lead'),
    node('reference', 'REFERENCE APPLICATION', 'Independent service transaction across Ethernet1/38 and Ethernet1/39'),
  ],
  links: [
    link('source', 'switch', 'Ethernet1/36 · existing VLAN 240 ingress'),
    link('switch', 'app', 'Ethernet1/37 · existing application link'),
    { ...link('switch', 'analyzer', '10 GbE receive-only analyzer fiber', upIf(copiesToAnalyzer)), connected: state => state.analyzerLead !== 'park' && state.analyzerLead !== null },
    link('switch', 'reference', 'Ethernet1/38 and 1/39 · independent VLAN 248 traffic'),
  ],
  controls: [
    patchCable('analyzerLead', 'switch', 'Analyzer jumper · move the switch end', 'park', 'fiber',
      option('park', 'PARK-33 · passive parking point'),
      option('approved', 'Ethernet1/33 · approved group 9 output'),
      option('bench', 'Ethernet1/41 · isolated 10 GbE bench port')),
    ...destinationPorts.map(port => ({ ...control(portControl(port), 'switch', portName(port) + ' role and admin state',
      port === 33 ? 'up-switching' : 'down-switching', option('up-switching', 'Up, normal switching'), option('down-switching', 'Down, normal switching'),
      option('up-monitor', 'Up, monitor'), option('down-monitor', 'Down, monitor')), consoleOnly: true })),
    { ...control('warpSession', 'switch', 'Warp SPAN session', 'absent',
      option('absent', 'Absent'), option('shutdown', 'Shut'), option('enabled', 'Enabled')), consoleOnly: true },
    { ...control('warpGroup', 'switch', 'Warp SPAN destination group', 'none',
      option('none', 'No destination group'), option(group, 'Group 9')), consoleOnly: true },
  ],
  consoles: { switch: { label: 'NX-OS', hint: 'show monitor session warp', openSession: openConsole } },
  diagnostics: [
    diagnostic('port-inventory', 'switch', 'Read the physical patch plan and Warp SPAN groups', state => [
      'Group 9 · Ethernet1/33–35 · reserved 10 GbE, unused by forwarding',
      ...destinationPorts.map(port => portName(port) + ' · admin ' + (enabledPort(state, port) ? 'up' : 'down') + ' · ' + (monitorPort(state, port) ? 'monitor' : 'switching')),
      portName(sourcePort) + ' · fixed Warp SPAN RX source, live VLAN 240',
      'Group 10 · Ethernet1/37–40 · contains the live pilot and reference connections',
      'Group 11 · Ethernet1/41–44 · separate bench allocation',
    ].join('\n')),
    diagnostic('warp-state', 'switch', 'Read the Warp SPAN session and operational destination list', showWarp),
    ...[...destinationPorts, sourcePort].map(port => diagnostic('running-' + port, 'switch', 'Read the running configuration for ' + portName(port), state => showPortConfig(state, port))),
    diagnostic('lead-trace', 'analyzer', 'Trace the analyzer lead and check link carrier', state => {
      if (state.analyzerLead === 'bench') return 'The analyzer has 10 GbE carrier on Ethernet1/41. It is in group 11 and outside the approved mirror.';
      if (state.analyzerLead === 'approved') return 'The analyzer is patched to Ethernet1/33. Carrier is ' + (enabledPort(state, analyzerPort) ? 'up at 10 GbE.' : 'down while the switchport is administratively down.');
      return state.analyzerLead === 'park' ? 'The analyzer fiber is parked in a passive coupler. There is no carrier.' : 'The switch end of the analyzer fiber is unplugged.';
    }),
    diagnostic('live-probe', 'source', 'Send a fresh synthetic application request and check its reply', (_state, history) =>
      'Marker ' + marker(history, 1) + ' enters Ethernet1/36. The application on Ethernet1/37 replies, and the LAB CLIENT receives the reply via Ethernet1/36.'),
    diagnostic('analyzer-capture', 'analyzer', 'Read the latest request marker in the analyzer capture', (state, history) => {
      if (!hasReadings(currentEvidence(history), 'live-probe')) return 'Send a fresh request after the last change before inspecting the capture.';
      const request = marker(history);
      if (!copiesToAnalyzer(state)) return 'No copied frame for ' + request + ' reached the analyzer on this attachment.';
      return request + ' is present in the incoming request from Ethernet1/36. The application reply entered Ethernet1/37 and is absent from this ingress-only capture.';
    }),
    diagnostic('reference-probe', 'reference', 'Run a fresh independent reference transaction', () =>
      'The reference request and response both succeed across Ethernet1/38 and Ethernet1/39. These two ports still forward VLAN 248 normally.'),
  ],
  checks: [
    check('baseline', 'Locate the reserved and live port groups while the application still works', (_state, history) => {
      const beforeMirror = history.filter(event => event.state?.warpGroup === 'none');
      return hasReadings(beforeMirror, 'port-inventory', 'warp-state', 'reference-probe') && readBaselineCapture(history);
    }, 'The fixed source and dedicated group were identified. Both live transactions succeeded while the analyzer captured no pilot request.',
    'With the destination group unassigned, inspect the port plan and session, run both live tests, and look for the new request in the analyzer.'),
    check('reserved-group', 'Verify only reserved group 9 serves the analyzer', (state, history) =>
      copiesToAnalyzer(state) && groupPrepared(state) && hasReadings(currentEvidence(history), 'warp-state', 'lead-trace'),
    'The session uses RX Ethernet1/36 and only Ethernet1/33–35 as destinations. The analyzer has 10 GbE carrier on Ethernet1/33.',
    'Prepare all three ports for monitoring, enable Warp SPAN with destination group 9, and reseat the fiber at Ethernet1/33. Read session state and trace the lead again.'),
    check('capture-and-forwarding', 'Confirm a fresh copied request and continued live forwarding', (state, history) => {
      const evidence = currentEvidence(history);
      return copiesToAnalyzer(state) && groupPrepared(state) && captureAfterProbe(evidence) && hasReadings(evidence, 'reference-probe');
    }, 'The client got a reply and the analyzer captured the matching ingress request. The independent reference transaction still succeeds.',
    'Send a new request before reading the analyzer and run the independent reference transaction after the final change.'),
  ],
  resources: [
    { label: 'Cisco Nexus 3548 NX-OS 10.5 Warp SPAN configuration and verification', url: warpGuide },
    { label: 'Cisco Nexus 3000 10.5(4)M supported switch models', url: 'https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus3000/105x/release-notes/cisco-nexus-3000-nxos-release-notes-1054M.html' },
    { label: 'Cisco Nexus 3548 NX-OS destination group command reference', url: 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus3548/sw/93x/command/reference/config/b_N3548_Config_Commands_93x/b_N3548_Config_Commands_93x_chapter_0101.html' },
  ],
});
