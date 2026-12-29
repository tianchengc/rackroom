import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const targetRelease = '16.12.8';
const oldRelease = '16.6.8';
const packageCommand = 'request platform software package install auto-upgrade';
const complete = state=>state.window==='complete';
const inProgress = state=>state.upgrade==='started' && !complete(state);
const baseline = state=>state.upgrade==='idle';

const activeReads = {
  'show switch':'members',
  'show switch stack-ports summary':'stack-links',
  'show version':'versions',
  'show logging':'install-log',
  'show running-config | include software auto-upgrade':'auto-policy',
};

function openActiveConsole(hostname,api) {
  return {
    prompt:()=>hostname+'#',
    interpret(command) {
      if (command==='?' || command==='help') return [...Object.keys(activeReads),packageCommand].join('\n');
      if (Object.hasOwn(activeReads,command)) return api.inspect(activeReads[command]);
      if (command===packageCommand) {
        if (api.state().upgrade==='started') return '% Reconciliation has already been started in this maintenance replay.';
        api.apply('upgrade','started');
        return 'Started auto-upgrade for incompatible member 3. Members 1 and 2 remain on their running image. Check the installer log.';
      }
      if (['reload','configure terminal','conf t','write memory'].includes(command)) {
        return '% Only the one-time auto-upgrade of the incompatible member is in the approved scope.';
      }
      return '% Command unavailable in this console. Type ? for help.';
    },
  };
}

function sinceWindow(history,...ids) {
  const readings = history.slice(history.findLastIndex(event=>event.controlId==='window')+1);
  return ids.every(id=>readings.some(event=>event.diagnosticId===id));
}

export const catalyst3650StackImageLab = lab({
  id:'catalyst3650-stack-image-recovery',area:'Installed access stack operations',level:'Professional',kind:'Change',minutes:13,
  title:'Resolve a version-mismatched Catalyst stack member',
  summary:'Distinguish software compatibility from a cabling failure and reconcile only the new member.',
  ticket:'A third Catalyst 3650 shows two healthy stack links but stays in version-mismatch state. The active and standby members are serving production clients. Determine whether the new switch qualifies for the approved one-time software reconciliation, then verify it joins and forwards traffic.',
  constraints:[
    'The lab represents a closed StackWise-160 ring. Members 1 and 2 boot the approved IOS XE image in install mode. Member 3 is the only incompatible switch.',
    'The spare boot record shows the same hardware platform and feature level, install mode, and enough free flash for the approved packages. Verify these facts before starting.',
    'Use the active console’s one-time auto-upgrade. Leave the standing auto-upgrade configuration, both healthy switches, and all stack links in place. Observe the installer and a reference request in progress before advancing the maintenance replay.',
  ],
  nodes:[
    node('active','ACCESS-3650','Active IOS XE console · approved install-mode release','ws-c3650-48ps'),
    node('standby','MEMBER 2','Ready standby and production reference path','ws-c3650-48ps'),
    node('candidate','MEMBER 3','New switch · standalone staging records and maintenance replay','ws-c3650-48ps'),
    node('pilot','PILOT CLIENT','Affected member 3 access circuit'),
    node('reference','REFERENCE CLIENT','Independent service on member 2'),
    node('server','CAMPUS APPLICATION','Service transaction from each access path'),
  ],
  links:[
    link('active','standby','StackWise-160 link · existing active/standby path'),
    link('standby','candidate','StackWise-160 link · physical ring member'),
    link('candidate','active','StackWise-160 link · physical ring closure'),
    link('pilot','candidate','Member 3 client attachment',upIf(complete)),
    link('reference','standby','Protected production access path'),
    link('active','server','Working campus service uplink'),
  ],
  consoles:{active:{label:'IOS XE',hint:'show switch',openSession:openActiveConsole}},
  controls:[
    {...control('upgrade','active','One-time upgrade request','idle',option('idle','Not requested'),option('started','Auto-upgrade started')),consoleOnly:true},
    {...control('window','candidate','Maintenance replay','before',
      option('before','Before candidate reload'),option('complete','Observe after candidate reload')),
      blockReason(state,target) {
        if (target==='complete' && state.upgrade==='idle') return 'Start the one-time upgrade from the active stack console before advancing the replay.';
        if (target==='before' && complete(state)) return 'This maintenance run has ended. Reset the lab to rehearse it again.';
        return '';
      }},
  ],
  diagnostics:[
    diagnostic('members','active','Read the active, standby, and candidate member states',state=>
      'Switch  Role       State\n1       Active     Ready\n2       Standby    Ready\n3       Member     '+
      (complete(state) ? 'Ready' : inProgress(state) ? 'Version Mismatch · reconciliation running' : 'Version Mismatch')),
    diagnostic('stack-links','active','Verify the StackWise-160 ring is closed independently of software',()=>
      'All three pairs of StackWise-160 endpoints report physical link OK. Both candidate leads are seated.'),
    diagnostic('versions','active','Compare running image and package mode on the stack',state=>
      'Member  Model           Release    Boot\n1       WS-C3650-48PS   '+targetRelease+'    INSTALL\n'+
      '2       WS-C3650-48PS   '+targetRelease+'    INSTALL\n'+
      '3       WS-C3650-48PS   '+(complete(state) ? targetRelease : oldRelease)+'    INSTALL'),
    diagnostic('candidate-version','candidate','Read the image, boot mode, and license recorded before stacking',()=>
      'Standalone staging record: WS-C3650-48PS · IP Base license · IOS XE '+oldRelease+
      '\nINSTALL mode · boot target flash:packages.conf. Hardware and feature level match the production stack.'),
    diagnostic('candidate-flash','candidate','Read the spare’s recorded flash capacity',()=>
      'Standalone flash inventory: 1006632960 bytes free (960 MiB).\nApproved staging requirement for this replay: 740 MiB for the '+targetRelease+' packages.'),
    diagnostic('auto-policy','active','Check whether persistent automatic upgrades are configured',()=>
      'No software auto-upgrade enable entry. This switch retains the disabled default policy.'),
    diagnostic('install-log','active','Check the current state of member 3’s installer',state=>{
      if (baseline(state)) return 'Compatibility check marked member 3 as Version Mismatch. No one-time upgrade has started.';
      return complete(state)
        ? 'Member 3 copied and expanded the approved packages, reloaded, and joined as Ready. Members 1 and 2 stayed in service.'
        : 'Member 3 is being brought to the compatible package set. The simulated reload and rejoin are pending.';
    }),
    diagnostic('pilot-probe','pilot','Run a new application request through member 3',state=>
      complete(state) ? 'New application request succeeds through the recovered member 3 forwarding path.' :
        'The application request times out. Member 3 is not forwarding user traffic.'),
    diagnostic('reference-probe','reference','Send a fresh production reference request through member 2',()=>
      'Reference application request succeeds through the original member 2 port and existing campus uplink.'),
  ],
  checks:[
    check('diagnose','Distinguish software mismatch from physical link loss',(_state,history)=>
      ['members','stack-links','versions','candidate-version','candidate-flash','pilot-probe'].every(id=>
        history.some(event=>event.diagnosticId===id && baseline(event.state))),
      'The physical ring was available and only one member was incompatible. Both the current stack and the approved spare use install mode with the same feature level.',
      'Read stack membership, both software inventories, the physical ring, candidate storage, and the failed pilot probe before starting the one-time upgrade.'),
    check('in-service','Observe the installer and reference service before the candidate rejoins',(_state,history)=>
      ['install-log','reference-probe'].every(id=>history.some(event=>event.diagnosticId===id && inProgress(event.state))),
      'The installer was active for member 3 while the member 2 application path continued serving requests.',
      'Read the active installer and run a member 2 reference request while reconciliation is in progress, before advancing the replay.'),
    check('recovered','Verify the joined member and both services after reload',(state,history)=>
      complete(state) && sinceWindow(history,'members','versions','install-log','pilot-probe','reference-probe','auto-policy'),
      'Member 3 is Ready on the approved release. New requests succeed through both access paths, and persistent auto-upgrade remains disabled.',
      'After the replay advances, reread status, running versions, installer, standing policy, and send fresh requests through both access paths.'),
  ],
  resources:[
    {label:'Cisco Catalyst 3650 stack management and auto-upgrade limitations',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3650/software/release/16-12/configuration_guide/stck_mgr_ha/b_1612_stck_mgr_ha_3650_cg.pdf#page=16'},
    {label:'Cisco IOS XE Catalyst 3650 one-time package auto-upgrade command',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3650/software/release/16-12/command_reference/b_1612_3650_cr/system_management_commands.html'},
  ],
});
