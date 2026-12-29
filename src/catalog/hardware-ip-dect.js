const parentId = 'dect6800';
const guideBase = 'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cuipph/MPP/6800-DECT/';
const hardwareGuide = guideBase + 'adminguide/p685_b_dect-phone-6800-administration-guide/p685_b_dect-phone-6825-administration-guide_chapter_011.html';
const handsetGuide = guideBase + 'userguide/p685_b_dect-phone-6800-user-guide/p685_b_dect-phone-6825-user-guide_chapter_00.html';
const orderingGuide = guideBase + 'userguide/p685_b_dect-phone-6800-user-guide/appendix.html';

const regions = {
  NA: { market: 'U.S. and Canada', adapter: 'North America', band: '1920–1930 MHz' },
  CE: { market: 'European Union and APAC', adapter: 'Continental Europe', band: '1880–1900 MHz' },
  AU: { market: 'Australia and New Zealand', adapter: 'Australia', band: '1880–1900 MHz · reduced-power 22 dBm variant' },
  UK: { market: 'United Kingdom', adapter: 'United Kingdom', band: '1880–1900 MHz' },
  TW: { market: 'Taiwan', adapter: 'Taiwan', band: '1880–1895 MHz' },
};
const commonRegions = ['NA', 'CE', 'AU', 'UK'];

function product(pid, purpose, source) {
  return { id: pid.toLowerCase(), name: pid + '=', purpose, source };
}

function faceplatePart(label, medium, note, connector, geometry) {
  return { detail: [label, medium, note], bank: { side: 'rear', count: 1, connector, ...geometry } };
}

function station({ name, kind, purpose }, code) {
  const { market, adapter, band } = regions[code];
  const repeater = kind === 'repeater';
  const parts = [
    faceplatePart('DECT radio and status light', 'Integrated antenna · ' + band,
      repeater
        ? 'Check the RPT-110 identification and its status before testing coverage. Place the repeater where it can still hear the assigned base station and reach the extended handset coverage area.'
        : 'Read the status light before testing registration. The base station carries the radio leg of a handset call and connects the voice service to the wired IP network.',
      'Status LED', { side: 'top', role: 'indicator', x: 0, y: .35, span: .075 }),
    ...(!repeater ? [faceplatePart('LAN and PoE', 'RJ-45 · 10/100 Ethernet · IEEE 802.3af Class 2',
      'Connect the rear Ethernet jack to the voice network. A compatible access switch can power the base over this same connection, while a local adapter can power it on a non-PoE link.',
      'RJ-45', { role: 'data', x: -.26, y: -.22, span: .21 })] : []),
    faceplatePart('Local power jack', 'Round DC jack · included ' + adapter + ' adapter',
      repeater
        ? 'Power the repeater locally using the supplied USB-to-power-jack lead and adapter. Its upstream connection is DECT radio.'
        : 'Use the supplied adapter and USB-to-power-jack lead when the LAN connection does not provide PoE. Route the lead down the rear cable channel.',
      'DC', { role: 'power', x: .30, y: -.22, span: .19 }),
    faceplatePart('Mount and cable recess', 'Rear bracket, desk stand, and cable exit',
      'Use the rear mounting points and route the cables through the lower channel. Cisco documents a ceiling bracket option as well as desk and wall placement.',
      'Mounting slots', { role: 'mount', x: 0, y: -.68, span: .28 }),
    ...(!repeater ? [faceplatePart('Base reset', 'Recessed control on the bottom edge',
      'Identify this control before any reset procedure. Check the registered handsets, the Ethernet path, and the approved recovery plan before servicing the base.',
      'Reset button', { side: 'bottom', role: 'button', x: .26, y: -.10, span: .08, buttonSize: .025 })] : []),
  ];
  return {
    parentId,
    product: product(name + '-' + code + '-K9', purpose + ' This regional model is for ' + market + ' (' + band + ').',
      code === 'TW' ? orderingGuide : hardwareGuide),
    layout: 'phone',
    ...(repeater ? { lab: 'dect-repeater-placement' } : {}),
    path: repeater
      ? ['Handset', 'DECT radio repeater', 'Compatible DECT base station', 'Voice LAN and calling service']
      : ['Handset', 'DECT radio', 'IP DECT base station', 'Voice LAN', 'Calling service'],
    interfaces: parts.map(({ detail }) => detail),
    panel: {
      faceplate: {
        widthInches: 4.75, heightInches: 4.75, depthInches: 1.20,
        mounting: 'Wall, ceiling, or desk stand', banks: parts.map(({ bank }) => bank),
      },
    },
  };
}

function handheldPart(label, medium, note, kind, side, x, y, w, h, color) {
  return { detail: [label, medium, note], feature: { kind, side, x, y, w, h, ...(color === undefined ? {} : { color }) } };
}

function handsetParts({ entry, rugged }) {
  const underway = entry ? '1.7-inch TFT · 128 × 160 pixels' : '2-inch TFT · 240 × 320 pixels';
  const cradle = entry
    ? 'Seat the handset in its powered cradle to charge the battery. The 6823 cradle has a power lead and is supplied without the auxiliary USB port or front indicator used on the 6825 cradle.'
    : 'Seat the handset in its powered cradle to charge the battery. The 6825 cradle puts its indicator on the front and its auxiliary USB port on the side.';
  return [
    handheldPart('Color display', underway,
      'Read the handset’s radio signal, battery, and call status. During a walk test, compare the signal and the call experience at each coverage point.',
      'display', 'front', 0, .50, entry ? .58 : .69, entry ? .214 : .257),
    handheldPart('Handset status light', 'Configurable red, yellow, or green indicator',
      'Use this indicator together with the on-screen status during registration, charging, or telephone use.',
      'indicator', 'front', -.61, .88, .13, .023),
    handheldPart('Earpiece', 'Handset receiver',
      'Listen to the first leg of a test call before comparing with a wired headset or the speakerphone.',
      'speaker', 'front', .06, .85, .32, .029),
    handheldPart('Softkeys', 'Three keys below the display',
      'Use the labels on the display to identify the action available on each key.',
      'touch-controls', 'front', 0, .17, .77, .066),
    handheldPart('Navigation and call controls', 'Navigation ring and Select',
      'Use the navigation ring to open connectivity and site-survey functions. The surrounding keys include Speaker, Menu, Answer/Send, and Power/End.',
      'navigation', 'front', 0, -.078, .34, .134),
    handheldPart('Answer and send', 'Green call key',
      'Answer the active call or place a new call to the selected number.',
      'button', 'front', -.60, -.15, .18, .042, 0x2a9968),
    handheldPart('Power and end', 'Red call key',
      'End the current call or hold the key to change the handset’s power state.',
      'button', 'front', .60, -.15, .18, .042, 0xaf4755),
    handheldPart('Dial keypad', '12 dial and text-entry keys',
      'Dial using the number keys or enter text in supported handset menus.',
      'keypad', 'front', 0, -.59, .79, .306),
    handheldPart('Voice microphone', 'Handset microphone opening',
      'Check the active microphone and mute state if the far end cannot hear the handset user.',
      'microphone', 'front', .36, -.925, .15, .026),
    handheldPart('Covered headset jack', '3.5 mm analog headset',
      'Connect a compatible wired headset to the right-side jack. ' + (entry ? 'Use wired audio on the 6823.' :
        'The 6825 also supports a compatible Bluetooth headset.') + (rugged ? ' Close the protective cover when finished.' : ''),
      'headset', 'right', .05, .24, .43, .065),
    handheldPart('Volume keys', 'Side volume adjustment',
      'Adjust the active handset audio path. The left-side mute key is separate.',
      'button', 'left', .03, .32, .35, .13),
    handheldPart('Mute key', 'Side call control',
      'Toggle the current call’s microphone. Check the display for the mute indication.',
      'button', 'left', .03, -.015, .35, .056),
    handheldPart('Cradle charging contacts', 'Handset-to-cradle power', cradle,
      'charging', 'bottom', 0, 0, .45, .42),
    handheldPart('Battery compartment', 'Rear rechargeable lithium-ion battery',
      'Check that the battery is seated and the cover is latched before moving the handset to its charger. Cisco lists the compatible CP-6825-BAT= spare.',
      'battery', 'rear', 0, -.34, .77, .48),
    handheldPart('Belt clip', 'Rear wearable mount',
      'Use the installed clip for mobile workflows or fit the supplied trim piece in its place. Identify the belt clip separately from the battery-cover latch.',
      'button', 'rear', 0, .49, .26, .26, 0x373d43),
    handheldPart('DECT radio', 'Internal antenna',
      'Register to the compatible base station. The handset reports its signal and connects to the calling service through the base station.',
      'radio', 'rear', 0, .86, .26, .047),
    ...(!entry ? [handheldPart('Emergency button', 'Top-edge alarm key',
      'When the administrator configures this key, the handset can alert the approved destination. Verify its configured behavior in the training system.',
      'button', 'top', .39, 0, .30, .44, 0xc94832)] : []),
  ];
}

function handset(config, code) {
  const { name, entry, rugged, purpose } = config;
  const parts = handsetParts(config);
  const adapter = code ? regions[code].adapter + ' charging adapter included.' : 'Charging cradle included. Order the compatible power adapter separately.';
  return {
    parentId,
    product: product(name + (code ? '-' + code : '') + '-K9', purpose + ' ' + adapter, handsetGuide),
    layout: 'phone',
    path: ['DECT handset', 'DECT radio', 'Compatible DECT base station', 'Voice LAN', 'Calling service'],
    interfaces: parts.map(({ detail }) => detail),
    panel: {
      handheld: {
        heightInches: entry ? 4.82 : 4.60,
        widthInches: entry ? 1.99 : 1.80,
        depthInches: entry ? .91 : .78,
        ...(rugged ? { accentColor: 0xdd671f } : {}),
        features: parts.map(({ feature }) => feature),
      },
    },
  };
}

const stations = [
  {
    name: 'DBS-110-3PC', kind: 'base', marketCodes: [...commonRegions, 'TW'],
    purpose: 'Use the DBS-110 base station for a single DECT cell or a supported two-base dual-cell installation.',
  },
  {
    name: 'DBS-210-3PC', kind: 'base', marketCodes: [...commonRegions, 'TW'],
    purpose: 'Use the DBS-210 base station in a single DECT cell or a synchronized DBS-210 multicell deployment. Verify the base station’s IP reachability and DECT synchronization independently.',
  },
  {
    name: 'RPT-110-3PC', kind: 'repeater', marketCodes: commonRegions,
    purpose: 'Extend DECT coverage for handsets associated with an existing DBS-110 or DBS-210 base station.',
  },
];
const handsets = [
  { name: 'CP-6823-3PC', entry: true, purpose: 'Use this 6823 cordless handset for basic mobile calling with a compatible Cisco IP DECT base station.' },
  { name: 'CP-6825-3PC', purpose: 'Use this 6825 cordless handset for mobile calling with a larger display, Bluetooth headset support, and a configurable emergency button.' },
  { name: 'CP-6825-RGD', rugged: true, purpose: 'Identify the IP65-rated 6825 Ruggedized handset by its orange trim. Use it for mobile calling in suitable dusty or damp areas.' },
];

export const ipDectModels = [
  ...stations.flatMap(config => config.marketCodes.map(code => station(config, code))),
  ...handsets.flatMap(config => [...commonRegions, ''].map(code => handset(config, code))),
];
