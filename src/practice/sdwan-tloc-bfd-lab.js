import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const secondaryInterface = 'GigabitEthernet0/0/1';
const originalColor = 'public-internet';
const backupColor = 'biz-internet';
const primaryColor = 'mpls';
const hubSystemIp = '10.255.0.80';
const primaryReady = state => state.primaryReplay === 'available';
const backupReady = state => state.secondaryColor === backupColor;
const forwardingColor = state => primaryReady(state) ? primaryColor : backupReady(state) ? backupColor : null;

const reads = {
  'show sdwan control connections': 'control',
  'show sdwan control local-properties': 'local',
  'show sdwan omp tlocs': 'tlocs',
  'show sdwan bfd sessions': 'bfd',
  'show sdwan running-config': 'config',
};
const submodes = {
  config: { prompt: '(config)#', command: 'sdwan', next: 'sdwan', parent: 'exec' },
  sdwan: { prompt: '(config-sdwan)#', command: 'interface '+secondaryInterface.toLowerCase(), next: 'interface', parent: 'config' },
  interface: { prompt: '(config-interface-'+secondaryInterface+')#', command: 'tunnel-interface', next: 'tunnel', parent: 'sdwan' },
  tunnel: { prompt: '(config-tunnel-interface)#', command: 'color <transport-color> restrict', parent: 'interface' },
};

function openEdgeConsole(hostname, api) {
  let mode = 'exec';
  let stagedColor;
  return {
    prompt: () => hostname+(submodes[mode]?.prompt ?? '#'),
    interpret(line) {
      const config = submodes[mode];
      if (line === '?' || line === 'help') {
        return (config ? [config.command, 'commit', 'end', 'exit'] : [...Object.keys(reads), 'config-transaction']).join('\n');
      }
      if (!config) {
        if (Object.hasOwn(reads, line)) return api.inspect(reads[line]);
        if (line === 'config-transaction') {
          mode = 'config';
          return 'Enter configuration commands and commit the approved change.';
        }
        return '% Enter a supported privileged EXEC command. Type ? for help.';
      }
      if (line === 'end' || (line === 'exit' && config.parent === 'exec')) {
        const pending = stagedColor !== undefined;
        stagedColor = undefined;
        mode = 'exec';
        return pending ? 'Uncommitted configuration discarded.' : '';
      }
      if (line === 'exit') {
        mode = config.parent;
        return '';
      }
      if (line === 'commit' && stagedColor !== undefined) {
        const result = api.apply('secondaryColor', stagedColor);
        stagedColor = undefined;
        return result.changed ? 'Commit complete.' : result.text;
      }
      if (line === 'commit') return '% No staged changes to commit.';
      const command = mode === 'sdwan'
        ? line.replace(/^(?:interface|int) (?:gi|gigabitethernet)\s*0\/0\/1$/, config.command)
        : line;
      if (config.next && command === config.command) {
        mode = config.next;
        return '';
      }
      if (mode === 'tunnel' && [backupColor, originalColor].some(color => line === `color ${color} restrict`)) {
        stagedColor = line.split(' ')[1];
        return '';
      }
      return '% This ticket permits only the secondary interface’s restricted transport color. Type ? for help.';
    },
  };
}

function observed(history, ids, stateMatches = () => true) {
  return ids.every(id => history.some(event => event.diagnosticId === id && stateMatches(event.state)));
}

function evidence(history) {
  const change = history.findLastIndex(event => event.controlId === 'secondaryColor');
  const drill = history.findLastIndex(event => event.controlId === 'primaryReplay' && event.value === 'isolated');
  const restoration = history.findLastIndex(event => event.controlId === 'primaryReplay' && event.value === 'available');
  return {
    repaired: change !== -1 && observed(history.slice(change+1, drill > change ? drill : undefined),
      ['local', 'bfd'], state => primaryReady(state) && backupReady(state)),
    failover: drill > change && observed(history.slice(drill+1, restoration > drill ? restoration : undefined),
      ['control', 'bfd', 'service'], state => forwardingColor(state) === backupColor),
    restored: restoration > drill && drill > change && observed(history.slice(restoration+1),
      ['bfd', 'service'], state => primaryReady(state) && backupReady(state)),
  };
}

export const sdwanTlocBfdLab = lab({
  id: 'sdwan-tloc-bfd-recovery', area: 'Catalyst SD-WAN overlay operations', level: 'Professional', kind: 'Incident', minutes: 16,
  title: 'Restore a missing Catalyst SD-WAN backup tunnel',
  summary: 'Trace a live secondary transport to its advertised color, rebuild its matching peer tunnel, and prove failover and return with fresh orders.',
  ticket: 'The branch is taking orders over MPLS. After an Internet handoff refresh, the backup circuit has Ethernet carrier but the second data tunnel to the hub is missing. The change window authorizes a repair on the branch’s secondary tunnel and a brief failover rehearsal using test traffic.',
  constraints: [
    'The C8300 is in Catalyst SD-WAN controller mode and managed locally in CLI mode, with no Manager template attached. Open its IOS XE console and commit only the approved change to GigabitEthernet0/0/1. Preserve IP addresses, IPsec encapsulation, the same-color restriction, and the existing path preference.',
    'Record the approved transport plan, the branch’s control status, local colors, hub TLOCs, BFD sessions, and a fresh order before changing anything. TLOC color identifies the transport. BFD checks the data tunnel between the branch and hub.',
    'The rehearsal isolates only the primary branch-to-hub data peer. Controller and Manager connections stay reachable. After verifying a fresh order over the backup, restore the primary data path and verify new orders use MPLS again.',
  ],
  nodes: [
    node('client', 'BRANCH ORDERS', 'VPN 10 client submits a fresh test order on each probe'),
    node('edge', 'BRANCH-8300', 'Cisco Catalyst 8300 · CLI-managed WAN edge', 'c8300-1n1s-4t2x'),
    node('primary', 'MPLS TRANSPORT', 'Primary path and approved branch-to-hub fault replay'),
    node('secondary', 'SECONDARY ISP', 'Active Ethernet handoff for the commercial Internet path'),
    node('controller', 'SD-WAN CONTROL', 'Manager and Controller remain reachable during the bounded data exercise', 'sdwan-controller'),
    node('hub', 'HUB-8500', 'Cisco Catalyst 8500 · approved transport plan and service VPN handoff', 'c8500-12x'),
    node('app', 'ORDER SERVICE', 'Isolated HTTPS test order service on VPN 10'),
  ],
  links: [
    link('client', 'edge', 'Orders · service VPN 10'),
    link('edge', 'primary', 'Primary underlay · Gi0/0/0 · MPLS'),
    link('primary', 'controller', 'Established Manager and Controller sessions'),
    link('primary', 'hub', 'Primary branch–hub IPsec data tunnel', upIf(primaryReady)),
    link('edge', 'secondary', 'Secondary underlay · Gi0/0/1 · carrier up'),
    link('secondary', 'hub', 'Backup branch–hub IPsec data tunnel', upIf(backupReady)),
    link('hub', 'app', 'Orders · service VPN 10'),
  ],
  consoles: { edge: { label: 'IOS XE Catalyst SD-WAN', hint: 'show sdwan bfd sessions', openSession: openEdgeConsole } },
  controls: [
    { ...control('secondaryColor', 'edge', 'Secondary TLOC color', originalColor,
      option(originalColor, 'public-internet · restrict'), option(backupColor, 'biz-internet · restrict')), consoleOnly: true },
    { ...control('primaryReplay', 'primary', 'Primary data path rehearsal', 'available',
      option('available', 'Primary branch–hub data path available'), option('isolated', 'Isolate primary branch–hub data path')),
    blockReason: (state, value) => value === 'isolated' && !backupReady(state)
      ? 'Restore the backup tunnel before isolating the working primary data peer.' : undefined },
  ],
  diagnostics: [
    diagnostic('plan', 'hub', 'Read the approved transport and service plan', () =>
      `Hub ${hubSystemIp} advertises mpls for primary and biz-internet for secondary. The hub restricts each tunnel to peers of the same color. The branch’s Gi0/0/1 connects to the biz-internet carrier. Orders run in VPN 10 with MPLS preferred.`),
    diagnostic('control', 'edge', 'Read SD-WAN control connections', () => [
      'PEER TYPE   PEER SYSTEM IP   LOCAL COLOR   STATE',
      'vsmart      10.255.0.10       mpls          up',
      'vmanage     10.255.0.20       mpls          up',
    ].join('\n')),
    diagnostic('local', 'edge', 'Read local TLOC colors and physical link status', state => [
      'INTERFACE             COLOR              RESTRICT  STATE',
      'GigabitEthernet0/0/0  mpls               yes       up',
      `${secondaryInterface}  ${state.secondaryColor.padEnd(17)}  yes       up`,
    ].join('\n')),
    diagnostic('tlocs', 'edge', 'Read hub transport locations received through OMP', () => [
      'REMOTE SYSTEM IP    COLOR          ENCAP',
      `${hubSystemIp}         mpls           ipsec`,
      `${hubSystemIp}         biz-internet   ipsec`,
    ].join('\n')),
    diagnostic('config', 'edge', 'Read the committed secondary tunnel configuration', state =>
      `sdwan\n interface ${secondaryInterface}\n  tunnel-interface\n   encapsulation ipsec\n   color ${state.secondaryColor} restrict`),
    diagnostic('bfd', 'edge', 'Inspect operational BFD sessions to the hub', state => [
      'SYSTEM IP      STATE   LOCAL COLOR    REMOTE COLOR   ENCAP',
      `${hubSystemIp}    ${primaryReady(state) ? 'up  ' : 'down'}    mpls           mpls           ipsec`,
      ...(backupReady(state) ? [`${hubSystemIp}    up      biz-internet   biz-internet   ipsec`] : ['No secondary BFD session to this hub.']),
    ].join('\n')),
    diagnostic('service', 'client', 'Run a new VPN 10 HTTPS order probe and capture the WAN path', state => {
      const used = forwardingColor(state);
      return used ? `VPN 10 · HTTPS 200. The hub returns a new test order receipt. The edge flow record shows that the session used the ${used} IPsec tunnel.`
        : 'VPN 10 · The new HTTPS connection timed out. No eligible data tunnel to the hub remains.';
    }),
  ],
  checks: [
    check('baseline', 'Diagnose the missing data tunnel before changing the branch', (_state, history) => {
      const firstChange = history.findIndex(event => event.controlId);
      const baseline = firstChange === -1 ? history : history.slice(0, firstChange);
      return observed(baseline, ['plan','control','local','tlocs','bfd','service']);
    }, 'The controller is reachable and orders use MPLS. The live backup handoff has a local color that does not match the hub’s restricted secondary TLOC.',
    'Before editing the branch, collect the hub plan, branch control state, both local colors, hub TLOCs, BFD sessions, and a fresh order probe.'),
    check('tunnel', 'Verify the repaired secondary tunnel while the primary is available', (state, history) =>
      backupReady(state) && evidence(history).repaired,
    'The committed secondary color matches the hub, and the secondary BFD session is up alongside MPLS.',
    'Commit the matching color with restrict. Refresh local properties and BFD before isolating the primary data peer.'),
    check('failover', 'Prove new traffic forwards on the backup during the drill', (state, history) =>
      backupReady(state) && evidence(history).repaired && evidence(history).failover,
    'With the primary data peer isolated, the control sessions stay up and a fresh VPN 10 order reaches the hub over biz-internet.',
    'After verifying the repaired tunnel, isolate the primary data peer at MPLS TRANSPORT and capture control, BFD and a new order while it is isolated.'),
    check('restore', 'Restore the primary and verify normal forwarding', (state, history) => {
      const results = evidence(history);
      return primaryReady(state) && backupReady(state) && results.repaired && results.failover && results.restored;
    }, 'A new order uses MPLS again, and both the primary and standby BFD sessions are up.',
    'Restore the primary branch–hub data path and collect new BFD and order evidence after restoration.'),
  ],
  resources: [
    { label: 'Cisco Catalyst SD-WAN color restriction and tunnel formation', url: 'https://www.cisco.com/c/en/us/td/docs/solutions/CVD/SDWAN/cisco-sdwan-design-guide.html' },
    { label: 'Cisco IOS XE SD-WAN configuration transactions', url: 'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/command/iosxe/qualified-cli-command-reference-guide/m-global-configuration-commands.html' },
    { label: 'Cisco IOS XE SD-WAN restricted tunnel configuration examples', url: 'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/command/iosxe/qualified-cli-command-reference-guide/m-appendix.html' },
    { label: 'Cisco IOS XE SD-WAN control, OMP TLOC, and BFD show commands', url: 'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/command/iosxe/qualified-cli-command-reference-guide/m-troubleshooting-commands.html' },
  ],
});
