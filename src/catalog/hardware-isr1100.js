const installation = 'https://www.cisco.com/c/en/us/td/docs/routers/access/1100/hardware/installation/guide/b-cisco-1100-series-hig/isr1k-hig-overview.html';
const datasheet = 'https://www.cisco.com/c/en/us/products/collateral/routers/1000-series-integrated-services-routers-isr/datasheet-c78-739512.html';
const orderingGuide = 'https://www.cisco.com/c/en/us/products/collateral/routers/1000-series-integrated-services-routers-isr/1kseries-integrated-services-routers-guide.html';

function part(name,medium,note,connector,role,x,span,options={}) {
  return {
    guide:[name,medium,note],
    bank:{count:1,side:'rear',connector,role,x,span,markerScale:.43,...options},
  };
}

function model(pid,purpose,dimensions,parts,source=installation) {
  return {
    parentId:'isr1100',layout:'router',
    product:{id:pid.toLowerCase(),name:'Cisco '+pid,purpose,source},
    interfaces:parts.map(({guide})=>guide),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function enclosure(widthInches,depthInches,heightInches,mounting='Desktop or optional rack kit') {
  return {widthInches,depthInches,heightInches,mounting};
}

function lan(count,x,span,{poe=false,rows=1}={}) {
  const power = poe ? ` The optional power kit supports up to ${count/2} PoE or ${count/4} PoE+ endpoints.` : '';
  return part('Integrated LAN switch',`${count} × 1 GbE RJ-45 · Gi0/1/0–${count-1}`,
    'Connect local endpoints or a downstream switch. Assign access VLANs or a trunk on the switchports and use an SVI as the routed gateway for a local VLAN.'+power,
    'RJ-45','data',x,span,{count,rows,markerScale:.57});
}

function routedCopper(index,x,y=0) {
  return part(`Routed GE 0/0/${index}`,'RJ-45 · Gigabit Ethernet',
    'Connect a copper provider handoff or a routed link to a downstream network. Apply the Layer 3 configuration on this interface.',
    'RJ-45','data',x,.066,{y});
}

function combo(index,x,stacked=false) {
  return part(`Routed GE 0/0/${index} combo`,'RJ-45 or SFP · one Gigabit Ethernet interface',
    'The copper jack and SFP cage are alternative media for the same routed interface. Follow the circuit handoff and use a supported transceiver when it calls for fiber.',
    'RJ-45','data',x,stacked ? .093 : .158,{count:2,rows:stacked ? 2 : 1,connectors:['RJ-45','SFP']});
}

function consolePort(x,style='micro',y=0) {
  const serial = style==='serial';
  const dual = style==='dual';
  return part('Local console',dual ? 'RJ-45 serial and Micro-USB' : serial ? 'RJ-45 serial' : 'Micro-USB serial',
    'Use local console access to configure the router before IP management is available or to diagnose a WAN outage.',
    dual || serial ? 'RJ-45' : 'Micro-USB','console',x,dual ? .136 : .065,
    {y,count:dual ? 2 : 1,...(dual ? {connectors:['RJ-45','Micro-USB']} : {})});
}

function storage(x,version=3,y=0) {
  return part('USB host',`USB ${version}.0 Type-A`,
    'Connect supported storage for maintenance. The serial console uses a separate connection.',
    'USB-A','storage',x,.065,{y});
}

function power(x,watts,poeWatts=null) {
  const upgrade = poeWatts ? ` Use the supported ${poeWatts} W adapter and optional PoE hardware if the LAN ports must power endpoints.` : '';
  return part('External power input',`4-pin DC · ${watts} W external AC adapter`,
    'Feed chassis power from the approved external adapter.'+upgrade,
    '4-pin DC','power',x,.10,{moduleHeight:.48});
}

function status(side='front') {
  return part('Status indicators','Chassis and link LEDs',
    'Start by checking chassis power and link activity. Verify routing and service health separately from the physical indication.',
    'LED','indicator',-.68,.072,{side,count:2,y:.89,markerScale:.34});
}

function wifi(version,side,x) {
  return part(`Embedded Wi-Fi ${version}`,'Integrated access point · 2.4 GHz and 5 GHz',
    'Associate local wireless clients and trace their traffic through the access point’s internal connection to the router. Confirm WLAN and VLAN configuration on the installed regulatory variant.',
    'LED','indicator',x,.035,{side,y:.54,markerScale:.38});
}

function pim(x,{side='rear',count=1,allowSerial=false}={}) {
  const serial = allowSerial ? ' The supported P-1T serial module can use slot 0.' : '';
  return part(count===1 ? 'Cellular PIM bay' : 'Two PIM bays',
    `${count} × Pluggable Interface Module position${count===1 ? '' : 's'}`,
    'Choose a compatible cellular module and approved antennas for the carrier and IOS XE release. The fitted module provides the antenna and SIM connections.'+serial,
    'PIM','expansion',x,count===1 ? .23 : .57,{count,side});
}

function embeddedLte(side,withGps) {
  const parts = [
    part('Embedded LTE antennas','Main and diversity antenna connectors',
      'Connect both approved LTE antennas and verify carrier registration and usable signal before testing traffic over this WAN path.',
      'SMA','antenna',0,.14,{side,count:2,antennaSpread:.89,y:.48}),
    part('Dual LTE SIM slots','Two micro-SIM positions',
      'Use carrier-provisioned SIMs. Verify the active SIM and its configured profile when troubleshooting the embedded modem.',
      'Micro-SIM','sim',.53,.10,{count:2,rows:2,y:.31}),
  ];
  if (withGps) parts.push(part('GPS antenna','Dedicated GPS antenna connector',
    'Connect the approved GPS antenna when the branch uses modem location. The LTE main and diversity connectors carry the cellular radio link.',
    'SMA','radio',.27,.055,{y:.69}));
  return parts;
}

const annexAGfast = ['G.fast · Annex A','RJ-11'];
const annexBGfast = ['G.fast · Annex B','RJ-11'];
const annexMGfast = ['G.fast · Annex M','RJ-11'];
const annexADsl = ['VDSL2 / ADSL2+ · Annex A','RJ-11'];
const annexBDsl = ['VDSL2 / ADSL2+ · Annex B/J','RJ-11'];
const annexMDsl = ['VDSL2 / ADSL2+ · Annex M','RJ-11'];
const shdsl = ['G.SHDSL · symmetric DSL','DSL line jack'];

function dslPort(dsl,x) {
  const [standard,connector] = dsl;
  return part('DSL WAN',`${connector} · ${standard}`,
    'Connect the provider copper pair here. Match the line standard to the circuit, then verify DSL synchronization and the configured WAN session as separate checks.',
    connector,'data',x,.073);
}

const mountCompact = 'Desktop or wall mount';
const compact1101 = enclosure(7.5,6,1.10,mountCompact);
const cellular1101 = enclosure(9.75,6.6,1.73,mountCompact);
const compact1109 = enclosure(8.4,6,1.27,mountCompact);
const modular1109 = enclosure(11.16,9.8,1.71,'Desktop');

function smallRouter(pid,purpose,dimensions,{ports=4,watts=30,cellular,builtInWifi=false}={}) {
  const parts = [lan(ports,-.41,ports===2 ? .205 : .37),routedCopper(0,.08),consolePort(.24),storage(.38),power(-.83,watts)];
  if (cellular==='embedded') parts.push(...embeddedLte('front',false));
  if (cellular==='single') parts.push(pim(.73,{allowSerial:true}));
  if (cellular==='dual') parts.push(pim(.34,{side:'front',count:2,allowSerial:true}));
  if (builtInWifi) parts.push(wifi(5,'front',-.63));
  return model(pid,purpose,dimensions,parts,cellular ? datasheet : installation);
}

function fixed111x(pid,purpose,{ports=8,dsl,cellular=false,builtInWifi=false}={}) {
  const depth = cellular ? 9.60 : ports===8 ? 9.015 : 9.03;
  const parts = [lan(ports,-.45,.34,{poe:true,rows:ports===8 ? 2 : 1}),combo(0,.04)];
  parts.push(dsl ? dslPort(dsl,.87) : routedCopper(1,.27));
  parts.push(consolePort(.70,'dual',-.42),storage(.39,3,-.30),power(-.86,66,ports===8 ? 150 : 115),status());
  if (cellular) parts.push(...embeddedLte('rear',true));
  if (builtInWifi) parts.push(wifi(5,'front',-.30));
  const source = dsl===shdsl ? datasheet : dsl || cellular || builtInWifi ? orderingGuide : datasheet;
  return model(pid,purpose,enclosure(12.70,depth,1.75),parts,source);
}

const compactEdge = enclosure(10.80,7.85,1.65);
const expandedEdge = enclosure(12.70,8.90,1.65);

function modularEdge(pid,purpose,{ports=8,dsl,cellular=false,wiFi6=false,builtInWifi=false}={}) {
  const parts = [lan(ports,-.47,.36,{poe:true,rows:ports===8 ? 2 : 1}),combo(0,wiFi6 ? .06 : .08,wiFi6)];
  if (!dsl) parts.push(wiFi6 ? combo(1,.27,true) : routedCopper(1,-.17));
  const usbX = wiFi6 ? .60 : dsl ? -.17 : .43;
  parts.push(consolePort(wiFi6 ? .45 : .29,wiFi6 ? 'serial' : 'micro'),storage(usbX,wiFi6 ? 2 : 3),
    power(-.90,66,ports===8 ? 150 : 115),status('rear'));
  if (cellular) parts.push(pim(wiFi6 ? .85 : dsl ? .61 : .75));
  if (dsl) parts.push(dslPort(dsl,.91));
  if (builtInWifi) parts.push(wifi(wiFi6 ? 6 : 5,'rear',-.10));
  return model(pid,purpose,dsl || builtInWifi ? expandedEdge : compactEdge,parts,datasheet);
}

export const isr1100HardwareModels = [
  smallRouter('C1101-4P','Route a small site over one copper handoff and connect up to four local wired devices.',compact1101),
  smallRouter('C1101-4PLTEP','Add a pluggable cellular transport beside the single copper WAN for a small office.',
    cellular1101,{watts:66,cellular:'single'}),
  smallRouter('C1101-4PLTEPWB','Connect a compact site with Ethernet WAN, a cellular module, and clients on an embedded Wi-Fi 5 access point.',
    cellular1101,{watts:66,cellular:'single',builtInWifi:true}),
  smallRouter('C1109-2PLTEGB','Reach a remote site over copper Ethernet or its embedded LTE modem. Two switchports connect local devices.',
    compact1109,{ports:2,cellular:'embedded'}),
  smallRouter('C1109-4PLTE2P','Use two module bays to plan cellular transport at a small site, with a separate native copper Ethernet WAN.',
    modular1109,{watts:66,cellular:'dual'}),
  smallRouter('C1109-4PLTE2PWZ','Use the dual-module chassis with built-in Wi-Fi 5 for local clients.',
    modular1109,{watts:66,cellular:'dual',builtInWifi:true}),
  fixed111x('C1111-4P','Route a small branch over two wired Ethernet interfaces and serve four local switched ports.',{ports:4}),
  fixed111x('C1111-4PLTEEA','Add embedded LTE to a four-port branch while retaining both native wired WAN interfaces.',{ports:4,cellular:true}),
  fixed111x('C1111-4PWB','Serve a small wired and wireless branch using the four-port switch, embedded Wi-Fi 5, and two routed Ethernet WAN interfaces.',
    {ports:4,builtInWifi:true}),
  fixed111x('C1111-8P','Connect a branch’s local VLANs to routed Ethernet services. Compare the eight integrated switchports with the two separately routed WAN interfaces.'),
  fixed111x('C1111X-8P','Use the same switched and routed attachment roles as the C1111-8P with the 8 GB DRAM and flash configuration.'),
  fixed111x('C1111-8PLTEEA','Use the embedded EMEAR and North America LTE variant as a cellular backup to wired service.',{cellular:true}),
  fixed111x('C1111-8PLTELA','Use the embedded LATAM and APAC LTE variant alongside installed wired Ethernet handoffs.',{cellular:true}),
  fixed111x('C1111-8PWB','Use the onboard Wi-Fi 5 access point for local wireless clients alongside eight switchports.',{builtInWifi:true}),
  fixed111x('C1111-8PLTEEAWB','Combine two wired WAN interfaces, embedded LTE, and a domain B Wi-Fi 5 access point.',{cellular:true,builtInWifi:true}),
  fixed111x('C1112-8P','Connect an Annex B G.fast service and retain a separate Ethernet handoff through the combo WAN.',{dsl:annexBGfast}),
  fixed111x('C1112-8PLTEEA','Connect an Annex B G.fast circuit and provision the embedded LTE path as an alternate WAN.',{dsl:annexBGfast,cellular:true}),
  fixed111x('C1113-8P','Terminate an Annex A G.fast or compatible VDSL2/ADSL2+ circuit while serving eight local switched links.',{dsl:annexAGfast}),
  fixed111x('C1113-8PM','Use the Annex M G.fast-family variant with a single Ethernet combo WAN as a second wired option.',{dsl:annexMGfast}),
  fixed111x('C1113-8PWB','Combine Annex A G.fast access and an embedded Wi-Fi 5 access point for a small site.',{dsl:annexAGfast,builtInWifi:true}),
  fixed111x('C1113-8PLTEEA','Combine an Annex A G.fast circuit with embedded LTE and eight local switchports.',{dsl:annexAGfast,cellular:true}),
  fixed111x('C1113-8PLTEEAWB','Add local Wi-Fi 5 and embedded LTE to an eight-port Annex A G.fast branch.',{dsl:annexAGfast,cellular:true,builtInWifi:true}),
  fixed111x('C1116-4P','Terminate a compatible Annex B/J DSL service and switch traffic for up to four local wired endpoints.',{ports:4,dsl:annexBDsl}),
  fixed111x('C1116-4PWE','Serve local Wi-Fi 5 clients while the router uses an Annex B/J DSL circuit or the Ethernet combo WAN.',
    {ports:4,dsl:annexBDsl,builtInWifi:true}),
  fixed111x('C1117-4P','Terminate Annex A DSL and route traffic from four local switchports. The Ethernet combo provides a separate WAN option.',{ports:4,dsl:annexADsl}),
  fixed111x('C1117-4PM','Select the Annex M configuration for the provider DSL line and use the four switchports for the local segment.',{ports:4,dsl:annexMDsl}),
  fixed111x('C1117-4PLTEEA','Combine an Annex A DSL line with embedded LTE and preserve a separate Gigabit Ethernet combo handoff.',
    {ports:4,dsl:annexADsl,cellular:true}),
  fixed111x('C1117-4PLTEEAWE','Connect local wired and wireless clients while using Annex A DSL, Ethernet, or provisioned embedded LTE for WAN access.',
    {ports:4,dsl:annexADsl,cellular:true,builtInWifi:true}),
  fixed111x('C1118-8P','Use a provider G.SHDSL circuit for symmetric DSL service and identify the separate Ethernet combo WAN.',{dsl:shdsl}),
  modularEdge('C1121-4P','Use a compact enclosure and four switched ports with two routed Ethernet handoffs.',{ports:4}),
  modularEdge('C1121-4PLTEP','Add a supported pluggable cellular WAN to the compact four-port branch.',{ports:4,cellular:true}),
  modularEdge('C1121-8P','Serve eight local switched connections and use either of the two built-in Ethernet WAN interfaces.'),
  modularEdge('C1121X-8P','Use the 8 GB DRAM and flash variant of the compact eight-port wired branch router.'),
  modularEdge('C1121-8PLTEP','Keep two wired WAN handoffs and provision an alternate cellular carrier through the PIM bay.',{cellular:true}),
  modularEdge('C1121X-8PLTEPWB','Use local Wi-Fi 5 with an optional cellular module and two routed Ethernet WANs.',{cellular:true,builtInWifi:true}),
  modularEdge('C1126X-8PLTEP','Connect Annex B/J DSL and use a compatible PIM for optional cellular transport.',{dsl:annexBDsl,cellular:true}),
  modularEdge('C1127X-8PLTEP','Connect Annex A DSL with the Ethernet combo and optional cellular PIM as alternate transport choices.',{dsl:annexADsl,cellular:true}),
  modularEdge('C1127X-8PMLTEP','Use the Annex M DSL variant at a site with an optional pluggable cellular WAN.',{dsl:annexMDsl,cellular:true}),
  modularEdge('C1128-8PLTEP','Connect symmetric G.SHDSL service and reserve the PIM for an alternate cellular path.',{dsl:shdsl,cellular:true}),
  modularEdge('C1131-8PWB','Use the embedded Wi-Fi 6 access point and two independently routed Ethernet combos for a branch.',{wiFi6:true,builtInWifi:true}),
  modularEdge('C1131X-8PLTEPWB','Combine Wi-Fi 6, two independent Ethernet combos, eight switched ports, and a supported cellular PIM.',
    {wiFi6:true,builtInWifi:true,cellular:true}),
  modularEdge('C1161-8P','Use a higher-performance ISR 1000 platform for a wired branch with eight switched links and two native WAN interfaces.'),
  modularEdge('C1161X-8P','Use the C1161 wired chassis with its 8 GB DRAM and flash configuration.'),
  modularEdge('C1161-8PLTEP','Add a pluggable LTE or compatible 5G backup path while retaining both Ethernet WAN interfaces.',{cellular:true}),
  modularEdge('C1161X-8PLTEP','Use the 8 GB DRAM and flash configuration with a cellular PIM bay, eight LAN ports, and two routed WAN interfaces.',{cellular:true}),
];
