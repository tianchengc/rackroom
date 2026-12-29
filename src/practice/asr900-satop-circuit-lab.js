import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const assigned = '0/3/0';
const reference = '0/3/1';
const staging = '0/3/2';
const localPeer = '192.0.2.13';
const remotePeer = '192.0.2.23';
const dispatchVc = '740';
const referenceVc = '741';
const retiredVc = '704';
const circuitCommand = `show cem circuit interface cem ${assigned}`;
const t1Command = `show controllers t1 ${assigned}`;
const attachmentUp = state => state.dispatchLead === assigned;
const circuitUp = state => attachmentUp(state) && state.dispatchBinding === dispatchVc;
const fresh = history => history.slice(history.findLastIndex(event => event.controlId) + 1);
const observed = (history, ...ids) => ids.every(id => history.some(event => event.diagnosticId === id));

function t1Status(state, port) {
  const signal = port === reference || state.dispatchLead === port;
  return [`T1 ${port} is ${signal ? 'up' : 'down'}.`, signal ? 'No alarms detected.' : 'Receiver has loss of signal.'].join('\n');
}

function cemStatus(state, port) {
  const isReference = port === reference;
  const signal = isReference || attachmentUp(state);
  const active = isReference || circuitUp(state);
  return `CEM${port}, ID: 0, Line: ${signal ? 'UP' : 'DOWN'}, Admin: UP, Ckt: ${active ? 'ACTIVE' : 'INACTIVE'}\nMode :T1, CEM Mode: T1-SAToP`;
}

function crossConnects(state) {
  const { dispatchBinding } = state;
  const referenceRow = `UP pri  ac CE${reference}:0(SATOP T1)       UP  mpls ${remotePeer}:${referenceVc}           UP`;
  const rows = [
    'Legend: XC ST=Xconnect State   S1=Segment1 State   S2=Segment2 State',
    'XC ST   Segment 1                         S1  Segment 2                        S2',
    '------- --------------------------------- --- -------------------------------- ---',
  ];
  if (dispatchBinding !== 'none') {
    rows.push(`${circuitUp(state) ? 'UP' : 'DN'} pri  ac CE${assigned}:0(SATOP T1)       ${attachmentUp(state) ? 'UP' : 'DN'}  mpls ${remotePeer}:${dispatchBinding}           ${circuitUp(state) ? 'UP' : 'DN'}`);
  }
  return [...rows, referenceRow].join('\n');
}

function runningCircuit(state) {
  return [
    `interface CEM${assigned}`,
    ' no ip address',
    ' cem 0',
    ...(state.dispatchBinding === 'none' ? [] : [`  xconnect ${remotePeer} ${state.dispatchBinding} encapsulation mpls`]),
    ' !',
    'end',
  ].join('\n');
}

function openConsole(hostname, api) {
  let mode = 'exec';
  const prompts = { exec: '#', config: '(config)#', interface: '(config-if)#', cem: '(config-if-cem)#' };
  const reads = {
    'show cem circuit': 'cem-summary',
    'show xconnect all': 'xconnects',
    'show mpls ldp neighbor': 'ldp',
    [`show running-config interface cem ${assigned}`]: 'dispatch-running',
    ...Object.fromEntries([assigned, reference, staging].map(port => [`show controllers t1 ${port}`, `t1-${port}`])),
    ...Object.fromEntries([assigned, reference].map(port => [`show cem circuit interface cem ${port}`, `cem-${port}`])),
  };
  const help = {
    exec: `${t1Command}\n${circuitCommand}\nshow xconnect all\nshow mpls ldp neighbor\nshow running-config interface cem ${assigned}\nconfigure terminal`,
    config: `interface CEM${assigned}\nend`,
    interface: 'cem 0\nexit\nend',
    cem: `xconnect ${remotePeer} <vc-id> encapsulation mpls\nno xconnect ${remotePeer} <vc-id> encapsulation mpls\nexit\nend`,
  };

  return {
    prompt: () => hostname + prompts[mode],
    interpret(command) {
      if (command === '?' || command === 'help') return help[mode];
      const read = command.replace(/^do /, '').replace(/\bcem(?=\d)/g, 'cem ');
      if ((mode === 'exec' || command.startsWith('do ')) && Object.hasOwn(reads, read)) return api.inspect(reads[read]);
      if (mode === 'exec' && command === 'enable') return '';
      if (mode === 'exec' && ['configure terminal', 'conf t'].includes(command)) {
        mode = 'config';
        return '';
      }
      if (command === 'end') {
        mode = 'exec';
        return '';
      }
      if (command === 'exit') {
        mode = { exec: 'exec', config: 'exec', interface: 'config', cem: 'interface' }[mode];
        return '';
      }
      const intf = mode === 'config' && /^(?:interface|int) cem\s*(\d+\/\d+\/\d+)$/.exec(command)?.[1];
      if (intf) {
        if (intf !== assigned) return `% Approved scope allows edits to CEM${assigned} only. The metering and staging controllers are outside the change.`;
        mode = 'interface';
        return '';
      }
      if (mode === 'interface' && command === 'cem 0') {
        mode = 'cem';
        return '';
      }
      const binding = mode === 'cem' && /^(no )?xconnect (\S+) (\d+) encapsulation mpls$/.exec(command);
      if (binding) {
        const [, remove, peer, vc] = binding;
        if (peer !== remotePeer || ![dispatchVc, retiredVc].includes(vc)) return '% Peer or VC ID is outside the dispatch change scope.';
        const current = api.state().dispatchBinding;
        if (remove && vc !== current) return '% This cross-connect is not configured on CEM group 0.';
        if (!remove && current !== 'none' && current !== vc) return '% Remove the existing cross-connect from CEM group 0 first.';
        api.apply('dispatchBinding', remove ? 'none' : vc);
        return '';
      }
      return '% Command unavailable in this context. Type ? for syntax.';
    },
  };
}

function transaction(history, circuit) {
  const count = history.filter(event => event.diagnosticId === `${circuit}-poll`).length + 1;
  return `${circuit.toUpperCase()}-${String(count).padStart(2, '0')}`;
}

export const asr900SatopCircuitLab = lab({
  id: 'asr900-satop-circuit', area: 'ASR 900 metro and circuit operations', level: 'Professional', kind: 'Change', minutes: 14,
  title: 'Commission a T1 circuit over an ASR 900 pseudowire',
  summary: 'Move an RJ48C T1 lead, bind its circuit emulation group to the assigned MPLS pseudowire, and verify dispatch alongside live metering.',
  ticket: 'A legacy dispatch endpoint must carry its T1 bitstream across the metro MPLS network. Its west lead passed the staging line check, but the dispatcher gets no reply. Finish the assigned west handoff while the metering T1 continues across the same routers and packet core.',
  constraints: [
    `The installed ASR 903 routers use IOS XE 16.12, A900-RSP2A-128, and the eight-port A900-IMA8D in slot 3. The assigned west attachment is T1 ${assigned}. T1 ${staging} is isolated staging and T1 ${reference} is live metering.`,
    `The local controller already has cem-group 0 unframed for whole-line SAToP. Add only the approved dispatch binding under its CEM group 0. Read the circuit order for the remote loopback and VC ID.`,
    'Leave the existing MPLS core, far-end configuration, and metering attachment in service. Verify a new dispatch request and reply and collect a new metering result.',
  ],
  nodes: [
    node('dispatch', 'WEST DISPATCH ENDPOINT', 'Legacy customer T1 endpoint with a labeled RJ48C lead'),
    node('module', 'WEST T1 INTERFACE MODULE', 'A900-IMA8D · slot 3 · eight front RJ48C T1/E1 jacks', 'a900-ima8d'),
    node('west', 'WEST-ASR903', 'Local IOS XE edge · A900-RSP2A-128 and CEM attachment', 'asr-903'),
    node('east', 'EAST-ASR903', 'Remote provider edge and fixed customer-facing T1 handoff', 'asr-903'),
    node('service', 'DISPATCH COLLECTOR', 'Sends a fresh poll over the emulated T1 and compares its reply'),
    node('meter', 'LIVE METERING REFERENCE', 'Independent T1 circuit and pseudowire on the same metro path'),
    node('order', 'SAToP CIRCUIT ORDER', 'Approved circuit endpoints, CEM group and VC allocations', 'iosxe-asr900-cem'),
  ],
  links: [
    { ...link('dispatch', 'module', 'RJ48C copper T1 jumper', upIf(state => state.dispatchLead !== null)), connected: state => state.dispatchLead !== null },
    link('module', 'west', `Assigned T1 ${assigned} attachment to CEM group 0`, upIf(attachmentUp)),
    link('west', 'east', 'Existing metro MPLS transport'),
    link('west', 'east', `Dispatch SAToP pseudowire · VC ${dispatchVc}`, upIf(circuitUp)),
    link('east', 'service', 'Fixed east T1 attachment · local signal present'),
    link('west', 'meter', `Independent metering T1 ${reference} · VC ${referenceVc}`),
  ],
  controls: [
    patchCable('dispatchLead', 'module', 'Dispatch T1 lead · move the module end', staging, 'copper',
      option(assigned, `T1 ${assigned} · reserved dispatch RJ48C`), option(staging, `T1 ${staging} · isolated staging RJ48C`)),
    { ...control('dispatchBinding', 'west', 'Dispatch CEM group 0 xconnect', 'none',
      option('none', 'No pseudowire binding'), option(retiredVc, `VC ${retiredVc} · retired allocation`), option(dispatchVc, `VC ${dispatchVc} · dispatch`)), consoleOnly: true },
  ],
  consoles: { west: { label: 'IOS XE', hint: t1Command, openSession: openConsole } },
  diagnostics: [
    diagnostic('order', 'order', 'Read the approved circuit order and retired allocation', () =>
      `DISPATCH · RJ48C to west T1 ${assigned}, CEM group 0 unframed, remote PE ${remotePeer}, VC ${dispatchVc}. West PE ${localPeer}. Old VC ${retiredVc} is retired. VC ${referenceVc} is live metering.`),
    diagnostic('lead', 'module', 'Trace the dispatch copper and check the assigned jack', state =>
      state.dispatchLead === null ? 'The dispatch RJ48C lead is unplugged.' :
        attachmentUp(state) ? `The dispatch lead is seated on the assigned T1 ${assigned}.` : `A healthy T1 signal reaches the staging jack ${staging}. The assigned dispatch jack ${assigned} is empty.`),
    ...[assigned, reference, staging].map(port => diagnostic(`t1-${port}`, 'west', `Read the T1 ${port} controller and receive alarms`, state => t1Status(state, port))),
    ...[assigned, reference].map(port => diagnostic(`cem-${port}`, 'west', `Read CEM ${port} group 0 operational state`, state => cemStatus(state, port))),
    diagnostic('dispatch-running', 'west', 'Read the west dispatch CEM interface configuration', runningCircuit),
    diagnostic('xconnects', 'west', 'Compare both xconnect attachment and MPLS segments', crossConnects),
    diagnostic('ldp', 'west', 'Read the established remote LDP peer', () =>
      `Peer LDP Ident: ${remotePeer}:0; Local LDP Ident ${localPeer}:0\n  State: Oper; Msgs sent/rcvd: 48/46; Downstream Unsolicited\n  LDP discovery sources:\n    Targeted Hello ${localPeer} -> ${remotePeer}, active, passive`),
    diagnostic('far-end', 'east', 'Read the fixed remote dispatch and metering order', () =>
      `The dispatch T1 attachment is receiving signal and is staged as whole-line SAToP, VC ${dispatchVc}, toward ${localPeer}. The independent metering VC ${referenceVc} is already in service.`),
    diagnostic('dispatch-poll', 'service', 'Send a fresh dispatch poll and check its reply', (state, history) => {
      const id = transaction(history, 'dispatch');
      if (!attachmentUp(state)) return `${id}: No reply. The west endpoint is outside the assigned T1 attachment.`;
      if (state.dispatchBinding === 'none') return `${id}: No reply. The assigned T1 has signal, but its CEM group has no MPLS pseudowire.`;
      if (!circuitUp(state)) return `${id}: No reply. The remote edge has no matching dispatch VC ${state.dispatchBinding}.`;
      return `${id}: East port sent a new request over VC ${dispatchVc}. The west dispatch endpoint received it and returned a matching valid response over the same circuit.`;
    }),
    diagnostic('metering-poll', 'meter', 'Collect a fresh metering reading over its own T1', (_state, history) =>
      `${transaction(history, 'metering')}: The metering collector received a new valid reading on VC ${referenceVc}, using its separate live T1 attachment.`),
    diagnostic('cem-summary', 'west', 'Compare the dispatch and metering CEM circuits', state =>
      [cemStatus(state, assigned), cemStatus(state, reference)].join('\n\n')),
  ],
  checks: [
    check('isolate', 'Compare the patch and circuit order with the working transport and reference', (_state, history) =>
      observed(history, 'order', 'far-end', 'ldp') &&
      observed(history.filter(event => event.state?.dispatchLead === staging && event.state.dispatchBinding === 'none'), 'lead', `t1-${assigned}`, 'xconnects', 'dispatch-poll', 'metering-poll'),
    'The staging jack has signal while the assigned T1 and dispatch binding are missing. The core session and metering VC already work.',
    'Read the order, far-end handoff and LDP peer. With the initial staging patch and no dispatch binding, check the lead, assigned T1, xconnects and both services.'),
    check('commission', 'Verify the assigned T1, active CEM group and matching MPLS segments', (state, history) => {
      const readings = fresh(history);
      return circuitUp(state) && observed(readings, 'lead', `t1-${assigned}`, 'xconnects') &&
        readings.some(event => [`cem-${assigned}`, 'cem-summary'].includes(event.diagnosticId));
    },
    'The reserved west T1 has signal. Its whole-line CEM group is active and both segments of dispatch VC 740 are up.',
    'Move the RJ48C lead, configure the approved xconnect under the assigned CEM group, and repeat the physical, CEM and xconnect readings.'),
    check('verify-service', 'Verify fresh dispatch and metering traffic after commissioning', (state, history) =>
      circuitUp(state) && observed(fresh(history), 'dispatch-poll', 'metering-poll'),
    'A new dispatch request made a complete round trip and an independent metering reading arrived on its existing VC.',
    'After the final change, send a new dispatch poll and collect a new metering record.'),
  ],
  resources: [
    { label: 'Cisco ASR 903 hardware guide for the A900-IMA8D RJ48C interface module', url: 'https://www.cisco.com/c/en/us/td/docs/wireless/asr_900/hardware/installation/b-asr903u-hig/overview.html' },
    { label: 'Cisco IOS XE 16.12 A900-RSP2A-128 supported modules and slots', url: 'https://www.cisco.com/c/en/us/td/docs/routers/asr903/release/notes/16-12-1/b-rn-xe-16-12-x-asr900/b-rn-xe-16-12-x-asr900_chapter_00.html' },
    { label: 'Cisco IOS XE 16.12 ASR 900 pseudowire and unframed SAToP configuration', url: 'https://www.cisco.com/c/en/us/td/docs/routers/asr903/software/guide/chassis/16-12-1/b-config-guide-xe-16-12-1-asr900/b-config-guide-xe-16-12-1-asr900_chapter_01010.html' },
  ],
});
