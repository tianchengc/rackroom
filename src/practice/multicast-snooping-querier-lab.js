import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const vlan = 240;
const group = '239.120.4.10';
const queryIp = '192.0.2.240';
const decoderA = 'Gi1/0/12';
const decoderB = 'Gi1/0/14';
const recorder = 'Gi1/0/18';
const nonmember = 'Gi1/0/20';
const interval = 60;
const querierCommand = 'ip igmp snooping vlan '+vlan+' querier';
const queryAddressCommand = querierCommand+' address';
const active = state => state.querier && state.source===queryIp;
const joined = state => state.window==='fresh' || active(state);
const reads = {
  ['show ip igmp snooping vlan '+vlan]:'snooping',
  ['show ip igmp snooping querier vlan '+vlan+' detail']:'querier',
  ['show ip igmp snooping groups vlan '+vlan+' dynamic']:'groups',
  ['show ip igmp snooping mrouter vlan '+vlan]:'mrouter',
};

function execute(command,mode,api) {
  if (['user','privileged'].includes(mode) && Object.hasOwn(reads,command)) return api.inspect(reads[command]);
  if (mode==='config') {
    if (command===querierCommand) return api.apply('querier',true).text;
    if (command==='no '+querierCommand) return api.apply('querier',false).text;
    if (command===queryAddressCommand+' '+queryIp) return api.apply('source',queryIp).text;
    if (command==='no '+queryAddressCommand) return api.apply('source',null).text;
  }
  return '% Command outside the approved VLAN '+vlan+' querier settings. Type ? for help.';
}

function querierStatus(state) {
  const running = active(state);
  return [
    'Vlan      IP Address       IGMP Version   Port',
    '----------------------------------------------------',
    ...(running ? [vlan+'       '+queryIp+'      v2             Router'] : []),
    'Vlan '+vlan+' IGMP querier status',
    '----------------------------------------------------',
    'admin state                    : '+(state.querier ? 'Enabled' : 'Disabled'),
    'admin version                  : 2',
    'source IP address              : '+(state.source ?? '0.0.0.0'),
    'query-interval (sec)           : '+interval,
    'operational state              : '+(running ? 'Querier' : 'Disabled'),
    ...(running ? ['elected querier is '+queryIp+' on port Router'] : []),
  ].join('\n');
}

function dynamicGroups(state) {
  return [
    'Vlan      Group           Type        Version     Port List',
    '-------------------------------------------------------------',
    ...(joined(state) ? [vlan+'       '+group+'    igmp        v2          '+decoderA+', '+decoderB] : []),
  ].join('\n');
}

function decode(port,state) {
  if (!joined(state)) return port+' · decoder is still tuned to '+group+'. No video payload arrived during the sample. The switch has aged out this port’s dynamic membership.';
  return port+' · decoded a fresh video sample from '+group+'. '+(state.window==='fresh'
    ? 'This capture follows the decoder’s unsolicited IGMPv2 report.'
    : 'The switch is still receiving IGMPv2 reports after periodic queries.');
}

function observed(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

export const multicastSnoopingQuerierLab = lab({
  id:'multicast-snooping-querier',area:'Multicast video and campus delivery',level:'Professional',kind:'Incident',minutes:13,
  title:'Keep classroom video subscriptions alive with an IGMP querier',
  summary:'Reproduce receiver membership aging, restore periodic Layer 2 queries, and confirm the stream reaches subscribed ports without flooding a nonmember.',
  ticket:'After the media VLAN was moved off its routed gateway, classroom video plays briefly when a decoder retunes and goes dark a few minutes later. The encoder and the permanent recorder still work. Restore dynamic subscriptions on the isolated Layer 2 VLAN and prove the repair outlasts the membership-aging interval.',
  constraints:[
    'Encoder, decoders and the permanent recorder are on access VLAN '+vlan+' of the Catalyst 9300. VLAN '+vlan+' has no SVI or multicast router, and this isolated switch has no fallback IPv4 interface. The recorder on '+recorder+' has an existing static membership for '+group+' to keep the group known while dynamic entries age.',
    'Enable the snooping querier only for VLAN '+vlan+' with the reserved source '+queryIp+'. The existing interval is '+interval+' seconds and the decoders speak IGMPv2. Keep snooping, the fixed recorder membership and all access assignments in place.',
    'The capture station can replay immediately after both decoders tune and after the membership-aging window. During each diagnostic the decoders stay tuned. Compare the dynamic membership table and video before and after the interval, then use the nonmember capture to check where the stream is forwarded.',
  ],
  nodes:[
    node('switch','MEDIA-ACCESS','Catalyst C9300-24P · Cisco IOS XE 17.12.x · Layer 2 IGMP snooping','c9300-24p'),
    node('source','CLASSROOM ENCODER','Gi1/0/5 · continuous UDP stream to '+group+':5004'),
    node('decoder-a','CLASSROOM DECODER A',decoderA+' · IGMPv2 dynamic receiver'),
    node('decoder-b','CLASSROOM DECODER B',decoderB+' · IGMPv2 dynamic receiver'),
    node('recorder','PERMANENT RECORDER',recorder+' · fixed subscriber and source reference'),
    node('capture','CAPTURE STATION',nonmember+' · nonmember of the video group and replay controls'),
  ],
  links:[
    link('source','switch','Gi1/0/5 · continuous video on VLAN '+vlan),
    link('switch','decoder-a',decoderA+' · video to dynamic subscriber',upIf(joined)),
    link('switch','decoder-b',decoderB+' · video to dynamic subscriber',upIf(joined)),
    link('switch','recorder',recorder+' · static recorder membership'),
    link('switch','capture',nonmember+' · VLAN '+vlan+' nonmember capture'),
  ],
  controls:[
    {...control('querier','switch','VLAN '+vlan+' snooping querier',false,option(false,'Disabled'),option(true,'Enabled')),consoleOnly:true},
    {...control('source','switch','VLAN '+vlan+' query source',null,option(null,'No configured source'),option(queryIp,queryIp)),consoleOnly:true},
    control('window','capture','Replay capture interval','aged',
      option('fresh','Just after both decoders tune'),option('aged','After the membership-aging window')),
  ],
  consoles:{switch:{
    label:'Cisco IOS XE',hint:'show ip igmp snooping querier vlan '+vlan+' detail',help:Object.keys(reads).join('\n'),
    configHelp:querierCommand+'\n'+queryAddressCommand+' <reserved IP>',execute,
  }},
  diagnostics:[
    diagnostic('snooping','switch','Confirm IGMP snooping is enabled on the media VLAN',()=>
      'Global IGMP Snooping configuration:\nIGMP snooping                : Enabled\n\nVlan '+vlan+' :\nIGMP snooping                : Enabled\nReport suppression           : Enabled'),
    diagnostic('querier','switch','Read the active querier and query source',querierStatus),
    diagnostic('groups','switch','Read only dynamically learned ports for the video group',dynamicGroups),
    diagnostic('mrouter','switch','Check for an external multicast router on VLAN '+vlan,()=>
      'Vlan    ports\n----    -----\n'+vlan+'     -'),
    diagnostic('transmit','source','Verify fresh encoder output',()=>
      'A new encoder sample shows a continuous UDP video stream to '+group+':5004.'),
    diagnostic('decode-a','decoder-a','Decode a fresh classroom video sample',state=>decode(decoderA,state)),
    diagnostic('decode-b','decoder-b','Decode a fresh classroom video sample',state=>decode(decoderB,state)),
    diagnostic('fixed-recording','recorder','Verify the permanent recorder still receives video',()=>
      'A new recording sample is healthy on '+recorder+'. Its fixed membership still forwards '+group+' even if the dynamic decoder ports age out.'),
    diagnostic('query-capture','capture','Inspect IGMP general queries on VLAN '+vlan,state=>{
      if (!active(state)) return state.querier
        ? 'No general queries captured. The local querier is enabled but has no usable IPv4 source.'
        : 'No periodic IGMP general queries captured. The decoder ports sent unsolicited reports when they first tuned.';
      return state.window==='fresh'
        ? 'The switch is sending IGMPv2 general queries from '+queryIp+' to 224.0.0.1.'
        : 'The recording shows recurring IGMPv2 general queries from '+queryIp+' to 224.0.0.1, spaced '+interval+' seconds apart. Both decoders remain subscribed.';
    }),
    diagnostic('nonmember-video','capture','Filter for video on the nonmember port',state=>
      nonmember+' · 0 UDP packets to '+group+':5004 during the capture. '+(active(state)
        ? 'IGMP general queries to 224.0.0.1 were present and are outside the video filter.' : 'The recorder still has its fixed membership.')),
  ],
  checks:[
    check('aging','Reproduce a working join that ages out without a querier',(_state,history)=>{
      const baseline = history.filter(event=>event.state && !event.state.querier && event.state.source===null);
      const tuned = baseline.filter(event=>event.state.window==='fresh');
      const tunedIndex = baseline.findIndex(event=>event.state.window==='fresh' && event.diagnosticId==='groups');
      const aged = baseline.slice(tunedIndex+1).filter(event=>event.state.window==='aged');
      return tunedIndex>=0 && observed(tuned,'decode-a','decode-b') && observed(aged,'groups','decode-a','decode-b','query-capture','fixed-recording');
    },'Both decoder ports received video after tuning and then aged out without general queries. The fixed recorder still received the encoder stream.',
    'With the original settings, replay Just after both decoders tune. Inspect dynamic groups and both decoders. Replay After the membership-aging window and repeat those readings, then inspect the query capture and recorder.'),
    check('querier','Verify the local querier uses the intended IPv4 source on VLAN 240',(state,history)=>{
      const current = history.slice(history.findLastIndex(event=>event.controlId)+1);
      return active(state) && observed(current,'snooping','querier','query-capture');
    },'Snooping is enabled and the switch is the elected local IGMPv2 querier. Its general queries use the reserved IPv4 address.',
    'Configure the VLAN-level querier and its source. Read snooping and querier status and capture the general queries after the final change.'),
    check('delivery','Prove video survives aging and stays off the nonmember port',(state,history)=>{
      const configEnd = history.findLastIndex(event=>['querier','source'].includes(event.controlId));
      const replayed = history.slice(configEnd+1).some(event=>event.controlId==='window' && event.before==='fresh' && event.value==='aged');
      const current = history.slice(history.findLastIndex(event=>event.controlId)+1);
      return active(state) && state.window==='aged' && replayed && observed(current,'groups','decode-a','decode-b','nonmember-video');
    },'Both dynamic memberships and fresh video survive the aging window. The same-VLAN nonmember saw no video payload.',
    'With the querier active, replay from tune through the aging window. Read the dynamic table, decode on both subscribed ports and check the nonmember video capture.'),
  ],
  resources:[
    {label:'Cisco Catalyst 9300 IGMP election, snooping, membership aging, and query source selection',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-12/configuration_guide/ip_mcast_rtng/b_1712_ip_mcast_rtng_9300_cg/configuring_igmp.html'},
    {label:'Cisco IOS XE VLAN-scoped querier and snooping show commands',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-12/command_reference/b_1712_9300_cr/ip_multicast_routing.html'},
  ],
});
