import { check, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const player = 'sv-dmp-4k-na-k9';
const guide = 'https://www.cisco.com/c/en/us/td/docs/Sports_Entertainment/cisco-vision/dynamic-signage-director/operations-guides/6-2/cv-ops-gd-6-2/opsguide-10.html';
const outputConnected = state=>state.displayLead==='output';

function observed(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

export const visionDisplayOutputLab = lab({
  id:'vision-display-output',area:'Multicast video and campus delivery',level:'Associate',kind:'Incident',minutes:9,
  title:'Restore a Cisco Vision display without changing its network feed',
  summary:'Compare Director reachability, received multicast packets, and local video output, then restore the HDMI path at the media player.',
  ticket:'One venue display reports “No signal” after furniture was moved. The control room can still reach its media player. Locate the break between the headend, player, and screen, restore the authorized cable, and verify both local content and the live channel.',
  constraints:[
    'The Cisco Vision SV-4K receives network data and PoE+ on its wired access port. Director and the live multicast channel are in service. The display’s active HDMI 1 input, 1080p playback setting, and the player’s media VLAN are already approved.',
    'Only move the media player end of the display lead. The SV-4K has a separate HDMI input for ingest and HDMI output for a screen. Leave the headend, access port, display input selection, and player configuration in service.',
    'A reference player is on the same channel through another access port. Before and after the move, check the local sample and live display separately and confirm the reference display still works.',
  ],
  nodes:[
    node('headend','VIDEO HEADEND','Existing live 239.192.80.12 channel'),
    node('director','CISCO VISION DIRECTOR','Player status, assigned channel, and content management','cisco-vision-director'),
    node('access','VENUE ACCESS SWITCH','Catalyst 9300 · wired multicast VLAN and independent PoE+ ports','c9300-24p'),
    node('player','TARGET SV-4K','Wired Vision player · inspect HDMI input and output on its panel',player),
    node('display','TARGET DISPLAY','Selected source: HDMI 1 · approved output resolution 1080p'),
    node('reference','REFERENCE DISPLAY','Separate media player and physical display on the same live channel'),
  ],
  links:[
    link('headend','access','Live video over the existing multicast path'),
    link('director','access','Player management and content assignment'),
    link('access','player','Player wired access · PoE+ and IP multicast'),
    link('player','display','HDMI output to the screen',upIf(outputConnected)),
    link('access','reference','Independent reference access port and player'),
  ],
  controls:[
    patchCable('displayLead','player','Target display lead · move the player end','input','hdmi',
      option('input','HDMI IN · local video ingest'),option('output','HDMI OUT · display output')),
  ],
  diagnostics:[
    diagnostic('status','director','Read target player status and assigned channel',()=>
      'The target player responds, has the expected wired address, and is assigned the approved live channel. The reference player is also online.'),
    diagnostic('network','access','Verify power and the selected video stream at the target port',()=>
      'The target access port is up with PoE+ active. A fresh capture at the player-facing port sees packets for the approved multicast channel 239.192.80.12.'),
    diagnostic('trace','player','Trace the display lead and read the SV-4K connector labels',state=>
      'The screen end is in HDMI 1. The player end is '+(outputConnected(state) ? 'seated in HDMI OUT.' :
        state.displayLead==='input' ? 'seated in HDMI IN, the local source ingest port.' : 'unplugged.')),
    diagnostic('local','display','Play a fresh locally stored test sample',state=>
      outputConnected(state) ? 'The display shows the new local test pattern on HDMI 1. This test uses content stored on the DMP.' :
        'The player starts the local test pattern, but the display still reports No signal. Local playback does not depend on the live multicast feed.'),
    diagnostic('live','display','Select the live channel and verify a new displayed frame',state=>
      outputConnected(state) ? 'The approved live channel appears on HDMI 1. A new sequence marker confirms fresh playback.' :
        'The player receives the live channel. The target screen reports No signal on HDMI 1.'),
    diagnostic('reference','reference','Check a fresh frame on the comparison screen',()=>
      'The comparison screen shows a new frame on the same live channel from its own player and access port.'),
  ],
  checks:[
    check('locate','Separate a local display fault from a video delivery fault',(_state,history)=>{
      const firstMove = history.findIndex(event=>event.controlId);
      const baseline = history.slice(0,firstMove<0 ? history.length : firstMove);
      return observed(baseline,'status','network','trace','local','live','reference');
    },'The target player receives the stream and the reference screen plays it. The target screen cannot show even a local test pattern with its lead on HDMI IN.',
    'Before moving the lead, check Director, PoE and packets, trace the cable, and test local, live and reference playback.'),
    check('output','Verify a local sample on the restored HDMI output',(state,history)=>
      outputConnected(state) && observed(history.slice(history.findLastIndex(event=>event.controlId)+1),'trace','local'),
    'HDMI OUT feeds the screen’s selected input. The local pattern appears at the expected resolution.',
    'Move the player end to HDMI OUT, trace the resulting connection, then run the local test again.'),
    check('playback','Confirm fresh live playback on both displays',(state,history)=>
      outputConnected(state) && observed(history.slice(history.findLastIndex(event=>event.controlId)+1),'live','reference'),
    'The target and comparison screens each show a new frame from the expected channel.',
    'After restoring HDMI output, select the live channel on the target and verify fresh playback on both screens.'),
  ],
  resources:[
    {label:'Cisco Vision Director player and blank-display troubleshooting',url:guide},
    {label:'Cisco Vision wired network, multicast, and HDMI source roles',url:'https://www.cisco.com/c/en/us/td/docs/Sports_Entertainment/cisco-vision/dynamic-signage-director/design-guides/CV-SignageSolution-NetworkReq/CiscoVisionSolutionDIGv1-2-newTemplate.html'},
  ],
});
