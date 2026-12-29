import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const receiver = 'metrics-collector.example:8088';
const pilot = 'EDGE-HUB-FAC-01';
const metricIndex = 'facilities-data';
const onMonitoringNet = state => state.uplink==='monitoring';
const canDeliver = state => onMonitoringNet(state) && state.egress!=='deny';

function readSinceChange(history,...ids) {
  const lastChange = history.findLastIndex(event => event.controlId);
  return ids.every(id => history.slice(lastChange+1).some(event => event.diagnosticId===id));
}

const setupGuide = 'https://help.splunk.com/en/splunk-cloud-platform/ot-intelligence/administer-splunk-edge-hub-os/2.6/get-started/installation-and-configuration-overview-for-splunk-edge-hub-os';

export const splunkEdgeHubTelemetryLab = lab({
  id:'splunk-edge-hub-telemetry',area:'Service observability',level:'Professional',kind:'Change',minutes:11,
  title:'Commission wired sensor telemetry from a Splunk Edge Hub',
  summary:'Move the Ethernet lead to the monitoring network, enable a scoped path to HTTP Event Collector, and match a fresh local temperature sample with the correct Splunk metrics series.',
  ticket:'Facilities installed a Splunk Edge Hub for a storeroom monitoring pilot. The device displays environmental readings, but the pilot never reported a fresh room temperature to Splunk. Move its lead from the commissioning network to the production monitoring jack and authorize the approved collector path. Verify the sample from the device through the searchable metric.',
  constraints:[
    'The existing USB-C adapter powers the hub during the move. Keep it connected. Wi-Fi is disabled for this wired pilot.',
    'The production monitoring jack uses VLAN 507 with the approved DHCP reservation for EDGE-HUB-FAC-01. The staging network has no route to the private collector.',
    'The hub is already registered. Its approved collector, TLS trust, HEC token, and Splunk metrics index are in place. Restrict the pilot’s egress to its reserved address and the approved collector using TCP 8088. Other hubs and management traffic use existing paths.',
    'Readings and requests in this training ticket are simulated. A fresh sampling check represents one complete local reading, collection, and indexing interval.',
  ],
  nodes:[
    node('hub','EDGE-HUB-FAC-01','Splunk Edge Hub running on its adapter with a wired uplink','support-observability-edge-hub'),
    node('staging','COMMISSIONING JACK','VLAN 506 with a local management path'),
    node('monitoring','MONITORING JACK','Approved VLAN 507 and pilot reservation','ie-3400-8t2s-e'),
    node('edge','FACILITIES FIREWALL','Scoped egress between the monitoring network and collector','sf1200'),
    node('hec','HTTP EVENT COLLECTOR','Private Splunk Enterprise receiver with an existing pilot token','support-observability-enterprise'),
    node('search','SPLUNK METRICS','Search and Reporting using the facilities-data index','support-observability-enterprise'),
    node('comparison','EDGE-HUB-FAC-02','Neighboring sensor with its own approved collector path'),
  ],
  links:[
    {...link('hub','staging','Ethernet · commissioning VLAN 506',()=> 'degraded'),connected:state=>state.uplink==='staging'},
    {...link('hub','monitoring','Ethernet · monitoring VLAN 507'),connected:onMonitoringNet},
    link('monitoring','edge','Pilot address reservation'),
    link('edge','hec','HTTPS metrics ingestion · TCP 8088',upIf(canDeliver)),
    link('hec','search','Metrics indexing'),
    link('comparison','hec','Existing neighbor path'),
  ],
  controls:[
    patchCable('uplink','hub','Edge Hub Ethernet uplink','staging','copper',
      option('staging','J06 · commissioning'),option('monitoring','J07 · monitoring')),
    control('egress','edge','Firewall rule for the pilot sensor','deny',
      option('deny','Keep the pilot HEC session denied'),
      option('collector','Pilot address to approved HEC receiver · TCP 8088'),
      option('any','Pilot address to any destination · TCP 8088')),
  ],
  diagnostics:[
    diagnostic('local-sample','hub','Read the onboard air temperature sample',()=>
      pilot+' displays a fresh onboard room temperature of 24.7 °C. The USB-C adapter kept the hub powered. This observation is available locally.'),
    diagnostic('wired-status','hub','Inspect Ethernet, address, and gateway',state=>{
      if (!state.uplink) return 'Ethernet is down. The display and onboard sensor remain powered over USB-C.';
      if (!onMonitoringNet(state)) return 'Ethernet is up on J06. The device received a staging address on VLAN 506 and has no route to the private collector.';
      return 'Ethernet is up on J07. VLAN 507 assigned the reserved pilot address 192.0.2.71 and the expected monitoring gateway.';
    }),
    diagnostic('hec-delivery','hec','Check a fresh request from the registered hub',state=>{
      if (!onMonitoringNet(state)) return 'No request from the pilot reached the private HEC receiver. Verify the Ethernet path first.';
      if (!canDeliver(state)) return 'The hub reached the monitoring gateway. The firewall logged a deny for the TCP 8088 session to the approved collector.';
      return 'The registered hub contacted '+receiver+' over TLS. HEC accepted the pilot measurement for '+metricIndex+'. Search for the indexed result.';
    }),
    diagnostic('indexed-sample','search','Find the current temperature from the pilot hub',state=>
      canDeliver(state) ? 'A current temperature series in '+metricIndex+' reports 24.7 °C for '+pilot+
        ', matching the device reading in this sampling window.' :
        'The search only finds an old commissioning value for '+pilot+'. No current sample arrived in this sampling window.'),
    diagnostic('scope-test','edge','Compare the approved target, unrelated target, and neighbor',state=>{
      const approved = canDeliver(state) ? 'allowed' : 'unavailable';
      const unrelated = onMonitoringNet(state) && state.egress==='any' ? 'allowed' : 'denied';
      return 'Pilot → '+receiver+': '+approved+'. Pilot → alternate collector on TCP 8088: '+unrelated+
        '. The existing neighboring hub still reports on its original path.';
    }),
  ],
  checks:[
    check('monitoring-network','Verify the approved wired path and a live local measurement',(state,history)=>
      onMonitoringNet(state) && readSinceChange(history,'local-sample','wired-status'),
      'The hub is on its reserved wired monitoring address and its onboard sensor produced a fresh measurement.',
      'Move the lead to the monitoring jack. Refresh both the Ethernet status and the local reading after the final change.'),
    check('ingestion','Verify HEC acceptance and the matching indexed value',(state,history)=>
      canDeliver(state) && readSinceChange(history,'hec-delivery','indexed-sample'),
      'The registered hub delivered a current measurement securely. Splunk indexed the matching temperature for the expected hub.',
      'Trace a new HEC request and then search for the corresponding sample from this hub in the metrics index.'),
    check('scope','Verify the egress scope and the existing neighbor',(state,history)=>
      canDeliver(state) && state.egress==='collector' && readSinceChange(history,'scope-test'),
      'Only the approved collector path is available to the pilot. The neighboring hub continues reporting.',
      'Limit the pilot destination to the approved collector and repeat the comparison traffic checks.'),
  ],
  resources:[
    {label:'Splunk Edge Hub OS setup and sensor data collection',url:setupGuide},
    {label:'Splunk Edge Hub Ethernet network settings',url:'https://help.splunk.com/en/splunk-cloud-platform/ot-intelligence/administer-splunk-edge-hub-os/2.6/configure-network-settings/configure-your-edge-hub-ethernet-network'},
    {label:'Splunk Edge Hub metrics indexes and sensor data',url:'https://help.splunk.com/en/splunk-cloud-platform/ot-intelligence/administer-splunk-edge-hub-os/2.0/get-started/create-indexes-for-splunk-edge-hub-os'},
  ],
});
