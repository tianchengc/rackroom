import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const switchAddress = '192.0.2.12';
const gateway = '192.0.2.1';
const wrongGateway = '192.0.2.254';
const user = 'lab-operator';
const userCommand = `username ${user} secret rackroom-only-42`;
const sshCommand = `ssh -l ${user} ${switchAddress}`;
const telnetCommand = `telnet ${switchAddress}`;
const pingCommand = `ping ${switchAddress}`;
const interfaceCommand = 'show ip interface brief';

const managementReachable = state => state.gateway===gateway;
const hasLocalLogin = state => state.login==='local' && state.account==='present';
const sshAvailable = state => managementReachable(state) && state.transport!=='none' && hasLocalLogin(state);

function observedCurrent(history,id) {
  const lastChange = history.findLastIndex(event=>event.controlId);
  return history.slice(lastChange+1).some(event=>event.diagnosticId===id);
}

const linesCommand = 'show running-config | section line vty';
const execHelp = [interfaceCommand,'show ip ssh'];
const consoleHelp = {
  user:['enable',...execHelp],
  privileged:['configure terminal',...execHelp,linesCommand],
  config:[`ip default-gateway ${gateway}`,userCommand,'line vty 0 15'],
  line:['login local','transport input ssh','transport input all','transport input none'],
};

function openSwitchConsole(hostname,api) {
  const suffix = {user:'>',privileged:'#',config:'(config)#',line:'(config-line)#'};
  let mode = 'user';

  function runExec(command) {
    if (command===interfaceCommand) return api.inspect('svi');
    if (command==='show ip ssh') return 'SSH Enabled - version 2.0';
    if (command===linesCommand && mode!=='user') return api.inspect('lines');
    return '% Command unavailable in this mode. Type ? for help.';
  }

  function interpret(command) {
    const configuring = mode==='config' || mode==='line';
    if (command==='?' || command==='help') return [...consoleHelp[mode],...(configuring ? ['do <EXEC command>','end','exit'] : [])].join('\n');
    if (mode==='user' && command==='enable') {
      mode = 'privileged';
      return '';
    }
    if (mode==='privileged' && (command==='configure terminal' || command==='conf t')) {
      mode = 'config';
      return 'Enter configuration commands, one per line.';
    }
    if (configuring && command==='end') {
      mode = 'privileged';
      return '';
    }
    if (mode!=='user' && command==='exit') {
      mode = {privileged:'user',config:'privileged',line:'config'}[mode];
      return '';
    }
    if (configuring && command.startsWith('do ')) return runExec(command.slice(3));
    if (!configuring) return runExec(command);
    if (mode==='config') {
      if (command==='line vty 0 15') {
        mode = 'line';
        return '';
      }
      if (command===userCommand) {
        api.apply('account','present');
        return '';
      }
      if (command==='no username '+user) {
        api.apply('account','missing');
        return '';
      }
      const nextHop = /^ip default-gateway (\S+)$/.exec(command)?.[1];
      if (nextHop) {
        if (![gateway,wrongGateway].includes(nextHop)) return '% Use a gateway from the management subnet in this lab.';
        api.apply('gateway',nextHop);
        return '';
      }
    } else {
      if (command==='login local' || command==='login') {
        api.apply('login',command==='login local' ? 'local' : 'line');
        return '';
      }
      const transport = /^transport input (ssh|all|none)$/.exec(command)?.[1];
      if (transport) {
        api.apply('transport',transport);
        return '';
      }
    }
    return '% Command unavailable in this mode. Type ? for help.';
  }

  return {prompt:()=>hostname+suffix[mode],interpret};
}

function openHostConsole(hostname,api) {
  let connected = false;

  function interpret(command) {
    if (command==='?' || command==='help') return (connected ? [interfaceCommand,'exit'] : [pingCommand,sshCommand,telnetCommand]).join('\n');
    if (connected) {
      if (command==='exit') {
        connected = false;
        return 'SSH session closed.';
      }
      if (command===interfaceCommand) return api.inspect('svi');
      return '% Type ? for commands in this simulated SSH session.';
    }
    if (command===pingCommand) return api.inspect('management-ping');
    if (command===telnetCommand) return api.inspect('telnet-probe');
    if (command===sshCommand) {
      const result = api.inspect('ssh-login');
      connected = sshAvailable(api.state());
      return result;
    }
    return '% Use the switch address and the lab account. Type ? for commands.';
  }

  return {prompt:()=>connected ? 'ACCESS-SW>' : hostname+'$',interpret};
}

const onConsole = setting => ({...setting,consoleOnly:true});

export const ccnaSshManagementLab = lab({
  id:'ccna-ssh-switch-management',area:'Network services',
  title:'Restore SSH management on an access switch',
  summary:'Use the switch console to restore management reachability and remote login while preserving office traffic.',
  ticket:'Operations cannot manage ACCESS-SW from its jump host after a closet refresh. Set the correct management gateway, configure local SSH login, and require SSH on the remote terminal lines. Verify a successful login, confirm Telnet is refused, and prove the office application remains reachable.',
  kind:'Change',minutes:12,
  constraints:[
    'VLAN 99 is the management network. Its switch virtual interface (SVI) is already up at 192.0.2.12/24. The approved gateway for remote management is 192.0.2.1. The switch has IP routing disabled and switches office VLAN 20 at Layer 2.',
    'The switch hostname, domain, SSH server keys, and SSH version 2 are ready. Configure the local lab-operator account and virtual terminal (VTY) lines 0–15 from the ACCESS-SW Console. Type ? for each configuration mode’s commands.',
    'OPS-JUMP is on a separate subnet. The simulated client supplies the lab account credential automatically. Test SSH and Telnet from that host, and check the office application from OFFICE-PC.',
  ],
  nodes:[
    node('switch','ACCESS-SW','Catalyst 9300 access switch and management SVI','c9300-24t'),
    node('router','MGMT-GW','Router at 192.0.2.1 on the management subnet','c8200'),
    node('jump','OPS-JUMP','Authorized management host on 198.51.100.0/24'),
    node('office','OFFICE-PC','Office user on VLAN 20'),
    node('app','OFFICE-APP','Office application on VLAN 20'),
  ],
  links:[
    link('jump','router','Routed management network'),
    link('router','switch','VLAN 99 management reachability',upIf(managementReachable)),
    link('office','switch','VLAN 20 access port'),
    link('switch','app','VLAN 20 access port'),
  ],
  controls:[
    onConsole(control('gateway','switch','Management gateway',wrongGateway,option(wrongGateway,wrongGateway),option(gateway,gateway))),
    onConsole(control('account','switch','Local operator account','missing',option('missing','Absent'),option('present',user))),
    onConsole(control('login','switch','VTY login method','line',option('line','Line password'),option('local','Local user accounts'))),
    onConsole(control('transport','switch','VTY transport','all',option('all','SSH and Telnet available in the lab'),option('ssh','SSH only'),option('none','Remote login disabled'))),
  ],
  consoles:{
    switch:{label:'Switch console',hint:interfaceCommand,openSession:openSwitchConsole},
    jump:{label:'Management host',hint:sshCommand,openSession:openHostConsole},
  },
  diagnostics:[
    diagnostic('svi','switch','Read the switch SVI and management gateway',state=>
      `Interface   IP-Address     Status  Protocol\nVlan99      ${switchAddress}     up      up\n\nDefault gateway: ${state.gateway}`),
    diagnostic('lines','switch','Inspect VTY login and transports',state=>
      `line vty 0 15\n ${state.login==='local' ? 'login local' : 'login'}\n transport input ${state.transport}\n\nLocal lab-operator account: ${state.account}`),
    diagnostic('management-ping','jump','Ping the management address from OPS-JUMP',state=>
      managementReachable(state) ? `Reply from ${switchAddress}. Management reachability works in both directions.` :
        `Ping to ${switchAddress} timed out. The SVI is up, but the switch sent the reply toward the wrong gateway (${state.gateway}).`),
    diagnostic('ssh-login','jump','Open a fresh SSH login from OPS-JUMP',state=>{
      if (!managementReachable(state)) return `SSH to ${switchAddress} timed out. Check the management SVI and the return route.`;
      if (state.transport==='none') return 'SSH connection refused. The VTY transport is disabled.';
      if (!hasLocalLogin(state)) return `The SSH server responded, but could not authenticate ${user}. Check the VTY login method and local account.`;
      return `SSH v2 accepted the local ${user} account. Remote switch prompt: ACCESS-SW>`;
    }),
    diagnostic('telnet-probe','jump','Attempt Telnet from OPS-JUMP',state=>{
      if (!managementReachable(state)) return 'Telnet timed out. Management reachability is unverified, so this does not prove the VTY denied Telnet.';
      return state.transport==='all' ? 'TCP port 23 accepted a connection. Telnet is still permitted on the VTY lines.' :
        'The management address is reachable. TCP port 23 was refused by the VTY transport policy.';
    }),
    diagnostic('office-https','office','Open OFFICE-APP from OFFICE-PC',()=>
      'HTTPS returned HTTP 200 across VLAN 20. The two office devices use the switch’s Layer 2 forwarding.'),
  ],
  checks:[
    check('reachable','Verify management reachability from OPS-JUMP',(state,history)=>
      managementReachable(state) && observedCurrent(history,'management-ping'),
      'OPS-JUMP reached the switch SVI through the approved gateway.',
      'Configure the correct switch gateway and ping its management address from OPS-JUMP.'),
    check('login','Verify a successful local SSH login',(state,history)=>sshAvailable(state) && observedCurrent(history,'ssh-login'),
      'A fresh SSH version 2 session opened using the expected local account.',
      'Configure the local account and login method, then open a fresh SSH session from OPS-JUMP.'),
    check('ssh-only','Verify the switch refuses Telnet while SSH remains available',(state,history)=>
      sshAvailable(state) && state.transport==='ssh' && observedCurrent(history,'telnet-probe'),
      'The reachable switch refused Telnet and accepts SSH on its VTY lines.',
      'Allow only SSH and retry Telnet from OPS-JUMP while management reachability works.'),
    check('office-forwarding','Verify normal office forwarding',(_state,history)=>observedCurrent(history,'office-https'),
      'OFFICE-PC received an HTTPS response from OFFICE-APP after the management change.',
      'Open OFFICE-APP from OFFICE-PC after making the management changes.'),
  ],
  resources:[
    {label:'Cisco Catalyst 9300 device setup, SVI addressing, and default gateway',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/sys_mgmt/b_1718_sys_mgmt_9300_cg/performing_device_setup_configuration.html'},
    {label:'Cisco IOS XE SSH configuration and VTY transport',url:'https://www.cisco.com/c/en/us/support/docs/security-vpn/secure-shell-ssh/4145-ssh.html'},
  ],
});
