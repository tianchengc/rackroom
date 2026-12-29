const install = 'https://documentation.meraki.com/SASE_and_SD-WAN/Z-Series_Teleworker_Gateways/Install_and_Get_Started/';
const z1DataSheet = 'https://meraki.cisco.com/lib/pdf/meraki_datasheet_z1.pdf#page=3';
const z3Guide = install + 'Z3%2F%2FZ3C_Series_Hardware_Installation_Guide';
const z4Guide = install + 'Z4%2F%2FZ4C_Series_Hardware_Installation_Guide';

function part(label, medium, note, connector, placement) {
  return {
    detail: [label, medium, note],
    bank: { side: 'rear', role: 'data', count: 1, y: 0, markerScale: .56, connector, ...placement },
  };
}

function internet(x, span, label = 'Internet 1') {
  return part(label, 'RJ-45 · 1 GbE WAN',
    'Connect the broadband modem or other upstream Ethernet handoff here. The gateway uses the uplink to reach Dashboard and VPN peers.',
    'RJ-45', { role: 'uplink', x, span });
}

function lan(label, count, x, span) {
  return part(label, count + ' × RJ-45 · 1 GbE',
    'Connect separately powered workstations, printers or a downstream switch. Apply the appropriate LAN and VLAN settings in Dashboard.',
    'RJ-45', { count, x, span });
}

function poweredLan(x, span, budget) {
  const poe = budget === 30 ? '802.3at PoE+' : '802.3af PoE';
  return part('Powered LAN port 5', 'RJ-45 · 1 GbE · ' + poe,
    'Use the rightmost LAN jack for a compatible powered endpoint, such as a desk phone. The port supplies up to ' + budget + ' W.',
    'RJ-45', { x, span });
}

function usb(x, span, modelName) {
  return part('USB port', modelName === 'Z1' ? 'USB 2.0 Type-A' : 'USB Type-A',
    'This port was used with compatible third-party cellular modems. Meraki lists June 30, 2026 as the end of support for those modems.',
    'USB Type-A', { role: 'peripheral', x, span });
}

function reset(x) {
  return part('Reset', 'Recessed rear control', 'Use the model’s documented restore procedure when recovering the gateway. A factory reset clears local settings.',
    'Reset button', { role: 'button', x, span: .028 });
}

function power(x, legacy = false) {
  const rating = legacy ? '12 V DC · 1.5 A' : '54 V DC · 50 W external adapter';
  return part('DC power input', rating,
    legacy ? 'Connect the 12 V adapter specified for the Z1.' : 'Connect the external MA-PWR-50WAC adapter and the regional AC power cord.',
    'DC', { role: 'power', x, span: .068 });
}

function activity(x, cellular = false, legacy = false) {
  const states = legacy ? 'Flashing white indicates an operation in progress. Steady white indicates the gateway is operational.'
    : 'Steady white indicates an operational connection. Steady orange indicates power without a Dashboard connection.';
  return part('Gateway status', 'One front status LED', states +
    (cellular ? ' Steady purple indicates the device is using cellular failover.' : ''),
    'Status LED', { side: 'front', role: 'indicator', x, y: -.55, span: .044 });
}

function sim(x, category, detail) {
  return part('Cellular SIM tray', '4FF nano-SIM · integrated Cat ' + category + ' LTE',
    'Insert an active, supported carrier SIM with power off. Use wired WAN for initial provisioning, then confirm the LTE uplink in Dashboard. ' + detail,
    'SIM', { role: 'sim', x, span: .083 });
}

const wallMount = part('Wall-mount keyholes', 'Underside mounting points',
  'Use the supplied hardware on a suitable wall surface, with access to the cables and power connector.',
  'Mounting keyhole', { side: 'bottom', role: 'mount', count: 2, x: 0, span: .19, spread: .48 });

function model(id, purpose, source, dimensions, parts) {
  return {
    parentId: 'meraki-z-series',
    product: { id, name: 'Meraki ' + id.toUpperCase(), purpose, source },
    layout: 'firewall',
    path: ['Home office client or desk phone', 'Teleworker LAN or Wi-Fi', 'Meraki Z gateway', 'Internet uplink', 'Corporate VPN headend'],
    interfaces: [...parts, wallMount].map(({ detail }) => detail),
    panel: { faceplate: { ...dimensions, mounting: 'Desktop or wall', banks: [...parts, wallMount].map(({ bank }) => bank) } },
  };
}

const z1 = model('z1', 'Recognize the original dual-band 802.11n teleworker gateway with four LAN jacks for separately powered devices.',
  z1DataSheet, { widthInches: 6.46, depthInches: 4.55, heightInches: 1.14, sensorShell: true }, [
    activity(-.78, false, true), usb(-.72, .079, 'Z1'), reset(-.55),
    lan('LAN 1–4', 4, -.065, .38), internet(.48, .095, 'Internet port'),
    part('Power switch', 'Rear on/off control', 'Use the separate switch next to the DC jack to turn the appliance on or off.',
      'Power button', { role: 'button', x: .67, span: .051, buttonSize: .041 }),
    power(.82, true),
  ]);

const compact = { widthInches: 6.83, depthInches: 4.41, heightInches: 1.04 };
const cellular = { ...compact, widthInches: 7.9 };

const z3 = model('z3', 'Extend corporate VPN and Wi-Fi 5 to a home office and power one compatible phone or other 802.3af endpoint.',
  z3Guide, compact, [
    activity(-.74), usb(-.65, .084, 'Z3'), reset(-.49),
    internet(-.29, .092), lan('LAN 2–4', 3, .086, .277), poweredLan(.48, .092, 15), power(.69),
  ]);

const z3c = model('z3c', 'Serve a remote worker with Wi-Fi 5, one powered LAN port and integrated Cat 3 LTE failover.',
  z3Guide, cellular, [
    activity(-.78, true), sim(-.69, 3,
      'The LTE antennas are internal. Z3C-HW-NA and Z3C-HW-WW have the same exterior layout and different bands and carrier support.'),
    reset(-.52), usb(-.37, .065, 'Z3C'),
    internet(-.15, .080), lan('LAN 2–4', 3, .184, .237), poweredLan(.52, .080, 15), power(.71),
  ]);

const z4 = model('z4', 'Connect a home office through a wired WAN, Wi-Fi 6 and a single PoE+ port for a phone or another compatible endpoint.',
  z4Guide, compact, [
    activity(-.75), reset(-.55), internet(-.38, .086),
    lan('LAN 2–4', 3, -.005, .258), poweredLan(.36, .086, 30), power(.56),
  ]);

const z4c = model('z4c', 'Combine Wi-Fi 6 and one PoE+ LAN port with wired Internet and integrated Cat 12 LTE failover.',
  install + 'Z4C_Installation_Guide', cellular, [
    activity(-.78, true),
    part('LTE antennas', '2 external rear antennas · integrated LTE uplink',
      'The two rear antennas serve the Cat 12 LTE modem. The appliance uses separate built-in antennas for its local Wi-Fi network.',
      'LTE antenna', { role: 'antenna', count: 2, x: 0, span: .08, antennaSpread: .76 }),
    sim(-.55, 12, 'Confirm the planned carrier and service are supported.'), reset(-.39),
    internet(-.23, .076), lan('LAN 2–4', 3, .082, .228), poweredLan(.41, .076, 30), power(.59),
  ]);

export const merakiTeleworkerHardwareModels = [z1, z3, z3c, z4, z4c];
