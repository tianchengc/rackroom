const originalGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/vedge/hardware/vEdge-routers-hardware-installation-guide/vEdge-routers-hardware-installation-guide_chapter_01.html';
const wiredGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/vedge/hardware/vEdge-routers-hardware-installation-guide/vEdge-routers-hardware-installation-guide_chapter_010.html';
const cellularGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/vedge/hardware/vEdge-routers-hardware-installation-guide/vEdge-routers-hardware-installation-guide_chapter_0101.html';
const wirelessGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/vedge/hardware/vEdge-routers-hardware-installation-guide/vEdge-routers-hardware-installation-guide_chapter_0110.html';

function part(label, medium, detail, connector, bank) {
  return { connection: [label, medium, detail], geometry: { side: 'front', count: 1, connector, ...bank } };
}

function exhibit(id, name, purpose, source, [heightInches, widthInches, depthInches], mounting, parts) {
  return {
    parentId: 'support-router-vedge',
    product: { id, name, purpose, source },
    layout: 'router',
    interfaces: parts.map(({ connection }) => connection),
    panel: { faceplate: { heightInches, widthInches, depthInches, mounting, banks: parts.map(({ geometry }) => geometry) } },
  };
}

const memory = part('Internal memory and storage', '2 GB DDR3 ECC DRAM · 4 GB internal NAND',
  'The router uses DRAM for running processes and internal flash for persistent files. Check the hardware revision before servicing a 100b or 100m.',
  'Internal components', { role: 'indicator', side: 'top', x: 0, y: -.05, span: .007, markerScale: .48 });

function statusIndicators(radios = []) {
  const medium = ['Power', 'system', 'five Ethernet link LEDs', ...radios].join(' · ');
  return part('Front status indicators', medium,
    'Check power and system status, then use the individual indicators to read the physical link state. Verify overlay connectivity separately.',
    'Status LED', { role: 'indicator', count: 7 + radios.length, x: -.39, y: 0, span: .42 });
}

function consolePort(side, x, y) {
  return part('Local serial console', 'USB Mini-B · 115200 baud',
    'Use the Mini-B console cable for direct access to the vEdge CLI when a management connection is unavailable.',
    'USB Mini-B', { role: 'console', side, x, y, span: .09 });
}

function resetControl(side, x, y) {
  return part('Reset control', 'Recessed button',
    'Identify the reset control during a hardware inspection. Follow the documented procedure for the intended restart or factory reset.',
    'Reset button', { role: 'button', side, x, y, span: .04, buttonSize: .022 });
}

function copperPorts(side, poe) {
  const portZero = poe ? part('PoE source port ge0/0', 'RJ-45 · 10/100/1000 Mb/s · IEEE 802.3af output',
    'This jack can power a compatible downstream device when PoE is enabled. The rear AC inlet powers the router itself.',
    'RJ-45', { role: 'data', side, x: -.48, y: -.45, span: .10 })
    : part('Ethernet port ge0/0', 'RJ-45 · 10/100/1000 Mb/s · data only',
      'Attach the management station on the factory configuration, or use this routed port as assigned by the deployment. The external DC adapter powers the chassis.',
      'RJ-45', { role: 'data', side, x: -.50, y: -.45, span: .12 });
  return [
    portZero,
    part('Copper interfaces ge0/1 to ge0/3', '3 × RJ-45 · 10/100/1000 Mb/s',
      'Attach wired site networks and use the VPN assignment on the installed configuration to confirm each interface’s role.',
      'RJ-45', { role: 'data', side, count: 3, x: poe ? -.05 : -.01, y: -.45, span: poe ? .32 : .38 }),
    part('Default WAN interface ge0/4', 'RJ-45 · 10/100/1000 Mb/s',
      'The factory configuration uses port 4 for the wired WAN in VPN 0. Confirm its assignment and underlay reachability before troubleshooting the overlay.',
      'RJ-45', { role: 'data', side, x: poe ? .40 : .49, y: -.45, span: poe ? .10 : .12 }),
  ];
}

const acInlet = part('Chassis AC inlet', 'IEC C6 AC input · integral power supply',
  'Use a compatible power cord with a C5 equipment connector. Power for a downstream PoE device originates from this supply through ge0/0.',
  'IEC C6', { role: 'power', side: 'rear', x: -.84, y: -.44, span: .15 });

const usbHost = part('USB host', 'USB Type A · USB 3.0',
  'Locate the host connector for supported USB peripherals. Use the separate Mini-B socket for serial access.',
  'USB-A', { role: 'peripheral', side: 'rear', x: .77, y: -.45, span: .10 });

const gps = part('GPS antenna input', 'Rear coaxial GPS connection',
  'Identify the chassis connection labeled GPS when tracing a positioning antenna cable.',
  'Coax GPS', { role: 'navigation', side: 'rear', x: .83, y: .63, span: .095 });

function cellularAntenna(label, x) {
  return part(`Cellular ${label} antenna`, 'Rear SMA · multiband dipole',
    `Attach the matching multiband antenna to the terminal marked ${label}. Both cellular antennas support the embedded modem’s WAN link.`,
    'SMA', { role: 'antenna', side: 'rear', x, y: .64, span: .075 });
}

const sim = part('Carrier SIM compartment', 'Covered underside SIM holder',
  'Find the SIM holder beneath the chassis. With the router powered down, seat the carrier SIM and close the cover before mounting.',
  'SIM holder', { role: 'sim', side: 'bottom', x: -.32, y: -.12, span: .17 });

const internalWifi = part('Integrated Wi-Fi', 'Internal antennas · 2.4 or 5 GHz · 802.11ac',
  'Use the integrated access point for supported local Wi-Fi clients. The detachable rear antennas serve the LTE modem.',
  'Internal Wi-Fi radio', { role: 'indicator', side: 'top', x: .66, y: .37, span: .007, markerScale: .48 });

function acPorts() {
  return [...copperPorts('rear', true), acInlet, consolePort('rear', .59, .57), usbHost, resetControl('rear', .35, .65)];
}

function cellularExhibit(id, name, purpose, source, wifi = false) {
  const radios = wifi ? ['Wi-Fi', 'WWAN signal'] : ['WWAN signal'];
  return exhibit(id, name, purpose, source, [1.8, 9.25, 5.75], 'Desktop or wall mount', [
    ...acPorts(), statusIndicators(radios), cellularAntenna('MAIN', -.84), cellularAntenna('DIV', .84), sim, memory,
    ...(wifi ? [internalWifi] : []),
  ]);
}

export const vedgeCompactModels = [
  exhibit('vedge-100', 'vEdge 100', 'Inspect the original compact vEdge router with its internal AC supply, five wired interfaces, and dedicated GPS input.',
    originalGuide, [1.5, 9, 5.5], 'Desktop, wall mount, or rack tray', [
      ...acPorts(), statusIndicators(), gps, memory,
    ]),
  exhibit('vedge-100b-ac-k9', 'VEDGE-100B-AC-K9', 'Follow a small wired branch through five Ethernet ports and a separate 12 V adapter on the fanless vEdge 100b.',
    wiredGuide, [1.75, 6.75, 5.5], 'Desktop, wall mount, or rack tray', [
      ...copperPorts('front', false),
      part('Chassis DC inlet', '12 VDC socket · external AC-to-DC power adapter',
        'Connect the approved external adapter to the front of the router. The five Ethernet ports carry data only.',
        'DC', { role: 'power', x: -.84, y: -.42, span: .14 }),
      consolePort('front', .68, -.42), resetControl('front', .87, -.40),
      part('Power and status indicators', 'Front power, status, and Ethernet link LEDs',
        'Use the status indicators to distinguish chassis power from link activity before checking overlay sessions.',
        'Status LED', { role: 'indicator', count: 7, x: -.41, y: .58, span: .47 }),
      memory,
    ]),
  cellularExhibit('vedge-100m-gb-k9', 'VEDGE-100M-GB-K9',
    'Inspect a global vEdge 100m with an embedded cellular WAN modem. Trace the five Ethernet ports, carrier SIM and two LTE antenna connections.', cellularGuide),
  cellularExhibit('vedge-100wm-gb-k9', 'VEDGE-100WM-GB-K9',
    'Inspect a global vEdge 100wm with cellular WAN and local Wi-Fi. Follow its internal Wi-Fi and removable LTE antenna connections as separate radio paths.', wirelessGuide, true),
];
