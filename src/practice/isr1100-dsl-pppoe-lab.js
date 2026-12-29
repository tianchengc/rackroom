import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const dslGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/access/isr1100/software/configuration/guide/isr1100-sw-config/m_configuring_adsl_vdsl.html';
const mssReference = 'https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipapp/iap-cr-book/iap-i2.html';
const wanMtu = 1492;
const ipv4TcpHeaders = 40;
const approvedMss = wanMtu - ipv4TcpHeaders;
const uncappedMss = 1460;
const settings = [1400,approvedMss,uncappedMss];
const original = state => state.mss===null;
const advertisedMss = state => state.mss ?? uncappedMss;
const transferFits = state => advertisedMss(state)+ipv4TcpHeaders<=wanMtu;
const showConfig = 'show running-config interface vlan20';

const readings = {
  'show controllers vdsl 0/2/0':'dsl',
  'show pppoe session':'pppoe',
  'show ip interface dialer1':'wan-mtu',
};

const console = {
  label:'C1117-4P IOS XE',
  hint:'show controllers vdsl 0/2/0',
  help:Object.keys(readings).join('\n'),
  privilegedHelp:showConfig,
  configHelp:'interface Vlan20',
  interfaceHelp:'ip tcp adjust-mss <bytes>\nno ip tcp adjust-mss',
  configurationInterface:['vlan20','vl20'],
  execute(command,mode,api) {
    if (['user','privileged'].includes(mode) && Object.hasOwn(readings,command)) return api.inspect(readings[command]);
    if (mode==='privileged' && command.replace(/vlan +20$/,'vlan20')===showConfig) return api.inspect('lan-config');
    if (mode==='interface' && command==='no ip tcp adjust-mss') {
      api.apply('mss',null);
      return '';
    }
    const value = /^ip tcp adjust-mss (\d+)$/.exec(command)?.[1];
    if (mode==='interface' && value) {
      const selected = Number(value);
      if (!settings.includes(selected)) return '% This exercise models MSS values '+settings.join(', ')+'.';
      api.apply('mss',selected);
      return '';
    }
    return '% Command unavailable in this mode. Type ? for help.';
  },
};

function observed(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

function currentEvidence(history) {
  return history.slice(history.findLastIndex(event=>event.controlId==='mss')+1);
}

export const isr1100DslPppoeLab = lab({
  id:'isr1100-dsl-pppoe-mtu',area:'Installed integrated branch routing',level:'Professional',kind:'Incident',minutes:13,
  title:'Restore large HTTPS downloads on an ISR 1100 DSL branch',
  summary:'Trace VDSL2, PPPoE and packet size separately, then verify a scoped TCP change on a fresh connection.',
  ticket:'After a C1117-4P router replacement, the branch’s catalog workstation can reach its gateway and small requests still succeed. The daily catalog download stalls. Collect evidence for the provider, restore the download with the approved branch-side change, and preserve the independent status client.',
  constraints:[
    'The provider confirms VDSL2 Packet Transfer Mode (PTM), an active PPPoE subscription, and the standard frame budget for this circuit. Keep the DSL wiring, Dialer1, routing, NAT and provider settings as found.',
    'The approved change affects new IPv4 TCP connections crossing the Vlan20 gateway. Use the largest TCP maximum segment size (MSS) that fits the measured path with 20 bytes each for the base IPv4 and TCP headers. Preserve Vlan30.',
    'After the change, open a new HTTPS connection, repeat the IPv4 tests with Don’t Fragment (DF) set, and check the independent client and the original PPPoE session.',
  ],
  nodes:[
    node('workstation','CATALOG WORKSTATION','VLAN 20 endpoint with an interactive transfer and packet-size probe'),
    node('edge','BR-1117','C1117-4P integrated LAN gateway, VDSL2 modem and IOS XE PPPoE client','c1117-4p'),
    node('access','DSL ACCESS','Provider DSL access multiplexer forwarding PTM Ethernet frames'),
    node('bng','PROVIDER GATEWAY','Broadband network gateway terminating the PPPoE session'),
    node('app','CATALOG SERVICE','HTTPS origin with a TCP capture for a fresh connection'),
    node('reference','STATUS CLIENT','Independent VLAN 30 transaction over the same circuit'),
    node('status','STATUS SERVICE','Separate HTTP endpoint for the VLAN 30 reference transaction'),
  ],
  links:[
    link('workstation','edge','VLAN 20 · Ethernet access and routed gateway'),
    link('edge','access','Copper VDSL2 · Packet Transfer Mode'),
    link('access','bng','Ethernet access network · PPPoE session'),
    link('bng','app','Routed Internet · catalog HTTPS',healthyIf(transferFits)),
    link('reference','edge','VLAN 30 · independent status request'),
    link('bng','status','Routed Internet · small status response'),
  ],
  consoles:{edge:console},
  controls:[{...control('mss','edge','Vlan20 IPv4 TCP MSS adjustment',null,
    option(null,'Unset'),...settings.map(value=>option(value,value+' bytes'))),consoleOnly:true}],
  diagnostics:[
    diagnostic('dsl','edge','Verify DSL training and PTM state',()=>
      'Controller VDSL 0/2/0 is UP\nModem Status: Showtime\nTrained Mode: VDSL2 profile 17a\nTC Mode: PTM\nNo retrains or new CRC errors during the failed download.'),
    diagnostic('pppoe','edge','Verify the PPPoE session and its Dialer binding',()=>
      '1 client session\nSID   Port           VT   VA   State\n84    Ethernet0/2/0  Di1  Vi1  UP\nPPP IPv4 is open. Dialer1 has its negotiated address and the existing default route.'),
    diagnostic('wan-mtu','edge','Read the IPv4 MTU on Dialer1',()=>
      'Dialer1 has IPv4 address 198.51.100.18/32.\nIPv4 MTU is '+wanMtu+' bytes.'),
    diagnostic('lan-config','edge','Read the catalog VLAN’s routed interface configuration',state=>[
      'interface Vlan20',' ip address 192.168.20.1 255.255.255.0',' ip nat inside',
      ...(original(state) ? [] : [' ip tcp adjust-mss '+state.mss]),'end',
    ].join('\n')),
    diagnostic('df','workstation','Probe the remote service at and above the IPv4 size limit',()=>
      'DF set on every probe. Sizes include the IPv4 header.\n56-byte ICMP payload (84-byte packet): 4/4 replies.\n1464-byte payload (1492-byte packet): 4/4 replies.\n1465-byte payload (1493-byte packet): fragmentation needed, MTU 1492.'),
    diagnostic('https','workstation','Download the catalog over a new HTTPS connection',state=>transferFits(state)
      ? 'A fresh TLS connection receives HTTP 200 and all 262144 bytes of the catalog. The client validates the file.'
      : 'TCP and TLS connect on the fresh session. The server begins the response, but the 262144-byte download stalls on retransmissions.'),
    diagnostic('capture','app','Inspect a fresh HTTPS flow at the server',state=>{
      const mss = advertisedMss(state);
      const packet = mss+ipv4TcpHeaders;
      return 'The client SYN at the server advertises MSS '+mss+'. The server sends IPv4 packets up to '+packet+' bytes. '+(transferFits(state)
        ? 'Catalog data is acknowledged throughout the response.'
        : 'The largest DF packets are retransmitted without being acknowledged. No fragmentation-needed message reaches this sender.');
    }),
    diagnostic('reference','reference','Send a new status request from VLAN 30',()=>
      'The independent status request returns HTTP 200 and its small response over PPPoE session 84.'),
  ],
  checks:[
    check('baseline','Distinguish the transfer failure from a DSL or PPPoE outage',(_state,history)=>
      observed(history.filter(event=>event.state && original(event.state)),'dsl','pppoe','wan-mtu','df','https','capture'),
      'DSL is synchronized and PPPoE remains established. The DF boundary and server capture show why a new TCP connection can start while a large download stalls.',
      'Capture DSL state, the PPPoE binding and Dialer1 MTU. Test both packet sizes, the catalog transfer and the server capture before applying an MSS change.'),
    check('scoped-mss','Verify the highest fitting MSS on the catalog LAN',(state,history)=>
      state.mss===approvedMss && observed(currentEvidence(history),'lan-config','capture'),
      'Vlan20 advertises 1452 bytes on the new flow. Adding the base IPv4 and TCP headers fits exactly inside the measured 1492-byte path.',
      'Apply the ceiling for the measured IPv4 packet size minus the two base headers. Then reread Vlan20 and the server capture.'),
    check('service','Verify the download and the preserved packet-size limit',(state,history)=>
      transferFits(state) && observed(currentEvidence(history),'https','df'),
      'The full catalog arrived on a new connection. Repeat DF probes still show the same IPv4 size limit.',
      'Open a fresh download and repeat the DF probes after the current MSS setting is in place.'),
    check('continuity','Verify the original DSL, PPPoE and status service',(_state,history)=>
      observed(currentEvidence(history),'dsl','pppoe','reference'),
      'The DSL link and PPPoE session 84 stay up, and the independent VLAN 30 transaction still works.',
      'After the change, reread DSL and PPPoE and send another status request from VLAN 30.'),
  ],
  resources:[
    {label:'Cisco ISR 1100 VDSL2, Packet Transfer Mode, and DSL status',url:dslGuide},
    {label:'Cisco TCP MSS adjustment for PPPoE clients',url:mssReference},
  ],
});
