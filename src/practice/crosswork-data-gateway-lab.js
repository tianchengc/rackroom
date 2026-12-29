import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const collector = '192.0.2.18';
const target = '192.0.2.40';
const reference = '192.0.2.41';
const job = 'WEST-INTERFACE-SAMPLE';
const topic = 'metro-west-capacity';
const streamAvailable = state => state.sourceRule!=='retired';
const sourceScoped = state => state.sourceRule==='collector';

function readCurrent(history,...ids) {
  const lastChange = history.findLastIndex(event => event.controlId);
  return ids.every(id => history.slice(lastChange+1).some(event => event.diagnosticId===id));
}

export const crossworkDataGatewayLab = lab({
  id:'crosswork-data-gateway-telemetry',area:'Provider automation',level:'Professional',kind:'Incident',minutes:11,
  title:'Restore a missing interface telemetry stream through Crosswork Data Gateway',
  summary:'Follow one gNMI dial-in session through the management network and prove fresh telemetry reaches its configured destination.',
  ticket:'The west edge router still forwards customer traffic, but its capacity chart has stopped updating. The Crosswork collection job was moved to a replacement Data Gateway during maintenance. Trace the source router’s counter, the collector’s session, and the external stream. Restore only the approved dial-in path and verify that the reference router remains visible.',
  constraints:[
    'The working device job uses gNMI dial-in with a sampled interface counter. Crosswork Data Gateway is the client that opens the TCP connection to the IOS XR gRPC server. TLS, credentials, the sensor path, and the Kafka destination stay as configured.',
    'The replacement gateway’s approved collection address is '+collector+'. The router’s management server is '+target+':57400 in this lab. The transport port shown is the configured port for this site.',
    'Preserve the dedicated rule for the neighboring router and the default denial for other sources. The sample interval and traffic replay are simulated.',
  ],
  nodes:[
    node('router','PE-WEST','IOS XR gNMI server and live uplink counters','n560-4-sys-e'),
    node('reference','PE-REFERENCE','Neighbor router with its independent collection rule','n560-7-sys-e'),
    node('filter','MANAGEMENT EDGE','Source-scoped gNMI access to PE-WEST'),
    node('collector','CROSSWORK DATA GATEWAY','Dial-in client running the scheduled collection job','crosswork-data-gateway'),
    node('sink','CAPACITY STREAM','Operations Kafka destination and recent interface samples'),
    node('probe','CUSTOMER PATH','Independent forwarding test through the monitored uplink'),
  ],
  links:[
    link('collector','filter','Dial-in connection initiated by Data Gateway'),
    link('filter','router','Authorized gNMI over TLS',upIf(streamAvailable)),
    link('collector','reference','Existing reference management path'),
    link('collector','sink','Configured Kafka destination'),
    link('router','probe','Independent customer data forwarding'),
  ],
  controls:[
    control('sourceRule','filter','Allowed collection source toward PE-WEST TCP 57400','retired',
      option('retired','Retired gateway address · 192.0.2.12'),
      option('collector','Approved replacement gateway · '+collector),
      option('any','Any source in the management network')),
  ],
  diagnostics:[
    diagnostic('device-counter','router','Read PE-WEST interface counters directly',()=>
      'PE-WEST reports its uplink up. During the test sample, the input octet counter advances from 18,400,000 to 19,120,000. The configured gNMI interface counter path is available on the router.'),
    diagnostic('job-status','collector','Inspect subscription and destination for the assigned job',state=>
      job+' · gNMI STREAM/SAMPLE · '+collector+' → '+target+':57400. Kafka topic: '+topic+'. '+
        (streamAvailable(state) ? 'The TLS session is established and the subscription received a current interface sample.' :
          'The TCP connection attempt times out before TLS negotiation. Check the source match along the management path.')),
    diagnostic('rule-evidence','filter','Compare the collector attempt and an unrelated source',state=>
      'Approved gateway to PE-WEST: '+(streamAvailable(state) ? 'allowed' : 'denied')+
        '. Unrelated management source to PE-WEST: '+(state.sourceRule==='any' ? 'allowed' : 'denied')+
        '. The reference rule still permits '+collector+' to '+reference+':57400.'),
    diagnostic('stream-record','sink','Find current samples for PE-WEST and PE-REFERENCE',state=>
      topic+': PE-REFERENCE has a fresh sample. '+(streamAvailable(state) ?
        'PE-WEST has a fresh sample with the expected interface label and input octet count 19,120,000.' :
        'PE-WEST has only an older sample from before the gateway move.')),
    diagnostic('customer-frames','probe','Check customer forwarding independently',()=>
      'The independent west customer circuit delivers all test frames in both directions. Its data path is carrying traffic while collector status is evaluated.'),
  ],
  checks:[
    check('dial-in','Verify the collector’s current dial-in subscription',(state,history)=>
      streamAvailable(state) && readCurrent(history,'job-status'),
      'The expected source opened the TLS session to PE-WEST and received a new interface sample.',
      'Permit the replacement collector and read the established session and new sample in the same job.'),
    check('stream-proof','Verify fresh data from the device to the capacity stream',(state,history)=>
      streamAvailable(state) && readCurrent(history,'device-counter','stream-record'),
      'The current PE-WEST counter is visible at the destination with its correct device and interface label. PE-REFERENCE also reports.',
      'Compare a current counter from the router with the sample delivered to the subscribed destination.'),
    check('scope','Confirm the rule permits only the assigned source',(state,history)=>
      sourceScoped(state) && readCurrent(history,'rule-evidence'),
      'The assigned Data Gateway can connect. An unrelated management source is denied and the reference rule still works.',
      'Use the replacement gateway address and collect a new comparison through the management edge.'),
    check('forwarding','Verify customer forwarding separately',(_state,history)=>
      readCurrent(history,'customer-frames'),
      'The customer path carries both traffic directions independently of telemetry.',
      'Run the customer traffic check after applying the final policy.'),
  ],
  resources:[
    {label:'Cisco Crosswork Data Gateway collection jobs, gNMI, and destinations',url:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/crosswork-infrastructure/7-1/AdminGuide/b_CiscoCrossworkAdminGuide_7_1/m-crosswork-data-gateway.html'},
    {label:'Cisco NCS 560 IOS XR gNMI and gRPC sessions',url:'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs560/programmability/25xx/b-programmability-cg-25xx-ncs560/grpc-session.html'},
  ],
});
