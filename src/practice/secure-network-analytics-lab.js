import { check, control, diagnostic, healthyIf, lab, link, node, option, upIf } from './define.js';

const exporterIp = '192.0.2.14';
const transitIp = '192.0.2.65';
const collectorIp = '198.51.100.60';
const collectingPort = '2055';
const client = '10.42.12.42';
const server = '10.42.50.80';
const guest = '10.42.24.52';

const exportSource = state => state.source==='loopback' ? exporterIp : transitIp;
const exportAllowed = state => state.source==='loopback' && state.port===collectingPort;
const templateValid = state => state.record==='full';
const receivesRecords = state => exportAllowed(state) && templateValid(state);
const bothDirections = state => state.scope!=='client';
const guestMonitored = state => state.scope==='all';
const captureReady = state => receivesRecords(state) && state.scope==='app';

function observedSinceChange(history, diagnosticId, matches) {
  const lastChange = history.findLastIndex(event=>event.controlId);
  return history.slice(lastChange+1).some(event=>event.diagnosticId===diagnosticId && matches(event.state));
}

export const secureNetworkAnalyticsLab = lab({
  id:'secure-network-analytics-flow-visibility',area:'Network visibility and assurance',level:'Professional',kind:'Incident',minutes:13,
  title:'Restore two-way application visibility in Secure Network Analytics',
  summary:'Follow NetFlow from an access switch to the collector, check the template, and confirm that the approved HTTPS conversation is visible in both directions.',
  ticket:'During a campus pilot, users can reach the test application, but Secure Network Analytics shows no recent flow records for the site. Restore visibility for the pilot client and application server. Check the live HTTPS service independently. The guest segment must stay outside the pilot.',
  constraints:[
    'The analytics policy permits NetFlow v9 from Loopback0 (192.0.2.14) to 198.51.100.60 on UDP 2055. Keep the existing telemetry ACL and collector listener in place.',
    'The client is on Gi1/0/12 and the server-facing handoff is Gi1/0/48. The request enters on the client port, and the reply enters on the server-facing handoff. Gi1/0/24 serves Guest and is out of scope.',
    'The switch is licensed for full Flexible NetFlow. Two record profiles are staged. The collector requires IP addresses, transport ports, IP protocol, byte and packet counts, and flow start and end timestamps. Both profiles include ingress ifIndex, which the site inventory maps to port names.',
    'Each inspection uses a fresh simulated interval with one pilot HTTPS test and one Guest probe.',
  ],
  nodes:[
    node('client','PILOT CLIENT','HTTPS probe on Gi1/0/12'),
    node('switch','CAMPUS C9300','Ingress flow monitors, NetFlow v9 record, and exporter','c9300'),
    node('server','PILOT SERVER','HTTPS application on the routed server-facing handoff'),
    node('guest','GUEST SEGMENT','Ordinary traffic on Gi1/0/24 outside the pilot'),
    node('gate','TELEMETRY ACL','Approved source and UDP listener path'),
    node('collector','FLOW COLLECTOR','NetFlow intake, template validation, and storage','secure-network-analytics'),
    node('manager','ANALYTICS MANAGER','Flow search by application endpoints and time window','secure-network-analytics'),
  ],
  links:[
    link('client','switch','Gi1/0/12 · request ingress'),
    link('switch','server','Gi1/0/48 · reply ingress'),
    link('guest','switch','Gi1/0/24 · excluded from pilot'),
    link('switch','gate','Routed NetFlow v9 export',healthyIf(exportAllowed)),
    link('gate','collector','Approved telemetry datagrams',upIf(exportAllowed)),
    link('collector','manager','Analytics query path'),
  ],
  controls:[
    control('source','switch','NetFlow export source','transit',option('transit','Routed transit interface · 192.0.2.65'),
      option('loopback','Loopback0 · 192.0.2.14')),
    control('port','switch','Export destination UDP port','4739',option('4739','UDP 4739 · previous collector profile'),
      option(collectingPort,'UDP 2055 · current collector listener')),
    control('record','switch','NetFlow v9 record profile','lite',option('lite','APP-FLOW-LITE · address, port, protocol, packet count, and time'),
      option('full','APP-FLOW-FULL · includes byte and packet counts')),
    control('scope','switch','Interfaces with an input flow monitor','client',option('client','Gi1/0/12 only · client request ingress'),
      option('app','Gi1/0/12 and Gi1/0/48 · both application ingress points'),
      option('all','Application ingress points and Gi1/0/24 · includes Guest')),
  ],
  diagnostics:[
    diagnostic('https-probe','client','Open a fresh HTTPS request',()=>
      `GET https://${server}/health → 200 OK\nRequest and response traverse the existing production interfaces. The analytics collector is off the forwarding path.`),
    diagnostic('exporter','switch','Read the exporter and monitor assignments',state=>{
      const assignments = ['Gi1/0/12 input'];
      if (bothDirections(state)) assignments.push('Gi1/0/48 input');
      if (guestMonitored(state)) assignments.push('Gi1/0/24 input');
      return `NetFlow v9 exporter reports datagrams sent from ${exportSource(state)} to ${collectorIp}:${state.port}.\nActive monitor assignments: ${assignments.join(', ')}.\nA sent counter measures export from the switch. Check intake at the collector to prove receipt.`;
    }),
    diagnostic('udp-path','gate','Check exporter traffic against the telemetry ACL',state=>
      `${exportAllowed(state) ? 'Permitted' : 'Denied'}: ${exportSource(state)} → ${collectorIp} UDP ${state.port}.\nExpected: ${exporterIp} → ${collectorIp} UDP ${collectingPort}.`),
    diagnostic('template-capture','collector','Inspect received export packets and template fields',state=>{
      if (!exportAllowed(state)) return 'No pilot NetFlow datagrams reached the collector in this interval. Check the source and destination port on the telemetry path.';
      if (!templateValid(state)) return `NetFlow v9 reaches UDP ${collectingPort}. The template describes eight of the nine required fields. Byte count is missing, so the collector discards the associated data records.`;
      return `NetFlow v9 reaches UDP ${collectingPort} from ${exporterIp}. The template includes both counters, both timestamps, both addresses, both transport ports, and the IP protocol. The collector accepts the records and reads the ingress ifIndex.`;
    }),
    diagnostic('flow-search','manager','Find both directions of the pilot HTTPS test',state=>{
      if (!receivesRecords(state)) return 'No decoded pilot records in the current search window.';
      const request = `Request · ${client}:51514 → ${server}:443 · TCP · Gi1/0/12 input · 7 packets · 1,048 bytes`;
      const reply = `Reply · ${server}:443 → ${client}:51514 · TCP · Gi1/0/48 input · 6 packets · 1,732 bytes`;
      return `${request}\n${bothDirections(state) ? reply : 'No reply record in this search. The client probe still receives the response.'}`;
    }),
    diagnostic('guest-search','manager','Check for records from the out-of-scope Guest test',state=>{
      if (!receivesRecords(state)) return 'No pilot records are being decoded. An empty search cannot verify monitoring scope yet.';
      return guestMonitored(state) ? `The collector ingested an unintended record from Guest ${guest} on Gi1/0/24.`
        : `The Guest test sent traffic from ${guest}. No records from Gi1/0/24 were captured in the pilot window.`;
    }),
  ],
  checks:[
    check('delivery','Prove that the approved export reaches the collector',(state,history)=>exportAllowed(state) &&
      observedSinceChange(history,'udp-path',exportAllowed) && observedSinceChange(history,'template-capture',exportAllowed),
      'The telemetry ACL and a fresh capture agree on the permitted exporter and destination.',
      'Check the telemetry ACL and collector intake using the final exporter settings.'),
    check('template','Verify that the collector decodes the record',(state,history)=>receivesRecords(state) &&
      observedSinceChange(history,'template-capture',receivesRecords),
      'The collector accepted records with the complete template.',
      'Inspect the v9 template at the collector after selecting the complete record profile.'),
    check('conversation','Find the request and reply in flow search',(state,history)=>receivesRecords(state) && bothDirections(state) &&
      observedSinceChange(history,'flow-search',sample=>receivesRecords(sample) && bothDirections(sample)),
      'The manager can find both directions of the pilot HTTPS session.',
      'Monitor the ingress point for each direction and repeat the flow search.'),
    check('scope','Keep Guest outside collection',(state,history)=>captureReady(state) &&
      observedSinceChange(history,'guest-search',captureReady),
      'Guest traffic stays outside the two approved monitor assignments.',
      'Limit the monitor to the application ports and search for fresh Guest records with intake working.'),
    check('service','Verify the live HTTPS path independently',(state,history)=>
      observedSinceChange(history,'https-probe',()=>true),
      'The pilot client received a fresh HTTPS response on the production path.',
      'Run the client’s HTTPS probe after the final telemetry change.'),
  ],
  resources:[
    {label:'Cisco Secure Network Analytics NetFlow/IPFIX ingest troubleshooting',url:'https://www.cisco.com/c/en/us/support/docs/security/secure-network-analytics-flow-collector-4300/222009-troubleshoot-netflow-ipfix-telemetry-ing.html'},
    {label:'Cisco Catalyst 9000 Flexible NetFlow configuration and verification',url:'https://www.cisco.com/c/en/us/support/docs/switches/catalyst-9300-series-switches/218311-configure-and-verify-netflow-avc-and-e.html'},
  ],
});
