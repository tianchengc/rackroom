import { check, control, diagnostic, healthyIf, lab, link, node, option as o, patchCable } from './define.js';

const metroPatched = state => state.serviceLead==='metro';
const native400 = state => metroPatched(state) && state.portMode==='native';
const frameMtu = {standard:1514,9216:9216,9600:9600};
const trialFrame = 9000+14+2*4;
const approvedFrameMtu = 9216;

function freshObservation(id,history,predicate,controlIds) {
  const lastChange = history.findLastIndex(event=>controlIds.includes(event.controlId));
  return history.slice(lastChange+1).some(event=>event.diagnosticId===id && predicate(event.state));
}

const fr4Turnup = lab({
  id:'provider-400g-fr4-turnup',
  area:'Service provider',
  title:'Commission a native 400G FR4 metro link',
  summary:'Trace the duplex fiber, match the Ethernet mode, and prove that both ordinary traffic and full-size labeled frames pass.',
  ticket:'Turn up the new 400G metro path between WEST-PE and EAST-CORE. Remove the local optical test loop, connect the approved duplex pair, set the west port to native 400G, and match the east frame MTU. Verify remote reception and the forward error correction counters under load before handoff.',
  level:'Professional',kind:'Change',minutes:12,
  constraints:[
    'Use the qualified 1.4 km duplex single-mode pair. Both assigned ports have Cisco QDD-400G-FR4-S optics with LC connectors.',
    'The service uses one 400GbE interface, host-side RS-FEC, and a 9,216-byte Layer 2 MTU at each end. The west frame MTU is already correct.',
    'The large-packet test uses a 9,000-byte IP packet, two MPLS labels, and an untagged Ethernet header. Leave the existing production link in service.',
  ],
  nodes:[
    node('west','WEST-PE','Cisco 8101-32FH west endpoint','cisco8100xr'),
    node('panel','OPTICAL FRAME','Duplex LC metro and test cross-connects'),
    node('east','EAST-CORE','Cisco 8808 with 400GbE line card','cisco8800'),
    node('test','SERVICE TEST','Bidirectional Ethernet and MPLS-frame test generator'),
  ],
  links:[
    link('test','west','Isolated traffic source'),
    {...link('west','panel','Local optical test loop',()=> 'degraded'),connected:state=>state.serviceLead==='loop'},
    {...link('west','panel','Duplex pair to east site',healthyIf(native400)),connected:metroPatched},
    link('panel','east','Fixed 1.4 km metro span',healthyIf(native400)),
    link('west','east','Existing production path'),
  ],
  controls:[
    patchCable('serviceLead','panel','WEST-PE duplex LC jumper','loop','fiber',
      o('loop','Local TX/RX test loop'),o('metro','Approved metro pair to EAST-CORE'),o('parking','Unused parking adapter')),
    control('portMode','west','West 400G port client mode','breakout',
      o('breakout','4 × 100GbE breakout setting'),o('native','1 × 400GbE native')),
    control('frameMtu','east','East physical interface MTU','standard',
      o('standard','1,514 bytes'),o('9216','9,216 bytes'),o('9600','9,600 bytes')),
  ],
  diagnostics:[
    diagnostic('optics','panel','Trace the jumper and read remote optical reception',state=>{
      if (state.serviceLead==='loop') return 'The west optic receives its own transmitted light through the local loop. The east receiver sees no light from WEST-PE.';
      if (!metroPatched(state)) return 'The new cross-connect is open. There is no end-to-end optical path.';
      return 'The installed FR4 optics match, and the east and west receive powers are within the qualified budget on the duplex metro pair.';
    }),
    diagnostic('ethernet','west','Compare Ethernet client mode and link state',state=>{
      if (state.portMode==='breakout') return 'West is staged for four 100G clients, but the service requires one 400G interface and the installed FR4 optic presents a duplex 400G path.';
      return native400(state) ? 'Both ends report 400GbE up with host-side RS-FEC.' : 'The native 400GbE mode is set. The remote Ethernet link has not come up.';
    }),
    diagnostic('test-sizes','test','Send small and large frames out the new link',state=>{
      if (!native400(state)) return 'The new link is unavailable. The traffic generator does not use the production path.';
      const jumbo = frameMtu[state.frameMtu]>=trialFrame ? 'passed' : 'failed at the EAST-CORE port MTU';
      return '256-byte bidirectional test: passed. '+trialFrame+'-byte bidirectional test: '+jumbo+'.';
    }),
    diagnostic('fec-window','east','Read RS-FEC and error counters after a loaded sample',state=>
      native400(state) ? 'Loaded 400GbE sample: host RS-FEC active, 18 corrected codewords, 0 uncorrectable codewords, and 0 new CRC errors.'
        : 'No valid far-end 400GbE link. Correct the optical path and client mode before sampling FEC.'),
  ],
  checks:[
    check('physical','Verify the remote optical path and native 400GbE',
      native400,'The approved metro pair connects the two FR4 optics and both interfaces report one 400GbE link.',
      'The local optical loop does not reach the east site. Use the metro pair and one 400GbE client.'),
    check('small-frames','Verify bidirectional ordinary traffic over the new link',
      native400,'The 256-byte tests pass on the new link in both directions.',
      'Establish the native 400GbE link and test the assigned path.'),
    check('jumbo','Verify the labeled payload fits the approved MTU',
      state=>native400(state) && frameMtu[state.frameMtu]===approvedFrameMtu,
      'The 9,022-byte labeled frame fits both 9,216-byte interfaces.',
      'Check the 9,022-byte bidirectional frame against the approved 9,216-byte MTU on both endpoints.'),
    check('fec','Record a clean loaded RS-FEC sample',(state,history)=>
      native400(state) && freshObservation('fec-window',history,native400,['portMode','serviceLead']),
      'After the physical and mode changes, the new link passed the loaded sample with no uncorrectable codewords or CRC errors.',
      'Read the loaded FEC and error counters after turning up the final optical path.'),
  ],
  resources:[
    {label:'Cisco QSFP-DD FR4 duplex optics and host FEC',url:'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/datasheet-c78-743172.html'},
    {label:'Cisco 8000 Ethernet interface capabilities and diagnostics',url:'https://www.cisco.com/c/en/us/td/docs/iosxr/cisco8000/interfaces-and-hardware-component/configuration-guide/interfaces-and-hardware-component-config-cisco8000/ethernet-interfaces-overview/ethernet-interface-fundamentals.html'},
    {label:'Cisco host FEC and Ethernet optical links',url:'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/implementation-optics-wp.html'},
  ],
});

const customerRt = '65000:410';
const tenantRt = '65000:490';
const westSite = '10.41.10.0/24';
const eastSite = '10.41.20.0/24';
const tenantPrefix = '10.90.40.0/24';
const routeTargets = {customer:[customerRt],tenant:[tenantRt],both:[customerRt,tenantRt]};
const vpnControls = ['westExport','eastImport'];
const vpnReturn = state => routeTargets[state.westExport].some(rt=>routeTargets[state.eastImport].includes(rt));
const westImportedByTenant = state => routeTargets[state.westExport].includes(tenantRt);
const tenantImportedByEast = state => routeTargets[state.eastImport].includes(tenantRt);
const vpnIsolated = state => !westImportedByTenant(state) && !tenantImportedByEast(state);

const l3vpnReturn = lab({
  id:'provider-l3vpn-return-target',
  area:'Service provider',
  title:'Restore a customer VPN’s return route without leaking a tenant prefix',
  summary:'Compare the forward and return VRF lookups even though the MPLS backbone is healthy.',
  ticket:'The west customer site can send toward the east site, but the application cannot complete a request and reply after a route-target change. Trace both directions through the customer VRF and restore the approved VPN export. Confirm the unrelated tenant can neither learn the west customer route nor appear in the east customer routing table.',
  level:'Professional',kind:'Incident',minutes:12,
  constraints:[
    'Keep both CE links, BGP VPNv4 sessions, transport labels, and the provider core in service.',
    `The customer VRF uses ${customerRt} at both sites. The unrelated facility tenant uses ${tenantRt} and must remain separate.`,
    'Use sourced probes from the actual customer LAN addresses. Provider loopback reachability checks only the MPLS transport.',
  ],
  nodes:[
    node('ceWest','CE-WEST','West customer application client'),
    node('west','PE-WEST','Cisco 8100 IOS XR customer VRF','cisco8100xr'),
    node('core','CORE','Cisco 8800 MPLS provider core','cisco8800'),
    node('east','PE-EAST','NCS 5500 customer and facility VRFs','ncs5500'),
    node('ceEast','CE-EAST','East customer application server'),
    node('tenant','FACILITY','Unrelated facility tenant routing view'),
  ],
  links:[
    link('ceWest','west','West customer handoff'),
    link('west','core','MPLS west transit'),
    link('core','east','MPLS east transit'),
    link('east','ceEast','East customer handoff',healthyIf(vpnReturn)),
    link('east','tenant','Facility handoff in separate VRF',healthyIf(vpnIsolated)),
  ],
  controls:[
    control('westExport','west','West customer VRF export RT','tenant',
      o('customer',customerRt+' · customer only'),o('tenant',tenantRt+' · facility only'),o('both','Both route targets')),
    control('eastImport','east','East customer VRF import RT','customer',
      o('customer',customerRt+' · customer only'),o('both','Both route targets'),o('tenant',tenantRt+' · facility only')),
  ],
  diagnostics:[
    diagnostic('transport','core','Check PE loopback reachability and transport labels',()=>
      'Both PE loopbacks are reachable and have transport label entries. Customer VRF lookups are on the two PEs.'),
    diagnostic('forward-lookup','west','Look up the east customer subnet in the west VRF',()=>
      `${eastSite} is installed via PE-EAST with a VPN label. The route’s ${customerRt} matches the west import policy.`),
    diagnostic('return-lookup','east','Compare VPNv4 and local VRF lookups for the west subnet',state=>{
      const route = vpnReturn(state) ? 'The west route is installed in the east customer VRF.' : 'The route is visible in VPNv4 but is absent from the east customer VRF.';
      return `VPNv4 sees ${westSite} with RT ${routeTargets[state.westExport].join(', ')}. East customer imports ${routeTargets[state.eastImport].join(', ')}. ${route}`;
    }),
    diagnostic('customer-probes','ceWest','Run sourced request and reply probes from both sites',state=>
      vpnReturn(state)
        ? 'The west client and east server exchange application traffic with their original customer addresses. Each site has a usable route to the other LAN.'
        : 'West-to-east packets arrive at the server, but the response cannot reach the west LAN. An east-sourced probe has no west route in its customer VRF.'),
    diagnostic('rt-isolation','tenant','Compare facility and customer import results',state=>{
      const facilityResult = westImportedByTenant(state) ? 'Facility installed '+westSite : 'Facility did not import '+westSite;
      const customerResult = tenantImportedByEast(state) ? 'East customer installed '+tenantPrefix : 'East customer did not import '+tenantPrefix;
      return facilityResult+'.\n'+customerResult+'.';
    }),
  ],
  checks:[
    check('forward','Confirm the west PE has the east customer route',()=>true,
      'The west customer VRF already has the east subnet and its VPN label.',
      'Check the east customer route in the west PE VRF.'),
    check('return','Record the restored east-to-west customer VRF lookup',(state,history)=>
      vpnReturn(state) && freshObservation('return-lookup',history,vpnReturn,vpnControls),
      'The east customer VRF imports the west route and can send toward the west customer LAN.',
      'Match export and import for the west route, then read the east return lookup.'),
    check('service','Verify the actual customer request and response',(state,history)=>
      vpnReturn(state) && freshObservation('customer-probes',history,vpnReturn,vpnControls),
      'The customer request and response both reach their destinations using the service VRF.',
      'After restoring the return route, run the sourced application probes.'),
    check('isolation','Verify two-way separation from the facility tenant',(state,history)=>
      vpnIsolated(state) && freshObservation('rt-isolation',history,vpnIsolated,vpnControls),
      'The east customer VRF rejects the facility prefix and the facility VRF rejects the west customer prefix.',
      'Use the customer route target alone for this service. Compare both tenants after the change.'),
  ],
  resources:[
    {label:'Cisco 8000 MPLS L3VPN and route-target import/export',url:'https://www.cisco.com/c/en/us/td/docs/iosxr/cisco8000/l3vpn/l3vpn-config-cisco8000/mpls-l3vpn-fundamentals-and-core-deployment-w/mpls-layer-3-vpn-services.html'},
    {label:'Cisco 8000 MPLS transport and L3VPN service verification',url:'https://www.cisco.com/c/en/us/td/docs/iosxr/cisco8000/l3vpn/l3vpn-config-cisco8000/mpls-l3vpn-fundamentals-and-core-deployment-w/verify-mpls-l3vpn-configuration.html'},
  ],
});

export const providerTransportLabs = [fr4Turnup,l3vpnReturn];
