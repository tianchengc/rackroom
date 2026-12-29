const legacyParent = 'cisco-digital-media-players';
const visionParent = 'cisco-vision-media-players';
const originalGuide = 'https://www.cisco.com/c/dam/global/sr_rs/assets/events/expo_07/pdfs/DMS-T-P-de-Foy.pdf#page=25';
const legacyGuide = 'https://www.cisco.com/c/en/us/td/docs/video/digital_media_systems/dmp/user/guide/5_x/5_3_x/dmpdm/dmpspecs.html';
const visionGuide = 'https://www.cisco.com/c/en/us/td/docs/Sports_Entertainment/cisco-vision/dynamic-signage-director/design-guides/cv-deploy-guide-dmps/6-4/cv-dsd-deploy-guide-dmp-6-4/module-dmp-get-start.html';
const series4Sheet = 'https://www.cisco.com/c/dam/en/us/products/collateral/video/stadiumvision/digital-media-players.pdf';

function part(label, medium, detail, connector, role, bank = {}) {
  return { connection: [label, medium, detail], geometry: { connector, role, count: 1, ...bank } };
}

function face(side, parts) {
  const span = .92 / parts.length;
  return parts.map(({ connection, geometry }, index) => ({
    connection,
    geometry: { side, x: ((index + .5) / parts.length - .5) * 1.90, y: 0, span, ...geometry },
  }));
}

function exhibit(parentId, name, purpose, source, [heightInches, widthInches, depthInches], {front = [], rear = [], top = []}) {
  const rows = [...face('front', front), ...face('rear', rear), ...face('top', top)];
  return {
    parentId,
    product: { id: name.toLowerCase(), name, purpose, source },
    layout: 'compact',
    interfaces: rows.map(({ connection }) => connection),
    panel: { faceplate: { heightInches, widthInches, depthInches, mounting: 'Display-side media player', banks: rows.map(({ geometry }) => geometry) } },
  };
}

function ethernet(rate, power) {
  return part('Signage network', `RJ-45 · ${rate}${power ? ` · ${power}` : ''}`,
    power ? 'Connect the venue switch to supply player power and carry management traffic and media streams over the same cable.'
      : 'Connect the LAN to reach the controller and content streams. The player uses its separate DC power adapter.',
    'RJ-45', 'data');
}

function power(voltage, detail = 'Power the player through the approved external adapter and its DC inlet.') {
  return part('DC power input', voltage, detail, 'DC', 'power');
}

function hdmiOut(version, legacyVideoOnly = false) {
  const medium = version ? `HDMI ${version}` : 'HDMI';
  return part('HDMI to display', `${medium} · ${legacyVideoOnly ? 'digital picture' : 'digital audio and video'}`,
    legacyVideoOnly ? 'Connect this player output to a display’s HDMI input and carry audio separately over the two RCA audio jacks.'
      : 'Connect the player output to the HDMI input on the display. Choose the corresponding source on the display.',
    'HDMI', 'video');
}

const hdmiIn = part('Local HDMI source', 'HDMI input',
  'Connect a compatible local source to the player. Use the separate HDMI output to reach the venue display.', 'HDMI', 'video');

function analogAudio(optical = false) {
  return part('Audio output', optical ? '3.5 mm stereo or mini-TOSLINK' : '3.5 mm stereo line out',
    optical ? 'Connect a line-level stereo input or use the optical audio connection when the sound system requires a digital feed.'
      : 'Use a separate audio feed when routing the picture to the display over an input without audio, such as DVI.',
    '3.5 mm audio', 'audio');
}

const rcaAudio = part('Analog stereo output', '2 × RCA · left and right channels',
  'Carry the separate left and right audio channels to the display or sound system.', 'Coax RCA', 'audio', {count: 2});

function digitalAudio(optical) {
  return part('Digital audio output', optical ? 'Optical S/PDIF · TOSLINK' : 'Coaxial S/PDIF · RCA',
    'Route the player’s digital audio to a compatible sound system independently of the display connection.',
    optical ? 'TOSLINK' : 'Coax RCA', 'audio');
}

function serial(connector, voltage = '') {
  return part('Display control', `${connector}${voltage ? ` · ${voltage}` : ' · RS-232'}`,
    'Use the model-specific serial cable or adapter to send compatible power and input selection commands to the display.',
    connector, 'serial');
}

const ir = part('Infrared cable', '3.5 mm IR connection',
  'Use the player’s IR extender or supported blaster cable for the corresponding infrared control path.', '3.5 mm IR', 'peripheral');

const composite = part('Composite picture output', 'RCA · CVBS',
  'Connect to a display’s composite input for an analog picture and use a separate audio connection.', 'Coax RCA', 'video');

function sVideo(component) {
  return part('Analog video output', component ? 'Mini-DIN · S-Video or adapted YPbPr' : 'Mini-DIN · S-Video',
    component ? 'Connect a compatible analog input. Component YPbPr uses the model-specific adapter.'
      : 'Connect to a display with an S-Video input. Route audio separately.', 'Mini-DIN', 'video');
}

function usb(type, count, detail, enabled = true) {
  return part('USB host', `${count} × USB Type ${type}`, detail, `USB-${type}`, enabled ? 'peripheral' : 'disabled',
    {count, rows: count});
}

const touchUsb = 'Connect a supported touchscreen human-interface device. Deliver playlists from Vision Director.';
const reservedUsb = 'This connector is physically present. Use Vision Director to deliver playlists and content.';
const legacyUsb = 'Use a supported peripheral or storage device according to the Digital Media Player Device Manager release.';

const reset = part('Reset control', 'Recessed reset', 'Identify the reset point during servicing. Follow the documented procedure for the player model.', 'Reset button', 'button', {buttonSize: .020});
const service = part('Service button', 'SVC', 'Identify the service control next to the media connections.', 'Service button', 'button', {buttonSize: .018});

const gpio = part('Auxiliary GPIO', '12-pin GPIO terminal',
  'This connector is present on the chassis. The Vision Director 6.4 deployment workflow uses HDMI and serial control.', 'Terminal block', 'disabled');

const status = part('Status indicators', 'Front indicators',
  'Check power and player status before troubleshooting the HDMI path or controller connection.', 'Status LED', 'indicator', {count: 2, x: -.56, span: .19});

function storage(media, detail) {
  return part('Built-in storage', media, detail, 'Internal storage', 'indicator', {span: .007, markerScale: .45});
}

function sd(detail) {
  return part('microSD slot', 'Physical microSD slot', detail, 'microSD card', 'storage');
}

const visionStorage = 'Use Vision Director to deploy content to this player. Storage shown is the capacity documented for the model.';

function original4300(name, original) {
  return exhibit(legacyParent, name, original
    ? 'Trace the first-generation 4300G’s separate digital picture and analog sound connections. The enclosure dimensions are approximate.'
    : 'Drive a signage display from digital media management using Fast Ethernet and a compatible digital or analog video input.',
  original ? originalGuide : legacyGuide, [1.5, 7.5, 5], {
    front: [status],
    rear: [usb('A', 1, legacyUsb), reset, hdmiOut(original ? '' : '1.1', original), sVideo(true), composite, rcaAudio, serial('DE-9'), ethernet('10/100 Mb/s'), power('5 VDC')],
    top: [storage(original ? 'Internal SD storage' : '2 GB formatted internal CompactFlash', 'The internal content volume stores media locally for signage playback.')],
  });
}

const legacyPlayers = [
  original4300('DMS-DMP-4300G', true),
  original4300('DMP-4305G-52-K9', false),
  exhibit(legacyParent, 'DMP-4310G-52-K9',
    'Power a legacy signage player from an 802.3af switch and connect its HDMI, audio or serial paths to a compatible screen.', legacyGuide, [1.5, 7.5, 5], {
      front: [status],
      rear: [part('Power button', 'Chassis On/Off', 'Use the chassis power control to check the player state.', 'Power button', 'button', {buttonSize: .028}),
        reset, hdmiOut('1.3'), sVideo(true), usb('A', 2, legacyUsb), ir, analogAudio(), serial('3.5 mm serial'),
        part('Service console', 'Cisco service port', 'This connector is reserved for Cisco debugging.', 'Service console', 'disabled'),
        ethernet('10/100 Mb/s', '802.3af PoE input'), power('12 VDC')],
      top: [storage('32 GB internal SSD', 'The onboard volume caches media for local playback.')],
    }),
  exhibit(legacyParent, 'DMP-4400G-52-K9',
    'Connect a legacy player that offers Gigabit Ethernet, an external Wi-Fi antenna, and both digital and analog display interfaces.', legacyGuide, [2, 10, 8], {
      front: [status],
      rear: [power('12 VDC'), reset, ir, serial('DE-9'), usb('A', 2, legacyUsb), ethernet('1 Gb/s'), hdmiOut('1.1'), sVideo(false),
        digitalAudio(false), analogAudio(), composite, part('Wireless antenna', 'External 802.11b/g antenna','Attach the supported external antenna when commissioning wireless connectivity.', 'Wi-Fi antenna', 'antenna')],
      top: [storage('4 GB formatted internal SD', 'The internal content volume stores media locally for signage playback.')],
    }),
];

function series2(name, purpose, uhd) {
  const dc = uhd ? power('12 VDC · 5 A', 'Use the external adapter for supported Wi-Fi operation after provisioning the player on wired PoE+.')
    : power('12 VDC · 5 A', 'This auxiliary inlet is provided on the chassis. Use wired PoE+ for the qualified venue deployment.');
  return exhibit(visionParent, name, purpose, visionGuide, [uhd ? 2.43 : 1.46, 7.72, 6.67], {
    front: [analogAudio(), ir, serial('DE-9'), ...(uhd ? [usb('A', 1, reservedUsb, false)] : [])],
    rear: [dc, digitalAudio(true), hdmiOut('1.4'), ...(uhd ? [hdmiIn] : []),
      usb('A', uhd ? 2 : 1, reservedUsb, false), ethernet('1 Gb/s', uhd ? 'PoE+ · 30 W' : 'PoE+ input')],
    top: [storage(uhd ? '120 GB minimum SSD · 100 GB for content' : '64 GB SSD · 53 GB for content', visionStorage)],
  });
}

function visionHd(name, secondGeneration) {
  const microSd = secondGeneration ? [sd('Observe the physical slot. Vision Director provisions the player’s signage content over the network.')] : [];
  return exhibit(visionParent, name, secondGeneration
    ? 'Connect a Series 4 compact player for a single venue display. Follow PoE, HDMI and serial control through their distinct connections.'
    : 'Connect a Series 3 compact player for single-region HD signage or a synchronized video wall.',
  secondGeneration ? series4Sheet : visionGuide, [0.83, 6.30, 5.69], {
    front: secondGeneration
      ? [ethernet('1 Gb/s', 'PoE input · 15 W'), ...microSd, hdmiOut('2.0a'), usb('A', 1, touchUsb), service, reset, power('12 VDC · 1.5 A')]
      : [power('12 VDC · 1.5 A'), hdmiOut('2.0'), usb('A', 1, touchUsb), service, reset, ethernet('1 Gb/s', 'PoE input · 15 W')],
    rear: [analogAudio(), ir, serial('3.5 mm serial'), {...status, geometry: {...status.geometry, x: .77, span: .13}}],
    top: [storage(secondGeneration ? '64 GB advertised on-device storage' : '128 GB SSD · 100 GB for content', visionStorage)],
  });
}

function visionUhd(name, purpose, {secondGeneration = false, wifi = false} = {}) {
  const label = secondGeneration ? '128 GB SSD · 120 GB usable' : '128 GB SSD · 100 GB for content';
  const source = secondGeneration ? series4Sheet : visionGuide;
  const dimensions = secondGeneration ? [0.83, 7.08, 8.04] : [0.83, 8.04, 7.08];
  const dc = power('12 VDC · 3 A', wifi
    ? 'After wired provisioning, this adapter powers the Wi-Fi model when using a supported wireless connection.'
    : 'Identify the auxiliary adapter inlet. Cisco qualifies the venue deployment with PoE+ through the Ethernet connection.');
  const rearUsb = secondGeneration ? 'A' : 'C';
  const frontUsb = secondGeneration ? 'C' : 'A';
  return exhibit(visionParent, name, purpose, source, dimensions, {
    front: [sd('The player receives its playlists from Vision Director. This physical slot is reserved in the documented deployment.'),
      hdmiOut('2.0'), hdmiIn, usb(frontUsb, 1, touchUsb), service, reset, ethernet('1 Gb/s', 'PoE+ · 30 W for full operation')],
    rear: [analogAudio(true), usb(rearUsb, 1, touchUsb), ir, serial('3.5 mm serial', secondGeneration ? 'RS-232' : 'TTL UART'), gpio, dc],
    top: [storage(label, visionStorage), ...(wifi ? [part('Wireless network option', 'Wi-Fi radio variant',
      'Provision the player on the wired PoE+ network before switching to a supported wireless deployment.', 'Wi-Fi radio', 'indicator', {span: .007, markerScale: .45})] : [])],
  });
}

const visionPlayers = [
  series2('DMP-2K-WW-K9', 'Follow a Series 2 player from the venue network to one HD display via HDMI and separate serial control.', false),
  series2('SV-DMP-4K-NA-K9', 'Trace a Series 2 UHD player with separate HDMI source and display connections and optional Wi-Fi operation.', true),
  visionHd('CV-HD-DMP-K9', false),
  visionUhd('CV-UHD-DMP-K9', 'Power a Series 3 UHD player from the venue network and patch a local HDMI source through to the display.'),
  visionUhd('CV-UHD-WIFI-K9', 'Identify the Series 3 UHD player ordered with Wi-Fi. Provision on the wired network, then use its approved wireless power and network setup.', {wifi: true}),
  visionHd('CV-HD2-DMP-K9', true),
  visionUhd('CV-UHD2-DMP-K9', 'Identify a Series 4 UHD player’s HDMI input, display output and PoE+ path for full venue operation.', {secondGeneration: true}),
];

export const ciscoMediaPlayerModels = [...legacyPlayers, ...visionPlayers];
