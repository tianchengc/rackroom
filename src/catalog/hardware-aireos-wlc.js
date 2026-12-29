const install2504 = 'https://www.cisco.com/c/en/us/td/docs/wireless/controller/2500/quick/guide/ctr2504-qs.html';
const install3504 = 'https://www.cisco.com/c/en/us/td/docs/wireless/controller/3500/3504/install-guide/b-wlc-ig-3504/overview.html';
const data5508 = 'https://www.cisco.com/c/en/us/products/collateral/wireless/5500-series-wireless-controllers/data_sheet_c78-521631.html';
const install5520 = 'https://www.cisco.com/c/en/us/td/docs/wireless/controller/5500/5520/install-guide/b-wlc-ig-5520/m-overview.html';
const install8540 = 'https://www.cisco.com/c/en/us/td/docs/wireless/controller/8500/8540/install-guide/b-wlc-ig-8540/m-overview.html';

const controllerPath = ['Wireless access point','Wired network','Controller distribution ports','Management and centrally switched traffic'];
const distributionNote = 'Connect the controller to a distribution switch for in-band management, AP CAPWAP sessions, and centrally switched client traffic.';

function part(label, medium, note, layout) {
  return {
    details:[label,medium,note],
    bank:{count:1,side:'front',...layout},
  };
}

function networkPorts(label, medium, connector, count, layout, note = distributionNote) {
  return part(label,medium,note,{role:'data',connector,count,...layout});
}

function servicePort(layout) {
  return part('Service port (SP)','RJ-45 · 1 GbE',
    'Connect the AireOS out-of-band management interface to its designated management network. The in-band management interface and AP tunnels use the distribution ports.',
    {role:'management',connector:'RJ-45',span:.07,...layout});
}

function redundancyPort(layout) {
  return part('Redundancy port (RP)','RJ-45 · controller HA link',
    'Connect the two controllers’ redundancy ports for a supported high-availability deployment. This cable carries peer communication and state synchronization.',
    {role:'redundancy',connector:'RJ-45',span:.07,...layout});
}

function acBays(note, x) {
  return part('Power supply bays','2 × rear AC supply bays',note,
    {role:'power',connector:'Power bay',side:'rear',count:2,x,span:.30});
}

function exhibit(name, purpose, source, dimensions, components) {
  return {
    parentId:'aireos-wlc',
    product:{id:name.toLowerCase(),name,purpose,source},
    path:controllerPath,
    interfaces:components.map(part=>part.details),
    panel:{faceplate:{rackUnits:1,...dimensions,banks:components.map(part=>part.bank)}},
  };
}

function rackController(name, purpose, source, dimensions, uplinks, powerNote) {
  return exhibit(name,purpose,source,dimensions,[
    part('Front KVM breakout','Breakout for local video, serial, and USB',
      'Connect the Cisco KVM breakout cable for server-side service access. The rear RJ-45 serial console carries AireOS output.',
      {role:'console',connector:'KVM',x:-.74,span:.10}),
    networkPorts('Distribution ports',`${uplinks} × SFP/SFP+ · 1 or 10 GbE`,'SFP+',uplinks,
      {side:'rear',x:.40,span:uplinks===2 ? .17 : .25},
      distributionNote+' For this appliance, port 1 determines the port group’s 1 or 10 GbE mode at boot. Plan matching modules and a reboot for a speed-mode change.'),
    part('Cisco IMC port','RJ-45 · 10/100/1000 Base-T',
      'Connect the Cisco Integrated Management Controller to the hardware management network for platform monitoring and recovery. The separate service port reaches the AireOS management plane.',
      {role:'management',connector:'RJ-45',side:'rear',x:-.60,y:.33,span:.06}),
    servicePort({side:'rear',x:-.32,y:.33}),
    redundancyPort({side:'rear',x:-.18,y:.33}),
    part('Local serial console','RJ-45 · RS-232',
      'Connect a serial terminal for controller boot and local configuration.',
      {role:'console',connector:'RJ-45',side:'rear',x:-.45,y:.33,span:.06}),
    part('Platform USB and VGA','2 × USB 3.0 Type-A and 1 × VGA',
      'Use the rear peripheral ports for supported platform service tasks. After startup, AireOS output is available through serial console.',
      {role:'console',connector:'USB Type-A',connectors:['USB Type-A','USB Type-A','VGA'],
        side:'rear',count:3,x:-.48,y:-.38,span:.34}),
    acBays(powerNote,.77),
  ]);
}

export const aireosWlcHardwareModels = [
  exhibit('AIR-CT2504-5-K9','Inspect this compact AireOS branch controller. Its four front Gigabit Ethernet ports handle wired network connectivity, and two ports can power access points directly.',
    install2504,{widthInches:8,depthInches:6.75},[
      networkPorts('Gigabit ports 1 and 2','2 × RJ-45 · 1 GbE','RJ-45',2,{x:-.18,span:.22},
        'Use the physical network ports for in-band controller management and AP connectivity. Use the serial console for local setup and recovery.'),
      networkPorts('PoE ports 3 and 4','2 × RJ-45 · 1 GbE with 802.3af PoE','RJ-45',2,{x:.23,span:.22},
        'These ports can power and connect supported directly attached access points. They also serve as Gigabit Ethernet network ports.'),
      part('Local console','RJ-45 · RS-232',
        'Attach a compatible serial console cable for local controller setup or recovery.',
        {role:'console',connector:'RJ-45',x:-.66,span:.13}),
      part('Power input','Rear 48 V DC input',
        'Connect the specified external AC/DC adapter for the controller and its PoE budget.',
        {role:'power',connector:'DC',side:'rear',x:-.40,span:.13}),
    ]),
  exhibit('AIR-CT3504-K9','Explore this compact AireOS controller for branch and smaller campus deployments. Compare five copper data ports with the dedicated service and redundancy connections.',
    install3504,{widthInches:8.44,depthInches:8.50},[
      servicePort({x:-.80,y:.36}), redundancyPort({x:-.80,y:-.36}),
      part('Local console','RJ-45 serial or Mini-B USB',
        'Use a compatible console cable for local service. The RJ-45 CPU console takes precedence if both cables are attached.',
        {role:'console',connector:'RJ-45',connectors:['RJ-45','Mini-USB'],count:2,rows:2,x:-.55,span:.09}),
      part('USB storage','1 × USB 3.0 Type-A',
        'Attach supported removable storage for controller software transfers.',
        {role:'storage',connector:'USB Type-A',x:-.32,span:.10}),
      networkPorts('Multigigabit port 5','1 × RJ-45 · 1, 2.5 or 5 GbE','RJ-45',1,{x:-.09,span:.10},
        'Connect to a compatible switch. Selecting 5 GbE limits ports 1–4 to 100 Mb/s. At 2.5 GbE, only ports 3–4 are limited to 100 Mb/s. Set port 5 to 1 GbE if including it in the controller’s static LAG.'),
      networkPorts('Gigabit ports 1 and 2','2 × RJ-45 · up to 1 GbE','RJ-45',2,{x:.20,span:.18},
        'Connect the controller to an infrastructure switch. These ports can run at 1 GbE when port 5 uses 1 or 2.5 GbE.'),
      networkPorts('PoE ports 3 and 4','2 × RJ-45 · up to 1 GbE with 802.3at PoE','RJ-45',2,{x:.58,span:.18},
        'These two Gigabit Ethernet ports provide PoE+ to compatible attached devices. Their Ethernet speed is limited when port 5 runs above 1 GbE.'),
      part('Power input','Rear 4-pin DC connector · 12 V and 54 V',
        'Connect the specified external PWR-115W-AC adapter. Its separate outputs supply the controller and PoE circuits.',
        {role:'power',connector:'DC',side:'rear',x:-.42,span:.13}),
    ]),
  exhibit('AIR-CT5508-50-K9','Trace a legacy rack controller with eight front distribution ports. This ordering variant includes the 50 AP license, with the same physical ports as other 5508 license bundles.',
    data5508,{widthInches:17.30,depthInches:21.20},[
      redundancyPort({x:-.83}),servicePort({x:-.69}),
      part('Local console','RJ-45 serial or Mini-B USB',
        'Use the serial or USB console for local controller administration and recovery.',
        {role:'console',connector:'RJ-45',connectors:['RJ-45','Mini-USB'],count:2,x:-.48,span:.11}),
      part('USB storage','2 × USB Type-A',
        'Use supported USB devices for controller service tasks.',
        {role:'storage',connector:'USB Type-A',count:2,x:-.26,span:.10}),
      networkPorts('Distribution ports','8 × SFP · 1 GbE','SFP',8,{x:.32,span:.61},
        distributionNote+' Verify the supported optical or copper SFP for each link. Existing aggregated deployments use a static port channel.'),
      acBays('A second compatible field-replaceable power supply adds chassis power redundancy.',.63),
    ]),
  rackController('AIR-CT5520-K9','Explore this 1 RU AireOS controller. Its rear panel separates two distribution uplinks, controller service, high availability, and chassis management.',
    install5520,{widthInches:18.98,depthInches:30.98},2,
    'The controller ships with one AC supply. Install a supported second supply for redundant chassis power.'),
  rackController('AIR-CT8540-K9','Explore this 2 RU AireOS controller for larger installations. Four rear distribution links support campus connectivity alongside separate service, redundancy, and chassis management interfaces.',
    install8540,{widthInches:18.96,depthInches:30.18,rackUnits:2},4,
    'Two field-replaceable AC supplies provide redundant chassis power.'),
];
