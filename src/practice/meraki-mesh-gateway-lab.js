import { check, diagnostic, lab, link, node, option, patchCable } from './define.js';

const wired = state => state.yardFeed==='yard';
const onStaging = state => state.yardFeed==='staging';

function readAfterPatch(history,...ids) {
  const lastPatch = history.findLastIndex(event=>event.controlId==='yardFeed');
  return ids.every(id=>history.slice(lastPatch+1).some(event=>event.diagnosticId===id));
}

export const merakiMeshGatewayLab = lab({
  id:'meraki-mesh-gateway-recovery',area:'Wireless site operations',level:'Associate',kind:'Incident',minutes:10,
  title:'Restore a Meraki AP’s wired gateway role',
  summary:'Trace an unexpected mesh hop, move the injector’s data lead, and verify the yard client and an intentional repeater.',
  ticket:'YARD-MR76 is online in Dashboard after a closet change, but yard inventory scanners now miss their transfer target. The outdoor AP previously used a wired uplink. Trace its current upstream path, restore the approved wired gateway role, and verify the scanner and the separate gate kiosk.',
  constraints:[
    'YARD-MR76 uses DHCP on its wired management network. Its locally powered 802.3at injector keeps the AP running while you move the short lead on the injector’s LAN input. The powered cable to the roof stays connected.',
    'Use the switch port already provisioned for YARD-MR76. Dock remains a wired gateway and Gate remains an intentional wireless repeater in the same Dashboard network. Leave their connections and radio settings in place.',
    'The inventory scanner uses the simulated file transfer over its existing SSID. It must complete a new inventory request and sustain at least 20 Mb/s in that test.',
  ],
  nodes:[
    node('yard','YARD-MR76','Outdoor AP serving yard inventory scanners','meraki-mr'),
    node('injector','YARD INJECTOR','Locally powered PoE+ with a movable LAN input lead'),
    node('switch','CLOSET SWITCH','Approved yard uplink and isolated staging port','ms130'),
    node('dock','DOCK GATEWAY','In-service wired Meraki AP and upstream mesh gateway','meraki-mr'),
    node('gate','GATE REPEATER','Intentional wireless repeater serving the gate kiosk','meraki-mr'),
    node('dashboard','DASHBOARD','AP status, mesh routes, and recent role history','dashboard'),
    node('scanner','YARD SCANNER','Inventory application and throughput test'),
  ],
  links:[
    link('injector','yard','Fixed roof cable · power and data'),
    {...link('injector','switch','Gi1/0/14 · isolated staging',()=> 'degraded'),connected:onStaging},
    {...link('injector','switch','Gi1/0/15 · provisioned Yard uplink'),connected:wired},
    link('dock','switch','Existing wired uplink'),
    {...link('yard','dock','Fallback mesh hop',()=> 'degraded'),connected:state=>!wired(state)},
    link('gate','dock','Intentional one-hop mesh path'),
    link('switch','dashboard','Operations and Internet path'),
    link('scanner','yard','Existing inventory SSID'),
  ],
  controls:[
    patchCable('yardFeed','injector','Injector LAN input lead','staging','copper',
      option('staging','Gi1/0/14 · staging'),option('yard','Gi1/0/15 · Yard AP uplink')),
  ],
  diagnostics:[
    diagnostic('incident-record','dashboard','Open the original Yard role change and mesh route',()=>
      '09:12 · YARD-MR76 changed from Gateway to Repeater after the closet move. Its active route to the wired network was YARD-MR76 → DOCK GATEWAY. Dashboard still received updates through that mesh hop.'),
    diagnostic('port-plan','switch','Compare the patch audit with the approved port plan',()=>
      'The closet audit found the injector’s LAN lead on Gi1/0/14. That port is isolated staging and has no DHCP server. Gi1/0/15 is provisioned for the Yard AP with native AP management VLAN 30 and the existing inventory client VLAN 46 tagged. Dock’s uplink uses a separate port.'),
    diagnostic('wired-path','switch','Check current link, wired DHCP, and gateway reachability',state=>{
      if (!state.yardFeed) return 'The injector’s LAN input is unplugged at the switch. The injector still powers the AP, which can report through the mesh.';
      if (onStaging(state)) return 'Gi1/0/14 reports Ethernet link up. The wired DHCP Discover receives no Offer on the isolated staging segment.';
      return 'Gi1/0/15 reports Ethernet link up. YARD-MR76 obtained its wired management lease on VLAN 30 and reaches the LAN default gateway.';
    }),
    diagnostic('yard-role','dashboard','Refresh the current Yard AP role and upstream path',state=>
      wired(state) ? 'YARD-MR76 is online as Gateway and uses its wired uplink. The Dock hop is no longer its active route. Dock is still online as Gateway.' :
        'YARD-MR76 is online as Repeater. Its active mesh route reaches the wired network through DOCK GATEWAY. A green Dashboard status does not establish a wired path.'),
    diagnostic('yard-transfer','scanner','Run the inventory request and transfer from the yard scanner',state=>
      wired(state) ? 'The scanner associates to YARD-MR76 on the inventory SSID and receives a current inventory response. The local test transfer averages 31 Mb/s through Yard’s wired uplink.' :
        'The scanner associates to YARD-MR76 and receives an inventory response. The transfer averages 8 Mb/s through the fallback mesh hop, below the yard target.'),
    diagnostic('gate-check','gate','Check the intentional mesh route and the gate kiosk',()=>
      'GATE REPEATER remains online with an active one-hop route through DOCK GATEWAY. The separate gate kiosk reaches its check-in service.'),
  ],
  checks:[
    check('fault-evidence','Explain why the powered Yard AP switched to Repeater',(_state,history)=>
      history.some(event=>event.diagnosticId==='incident-record') && history.some(event=>event.diagnosticId==='port-plan'),
      'The recorded fallback hop and the switch port plan identify the unusable wired path through staging.',
      'Read the original AP role change and trace the staging and production ports on the switch.'),
    check('wired-gateway','Verify the Yard wired path and Gateway role',(state,history)=>
      wired(state) && readAfterPatch(history,'wired-path','yard-role'),
      'The Yard AP has a wired management lease, reaches the LAN gateway, and reports Gateway in Dashboard.',
      'Move only the injector’s LAN input lead to the approved uplink. Confirm current wired connectivity and refresh the AP role.'),
    check('yard-service','Verify the inventory service and transfer target',(state,history)=>
      wired(state) && readAfterPatch(history,'yard-transfer'),
      'The scanner completes a new inventory request and exceeds the 20 Mb/s transfer target through the restored uplink.',
      'Run the fresh scanner transfer after restoring the wired path.'),
    check('mesh-scope','Verify the separate intentional repeater and kiosk',(state,history)=>
      wired(state) && readAfterPatch(history,'gate-check'),
      'The Gate AP still reaches Dock over its intended mesh link and the kiosk completes a check-in.',
      'After the cable move, refresh the Gate AP’s path and run its separate service check.'),
  ],
  resources:[
    {label:'Cisco Meraki mesh gateway and repeater behavior',url:'https://documentation.meraki.com/Wireless/Design_and_Configure/Architecture_and_Best_Practices/Wireless_Mesh_Networking'},
    {label:'Cisco Meraki Dashboard mesh route troubleshooting',url:'https://documentation.meraki.com/Wireless/Troubleshooting_and_Support/Troubleshooting/Troubleshooting_Mesh_Communication_between_Access_Points'},
    {label:'Cisco Meraki MR76 Ethernet and PoE+ injector installation',url:'https://documentation.meraki.com/Wireless/Install_and_Get_Started/Installation_Guides/MR76_Installation_Guide'},
  ],
});
