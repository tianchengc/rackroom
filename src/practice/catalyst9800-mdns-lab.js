import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const guide = 'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/17-15/config-guide/b_wl_17_15_cg/m_conf_la_bonjour_lmode.html';
const printer = '_ipp._tcp.local';
const display = '_airplay._tcp.local';
const consoleReads = {
  'show mdns-sd summary':'policy',
  'show mdns-sd cache wired':'cache',
  'show mdns-sd service-list pilot-floor-out out':'output-list',
};

const seesPrinter = state => state.outputList !== 'empty';
const seesDisplay = state => state.outputList === 'all';
const diagnosed = (history,...ids) => ids.every(id=>history.some(event=>event.diagnosticId===id));
const recent = history => history.slice(history.findLastIndex(event=>event.controlId)+1);

export const catalyst9800MdnsLab = lab({
  id:'catalyst9800-mdns-discovery',area:'Catalyst 9800 wireless operations',level:'Professional',kind:'Incident',minutes:9,
  title:'Restore printer discovery on one staff WLAN',
  summary:'Separate Bonjour discovery from IP connectivity. Use the Catalyst 9800 service peer and its upstream switch to find why a pilot WLAN never receives a printer record.',
  ticket:'Staff on PILOT-FLOOR can print to a known IP address, but the print dialog no longer finds STUDY-PRINT. Restore Bonjour browsing for that printer on the pilot profile. The nearby AirPlay display and staff on the reference WLAN must stay out of the change.',
  constraints:[
    'The AP uses local mode and central switching. The controller operates as a Bonjour service peer to the Catalyst 9300 service discovery gateway (SDG) on the same wireless management subnet. The wired printer is in VLAN 60 and the pilot WLAN is in VLAN 41.',
    'The pilot policy already permits the two test queries on ingress. Review the services learned from the SDG and make the narrow change in the existing PILOT-FLOOR-OUT egress list. The reference WLAN has its own policy and already has IP access to the printer.',
    'Use fresh lookup and print attempts to compare discovery with direct IPv4 connectivity. The existing routing, ACLs, and service-routing peer are outside the ticket.',
  ],
  nodes:[
    node('pilot','PILOT-FLOOR LAPTOP','WLAN 41 · client printer browser and IPP'),
    node('reference','REFERENCE LAPTOP','WLAN 42 · separate policy profile'),
    node('ap','PILOT ACCESS POINT','Cisco CW9166I · local mode','cw9166i'),
    node('wlc','WIRELESS CONTROLLER','Cisco Catalyst 9800-80 · IOS XE 17.15 · Bonjour service peer','c9800-80-k9'),
    node('sdg','SERVICE DISCOVERY GATEWAY','Cisco Catalyst 9300 · wired advertisements and service-routing','c9300-48p'),
    node('printer','STUDY-PRINT','Wired IPP printer · 10.84.60.25'),
    node('display','MEETING-DISPLAY','Wired AirPlay service in the same services VLAN'),
  ],
  links:[
    link('pilot','ap','Pilot client over WLAN 41'),link('reference','ap','Reference client over WLAN 42'),
    link('ap','wlc','CAPWAP and centrally switched client traffic'),
    link('wlc','sdg','802.1Q trunk and established Bonjour service-routing peer'),
    link('sdg','printer','VLAN 60 · IPP traffic and service advertisement'),
    link('sdg','display','VLAN 60 · AirPlay service advertisement'),
    link('wlc','pilot','Scoped Bonjour discovery response',healthyIf(seesPrinter)),
  ],
  consoles:{wlc:{
    label:'IOS XE',readOnly:true,hint:'show mdns-sd cache wired',help:Object.keys(consoleReads).join('\n'),
    execute:(line,_mode,api)=>Object.hasOwn(consoleReads,line) ? api.inspect(consoleReads[line]) : '% Type ? for the supported read-only commands.',
  }},
  controls:[
    control('outputList','wlc','PILOT-FLOOR-OUT · response service types','empty',
      option('empty','Implicit deny · no matching service type'),
      option('printer','PRINTER-IPP only'),
      option('all','PRINTER-IPP and APPLE-TV')),
  ],
  diagnostics:[
    diagnostic('policy','wlc','Read the active WLAN discovery policies',()=>[
      'mDNS gateway enabled · WLC service-peer mode · SDG 10.84.10.1 reachable',
      'WLAN 41 PILOT-FLOOR · service policy PILOT-PRINT · ingress PILOT-FLOOR-IN · egress PILOT-FLOOR-OUT',
      'WLAN 42 STAFF-REFERENCE · separate service policy STAFF-STANDARD',
    ].join('\n')),
    diagnostic('cache','wlc','Read wired service instances learned from the SDG',()=>[
      'Wired service records learned on VLAN 60',
      `PRINTER-IPP · STUDY-PRINT · ${printer} · 10.84.60.25`,
      `APPLE-TV · MEETING-DISPLAY · ${display} · 10.84.60.31`,
    ].join('\n')),
    diagnostic('output-list','wlc','Inspect the pilot response list',state=>[
      'PILOT-FLOOR-OUT · Out',
      seesPrinter(state) ? 'PRINTER-IPP · Any' : 'No matching service types',
      ...(seesDisplay(state) ? ['APPLE-TV · Any'] : []),
      'Implicit deny for all other discovery responses',
    ].join('\n')),
    diagnostic('sdg-peer','sdg','Check the wired gateway and peer',()=>
      'The SDG learns STUDY-PRINT and MEETING-DISPLAY announcements on VLAN 60. Its wireless service peer is up over the WMI subnet. VLAN 41 already routes to 10.84.60.25:631.'),
    diagnostic('pilot-direct','pilot','Send a print job to the known printer IP',()=>
      'IPP request to 10.84.60.25:631 succeeds. STUDY-PRINT accepts the job by IP address.'),
    diagnostic('pilot-browse','pilot','Start a fresh browser lookup and select STUDY-PRINT',state=>
      seesPrinter(state)
        ? `Fresh ${printer} lookup returns STUDY-PRINT at 10.84.60.25. Selecting it sends a new IPP job successfully.`
        : `Fresh ${printer} lookup returns no printer. The browser has no printer record to select.`),
    diagnostic('pilot-display','pilot','Browse for the unrequested AirPlay display',state=>
      seesDisplay(state) ? `Fresh ${display} lookup unexpectedly returns MEETING-DISPLAY.` : `Fresh ${display} lookup returns no display.`),
    diagnostic('reference-browse','reference','Compare the separate WLAN with a fresh print lookup',()=>
      `WLAN 42 returns no ${printer} result. A direct IPP request to STUDY-PRINT still succeeds.`),
  ],
  checks:[
    check('baseline','Locate the boundary between discovery and forwarding',(_state,history)=>{
      const firstChange = history.findIndex(event=>event.controlId);
      return diagnosed(firstChange<0 ? history : history.slice(0,firstChange),
        'sdg-peer','policy','cache','output-list','pilot-direct','pilot-browse');
    },'The peer already carries the printer record and IPP works by IP. The pilot response list has no match for the record.',
    'Before a change, check the gateway, both WLAN policies, the learned wired records, the outbound list, and the two pilot tests.'),
    check('print','Restore printer discovery and print by the discovered address',(state,history)=>
      seesPrinter(state) && diagnosed(recent(history),'output-list','pilot-browse'),
    'The new pilot lookup returns STUDY-PRINT and the client uses the discovered address for IPP.',
    'Review the active egress list and make a fresh pilot lookup and print attempt.'),
    check('scope','Prove the service type and WLAN boundary',(state,history)=>
      state.outputList==='printer' && diagnosed(recent(history),'pilot-display','reference-browse','pilot-direct'),
    'The display is still hidden, the reference WLAN keeps its original discovery behavior, and direct IPP continues to work.',
    'Limit the pilot response list to the ticketed service type and rerun the display, reference WLAN, and direct IPP checks.'),
  ],
  resources:[{label:'Cisco IOS XE 17.15 Local Area Bonjour for wireless local mode',url:guide}],
});
