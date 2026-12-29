import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const guide = 'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/management-center/device-config/760/management-center-device-config-76/ha-scale-high-availability.html';
const commandGuide = 'https://www.cisco.com/c/en/us/td/docs/security/firepower/command_ref/b_Command_Reference_for_Firepower_Threat_Defense/s_4.html';
const statePort = 'Ethernet1/7';
const tuple = '10.41.1.24:52701 → 198.51.100.70:443';
const stateUp = state=>state.stateLead==='state';
const active = state=>state.activePeer==='a' ? 'FW-A' : 'FW-B';

function observed(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

function failoverStatus(peer,state) {
  const here = peer==='a' ? 'Primary' : 'Secondary';
  const there = peer==='a' ? 'Secondary' : 'Primary';
  const hereActive = peer===state.activePeer;
  return [
    'Failover On',
    'Failover LAN Interface: FO Ethernet1/8 (up)',
    'This host: '+here+' - '+(hereActive ? 'Active' : 'Standby Ready'),
    'Other host: '+there+' - '+(hereActive ? 'Standby Ready' : 'Active'),
    'Stateful Failover Logical Update Statistics',
    '    Link : STATE '+statePort+' ('+(stateUp(state) ? 'up' : 'down')+')',
  ].join('\n');
}

function uploadReplicated(history) {
  return history.some(event=>event.diagnosticId==='start-upload' && event.state.activePeer==='a' && stateUp(event.state));
}

export const secureFirewallStateLinkLab = lab({
  id:'secure-firewall-state-link',area:'Secure Firewall perimeter and VPN operations',level:'Professional',kind:'Change',minutes:13,
  title:'Restore a dedicated Secure Firewall state link before switchover',
  summary:'Trace the separate failover and state links, restore TCP replication, and prove a planned active-peer change preserves an already-open transfer.',
  ticket:'An active/standby Secure Firewall pair still passes traffic after a rack move, but the state link has lost carrier. Restore the single parked lead, verify that a fresh upload is replicated, then rehearse a role change and return the original firewall to active.',
  constraints:[
    'The Secure Firewall 3130 pair runs Threat Defense. Ethernet1/8 carries the separate HA control link. Ethernet1/7 is already configured for stateful failover. The FW-A end of that lead is seated, and the FW-B end is on a labeled parking jack.',
    'Only move the FW-B end to its state port. Leave both data links, interface monitoring, management channels, and the deployed access policy in service. Use the Manager’s Switch Active Peer operation for this rehearsal.',
    'The test HTTPS upload uses TLS pass-through and an established TCP session eligible for replication. Record the same TCP tuple before and after the switch, and initiate a separate fresh request through the newly active peer.',
  ],
  nodes:[
    node('client','UPLOAD CLIENT','Approved TCP upload and independent new request'),
    node('a','FW-A','Secure Firewall 3130 · configured primary unit','fpr3130'),
    node('b','FW-B','Secure Firewall 3130 · configured secondary unit','fpr3130'),
    node('manager','FIREWALL MANAGEMENT CENTER','Health monitoring and Switch Active Peer','fmc1800-k9'),
    node('service','UPLOAD ENDPOINT','HTTPS upload server and a separate service check'),
  ],
  links:[
    link('client','a','Inside data link · FW-A'),
    link('client','b','Inside data link · FW-B'),
    link('a','b','Ethernet1/8 · HA control plane'),
    link('a','b','Ethernet1/7 · Stateful Failover link',upIf(stateUp)),
    link('a','service','Outside data link · FW-A'),
    link('b','service','Outside data link · FW-B'),
    link('manager','a','Existing dedicated management path'),
  ],
  consoles:Object.fromEntries([['a','status-a'],['b','status-b']].map(([peer,id])=>[peer,{
    label:'Cisco Secure Firewall Threat Defense',readOnly:true,hint:'show failover',help:'show failover',
    execute:(line,_mode,api)=>line==='show failover' ? api.inspect(id) : '% Type ? for supported verification commands.',
  }])),
  controls:[
    {...patchCable('stateLead','b','State-link lead · FW-B end','parked','copper',
      option('parked','PARK · state lead staging position'),option('state',statePort+' · Stateful Failover')),
    blockReason:state=>state.activePeer==='b' ? 'Return FW-A to active before moving the state lead in this rehearsal.' : ''},
    {...control('activePeer','manager','Switch Active Peer','a',option('a','FW-A active'),option('b','FW-B active')),
    blockReason:(state,value)=>value==='b' && !stateUp(state) ? 'Restore the dedicated state link before the approved switchover.' : ''},
  ],
  diagnostics:[
    diagnostic('trace','b','Trace the dedicated state lead and the independent control link',state=>
      'The HA control cable is seated in Ethernet1/8 at both ends. The separate state lead is '+
      (stateUp(state) ? 'seated in '+statePort+' on FW-B.' : state.stateLead==='parked' ? 'parked at FW-B.' : 'unplugged on FW-B.')),
    diagnostic('status-a','a','Read FW-A role and state-link status',state=>failoverStatus('a',state)),
    diagnostic('status-b','b','Read FW-B role and state-link status',state=>failoverStatus('b',state)),
    diagnostic('start-upload','client','Establish an upload through FW-A and hold the TCP connection open',state=>
      state.activePeer==='a' ? 'Open upload 42 uses '+tuple+' through FW-A. '+
        (stateUp(state) ? 'The active unit can replicate this connection.' : 'The state link is down, so this test connection has no verified copy on the standby.') :
        'Return FW-A to active to start the pre-switchover upload.'),
    diagnostic('replication','b','Check the open upload in standby connection state',(state,history)=>{
      const latestLink = history.findLastIndex(event=>event.controlId==='stateLead');
      return stateUp(state) && state.activePeer==='a' && uploadReplicated(history.slice(latestLink+1)) ?
        'The standby shows a replicated TCP entry for upload 42 · '+tuple+'.' : 'The standby has no current replicated test upload to verify.';
    }),
    diagnostic('continue','client','Continue the original upload over its existing TCP session',(state,history)=>{
      const switchIndex = history.findLastIndex(event=>event.controlId==='activePeer' && event.value==='b');
      const stateIndex = history.findLastIndex(event=>event.controlId==='stateLead');
      const replicated = switchIndex>stateIndex && uploadReplicated(history.slice(stateIndex+1,switchIndex));
      return state.activePeer==='b' && replicated ? 'Upload 42 advances on its original TCP connection · '+tuple+' · now forwarded by FW-B.' :
        'There is no verified original upload continuing through FW-B. Check the pre-switchover upload and state channel.';
    }),
    diagnostic('new-request','client','Make a separate fresh HTTPS request',state=>
      'A new HTTPS request succeeds through '+active(state)+' using its existing data interfaces and policy.'),
  ],
  checks:[
    check('baseline','Distinguish healthy peer control from missing state replication',(_state,history)=>{
      const firstChange = history.findIndex(event=>event.controlId);
      return observed(history.slice(0,firstChange<0 ? history.length : firstChange),'trace','status-a','status-b','new-request');
    },'FW-A forwards new requests and FW-B is Standby Ready. The separate state lead is parked even though the HA control link is up.',
    'Before moving the state lead, trace both links, read both roles, and confirm a new request through the active peer.'),
    check('sync','Restore the state link and verify a replicated upload',(state,history)=>{
      const linkChange = history.findLastIndex(event=>event.controlId==='stateLead');
      const swap = history.findIndex((event,index)=>index>linkChange && event.controlId==='activePeer' && event.value==='b');
      const preflight = history.slice(linkChange+1, swap<0 ? history.length : swap);
      const opened = preflight.findIndex(event=>event.diagnosticId==='start-upload');
      return stateUp(state) && uploadReplicated(preflight) && observed(preflight,'status-a','status-b') &&
        opened>=0 && observed(preflight.slice(opened+1),'replication');
    },'The state interface is up. The standby holds a replicated TCP entry for the test upload before switchover.',
    'Repatch only the state lead, reread both peers, open the upload through FW-A, and verify the standby copy before switching.'),
    check('switch','Prove the original and a fresh flow work through FW-B',(state,history)=>{
      const linkChange = history.findLastIndex(event=>event.controlId==='stateLead');
      const swap = history.findLastIndex(event=>event.controlId==='activePeer' && event.value==='b');
      const returnToA = history.findIndex((event,index)=>index>swap && event.controlId==='activePeer' && event.value==='a');
      return stateUp(state) && swap>linkChange && uploadReplicated(history.slice(linkChange+1,swap)) &&
        observed(history.slice(swap+1,returnToA<0 ? history.length : returnToA),'status-b','continue','new-request');
    },'FW-B is active. The original TCP upload advances without reopening and a distinct new request also succeeds.',
    'Switch the active peer to FW-B. Read its role, continue the original upload, and make a separate new request before switching back.'),
    check('restore','Return FW-A to active and confirm the state link stays up',(state,history)=>{
      const lastChange = history.findLastIndex(event=>event.controlId);
      return stateUp(state) && state.activePeer==='a' && history[lastChange]?.controlId==='activePeer' &&
        observed(history.slice(lastChange+1),'status-a','status-b','new-request');
    },'FW-A is active, FW-B is Standby Ready, the state link is up, and a fresh request succeeds.',
    'Switch the active peer back to FW-A. Verify both roles and the current state link, then run a fresh request.'),
  ],
  resources:[
    {label:'Cisco Secure Firewall Threat Defense failover, state synchronization, and Switch Active Peer',url:guide},
    {label:'Cisco Threat Defense show failover command',url:commandGuide},
    {label:'Cisco Secure Firewall 3100 Series physical interfaces',url:'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/hardware/3100/fw-3100-install/m-overview.html'},
  ],
});
