import { check, control, diagnostic, healthyIf, lab, link, node, option, upIf } from './define.js';

const standard = 'https://datatracker.ietf.org/doc/html/rfc8201';
const transitGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/asr920/configuration/guide/ipv6/17-1-1/b-ip6b-xe-17-1-asr920/b-ip6b-xe-17-1-asr920_chapter_011.html';
const aclGuide = 'https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipv6/command/ipv6-cr-book/ipv6-m1.html';
const gateway = '2001:db8:aa:10::1';
const pilot = '2001:db8:60:10::/64';
const server = '2001:db8:90::20';
const acl = 'wan-v6-in';
const scoped = 'permit icmp host '+gateway+' '+pilot+' packet-too-big sequence 15';
const broad = 'permit icmp any '+pilot+' sequence 15';
const textFor = { scoped,broad };
const received = state => state.rule!=='absent';
const fresh = history => history.slice(history.findLastIndex(event=>event.controlId)+1);
const observed = (history,...ids) => ids.every(id=>history.some(event=>event.diagnosticId===id));

function inboundAcl(state) {
  return [
    'IPv6 access list WAN-V6-IN',
    ' permit tcp host '+server+' eq 443 '+pilot+' established sequence 10',
    ...(received(state) ? [' '+textFor[state.rule]] : []),
    ' permit icmp host '+gateway+' any nd-na sequence 40',
    ' permit icmp host fe80::1 any nd-na sequence 41',
    ' permit icmp host fe80::1 any nd-ns sequence 42',
    ' deny ipv6 any any log sequence 100',
  ].join('\n');
}

function openConsole(host,api) {
  let mode = 'user';
  const display = {user:'>',privileged:'#',config:'(config)#',acl:'(config-ipv6-acl)#'};
  const reads = {
    ['show ipv6 access-list '+acl]:'read-acl',
    'show ipv6 interface gigabitethernet0/0/0':'wan-interface',
  };
  const show = Object.keys(reads);

  return {
    prompt:() => host+display[mode],
    interpret(command) {
      if (command==='?' || command==='help') {
        const commands = {
          user:['enable',...show],
          privileged:['configure terminal',...show],
          config:['ipv6 access-list '+acl,'end','exit'],
          acl:['permit icmp host <router-address> <client-prefix> packet-too-big sequence 15','no sequence 15','end','exit'],
        };
        return commands[mode].join('\n');
      }
      if (mode==='user' && command==='enable') {
        mode = 'privileged';
        return '';
      }
      if (mode==='privileged' && ['configure terminal','conf t'].includes(command)) {
        mode = 'config';
        return '';
      }
      if (mode==='config' && command==='ipv6 access-list '+acl) {
        mode = 'acl';
        return '';
      }
      if (command==='end' && ['config','acl'].includes(mode)) {
        mode = 'privileged';
        return '';
      }
      if (command==='exit') {
        mode = {user:'user',privileged:'user',config:'privileged',acl:'config'}[mode];
        return '';
      }
      if (['user','privileged'].includes(mode) && Object.hasOwn(reads,command)) return api.inspect(reads[command]);
      if (['config','acl'].includes(mode) && command.startsWith('do ') && Object.hasOwn(reads,command.slice(3))) {
        return api.inspect(reads[command.slice(3)]);
      }
      if (mode==='acl' && command==='no sequence 15') return api.apply('rule','absent').text;
      if (mode==='acl' && [scoped,broad].includes(command)) {
        return api.apply('rule',command===scoped ? 'scoped' : 'broad').text;
      }
      return '% Use ? for the branch IPv6 ACL commands.';
    },
  };
}

export const ipv6PathMtuFeedbackLab = lab({
  id:'ipv6-path-mtu-feedback',area:'Enterprise IPv6 operations',level:'Professional',kind:'Incident',minutes:12,
  title:'Restore IPv6 uploads that stall after connecting',
  summary:'Trace an IPv6 Packet Too Big message at each end of an ingress ACL, add the exact feedback rule, and verify a full upload plus independent controls.',
  ticket:'The branch pilot can open the inventory portal over IPv6, but uploading a full file stalls after the handshake. A partner path carries a smaller IPv6 MTU. Locate where feedback disappears and restore path discovery for the authorized client segment.',
  constraints:[
    'The branch WAN applies WAN-V6-IN inbound. The sole expected Packet Too Big source on this pilot path is '+gateway+'. The pilot client VLAN uses '+pilot+'. Keep the existing interface MTUs and the separate IPv4 path in service.',
    'The change window reserves ACL sequence 15 for the pilot. Keep other WAN policy entries and Neighbor Discovery handling in place. A new off-path Echo Request must still be filtered.',
    'Capture the original small and large transfer behavior, then run a new oversized probe and a fresh full file upload after the ACL change.',
  ],
  nodes:[
    node('client','PILOT CLIENT','IPv6 upload source and Packet Too Big capture'),
    node('branch','BRANCH EDGE','Catalyst 8300 · WAN-V6-IN on GigabitEthernet0/0/0 ingress','c8300-1n1s-6t'),
    node('metro','METRO HANDOFF','ASR 920 · routed IPv6 egress toward inventory service','asr-920-24sz-im'),
    node('service','INVENTORY API','IPv6 portal and full upload on TCP 443'),
    node('outside','REFERENCE HOST','Off-path Echo Request and separate IPv4 service check'),
  ],
  links:[
    link('client','branch','Pilot client VLAN · 1500-byte IPv6 link'),
    link('branch','metro','Routed IPv6 WAN · 1500-byte near link'),
    link('metro','service','Constrained routed egress · 1380-byte IPv6 MTU',healthyIf(received)),
    link('metro','branch','ICMPv6 Type 2 feedback on return',upIf(received)),
    link('outside','service','Independent IPv4 reference path'),
  ],
  consoles:{branch:{label:'IOS XE',hint:'show ipv6 access-list '+acl,openSession:openConsole}},
  controls:[
    {...control('rule','branch','WAN-V6-IN sequence 15','absent',
      option('absent','No pilot feedback entry'),
      option('scoped','Packet Too Big from the approved metro router to the pilot VLAN'),
      option('broad','All ICMPv6 to the pilot VLAN')),
    consoleOnly:true,
    blockReason:(state,value) => state.rule!=='absent' && value!=='absent'
      ? 'Sequence 15 is already in use. Remove its current entry before adding the corrected rule.' : ''},
  ],
  diagnostics:[
    diagnostic('path','metro','Read the routed egress MTU and the ICMPv6 feedback source',() =>
      'The service-facing IPv6 link uses MTU 1380. The ASR 920 discards an oversized forwarded IPv6 packet and returns Packet Too Big, Type 2 Code 0, from '+gateway+'. Transit routers do not fragment the original IPv6 packet.'),
    diagnostic('wan-interface','branch','Read the WAN ACL placement and link MTU',() =>
      'GigabitEthernet0/0/0 is up. WAN IPv6 MTU 1500. Inbound access list WAN-V6-IN is applied to traffic coming back from the metro handoff.'),
    diagnostic('read-acl','branch','Read the active IPv6 ACL and rule order',inboundAcl),
    diagnostic('small','client','Open a fresh portal session and send a small request',() =>
      'TLS establishes and the small portal request succeeds over IPv6. Its packets fit inside the service link’s MTU.'),
    diagnostic('oversize','client','Send a 1500-byte IPv6 probe and capture returning feedback',state => received(state)
      ? 'The ASR 920 emits Packet Too Big Type 2 Code 0, MTU 1380. The branch capture receives it from '+gateway+' and matches the embedded header to the outgoing probe.'
      : 'The 1500-byte probe does not reach the far side. The metro capture shows Packet Too Big with MTU 1380, but the trace at the branch shows the inbound ACL dropping the feedback.'),
    diagnostic('upload','service','Start a new client upload and verify the received file',state => received(state)
      ? 'The sending host learns a path MTU of 1380 from the returning feedback. It retries with packets that fit. The full upload completes and the received file matches the sent file.'
      : 'The connection opens, then the file upload stalls on the first oversized packet. No usable Packet Too Big message reaches the sending host.'),
    diagnostic('off-path','outside','Send a new off-path Echo Request toward the pilot VLAN',state => state.rule==='broad'
      ? 'The broad ICMPv6 permit accepts this off-path Echo Request. The change exceeds the approved scope.'
      : 'The off-path Echo Request hits the existing deny. The pilot change preserves this control.'),
    diagnostic('ipv4','outside','Run the independent IPv4 portal check',() =>
      'A new IPv4 request succeeds over the existing reference path.'),
  ],
  checks:[
    check('isolate','Find the constrained link and the lost feedback',(_state,history) =>
      observed(history.filter(event=>event.state?.rule==='absent'),'path','wan-interface','read-acl','small','oversize'),
      'The small IPv6 request succeeds. The oversized probe triggers Type 2 at the metro router, and the branch ingress ACL explains why the sender missed it.',
      'Read the egress MTU, ACL placement and rules, then run both probes before changing the policy.'),
    check('feedback','Verify the narrowly scoped feedback and learned path MTU',(state,history) =>
      state.rule==='scoped' && observed(fresh(history),'read-acl','oversize','upload'),
      'The approved Type 2 message reaches the client, the source learns MTU 1380, and a fresh full upload succeeds.',
      'Insert the approved Type 2 rule before the deny. Reread the ACL and repeat the oversized probe and file upload.'),
    check('preserve','Verify independent policy and service checks',(state,history) =>
      state.rule==='scoped' && observed(fresh(history),'off-path','ipv4'),
      'The off-path Echo Request is still denied and the independent IPv4 request still succeeds.',
      'After correcting the ACL, repeat the off-path Echo Request and the separate IPv4 check.'),
  ],
  resources:[
    {label:'RFC 8201 IPv6 Path MTU Discovery',url:standard},
    {label:'Cisco ASR 920 IPv6 path MTU behavior',url:transitGuide},
    {label:'Cisco IOS IPv6 ACL permit syntax',url:aclGuide},
  ],
});
