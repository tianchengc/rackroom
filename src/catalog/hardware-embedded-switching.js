const ess3300Source = 'https://www.cisco.com/c/en/us/products/collateral/switches/embedded-service-3000-series-switches/embedded-services-3300-series-ds.html';
const ess9300Source = 'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-ess9300-embedded-series/datasheet-c78-744825.html';

const main3300 = {widthMm:102.87,depthMm:95.89};
const expansion3300 = {widthMm:90.17,depthMm:95.89};

function hotspot(name,medium,note,kind,placement) {
  return {detail:[name,medium,note],feature:{kind,...placement}};
}

function model(parentId,name,purpose,source,dimensions,hotspots) {
  return {
    parentId,layout:'embedded',
    product:{id:name.toLowerCase(),name,purpose,source},
    interfaces:hotspots.map(({detail}) => detail),
    panel:{embedded:{...dimensions,features:hotspots.map(({feature}) => feature)}},
  };
}

function boardConnector(name,medium,note,x,z,width,depth) {
  return hotspot(name,medium,note,'connector',{side:'bottom',x,z,width,depth});
}

function boardSignal(name,medium,note,x,z) {
  return hotspot(name,medium,note,'signal',{side:'bottom',x,z});
}

function mounting(note) {
  return hotspot('Board mounting','Mounting holes and carrier clearance',note,'mount',{side:'top',x:.83,z:-.80});
}

function coolingPlate(note) {
  return hotspot('Conduction cooling plate','Cisco heat spreader',note,
    'thermal',{side:'top',x:0,z:0,width:.74,depth:.73});
}

const searay240 = 'SAMTEC SEARAY · 240-pin board-to-board';
const power3300 = '+3.3 V and +5 V DC from the host';

function mainBoardParts(stacked,cooled) {
  const parts = [
    boardConnector('Main board J1 · Network interface',searay240,
      'Follow the Ethernet signals to the integrator’s carrier. The carrier determines which copper jacks and optical cages are accessible on the enclosure.',0,-.71,.55,.09),
    boardSignal('Main board copper and combo Ethernet','8 × 1 GbE · 4 ports can use copper or SFP',
      'Use the carrier map to identify the logical port behind each connector. A combo port can use one supported medium at a time.',-.44,-.56),
    boardSignal('Main board high-speed Ethernet','2 × 1/10 GbE · carrier interfaces',
      'Trace each uplink from the switch board through the carrier before selecting media and verifying the operational speed.',.44,-.56),
    boardConnector('Main board J2 · System I/O',searay240,
      'Identify the host-supplied power, console, alarm, and expansion signals on this connector.',0,.71,.55,.09),
    boardSignal('Local recovery through J2','RS-232 and USB console signals',
      'Use the console interface exposed by the enclosure design to verify boot and inspect the switch independently of the data uplink.',-.52,.56),
    boardSignal('Main board power through J2',power3300,
      'Check the host supply and carrier when the board fails to start. The two rails feed the board; Ethernet power for endpoints depends on the carrier implementation.',.52,.56),
  ];
  if (stacked) parts.push(
    boardSignal('Expansion link through main board J2','4 × QSGMII lanes · clock and control',
      'Follow the four groups of Gigabit Ethernet signals through the carrier to expansion board J1. Verify that the main switch sees the expansion interfaces.',0,.52));
  if (cooled) parts.push(coolingPlate('Follow the thermal path from the main board through the supplied plate to the enclosure. Validate the complete installation under its expected load.'));
  parts.push(mounting(cooled
    ? 'Use the supported mounting points and allow space for the installed cooling plate, board connectors, and carrier.'
    : 'Check the mounting pattern and connector clearance. Plan the enclosure’s thermal path for the bare board.'));
  return parts;
}

function expansionBoardParts(cooled) {
  const parts = [
    boardConnector('Expansion board J1 · System I/O',searay240,
      'This connector mates through the carrier to main board J2. It carries the expansion Ethernet lanes and the supporting clock, control, and host power signals.',0,-.71,.55,.09),
    boardSignal('Expansion link through expansion board J1','4 × QSGMII lanes · clock and control',
      'If the main-board ports work while the expansion ports are unavailable, check the link between the two boards and the expansion board’s power and controller status.',-.43,-.56),
    boardSignal('Expansion board power through J1',power3300,
      'Verify the expansion board’s power and control independently of link status on a main-board port.',.43,-.56),
    boardConnector('Expansion board J2 · Network interface',searay240,
      'Follow this connector onto the installed carrier to find the application-facing network ports.',0,.71,.55,.09),
    boardSignal('Expansion board Ethernet','16 × 1 GbE · 4 ports can use copper or SFP',
      'The expansion ports are part of the same switch. Verify their approved labels and operational media against the carrier map.',0,.54),
  ];
  if (cooled) parts.push(coolingPlate('Follow the expansion board’s separate heat path through its supplied cooling plate.'));
  parts.push(mounting('Check the expansion board’s mounting pattern and the mating heights selected for the carrier.'));
  return parts;
}

function ess3300(assembly,plate,license) {
  const stacked = assembly === '24T';
  const cooled = plate === 'CON';
  const name = ['ESS','3300',assembly,plate,license].filter(Boolean).join('-');
  const purpose = stacked
    ? 'Add two high-speed uplinks and 24 Gigabit Ethernet ports to a custom enclosure using the main and 16-port expansion boards.'
    : 'Add two high-speed uplinks and eight Gigabit Ethernet ports to a custom enclosure using the main board.';
  const cooling = cooled ? ' Includes Cisco conduction cooling plates for the installed boards.' : ' The enclosure builder provides the cooling solution.';
  const software = license === 'E' ? ' Ships with Network Essentials.' : ' Ships with Network Advantage.';
  const dimensions = stacked ? {...main3300,expansion:expansion3300} : main3300;
  const parts = mainBoardParts(stacked,cooled);
  if (stacked) {
    for (const {detail,feature} of expansionBoardParts(cooled)) {
      const title = ['Conduction cooling plate','Board mounting'].includes(detail[0]) ? 'Expansion board · ' + detail[0] : detail[0];
      parts.push({detail:[title,...detail.slice(1)],feature:{...feature,board:'expansion'}});
    }
  }
  return model('ess3300',name,purpose+cooling+software,ess3300Source,dimensions,parts);
}

function ess3300Expansion(plate) {
  const cooled = plate === 'CON';
  const cooling = cooled ? ' This component includes Cisco’s conduction cooling plate.' : ' The enclosure builder provides the cooling solution.';
  return model('ess3300','ESS-3300-16T-' + plate,
    'Add sixteen Gigabit Ethernet ports to an ESS 3300 main board through a compatible carrier.' + cooling,
    ess3300Source,expansion3300,expansionBoardParts(cooled));
}

const ess9300Main = model('ess9300','ESS-9300-10X-E',
  'Add up to ten 1/10 GbE links to an integrator-built enclosure. The bare board uses a carrier for network and service connections. It ships with Network Essentials.',
  ess9300Source,{widthMm:110,depthMm:85},[
    boardConnector('J2 · Network and management signals',searay240,
      'Trace the forwarding links, optional copper management interface, and USB host signals from the J2 connector to the carrier.',-.66,0,.10,.68),
    boardSignal('Carrier optical uplinks through J2','10 × 1/10 GbE · SFP or SFP+ on the carrier',
      'Match the logical TenGigabitEthernet interface to its cage and approved transceiver. Use an end-to-end traffic check after the link comes up.',-.50,-.39),
    boardSignal('Optional dedicated management through J2','GigabitEthernet0/0 · 10/100/1000BASE-T',
      'When the carrier exposes this interface, test the management connection separately from production optical ports.',-.50,.37),
    boardConnector('J1 · Host and console signals','SAMTEC SEARAY · 120-pin board-to-board',
      'Follow the system connector to the carrier’s power and console interfaces.',.66,0,.10,.37),
    boardSignal('Carrier console through J1','RS-232 and USB console signals',
      'Use the integrator’s exposed console to check boot, port assignment, and link state.',.50,-.31),
    boardSignal('Board power through J1','+3.3 V and +5 V DC from the host',
      'Verify the host rails when the board does not start. The host design supplies cooling and exposes the network connections.',.50,.30),
    mounting('Use the board dimensions and mounting drawing to check clearance for the populated carrier and integrator-designed thermal solution.'),
  ]);

const ess9300Xmc = model('ess9300xmc','ESS-9300-8X16T-W-A',
  'Switch copper Ethernet and 10 GbE between boards in a 3U OpenVPX enclosure. This XMC+ mezzanine is integrated in the Curtiss-Wright VPX3-623 carrier.',
  ess9300Source,{widthMm:130,depthMm:74},[
    boardConnector('XMC+ carrier connection','VITA 88 · board-to-board connectors',
      'The mezzanine connects to the VPX3-623 carrier. The enclosure interfaces shown in the guide are signal paths through the carrier and chassis backplane.',0,.53,.58,.11),
    boardSignal('Control-plane backplane links','2 × 10GBASE-KR · electrical',
      'Follow these electrical 10 GbE paths through the backplane to a peer board.',-.54,.31),
    boardSignal('Rear optical paths','6 × fixed 10GBASE-SR · through the rear VPX connector',
      'Follow the rear optical path and verify the peer and optical media at the chassis. The fixed optics belong to the integrated connection path.',0,.31),
    boardSignal('Carrier copper interfaces','16 × 1000BASE-T on the board · 10 available in VPX3-623',
      'Verify the carrier’s exposed interface mapping. IOS XE presents the ten available ports as GigabitEthernet2/1 through 2/10.',.54,.31),
    boardSignal('Host power and service console','+3.3 V and +12 V DC · 3.3 V LVCMOS console',
      'Use the supported carrier service connection for local observation. The integrated switch is managed over its exposed network interfaces.',0,.75),
    mounting('Fit this mezzanine in its qualified VPX3-623 carrier. Check the full carrier and chassis map when tracing internal and external ports.'),
  ]);

export const embeddedSwitchingModels = [
  ess3300('','NCP','E'),
  ess3300('','CON','E'),
  ess3300('24T','NCP','E'),
  ess3300('24T','CON','E'),
  ess3300('','NCP','A'),
  ess3300('','CON','A'),
  ess3300('24T','NCP','A'),
  ess3300('24T','CON','A'),
  ess3300Expansion('NCP'),
  ess3300Expansion('CON'),
  ess9300Main,
  ess9300Xmc,
];
