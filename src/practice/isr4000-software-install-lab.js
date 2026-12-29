import { check, control, diagnostic, lab, link, node, option } from './define.js';

const installGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/access/isr4400/software/configuration/xe-17/isr4400-sw-config-xe-17/m_installing-the-software-using-install-commands.html';
const releaseNotes = 'https://www.cisco.com/c/en/us/td/docs/routers/access/4400/release/xe-17-9/isr4k-rel-notes-xe-17-9.html';
const packageFile = 'bootflash:isr4300-universalk9.17.09.06.SPA.bin';
const addCommand = 'install add file '+packageFile.toLowerCase();
const activePilot = state=>state.traffic==='pilot';
const newRunning = state=>['active','committed'].includes(state.installation);

function installationStatus(state) {
  switch (state.installation) {
    case 'added': return '17.9.5 · Activated and committed. 17.9.6 · Added, inactive.';
    case 'active': return '17.9.6 · Activated, uncommitted. The auto-abort timer is armed. The previous committed release is 17.9.5.';
    case 'committed': return '17.9.6 · Activated and committed. The installation will persist over a reload.';
    default: return '17.9.5 · Activated and committed. No pending installation.';
  }
}

const installConsole = {
  label:'ISR4351 IOS XE',
  hint:'show install summary',
  help:'show version\nshow install summary',
  privilegedHelp:'install add file '+packageFile+'\ninstall activate\ninstall commit\ninstall abort\ninstall rollback to base',
  execute(command,mode,api) {
    if (!['user','privileged'].includes(mode)) return '% Enter privileged EXEC to manage IOS XE packages.';
    if (command==='show install summary') return api.inspect('install-summary');
    if (command==='show version') return api.inspect('running-image');
    if (mode!=='privileged') return '% Enter privileged EXEC to manage IOS XE packages.';
    const state = api.state();
    if (command===addCommand && state.installation==='original') {
      api.apply('installation','added');
      return 'Install add completed. The staged package is inactive.';
    }
    if (command==='install activate' && state.installation==='added') {
      if (activePilot(state)) return 'Maintenance hold. Move branch traffic to the standby edge before the pilot reload.';
      api.apply('installation','active');
      return 'Simulated activation and reload complete. IOS XE 17.9.6 is running with the auto-abort timer armed.';
    }
    if (command==='install commit' && state.installation==='active') {
      api.apply('installation','committed');
      return 'Install commit completed. The active package will persist.';
    }
    if (command==='install abort' && state.installation==='active') {
      if (activePilot(state)) return 'Maintenance hold. Return branch traffic to the standby edge before the rollback reload.';
      api.apply('installation','added');
      return 'Simulated abort and reload complete. IOS XE returned to 17.9.5. The target package is staged and inactive.';
    }
    if (command==='install rollback to base' && state.installation==='committed') {
      if (activePilot(state)) return 'Maintenance hold. Return branch traffic to the standby edge before the rollback reload.';
      api.apply('installation','original');
      return 'Simulated rollback complete. The pilot booted into the saved 17.9.5 base install.';
    }
    return '% Operation unavailable for the current package state. Check show install summary or type ? for the supported commands.';
  },
};

export const isr4000SoftwareInstallLab = lab({
  id:'isr4000-staged-install',area:'Installed WAN edge operations',level:'Professional',kind:'Change',minutes:14,
  title:'Activate and verify an IOS XE image before committing it',
  summary:'Move traffic off a pilot ISR4351 before reload, test the activated release on real branch traffic, then confirm it will persist.',
  ticket:'The branch change record approves a rehearsal from IOS XE 17.9.5 to 17.9.6 on the pilot ISR4351. A second edge can carry this branch during the reboot. Stage the image, verify the standby application path, activate the pilot image, and put traffic back on the pilot for validation before committing.',
  constraints:[
    'The release versions and branch topology are fixed for this rehearsal. Both routers are already in install mode, and the approved package is present in pilot bootflash. Verify the local preflight record.',
    'Use the branch traffic selector to move the affected service between edges. Leave the neighboring branch on its own path. Activation and abort model the result of the approved reload. The confirmation timer is represented by the uncommitted install state.',
  ],
  nodes:[
    node('pilot','PILOT ISR4351','Branch pilot router and local IOS XE package console','isr4000'),
    node('spare','STANDBY EDGE','Alternate routed path carrying branch traffic during the pilot reload','c8300'),
    node('distribution','BRANCH DISTRIBUTION','Existing branch routing policy for selecting the service path','c9300'),
    node('client','BRANCH CLIENT','Tests the application through the currently selected edge'),
    node('service','INVENTORY API','Remote application that returns a new inventory record'),
    node('reference','NEIGHBOR BRANCH','Separate endpoint using an independent path to the same inventory application'),
  ],
  links:[
    link('client','distribution','Existing LAN gateway'),
    {...link('distribution','pilot','Preferred branch path'),connected:activePilot},
    {...link('distribution','spare','Standby branch path'),connected:state=>!activePilot(state)},
    link('pilot','service','Pilot WAN link'),
    link('spare','service','Standby WAN link'),
    link('reference','service','Neighbor branch path'),
  ],
  consoles:{pilot:installConsole},
  controls:[
    control('traffic','distribution','Branch service route','pilot',option('pilot','Pilot ISR4351'),option('standby','Standby edge for maintenance')),
    {...control('installation','pilot','IOS XE installed software','original',option('original','Previous release'),
      option('added','Package staged'),option('active','Target release active, uncommitted'),option('committed','Target release committed')),consoleOnly:true},
  ],
  diagnostics:[
    diagnostic('preflight','pilot','Review the image, boot mode, and recovery record',()=>
      'The stored change record identifies the ISR4351, the approved 17.9.6 release, an image integrity check that passed, sufficient flash space, compatible ROMMON, a saved configuration, and an independent local console. The router boots from packages.conf.'),
    diagnostic('install-summary','pilot','Read installed package states',installationStatus),
    diagnostic('running-image','pilot','Read the running image and boot mode',state=>
      'Cisco IOS XE Software, Version '+(newRunning(state) ? '17.09.06' : '17.09.05')+' · install mode · bootflash:packages.conf'),
    diagnostic('app','client','Request fresh inventory and record the forwarding edge',state=>
      'The new inventory query returns HTTP 200 via '+(activePilot(state) ? 'PILOT ISR4351 running '+(newRunning(state) ? '17.9.6' : '17.9.5') : 'the standby edge')+'.'),
    diagnostic('other-branch','reference','Run the independent branch application check',()=>
      'The neighboring branch receives a fresh inventory response through its prior unaffected path.'),
  ],
  checks:[
    check('maintenance','Verify readiness and standby traffic before activation',(_state,history)=>{
      const activation = history.findLastIndex(event=>event.controlId==='installation' && event.value==='active');
      if (activation<0) return false;
      const before = history.slice(0,activation);
      const trafficShift = before.findLastIndex(event=>event.controlId==='traffic');
      return before.some(event=>event.diagnosticId==='preflight' && !newRunning(event.state)) &&
        before.slice(trafficShift+1).some(event=>event.diagnosticId==='app' && !activePilot(event.state));
    },'The image preflight was checked and a fresh standby request succeeded before the pilot reload.',
      'Review the preflight, shift traffic to standby, and run a fresh branch inventory request before activating the pilot.'),
    check('trial','Prove live pilot forwarding on the uncommitted release',(_state,history)=>{
      const commit = history.findLastIndex(event=>event.controlId==='installation' && event.value==='committed');
      const peak = commit<0 ? history.length : commit;
      const before = history.slice(0,peak);
      const trialStart = before.findLastIndex(event=>event.controlId==='installation');
      return before[trialStart]?.value==='active' && before.slice(trialStart+1).some(event=>
        event.diagnosticId==='app' && activePilot(event.state) && event.state.installation==='active');
    },'The new package forwarded a fresh inventory request through the pilot before confirmation.',
      'Return traffic to the pilot after activation and prove inventory success before committing the image.'),
    check('confirmed','Confirm persistent software and both application paths',(state,history)=>{
      const change = history.findLastIndex(event=>event.controlId);
      return activePilot(state) && state.installation==='committed' && ['install-summary','app','other-branch'].every(id=>
        history.slice(change+1).some(event=>event.diagnosticId===id));
    },'The installed release is committed. The pilot and neighboring branch both passed fresh application checks.',
      'Commit the validated trial and repeat the installed-package and application checks with branch traffic on the pilot.'),
  ],
  resources:[{label:'Cisco IOS XE install, activate, abort, and commit commands on ISR 4000',url:installGuide},
    {label:'Cisco 4000 ISR IOS XE 17.9 release notes and installation prerequisites',url:releaseNotes}],
});
