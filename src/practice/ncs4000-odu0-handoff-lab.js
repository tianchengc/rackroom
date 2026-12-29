import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const hardware = 'https://www.cisco.com/c/en/us/td/docs/routers/ncs4000/16_slot/hig/guide/b-ncs4000-hig/ncs4016-install-cards.html';
const circuits = 'https://www.cisco.com/c/en/us/td/docs/routers/ncs4000/software/configure/guide/configurationguide/configure-circuits-ctc.html';
const cliReference = 'https://www.cisco.com/c/en/us/td/docs/routers/ncs4000/software/reference/guide/otncommandreferenceguide/cross-connect-commands.html';
const original = '5';
const approved = '6';
const staging = '7';
const reference = '8';
const readout = {'show xconnect 420':'mapping','show xconnect 421':'reference-map','show xconnect all':'crossconnects'};
const carrier = state => state.lead!==null;
const forwarding = state => carrier(state) && state.mapping!=='empty' && state.lead===state.mapping;
const authorized = state => forwarding(state) && state.lead===approved;
const observed = (history,...ids) => ids.every(id=>history.some(event=>event.diagnosticId===id));
const fresh = history => history.slice(history.findLastIndex(event=>event.controlId)+1);

export const ncs4000Odu0HandoffLab = lab({
  id:'ncs4000-odu0-handoff',area:'Installed optical transport',level:'Professional',kind:'Incident',minutes:13,
  title:'Restore a Gigabit client over a healthy NCS 4000 OTN trunk',
  summary:'Follow a low-rate client from its optical port through a local ODU0 cross-connect and confirm that the shared OTU4 trunk stays in service.',
  ticket:'The dispatch circuit lost service after its west client lead was moved off a faulty optic. Ethernet carrier is now up on a staging port. An unaffected metering circuit still passes over the same OTU4 trunk. Recover dispatch on the reserved west client port without touching the trunk or east site.',
  constraints:[
    `The west NCS 4016 low-rate card has qualified 1 GbE optics in ports ${approved} and ${staging}. Only port ${approved} is assigned to dispatch. The far-end mapping and the existing ODU0 in the OTU4 are already provisioned.`,
    `The only software scope is the local dispatch permanent connection (ID 420). The alternate port ${staging} is staging. The metering subchannel (ID 421) and its client port ${reference} are in production.`,
    'The common optical span and both trunk ports stay in service. Verify the new cross-connect, a bidirectional dispatch test, and a fresh metering reading.',
  ],
  nodes:[
    node('dispatch','DISPATCH CLIENT','West 1 GbE access circuit at the fiber panel'),
    node('west-card','WEST LOW-RATE CARD','NCS4K-24LR-O-S · SFP client ports','ncs4k-24lr-o-s'),
    node('west','WEST NCS 4016','Local permanent ODU cross-connect and NCS 4000 console','ncs4016-sa-ac'),
    node('trunk','SHARED OTU4 TRUNK','100G-class OTN transport on two matching CPAK line interfaces','ncs4k-2h-o-k'),
    node('east','EAST NCS 4009','Fixed dispatch and metering endpoints on the remote node','ncs4009-sa-ac'),
    node('service','DISPATCH SERVICE','Replays a new service record in both directions'),
    node('meter','METERING REFERENCE','Separate ODU0 subchannel on the same OTU4'),
  ],
  links:[
    {...link('dispatch','west-card','1 GbE duplex SFP client patch',upIf(carrier)),connected:carrier},
    link('west-card','west','West client ODU0 and local backplane',upIf(forwarding)),
    link('west','trunk','Shared OTU4 framing and separate ODU0 subchannels'),
    link('trunk','east','In-service duplex optical span'),
    link('east','service','Existing east dispatch client port',upIf(forwarding)),
    link('east','meter','Protected metering subchannel'),
  ],
  consoles:{west:{
    label:'IOS XR',hint:'show xconnect 420',
    openSession(_hostname,api){
      return {prompt:()=> 'WEST-4016#',interpret(command){
        if (command==='?' || command==='help') return Object.keys(readout).join('\n');
        if (Object.hasOwn(readout,command)) return api.inspect(readout[command]);
        return '% This console reads cross-connects. Use the CTC control to change connection 420.';
      }};
    },
  }},
  controls:[
    patchCable('lead','west-card','Dispatch duplex LC lead · west client end',staging,'fiber',
      option(approved,`Port ${approved} · reserved dispatch SFP`),option(staging,`Port ${staging} · staging SFP`)),
    {...control('mapping','west','CTC permanent connection 420 · local client ODU0',original,
      option(original,`Port ${original} · retired client mapping`),option('empty','Remove failed 420 mapping'),
      option(approved,`Port ${approved} · reserved dispatch endpoint`),option(staging,`Port ${staging} · staging endpoint`),
      option(reference,`Port ${reference} · metering endpoint in use`)),
    blockReason:(state,value)=>{
      if (value===reference) return 'The metering ODU0 is already assigned to connection 421. Keep its endpoints in service.';
      if (value===original) return 'The old client optic was retired. Use the reserved client endpoint in the approved patch plan.';
      if (value!=='empty' && state.mapping!=='empty') return 'Remove the old connection 420 before creating its replacement local mapping.';
      return '';
    }},
  ],
  diagnostics:[
    diagnostic('client','west-card','Compare the active 1 GbE port with the dispatch patch plan',state=>
      `${carrier(state) ? `The dispatch lead has 1 GbE carrier on port ${state.lead}.` : 'The dispatch lead is unplugged.'} Patch plan: dispatch ${approved}, isolated staging ${staging}, live metering ${reference}.`),
    diagnostic('mapping','west','Read the local cross-connect for dispatch',dispatchMapping),
    diagnostic('reference-map','west','Read the local cross-connect for metering',meteringMapping),
    diagnostic('crossconnects','west','Compare both client mappings on the same trunk',state=>`${dispatchMapping(state)}\n${meteringMapping()}`),
    diagnostic('trunk','trunk','Read the shared OTU4 framing and errors',()=>
      'The OTU4 trail is in frame at both ends. A new interval reports no loss of frame and no uncorrectable FEC blocks. Both higher-order endpoints remain in service.'),
    diagnostic('east','east','Read the fixed remote service mapping',()=>
      'An existing ODU0 on the trunk terminates at the assigned dispatch client. A separate lower-order ODU0 on the same trunk carries metering.'),
    diagnostic('dispatch','service','Send new dispatch records in both directions',state=>forwarding(state)
      ? `Both new records arrive. The west endpoint uses client port ${state.lead}${authorized(state) ? ' in the approved circuit plan.' : ' in staging. The assigned dispatch endpoint is still pending.'}`
      : 'The east receiver gets no new dispatch record. West client carrier and OTU4 line health alone cannot prove an ODU0 path.'),
    diagnostic('meter','meter','Read a new metering record on the neighboring subchannel',()=>
      'The collector receives a fresh metering record through connection 421 on the same OTU4 trunk.'),
  ],
  checks:[
    check('isolate','Isolate the failed mapping from healthy client carrier and line framing',(_state,history)=>{
      const initial = history.filter(event=>event.state?.lead===staging && event.state.mapping===original);
      return observed(initial,'client','trunk','east','dispatch','meter') &&
        (observed(initial,'mapping','reference-map') || observed(initial,'crossconnects'));
    },'The client has carrier in staging. Connection 420 still points to the retired port while the remote mapping, trunk, and metering are healthy.',
    'Before moving the lead or changing the mapping, compare the west patch, both connections, the trunk and east mapping, and both service results.'),
    check('mapping','Verify the approved west client and local ODU0 mapping',(state,history)=>{
      const readings = fresh(history);
      return authorized(state) && observed(readings,'client','trunk') &&
        (observed(readings,'mapping','reference-map') || observed(readings,'crossconnects'));
    },'West dispatch carrier and connection 420 now use the reserved client port. Connection 421 and shared OTU4 framing are healthy.',
    'Move the LC lead to the reserved west port and replace only connection 420. Refresh carrier, both mappings, and the shared line reading.'),
    check('service','Verify dispatch in both directions and live metering',(state,history)=>
      authorized(state) && observed(fresh(history),'dispatch','meter'),
    'Dispatch records pass in both directions and the metering collector receives a fresh record on the shared trunk.',
    'After the final change, send new dispatch records and collect a new reading from metering.'),
  ],
  resources:[{label:'Cisco NCS 4000 low-rate and CPAK line cards',url:hardware},
    {label:'Cisco Transport Controller circuit and permanent connection workflow',url:circuits},
    {label:'Cisco IOS XR cross-connect commands',url:cliReference}],
});

function dispatchMapping(state) {
  if (state.mapping==='empty') return 'Connection 420: no local permanent cross-connect.';
  return `Connection 420: client ODU0 on west port ${state.mapping} → dispatch ODU0 on shared OTU4. Data plane programmed. ${forwarding(state) ? 'West client carrier aligns with this cross-connect.' : 'West dispatch lead is outside this mapping.'}`;
}

function meteringMapping() {
  return `Connection 421: west client port ${reference} ODU0 → metering ODU0 on the same OTU4. Data plane programmed and in service.`;
}
