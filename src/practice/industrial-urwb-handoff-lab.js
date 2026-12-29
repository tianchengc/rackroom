import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const pilotAddress = '192.0.2.42';
const onPilotTransport = state => state.eastLead==='pilot';
const prepared = state => onPilotTransport(state) && state.handoff==='standard';

function routeEvidence(history) {
  const setup = history.findLastIndex(event => ['eastLead','handoff'].includes(event.controlId));
  const east = history.findLastIndex(event => event.controlId==='position' && event.value==='east');
  const west = history.findLastIndex(event => event.controlId==='position' && event.value==='west');
  return {setup,east,west};
}

function sampled(history,id,position,from,to) {
  return history.slice(from+1,to).some(event =>
    event.diagnosticId===id && event.state.position===position && prepared(event.state));
}

export const industrialUrwbHandoffLab = lab({
  id:'industrial-urwb-vehicle-handoff',area:'Industrial networks',
  title:'Verify a vehicle backhaul handoff between warehouse aisles',
  summary:'Connect the second infrastructure radio to the pilot transport, enable automatic Fluidity handoff, and prove the onboard telemetry path in both directions.',
  ticket:'An isolated warehouse test cart sends status messages from an Ethernet device through a Cisco Ultra-Reliable Wireless Backhaul (URWB) vehicle radio. Telemetry works in the west aisle but drops as the cart moves east. Restore the approved east infrastructure path and verify a complete west–east–west run without changing the onboard address.',
  level:'Professional',kind:'Change',minutes:12,
  constraints:[
    'This is a simulated Layer 2 Fluidity pilot with one Mesh End and two fixed infrastructure points. The pilot transport uses VLAN 220 for all its URWB units. The approved radio profiles and a single site-selected test channel are already in place.',
    'The mobile radio is an IW9165E in Vehicle mode. The fixed IW9167E radios terminate the mobile wireless link and use wired transport to the pilot Mesh End. The onboard endpoint uses Ethernet and does not associate with a Wi-Fi SSID.',
    'Use the reserved East uplink and Standard handoff for this test route. Compare radio observations with application sequences and replies at each position. The cart movement and telemetry contain no drive or safety control commands.',
  ],
  nodes:[
    node('onboard','CART-LOGGER',`Onboard Ethernet telemetry source · ${pilotAddress}`),
    node('vehicle','URWB-VEHICLE','Mobile IW9165E Mesh Point in Vehicle mode','series-wireless-catalyst-iw9165-rugged-series'),
    node('west','RADIO-WEST','Fixed IW9167E infrastructure Mesh Point','iw9167'),
    node('east','RADIO-EAST','Fixed IW9167E infrastructure Mesh Point','iw9167'),
    node('transport','PILOT-IE','Catalyst IE3400 with separate pilot and staging ports','ie3400'),
    node('mesh','MESH-END','IW9167E ending the pilot mesh and bridging telemetry to the wired service','iw9167'),
    node('collector','TELEMETRY','Wired collector that records sequences and sends application acknowledgments'),
  ],
  links:[
    link('onboard','vehicle','Onboard Ethernet'),
    {...link('vehicle','west','West aisle · Fluidity radio link'),connected:state=>state.position==='west'},
    {...link('vehicle','east','East aisle · Fluidity radio link',upIf(prepared)),connected:state=>state.position==='east'},
    link('west','transport','Wired pilot transport · VLAN 220'),
    {...link('east','transport','Ethernet carrier on isolated staging port',()=> 'degraded'),connected:state=>state.eastLead==='staging'},
    {...link('east','transport','Wired pilot transport · VLAN 220'),connected:onPilotTransport},
    link('transport','mesh','Shared Layer 2 pilot transport'),
    link('mesh','collector','Wired telemetry service'),
  ],
  controls:[
    patchCable('eastLead','east','RADIO-EAST Ethernet uplink','staging','copper',
      option('staging','PILOT-IE Gi1/3 · isolated staging jack'),
      option('pilot','PILOT-IE Gi1/4 · reserved pilot transport jack')),
    control('handoff','vehicle','URWB-VEHICLE Fluidity handoff logic','manual',
      option('manual','Manual · retains the bench selection of RADIO-WEST'),
      option('standard','Standard · automatic infrastructure selection')),
    control('position','onboard','Simulated cart position','west',
      option('west','West aisle'),option('east','East aisle, beyond usable West coverage')),
  ],
  diagnostics:[
    diagnostic('transport-check','east','Trace the East radio’s Ethernet path to the Mesh End',state=>{
      if (!state.eastLead) return 'The East uplink is unplugged. A wired path to the Mesh End is unavailable.';
      if (!onPilotTransport(state)) return 'East has Ethernet carrier on Gi1/3, but that jack is in isolated staging. Its pilot traffic does not reach the Mesh End.';
      return 'East has Ethernet carrier on Gi1/4 and reaches the Mesh End over the same VLAN 220 broadcast domain as West.';
    }),
    diagnostic('radio-state','vehicle','Check current infrastructure point and Fluidity handoff logic',state=>{
      if (state.position==='west') return `URWB-VEHICLE uses RADIO-WEST in the west aisle. Handoff logic: ${state.handoff}.`;
      if (state.handoff==='manual') return 'East is visible in the east aisle. The vehicle still has Manual handoff and does not select East when West goes beyond usable coverage.';
      if (!onPilotTransport(state)) return 'East is visible, but the laboratory mesh has no complete East path to the Mesh End. Its RF reading cannot establish that telemetry is reaching the wired network.';
      return 'URWB-VEHICLE has handed off to RADIO-EAST with Standard handoff. The session remains within the same Layer 2 Fluidity domain.';
    }),
    diagnostic('telemetry-sample','collector','Read the onboard sample and check the return acknowledgments',state=>
      state.position==='west' || prepared(state)
        ? `Collector received all 20 sequence numbers from ${pilotAddress}. The cart received all 20 application acknowledgments through ${state.position==='west' ? 'RADIO-WEST' : 'RADIO-EAST'} and the same Mesh End.`
        : 'The East sample stalls. New sequences are missing at the wired collector and the onboard logger receives no acknowledgments. Check the radio handoff and East transport separately.'),
  ],
  checks:[
    check('east-transport','Verify the prepared East transport and automatic handoff', (state,history)=>{
      const {setup}=routeEvidence(history);
      return prepared(state) && history.slice(setup+1).some(event=>event.diagnosticId==='transport-check' && prepared(event.state));
    },'The reserved East jack reaches the pilot Mesh End. The vehicle is set to automatic Standard handoff.',
    'Move East to the reserved pilot jack, select Standard handoff, and read East transport after both changes.'),
    check('east-handoff','Verify fresh radio evidence before and during the eastbound handoff',(state,history)=>{
      const {setup,east}=routeEvidence(history);
      return prepared(state) && east>setup && sampled(history,'radio-state','west',setup,east) && sampled(history,'radio-state','east',east);
    },'Recorded a Radio-West baseline and observed the vehicle handoff to Radio-East.',
    'After setup, read the vehicle radio in West. Move into East and observe the vehicle radio again.'),
    check('application','Verify the same endpoint delivered telemetry and got replies across the route',(state,history)=>{
      const {setup,east,west}=routeEvidence(history);
      return prepared(state) && state.position==='west' && east>setup && west>east &&
        sampled(history,'telemetry-sample','west',setup,east) && sampled(history,'telemetry-sample','east',east,west) &&
        sampled(history,'radio-state','west',west) && sampled(history,'telemetry-sample','west',west);
    },'The collector and onboard logger confirmed complete samples at the same address in West, in East, and after returning to West.',
    'Check application sequences and acknowledgments at each position. After moving back to West, verify the radio and application again.'),
  ],
  resources:[
    {label:'Cisco Industrial Automation Wireless Design Guide · Layer 2 Fluidity',url:'https://www.cisco.com/c/dam/en/us/td/docs/solutions/Verticals/Industrial_Automation/IA_Horizontal/IA_Wireless/Industrial-Automation-WirelessDG.pdf#page=44'},
    {label:'Cisco URWB Fluidity handoff options for IW9165 and IW9167',url:'https://www.cisco.com/c/en/us/support/docs/wireless/ultra-reliable-wireless-backhaul/223260-configure-fluidity-parameters-on.html'},
  ],
});
