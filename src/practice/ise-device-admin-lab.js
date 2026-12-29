import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const address = '192.0.2.21';
const operatorSsh = 'ssh -l field-op ' + address;
const emergencySsh = 'ssh -l emergency ' + address;
const readCommand = 'show ip interface brief';
const writeCommand = 'configure terminal';
const pilotControls = ['lineMode','commandSet','sshSources'];

const serverOnline = state => state.tacacsPath==='online';
const enforcesCommands = state => state.lineMode!=='login-only';
const fallbackEnabled = state => state.lineMode==='guarded';
const usesApprovedSource = state => state.sshSources==='jump';
const operatorCanRead = state => serverOnline(state) && (!enforcesCommands(state) || state.commandSet!=='empty');
const operatorCanConfigure = state => serverOnline(state) && (!enforcesCommands(state) || state.commandSet==='shared-admin');
const emergencyAllowed = state => !serverOnline(state) && fallbackEnabled(state);
const guardedPilot = state => fallbackEnabled(state) && usesApprovedSource(state) && state.commandSet==='allowlist';
const approvedOnline = state => guardedPilot(state) && serverOnline(state);

function sinceLast(history,controls) {
  const changed = history.findLastIndex(event=>controls.includes(event.controlId));
  return history.slice(changed+1);
}

function recorded(history,diagnosticId,matches) {
  return history.some(event=>event.diagnosticId===diagnosticId && matches(event.state));
}

function fullOperatorProbe(history,matches) {
  return ['operator-login','operator-read','operator-config'].every(id=>recorded(history,id,matches));
}

function confirmedConsoleBeforeChange(history) {
  const guardedChange = history.findLastIndex(event=>event.controlId==='lineMode' && event.value==='guarded');
  return guardedChange>=0 && recorded(history.slice(0,guardedChange),'serial-console',()=>true);
}

function completedOutageDrill(history) {
  const current = sinceLast(history,pilotControls);
  const isolated = current.findLastIndex(event=>event.controlId==='tacacsPath' && event.value==='timeout');
  if (isolated<0) return false;
  const restored = current.findIndex((event,index)=>index>isolated && event.controlId==='tacacsPath' && event.value==='online');
  if (restored<0) return false;

  const preflight = current.slice(0,isolated);
  const drill = current.slice(isolated+1,restored);
  const readyDuringOutage = state => guardedPilot(state) && !serverOnline(state);
  return fullOperatorProbe(sinceLast(preflight,['tacacsPath']),approvedOnline) &&
    recorded(sinceLast(preflight,['tacacsPath']),'emergency-login',approvedOnline) &&
    recorded(drill,'emergency-login',readyDuringOutage) &&
    recorded(drill,'emergency-read',readyDuringOutage) &&
    recorded(drill,'office-probe',readyDuringOutage);
}

function auditRecords(history) {
  const samples = sinceLast(history,[...pilotControls,'tacacsPath']);
  return {
    login:recorded(samples,'operator-login',serverOnline),
    read:recorded(samples,'operator-read',state=>enforcesCommands(state) && operatorCanRead(state)),
    deny:recorded(samples,'operator-config',state=>serverOnline(state) && enforcesCommands(state) && !operatorCanConfigure(state)),
  };
}

function openJumpSession(hostname,api) {
  let account;
  let configMode = false;

  function interpret(command) {
    if (command==='?' || command==='help') {
      return account
        ? [readCommand, ...(account==='field-op' ? [writeCommand] : []), ...(configMode ? ['end'] : []), 'exit'].join('\n')
        : [operatorSsh,emergencySsh].join('\n');
    }

    if (command==='exit' && account) {
      account = undefined;
      configMode = false;
      return 'SSH session closed.';
    }
    if (command==='end' && configMode) {
      configMode = false;
      return '';
    }
    if (account && command.startsWith('ssh ')) return '% Close this session with exit before opening another.';

    if (!account) {
      if (command===operatorSsh) {
        const result = api.inspect('operator-login');
        if (serverOnline(api.state())) account = 'field-op';
        return result;
      }
      if (command===emergencySsh) {
        const result = api.inspect('emergency-login');
        if (emergencyAllowed(api.state())) account = 'emergency';
        return result;
      }
      return '% Open a pilot SSH session. Type ? for the fixture accounts.';
    }

    if (command===readCommand && !configMode) {
      return api.inspect(account==='field-op' ? 'operator-read' : 'emergency-read');
    }
    if (command===writeCommand && account==='field-op' && !configMode) {
      const result = api.inspect('operator-config');
      configMode = operatorCanConfigure(api.state());
      return result;
    }
    return '% Command outside the scope of this lab. Type ? for supported commands.';
  }

  return {
    prompt:()=>account ? 'SW-PILOT'+(configMode ? '(config)#' : '#') : hostname+'$',
    interpret,
  };
}

export const iseDeviceAdminLab = lab({
  id:'ise-tacacs-operator-approval',area:'Identity and network access',level:'Professional',kind:'Change',minutes:14,
  title:'Stage read-only TACACS+ operator access without losing recovery',
  summary:'Separate SSH login, command authorization, and accounting. Rehearse a restricted emergency path before sign-off.',
  ticket:'A helpdesk operator can already sign in to SW-PILOT, but the pilot SSH line accepts configuration commands. Stage named AAA methods and bind the Helpdesk command set for this switch only. Prove the operator can inspect interfaces, a configuration command is rejected, and the existing local emergency account is usable from the approved jump host during a deliberate TACACS+ timeout.',
  constraints:[
    'Confirm the independent serial console before applying the pilot line profile. The Cisco ISE Device Administration service and switch registration are already staged.',
    'The shell profile places the fixture operator at privilege level 15. The pilot SSH line checks and accounts for commands at levels 0, 1, and 15. Keep unlisted commands denied.',
    'Restrict SSH to the operations jump host. With ISE responding, prove that its explicit rejection of the emergency username stops authentication. Confirm operator access and enforcement before simulating a timeout.',
    'During the outage test, open a fresh emergency session from the operations jump host. Run a read command and check the office source is still blocked. Restore TACACS+, then capture fresh operator and ISE audit evidence.',
    'Use Inspect at each node or open the jump-host Console. Console fixture logins use preloaded test credentials. Commands run only in this simulation.',
  ],
  nodes:[
    node('jump','OPS-JUMP','Approved SSH source and test operator','iosxe'),
    node('switch','SW-PILOT','Catalyst 9300 pilot SSH line','c9300'),
    node('ise','ISE-PSN','TACACS+ authentication, command authorization, and accounting','ise'),
    node('office','OFFICE-TEST','Unapproved management source'),
    node('oob','SERIAL CONSOLE','Independent local recovery access'),
  ],
  links:[
    link('jump','switch','Approved management SSH'),
    link('office','switch','Office management SSH',upIf(state=>!usesApprovedSource(state))),
    link('switch','ise','TACACS+ device administration',upIf(serverOnline)),
    link('oob','switch','Separate out-of-band serial connection'),
  ],
  controls:[
    control('lineMode','switch','Pilot SSH line AAA profile','login-only',
      option('login-only','TACACS+ login and EXEC only'),
      option('central-only','TACACS+ login, EXEC, command authorization and accounting'),
      option('guarded','Named TACACS+ methods with local recovery on timeout and command accounting')),
    control('sshSources','switch','Pilot SSH source access class','jump',
      option('jump','Operations jump host only'),
      option('office','Operations jump host and general office subnet')),
    control('commandSet','ise','Helpdesk command set on SW-PILOT','shared-admin',
      option('shared-admin','Shared administrator set · permit unlisted commands'),
      option('empty','Restricted set · no read commands listed'),
      option('allowlist','Pilot allowlist · permit interface checks and exit')),
    control('tacacsPath','ise','Pilot switch path to the TACACS+ group','online',
      option('online','Allow responses from the TACACS+ group'),
      option('timeout','Lab outage · no configured TACACS+ server responds')),
  ],
  consoles:{jump:{label:'Simulated SSH',hint:operatorSsh,openSession:openJumpSession}},
  diagnostics:[
    diagnostic('serial-console','oob','Confirm the independent console is available',()=>
      'A privileged local console session on SW-PILOT is open. Its recovery account and serial login are independent of the pilot SSH method lists.'),
    diagnostic('line-policy','switch','Inspect the applied pilot SSH line policy',state=>{
      const methods = fallbackEnabled(state) ? 'TACACS+ first, then local on no response' : 'TACACS+ only';
      const commands = enforcesCommands(state) ? methods+'\nCommand accounting: start-stop to ISE at levels 0, 1, and 15' :
        'No per-command authorization or command accounting';
      return [
        'Source access class: '+(usesApprovedSource(state) ? 'operations jump host only' : 'operations jump host and office subnet'),
        'Login and EXEC authorization: '+methods,
        'Command authorization: '+commands,
      ].join('\n');
    }),
    diagnostic('operator-login','jump','Open a fresh operator SSH session',state=>
      serverOnline(state) ? 'SSH accepted for field-op. ISE returned TACACS+ authentication PASS and EXEC authorization granted a privilege-15 shell.' :
        fallbackEnabled(state) ? 'TACACS+ timed out. The local database has no field-op user. Operator login rejected.' :
          'TACACS+ timed out. The pilot profile has no local fallback. Operator login unavailable.'),
    diagnostic('operator-read','jump','Try show ip interface brief as the operator',state=>{
      if (!serverOnline(state)) return 'The field-op identity is unavailable during the TACACS+ outage. No command ran.';
      if (!operatorCanRead(state)) return '% Command authorization failed. The Helpdesk command set has no permit for show ip interface brief.';
      const decision = enforcesCommands(state) ? 'TACACS+ authorized show ip interface brief.' : 'The switch executed the command without checking ISE command authorization.';
      return decision+'\nInterface              IP-Address      Status  Protocol\nVlan20                 192.0.2.21      up      up';
    }),
    diagnostic('operator-config','jump','Try configure terminal as the operator',state=>{
      if (!serverOnline(state)) return 'The field-op identity is unavailable during the TACACS+ outage. No command ran.';
      if (!operatorCanConfigure(state)) return '% Command authorization failed. TACACS+ explicitly denied configure terminal. The SSH session stays open.';
      return enforcesCommands(state) ? 'Configuration mode entered. ISE allowed the command through the shared administrator set.' :
        'Configuration mode entered. This line is using login and EXEC checks only.';
    }),
    diagnostic('emergency-login','jump','Open a fresh emergency SSH session',state=>{
      if (serverOnline(state)) return 'ISE returned TACACS+ authentication FAIL for emergency. The switch stopped authentication without checking the local database.';
      return emergencyAllowed(state)
        ? 'TACACS+ timed out. The approved jump host opened a privileged local emergency session.'
        : 'TACACS+ timed out. There is no local method in this pilot profile, so the emergency SSH session could not open.';
    }),
    diagnostic('emergency-read','jump','Confirm switch access with a local read command',state=>
      emergencyAllowed(state) ? 'The local recovery account ran show ip interface brief. Vlan20 is up/up. No central accounting record is available during this outage.' :
        'The local emergency SSH session is unavailable under the current conditions.'),
    diagnostic('office-probe','office','Test SSH from the unapproved office source',state=>
      usesApprovedSource(state) ? 'The switch access class dropped SSH from OFFICE-TEST before login methods were considered.' :
        'The switch accepted the office SSH connection. Login can be attempted from outside the approved jump host.'),
    diagnostic('audit','ise','Correlate login, authorization, and command accounting', (state,history)=>{
      if (!serverOnline(state)) return 'The pilot switch has no TACACS+ response. No new reports arrive from it during the test outage.';
      const evidence = auditRecords(history);
      return [
        evidence.login ? 'Authentication PASS · field-op · SW-PILOT' : 'No fresh pilot operator authentication record.',
        evidence.read ? 'Authorization PASS · show ip interface brief\nCommand accounting start and stop · show ip interface brief · field-op · SW-PILOT' :
          'No fresh allowed read and command accounting pair.',
        evidence.deny ? 'Authorization FAIL · configure terminal · field-op · SW-PILOT' :
          'No fresh authorization denial for configure terminal.',
      ].join('\n');
    }),
  ],
  checks:[
    check('console','Keep pilot changes scoped and preserve local console recovery',(state,history)=>
      fallbackEnabled(state) && usesApprovedSource(state) && confirmedConsoleBeforeChange(history),
    'The pilot permits SSH from the approved source only. The independent serial path was verified before the named recovery profile was applied.',
    'Confirm the local serial session first and apply the named pilot profile with jump-host-only access. Reapply the profile if it was staged before the console check.'),
    check('fallback','Prove the emergency path during a controlled TACACS+ timeout',(state,history)=>
      approvedOnline(state) && confirmedConsoleBeforeChange(history) && completedOutageDrill(history),
    'The switch rejected the local identity while ISE was responding, allowed recovery from the jump host during timeout, and kept the office source blocked.',
    'With the final pilot policy, test the three operator probes and the explicit emergency rejection while ISE responds. During timeout, open the local session, try the read command, and test the office source. Restore the path afterward.'),
    check('least-privilege','Verify operator login and least privilege on the restored path',(state,history)=>
      approvedOnline(state) && fullOperatorProbe(sinceLast(history,[...pilotControls,'tacacsPath']),approvedOnline),
    'The operator authenticated, ran the approved interface check, and was refused configuration mode.',
    'After restoring TACACS+, repeat the operator’s login, permitted read, and configuration attempt under the pilot allowlist.'),
    check('audit','Verify the fresh accounting and command authorization results',(state,history)=>{
      if (!approvedOnline(state)) return false;
      const samples = sinceLast(history,[...pilotControls,'tacacsPath']);
      const reportIndex = samples.findLastIndex(event=>event.diagnosticId==='audit');
      const evidence = reportIndex<0 ? [] : samples.slice(0,reportIndex);
      return fullOperatorProbe(evidence,approvedOnline);
    },'ISE has the operator login, completed command accounting for the permitted read, and a separate authorization denial for the configuration attempt.',
    'Read the ISE report after collecting the fresh operator attempts. Compare command accounting with authorization results.'),
  ],
  resources:[
    {label:'Cisco ISE 3.4 Device Administration, command sets, and TACACS+ reports',url:'https://www.cisco.com/c/en/us/td/docs/security/ise/3-4/admin_guide/b_ise_admin_3_4/b_ISE_admin_device_admin.html'},
    {label:'Catalyst 9300 login authentication and fallback methods',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-9/configuration_guide/sec/b_179_sec_9300_cg/configuring_authentication.html'},
    {label:'Catalyst 9300 AAA authorization and accounting command reference',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-9/command_reference/b_179_9300_cr/security_commands.html'},
  ],
});
