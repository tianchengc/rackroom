import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const rearGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/ciscoc9550/hardware-install/cisco-c9550-series-smart-switches-hig/intro-to-c9550/rear-panel-components.html';
const portGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/ciscoc9550/hardware-install/cisco-c9550-series-smart-switches-hig/intro-to-c9550/front-panel-components.html';
const address = '192.0.2.20';
const monitor = '198.51.100.52';
const oldGateway = '192.0.2.254';
const gateway = '192.0.2.1';
const routeCommand = 'ip route vrf Mgmt-vrf 198.51.100.0 255.255.255.0 ';
const reads = {
  'show interfaces gigabitethernet0/0':'management-port',
  'show interfaces gi0/0':'management-port',
  [`show ip route vrf Mgmt-vrf ${monitor}`]:'monitor-route',
  'show running-config | include ^ip route vrf':'route-config',
  [`ping vrf Mgmt-vrf ${gateway}`]:'gateway-ping',
};

const physical = state => state.lead==='mgmt';
const reachable = state => physical(state) && state.newRoute && !state.oldRoute;
const fresh = history => history.slice(history.findLastIndex(event=>event.controlId)+1);
const observed = (history,...ids) => ids.every(id=>history.some(event=>event.diagnosticId===id));

export const c9550ManagementRecoveryLab = lab({
  id:'c9550-management-recovery',area:'Campus smart switch operations',level:'Professional',kind:'Incident',minutes:12,
  title:'Recover out-of-band management on a campus C9550',
  summary:'Identify the rear Ethernet management jack, then repair its return route inside Mgmt-vrf and verify remote access independently of campus forwarding.',
  ticket:'After moving a C9550 within the lab rack, the management workstation no longer reaches it over SSH. The production links still forward and the front USB-C console is available. Follow the rear copper lead, verify the management next hop, and restore only the remote IT management subnet.',
  constraints:[
    `The C9550-48L4CD’s management port Gi0/0 is already configured for ${address}/24 in Mgmt-vrf. The remote management workstation is at ${monitor}. SSH and its access policy are already configured.`,
    `The management switch reaches ${gateway}, the new next hop for 198.51.100.0/24. The inherited route through ${oldGateway} is stale. Keep this route confined to Mgmt-vrf and preserve the current production routes.`,
    'Identify the rear MGMT, CONSOLE, and timing jacks from their labels. The dedicated front USB-C console is the local recovery session for this ticket.',
  ],
  nodes:[
    node('core','CAMPUS C9550','C9550-48L4CD · front local console, rear Ethernet management','c9550-48l4cd'),
    node('mgmt','MANAGEMENT SWITCH','Dedicated management LAN · correctly provisioned access port'),
    node('gateway','MANAGEMENT GATEWAY',`New router at ${gateway} · separate management network`),
    node('bastion','MANAGEMENT WORKSTATION',`${monitor} · authorized remote SSH and a fresh node poll`),
    node('campus','PRODUCTION DISTRIBUTION','Unchanged optical forwarding path'),
    node('reference','BUILDING CLIENT','Independent production application over the front-panel links'),
  ],
  links:[
    {...link('core','mgmt','Rear Ethernet management handoff',upIf(physical)),connected:state=>state.lead!==null},
    link('mgmt','gateway','Management LAN gateway'),
    link('gateway','bastion','Authorized management subnet'),
    link('core','campus','Existing front optical links'),
    link('campus','reference','Independent campus application path'),
  ],
  consoles:{core:{
    label:'Local IOS XE console',hint:'show interfaces gigabitethernet0/0',help:Object.keys(reads).join('\n'),
    configHelp:`no ${routeCommand}${oldGateway}\n${routeCommand}${gateway}`,
    execute(command,mode,api) {
      const diagnosticId = Object.entries(reads).find(([syntax])=>syntax.toLowerCase()===command)?.[1];
      if (diagnosticId) return api.inspect(diagnosticId);
      if (mode==='config' && command===`no ${routeCommand}${oldGateway}`.toLowerCase()) return api.apply('oldRoute',false).text;
      if (mode==='config' && command===`${routeCommand}${gateway}`.toLowerCase()) return api.apply('newRoute',true).text;
      return '% Command outside the assigned management change. Type ? for supported IOS XE commands.';
    },
  }},
  controls:[
    patchCable('lead','core','Rear management-network copper lead','console','copper',
      option('console','CONSOLE · rear RJ-45 serial'),option('tod','TOD/PTP · rear RJ-45 timing'),
      option('mgmt','MGMT · rear Gi0/0 Ethernet')),
    {...control('oldRoute','core','Route through retired management gateway',true,option(true,'Present'),option(false,'Removed')),
      consoleOnly:true},
    {...control('newRoute','core','Route through current management gateway',false,option(false,'Missing'),option(true,'Installed')),
      consoleOnly:true},
  ],
  diagnostics:[
    diagnostic('rear-panel','core','Trace the rear copper lead against panel labels',state=>[
      'Rear panel: CONSOLE · serial; TOD/PTP · timing; MGMT · GigabitEthernet0/0 Ethernet.',
      `Management switch lead: ${({console:'CONSOLE',tod:'TOD/PTP',mgmt:'MGMT'})[state.lead] ?? 'unplugged'}.`,
      'The front USB-C local console remains available.',
    ].join('\n')),
    diagnostic('management-port','core','Read the dedicated management interface',state=>[
      `GigabitEthernet0/0 is ${physical(state) ? 'up, line protocol is up' : 'down, line protocol is down'}`,
      `  Internet address is ${address}/24`,
      '  VRF: Mgmt-vrf',
    ].join('\n')),
    diagnostic('route-config','core','Read the configured static routes in Mgmt-vrf',state=>[
      ...(state.oldRoute ? [`ip route vrf Mgmt-vrf 198.51.100.0 255.255.255.0 ${oldGateway}`] : []),
      ...(state.newRoute ? [`ip route vrf Mgmt-vrf 198.51.100.0 255.255.255.0 ${gateway}`] : []),
    ].join('\n') || 'The management profile has no static route configured for the workstation subnet.'),
    diagnostic('monitor-route','core','Inspect the installed return route in Mgmt-vrf',state=>[
      'Routing Table: Mgmt-vrf',
      ...(physical(state) && (state.oldRoute || state.newRoute)
        ? ['Routing entry for 198.51.100.0/24','  Known via "static"',
          ...(state.oldRoute ? [`  via ${oldGateway} · retired gateway`] : []),
          ...(state.newRoute ? [`  via ${gateway} · current gateway`] : [])]
        : ['% Network not in table']),
    ].join('\n')),
    diagnostic('gateway-ping','core','Reach the current gateway from Mgmt-vrf',state=>physical(state)
      ? `Success rate is 100 percent from ${address} to ${gateway} in Mgmt-vrf.`
      : 'No reply. The management interface has no Ethernet carrier.'),
    diagnostic('remote-test','bastion','Start a fresh SSH session and management poll',state=>{
      if (reachable(state)) return `New SSH session to ${address} succeeds. The switch responds to a fresh management poll over Gi0/0.`;
      if (!physical(state)) return 'The management workstation cannot connect to the switch. The rear management port has no carrier.';
      if (state.oldRoute && state.newRoute) return 'The new gateway responds, but management replies are unreliable when a flow selects the stale equal-cost next hop.';
      return 'Gi0/0 has carrier. Return-path diagnostics still show missing or stale routing to this management subnet.';
    }),
    diagnostic('reference-test','reference','Open a fresh production application request',()=>
      'A new building application request succeeds through the existing optical path. The production route remains in the campus routing table.'),
  ],
  checks:[
    check('baseline','Distinguish a management outage from a forwarding outage',(_state,history)=>{
      const baseline = history.filter(event=>event.state?.lead==='console' && event.state.oldRoute && !event.state.newRoute);
      return observed(baseline,'rear-panel','management-port','route-config','monitor-route','remote-test','reference-test');
    },'The management lead was on the rear serial console and the remote subnet route pointed to the retired gateway. Campus forwarding worked.',
    'With the original wiring in place, check the labels, management interface, configured and installed Mgmt-vrf routes, and both client results.'),
    check('management-path','Verify the rear MGMT port and scoped next hop',(state,history)=>
      reachable(state) && observed(fresh(history),'rear-panel','management-port','monitor-route','gateway-ping'),
    'Gi0/0 has carrier. The management gateway replies, and only the approved next hop is installed for the remote subnet in Mgmt-vrf.',
    'Patch into the Ethernet management jack and replace the stale management VRF route from the local console. Verify the port, next hop, and gateway response.'),
    check('clients','Prove remote management and the separate campus path',(state,history)=>
      reachable(state) && observed(fresh(history),'remote-test','reference-test'),
    'An authorized remote management session succeeds and production traffic still forwards through the original optical path.',
    'After the final cable or route change, repeat the management login and the production application test.'),
  ],
  resources:[{label:'Cisco C9550 rear panel and connector identification',url:rearGuide},
    {label:'Cisco C9550 management and console port functions',url:portGuide}],
});
