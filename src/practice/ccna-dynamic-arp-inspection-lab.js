import { check, control, diagnostic, lab, link, node, option as o } from './define.js';

const staffVlan = 20;
const laptop = {ip:'10.20.0.47',mac:'0274.0020.0047',port:'Gi1/0/7'};
const printer = {ip:'10.20.0.80',mac:'0274.0020.0080',port:'Gi1/0/8'};
const uplinkPort = 'Te1/1/1';

const inspectsStaff = state => state.inspection==='staff';
const inspectsAccess = state => inspectsStaff(state) && state.trust!=='all';
const permitsLaptop = state => !inspectsAccess(state) || state.printerRule!=='static-only';
const permitsPrinter = state => !inspectsAccess(state) || state.printerRule!=='none';
const permitsGateway = state => !inspectsStaff(state) || state.trust!=='none';

function observedCurrent(diagnosticId, history) {
  const lastChange = history.findLastIndex(event => event.controlId);
  return history.slice(lastChange+1).some(event => event.diagnosticId===diagnosticId);
}

export const ccnaDynamicArpInspectionLab = lab({
  id:'ccna-dynamic-arp-inspection',area:'Security and identity',
  title:'Validate ARP without disconnecting a static printer',
  summary:'Use the DHCP snooping binding table and one approved ARP ACL entry to validate two kinds of endpoints on a Catalyst switch.',
  ticket:'Staff VLAN 20 is receiving ARP packets that do not match the approved endpoint inventory. Enable Dynamic ARP Inspection (DAI) on CLOS-1. The DHCP laptop must still reach its gateway and the statically addressed printer. Run the approved validation case and confirm that CLOS-1 drops the mismatched binding.',
  level:'Associate',kind:'Change',minutes:12,
  constraints:[
    'DHCP snooping is already active on VLAN 20. Its binding table holds the current laptop lease. DAI has its own interface trust setting.',
    `PRINTER-20 is statically configured as ${printer.ip} with MAC ${printer.mac}. Permit this exact pair in one ARP ACL entry and retain the DHCP binding lookup for other endpoints.`,
    `Only the controlled uplink ${uplinkPort} is approved for DAI trust. It carries replies from the gateway, which has a fixed address and is outside the local DHCP binding table.`,
  ],
  nodes:[
    node('laptop','STAFF-LAPTOP','Dynamic IPv4 lease on VLAN 20'),
    node('switch','CLOS-1','Catalyst 9300 access switch','c9300'),
    node('printer','PRINTER-20','Approved static IPv4 endpoint'),
    node('distribution','STAFF-GW','VLAN 20 gateway and upstream DHCP path','c9500'),
  ],
  links:[
    link('laptop','switch',`${laptop.port} · staff access VLAN ${staffVlan}`),
    link('switch','printer',`${printer.port} · staff access VLAN ${staffVlan}`),
    link('switch','distribution',`${uplinkPort} · controlled uplink`),
  ],
  controls:[
    control('inspection','switch','DAI VLAN scope','off',
      o('off','DAI disabled'),o('guest','Enable DAI on guest VLAN 30'),o('staff','Enable DAI on staff VLAN 20')),
    control('printerRule','switch','VLAN 20 ARP ACL','none',
      o('none','No ARP ACL applied'),o('pair','Permit printer pair and check DHCP bindings for other ARP packets'),
      o('static-only','Permit printer pair with the static keyword')),
    control('trust','switch','DAI interface trust','none',
      o('none','All interfaces untrusted'),o('uplink',`Trust only ${uplinkPort}`),o('all','Trust uplink and endpoint ports')),
  ],
  diagnostics:[
    diagnostic('bindings','switch','Read the DHCP snooping binding and static inventory',()=>
      `show ip dhcp snooping binding\n${laptop.ip}  ${laptop.mac}  VLAN ${staffVlan}  ${laptop.port}\nStatic inventory: ${printer.ip}  ${printer.mac}  VLAN ${staffVlan}  ${printer.port}. PRINTER-20 has no DHCP lease.`),
    diagnostic('scope','switch','Read DAI VLAN, trust, and fallback state',state=>{
      const vlan = {off:'none',guest:30,staff:staffVlan}[state.inspection];
      const trust = {none:'none',uplink:uplinkPort,all:'uplink and all endpoint ports'}[state.trust];
      const policy = state.printerRule==='pair' ? 'The printer pair is permitted. DHCP bindings are checked for nonmatching packets.'
        : state.printerRule==='static-only' ? 'The printer pair is permitted. The static setting denies nonmatching packets.'
        : 'No ARP ACL for the printer.';
      return `DAI active VLAN: ${vlan}. DAI trusted interfaces: ${trust}. ${policy}`;
    }),
    diagnostic('laptop-probe','laptop','Resolve the gateway and ping from the leased laptop',state=>{
      if (!permitsLaptop(state)) return 'CLOS-1 discards the laptop’s ARP request. The static ACL implicitly denies the laptop before its valid DHCP binding can be used.';
      if (!permitsGateway(state)) return 'CLOS-1 accepts the laptop’s ARP request. The gateway’s reply enters on an untrusted uplink and has no local DHCP binding to validate it.';
      const verification = !inspectsAccess(state) ? 'The access port is not enforcing DAI for this frame.'
        : 'CLOS-1 checks the laptop’s ARP request against its DHCP snooping entry on VLAN 20.';
      return `${verification} The gateway’s ARP reply arrives on the uplink and the laptop ping returns.`;
    }),
    diagnostic('printer-probe','printer','Resolve the printer and verify a print service connection',state=>{
      if (!permitsLaptop(state)) return 'The laptop’s ARP request is dropped by the static ACL before it reaches the printer.';
      if (!permitsPrinter(state)) return 'The valid laptop ARP request reaches PRINTER-20. The printer reply has no DHCP binding and is dropped. The print service is unreachable.';
      return inspectsAccess(state)
        ? 'CLOS-1 forwards the laptop’s ARP request using the DHCP binding and the printer’s ARP reply using the approved ARP ACL. The print service responds.'
        : 'The print service responds. Its access traffic bypasses DAI validation.';
    }),
    diagnostic('mismatch-probe','switch','Run the approved mismatched-binding validation',state=>
      inspectsAccess(state)
        ? 'CLOS-1 rejects the lab’s mismatched IP-to-MAC binding at the untrusted VLAN 20 ingress port. The DAI drop counter increments.'
        : 'The mismatched binding is forwarded. VLAN 20 traffic is outside inspection or the access port bypasses it through trust.'),
  ],
  checks:[
    check('scope','Verify VLAN 20 inspection and uplink-only trust',(state,history)=>
      inspectsStaff(state) && state.trust==='uplink' && observedCurrent('scope',history),
      'DAI inspects staff VLAN 20 and all endpoint ports remain untrusted.',
      'Enable inspection on VLAN 20, restrict DAI trust to the controlled uplink, and read the current scope.'),
    check('dhcp','Verify that the leased laptop still reaches its gateway',(state,history)=>
      inspectsAccess(state) && permitsLaptop(state) && permitsGateway(state) && observedCurrent('laptop-probe',history),
      'The laptop’s DHCP binding validates its ARP traffic, and the gateway ping succeeds.',
      'Keep DHCP binding lookup enabled and probe the gateway from the laptop after applying the trust policy.'),
    check('printer','Verify that the approved static printer still responds',(state,history)=>
      inspectsAccess(state) && permitsLaptop(state) && permitsPrinter(state) && observedCurrent('printer-probe',history),
      'The exact printer pair is permitted by the ARP ACL, and the print service responds.',
      'Permit the approved printer pair while keeping the DHCP fallback. Run the printer probe from its inspection panel.'),
    check('reject','Verify that an unapproved binding is discarded',(state,history)=>
      inspectsAccess(state) && observedCurrent('mismatch-probe',history),
      'The mismatched binding increments the DAI drop counter.',
      'Leave the endpoint ports untrusted and run the VLAN 20 mismatched-binding validation.'),
  ],
  resources:[
    {label:'Cisco Catalyst 9300 dynamic ARP inspection and ARP ACLs',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/sec/b_1718_sec_9300_cg/configuring_dynamic_arp_inspection.html'},
    {label:'Cisco Catalyst 9300 DHCP snooping and binding database',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/ip/b_1718_ip_9300_cg/configuring_dhcp.html'},
  ],
});
