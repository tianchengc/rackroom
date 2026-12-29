const wireless = 'https://www.cisco.com/c/en/us/products/collateral/wireless/';
const guides = 'https://www.cisco.com/c/en/us/td/docs/wireless/';
const data1815 = wireless + 'aironet-1815-series-access-points/';
const legacyGuide = guides + 'technology/apdeploy/8-0/Cisco_Aironet_3700AP.pdf';
const office1810 = guides + 'controller/technotes/8-3/b_Cisco_OfficeExtend_Access_Point_/';
const data1850 = wireless + 'aironet-1850-series-access-points/datasheet-c78-734256.html';
const data2800 = wireless + 'aironet-2800-series-access-points/datasheet-c78-736497.html';
const data3800 = wireless + 'aironet-3800-series-access-points/datasheet-c78-741682.html';

function hotspot(name, medium, description, kind, {side='bottom',x=0,z=0,count=1,connector} = {}) {
  return {
    guide:[name,medium,description],
    feature:{kind,side,x,z,count,...(connector ? {connector} : {})},
  };
}

function ap(name, purpose, source, dimensions, ports, {shape='ceiling',parentId='aironet-indoor'} = {}) {
  const [widthInches,depthInches,heightInches] = dimensions;
  return {
    parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    layout:'ap',
    interfaces:ports.map(port => port.guide),
    panel:{accessPoint:{shape,widthInches,depthInches,heightInches,features:ports.map(port => port.feature)}},
  };
}

function uplink(name, description, {rate='1 GbE',power=true,...position} = {}) {
  return hotspot(name,'RJ-45 · ' + rate + (power ? ' and PoE input' : ''),description,'rj45',
    {x:-.44,z:.62,...position});
}

function aux(name, description, position = {}) {
  return hotspot(name,'RJ-45 · 1 GbE',description,'rj45',{x:-.12,z:.62,...position});
}

function consolePort(position = {}, custom = false) {
  return hotspot('Console',custom ? '4-pin serial · AIR-CONSADPT=' : 'RJ-45 serial',
    custom ? 'Lift the service cover and attach the Cisco adapter for local diagnostics.' :
      'Use a Cisco-compatible serial console cable for local provisioning and boot diagnostics.',
    'console',{x:.22,z:.62,...position});
}

function usb(position, description, medium='USB 2.0') {
  return hotspot('USB',medium,description,'usb',{x:.52,z:.62,...position});
}

function dc(description, position = {}, medium='48 V DC') {
  return hotspot('DC input',medium,description,'dc',{x:.8,z:.62,...position});
}

function mount(bracket, description, position = {}) {
  return hotspot('Mounting points',bracket,description,'mount',{z:-.32,...position});
}

function radio(medium, description) {
  return hotspot('Internal antenna array',medium,description,'radio',{side:'top'});
}

function externalAntenna(description) {
  return hotspot('External antenna jacks','4 × dual-band RP-TNC',description,'antenna',
    {side:'top',z:-.52,count:4,connector:'RP-TNC'});
}

const shallowBracket = mount('AIR-AP-BRACKET-8',
  'Use the supplied low-profile bracket to mount the access point to a suitable ceiling or wall surface.');

const campusBracket = mount('AIR-AP-BRACKET-1 / -2',
  'Match the approved low-profile or universal bracket to the ceiling or wall. Use a compatible T-rail clip on a suspended ceiling.');

const wave2Radio = radio('Wi-Fi 5 Wave 2 · 2.4 and 5 GHz',
  'The built-in antennas connect wireless clients to the switch network through the AP. Place the unit for the intended indoor coverage area.');

const wave1Radio = radio('Wi-Fi 5 Wave 1 · 2.4 and 5 GHz',
  'The integrated antenna array provides indoor coverage. Clients share airtime before traffic enters the wired uplink.');

const dualBandAntennas = externalAntenna(
  'Connect a compatible Cisco dual-band antenna element to each labeled jack. Choose an antenna and placement that suit the coverage design.');

const professionalAntennas = externalAntenna(
  'Connect the documented directional antenna system through its four RF leads. This variant is intended for professional installation with approved antenna combinations.');

const dart = hotspot('Smart antenna connector','DART · four RF paths',
  'Use Cisco’s compatible antenna system or DART-to-RP-TNC breakout for the second radio path in supported dual-5-GHz or monitoring deployments.',
  'antenna',{side:'right',z:.16,connector:'DART-4'});

const dcLegacy = dc('Use Cisco’s AIR-PWR-B local supply when switch or injector PoE is unavailable.');
const dcWave2 = dc('Use a compatible Cisco AIR-PWR-C local adapter when the switch cannot supply enough inline power.');

const ports2700 = [
  uplink('PoE','Run the primary copper connection to a PoE switch or use the documented power injector.'),
  aux('AUX','The auxiliary Ethernet jack depends on the installed software and available power. Cisco’s deployment guide shows it disabled under 802.3af.'),
  consolePort(),dcLegacy,campusBracket,
];

const module3700 = hotspot('Expansion bay','Aironet 3700 module interface',
  'Fit a compatible Cisco module, such as the Wireless Security and Spectrum Intelligence module, subject to power and software requirements.',
  'mount',{z:-.69});

const ports3700 = [
  uplink('Ethernet','Connect a Gigabit access switch. Size the PoE budget for the client radios and any installed expansion module.'),
  consolePort({x:.03}),dcLegacy,campusBracket,module3700,
];

const usbAccessory = usb({},'The USB port is present on the chassis. Accessory availability depends on the software release and power profile.');

const ports1815 = [
  uplink('PoE-in','The single Gigabit cable runs to an access switch and carries traffic and inline power.'),
  consolePort({x:.05}),shallowBracket,wave2Radio,
];

const wallPassThrough = [
  hotspot('Pass-through · rear','RJ-45 · passive','Land an independent wall Ethernet cable here to extend it to the matching jack below.',
    'rj45',{x:.54,z:.28}),
  hotspot('Pass-through · base','RJ-45 · passive','Patch to the independent cable landed behind the AP. The pass-through is separate from the switched LAN ports.',
    'rj45',{side:'front',x:.82}),
];

const wallLAN = [
  aux('LAN 2','Connect a room device using the remote LAN policy configured on the controller.',{side:'front',x:-.13}),
  aux('LAN 3','The 1815w reserves this jack for local management. Use the other LAN jacks for wired remote-LAN clients.',
    {side:'front',x:.36}),
];

const wallUplink = uplink('PoE-in uplink','Connect the rear jack to the cable behind the wall plate. The access switch supplies upstream connectivity and power.',
  {x:-.48,z:.28});

const ports1850 = [
  uplink('PoE','Use the primary Gigabit Ethernet port for upstream connectivity. PoE+ supports the full documented feature set.',
    {side:'rear',x:-.48}),
  aux('AUX','Use the second copper connection for a supported link aggregation setup. Its port is disabled under 802.3af.',
    {side:'rear',x:-.16}),
  consolePort({side:'rear',x:.51}),
  usb({side:'rear',x:.16},'The USB port is disabled under 802.3af. Accessory availability also depends on the installed software.'),
  dcWave2,campusBracket,
];

const ports2800 = [
  uplink('PoE','Use a Gigabit copper access port with the supported inline-power budget for the radios and features.',
    {side:'rear',x:-.55}),
  aux('AUX','Use the secondary Gigabit connection for supported link aggregation. The primary port is the PoE input.',
    {side:'rear',x:-.23}),
  consolePort({side:'rear',x:.46}),
  usb({side:'rear',x:.12},'The Type-A socket is fitted vertically. Supported accessory usage depends on the installed software.'),
  campusBracket,
];

const ports3800 = [
  uplink('PoE / mGig','Connect to a compatible multigigabit PoE switch to negotiate up to 5 GbE.',
    {rate:'up to 5 GbE',side:'rear',x:-.48}),
  aux('AUX','The second copper interface runs at up to 1 GbE. Check the AP’s power and controller configuration before using it.',
    {side:'rear',x:-.06}),
  consolePort({side:'rear',x:.54}),
  usb({side:'rear',x:.25},'The Type-A socket is for supported accessories, subject to the software release and power profile.'),
  dc('Use the Cisco AIR-PWR-C adapter if adequate switch PoE is unavailable.',{side:'rear',x:-.83}),campusBracket,
  hotspot('Side module bay','Aironet 3800 expansion interface',
    'A compatible expansion module mounts to the side and uses this module interface. Check the module’s power requirement before installation.',
    'mount',{side:'front'}),
];

export const aironetIndoorModels = [
  ap('AIR-CAP1702I','An integrated-antenna Wave 1 AP for basic campus coverage. Connect the PoE uplink and compare the enclosure with its newer Wave 2 counterparts.',
    guides + 'access_point/1700/quick/guide/ap1700getstart.pdf',[8.69,8.69,1.99],[
      uplink('PoE','Connect the primary Ethernet port to an access switch with inline power.'),
      aux('AUX','The installation guide marks this secondary jack disabled. Connect the PoE switch only to the primary Ethernet port.'),
      consolePort(),dcLegacy,campusBracket,wave1Radio,
    ]),
  ap('AIR-AP1810W','A wall-plate AP that extends wireless service and switched copper connections into a hotel, dormitory or office room.',
    wireless + 'aironet-1810w-series-access-points/datasheet-c78-736869.html',[4.5,6.5,1.6],[
      wallUplink,
      hotspot('LAN 1 / PoE out','RJ-45 · 1 GbE + conditional PoE out',
        'Connect a supported phone or other room endpoint. Full 802.3af output needs a supported local supply. With 802.3at input the output is limited to about 6.5 W.',
        'rj45',{side:'front',x:-.61}),
      hotspot('LAN 2–3','2 × RJ-45 · 1 GbE','Connect room devices to the two remaining switched Ethernet jacks.',
        'rj45',{side:'front',x:.12,count:2}),
      ...wallPassThrough,consolePort({x:.17,z:-.68}),
      dc('Use the documented AIR-PWR-C or AIR-PWR-D local supply where the room requires the higher PoE-out budget.',{x:-.65,z:-.68},'44–57 V DC'),
      mount('Wall plate','Fit the AP over the wall box and route the rear uplink and pass-through independently.',{z:-.17}),wave2Radio,
    ],{shape:'wall'}),
  ap('AIR-OEAP1810','An OfficeExtend AP that brings managed company wireless and remote LANs into a home office. Inspect the base unit with the optional desktop cradle removed.',
    office1810 + 'b_Cisco_OfficeExtend_Access_Point__chapter_010.pdf',[4.5,6.5,1.6],[
      wallUplink,
      uplink('Pass Thru / WAN','In the OfficeExtend enclosure this route maps to the rear uplink and to the cradle WAN jack when docked.',
        {side:'front',x:.79,z:0,power:false}),
      hotspot('PSE LAN 1','RJ-45 · 1 GbE + PoE out','Connect a supported phone or other corporate remote-LAN endpoint here.',
        'rj45',{side:'front',x:-.8}),
      aux('LAN 2','Connect a second corporate wired endpoint to the configured remote LAN.',{side:'front',x:-.36}),
      aux('LAN 3','This dedicated local interface provides access to the AP configuration.',{side:'front',x:.05}),
      consolePort({side:'front',x:.44}),
      dc('Use the documented Cisco AIR-PWR-D adapter for local power.',{side:'right',z:.64}),
      mount('Wall mount / desktop cradle','Fit the base to the approved wall bracket or slide it into its desktop cradle.'),wave2Radio,
    ],{shape:'wall'}),
  ap('AIR-AP1815I','A compact integrated-antenna AP for smaller offices and classrooms. One Gigabit PoE drop is enough to connect and power it.',
    data1815 + 'datasheet-c78-738243.html',[6,6,1.3],ports1815),
  ap('AIR-AP1815M','A higher-transmit-power 1815 variant for deployments where the regulatory domain and coverage study support that power profile.',
    data1815 + 'datasheet-c78-738499.html',[6,6,1.3],ports1815),
  ap('AIR-AP1815T','A tabletop OfficeExtend AP for teleworkers. It connects to the home network and extends centrally managed corporate wireless and wired services.',
    guides + 'access_point/1815/quick/guide/ap1815tgetstart.html',[6,4,1.5],[
      uplink('WAN','Connect to the home gateway or other local Internet connection. The Cisco DC adapter powers the AP.',
        {power:false,side:'rear',x:-.52}),
      hotspot('LAN 1 / PoE out','RJ-45 · GbE + 802.3af output',
        'Connect an approved remote device, such as a desk phone. The Cisco local supply supports up to 15.4 W at this port.',
        'rj45',{side:'rear',x:.45}),
      aux('LAN 2','Connect a supported wired endpoint using the configured corporate remote LAN.',{side:'rear',x:.13}),
      aux('LAN 3','Cisco reserves this jack for local management of the OfficeExtend AP.',{side:'rear',x:-.2}),
      dc('Power the OfficeExtend AP with the Cisco AIR-PWR-D adapter.',{side:'rear',x:.8},'44–57 V DC'),
      usb({side:'rear',x:-.83},'Connect only a supported accessory. The USB interface shares the AP’s power budget.'),
      consolePort({x:.21,z:.35},true),wave2Radio,
    ]),
  ap('AIR-AP1815W','A compact wall-plate AP for hospitality, residence halls and individual office rooms. Explore the uplink, three room ports and independent cable pass-through.',
    guides + 'access_point/1815/quick/guide/ap1815wgetstart.html',[3.5,5.5,1.25],[
      wallUplink,
      hotspot('LAN 1 / PoE out','RJ-45 · 1 GbE + conditional PoE out',
        'Supply 802.3at to the rear uplink to enable 802.3af output for a supported room device. An 802.3af uplink leaves PoE output off.',
        'rj45',{side:'front',x:-.61}),
      ...wallLAN,...wallPassThrough,consolePort({x:.58,z:-.68},true),
      mount('AIR-AP-BRACKET-W3','Engage the rear recess on the wall-plate hook and secure the AP over the wall box.',{z:-.17}),wave2Radio,
    ],{shape:'wall'}),
  ap('AIR-AP1832I','A small-office and branch Wave 2 AP with internal antennas and a single wired uplink.',
    wireless + 'aironet-1830-series-access-points/datasheet-c78-735582.html',[8.3,8.3,2],[
      uplink('PoE','Connect the single Gigabit uplink and supply inline power from a compatible switch or injector.'),
      consolePort({x:.02}),usbAccessory,dcWave2,campusBracket,wave2Radio,
    ]),
  ap('AIR-AP1840I','An internal-antenna 4×4 Wave 2 AP with two GbE interfaces for indoor coverage in smaller enterprise networks.',
    wireless + 'aironet-1840-series-access-points/datasheet-c78-742125.html',[7,7,1.5],[
      uplink('PoE-in','Use the PoE-in port on the connection edge to power and uplink the AP.'),
      aux('GbE','This additional copper jack is distinct from the labeled PoE-in port.'),
      consolePort(),usb({},'The USB port is off when the unit uses an 802.3af source.'),shallowBracket,wave2Radio,
    ]),
  ap('AIR-AP1852I','A Wave 2 enterprise AP with built-in antennas and an auxiliary Gigabit interface for supported aggregation.',
    data1850,[8.3,8.3,2],[...ports1850,wave2Radio]),
  ap('AIR-AP1852E','The Wave 2 Aironet 1850 enclosure with four RF jacks for a site-designed external antenna system.',
    data1850,[8.3,8.3,2],[...ports1850,dualBandAntennas]),
  ap('AIR-CAP2702I','A controller-managed Wave 1 campus AP with integrated antennas and separate primary and auxiliary Ethernet jacks.',
    legacyGuide,[8.69,8.69,1.99],[...ports2700,wave1Radio]),
  ap('AIR-CAP2702E','The external-antenna form of the Aironet 2700 for deployments that need a compatible antenna mounted away from the AP chassis.',
    legacyGuide,[8.69,8.69,1.99],[...ports2700,dualBandAntennas]),
  ap('AIR-AP2802I','A Wave 2 campus AP with integrated antennas, a flexible radio, and Gigabit copper backhaul. Inspect the PoE and auxiliary labels before wiring.',
    data2800,[8.66,8.68,2.17],[...ports2800,wave2Radio]),
  ap('AIR-AP2802E','A Wave 2 campus AP with external antenna connectors for tailored coverage. A separate DART connector supports the flexible radio’s alternate antenna path.',
    data2800,[8.66,8.77,2.5],[...ports2800,dualBandAntennas,dart]),
  ap('AIR-CAP3702I','A Wave 1 campus AP with built-in antennas and a back-mounted expansion interface for compatible Cisco modules.',
    legacyGuide,[8.68,8.68,1.84],[...ports3700,wave1Radio]),
  ap('AIR-CAP3702E','A modular Aironet 3700 AP that pairs external antenna choices with a single Gigabit Ethernet backhaul.',
    legacyGuide,[8.68,8.68,1.84],[...ports3700,dualBandAntennas]),
  ap('AIR-CAP3702P','A professionally installed Aironet 3700 variant for directional coverage with approved higher-gain antennas.',
    legacyGuide,[8.68,8.68,1.84],[...ports3700,professionalAntennas]),
  ap('AIR-AP3802I','A high-capacity Wave 2 AP with built-in antennas, a 5 GbE-capable PoE uplink, and a side expansion bay.',
    data3800,[8.66,8.68,2.46],[...ports3800,wave2Radio]),
  ap('AIR-AP3802E','The external-antenna Aironet 3800 combines multigigabit backhaul, a flexible radio antenna path, and optional side modules.',
    data3800,[8.66,8.68,2.62],[...ports3800,dualBandAntennas,dart]),
  ap('AIR-AP3802P','The professionally installed Aironet 3800 variant for approved higher-gain antennas in directional coverage designs.',
    data3800,[8.66,8.68,2.62],[...ports3800,professionalAntennas,dart]),
  ap('AIR-AP4800','A Wave 2 AP that adds a dedicated monitoring radio, Bluetooth Low Energy and Hyperlocation to enterprise client coverage.',
    guides + 'access_point/4800/quick/guide/ap4800getstart.html',[8.68,9.9,2.9],[
      uplink('PoE / mGig','Connect a multigigabit PoE+ access port. The primary link can negotiate up to 5 GbE.',{rate:'up to 5 GbE'}),
      aux('AUX','Use the separate Gigabit interface where supported by the site configuration.'),
      consolePort(),usbAccessory,dcWave2,campusBracket,
      radio('Wi-Fi 5 Wave 2 · monitoring and BLE radios',
        'The internal array serves Wi-Fi clients and supports dedicated spectrum monitoring and location features. Use the supported management platform for these functions.'),
    ]),
  ap('AIR-AP1800S','The Aironet 1800s Active Sensor runs synthetic client tests and reports service health. This exhibit shows the sensor with its removable PoE/Ethernet module fitted.',
    wireless + 'aironet-active-sensor/aironet-active-sensor-dg.html',[3.35,4.69,.94],[
      uplink('PoE / Ethernet · AIR-MOD-POE','Connect the installed module to a PoE access port. Its wired connection can carry the sensor’s reports while the sensor tests a Wi-Fi network.',
        {side:'front',x:-.34}),
      usb({side:'front',x:.54},'Use compatible Cisco USB power when inline power is unavailable. The sensor can report over a configured wireless backhaul.','Micro-USB · 5 V DC'),
      consolePort({x:.38,z:-.64},true),
      mount('Removable power module','The fitted PoE module mates with the sensor’s dedicated USB-C connection. Cisco also offered regional AC wall cradles and USB power adapters.',
        {z:.56}),
      mount('AIR-AP-BRACKET-NS','Use the rear recesses to secure the sensor to its wall or desk bracket near the clients being measured.',{z:-.32}),
      radio('Wi-Fi · synthetic client','The sensor associates as a client and measures tasks such as DHCP, DNS and connectivity over the target WLAN.'),
    ],{shape:'wall',parentId:'aironet-active-sensor'}),
];
