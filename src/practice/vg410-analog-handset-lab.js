import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const controlHubGuide = 'https://help.webex.com/en-us/article/nj4t084/Configure-Your-Cisco-Voice-Gateway-VG400-ATA-in-Control-Hub';
const voicePortsGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/access/vg410/software-configuration/vg410-software-config-guide/configuring-vg410-voice-ports.html';
const shippingPair = state => state.handsetLead==='shipping-pair';
const stagingPair = state => state.handsetLead==='staging-pair';
const shippingAssigned = state => state.lineAssignment==='shipping';
const serviceReady = state => shippingPair(state) && shippingAssigned(state);

function inspectedCurrent(history,...ids) {
  const lastChange = history.findLastIndex(event => event.controlId);
  return ids.every(id => history.slice(lastChange+1).some(event => event.diagnosticId===id));
}

export const vg410AnalogHandsetLab = lab({
  id:'vg410-analog-handset',area:'Voice edge and contact center',level:'Professional',kind:'Change',minutes:11,
  title:'Connect an analog shipping phone to Webex Calling',
  summary:'Move an RJ-11 lead on the voice breakout, match its physical FXS port with the Control Hub line assignment, and prove that the original reception line still works.',
  ticket:'The shipping desk is keeping its analog handset during a Webex Calling migration. The VG410 is online and Reception on extension 2400 already works. The shipping handset is connected to an unlabeled staging position and its approved workspace does not have a gateway line assigned. Move only the shipping lead and activate extension 2421.',
  constraints:[
    'Work on the labeled RJ-11 jacks at the breakout panel. The RJ-21 trunk to the gateway carries multiple analog pairs and must stay connected.',
    'Use the existing Shipping Desk workspace and leave Reception on the gateway’s first line. The shipping installation record reserves its own pair and line on this gateway.',
    'All extensions, endpoints, and calls in this ticket are simulated. Make a call in each direction and prove that the calls reach the expected handset and workspace.',
  ],
  nodes:[
    node('shipping','SHIPPING HANDSET','Analog phone and movable RJ-11 patch lead'),
    node('breakout','VOICE BREAKOUT','Labeled line jacks connected to the VG410 FXS bank'),
    node('gateway','VG410','FXS subscriber loops and Ethernet uplink','series-unified-communications-vg-series-gateways'),
    node('cloud','WEBEX CALLING','Control Hub gateway and workspace assignment','webex-calling'),
    node('reception','RECEPTION','Existing analog workspace on line 1'),
    node('probe','TEST CALLER','Authorized Webex extension for two-way call verification'),
  ],
  links:[
    {...link('shipping','breakout','RJ-11 · staging jack B03',()=> 'degraded'),connected:stagingPair},
    {...link('shipping','breakout','RJ-11 · shipping jack B02',upIf(serviceReady)),connected:shippingPair},
    link('reception','breakout','Existing pair B01'),
    link('breakout','gateway','Shared RJ-21 FXS bank · keep connected'),
    link('gateway','cloud','Ethernet and Webex Calling registration'),
    link('cloud','probe','Test Webex extension'),
  ],
  controls:[
    patchCable('handsetLead','shipping','Shipping handset RJ-11 lead','staging-pair','analog',
      option('staging-pair','B03 · staging'),option('shipping-pair','B02 · reserved')),
    control('lineAssignment','cloud','Control Hub assignment for line 2','none',
      option('none','Unassigned'),option('shipping','Shipping Desk · extension 2421'),
      option('spare','Spare Bench · extension 2499')),
  ],
  diagnostics:[
    diagnostic('wiring-map','breakout','Trace the breakout and the installation record',()=>
      'The RJ-21 bank carries the station pairs. B01 reaches FXS 0/1/0 for Reception. B02 reaches FXS 0/1/1 and is reserved for Shipping. B03 reaches FXS 0/1/2 and is used for staging. Move the shipping lead at this panel using its RJ-11 plug.'),
    diagnostic('line-map','cloud','Read the online gateway and its line assignments',state=>{
      const assignment = {none:'unassigned',shipping:'Shipping Desk, extension 2421',spare:'Spare Bench, extension 2499'}[state.lineAssignment];
      return 'VG410 is online. First assigned line → IOS XE 0/1/0 → Reception, extension 2400.\n' +
        'Control Hub line 2 → IOS XE 0/1/1 → ' + assignment + '. The staging position 0/1/2 has no configured workspace.';
    }),
    diagnostic('hook-test','gateway','Lift Shipping’s handset and observe the FXS hook state',state=>{
      if (!state.handsetLead) return 'FXS 0/1/1 and 0/1/2 remain on-hook. Shipping has no connection to the gateway.';
      if (stagingPair(state)) return 'FXS 0/1/2 at B03 goes off-hook while 0/1/1 stays on-hook. The handset is on the staging pair.';
      return 'FXS 0/1/1 at B02 goes off-hook. 0/1/2 remains on-hook. Shipping is connected to its reserved pair.';
    }),
    diagnostic('outbound-call','shipping','Dial the Webex test caller from Shipping',state=>{
      if (!shippingPair(state) || state.lineAssignment==='none') return 'No test call is established from an assigned Shipping line. Read the observed FXS port and its configured workspace.';
      if (!shippingAssigned(state)) return 'The call connects with two-way audio. The test caller sees Spare Bench, extension 2499.';
      return 'The call reaches the test caller and the caller ID is Shipping Desk, extension 2421. Both parties hear the readback.';
    }),
    diagnostic('inbound-call','probe','Dial Shipping Desk on extension 2421',state=>{
      if (!shippingAssigned(state)) return 'The Shipping workspace has no line on this gateway. The handset does not ring.';
      if (!shippingPair(state)) return 'Ringing is sent to FXS 0/1/1. Shipping’s handset is on a different pair or disconnected, so the call is unanswered.';
      return 'Ringing on FXS 0/1/1 reaches the Shipping handset. Shipping answers and both parties hear the readback.';
    }),
    diagnostic('reception-call','reception','Repeat the control call to Reception',()=>
      'Extension 2400 still rings Reception through pair B01 and FXS 0/1/0. Reception answers and both parties hear the readback.'),
  ],
  checks:[
    check('physical-pair','Verify Shipping’s off-hook event on the intended FXS port',(state,history)=>
      shippingPair(state) && inspectedCurrent(history,'hook-test'),
      'Lifting Shipping’s handset changes the hook state on FXS 0/1/1.',
      'Move the handset lead to the reserved breakout jack and observe the live hook state at the gateway.'),
    check('line-identity','Verify the active workspace on that FXS port',(state,history)=>
      shippingAssigned(state) && inspectedCurrent(history,'line-map'),
      'The online gateway maps extension 2421 to Control Hub line 2 and FXS 0/1/1.',
      'Use the Shipping Desk workspace on the assigned line and refresh the gateway’s Control Hub record.'),
    check('two-way','Verify inbound and outbound calls for Shipping',(state,history)=>
      serviceReady(state) && inspectedCurrent(history,'outbound-call','inbound-call'),
      'Shipping receives and places calls as extension 2421. Both calls confirm two-way audio.',
      'With the final cable and line assignment, collect a new call in each direction.'),
    check('reception','Verify the existing Reception line independently',(_state,history)=>
      inspectedCurrent(history,'reception-call'),
      'The existing extension 2400 remains reachable through its original pair.',
      'Repeat the control call to Reception after applying the final settings.'),
  ],
  resources:[
    {label:'Cisco Webex Control Hub VG4xx onboarding and line assignments',url:controlHubGuide},
    {label:'Cisco VG410 IOS XE voice ports and connector ranges',url:voicePortsGuide},
  ],
});
