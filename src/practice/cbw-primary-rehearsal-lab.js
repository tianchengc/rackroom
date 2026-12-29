import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const managementIp = '192.0.2.21';
const guide = 'https://www.cisco.com/c/en/us/td/docs/wireless/access_point/csbap/CBW_WiFi_6/Admin_Guide/b_cisco_business_wifi_6_admin_guide/m_8_appendix_a_supporting_topics.html';
const frontOnline = state => state.frontAvailability==='online';

function primaryAt(history) {
  let primary = 'FRONT';
  let nextPreferred = 'automatic';
  for (const event of history) {
    if (event.controlId==='preferred') nextPreferred = event.value;
    if (event.controlId==='frontAvailability' && event.value==='isolated' && primary==='FRONT') {
      primary = nextPreferred==='stockroom' ? 'STOCKROOM' : 'OFFICE';
    }
  }
  return primary;
}

function rehearsed(history,...ids) {
  const outage = history.findLastIndex(event=>event.controlId==='frontAvailability' && event.value==='isolated');
  if (outage<0 || primaryAt(history.slice(0,outage))!=='FRONT' || primaryAt(history.slice(0,outage+1))!=='STOCKROOM') return false;
  const returned = history.findIndex((event,index)=>index>outage && event.controlId==='frontAvailability' && event.value==='online');
  const evidence = history.slice(outage+1,returned<0 ? undefined : returned);
  return ids.every(id=>evidence.some(event=>event.diagnosticId===id));
}

export const cbwPrimaryRehearsalLab = lab({
  id:'cbw-primary-ap-rehearsal',area:'Wireless site operations',level:'Professional',kind:'Change',minutes:12,
  title:'Rehearse Cisco Business Wireless Primary AP failover',
  summary:'Choose the next preferred wired AP, verify the management address during a simulated outage, and test application access from a mesh client after the handoff.',
  ticket:'The shop must take its FRONT Cisco Business Wireless Primary AP out of service during a short maintenance window. STOCKROOM is the approved new Primary because it is on the monitored wiring closet. Prepare the role handoff, run the isolation rehearsal, and confirm what happens to the management address and the client served by the BACKROOM mesh extender.',
  constraints:[
    'FRONT, OFFICE, and STOCKROOM are wired Cisco Business Wireless 150AX APs in the same network. The already authorized BACKROOM 151AXM is a subordinate mesh extender. Under the training fixture’s default election, OFFICE would take over.',
    'Use the Preferred Primary setting before the outage. Changing the preference alone does not transfer the current role. Disconnect only FRONT in this simulated maintenance exercise.',
    'Allow the simulated election and mesh reconvergence interval before taking fresh readings. Then restore FRONT and confirm which AP is managing the network.',
  ],
  nodes:[
    node('front','FRONT','Current wired Cisco Business Wireless Primary AP','business-ap100'),
    node('stockroom','STOCKROOM','Approved wired Primary-capable backup','business-ap100'),
    node('office','OFFICE','Alternative Primary-capable AP under automatic election','business-ap100'),
    node('backroom','BACKROOM','Authorized Cisco Business mesh extender','business-mesh'),
    node('switch','SMALL-SITE SWITCH','Site wired segment and AP uplinks','c1300'),
    node('client','BACKROOM TABLET','Runs a fresh association and stock lookup'),
    node('reference','WIRED REGISTER','Independent wired checkout probe'),
  ],
  links:[
    link('front','switch','FRONT wired connection',upIf(frontOnline)),
    link('stockroom','switch','STOCKROOM wired connection'),
    link('office','switch','OFFICE wired connection'),
    link('backroom','stockroom','Existing mesh uplink'),
    link('client','backroom','Wireless client association'),
    link('reference','switch','Independent wired checkout'),
  ],
  controls:[
    control('preferred','front','Preferred Primary AP for the next election','automatic',
      option('automatic','Automatic election'),option('stockroom','STOCKROOM · approved wired AP')),
    control('frontAvailability','switch','FRONT availability during the rehearsal','online',
      option('online','FRONT online'),option('isolated','Take FRONT offline for the simulated window')),
  ],
  diagnostics:[
    diagnostic('ap-inventory','front','Read the initial Primary and wired candidates',(state,history)=>
      'Management '+managementIp+' is on '+primaryAt(history)+'. STOCKROOM and OFFICE are joined by Ethernet and Primary-capable. BACKROOM is a subordinate 151AXM extender. Next preferred Primary: '+(state.preferred==='stockroom' ? 'STOCKROOM.' : 'automatic.')),
    diagnostic('management-owner','stockroom','Open the management address and check the Primary AP',(state,history)=>
      'The local management UI at '+managementIp+' reports '+primaryAt(history)+' as Primary. FRONT is '+(frontOnline(state) ? 'online.' : 'offline for the exercise.')),
    diagnostic('mesh-association','backroom','Check the extender and a new client association',(_state,history)=>
      'BACKROOM is back in the topology through its STOCKROOM mesh parent. A new tablet session associates and receives a lease. The network is managed by '+primaryAt(history)+'.'),
    diagnostic('stock-lookup','client','Run a fresh stock lookup from the mesh client',()=>
      'The tablet associated through BACKROOM and the stock lookup returned a complete result. This tests the wireless client and application path separately from management.'),
    diagnostic('wired-checkout','reference','Check the wired register independently',state=>
      'The wired register still completes its checkout test while FRONT is '+(frontOnline(state) ? 'online.' : 'isolated.')),
  ],
  checks:[
    check('backup-plan','Verify the approved candidate was eligible before isolation',(state,history)=>{
      const outage = history.findLastIndex(event=>event.controlId==='frontAvailability' && event.value==='isolated');
      const before = outage<0 ? history : history.slice(0,outage);
      return state.preferred==='stockroom' && before.some(event=>event.diagnosticId==='ap-inventory' &&
        event.state.preferred==='stockroom' && event.state.frontAvailability==='online');
    },
      'The joined wired STOCKROOM AP was recorded as the preferred candidate before the change.',
      'Set STOCKROOM as preferred and read the inventory while FRONT is still online.'),
    check('election','Verify the management role transferred during isolation',(_state,history)=>
      rehearsed(history,'management-owner'),
      'STOCKROOM held the existing management address while FRONT was offline.',
      'Start the simulated outage after preparing the backup and verify the owner of the management address during the window.'),
    check('mesh-service','Verify a client and the wired comparison while FRONT is offline',(_state,history)=>
      rehearsed(history,'mesh-association','stock-lookup','wired-checkout'),
      'A fresh mesh client session reached the stock application and the independent wired register continued working.',
      'During the outage check the mesh topology, run a new stock lookup, and exercise the wired comparison.'),
    check('return','Confirm the management role after restoring FRONT',(state,history)=>{
      const lastChange = history.findLastIndex(event=>event.controlId);
      return frontOnline(state) && rehearsed(history,'management-owner') && primaryAt(history)==='STOCKROOM' &&
        history.slice(lastChange+1).some(event=>event.diagnosticId==='management-owner');
    },
      'FRONT rejoined and STOCKROOM remained Primary at the management address.',
      'Restore FRONT after the validated outage and read the management owner again.'),
  ],
  resources:[
    {label:'Cisco Business Wireless 15x Primary AP failover and election',url:guide},
    {label:'Cisco Business Wireless 15x AP roles and mesh FAQ',url:'https://www.cisco.com/c/en/us/support/docs/smb/wireless/CBW-AX/kmgmt3423-frequently-asked-questions-cbw15x.html'},
    {label:'Cisco Business Wireless AP settings and Preferred Primary',url:'https://www.cisco.com/c/en/us/td/docs/wireless/access_point/csbap/CBW_WiFi_6/Admin_Guide/b_cisco_business_wifi_6_admin_guide/m_4_wireless_settings.html'},
  ],
});
