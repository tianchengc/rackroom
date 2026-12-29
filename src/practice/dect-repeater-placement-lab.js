import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const admin = 'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cuipph/MPP/6800-DECT/adminguide/p685_b_dect-phone-6800-administration-guide/p685_b_dect-phone-6825-administration-guide_chapter_';
const servingRadio = 'RPN000';
const repeaterRadio = 'RPN01';
const sites = {
  'office-shelf': { label: 'Shelf by HALL BASE', signal: -52, reachesHall: false },
  doorway: { label: 'Service doorway', signal: -62, reachesHall: true },
  'hall-end': { label: 'Far hallway outlet', signal: null, reachesHall: true },
};

const sourceInRange = state => sites[state.placement].signal !== null;
const baseOnline = state => state.phase !== 'rebooting';
const backhaulReady = state => state.power === 'on' && state.phase === 'ready' && sourceInRange(state);
const hallwayReady = state => backhaulReady(state) && sites[state.placement].reachesHall;

function advanceRegistration(state, value) {
  if (state.phase === 'rebooting' && value === 'ready') return;
  if (state.phase !== 'waiting' || value !== 'rebooting') return 'Registration replays in order. Use Reset lab to start over with an unregistered repeater.';
  if (state.pairing !== 'saved') return 'Save Local Automatic on the serving base before powering on and registering the repeater.';
  if (state.power !== 'on') return 'Connect the local DC adapter before starting registration.';
  if (!sourceInRange(state)) return 'The repeater needs usable DECT coverage from HALL BASE at its mounting point.';
}

function readLed(state) {
  if (state.power === 'off') return 'The repeater is unplugged. Its LED is off.';
  if (state.pairing !== 'saved') return 'The LED is red. The repeater is outside registration mode. Unplug it for 30 seconds, save the repeater entry on HALL BASE, then reconnect power.';
  if (state.phase === 'rebooting') return 'The repeater and HALL BASE are rebooting to establish encrypted DECT communications.';
  if (state.phase === 'ready') return 'The registration cycle has finished. Check the DECT sync source on HALL BASE and run a handset survey and call.';
  const source = sourceInRange(state) ? 'HALL BASE is within usable radio range here.' : 'HALL BASE is outside usable radio range here.';
  return `Two short green flashes indicate registration mode. ${source} Registration must finish within five minutes of power-on.`;
}

function readRepeaters(state) {
  if (!baseOnline(state)) return 'The HALL BASE web page is temporarily unavailable while the base reboots.';
  if (state.pairing !== 'saved') return 'Repeaters · No repeater entry for this cell.';
  const rpn = state.phase === 'ready' ? repeaterRadio : 'Pending registration';
  const source = backhaulReady(state) ? `${servingRadio} · HALL BASE` : '—';
  return ['Repeaters · HALL BASE', `RPN: ${rpn}`, 'DECT sync mode: Local Automatic', `DECT sync source: ${source}`, 'State: Enabled'].join('\n');
}

function runSurvey(state) {
  const traces = Object.values(sites).map(({ label, signal }) =>
    `${label}: ${signal === null ? 'No usable HALL BASE signal' : `HALL BASE, ${signal} dBm`}`);
  const live = hallwayReady(state) ? `Hallway endpoint: RPT110, −66 dBm. The radio matches ${repeaterRadio} in HALL BASE’s repeater table.`
    : 'Hallway endpoint: No usable serving radio.';
  return ['Handset Site Survey · *47*', 'Recorded HALL BASE survey at the candidate mounting points', ...traces, '', 'Live reading', live].join('\n');
}

const fresh = history => history.slice(history.findLastIndex(event => event.controlId) + 1);
const saw = (history, id) => history.some(event => event.diagnosticId === id);
const callNumber = (history, id) => 1 + history.filter(event => event.diagnosticId === id).length;

export const dectRepeaterPlacementLab = lab({
  id: 'dect-repeater-placement', area: 'Mobile voice access', level: 'Professional', kind: 'Change', minutes: 10,
  title: 'Extend cordless voice into a hallway',
  summary: 'Survey three mounting locations, register a Cisco RPT110 to its serving DBS210, and verify fresh two-way audio from the hallway and an independent office cell.',
  ticket: 'The handset at the end of the service hallway cannot place calls. Install an RPT110 to extend the existing HALL BASE cell. Keep the independent office cell available and verify both handsets after the change.',
  constraints: [
    'The two bases are independent single-cell systems. Both feed the same voice service. The approved window allows HALL BASE and its new repeater to reboot during registration.',
    'The RPT110’s wired connection is the local DC adapter. It reaches HALL BASE by DECT radio. Check the site survey for usable base coverage at the mounting point. The wall between the shelf and hallway limits the shelf’s radio reach.',
    'In HALL BASE’s Repeaters page, add and save a Local Automatic entry before connecting DC. The replay advances registration and the automatic reboots in discrete steps. Inspect the serving radio and place two fresh calls after the change.',
  ],
  nodes: [
    node('base', 'HALL BASE', 'DBS210 · Serving single-cell base · Existing Ethernet', 'dbs-210-3pc-na-k9'),
    node('repeater', 'HALL REPEATER', 'RPT110 · Local DC · Wireless DECT backhaul', 'rpt-110-3pc-na-k9'),
    node('adapter', 'LOCAL DC ADAPTER', 'Outlet at the selected mounting location'),
    node('handset', 'HALLWAY HANDSET', 'Rugged DECT 6825 · Extension 4211', 'cp-6825-rgd-na-k9'),
    node('office-base', 'OFFICE BASE', 'DBS110 · Independent DECT cell', 'dbs-110-3pc-na-k9'),
    node('office-handset', 'OFFICE HANDSET', 'DECT 6823 · Reference extension 4212', 'cp-6823-3pc-na-k9'),
    node('voice', 'VOICE SERVICE', 'Existing SIP service and two-way audio test peer'),
  ],
  links: [
    link('adapter', 'repeater', 'Local DC power', upIf(state => state.power === 'on')),
    link('base', 'repeater', 'DECT radio backhaul', upIf(backhaulReady)),
    link('repeater', 'handset', 'Hallway DECT coverage', upIf(hallwayReady)),
    link('base', 'voice', 'HALL BASE voice service', upIf(baseOnline)),
    link('office-handset', 'office-base', 'Independent office DECT link'),
    link('office-base', 'voice', 'OFFICE BASE voice service'),
  ],
  controls: [
    { ...control('placement', 'repeater', 'Move the repeater to a mounting point', 'hall-end',
      ...Object.entries(sites).map(([id, site]) => option(id, site.label))),
    blockReason: state => state.power === 'on' ? 'Disconnect the local DC adapter before moving the repeater.' : undefined },
    { ...control('pairing', 'base', 'Repeaters · Add Repeater', 'none',
      option('none', 'No repeater entry'), option('saved', 'Local Automatic · Save')),
    blockReason: (state, value) => value === 'none' ? 'Use Reset lab to begin with a new repeater.'
      : state.power === 'on' ? 'Unplug the repeater for 30 seconds before saving the entry and retrying.' : undefined },
    { ...control('power', 'repeater', 'Local DC adapter', 'off',
      option('off', 'Disconnect · allow 30 seconds before retrying'), option('on', 'Connect to the DC input')),
    blockReason: state => state.phase === 'rebooting' ? 'Allow HALL BASE and the repeater to finish rebooting before disconnecting power.' : undefined },
    { ...control('phase', 'repeater', 'Registration replay', 'waiting',
      option('waiting', 'Await registration'), option('rebooting', 'Let registration finish and both devices reboot'),
      option('ready', 'Wait for both devices to return')),
    blockReason: advanceRegistration },
  ],
  diagnostics: [
    diagnostic('survey', 'handset', 'Read the mounting survey and live hallway Site Survey', runSurvey),
    diagnostic('led', 'repeater', 'Inspect the repeater’s registration LED', readLed),
    diagnostic('repeaters', 'base', 'Read Repeaters and the DECT sync source', readRepeaters),
    diagnostic('hall-call', 'handset', 'Place a new hallway test call', (state, history) => {
      const attempt = callNumber(history, 'hall-call');
      if (!baseOnline(state)) return `Hallway call #${attempt} cannot start while HALL BASE reboots.`;
      if (!hallwayReady(state)) return `Hallway call #${attempt} cannot start because its handset has no usable DECT service at this location.`;
      return `Hallway call #${attempt}, extension 4211: RPT110 (${repeaterRadio}) relays DECT to HALL BASE (${servingRadio}). SIP setup succeeds and the test peer confirms two-way audio.`;
    }),
    diagnostic('office-call', 'office-handset', 'Place a new office reference call', (_state, history) =>
      `Office reference call #${callNumber(history, 'office-call')}, extension 4212: The handset uses OFFICE BASE. SIP setup succeeds and the test peer confirms two-way audio.`),
  ],
  checks: [
    check('backhaul', 'Verify local power and the DECT sync source', (state, history) =>
      backhaulReady(state) && saw(fresh(history), 'repeaters'),
    'The locally powered RPT110 has registered and shows HALL BASE as its DECT sync source.',
    'Find usable base coverage, save the repeater entry, connect local DC, and finish both reboots. Then read the Repeaters page.'),
    check('hall-service', 'Verify the hallway radio and a fresh call', (state, history) =>
      hallwayReady(state) && saw(fresh(history), 'survey') && saw(fresh(history), 'hall-call'),
    'The hallway handset sees the repeater and a new call has two-way audio.',
    'Use a mounting point that also reaches into the hallway. Read a fresh handset survey and place a new hallway call.'),
    check('office-service', 'Verify a fresh office reference call', (state, history) =>
      hallwayReady(state) && saw(fresh(history), 'office-call'),
    'A new call through the independent office cell has two-way audio after the change.',
    'Place a new office reference call after the hallway service is restored.'),
  ],
  resources: [
    { label: 'Cisco 6800 DECT administration · Add a Repeater', url: `${admin}0101.html` },
    { label: 'Cisco 6800 DECT administration · Monitoring and Site Survey', url: `${admin}01001.html` },
    { label: 'Cisco 6800 DECT administration · Troubleshoot a red repeater LED', url: `${admin}01010.html` },
    { label: 'Cisco 6800 DECT deployment guide', url: 'https://www.cisco.com/c/dam/en/us/td/docs/voice_ip_comm/cuipph/MPP/6800-DECT/deployment/CiscoDECT6800DeploymentGuide.pdf' },
  ],
});
