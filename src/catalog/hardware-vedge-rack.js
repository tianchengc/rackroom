const guide = 'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/vedge/hardware/vEdge-routers-hardware-installation-guide/vEdge-routers-hardware-installation-guide_chapter_';
const guide1000 = guide+'0100.html';
const guide2000 = guide+'01000.html';
const guide5000 = guide+'01001.html';

function part(label, detail, note, connector, geometry) {
  return {
    entry: [label, detail, note],
    bank: { connector, role: 'data', side: 'front', count: 1, ...geometry },
  };
}

function model(parentId, name, purpose, source, dimensions, parts) {
  return {
    parentId,
    product: { id: name.toLowerCase(), name, purpose, source },
    interfaces: parts.map(({ entry }) => entry),
    panel: { faceplate: { ...dimensions, banks: parts.map(({ bank }) => bank) } },
  };
}

function chassis(name, purpose, source, widthInches, depthInches, heightInches, parts) {
  return model('support-router-vedge', name, purpose, source,
    { rackUnits: 1, widthInches, depthInches, heightInches }, [...parts,
      part('Serial number label', 'Asset label on the right side',
        'Read the chassis serial on the side and compare the model label on the back when identifying a replacement.',
        'Asset label', { role: 'label', side: 'right', x: -.27, y: .04, span: .30 }),
    ]);
}

function management(geometry) {
  return part('Out-of-band management', 'MGMT · RJ-45 · 10/100/1000 Mbps',
    'Connect to the management network independently of the WAN and LAN traffic connections.',
    'RJ-45', { role: 'management', ...geometry });
}

function serial(geometry) {
  return part('Serial console', 'RJ-45 · RS-232 · 115200 baud default',
    'Use a compatible serial console lead for local CLI access, including when management Ethernet is unavailable.',
    'RJ-45', { role: 'console', ...geometry });
}

function usbConsole(geometry) {
  return part('USB console', 'USB Type-B · 115200 baud default',
    'Connect a computer directly for local console access over USB serial.',
    'USB-B', { role: 'console', ...geometry });
}

function usbHosts(generation, geometry) {
  return part('USB host ports', `2 × USB Type-A · USB ${generation}`,
    'These host connectors accept supported peripherals or storage.',
    'USB-A', { role: 'storage', count: 2, ...geometry });
}

function sdSlot(geometry) {
  return part('SD card slot', 'SD/SDHC removable storage · up to 32 GB',
    'Identify the removable storage slot when a maintenance procedure calls for an SD card.',
    'SD card', { role: 'storage', ...geometry });
}

function rearRackParts(supply, fan) {
  return [
    part('Rear fan trays', `4 × hot-swappable fan trays · ${fan}`,
      'Each tray contains two stacked fans. Air enters at the front and exhausts at the rear.',
      'Fan module', { role: 'expansion', side: 'rear', count: 4, x: -.48, y: .08, span: .48, moduleHeight: .68 }),
    part('AC supply units 0 and 1', `2 × hot-swappable AC supplies · ${supply} · IEC C14`,
      'Both supplies share the load. A single healthy supply can power the router. Use independent feeds where the rack design calls for power redundancy.',
      'IEC C14', { role: 'power', side: 'rear', count: 2, x: .55, y: 0, span: .33 }),
    part('Chassis ground', 'Rear protective earth terminal',
      'The grounding terminal bonds the chassis to the rack’s grounding system.',
      'Ground terminal', { role: 'ground', side: 'rear', x: -.96, y: -.61, span: .052, markerScale: .59 }),
  ];
}

const vedge1000 = chassis('VEDGE-1000-AC-K9',
  'Connect a branch to multiple WAN transports through eight fixed Gigabit SFP cages. Two half-width units can share one rack unit in the optional tray.',
  guide1000, 7.5, 10, 1.75, [
    part('Fixed network ports', '8 × 1 GbE SFP · ge0/0–ge0/7',
      'Use supported fiber SFPs or copper SFPs for service and transport connections. The even port numbers are on the lower row and the odd port numbers are above them.',
      'SFP', { count: 8, rows: 2, x: -.52, y: 0, span: .43 }),
    management({ x: .50, y: .50, span: .105, markerScale: .57 }),
    serial({ x: .84, y: -.55, span: .11, markerScale: .57 }),
    usbConsole({ x: .84, y: .51, span: .105, markerScale: .57 }),
    usbHosts('3.0', { rows: 2, x: .17, y: -.08, span: .092, markerScale: .55 }),
    sdSlot({ x: .48, y: -.52, span: .11, markerScale: .55 }),
    part('DC adapter inputs 0 and 1', '2 × 12 V DC jacks · external AC/DC adapters',
      'Use supported external adapters. A second adapter on an independent AC feed can keep the appliance powered if the first feed fails.',
      'DC', { role: 'power', side: 'rear', count: 2, x: -.33, y: .03, span: .31, markerScale: .60 }),
    part('Fixed fan exhaust', '2 × rear exhaust vents · front-to-back airflow',
      'The built-in fans exhaust through these grilles. The chassis has no removable rear fan tray.',
      'Fan module', { role: 'expansion', side: 'rear', count: 2, x: .53, y: .02, span: .41, moduleHeight: .66 }),
    part('Chassis ground', 'Rear protective earth terminal',
      'The grounding terminal bonds the chassis to the rack’s grounding system.',
      'Ground terminal', { role: 'ground', side: 'rear', x: -.86, y: -.27, span: .075, markerScale: .55 }),
  ]);

const vedge2000 = chassis('VEDGE-2000-AC-K9',
  'Aggregate branch or regional WAN circuits with four fixed Gigabit interfaces and two optional PIMs that add Gigabit or 10 Gigabit links.',
  guide2000, 17.25, 18.5, 1.75, [
    part('Fixed network ports', '4 × 1 GbE SFP · ge2/0–ge2/3',
      'Fit supported SFP transceivers to carry overlay transport or local network traffic without an expansion module.',
      'SFP', { count: 4, rows: 2, x: -.02, y: 0, span: .145 }),
    part('PIM slot 0', 'Front pluggable interface module bay',
      'Supports the two-port 10 GbE SFP+ module or the eight-port Gigabit SFP module. The Gigabit module has only its first four ports available in this bay.',
      'PIM bay', { role: 'expansion', x: -.77, y: 0, span: .205, moduleHeight: .72 }),
    part('PIM slot 1', 'Front pluggable interface module bay',
      'Supports both 10 GbE ports on the SFP+ PIM or all eight Gigabit ports on the SFP PIM.',
      'PIM bay', { role: 'expansion', x: -.36, y: 0, span: .19, moduleHeight: .72 }),
    management({ x: .63, y: .53, span: .08, markerScale: .62 }),
    serial({ x: .84, y: -.51, span: .075, markerScale: .62 }),
    usbConsole({ x: .84, y: .53, span: .075, markerScale: .62 }),
    usbHosts('3.0', { rows: 2, x: .38, y: .03, span: .075, markerScale: .61 }),
    sdSlot({ x: .62, y: -.53, span: .065, markerScale: .61 }),
    ...rearRackParts('vEdge-2000-Power-Supply-AC', 'vEdge-2000-Fan'),
    part('Rear power switch', 'Chassis power control', 'Identify the power switch separately from the two AC feed receptacles.',
      'Power switch', { role: 'button', side: 'rear', x: .15, y: 0, span: .06, buttonSize: .045, markerScale: .58 }),
  ]);

const vedge5000 = chassis('VEDGE-5000-AC-K9',
  'Terminate hub and data-center WAN links in a 1 RU router with four interchangeable NIM bays for routed copper or fiber connections.',
  guide5000, 17.2, 22.83, 1.73, [
    part('NIM slots 0–3', '4 × front network interface module bays',
      'Populate these chassis bays with any mix of the eight-port Gigabit copper, eight-port Gigabit SFP, or four-port 10 GbE SFP+ NIMs. Network traffic ports are supplied by the installed NIMs.',
      'NIM bay', { role: 'expansion', count: 4, x: .37, y: 0, span: .61, moduleHeight: .78 }),
    management({ x: -.54, y: .57, span: .06, markerScale: .59 }),
    serial({ x: -.54, y: -.56, span: .06, markerScale: .59 }),
    usbHosts('2.0', { rows: 2, x: -.39, y: 0, span: .057, markerScale: .58 }),
    part('LCD panel and keypad', 'Front status display and navigation keys',
      'Read system state at the rack and browse the display using the local keys.',
      'LCD panel', { role: 'expansion', x: -.81, y: .03, span: .145, moduleHeight: .40, markerScale: .62 }),
    ...rearRackParts('VEDGE-5000-PWR=', 'VEDGE-5000-FAN='),
    part('Rear power and alarm controls', 'Power button above alarm reset',
      'The power button controls chassis shutdown. The alarm button silences an active missing-supply alarm until the next reboot.',
      'Panel buttons', { role: 'button', side: 'rear', count: 2, rows: 2, x: .15, y: 0, span: .06, buttonSize: .041, markerScale: .58 }),
  ]);

function interfaceModule(name, parent, source, connector, count, rows, speed, purpose, connection) {
  // Module enclosure dimensions are schematic. Connector banks follow the Cisco faceplate diagrams.
  return model('vedge-interface-modules', name, purpose, source,
    { widthInches: 3.4, heightInches: 1.18, depthInches: 4.6 }, [
      part('Routed network ports', `${count} × ${connector} · ${speed}`, connection,
        connector, { count, rows, x: -.05, y: 0, span: .79 }),
      part('Chassis connection', `${parent} module bay`,
        `The module mates with the ${parent} when seated in its compatible front bay. Check the host slot before scheduling a module change.`,
        'Backplane connector', { role: 'expansion', side: 'rear', x: 0, y: 0, span: .55, moduleHeight: .40 }),
    ]);
}

export const vedgeRackModels = [vedge1000, vedge2000, vedge5000,
  interfaceModule('PIM-8X1GE-SFP', 'vEdge 2000 PIM', guide2000, 'SFP', 8, 2, '1 GbE',
    'Add eight Gigabit SFP cages to a vEdge 2000. Use slot 1 when all eight links are needed.',
    'Use supported Gigabit fiber or copper SFPs. In slot 0, only ports 0–3 are usable. In slot 1, ports 0–7 are usable.'),
  interfaceModule('PIM-2X10GE-SFP+', 'vEdge 2000 PIM', guide2000, 'SFP+', 2, 1, '10 GbE',
    'Add two 10 GbE optical ports in either vEdge 2000 PIM slot.',
    'Use compatible 10 GbE optics, such as short-reach SR or long-reach LR. Both ports operate at 10 GbE in either slot.'),
  interfaceModule('NIM-8-1GE-RJ45', 'vEdge 5000 NIM', guide5000, 'RJ-45', 8, 2, '10/100/1000 Mbps',
    'Add eight native copper Ethernet ports to a vEdge 5000 NIM slot.',
    'Connect copper Ethernet directly to this module. It provides service-side and transport-side routed network links.'),
  interfaceModule('NIM-8-1GE-SFP', 'vEdge 5000 NIM', guide5000, 'SFP', 8, 2, '1 GbE',
    'Add eight Gigabit SFP cages to a vEdge 5000 NIM slot.',
    'Install supported Gigabit SFP optics for fiber links or supported copper SFPs for RJ-45 handoffs.'),
  interfaceModule('NIM-4-10GE-SFPP', 'vEdge 5000 NIM', guide5000, 'SFP+', 4, 2, '10 GbE',
    'Add four 10 GbE SFP+ cages to a vEdge 5000 NIM slot.',
    'Use supported 10 GbE optical transceivers for high-rate transport and aggregation links.'),
];
