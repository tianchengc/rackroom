import { check, control, diagnostic, lab, link, node, option } from './define.js';

const northInterface = 'HundredGigE0/0/0/0';
const loopback = '192.0.2.20';
const approvedMetric = '100';
const metricChoices = ['10','30',approvedMetric];
const northMetric = state => state.northCost.split('-')[0];
const southOnly = state => Number(northMetric(state))>30;
const routeCommand = 'show route ' + loopback + '/32';
const adjacencyCommand = 'show isis adjacency';
const probeCommand = 'ping ' + loopback;
const runningCommand = 'show running-config router isis core';

function routeOutput(state) {
  const north = Number(northMetric(state))+10;
  const south = 40;
  return [
    'Routing entry for ' + loopback + '/32',
    '  Known via IS-IS CORE, level 2. Metric ' + Math.min(north,south) + '.',
    ...(north<=south ? ['  Via 198.51.100.2, '+northInterface+' (P-NORTH)'] : []),
    ...(south<=north ? ['  Via 198.51.100.6, HundredGigE0/0/0/1 (P-SOUTH)'] : []),
  ].join('\n');
}

function probeOutput(state) {
  if (southOnly(state)) return 'PE-EAST replied to all five probes. The west-to-east packets used P-SOUTH.';
  if (northMetric(state)==='30') return 'PE-EAST replied to all five probes. Two equal-cost next hops remain eligible, including P-NORTH.';
  return 'PE-EAST replied to all five probes via P-NORTH.';
}

function openXrSession(hostname,api) {
  const modes = ['exec','config','config-isis','config-isis-if','config-isis-if-af'];
  let depth = 0;
  let candidate = null;
  let trial;
  const configCommands = [
    'configure',
    'router isis CORE',
    'interface ' + northInterface,
    'address-family ipv4 unicast',
    'metric <10 | 30 | 100> [level 2]',
  ];

  function finishTrial() {
    clearTimeout(trial.timeout);
    trial = undefined;
  }

  function expireTrial() {
    const {previous} = trial;
    finishTrial();
    api.apply('northCost',previous);
    api.notify('Confirmation window expired. Reverted the north metric to '+previous+'.');
  }

  function commit(seconds) {
    if (trial) {
      if (seconds) return '% A confirmation window is already open. Use commit to confirm it.';
      finishTrial();
      api.apply('northCost',northMetric(api.state()));
      return 'Confirmed. The running change will remain active.';
    }
    if (candidate===null || candidate===northMetric(api.state())) {
      candidate = null;
      return '% No uncommitted change.';
    }
    const previous = api.state().northCost;
    const next = candidate;
    candidate = null;
    if (!seconds) {
      api.apply('northCost',next);
      return 'Commit complete.';
    }
    api.apply('northCost',next+'-trial');
    const duration = seconds*1000;
    trial = {previous,deadline:Date.now()+duration,timeout:setTimeout(expireTrial,duration)};
    return 'Trial is active for '+seconds+' seconds. Verify forwarding, then enter commit to confirm.';
  }

  function end() {
    if (candidate!==null) return '% Uncommitted change. Use commit to apply it or abort to discard it.';
    depth = 0;
    return '';
  }

  function interpret(command) {
    if (trial && Date.now()>=trial.deadline) expireTrial();
    if (command==='?' || command==='help') {
      const operational = [routeCommand,adjacencyCommand,probeCommand,runningCommand];
      return depth===0 ? [configCommands[0],...operational].join('\n')
        : [configCommands[depth],'show configuration changes diff','commit confirmed 60','commit','abort','exit','end',
          ...operational.map(reading=>'do '+reading)].join('\n');
    }
    const execCommand = depth===0 ? command : command.startsWith('do ') ? command.slice(3) : '';
    if ([routeCommand,'show route '+loopback].includes(execCommand)) return api.inspect('route');
    if (execCommand===adjacencyCommand) return api.inspect('adjacencies');
    if (execCommand===probeCommand) return api.inspect('probe');
    if (execCommand===runningCommand) return [
      'router isis CORE',
      ' interface '+northInterface,
      '  address-family ipv4 unicast',
      '   metric '+northMetric(api.state())+' level 2',
      ...(trial ? ['The running change is awaiting confirmation.'] : []),
    ].join('\n');
    if (depth===0 && ['configure','configure terminal','conf t'].includes(command)) {
      depth = 1;
      return 'Configuration session open. Stage changes, then commit.';
    }
    if (depth===0) return '% Command unavailable in EXEC mode. Type ? for help.';
    if (command==='show configuration changes diff' || command==='show configuration') {
      if (candidate===null) return 'No uncommitted change.';
      const current = northMetric(api.state());
      return [
        'router isis CORE',
        ' interface '+northInterface,
        '  address-family ipv4 unicast',
        ...(command.endsWith('diff') ? ['-   metric '+current+' level 2','+   metric '+candidate+' level 2']
          : ['   metric '+candidate+' level 2']),
      ].join('\n');
    }
    if (command==='commit') return commit(0);
    const timed = /^commit confirmed (\d+)$/.exec(command)?.[1];
    if (timed) {
      const seconds = Number(timed);
      if (seconds<30 || seconds>300) return '% Use 30 to 300 seconds for this lab.';
      return commit(seconds);
    }
    if (command==='abort') {
      candidate = null;
      depth = 0;
      return 'Exited configuration. Uncommitted edits discarded.';
    }
    if (command==='end' || (command==='exit' && depth===1)) return end();
    if (command==='exit') {
      depth--;
      return '';
    }
    if (depth===1 && command==='router isis core') {
      depth++;
      return '';
    }
    if (depth===2 && /^(?:interface|int) (?:hundredgige|hu) ?0\/0\/0\/0$/.test(command)) {
      depth++;
      return '';
    }
    if (depth===3 && command==='address-family ipv4 unicast') {
      depth++;
      return '';
    }
    const metric = /^metric (\d+)(?: level 2)?$/.exec(command)?.[1];
    if (depth===4 && metricChoices.includes(metric)) {
      if (trial) return '% Confirm the running trial before staging a new metric.';
      candidate = metric;
      return '';
    }
    return '% Command outside the context or scope of this lab. Type ? for help.';
  }

  return {
    prompt:()=> 'RP/0/RP0/CPU0:'+hostname+(depth ? '('+modes[depth]+')' : '')+'#',
    interpret,
    dispose() { if (trial) finishTrial(); },
  };
}

function verifiedTrial(state,history) {
  if (state.northCost!==approvedMetric) return false;
  const confirmation = history.findLastIndex(event=>event.controlId==='northCost');
  if (history[confirmation]?.before!==approvedMetric+'-trial') return false;
  const beforeConfirmation = history.slice(0,confirmation);
  const start = beforeConfirmation.findLastIndex(event=>event.controlId==='northCost');
  return ['route','probe'].every(id=>beforeConfirmation.slice(start+1).some(event=>
    event.diagnosticId===id && event.state.northCost===approvedMetric+'-trial'));
}

export const iosXrDrainLab = lab({
  id:'ios-xr-confirmed-drain',area:'Service provider',title:'Drain an IS-IS path with an IOS XR confirmed commit',
  summary:'Stage a metric change, prove west-to-east traffic moved while the link stays up, and confirm before timeout.',
  ticket:'Shift PE-WEST traffic for the PE-EAST loopback to P-SOUTH before a maintenance window. Stage the approved north-link metric and apply a confirmed commit. Record the route and a successful probe before confirming the change.',
  constraints:[
    'Keep both IS-IS Level 2 adjacencies up. Change only the IPv4 metric on PE-WEST HundredGigE0/0/0/0 in IS-IS CORE. The approved new metric is 100.',
    'The south interface metric is 30. Both core routers add 10 to reach the east loopback. At equal total cost both paths remain eligible.',
    'Use show configuration changes diff to preview the staged metric. The confirmation timer runs in real seconds. Verify the west-to-east direction.',
  ],
  kind:'Change',level:'Professional',minutes:11,
  nodes:[
    node('west','PE-WEST','IOS XR provider edge and west-to-east source','cisco8100xr'),
    node('north','P-NORTH','Primary core path','cisco8800'),
    node('south','P-SOUTH','Alternate core path','cisco8800'),
    node('east','PE-EAST','Service-side loopback '+loopback,'cisco8100xr'),
  ],
  links:[
    link('west','north','North · Level 2 adjacency'),
    link('west','south','South · Level 2 adjacency'),
    link('north','east','North core transit'),
    link('south','east','South core transit'),
  ],
  controls:[{
    ...control('northCost','west','North IS-IS metric','10',
      ...metricChoices.flatMap(metric=>[option(metric,metric),option(metric+'-trial',metric+' (trial)')])),
    consoleOnly:true,
  }],
  consoles:{west:{label:'IOS XR',hint:routeCommand,stackPrompt:true,openSession:openXrSession}},
  diagnostics:[
    diagnostic('route','west','Read the route to PE-EAST',routeOutput),
    diagnostic('probe','west','Probe the PE-EAST loopback',probeOutput),
    diagnostic('adjacencies','west','Read both Level 2 adjacencies',()=>[
      'System ID   Interface             State  Level',
      'P-NORTH     '+northInterface+'  Up     2',
      'P-SOUTH     HundredGigE0/0/0/1  Up     2',
    ].join('\n')),
  ],
  checks:[
    check('path','Send west-to-east traffic through P-SOUTH alone',southOnly,
      'The west-to-east route has only P-SOUTH as its next hop. Both adjacencies stay up.',
      'Compare the total path costs. Equal costs keep P-NORTH eligible.'),
    check('trial','Record the route and probe during the trial, then confirm',verifiedTrial,
      'The alternate route and successful probe were observed during the trial. The approved metric is committed.',
      'Start a confirmed commit, read the route and probe the loopback, then confirm with commit before the timer expires.'),
    check('adjacency','Record adjacency health after the final commit',(state,history)=>{
      const lastChange = history.findLastIndex(event=>event.controlId==='northCost');
      return state.northCost===approvedMetric && history.slice(lastChange+1).some(event=>event.diagnosticId==='adjacencies');
    },'Both Level 2 adjacencies remained up after the change.',
    'Read the current adjacency table after confirming the approved metric.'),
  ],
  resources:[
    {label:'Cisco 8000 IOS XR configuration sessions and confirmed commit',url:'https://www.cisco.com/c/en/us/td/docs/iosxr/cisco8000/system-management/b-system-management/m-conf-mgmt-commands.html'},
    {label:'Cisco 8000 IOS XR IS-IS configuration modes',url:'https://www.cisco.com/c/en/us/td/docs/iosxr/cisco8000/is-is/isis-config-guide-cisco8000/basic-is-is-configuration-w/is-is-routing-modes-in-cisco-ios-xr.html'},
  ],
});
