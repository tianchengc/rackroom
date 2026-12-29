import { check, control, diagnostic, lab, link, node, option as o, upIf } from './define.js';

const switchReady = state => state.trunk === 'scoped' && state.access === 'dual' && state.management === 'oob';
const replacementConnected = state => state.cutover === 'new';
const newAccessActive = state => replacementConnected(state) && state.trunk === 'scoped' && state.access === 'dual';
const moveMatches = (history,controlId,value,inspectionId,ready) => {
  const changed = history.findLastIndex(event => event.controlId === controlId);
  const change = history[changed];
  if (change?.value !== value) return false;
  const prior = history.slice(0,changed);
  const rollback = prior.findLastIndex(event => event.controlId === controlId);
  const sinceRollback = prior.slice(rollback+1);
  // Start with the most recent preflight after the last rollback. A later configuration change invalidates it.
  const inspection = sinceRollback.findLastIndex(event => event.diagnosticId === inspectionId);
  return inspection >= 0 && ready(sinceRollback[inspection].state) &&
    sinceRollback.slice(inspection+1).every(event => !event.controlId);
};

const switchReplacement = lab({
  id:'campus-switch-replacement',area:'Campus switching',title:'Replace an end-of-support access switch',
  summary:'Record the live Catalyst 2960-S baseline, stage a Catalyst 9300, then move the uplink and the pilot desk.',
  ticket:'Replace a Catalyst 2960-S serving a pilot desk. Preserve voice and data VLANs, the distribution spanning-tree root, and out-of-band management. Capture a ready preflight before moving production cabling.',
  constraints:[
    'Leave the original switch and its configuration available for rollback.',
    'Carry only VLANs 20 and 30 across the uplink with the agreed native VLAN 999.',
    'Keep the distribution switch as the spanning-tree root. Production users must not reach switch management.',
  ],
  level:'Professional',kind:'Change',minutes:14,
  nodes:[
    node('old','ASW-LEGACY','Catalyst 2960-S PoE+ access switch','ws-c2960s-48fps-l'),
    node('new','ASW-REPLACEMENT','Catalyst 9300 PoE+ access switch','c9300-48p'),
    node('dist','DIST-1','Catalyst 9500 distribution switch and VLAN gateways','c9500-48y4c'),node('desk','PILOT-DESK','Phone and workstation'),
    node('ops','OOB-NET','Network operations access'),
  ],
  links:[
    link('old','dist','Original uplink',upIf(state=>state.cutover==='old')),
    link('new','dist','Replacement uplink',state=>!replacementConnected(state)?'down':state.trunk==='scoped'?'up':'degraded'),
    link('desk','old','Original desk cabling',upIf(state=>state.cutover==='old')),
    link('desk','new','Replacement desk cabling',upIf(replacementConnected)),
    link('ops','new','Dedicated management Ethernet',upIf(state=>state.management==='oob')),
  ],
  controls:[
    control('trunk','new','Replacement uplink profile','default',
      o('default','Default switch port'),o('wide','Allow all VLANs; elevated STP priority'),o('scoped','VLANs 20 and 30; native 999; distribution remains root')),
    control('access','new','Pilot desk access profile','data-only',
      o('data-only','Data VLAN 20 only'),o('dual','Data VLAN 20 and voice VLAN 30 with PoE'),o('voice-only','Place all desk traffic into voice VLAN 30')),
    control('management','new','Switch management path','unset',
      o('unset','Unconfigured'),o('in-band','Manage through user VLAN 20'),o('oob','Dedicated management link and approved source subnet')),
    control('cutover','dist','Production patch leads','old',
      o('old','Original switch owns uplink and desk leads'),o('new','Move both production leads to replacement')),
  ],
  diagnostics:[
    diagnostic('baseline','old','Record the original switch baseline',state=>state.cutover==='old'
      ? 'Baseline captured: pilot data VLAN 20, voice VLAN 30, native VLAN 999, DIST-1 is STP root. Original cables remain ready for rollback.'
      : 'The original is offline. Roll back the production leads before collecting a live baseline.'),
    diagnostic('preflight','new','Run replacement preflight with production isolated',state=>
      state.cutover==='old'&&switchReady(state)
        ? 'PASS: desk VLANs and power profile are staged, trunk matches the peer, bridge priority leaves DIST-1 as root, and OOB access responds.'
        : 'NOT READY: check the staging profiles and restore the legacy patch if the replacement was already connected.'),
  ],
  checks:[
    check('prepared','Verify baseline and successful preflight before cutover',(state,history)=>
      history.some(event=>event.diagnosticId==='baseline'&&event.state.cutover==='old')&&
      moveMatches(history,'cutover','new','preflight',before=>before.cutover==='old'&&switchReady(before)),
      'A live baseline and an approved preflight were recorded before moving production leads.',
      'Restore the original leads if needed. Capture the baseline and run a ready preflight immediately before moving the leads.'),
    check('service','Verify pilot phone and workstation',newAccessActive,
      'Phone registers on VLAN 30 with PoE. Workstation on VLAN 20 reaches its application through DIST-1.',
      'Check cabling, the voice/data profile, and the allowed uplink VLANs.'),
    check('scope','Verify root placement and management isolation',state=>state.trunk==='scoped'&&state.management==='oob',
      'DIST-1 remains the STP root. Only the dedicated management network reaches the switch’s management interface.',
      'Use the approved trunk and out-of-band management profiles.'),
  ],
  resources:[
    {label:'Cisco switch support and lifecycle markers',url:'https://www.cisco.com/c/en/us/support/switches/category.html'},
    {label:'Cisco Catalyst 9300 hardware overview',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/hardware/install/b_c9300_hig/Product-overview.html'},
  ],
});

const pilotReady = state => state.tags==='pilot'&&state.rollback==='retained';
const pilotJoined = state => state.assignment!=='old';
const employeeService = state => pilotJoined(state)&&state.tags!=='default';
const guestIsolated = state => pilotJoined(state)&&state.tags==='pilot';
const wirelessMigration = lab({
  id:'wireless-controller-migration',area:'Wireless',title:'Move a pilot AP from AireOS to Catalyst 9800',
  summary:'Migrate one supported AP, preserve campus coverage, and prove both WLAN policies before expanding.',
  ticket:'Migrate one pilot AP to the Catalyst 9800 using the pre-approved compatibility matrix. Keep production APs on AireOS during the trial. Stage the pilot’s policy, site, and RF tags, then verify employee and guest traffic.',
  constraints:[
    'Keep the production AP and its controller unchanged during this pilot.',
    'Employee users authenticate and use VLAN 120. Guest clients use VLAN 130 and have no corporate access.',
    'Retain the documented route back to the original controller. This pilot does not rely on seamless roaming between controllers.',
  ],
  level:'Professional',kind:'Change',minutes:13,
  nodes:[
    node('legacy','WLC-OLD','AireOS 5520 wireless controller','air-ct5520-k9'),
    node('target','WLC-NEW','Catalyst 9800-L wireless controller','c9800-l-c-k9'),
    node('pilot','PILOT-AP','Compatibility-approved access point'),node('prod','PRODUCTION-AP','Existing production access point'),
    node('client','TEST-CLIENT','Employee and guest client probes'),
  ],
  links:[
    link('legacy','pilot','Original CAPWAP path',upIf(state=>state.assignment==='old')),
    link('target','pilot','Pilot CAPWAP path',upIf(pilotJoined)),
    link('legacy','prod','Production AP CAPWAP',upIf(state=>state.assignment!=='both')),
    link('target','prod','Production AP CAPWAP',upIf(state=>state.assignment==='both')),
    link('pilot','client','Pilot WLANs',state=>!pilotJoined(state)?'down':guestIsolated(state)?'up':'degraded'),
  ],
  controls:[
    control('tags','target','Pilot AP tag mapping','default',o('default','Default policy, site and RF tags'),
      o('flat','Pilot site and RF tags, but both WLANs have the employee policy'),
      o('pilot','Pilot site/RF tags and separate employee 120 and guest 130 profiles')),
    control('rollback','legacy','AireOS rollback readiness','missing',
      o('missing','No recorded return plan'),o('retained','Keep original discovery, AP group and configuration')),
    control('assignment','pilot','AP controller assignment','old',
      o('old','Both APs stay on AireOS'),o('pilot','Move the pilot only'),o('both','Move both pilot and production APs')),
  ],
  diagnostics:[
    diagnostic('compatibility','pilot','Read pilot compatibility and original join details',state=>
      state.assignment==='old'
        ? 'Approved AP image and software matrix recorded. Pilot currently joins WLC-OLD using its original discovery path.'
        : 'Collect the original controller and discovery baseline before moving the pilot.'),
    diagnostic('pilot-preflight','target','Validate new tags and return path before the move',state=>
      state.assignment==='old'&&pilotReady(state)
        ? 'PASS: pilot tags apply the correct WLAN policy pairs, and AireOS configuration is retained.'
        : 'NOT READY: preserve the legacy profile, stage separate WLAN policies, and validate before the move.'),
  ],
  checks:[
    check('readiness','Prove compatibility and verified staging before moving the AP',(state,history)=>
      history.some(event=>event.diagnosticId==='compatibility'&&event.state.assignment==='old')&&
      moveMatches(history,'assignment','pilot','pilot-preflight',before=>before.assignment==='old'&&pilotReady(before)),
      'Compatibility and a clean pilot preflight were recorded before moving only the pilot.',
      'Return the AP assignment to AireOS if needed, collect the baseline, and validate pilot readiness immediately before the move.'),
    check('employee','Verify employee authentication and VLAN 120',employeeService,
      'The pilot joins the Catalyst 9800. An authenticated employee receives a VLAN 120 address and reaches the test application.',
      'Join the pilot to the target controller and verify the employee WLAN policy and tags.'),
    check('isolation','Verify guest isolation, legacy coverage and rollback',state=>
      guestIsolated(state)&&state.assignment==='pilot'&&state.rollback==='retained',
      'Guest clients use VLAN 130 with corporate traffic denied. The production AP remains on AireOS and the documented rollback is available.',
      'Provide distinct guest policy, preserve the existing production AP, and retain the original discovery and AP group.'),
  ],
  resources:[
    {label:'Cisco Catalyst 9800 configuration and migration best practices',url:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/technical-reference/c9800-best-practices.html'},
    {label:'Cisco Catalyst 9800 profiles and tags',url:'https://www.cisco.com/c/en/us/support/docs/wireless/catalyst-9800-series-wireless-controllers/213911-understand-catalyst-9800-wireless-contro.html'},
  ],
});

export const migrationLabs = [switchReplacement,wirelessMigration];
