import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const operationsIndex = 'netops';
const labIndex = 'netops_lab';
const sourcetype = 'cisco:ios';
const sources = {
  'pilot-event': {host:'ASW-FLOOR3',address:'192.0.2.31',port:'GigabitEthernet1/0/24',sequence:4200},
  'bench-event': {host:'ASW-BENCH',address:'192.0.2.32',port:'GigabitEthernet1/0/23',sequence:7100},
};

function eventIndex(policy,id) {
  if (policy==='all-default' || (policy==='pilot-default' && id==='pilot-event')) return operationsIndex;
  return labIndex;
}

function eventCount(history,id) {
  return history.filter(event => event.diagnosticId===id).length;
}

function sequenceFor(id,count) {
  return String(sources[id].sequence + count).padStart(6,'0');
}

function latestEvent(history,id) {
  const position = history.findLastIndex(event => event.diagnosticId===id);
  if (position===-1) return null;
  const policy = history[position].state.indexPolicy;
  return {
    sequence:sequenceFor(id,eventCount(history,id)),
    index:eventIndex(policy,id),
    position,
    current:position > history.findLastIndex(event => event.controlId==='indexPolicy'),
  };
}

function observedNewestEvent(history,probeId,expectedIndex,...observations) {
  const probe = latestEvent(history,probeId);
  if (!probe?.current || probe.index!==expectedIndex) return false;
  return observations.every(id => history.findLastIndex(event => event.diagnosticId===id)>probe.position);
}

function tracedInitialEvent(history) {
  let start = 0;
  return history.some((event,index)=>{
    if (event.controlId==='indexPolicy') start = index+1;
    if (!['collector-trace','dashboard-search'].includes(event.diagnosticId) || event.state.indexPolicy!=='both-lab') return false;
    return observedNewestEvent(history.slice(start,index+1),'pilot-event',labIndex,'collector-trace','dashboard-search');
  });
}

function generateEvent(id,history) {
  const {host,address,port} = sources[id];
  const sequence = sequenceFor(id,eventCount(history,id)+1);
  return `${host} · syslog source ${address} · synchronized clock. The lab generated a link-up message on the isolated test port.\n` +
    `${sequence}: ${host}: %LINK-3-UPDOWN: Interface ${port}, changed state to up\n` +
    'The local buffer records the event. The next observation can trace this sequence to the collector.';
}

function eventFields(id,event) {
  const {host,port} = sources[id];
  return `Sequence ${event.sequence} · index=${event.index} · host=${host} · sourcetype=${sourcetype} · ${port}`;
}

export const splunkNetworkLogsLab = lab({
  id:'splunk-network-log-pipeline',area:'Service observability',level:'Professional',kind:'Incident',minutes:11,
  title:'Restore a Cisco switch’s events to the Splunk network dashboard',
  summary:'Trace a switch event through the syslog collector and Splunk indexing, repair one device’s index assignment, and verify the bench switch stays in its lab index.',
  ticket:'ASW-FLOOR3 was moved from the bench to Floor 3. Its Cisco IOS XE syslog is missing from the network operations dashboard after the move. Follow a test event from its local buffer to Splunk. Restore the production switch to the approved network index and keep ASW-BENCH in the lab index.',
  constraints:[
    'The scenario uses generated link events on isolated test ports. Do not change switch logging, transport, Splunk search roles, or the dashboard search.',
    'Splunk Connect for Syslog (SC4S) listens for syslog and forwards structured events to the Splunk HTTP Event Collector (HEC). HEC accepts both approved indexes in this deployment. SC4S classifies Cisco IOS XE events as cisco:ios.',
    'Before changing the collector, generate a Floor 3 event and trace the same sequence at the collector and dashboard. The dashboard reads netops. The restricted bench switch belongs in netops_lab. Generate fresh events from both switches after the change.',
  ],
  nodes:[
    node('pilot','ASW-FLOOR3','Promoted Catalyst 9300 running IOS XE','c9300-24t'),
    node('bench','ASW-BENCH','Cisco bench switch with a continuing lab index assignment','c9300-24t'),
    node('collector','SC4S COLLECTOR','Syslog ingestion, Cisco classification, and source-specific Splunk metadata','splunk-sc4s'),
    node('splunk','SPLUNK ENTERPRISE','HTTP Event Collector and authorized index search','support-observability-enterprise'),
    node('dashboard','NETWORK OPS DASHBOARD','Operational search limited to the netops index'),
  ],
  links:[
    link('pilot','collector','IOS XE syslog · UDP 514'),
    link('bench','collector','IOS XE syslog · UDP 514'),
    link('collector','splunk','Structured events · HEC over HTTPS'),
    link('splunk','dashboard','Filter for the production network index',healthyIf(state=>eventIndex(state.indexPolicy,'pilot-event')===operationsIndex)),
  ],
  controls:[
    control('indexPolicy','collector','SC4S source-specific index overrides','both-lab',
      option('both-lab','Keep the lab override for both switches'),
      option('pilot-default','Remove the Floor 3 override and keep the bench override'),
      option('all-default','Remove the lab override for both switches')),
  ],
  diagnostics:[
    diagnostic('pilot-event','pilot','Generate a numbered Floor 3 link event',(_state,history)=>generateEvent('pilot-event',history)),
    diagnostic('bench-event','bench','Generate a numbered bench comparison event',(_state,history)=>generateEvent('bench-event',history)),
    diagnostic('index-policy','collector','Inspect Cisco classification and source exceptions',state=>
      'The cisco_ios log path sets sourcetype=cisco:ios and defaults to index=netops. The active source overrides produce:\n' +
      `192.0.2.31 · ASW-FLOOR3 → ${eventIndex(state.indexPolicy,'pilot-event')}\n` +
      `192.0.2.32 · ASW-BENCH → ${eventIndex(state.indexPolicy,'bench-event')}`),
    diagnostic('collector-trace','collector','Trace the latest Floor 3 sequence through SC4S',(_state,history)=>{
      const event = latestEvent(history,'pilot-event');
      if (!event) return 'Generate a numbered Floor 3 link event before tracing it at SC4S.';
      const snapshot = event.current ? '' : '\nThis event passed through the previous collector policy. Generate another Floor 3 event to test the current policy.';
      return `The collector received the datagram from 192.0.2.31 on UDP 514. ${eventFields('pilot-event',event)}.\n` +
        'Splunk HEC returned HTTP 200 for delivery. The destination index is included in the event metadata.' + snapshot;
    }),
    diagnostic('dashboard-search','dashboard','Search the production dashboard for the Floor 3 sequence',(_state,history)=>{
      const event = latestEvent(history,'pilot-event');
      if (!event) return 'Generate a Floor 3 event first so the search has a test sequence to match.';
      const search = `index=${operationsIndex} host=ASW-FLOOR3 sourcetype=${sourcetype} "${event.sequence}:"`;
      if (event.index!==operationsIndex) return search + '\n0 results for this sequence in the dashboard’s index.';
      return search + '\n' + eventFields('pilot-event',event) + (event.current ? '\nThe current Floor 3 event is visible in the network dashboard.' :
        '\nThis match is from an earlier collector configuration. Generate a fresh Floor 3 event.');
    }),
    diagnostic('indexed-events','splunk','Compare the latest test events across both authorized indexes',(_state,history)=>{
      const rows = Object.keys(sources).map(id=>{
        const event = latestEvent(history,id);
        if (!event) return `${sources[id].host}: generate a test event for this switch.`;
        return eventFields(id,event) + (event.current ? '' : ' · captured under earlier policy');
      });
      return `Troubleshooting search includes ${operationsIndex} and ${labIndex}.\n` + rows.join('\n');
    }),
  ],
  checks:[
    check('baseline','Show why the original event missed the network dashboard',(_state,history)=>tracedInitialEvent(history),
      'The original numbered event reached HEC successfully as cisco:ios in netops_lab. The dashboard searched netops.',
      'With both original overrides in place, generate a Floor 3 event, trace it at SC4S, and search for the same sequence in the dashboard before applying the fix.'),
    check('production-event','Verify a fresh Floor 3 event from collector to dashboard',(state,history)=>
      eventIndex(state.indexPolicy,'pilot-event')===operationsIndex &&
      observedNewestEvent(history,'pilot-event',operationsIndex,'collector-trace','indexed-events','dashboard-search'),
      'The new event matched the expected sequence and switch identity, landed in netops as cisco:ios, and appeared in the production dashboard.',
      'Apply the correct Floor 3 index policy. Generate a new event, then trace it at SC4S and search for it in Splunk and the dashboard.'),
    check('bench-scope','Verify the bench event remains outside the production index',(state,history)=>
      eventIndex(state.indexPolicy,'bench-event')===labIndex && observedNewestEvent(history,'bench-event',labIndex,'indexed-events'),
      'A fresh event from ASW-BENCH is searchable in netops_lab with its original identity and sourcetype.',
      'Keep the source-specific lab override for ASW-BENCH, generate a fresh comparison event, and search both indexes for it.'),
  ],
  resources:[
    {label:'Cisco Catalyst 9300 IOS XE system logging verification',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-17/command_reference/b_1717_9300_cr/tracing.html'},
    {label:'Splunk Connect for Syslog Cisco IOS source and default index',url:'https://splunk.github.io/splunk-connect-for-syslog/main/sources/vendor/Cisco/cisco_ios/'},
    {label:'Splunk Connect for Syslog metadata and source overrides',url:'https://splunk.github.io/splunk-connect-for-syslog/main/configuration/'},
    {label:'Splunk HTTP Event Collector index metadata and permitted indexes',url:'https://help.splunk.com/en/splunk-enterprise/get-data-in/collect-http-event-data/set-up-and-use-http-event-collector-with-configuration-files'},
  ],
});
