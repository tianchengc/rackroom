import { check, control, diagnostic, lab, link, node, option, healthyIf } from './define.js';

const rfProfiles = 'https://documentation.meraki.com/Wireless/Operate_and_Maintain/User_Guides/Radio_Settings/RF_Profiles';
const usingProfile = state => state.channelWidth==='profile';
const channelBlocks = {wide:'36, 40, 44, 48',medium:'36, 40',profile:'36'};

function inspectedCurrent(history,...ids) {
  const lastChange = history.findLastIndex(event=>event.controlId);
  return ids.every(id=>history.slice(lastChange+1).some(event=>event.diagnosticId===id));
}

export const merakiRfOverrideLab = lab({
  id:'meraki-rf-width-override',area:'Wireless site operations',level:'Professional',kind:'Incident',minutes:10,
  title:'Remove one Meraki radio override that is crowding a neighboring cell',
  summary:'Compare real client and wired tests with the effective radio settings, then measure what changes when one AP follows its shared RF profile.',
  ticket:'Shipping tablets associated to DOCK-AP are slow after a spare access point was installed. The AP already has the Warehouse RF profile, and the wired inventory terminal is fast. Compare the settings actually in use, verify the overlap at the neighboring cell, and restore the approved radio plan without changing the shared profile.',
  constraints:[
    'Warehouse RF sets 20 MHz on 5 GHz. The authorized pilot change is the 5 GHz width override on DOCK-AP only.',
    'Keep both APs active with their approved settings for transmit power, allowed channels, and client security. The simulated AutoChannel observation after the change places DOCK-AP on 36 and SORT-AP on 40.',
    'The test samples carry the same workload and involve two tablets on known access points. The site targets fewer than 8% retries and a successful inventory request under 160 ms.',
  ],
  nodes:[
    node('dock','DOCK-AP','Meraki 5 GHz radio serving the loading-dock tablets','meraki-mr'),
    node('sort','SORT-AP','Nearby access point already using the approved Warehouse profile','meraki-mr'),
    node('dashboard','MERAKI DASHBOARD','RF profile and per-radio override settings','dashboard'),
    node('dock-tablet','DOCK TABLET','Client pinned to the dock AP for the diagnostic replay'),
    node('sort-tablet','SORT TABLET','Independent client through the neighboring AP'),
    node('control','WIRED TERMINAL','Control probe to the same wired inventory service'),
    node('inventory','INVENTORY SERVICE','Same application endpoint for wired and wireless clients'),
  ],
  links:[
    link('dashboard','dock','AP management and radio settings'),
    link('dashboard','sort','Existing AP management'),
    link('dock-tablet','dock','Dock Wi-Fi and app test',healthyIf(usingProfile)),
    link('sort-tablet','sort','Independent neighboring cell',healthyIf(usingProfile)),
    link('dock','inventory','Dock AP wired path toward the inventory service'),
    link('sort','inventory','Sort AP wired path toward the inventory service'),
    link('control','inventory','Independent wired path to the inventory service'),
  ],
  controls:[
    control('channelWidth','dashboard','DOCK-AP 5 GHz channel width','wide',
      option('wide','AP override · 80 MHz'),option('medium','AP override · 40 MHz'),
      option('profile','Use the Warehouse RF profile · 20 MHz')),
  ],
  diagnostics:[
    diagnostic('effective-radio','dashboard','Compare the assigned profile with the effective radio settings',state=>
      'Both APs use Warehouse RF, with 20 MHz set for 5 GHz. DOCK-AP has '+(usingProfile(state) ?
        'no width override and currently operates on 36 at 20 MHz.' :
        'a per-radio width override and currently occupies 20 MHz channels '+channelBlocks[state.channelWidth]+'.')+
      ' SORT-AP operates at 20 MHz on 40 with no local override.'),
    diagnostic('radio-survey','dock','Compare the channel observation and the dock client signal',state=>
      'The dock client is associated to DOCK-AP on 5 GHz at −54 dBm with a 35 dB SNR during the replay. '+
        (usingProfile(state) ? 'The two observed 20 MHz channels are distinct in this test interval.' :
          'The dock channel block includes the neighboring SORT-AP’s channel 40, with contention visible during its transmission bursts.')),
    diagnostic('wired-control','control','Run a wired inventory request and inspect the uplink',()=>
      'The wired request returns HTTP 200 in 43 ms. The AP switch uplink reports full duplex with no new errors or queue drops during this replay.'),
    diagnostic('dock-client','dock-tablet','Run a fresh dock inventory request',state=>
      usingProfile(state) ? 'DOCK-AP 5 GHz: 4% retries. The inventory request completes in 79 ms.' :
        'DOCK-AP 5 GHz: 19% retries during busy periods. The same request takes 327 ms.'),
    diagnostic('sort-client','sort-tablet','Repeat the control request through SORT-AP',state=>
      usingProfile(state) ? 'SORT-AP remains on its previous 20 MHz channel. Retries fall to 5% and the inventory request completes in 87 ms.' :
        'SORT-AP keeps its approved profile. The neighboring dock cell overlaps channel 40 in this interval. Retries are 11% and the inventory request takes 198 ms.'),
  ],
  checks:[
    check('baseline','Correlate the original radio overlap with a healthy wired comparison',(_state,history)=>
      ['effective-radio','radio-survey','wired-control'].every(id=>history.some(event=>
        event.diagnosticId===id && event.state.channelWidth==='wide')),
      'The original radio evidence identifies the AP-local width override and overlap. The wired inventory service stayed available.',
      'Record the effective radio configuration, RF observation, and wired comparison while the original width override is active.'),
    check('profile','Verify the AP follows the approved channel width',(state,history)=>
      usingProfile(state) && inspectedCurrent(history,'effective-radio','radio-survey'),
      'DOCK-AP follows the 20 MHz profile with no override, and the observed cells use distinct channels.',
      'Remove the width override on the dock AP and refresh its effective settings and RF observation.'),
    check('client-experience','Verify both tablets independently under the same workload',(state,history)=>
      usingProfile(state) && inspectedCurrent(history,'dock-client','sort-client'),
      'Both tablets meet the retry and response targets through their respective APs.',
      'Run a fresh inventory request from both tablets after the final radio change.'),
  ],
  resources:[
    {label:'Cisco Meraki RF profiles and per-AP channel width overrides',url:rfProfiles},
    {label:'Cisco Meraki channel planning and antenna power settings',url:'https://documentation.meraki.com/Wireless/Operate_and_Maintain/User_Guides/Radio_Settings/Transmit_Power_and_Antenna_Configuration'},
  ],
});
