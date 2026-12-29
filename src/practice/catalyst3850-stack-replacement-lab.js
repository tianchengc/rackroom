import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const replacementPort = 'GigabitEthernet3/0/18';
const hasStackLead = state=>state.fromOne !== null || state.fromTwo !== null;
const ringPatched = state=>state.fromOne !== null && state.fromTwo !== null;
const assignedPatch = state=>state.fromOne==='stack1' && state.fromTwo==='stack2';
const standalone = state=>state.power==='on' && !hasStackLead(state);
const joined = state=>state.power==='on' && ringPatched(state) && state.runningNumber==='3';
const workstationReady = state=>joined(state) && state.workstation==='assigned';

function stackLead(id, label, other) {
  return {
    ...patchCable(id,'spare',label,null,'stackwise',
      option('stack1','StackWise-480 port 1'),option('stack2','StackWise-480 port 2')),
    blockReason(state, target) {
      if (state.power!=='off') return 'Power off the spare before moving its StackWise cables.';
      if (target !== null && target===state[other]) return 'The other StackWise lead already occupies that socket.';
      return '';
    },
  };
}

function openPreparationConsole(hostname,api) {
  let pending = null;
  return {
    prompt:()=>hostname+'#',
    interpret(command) {
      if (pending) {
        if (!['confirm','yes','y','no','n'].includes(command)) {
          return 'Enter confirm to proceed or no to cancel.';
        }
        const action = pending;
        pending = null;
        if (command==='no' || command==='n') return 'Operation cancelled.';
        if (!standalone(api.state())) return 'Prepare the spare while it is powered and disconnected from the stack.';
        if (action==='renumber') {
          api.apply('stagedNumber','3');
          return 'Member number 3 takes effect after the standalone spare reloads.';
        }
        api.apply('runningNumber',api.state().stagedNumber);
        return 'Standalone spare reloaded. Use show switch to verify its effective member number.';
      }
      if (command==='?' || command==='help') return 'show switch\nswitch 1 renumber 3\nreload slot '+api.state().runningNumber;
      if (command==='show switch' || command==='sh switch') return api.inspect('spare-switch');
      if (!standalone(api.state())) return '% The preparation console requires a powered, isolated spare.';
      if (command==='switch 1 renumber 3' && api.state().runningNumber==='1') {
        pending = 'renumber';
        return 'Renumber this member from 1 to 3 on the next reload? [confirm]';
      }
      if (command==='reload' || command==='reload slot '+api.state().runningNumber) {
        pending = 'reload';
        return 'Proceed with reload? [confirm]';
      }
      return '% Command outside the spare preparation scope. Type ? for help.';
    },
  };
}

function openStackConsole(hostname,api) {
  const reads = {
    'show switch':'stack-status',
    'show switch stack-ports summary':'neighbors',
    'show running-config interface gigabitethernet3/0/18':'saved-port',
    'show interfaces gigabitethernet3/0/18 status':'access-port',
  };
  return {
    prompt:()=>hostname+'#',
    interpret(line) {
      const command = line.replace(/\b(?:gi|gigabitethernet)\s*(3\/0\/18)\b/g,'gigabitethernet$1');
      if (command==='?' || command==='help') return Object.keys(reads).join('\n');
      if (Object.hasOwn(reads,command)) return api.inspect(reads[command]);
      return '% Read-only stack console. Prepare the replacement at its local console.';
    },
  };
}

function sinceChange(history,...ids) {
  const readings = history.slice(history.findLastIndex(event=>event.controlId)+1);
  return ids.every(id=>readings.some(event=>event.diagnosticId===id));
}

export const catalyst3850StackReplacementLab = lab({
  id:'catalyst3850-stack-member-replacement',area:'Installed access stack operations',level:'Professional',kind:'Change',minutes:17,
  title:'Replace a stack member and recover its saved access-port configuration',
  summary:'Prepare the spare’s member number before adding it to the live Catalyst 3850 stack.',
  ticket:'Stack member 3 failed and has been removed. The other two members are still in service and the original member 3 port configuration remains on the stack. An identical spare is on the staging console, running as member 1. Prepare, install, and verify the replacement without editing the production stack configuration.',
  constraints:[
    'All three devices are the same Catalyst 3850-48P model with compatible IOS XE and feature sets. The original member 3 configuration and VLAN assignments are still present on the production stack.',
    'At the spare’s standalone console, set member number 3, reload the spare, and verify its effective number before connecting it. Power it off to connect the two labeled StackWise leads. The existing members stay powered.',
    'The workstation belongs on '+replacementPort+'. Verify the recovered port, both stack neighbors, the workstation transaction, and a separate service on member 2.',
  ],
  nodes:[
    node('stack','ACCESS-STACK','Catalyst 3850-48P · members 1 and 2 remain in service','ws-c3850-48p'),
    node('spare','REPLACEMENT','Catalyst 3850-48P · standalone preparation console','ws-c3850-48p'),
    node('desk','WORKSTATION','Original access port 18 and application check'),
    node('app','INVENTORY SERVICE','Inventory application in the established campus network'),
    node('reference','MEMBER 2 REFERENCE','Independent client and service path'),
  ],
  links:[
    {...link('stack','spare','StackWise lead from member 1, port 2',upIf(joined)),connected:state=>state.fromOne!==null},
    {...link('stack','spare','StackWise lead from member 2, port 1',upIf(joined)),connected:state=>state.fromTwo!==null},
    {...link('desk','spare','Access jumper on the replacement switch',upIf(workstationReady)),connected:state=>state.workstation!==null},
    link('stack','app','Established campus uplink'),
    link('reference','stack','Protected member 2 client path'),
  ],
  consoles:{
    stack:{label:'Read-only IOS XE',hint:'show switch',openSession:openStackConsole},
    spare:{label:'Standalone staging IOS XE',hint:'show switch',openSession:openPreparationConsole},
  },
  controls:[
    {...control('power','spare','Replacement chassis power','on',option('on','On'),option('off','Off')),
      blockReason(state, target) {
        if (target==='off' || !hasStackLead(state)) return '';
        if (!ringPatched(state)) return 'This ticket requires both assigned StackWise leads before powering on the installed spare.';
        if (state.runningNumber!=='3') return 'This ticket requires reloading and verifying member 3 on the standalone spare before joining.';
        return '';
      }},
    {...control('stagedNumber','spare','Pending member number','1',option('1','1'),option('3','3')),consoleOnly:true},
    {...control('runningNumber','spare','Effective member number','1',option('1','1'),option('3','3')),consoleOnly:true},
    stackLead('fromOne','Lead from member 1, port 2','fromTwo'),
    stackLead('fromTwo','Lead from member 2, port 1','fromOne'),
    patchCable('workstation','spare','Original workstation copper lead',null,'copper',
      option('assigned','Physical port 18 · workstation'),option('staging','Physical port 19 · staging')),
  ],
  diagnostics:[
    diagnostic('stack-status','stack','Read active members and the provisioned replacement slot',state=>
      'Switch   Role      State\n1        Active    Ready\n2        Standby   Ready\n3        Member    '+(joined(state) ? 'Ready' : 'Provisioned')),
    diagnostic('saved-port','stack','Read the retained member 3 access-port configuration',()=>
      'interface '+replacementPort+'\n description Inventory workstation\n switchport mode access\n switchport access vlan 20'),
    diagnostic('spare-switch','spare','Read the spare’s effective member number before installation',state=>
      !standalone(state) ? 'The spare is powered off or connected to the production stack. Use that stack’s inventory for an installed member.' :
        'Switch '+state.runningNumber+' · Standalone active · Ready. Pending member number: '+state.stagedNumber+'.'),
    diagnostic('neighbors','stack','Verify physical stack ring and actual port neighbors',state=>{
      if (!joined(state)) return 'Members 1 and 2 retain their existing data path. The replacement is not ready with two stack links.';
      const port1 = state.fromOne==='stack1' ? 'member 1, port 2' : 'member 2, port 1';
      const port2 = state.fromTwo==='stack2' ? 'member 2, port 1' : 'member 1, port 2';
      return 'Stack ring: full.\nMember 3 port 1 → '+port1+'\nMember 3 port 2 → '+port2;
    }),
    diagnostic('access-port','stack','Read the restored access interface and VLAN',state=>
      replacementPort+' · access VLAN 20 · '+(workstationReady(state) ? 'connected' : joined(state) ? 'notconnect' : 'provisioned only')),
    diagnostic('workstation-probe','desk','Open a new inventory session from the restored workstation',state=>
      workstationReady(state) ? 'The workstation receives a new inventory application response through member 3 on VLAN 20.' :
        'The inventory request times out. Check membership, physical port 18, and the inherited access VLAN.'),
    diagnostic('reference-probe','reference','Test a fresh client transaction on the surviving member',()=>
      'The member 2 reference client receives a new inventory application response through its original port.'),
  ],
  checks:[
    check('preflight','Verify the retained configuration and the spare’s effective identity',(_state,history)=>
      history.some(event=>event.diagnosticId==='stack-status' && event.state.runningNumber==='1') &&
      history.some(event=>event.diagnosticId==='saved-port' && !joined(event.state)) &&
      history.some(event=>event.diagnosticId==='spare-switch' && standalone(event.state) && event.state.runningNumber==='3'),
      'The stack retained the provisioned member and port configuration. The spare was verified as member 3 while still isolated.',
      'Read the production stack before the swap. Renumber and reload the isolated spare, then verify its effective number while it is still disconnected.'),
    check('member-restored','Verify membership, ring order, and the recovered access port',(state,history)=>
      joined(state) && assignedPatch(state) && workstationReady(state) && sinceChange(history,'stack-status','neighbors','access-port'),
      'The new member is Ready in the intended ring position, and port 18 inherited the saved VLAN 20 configuration.',
      'Use the labeled StackWise sockets and the original workstation port. Read the resulting member, neighbors, and access port after the last change.'),
    check('services','Verify the restored and surviving application paths',(state,history)=>
      workstationReady(state) && sinceChange(history,'workstation-probe','reference-probe'),
      'Fresh application requests succeed through the replacement and through the separate member 2 path.',
      'From the final configuration, run a fresh workstation request and a reference request through member 2.'),
  ],
  resources:[
    {label:'Cisco Catalyst 3850 hardware replacement procedure',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3850/hardware/installation/guide/b_c3850_hig/b_c3850_hig_chapter_0110.html'},
    {label:'Cisco Catalyst 3850 IOS XE stack member numbering and provisioning',url:'https://www.cisco.com/c/en/US/docs/switches/lan/catalyst3850/software/release/3se/ha_stack_manager/configuration_guide/b_hastck_3se_3850_cg/b_hastck_3se_3850_cg_chapter_010.html'},
  ],
});
