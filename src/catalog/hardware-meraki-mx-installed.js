const install = 'https://documentation.meraki.com/SASE_and_SD-WAN/MX/Install_and_Get_Started/Installation_Guides/';
const legacySheet = 'https://www.cisco.com/c/dam/m/en_au/cisco-start/assets/pdfs/meraki_datasheet_mx.pdf#page=7';
const smallBranchPath = ['Branch client or access switch', 'Local network interface', 'MX policy and VPN edge', 'ISP or private WAN'];
const concentratorPath = ['Remote VPN peer', 'Copper WAN handoff', 'MX headend', 'Campus or data-center LAN'];

function part(label, medium, note, connector, placement) {
  return {
    detail: [label, medium, note],
    bank: { side: 'front', role: 'data', count: 1, connector, ...placement },
  };
}

function exhibit(pid, purpose, dimensions, parts, { concentrator = false, source = `${install}${pid}_Installation_Guide` } = {}) {
  return {
    parentId: concentrator ? 'meraki-mx-concentrators' : 'meraki-mx-installed',
    product: { id: pid.toLowerCase(), name: `Cisco Meraki ${pid}`, purpose, source },
    layout: 'firewall',
    path: concentrator ? concentratorPath : smallBranchPath,
    interfaces: parts.map(({ detail }) => detail),
    panel: { faceplate: { ...dimensions, banks: parts.map(({ bank }) => bank) } },
  };
}

function nic(label, count, x, span, note, { side = 'front', role = 'data', y = 0, rows = 1 } = {}) {
  return part(label, `${count} × RJ-45 · Gigabit Ethernet`, note, 'RJ-45', { side, role, count, x, y, span, rows, rowSpacing: .38 });
}

function usb(side, x, count = 1) {
  return part('USB service port', `${count} × USB Type-A · USB 2.0`,
    'Originally used for cellular failover with a supported modem. Cisco ended support for third-party USB modem uplinks on June 30, 2026. Use Ethernet WAN for a supported external cellular gateway.',
    'USB-A', { role: 'peripheral', side, count, x, span: count === 2 ? .115 : .065 });
}

function dc(watts, x) {
  return part('DC power input', `${watts} W external AC-to-DC adapter`,
    'Use the supported external adapter for the appliance. Identify this power jack separately from powered Ethernet outputs.',
    'DC', { role: 'power', side: 'rear', x, span: .065 });
}

function ac(count, x) {
  return part(count === 1 ? 'AC power input' : 'Dual AC power inputs',
    `${count} × rear IEC inlet · internal AC power`,
    count === 1 ? 'Connect the rear inlet to the rack’s AC power feed.' : 'Identify both internal supplies. Connect each rear inlet to its assigned rack feed for supply redundancy.',
    'IEC C14', { count, role: 'power', side: 'rear', x, span: count === 1 ? .095 : .31 });
}

function restore(side, x) {
  return part('Restore button', 'Recessed local service control',
    'Identify the restore button during local troubleshooting. A full restore clears local configuration.',
    'Restore button', { role: 'button', side, x, span: .038 });
}

function status(x) {
  return part('System status', 'Front status indicator',
    'Use the status light to tell whether the appliance is booting, updating, or connected to Dashboard.',
    'Status LED', { role: 'indicator', x, span: .032 });
}

function management(x) {
  return part('Local status management', 'Dedicated RJ-45 management jack',
    'Attach a laptop to open the Local Status Page for uplink setup or diagnostics. Production traffic uses the Internet or LAN ports.',
    'RJ-45', { role: 'management', x, span: .07 });
}

const antennas = part('Wi-Fi antennas', '2 × RP-SMA · dual-band 802.11ac',
  'Attach the two supported dipoles to the wireless model. These are the built-in Wi-Fi radio connections.',
  'RP-SMA', { side: 'rear', role: 'antenna', count: 2, x: 0, span: .08, antennaSpread: .89 });
const desktop = widthInches => ({ widthInches, depthInches: 5.2, heightInches: 1, mounting: 'Desktop or wall' });
const localViaLan = 'Use a LAN connection for clients or a downstream switch. A directly connected laptop can open the Local Status Page from this LAN.';
const copperUplinks = 'Connect the primary and secondary Ethernet handoffs to the dedicated Internet ports.';

function mx64(wireless) {
  return exhibit(wireless ? 'MX64W' : 'MX64',
    `Identify a compact branch MX with one fixed WAN and a fourth LAN port convertible to WAN 2.${wireless ? ' This model adds dual-band Wi-Fi.' : ''}`,
    desktop(9.5), [
      nic('Internet uplink', 1, .40, .10, 'Connect the primary ISP Ethernet handoff here.', { side: 'rear', role: 'wan' }),
      nic('LAN 4 or WAN 2', 1, .15, .094, 'Leave this port as LAN, or set its role to Internet on the Local Status Page before attaching a second ISP.',
        { side: 'rear', role: 'wan' }),
      nic('LAN ports 1–3', 3, -.26, .29, localViaLan, { side: 'rear' }),
      usb('rear', -.70), restore('rear', .63), dc(30, .80), status(-.72),
      ...(wireless ? [antennas] : []),
    ]);
}

function mx65(wireless) {
  return exhibit(wireless ? 'MX65W' : 'MX65',
    `Connect dual WAN handoffs and ten LAN links. Ports 11 and 12 supply PoE+ to compatible devices.${wireless ? ' This model adds dual-band Wi-Fi.' : ''}`,
    desktop(10), [
      nic('Internet 1 and 2', 2, -.72, .17, copperUplinks, { side: 'rear', role: 'wan' }),
      nic('LAN ports 3–10', 8, -.025, .49, localViaLan, { side: 'rear' }),
      part('PoE+ LAN ports 11–12', '2 × RJ-45 · Gigabit Ethernet · IEEE 802.3at',
        'Connect compatible powered devices here. Each port can supply up to 30 W.',
        'RJ-45', { role: 'data', side: 'rear', count: 2, x: .655, span: .158 }),
      dc(90, .87), usb('right', -.12), restore('right', .20), status(-.72),
      ...(wireless ? [antennas] : []),
    ]);
}

const rack = (heightInches, depthInches) => ({ rackUnits: heightInches / 1.75, heightInches, widthInches: 19, depthInches });

function rackBranch(dualPurpose) {
  const pid = dualPurpose ? 'MX100' : 'MX84';
  const policy = dualPurpose
    ? 'Configure an optional secondary circuit on LAN 2 and use the two SFP cages for gigabit LAN connections.'
    : 'Connect two dedicated copper Internet circuits and choose copper or SFP links for the downstream network.';
  return exhibit(pid, policy, rack(1.75, 10), [
    nic(dualPurpose ? 'Internet uplink' : 'Internet 1 and 2', dualPurpose ? 1 : 2, -.42, dualPurpose ? .065 : .14,
      dualPurpose ? 'Connect the primary ISP Ethernet circuit.' : copperUplinks, { role: 'wan' }),
    ...(dualPurpose ? [nic('LAN 2 or WAN 2', 1, -.22, .065,
      'Change this copper LAN port to Internet on the Local Status Page or in Dashboard before connecting the secondary ISP handoff.', { role: 'wan' })] : []),
    nic(dualPurpose ? 'Remaining copper LAN ports' : 'Copper LAN ports', dualPurpose ? 7 : 8,
      dualPurpose ? .20 : .12, dualPurpose ? .34 : .38, 'Connect a branch access switch or other downstream Ethernet device.'),
    part(dualPurpose ? 'LAN SFP ports 10–11' : 'LAN SFP ports', '2 × SFP · Gigabit Ethernet',
      dualPurpose ? 'Use supported gigabit SFP-SX fiber or SFP-TX copper transceivers for LAN connectivity.'
        : 'Use a compatible gigabit SFP for the downstream optical LAN. Internet connections use the dedicated copper jacks.',
      'SFP', { count: 2, x: .72, span: .14 }),
    management(-.62), usb('front', -.78), status(-.89),
    restore(dualPurpose ? 'front' : 'rear', dualPurpose ? -.70 : -.79), ac(1, .74),
  ]);
}

const moduleOptions = 'Use the optional IM-8-CU-1GB (eight copper), IM-8-SFP-1GB (eight gigabit SFP), or IM-2-SFP-10GB (two 10 GbE SFP+) module. Install modules while the appliance is powered down.';

function headend(highCapacity) {
  const id = highCapacity ? 'MX600' : 'MX400';
  const size = highCapacity ? '2U' : '1U';
  const moduleY = highCapacity ? .24 : 0;
  return exhibit(id, `Inspect this legacy ${size} modular VPN headend. It uses copper WAN handoffs and optional LAN modules for copper, gigabit SFP, or 10 GbE SFP+ connections.`,
    rack(highCapacity ? 3.5 : 1.75, 22), [
      nic('Internet 1 and 2', 2, -.12, .13, 'Connect the WAN Ethernet handoffs. Optional optical modules provide LAN connectivity.', { role: 'wan', y: moduleY }),
      nic('Bypass LAN pair', 2, .065, .13,
        'In a documented passthrough layout, these copper ports pair with the WAN links for fail-to-wire bypass.', { y: moduleY }),
      part('LAN expansion module bays', '2 × front interface module positions', moduleOptions,
        'LAN module bay', { role: 'expansion', count: 2, x: .57, y: moduleY, span: .38, moduleHeight: .56 }),
      management(-.31), usb('front', -.46, 2),
      part('Front status display', 'LCD and status indicators',
        'Use local indicators to identify device state and correlate it with the Local Status Page.',
        'Status display', { role: 'expansion', x: -.73, y: moduleY, span: .19, moduleHeight: .46 }),
      ac(2, .61),
    ], { concentrator: true, source: legacySheet });
}

export const merakiInstalledMxModels = [
  mx64(false), mx64(true), mx65(false), mx65(true),
  rackBranch(false), rackBranch(true), headend(false), headend(true),
];
