import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const primaryTunnel = '102: METRO-01';
const provisioned = state => state.provision === 'installed';
const riverAvailable = state => state.duct !== 'river-loss';
const diversitySelected = state => state.diversity === 'metro01';
const preflightReadings = ['existing-route', 'duct-register', 'capacity', 'tunnel-probes', 'reference-probe'];
const serviceReadings = ['recorded-route', 'tunnel-probes', 'reference-probe'];

function hasReadings(history, ids) {
  return ids.every(id => history.some(event => event.diagnosticId === id));
}

const freezeDraft = state => provisioned(state) ? 'The approved tunnel has been created. Its creation settings are closed for this ticket.' : undefined;

export const ncs4000SrlgDiversityLab = lab({
  id: 'ncs4000-srlg-diversity', area: 'Installed optical transport', level: 'Architect', kind: 'Design', minutes: 13,
  title: 'Commission a duct-diverse ODU tunnel on Cisco NCS 4000',
  summary: 'Compare recorded optical routes and spare capacity, create a second 1+0 tunnel in CTC, and prove it stays up when the original duct fails.',
  ticket: 'Operations needs a second ODU2 transport tunnel from West to East, where METRO-01 already carries service. A cheaper alternate has a different set of line links. Determine whether it also uses a separate duct, commission METRO-02, and prove the new path survives loss of the original duct.',
  constraints: [
    'Create METRO-02 as a new 1+0 ODU TUNNEL from West to East on the supported NCS4K-4H-OPW-QC2 interfaces. Leave METRO-01 and the unrelated meter service in place.',
    'A shared risk link group (SRLG) identifies links that can fail together. Use the fiber records to verify that the new path avoids the original duct, and record the computed route for handover.',
    'Use the simulator’s duct-loss rehearsal. Test each tunnel independently. The two 1+0 tunnels do not trigger automatic protection switching between services.',
  ],
  nodes: [
    node('ctc', 'CISCO TRANSPORT CONTROLLER', 'Network view and ODU TUNNEL creation wizard'),
    node('west', 'WEST NCS 4016', 'Shared GMPLS head for both ODU tunnels', 'ncs4016-sa-ac'),
    node('line', 'WEST OTN LINE CARD', 'NCS4K-4H-OPW-QC2 interfaces for the two Metro tunnels', 'ncs4k-4h-opw-qc2'),
    node('river', 'RIVER DUCT', 'Shared conduit for two distinct line paths'),
    node('ridge', 'RIDGE DUCT', 'Physically separate conduit with spare ODU capacity'),
    node('east', 'EAST NCS 4009', 'Common tail with two separately tested ODU handoffs', 'ncs4009-sa-ac'),
    node('reference', 'METER SERVICE', 'Independent ODU service on a separate line shelf and route', 'ncs4k-2h-o-k'),
  ],
  links: [
    link('ctc', 'west', 'Existing CTC management path'),
    link('west', 'line', 'Installed OTN line card'),
    link('line', 'river', 'R1 · METRO-01 fiber', upIf(riverAvailable)),
    link('river', 'east', 'R2 · METRO-01 fiber', upIf(riverAvailable)),
    link('east', 'river', 'B2 · separate River alternate fiber', upIf(riverAvailable)),
    link('river', 'line', 'B1 · separate River alternate fiber', upIf(riverAvailable)),
    link('line', 'ridge', 'G1 · Ridge fiber'),
    link('ridge', 'east', 'G2 · Ridge fiber'),
    link('east', 'reference', 'Existing metering transport on a separate conduit'),
  ],
  controls: [
    {...control('protection', 'ctc', 'Protection Type', '1+0',
      option('1+0', '1+0 · one working path'), option('1+1', '1+1 · working and protect paths')), blockReason: freezeDraft},
    {...control('diversity', 'ctc', 'Diversity', 'none',
      option('none', 'Unchecked · normal route computation'), option('metro01', primaryTunnel)), blockReason: freezeDraft},
    {...control('record', 'ctc', 'Record Route', 'off', option('off', 'Unchecked'), option('on', 'Checked')), blockReason: freezeDraft},
    {...control('provision', 'ctc', 'ODU TUNNEL · METRO-02', 'draft',
      option('draft', 'Circuit Attributes · West to East'), option('installed', 'Finish')),
    blockReason: (state, value) => {
      if (value === 'draft') return 'METRO-02 is in service. Changes to the installed tunnel are outside this commissioning ticket.';
      if (state.protection !== '1+0') return 'CTC circuit diversity for an ODU TUNNEL uses protection type 1+0.';
      if (!diversitySelected(state)) return 'The change requires physical separation from METRO-01. Select that circuit in Diversity before creating the new tunnel.';
      if (state.record !== 'on') return 'Enable Record Route so the actual computed path can be checked at handover.';
    }},
    {...control('duct', 'river', 'Simulated duct-loss rehearsal', 'normal',
      option('normal', 'River duct in service'), option('river-loss', 'Simulate one failure of the River duct')),
    blockReason: (state, value) => value === 'river-loss' && !provisioned(state)
      ? 'Commission METRO-02 before running the failure rehearsal.' : undefined},
  ],
  diagnostics: [
    diagnostic('existing-route', 'ctc', 'CTC network view > OTN > Circuits · read METRO-01', () =>
      '102: METRO-01 is an existing ODU2 tunnel with protection type 1+0 and head West. Its recorded sequence is West, R1, Riverside POP, R2, East. Its NCS4K-4H-OPW-QC2 interfaces support the ODU TUNNEL diversity feature.'),
    diagnostic('duct-register', 'river', 'Compare the as-built fiber routes and shared risks', () =>
      'The existing R1/R2 path and the lower-cost B1/B2 alternate use different links and intermediate nodes, but both pass through the River duct (SRLG 31). The G1/G2 Ridge path uses a different conduit (SRLG 72). West and East are common endpoints.'),
    diagnostic('capacity', 'line', 'Read the candidate route capacity and optical interfaces', () =>
      'METRO-02 requires eight 1.25 Gb/s tributary slots for one ODU2. The least available across R1/R2 is four slots, across B1/B2 is sixteen, and across G1/G2 is eight. B1/B2 has the lower route cost of the two feasible paths. All candidates use compatible installed OTN interfaces.'),
    diagnostic('draft-evaluation', 'ctc', 'Review the planned request against the topology record', state => {
      if (state.protection !== '1+0') return 'This draft requests 1+1. The documented ODU TUNNEL Diversity workflow applies to 1+0 circuits.';
      if (!diversitySelected(state)) return 'The draft requests a capacity-feasible path without a diversity reference. The lower-cost candidate is B1/B2, which uses the same River duct as METRO-01.';
      return 'The draft references the existing West-head METRO-01. The GMPLS computation can use G1/G2, which has room for the ODU2 and shares no duct SRLG with METRO-01. Check the recorded route after Finish.';
    }),
    diagnostic('recorded-route', 'ctc', 'CTC network view > OTN > Circuits · check the resulting paths', state => {
      if (!provisioned(state)) return 'METRO-02 has not been created yet.';
      const first = riverAvailable(state) ? 'up over R1/R2' : 'down after loss of the River R1/R2 links';
      return 'METRO-01 is ' + first + ' (SRLG 31). METRO-02 is up over G1/G2 through Ridge POP (SRLG 72). Each is a West-head, East-tail 1+0 ODU2 tunnel with its own single working path.';
    }),
    diagnostic('tunnel-probes', 'east', 'Run fresh, separate continuity checks on both Metro handoffs', state => {
      const oldTest = riverAvailable(state) ? 'METRO-01 receives its own continuity frames over River.' : 'METRO-01 receives no continuity frames. It stays down with the River duct.';
      const newTest = provisioned(state) ? 'METRO-02 receives its own continuity frames over Ridge.' : 'METRO-02 has no provisioned handoff yet.';
      return oldTest + ' ' + newTest;
    }),
    diagnostic('reference-probe', 'reference', 'Run a fresh independent meter-service check', () =>
      'The meter service receives its own continuity frames over its established ODU route outside the River and Ridge ducts.'),
  ],
  checks: [
    check('preflight', 'Compare route risk, capacity, and service before provisioning', (_state, history) =>
      hasReadings(history.filter(event => event.state?.provision === 'draft'), preflightReadings),
      'The route record exposes the shared River duct, the capacity check shows Ridge fits, and the original and reference paths pass baseline checks.',
      'Before Finish, read the existing route, the duct register and capacity, then check the existing Metro and meter services.'),
    check('diverse-route', 'Verify the installed same-head 1+0 tunnel and its recorded route', (state, history) =>
      provisioned(state) && diversitySelected(state) && state.record === 'on' && hasReadings(history.filter(event => event.state?.provision === 'installed'), ['recorded-route']),
      'METRO-02 uses G1/G2 on the separate Ridge duct. Both tunnels use West as the head and protection type 1+0.',
      'Create METRO-02 with METRO-01 as its Diversity reference, enable Record Route, and inspect the installed circuits.'),
    check('duct-proof', 'Verify both Metro handoffs and the meter service during a duct loss', (state, history) => {
      const activation = history.findIndex(event => event.controlId === 'provision');
      const loss = history.findLastIndex(event => event.controlId === 'duct' && event.value === 'river-loss');
      const restore = history.findLastIndex(event => event.controlId === 'duct' && event.value === 'normal');
      return provisioned(state) && riverAvailable(state) && activation >= 0 && loss > activation && restore > loss &&
        hasReadings(history.slice(activation + 1, loss), serviceReadings) &&
        hasReadings(history.slice(loss + 1, restore), serviceReadings) &&
        hasReadings(history.slice(restore + 1), serviceReadings);
    }, 'The River failure stopped METRO-01. METRO-02 and the separate meter service kept passing fresh checks. Both Metro tunnels are back in service.',
    'With both tunnels active, verify the recorded routes and run both probe actions. Repeat during the simulated loss, then restore River and repeat all three checks.'),
  ],
  resources: [
    {label: 'Cisco NCS 4000 CTC ODU TUNNEL creation and circuit diversity', url: 'https://www.cisco.com/c/en/us/td/docs/routers/ncs4000/software/configure/guide/configurationguide/configure-circuits-ctc.html'},
    {label: 'Cisco NCS 4000 GMPLS circuit behavior and diversity constraints', url: 'https://www.cisco.com/c/en/us/td/docs/routers/ncs4000/software/configure/guide/configurationguide/configure-otn-circuits-cli.html'},
  ],
});
