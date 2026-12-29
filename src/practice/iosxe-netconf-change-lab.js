import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const port = 'GigabitEthernet1/0/12';
const uplink = 'TenGigabitEthernet1/1/1';
const original = '10';
const approved = '20';
const vlans = [original,approved,'30'];
const netconfGuide = 'https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/prog/configuration/1718/b-1718-programmability-cg/netconf_protocol.html';
const running = state => state.runningVlan.split('-')[0];
const pending = state => state.runningVlan.endsWith('-pending');
const peerActive = state => state.peerJob==='working';
const localLock = (state,store) => state[store+'Lock']==='owned';
const draftPresent = state => peerActive(state) && !localLock(state,'candidate');
const appReachable = state => running(state)===approved;
const trialState = approved+'-pending';

const readings = {
  hello:'capabilities',
  'get-config candidate':'candidate',
  'get-config running':'running',
  'probe app':'application',
};

function configuration(state,store) {
  const vlan = store==='candidate' ? state.candidateVlan : running(state);
  const note = store==='running' && pending(state) ? ' · confirmation pending' : '';
  const description = store==='candidate' && draftPresent(state) ? 'Inventory probe draft' : 'Core trunk';
  return [
    '<get-config> from '+store+note,
    port+' · access VLAN '+vlan,
    uplink+' · description '+description,
  ].join('\n');
}

function openNetconfSession(hostname,api) {
  let rollbackVlan;

  function lock(store,state) {
    if (localLock(state,store)) return 'The '+store+' lock already belongs to session 82.';
    if (peerActive(state)) {
      return store==='running'
        ? '<rpc-error> lock-denied. Session 77 holds the running lock.'
        : '<rpc-error> lock-denied. Another session left an outstanding candidate edit. Inspect both datastores and coordinate the handoff.';
    }
    api.apply(store+'Lock','owned');
    return '<ok/> Session 82 holds the '+store+' lock.';
  }

  function unlock(store,state) {
    if (!localLock(state,store)) return '<rpc-error> The '+store+' lock does not belong to this session.';
    if (store==='candidate') api.apply('candidateVlan',running(state));
    api.apply(store+'Lock','free');
    return '<ok/> Released the '+store+' lock.';
  }

  function commit(confirmed,state) {
    if (peerActive(state) && !localLock(state,'running')) return '<rpc-error> in-use. Session 77 still owns the running configuration lock.';
    if (!localLock(state,'candidate') || !localLock(state,'running')) return 'Acquire both locks before committing this ticket.';
    if (pending(state)) {
      if (confirmed) return 'This lab already has an open trial. Use commit to confirm or wait rollback to advance the timer.';
      api.apply('runningVlan',running(state));
      rollbackVlan = undefined;
      return '<ok/> Confirmed the trial in the same session. Automatic rollback was canceled.';
    }
    if (state.candidateVlan===running(state)) return '<ok/> Candidate and running already match.';
    if (confirmed) {
      rollbackVlan = running(state);
      api.apply('runningVlan',state.candidateVlan+'-pending');
      return '<ok/> Candidate applied temporarily with <confirm-timeout>120</confirm-timeout>. Probe the application before sending commit.';
    }
    api.apply('runningVlan',state.candidateVlan);
    return '<ok/> Applied immediately. This commit did not open a trial.';
  }

  function interpret(command) {
    const state = api.state();
    if (command==='?' || command==='help') return [
      'hello', 'get-config candidate', 'get-config running',
      'lock running', 'lock candidate', 'edit-config candidate vlan <10 | 20 | 30>', 'validate candidate',
      'discard-changes', 'commit confirmed', 'probe app', 'commit', 'wait rollback', 'unlock candidate', 'unlock running',
    ].join('\n');
    if (Object.hasOwn(readings,command)) return api.inspect(readings[command]);
    if (command==='wait rollback') {
      if (!pending(state)) return 'No confirmation timer is active.';
      api.apply('runningVlan',rollbackVlan);
      api.apply('candidateVlan',rollbackVlan);
      rollbackVlan = undefined;
      return 'Simulated confirmation deadline passed. IOS XE restored the pre-trial running configuration.';
    }
    if (command==='commit' || command==='commit confirmed') return commit(command==='commit confirmed',state);
    if (command==='validate candidate') return api.inspect('validation');
    if (pending(state)) return 'Finish the trial with commit or wait rollback before editing or releasing locks.';
    const datastore = /^(lock|unlock) (candidate|running)$/.exec(command);
    if (datastore) return datastore[1]==='lock' ? lock(datastore[2],state) : unlock(datastore[2],state);
    if (command==='discard-changes') {
      if (!localLock(state,'candidate')) return 'Coordinate with the draft owner first. The ticket session has no candidate lock.';
      api.apply('candidateVlan',running(state));
      return '<ok/> Candidate reset to the current running configuration.';
    }
    if (/^edit-config running\b/.test(command)) return '<rpc-error> Running is read-only through NETCONF while the candidate capability is enabled.';
    const vlan = /^edit-config candidate vlan (10|20|30)$/.exec(command)?.[1];
    if (vlan) {
      if (!localLock(state,'candidate')) return 'Acquire the candidate lock before editing the shared datastore.';
      api.apply('candidateVlan',vlan);
      return '<ok/> Staged access VLAN '+vlan+' on '+port+' in the candidate.';
    }
    return 'Command outside this lab’s NETCONF client shorthand. Type ? for the supported operations.';
  }

  return {prompt:()=>hostname+'[82]>',interpret};
}

function finalTrial(history) {
  const finish = history.findLastIndex(event=>event.controlId==='runningVlan' && event.before===trialState && event.value===approved);
  if (finish<0) return null;
  const start = history.slice(0,finish).findLastIndex(event=>event.controlId==='runningVlan');
  if (history[start]?.before!==original || history[start]?.value!==trialState) return null;
  return {start,finish};
}

function reviewedCandidate(history) {
  const trial = finalTrial(history);
  if (!trial) return false;
  const before = history.slice(0,trial.start);
  const changed = before.findLastIndex(event=>event.controlId);
  return ['candidate','running','validation'].every(id=>before.slice(changed+1).some(event=>event.diagnosticId===id &&
    localLock(event.state,'candidate') && localLock(event.state,'running') && !peerActive(event.state) &&
    event.state.candidateVlan===approved && running(event.state)===original));
}

function hasTrialProbe(history) {
  const trial = finalTrial(history);
  return !!trial && history.slice(trial.start+1,trial.finish).some(event=>
    event.diagnosticId==='application' && event.state.runningVlan===trialState);
}

function completedTransaction(state) {
  return !pending(state) && appReachable(state) && !peerActive(state) && state.candidateVlan===approved &&
    !localLock(state,'candidate') && !localLock(state,'running');
}

export const iosxeNetconfChangeLab = lab({
  id:'iosxe-netconf-candidate-change',area:'Network automation and change control',title:'Stage and verify an IOS XE change through NETCONF',
  summary:'Coordinate a shared-datastore handoff, validate the candidate and active configuration separately, then confirm an application-proven change.',
  ticket:'Move the test workstation on '+port+' from staging VLAN 10 to service VLAN 20 on a Catalyst 9300. A separate inventory job has a draft uplink description and holds the running lock. Coordinate its handoff before editing, change only the access VLAN, and confirm your trial after proving application reachability.',
  constraints:[
    'The switch runs IOS XE 17.18 and the candidate datastore is already enabled. Use the NETCONF client Console on AUTOMATION. The commands are lab client shorthand. NETCONF itself exchanges XML RPCs.',
    'Session 77 owns the running lock and left a candidate draft. Read the capabilities and the candidate while it is active, then have the job owner discard its draft and release the running lock. In session 82, lock running first and then lock candidate.',
    'VLAN 30 is a valid staging alternative with no path to the service. Compare the staged candidate with running and validate it before applying a trial. The probe renews the workstation address before testing the application. Confirm with commit, release both locks, and check the final running result. The command wait rollback advances the lab’s 120-second timeout.',
  ],
  kind:'Change',level:'Professional',minutes:14,
  nodes:[
    node('runner','AUTOMATION','NETCONF client on the separate management path','iosxe'),
    node('job','INVENTORY JOB','Existing NETCONF session 77 and configuration handoff'),
    node('switch','CATALYST 9300','IOS XE 17.18 running and candidate datastores','c9300'),
    node('workstation','TEST WORKSTATION','Pilot access port '+port),
    node('application','INVENTORY SERVICE','Approved application reachable on the VLAN 20 path'),
  ],
  links:[
    link('runner','switch','NETCONF management connection'),
    link('job','switch','Independent inventory session'),
    link('workstation','switch','Pilot access link'),
    link('switch','application','Application path through VLAN 20',healthyIf(appReachable)),
  ],
  controls:[
    control('peerJob','job','Inventory job handoff','working',option('working','Session 77 active · requires the running lock and drafts an uplink edit'),
      option('cleared','Job owner discarded its draft and released its lock')),
    {...control('candidateLock','runner','Candidate datastore lock','free',option('free','Released'),option('owned','Session 82')),consoleOnly:true},
    {...control('runningLock','runner','Running datastore lock','free',option('free','Released'),option('owned','Session 82')),consoleOnly:true},
    {...control('candidateVlan','runner','Candidate access VLAN',original,...vlans.map(vlan=>option(vlan,vlan))),consoleOnly:true},
    {...control('runningVlan','runner','Running access VLAN',original,...vlans.flatMap(vlan=>[option(vlan,vlan),option(vlan+'-pending',vlan+' awaiting confirmation')])),consoleOnly:true},
  ],
  consoles:{runner:{label:'NETCONF client',hint:'hello',openSession:openNetconfSession}},
  diagnostics:[
    diagnostic('capabilities','runner','Read session 82 capabilities',()=>[
      '<hello> capability excerpt for session 82',
      'urn:ietf:params:netconf:base:1.1',
      'urn:ietf:params:netconf:capability:candidate:1.0',
      'urn:ietf:params:netconf:capability:confirmed-commit:1.1',
      'The candidate accepts edits. Commit applies them to running.',
    ].join('\n')),
    diagnostic('candidate','runner','Read configuration staged in candidate',state=>configuration(state,'candidate')),
    diagnostic('running','switch','Read active configuration and the protected uplink',state=>configuration(state,'running')),
    diagnostic('validation','runner','Validate candidate schema',()=>
      '<validate> source candidate: <ok/>. The modeled configuration is valid. Verify the intended VLAN and test the application separately.'),
    diagnostic('application','workstation','Open a fresh inventory service connection',state=>appReachable(state)
      ? 'The workstation reaches the inventory service. The response is HTTP 200 over VLAN 20.'
      : 'The workstation cannot reach the inventory service from VLAN '+running(state)+'.'),
  ],
  checks:[
    check('handoff','Verify candidate support and identify the existing draft', (state,history)=>{
      const released = history.findLastIndex(event=>event.controlId==='peerJob' && event.value==='cleared');
      const preflight = released<0 ? [] : history.slice(0,released);
      return !peerActive(state) && preflight.some(event=>event.diagnosticId==='capabilities') &&
        preflight.some(event=>event.diagnosticId==='candidate' && draftPresent(event.state));
    },'The client inspected the capabilities and observed the other session’s draft before the owner handoff.',
    'While the inventory job is active, read hello and get-config candidate. Then coordinate its handoff on INVENTORY JOB.'),
    check('candidate','Review and validate both datastores while separately locked',(_state,history)=>reviewedCandidate(history),
      'The validated candidate contained VLAN 20 while running still held VLAN 10, with both locks owned by this session.',
      'Lock running and then candidate, stage VLAN 20, read both datastores, and validate candidate before starting the trial.'),
    check('trial','Confirm only after the application succeeds during the trial',(state,history)=>appReachable(state) && !pending(state) && hasTrialProbe(history),
      'The temporary change passed a fresh application probe before you confirmed it.',
      'Use commit confirmed, probe app while the trial is active, then submit commit before the deadline.'),
    check('cleanup','Release both locks and read the final running configuration',(state,history)=>{
      if (!completedTransaction(state) || !finalTrial(history)) return false;
      const lastChange = history.findLastIndex(event=>event.controlId);
      return history.slice(lastChange+1).some(event=>event.diagnosticId==='running' && completedTransaction(event.state));
    },'Running keeps VLAN 20, the original uplink description is intact, and both datastores are available to other sessions.',
    'After confirmation, unlock candidate and running, then read the final running configuration.'),
  ],
  resources:[
    {label:'Cisco IOS XE 17.18 NETCONF capabilities, candidate locks, and confirmed commit',url:netconfGuide},
    {label:'Cisco Catalyst 9300 programmability release notes',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-1/release_notes/ol-17-1-9300.html'},
  ],
});
