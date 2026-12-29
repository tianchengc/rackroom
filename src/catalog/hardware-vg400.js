const vg400Guide = 'https://www.cisco.com/c/en/us/td/docs/routers/access/vg400/hardware/installation/guide/b_vg400_hig/b_vg400_hig_chapter_00.html';
const vg410Guide = 'https://www.cisco.com/c/en/us/td/docs/routers/access/vg410/hardware-installation/b-vg410-hardware-intallation-guide/m-overview-cisco-vg410.html';
const vg420Guide = 'https://www.cisco.com/c/en/us/td/docs/routers/access/vg420/hardware-installation/vg420-hardware-installation-guide/overview-cisco-vg420.html';

function part(name, medium, note, placement) {
  return { interface: [name, medium, note], bank: { side: 'front', count: 1, y: 0, ...placement } };
}

function model(parentId, name, fxs, fxo, source, size, parts) {
  return {
    parentId,
    product: {
      id: name.toLowerCase().replaceAll('/', '-'),
      name,
      source,
      purpose: `Connect ${fxs} analog stations to an IP calling platform.` +
        (fxo ? ` Use the ${fxo} FXO circuits for supported analog trunk connections.` : ''),
    },
    interfaces: parts.map(entry => entry.interface),
    panel: { faceplate: { ...size, banks: parts.map(entry => entry.bank) } },
  };
}

function ethernet(side, x, y) {
  return part('IP network ports', '2 × RJ-45 · Gigabit Ethernet',
    'Connect to the voice network and verify gateway signaling and media reachability from the selected interface.',
    { side, x, y, count: 2, span: .12, connector: 'RJ-45', role: 'data' });
}

function serial(side, x, y) {
  return part('Serial console', 'RJ-45 · Local CLI',
    'Use a serial console cable for local setup or recovery.',
    { side, x, y, span: .07, connector: 'RJ-45', role: 'console' });
}

function usbConsole(x, y) {
  return part('USB console', 'USB · Local CLI',
    'Use the USB console for local access with a compatible cable.',
    { x, y, span: .052, connector: 'USB console', role: 'console' });
}

function rj11(kind, range, note, placement) {
  const { count } = placement;
  return part(`${kind} ports ${range}`, `${count} × RJ-11 · ${kind === 'FXS' ? 'Analog station' : 'Analog line'}`, note,
    { ...placement, connector: 'RJ-11', role: 'data' });
}

const handset = 'Connect an analog handset, fax, or supported station. Verify the physical port against the configured line number.';
const carrier = 'Connect a compatible analog carrier line or PBX station circuit. Check the designated FXS-to-FXO bypass pairing before using power-fail bypass.';

function vg400(fxs, fxo = 0) {
  const name = `VG400-${fxs}FXS` + (fxo ? `/${fxo}FXO` : '');
  const fxsPlacement = { side: 'rear', x: fxo ? .10 : .37, count: fxs, span: fxs * .060 };
  const parts = [rj11('FXS', `0–${fxs - 1}`, handset, fxsPlacement)];
  if (fxo) {
    parts.push(rj11('FXO', `${fxs}–${fxs + fxo - 1}`, carrier,
      { side: 'rear', x: .64, count: fxo, span: fxo * .060 }));
  }
  parts.push(
    ethernet('rear', -.34, 0),
    serial('rear', -.51, 0),
    part('USB host', 'USB 2.0 Type A', 'Use compatible local media for supported maintenance tasks.',
      { side: 'rear', x: -.64, span: .052, connector: 'USB Type A', role: 'storage' }),
    part('External DC power', 'DC input · External AC adapter', 'Connect the model’s supported external adapter at the rear.',
      { side: 'rear', x: -.82, span: .055, connector: 'DC', role: 'power' }),
    part('System and voice status', 'Front-panel LEDs', 'Inspect status and analog activity before tracing the rear cabling.',
      { x: -.55, count: 5, span: .24, connector: 'Status LED', role: 'indicator' }),
  );
  return model('vg400', name, fxs, fxo, vg400Guide,
    { rackUnits: 1, widthInches: 12.7, heightInches: 1.72, depthInches: 10 }, parts);
}

function rj21(first, last, x, y, fxoRange) {
  const stationRange = `${first}–${last}`;
  const label = fxoRange ? `FXS ${stationRange} / FXO ${fxoRange}` : `FXS ${stationRange}`;
  const note = 'Trace the individual station pair from the RJ-21 breakout to its configured voice port.';
  return part(label, 'RJ-21 · 50-pin analog breakout', fxoRange ? note + ' ' + carrier : note,
    { x, y, span: .19, moduleHeight: .21, connector: 'RJ-21', role: 'expansion' });
}

function vg410(fxs, fxo = 0) {
  const name = `VG410-${fxs}FXS` + (fxo ? `/${fxo}FXO` : '');
  const parts = [rj21(0, 23, -.61, 0)];
  if (fxs === 48) parts.push(rj21(24, 47, -.21, 0));
  if (fxo) parts.push(rj11('FXO', '24–27', carrier, { x: -.24, count: 4, span: .23 }));
  parts.push(
    ethernet('front', .22, 0),
    serial('front', .39, 0),
    usbConsole(.52, -.23),
    part('USB 3.0 host', 'USB Type A', 'Use compatible local media for supported maintenance tasks.',
      { x: .65, span: .06, connector: 'USB Type A', role: 'storage' }),
    part('Power supply', 'Single replaceable AC PSU', 'Locate the rear supply and follow its power feed.',
      { side: 'rear', x: .58, span: .27, connector: 'PSU bay', role: 'power' }),
    part('Fixed cooling fans', 'Rear chassis cooling', 'Keep the fan exhaust and chassis ventilation clear.',
      { side: 'rear', x: -.35, span: .40, connector: 'Fan module', role: 'vent' }),
  );
  return model('vg410', name, fxs, fxo, vg410Guide,
    { rackUnits: 1, widthInches: 17.5, heightInches: 1.73, depthInches: 19 }, parts);
}

function vg420(fxs, fxo = 0) {
  const name = `VG420-${fxs}FXS` + (fxo ? `/${fxo}FXO` : '');
  const positions = fxs === 84
    ? [[-.72, .49], [-.39, .49], [-.72, -.49], [-.39, -.49]]
    : [[-.72, .49], [-.39, .49], [-.06, .49], [-.72, -.49], [-.39, -.49], [-.06, -.49]];
  const parts = positions.map(([x, y], index) => {
    const first = index * 24;
    const last = Math.min(first + 23, fxs - 1);
    return rj21(first, last, x, y, last === fxs - 1 && fxo ? `${fxs}–${fxs + fxo - 1}` : null);
  });
  parts.push(
    ethernet('front', .21, .53),
    serial('front', .39, .53),
    usbConsole(.50, .53),
    part('NIM expansion bays', '2 × Network Interface Module slots',
      'Use the slots for supported analog or digital voice modules. Check module compatibility and port assignments for the deployment.',
      { x: .54, y: -.42, count: 2, span: .42, moduleHeight: .36, connector: 'NIM bay', role: 'expansion' }),
    part('PSU bays', '2 × Hot-swappable power positions',
      'One supply can power the chassis. A supported second supply can provide redundancy.',
      { side: 'rear', x: .47, count: 2, span: .47, moduleHeight: .68, connector: 'PSU bay', role: 'power' }),
    part('Fan tray', 'Removable cooling assembly', 'Locate the fan tray on the non-I/O side and keep its airflow clear.',
      { side: 'rear', x: -.42, span: .40, moduleHeight: .71, connector: 'Fan module', role: 'expansion' }),
  );
  return model('vg420', name, fxs, fxo, vg420Guide,
    { rackUnits: 2, widthInches: 17.25, heightInches: 3.5, depthInches: 21 }, parts);
}

export const analogVoiceGatewayModels = [
  vg400(2, 2), vg400(4, 4), vg400(6, 6), vg400(8),
  vg410(24), vg410(24, 4), vg410(48),
  vg420(84, 6), vg420(132, 6), vg420(144),
];
