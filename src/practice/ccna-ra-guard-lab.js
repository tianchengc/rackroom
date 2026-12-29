import { check, control, diagnostic, healthyIf, lab, link, node, option as o } from './define.js';

const accessProtected = state => state.accessPolicy==='host';
const approvedRouter = state => state.uplinkPolicy==='router';
const onboardingWorks = state => accessProtected(state) && approvedRouter(state);

function observedCurrent(history, id) {
  const lastEdit = history.findLastIndex(event => event.controlId);
  return history.slice(lastEdit+1).some(event => event.diagnosticId===id);
}

export const ccnaRaGuardLab = lab({
  id:'ccna-ipv6-ra-guard',area:'Security and identity',
  title:'Protect an IPv6 access VLAN with RA Guard',
  summary:'Identify the router-facing port, block host-originated router advertisements, and verify that a new client still configures IPv6.',
  ticket:'New users on VLAN 20 sometimes learn an unexpected IPv6 default router. Limit router advertisements to the authorized uplink with RA Guard, then prove that a newly connected workstation learns the campus prefix and router and can reach an IPv6 application. Confirm that an advertisement received on a user port is discarded.',
  level:'Associate',kind:'Change',minutes:9,
  constraints:[
    'Gi1/0/24 faces CAMPUS-GW, the only authorized IPv6 router on VLAN 20. Its link-local address is FE80::1, and it advertises the prefix 2001:DB8:20::/64.',
    'Gi1/0/7 and Gi1/0/8 are endpoint ports. The lab uses a simulated validation packet on Gi1/0/8. No switchport, addressing, or route changes are needed.',
    'The onboarding check starts a fresh IPv6 session and validates the authorized router advertisement in response to a router solicitation. Existing IPv4 forwarding is independent of this check.',
  ],
  nodes:[
    node('client','WORKSTATION','New dual-stack host on Gi1/0/7'),
    node('switch','ACCESS-SW','Catalyst 9300 · VLAN 20 access and uplink','c9300-24t'),
    node('router','CAMPUS-GW','Authorized router on Gi1/0/24','c8200-1n-4t'),
    node('test','VALIDATION','Approved test capture on Gi1/0/8'),
    node('app','CAMPUS-APP','IPv6 and IPv4 application beyond the gateway'),
  ],
  links:[
    link('client','switch','VLAN 20 endpoint'),
    link('test','switch','VLAN 20 · user-port validation'),
    link('switch','router','VLAN 20 · authorized RA and solicitation',healthyIf(approvedRouter)),
    link('router','app','Routed application network'),
  ],
  controls:[
    control('accessPolicy','switch','RA Guard on Gi1/0/7 and Gi1/0/8','none',
      o('none','No RA Guard policy'),o('host','Attach policy with device-role host')),
    control('uplinkPolicy','switch','RA Guard on Gi1/0/24','none',
      o('none','No router-facing policy'),o('host','Attach policy with device-role host'),
      o('router','Attach policy with device-role router')),
  ],
  diagnostics:[
    diagnostic('port-roles','switch','Compare configured roles with the port inventory',state=>
      `Gi1/0/7 and Gi1/0/8: endpoint connections · ${accessProtected(state) ? 'RA Guard HOST role' : 'no RA Guard policy'}.\nGi1/0/24: CAMPUS-GW · ${state.uplinkPolicy==='none' ? 'no RA Guard policy' : `RA Guard ${state.uplinkPolicy.toUpperCase()} role`}.`),
    diagnostic('new-client','client','Reconnect the client and read the IPv6 router and prefix',state=>{
      if (state.uplinkPolicy==='host') return 'The guard classified Gi1/0/24 as host-facing and dropped the authorized router’s advertisement. The fresh client has no usable default router.';
      if (accessProtected(state) && !approvedRouter(state)) return 'No router-facing interface is designated for this VLAN. The fresh client does not receive a solicited router advertisement during the onboarding probe.';
      if (!accessProtected(state)) return 'The campus advertisement arrives, and the capture also contains an unexpected router advertisement from Gi1/0/8. The client’s default router is not reliable.';
      return 'CAMPUS-GW replies to the solicitation on Gi1/0/24. The client configures 2001:DB8:20::25/64 and installs FE80::1 as its default router.';
    }),
    diagnostic('negative-ra','test','Check the approved user-port RA Guard validation',state=>accessProtected(state)
      ? 'RA Guard discarded the validation advertisement on Gi1/0/8. It did not reach the workstation.'
      : 'The validation advertisement entering Gi1/0/8 reached the workstation. This user-facing ingress still accepts router advertisements.'),
    diagnostic('app-probe','client','Test fresh IPv6 and IPv4 connections to CAMPUS-APP',state=>
      onboardingWorks(state)
        ? 'IPv6 HTTPS returned HTTP 200 using FE80::1. IPv4 HTTPS also returned HTTP 200.'
        : 'The IPv6 onboarding path is unverified. IPv4 HTTPS returned HTTP 200.'),
  ],
  checks:[
    check('port-scope','Verify RA Guard matches both user ports and the uplink',(state,history)=>
      onboardingWorks(state) && observedCurrent(history,'port-roles'),
      'The endpoint ports use the host role. The authorized uplink uses the router role.',
      'Apply host policy on the endpoint ports and router policy on Gi1/0/24. Read the current roles.'),
    check('valid-router','Verify a fresh client learns the authorized IPv6 router',(state,history)=>
      onboardingWorks(state) && observedCurrent(history,'new-client'),
      'The new client received the campus prefix and learned FE80::1 through the authorized uplink.',
      'Reconnect the client and verify its effective IPv6 address and default router after applying both roles.'),
    check('drop-ra','Verify the user-port advertisement is dropped',(state,history)=>
      accessProtected(state) && observedCurrent(history,'negative-ra'),
      'The validation advertisement was stopped at its user-facing ingress.',
      'Attach the host role on the user ports and rerun the validation.'),
    check('app','Verify both application connections after the correction',(state,history)=>
      onboardingWorks(state) && observedCurrent(history,'app-probe'),
      'The IPv6 and IPv4 application requests succeeded.',
      'Run the IPv6 and IPv4 application probes after the port policies are applied.'),
  ],
  resources:[
    {label:'Cisco Catalyst 9300 IPv6 First Hop Security and RA Guard',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-17/configuration_guide/sec/b_1717_sec_9300_cg/configuring_ipv6_first_hop_security.html'},
    {label:'Cisco IOS XE IPv6 client learning and router advertisements',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/ip/b_1718_ip_9300_cg/configuring_ipv6_client_ip_address_learning.html'},
  ],
});
