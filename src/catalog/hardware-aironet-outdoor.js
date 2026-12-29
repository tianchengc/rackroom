const guide1520 = 'https://www.cisco.com/c/en/us/td/docs/wireless/technology/mesh/7-4/design/guide/mesh74/mesh74_chapter_01.html';
const guide1530 = 'https://www.cisco.com/c/en/us/td/docs/wireless/access_point/1530/installation/guide/1530hig/1530_ch1.pdf';
const guide1540 = 'https://www.cisco.com/c/en/us/td/docs/wireless/access_point/1540/installation/guide/1540hig/ch1.html';
const guide1550 = 'https://www.cisco.com/c/en/us/td/docs/wireless/access_point/1550/quick/guide/ap1550qsg.html';
const guide1560 = 'https://www.cisco.com/c/en/us/td/docs/wireless/access_point/1560/installation/guide/1560hig/1560_ch1.html';
const guide1570 = 'https://www.cisco.com/c/en/us/td/docs/wireless/access_point/1570/installation/guide/1570hig/1570_chprodovrvw.html';

function part(kind, label, medium, note, side, position = 0, details = {}) {
  const sideEdge = side === 'left' || side === 'right';
  return {
    port: [label, medium, note],
    marker: {kind, side, ...(sideEdge ? {z: position} : {x: position}), ...details},
  };
}

function exhibit(name, purpose, source, [widthInches, depthInches, heightInches], parts) {
  return {
    parentId: 'aironet-outdoor',
    product: {id: name.toLowerCase(), name, purpose, source},
    layout: 'outdoorAp',
    interfaces: parts.map(({port}) => port),
    panel: {
      accessPoint: {
        shape: 'outdoor', widthInches, depthInches, heightInches,
        features: parts.map(({marker}) => marker),
      },
    },
  };
}

function copper(label, note, position) {
  return part('rj45', label, '10/100/1000BASE-T · RJ-45', note, 'front', position);
}

function fiber(note, position, medium = '1 GbE · SFP optical transceiver', side = 'front') {
  return part('sfp', 'SFP uplink', medium, note, side, position);
}

function consolePort(side, position) {
  return part('console', 'Local console', 'RJ-45 serial',
    'Access the AP locally for setup and troubleshooting. The Ethernet interface carries the network data.', side, position);
}

function dc(medium, note, side, position) {
  return part('dc', 'DC power input', medium, note, side, position);
}

function ac(medium, position) {
  return part('dc', 'AC power input', medium,
    'Use the compatible outdoor AC cord to power the AP separately from the data link.', 'front', position);
}

function reset(side, position) {
  return part('button', 'Reset button', 'Recessed control under protective cover',
    'Use the documented reset procedure during local maintenance. Replace the seal after service.', side, position);
}

function radio(pattern, note) {
  return part('radio', 'Integrated Wi-Fi antennas', pattern, note, 'top');
}

// The exposed cover faces up in this model. For pole mounting, the front
// and rear edges represent the installed base and head respectively.
function antenna(label, medium, note, side, position, count) {
  return part('antenna', label, medium, note, side, position, {count, connector: 'N-type'});
}

function mount(medium = 'Outdoor wall or pole bracket') {
  return part('mount', 'Mounting and bonding', medium,
    'Use the mounting orientation specified for the antenna coverage and connect the chassis ground at the designated bonding point.', 'bottom');
}

function aironet1532Ports(external) {
  return [
    copper('Copper uplink and PoE input',
      'Connect a switch or compatible injector for wired backhaul and supported PoE. Available radio power depends on the power source.', .60),
    copper('LAN port', 'Connect a supported local wired device for Ethernet access. The LAN port carries data only.', external ? .18 : -.48),
    consolePort('left', -.34),
    part('button', 'Reset button', 'Recessed beside the serial console',
      'Both the reset button and console sit beneath the same sealed service cover.', 'left', -.09),
    dc('24–57 V DC · two-pin input',
      'Use the compatible external DC supply to power the AP separately from its copper uplink.', 'right', .35),
  ];
}

function dualBandPair(series, head) {
  const useAllPorts = series === '1570';
  if (head) {
    return antenna('Wi-Fi antenna ports 3–4', 'Two N-type connectors · upper edge', useAllPorts
      ? 'Connect the upper two of the four external antennas. In split-band mode this pair carries 5 GHz.'
      : 'Connect the two 5 GHz antennas here in split-band mode. In dual-band mode use the antenna pair on the base.',
    'rear', 0, 2);
  }
  return antenna('Wi-Fi antenna ports 1–2', 'Two N-type connectors · base', useAllPorts
    ? 'Connect the lower two of the four external antennas. In split-band mode this pair carries 2.4 GHz.'
    : 'Connect both dual-band antennas here in dual-band mode, or connect the 2.4 GHz pair here in split-band mode.',
  'front', useAllPorts ? .64 : -.48, 2);
}

const aironet1532I = exhibit('AIR-CAP1532I',
  'Provide compact outdoor Wi-Fi or relay traffic to a wired root AP in a mesh. The integrated antennas keep the enclosure clear of external antenna cables.',
  guide1530, [7, 9, 4], [
    ...aironet1532Ports(false),
    radio('Integrated omnidirectional · 2.4 and 5 GHz',
      'The integrated arrays cover both bands. In a mesh the 5 GHz radio can carry traffic back toward a wired root AP.'),
    mount(),
  ]);

const aironet1532E = exhibit('AIR-CAP1532E',
  'Cover an outdoor area using external antennas matched to the site. Choose dual-band antennas or separate antennas for each band.',
  guide1530, [7, 10, 4], [
    ...aironet1532Ports(true),
    dualBandPair('1530'),
    dualBandPair('1530', true),
    mount(),
  ]);

function aironet1542(name, directional) {
  return exhibit(name, directional
    ? 'Aim Wi-Fi toward a defined service area or link two sites in a supported wireless bridge deployment.'
    : 'Add Wi-Fi to a courtyard, branch exterior, or campus path with a compact AP powered over one Ethernet cable.',
  guide1540, [5.9, 7.9, 2.4], [
    copper('Copper uplink and PoE input',
      'Connect an IEEE 802.3af or 802.3at power source. This Ethernet cable supplies both power and a wired path to the network.', .55),
    consolePort('front', -.55),
    reset('front', 0),
    directional
      ? radio('Integrated directional · 2.4 and 5 GHz',
        'Mount the AP vertically and aim the cover toward the desired sector. Cisco documents approximately 90° coverage in that orientation.')
      : radio('Integrated omnidirectional · 2.4 and 5 GHz',
        'A horizontal mount offers coverage around the AP. A vertical mount directs coverage across the area in front of it.'),
    mount(),
  ]);
}

function aironet1562(name, antennaType) {
  const external = antennaType === 'external';
  const directional = antennaType === 'directional';
  const purpose = external
    ? 'Plan outdoor or mesh coverage using external antennas selected for the location. The same enclosure supports copper or optical backhaul.'
    : directional
      ? 'Direct outdoor Wi-Fi toward a service area or use a supported point-to-point mesh link. The directional antennas are built into the enclosure.'
      : 'Serve Wi-Fi or provide a mesh relay in open outdoor spaces. The integrated omnidirectional antennas simplify a pole or wall installation.';
  const signal = external ? [dualBandPair('1560'), dualBandPair('1560', true)] : [
    radio('Integrated ' + antennaType + ' · 2.4 and 5 GHz', directional
      ? 'Point the cover toward the target area. A directional pattern focuses the available signal.'
      : 'The internal dual-band antennas provide coverage around the AP according to the mounting orientation.'),
  ];
  return exhibit(name, purpose, guide1560, [6.8, 9, directional ? 4.3 : 3.9], [
    fiber('Use a supported SFP as the data uplink. When it is active, the copper port can accept power but cannot serve a local Ethernet client.',
      external ? .18 : -.43, '1 GbE · supported optical or electrical SFP'),
    copper('Copper uplink and PoE input',
      'Use copper for wired backhaul and PoE. In mesh mode this jack can also bridge a wired client over the mesh when the SFP uplink is inactive.', external ? .73 : .43),
    consolePort('right', -.35),
    reset('right', .30),
    dc('42–57 V DC · covered input',
      'Supply power locally when the AP uses an SFP uplink or a wireless mesh backhaul.', 'left', .35),
    ...signal,
    mount(),
  ]);
}

function aironet1572(name, cable, external) {
  const signal = external ? [dualBandPair('1570'), dualBandPair('1570', true)] : [
    radio('Four integrated dual-band antennas · 2.4 and 5 GHz',
      'The antenna array sits beneath the sealed cover. Mount the AP in the orientation documented for the coverage area.'),
  ];
  const line = cable
    ? part('dc', 'Cable modem and Power-over-Cable', 'Coaxial stinger · DOCSIS or EuroDOCSIS',
      'The cable plant can carry both the modem backhaul and power. C1 through C4 have different modem plans and share this connector layout.',
      'front', external ? -.77 : -.60)
    : ac('100–277 V AC · sealed three-pin connector', -.74);
  return exhibit(name, cable ? (external
    ? 'Extend a service-provider cable network into outdoor Wi-Fi. External antennas let the installer choose a coverage pattern for the site.'
    : 'Extend a service-provider cable network into outdoor Wi-Fi with integrated antennas and a coaxial path for network data and power.')
    : 'Serve outdoor Wi-Fi over copper, fiber, or a mesh backhaul. The external-antenna AC model can use an approved local power source or Cisco UPoE.',
  guide1570, [7.9, 11.8, external ? 6.3 : 7.9], [
    line,
    fiber('Connect a supported Ethernet SFP for optical backhaul. Power the AP through its supported power input.', external ? -.43 : .55,
      '1 GbE · SFP fiber or SFP Ethernet'),
    copper(cable ? (external ? 'Ethernet and PoE output' : 'Ethernet port') : 'Ethernet and PoE input or output',
      external ? (cable
        ? 'Use wired Ethernet where supported by the deployment. The external-antenna cable model can power a supported 802.3at device when the AP has a suitable local power source.'
        : 'Use Cisco UPoE or an approved injector to power the EAC over Ethernet. When locally powered, the same jack can supply up to 802.3at to a supported wired device.')
        : 'Use the copper interface for supported Ethernet data. The IC receives AP power through its coaxial or DC input.',
      external ? -.05 : -.08),
    reset('front', external ? .29 : .21),
    dc('10–16 V DC · covered power input',
      'Use a compatible local direct-current supply when the AP is not powered from its cable or AC feed.', 'right', -.43),
    consolePort('right', external ? .42 : .24),
    ...(external ? [part('console', 'External module serial', 'Dedicated UART interface',
      'Cisco documents this protected port for an external module. The separate RJ-45 console is used for local management.', 'right', -.03)] : []),
    part('antenna', 'Optional GPS antenna', 'External GPS antenna input',
      'Connect Cisco’s supported GPS antenna when the installation uses the built-in location receiver.', 'bottom', .68,
      {connector: 'GPS', z: -.55}),
    ...signal,
    mount(cable ? 'Cable strand or supported pole bracket' : undefined),
  ]);
}

function aironet1552Antennas(external, splitBand) {
  if (!external) {
    return [radio('Integrated three-element array · 2.4 and 5 GHz',
      'The low-profile omnidirectional array serves outdoor Wi-Fi without external connectors.')];
  }
  const base = antenna('Wi-Fi antenna ports 4–6',
    splitBand ? 'Three N-type connectors · 2.4 GHz' : 'Three N-type connectors · dual-band',
    splitBand ? 'Connect the three 2.4 GHz antennas at the base.' : 'Connect three supported dual-band antennas at the base.',
    'front', -.61, 3);
  if (!splitBand) return [base];
  return [base, antenna('Wi-Fi antenna ports 1–3', 'Three N-type connectors · 5 GHz',
    'Connect the three 5 GHz antennas at the head.', 'rear', 0, 3)];
}

function aironet1552Pole(name, purpose, {external = true, splitBand = false, hazardous = false} = {}) {
  const acRange = hazardous ? '100–240 V AC' : external ? '90–480 V AC' : '110–277 V AC';
  const wired = external ? [
    copper('Copper uplink and injector input',
      'Connect the switch for Gigabit Ethernet. To power the AP over copper, use the specified Cisco 1500 power injector.', .78),
    fiber('Use the SFP as an optical backhaul to a fiber-capable switch. Power enters through a separate connection.', .23),
    copper('Ethernet and 802.3af PoE output',
      'Connect a supported camera or sensor when the AP is locally powered. Cisco disables this output when the AP uses the PoE injector.', .51),
  ] : [
    copper('Copper backhaul', 'Connect the Gigabit Ethernet cable for data and power the AP from local AC or DC.', .50),
  ];
  return exhibit(name, purpose, guide1550, [12.3, 8.6, external ? 6.1 : 5.6], [
    ...wired,
    ac(acRange + ' · sealed power connector', external ? -.12 : -.62),
    dc('12 V DC · covered two-pin connector',
      'Use the external DC input when the installation provides local direct-current power.', 'right', -.31),
    consolePort(external ? 'left' : 'front', external ? -.18 : -.05),
    ...aironet1552Antennas(external, splitBand),
    mount(),
  ]);
}

function aironet1552Cable(name, external) {
  return exhibit(name, external
    ? 'Extend outdoor Wi-Fi along a service provider’s cable plant. Separate 2.4 GHz and 5 GHz antennas let installers fit the coverage to the location.'
    : 'Add outdoor Wi-Fi to a cable strand with a low-profile integrated antenna array. The cable plant supplies the backhaul and can power the AP.',
  guide1550, [12.3, 8.6, external ? 6.1 : 5.6], [
    part('dc', 'Cable modem and Power-over-Cable', 'F-connector adapter · DOCSIS 3.0 or EuroDOCSIS',
      'Use the supported cable stinger or splitter to connect the cable plant. The coax can carry network and power, or local DC can power the AP.',
      'front', .45),
    dc('12 V DC · covered two-pin connector', 'Use the DC input as an alternative to powering the AP over the cable plant.', 'right', -.31),
    consolePort('left', -.20),
    ...aironet1552Antennas(external, external),
    mount('Cable strand bracket'),
  ]);
}

function aironet1520Antennas(variant) {
  const twoRadio = variant === 'standard' || variant === 'cable';
  const publicSafety = variant === 'public';
  const lowerBand = [
    antenna('2.4 GHz antennas at the base', 'N-type · ' + (twoRadio ? 'one client antenna path' : 'two client antenna paths'),
      'Use the base connectors assigned to the 2.4 GHz radio for client Wi-Fi.', 'front', .46, twoRadio ? 1 : 2),
    antenna('2.4 GHz antenna at the head', 'N-type · one receive path',
      'This antenna provides an additional receive path for the 2.4 GHz radio.', 'rear', twoRadio ? -.39 : -.52, 1),
  ];
  return [
    ...lowerBand,
    antenna('5 GHz antenna at the head', 'N-type · 5 GHz',
      'Connect the primary 5 GHz radio for mesh backhaul.', 'rear', .50, 1),
    ...(!twoRadio ? [antenna('Second backhaul antenna at the base',
      publicSafety ? 'N-type · 4.9 GHz' : 'N-type · second 5 GHz band',
      publicSafety
        ? 'This system has a separate 4.9 GHz radio for authorized public-safety deployments.'
        : 'The separate 5 GHz radio carries upstream mesh traffic on a different link from the downstream radio.',
      'front', -.50, 1)] : []),
  ];
}

function aironet1520(name, purpose, variant) {
  const cable = variant === 'cable';
  const wired = cable ? [
    part('dc', 'Cable modem and Power-over-Cable', 'Coaxial stinger · cable backhaul',
      'Use the integrated cable-modem connection to carry network data and supported cable-plant power.', 'front', -.69),
  ] : [
    copper('Copper uplink and injector input',
      'Use this Gigabit Ethernet link for a wired backhaul. Supply inline power using the compatible Cisco injector when needed.', .80),
    copper('Ethernet and 802.3af PoE output',
      'Power a compatible endpoint such as a camera when the AP power source supports PoE output.', .18),
    ac('Outdoor AC power connector', -.24),
  ];
  return exhibit(name, purpose, guide1520, [12, 7.8, 6.4], [
    ...wired,
    fiber('Connect the optical transceiver to the wired network. Provide a supported power source separately.', .30,
      '1 GbE · SFP optical transceiver', 'right'),
    dc('12 V DC · external power input', 'Use a supported local DC supply when supplying power separately from the data link.', 'left', -.25),
    ...aironet1520Antennas(variant),
    mount(cable ? 'Cable strand bracket' : 'Outdoor pole bracket'),
  ]);
}

export const aironetOutdoorModels = [
  aironet1520('AIR-LAP1522AG',
    'Run a legacy two-radio outdoor mesh. The 2.4 GHz radio serves clients and a second radio connects to the mesh backhaul.', 'standard'),
  aironet1520('AIR-LAP1522PC',
    'Extend a legacy cable network into outdoor mesh Wi-Fi with a DOCSIS backhaul and power from the cable plant.', 'cable'),
  aironet1520('AIR-LAP1524SB',
    'Use separate 5 GHz radios for upstream and downstream links in a legacy mesh. A third radio serves 2.4 GHz clients.', 'split'),
  aironet1520('AIR-LAP1524PS',
    'Use a legacy outdoor mesh with separate 2.4 GHz, 5.8 GHz, and 4.9 GHz radios for authorized public-safety deployments.', 'public'),
  aironet1532I,
  aironet1532E,
  aironet1542('AIR-AP1542I', false),
  aironet1542('AIR-AP1542D', true),
  aironet1552Pole('AIR-CAP1552E',
    'Connect an outdoor mesh root over copper or fiber and use three external dual-band antennas for coverage. A separate Ethernet port can power an endpoint.'),
  aironet1552Pole('AIR-CAP1552EU',
    'Build outdoor Wi-Fi with separate antennas for each band. Use copper or fiber for a wired backhaul.', {splitBand: true}),
  aironet1552Pole('AIR-CAP1552H',
    'Extend Wi-Fi into an industrial outdoor location using the hazardous-location enclosure and three external dual-band antennas.', {hazardous: true}),
  aironet1552Pole('AIR-CAP1552I',
    'Use a low-profile outdoor mesh AP with an integrated antenna array and copper Ethernet backhaul.', {external: false}),
  aironet1552Cable('AIR-CAP1552C', false),
  aironet1552Cable('AIR-CAP1552CU', true),
  aironet1562('AIR-AP1562I', 'omnidirectional'),
  aironet1562('AIR-AP1562E', 'external'),
  aironet1562('AIR-AP1562D', 'directional'),
  aironet1572('AIR-AP1572EAC', false, true),
  aironet1572('AIR-AP1572IC', true, false),
  aironet1572('AIR-AP1572EC', true, true),
];
