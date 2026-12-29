import { check, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const primaryPatched = state => state.oscLead === 'sfp0-rx';
const secondaryPatched = state => state.oscLead === 'sfp1-rx';
const baselineReadings = ['alarms', 'terminations', 'neighbor', 'optical-line', 'patch-record'];
const oscReadings = ['alarms', 'terminations', 'neighbor'];
const serviceReadings = ['protection', 'payload'];

function hasReadings(events, ids) {
  return ids.every(id => events.some(event => event.diagnosticId === id));
}

function initialReadings(history) {
  const firstPatch = history.findIndex(event => event.controlId === 'oscLead');
  return firstPatch === -1 ? history : history.slice(0, firstPatch);
}

function currentReadings(history) {
  const lastPatch = history.findLastIndex(event => event.controlId === 'oscLead');
  return history.slice(lastPatch + 1);
}

export const ons15454OscRecoveryLab = lab({
  id: 'ons15454-osc-recovery', area: 'Installed optical transport', level: 'Professional', kind: 'Incident', minutes: 12,
  title: 'Restore the primary OSC on an ONS 15454 M6',
  summary: 'Follow one 1510 nm supervisory patch to the controller, restore the missing CTC neighbor, and confirm that the protected customer circuit keeps carrying traffic.',
  ticket: 'After work on the Harbor shelf, Cisco Transport Controller (CTC) lost the directly connected East Terminal. The Harbor shelf is still reachable over its local craft LAN, and the customer reports that the protected Ethernet circuit still works. Identify which path failed and restore visibility with the approved single-jumper change.',
  constraints: [
    'The installed pair runs Release 11.1.3. Harbor is an ONS 15454 M6 with a TNCE. East is a legacy ANSI ONS 15454. Their existing primary optical service channel (OSC) uses OC-3 and carries the section data communications channel (SDCC).',
    'The approved change is the controller end of the labeled single-mode LC receive jumper. The transmitter patch, line span, amplifiers, protection and CTC provisioning are outside the work order.',
    'Run a fresh bidirectional Ethernet continuity test before and after the patch. The 10GbE service has Y-cable transponder protection, with its working side selected.',
  ],
  nodes: [
    node('ctc', 'HARBOR CTC', 'Local Cisco Transport Controller session with alarms, OSC and network views'),
    node('harbor', 'HARBOR ONS 15454 M6', 'Live optical shelf and protected Ethernet service', '15454-m6-sa'),
    node('tnce', 'HARBOR TNCE', 'Slot 1 controller with an ONS-SE-155-1510 in SFP1 and a reserved FE/GE pluggable in SFP2', '15454-m-tnce-k9'),
    node('booster', 'HARBOR OPT-BST-E', 'Booster card with the incoming OSC wavelength separated at OSC-TX', '15454-opt-bst-e'),
    node('east', 'EAST ONS 15454', 'Legacy ANSI terminal sharing the existing DWDM span', '15454-sa-hd'),
    node('service', 'ETHERNET SERVICE TEST', 'Harbor and East client endpoints on the protected circuit'),
  ],
  links: [
    link('ctc', 'harbor', 'Existing local craft LAN'),
    link('harbor', 'tnce', 'Slot 1 controller and shelf backplane'),
    link('harbor', 'booster', 'Existing C-band payload to the line card'),
    link('booster', 'east', 'Bidirectional DWDM span · client wavelengths and 1510 nm OSC'),
    link('tnce', 'booster', 'Fixed outgoing path · TNCE SFP1 TX to OPT-BST-E OSC-RX'),
    {...link('booster', 'tnce', 'Incoming OSC · OPT-BST-E OSC-TX to TNCE SFP1 RX', upIf(primaryPatched)),
      connected: primaryPatched},
    {...link('booster', 'tnce', 'Incoming OSC mispatch · OPT-BST-E OSC-TX to TNCE SFP2 RX', () => 'down'),
      connected: secondaryPatched},
    link('harbor', 'service', 'Harbor working and protect transponder handoff'),
    link('service', 'east', 'East customer Ethernet handoff'),
  ],
  controls: [
    patchCable('oscLead', 'tnce', 'HBR-OSC-RX · simplex LC at TNCE', 'parked', 'fiber-simplex',
      option('parked', 'Capped maintenance parking position'),
      option('sfp0-rx', 'SFP1 RX · primary OC-3'),
      option('sfp1-rx', 'SFP2 RX · secondary FE/GE')),
  ],
  diagnostics: [
    diagnostic('alarms', 'ctc', 'Harbor node view > Alarms · read current conditions', state => primaryPatched(state)
      ? 'Harbor TNCE primary OC-3 loss of signal and the SDCC Termination Failure (EOC) have cleared. The incoming line and Ethernet service report no new alarms.'
      : 'Harbor TNCE primary OC-3 reports loss of signal. SDCC Termination Failure (EOC) is present. The booster line input still receives optical power.'),
    diagnostic('terminations', 'ctc', 'Harbor node view > Provisioning > Comm Channels > OSC', state => {
      const primary = 'Harbor has a primary OC-3 termination on the slot 1 TNCE. The front cage is labeled SFP1. The OSC guide calls it SFP-0, and CTC uses PPM port 1 for OC-3 provisioning.';
      if (primaryPatched(state)) return primary + ' The primary OC-3 receiver now has a signal.';
      if (secondaryPatched(state)) return primary + ' SFP2 supports FE/GE. The primary OC-3 receiver still has no signal.';
      return primary + ' The primary OC-3 receiver has no signal.';
    }),
    diagnostic('neighbor', 'ctc', 'CTC network view · refresh and open the East terminal', state => primaryPatched(state)
      ? 'A fresh read of the East shelf succeeds through the recovered Harbor–East OSC. The directly connected East terminal is visible in network view and its current shelf view opens.'
      : 'The Harbor local session works. East is unavailable through the direct OSC and a request for its current shelf view fails.'),
    diagnostic('optical-line', 'booster', 'OPT-BST-E > Provisioning > Optical Line > Parameters', () =>
      'Harbor OPT-BST-E LINE-RX receives the live multiplexed span. The extracted 1510 nm supervisory signal is present at OSC-TX (Port 4), and the C-band payload is present on the line.'),
    diagnostic('patch-record', 'tnce', 'Trace HBR-OSC-RX against the controller patch record', state => {
      const position = {parked: 'capped in its maintenance parking position', 'sfp0-rx': 'seated in the primary receiver', 'sfp1-rx': 'seated in the secondary receiver'};
      return 'HBR-OSC-RX starts at the OPT-BST-E OSC-TX output and is assigned to the slot 1 TNCE SFP1 RX. Its controller end is ' + (position[state.oscLead] ?? 'unplugged') + '. The outgoing SFP1 TX lead and all line fibers remain seated.';
    }),
    diagnostic('protection', 'harbor', 'Harbor node view > Maintenance > Protection · inspect the service', () =>
      'The 10GbE service’s Y-cable transponder protection group stays on its working member, and the protect member is available. No protection switch has been requested.'),
    diagnostic('payload', 'service', 'Run fresh bidirectional Ethernet continuity on the protected circuit', (_state, history) => {
      const sample = history.filter(event => event.diagnosticId === 'payload').length + 1;
      return 'Test ' + sample + ' · Harbor to East: 1,000 of 1,000 frames. East to Harbor: 1,000 of 1,000 frames. Both directions use the original protected service and its working transponders.';
    }),
  ],
  checks: [
    check('isolate', 'Isolate the fault to the local supervisory receive branch', (_state, history) =>
      hasReadings(initialReadings(history), baselineReadings),
      'CTC can reach Harbor locally. The East OSC neighbor is missing while the booster sees both the payload and the 1510 nm signal. The receive jumper is isolated as the fault.',
      'Before moving the jumper, read Harbor alarms and existing OSC provisioning, check current East visibility, and compare the booster reading with the TNCE patch record.'),
    check('osc', 'Verify the repaired primary OSC and fresh East visibility', (state, history) =>
      primaryPatched(state) && hasReadings(currentReadings(history), oscReadings),
      'CTC sees the primary OC-3 receive signal, the SDCC alarm clears, and a fresh read of the East terminal succeeds.',
      'Reconnect the documented primary receive path. Refresh the Harbor alarms, OSC termination and East shelf view after the last patch.'),
    check('payload-continuity', 'Prove the protected payload stayed in service', (state, history) =>
      primaryPatched(state) && hasReadings(initialReadings(history), serviceReadings) &&
      hasReadings(currentReadings(history), serviceReadings),
    'The same working transponders and bidirectional Ethernet circuit pass fresh checks before and after the OSC repair.',
    'Read the working/protect state and run the Ethernet test before the patch. Repeat both after restoring the supervisory neighbor.'),
  ],
  resources: [
    {label: 'Cisco ONS 15454 Release 11.x OSC wavelength, primary port and controller roles', url: 'https://www.cisco.com/c/en/us/td/docs/optical/r11/dwdm/linecard-config/guide/b-ons-line-card-configuration-r11/b-ons-line-card-configuration-r11_chapter_011.html'},
    {label: 'Cisco ONS 15454 Release 11.x CTC OSC terminations and mixed OC-3 networks', url: 'https://www.cisco.com/c/en/us/td/docs/optical/r11/dwdm/controlcard-config/guide/b-ons-11-control-card-node-config/b-ons-11-control-card-node-config_chapter_0110.html'},
    {label: 'Cisco ONS 15454 Release 11.x CTC optical line measurements and OSC troubleshooting', url: 'https://www.cisco.com/c/en/us/td/docs/optical/r11/dwdm/troubleshooting/guide/b-454-ts-r11-ons/b-454-11-ts-ons_chapter_01.html'},
    {label: 'Cisco ONS 15454 Release 11.x Y-cable client protection', url: 'https://www.cisco.com/c/en/us/td/docs/optical/r11/dwdm/linecard-config/guide/b-ons-line-card-configuration-r11/b-ons-line-card-configuration-r11_chapter_01010.html'},
  ],
});
