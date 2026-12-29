import { check, diagnostic, lab, link, node, option, patchCable } from './define.js';

const basePort = 'Te1/2';
const approvedPort = 'Gi2/3';
const testPort = 'Gi2/4';
const uplinkPort = 'Te1/1';
const terminalPort = 'Gi1/4';
const telemetryVlan = 44;
const terminalVlan = 62;
const testVlan = 90;
const optic = 'GLC-FE-100FX-RGD';
const statusCommand = 'show interfaces status';
const accessCommand = `show interfaces ${approvedPort.toLowerCase()} switchport`;
const uplinkCommand = `show interfaces ${uplinkPort.toLowerCase()}`;
const fieldLink = state => state.fieldLead === approvedPort;

function interfaceStatus(state) {
  const sfpRow = (port, label, vlan) => {
    const active = state.fieldLead === port;
    return `${port.padEnd(10)}${label.padEnd(17)}${(active ? 'connected' : 'notconnect').padEnd(13)}${String(vlan).padEnd(8)}${(active ? 'full' : 'auto').padEnd(8)}${(active ? '100' : 'auto').padEnd(7)}100BaseFX`;
  };
  return [
    'Port      Name             Status       Vlan    Duplex  Speed  Type',
    `${uplinkPort.padEnd(10)}Plant uplink     connected    trunk   full    10G    10GBase-SR`,
    `${basePort.padEnd(10)}Spare 10G        notconnect   1       auto    auto   10GBase-SR`,
    `${terminalPort.padEnd(10)}Line terminal    connected    ${terminalVlan}      a-full  a-1000 10/100/1000BaseTX`,
    sfpRow(approvedPort,'Telemetry',telemetryVlan),
    sfpRow(testPort,'Isolated test',testVlan),
  ].join('\n');
}

function telemetryProbe(state, history) {
  const attempt = 1 + history.filter(event => event.diagnosticId === 'telemetry-probe').length;
  if (fieldLink(state)) return `Collector poll #${attempt}: The recorder returns a fresh temperature reading. The connection uses ${approvedPort} on VLAN ${telemetryVlan}.`;
  if (state.fieldLead === testPort) return `Collector poll #${attempt}: No reply. ${testPort} has 100 Mbps carrier in isolated VLAN ${testVlan}.`;
  return `Collector poll #${attempt}: No reply. The recorder’s 100BASE-FX circuit has no switch link.`;
}

const commands = { [statusCommand]: 'interfaces', [accessCommand]: 'switchport', [uplinkCommand]: 'uplink' };
const observed = (events, ...ids) => ids.every(id => events.some(event => event.diagnosticId === id));
const isMove = event => event.controlId === 'fieldLead';
const afterLastMove = history => history.slice(history.findLastIndex(isMove) + 1);

export const ie3500ExpansionLab = lab({
  id: 'ie3500-expansion-handoff', area: 'Catalyst IE3500 access operations', level: 'Professional', kind: 'Incident', minutes: 12,
  title: 'Rehome a 100BASE-FX field lead onto an IE3500 expansion port',
  summary: 'Match a legacy fiber circuit to a supported expansion SFP, then verify live telemetry and the independent 10 Gb plant path.',
  ticket: 'After a cabinet refresh, the collector can no longer poll a legacy temperature recorder. Its fiber lead is plugged into the new switch, and the cabinet’s line terminal still reaches the plant services. Identify the correct optical interface for the recorder and move only its cabinet-end jumper.',
  constraints: [
    `The recorder uses fixed 100BASE-FX over duplex LC multimode fiber. The IE-3500-8T3X-E base uplinks support 1 or 10 Gb/s. The installed IEM-3500-8S accepts the rugged ${optic} optic on its expansion SFP ports.`,
    `The two preinstalled expansion optics are identical. Use the cabinet card to find the approved VLAN ${telemetryVlan} attachment. All optics, VLANs, and the expansion assembly are already installed and configured.`,
    `Record the failed poll and the working terminal and uplink first. After the move, confirm 100 Mb/s link and the approved access VLAN, then make fresh service checks. Leave both ${terminalPort} and ${uplinkPort} in service.`,
  ],
  nodes: [
    node('recorder', 'TEMPERATURE RECORDER', 'Legacy fixed 100BASE-FX Ethernet · duplex LC multimode fiber'),
    node('switch', 'CABINET IE3500', 'IE-3500-8T3X-E · Base ports, attached expansion, and IOS XE console', 'ie-3500-8t3x-e'),
    node('expansion', 'CABINET SFP MODULE', 'Installed IEM-3500-8S= · Slot 2 Gigabit Ethernet SFP ports with supported 100 Mb/s optics', 'iem-3500-8s'),
    node('terminal', 'LINE TERMINAL', `Existing base copper link on ${terminalPort} · VLAN ${terminalVlan}`),
    node('plant', 'PLANT DISTRIBUTION', `Existing ${uplinkPort} 10 Gb/s trunk to the plant network`, 'c9500-48y4c'),
    node('collector', 'TELEMETRY COLLECTOR', 'Polls the temperature recorder over the authorized plant path'),
  ],
  links: [
    {...link('recorder', 'switch', `${basePort} · 10 Gb/s optic`, () => 'down'), connected: state => state.fieldLead === basePort},
    {...link('recorder', 'expansion', `${approvedPort} · 100BASE-FX · telemetry VLAN`), connected: fieldLink},
    {...link('recorder', 'expansion', `${testPort} · 100BASE-FX · isolated test VLAN`, () => 'degraded'), connected: state => state.fieldLead === testPort},
    link('expansion', 'switch', 'Installed side expansion connector · Slot 2'),
    link('terminal', 'switch', `${terminalPort} · unmodified copper data link`),
    link('switch', 'plant', `${uplinkPort} · 10 Gb/s plant trunk`),
    link('plant', 'collector', 'Existing telemetry routing'),
  ],
  controls: [
    patchCable('fieldLead', 'switch', 'Recorder duplex LC fiber · cabinet end', basePort, 'fiber',
      option(basePort, `${basePort} · base SFP+ port`), option(approvedPort, `${approvedPort} · expansion SFP`),
      option(testPort, `${testPort} · expansion SFP`)),
  ],
  consoles: {
    switch: {
      label: 'IE3500 IOS XE', hint: statusCommand, help: Object.keys(commands).join('\n'), readOnly: true,
      execute(command, _mode, api) {
        if (Object.hasOwn(commands, command)) return api.inspect(commands[command]);
        return '% This simulation provides the read-only commands listed under ?.';
      },
    },
  },
  diagnostics: [
    diagnostic('inventory', 'expansion', 'Read the cabinet port card and optic labels', state => [
      `IE-3500-8T3X-E · ${basePort} · 10GBASE-SR`,
      `IEM-3500-8S= · ${approvedPort} · ${optic} · telemetry VLAN ${telemetryVlan}`,
      `IEM-3500-8S= · ${testPort} · ${optic} · isolated test VLAN ${testVlan}`,
      `Cabinet end of the recorder’s fiber: ${state.fieldLead ?? 'unplugged'}.`,
    ].join('\n')),
    diagnostic('interfaces', 'switch', statusCommand, interfaceStatus),
    diagnostic('switchport', 'switch', accessCommand, state => [
      `Name: ${approvedPort}`,
      'Switchport: Enabled',
      'Administrative Mode: static access',
      `Operational Mode: ${fieldLink(state) ? 'static access' : 'down'}`,
      `Access Mode VLAN: ${telemetryVlan} (telemetry)`,
    ].join('\n')),
    diagnostic('uplink', 'switch', uplinkCommand, () => [
      'TenGigabitEthernet1/1 is up, line protocol is up (connected)',
      '  Full-duplex, 10Gb/s, media type is 10GBase-SR',
      '  0 input errors, 0 CRC, 0 output errors',
    ].join('\n')),
    diagnostic('telemetry-probe', 'collector', 'Poll for a new temperature reading', telemetryProbe),
    diagnostic('terminal-probe', 'terminal', 'Start a fresh line-terminal status request', (_state,history) => {
      const attempt = 1 + history.filter(event => event.diagnosticId === 'terminal-probe').length;
      return `Terminal request #${attempt}: The status service responds via ${terminalPort} on VLAN ${terminalVlan} and the original ${uplinkPort} trunk.`;
    }),
  ],
  checks: [
    check('baseline', 'Identify the original optical mismatch and a healthy plant path', (_state,history) => {
      const original = history.filter(event=>event.state?.fieldLead===basePort);
      return observed(original,'inventory','interfaces','telemetry-probe','terminal-probe','uplink');
    }, `The collector could not reach 100BASE-FX through ${basePort}. The line terminal and 10 Gb/s plant uplink were healthy.`,
    'With the original patch in place, read the cabinet card, interface summary, and uplink status, then run both service probes.'),
    check('patched', 'Verify the approved expansion optic, speed, and access VLAN', (state,history) =>
      fieldLink(state) && observed(afterLastMove(history),'interfaces','switchport'),
    `${approvedPort} links at 100 Mb/s and the access port uses VLAN ${telemetryVlan}.`,
    'Unplug the original cabinet end, patch into the approved expansion SFP, and reread interface status and the access-port configuration.'),
    check('new-reading', 'Receive a fresh temperature reading', (state,history) =>
      fieldLink(state) && observed(afterLastMove(history),'telemetry-probe'),
    'The collector received a new reading through the recorder’s approved expansion port.',
    'Poll the recorder again after the final move. Carrier on the isolated test port cannot reach the collector.'),
    check('plant-path', 'Verify the existing terminal and uplink after the move', (state,history) =>
      fieldLink(state) && observed(afterLastMove(history),'terminal-probe','uplink'),
    'The terminal still reaches its status service and the original plant trunk remains up at 10 Gb/s.',
    'After restoring the telemetry port, run a fresh line-terminal request and reread the 10 Gb/s uplink.'),
  ],
  resources: [
    {label: 'Cisco IE3500 base interface, expansion module, and supported optics tables', url: 'https://www.cisco.com/c/en/us/products/collateral/networking/industrial-switches/ie3500-rugged-series/ie3500-rugged-series-ds.html'},
    {label: 'Cisco IE3500 IOS XE base and expansion port numbering', url: 'https://www.cisco.com/c/en/us/td/docs/switches/lan/ie3500/software/26-x/release-notes/26-2-1-rn-ie3500.html'},
    {label: 'Cisco IE3500 and IE3505 installation guide to expansion SFP ports', url: 'https://www.cisco.com/c/en/us/td/docs/IIOT/switches/ie35xx/hw-install-guide/b-ie35xx-hig/m_overview.html'},
    {label: 'Cisco 100BASE-X SFP duplex LC cabling specifications', url: 'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/fast-ethernet-sfp-modules/datasheet-c78-486906.html'},
  ],
});
