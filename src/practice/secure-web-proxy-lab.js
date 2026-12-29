import { check, control, diagnostic, healthyIf, lab, link, node, option, patchCable, upIf } from './define.js';

const proxyGuide = 'https://www.cisco.com/c/en/us/support/docs/security/secure-web-appliance/221980-understand-packet-flow-in-secure-web-app.html';
const pacGuide = 'https://www.cisco.com/c/en/us/td/docs/security/wsa/wsa-15-2/user-guide/swa-userguide-15-2/m-system-settings.html';
const patched = state => state.lead==='p1';
const listener = state => patched(state) && state.pac==='current';
const reachesPartner = state => listener(state) && state.policy!=='legacy';
const ready = state => reachesPartner(state) && state.policy==='scoped';

function observed(history,id,verify) {
  const changed = history.findLastIndex(event=>event.controlId);
  return history.slice(changed+1).some(event=>event.diagnosticId===id && verify(event.state));
}

export const secureWebProxyLab = lab({
  id:'secure-web-explicit-proxy-staging',area:'Cloud and web security',level:'Professional',kind:'Change',minutes:12,
  title:'Commission a replacement explicit web proxy for managed browsers',
  summary:'Patch the proxy data link, refresh the managed PAC file, and distinguish a client connection failure from a proxy policy denial.',
  ticket:'A replacement Secure Web Appliance is reachable on its dedicated management address, but pilot browsers cannot open the approved external partner portal. Move the client-facing link to the proxy data port. Update the pilot browser profile to use the approved listener and ensure the assigned Access Policy permits only the intended partner portal for the pilot group. Keep the management and guest networks unchanged.',
  constraints:[
    'The lab appliance uses M1 for management, P1 for explicit proxy traffic from the pilot network, and P2 for upstream Internet traffic. P2 and the directory authentication realm are preconfigured. Keep M1 on its separate network.',
    'The partner portal supports HTTPS through an explicit forward proxy. The pilot PAC file must send it to the appliance’s approved P1 listener on TCP 3128. Direct Internet access from the pilot network is denied by the existing egress policy.',
    'Pilot users authenticate to the explicit proxy with the existing realm. Demonstrate a fresh HTTP CONNECT and a successful upstream response, and confirm the unauthenticated guest remains denied.',
  ],
  nodes:[
    node('browser','MANAGED BROWSER','Pilot client with managed PAC profile and approved user credentials'),
    node('guest','GUEST BROWSER','Separate unauthenticated access test'),
    node('lan','PILOT ACCESS SWITCH','Client-facing data VLAN','c9300'),
    node('proxy','SECURE WEB APPLIANCE','M1 management, P1 explicit listener, P2 upstream data','series-security-web-security-appliance'),
    node('ops','OPERATIONS CONSOLE','Separate appliance management path'),
    node('partner','PARTNER PORTAL','Approved HTTPS origin'),
  ],
  links:[
    link('browser','lan','Browser network'),
    link('guest','lan','Control source'),
    {...link('lan','proxy','Copper client-facing P1 data connection',upIf(patched)),connected:patched},
    link('ops','proxy','M1 management connection'),
    link('proxy','partner','P2 upstream HTTPS path',healthyIf(reachesPartner)),
  ],
  controls:[
    patchCable('lead','proxy','Pilot switch Ethernet lead','staging','copper',
      option('staging','Isolated staging jack'),option('p1','P1 client-facing data port')),
    control('pac','browser','Pilot browser proxy profile','stale',option('stale','Cached proxy profile · retired listener on TCP 8080'),
      option('current','Managed PAC · replacement P1 listener on TCP 3128')),
    control('policy','proxy','Pilot origin and identity match','legacy',option('legacy','Legacy policy · deny the partner portal'),
      option('scoped','Allow partner portal for authenticated pilot users'),option('wide','Allow the portal to all client sources')),
  ],
  diagnostics:[
    diagnostic('listener','proxy','Check the data listener and separate management address',state=>{
      if (!patched(state)) return 'M1 remains reachable. P1 has no client-facing link; the replacement proxy sees no pilot browser connection.';
      if (!listener(state)) return 'P1 is up and the approved listener is on TCP 3128. The browser is still trying the retired listener on TCP 8080.';
      return 'P1 is up. The browser chooses the TCP 3128 data listener while the M1 management path stays up.';
    }),
    diagnostic('portal','browser','Open a fresh HTTPS connection with the pilot browser',state=>{
      if (!listener(state)) return 'The browser cannot reach the selected proxy endpoint. No HTTP CONNECT decision or origin response is available.';
      if (state.policy==='legacy') return 'The proxy requests authentication with 407 and accepts the pilot credentials. The subsequent CONNECT is denied with 403 by the legacy Access Policy.';
      return 'The proxy establishes the CONNECT tunnel. The origin returns HTTPS 200. The browser reaches the partner portal through the proxy.';
    }),
    diagnostic('log','proxy','Read the proxy transaction for a fresh request',state=>{
      if (!listener(state)) return 'No pilot transaction arrived at the configured proxy listener.';
      if (state.policy==='legacy') return 'A pilot transaction reached the listener and matched the legacy denial.';
      if (state.policy==='wide') return 'The broad allow policy handles the CONNECT. The transaction does not demonstrate an authenticated pilot-only match.';
      return 'The authenticated pilot username and the partner destination matched the scoped Access Policy. The proxy used P2 for the upstream connection.';
    }),
    diagnostic('guest','guest','Connect to the approved listener without pilot credentials',state=>{
      if (!patched(state)) return 'The client-facing link is down. This test cannot verify the access policy.';
      return state.policy==='wide' ? 'The guest reaches the partner using the broad allow policy.'
        : 'The guest receives a proxy authentication challenge and cannot establish an authorized connection to the partner.';
    }),
  ],
  checks:[
    check('path','Verify the proxy data path and the separate management path',(state,history)=>listener(state) && observed(history,'listener',listener),
      'The pilot browser uses the approved P1 listener and the M1 management connection remains reachable.',
      'Move the copper lead to P1, apply the approved PAC profile, then read the listener state.'),
    check('policy','Verify the transaction matched the scoped Access Policy',(state,history)=>ready(state) && observed(history,'log',ready),
      'The proxy matched both the authenticated pilot identity and the approved destination.',
      'Select the authenticated pilot rule and sample the resulting proxy transaction.'),
    check('portal','Verify the complete partner connection',(state,history)=>ready(state) && observed(history,'portal',ready),
      'A new pilot browser connection reached the origin through the explicit proxy.',
      'Open the partner portal after applying the final settings.'),
    check('guest','Verify the unauthenticated guest remains denied',(state,history)=>ready(state) && observed(history,'guest',ready),
      'A fresh guest probe cannot open the partner connection through the proxy.',
      'Run the guest comparison while the corrected pilot proxy path is working.'),
  ],
  resources:[{label:'Cisco Secure Web Appliance packet flow and response codes',url:proxyGuide},
    {label:'Cisco AsyncOS explicit proxy and PAC configuration',url:pacGuide}],
});
