const parentId = 'support-security-asa-5500-series-next-generation-firewalls';
const compactGuide = 'https://www.cisco.com/c/en/us/td/docs/security/asa/hw/maintenance/5506xguide/b_Install_Guide_5506/b_Install_Guide_5506_chapter_01.html';
const branchGuide = 'https://www.cisco.com/c/en/us/td/docs/security/asa/hw/maintenance/5508xguide/b_install_guide_5508/b_install_guide_5508_chapter_0100.html';
const rackGuide = 'https://www.cisco.com/c/en/us/td/docs/security/asa/hw/maintenance/5500xguide/5500xhw/asa_overview.html';
const chassisGuide = 'https://www.cisco.com/c/en/us/td/docs/security/asa/hw/maintenance/5585guide/5585Xhw/overview.html';

function part(label, medium, detail, connector, bank) {
  return { connection: [label, medium, detail], geometry: { side: 'rear', count: 1, connector, ...bank } };
}

function exhibit(name, purpose, source, [heightInches, widthInches, depthInches], mounting, parts) {
  return {
    parentId,
    product: { id: name.toLowerCase(), name, purpose, source },
    layout: 'firewall',
    interfaces: parts.map(({ connection }) => connection),
    panel: { faceplate: { heightInches, widthInches, depthInches, mounting, banks: parts.map(({ geometry }) => geometry) } },
  };
}

function dataPorts(label, count, detail, geometry) {
  return part(label, `${count} × RJ-45 · Gigabit Ethernet`, detail, 'RJ-45', { role: 'data', count, ...geometry });
}

const zoneNote = 'Trace the connected uplinks and protected networks. The assigned software interfaces and security policy determine how traffic is forwarded.';

function management(name, geometry) {
  return part(name, 'Dedicated Gigabit Ethernet · RJ-45',
    'Connect the dedicated management cable to the approved management network and verify how the deployed software uses this interface.',
    'RJ-45', { role: 'management', ...geometry });
}

function serial(geometry, dual = false) {
  return part('Serial console', 'RJ-45 · RS-232',
    'Use the ASA console cable for local CLI access.' + (dual ? ' Connecting the Mini-USB console makes that connection active.' : ''),
    'RJ-45', { role: 'console', ...geometry });
}

function miniUsb(geometry) {
  return part('USB console', 'USB Mini-B · serial',
    'Use the Mini-USB serial connection for local management. The chassis gives it priority when a USB console cable is connected.',
    'USB Mini-B', { role: 'console', ...geometry });
}

function usb(count, geometry) {
  return part('External USB storage', `${count} × USB Type A`,
    'Connect supported FAT32 storage for approved file operations.' + (count > 1 ? ' The first supported drive connected mounts as disk1.' : ''),
    'USB-A', { role: 'storage', count, ...geometry });
}

function status(side, x, y, count, detail) {
  return part('Status indicators', 'Chassis and link status', detail, 'Status LED',
    { role: 'indicator', side, count, x, y, span: .15 });
}

function reset(x, y) {
  return part('Recessed reset', 'Service reset control',
    'Identify the recessed control before servicing the device. Check the exact model and change scope before resetting an installed firewall.',
    'Reset button', { role: 'button', buttonSize: .025, x, y, span: .045 });
}

function frontPower() {
  return part('Front power control', 'System power button',
    'Check the power and standby state before operating the chassis control.',
    'Power button', { role: 'button', side: 'front', buttonSize: .038, x: -.88, y: 0, span: .07 });
}

function dcPower(rugged) {
  return part('External DC input', rugged ? '5–5.3 VDC · supplied 22 W rugged adapter' : '12 VDC · supplied 60 W adapter',
    rugged ? 'Use the ruggedized adapter supplied for the installation or the approved accessory for the site’s DC source.'
      : 'Use the chassis’s 12 V external supply. Check this feed when the firewall has no power indications.',
    'DC', { role: 'power', x: -.86, y: -.14, span: .13 });
}

function acInlet(label, detail, geometry) {
  return part(label, '100–240 VAC · IEC equipment inlet', detail,
    'IEC C14', { role: 'power', ...geometry });
}

function internals(medium, detail, x = 0, y = 0) {
  return part('Internal flash and storage', medium, detail, 'Internal storage',
    { role: 'indicator', side: 'top', x, y, span: .007, markerScale: .49 });
}

function compact(name, purpose, { rugged = false, wireless = false } = {}) {
  const count = rugged ? 4 : 8;
  const dimensions = rugged ? [2.8, 9.1, 9.1] : [1.94, 7.87, 9.23];
  const builtInWireless = wireless ? [part('Integrated Aironet access point', 'Internal GigabitEthernet 1/9 · dual-band 802.11n',
    'The internal interface connects the firewall to its integrated Aironet access point. Four antennas are mounted inside the top of the housing.',
    'Internal radio', { role: 'indicator', side: 'top', x: .5, y: .30, span: .007, markerScale: .46 })] : [];
  return exhibit(name, purpose, compactGuide, dimensions, rugged ? 'DIN rail or desktop' : 'Desktop or rack accessory', [
    dataPorts(`GigabitEthernet 1/1–1/${count}`, count,
      `${rugged ? 'Read the two columns as 1 over 2 and 3 over 4.' : 'Read ports 1 through 8 from left to right.'} ${zoneNote}`,
      { x: rugged ? -.17 : -.20, y: rugged ? 0 : -.36, span: rugged ? .33 : .51, rows: rugged ? 2 : 1 }),
    dcPower(rugged),
    management('Management 1/1', { x: .45, y: .49, span: .11 }),
    serial({ x: .45, y: -.48, span: .11 }, true),
    miniUsb({ x: .72, y: .48, span: .09 }),
    usb(1, { x: .72, y: -.51, span: .10 }),
    reset(.91, .27),
    status('rear', -.64, .62, 3, 'Read power, system and storage or wireless status from the indicators on the installed unit.'),
    internals('8 GB eUSB flash · internal SSD', 'The embedded flash appears as disk0. The SSD has 50 GB usable for system software. The rugged model uses an industrial-rated SSD.'),
    ...builtInWireless,
  ]);
}

function branch(name, purpose) {
  return exhibit(name, purpose, branchGuide, [1.72, 17.2, 11.288], '1 RU rack', [
    status('front', -.16, .17, 3, 'Check system power and status, then use the rear interfaces to trace the active network and management links.'),
    dataPorts('GigabitEthernet 1/1–1/8', 8, `Read the fixed data ports from left to right. ${zoneNote}`,
      { x: -.17, y: 0, span: .49 }),
    acInlet('Chassis power', 'Connect the rear inlet for the fixed 60 W internal supply. The power rocker is next to the inlet.', { x: -.82, y: -.07, span: .09 }),
    part('Power rocker', 'Chassis On/Off', 'Identify the power rocker beside the rear AC inlet.', 'Power switch',
      { role: 'button', x: -.94, y: 0, span: .04, buttonSize: .045 }),
    management('Management 1/1', { x: .43, y: .55, span: .068 }),
    serial({ x: .43, y: -.49, span: .068 }, true),
    miniUsb({ x: .57, y: .55, span: .06 }),
    usb(1, { x: .57, y: -.49, span: .06 }),
    reset(.65, .60),
    part('Service SSD bay', 'Covered · field-replaceable SSD',
      'Check the SSD status light and preserve the software module installation requirements when servicing this drive.',
      'SSD tray', { role: 'drive', x: .86, y: -.18, span: .19, moduleHeight: .60 }),
  ]);
}

function midrange(name, purpose, { count = 8, ssd = false, dual = false, flash = 8 } = {}) {
  const high = count - 1;
  const expansion = count === 8 ? [part('Rear I/O expansion bay', 'Optional six-port Gigabit Ethernet card',
    'The supported I/O card can add six copper interfaces or six SFP interfaces. Check the fitted card and its interface numbering before patching.',
    'I/O card bay', { role: 'expansion', x: -.72, y: .20, span: .27, moduleHeight: .46 })] : [];
  const power = dual ? [
    acInlet('Primary power supply · slot 0', 'This chassis ships with an AC supply in its primary bay.', { x: .70, y: 0, span: .10 }),
    part('Optional redundant power bay · slot 1', 'Cover over second supply position',
      'An additional supported supply can provide redundancy. Keep the bay covered until a second supply is installed to preserve airflow.',
      'Power supply bay', { role: 'power', x: .90, y: 0, span: .09, moduleHeight: .64 }),
  ] : [acInlet('Fixed AC power supply', 'Use the rear inlet for the fixed AC supply installed in this configuration.', { x: .83, y: -.05, span: .105 })];
  const storage = dual ? 'Two populated SSD bays · RAID 1' : ssd ? 'One populated SSD bay' : 'Covered position for one optional SSD';
  return exhibit(name, purpose, rackGuide, [1.67, 16.7, dual ? 19.1 : 15.6], '1 RU rack', [
    frontPower(),
    status('front', -.53, .14, 5, 'Read chassis power, boot and alarm indicators before inspecting the network ports.'),
    part('Service-module storage', storage, dual
      ? 'HDD1 is above HDD0. A supported two-SSD configuration mirrors the service-module drives.'
      : 'The front carrier position holds the drive used for supported software services.',
    'SSD tray', { role: 'drive', side: 'front', count: dual ? 2 : 1, rows: dual ? 2 : 1, x: .59, y: 0, span: .24, moduleHeight: dual ? .35 : .56 }),
    dataPorts(`Top row · Gi0/${high}, ${count === 8 ? '0/5, 0/3, 0/1' : '0/3, 0/1'}`, count / 2,
      `Odd-numbered interfaces run from ${high} to 1 left to right. ${zoneNote}`,
      { x: .23, y: .52, span: .33 }),
    dataPorts(`Bottom row · Gi0/${high - 1}, ${count === 8 ? '0/4, 0/2, 0/0' : '0/2, 0/0'}`, count / 2,
      `Even-numbered interfaces run from ${high - 1} to 0 left to right. ${zoneNote}`,
      { x: .23, y: -.52, span: .33 }),
    management('Management 0/0', { x: -.25, y: .52, span: .07 }),
    serial({ x: -.23, y: -.54, span: .07 }),
    usb(2, { x: -.54, y: -.63, span: .12 }),
    ...expansion, ...power,
    internals(`${flash} GB internal flash`, 'Check disk0 for the internal system file volume. The service-module SSD uses its separate front carrier.'),
  ]);
}

function dataCenter(name, purpose, { large = false, supplies = 1 } = {}) {
  const copper = large ? 6 : 8;
  const optics = large ? 4 : 2;
  const optical = part(`Core SSP optics 0/${copper}–0/9`, `${optics} × ${large ? 'SFP / SFP+ · 1 or 10 Gb/s' : 'SFP · 1 Gb/s in this bundle'}`,
    large ? 'Fit a supported optical module and match the speed and media to the connected device.'
      : 'Use supported Gigabit optics for this bundle. The hardware cages can run at 10 Gb/s with the applicable higher-tier license.',
    'SFP+', { role: 'data', side: 'front', count: optics, x: -.47, y: -.48, span: .18 });
  const opticsAndPorts = [
    optical,
    dataPorts(`Core SSP copper 0/0–0/${copper - 1}`, copper, `The data ports are numbered from right to left. ${zoneNote}`,
      { side: 'front', x: .04, y: -.50, span: .37, rows: 2 }),
    part('Management 0/0 and 0/1', '2 × RJ-45 · dedicated Gigabit Ethernet',
      'Connect the management interfaces on the installed core processor to the approved management network.',
      'RJ-45', { role: 'management', side: 'front', count: 2, rows: 2, x: .53, y: -.47, span: .075 }),
    serial({ side: 'front', x: .68, y: -.72, span: .07 }),
    usb(2, { side: 'front', x: .76, y: -.16, span: .12 }),
    part('AUX service port', 'RJ-45 · Cisco service', 'Use the separate console jack for local CLI access.',
      'RJ-45', { role: 'disabled', side: 'front', x: .88, y: -.72, span: .07 }),
  ];
  const power = [part('Primary rear AC supply', '100–240 VAC · replaceable supply with integrated fan',
    'Connect the approved power cord to the installed supply. Verify the power and fan indicators before tracing the front processor.',
    'AC power supply', { role: 'power', x: -.48, y: 0, span: .37, moduleHeight: .53 })];
  power.push(supplies === 2
    ? part('Second rear AC supply', '100–240 VAC · redundant supply position', 'Use an independent feed where the power design calls for supply and source redundancy.',
      'AC power supply', { role: 'power', x: .48, y: 0, span: .37, moduleHeight: .53 })
    : part('Rear cooling module', 'Fan occupying the convertible power bay', 'The documented fan module maintains cooling in the single-supply configuration. The chassis supports replacing it with a compatible second power supply.',
      'Fan module', { role: 'expansion', x: .48, y: 0, span: .37, moduleHeight: .53 }));
  return exhibit(name, purpose, chassisGuide, [3.47, 19, 26.5], '2 RU rack', [
    ...opticsAndPorts,
    part('Upper expansion slot 1', 'Covered · optional processor or network I/O',
      'The factory core processor sits below this bay. Select an add-on processor or supported network-module combination using the installed SSP compatibility table.',
      'SSP expansion slot', { role: 'expansion', side: 'front', x: 0, y: .60, span: .93, moduleHeight: .32 }),
    ...power,
  ]);
}

export const installedAsaModels = [
  compact('ASA5506-K9', 'Inspect the desktop ASA 5506-X and trace its eight wired data interfaces and separate management, console, and power connections.'),
  compact('ASA5506W-A-K9', 'Inspect the ASA 5506W-X with a built-in Aironet radio and an internal firewall-to-WLAN link.', { wireless: true }),
  compact('ASA5506H-SP-BUN-K9', 'Inspect the hardened ASA 5506H-X with four wired interfaces, rugged power, and a DIN-rail mounting option.', { rugged: true }),
  branch('ASA5508-K9', 'Trace the rear of a one-rack-unit ASA 5508-X, including the management link and field-replaceable service SSD.'),
  branch('ASA5516-FPWR-K9', 'Inspect the ASA 5516-X FirePOWER bundle and its eight fixed data interfaces, separate management, and service-module storage.'),
  midrange('ASA5512-K9', 'Locate the six built-in copper data ports and separate management jack on the ASA 5512-X.', { count: 6, flash: 4 }),
  midrange('ASA5515-K9', 'Trace the two-row data panel and management connection on the ASA 5515-X.', { count: 6 }),
  midrange('ASA5525-FPWR-K9', 'Identify eight data ports and the optional I/O bay beside the existing copper interfaces on the ASA 5525-X.', { ssd: true }),
  midrange('ASA5545-FPWR-K9', 'Inspect the ASA 5545-X with two service SSDs, a modular network slot, and space for a redundant power supply.', { ssd: true, dual: true }),
  midrange('ASA5555-FPWR-K9', 'Trace ASA 5555-X data, console, and management ports alongside dual storage and modular power options.', { ssd: true, dual: true }),
  dataCenter('ASA5585-S10-K9', 'Identify the ASA 5585-X SSP-10 with eight copper data interfaces and two optical cages in its lower processor slot.'),
  dataCenter('ASA5585-S20-K9', 'Trace the lower processor of an ASA 5585-X SSP-20 and identify the upper bay used for compatible expansion.'),
  dataCenter('ASA5585-S40-K9', 'Identify the SSP-40 front interface layout with six copper and four optical data ports.', { large: true }),
  dataCenter('ASA5585-S60-2A-K9', 'Identify the SSP-60 front interface layout and trace its two rear AC supplies to their feeds.', { large: true, supplies: 2 }),
];
