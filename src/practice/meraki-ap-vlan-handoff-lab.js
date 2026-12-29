import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const vlanGuide = 'https://documentation.meraki.com/Wireless/Design_and_Configure/Configuration_Guides/Client_Addressing_and_Bridging/VLAN_Tagging';
const managementGuide = 'https://documentation.meraki.com/Wireless/Operate_and_Maintain/User_Guides/Monitoring_and_Reporting/Understanding_and_Configuring_Management_VLANs_on_Cisco_Meraki_Access_Points';
const allowedVlans = {
  original:'10,30',
  scoped:'10,30,42',
  all:'all',
};

const scannerVlan = state => state.radiusOverride==='enabled' ? 42 : 30;
const carryingScannerVlan = state => scannerVlan(state)===30 || state.apTrunk!=='original';
const scannerReady = state => scannerVlan(state)===42 && carryingScannerVlan(state);

function observedInOrder(history,...ids) {
  let position = history.findLastIndex(event=>event.controlId);
  return ids.every(id=>{
    position = history.findIndex((event,index)=>index>position && event.diagnosticId===id);
    return position!==-1;
  });
}

export const merakiApVlanHandoffLab = lab({
  id:'meraki-ap-vlan-handoff',area:'Wireless site operations',level:'Associate',kind:'Incident',minutes:10,
  title:'Restore a Meraki scanner VLAN across an AP trunk',
  summary:'Trace a successful Wi-Fi authentication through an 802.1Q bridge handoff. Restore DHCP and scanner traffic without widening the AP switchport.',
  ticket:'A managed scanner joins OPS-WLAN at the warehouse but never gets an IP address. A staff laptop on the same SSID still works, and the MR36 is online in Dashboard. Trace the scanner’s assignment through the MR’s wired uplink, restore its connection to the scanning service, and verify the existing paths.',
  constraints:[
    'The MR36 sends management traffic untagged on its Ethernet connection. MS130 port 12 is a trunk with native VLAN 10. Management already works on that VLAN and must continue working.',
    'OPS-WLAN uses Bridge mode and WPA2-Enterprise. Staff use the default tagged VLAN 30. An approved scanner identity receives VLAN 42 as a RADIUS override. DHCP and the scanning API are ready on VLAN 42.',
    'Extend only the AP-facing trunk inside this ticket’s scope. VLAN 60 is active elsewhere on the switch but excluded from port 12. The wired uplink, native VLAN, and DHCP pools are outside the change.',
  ],
  nodes:[
    node('scanner','WAREHOUSE SCANNER','Managed client authorized for the scanner VLAN'),
    node('staff','STAFF LAPTOP','Reference session on OPS-WLAN’s default client VLAN'),
    node('ap','WAREHOUSE-MR36','Cloud-managed access point bridging OPS-WLAN to the wired network','meraki-mr'),
    node('dashboard','MERAKI DASHBOARD','Reference view of AP management reachability','dashboard'),
    node('aaa','RADIUS / ISE','WPA2-Enterprise authentication and scanner VLAN assignment','ise'),
    node('switch','WAREHOUSE-MS130','Access switch port 12 and scoped AP-facing trunk','ms130-24p'),
    node('gateway','WAREHOUSE GATEWAY','DHCP scopes and policy for the staff and scanner VLANs','mx95'),
    node('service','CIRCUIT CHECKS','Internal scanning API and reference staff portal'),
  ],
  links:[
    link('scanner','ap','OPS-WLAN · scanner authenticated'),
    link('staff','ap','OPS-WLAN · staff default VLAN 30'),
    link('ap','dashboard','AP management · untagged to native VLAN 10'),
    link('ap','aaa','RADIUS authorization and VLAN attribute'),
    link('ap','switch','AP bridge handoff · tagged scanner path',healthyIf(carryingScannerVlan)),
    link('switch','gateway','Existing routed VLANs and DHCP'),
    link('gateway','service','Authorized application test paths',healthyIf(scannerReady)),
  ],
  controls:[
    control('apTrunk','switch','Port 12 allowed VLANs','original',
      option('original','10,30 · original port profile'),
      option('scoped','10,30,42 · allow the scanner VLAN'),
      option('all','All VLANs')),
    control('radiusOverride','ap','OPS-WLAN RADIUS VLAN override','enabled',
      option('enabled','Allow RADIUS response to override the VLAN tag'),
      option('disabled','Use the default SSID VLAN for every client')),
  ],
  diagnostics:[
    diagnostic('management','dashboard','Refresh MR36 management status and addressing',()=>
      'WAREHOUSE-MR36 has a current Dashboard check-in. Management IP 10.10.0.16 belongs to native VLAN 10. The management VLAN field at the AP is blank, so those management frames are untagged on the AP link.'),
    diagnostic('radius-policy','aaa','Read authorization results for scanner and staff',()=>
      'The scanner authenticates successfully. Its RADIUS Access-Accept has Tunnel-Type VLAN, Tunnel-Medium-Type IEEE-802, and Tunnel-Private-Group-ID 42. The staff Access-Accept has no VLAN override.'),
    diagnostic('scanner-connect','scanner','Reconnect the scanner and inspect its current session',state=>
      'The scanner completes WPA2-Enterprise authentication and associates to WAREHOUSE-MR36. Bridge frames use tagged VLAN '+scannerVlan(state)+
      (state.radiusOverride==='enabled' ? ' from the approved RADIUS override.' : ' from the WLAN default because the override is disabled.')),
    diagnostic('trunk-capture','switch','Compare an AP-side DHCP frame with the trunk allow list',state=>{
      const tag = scannerVlan(state);
      const result = carryingScannerVlan(state) ? 'The trunk permits that tag and sends the request toward the DHCP network.'
        : 'The AP transmitted the tagged request. Port 12 excludes this VLAN, so the request never reaches its DHCP network.';
      return 'Fresh scanner DHCP Discover at the AP uplink: 802.1Q tag '+tag+'. Port 12: native VLAN 10, allowed VLANs '+allowedVlans[state.apTrunk]+'. '+result;
    }),
    diagnostic('scanner-lease','scanner','Request a new DHCP lease on the scanner', (state,history)=>{
      if (!observedInOrder(history,'scanner-connect')) return 'Reconnect the scanner first so its VLAN assignment is current.';
      if (!carryingScannerVlan(state)) return 'DHCP Discover on tagged VLAN 42. No offer returned.';
      if (scannerVlan(state)===30) return 'DHCP ACK on default VLAN 30. Address 10.30.0.73/24. The scanner does not have its approved VLAN 42 address.';
      return 'DHCP ACK received on VLAN 42. Address 10.42.0.73/24, default gateway 10.42.0.1.';
    }),
    diagnostic('scanner-app','scanner','Submit a fresh inventory lookup from the scanner',(state,history)=>{
      if (!observedInOrder(history,'scanner-connect','scanner-lease')) return 'Reconnect, request a lease, and then test the scanning service.';
      if (!carryingScannerVlan(state)) return 'The scanner has no usable lease for this lookup.';
      if (!scannerReady(state)) return 'The scanner is on the default staff network. The gateway denies access to the scanning API from this VLAN.';
      return 'The scanning API returns HTTP 200 and the requested inventory record through the VLAN 42 gateway.';
    }),
    diagnostic('staff-probe','staff','Test the reference staff session on OPS-WLAN',()=>
      'Staff authenticates on the same AP and uses the default tagged VLAN 30. A fresh DHCP lease and HTTPS request to the staff portal both succeed.'),
    diagnostic('trunk-scope','switch','Verify the AP-facing trunk excludes the reserved VLAN',state=>
      'Port 12 still uses native VLAN 10. The switch '+(state.apTrunk==='all' ?
        'now permits reserved VLAN 60 on the AP-facing trunk. Keep it pruned.' :
        'does not carry reserved VLAN 60 to the AP. Its allowed list is '+allowedVlans[state.apTrunk]+'.')),
  ],
  checks:[
    check('failure-domain','Record the original VLAN handoff failure after authentication',(_state,history)=>
      history.some(event=>event.diagnosticId==='trunk-capture' && event.state.apTrunk==='original' && event.state.radiusOverride==='enabled'),
      'The original AP-side capture showed the correct tagged DHCP Discover before the switch dropped it.',
      'Capture a fresh scanner Discover while the original port profile and active RADIUS override reproduce the failure.'),
    check('scanner-service','Verify the correct scanner lease and inventory request',(state,history)=>
      scannerReady(state) && observedInOrder(history,'scanner-connect','scanner-lease','scanner-app'),
      'The scanner received its VLAN 42 lease and the inventory API returned the requested record.',
      'Keep the override enabled, allow VLAN 42, then reconnect the scanner, request a lease, and run the application test.'),
    check('existing-paths','Verify Dashboard management and the staff service',(_state,history)=>
      observedInOrder(history,'management') && observedInOrder(history,'staff-probe'),
      'The AP continues checking in through native VLAN 10, and the staff portal works through tagged VLAN 30.',
      'Read Dashboard and run the staff control test again after the last change.'),
    check('trunk-scope','Verify the AP trunk carries only the approved VLANs',(state,history)=>
      state.apTrunk==='scoped' && observedInOrder(history,'trunk-scope'),
      'The trunk carries VLANs 10, 30 and 42. Reserved VLAN 60 stays off the link.',
      'Use the exact approved allow list instead of enabling all VLANs, and read the port’s scope again.'),
  ],
  resources:[
    {label:'Cisco Meraki bridge-mode tagging and dynamic VLAN assignment',url:vlanGuide},
    {label:'Cisco Meraki access point management VLANs',url:managementGuide},
    {label:'Cisco Meraki 802.1Q native and tagged VLAN behavior',url:'https://documentation.meraki.com/Platform_Management/Dashboard_Administration/Design_and_Configure/Configuration_Guides/Routing_and_Firewall/Fundamentals_of_802.1Q_VLAN_Tagging'},
  ],
});
