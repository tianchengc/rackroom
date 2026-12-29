import { check, control, diagnostic, healthyIf, lab, link, node, option as o } from './define.js';

const command = 'ansible-playbook -i inventory.yml audit.yml';
const previewCommand = `${command} --limit pilot --list-hosts`;
const runCommand = `${command} --limit pilot`;
const currentAddress = '192.0.2.22';
const networkCli = state => state.transport==='network-cli';
const pilotReachable = state => networkCli(state) && state.address===currentAddress;

function lastEdit(history) {
  return history.findLastIndex(event => event.controlId);
}

function reviewedPilot(history) {
  return history.findLastIndex(event => event.diagnosticId==='pilot-preview')>lastEdit(history);
}

function collectedPilot(state, history) {
  const recent = history.slice(lastEdit(history)+1);
  const preview = recent.findIndex(event => event.diagnosticId==='pilot-preview');
  return pilotReachable(state) && preview>=0 && recent.slice(preview+1).some(event => event.diagnosticId==='pilot-run');
}

function openAuditConsole(hostname, api) {
  return {
    prompt:() => `${hostname}$`,
    interpret(text) {
      if (text==='?' || text==='help') return [previewCommand,runCommand].join('\n');
      if (text===previewCommand) return api.inspect('pilot-preview');
      if (text===runCommand) return api.inspect('pilot-run');
      if (text===command || text===`${command} --list-hosts`) return api.inspect('fleet-scope');
      return 'Use the ticket’s inventory and audit playbook. Type ? for the supported commands.';
    },
  };
}

export const ccnaAnsibleAuditLab = lab({
  id:'ccna-ansible-pilot-audit',area:'Network operations',
  title:'Collect Cisco IOS XE interface state with Ansible',
  summary:'Fix an inventory address and connection plug-in, preview the pilot hosts, and run one read-only command on each switch.',
  ticket:'Collect interface status from EDGE-01 and EDGE-02 before a maintenance window. The Ansible inventory was copied from a Linux job and EDGE-02 recently changed management addresses. Correct the pilot inventory and connection settings, preview the target hosts, then run and check the scoped audit. HQ-DIST is outside the approved change scope.',
  level:'Associate',kind:'Change',minutes:11,
  constraints:[
    'The Ansible control node already has the required Cisco IOS and ansible.netcommon collections and working management credentials. The playbook uses cisco.ios.ios_command to run show ip interface brief with fact gathering disabled.',
    'EDGE-01 uses 192.0.2.21. EDGE-02 now uses 192.0.2.22. Both are in the pilot group. HQ-DIST shares the wider ios_switches group, so keep the play limited to pilot.',
    'Preview the host list after editing the inventory. Then run the pilot play from the console and check the office application separately.',
  ],
  nodes:[
    node('control','AUTOMATION','Ansible control node and inventory'),
    node('edge1','EDGE-01','Catalyst 9300 IOS XE access switch · pilot','c9300-24t'),
    node('edge2','EDGE-02','Catalyst 9300 IOS XE access switch · pilot','c9300-48p'),
    node('hq','HQ-DIST','Catalyst 9500 · outside the pilot','c9500-48y4c'),
    node('office','OFFICE','Office user traffic through EDGE-02'),
  ],
  links:[
    link('control','edge1','Ansible management session',healthyIf(networkCli)),
    link('control','edge2','Ansible management session',healthyIf(pilotReachable)),
    link('control','hq','Wider IOS switch inventory · out of scope'),
    link('edge2','office','Office VLAN forwarding'),
  ],
  controls:[
    control('address','control','EDGE-02 inventory address','192.0.2.82',
      o('192.0.2.82','192.0.2.82 · old management address'),o(currentAddress,`${currentAddress} · current management address`)),
    control('transport','control','IOS switch connection plug-in','ssh',
      o('ssh','ansible.builtin.ssh · remote shell'),o('network-cli','ansible.netcommon.network_cli · device CLI')),
  ],
  consoles:{control:{label:'Ansible control node',hint:previewCommand,openSession:openAuditConsole}},
  diagnostics:[
    diagnostic('inventory','control','Read selected inventory values and the audit task',state=>[
      'ios_switches vars:',
      '  ansible_network_os: cisco.ios.ios',
      `  ansible_connection: ${networkCli(state) ? 'ansible.netcommon.network_cli' : 'ansible.builtin.ssh'}`,
      `pilot hosts: edge-01 (192.0.2.21), edge-02 (${state.address})`,
      'outside pilot: hq-dist (192.0.2.90)',
      '',
      '- hosts: ios_switches',
      '  gather_facts: false',
      '  tasks:',
      '    - name: Read interface status',
      '      cisco.ios.ios_command:',
      '        commands:',
      '          - show ip interface brief',
      '      register: interfaces',
      '    - ansible.builtin.debug:',
      '        var: interfaces.stdout_lines',
    ].join('\n')),
    diagnostic('fleet-scope','control','Compare the play’s full inventory scope',()=>
      'ios_switches: edge-01, edge-02, hq-dist. The ticket authorizes only pilot. Run the preview with --limit pilot before executing the audit.'),
    diagnostic('pilot-preview','control','Preview the playbook target host names',()=>
      'play #1 (ios_switches): hosts (2)\n  edge-01\n  edge-02\nThe host list shows scope. It does not open a connection to either switch.'),
    diagnostic('pilot-run','control','Run the read-only audit with pilot scope',(state,history)=>{
      if (!reviewedPilot(history)) return 'Ticket requires a fresh --list-hosts preview with --limit pilot after the inventory change.';
      if (!networkCli(state)) return 'edge-01 and edge-02: cisco.ios.ios_command needs a network CLI connection. The saved remote-shell plug-in did not establish an IOS session.';
      if (!pilotReachable(state)) return `edge-01: show ip interface brief succeeded. edge-02: connection to ${state.address} timed out. Verify ansible_host for that switch.`;
      return 'edge-01: Vlan99 192.0.2.21 up/up · Gi1/0/12 unassigned up/up\nedge-02: Vlan99 192.0.2.22 up/up · Gi1/0/18 unassigned down/down\nPLAY RECAP: edge-01 and edge-02 succeeded, changed=0. HQ-DIST was outside the host list.';
    }),
    diagnostic('office-path','office','Request the office application',()=>
      'The office application returns HTTP 200 through EDGE-02. The audit uses the management path and reads interface state.'),
  ],
  checks:[
    check('scope','Verify the preview lists only the two approved switches',(_state,history)=>reviewedPilot(history),
      'The current --limit pilot host list contains EDGE-01 and EDGE-02 only.',
      'Preview the play’s target hosts with --limit pilot after editing the inventory.'),
    check('audit','Verify that both switches returned live command output',collectedPilot,
      'The current IOS CLI task reads interface state from both switches without changing configuration.',
      'Set the network CLI plug-in and current EDGE-02 address. Preview and run the scoped play.'),
    check('office','Verify office traffic after collecting results',(state,history)=>{
      const audit = history.findLastIndex(event=>event.diagnosticId==='pilot-run');
      return collectedPilot(state,history) && history.slice(audit+1).some(event=>event.diagnosticId==='office-path');
    },'An independent request to the office application succeeded after the audit.',
      'After the scoped audit succeeds, test the office application.'),
  ],
  resources:[
    {label:'Ansible Cisco IOS connection options and inventory variables',url:'https://docs.ansible.com/projects/ansible/latest/network/user_guide/platform_ios.html'},
    {label:'Ansible playbook host preview and inventory limiting',url:'https://docs.ansible.com/projects/ansible/latest/ansible-playbook.html'},
    {label:'Ansible Cisco IOS command module',url:'https://docs.ansible.com/projects/ansible/latest/collections/cisco/ios/ios_command_module.html'},
  ],
});
