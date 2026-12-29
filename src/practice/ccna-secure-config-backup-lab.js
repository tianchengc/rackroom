import { check, control, diagnostic, lab, link, node, option } from './define.js';

const archiveAddress = '192.0.2.40';
const archiveUser = 'ops-backup';
const archivePath = 'access-sw-live.cfg';
const archiveUrl = `scp://${archiveUser}@${archiveAddress}/${archivePath}`;
const config = {
  'running-config': ['hostname ACCESS-SW','interface GigabitEthernet1/0/20',' description Office workstation',' switchport mode access',' switchport access vlan 20'].join('\n'),
  'startup-config': ['hostname ACCESS-SW','interface GigabitEthernet1/0/20',' description Staging workstation',' switchport mode access',' switchport access vlan 10'].join('\n'),
};

function hasCurrentBackup(state) {
  return state.archive==='running-config';
}

function observedAfterUpload(history, diagnosticId) {
  const upload = history.findLastIndex(event => event.controlId==='archive');
  return upload>=0 && history.slice(upload+1).some(event => event.diagnosticId===diagnosticId);
}

function execute(command, mode, api) {
  if (command==='show running-config') return api.inspect('running');
  if (command==='show startup-config') return api.inspect('startup');
  if (command.startsWith('copy ')) {
    if (mode!=='privileged') return '% Enter privileged EXEC mode with enable before copying files.';
    const match = /^copy (running-config|startup-config) (\S+)$/.exec(command);
    if (!match) return '% Use a local configuration file as the copy source. Type ? for syntax.';
    const [, source, destination] = match;
    if (destination==='startup-config') return '% This ticket preserves the saved boot configuration. Use the archive destination.';
    if (!destination.startsWith('scp://')) return '% This ticket uses SCP to the approved archive.';
    if (destination!==archiveUrl) return '% Archive destination does not match the approved account, host, and filename.';
    api.apply('archive',source);
    return `[OK] ${config[source].length} bytes copied to ${archivePath} using SCP.`;
  }
  return '% Unsupported command. Type ? for help.';
}

export const ccnaSecureConfigBackupLab = lab({
  id:'ccna-secure-config-backup',area:'Network operations',minutes:10,kind:'Change',
  title:'Back up a switch configuration with SCP',
  summary:'Compare running and startup settings, send the live configuration to an approved archive, and verify the recovered contents.',
  ticket:'Before maintenance begins, archive the configuration currently forwarding office traffic on ACCESS-SW. An earlier backup used the saved startup file and missed the recent VLAN change. Upload the correct revision through Secure Copy (SCP), inspect what arrived at the archive, and verify the office application.',
  constraints:[
    'The office workstation is on VLAN 20 in the running configuration. The saved startup configuration still has the earlier staging VLAN. Keep both local configurations as they are.',
    `Use the switch Console to send the live snapshot to ${archiveAddress} with the ${archiveUser} account and destination filename ${archivePath}. The simulator handles archive authentication. Type ? for the available commands.`,
    'Read the file at CONFIG-ARCHIVE after the copy. A successful transfer can still contain the wrong configuration revision.',
  ],
  nodes:[
    node('switch','ACCESS-SW','Catalyst 9300 · running and startup configuration','c9300-24t'),
    node('gateway','MGMT-GW','Routed management path to the archive','c8200-1n-4t'),
    node('archive','CONFIG-ARCHIVE',`SCP archive · ${archiveAddress}`),
    node('office','OFFICE-PC','Office workstation · VLAN 20'),
    node('app','OFFICE-APP','Office HTTPS service · VLAN 20'),
  ],
  links:[
    link('switch','gateway','Management uplink'),
    link('gateway','archive','Routed management network · SCP destination'),
    link('office','switch','VLAN 20 access port'),
    link('switch','app','VLAN 20 access port'),
  ],
  controls:[
    {...control('archive','switch','Source of snapshot stored on the archive','startup-config',
      option('startup-config','Saved startup configuration'),option('running-config','Live running configuration')),consoleOnly:true},
  ],
  consoles:{
    switch:{label:'Switch console',hint:'show running-config',readOnly:true,
      help:'show running-config\nshow startup-config',
      privilegedHelp:'copy <running-config|startup-config> scp://user@host/filename',execute},
  },
  diagnostics:[
    diagnostic('running','switch','Read the active office port configuration',()=>`Running configuration excerpt\n${config['running-config']}`),
    diagnostic('startup','switch','Read the saved configuration for the next boot',()=>`Startup configuration excerpt\n${config['startup-config']}`),
    diagnostic('archive-file','archive','Inspect the received configuration at the archive',state=>
      `CONFIG-ARCHIVE • ${archivePath}\nSource: ${state.archive} over SCP\n${config[state.archive]}\n${hasCurrentBackup(state) ? 'The archived port setting matches the live VLAN 20.' : 'The archived port setting is still VLAN 10.'}`),
    diagnostic('office-request','office','Open the office HTTPS application',()=>
      'OFFICE-APP returned HTTP 200. Office traffic crosses ACCESS-SW on VLAN 20.'),
  ],
  checks:[
    check('secure-copy','Verify the live snapshot was sent securely',hasCurrentBackup,
      'The switch uploaded its running configuration to the approved SCP destination.',
      'Use the switch Console to copy running-config to the approved account, host, and file.'),
    check('archive-content','Verify the archive contains the live VLAN assignment',(state,history)=>
      hasCurrentBackup(state) && observedAfterUpload(history,'archive-file'),
      'The archive contains the current office port and VLAN 20, as confirmed after transfer.',
      'Inspect CONFIG-ARCHIVE after uploading the running configuration.'),
    check('boot-preserved','Verify the saved startup settings after the copy',(state,history)=>
      hasCurrentBackup(state) && observedAfterUpload(history,'startup'),
      'The switch startup configuration still contains the prior staging configuration.',
      'Read the switch startup configuration after the upload and confirm it still shows the earlier VLAN.'),
    check('office-traffic','Verify office traffic after the backup',(state,history)=>
      hasCurrentBackup(state) && observedAfterUpload(history,'office-request'),
      'The office application returned HTTP 200 after the backup.',
      'Open the office application from OFFICE-PC after the upload.'),
  ],
  resources:[
    {label:'Cisco Catalyst 9300 secure copy in IOS XE 17.18',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/sys_mgmt/b_1718_sys_mgmt_9300_cg/secure_copy.html'},
    {label:'Cisco Catalyst 9300 running and startup configuration files',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/sys_mgmt/b_1718_sys_mgmt_9300_cg/managing_configuration_files.html'},
    {label:'Cisco IOS copy command and remote file destinations',url:'https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/fundamentals/command/cf_command_ref/C_commands.html'},
  ],
});
