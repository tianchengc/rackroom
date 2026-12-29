import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const patched = state=>state.faxLead==='phone1';
const relay = state=>state.runningMode==='relay';
const faxReady = state=>patched(state) && relay(state);
const faxGuide = 'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cata/191/english/admin-guide/at91_b_ata191-admin-guide/at91_b_ata191-admin-guide_chapter_0100.html';

function readAll(history,ids,condition=()=>true) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id && condition(event.state)));
}

export const ata191FaxRelayLab = lab({
  id:'ata191-fax-relay',area:'Installed collaboration endpoints',level:'Professional',kind:'Incident',minutes:14,
  title:'Recover an analog fax on a Unified CM ATA 191',
  summary:'Trace an RJ-11 patch and distinguish SIP call setup from T.38 fax delivery over a managed voice route.',
  ticket:'The records office replaced a small analog fax adapter, and the fax jumper is parked while it waits for turn-up. Place it on the assigned station port, diagnose why the original pass-through profile dials but fails to deliver the test pages, and verify the approved relay mode.',
  constraints:[
    'The Unified CM ATA 191 is powered and registered on the existing Ethernet network. Only PHONE 1 is assigned to the fax extension. PHONE 2 is reserved for later use and has no attached device during this maintenance window.',
    'The managed SIP gateway and remote fax endpoint are already qualified for T.38 version 0. Preserve the gateway, dial plan, analog machine settings, and Ethernet uplink. The separate reference phone uses the same voice network.',
    'Collect the line state, failed multi-page delivery, and media trace after restoring the patch and before changing Fax Mode. Save the preferred mode on this ATA’s Unified CM device record, then apply its device configuration in the approved window. The replay resumes after the adapter re-registers.',
  ],
  nodes:[
    node('fax','RECORDS FAX','Group 3 analog endpoint with a two-page test document'),
    node('adapter','ATA 191','Unified CM adapter · PHONE 1 FXS and separate 10/100 IP uplink','ata191-k9'),
    node('call-manager','UNIFIED CM','Target ATA phone configuration and fax profile','cucm'),
    node('gateway','SIP VOICE EDGE','Existing CUBE transit · trace RTP and fax negotiation','cube'),
    node('remote','REMOTE TEST FAX','Qualified fax endpoint on the same test route'),
    node('reference','REFERENCE PHONE','Independent registered phone and two-way call test','cp-7841-k9'),
  ],
  links:[
    {...link('fax','adapter','Assigned PHONE 1 line · analog RJ-11'),connected:patched},
    {...link('fax','adapter','PARK · passive isolated jack',()=> 'down'),connected:state=>state.faxLead==='park'},
    link('adapter','call-manager','Registered Ethernet uplink and SIP control'),
    link('call-manager','gateway','Existing signaling and fax route selection'),
    link('adapter','gateway','Negotiated fax media over the existing IP path',upIf(faxReady)),
    link('gateway','remote','Qualified branch fax destination and return path'),
    link('reference','call-manager','Independent registered voice endpoint'),
  ],
  controls:[
    patchCable('faxLead','adapter','Fax station RJ-11 jumper','park','analog',
      option('park','PARK · passive jack'),option('phone1','PHONE 1 · assigned FXS line')),
    control('savedMode','call-manager','Device › Phone › Fax Mode','pass-through',
      option('pass-through','Save Fax pass-through'),option('relay','Save T.38 fax relay')),
    {...control('runningMode','call-manager','Target ATA 191 · Apply Config','pass-through',
      option('pass-through','Apply saved Fax pass-through'),option('relay','Apply saved T.38 fax relay')),
    blockReason:(state,value)=>value!==state.savedMode ? 'Save the matching Fax Mode before applying the ATA configuration.' : undefined},
  ],
  diagnostics:[
    diagnostic('trace','adapter','Trace the analog lead and check the ATA’s network registration',state=>
      'The Ethernet link is up and the ATA is registered. Fax lead: '+(!state.faxLead ? 'unplugged.' : patched(state) ?
        'PHONE 1, the assigned FXS line. The fax receives dial tone.' : 'PARK, a passive jack without dial tone.')),
    diagnostic('fax-mode','call-manager','Compare the saved Fax Mode with the adapter’s active configuration',state=>
      'Phone configuration: '+(state.savedMode==='relay' ? 'T.38 fax relay' : 'Fax pass-through')+
      '. Applied on ATA: '+(relay(state) ? 'T.38 fax relay' : 'Fax pass-through')+'.'),
    diagnostic('media','gateway','Read the fax media on a fresh test call',state=>{
      if (!patched(state)) return 'No outbound attempt reaches the voice edge while the fax is disconnected from its FXS line.';
      return relay(state) ? 'The initial voice call establishes. After fax tones, a SIP re-INVITE with T.38 version 0 succeeds and fax packets cross the qualified path.' :
        'Call setup succeeds and fax tones begin. Media stays G.711 RTP in pass-through. Loss bursts coincide with failed fax retries. No T.38 transition is requested.';
    }),
    diagnostic('fax-send','fax','Send two fresh test pages to the remote endpoint',state=>{
      if (!patched(state)) return 'The fax reports No dial tone. The test job does not start.';
      return relay(state) ? 'The remote fax confirms both pages of the new outbound test. Local transmission result: OK.' :
        'The destination answers and the fax negotiates, but the new multi-page test times out and the far end reports no complete document.';
    }),
    diagnostic('fax-receive','remote','Send a fresh return page to the records office',state=>
      faxReady(state) ? 'The records fax answers and receives the full test page. Both endpoints report OK.' : 'The fax path does not complete a new inbound page.'),
    diagnostic('voice-reference','reference','Place a fresh voice call over the independent reference line',()=>
      'The separate phone remains registered and completes a new call with two-way audio through the original voice network.'),
  ],
  checks:[
    check('patch','Verify the assigned analog line and existing IP attachment',(state,history)=>
      patched(state) && readAll(history,['trace'],sample=>sample.faxLead==='park') && readAll(history,['trace'],patched),
      'The jumper moved from the passive jack to PHONE 1. The assigned line delivers dial tone and the separate ATA IP connection still registers.',
      'Trace the parked lead, patch it to PHONE 1, and read the current attachment and registration again.'),
    check('diagnose','Prove call setup works before the fax media change',(_state,history)=>
      readAll(history,['fax-mode','media','fax-send','voice-reference'],state=>patched(state) && state.savedMode==='pass-through' && !relay(state)),
      'The call reached the remote fax while the endpoints used G.711 fax pass-through. The multi-page test failed and the independent voice call still worked.',
      'With PHONE 1 properly patched, compare the original mode, fresh send result, media trace, and independent voice call before saving a new mode.'),
    check('delivery','Confirm negotiated T.38 and complete fax delivery in both directions',(state,history)=>{
      const fresh=history.slice(history.findLastIndex(event=>event.controlId)+1);
      return faxReady(state) && state.savedMode==='relay' && readAll(fresh,['fax-mode','media','fax-send','fax-receive','voice-reference']);
    },'After the target ATA received its configuration, T.38 negotiation succeeded. New fax pages arrived in both directions and independent voice stayed in service.',
    'Apply the saved T.38 mode to the target ATA and collect fresh mode, media, send, receive, and voice observations.'),
  ],
  resources:[
    {label:'Cisco ATA 191 with Unified CM · fax mode and T.38 configuration',url:faxGuide},
    {label:'Cisco ATA 191 product-specific configuration parameters',url:'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cata/191/english/admin-guide/at91_b_ata191-admin-guide/at91_b_ata191-admin-guide_chapter_011.html'},
  ],
});
