import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const guestSsid = 'Campus-Visitor';
const wlanProfile = 'VISITOR';
const policyProfile = 'VISITOR-DMZ';
const clientMac = '02ab.2200.0042';
const foreignIp = '192.0.2.10';
const anchorIp = '192.0.2.30';
const guestVlan = 240;
const guestIp = '172.31.240.42';
const staffIp = '172.20.20.17';
const anchored = state => state.enabled && state.target===anchorIp;
const mobilityCommand = 'show wireless mobility summary';
const clientCommand = 'show wireless client mac-address '+clientMac+' detail';
const policyCommand = 'show wireless profile policy detailed '+policyProfile.toLowerCase();
const foreignCommands = {
  [mobilityCommand]:'foreign-peer',
  [clientCommand]:'foreign-client',
  [policyCommand]:'foreign-profile',
  'show wireless tag policy detailed lobby-policy':'ap-mapping',
};
const anchorCommands = {
  [mobilityCommand]:'anchor-peer',
  [clientCommand]:'anchor-client',
  [policyCommand]:'anchor-profile',
};

function openForeignConsole(hostname,api) {
  let mode = 'exec';
  const suffix = {exec:'#',config:'(config)#',policy:'(config-wireless-policy)#'};
  const profileCommand = 'wireless profile policy '+policyProfile.toLowerCase();
  const help = {
    exec:['configure terminal',...Object.keys(foreignCommands)],
    config:['wireless profile policy '+policyProfile,'exit','end','do <EXEC command>'],
    policy:['shutdown','mobility anchor '+anchorIp,'no mobility anchor '+anchorIp,'no shutdown','exit','end','do <EXEC command>'],
  };
  function interpret(command) {
    if (command==='?' || command==='help') return help[mode].join('\n');
    if (command==='enable' && mode==='exec') return '';
    if (mode==='exec' && ['configure terminal','conf t'].includes(command)) { mode='config'; return ''; }
    if (mode==='config' && command===profileCommand) { mode='policy'; return ''; }
    if (command==='end' && mode!=='exec') { mode='exec'; return ''; }
    if (command==='exit' && mode!=='exec') { mode=mode==='policy' ? 'config' : 'exec'; return ''; }

    const show = mode!=='exec' && command.startsWith('do ') ? command.slice(3) : command;
    if ((mode==='exec' || show!==command) && Object.hasOwn(foreignCommands,show)) return api.inspect(foreignCommands[show]);
    if (mode==='policy') {
      if (command==='shutdown' || command==='no shutdown') return api.apply('enabled',command==='no shutdown').text;
      const change = /^(no )?mobility anchor (\d+\.\d+\.\d+\.\d+)$/.exec(command);
      if (change) {
        const [,remove,ip] = change;
        if (ip!==anchorIp) return '% Invalid anchor IP address. Select a configured mobility peer.';
        return api.apply('target',remove ? null : ip).text;
      }
    }
    return '% Command outside the approved '+policyProfile+' profile. Type ? for help.';
  }
  return {prompt:()=>hostname+suffix[mode],interpret};
}

function mobilitySummary(local,peer,mac) {
  return [
    'Mobility Summary',
    'Mobility Group Name: CAMPUS-DMZ',
    'Mobility Mac Address: '+mac,
    'Mobility IP Address: '+local,
    'Link Status is Control Link Status : Data Link Status',
    'DTLS Status is Control DTLS Status : Data DTLS Status',
    'IP              Public IP       Group Name    Link Status  DTLS Status',
    peer.padEnd(16)+peer.padEnd(16)+'CAMPUS-DMZ    UP : UP      Key Plumbed : Key Plumbed',
  ].join('\n');
}

function policyDetails(state,anchor) {
  return [
    'Policy Profile Name                 : '+policyProfile,
    'Status                              : '+(anchor || state.enabled ? 'ENABLED' : 'DISABLED'),
    'Central Switching                   : ENABLED',
    'DHCP Required                       : ENABLED',
    'VLAN                                : '+(anchor ? 'DMZ-GUEST ('+guestVlan+')' : 'VISITOR-SINK (998)'),
    'Mobility Anchor List                : '+(!anchor && state.target ? state.target : 'None'),
    'Export Anchor                       : '+(anchor ? 'ENABLED' : 'DISABLED'),
  ].join('\n');
}

function currentHistory(history) {
  return history.slice(history.findLastIndex(event=>event.controlId)+1);
}

function leaseReady(state,history) {
  return anchored(state) && currentHistory(history).some(event=>event.diagnosticId==='guest-dhcp');
}

function clientDetails(state,history,anchor) {
  const joined = leaseReady(state,history);
  if (!state.enabled || (anchor && !joined) || (anchored(state) && !joined)) return 'Client '+clientMac+' not found.';
  return [
    'Client MAC Address : '+clientMac,
    'Client IPv4 Address : '+(joined ? guestIp : '0.0.0.0'),
    'Wireless LAN Network Name (SSID) : '+guestSsid,
    'Policy Profile : '+policyProfile,
    'Authentication Key Management : PSK',
    'Mobility Role : '+(joined ? anchor ? 'Export Anchor' : 'Export Foreign' : 'Local'),
    ...(joined ? ['Anchor IP Address : '+anchorIp] : []),
    'Policy Manager State : '+(joined ? 'Run' : 'IP Learn'),
    ...(anchor ? ['VLAN : DMZ-GUEST'] : []),
  ].join('\n');
}

function observed(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

export const catalyst9800GuestAnchorLab = lab({
  id:'catalyst9800-guest-anchor',area:'Catalyst 9800 wireless operations',level:'Professional',kind:'Incident',minutes:12,
  title:'Restore the guest export from a Catalyst 9800 foreign controller',
  summary:'Repair the guest policy’s anchor selection while the controller pair already has healthy mobility links. Prove guest DHCP, DMZ egress and staff isolation.',
  ticket:'The lobby AP still broadcasts Campus-Visitor and accepts the visitor passphrase, but guests never receive an address. Campus-Staff is working on the same AP. The controllers are already mobility peers. Locate the guest handoff break, repair the visitor policy and verify that guest traffic exits through the DMZ.',
  constraints:[
    'The CW9800M foreign and the 9800-CL DMZ anchor run Cisco IOS XE 17.15.5. Both already have distinct mobility MAC addresses and an established encrypted mobility tunnel with control UDP 16666 and data UDP 16667. The CW9166I remains joined to the foreign controller and serves the test client on 5 GHz.',
    'Both controllers have the same VISITOR WLAN profile, Campus-Visitor SSID, WPA2-PSK security and VISITOR-DMZ policy profile with matching DHCP settings. The foreign profile uses a sink VLAN with no campus gateway. The anchor-only profile has Export Anchor enabled and terminates guest traffic in DMZ VLAN '+guestVlan+'. It serves no local APs.',
    'Edit only VISITOR-DMZ on the foreign controller during the guest maintenance window. Disable that profile before changing the anchor selection, then re-enable it. In the GUI this is Configuration > Tags & Profiles > Policy > VISITOR-DMZ > Mobility. Test staff service while the guest profile is disabled.',
    'After the change, reconnect a guest client without a saved lease. Verify mobility roles on both controllers, the DMZ lease and public HTTPS egress. Confirm the guest is blocked from the staff service and the staff reference still works.',
  ],
  nodes:[
    node('foreign','CAMPUS-FOREIGN','Catalyst CW9800M · campus AP registration and guest policy','cw9800m'),
    node('anchor','DMZ-ANCHOR','Catalyst 9800-CL · Export Anchor profile and DMZ subnet','c9800cl'),
    node('ap','LOBBY AP','Cisco CW9166I · centrally switched Campus-Visitor and Campus-Staff WLANs','cw9166i'),
    node('guest','VISITOR TEST CLIENT','Fresh WPA2-PSK association and DHCP evidence'),
    node('staff','STAFF TEST CLIENT','Separate Campus-Staff WLAN · authenticated reference'),
    node('dmz','DMZ GUEST EDGE','DHCP scope, guest egress firewall and NAT'),
    node('intranet','STAFF APPLICATION','Internal HTTPS service, permitted only from the staff network'),
  ],
  links:[
    link('ap','foreign','AP CAPWAP to campus foreign controller'),
    link('guest','ap','Campus-Visitor · 5 GHz'),
    link('staff','ap','Campus-Staff · independent policy'),
    link('foreign','anchor','Configured mobility peer · UDP 16666 control and UDP 16667 data'),
    link('foreign','anchor','VISITOR-DMZ guest policy anchor selection',healthyIf(anchored)),
    link('anchor','dmz','DMZ guest exit · VLAN '+guestVlan),
    link('foreign','intranet','Campus-Staff forwarding · VLAN 20'),
  ],
  consoles:{
    foreign:{label:'Cisco IOS XE',hint:mobilityCommand,openSession:openForeignConsole},
    anchor:{label:'Cisco IOS XE',readOnly:true,hint:policyCommand,help:Object.keys(anchorCommands).join('\n'),
      execute(command,mode,api) {
        if (['user','privileged'].includes(mode) && Object.hasOwn(anchorCommands,command)) return api.inspect(anchorCommands[command]);
        return '% Command unavailable in this read-only anchor console. Type ? for help.';
      }},
  },
  controls:[
    control('enabled','foreign',policyProfile+' administrative state',true,option(true,'Enabled'),option(false,'Disabled')),
    {...control('target','foreign',policyProfile+' mobility anchor',null,
      option(null,'No named anchor'),option(anchorIp,anchorIp+' · DMZ-ANCHOR')),
    blockReason:state=>state.enabled ? 'Disable only VISITOR-DMZ before editing its mobility anchor list.' : ''},
  ],
  diagnostics:[
    diagnostic('foreign-peer','foreign','Verify foreign control and data mobility link status',()=>mobilitySummary(foreignIp,anchorIp,'02f0.2300.000a')),
    diagnostic('anchor-peer','anchor','Verify anchor control and data mobility link status',()=>mobilitySummary(anchorIp,foreignIp,'02f0.2300.000b')),
    diagnostic('foreign-profile','foreign','Inspect visitor mobility policy on the foreign controller',state=>policyDetails(state,false)),
    diagnostic('anchor-profile','anchor','Inspect matching visitor profile and the Export Anchor role',state=>policyDetails(state,true)),
    diagnostic('ap-mapping','foreign','Check the lobby policy tag and guest WLAN mapping',()=>
      'Policy Tag Name : LOBBY-POLICY\n\nWLAN Profile Name    Policy Profile Name\n'+wlanProfile+'              '+policyProfile+'\nSTAFF                CAMPUS-STAFF'),
    diagnostic('ap-service','ap','Verify the AP stays on the campus controller',()=>
      'LOBBY AP · CW9166I · joined in Local mode to '+foreignIp+'. Lobby policy tag is LOBBY-POLICY.'),
    diagnostic('foreign-client','foreign','Read the guest client’s foreign-side role and state',(state,history)=>clientDetails(state,history,false)),
    diagnostic('anchor-client','anchor','Read the guest client’s anchor-side role, address and VLAN',(state,history)=>clientDetails(state,history,true)),
    diagnostic('guest-dhcp','guest','Reconnect the visitor client and request a new lease',state=>{
      if (!state.enabled) return 'The visitor policy is disabled. The test client cannot start a new visitor association.';
      if (!anchored(state)) return 'The client associated and completed WPA2-PSK authentication. DHCP timed out. No anchor is selected, and the local visitor sink VLAN has no DHCP path.';
      return 'The client joined '+guestSsid+' and received a new lease for '+guestIp+'/24 from the DMZ guest scope. The gateway is 172.31.240.1.';
    }),
    diagnostic('dmz-lease','dmz','Correlate the visitor lease with the DMZ DHCP scope',(state,history)=>
      leaseReady(state,history) ? 'DHCPACK · '+clientMac+' · '+guestIp+' · DMZ-GUEST VLAN '+guestVlan : 'No fresh DMZ lease for '+clientMac+'.'),
    diagnostic('guest-egress','guest','Open a fresh HTTPS session through the guest perimeter',(state,history)=>
      leaseReady(state,history) ? 'The outside HTTPS test returned HTTP 200. The perimeter logged the source on DMZ-GUEST VLAN '+guestVlan+' and translated it to 203.0.113.47.' :
        'The visitor has no fresh DMZ lease. Reconnect and obtain an address before testing egress.'),
    diagnostic('guest-isolation','guest','Test the visitor path to the staff-only HTTPS service',(state,history)=>
      leaseReady(state,history) ? 'The DMZ firewall denied a fresh guest HTTPS connection to the staff service. The deny record shows ingress DMZ-GUEST and the staff VLAN as destination.' :
        'The visitor has no fresh DMZ lease. This timeout does not demonstrate staff isolation.'),
    diagnostic('staff-test','staff','Fetch the staff-only HTTPS service on Campus-Staff',()=>
      'The separately authenticated staff client at '+staffIp+' opened a fresh HTTPS session to the staff application and received HTTP 200.'),
  ],
  checks:[
    check('diagnosis','Separate healthy mobility sessions from the missing visitor policy anchor',(_state,history)=>
      observed(history.filter(event=>event.state?.enabled && event.state.target===null),
        'foreign-peer','anchor-peer','foreign-profile','anchor-profile','ap-mapping','foreign-client','guest-dhcp','staff-test'),
    'The AP was broadcasting the matched guest WLAN, mobility control and data were up and WPA2-PSK worked. The foreign policy had no named anchor, so the guest never reached DMZ DHCP.',
    'With the original guest policy enabled, compare both mobility and profile readings. Check the AP policy tag and visitor client, retry DHCP and fetch the staff service.'),
    check('scope','Prove staff traffic remains available during the guest profile change',(_state,history)=>
      history.some(event=>event.diagnosticId==='staff-test' && event.state.enabled===false),
    'A new staff request succeeded while VISITOR-DMZ was disabled for the repair.',
    'While only VISITOR-DMZ is disabled, open a fresh session from the staff test client.'),
    check('handoff','Confirm the fresh visitor is exported and receives a DMZ lease',(state,history)=>{
      const current = currentHistory(history);
      const join = current.findIndex(event=>event.diagnosticId==='guest-dhcp');
      return leaseReady(state,history) && observed(current,'foreign-profile','anchor-profile') &&
        observed(current.slice(join+1),'foreign-client','anchor-client','dmz-lease');
    },'The approved anchor is selected. The client appears as Export Foreign and Export Anchor on the two controllers and receives a new lease in DMZ VLAN 240.',
    'Set the existing DMZ anchor on VISITOR-DMZ and re-enable it. Reconnect the guest, reread both profiles and both controller client records, then confirm the DMZ lease.'),
    check('service','Verify guest egress, staff isolation and the independent staff service',(state,history)=>{
      const current = currentHistory(history);
      const join = current.findIndex(event=>event.diagnosticId==='guest-dhcp');
      return leaseReady(state,history) && observed(current.slice(join+1),'guest-egress','guest-isolation','staff-test');
    },'The visitor exits through the guest DMZ, the firewall still denies access to the staff service, and an independent staff request succeeds.',
    'After getting a fresh DMZ lease, test guest HTTPS, the blocked guest-to-staff request and the staff reference.'),
  ],
  resources:[
    {label:'Cisco foreign/anchor guest flow, roles and DHCP in IOS XE 17.15.5',url:'https://www.cisco.com/c/en/us/support/docs/wireless/catalyst-9800-series-wireless-controllers/226071-understand-traffic-flow-in-foreign.html'},
    {label:'Cisco Catalyst 9800 guest anchor configuration and matching rules',url:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/17-15/config-guide/b_wl_17_15_cg/m_pol_guest_foreign_vewlc.html'},
    {label:'Cisco Catalyst 9800 mobility control and data transport',url:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/17-15/config-guide/b_wl_17_15_cg/m_vewlc_mobility.html'},
    {label:'Cisco Catalyst 9800 best practices for the foreign guest sink VLAN',url:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/technical-reference/c9800-best-practices.html'},
    {label:'Cisco IOS XE 17.15 release notes and CW9800M mobility MAC requirement',url:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/17-15/release-notes/rn-17-15-9800.html'},
    {label:'Cisco wireless software and CW9166I compatibility',url:'https://www.cisco.com/c/en/us/td/docs/wireless/compatibility/matrix/compatibility-matrix.html'},
  ],
});
