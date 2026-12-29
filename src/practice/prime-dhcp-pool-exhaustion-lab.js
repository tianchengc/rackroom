import { check, control, diagnostic, lab, link, node, option } from './define.js';

const registrar = 'prime-network-registrar-dhcp-scopes';
const guide = 'https://www.cisco.com/c/en/us/td/docs/net_mgmt/prime/network_registrar/11-4/dhcp/guide/DHCP_Guide/';
const scope = 'CAMPUS-CLIENTS';
const approved = '10.42.16.160–10.42.16.191';
const adjacent = 'CAMPUS-TRAINING';
const reloadComplete = state => state.activation==='reloaded';
const pilotLeases = ['pilot-a-lease','pilot-b-lease'];

function observed(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

function reloadIndex(history) {
  return history.findLastIndex(event=>event.controlId==='activation' && event.value==='reloaded');
}

function afterReload(history) {
  const reload = reloadIndex(history);
  return reload < 0 ? [] : history.slice(reload+1);
}

function clientLease(state,history,id) {
  if (!reloadComplete(state)) return 'The clean client transmits DHCPDISCOVER. No DHCPOFFER arrives, and the client has no usable IPv4 lease.';
  const first = afterReload(history).find(event=>pilotLeases.includes(event.diagnosticId));
  const address = first && first.diagnosticId!==id ? '10.42.16.161' : '10.42.16.160';
  return 'DISCOVER → OFFER → REQUEST → ACK. The client installs '+address+'/24, gateway 10.42.16.1, and the existing campus DNS servers.';
}

export const primeDhcpPoolExhaustionLab = lab({
  id:'prime-dhcp-pool-exhaustion',area:'Campus commissioning and maintenance',level:'Professional',kind:'Incident',minutes:12,
  title:'Restore new campus leases in Cisco Prime Network Registrar',
  summary:'Trace DHCP requests to a full scope, stage a safe address expansion, and verify leases and application traffic after the DHCP server loads it.',
  ticket:'New staff devices in the campus client VLAN time out waiting for IPv4 addresses. The service desk confirms that an existing kiosk still works. Find where new requests stop, restore usable capacity in Cisco Prime Network Registrar, and prove the adjacent training VLAN remains healthy.',
  constraints:[
    'Keep the campus client subnet at 10.42.16.0/24. The current gateway, DNS options, relay, and adjacent training scope stay in place.',
    'Check the IP address management record before adding a range. Keep all current bindings and addresses set aside for infrastructure.',
    'The local DHCP console uses staged edit mode. Load the approved scope change with a DHCP server reload in the simulated maintenance window.',
  ],
  nodes:[
    node('pilot','NEW STAFF CLIENTS','Two clean DHCP clients and a fresh portal test'),
    node('kiosk','LIVE KIOSK','Active campus client that must keep its current lease'),
    node('relay','CAMPUS DISTRIBUTION','VLAN gateways and Cisco IOS XE DHCP relay','c9500'),
    node('server','PRIME DHCP','Cisco Prime Network Registrar local DHCP server',registrar),
    node('ipam','ADDRESS REGISTER','Authorized static, dynamic, and reserved allocations'),
    node('training','TRAINING CLIENT','Independent DHCP and application probe on the neighboring VLAN'),
  ],
  links:[
    link('pilot','relay','Campus client VLAN 160 · access Ethernet'),
    link('kiosk','relay','Campus client VLAN 160 · existing binding'),
    link('training','relay','Training VLAN 170 · separate subnet'),
    link('relay','server','DHCPv4 relay to 10.42.2.20'),
    link('ipam','server','Scope and capacity reconciliation'),
  ],
  controls:[
    {...control('range','server','Staged change to '+scope,'unchanged',
      option('unchanged','Keep the original scope'),
      option('approved','Add '+approved),
      option('reserved','Add 10.42.16.160–10.42.16.207'),
      option('overlap','Add 10.42.16.152–10.42.16.191'),
      option('force-live','Force the kiosk lease to become available')),
     blockReason(state,value) {
       if (reloadComplete(state)) return 'The approved range is in service. Reset the exercise to replay the scope change.';
       if (value==='overlap') return 'The proposed range overlaps the existing range at 10.42.16.152–10.42.16.159.';
       if (value==='force-live') return 'The kiosk still uses 10.42.16.70. It has neither released the address nor been disconnected, so the change will not reclaim its lease.';
     }},
    {...control('activation','server','DHCP server activation','running',
      option('running','Keep serving the loaded scope'),
      option('reloaded','Reload DHCP with the approved staged change')),
     blockReason(state,value) {
       if (value==='running') return 'The approved range is already loaded. Reset the exercise to return to the original scope.';
       if (state.range==='reserved') return 'The address register sets aside 10.42.16.192–10.42.16.207. Exclude these addresses before loading a new range.';
       if (state.range!=='approved') return 'Stage a reviewed address range before requesting a server reload.';
     }},
  ],
  diagnostics:[
    diagnostic('relay-trace','relay','Trace a new Discover at the relay and server',state=>
      'The Discover from VLAN 160 reaches 10.42.2.20 with giaddr 10.42.16.1. Prime selects '+scope+' for 10.42.16.0/24. '+
      (reloadComplete(state) ? 'The reply returns through the same relay.' : 'The server receives the request and has no free dynamic address to offer.')),
    diagnostic('live-renewal','kiosk','Renew the known active kiosk lease and open its status page',()=>
      'The kiosk’s unicast DHCPREQUEST for 10.42.16.70 receives DHCPACK for the same address. The kiosk opens its status page. This renewal demonstrates the service responds to an existing binding.'),
    diagnostic('utilization','server','Read current utilization of the loaded campus scope',(state,history)=>{
      const evidence = afterReload(history);
      const leased = 96+pilotLeases.filter(id=>observed(evidence,id)).length;
      const total = reloadComplete(state) ? 128 : 96;
      return scope+' · Leased '+leased+' · Total dynamic '+total+' · Free dynamic '+(total-leased)+'. Existing range 10.42.16.64–10.42.16.159.'+
        (reloadComplete(state) ? ' Loaded addition '+approved+'.' : '');
    }),
    diagnostic('address-plan','ipam','Compare current utilization with the address register',()=>
      '10.42.16.0/24 · .1 gateway · .2–.63 infrastructure · .64–.159 existing dynamic range · .160–.191 approved for expansion · .192–.207 reserved for facilities controllers · .208–.254 held for other campus services. The active kiosk at .70 must keep its lease.'),
    diagnostic('scope-status','server','Compare the saved scope edit with the active server',state=>{
      if (reloadComplete(state)) return scope+' is synchronized. DNS and gateway options are unchanged. The server now serves the original range and '+approved+'.';
      if (state.range==='approved') return scope+' status is Reload Required. The saved addition is '+approved+'. The running DHCP server still serves the original range.';
      if (state.range==='reserved') return scope+' status is Reload Required. The saved range would include facilities addresses that the address register reserves. Revise it before activation.';
      return scope+' is synchronized with the original range. The DHCP editor is in staged mode.';
    }),
    diagnostic('pilot-a-lease','pilot','Get a fresh lease on staff client A',(state,history)=>clientLease(state,history,pilotLeases[0])),
    diagnostic('pilot-b-lease','pilot','Get a fresh lease on staff client B',(state,history)=>clientLease(state,history,pilotLeases[1])),
    diagnostic('pilot-portal','pilot','Open the staff portal from both new client addresses',(state,history)=>
      reloadComplete(state) && observed(afterReload(history),...pilotLeases)
        ? 'Both staff clients open the portal over their independently obtained IPv4 leases. Each gets HTTP 200 using the normal gateway and DNS options.'
        : 'Collect fresh leases on both staff clients before testing the portal.'),
    diagnostic('neighbor','training','Get a new lease and open the training portal on VLAN 170',()=>
      adjacent+' uses 10.42.17.0/24 with its original options. The new training client receives 10.42.17.102/24 and a 10.42.17.1 gateway, then opens its own portal successfully.'),
  ],
  checks:[
    check('diagnosis','Separate pool exhaustion from DHCP relay failure',(_state,history)=>{
      const original = history.filter(event=>event.state?.range==='unchanged' && !reloadComplete(event.state));
      return observed(original,'relay-trace','live-renewal','utilization','pilot-a-lease');
    },
      'The new request reached the right scope with zero free addresses while an existing binding renewed and remained usable.',
      'Inspect the relayed Discover, failed clean client, existing kiosk renewal, and running pool utilization before editing the scope.'),
    check('scope-change','Stage and activate a nonoverlapping approved range',(state,history)=>{
      if (!reloadComplete(state) || state.range!=='approved') return false;
      const before = history.slice(0,reloadIndex(history));
      return observed(before,'address-plan') &&
        before.some(event=>event.diagnosticId==='scope-status' && event.state.range==='approved') &&
        observed(afterReload(history),'scope-status','utilization');
    },
      'The staged range contains 32 approved addresses. After reload, the scope is synchronized with 128 dynamic addresses and the existing range remains in service.',
      'Read the address register, verify the staged change before reload, then reread the synchronized scope and running utilization.'),
    check('fresh-clients','Verify two fresh staff leases and their application path',(state,history)=>{
      if (!reloadComplete(state)) return false;
      const evidence = afterReload(history);
      const probe = evidence.findLastIndex(event=>event.diagnosticId==='pilot-portal');
      return probe>=0 && observed(evidence.slice(0,probe),...pilotLeases);
    },
      'Two new clients obtained distinct leases from the added range and reached the staff portal.',
      'Obtain both fresh leases after activation before running the staff portal test.'),
    check('continuity','Prove the kiosk and adjacent training scope still work',(state,history)=>
      reloadComplete(state) && observed(afterReload(history),'live-renewal','neighbor'),
      'The kiosk kept its address and the training VLAN still issued a fresh lease and served its application.',
      'Renew and test the kiosk again, then make a new request on the independent training VLAN after the reload.'),
  ],
  resources:[
    {label:'Cisco Prime Network Registrar 11.4 IPv4 scope ranges and staged edits',url:guide+'DHCP_Guide_chapter_0100.html'},
    {label:'Cisco Prime Network Registrar scope utilization and free dynamic leases',url:guide+'DHCP_Guide_chapter_011.html'},
    {label:'Cisco Prime Network Registrar DHCPv4 leases and forcing availability',url:guide+'DHCP_Guide_chapter_0111.html'},
    {label:'Cisco Prime Network Registrar scope selection and DHCP relay gateway address',url:guide+'DHCP_Guide_chapter_00.html'},
  ],
});
