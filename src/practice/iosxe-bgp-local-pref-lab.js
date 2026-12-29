import { check, control, diagnostic, lab, link, node, option } from './define.js';

const appPrefix = '203.0.113.64/26';
const monitorPrefix = '203.0.113.128/26';
const primary = '192.0.2.1';
const alternate = '198.51.100.1';
const routeMap = 'transit-b-in';
const refreshCommand = `clear ip bgp ${alternate} soft in`;
const labels = {baseline:'Both prefixes 100',app:'Application 150, telemetry 100',monitor:'Application 100, telemetry 150',both:'Both prefixes 150'};
const showCommands = {
  'show ip bgp summary':'peers',
  [`show ip bgp neighbors ${alternate}`]:'refresh-capability',
  'show route-map transit-b-in':'policy',
  [`show ip bgp ${appPrefix}`]:'app-bgp',
  'show ip bgp 203.0.113.64 255.255.255.192':'app-bgp',
  [`show ip bgp ${monitorPrefix}`]:'monitor-bgp',
  'show ip bgp 203.0.113.128 255.255.255.192':'monitor-bgp',
  'show ip cef 203.0.113.70':'app-cef',
  'show ip cef 203.0.113.140':'monitor-cef',
};

function preferred(policy,traffic) {
  return policy === 'both' || policy === traffic;
}

function observed(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

const currentEvidence = history => history.slice(history.findLastIndex(event=>event.controlId)+1);

function showPath(state,traffic,prefix) {
  const choosesAlternate = preferred(state.effective,traffic);
  return [
    `BGP routing table entry for ${prefix}`,
    `  65020 64496 · via ${primary} · localpref 100${choosesAlternate ? '' : ' · best'}`,
    `  65030 65031 64496 · via ${alternate} · localpref ${choosesAlternate ? 150 : 100}${choosesAlternate ? ' · best' : ''}`,
  ].join('\n');
}

function showCef(state,traffic,prefix) {
  return `${prefix}\n  nexthop ${preferred(state.effective,traffic) ? `${alternate} TenGigabitEthernet0/0/1` : `${primary} TenGigabitEthernet0/0/0`}`;
}

function openConsole(hostname,api) {
  let mode = 'exec';
  let traffic;
  return {
    prompt:()=>hostname + {exec:'#',config:'(config)#',map:'(config-route-map)#'}[mode],
    interpret(command) {
      if (command === '?' || command === 'help') {
        const execHelp = [...Object.keys(showCommands),'configure terminal',refreshCommand];
        const configHelp = [`route-map ${routeMap.toUpperCase()} permit 10`, `route-map ${routeMap.toUpperCase()} permit 20`, 'end'];
        return (mode === 'exec' ? execHelp : mode === 'config' ? configHelp : ['set local-preference <100|150>','exit','end']).join('\n');
      }
      if (command === 'end' || command === 'exit') {
        mode = command === 'exit' && mode === 'map' ? 'config' : 'exec';
        return '';
      }
      if (mode === 'exec') {
        if (Object.hasOwn(showCommands,command)) return api.inspect(showCommands[command]);
        if (['conf t','configure terminal'].includes(command)) {
          mode = 'config';
          return '';
        }
        if (command === refreshCommand) {
          const result = api.apply('effective',api.state().configured);
          return result.changed ? `Route refresh requested from ${alternate}. Both BGP sessions remain established.` : 'Route refresh requested. No change to the accepted paths.';
        }
      }
      const map = /^route-map transit-b-in permit (10|20)$/.exec(command);
      if (mode !== 'exec' && map) {
        traffic = map[1] === '10' ? 'app' : 'monitor';
        mode = 'map';
        return '';
      }
      const preference = /^set local-preference (100|150)$/.exec(command);
      if (mode === 'map' && preference) {
        const enabled = preference[1] === '150';
        const other = traffic === 'app' ? 'monitor' : 'app';
        const otherEnabled = preferred(api.state().configured,other);
        const next = enabled ? (otherEnabled ? 'both' : traffic) : (otherEnabled ? other : 'baseline');
        const result = api.apply('configured',next);
        return result.changed ? 'Route map saved in running configuration.' : result.text;
      }
      return '% Command unavailable in this mode. Type ? for supported commands.';
    },
  };
}

export const iosxeBgpLocalPrefLab = lab({
  id:'iosxe-bgp-local-preference',area:'IOS XE enterprise routing',level:'Professional',kind:'Change',minutes:12,
  title:'Steer one application prefix to a second transit using BGP local preference',
  summary:'Change the egress for one destination prefix, apply a neighbor-specific inbound route refresh, and compare the installed forwarding with a protected prefix.',
  ticket:'Transit A still forwards successfully, but the application owner approved moving new sessions to the lower-latency Transit B path. Keep the telemetry endpoint on Transit A. Both prefixes have valid routes on both peers. Change the inbound route policy on Transit B and verify the installed path and fresh transactions.',
  constraints:[
    `WAN-EDGE AS 65010 receives ${appPrefix} and ${monitorPrefix} from ${primary} (Transit A) and ${alternate} (Transit B). Both prefixes have a shorter AS path through Transit A. The lab uses default weight and no multipath.`,
    'TRANSIT-B-IN is already attached to the approved IPv4 BGP neighbor. Sequence 10 matches the exact application prefix. Sequence 20 matches the telemetry prefix. The existing prefix filters and return paths are in scope for observation only.',
    'Use local preference 150 for the approved application prefix. Apply an inbound soft refresh to Transit B only, which has negotiated route refresh capability. Preserve both BGP sessions and current telemetry forwarding.',
  ],
  nodes:[
    node('client','CAMPUS CLIENT','Runs a fresh HTTPS session to APP and TELEMETRY'),
    node('edge','WAN-EDGE','Catalyst 8500-12X · autonomous IOS XE · AS 65010','c8500-12x'),
    node('transit-a','TRANSIT A','Existing eBGP peer · '+primary+' · AS 65020'),
    node('transit-b','TRANSIT B','Alternate eBGP peer · '+alternate+' · AS 65030'),
    node('app','APPLICATION','203.0.113.70 · TLS service in '+appPrefix),
    node('monitor','TELEMETRY','203.0.113.140 · reference service in '+monitorPrefix),
  ],
  links:[
    link('client','edge','Campus IP handoff'),
    link('edge','transit-a','TenGigabitEthernet0/0/0 · eBGP and transit'),
    link('edge','transit-b','TenGigabitEthernet0/0/1 · eBGP and transit'),
    link('transit-a','app','Application path over Transit A'),
    link('transit-b','app','Application path over Transit B'),
    link('transit-a','monitor','Telemetry path over Transit A'),
    link('transit-b','monitor','Telemetry path over Transit B'),
  ],
  consoles:{edge:{label:'IOS XE BGP',hint:'show ip bgp summary',openSession:openConsole}},
  controls:['configured','effective'].map(id=>({
    ...control(id,'edge',id==='configured' ? 'Transit B inbound route-map' : 'Accepted BGP paths after inbound refresh',
      'baseline',...Object.entries(labels).map(([value,label])=>option(value,label))),
    consoleOnly:true,
  })),
  diagnostics:[
    diagnostic('peers','edge','Read both established BGP peers',()=>[
      'Neighbor          AS   State/PfxRcd',
      `${primary}       65020 2`,
      `${alternate}    65030 2`,
    ].join('\n')),
    diagnostic('refresh-capability','edge','Read Transit B’s negotiated BGP capabilities',()=>[
      `BGP neighbor is ${alternate}, remote AS 65030, external link`,
      '  BGP state = Established',
      '  Neighbor capabilities:',
      '    Route refresh: advertised and received(new)',
    ].join('\n')),
    diagnostic('policy','edge','Read the inbound policy and approved matches',state=>[
      'TRANSIT-B-IN permit 10 · exact prefix '+appPrefix,
      '  Local preference: '+(preferred(state.configured,'app') ? 150 : 100),
      'TRANSIT-B-IN permit 20 · exact prefix '+monitorPrefix,
      '  Local preference: '+(preferred(state.configured,'monitor') ? 150 : 100),
    ].join('\n')),
    diagnostic('app-bgp','edge','Compare BGP paths to the application prefix',state=>showPath(state,'app',appPrefix)),
    diagnostic('monitor-bgp','edge','Compare BGP paths to the telemetry prefix',state=>showPath(state,'monitor',monitorPrefix)),
    diagnostic('app-cef','edge','Read the installed CEF next hop for the application',state=>showCef(state,'app',appPrefix)),
    diagnostic('monitor-cef','edge','Read the installed CEF next hop for telemetry',state=>showCef(state,'monitor',monitorPrefix)),
    diagnostic('app-request','client','Open a fresh application HTTPS session',state=>
      'HTTP 200 from 203.0.113.70. Correlated egress for this new flow: Transit '+(preferred(state.effective,'app') ? 'B.' : 'A.')),
    diagnostic('monitor-request','client','Open a fresh telemetry HTTPS session',state=>
      'HTTP 200 from 203.0.113.140. Correlated egress for this new flow: Transit '+(preferred(state.effective,'monitor') ? 'B.' : 'A.')),
  ],
  checks:[
    check('baseline','Record the original best paths and successful transactions',(_state,history)=>{
      const baseline = history.filter(event=>event.state?.configured==='baseline' && event.state.effective==='baseline');
      return observed(baseline,'peers','refresh-capability','policy','app-bgp','monitor-bgp','app-request','monitor-request');
    },'Both peers are established and both test flows originally use the shorter AS path through Transit A.',
    'With the original policy active, compare both peers, route refresh capability, the inbound policy, both BGP paths, and both client transactions.'),
    check('preferred','Verify the refreshed application path in BGP and CEF',(state,history)=>
      state.configured==='app' && state.effective==='app' && observed(currentEvidence(history),'policy','app-bgp','app-cef','peers'),
    'The application route now prefers Transit B, CEF uses its next hop, and both neighbors remain established.',
    'Set the preference on the precise route-map sequence, refresh only Transit B inbound, and reread the policy, peers, BGP and CEF.'),
    check('scope','Prove the application moves and telemetry retains its path',(state,history)=>
      state.effective==='app' && observed(currentEvidence(history),'monitor-bgp','monitor-cef','app-request','monitor-request'),
    'Post-change HTTPS uses Transit B for the application and Transit A for telemetry.',
    'Verify the reference prefix in BGP and CEF, then open two new HTTPS connections after the refresh.'),
  ],
  resources:[
    {label:'Cisco BGP best-path selection',url:'https://www.cisco.com/c/en/us/support/docs/ip/border-gateway-protocol-bgp/13753-25.html'},
    {label:'IOS XE BGP route refresh and inbound routing policy',url:'https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ip-routing/b-ip-routing/m_irg-basic-net-0.html'},
  ],
});
