import { check, control, diagnostic, lab, link, node, option } from './define.js';

const service = 'VIDEO-725';
const comparison = 'INVENTORY-552';
const videoProfile = 'Metro-Video-SLA';
const standardProfile = 'Metro-Standard-SLA';
const profiles = {
  standard: { name:standardProfile, maxRoundTripMs:35, maxDirectionalLoss:2 },
  video: { name:videoProfile, maxRoundTripMs:12, maxDirectionalLoss:.5 },
};
const y1731 = { roundTripMs:25.8, variationMs:2.1, westToEastLoss:.9, eastToWestLoss:0 };
const customerFrames = { sent:10000, westToEast:9910, eastToWest:10000, roundTripMs:26.2 };
const hasPerformanceMonitoring = state => state.level==='advanced';

function symptoms(state) {
  if (!hasPerformanceMonitoring(state)) return [];
  const {maxRoundTripMs,maxDirectionalLoss} = profiles[state.profile];
  const rows = [];
  if (y1731.roundTripMs>maxRoundTripMs) {
    rows.push(`Latency-RT ${y1731.roundTripMs} ms exceeds ${maxRoundTripMs} ms.`);
  }
  if (y1731.westToEastLoss>maxDirectionalLoss) {
    rows.push(`PktLoss-SD (WEST to EAST) ${y1731.westToEastLoss}% exceeds ${maxDirectionalLoss}%.`);
  }
  return rows;
}

function currentEvidence(history,...ids) {
  const lastChange = history.findLastIndex(event=>event.controlId);
  return ids.every(id=>history.slice(lastChange+1).some(event=>event.diagnosticId===id));
}

const serviceGuide = 'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/crosswork-network-controller/7-2/ServiceHealthGuide/bk-crosswork-network-controller-7-2-service-health-guide/';

export const crossworkServiceHealthLab = lab({
  id:'crosswork-service-health-probe',area:'Provider automation',level:'Professional',kind:'Incident',minutes:11,
  title:'Expose a missed metro Ethernet SLA breach in Crosswork',
  summary:'Compare up cross-connects with directional customer loss. Correct Service Health coverage for one circuit and verify that the proper thresholds detect the breach.',
  ticket:`A video customer reports intermittent stutter over ${service}, a point-to-point Layer 2 VPN. Its Crosswork VPN Services row is Good. Determine whether forwarding is completely down or degraded, then make Crosswork show the current performance problem. Only monitoring changes are authorized. Collect evidence to hand the forwarding issue to the transport team.`,
  constraints:[
    `${service} uses two onboarded IOS XR provider edges. The service has a supported Y.1731 probe intent and pre-existing maintenance endpoints at both edges. ${comparison} uses the same routers with its own attachment circuits.`,
    `The approved provider SLA profile for ${service} is ${videoProfile}. ${standardProfile} is for ordinary inventory services. The profiles are already installed. Change only the video service’s Monitoring level and Configuration profile.`,
    'Leave routing, cross-connects, access interfaces and the comparison service in place. Each observation represents a settled collection window in the simulator.',
  ],
  nodes:[
    node('customer-west','WEST CUSTOMER','Video stream source and independent Ethernet test sender'),
    node('west','WEST PE','IOS XR provider edge with attachment circuits and a Y.1731 endpoint','ncs5500'),
    node('east','EAST PE','Remote IOS XR provider edge with separate service handoffs','ncs5500'),
    node('customer-east','EAST CUSTOMER','Independent test receiver on the video Ethernet service'),
    node('controller','CROSSWORK CONTROLLER','VPN Services, monitoring settings, and Assurance Graph','crosswork-service-health'),
    node('reference','INVENTORY REFERENCE','Neighboring VPN on separate attachment circuits'),
  ],
  links:[
    link('customer-west','west','Video Ethernet handoff'),
    link('west','east','Point-to-point VPN transport'),
    link('east','customer-east','Video Ethernet handoff'),
    link('reference','west','Separate inventory handoff'),
    link('west','controller','Collected cross-connect and device state'),
    link('east','controller','Collected cross-connect and device state'),
  ],
  controls:[
    control('level','controller',`${service} · Monitoring level`,'basic',
      option('basic','Basic Monitoring'),option('advanced','Advanced Monitoring')),
    control('profile','controller',`${service} · Configuration profile`,'standard',
      option('standard',standardProfile),option('video',videoProfile)),
  ],
  diagnostics:[
    diagnostic('vpn-services','controller','Inspect VPN Services and the current rules',state=>{
      const level = hasPerformanceMonitoring(state) ? 'Advanced Monitoring' : 'Basic Monitoring';
      const health = symptoms(state).length ? 'Degraded' : 'Good';
      const coverage = hasPerformanceMonitoring(state) ? 'Y.1731 performance subservice is included.' :
        'The xconnect state is monitored. Delay and loss metrics are outside the Basic rule’s coverage for this circuit.';
      return `${service} · Health: ${health} · Monitoring status: Healthy · ${level} · ${profiles[state.profile].name}.\n${coverage}\n${comparison} · Health: Good · Monitoring status: Healthy · Basic Monitoring · ${standardProfile}.`;
    }),
    diagnostic('sla-record','controller','Read the approved service profile and thresholds',()=>
      `${service}: ${videoProfile} allows up to 12 ms round-trip latency and 0.5% loss per direction.\n${comparison}: ${standardProfile}; current approved monitoring level is Basic. The generic profile allows up to 35 ms and 2% loss if performance monitoring is enabled for an assigned service.`),
    diagnostic('west-attachment','west','Read the west attachment and cross-connect state',()=>
      `${service}: attachment circuit Up, virtual wire Up. WEST and EAST maintenance endpoints are present in the approved service. There is no site-facing physical link or administrative shutdown.`),
    diagnostic('east-attachment','east','Read the east attachment and cross-connect state',()=>
      `${service}: attachment circuit Up, virtual wire Up. The service identifier and remote maintenance endpoint agree with the circuit record.`),
    diagnostic('customer-proof','customer-east','Run an independent bidirectional customer frame test',()=>
      `WEST to EAST: ${customerFrames.westToEast} of ${customerFrames.sent} frames received (0.9% loss). EAST to WEST: ${customerFrames.eastToWest} of ${customerFrames.sent} frames received (0% loss). Round-trip delay: ${customerFrames.roundTripMs} ms. The customer path is forwarding with a measurable directional impairment.`),
    diagnostic('assurance-graph','controller','Open the current Assurance Graph and active symptoms',state=>{
      if (!hasPerformanceMonitoring(state)) return 'The graph has current xconnect and device health evidence. No Y.1731 performance measurements or associated symptoms are shown under Basic Monitoring.';
      const active = symptoms(state);
      return [
        'Y.1731 between the video service’s WEST and EAST maintenance endpoints. Monitoring status: Healthy.',
        `Latency-RT: ${y1731.roundTripMs} ms. Jitter-RT: ${y1731.variationMs} ms. PktLoss-SD: ${y1731.westToEastLoss}%. PktLoss-DS: ${y1731.eastToWestLoss}%.`,
        active.length ? `Status: Degraded · Active symptoms · ${active.join(' ')}` :
          `Status: Good · ${profiles[state.profile].name} did not flag these measurements.`,
      ].join('\n');
    }),
    diagnostic('reference-proof','reference','Check the comparison VPN and its customer frames',()=>
      `${comparison} remains Good with Healthy Basic Monitoring. Its independent test delivers 10,000 of 10,000 frames in both directions at 6.4 ms. Its service profile and monitoring settings are unchanged.`),
  ],
  checks:[
    check('baseline','Record what Basic monitored before the change',(_state,history)=>
      history.some(event=>event.diagnosticId==='vpn-services' && event.state.level==='basic') &&
      currentEvidence(history,'west-attachment','east-attachment'),
      'The original view reported current xconnect status. Fresh edge readings confirm that both attachments and the virtual wire are up.',
      'Inspect VPN Services in Basic Monitoring, then read both providers’ current attachment and cross-connect status.'),
    check('sla-coverage','Verify the intended performance subservice and SLA profile',(state,history)=>
      hasPerformanceMonitoring(state) && state.profile==='video' && currentEvidence(history,'sla-record','vpn-services','assurance-graph'),
      'The video service uses its approved Advanced coverage and SLA profile. The graph has fresh Y.1731 delay and directional loss measurements.',
      'Read the approved service profile, edit this VPN’s monitoring settings, then refresh the service row and Assurance Graph.'),
    check('impairment','Correlate the active symptom with independent service traffic',(state,history)=>
      symptoms(state).length===2 && currentEvidence(history,'assurance-graph','customer-proof'),
      'Crosswork successfully observes the current breach. The independent test confirms loss from WEST to EAST while traffic still passes. Escalate the impairment with both readings.',
      'Check for active delay and loss symptoms under the approved profile, and run a fresh customer test in both directions.'),
    check('scope','Verify the adjacent VPN stays healthy and Basic',(_state,history)=>currentEvidence(history,'reference-proof'),
      'The separate inventory circuit is healthy and delivers customer frames under its original monitoring settings.',
      'Recheck the adjacent service and its traffic after editing the video service’s settings.'),
  ],
  resources:[
    { label:'Cisco Crosswork 7.2 · Adjust a service’s monitoring settings', url:serviceGuide+'g-enable-disable-pause-service-health-monitoring/adjust-monitoring-settings.html' },
    { label:'Cisco Crosswork 7.2 · Basic and Advanced L2VPN rules and metrics', url:serviceGuide+'g-appendix/r_basic-and-advanced-monitoring-rules.html' },
    { label:'Cisco Crosswork 7.2 · Inspect an Assurance Graph', url:serviceGuide+'g-inspect-health-status-of-provisioned-services/assurance-graphs.html' },
  ],
});
