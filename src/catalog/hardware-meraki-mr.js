const datasheets = 'https://documentation.meraki.com/Wireless/Product_Information/Overviews_and_Datasheets/';

function hotspot(name, medium, description, kind, {side='bottom',x=0,z=0,count=1,connector} = {}) {
  return {
    guide:[name,medium,description],
    feature:{kind,side,x,z,count,...(connector ? {connector} : {})},
  };
}

function uplink(rate, power, description, position) {
  return hotspot('Wired uplink',`RJ-45 · ${rate} GbE · ${power}`,description,'rj45',
    {x:-.32,z:.65,...position});
}

function dc(description) {
  return hotspot('Auxiliary power','12 V DC',description,'dc',{x:.44,z:.65});
}

function radio(description) {
  return hotspot('Client radios','Wi-Fi 6 · 2.4 and 5 GHz',description,'radio',{side:'top'});
}

function model(name, purpose, [widthInches,depthInches,heightInches], parts, shape='ceiling') {
  const outdoors = shape === 'outdoor';
  return {
    parentId:outdoors ? 'meraki-mr-outdoor' : 'meraki-mr',
    product:{
      id:`${name.toLowerCase()}-hw`,
      name:`Cisco Meraki ${name}`,
      purpose,
      source:datasheets + name + '_Datasheet',
    },
    layout:outdoors ? 'outdoorAp' : 'ap',
    interfaces:parts.map(part => part.guide),
    panel:{accessPoint:{shape,widthInches,depthInches,heightInches,features:parts.map(part => part.feature)}},
  };
}

const indoorPower = dc('Use the supported adapter when powering the AP locally. Ethernet still carries the wired uplink.');

const ceilingMount = hotspot('Mounting plate','Ceiling or wall',
  'Fit the supplied mounting plate in the orientation planned during the wireless site survey. Leave space for the Ethernet cable.',
  'mount',{z:-.22});

const outdoorMount = hotspot('Outdoor mount','Wall or pole',
  'Use the supplied mount hardware and cable seal. Follow the model’s installation guide for grounding and weather protection.',
  'mount',{z:-.22});

export const merakiMrHardwareModels = [
  model('MR28','Provide cloud-managed Wi-Fi in a small office or classroom using a gigabit access switch.',
    [7.95,4.88,1.02],[
      uplink(1,'802.3af PoE','Carry Ethernet traffic and power over one cable from an access switch or a supported injector.'),
      radio('Integrated antennas support two spatial streams per band. A spatial stream is a separate data stream transmitted over the same radio channel.'),
      indoorPower,ceilingMount,
    ]),
  model('MR36','Build a compact indoor Wi-Fi cell for an office, school or shop with a single gigabit uplink.',
    [9.84,4.72,1.42],[
      uplink(1,'802.3af PoE','Connect Eth0 to a gigabit PoE switch. Match the switch port’s VLAN settings to the AP management and client networks.'),
      radio('Plan indoor coverage around the integrated antennas, which support two spatial streams on each band.'),
      indoorPower,ceilingMount,
    ]),
  model('MR36H','Give a hotel room or residence both Wi-Fi and room-facing Ethernet. The wall plate can also carry a separate passive cable path.',
    [4.33,6.10,.90],[
      uplink(1,'802.3af or 802.3at PoE','Connect the switch to the wall-side uplink. Supply PoE+ if the room also needs power on LAN 1.'),
      hotspot('Room-side pass-through','Passive RJ-45',
        'This jack and the wall-side pass-through are two ends of the same passive connection.',
        'rj45',{side:'front',x:-.70}),
      hotspot('LAN 1','RJ-45 · 1 GbE · optional 802.3af PoE out',
        'Connect a phone or another wired client. Enable PoE out and power the AP through an 802.3at uplink to supply a compatible device.',
        'rj45',{side:'front',x:-.24}),
      hotspot('LAN 2','RJ-45 · 1 GbE',
        'Connect a wired client and use the port profile in Dashboard to assign its access VLAN.',
        'rj45',{side:'front',x:.24}),
      hotspot('LAN 3','RJ-45 · 1 GbE',
        'Connect a second wired client and confirm its access VLAN matches the room’s intended network.',
        'rj45',{side:'front',x:.70}),
      hotspot('Wall-side pass-through','Passive RJ-45',
        'Use this jack to bring a separate wall cable to the room-side pass-through. Trace both ends before patching the AP uplink.',
        'rj45',{x:.44,z:.65}),
      hotspot('Wall plate','Wall or junction box',
        'Route the building uplink behind the plate. Keep the four room-side Ethernet jacks accessible below the AP.',
        'mount',{z:-.20}),
      radio('Two spatial streams in each band serve the room from the wall-mounted enclosure.'),
    ],'wall'),
  model('MR44','Serve a busier indoor area with four 5 GHz spatial streams and multigigabit Ethernet.',
    [12.05,5.06,1.74],[
      uplink(2.5,'802.3at PoE+','Use PoE+ for full operation. With 802.3af, check the data sheet’s reduced uplink and radio limits before evaluating performance.'),
      radio('With full power the AP supports two spatial streams at 2.4 GHz and four at 5 GHz.'),
      indoorPower,ceilingMount,
    ]),
  model('MR46','Serve denser indoor areas with four spatial streams per band and a 2.5 GbE uplink.',
    [12.05,5.06,1.74],[
      uplink(2.5,'802.3at PoE+','Connect the AP to a multigigabit PoE+ access switch and verify the negotiated Ethernet speed.'),
      radio('Integrated antennas support four spatial streams on each band. Use the site survey to plan how neighbouring cells share channels.'),
      indoorPower,ceilingMount,
    ]),
  model('MR46E','Shape indoor Wi-Fi coverage with Meraki smart antennas where placement or building geometry calls for a specific coverage pattern.',
    [12.05,6.15,1.39],[
      uplink(2.5,'802.3at PoE+','Use a multigigabit PoE+ switch port and confirm link speed before measuring wireless performance.'),
      hotspot('Smart antenna ports','6 × Meraki smart antenna connectors',
        'Use a compatible antenna kit and the port labels in the installation guide. Each antenna pattern applies to a specific coverage area.',
        'antenna',{side:'rear',count:6,connector:'Smart antenna'}),
      indoorPower,ceilingMount,
    ]),
  model('MR56','Provide higher indoor wireless capacity with an eight-stream 5 GHz radio and up to 5 GbE backhaul.',
    [12.83,5.54,1.76],[
      uplink(5,'802.3at PoE+','Use a switch port that supports both 5 GbE and PoE+ to reach the AP’s maximum wired link rate.'),
      radio('Integrated antennas support four spatial streams at 2.4 GHz and eight at 5 GHz. Client devices can use streams within their own radio capabilities.'),
      indoorPower,ceilingMount,
    ]),
  model('MR57','Add 6 GHz Wi-Fi coverage for compatible clients in a dense indoor area. Two multigigabit links let you plan for additional wired capacity or failover.',
    [10.23,10.23,2.20],[
      hotspot('ETH0 · Primary uplink','RJ-45 · up to 5 GbE · PoE+ or 802.3bt',
        'Use ETH0 as the primary link when running a single uplink. One 802.3at source powers the radios and leaves USB off. A single 802.3bt source can also power USB.',
        'rj45',{x:-.27,z:.61}),
      hotspot('ETH1 · Secondary Ethernet','RJ-45 · up to 5 GbE · PoE+ or 802.3bt',
        'Use ETH1 for configured uplink failover, or bond both links to the same switch with LACP. Two 5 GbE links provide up to 10 Gb/s in aggregate. A Dashboard port profile can use ETH1 as a local downlink. To share power, use a pair of 802.3af or 802.3at sources.',
        'rj45',{x:-.06,z:.61}),
      hotspot('Auxiliary power','54 V DC · MA-PWR-50WAC',
        'Use the Meraki 50 W adapter for local power. Ethernet still carries the wired uplink.',
        'dc',{x:.18,z:.61}),
      hotspot('USB accessory','USB 2.0 Type-A',
        'Use a supported USB device within the 9.5 W USB budget. For power over Ethernet, USB requires one 802.3bt or two 802.3at sources.',
        'usb',{side:'front',x:.50}),
      hotspot('Client radios','Wi-Fi 6E · 2.4, 5 and 6 GHz',
        'The three client radios support four spatial streams each. Set the flexible radio to 6 GHz for tri-band coverage or to 5 GHz to run two 5 GHz radios.',
        'radio',{side:'top'}),
      ceilingMount,
    ]),
  model('MR76','Cover a yard or outdoor work area using selectable external antenna patterns on each band.',
    [6.02,11.81,2.16],[
      uplink(1,'802.3af PoE','Feed the gigabit link and power through the cable access bay on the back of the AP.',{x:0}),
      hotspot('Upper antenna pair','2 × N-type · 2.4 GHz',
        'Connect both upper ports using a compatible 2.4 GHz or dual-band antenna system.',
        'antenna',{side:'rear',count:2,connector:'N-type'}),
      hotspot('Lower antenna pair','2 × N-type · 5 GHz',
        'Use the lower pair for the 5 GHz radio. Check the antenna’s band and orientation when planning coverage.',
        'antenna',{side:'front',count:2,connector:'N-type'}),
      outdoorMount,
    ],'outdoor'),
  model('MR78','Bring Wi-Fi to a small outdoor area using a compact weather-resistant enclosure with integrated antennas.',
    [4.53,9.65,1.18],[
      uplink(1,'802.3af PoE','Use the protected Ethernet connection on the back of the AP. Seat the cable in the gland before closing the cover.'),
      dc('Connect the supported adapter when using local power. Route its cable with the Ethernet cable through the documented enclosure cover.'),
      radio('The weather-resistant enclosure contains antennas for two spatial streams in each band. Plan coverage around the AP’s installed orientation.'),
      outdoorMount,
    ],'outdoor'),
  model('MR86','Serve a busier outdoor space with four spatial streams on each band, configurable antenna patterns and a multigigabit uplink.',
    [6.02,11.81,2.16],[
      uplink(2.5,'802.3at PoE+','Connect a compatible PoE+ switch through the cable access bay on the back of the AP. Confirm the link rate before troubleshooting wireless throughput.',{x:0}),
      hotspot('Upper antenna pair','2 × N-type · dual band',
        'Use compatible dual-band antennas. The upper pair and lower pair are part of the same four-connector antenna system.',
        'antenna',{side:'rear',count:2,connector:'N-type'}),
      hotspot('Lower antenna pair','2 × N-type · dual band',
        'Use the remaining two connections of the supported antenna system. Follow the site survey for pattern and placement.',
        'antenna',{side:'front',count:2,connector:'N-type'}),
      outdoorMount,
    ],'outdoor'),
];
