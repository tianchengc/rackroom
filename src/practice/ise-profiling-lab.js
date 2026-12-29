import { check, control, diagnostic, lab, link, node, option } from './define.js';

const learningAcl = 'ONBOARDING-ONLY';
const inventoryAcl = 'INVENTORY-API';
const initialSensor = 'no-export';
const initialRule = 'discovery';
const canProfile = state => state.sensor==='profile-fields';
const scopedRule = state => state.rule==='inventory-and-profile';

function authorization(state,registered) {
  if (canProfile(state) && (state.rule==='profile-only' || (scopedRule(state) && registered))) return inventoryAcl;
  return learningAcl;
}

function latestReauth(history) {
  const sent = history.findLastIndex(event=>event.controlId==='reauth' && event.value==='send');
  const before = history.slice(0,sent);
  if (sent<0) return {sent,acl:learningAcl,scoped:false};
  const sample = {
    sensor:before.findLast(event=>event.controlId==='sensor')?.value ?? initialSensor,
    rule:before.findLast(event=>event.controlId==='rule')?.value ?? initialRule,
  };
  return {sent,acl:authorization(sample,true),scoped:scopedRule(sample)};
}

function observedAfter(history,index,id,predicate=()=>true) {
  return history.slice(index+1).some(event=>event.diagnosticId===id && predicate(event.state));
}

function latestPolicyChange(history) {
  return history.findLastIndex(event=>event.controlId==='sensor' || event.controlId==='rule');
}

function currentScopedSession(state,history) {
  const {sent,acl,scoped} = latestReauth(history);
  return canProfile(state) && scopedRule(state) && scoped && acl===inventoryAcl && sent>latestPolicyChange(history);
}

export const iseProfilingLab = lab({
  id:'ise-mab-profile-coa',area:'Identity and network access',level:'Professional',kind:'Incident',minutes:13,
  title:'Promote one profiled scanner after a scoped ISE reauthentication',
  summary:'Recover endpoint profiling, separate it from inventory approval, and verify that the live switch session adopts a least-privilege dACL.',
  ticket:'A registered headless inventory scanner on Gi1/0/18 completed MAC Authentication Bypass (MAB), but cannot post a scan to the inventory API. ISE shows the onboarding-only authorization. Restore profiling, constrain access to registered inventory devices, then use a session-specific Change of Authorization (CoA) from ISE. Prove that the live session takes the new policy without moving VLANs.',
  constraints:[
    'The scanner cannot run an 802.1X supplicant. Its MAC is already in the local APPROVED-SCANNERS endpoint identity group; its endpoint profile remains dynamic. An unregistered spare on Gi1/0/19 has the same device profile when profiling works.',
    'The restricted onboarding result allows DHCP and approved DNS while the switch sends profiling attributes to ISE in RADIUS accounting. Both authorization results keep the scanner in VLAN 60. The approved downloadable ACL (dACL) adds only the inventory API on TCP 443.',
    'Automatic profiling CoA is off in this pilot. Review the profile and authorization rule, then use the active scanner session’s Reauthenticate action in ISE Live Sessions. Keep the separate 802.1X workstation policy in place.',
  ],
  nodes:[
    node('scanner','INVENTORY SCANNER','Registered headless MAB endpoint on Gi1/0/18'),
    node('spare','UNREGISTERED SPARE','Same device profile on Gi1/0/19; no inventory approval'),
    node('workstation','STAFF WORKSTATION','Existing managed 802.1X endpoint'),
    node('switch','CATALYST 9300','Device Sensor, RADIUS accounting, and live session policy enforcement','c9300'),
    node('ise','ISE POLICY SERVICE','Endpoint profiling, MAB authorization, and targeted CoA','ise'),
    node('api','INVENTORY API','Approved TLS application at 192.0.2.30 TCP 443'),
  ],
  links:[
    link('scanner','switch','Gi1/0/18 · MAB session'),
    link('spare','switch','Gi1/0/19 · separate MAB session'),
    link('workstation','switch','Existing 802.1X session'),
    link('switch','ise','RADIUS authentication, accounting, and CoA'),
    link('switch','api','Scanner path to the inventory service',(_state,history)=>latestReauth(history).acl===inventoryAcl ? 'up' : 'degraded'),
  ],
  controls:[
    control('sensor','switch','Device Sensor accounting profile',initialSensor,
      option('no-export','Collect local attributes only'),
      option('partial','Export LLDP only · scanner profile lacks DHCP class'),
      option('profile-fields','Export approved DHCP and LLDP attributes in RADIUS accounting')),
    control('rule','ise','Priority MAB authorization rule',initialRule,
      option('discovery','Retain only the restricted onboarding result'),
      option('profile-only','Authorize every endpoint that matches the inventory scanner profile'),
      option('inventory-and-profile','Require scanner profile and APPROVED-SCANNERS membership')),
    control('reauth','ise','Scanner Live Sessions action','ready',
      option('ready','Prepare a targeted request'),
      option('send','Send Session Reauthentication for Gi1/0/18')),
  ],
  diagnostics:[
    diagnostic('session','switch','Read the scanner’s live access session',(_state,history)=>{
      const {acl} = latestReauth(history);
      return `Gi1/0/18 · Authorized via MAB · VLAN 60 · dACL ${acl}. ${acl===learningAcl ? 'Only onboarding traffic is permitted.' : 'The dACL allows the Inventory API in addition to onboarding services.'}`;
    }),
    diagnostic('profile','ise','Inspect the scanner’s received attributes and profile',state=>{
      if (state.sensor==='no-export') return 'The endpoint group is APPROVED-SCANNERS. Profile is Unknown. RADIUS accounting has no exported DHCP or LLDP attributes.';
      if (state.sensor==='partial') return 'LLDP attributes arrived. The DHCP class identifier is missing, so the Inventory-Scanner profile still does not match.';
      return 'RADIUS accounting delivered DHCP class and LLDP attributes. The dynamic profile is Inventory-Scanner. Static endpoint group is APPROVED-SCANNERS.';
    }),
    diagnostic('coa','ise','Review the scanner’s CoA and authorization result',(_state,history)=>{
      const {sent,acl} = latestReauth(history);
      return sent<0 ? 'No reauthentication request was sent for the active scanner session. Current switch access remains as initially authorized.'
        : `Gi1/0/18 · Reauthenticate CoA acknowledged. MAB reran and returned ${acl} on VLAN 60.`;
    }),
    diagnostic('scan','scanner','Submit a fresh inventory scan',(_state,history)=>latestReauth(history).acl===inventoryAcl
      ? 'The inventory API accepts the scan over TCP 443. The scanner keeps its original VLAN and address.'
      : 'The scan times out against the onboarding-only dACL. The scanner still has an address on VLAN 60.'),
    diagnostic('other-destination','scanner','Try a separate internal HTTPS destination',()=>
      'A new connection to the unrelated HTTPS service on 192.0.2.50 is denied by the scanner’s session dACL.'),
    diagnostic('spare','spare','Request a new MAB authorization from the unregistered spare',state=>authorization(state,false)===inventoryAcl
      ? 'The profile-only rule grants the spare the API dACL, though its endpoint record lacks inventory approval.'
      : 'The spare receives ONBOARDING-ONLY and cannot reach the inventory API.'),
    diagnostic('staff','workstation','Verify the staff workstation still uses 802.1X',()=>
      'The managed workstation still has its 802.1X session and original staff authorization.'),
  ],
  checks:[
    check('profiling','Verify profiling attributes arrive in ISE', (state,history)=>canProfile(state) &&
      observedAfter(history,history.findLastIndex(event=>event.controlId==='sensor'),'profile',canProfile),
    'ISE received the approved fields and classified the registered scanner.',
    'Export DHCP and LLDP through RADIUS accounting and inspect the resulting ISE profile.'),
    check('reauth','Prove the original restricted session and the reauthorized dACL',(state,history)=>{
      if (!currentScopedSession(state,history)) return false;
      const {sent} = latestReauth(history);
      const sawRestricted = history.slice(0,sent).some((event,index)=>event.diagnosticId==='session' && latestReauth(history.slice(0,index)).acl===learningAcl);
      return sawRestricted && observedAfter(history,sent,'coa') && observedAfter(history,sent,'session');
    },'The original MAB session was restricted. The targeted CoA was acknowledged and the switch shows the approved dACL on the same VLAN.',
    'Record the onboarding session before issuing CoA. After choosing the approved rule, send a fresh targeted request and read ISE and switch session results.'),
    check('scope','Verify the API works and the unrelated HTTPS service is denied',(state,history)=>{
      const {sent} = latestReauth(history);
      return currentScopedSession(state,history) && observedAfter(history,sent,'scan') && observedAfter(history,sent,'other-destination');
    },'The scanner posts to the Inventory API and the installed dACL still denies the other destination.',
    'Run both application probes after reauthorizing the scanner.'),
    check('preserve','Verify separate MAB and 802.1X sessions retain their intended policies',(state,history)=>{
      const {sent} = latestReauth(history);
      return currentScopedSession(state,history) && observedAfter(history,sent,'spare') && observedAfter(history,sent,'staff');
    },'The unregistered spare has onboarding-only access and the staff workstation keeps its 802.1X authorization.',
    'Run fresh checks on the unregistered spare and the separate staff workstation after the final change.'),
  ],
  resources:[
    {label:'Cisco ISE profiling, Device Sensor, and Change of Authorization',url:'https://www.cisco.com/c/en/us/td/docs/security/ise/3-4/admin_guide/b_ise_admin_3_4/b_ISE_admin_asset_visibility.html'},
    {label:'Cisco ISE Live Sessions reauthentication actions',url:'https://www.cisco.com/c/en/us/td/docs/security/ise/3-4/admin_guide/b_ise_admin_3_4/b_ISE_admin_maintain_monitor.html'},
    {label:'Cisco Catalyst 9300 session reauthentication for MAB',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-15/configuration_guide/sec/b_1715_sec_9300_cg/change_of_authorization_support.html'},
  ],
});
