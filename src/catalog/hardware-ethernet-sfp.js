const gigabitData = 'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/gigabit-ethernet-gbic-sfp-modules/datasheet-c78-366584.html';
const tenGigabitData = 'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/data_sheet_c78-455693.html';
const twentyFiveGigabitData = 'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/datasheet-c78-736950.html';

const gigabit = {source:gigabitData,host:'SFP · 1 GbE host interface'};
const gigabitIn10G = {source:gigabitData,host:'SFP · 10G-capable host supporting 1 GbE'};
const tenGigabit = {source:tenGigabitData,host:'SFP+ · 10 GbE host interface'};
const twentyFiveGigabit = {source:twentyFiveGigabitData,host:'SFP28 · 25 GbE host interface'};
const dualRate = {source:twentyFiveGigabitData,host:'SFP28 · 10 or 25 GbE on a supported host'};

const connectorNames = {'lc-duplex':'Duplex LC','lc-simplex':'Single LC',rj45:'RJ-45 Ethernet'};
const hostCheck = 'Verify the exact switch or router port and software release in Cisco’s optics compatibility matrix.';

function sfp(pid,{source,host},connector,medium,purpose,note,hostNote='') {
  return {
    parentId:'sfp',
    product:{id:pid.toLowerCase().replaceAll('/','-'),name:'Cisco '+pid,source,purpose},
    interfaces:[
      [connectorNames[connector],medium,note],
      ['Host-side electrical edge',host,[hostNote,hostCheck].filter(Boolean).join(' ')],
    ],
    panel:{opticalModule:{ports:1,form:'sfp',connector}},
  };
}

function bidiPair(downstream,upstream,family,application,reach,downWave,upWave,hostNote='') {
  return [
    sfp(downstream,family,'lc-simplex',application+' · Single-mode fiber · '+reach,
      'Connect the downstream end of a single-fiber bidirectional link.',
      'Transmits at '+downWave+' nm and receives at '+upWave+' nm. Pair with '+upstream+' on one strand and verify both receive levels against the link budget.',hostNote),
    sfp(upstream,family,'lc-simplex',application+' · Single-mode fiber · '+reach,
      'Connect the upstream end of a single-fiber bidirectional link.',
      'Transmits at '+upWave+' nm and receives at '+downWave+' nm. Pair with '+downstream+' on one strand and verify both receive levels against the link budget.',hostNote),
  ];
}

export const ethernetSfpModels = [
  sfp('GLC-TE',gigabit,'rj45','1000BASE-T · Twisted pair · Up to 100 m',
    'Use a supported switch’s SFP cage to connect to a copper Ethernet interface.',
    'Use the approved copper channel and check the negotiated speed and duplex. The module supports 10/100/1000 auto-negotiation.'),
  sfp('GLC-SX-MMD',gigabit,'lc-duplex','1000BASE-SX · 850 nm multimode fiber',
    'Connect switch uplinks over installed multimode fiber at 1 GbE.',
    'Match a 1000BASE-SX peer and the fiber grade. Cisco specifies up to 275 m on OM1, 550 m on OM2, and 1 km on OM3 or OM4.'),
  sfp('GLC-LH-SMD',gigabit,'lc-duplex','1000BASE-LX/LH · 1310 nm single-mode or multimode fiber',
    'Connect 1 GbE across a building or campus with a long-wavelength interface.',
    'Use up to 10 km over standard single-mode fiber or up to 550 m on multimode. Follow the mode-conditioning patch cord rules for the installed multimode fiber.'),
  sfp('GLC-EX-SMD',gigabit,'lc-duplex','1000BASE-EX · 1310 nm single-mode fiber · Up to 40 km',
    'Connect a longer 1 GbE single-mode span with a compatible EX peer.',
    'Confirm optical power at both receivers. Cisco specifies a 5 dB receive-side attenuator at each end for back-to-back use.'),
  sfp('GLC-ZX-SMD',gigabit,'lc-duplex','1000BASE-ZX · 1550 nm single-mode fiber · About 70 km',
    'Connect a long single-mode circuit with a 21 dB optical budget.',
    'Actual reach depends on the measured channel loss and receiver limits. Use the Cisco attenuation requirements when the span loss is below 8 dB.'),
  sfp('SFP-1G-SX',gigabitIn10G,'lc-duplex','1000BASE-SX · 850 nm multimode fiber',
    'Connect a 1 GbE SX peer through a compatible faster Ethernet cage.',
    'Match a 1000BASE-SX peer and verify the multimode fiber grade and loss budget.','This module requires a supported 10G-capable host port for 1 GbE operation.'),
  sfp('SFP-1G-LH',gigabitIn10G,'lc-duplex','1000BASE-LX/LH · 1310 nm single-mode or multimode fiber',
    'Extend a supported 10G-capable platform to an existing 1 GbE LX/LH link.',
    'Match a 1000BASE-LX/LH peer and use the required patch cords for the existing fiber.',
    'This module requires a supported 10G-capable host port for 1 GbE operation.'),
  sfp('SFP-1G-T-X',gigabitIn10G,'rj45','10/100/1000BASE-T · Twisted pair · Up to 100 m',
    'Provide a 1 GbE copper link from a compatible high-speed optical cage.',
    'Use Cat 5e or better for 100 Mb/s or 1 Gb/s. Verify the reported data rate on both ends.',
    'This module requires a supported 10G-capable host port for 1 GbE operation.'),
  ...bidiPair('GLC-BX-D','GLC-BX-U',gigabit,'1000BASE-BX10','Up to 10 km','1490','1310'),
  ...bidiPair('GLC-BX-D-I','GLC-BX-U-I',gigabit,'1000BASE-BX10 · Industrial temperature range','Up to 10 km','1490','1310'),
  sfp('GLC-BX40-D-I',gigabit,'lc-simplex','1000BASE-BX40 · Single-mode fiber · Up to 40 km',
    'Connect the downstream end of an industrial 40 km bidirectional link.',
    'Transmits at 1550 nm and receives near 1310 nm. Pair with GLC-BX40-U-I and verify both receive levels.'),
  sfp('GLC-BX40-DA-I',gigabit,'lc-simplex','1000BASE-BX40 · Single-mode fiber · Up to 40 km',
    'Use the alternative downstream wavelength on a 40 km bidirectional link.',
    'This downstream variant transmits at 1490 nm and receives near 1310 nm. Its GLC-BX40-U-I peer receives over Cisco’s specified 1480–1600 nm range.'),
  sfp('GLC-BX40-U-I',gigabit,'lc-simplex','1000BASE-BX40 · Single-mode fiber · Up to 40 km',
    'Connect the upstream end of an industrial 40 km bidirectional link.',
    'Transmits at 1310 nm and receives over 1480–1600 nm. It can pair with the documented 1550 nm GLC-BX40-D-I or 1490 nm GLC-BX40-DA-I.'),
  ...bidiPair('GLC-BX80-D-I','GLC-BX80-U-I',gigabit,'1000BASE-BX80 · Industrial temperature range','Up to 80 km','1570','1490'),

  sfp('SFP-10G-SR',tenGigabit,'lc-duplex','10GBASE-SR · 850 nm multimode fiber',
    'Provide short-reach 10 GbE links over multimode fiber.',
    'Match the SR peer and verify the fiber grade. Cisco specifies up to 300 m over OM3 and 400 m over OM4.'),
  sfp('SFP-10G-SR-S',tenGigabit,'lc-duplex','10GBASE-SR S-Class · 850 nm multimode fiber',
    'Provide Ethernet SR reach over multimode fiber with a Cisco S-Class module.',
    'Match the SR peer and verify the fiber grade. Cisco specifies up to 300 m over OM3 and 400 m over OM4.',
    'Use the S-Class hardware support tables for Ethernet workloads and protocol requirements.'),
  sfp('SFP-10G-LRM',tenGigabit,'lc-duplex','10GBASE-LRM · Multimode or single-mode fiber',
    'Extend 10 GbE over existing legacy multimode infrastructure where the host supports LRM.',
    'Cisco specifies up to 220 m on FDDI-grade multimode and up to 300 m on G.652 single-mode. Use a mode-conditioning patch cord on the FDDI-grade, OM1, or OM2 transmitter side.'),
  sfp('SFP-10G-LR',tenGigabit,'lc-duplex','10GBASE-LR · 1310 nm single-mode fiber · Up to 10 km',
    'Connect a campus or WAN handoff on a single-mode pair.',
    'Match a 10GBASE-LR peer. Measure channel loss and confirm both receive levels and error counters.'),
  sfp('SFP-10G-LR-S',tenGigabit,'lc-duplex','10GBASE-LR S-Class · 1310 nm single-mode fiber · Up to 10 km',
    'Use a Cisco S-Class optic for LR Ethernet handoffs.',
    'Match the LR peer and the duplex single-mode fiber path.',
    'Use the S-Class hardware support tables for Ethernet workloads and protocol requirements.'),
  sfp('SFP-10G-ER',tenGigabit,'lc-duplex','10GBASE-ER · 1550 nm single-mode fiber · Up to 40 km',
    'Use long-wave 10 GbE optics on a designed extended-reach span.',
    'Check receive power and the channel loss at both ends. Apply Cisco’s attenuation requirements on spans under 20 km and its engineered-link rules above 30 km.'),
  sfp('SFP-10G-ZR',tenGigabit,'lc-duplex','Cisco 10GBASE-ZR · 1550 nm single-mode fiber · About 80 km',
    'Use Cisco’s extended-reach ZR optical specification for a designed 10 GbE span.',
    'Verify the peer’s ZR interoperability, dispersion, and allowed receive power. Follow the data sheet’s distance-specific attenuation rules.'),
  sfp('SFP-10G-T-X',tenGigabit,'rj45','10GBASE-T · Twisted pair · Up to 30 m at 10 Gb/s',
    'Connect a 10GBASE-T endpoint to a qualified SFP+ host port.',
    'Use at least Cat 6A for the documented 30 m 10 Gb/s channel. Cisco also specifies 100 Mb/s or 1 Gb/s to 100 m on Cat 5e or better.',
    'Check port power and platform limits for the 2.5 W 10G operating mode.'),
  ...bidiPair('SFP-10G-BXD-I','SFP-10G-BXU-I',tenGigabit,'10 GbE BiDi · Industrial temperature range','Up to 10 km','1330','1270'),
  ...bidiPair('SFP-10G-BX40D-I','SFP-10G-BX40U-I',tenGigabit,'10 GbE BiDi · Industrial temperature range','Up to 40 km','1330','1270',
    'Check the distance-specific receive attenuation requirements in Cisco’s data sheet.'),

  sfp('SFP-25G-SR-S',twentyFiveGigabit,'lc-duplex','25GBASE-SR · 850 nm multimode fiber · 70 m OM3 or 100 m OM4',
    'Connect a 25 GbE switch port or host over a multimode pair.',
    'Match a supported SR peer and confirm the fiber grade and lane error counters.',
    'Use matching RS-FEC on both interfaces at 25 Gb/s.'),
  sfp('SFP-25G-SL',twentyFiveGigabit,'lc-duplex','25GBASE-SL · 850 nm multimode fiber · 20 m OM3 or 30 m OM4',
    'Connect 25 GbE endpoints over a short multimode channel within a rack row.',
    'Keep the link inside the short-link reach and confirm the supported peer optic.',
    'This module requires RS-FEC on the host ports.'),
  sfp('SFP-10/25G-CSR-S',dualRate,'lc-duplex','10/25GBASE-CSR · 850 nm multimode fiber',
    'Provide dual-rate connectivity over an existing multimode channel with extended reach.',
    'Cisco specifies up to 300 m on OM3 and 400 m on OM4 subject to its channel requirements. Check the peer interoperability matrix before mixing it with 10GBASE-SR.',
    'Use RS-FEC for the published full-reach 25 Gb/s case. At 10 Gb/s this module operates without FEC.'),
  sfp('SFP-10/25G-LR-S',dualRate,'lc-duplex','10/25GBASE-LR · 1310 nm single-mode fiber · Up to 10 km',
    'Provide a 10 or 25 GbE handoff over a standard single-mode pair.',
    'Match the peer’s operating speed and verify receive power and traffic on the assigned route.',
    'This module requires RS-FEC on the host ports at 25 Gb/s.'),
  sfp('SFP-10/25G-LR-I',dualRate,'lc-duplex','10/25GBASE-LR · 1310 nm single-mode fiber · Industrial temperature range',
    'Provide a dual-rate LR handoff for an industrial environment.',
    'Confirm the peer settings and the documented 10 km single-mode link conditions.',
    'Use RS-FEC for full reach at 25 Gb/s. Cisco documents shorter engineered cases for other FEC settings.'),
  sfp('SFP-25G-ER-I',twentyFiveGigabit,'lc-duplex','25GBASE-ER · Single-mode fiber · Up to 40 km',
    'Extend a 25 GbE Ethernet handoff over a designed optical span.',
    'Verify the optical loss and receiver power with a compatible ER peer. Cisco treats spans over 30 km as engineered links.',
    'Use RS-FEC for full reach at 25 Gb/s.'),
  sfp('SFP-25G-ZR-I',twentyFiveGigabit,'lc-duplex','25GBASE-ZR · Single-mode fiber · Up to 80 km',
    'Provide 25 GbE over a long engineered single-mode link.',
    'Use the published receiver input range and verify end-to-end optical performance before commissioning the service.',
    'This module requires RS-FEC on the host at 25 Gb/s. Verify the cage supports the module’s power consumption.'),
  ...bidiPair('SFP-10/25G-BXD-I','SFP-10/25G-BXU-I',dualRate,'10 or 25 GbE BiDi · Industrial temperature range','Up to 10 km','1330','1270',
    'Use RS-FEC for full reach at 25 Gb/s and verify an identical operating speed at both ends.'),
  ...bidiPair('SFP-25G-BX40D-I','SFP-25G-BX40U-I',twentyFiveGigabit,'25GBASE-BR40 · Industrial temperature range','Up to 40 km','1314','1289',
    'This module requires RS-FEC at 25 Gb/s. Verify the documented engineered-link limits.'),
];
