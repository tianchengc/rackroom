import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const guide = 'https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ip-routing/b-ip-routing/m_irg-max-prefix.html';
const partner = '198.51.100.2';
const transit = '192.0.2.1';
const contract = ['203.0.113.32/27','203.0.113.64/27'];
const unexpected = ['10.44.0.0/16','10.50.0.0/16','10.60.0.0/16'];
const clearCommand = `clear ip bgp ${partner}`;
const readCommands = {
  'show ip bgp summary':'neighbors',
  [`show ip bgp neighbors ${partner}`]:'guard',
  'show logging':'logs',
  'show ip route bgp':'routes',
};

const isUp = state => state.session === 'up';
const observed = (history,...ids) => ids.every(id=>history.some(event=>event.diagnosticId===id));
const current = history => history.slice(history.findLastIndex(event=>event.controlId)+1);
const candidates = ({exportPolicy}) => exportPolicy==='approved' ? contract : exportPolicy==='broad' ? [...contract,...unexpected] : [];

function execute(command,mode,api) {
  if (Object.hasOwn(readCommands,command)) return api.inspect(readCommands[command]);
  if (command === clearCommand) {
    if (mode!=='privileged') return '% Enter privileged EXEC with enable.';
    if (isUp(api.state())) return 'The partner is already established. Preserve the recovered session.';
    const result = api.apply('session','up');
    return result.changed ? `Cleared IPv4 BGP neighbor ${partner}. Session reestablished.` : result.text;
  }
  return '% Use the exact partner address for the approved reset. Type ? for supported commands.';
}

export const iosxeBgpMaxPrefixLab = lab({
  id:'iosxe-bgp-max-prefix',area:'IOS XE enterprise routing',level:'Professional',kind:'Incident',minutes:11,
  title:'Recover one BGP neighbor after a maximum-prefix shutdown',
  summary:'Read the reset reason, correct the partner’s export scope, then recover the single affected eBGP session and verify the accepted prefixes.',
  ticket:'Two partner services became unreachable just after an export-policy change. The Ethernet handoff still has carrier and another transit session is healthy. Locate the BGP guard that closed the session, correct the partner export, and recover only the affected IPv4 peer.',
  constraints:[
    `On WAN-EDGE, the IPv4 neighbor ${partner} has an approved maximum of three accepted prefixes. The limit uses session shutdown and recovery is manual. The partner is authorized to export exactly ${contract.join(' and ')}.`,
    'The partner has all five prefixes in its local BGP table. Its outbound filter controls which are candidates to advertise when peering is established. Use the approved partner change to scope export before resetting the neighbor.',
    `The reference transit at ${transit} carries a separate monitoring prefix. Keep it established and preserve the partner limit. Fresh requests to both approved services and the comparison paths are required after recovery.`,
  ],
  nodes:[
    node('edge','WAN-EDGE','Catalyst 8500-12X · IOS XE · AS 65010','c8500-12x'),
    node('partner','PARTNER EDGE','Cisco ASR 1001-X · AS 65060 · controlled outbound filter','asr1001-x'),
    node('transit','REFERENCE TRANSIT','Established eBGP session · AS 65020'),
    node('services','PARTNER SERVICES','Enrollment and inventory in the two authorized prefixes'),
    node('client','CAMPUS TEST CLIENT','Verifies both HTTPS services and a monitoring reference'),
  ],
  links:[
    link('client','edge','Campus LAN and route lookup'),
    link('edge','partner','Ethernet up · IPv4 eBGP session',upIf(isUp)),
    link('edge','transit','Separate IPv4 eBGP session · monitoring traffic'),
    link('partner','services','Partner LANs and application services'),
  ],
  consoles:{edge:{label:'IOS XE BGP',readOnly:true,hint:'show ip bgp summary',
    help:Object.keys(readCommands).join('\n'),privilegedHelp:clearCommand,execute}},
  controls:[
    {...control('exportPolicy','partner','Partner IPv4 export policy','broad',
      option('broad','Broad export · five prefixes'),option('approved','Permit exactly the two contracted prefixes'),option('deny','Deny all export')),
    blockReason:state=>isUp(state) ? 'The partner remediation window closed after the approved recovery. Reset the lab to replay the incident.' : ''},
    {...control('session','edge','Partner IPv4 BGP session','blocked',option('blocked','Maximum-prefix shutdown'),option('up','Established')),
    consoleOnly:true,blockReason:state=>state.exportPolicy==='approved' ? '' : 'Recovery is paused until the partner export matches both contracted prefixes.'},
  ],
  diagnostics:[
    diagnostic('neighbors','edge','Read the partner and reference BGP peer states',state=>[
      'Neighbor          AS    State/PfxRcd',
      `${partner}     65060 ${isUp(state) ? '2' : 'Idle (PfxCt)'}`,
      `${transit}       65020 1`,
      'Both Ethernet handoffs have carrier.',
    ].join('\n')),
    diagnostic('guard','edge','Confirm the peer’s maximum-prefix guard and reset reason',state=>[
      `BGP neighbor is ${partner}, remote AS 65060`,
      '  Address family: IPv4 Unicast',
      '  Maximum prefixes allowed 3',
      `  ${isUp(state) ? 'BGP state = Established, accepted prefixes 2' : 'BGP state = Idle, maximum prefix limit reached'}`,
      '  Last reset reason: BGP Cease / maximum number of prefixes reached',
    ].join('\n')),
    diagnostic('logs','edge','Read the recorded BGP reset and reference history',()=>[
      `%BGP-3-MAXPFXEXCEED: Number of prefixes received from ${partner} (IPv4 Unicast) exceeded limit 3`,
      `%BGP-5-ADJCHANGE: neighbor ${partner} Down — maximum prefixes exceeded`,
      'The reference transit saw no adjacency change during this replay.',
    ].join('\n')),
    diagnostic('candidate','partner','Review the outbound filter against the local prefix inventory',state=>[
      'Partner local BGP inventory: '+[...contract,...unexpected].join(', '),
      `Outbound filter permits ${candidates(state).length} candidates:`,
      candidates(state).join(', ') || 'No prefixes.',
      isUp(state) ? 'The permitted prefixes are now advertised over the restored session.' : 'The peer is idle. These are the export candidates when the peer returns.',
    ].join('\n')),
    diagnostic('routes','edge','Read the installed BGP routes',state=>[
      `B 192.0.2.128/25 [20/0] via ${transit}`,
      ...(isUp(state) ? contract.map(prefix=>`B ${prefix} [20/0] via ${partner}`) : ['No routes installed from the partner.']),
    ].join('\n')),
    diagnostic('partner-tests','client','Start fresh sessions to both contracted destinations',state=>isUp(state)
      ? 'Enrollment 203.0.113.40 and inventory 203.0.113.72 both return HTTP 200 through the restored partner.'
      : 'Both partner connections fail at the edge because their destination routes are absent.'),
    diagnostic('reference-test','client','Open a fresh monitoring session through the separate transit',()=>
      `Monitoring 192.0.2.140 responds. Its installed route remains via ${transit}.`),
    diagnostic('excluded-test','client','Probe a destination in an unexpected partner prefix',()=>
      'The edge has no route to 10.44.0.10. The unexpected partner prefix is absent.'),
  ],
  checks:[
    check('incident','Identify the prefix-limit shutdown while transit remains healthy',(_state,history)=>{
      const incident = history.filter(event=>event.state?.session==='blocked');
      return observed(incident,'neighbors','guard','logs','partner-tests','reference-test') &&
        incident.some(event=>event.diagnosticId==='candidate' && event.state.exportPolicy==='broad');
    },'The reset reason and partner export explain why the BGP session is idle while the separate transit works.',
    'Inspect the peer state, guard, event log, and broad export before changing it. Test both the partner and the reference service during the incident.'),
    check('recovery','Recover the partner with the approved prefix count and guard',(state,history)=>
      isUp(state) && state.exportPolicy==='approved' && observed(current(history),'candidate','neighbors','guard','routes'),
    'The partner is established with exactly two approved routes and the maximum-prefix guard is still three.',
    'Scope the partner export, clear only that peer from privileged EXEC, then reread both peers, the guard, the partner export, and the installed routes.'),
    check('scope','Prove restored reachability and continued exclusion',(state,history)=>
      isUp(state) && observed(current(history),'partner-tests','reference-test','excluded-test'),
    'Both approved destinations and the reference monitoring service respond. The unexpected route remains absent.',
    'After restoring the session, repeat both partner requests, the transit monitoring request, and the excluded destination probe.'),
  ],
  resources:[{label:'Cisco IOS XE 17 BGP maximum-prefix behavior and targeted recovery',url:guide}],
});
