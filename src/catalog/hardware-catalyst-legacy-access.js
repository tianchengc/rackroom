const install2960S = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/hardware/installation/guide_stack/2960SHIG/HIGOVERV.html';
const install2960X = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960x/hardware/installation/guide/b_c2960x_hig/b_c2960x_hig_chapter_01.html';
const install2960XR = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960xr/hardware/installation/guide/b_c2960xr_hig/b_c2960xr_hig_chapter_01.html';

const accessPath = ['Endpoint or access point','Copper access port','Fixed optical uplink','Upstream switch'];

function part(label, medium, note, bank) {
  return { details:[label,medium,note], bank:{side:'front',count:1,...bank} };
}

function accessPorts(count, poeBudget) {
  return part('Access ports',`${count} × RJ-45 · 10/100/1000 Ethernet${poeBudget ? ' and PoE+' : ''}`,
    poeBudget
      ? `Connect and power compatible phones, access points, and other endpoints. Check their combined draw against the ${poeBudget} W PoE budget before moving the cables.`
      : 'Connect independently powered endpoints over copper Ethernet. Record the current data and voice VLAN assignments before repatching.',
    {role:'data',connector:'RJ-45',count,rows:2,x:count===48 ? .035 : -.12,span:count===48 ? .66 : .51,markerScale:.62});
}

function uplinks(connector, count, speeds) {
  return part('Fixed optical uplinks',`${count} × ${connector} · ${speeds}`,
    'Record the upstream port, transceiver, negotiated speed, and trunk or port-channel settings before moving this link. Use an optic or direct-attach cable supported at both ends.',
    {role:'data',connector,count,rows:count===4 ? 2 : 1,x:.82,span:.14,markerScale:.58});
}

function frontControls(usbCount) {
  return [
    part('Mode button and status LEDs','Front panel status and port mode',
      'Read system, stack, and port indicators when identifying the installed switch and its current uplinks.',
      {role:'indicator',connector:'Status LED',count:3,x:-.82,y:.77,span:.19,markerScale:.45}),
    part('USB storage',`${usbCount} × USB Type A`,
      'Attach supported USB storage for operational tasks such as transferring a configuration archive.',
      {role:'storage',connector:'USB Type A',count:usbCount,rows:usbCount,x:-.93,y:-.10,span:.045,markerScale:.45}),
    part('Local serial console','RJ-45 serial and USB Mini-B',
      'Use a supported local console cable for first access or recovery. The serial RJ-45 jack connects to a terminal or console server.',
      {role:'console',connector:'RJ-45',connectors:['RJ-45','Mini-USB'],count:2,rows:2,x:-.80,y:-.10,span:.058,markerScale:.45}),
    part('Out-of-band management','RJ-45 · 10/100 Ethernet',
      'Connect this dedicated Ethernet port to the management network and verify reachability separately from production traffic.',
      {role:'management',connector:'RJ-45',x:-.66,y:-.28,span:.055,markerScale:.45}),
  ];
}

function stackBay(flexStack) {
  const note = flexStack === 'FlexStack'
    ? 'The optional C2960S-STACK module gives a 2960-S two dedicated stack ports. Record the stack member number and cabling before removal.'
    : 'The optional FlexStack-Plus module gives the switch two local stack ports. Check the exact platform and software before reusing a stack module or peer.';
  return part(`${flexStack} module bay`,`Optional ${flexStack} data stacking`,note,
    {role:'expansion',connector:'Stack module bay',side:'rear',x:-.73,span:.22,moduleHeight:.61,markerScale:.54});
}

const fan = part('Rear exhaust','Internal cooling fan',
  'Leave clearance at the rear exhaust so the switch can cool under load.',
  {role:'vent',connector:'Fan exhaust',side:'rear',count:8,rows:2,x:-.24,span:.18,markerScale:.53});

const fixedPower = [
  part('External RPS connector','Cisco RPS 2300',
    'Use this dedicated connector with the supported external redundant power system. The RPS system and the switch’s AC inlet use separate feeds for redundancy.',
    {role:'power',connector:'RPS 2300',side:'rear',x:.38,span:.19,moduleHeight:.46,markerScale:.58}),
  part('Rear AC inlet','IEC C14 · 100–240 VAC',
    'Feed the internal fixed power supply through this AC inlet.',
    {role:'power',connector:'IEC C14',side:'rear',x:.84,span:.11,markerScale:.52}),
];

function removablePower(supply) {
  return [
    part('Installed power supply',`${supply} · replaceable AC module`,
      'Check the installed supply and AC feed. For models that provide PoE, verify the remaining budget if an input or supply fails.',
      {role:'power',connector:'Power supply module',side:'rear',x:.69,span:.28,moduleHeight:.67,markerScale:.60}),
    part('Second power supply bay','Optional replaceable power supply',
      'The example shows the second bay covered. Fit a supported matching supply when the deployment requires redundant power.',
      {role:'expansion',connector:'Power supply bay cover',side:'rear',x:.03,span:.28,moduleHeight:.67,markerScale:.60}),
  ];
}

function exhibit({series, pid, source, purpose, depthInches, count, poeBudget, optical, supply}) {
  const legacyStack = series==='2960-s';
  const parts = [
    accessPorts(count,poeBudget),uplinks(...optical),...frontControls(legacyStack ? 1 : 2),
    stackBay(legacyStack ? 'FlexStack' : 'FlexStack-Plus'),
    ...(supply ? removablePower(supply) : [fan,...fixedPower]),
  ];
  return {
    parentId:`support-switches-catalyst-${series}-series-switches`,
    product:{id:pid.toLowerCase(),name:pid,purpose,source},
    path:accessPath,
    interfaces:parts.map(({details})=>details),
    panel:{faceplate:{widthInches:17.5,heightInches:1.75,depthInches,rackUnits:1,banks:parts.map(({bank})=>bank)}},
  };
}

export const legacyCatalystAccessModels = [
  exhibit({series:'2960-s',pid:'WS-C2960S-48FPS-L',source:install2960S,depthInches:15.2,count:48,poeBudget:740,optical:['SFP',4,'1 GbE'],
    purpose:'Use this 48-port PoE+ Catalyst 2960-S to inventory a legacy access closet. Identify the 1 GbE uplink cages, the optional FlexStack module, and the independent management connection before planning a cutover.'}),
  exhibit({series:'2960-s',pid:'WS-C2960S-24TD-L',source:install2960S,depthInches:11.8,count:24,optical:['SFP+',2,'1/10 GbE'],
    purpose:'Compare a 24-port data-only Catalyst 2960-S that has two fixed 10 GbE-capable uplinks. Its copper ports connect devices with independent power.'}),
  exhibit({series:'2960-x',pid:'WS-C2960X-48FPD-L',source:install2960X,depthInches:14.5,count:48,poeBudget:740,optical:['SFP+',2,'1/10 GbE'],
    purpose:'Trace 48 PoE+ access ports into two 10 GbE-capable uplinks. This Catalyst 2960-X has a fixed internal supply, a connector for an external RPS, and an optional FlexStack-Plus bay.'}),
  exhibit({series:'2960-x',pid:'WS-C2960X-24TS-L',source:install2960X,depthInches:11,count:24,optical:['SFP',4,'1 GbE'],
    purpose:'Inspect a 24-port Catalyst 2960-X LAN Base switch with four gigabit SFP uplinks, an optional stack module, and a fixed internal AC supply.'}),
  exhibit({series:'2960-xr',pid:'WS-C2960XR-48FPD-I',source:install2960XR,depthInches:16,count:48,poeBudget:740,optical:['SFP+',2,'1/10 GbE'],supply:'PWR-C2-1025WAC',
    purpose:'Follow powered access traffic through a Catalyst 2960-XR with IP Lite and 10 GbE-capable fixed uplinks. Check the replaceable rear supply bays and clearance behind the installed supplies.'}),
  exhibit({series:'2960-xr',pid:'WS-C2960XR-24TS-I',source:install2960XR,depthInches:16,count:24,optical:['SFP',4,'1 GbE'],supply:'PWR-C2-250WAC',
    purpose:'Inspect the Catalyst 2960-XR data-only model with 24 copper ports, four fixed gigabit SFP uplinks, and a second bay for a redundant appliance power supply.'}),
];
