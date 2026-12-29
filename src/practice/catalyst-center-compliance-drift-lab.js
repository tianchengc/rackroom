import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const auditGuide = 'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/3-3-x/user-guide/cisco-catalyst-center-user-guide-3-3-x/m-compliance-audit-for-network-devices.html';
const trunkGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/vlan/b_1718_vlan_9300_cg/configuring_vlan_trunks.html';
const apPort = 'GigabitEthernet1/0/24';
const phonePort = 'GigabitEthernet1/0/18';
const approved = '10,110,120';
const missingGuest = '10,110';
const listNames = { [approved]:approved, [missingGuest]:missingGuest, all:'1-4094' };
const liveMode = state => state.running === approved;
const savedList = state => state.startup === 'original' ? approved : state.startup;
const isSaved = state => state.startup !== 'original' && savedList(state) === state.running;
const guestWorks = state => state.running !== missingGuest;
const admitsFacilities = state => state.running === 'all';

function audit(state) {
  return [
    'Device: HALL-ASW-01',
    'Network Profile · CLI template: '+(liveMode(state) ? 'Compliant.' :
      'Non-compliant on Gi1/0/24. AP-HALL requires '+approved+'; running allowed VLANs: '+listNames[state.running]+'.'),
    'Startup vs running configuration: '+(isSaved(state) ? 'Compliant.' :
      'Non-compliant. Compare the AP trunk and the phone description before saving.'),
  ].join('\n');
}

function configuration(list, label) {
  return [
    'interface '+apPort,
    ' description AP-HALL',
    ' switchport mode trunk',
    ' switchport trunk native vlan 10',
    ...(list==='all' ? [] : [' switchport trunk allowed vlan '+listNames[list]]),
    '!',
    'interface '+phonePort,
    ' description '+label,
    ' switchport voice vlan 310',
  ].join('\n');
}

function observed(history,...ids) {
  return ids.every(id => history.some(event => event.diagnosticId===id));
}

function fresh(history) {
  return history.slice(history.findLastIndex(event => event.controlId)+1);
}

const show = {
  'show running-config':'running',
  'show startup-config':'startup',
  'show interfaces trunk':'trunk',
};
const trunkCommand = 'switchport trunk allowed vlan ';
const lists = [
  option(missingGuest,'10 and 110'),
  option(approved,'10, 110, and 120'),
  option('all','All VLANs'),
];

export const catalystCenterComplianceDriftLab = lab({
  id:'catalyst-center-compliance-drift',area:'Brownfield campus operations',level:'Professional',kind:'Incident',minutes:12,
  title:'Resolve one configuration drift report without losing an approved change',
  summary:'Refresh the controller audit, restore the exact VLAN list on the AP trunk, and preserve a separate approved phone-port description when saving.',
  ticket:'Visitors connected to AP-HALL can no longer get online. The last Catalyst Center summary still shows compliant. Compare the switch’s live state with the approved profile and the current change log. Correct the AP trunk, preserve the approved phone description, and verify the saved configuration and independent service paths.',
  constraints:[
    'The AP trunk on Gi1/0/24 is expected to carry exactly VLANs 10, 110, and 120. Keep VLAN 10 native. VLAN 110 serves staff, VLAN 120 serves guests, and the unapproved Facilities VLAN 220 must stay excluded.',
    'A separate approved change renamed the phone port to HALL-VOICE-OPS. The Catalyst Center AP profile does not manage that description. Preserve and save it, keeping the phone’s VLAN and service in place.',
    'Collect the initial audit and compare the current configs before saving or editing. Run a new device audit and new endpoint checks after you save.',
  ],
  nodes:[
    node('center','CATALYST CENTER','Configuration Compliance · current audit and reported result','catalyst-center-configuration-compliance'),
    node('hall','HALL-ASW-01','Catalyst 9300 · live switch and startup configuration','c9300-48p'),
    node('ap','AP-HALL','FlexConnect local switching · separate staff and guest VLANs','cw9172'),
    node('users','HALL CLIENTS','Staff service and a new guest session'),
    node('voice','HALL PHONE','Connected phone with the approved local port label'),
    node('desk','CHANGE RECORD','AP intent and approved phone-port inventory change'),
  ],
  links:[
    link('center','hall','Management inventory and per-device audit'),
    link('hall','ap','Live AP trunk and staff VLAN 110'),
    link('ap','users','Guest VLAN 120',upIf(guestWorks)),
    link('ap','users','Staff VLAN 110'),
    link('hall','voice','Independent local voice VLAN 310'),
    link('desk','center','Approved intent and work authorization'),
  ],
  consoles:{hall:{
    label:'IOS XE',hint:'show interfaces trunk',
    help:Object.keys(show).join('\n'),privilegedHelp:'copy running-config startup-config',
    configurationInterface:['gi1/0/24','g1/0/24','gigabitethernet1/0/24'],
    configHelp:'interface GigabitEthernet1/0/24',
    interfaceHelp:trunkCommand+'add 120\n'+trunkCommand+approved,
    execute(command,mode,api) {
      if (['user','privileged'].includes(mode) && Object.hasOwn(show,command)) return api.inspect(show[command]);
      const state = api.state();
      if (mode==='privileged' && ['copy running-config startup-config','write memory'].includes(command)) {
        return api.apply('startup',state.running).text;
      }
      if (mode==='interface') {
        if (command===trunkCommand+'add 120') return api.apply('running',state.running===missingGuest ? approved : state.running).text;
        const match = /^switchport trunk allowed vlan (.+)$/.exec(command);
        if (match && Object.hasOwn(listNames,match[1])) return api.apply('running',match[1]).text;
        if (command==='no switchport trunk allowed vlan') return api.apply('running','all').text;
      }
      return '% Command outside the simulated AP trunk workflow. Type ? for the available commands.';
    },
  }},
  controls:[
    {...control('running','hall','Running VLAN list on Gi1/0/24',missingGuest,...lists),consoleOnly:true},
    {...control('startup','hall','Saved configuration','original',
      option('original','Original AP list and old phone description'),...lists),consoleOnly:true},
  ],
  diagnostics:[
    diagnostic('records','desk','Compare the intended AP profile and approved phone change',() =>
      'Approved AP-HALL profile: native VLAN 10, staff VLAN 110, guest VLAN 120. The phone inventory ticket separately approves description HALL-VOICE-OPS on Gi1/0/18. Keep voice VLAN 310 and its service.'),
    diagnostic('cached','center','Read the most recent stored compliance report',(_state,history) => {
      const last = history.findLastIndex(event => event.diagnosticId==='audit');
      if (last<0) return 'Last stored check: both categories compliant before the current incident. Run a new device audit to see live evidence.';
      const reading = history[last];
      const changedSince = history.slice(last+1).some(event => event.controlId);
      return audit(reading.state)+(changedSince ? '\nThe switch has changed since this audit. Run a fresh check.' : '');
    }),
    diagnostic('audit','center','Run a compliance check for HALL-ASW-01',audit),
    diagnostic('running','hall','Read relevant live interface configuration',state =>
      configuration(state.running,'HALL-VOICE-OPS')),
    diagnostic('startup','hall','Read the saved AP and voice port configuration',state =>
      configuration(savedList(state),state.startup==='original' ? 'HALL-VOICE-STAGING' : 'HALL-VOICE-OPS')),
    diagnostic('trunk','hall','Read operational trunk and allowed VLANs',state =>
      'Port      Mode  Encapsulation  Status    Native VLAN\nGi1/0/24  on    802.1q         trunking  10\n'+
      'Port      VLANs allowed on trunk\nGi1/0/24  '+listNames[state.running]),
    diagnostic('guest','users','Join guest Wi-Fi and request a fresh lease and web session',state => guestWorks(state)
      ? 'The guest gets a VLAN 120 lease and opens a new HTTPS connection through the portal.'
      : 'Wireless association succeeds. The client’s VLAN 120 DHCP discovery gets no offer through the AP uplink.'),
    diagnostic('staff','users','Run a new staff application request',() =>
      'The staff application responds over the AP’s existing VLAN 110 path.'),
    diagnostic('excluded','ap','Check the out-of-scope Facilities tag at the AP uplink',state => admitsFacilities(state)
      ? 'The switch would admit a tagged VLAN 220 frame on this trunk. VLAN 220 is outside the approved profile.'
      : 'The configured allow-list excludes VLAN 220 on this trunk.'),
    diagnostic('phone','voice','Place a new call from the hall phone',() =>
      'The handset remains registered and the new call connects on VLAN 310. The running port description is HALL-VOICE-OPS.'),
  ],
  checks:[
    check('compare','Identify both configuration differences and classify the approved change',(_state,history) =>
      observed(history,'records') &&
      observed(history.filter(event => event.state?.running === missingGuest && event.state.startup==='original'),
        'audit','running','startup','guest','staff'),
      'The fresh audit and both configurations identify the missing guest VLAN and the separate approved phone description.',
      'Read the change record, run a fresh audit, compare running and startup, and test both client paths before editing.'),
    check('save','Restore the exact AP profile and save the approved phone label',(state,history) =>
      liveMode(state) && isSaved(state) && observed(fresh(history),'trunk','startup','audit'),
      'The exact VLAN list is running and saved. Startup includes the approved phone label and the fresh audit reports both categories compliant.',
      'Set the exact allowed VLANs, save the running config, and collect fresh trunk, startup, and controller audit results.'),
    check('services','Prove guest recovery, staff and phone service, and VLAN exclusion',(state,history) =>
      liveMode(state) && isSaved(state) && observed(fresh(history),'guest','staff','excluded','phone'),
      'Guest and staff have fresh service, the phone’s call succeeds, and Facilities stays excluded from the AP trunk.',
      'With the exact allow-list saved, retest guest, staff, voice, and Facilities exclusion after the final change.'),
  ],
  resources:[
    {label:'Cisco Catalyst Center Configuration Compliance and manual audits',url:auditGuide},
    {label:'Cisco Catalyst 9300 VLAN trunks and allowed list verification',url:trunkGuide},
  ],
});
