import { check, control, diagnostic, healthyIf, lab, link, node, option as o, patchCable, upIf } from './define.js';

const databasePeak = 1100;
const fabricBBaseline = 650;
const archivePeak = 700;
const fabricBBudget = 2200;
const fabricAOnline = state => state.fabricA==='online';
const archiveLoad = state => state.archiveJob==='running' ? archivePeak : 0;
const projectedFabricB = state => fabricBBaseline+databasePeak+archiveLoad(state);
const fabricBCapacity = state => projectedFabricB(state)<=fabricBBudget;
const readyToIsolate = state => fabricAOnline(state) && state.hostPaths==='b-only' && fabricBCapacity(state);
const ranOnFabricB = state => !fabricAOnline(state) && state.hostPaths!=='a-only' && fabricBCapacity(state);
const multipathRestored = state => fabricAOnline(state) && state.hostPaths==='both';

function checkedCapacityBeforeIsolation(_state, history) {
  const isolation = history.findLastIndex(event => event.controlId==='fabricA' && event.value==='isolated');
  if (isolation===-1) return false;
  const preparation = history.slice(0,isolation);
  const lastChange = preparation.findLastIndex(event => event.controlId);
  return preparation.slice(lastChange+1).some(event =>
    event.diagnosticId==='b-capacity' && readyToIsolate(event.state));
}

function measuredRestoration(state, history) {
  if (!multipathRestored(state) || state.archiveJob!=='running') return false;
  const isolation = history.findLastIndex(event => event.controlId==='fabricA' && event.value==='isolated');
  const resume = history.findLastIndex(event => event.controlId==='archiveJob' && event.value==='running');
  if (isolation===-1 || resume<=isolation) return false;
  const recovery = history.slice(isolation+1,resume);
  const lastPathChange = recovery.findLastIndex(event => ['fabricA','hostPaths'].includes(event.controlId));
  return recovery.slice(lastPathChange+1).some(event =>
    event.diagnosticId==='host-paths' && multipathRestored(event.state));
}

const directorDrain = lab({
  id:'mds-director-maintenance-drain',
  area:'Data center',
  title:'Drain an MDS director before a maintenance window',
  summary:'Move live storage I/O to the independent fabric, verify capacity, and restore both paths before resuming archive work.',
  ticket:'Facilities need a simulated power-off of the Fabric A director. Both database paths are already healthy. Prepare Fabric B to carry the database peak, move the host’s I/O to B before isolating A, and prove the storage service continues during the outage. Restore redundancy before resuming the deferred archive job.',
  level:'Professional',kind:'Change',minutes:12,
  constraints:[
    'Both initiator paths reach the same database LUN. Keep its zoning and array target mappings in place.',
    'The archive job and other active workloads share Fabric B. The scheduler can defer the archive until after both database paths return.',
    'Take only Fabric A offline. The two fabrics are independent, and Fabric B must stay within its 2,200 MB/s operating budget throughout the isolated test.',
  ],
  nodes:[
    node('db','UCS-DB','Database host with two Fibre Channel HBA paths','ucs-c220'),
    node('director','MDS-A','Fabric A MDS 9700 director','mds9700'),
    node('backup','MDS-B','Independent Fabric B MDS switch','mds9300'),
    node('archive','ARCHIVE','Deferrable job on the backup fabric'),
    node('array','DB-ARRAY','Same database volume through two independent targets'),
  ],
  links:[
    link('db','director','Host HBA-A',upIf(fabricAOnline)),
    link('director','array','Fabric A target path',upIf(fabricAOnline)),
    link('db','backup','Host HBA-B',healthyIf(state=>fabricAOnline(state) || ranOnFabricB(state))),
    link('backup','array','Fabric B target path',healthyIf(state=>fabricAOnline(state) || fabricBCapacity(state))),
    link('archive','backup','Archive I/O over Fabric B'),
  ],
  controls:[
    control('hostPaths','db','Database multipath policy','both',
      o('both','Use both paths when available'),o('b-only','Drain A · send I/O over B'),o('a-only','Pin I/O to A')),
    control('archiveJob','archive','Archive schedule','running',
      o('running','Run the normal job'),o('deferred','Defer until both database paths return')),
    control('fabricA','director','Fabric A maintenance state','online',
      o('online','Director forwarding'),o('isolated','Simulate the approved power-off')),
  ],
  diagnostics:[
    diagnostic('b-capacity','backup','Read projected Fabric B load and current I/O path',state=>{
      const projected = projectedFabricB(state);
      const result = fabricBCapacity(state) ? 'The projected load fits the operating budget.' : 'The projected load exceeds the operating budget.';
      const hostTraffic = {both:'Both paths are eligible.', 'a-only':'I/O is pinned to A.', 'b-only':'The host is sending database I/O over B.'};
      return `Fabric B: ${fabricBBaseline} MB/s baseline + ${databasePeak} MB/s database peak + ${archiveLoad(state)} MB/s archive = ${projected} MB/s. Budget: ${fabricBBudget} MB/s. ${result}\n${hostTraffic[state.hostPaths]}`;
    }),
    diagnostic('io-window','db','Run peak database reads and writes',state=>{
      if (!fabricAOnline(state) && state.hostPaths==='a-only') return 'I/O fails. The host is pinned to the offline Fabric A path.';
      if (!fabricAOnline(state) || state.hostPaths==='b-only') {
        return fabricBCapacity(state) ? 'Peak database I/O completed over Fabric B. All requests met the response-time target.'
          : 'Fabric B still reaches the volume but the peak interactive I/O misses its response-time target.';
      }
      return 'Peak requests complete with Fabric A available. This sample does not prove Fabric B can carry the workload alone.';
    }),
    diagnostic('host-paths','db','Read the host multipath table',state=>
      `Database LUN: Fabric A ${fabricAOnline(state) ? 'visible' : 'offline'}, Fabric B visible. Active-path policy: ${state.hostPaths==='both' ? 'use both independent paths' : state.hostPaths==='a-only' ? 'A only' : 'B only'}.`),
  ],
  checks:[
    check('preflight','Record a safe load and path drain before Fabric A isolation',checkedCapacityBeforeIsolation,
      'Before bringing A down, the host was sending I/O over B and the projected maintenance load fit B’s budget.',
      'While A is online, move the host’s I/O to B, defer the archive, and record Fabric B’s load before isolating A.'),
    check('io-during-window','Complete a peak read/write probe during the outage',(_state,history)=>{
      const isolation = history.findLastIndex(event => event.controlId==='fabricA' && event.value==='isolated');
      if (isolation===-1) return false;
      const afterIsolation = history.slice(isolation+1);
      const restore = afterIsolation.findIndex(event => event.controlId==='fabricA' && event.value==='online');
      const maintenance = restore===-1 ? afterIsolation : afterIsolation.slice(0,restore);
      return !maintenance.some(event => (event.controlId==='archiveJob' && event.value==='running') ||
        (event.controlId==='hostPaths' && event.value==='a-only')) &&
        maintenance.some(event => event.diagnosticId==='io-window' && ranOnFabricB(event.state));
    },'The application reached its LUN and met its I/O response-time target using Fabric B with the A director offline.',
    'Repeat the isolation window if needed. Keep the archive deferred and the host on B while you run the peak I/O probe.'),
    check('return','Verify both paths before resuming archive work',measuredRestoration,
      'The host returned to both paths, the multipath table confirmed the restoration, and the normal archive schedule resumed.',
      'Restore Fabric A and both eligible host paths. Read the multipath table before resuming the archive.'),
  ],
  resources:[
    {label:'Cisco MDS single-fabric change and active dual-path validation',url:'https://www.cisco.com/c/en/us/td/docs/dcn/whitepapers/mds-9500-end-of-support-and-next-steps.html'},
    {label:'Cisco MDS 9000 high availability framework',url:'https://www.cisco.com/c/en/us/td/docs/dcn/mds9000/sw/9x/configuration/high-availability/cisco-mds-9000-nx-os-high-availability-configuration-guide-9x/high_availability_overview.html'},
  ],
});

const stableMemberAvailable = state => state.isolation!=='all-members';
const repairMemberEnabled = state => state.isolation==='none';
const linkHasCarrier = state => ['old','bypass'].includes(state.spanLead);
const repairMemberOnline = state => repairMemberEnabled(state) && linkHasCarrier(state);
const suspectErrors = state => repairMemberOnline(state) && state.spanLead==='old';
const channelAvailable = state => stableMemberAvailable(state) || repairMemberOnline(state);
const bothMembersClean = state => repairMemberOnline(state) && state.spanLead==='bypass' && stableMemberAvailable(state);
const replayActive = state => state.replay==='active';

function memberCounters(state) {
  if (!repairMemberOnline(state)) return 'fc1/47 is not forwarding. No current receive or credit counters on the isolated member.';
  if (!replayActive(state)) return 'fc1/47 is up. Start the representative workload for a loaded counter sample.';
  return suspectErrors(state)
    ? 'fc1/47 over the replay window: +42 invalid transmission words, +8 receive CRC errors, and +3 Credit Loss Recovery events.'
    : 'fc1/47 over the replay window: 0 new invalid transmission words, 0 receive CRC errors, and 0 Credit Loss Recovery events.';
}

function gatheredFaultEvidence(_state,history) {
  const originalUnplug = history.findLastIndex(event => event.controlId==='spanLead' &&
    event.before==='old' && event.value===null);
  if (originalUnplug===-1) return false;
  return ['suspect-counters','peer-counters'].every(id => history.slice(0,originalUnplug).some(event =>
    event.diagnosticId===id && suspectErrors(event.state) && replayActive(event.state)));
}

function isolatedOnlyBadMember(_state,history) {
  const bypass = history.findLastIndex(event => event.controlId==='spanLead' && event.value==='bypass');
  if (bypass===-1) return false;
  const beforeBypass = history.slice(0,bypass);
  const unplug = beforeBypass.findLastIndex(event => event.controlId==='spanLead' && event.value===null);
  const isolation = beforeBypass.findLastIndex(event => event.controlId==='isolation');
  return unplug!==-1 && isolation!==-1 && beforeBypass[isolation].value==='suspect' &&
    beforeBypass.slice(isolation+1,unplug).some(event => event.diagnosticId==='bundle' &&
      event.state.isolation==='suspect' && event.state.spanLead==='old');
}

function verifiedCleanReplay(state,history) {
  const lastRepair = history.findLastIndex(event => ['spanLead','isolation'].includes(event.controlId));
  return bothMembersClean(state) && !replayActive(state) && history.slice(lastRepair+1).some(event =>
    event.diagnosticId==='replay-result' && bothMembersClean(event.state) && replayActive(event.state));
}

const creditLossRepair = lab({
  id:'mds-isl-credit-loss-repair',
  area:'Data center',
  title:'Find the optical fault behind Fibre Channel credit loss',
  summary:'Compare parallel ISL members, move the faulty fiber cross-connect, and verify the repaired link under storage traffic.',
  ticket:'Storage response times spike across MDS PortChannel 10 even though VSANs 10 and 20 are operational. Capture counters on both members under load, isolate the suspect link while keeping its partner available, and repatch the marked duplex lead to the certified bypass. Restore both links and verify a clean storage replay.',
  level:'Professional',kind:'Incident',minutes:12,
  constraints:[
    'The healthy member can carry this maintenance workload alone. Confirm that PortChannel 10 still forwards through it before disconnecting the suspect fiber.',
    'The certified bypass spans the same optics and switch interfaces. Keep the PortChannel, zoning, link speed, credit settings, and VSANs 10 and 20 in place.',
    'Return the workload generator to idle after recording the clean replay.',
  ],
  nodes:[
    node('host','UCS-IO','UCS storage workload generator','ucs-c220'),
    node('edge','MDS-E','MDS 9300 access switch','mds9300'),
    node('director','MDS-W','MDS 9700 director and far-end ISL receiver','mds9700'),
    node('frame','PATCH-FRAME','Duplex LC cross-connect and certified bypass'),
    node('array','ARRAY','Storage targets in VSANs 10 and 20'),
  ],
  links:[
    link('host','edge','Initiator F ports'),
    link('edge','director','PortChannel 10 · healthy fc1/48',upIf(stableMemberAvailable)),
    {...link('edge','director','PortChannel 10 · fc1/47 via patch frame',state=>
      repairMemberOnline(state) ? (suspectErrors(state) ? 'degraded' : 'up') : 'down'),
      connected:linkHasCarrier},
    {...link('edge','frame','Lead parked on unused adapter',()=> 'down'),connected:state=>state.spanLead==='parking'},
    link('director','array','Target F ports'),
  ],
  controls:[
    control('replay','host','Storage workload','active',
      o('active','Representative VSAN 10 and 20 replay'),o('idle','Idle')),
    control('isolation','edge','PortChannel 10 maintenance isolation','none',
      o('none','Both member interfaces enabled'),o('suspect','Only fc1/47 disabled'),o('all-members','Both members disabled')),
    patchCable('spanLead','frame','Duplex LC lead from fc1/47', 'old', 'fiber',
      o('old','Original cross-connect'),o('bypass','Certified bypass to MDS-W fc4/11'),o('parking','Unused parking adapter')),
  ],
  diagnostics:[
    diagnostic('suspect-counters','edge','Sample detailed counters on fc1/47',memberCounters),
    diagnostic('peer-counters','director','Compare far-end counters on the two members',state=>{
      const partner = stableMemberAvailable(state) ? 'fc4/12: forwarding, no new receive errors or sustained TxWait.'
        : 'fc4/12: healthy member administratively isolated.';
      const selected = repairMemberOnline(state) ? suspectErrors(state) && replayActive(state)
        ? 'fc4/11: repeated credit recovery coincides with receive errors observed at MDS-E.' : 'fc4/11: forwarding.' : 'fc4/11: no forwarding peer.';
      return partner+'\n'+selected;
    }),
    diagnostic('bundle','edge','Confirm the bundle stays up during member isolation',state=>{
      if (!channelAvailable(state)) return 'PortChannel 10 has no forwarding member. Both VSANs have lost their path.';
      const members = [repairMemberOnline(state) && 'fc1/47', stableMemberAvailable(state) && 'fc1/48'].filter(Boolean).join(' and ');
      return `PortChannel 10 forwards through ${members}. Operational VSANs: 10, 20. This status does not measure delivery latency.`;
    }),
    diagnostic('replay-result','host','Record latency and new errors for the loaded replay',state=>{
      if (!replayActive(state)) return 'No replay is active. Start it before recording a counter and I/O sample.';
      if (!channelAvailable(state)) return 'Both storage traffic classes fail: PortChannel 10 is down.';
      if (suspectErrors(state)) return 'Both VSANs carry traffic, but I/O exceeds the latency target. The suspect member shows new optical errors and credit-loss events.';
      if (!bothMembersClean(state)) return 'Both VSANs complete the workload with one available member. The redundant capacity still needs to be restored.';
      return 'With both bundle members forwarding, both VSANs meet their latency target. No new CRC errors or credit-loss events occurred under representative load.';
    }),
  ],
  checks:[
    check('fault-evidence','Compare the degraded member and its healthy partner before repatching',gatheredFaultEvidence,
      'The captured readings show receive errors and credit loss specific to one loaded ISL member, with VSAN traffic still present.',
      'With the original lead connected and replay active, sample fc1/47 and compare the far-end counters.'),
    check('isolate-one','Keep the healthy member forwarding during the fiber move',isolatedOnlyBadMember,
      'The marked link was isolated, and a bundle reading confirmed VSANs 10 and 20 still forwarded through fc1/48 before the lead was removed.',
      'Disable fc1/47 only and read the PortChannel while the original lead is still connected.'),
    check('clean-replay','Restore redundant capacity and verify a clean replay',verifiedCleanReplay,
      'The repaired member rejoined the PortChannel. Both VSANs met their latency target without new link errors, then the workload was returned to idle.',
      'Patch the certified bypass, enable both members, record a successful loaded replay, then set the generator to idle.'),
  ],
  resources:[
    {label:'Cisco MDS congestion counters and credit loss recovery',url:'https://www.cisco.com/c/en/us/td/docs/dcn/mds9000/sw/9x/configuration/interfaces/cisco-mds-9000-nx-os-interfaces-configuration-guide-9x/congestion_avoidance_isolation.html'},
    {label:'Cisco MDS PortChannel member failure and redundancy',url:'https://www.cisco.com/c/en/us/td/docs/dcn/mds9000/sw/9x/configuration/interfaces/cisco-mds-9000-nx-os-interfaces-configuration-guide-9x/configuring_portchannels.html'},
  ],
});

export const storageChangeLabs = [directorDrain,creditLossRepair];
