import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const z4Guide = 'https://documentation.meraki.com/SASE_and_SD-WAN/Z-Series_Teleworker_Gateways/Install_and_Get_Started/Z4%2F%2FZ4C_Series_Hardware_Installation_Guide';
const vpnGuide = 'https://documentation.meraki.com/SASE_and_SD-WAN/MX/Design_and_Configure/Configuration_Guides/Site-to-site_VPN/Site-to-Site_VPN_Settings';
const callingGuide = 'https://documentation.meraki.com/Platform_Management/Dashboard_Administration/Design_and_Configure/Architectures_and_Best_Practices/Meraki_and_Cisco_Collaboration_Teleworker_Solution_for_Businesses';
const voice = '10.82.44.0/29';
const guest = '192.168.63.0/24';
const powered = state => state.jumper==='poe';
const works = state => powered(state) && state.voiceVpn;
const approved = state => works(state) && !state.guestVpn;
const observed = (history,...ids) => ids.every(id=>history.some(event=>event.diagnosticId===id));
const fresh = history => history.slice(history.findLastIndex(event=>event.controlId)+1);

export const merakiZ4TeleworkerVoiceLab = lab({
  id:'meraki-z4-teleworker-voice',area:'Meraki teleworker and hub operations',level:'Associate',kind:'Incident',minutes:10,
  title:'Bring a teleworker desk phone online over Meraki Auto VPN',
  summary:'Trace PoE, the private calling subnet, and the hub return route. Verify the phone while the guest network continues to use local Internet.',
  ticket:'A remote employee was sent a Z4 and an enterprise desk phone. The gateway has Internet, Dashboard access, and an established Auto VPN tunnel. The phone is dark on an ordinary LAN jack, and its subnet was omitted from the rollout. Restore the approved corporate extension and keep household guest traffic local.',
  constraints:[
    'The phone has no external power supply and is staged for untagged access on the existing voice VLAN 44. The far-right PoE+ LAN port is already an access port for this VLAN. The other rear LAN jacks are in the guest VLAN.',
    `Advertise only the approved voice subnet ${voice}. The Z4 is an Auto VPN spoke with an existing split-tunnel connection to HQ. Keep guest subnet ${guest} local and preserve the existing guest isolation policy.`,
    'DHCP on VLAN 44 already supplies the private provisioning server. The corporate hub, calling servers, and the ISP handoff are in service.',
  ],
  nodes:[
    node('phone','HOME OFFICE PHONE','Cisco 8841 · enterprise firmware · PoE and private calling','cp-8841-k9'),
    node('z4','HOME Z4','Dedicated WAN jack, ordinary LAN jacks, and far-right PoE+ LAN','z4'),
    node('dashboard','MERAKI DASHBOARD','Spoke status and local network participation','dashboard'),
    node('hq','HQ VPN HUB','Existing Auto VPN headend and return route','mx450'),
    node('call','CORPORATE CALLING','Private Cisco Unified Communications Manager and test extension','cucm'),
    node('guest','GUEST LAPTOP','Existing guest WLAN with local Internet and private access excluded'),
  ],
  links:[
    {...link('phone','z4','Phone patch lead · PoE+ and voice access',upIf(powered)),connected:state=>state.jumper!==null},
    link('z4','dashboard','Cloud management through the wired WAN'),
    link('z4','hq','Established Auto VPN tunnel'),
    link('hq','call','Private calling network'),
    link('phone','call','Phone provisioning, registration, and bidirectional voice',upIf(works)),
    link('guest','z4','Existing guest WLAN and local Internet'),
  ],
  controls:[
    patchCable('jumper','z4','Desk phone · switch end of the Ethernet lead','data','copper',
      option('data','Ordinary LAN · data only'),option('poe','Far-right LAN · PoE+ and voice VLAN 44')),
    control('voiceVpn','dashboard','Site-to-site VPN · voice subnet '+voice,false,
      option(false,'VPN disabled'),option(true,'VPN enabled')),
    control('guestVpn','dashboard','Site-to-site VPN · guest subnet '+guest,false,
      option(false,'VPN disabled'),option(true,'VPN enabled')),
  ],
  diagnostics:[
    diagnostic('jack','z4','Read the rear port labels and link state',state=>
      `The wired Internet jack is up. The far-right LAN jack provides PoE+ and connects to VLAN 44. The phone is ${powered(state) ? 'on that powered jack' : state.jumper ? 'on an ordinary LAN data jack with no PoE' : 'unplugged'}.`),
    diagnostic('tunnel','dashboard','Read telemetry for the tunnel and advertised local subnets',state=>
      `HQ tunnel established · split tunnel. Voice ${voice}: ${state.voiceVpn ? 'advertised' : 'VPN disabled'}. Guest ${guest}: ${state.guestVpn ? 'advertised outside the approved scope' : 'local Internet only'}.`),
    diagnostic('hub','hq','Check the HQ return route and guest advertisement',state=>
      `HQ ${state.voiceVpn ? 'learns '+voice+' from the home Z4' : 'has no VPN return route for '+voice}. ${state.guestVpn ? 'The guest prefix appears in the VPN routing table. Remove the unintended advertisement.' : 'The guest prefix is absent from the VPN routing table.'}`),
    diagnostic('registration','phone','Read power, DHCP provisioning, and current registration',state=>{
      if (!powered(state)) return 'The phone has no PoE and no active network session.';
      const lease = 'The phone has power and a VLAN 44 DHCP lease. DHCP option 150 points to the corporate provisioning server.';
      return works(state) ? lease+' The device downloads its configuration and registers to Unified CM.' : lease+' The private provisioning connection times out.';
    }),
    diagnostic('call','call','Start a new internal call and test audio both ways',state=>works(state)
      ? 'The test extension rings. Both ends hear the new test call through the private corporate path.'
      : 'The phone has yet to register. The new internal test call cannot be completed.'),
    diagnostic('guest','guest','Test public browsing and private reachability from the guest WLAN',state=>
      `A new public-site request exits the local broadband WAN. The existing guest policy denies access to the private calling service.${state.guestVpn ? ' Dashboard still advertises the guest subnet to HQ.' : ''}`),
  ],
  checks:[
    check('baseline','Identify the missing power and the missing VPN participation',(_state,history)=>
      observed(history.filter(e=>e.state?.jumper==='data' && !e.state.voiceVpn),'jack','tunnel','registration','guest'),
    'The phone is on an unpowered jack. The VPN peer is up, and the voice prefix is excluded. Guest Internet works through the local WAN.',
    'Before moving the lead or changing the VPN, read the jack and tunnel, check registration, and run the guest test.'),
    check('provision','Verify powered voice access, registration, and the scoped route',(state,history)=>
      approved(state) && observed(fresh(history),'jack','tunnel','hub','registration'),
    'The phone is powered on the voice jack and is registered. HQ has a return route for voice only.',
    'Patch the phone to the far-right jack, enable the voice subnet for VPN, and refresh the local interface, advertised routes, hub, and registration.'),
    check('service','Verify a fresh call and continuing guest Internet',(state,history)=>
      approved(state) && observed(fresh(history),'call','guest'),
    'Both directions of the corporate call work. Guest Internet still exits locally, and private calling remains out of reach from the guest network.',
    'After the final change, place a new call and rerun the guest tests.'),
  ],
  resources:[{label:'Cisco Meraki Z4/Z4C hardware guide',url:z4Guide},
    {label:'Cisco Meraki Auto VPN local network participation',url:vpnGuide},
    {label:'Cisco Meraki and Cisco Collaboration teleworker design',url:callingGuide}],
});
