const classicGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3750/hardware/installation/guide/3750hig/HIGOVERV.html';
const classicData = 'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-3750-series-switches/product_data_sheet0900aecd80371991.html';
const v2Notice = 'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-3750-series-switches/eos-eol-notice-c51-730227.html';
const eData = 'https://community.cisco.com/legacyfs/online/legacy/7/0/8/10807-Cisco%20Catalyst%203750-E%20Series%20Switches.pdf';
const xGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3750x_3560x/hardware/installation/guide/3750x_3560x_HIG/HIGOVERV.html';
const moduleGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3750x_3560x/hardware/install/notes/net_mod_note.html';
const moduleNotice = 'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-3560-x-series-switches/eos-eol-notice-c51-736139.html';

const accessPath = ['Workstation, phone, or access point','Catalyst access port','Local switching or StackWise data link','Campus uplink','Upstream service'];
const opticalPath = ['Optical access or peer switch','Catalyst SFP port','Local switching or StackWise data link','Uplink toward the destination'];
const modulePath = ['Campus access port','3750-X switching fabric','Installed network module','Aggregation switch'];

function part(name, medium, note, bank) {
  return {detail:[name,medium,note],bank:{side:'front',count:1,x:0,...bank}};
}

function exhibit(parentId, pid, purpose, source, dimensions, parts, path=accessPath) {
  return {
    parentId,
    product:{id:pid.toLowerCase(),name:'Cisco Catalyst '+pid,purpose,source},
    path,
    interfaces:parts.map(({detail})=>detail),
    panel:{faceplate:{widthInches:17.5,...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function ports(name, count, connector, medium, note, bank) {
  return part(name,count+' × '+connector+' · '+medium,note,{role:'data',connector,count,...bank});
}

function access(count, speed, power, positions) {
  return ports('Copper access ports',count,'RJ-45',speed+(power ? ' · '+power : ''),power
    ? 'Connect qualified powered endpoints. Check individual port allocations and the switch’s total power budget.'
    : 'Connect a separately powered endpoint. Verify speed, VLAN assignment, and the logical stack member number.',
  {rows:2,rowSpacing:.37,markerScale:.61,...positions});
}

function statusIndicators(x=-.934) {
  return part('Front switch indicators','System, stack, and port modes',
    'Use the status and stack indicators to identify the installed member before tracing a port.',
    {role:'indicator',connector:'Status LED',count:3,rows:3,x,rowSpacing:.19,span:.045,markerScale:.42});
}

function consoleJack(name, bank) {
  return part(name,'Rear RJ-45 serial console','Use a serial console cable for local setup or recovery.',
    {side:'rear',role:'console',connector:'RJ-45',span:.052,markerScale:.48,...bank});
}

function stackData(x, stacking, positions={}) {
  const mixedRing = stacking.includes('Plus') ? ' A supported mix with a classic StackWise member operates at 32 Gb/s.' : '';
  return part('StackWise data ports','2 × rear StackWise connectors · '+stacking,
    'Use supported StackWise leads for the data ring. Check software compatibility, member states, and both neighboring links.'+mixedRing,
    {side:'rear',role:'stack',connector:'StackWise',count:2,x,span:.23,markerScale:.61,...positions});
}

function rpsConnector(x, eSeries=false) {
  return part('External redundant power connector',eSeries ? 'Cisco RPS 2300 · dedicated cable' : 'Compatible external Cisco RPS',
    eSeries ? 'Check the backup power budget and use the 22-pin RPS 2300 cable specified for the E-series switch.'
      : 'Use the external RPS and cable specified for this switch. It backs up the internal supply through a dedicated connection.',
    {side:'rear',role:'power',connector:'Cisco RPS',x,span:.16,moduleHeight:.44,markerScale:.53});
}

function classicRear({dc, controller, rpsRight, poe}) {
  return [
    stackData(-.70,'32 Gb/s StackWise'),consoleJack('Switch console',{x:-.405,y:controller ? .47 : 0}),
    ...(controller ? [consoleJack('Wireless controller console',{x:-.405,y:-.46})] : []),
    part('Fan exhaust','Rear ventilation','Keep the fan exhaust clear when routing copper, optical, and power leads behind the switch.',
      {side:'rear',role:'vent',connector:'Fan exhaust',count:6,rows:2,x:-.12,span:.18,markerScale:.45}),
    ...(dc ? [part('DC power input','Hardwired DC terminal block','Use the documented site DC circuit, ground, and terminal block for this model.',
      {side:'rear',role:'power',connector:'DC terminal block',x:.63,span:.19,markerScale:.52})]
      : [rpsConnector(rpsRight ? .83 : .39),part('AC input','IEC C14 · 100–240 VAC',
        'Feed the internal supply through this inlet.'+(poe ? ' Check the installed switch’s endpoint power budget separately.' : ''),
        {side:'rear',role:'power',connector:'IEC C14',x:rpsRight ? .55 : .86,span:.105,markerScale:.51})]),
    ...(controller ? [part('Wireless controller service port','Dedicated controller Ethernet service connection',
      'This connection manages the integrated wireless LAN controller. Switch-to-controller data links are internal.',
      {side:'rear',role:'management',connector:'RJ-45',x:.62,span:.06,markerScale:.47})] : []),
  ];
}

function classic(pid, {count=24, uplinks=4, depth=11.8, height=1.73, fast=false, poe=false, fiber, xenpak, dc, controller, rpsRight, source=classicGuide, purpose}) {
  const speed = fast ? '10/100 Ethernet' : '10/100/1000 Ethernet';
  const accessWidth = count===48 ? .66 : count===24 ? .57 : .48;
  const uplinkParts = xenpak ? [ports('XENPAK uplink bay',1,'XENPAK','10 GbE',
    'Use the compatible XENPAK optic for this fixed uplink bay. Record the upstream configuration before repatching.',
    {x:.74,span:.17,markerScale:.54})] : uplinks ? [ports('Fixed uplink cages',uplinks,'SFP','1 GbE',
    'Follow these gigabit uplinks to the upstream switch. Check the installed transceiver and the peer’s port configuration.',
    {rows:uplinks===4 ? 2 : 1,x:.80,y:controller ? -.32 : 0,span:.14,rowSpacing:.37,markerScale:.54})] : [];
  const mainPorts = fiber==='SFP-1000' ? Array.from({length:3},(_,group)=>
    ports('Optical ports '+(group*4+1)+'–'+(group*4+4),4,'SFP','1 GbE',
      'Install compatible SFP modules and use the optics and rates required by the remote equipment.',
      {rows:2,rowSpacing:.36,x:-.53+group*.48,span:.17,markerScale:.55}))
    : fiber ? [ports('Optical access ports',24,fiber,'100BASE-FX',
      fiber==='MT-RJ' ? 'Connect the legacy optical endpoint to a fixed 100BASE-FX port using matching multimode fiber and MT-RJ media.'
        : 'Fit the specified 100BASE-FX SFP for these access cages. Use the separate gigabit uplink cages for upstream connectivity.',
      {rows:2,rowSpacing:.36,x:-.08,span:.61,markerScale:.58})]
      : [access(count,speed,poe ? 'IEEE 802.3af PoE' : '',{x:uplinks || xenpak ? -.12 : -.04,y:controller ? -.32 : 0,span:accessWidth})];

  return exhibit('c3750',pid,purpose,source,{rackUnits:height===3.5 ? 2 : height===2.59 ? 1.5 : 1,heightInches:height,depthInches:depth},[
    statusIndicators(),...mainPorts,...uplinkParts,...classicRear({dc,controller,rpsRight,poe}),
  ],fiber ? opticalPath : accessPath);
}

const classicChassis = [
  classic('WS-C3750-24TS-S',{fast:true,uplinks:2,rpsRight:true,purpose:'Identify 24 Fast Ethernet access jacks and the two gigabit SFP uplinks in the original 3750 family.'}),
  classic('WS-C3750-48TS-S',{fast:true,count:48,rpsRight:true,purpose:'Inventory 48 Fast Ethernet access links and four gigabit SFP uplinks on a non-PoE switch.'}),
  classic('WS-C3750-24PS-S',{fast:true,poe:true,uplinks:2,rpsRight:true,purpose:'Trace powered 10/100 access and two gigabit uplinks on an original 3750 PoE model.'}),
  classic('WS-C3750-48PS-S',{fast:true,poe:true,count:48,depth:14.8,rpsRight:true,purpose:'Trace 48 IEEE 802.3af access jacks and four SFP uplinks. Check the shared PoE budget before moving attached devices.'}),
  classic('WS-C3750-24FS-S',{fast:true,fiber:'MT-RJ',uplinks:2,source:classicData,purpose:'Inspect fixed MT-RJ 100BASE-FX access ports and separate gigabit SFP uplinks on the original 24FS.'}),
  classic('WS-C3750V2-24TS-S',{fast:true,uplinks:2,depth:11.6,source:v2Notice,purpose:'Identify the 3750V2 24-port Fast Ethernet model and its two gigabit uplinks.'}),
  classic('WS-C3750V2-48TS-S',{fast:true,count:48,depth:11.6,source:v2Notice,purpose:'Identify the 3750V2 48-port Fast Ethernet model and its four gigabit uplinks.'}),
  classic('WS-C3750V2-24PS-S',{fast:true,poe:true,uplinks:2,source:v2Notice,purpose:'Trace powered 10/100 access ports on the 3750V2, then inspect its gigabit SFP uplinks.'}),
  classic('WS-C3750V2-48PS-S',{fast:true,poe:true,count:48,source:v2Notice,purpose:'Compare the 3750V2 PoE closet switch and its two rear StackWise connections.'}),
  classic('WS-C3750V2-24FS-S',{fast:true,fiber:'SFP',uplinks:2,source:v2Notice,purpose:'Choose Fast Ethernet SFP modules for the 24 optical access cages and identify the two separate gigabit SFP uplinks.'}),
  classic('WS-C3750G-12S-S',{count:12,fiber:'SFP-1000',uplinks:0,depth:12.8,rpsRight:true,source:classicData,purpose:'Find the three groups of four gigabit SFP cages and the AC and RPS connections on this compact fiber switch.'}),
  classic('WS-C3750G-12S-SD',{count:12,fiber:'SFP-1000',uplinks:0,dc:true,depth:12.8,source:classicData,purpose:'Identify the DC input variant of the 12-port optical switch. Verify the DC feed and StackWise data path separately.'}),
  classic('WS-C3750G-24T-S',{uplinks:0,depth:12.8,rpsRight:true,source:classicData,purpose:'Identify a 24-port copper-only gigabit model. Assign access and uplink roles within the same fixed port bank.'}),
  classic('WS-C3750G-24TS-S',{height:2.59,depth:11.6,rpsRight:true,source:classicData,purpose:'Distinguish the 1.5 RU 24TS chassis from its deeper 1 RU successor, then inspect the four gigabit SFP uplinks.'}),
  classic('WS-C3750G-24TS-S1U',{depth:14.9,source:classicData,purpose:'Compare the 1 RU 24TS switch with its distinct depth and the same 24 copper and four SFP ports.'}),
  classic('WS-C3750G-48TS-S',{count:48,depth:16.1,source:classicData,purpose:'Inventory 48 gigabit copper ports and four gigabit SFP cages on a non-PoE 3750G member.'}),
  classic('WS-C3750G-24PS-S',{poe:true,depth:14.9,source:classicData,purpose:'Trace powered gigabit endpoints into four fixed gigabit SFP uplinks and a StackWise access ring.'}),
  classic('WS-C3750G-48PS-S',{count:48,poe:true,depth:16.1,source:classicData,purpose:'Trace 48 powered gigabit ports and verify the shared 370 W PoE budget before adding devices.'}),
  classic('WS-C3750G-24WS-S25',{poe:true,controller:true,height:3.5,depth:14.5,uplinks:2,source:classicData,purpose:'Inspect the 2 RU switch with an integrated wireless LAN controller. The S25 and S50 order variants support different numbers of access points and share the port layout.'}),
  classic('WS-C3750G-16TD-S',{count:16,uplinks:0,xenpak:true,depth:16.1,rpsRight:true,source:classicData,purpose:'Identify the one 10 GbE XENPAK bay and 16 fixed gigabit copper ports on this early optical-uplink configuration.'}),
];

function eChassis(pid, count, supply, poeBudget) {
  return exhibit('c3750',pid,
    'Follow '+count+' gigabit access ports to two X2 uplink bays and a StackWise Plus data ring. The '+supply+' W AC configuration '+
      (poeBudget ? 'provides a '+poeBudget+' W inline power budget.' : 'uses independently powered endpoints.'),
    eData,{rackUnits:1,heightInches:1.75,depthInches:supply===1150 ? 21.7 : 18.1},[
      statusIndicators(),
      access(count,'10/100/1000 Ethernet',poeBudget ? 'IEEE 802.3af and Cisco Enhanced PoE' : '',{x:-.10,span:count===48 ? .66 : .57}),
      ports('Fixed X2 uplink bays',2,'X2','10 GbE or two 1 GbE SFPs per bay via TwinGig',
        'Fit a qualified 10 GbE optic or the TwinGig converter. Each converter exposes two gigabit SFP positions from one X2 bay.',
      {rows:2,x:.79,span:.20,rowSpacing:.35,markerScale:.55}),
      stackData(-.56,'64 Gb/s StackWise Plus in an all-Plus ring',{span:.20}),
      rpsConnector(-.88,true),
      consoleJack('Serial console',{x:-.265,y:.44}),
      part('Ethernet management','Rear RJ-45 · 10/100 Ethernet','Use the dedicated management jack to verify access independently of the switch uplinks.',
        {side:'rear',role:'management',connector:'RJ-45',x:-.265,y:-.44,span:.052,markerScale:.48}),
      part('Fan module','One replaceable rear fan module','Allow rack airflow and check the installed fan status before replacing the module.',
        {side:'rear',role:'expansion',connector:'Fan module',x:.04,span:.19,moduleHeight:.78,markerScale:.52}),
      part('Replaceable power supply','1 × rear module · '+supply+' W AC configuration',
        'The chassis has one rear supply position. The compatible RPS provides optional separate backup power.',
        {side:'rear',role:'power',connector:'Power supply module',x:.63,span:.34,moduleHeight:.83,markerScale:.58}),
    ]);
}

const eChassisModels = [
  eChassis('WS-C3750E-24TD-S',24,265),eChassis('WS-C3750E-48TD-S',48,265),
  eChassis('WS-C3750E-24PD-S',24,750,420),eChassis('WS-C3750E-48PD-S',48,750,420),
  eChassis('WS-C3750E-48PD-SF',48,1150,800),
];

function xChassis(pid, count, supply, power, poeBudget, fiber=false) {
  const accessPart = fiber ? ports('Optical access cages',count,'SFP','1 GbE',
    'Use supported gigabit SFPs here. Look to the separate network module bay for the installed uplink options.',
    {rows:2,x:-.16,span:count===24 ? .49 : .32,rowSpacing:.37,markerScale:.58})
    : access(count,'10/100/1000 Ethernet',power,{x:-.12,span:count===48 ? .63 : .55});
  const purpose = 'Inspect '+count+' '+(fiber ? 'gigabit SFP cages' : 'gigabit copper access ports')+' on a 3750-X and locate its separate data and power stack connectors.';

  return exhibit('c3750x',pid,purpose,xGuide,{rackUnits:1,heightInches:1.75,depthInches:supply===1100 ? 19.5 : 18},[
    statusIndicators(),accessPart,
    part('USB console','Front USB Mini-B','Use this local console port or the rear RJ-45 serial console.',
      {role:'console',connector:'Mini-USB',x:-.81,span:.044,markerScale:.45}),
    part('Removable network module bay','One front bay for C3KX uplink modules',
      'Identify the C3KX module before selecting a cable or transceiver. The base switch ships with a blank in this bay.',
      {role:'expansion',connector:'Network module bay cover',x:.74,span:.233,moduleHeight:.78,markerScale:.58}),
    consoleJack('Serial console',{x:-.925,y:.47}),
    part('Ethernet management','Rear RJ-45 · 10/100 Ethernet','Connect a dedicated out-of-band management lead, then verify its reachability independently.',
      {side:'rear',role:'management',connector:'RJ-45',x:-.808,y:.47,span:.046,markerScale:.45}),
    part('USB storage','Rear USB Type A','Use compatible removable flash for maintenance tasks.',
      {side:'rear',role:'storage',connector:'USB Type A',x:-.925,y:-.43,span:.050,markerScale:.45}),
    stackData(-.59,'64 Gb/s StackWise Plus in an all-Plus ring',{span:.22,markerScale:.57}),
    part('Fan modules','2 × rear-service fan modules','Inspect fan status and leave ventilation and replacement clearance behind the rack.',
      {side:'rear',role:'expansion',connector:'Fan module',count:2,x:-.13,span:.185,moduleHeight:.81,markerScale:.52}),
    part('StackPower and XPS connectors','1 × StackPower and 1 × dual-purpose StackPower or XPS 2200',
      'Use the proper cable for each role. The dual-purpose socket supports the other power-ring connection or a qualified XPS 2200 lead. Check release support for the installed feature set.',
      {side:'rear',role:'power',connector:'StackPower',connectors:['StackPower or XPS','StackPower'],count:2,rows:2,x:.19,span:.12,rowSpacing:.39,moduleHeight:.28,markerScale:.53}),
    part('Removable power supply bays','2 rear bays · one '+supply+' W AC supply as ordered',
      'Fit a qualified second supply or retain the blank in an unused bay.'+(poeBudget ? ' The default single-supply PoE budget is '+poeBudget+' W.' : ''),
      {side:'rear',role:'power',connector:'Power supply bay',count:2,x:.66,span:.35,moduleHeight:.85,markerScale:.56}),
  ],fiber ? opticalPath : accessPath);
}

const xChassisModels = [
  xChassis('WS-C3750X-24T-S',24,350),xChassis('WS-C3750X-48T-S',48,350),
  xChassis('WS-C3750X-24P-S',24,715,'IEEE 802.3at PoE+',435),xChassis('WS-C3750X-48P-S',48,715,'IEEE 802.3at PoE+',435),
  xChassis('WS-C3750X-48PF-S',48,1100,'IEEE 802.3at PoE+',800),
  xChassis('WS-C3750X-24U-S',24,1100,'Cisco UPOE',800),xChassis('WS-C3750X-48U-S',48,1100,'Cisco UPOE',800),
  xChassis('WS-C3750X-12S-S',12,350,null,null,true),xChassis('WS-C3750X-24S-S',24,350,null,null,true),
];

function c3kxModule(pid, purpose, parts, source=moduleGuide) {
  // These dimensions size the schematic from the bay drawing. Cisco's module guide documents the ports and fit.
  return exhibit('c3750x-modules',pid,purpose,source,
    {mounting:'3750-X / 3560-X network module bay',heightInches:1.2,widthInches:4.1,depthInches:8.3},parts,modulePath);
}

const xNetworkModules = [
  c3kxModule('C3KX-NM-1G','Identify the four gigabit SFP positions on the 3750-X optical uplink module.',[
    ports('Gigabit uplink cages',4,'SFP','1 GbE','Use supported gigabit SFPs in any of the four positions.',{span:.83,markerScale:.54}),
  ]),
  c3kxModule('C3KX-NM-10G','Identify the two shared groups and confirm the ports that can operate together before assigning uplinks.',[
    part('Uplink group 1 · slots 1 and 2','1 × SFP and 1 × dual-rate SFP/SFP+',
      'Two 1 GbE SFPs can operate together. In 10 GbE mode, use SFP+ in slot 2 and leave slot 1 unavailable.',
      {role:'data',connector:'SFP',connectors:['SFP','SFP+'],count:2,x:-.46,span:.37,markerScale:.52}),
    part('Uplink group 2 · slots 3 and 4','1 × SFP and 1 × dual-rate SFP/SFP+',
      'Two 1 GbE SFPs can operate together. In 10 GbE mode, use SFP+ in slot 4 and leave slot 3 unavailable.',
      {role:'data',connector:'SFP',connectors:['SFP','SFP+'],count:2,x:.46,span:.37,markerScale:.52}),
  ]),
  c3kxModule('C3KX-NM-10GT','Identify the copper 1/10 GbE uplink option for the 3750-X switches.',[
    ports('Copper Ethernet uplinks',2,'RJ-45','1/10 GbE','Use qualified copper media and check the configured port speed on both ends.',{span:.65,markerScale:.57}),
  ]),
  c3kxModule('C3KX-SM-10G','Identify the 10 GbE service module and its support for features such as NetFlow and MACsec.',[
    ports('Service module uplinks',2,'SFP+','1/10 GbE',
      'Match the optics and peer settings. Check module software and the running feature set for uplink services.',{span:.66,markerScale:.56}),
  ]),
  c3kxModule('C3KX-NM-BLANK','Identify the cover installed when the Catalyst 3750-X network module bay is unused.',[
    part('Network module blank','Physical bay cover','Cover the unused front bay to maintain the documented airflow.',
      {role:'expansion',connector:'Blank module',span:.85,moduleHeight:.82,markerScale:.53}),
  ],moduleNotice),
];

export const installedCatalystClassicStackModels = [...classicChassis,...eChassisModels,...xChassisModels,...xNetworkModules];
