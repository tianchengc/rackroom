import { check, control, diagnostic, healthyIf, lab, link, node, option as o, upIf } from './define.js';

function duplicateCleared(state) {
  return state.address !== 'collision';
}

function ipamAligned(state) {
  return state.address === 'reserved' && state.reservation === 'approved';
}

const duplicateIp = lab({
  id: 'duplicate-ip-arp', area: 'Network services', title: 'Find a duplicate IPv4 address',
  summary: 'Correlate changing ARP entries with switch MAC learning and the approved IP allocation.',
  ticket: 'LABEL-01 at 10.70.8.44 goes offline intermittently after a spare scanner was connected. Capture the conflicting ARP owners, identify the spare switchport, and return the spare to its approved DHCP reservation.',
  constraints: ['Keep LABEL-01 at 10.70.8.44.', 'Leave both devices connected on their existing VLAN.', 'Use the spare’s approved reservation at 10.70.8.61.'],
  nodes: [
    node('gw','GW-70','VLAN gateway router'),node('sw','ASW-7','Access switch'),
    node('label','LABEL-01','Label printing endpoint'),node('spare','SPARE-01','Inventory scanning endpoint'),
    node('ipam','IPAM / DHCP','Address management server'),
  ],
  links: [
    link('gw','sw','VLAN 70'),
    link('sw','label','Gi1/0/18',healthyIf(duplicateCleared)),
    link('sw','spare','Gi1/0/22',healthyIf(ipamAligned)),
    link('gw','ipam','Central DHCP relay'),
  ],
  controls: [
    control('address','spare','Spare scanner addressing','collision',o('collision','Static 10.70.8.44'),o('manual','Manual 10.70.8.80'),o('reserved','Use DHCP')),
    control('reservation','ipam','Reservation for SPARE-01','missing',o('missing','No reservation'),o('approved','10.70.8.61 → 0200.7000.0022'),o('wrong','10.70.8.61 → 0200.7000.0018')),
  ],
  diagnostics: [
    diagnostic('arp','gw','Compare two ARP samples for 10.70.8.44',state=>duplicateCleared(state)
      ? 'Both samples: 10.70.8.44 → 0200.7000.0018. Only the original device responds.'
      : 'Sample 1: 10.70.8.44 → 0200.7000.0018.\nSample 2: 10.70.8.44 → 0200.7000.0022.\nThe same IP resolved to two locally administered MAC addresses.'),
    diagnostic('mac','sw','Trace both MACs in the VLAN 70 MAC table',()=>
      '0200.7000.0018 → Gi1/0/18, LABEL-01.\n0200.7000.0022 → Gi1/0/22, SPARE-01.'),
    diagnostic('allocation','ipam','Read IPAM records and DHCP reservation',state=>
      '10.70.8.44 is statically reserved for LABEL-01. SPARE-01 is assigned 10.70.8.61 via DHCP. Reservation status: '+state.reservation+'.'),
  ],
  checks: [
    check('provenance','Document the pre-change duplicate and switchport',(_,history)=>
      history.some(event=>event.diagnosticId==='arp'&&event.state.address==='collision')&&history.some(event=>event.diagnosticId==='mac'),
      'Two ARP owners were observed and mapped to Gi1/0/18 and Gi1/0/22.',
      'Read the two ARP samples while the duplicate exists, then locate both MAC addresses in the switch table.'),
    check('stable','Ping LABEL-01 and observe a stable ARP owner',duplicateCleared,
      'Repeated probes to 10.70.8.44 succeed. ARP resolves only to LABEL-01.',
      'The spare still responds to the label printer’s address.'),
    check('lease','Check SPARE-01 lease against IPAM',ipamAligned,
      'SPARE-01 acquired 10.70.8.61 for MAC 0200.7000.0022.',
      'Both the scanner’s DHCP mode and the reservation for its own MAC must match the IPAM allocation.'),
  ],
  resources: [
    {label:'Cisco TCP/IP troubleshooting and duplicate addresses',url:'https://www.cisco.com/en/US/docs/internetworking/troubleshooting/guide/tr1907.html'},
  ],
});

function switchManaged(state) {
  return state.management === 'approved';
}

function assetIdentified(state) {
  return state.asset === 'matched';
}

const switchDiscovery = lab({
  id: 'switch-discovery-inventory', area: 'Network operations', title: 'Identify and register an untracked access switch',
  summary: 'Use neighbor records and a physical label to establish identity, then verify the management and backup paths.',
  ticket: 'A live access switch in the east closet has no inventory entry. Correlate its local and remote uplink ports with its physical asset record. Establish approved out-of-band management and store its running-config backup.',
  constraints: ['Leave the live user uplink and its configuration in service.', 'Identify the cabinet, serial, model and both uplink endpoints.', 'Reach the switch only on the authorized management network.'],
  level:'Associate',kind:'Change',minutes:10,
  nodes: [
    node('dist','DIST-E','Distribution switch'),node('access','UNTRACKED','Access switch'),
    node('user','EAST USERS','Client network'),node('oob','OOB-E','Management switch'),node('vault','NETOPS VAULT','Management and backup server'),
  ],
  links: [
    link('dist','access','Production uplink'),link('access','user','Live user access'),
    link('access','oob','Management Ethernet',upIf(switchManaged)),link('oob','vault','Management VRF'),
  ],
  controls: [
    control('asset','vault','CMDB record','missing',o('missing','Unregistered'),o('neighbor-only','Record discovered hostname only'),o('matched','ASW-E17 · E-03/U19 · FOC1234E017 · mapped ports')),
    control('management','access','Switch management path','none',o('none','Unconfigured'),o('user','Use production VLAN 20'),o('approved','172.20.17.12 on approved management port')),
    control('backup','vault','Running-config backup','none',o('none','Unstored'),o('wrong','Use the DIST-E archive entry'),o('own','Capture and store under ASW-E17')),
  ],
  diagnostics: [
    diagnostic('cdp','dist','Run show cdp neighbors detail',()=>
      'Device ID ASW-E17. Platform C9300-24T. Local Gi1/0/47, remote Gi1/0/48. This confirms adjacency but does not prove rack position or the chassis serial.'),
    diagnostic('lldp','access','Run show lldp neighbors detail',()=>
      'System name DIST-E. Local Gi1/0/48, remote Gi1/0/47. The peer report corroborates the uplink mapping.'),
    diagnostic('asset-label','access','Read chassis and rack labels',()=>
      'Chassis C9300-24T. Serial FOC1234E017. Cabinet E-03, U19. Confirm the database record against the two neighbor reports.'),
    diagnostic('oob','vault','Probe out-of-band management',state=>switchManaged(state)
      ? '172.20.17.12 responds from the management VRF. Production VLAN 20 has no administrative access.'
      : '172.20.17.12 is unreachable from the management VRF.'),
  ],
  checks: [
    check('identity','Confirm the asset record against discovery and label evidence',(state,history)=>
      assetIdentified(state)&&['cdp','lldp','asset-label'].every(id=>history.some(event=>event.diagnosticId===id)),
      'CMDB stores ASW-E17, C9300-24T, serial FOC1234E017, E-03/U19, and DIST-E Gi1/0/47 ↔ Gi1/0/48.',
      'Document the uplink using both discovery reports and match it to the chassis label.'),
    check('management-isolation','Verify OOB reachability and deny user management',switchManaged,
      'The management VRF can reach the device, and the production VLAN cannot administer it.',
      'Use the approved address and management port, outside the user VLAN.'),
    check('vault-backup','Verify a per-device config backup',state=>assetIdentified(state)&&switchManaged(state)&&state.backup==='own',
      'NETOPS VAULT can retrieve the ASW-E17 running-config under its matched asset record.',
      'Establish management and store the right switch configuration under its own asset identity.'),
  ],
  resources: [
    {label:'Cisco IOS XE discovery and displayed neighbor information',url:'https://www.cisco.com/c/en/us/td/docs/routers/ios-xe/system-management/system-management/m_nm-cdp-discover-xe.html'},
    {label:'Cisco LLDP neighbor detail command',url:'https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/cether/command/ce-cr-book/ce-s1.html'},
  ],
});

function privateNameResolves(state) {
  return state.group==='payroll'&&['split','all'].includes(state.dns)&&['app-dns','corp'].includes(state.routes)&&state.access!=='deny';
}

function payrollReachable(state) {
  return privateNameResolves(state)&&state.access!=='dns';
}

const remoteAccess = lab({
  id: 'remote-access-payroll',area:'Security and identity',title:'Repair remote access to one internal application',
  summary:'A remote session authenticates successfully, but receives the wrong authorization and DNS settings.',
  ticket:'Payroll contractors can connect to the remote access gateway but cannot open payroll.corp.example. Assign the approved contractor group profile, resolve the private hostname, and allow only the approved application and DNS destinations.',
  constraints: ['Retain the existing authenticated remote session policy.', 'Internal DNS additionally needs a route and access policy through the tunnel.', 'Do not tunnel regular browsing or allow direct database or management access.'],
  level:'Professional',minutes:12,
  nodes: [
    node('client','REMOTE LAPTOP','Remote workstation'),node('headend','VPN-EDGE','Remote access firewall'),
    node('dns','CORP-DNS','Internal DNS server'),node('app','PAYROLL','Application server'),node('admin','MGMT','Management server'),
  ],
  links: [
    link('client','headend','Authenticated remote client'),link('headend','dns','10.25.2.53 DNS',upIf(privateNameResolves)),
    link('headend','app','10.25.18.40 HTTPS',upIf(payrollReachable)),link('headend','admin','Management zone',upIf(state=>state.access==='wide'&&state.routes==='corp')),
  ],
  controls: [
    control('group','headend','Contractor identity authorization','default',o('default','Default remote access'),o('payroll','Payroll contractors profile'),o('admin','Network administrators profile')),
    control('dns','headend','DNS behavior','public',o('public','Use public resolver only'),o('split','Split DNS for corp.example'),o('all','Force all DNS through corporate resolver')),
    control('routes','headend','Protected networks advertised to client','app-only',o('app-only','Payroll app /32 only'),o('app-dns','Payroll app /32 and corporate resolver /32'),o('corp','All corporate networks')),
    control('access','headend','VPN pool firewall policy','deny',o('deny','Deny internal traffic'),o('dns','Corporate DNS only'),o('scoped','Payroll HTTPS and corporate DNS only'),o('wide','Permit all private destinations')),
  ],
  diagnostics: [
    diagnostic('session','headend','Read session authorization',state=>
      'Authentication succeeded. Assigned profile: '+state.group+'. Internal applications require the payroll contractors profile.'),
    diagnostic('resolver','client','Resolve payroll.corp.example on Secure Client',state=>privateNameResolves(state)
      ? 'Query reached CORP-DNS 10.25.2.53. payroll.corp.example → 10.25.18.40.'
      : 'Private name did not resolve. Compare the authorized group, internal DNS suffix handling, and the route to 10.25.2.53.'),
    diagnostic('flow','headend','Trace contractor application and DNS flows',state=>
      'Approved destinations: TCP/443 → 10.25.18.40, TCP/UDP 53 → 10.25.2.53. Current tunnel routes '+state.routes+'; firewall policy '+state.access+'.'),
  ],
  checks: [
    check('lookup','Resolve the internal payroll hostname',privateNameResolves,
      'Contractor enclave can query the internal resolver and gets 10.25.18.40.',
      'Assign the contractor profile, send the private suffix over the tunnel, and admit the DNS flow.'),
    check('payroll-https','Open payroll HTTPS through the approved VPN flow',payrollReachable,
      'The contractor reaches payroll.corp.example on TCP/443.',
      'Resolve the hostname through the corporate DNS path and admit the approved app flow.'),
    check('scope','Verify private boundaries and local browsing',state=>state.group==='payroll'&&state.dns==='split'&&state.routes==='app-dns'&&state.access==='scoped',
      'Management and DB access are denied. Public name resolution and browsing stay local.',
      'Use split DNS, advertise the two approved host routes and scope firewall access to DNS and payroll HTTPS.'),
  ],
  resources: [
    {label:'Cisco Secure Firewall remote access VPN group policy, DNS and access control',url:'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/management-center/device-config/760/management-center-device-config-76/secure-connections-remote-access.html'},
  ],
});

export const fieldLabs = [duplicateIp,switchDiscovery,remoteAccess];
