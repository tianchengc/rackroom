const classicGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus9000/hw/aci_hig/guide/b_aci_hardware_install_guide/b_aci_hardware_install_guide_chapter_01.html';
const thirdGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/aci/apic/server/M3-L3-server/APIC-M3-L3-Server/m_overview.html';
const fourthGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/aci/apic/server/m4-l4-server/APIC-M4-L4-Server/m_overview.html';
const fifthGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/aci/apic/server/APIC-G5-server/APIC-G5-Server/m_overview.html';

function part(label, medium, note, connector, geometry) {
  return { detail: [label, medium, note], bank: { side: 'rear', count: 1, connector, ...geometry } };
}

function front(bays, media, storageNote) {
  return [
    part('Front drive bays', bays + ' × 2.5-inch bays · ' + media, storageNote, 'SFF drive',
      { side: 'front', role: 'drive', count: bays, rows: 2, x: -.09, span: .76 }),
    part('Front KVM', 'Local console breakout',
      'Use the Cisco KVM lead for local video, USB peripherals, or serial access during setup or recovery.', 'KVM',
      { side: 'front', role: 'console', x: .88, y: -.52, span: .05 }),
    part('Power button and LED', 'System power state',
      'Check the power LED and cluster health before servicing a controller. Standby power can keep Cisco IMC reachable.', 'Power button',
      { side: 'front', role: 'button', x: .79, y: .59, span: .026, buttonSize: .031 }),
    part('Unit identification', 'Locator button and LED',
      'Match the illuminated unit with its rack position before working on its drives or links.', 'Status LED',
      { side: 'front', role: 'button', x: .88, y: .59, span: .026, buttonSize: .031 }),
    part('Chassis status LEDs', 'System, power, fan, link, and temperature',
      'Read the fault indicators before replacing a field-serviceable component.', 'Status LED',
      { side: 'front', role: 'indicator', count: 5, rows: 5, x: .75, span: .034, rowSpacing: .16, markerScale: .36 }),
  ];
}

const oneLinkPerPair = 'Use one cable from each port pair (1–2 and 3–4) when connecting two leaf switches. Match the speed across the active links.';
const legacyFabric = {
  connector: 'SFP+', count: 2, medium: '2 × 10 GbE SFP+ · Cisco VIC 1225',
  note: 'This exhibit shows the optical VIC 1225. Connect the controller to assigned leaf downlinks. The VIC 1225T option uses two 10GBASE-T copper connections.',
};
const thirdFabric = {
  connector: 'SFP28', count: 4, medium: '4 × 10/25 GbE · Cisco VIC 1455',
  note: 'The physical port order is 1–4 from the left. ' + oneLinkPerPair,
};
const fourthFabric = {
  connector: 'SFP28', count: 2, medium: '2 × 10/25 GbE · Intel E810',
  note: 'This exhibit shows the APIC-P-I8D25GF. Its 25 GbE leaf links use supported direct-attach copper. Cisco also documents a four-port Cisco VIC 1455 that supports 25 GbE copper or fiber, and a 10GBASE-T adapter.',
};
const fifthFabric = {
  connector: 'SFP28', count: 4, medium: '4 × 10/25 GbE to fabric · Cisco VIC 15425',
  note: 'The physical port order is 4–1 from the left. ' + oneLinkPerPair + ' Use supported 10 or 25 GbE media for APIC-to-leaf links. Check Cisco’s APIC G5 CL74 FEC setting.',
};

function rear(fabric, oobSpeed, { modular = false, first = false, spareRiser = false, power = 'AC power supplies' } = {}) {
  const face = first ? -1 : 1;
  return [
    part('Fabric NIC', fabric.medium, fabric.note, fabric.connector,
      { role: 'uplink', count: fabric.count, x: -.65*face, y: .54, span: fabric.count === 4 ? .25 : .145 }),
    part(modular ? 'APIC OS management · mLOM' : 'APIC OS management · LAN1/LAN2', '2 × RJ-45 · ' + oobSpeed,
      modular
        ? 'Connect to the out-of-band network used to reach the APIC operating system and its management interface. APIC builds the bond from the installed mLOM ports.'
        : 'Connect LAN1 and LAN2 to the designated out-of-band network for the APIC operating system. Use the dedicated Cisco IMC jack for hardware administration.',
      'RJ-45', { role: 'management', count: 2, x: -.70*face, y: -.57, span: .14 }),
    part('Dedicated Cisco IMC', '1 × RJ-45 · 1 GbE',
      'Connect the chassis management port to the designated hardware administration network for inventory, power controls, remote console, and virtual media.', 'RJ-45',
      { role: 'management', x: -.26*face, y: -.57, span: .055 }),
    part('Rear serial console', 'RJ-45 · RS-232',
      'Attach a serial console to observe the system or configure initial management. This socket carries serial signals.', 'RJ-45',
      { role: 'console', x: -.10*face, y: -.57, span: .05 }),
    part('VGA console', 'DB-15 · local display',
      'Connect a local monitor when using the rear console connections.', 'VGA',
      { role: 'console', x: .075*face, y: -.57, span: .06 }),
    part('USB service ports', '2 × USB Type A',
      'Attach local keyboard and mouse or approved service media.', 'USB Type A',
      { role: 'console', count: 2, x: -.45*face, y: -.57, span: .09 }),
    part('Rear locator', 'Unit identification LED',
      'Confirm the chassis position and PID before moving cables or servicing power.', 'Status LED',
      { role: 'indicator', x: .24*face, y: -.57, span: .035 }),
    ...(spareRiser ? [part('Second PCIe riser', 'Expansion or service position',
      'Inspect the installed riser and chassis inventory before identifying a fabric connection. The illustrated VIC occupies the other position.', 'PCIe bay',
      { role: 'expansion', x: -.06*face, y: .54, span: .215, moduleHeight: .22 })] : []),
    part('Power supply modules', '2 × hot-swappable ' + power,
      'This schematic shows a matched pair. Trace the two inputs to their assigned feeds and verify the other supply and system load before service.', 'Power supply',
      { role: 'power', count: 2, x: .69*face, span: .265, moduleHeight: .76 }),
  ];
}

const generations = {
  1: { source: classicGuide, chassis: 'UCS C220 M3', depth: 28.5, bays: 8, rear: rear(legacyFabric, '1 GbE', { first: true, spareRiser: true }) },
  2: { source: classicGuide, chassis: 'UCS C220 M4', depth: 29.8, bays: 8, rear: rear(legacyFabric, '1 GbE', { spareRiser: true }) },
  3: { source: thirdGuide, chassis: 'UCS C220 M5', depth: 29.5, bays: 10, rear: rear(thirdFabric, '1/10 GbE', { spareRiser: true }) },
  4: { source: fourthGuide, chassis: 'UCS C225 M6', depth: 29.5, bays: 10, rear: rear(fourthFabric, '1/10 GbE', { modular: true }) },
  5: { source: fifthGuide, chassis: 'UCS C225 M8', depth: 29.5, bays: 10, rear: rear(fifthFabric, '1/10 GbE', { modular: true, power: '1200 W AC supplies' }) },
};

function controller(suffix, generation, character, media, storageNote) {
  const name = 'APIC-SERVER-' + suffix;
  const hardware = generations[generation];
  const parts = [...front(hardware.bays, media, storageNote), ...hardware.rear];
  return {
    parentId: 'apic',
    product: {
      id: name.toLowerCase(),
      name,
      purpose: character + ' This appliance uses the ' + hardware.chassis +
        ' platform. Follow its leaf-facing fabric links, APIC administration, and dedicated Cisco IMC access.',
      source: hardware.source,
    },
    layout: 'server',
    path: ['Fabric operator', 'APIC administration network', name, 'ACI leaf switches', 'Fabric policy'],
    interfaces: parts.map(part => part.detail),
    panel: {
      faceplate: { rackUnits: 1, widthInches: generation === 1 ? 16.92 : 16.9, heightInches: 1.7, depthInches: hardware.depth,
        banks: parts.map(part => part.bank) },
    },
  };
}

const legacyDriveNote = 'Use the drive and RAID inventory to identify the installed controller disks. Compare the SAS or SATA media with the documented replacement for this chassis.';

export const installedApicModels = [
  controller('M1', 1, 'Identify the original medium APIC in a legacy fabric.', 'SAS/SATA', legacyDriveNote),
  controller('L1', 1, 'Inspect the original large APIC with its higher-capacity CPU, memory, and disk configuration.', 'SAS/SATA', legacyDriveNote),
  controller('M2', 2, 'Identify the second-generation medium APIC before a cluster refresh.', 'SAS/SATA', legacyDriveNote),
  controller('L2', 2, 'Inspect the second-generation large APIC and its separate rear management and fabric links.', 'SAS/SATA', legacyDriveNote),
  controller('M3', 3, 'Recognize the third-generation medium APIC by its ten-bay front and four-cage VIC.',
    'SAS/SATA with optional NVMe in bays 1–2', 'The documented medium build uses two 1 TB SAS hard drives and one 800 GB SAS SSD. The front bays also support compatible SAS/SATA media. Positions 1 and 2 can take NVMe with the corresponding hardware.'),
  controller('L3', 3, 'Inspect the third-generation large APIC and its higher-capacity SAS storage.',
    'SAS/SATA with optional NVMe in bays 1–2', 'The documented large build uses two 2.4 TB SAS hard drives and one 800 GB SAS SSD. Positions 1 and 2 can take NVMe with the corresponding hardware.'),
  controller('M4', 4, 'Use the fourth-generation medium APIC to trace the controller’s cabling before replacement.',
    'SATA SSD', 'Cisco lists a 480 GB and a 960 GB SATA SSD for the medium build, plus a separate 240 GB M.2 boot disk inside the chassis. Check the actual storage inventory before a drive replacement.'),
  controller('L4', 4, 'Compare the fourth-generation large APIC with the M4 and identify the NVMe storage.',
    'SATA and U.2 NVMe SSD', 'Cisco lists a 480 GB SATA SSD, a 1.6 TB U.2 NVMe SSD, and a separate 240 GB internal M.2 boot disk. Verify which front bays have NVMe cabling.'),
  controller('G5', 5, 'Inspect the fifth-generation unified APIC, introduced in release 6.1(4).',
    'U.3 NVMe SSD', 'The ten-bay NVMe backplane ships with two 1.6 TB U.3 SSDs in the standard appliance. The APIC uses a separate internal 480 GB M.2 boot SSD.'),
];
