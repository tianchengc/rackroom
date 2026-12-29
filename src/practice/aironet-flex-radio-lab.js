import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const apName = 'pack-ap';
const fraGuide = 'https://www.cisco.com/c/en/us/td/docs/wireless/controller/8-10/config-guide/b_cg810/radio_resource_management.html';
const initial = state=>state.slot0==='enabled' && state.band==='5ghz' && state.role==='client-serving';
const servesScanner = state=>state.slot0==='enabled' && state.band==='2.4ghz' && state.role==='client-serving';
const controls = 'config 802.11-abgn ';
const observations = {
  'show ap config general pack-ap':'ap-join',
  'show advanced 802.11-abgn summary':'radio',
};

function openFraConsole(hostname,api) {
  let savePending = false;
  return {
    prompt:()=> '('+hostname+') >',
    interpret(command) {
      if (savePending) {
        if (!['y','yes','n','no'].includes(command)) return 'Enter y to save or n to cancel.';
        savePending = false;
        if (command==='n' || command==='no') return 'Save cancelled.';
        api.apply('saved',servesScanner(api.state()) ? 'approved' : 'other');
        return 'Configuration Saved!';
      }
      if (command==='?' || command==='help') return [...Object.keys(observations),
        controls+'disable '+apName,controls+'band '+apName+' {2.4GHz | 5GHz}',
        controls+'role '+apName+' {client-serving | monitor}',controls+'enable '+apName,'save config'].join('\n');
      if (Object.hasOwn(observations,command)) return api.inspect(observations[command]);
      if (command==='save config') {
        savePending = true;
        return 'Are you sure you want to save? (y/n)';
      }
      if (command===controls+'disable '+apName || command===controls+'enable '+apName) {
        api.apply('slot0',command.includes(' disable ') ? 'disabled' : 'enabled');
        return '';
      }
      const setting = /^config 802\.11-abgn (band|role) pack-ap (2\.4ghz|5ghz|client-serving|monitor)$/.exec(command);
      if (setting) {
        const [,name,value] = setting;
        const isBand = value.endsWith('ghz');
        if ((name==='band')!==isBand) return 'Use the band command with a frequency or the role command with a serving role.';
        if (api.state().slot0==='enabled') return 'Disable the target AP’s flexible radio before changing its band or role.';
        if (isBand && api.state().role!=='client-serving') return 'Set the flexible radio to client-serving before selecting a band.';
        api.apply(name,value);
        return '';
      }
      return 'Command outside the approved AP slot or feature. Type ? for help.';
    },
  };
}

function fresh(history,...ids) {
  const sinceChange = history.slice(history.findLastIndex(event=>event.controlId)+1);
  return ids.every(id=>sinceChange.some(event=>event.diagnosticId===id));
}

export const aironetFlexRadioLab = lab({
  id:'aironet-flex-radio-recovery',area:'Installed Aironet operations',level:'Professional',kind:'Incident',minutes:12,
  title:'Restore 2.4 GHz coverage without disabling the dedicated 5 GHz radio',
  summary:'Check which band the Aironet flexible radio actually serves after a dual-5 GHz pilot.',
  ticket:'The packing-area 2.4 GHz scanner can no longer see its approved PACKING WLAN after an RF pilot. The AP is still joined, and a laptop connected to that AP’s dedicated 5 GHz radio still works. Identify and correct the scoped radio change.',
  constraints:[
    'The target is PACK-AP, an indoor Aironet 3802I on an AireOS 8.10 controller. Slot 0 is its selectable radio. Slot 1 is the dedicated 5 GHz radio and must keep serving clients.',
    'PACKING is enabled on both bands. The staging survey and forced-BSSID check exclude overlapping APs at the scanner location. Keep the WLAN and RF profiles, neighboring AP, and wired connection as found.',
    'Use the controller’s documented per-AP flexible-radio commands. Restore manual client service on 2.4 GHz, re-enable the radio, save the controller change, and collect fresh connectivity checks.',
  ],
  nodes:[
    node('wlc','CAMPUS WLC','AireOS 8.10 · per-AP flexible-radio console','air-ct3504-k9'),
    node('packing','PACK-AP','Aironet 3802I access point · flexible slot 0 and dedicated slot 1','air-ap3802i'),
    node('scanner','PACKING SCANNER','2.4 GHz-only packing station at the affected AP'),
    node('laptop','PACKING LAPTOP','Contemporary client associated on dedicated 5 GHz slot 1'),
    node('neighbor','SORT-AP','Aironet 2802I reference AP outside the change','air-ap2802i'),
    node('reference','SORT CLIENT','Independent wireless application check'),
    node('app','PACKING APPLICATION','Application target used for each test connection'),
  ],
  links:[
    link('wlc','packing','Registered AP and working controller path'),
    link('packing','scanner','Flexible slot 0 · approved 2.4 GHz service',upIf(servesScanner)),
    link('packing','laptop','Dedicated slot 1 · 5 GHz service'),
    link('neighbor','reference','Separate AP and test client'),
    link('packing','app','Existing site application path'),
    link('neighbor','app','Existing reference application path'),
  ],
  consoles:{wlc:{label:'AireOS',hint:'show advanced 802.11-abgn summary',openSession:openFraConsole}},
  controls:[
    {...control('slot0','wlc','PACK-AP slot 0 administrative state','enabled',
      option('enabled','Enabled'),option('disabled','Disabled')),consoleOnly:true},
    {...control('band','wlc','PACK-AP flexible radio band','5ghz',option('5ghz','5 GHz'),option('2.4ghz','2.4 GHz')),consoleOnly:true},
    {...control('role','wlc','PACK-AP flexible radio role','client-serving',
      option('client-serving','Client serving'),option('monitor','Monitor')),consoleOnly:true},
    {...control('saved','wlc','Saved controller profile','other',
      option('other','Previous or incomplete profile'),option('approved','Approved serving profile')),consoleOnly:true},
  ],
  diagnostics:[
    diagnostic('ap-join','wlc','Verify the target AP remains registered',()=>
      'PACK-AP is registered. CAPWAP and the access-switch link are up. PACKING is enabled on both configured bands.'),
    diagnostic('radio','wlc','Read the target and reference flexible-radio assignments',state=>
      'AP       Slot          Admin      Role            Band\n'+
      'PACK-AP  0 (flexible)  '+state.slot0.padEnd(11)+state.role.padEnd(16)+(state.band==='2.4ghz' ? '2.4 GHz' : '5 GHz')+'\n'+
      'PACK-AP  1 (dedicated) enabled    client-serving  5 GHz\n'+
      'SORT-AP  0 (flexible)  enabled    client-serving  2.4 GHz'),
    diagnostic('scanner-probe','scanner','Start a fresh scan, association, and packing transaction',state=>
      servesScanner(state)
        ? 'The scanner sees PACKING on the expected 2.4 GHz AP radio, associates, gets its address, and receives an application reply.'
        : 'The 2.4 GHz scan sees no usable PACKING response from PACK-AP. The scanner cannot associate to this AP.'),
    diagnostic('laptop-probe','laptop','Run a fresh application request on the target AP’s dedicated radio',()=>
      'The target AP’s dedicated slot 1 remains associated on 5 GHz. A fresh request receives an application reply.'),
    diagnostic('reference-probe','reference','Send a new packing request through the unaffected AP',()=>
      'The reference client remains associated on SORT-AP and receives a new application reply.'),
  ],
  checks:[
    check('diagnose','Distinguish loss of a band from an AP or service outage',(_state,history)=>
      ['ap-join','radio','scanner-probe','laptop-probe'].every(id=>history.some(event=>event.diagnosticId===id && initial(event.state))),
      'The joined AP was serving 5 GHz on both slots, and the dedicated slot could still reach the service. The scanner had no 2.4 GHz radio to join.',
      'Capture AP join, the original radio assignment, the scanner’s failed association, and a successful dedicated-radio request before editing slot 0.'),
    check('restore','Verify working 2.4 GHz and both unaffected paths',(state,history)=>
      servesScanner(state) && fresh(history,'radio','scanner-probe','laptop-probe','reference-probe'),
      'The scanner joins the approved 2.4 GHz radio. New requests also succeed through the dedicated 5 GHz radio and the reference AP.',
      'Set PACK-AP slot 0 to 2.4 GHz client service and enable it. Refresh the radio view and all three client checks.'),
    check('save','Verify the saved controller configuration',(state,history)=>
      servesScanner(state) && state.saved==='approved' && fresh(history,'radio','scanner-probe','laptop-probe','reference-probe'),
      'The approved radio profile is saved on the controller and supported by fresh client evidence.',
      'Save the approved working radio configuration and finish the current radio and client checks.'),
  ],
  resources:[
    {label:'Cisco AireOS 8.10 Flexible Radio Assignment configuration',url:fraGuide},
    {label:'Cisco Aironet 2800/3800 flexible radio and internal antenna behavior',url:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/technotes/8-3/b_cisco_aironet_series_2800_3800_access_point_deployment_guide/b_cisco_aironet_series_2800_3800_access_point_deployment_guide_chapter_011.html'},
  ],
});
