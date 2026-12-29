import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const switchModel = 'cmicr-4pc';
const kioskPort = 'Gi1/0/2';
const opticalPort = 'Gi1/0/5';
const copperUplink = 'Gi1/0/6';
const kioskVlan = '120';
const quarantineVlan = '990';
const jackPowered = state => state.poe === 'auto';
const fiberConnected = state => state.fiber === 'mdf-f12';
const kioskReady = state => jackPowered(state) && fiberConnected(state) && state.kioskVlan === kioskVlan;

const reads = {
  'show interfaces status':'port-status',
  'show interfaces trunk':'trunk',
  'show interfaces gi1/0/2 switchport':'access-vlan',
  'show power inline':'inline-power',
  'show power inline gi1/0/2':'inline-power',
};

function execute(line,mode,api) {
  const command = line.replace(/\b(?:gi|gigabitethernet)\s*1\/0\/2\b/g,'gi1/0/2');
  if (['user','privileged'].includes(mode) && Object.hasOwn(reads,command)) return api.inspect(reads[command]);
  if (mode==='interface') {
    if (command==='switchport mode access') return '';
    const vlan = /^switchport access vlan (\d+)$/.exec(command)?.[1];
    if ([kioskVlan,quarantineVlan].includes(vlan)) return api.apply('kioskVlan',vlan).text;
    if (command==='power inline auto') return api.apply('poe','auto').text;
    if (command==='power inline never') return api.apply('poe','never').text;
  }
  return '% Command outside the approved kiosk port or current mode. Type ? for help.';
}

function portStatus(state) {
  return [
    'Port      Name               Status       Vlan       Duplex  Speed Type',
    'Gi1/0/1                      notconnect   990          auto   auto 10/100/1000BaseTX',
    kioskPort+'   KIOSK              '+(jackPowered(state) ? 'connected    '+state.kioskVlan+'        a-full a-1000' : 'notconnect   '+state.kioskVlan+'          auto   auto')+' 10/100/1000BaseTX',
    'Gi1/0/3                      notconnect   990          auto   auto 10/100/1000BaseTX',
    'Gi1/0/4                      notconnect   990          auto   auto 10/100/1000BaseTX',
    opticalPort+'   MDF-F12            '+(fiberConnected(state) ? 'connected    trunk        full   1000' : 'notconnect   trunk        auto   auto')+' 1000BaseSX SFP',
    copperUplink+'   SPARE-COPPER       notconnect   990          auto   auto 10/100/1000BaseTX',
  ].join('\n');
}

function inlinePower(state) {
  const power = jackPowered(state) ? '15.4' : '0.0';
  return [
    'Available:62.0(w)  Used:'+power+'(w)  Remaining:'+(62-Number(power)).toFixed(1)+'(w)',
    '',
    'Interface Admin  Oper       Power   Device              Class Max',
    '                            (Watts)',
    '--------- ------ ---------- ------- ------------------- ----- ----',
    'Gi1/0/1   auto   off        0.0     n/a                 n/a   30.0',
    kioskPort+(jackPowered(state) ? '   auto   on         15.4    Ieee PD             3     30.0' : '   never  off        0.0     n/a                 n/a   30.0'),
    'Gi1/0/3   auto   off        0.0     n/a                 n/a   30.0',
    'Gi1/0/4   auto   off        0.0     n/a                 n/a   30.0',
  ].join('\n');
}

function readAll(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

export const catalystMicroWalljackLab = lab({
  id:'catalyst-micro-walljack',area:'Compact campus and building edge',level:'Associate',kind:'Change',minutes:10,
  title:'Commission a fiber-fed Catalyst Micro wall jack',
  summary:'Extend the campus optical trunk to a locally powered wall switch and bring a PoE visitor kiosk onto its assigned VLAN.',
  ticket:'A new library visitor kiosk is plugged into a Catalyst Micro wall jack. The switch responds on its local console, but its fiber is still parked at the main distribution frame (MDF) and the kiosk is dark. Bring up the approved fiber and kiosk port, then prove the kiosk can fetch the wayfinding service and the library help phone still completes a call.',
  constraints:[
    'The CMICR-4PC runs Cisco IOS 15.2(8)E. Its external 53 V DC feed comes from a Cisco 80 W AC/DC adapter, providing 62 W for PoE. Gi1/0/1 through Gi1/0/4 are PoE+ downlinks. Gi1/0/5 is the optical uplink and Gi1/0/6 is the unused copper uplink.',
    'Move only the MDF end of the library duplex fiber to F12. Matching 1G multimode optics and the VLAN 120 trunk are staged. The wall-jack end remains seated in the SFP. Use the local console to set the kiosk access VLAN to 120 and enable automatic PoE on Gi1/0/2.',
    'Take a baseline of the patch, kiosk switchport and inline power, and place a reference call. After commissioning, compare the optical trunk, kiosk switchport and PoE allocation. Fetch the directory and place a new call from the independently connected phone.',
  ],
  nodes:[
    node('walljack','LIBRARY-MICRO','CMICR-4PC · optical uplink, local DC adapter and four PoE+ downlinks',switchModel),
    node('panel','MDF FIBER PANEL','Library drop · far-end duplex patch point'),
    node('access','LIBRARY ACCESS','C9200L · staged F12 optical trunk and existing voice access','c9200l-24p-4g'),
    node('kiosk','VISITOR KIOSK','IEEE 802.3af Class 3 endpoint · approved for VLAN 120'),
    node('directory','WAYFINDING SERVICE','Campus directory served to the kiosk over HTTPS'),
    node('phone','LIBRARY HELP PHONE','Existing voice VLAN 211 and independent PoE access port','cp-7841-k9'),
  ],
  links:[
    link('walljack','panel',opticalPort+' · duplex multimode library run',upIf(fiberConnected)),
    {...link('panel','access','F12 · optical trunk carrying VLAN 120'),connected:fiberConnected},
    link('walljack','kiosk',kioskPort+' · copper Ethernet and PoE',upIf(jackPowered)),
    link('access','directory','Existing campus path to the directory'),
    link('access','phone','Independent voice VLAN 211 and PoE'),
  ],
  consoles:{walljack:{
    label:'Cisco IOS',hint:'show interfaces status',help:Object.keys(reads).join('\n'),
    configurationInterface:['gi1/0/2','gigabitethernet1/0/2'],configHelp:'interface '+kioskPort,
    interfaceHelp:'switchport mode access\nswitchport access vlan <id>\npower inline auto\npower inline never',execute,
  }},
  controls:[
    patchCable('fiber','panel','Library duplex jumper · MDF end','park','fiber',
      option('park','PARK-12 · passive parking jack'),option('mdf-f12','F12 · authorized optical trunk')),
    {...control('kioskVlan','walljack','Kiosk access VLAN',quarantineVlan,
      option(quarantineVlan,'VLAN 990 · quarantine'),option(kioskVlan,'VLAN 120 · wayfinding')),consoleOnly:true},
    {...control('poe','walljack','Kiosk inline power','never',
      option('never','Never'),option('auto','Automatic')),consoleOnly:true},
  ],
  diagnostics:[
    diagnostic('trace','panel','Trace the library fiber and locate the authorized F12 jack',state=>
      'The wall-jack end is seated in '+opticalPort+'. The MDF end is '+
      (fiberConnected(state) ? 'in F12, the approved active optical trunk.' : state.fiber==='park' ? 'in PARK-12, a passive parking jack beside the F12 label.' : 'unplugged.')),
    diagnostic('port-status','walljack','Compare optical uplink, spare copper uplink, and kiosk carrier',portStatus),
    diagnostic('trunk','walljack','Read operational trunks and forwarding VLANs',state=>fiberConnected(state) ? [
      'Port        Mode             Encapsulation  Status        Native vlan',
      opticalPort+'     on               802.1q         trunking      1',
      '',
      'Port        Vlans allowed on trunk',opticalPort+'     120',
      '',
      'Port        Vlans allowed and active in management domain',opticalPort+'     120',
      '',
      'Port        Vlans in spanning tree forwarding state and not pruned',opticalPort+'     120',
    ].join('\n') : 'No ports are operationally trunking.'),
    diagnostic('access-vlan','walljack','Read the kiosk access VLAN',state=>[
      'Name: '+kioskPort,
      'Switchport: Enabled',
      'Administrative Mode: static access',
      'Operational Mode: '+(jackPowered(state) ? 'static access' : 'down'),
      'Access Mode VLAN: '+state.kioskVlan+' ('+(state.kioskVlan===kioskVlan ? 'WAYFINDING' : 'QUARANTINE')+')',
      'Voice VLAN: none',
    ].join('\n')),
    diagnostic('inline-power','walljack','Read PoE status and available adapter budget',inlinePower),
    diagnostic('directory-fetch','kiosk','Request a fresh visitor directory from the kiosk',state=>{
      if (!jackPowered(state)) return 'The kiosk is off. Its only power source is the Ethernet downlink.';
      if (!fiberConnected(state)) return 'The kiosk boots on PoE but the optical uplink is down. No DHCP offer arrived.';
      if (state.kioskVlan!==kioskVlan) return 'The kiosk boots on PoE, but its access port is in the quarantine VLAN. No DHCP offer arrived.';
      return 'The kiosk received 192.0.2.24 from the VLAN 120 scope. A fresh HTTPS directory request returned 200 OK.';
    }),
    diagnostic('reference-call','phone','Place a new reference voice call',()=>
      'The library help phone registers through VLAN 211 and completes a new call to the test extension with two-way audio.'),
  ],
  checks:[
    check('baseline','Confirm the staged fiber and kiosk port state and test the existing phone',(_state,history)=>{
      const firstChange = history.findIndex(event=>event.controlId);
      return readAll(history.slice(0,firstChange<0 ? history.length : firstChange),'trace','access-vlan','inline-power','reference-call');
    },
    'The MDF end was parked, the kiosk port was in quarantine with PoE off, and the existing voice call succeeded.',
    'Inspect the parked jumper, visit the kiosk switchport and PoE diagnostics, and place a reference call before making the change.'),
    check('optical-path','Verify the SFP path forwards VLAN 120',(state,history)=>{
      const current = history.slice(history.findLastIndex(event=>event.controlId==='fiber')+1);
      return fiberConnected(state) && readAll(current,'trace','port-status','trunk');
    },'F12 is patched to the optical uplink. Gi1/0/5 is connected and the trunk forwards VLAN 120.',
    'Patch the MDF end to F12, then inspect the fiber trace, operational interface status, and trunk.'),
    check('service','Confirm kiosk PoE and directory access and repeat the voice test',(state,history)=>{
      const current = history.slice(history.findLastIndex(event=>event.controlId)+1);
      return kioskReady(state) && readAll(current,'access-vlan','inline-power','directory-fetch','reference-call');
    },'Gi1/0/2 allocates 15.4 W and places the kiosk in VLAN 120. A fresh directory request and the new call both succeed.',
    'On Gi1/0/2 enable automatic PoE and assign VLAN 120. Read both port diagnostics, fetch the directory, and place a new reference call.'),
  ],
  resources:[
    {label:'Cisco Catalyst Micro hardware and CMICR-4PC port layout',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst_microswitches/hardware/install/b-micro-hig/m-micro-product-overview.html'},
    {label:'Cisco Catalyst Micro model and wall-jack power budgets',url:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-micro-switches/nb-06-cat-micro-switch-series-ds-cte-en.html'},
    {label:'Cisco Catalyst Micro IOS 15.2(8)E interface and PoE commands',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst_microswitches/software/releases/15_2_8_e/command_reference/b_1528e_microswitch_cr/interface_and_hardware_commands.html'},
    {label:'Cisco Catalyst Micro IOS 15.2(8)E VLAN commands',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst_microswitches/software/releases/15_2_8_e/command_reference/b_1528e_microswitch_cr/layer_2_commands.html'},
  ],
});
