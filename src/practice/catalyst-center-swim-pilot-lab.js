import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const swimGuide = 'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/3-1-x/user_guide/b_cisco_catalyst_center_user_guide_3_1_x/b_cisco_catalyst_center_ug_3_1_x_chapter_0100.html';
const installGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-12/release_notes/ol-17-12-9300/upgrading_the_switch_software.html';
const oldVersion = '17.12.5';
const newVersion = '17.12.6';
const imageName = 'cat9k_iosxe.17.12.06.SPA.bin';
const version = state => state.job==='active' ? newVersion : oldVersion;
const isUp = state => state.job!=='rebooting';
const observed = (events,...ids) => ids.every(id => events.some(event => event.diagnosticId===id));
const latest = history => history.slice(history.findLastIndex(event => event.controlId)+1);

function jobRestriction(state, next) {
  if (state.target!=='pilot') return 'Select only EAST-ASW-01. Changing WEST-ASW-01 is outside this ticket.';
  if (next==='ready') {
    if (state.job!=='review') return 'The readiness phase is complete for this job.';
    if (state.flash!=='clear') return 'Readiness failed. EAST-ASW-01 has 0.8 GB free. Review the flash inventory for the approved cleanup.';
  }
  if (next==='distributed' && state.job!=='ready') return 'Run a passing readiness check before distributing the image.';
  if (next==='rebooting') {
    if (state.job!=='distributed') return 'Complete distribution as a separate operation before activation.';
    if (state.window!=='open') return 'The reload requires the 22:00 change window. Keep the distributed image staged until the window opens.';
  }
  if (next==='active' && state.job!=='rebooting') return 'Begin the scheduled activation before completing its restart.';
  if (next==='review') return 'The job is in progress. Continue the current operation.';
  return '';
}

export const catalystCenterSwimPilotLab = lab({
  id:'catalyst-center-swim-pilot',area:'Campus commissioning and maintenance',level:'Professional',kind:'Change',minutes:13,
  title:'Stage and activate a Catalyst Center image on one campus switch',
  summary:'Resolve a readiness failure, distribute the golden image in advance, and verify the selected switch and the neighboring closet after activation.',
  ticket:'EAST-ASW-01 is the first Catalyst 9300 in tonight’s software rollout. Its approved golden image is already in Catalyst Center. The adjacent WEST-ASW-01 is excluded from the pilot. Find what blocks readiness, stage the file while East is serving users, and activate it only during the approved window.',
  constraints:[
    'The approved change is for EAST-ASW-01 only. Both closets begin on Cisco IOS XE 17.12.5 in install mode. Apply 17.12.6 to East and preserve the previous image in the repository for recovery. Leave West on 17.12.5.',
    'The flash readiness threshold in this scenario is 2.0 GB. The only approved space recovery is removing the exported diagnostic archive. Preserve the boot manifest and installed packages.',
    'Distribution should not reboot the switch. Activation includes a simulated reboot. Advance the training clock to 22:00 only after observing the staged image and live application on East.',
  ],
  nodes:[
    node('center','CATALYST CENTER','Software Image Management · inventory, readiness, distribution, and activation','catalyst-center-swim'),
    node('east','EAST-ASW-01','C9300-48P · authorized pilot and local flash','c9300-48p'),
    node('west','WEST-ASW-01','C9300-48P · comparison device outside the change','c9300-48p'),
    node('east-client','EAST WORKSTATION','Fresh request across the switch being upgraded'),
    node('west-client','WEST WORKSTATION','Independent reference on the excluded closet'),
    node('window','CHANGE DESK','Training clock and the approved 22:00 activation window'),
  ],
  links:[
    link('center','east','Management traffic · image transfer and update status',upIf(isUp)),
    link('center','west','Management inventory only'),
    link('east','east-client','East production application traffic',upIf(isUp)),
    link('west','west-client','Independent West test path'),
    link('window','center','Activation schedule'),
  ],
  consoles:{east:{
    label:'IOS XE',hint:'show version',help:'show version\ndir flash:',readOnly:true,
    execute(command,_mode,api) {
      if (command==='show version') return api.inspect('east-version');
      if (command==='dir flash:') return api.inspect('flash-list');
      return '% Type ? for the available show commands.';
    },
  }},
  controls:[
    {...control('target','center','Software Images inventory selection','none',
      option('none','No target'),option('pilot','EAST-ASW-01 only'),option('both','Both switches in the site')),
    blockReason:state => state.job!=='review' ? 'The target list is frozen for the staged job.' : ''},
    {...control('flash','east','Flash disk cleanup','full',option('full','Keep flash as-is'),
      option('clear','Remove the exported diagnostic archive'),option('boot','Remove the active packages.conf boot manifest')),
    blockReason:(state, value) => {
      if (value==='boot') return 'The boot manifest is required for install mode and is outside the cleanup scope.';
      if (state.target!=='pilot') return 'Confirm the approved East-only target before changing local flash.';
      if (state.job!=='review' || value==='full') return 'Continue with the current flash state.';
      return '';
    }},
    {...control('job','center','Pilot image operation','review',
      option('review','Review selection'),option('ready','Run readiness checks'),
      option('distributed','Distribute only · leave current image running'),
      option('rebooting','Activate the distributed image'),option('active','Wait for activation and postchecks')),
    blockReason:jobRestriction},
    {...control('window','window','Training clock','daytime',
      option('daytime','14:00 · distribution window'),option('open','22:00 · activation window')),
    blockReason:(state,value) => {
      if (value==='open' && state.job!=='distributed') return 'Finish daytime distribution before advancing to the activation window.';
      if (value==='daytime' && state.window==='open') return 'The maintenance clock has already advanced.';
      return '';
    }},
  ],
  diagnostics:[
    diagnostic('baseline','center','Read the approved inventory and golden-image assignment',state =>
      'Catalyst 9300 golden image: '+imageName+'. It passed the repository’s integrity check. '+
      'Original East and West versions: '+oldVersion+'. Approved pilot: EAST-ASW-01. Current selection: '+
      ({none:'none',pilot:'East only',both:'both closets'})[state.target]+'.'),
    diagnostic('readiness','center','Read target readiness and disk-space status',state => {
      if (state.target!=='pilot') return 'Select EAST-ASW-01 only before checking readiness for the authorized target.';
      if (state.flash==='full') return 'East management reachable. Disk-space precheck failed at 0.8 GB free, below the 2.0 GB requirement.';
      return state.job==='review' ? 'East has 3.1 GB free. Run the readiness operation against its updated state.' :
        'East readiness passed. Flash headroom before staging: 3.1 GB. East was managed and the golden image matched its device family.';
    }),
    diagnostic('flash-list','east','Inspect flash and the install-mode boot files',state => {
      if (!isUp(state)) return 'The switch is restarting. Wait for its management interface to return.';
      return state.flash==='full' ? '0.8 GB free. packages.conf and active packages are in use. tech-support-export.tar is 2.3 GB and was exported and cleared for removal in the change ticket.' :
        'The exported archive has been removed. packages.conf and the current running packages are available. The prior approved image remains in the repository.';
    }),
    diagnostic('image-status','center','Read distribution, activation, and postcheck results',state => {
      if (state.job==='active') return 'Activation complete on EAST-ASW-01. Management reachable. CPU and route-summary postchecks match the baseline. WEST-ASW-01 had no image job.';
      if (state.job==='rebooting') return 'East activation is in progress. Management is temporarily unreachable during the scheduled restart.';
      if (state.job==='distributed') return 'Distribution success on EAST-ASW-01. The new file is present. The current running image remains '+oldVersion+'. Activation has not started.';
      return 'No image file has been distributed to the pilot.';
    }),
    diagnostic('east-version','east','Read the version the East switch is actually running',state => isUp(state)
      ? 'Cisco IOS XE, Version '+version(state)+' · INSTALL mode. System image: flash:packages.conf.'
      : 'No show version output. East is restarting.'),
    diagnostic('west-version','west','Read the excluded switch version and job history',() =>
      'WEST-ASW-01 is still on '+oldVersion+' in INSTALL mode. No distribution or activation task is recorded for it.'),
    diagnostic('east-service','east-client','Open a new application session from East',state => isUp(state)
      ? 'A new session retrieves the application response through EAST-ASW-01.' : 'East clients cannot reach the application during the switch reboot.'),
    diagnostic('west-service','west-client','Open a new application session from West',() =>
      'A new session retrieves the application response through WEST-ASW-01.'),
  ],
  checks:[
    check('scope','Verify the approved switch, image, and readiness precheck',(state,history) =>
      state.target==='pilot' && state.flash==='clear' &&
      history.some(event => event.diagnosticId==='baseline' && event.state.target==='pilot') &&
      history.some(event => event.diagnosticId==='readiness' && event.state.job!=='review' && event.state.flash==='clear'),
      'The selected device and approved image were confirmed. East’s readiness passed after approved cleanup.',
      'Inspect the East-only selection, run the readiness operation, and read its passing result.'),
    check('distribution','Prove the image was staged during normal service',(_state,history) =>
      observed(history.filter(event => event.state?.job==='distributed'),'image-status','east-version','east-service'),
      'The target image was present while East still ran the original version and served a new application session.',
      'While the job shows distribution complete, read the controller, check East’s running version, and test the East workstation before activating.'),
    check('activation','Confirm the running image and both live services after activation',(state,history) =>
      state.job==='active' && observed(latest(history),'image-status','east-version','west-version','east-service','west-service'),
      'The controller postchecks pass. East runs the target release, West keeps its original release, and both workstations can reach the application.',
      'Finish activation in the approved window, then fetch a fresh postcheck, version, and application result from the affected and reference paths.'),
  ],
  resources:[
    {label:'Cisco Catalyst Center Software Image Management, readiness, and activation',url:swimGuide},
    {label:'Cisco Catalyst 9300 install-mode software upgrade and verification',url:installGuide},
  ],
});
