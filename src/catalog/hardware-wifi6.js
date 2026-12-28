const wireless = 'https://www.cisco.com/c/en/us/products/collateral/wireless/';
const catalyst9100 = wireless + 'catalyst-9100ax-access-points/';

const sources = {
  c9105:catalyst9100 + 'datasheet-c78-744062.html',
  c9115:catalyst9100 + 'datasheet-c78-741988.html',
  c9117:catalyst9100 + 'datasheet-c78-741989.html',
  c9120:wireless + 'catalyst-9120ax-series-access-points/datasheet-c78-742115.html',
  c9124:catalyst9100 + 'nb-06-cat9124-ser-ap-ds-cte-en.html',
  c9130:catalyst9100 + 'nb-06-cat-9130-ser-ap-ds-cte-en.html',
  c9136:catalyst9100 + 'nb-06-cat9136-access-point-ds-cte-en.html',
  cw9162:catalyst9100 + 'cat-9162-series-access-points-ds.html',
  cw9163:wireless + 'catalyst-9163e-access-point/nb-06-cat-9163e-series-access-ds-cte-en.html',
  cw9164:wireless + 'catalyst-9164-series-access-points/catalyst-9164-series-access-points-ds.html',
  cw9166:wireless + 'catalyst-9166-series-access-points/catalyst-9166-series-access-points-ds.html',
};

const parents = {
  c9105:'support-wireless-catalyst-9105ax-series-access-points',
  c9115:'support-wireless-catalyst-9115ax-series-access-points',
  c9117:'support-wireless-catalyst-9117ax-series-access-points',
  c9120:'series-wireless-catalyst-9120ax-series-access-points',
  c9124:'support-wireless-catalyst-9124ax-series',
  c9130:'support-wireless-catalyst-9130ax-series-access-points',
  c9136:'support-wireless-catalyst-9136-series-access-points',
  cw9162:'support-wireless-catalyst-9162-series-access-points',
  cw9163:'support-wireless-catalyst-9163-series-access-points',
  cw9164:'support-wireless-catalyst-9164-series-access-points',
  cw9166:'cw9166',
};

function hotspot(name, medium, description, kind, {side='bottom',x=0,z=0,count=1,connector} = {}) {
  return {
    guide:[name,medium,description],
    feature:{kind,side,x,z,count,...(connector ? {connector} : {})},
  };
}

function ethernet(rate, description, position) {
  return hotspot('Wired uplink','RJ-45 · up to ' + rate + ' GbE and PoE',description,'rj45',
    {x:-.32,z:.65,...position});
}

function antenna(name, medium, description, position) {
  return hotspot(name,medium,description,'antenna',position);
}

function radio(medium, description) {
  return hotspot('Client radio',medium,description,'radio',{side:'top'});
}

function usb(position, description='Check the power mode and software release before attaching a compatible USB accessory.') {
  return hotspot('USB accessory','USB 2.0',description,'usb',{side:'front',x:.56,...position});
}

function dc(voltage, description, position) {
  return hotspot('Auxiliary power',voltage + ' DC',description,'dc',{x:.51,z:.65,...position});
}

const consolePort = hotspot('Local console','RJ-45 serial console',
  'Connect a compatible console cable for installation or troubleshooting. Use the separate Ethernet uplink for data and PoE.',
  'console',{x:.13,z:.65});

const bracket = hotspot('Mounting bracket','Ceiling or wall bracket',
  'Check the supported bracket and choose an orientation that fits the site survey. Leave enough room for the network cable.',
  'mount',{z:-.15});

const outdoorBracket = hotspot('Outdoor mount','Wall or pole hardware',
  'Use the approved mounting kit and installation orientation. Keep the cable seals and grounding arrangement described in the installation guide.',
  'mount',{z:-.12});

function model(family, name, purpose, [widthInches,depthInches,heightInches], ports, shape='ceiling') {
  return {
    parentId:parents[family],
    product:{id:name.toLowerCase(),name,purpose,source:sources[family]},
    layout:shape === 'outdoor' ? 'outdoorAp' : 'ap',
    interfaces:ports.map(port => port.guide),
    panel:{accessPoint:{shape,widthInches,depthInches,heightInches,features:ports.map(port => port.feature)}},
  };
}

const uplink9115 = ethernet(2.5,
  'Connect a multigigabit access switch with PoE+. Under the lower 802.3af power profile the uplink is limited to 1 GbE and both client radios use fewer spatial streams.');

const uplink9120 = ethernet(2.5,
  'Use a multigigabit access port with a suitable PoE budget. Compare the negotiated uplink rate with the radio and USB capabilities in the data sheet’s power matrix.');

const uplink9130 = ethernet(5,
  'Connect a multigigabit access switch. Compare the power budget with the intended 5-GHz radio configuration, link speed and USB use.');

const external9120 = [
  antenna('External dual-band antennas','4 × RP-TNC',
    'Attach the supported 2.4/5-GHz antenna system. Antenna and installation requirements differ between the AXE and professionally installed AXP.',
    {side:'top',z:-.52,count:4,connector:'RP-TNC'}),
  antenna('Smart antenna connector','One 4-port DART interface',
    'Use a compatible antenna or breakout cable for the flexible radio. A separate antenna path is needed in dual 5-GHz and wireless security monitoring modes.',
    {side:'rear',x:-.28,connector:'DART-4'}),
];

function wifi6eIndoor(family, name, purpose, dimensions, {rate,powerProfile,voltage,radioMode,shape='ceiling'}) {
  return model(family,name,purpose,dimensions,[
    ethernet(rate,powerProfile),
    radio('Wi-Fi 6E · 2.4, 5 and 6 GHz',radioMode),
    consolePort,
    dc(voltage,'Use the Cisco-supported adapter for this model where local DC power is preferred. The Ethernet connection still carries network traffic.'),
    usb(),
    bracket,
  ],shape);
}

const shared9166 = {
  rate:5,voltage:'54 V',
  powerProfile:'Use PoE+ for three 4×4 client radios and a 5 GbE link. USB requires 802.3bt or supported DC power. With 802.3af, the AP can be staged at 1 GbE with its radios off.',
};

const outdoor9124 = [
  ethernet(2.5,'Bring the outdoor copper link and PoE to the AP through the weather-sealed connector.',
    {side:'front',x:0}),
  hotspot('Optical uplink','1 GbE SFP',
    'Use a supported optic when extending backhaul over fiber. Power the AP from its documented auxiliary DC supply when using this uplink.',
    'sfp',{side:'front',x:-.32}),
  hotspot('Local downlink','1 GbE RJ-45 · optional PoE out',
    'Connect a local Ethernet device when this port is not used as an uplink. PoE out requires the specified 802.3bt, UPOE or DC input power budget.',
    'rj45',{side:'front',x:.32}),
  dc('24–56 V','Use the documented auxiliary supply and weather-sealed cable for the installed enclosure.',{side:'right',z:-.3}),
  hotspot('Local console','RJ-45 serial console',
    'Use the documented serial connection for service and keep the protective cap in place when unused.',
    'console',{side:'left',z:.3}),
  outdoorBracket,
];

export const wifi6HardwareModels = [
  model('c9105','C9105AXI',
    'Serve a small indoor space with a compact Wi-Fi 6 access point and a single 1 GbE uplink.',
    [5.9,5.9,1.18],[
      ethernet(1,'Connect the ceiling AP to a gigabit PoE switch port. This hardware uses a single cable for uplink data and power.'),
      radio('Wi-Fi 6 · 2.4 and 5 GHz','The integrated antennas support two spatial streams on each band for a smaller indoor cell.'),
      consolePort,bracket,
    ]),
  model('c9105','C9105AXW',
    'Use a wall-plate access point for a hotel room or workspace that needs both Wi-Fi and wired LAN ports.',
    [3.54,6.3,1.3],[
      ethernet(2.5,'Connect the wall-side uplink to the PoE switch. The AP can serve wired devices through separate room-facing ports.'),
      hotspot('Room-facing LAN 1','1 GbE RJ-45 · optional PoE out',
        'LAN 1 can provide up to 10.5 W to a compatible device with the appropriate input power and configuration. On PoE+ the USB and PoE-out features share the available budget.',
        'rj45',{side:'front',x:-.52}),
      hotspot('Room-facing LAN 2 and 3','2 × 1 GbE RJ-45',
        'Attach two local wired endpoints. Their network access depends on the configured AP port policy.',
        'rj45',{side:'front',x:0,count:2}),
      hotspot('Pass-through at the base','Passive RJ-45',
        'Trace this connection to the pass-through jack on the wall side. It can route a separate cable path through the wall plate.',
        'rj45',{side:'front',x:.62}),
      hotspot('Wall-side pass-through','Passive RJ-45',
        'Pair this jack with the base pass-through connection to carry an independent cable path through the unit.',
        'rj45',{x:.54,z:.62}),
      hotspot('Local console','RJ-45 serial console',
        'Use the serial console for setup and troubleshooting. It is separate from the room-facing Ethernet service ports.',
        'console',{side:'right',z:.57}),
      usb({side:'right',z:-.1}),
      radio('Wi-Fi 6 · 2.4 and 5 GHz','Plan room coverage with the wall plate in its intended orientation. Both serving radios support two spatial streams.'),
      hotspot('Wall bracket','Wall or junction-box mounting',
        'Use Cisco’s supported wall plate or junction box bracket and route the uplink on the wall side.',
        'mount',{z:-.18}),
    ],'wall'),
  model('c9115','C9115AXI',
    'Provide indoor Wi-Fi 6 with integrated antennas for an office or classroom.',
    [8,8,1.5],[
      uplink9115,
      radio('Wi-Fi 6 · 2.4 and 5 GHz','The internal omnidirectional antennas cover the intended indoor cell. Confirm client capacity and channel use in the site survey.'),
      consolePort,usb(),bracket,
    ]),
  model('c9115','C9115AXE',
    'Use an external antenna to shape Wi-Fi 6 coverage in a more challenging indoor space.',
    [8,8,1.7],[
      uplink9115,
      antenna('External dual-band antennas','4 × RP-TNC',
        'Attach a supported 2.4/5-GHz antenna system and use its coverage pattern and gain in the RF plan.',
        {side:'top',z:-.48,count:4,connector:'RP-TNC'}),
      consolePort,usb(),bracket,
    ]),
  model('c9117','C9117AXI',
    'Recognize an early indoor Catalyst Wi-Fi 6 AP with an integrated 5-GHz antenna array and a multigigabit uplink.',
    [8.7,8.7,2.19],[
      ethernet(5,'The data sheet specifies up to 5 GbE. Confirm the negotiated speed and power mode on the installed AP and switch.'),
      radio('Wi-Fi 6 · 2.4 and 5 GHz','The internal omnidirectional antennas serve both bands, with an 8×8 radio on 5 GHz.'),
      consolePort,usb(),bracket,
    ]),
  model('c9120','C9120AXI',
    'Serve an indoor campus cell with integrated antennas and a flexible radio.',
    [8.5,8.5,1.7],[
      uplink9120,
      radio('Wi-Fi 6 · 2.4 and 5 GHz','In a supported configuration the flexible radio can serve an additional 5-GHz cell. Check compatible channels, power and client needs.'),
      consolePort,usb(),bracket,
    ]),
  model('c9120','C9120AXE',
    'Serve an indoor area with an approved external antenna mounted for the required coverage pattern.',
    [8.5,8.05,2],[
      uplink9120,...external9120,consolePort,usb(),bracket,
    ]),
  model('c9120','C9120AXP',
    'Use a professionally installed external antenna where the site requires an approved higher-gain RF design.',
    [8.5,8.05,2],[
      uplink9120,...external9120,consolePort,usb(),bracket,
    ]),
  model('c9124','C9124AXI',
    'Serve outdoor Wi-Fi 6 clients with an integrated omnidirectional antenna and weather-sealed cabling.',
    [10.2,9.2,3.2],[
      ...outdoor9124,
      radio('Wi-Fi 6 · 2.4 and 5 GHz','The internal omnidirectional antenna is suited to a distributed outdoor client area. Check the pattern in the planned wall or pole orientation.'),
    ],'outdoor'),
  model('c9124','C9124AXD',
    'Aim an integrated directional antenna down an outdoor aisle or toward a defined service area.',
    [10.2,9.2,3.2],[
      ...outdoor9124,
      radio('Wi-Fi 6 · integrated directional antenna',
        'Align the antenna toward the intended users. The documented 2.4-GHz and 5-GHz coverage patterns have different beamwidths.'),
    ],'outdoor'),
  model('c9124','C9124AXE',
    'Fit an approved external antenna system to a rugged Wi-Fi 6 access point for a custom outdoor RF design.',
    [10.2,9.2,3.2],[
      ...outdoor9124,
      antenna('Upper antenna ports','4 × N-type bulkhead',
        'Ports 3 and 4 support dual-band antennas. Ports 5 and 6 are for 5 GHz only. Match each antenna to the documented port.',
        {side:'rear',count:4,connector:'N-type'}),
      antenna('Base antenna ports','2 × N-type bulkhead',
        'Ports 1 and 2 support 2.4/5-GHz antennas. Follow the approved cabling arrangement and leave unused connectors sealed.',
        {side:'front',x:.68,count:2,connector:'N-type'}),
    ],'outdoor'),
  model('c9130','C9130AXI',
    'Serve a busy indoor cell with integrated antennas and a 5-GHz radio that supports up to eight spatial streams.',
    [8.9,8.9,1.88],[
      uplink9130,
      radio('Wi-Fi 6 · 2.4 and 5 GHz','Plan the supported 5-GHz mode and client density around the integrated antenna design.'),
      consolePort,usb(),bracket,
    ]),
  model('c9130','C9130AXE',
    'Use an external antenna system for a high-capacity indoor cell.',
    [9.17,9.17,1.58],[
      uplink9130,
      antenna('Smart antenna connector','One 8-port DART interface',
        'Connect a compatible antenna or approved breakout cable. The chassis groups eight RF paths in one physical connector.',
        {side:'left',z:-.28,connector:'DART-8'}),
      consolePort,usb(),bracket,
    ]),
  model('c9136','C9136I',
    'Serve a high-capacity indoor Wi-Fi 6E cell with up to eight 5-GHz spatial streams and two multigigabit uplinks.',
    [9.9,9.9,2.2],[
      hotspot('Two wired uplinks','2 × RJ-45 · up to 5 GbE each and PoE',
        'Use a supported 802.3bt power profile for both 5 GbE uplinks and full radio operation. PoE+ limits the available radio streams and enables one uplink at up to 2.5 GbE.',
        'rj45',{x:-.36,z:.65,count:2}),
      radio('Wi-Fi 6E · 2.4, 5 and 6 GHz',
        'With the full power profile, the integrated radio system supports 4×4 on 2.4 and 6 GHz and 8×8 on 5 GHz.'),
      hotspot('Local console','RJ-45 serial console',
        'Connect a serial console cable for local access beside the two Ethernet uplinks.',
        'console',{x:.48,z:.65}),
      usb({},'A compatible USB accessory can use up to 9 W with the full 802.3bt power profile.'),
      bracket,
    ]),
  wifi6eIndoor('cw9162','CW9162I',
    'Place a compact Wi-Fi 6E AP where 2×2 capacity on each of the three bands suits the deployment.',
    [7.8,7.8,1.7],{
      rate:2.5,voltage:'12 V',
      powerProfile:'Use PoE+ for full tri-band service. On 802.3af the 2.4-GHz radio and USB are off, the link drops to 1 GbE and the remaining client radios are limited to 1×1.',
      radioMode:'The indoor omnidirectional radios serve up to two spatial streams per band. Confirm 6-GHz use is supported by the client and site rules.',
    }),
  model('cw9163','CW9163E',
    'Use external antennas for outdoor Wi-Fi 6E coverage. Check country-specific standard-power operation and location requirements for 6 GHz.',
    [9.64,9.64,2.5],[
      ethernet(2.5,'Use the weather-sealed PoE input for the switch connection. The power profile affects available radio and scanning features.',
        {side:'front',x:.3}),
      hotspot('Local console','Weather-sealed RJ-45 serial console',
        'Use the documented serial connection when servicing the AP and reseal the jack when finished.',
        'console',{side:'front',x:0}),
      antenna('6-GHz antenna ports A and B','2 × N-type',
        'Connect supported 6-GHz antennas to the designated top connectors. Port A supports a self-identifying antenna.',
        {side:'rear',x:-.3,count:2,connector:'N-type'}),
      antenna('2.4/5-GHz antenna ports C and D','2 × N-type',
        'Connect the intended dual-band antenna paths at the base. Port D supports a self-identifying antenna.',
        {side:'front',x:-.67,count:2,connector:'N-type'}),
      antenna('GNSS antenna connector','RP-SMA',
        'Attach the supported external location antenna when the site design needs it for Automated Frequency Coordination.',
        {side:'rear',x:.58,connector:'RP-SMA'}),
      outdoorBracket,
    ],'outdoor'),
  wifi6eIndoor('cw9164','CW9164I',
    'Deploy a midrange Wi-Fi 6E AP with up to four spatial streams on both 5 and 6 GHz.',
    [9.5,9.5,2.2],{
      rate:2.5,voltage:'54 V',
      powerProfile:'Use PoE+ for normal client service. The model’s 802.3af profile is for staging with radios off. Review USB power requirements separately.',
      radioMode:'Use the integrated omnidirectional antenna system. Client radios are 2×2 at 2.4 GHz and 4×4 at both 5 and 6 GHz.',
    }),
  wifi6eIndoor('cw9166','CW9166I',
    'Serve a busy indoor cell with integrated omnidirectional antennas and a 5 GbE uplink.',
    [9.5,9.5,2.2],{
      ...shared9166,
      radioMode:'The integrated omnidirectional array provides up to four spatial streams on each of the three bands. Verify client and site support for 6 GHz.',
    }),
  wifi6eIndoor('cw9166','CW9166D1',
    'Aim the integrated directional antenna along a corridor or toward a defined area from a high mounting point.',
    [9.5,9.5,2.28],{
      ...shared9166,shape:'panel',
      radioMode:'Aim the integrated directional array at the target coverage area. Its 6-GHz and 2.4/5-GHz beamwidths differ, so verify the intended coverage in a survey.',
    }),
];
