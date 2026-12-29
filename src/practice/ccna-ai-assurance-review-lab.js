import { check, control, diagnostic, healthyIf, lab, link, node, option as o, patchCable } from './define.js';

const onSpare = state => state.apLead==='spare';

function observedBeforePatch(history,id) {
  return history.some(event => event.diagnosticId===id && event.state.apLead==='old');
}

function observedOnSpare(history,id) {
  const move = history.findLastIndex(event => event.controlId==='apLead');
  return history.slice(move+1).some(event => event.diagnosticId===id && onSpare(event.state));
}

export const ccnaAiAssuranceReviewLab = lab({
  id:'ccna-ai-assurance-review',area:'Network operations',
  title:'Validate an AI troubleshooting recommendation',
  summary:'Choose a scoped prompt, compare the recommendation with current telemetry, and test a 3D patch move.',
  ticket:'One meeting-room AP has intermittent application failures. A draft AI recommendation proposes changing the Wi-Fi channel plan. Check current client and wired uplink evidence before acting. If the patch path is implicated, the approved action is to move the AP’s lead to the prepared spare port and verify recovery.',
  level:'Associate',kind:'Incident',minutes:12,
  constraints:[
    'The practice console returns simulated assistant responses. Choose a prompt with the anonymized site and AP labels, a time window, an evidence request, and an instruction to suggest read-only checks.',
    'In this ticket, current observations span the same five minutes. The draft recommendation cites a radio event from the previous day. Separate association and IP onboarding from ongoing application performance.',
    'Gi1/0/18 and the prepared Gi1/0/20 share the same approved AP VLAN and PoE settings. The ticket permits moving only the meeting-room AP’s copper lead. Keep the radio plan in place.',
  ],
  nodes:[
    node('assistant','CATALYST CENTER','Simulated AI Assistant and Client 360 evidence','catalyst-center'),
    node('switch','ACCESS-SW','Catalyst 9300 with original and spare AP ports','c9300-48p'),
    node('ap','MEETING-AP','Cisco Wi-Fi 7 meeting-room AP','cw9172i'),
    node('client','ROOM-CLIENT','Meeting-room test client'),
    node('service','PORTAL','Internal HTTPS portal'),
  ],
  links:[
    link('assistant','switch','Assurance telemetry'),
    link('client','ap','Wi-Fi session'),
    {...link('ap','switch','Gi1/0/18 · incrementing input CRC errors',()=> 'degraded'),connected:state=>state.apLead==='old'},
    {...link('ap','switch','Gi1/0/20 · prepared AP path'),connected:onSpare},
    link('switch','service','Routed path to portal',healthyIf(onSpare)),
  ],
  controls:[
    control('prompt','assistant','Troubleshooting prompt','vague',
      o('vague','Wi-Fi is broken. Tell me what to change.'),
      o('raw','Send the full support export, including client identifiers and settings.'),
      o('scoped','Review the last five minutes at MEETING-AP. Use anonymized evidence and suggest read-only tests.')),
    control('finding','assistant','Finding for the incident ticket','none',
      o('none','Needs investigation'),o('radio','Current evidence supports changing the radio channel plan'),
      o('wired','Current evidence isolates the affected AP’s wired uplink path')),
    patchCable('apLead','switch','MEETING-AP copper lead','old','copper',
      o('old','Gi1/0/18 · current AP port'),o('spare','Gi1/0/20 · approved spare AP port')),
  ],
  diagnostics:[
    diagnostic('assistant-review','assistant','Compare the assistant’s output with its time window',state=>{
      if (state.prompt==='raw') return 'This ticket allows anonymized evidence only. The approval step stops the proposed full export before submission.';
      const draft = 'Draft recommendation: change the channel plan. Evidence cited: a high-utilization radio event from yesterday.';
      return state.prompt==='scoped'
        ? `${draft}\nScoped review: the current report is limited to MEETING-AP. Check fresh association and DHCP results, radio utilization, and switch ingress errors before choosing a change.`
        : `${draft} The prompt did not identify the affected AP or request current supporting evidence.`;
    }),
    diagnostic('client-health','assistant','Read current association, DHCP, and radio evidence',state=>
      state.apLead===null ? 'The AP is disconnected during the port move. Reconnect it before checking the current client session.'
        : 'MEETING-AP: the client associated and renewed its lease. Current radio utilization is 18%. The report shows no matching authentication or RF event in these five minutes.'),
    diagnostic('wired-evidence','switch','Compare ingress CRC counters during the five-minute sample',state=>{
      if (state.apLead===null) return 'The AP lead is unplugged. Neither candidate port currently carries the AP.';
      return onSpare(state)
        ? 'Gi1/0/20 is up, with PoE and the assigned VLAN. Input CRC errors increased by 0 during the post-change sample.'
        : 'Gi1/0/18 is up, with PoE and the assigned VLAN. Input CRC errors increased by 84 in the same period as the application timeouts. That implicates the wired path, which can include the lead, connector, and port.';
    }),
    diagnostic('app-test','client','Test the portal from the meeting room and the unaffected office',state=>{
      if (onSpare(state)) return 'The meeting-room client receives HTTP 200 on three consecutive requests. The office comparison client also receives HTTP 200.';
      return state.apLead===null
        ? 'The meeting-room AP is offline during the port move. The office comparison client receives HTTP 200.'
        : 'The meeting-room client has intermittent timeouts. The office comparison client receives HTTP 200.';
    }),
  ],
  checks:[
    check('prompt','Verify the scoped assistant prompt was reviewed', (state,history)=>{
      const edited = history.findLastIndex(event => event.controlId==='prompt');
      return state.prompt==='scoped' && history.slice(edited+1).some(event => event.diagnosticId==='assistant-review');
    },'The review used the intended AP, time range, and read-only evidence request.',
      'Select the scoped prompt and compare the draft and current response.'),
    check('validate','Validate the wired finding against current telemetry',(state,history)=>
      state.finding==='wired' && observedBeforePatch(history,'client-health') && observedBeforePatch(history,'wired-evidence'),
      'Current radio and onboarding data were compared with the wired CRC increase on the original path.',
      'Compare client evidence with the original switch counters and record the supported finding.'),
    check('move','Verify the approved AP port and current wired counters',(state,history)=>
      onSpare(state) && observedOnSpare(history,'wired-evidence'),
      'The AP is on Gi1/0/20 with no new CRC errors in the verification sample.',
      'Move the AP lead onto the prepared port and read the new counters.'),
    check('service','Verify recovered meeting-room and unaffected office traffic',(state,history)=>
      onSpare(state) && observedOnSpare(history,'app-test'),
      'The meeting-room and comparison clients both reach the portal.',
      'After the move, run the two application probes.'),
  ],
  resources:[
    {label:'Cisco Catalyst Center AI Assistant and validating recommendations',url:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/articles/cisco-catalyst-center-ai-assistant.html'},
    {label:'Cisco Catalyst Assurance Client 360 monitoring',url:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center-assurance/3-2-x/cisco-catalyst-assurance-user-guide-3-2-x/b_cisco_catalyst_assurance_3_2_x_ug_chapter_0111.html'},
    {label:'Cisco Catalyst troubleshooting physical interfaces and CRC counters',url:'https://www.cisco.com/c/en/us/support/docs/switches/catalyst-9500-series-switches/218397-troubleshoot-port-flaps-on-catalyst-9000.html'},
  ],
});
