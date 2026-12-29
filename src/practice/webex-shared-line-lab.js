import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const phone = 'cp-8851-3pcc-k9';
const assignmentGuide = 'https://help.webex.com/en-us/article/nthc9kbb/Multi-line-support-in-Webex-Calling-using-virtual-profiles';
const resyncGuide = 'https://help.webex.com/article/nhp5444';
const original = state=>state.saved==='primary' && state.applied==='primary';
const pending = state=>state.saved==='shared' && state.applied==='primary';
const synchronized = state=>state.applied==='shared';

function readAll(history,ids,condition=()=>true) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id && condition(event.state)));
}

export const webexSharedLineLab = lab({
  id:'webex-8851-shared-line',area:'Installed collaboration endpoints',level:'Professional',kind:'Change',minutes:12,
  title:'Restore a shared dispatch line on a Webex Calling desk phone',
  summary:'Compare Control Hub’s saved assignment with the active line keys on one registered Cisco 8851.',
  ticket:'A replacement reception phone is online and its primary extension works, but it no longer rings when somebody calls Dispatch. Restore the existing Dispatch virtual line as an additional appearance on the replacement and verify both lines and the original Dispatch desk.',
  constraints:[
    'The replacement is a supported Cisco 8851 with Multiplatform Firmware. It is already registered to Webex Calling and assigned to the Reception user. Its network and primary extension 4104 are working.',
    'Dispatch virtual line 4142 already works on the dispatch desk, and it has an available shared appearance. The ticket only authorizes configuring the reception device and resyncing that device through Actions › Apply Changes. Preserve the virtual line, its original desk, the primary extension, and the physical cabling.',
    'Collect a baseline call and compare the device identity and its line assignment. After saving, compare the control-plane assignment with the phone in the pending interval of the replay. Then apply the change and verify fresh calls while both phones are idle.',
  ],
  nodes:[
    node('hub','CONTROL HUB','Webex Calling device record · Configure Lines and Apply Changes','webex-calling'),
    node('reception','RECEPTION PHONE','Cisco 8851 MPP · primary extension 4104 and additional line keys',phone),
    node('virtual','DISPATCH LINE','Existing Webex Calling virtual line · extension 4142','webex-calling'),
    node('dispatch','DISPATCH DESK','Independent appearance on the original Cisco 8851 MPP',phone),
    node('switch','ACCESS SWITCH','Existing voice network · PoE, DHCP, and reachability','c9300'),
    node('tester','TEST CALLER','Internal dial-out and incoming caller-identity check'),
  ],
  links:[
    link('reception','switch','Existing registered phone and voice access link'),
    link('dispatch','switch','Independent dispatch desk access link'),
    link('switch','hub','Existing voice signaling and device management'),
    link('hub','virtual','Provisioned Dispatch virtual line and device associations'),
    link('virtual','dispatch','Original shared appearance'),
    link('virtual','reception','Additional Dispatch appearance on Reception',upIf(synchronized)),
    link('tester','virtual','Internal test call to extension 4142'),
  ],
  controls:[
    control('saved','hub','Reception device · Configure Lines','primary',
      option('primary','Save primary line 4104 only'),option('shared','Save primary 4104 and Dispatch 4142')),
    {...control('applied','hub','Reception device · Actions › Apply Changes','primary',
      option('primary','Resync the primary-only assignment'),option('shared','Resync the assignment with Dispatch')),
    blockReason:(state,value)=>state.saved!==value ? 'Save the matching Reception assignment in Configure Lines before resyncing.' : undefined},
  ],
  diagnostics:[
    diagnostic('identity','hub','Confirm the target phone, user, and virtual line record',()=>
      'Selected user: Reception · device: Cisco 8851 MPP · registered. Primary: 4104. Dispatch 4142 is an existing virtual line with capacity for one more shared appearance. The Dispatch desk remains assigned.'
    ),
    diagnostic('saved-lines','hub','Read Control Hub’s saved line assignment for Reception',state=>
      'Configure Lines: primary 4104'+(state.saved==='shared' ? ', additional Dispatch virtual line 4142.' : ' only.')),
    diagnostic('device-keys','reception','Read the line keys currently visible on the registered phone',state=>
      'Cisco 8851 MPP · registered. Visible line keys: Reception 4104'+(synchronized(state) ? ' and Dispatch 4142.' : ' only.')),
    diagnostic('shared-inbound','tester','Place a new call to Dispatch extension 4142',state=>
      synchronized(state) ? 'Dispatch 4142 rings on reception and the original dispatch desk. Answer at reception: two-way audio succeeds.' :
        'The original dispatch desk rings and answers with two-way audio. The replacement reception phone shows no incoming Dispatch call.'),
    diagnostic('shared-outbound','reception','Place a fresh outbound test call from the Dispatch key',state=>
      synchronized(state) ? 'Call from the Dispatch line key succeeds with two-way audio. The test caller sees internal calling extension 4142.' :
        'The reception phone has no active Dispatch key to select for this call.'),
    diagnostic('primary-test','reception','Repeat a fresh test on primary extension 4104',()=>
      'The Reception primary extension still rings and completes a new test call with bidirectional audio.'),
    diagnostic('dispatch-test','dispatch','Answer a separate fresh call at the original Dispatch desk',()=>
      'The original Dispatch desk still receives calls for 4142. It answers a fresh call with two-way audio.'),
  ],
  checks:[
    check('diagnose','Separate healthy device registration from a missing line assignment',(_state,history)=>
      readAll(history,['identity','saved-lines','device-keys','shared-inbound','primary-test'],original),
      'Reception was online and its primary line worked. Dispatch was present on the original handset but missing from the replacement’s saved configuration and keys.',
      'Read the target device, saved configuration, and line keys. Test both extensions before saving the new assignment.'),
    check('provision','Verify the saved shared line and the targeted resync',(state,history)=>
      state.saved==='shared' && synchronized(state) && readAll(history,['saved-lines','device-keys'],pending),
      'Control Hub saved the additional Dispatch appearance while the phone still showed its old keys. A targeted resync loaded the new assignment.',
      'Save Dispatch as an additional line. Before Apply Changes, capture the saved lines and the phone’s currently loaded keys.'),
    check('calls','Verify incoming and outgoing shared calls and both original paths',(state,history)=>{
      const fresh=history.slice(history.findLastIndex(event=>event.controlId)+1);
      return state.saved==='shared' && synchronized(state) && readAll(fresh,['device-keys','shared-inbound','shared-outbound','primary-test','dispatch-test']);
    },'The replacement can answer and originate Dispatch calls. The original Dispatch desk and the Reception primary extension still work.',
    'After the resync, read the new keys and place fresh Dispatch, Reception, and reference calls.'),
  ],
  resources:[
    {label:'Webex Calling virtual line assignment and device resync',url:assignmentGuide},
    {label:'Webex Calling Apply Changes for a selected device',url:resyncGuide},
    {label:'Supported Webex Calling device models and firmware',url:'https://help.webex.com/en-us/article/qkwt4j/Supported-devices-for-Webex-Calling'},
  ],
});
