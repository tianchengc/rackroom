const wireless9821 = 'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/desk-phone-9800-series/wireless-phone-9821-ds.html';
const wireless800 = 'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/webex-wireless-phone/datasheet-c78-744461.html';
const wireless8821 = 'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/wireless-ip-phone-8821/datasheet-c78-737346.html';
const wireless8821Ex = 'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/wireless-ip-phone-8821-ex/datasheet-c78-737347.html';

const compact = { heightInches: 5.2, widthInches: 2.2, depthInches: .7 };
const voicePath = ['Handset microphone or headset', 'Handset Wi-Fi radio', 'Enterprise access point and WLAN', 'Calling platform and voice media'];
const red = 0xbf433b;
const green = 0x4caa64;
const brightYellow = 0xe9c845;

function part(label, medium, note, kind, side, x, y, w, h, appearance) {
  // The vendor diagrams show the rear face as viewed from behind the handset.
  const modelX = side === 'rear' ? -x : x;
  return { details: [label, medium, note], feature: { kind, side, x: modelX, y, w, h, ...appearance } };
}

function handset(parentId, id, name, purpose, source, hardware, parts) {
  return {
    parentId,
    product: { id, name, purpose, source },
    layout: 'phone',
    interfaces: parts.map(({ details }) => details),
    path: voicePath,
    panel: { handheld: { ...hardware, features: parts.map(({ feature }) => feature) } },
  };
}

function radio(medium, note, x = .54, y = .63) {
  return part('Wi-Fi radio', medium, note, 'radio', 'rear', x, y, .22, .09);
}

function headset(side, x, bluetooth, covered = false) {
  return part('Headset', `3.5 mm wired jack · ${bluetooth}`,
    (covered ? 'Lift the protective cover before connecting the wired headset. ' : 'Connect a compatible wired headset. ') +
    'For wireless audio, pair a supported Bluetooth headset in the phone settings.',
    'headset', side, x, .03, .13, .25);
}

function button(label, medium, note, side, x, y, w, h, color) {
  return part(label, medium, note, 'button', side, x, y, w, h, color === undefined ? undefined : { color });
}

function receiver(x, y, w) {
  return part('Earpiece', 'Front receiver', 'Listen here during a private call held to your ear.',
    'speaker', 'front', x, y, w, .021);
}

function magneticPort(model, width) {
  return part('Magnetic charging connector', 'Magnetic USB 2.0 OTG contacts',
    `Use the approved ${model} magnetic USB cable or matching dock. This is the local power and accessory connection.`,
    'charging', 'bottom', 0, 0, width, .36);
}

function keypadControls(style) {
  const phoneOS = style === 'phoneos';
  const navigationY = phoneOS ? -.28 : -.32;
  const callY = phoneOS ? -.35 : -.38;
  const softY = phoneOS ? -.21 : -.24;
  return [
    part('Navigation ring', 'Four directions and center select', 'Move through menus and confirm the highlighted item.',
      'navigation', 'front', 0, navigationY, .30, .125),
    button('Left softkey', 'Context-dependent control', 'Read the active function from the screen above the key.', 'front', -.58, softY, .19, .033),
    button('Right softkey', 'Context-dependent control', 'Use the action assigned by the screen in the current call or menu.', 'front', .58, softY, .19, .033),
    button('Answer / Send', 'Green call key', 'Answer an incoming call or dial the selected number.', 'front', -.58, callY, .19, .035, green),
    button('Power / End Call', 'Red call key', 'End a call or hold the key for the phone’s power menu.', 'front', .58, callY, .19, .035, red),
    part('Dialing keypad', '12 physical keys · 0–9, * and #', 'Enter a directory number or use the configured dialing shortcuts.',
      'keypad', 'front', 0, phoneOS ? -.66 : -.69, .82, phoneOS ? .27 : .25),
  ];
}

const phone9821 = handset('wireless-phone', 'wp-9821-bun-k9', 'Cisco Wireless Phone 9821',
  'Identify the PhoneOS handset with a physical keypad, Wi-Fi 6E and a configurable Action button for mobile workers.',
  wireless9821, { ...compact, accentColor: 0x262a2d }, [
    part('PhoneOS display', '2.4-inch IPS color display · 240 × 320',
      'Use the softkeys and navigation ring for calls, contacts, applications and phone settings.',
      'display', 'front', 0, .38, .70, .40, { color: 0x342e55 }),
    radio('Wi-Fi 6E · 2.4 / 5 / 6 GHz',
      'Associate to a supported voice WLAN and verify IP addressing, calling registration and an active call during a roam.'),
    ...keypadControls('phoneos'),
    receiver(0, .88, .24),
    part('Status light', 'Top-edge call and charge LED', 'Use the light to distinguish ringing, voicemail and charge states.',
      'indicator', 'top', -.56, .52, .09, .08),
    button('Speaker control', 'Right-side audio button', 'Toggle speakerphone audio during a call.', 'right', 0, .64, .32, .065),
    button('Action button', 'Right-side configurable red button', 'Use the action provisioned by your organization, such as contacting a help desk.',
      'right', 0, .27, .32, .092, red),
    button('Application button', 'Left-side application key', 'Launch the assigned application, such as push-to-talk when provisioned.',
      'left', 0, .65, .36, .090),
    button('Volume rocker', 'Left-side audio level', 'Adjust the active receiver, headset, speakerphone or ringer.', 'left', 0, .29, .36, .18),
    button('Mute button', 'Left-side microphone control', 'Toggle microphone audio while a call is active.', 'left', 0, .02, .31, .061),
    part('Speakerphone grille', 'Top-edge speaker', 'Hear the hands-free audio path through the phone’s speaker.',
      'speaker', 'top', 0, -.05, .29, .25),
    headset('top', .62, 'Bluetooth 5.4'),
    part('Battery door and lock', 'Rear latched compartment · 2,060 mAh battery',
      'Identify the latch above the rear battery door before replacing the removable pack.', 'battery', 'rear', 0, -.26, .84, .64),
    part('Microphone', 'Lower-edge voice input', 'Keep the lower microphone clear when speaking.', 'microphone', 'bottom', -.69, .05, .065, .17),
    magneticPort('9821', .53),
  ]);

const phone800 = {
  840: { heightMm: 133, widthMm: 66, depthMm: 13, accentColor: 0x30363a, bluetooth: 'Bluetooth 4.2',
    screen: '4.0-inch touchscreen · 480 × 800', battery: '3,040 mAh removable battery' },
  860: { heightMm: 153, widthMm: 76, depthMm: 12, accentColor: 0x363f43, bluetooth: 'Bluetooth 5.0 LE',
    screen: '5.2-inch touchscreen · 1080 × 1920', battery: '3,000 mAh hot-swappable battery' },
};

function androidHandset(series, scanner) {
  const { heightMm, widthMm, depthMm, accentColor, bluetooth, screen, battery } = phone800[series];
  const large = series === 860;
  const name = `${series}${scanner ? 'S' : ''}`;
  const pathNote = 'Join the approved voice WLAN, then verify network access, calling registration and that speech remains clear while roaming between access points.';
  const scanButton = button('Programmable side key', scanner ? 'Default barcode scan trigger' : 'Configurable application button',
    scanner ? 'Press this key with the supported scanner app to trigger the top-edge optical reader.' :
      'The available assignment comes from the phone’s managed Buttons configuration.',
    'left', 0, large ? .43 : .06, .40, .073);
  const parts = [
    part('Android touchscreen', screen, 'Use the managed launcher, phone app and status bar to check the handset and its network.',
      'display', 'front', 0, .035, large ? .82 : .80, large ? .75 : .70, { color: 0x273b47 }),
    radio('Wi-Fi 5 · 2.4 / 5 GHz', pathNote, .62, .69),
    part('Front camera', 'Integrated front-facing camera', 'Use the front camera for an approved application that needs an image.',
      'camera', 'front', large ? -.28 : .36, .85, .058, .030),
    receiver(large ? .18 : 0, .85, .22),
    part('Rear camera', `${large ? '13' : '8'} MP main camera`, 'Use the rear camera and its flash for supported imaging workflows.',
      'camera', 'rear', large ? -.64 : -.43, .865, .13, .062),
    part('Rear flash', 'Camera flash and torch', 'Switch on the torch through the phone’s configured controls.',
      'flash', 'rear', large ? -.34 : -.43, .735, .070, .027),
    part('Rear microphone', 'Noise-reduction microphone', 'Keep the small rear microphone opening clear.',
      'microphone', 'rear', large ? -.39 : -.02, large ? .87 : .735, .04, .019),
    part(large ? 'Hot-swappable battery' : 'Removable battery', battery,
      large ? 'Release the rear latch and use an approved charged pack. The handset supports battery swaps without a restart.' :
        'Release the lower rear battery latch to service the installed pack. Use the approved charger for this model.',
      'battery', 'rear', 0, -.27, .86, .62),
    part('USB-C charging port', 'USB Type-C', 'Connect an approved USB-C charging cable to the bottom edge.',
      'usb-c', 'bottom', large ? -.42 : 0, 0, .19, .30),
    part('Dock charging contacts', 'Contacts for the model’s desktop charger', 'Place the handset in its compatible charger so the contacts seat correctly.',
      'charging', large ? 'bottom' : 'rear', large ? .57 : -.57, large ? .02 : -.91, .20, large ? .24 : .042),
    headset(large ? 'top' : 'bottom', -.61, bluetooth),
    button('Programmable emergency key', 'Red programmable top button', 'The managed configuration determines the alert or application assigned to this control.',
      'top', .62, 0, .15, .27, red),
    button('Power and lock', 'Power and screen-lock button', 'Turn the handset on or off, or briefly press to lock or wake the screen.',
      large ? 'right' : 'top', large ? 0 : -.60, large ? .18 : .02, large ? .44 : .14, large ? .075 : .285),
    button('Push-to-talk key', 'Programmable right-side control', 'Use the organization’s assigned push-to-talk channel when the application is enabled.',
      'right', 0, large ? .43 : .13, .42, .078),
    button('Volume up', 'Programmable left-side control', 'Increase the active audio level.', 'left', 0, large ? .14 : .50, .40, .070),
    button('Volume down', 'Programmable left-side control', 'Decrease the active audio level.', 'left', 0, large ? -.09 : .30, .40, .070),
    scanButton,
    part('Voice microphone', 'Primary microphone', 'Speak toward the bottom of the handset while the audio path is active.',
      'microphone', large ? 'bottom' : 'front', 0, large ? .47 : -.88, .048, large ? .15 : .021),
    part('Hands-free speaker', 'Integrated loudspeaker', 'Select the phone speaker in the calling app.',
      'speaker', large ? 'rear' : 'bottom', large ? -.57 : .59, large ? -.83 : .02, .17, large ? .027 : .22),
  ];
  if (large) {
    parts.push(part('Fingerprint sensor', 'Round programmable rear sensor', 'Use the enrolled fingerprint to unlock the device when the feature is enabled.',
      'fingerprint', 'rear', 0, .48, .14, .071));
  }
  if (scanner) {
    parts.push(part('Barcode scanner', 'Integrated top-edge optical reader', 'Aim the scanner at a supported barcode while using the configured scan action.',
      'scanner', 'top', 0, large ? -.18 : -.25, large ? .35 : .42, .43));
  }
  const purpose = large
    ? 'Use an IP68 Android voice handset with a hot-swappable battery and rear fingerprint sensor.'
    : 'Identify the compact IP65 Android voice handset with a removable battery and touchscreen.';
  return handset('wireless-phone', `cp-${name.toLowerCase()}-k9`, `Cisco Wireless Phone ${name}`,
    purpose + (scanner ? ' This model adds a built-in barcode reader.' : ''), wireless800,
    { heightInches: heightMm / 25.4, widthInches: widthMm / 25.4, depthInches: depthMm / 25.4, accentColor }, parts);
}

function installed8821(ex) {
  const model = ex ? '8821-EX' : '8821';
  const label = `Cisco Wireless IP Phone ${model}`;
  const purpose = ex
    ? 'Recognize the installed yellow industrial variant with nonsparking construction and model-specific docking hardware.'
    : 'Identify an installed keypad handset for Unified Communications Manager and follow its voice traffic across the enterprise WLAN.';
  return handset('wireless-ip-phone-8821', `cp-${model.toLowerCase()}-k9-bun`, label, purpose,
    ex ? wireless8821Ex : wireless8821, { ...compact, accentColor: ex ? brightYellow : 0x4a4f52 }, [
      part('Color display', '2.4-inch display · 240 × 320', 'Read the line, call state and configured WLAN status.',
        'display', 'front', 0, .41, .68, .36, { color: 0x224e76 }),
      radio('Wi-Fi 5 · 2.4 / 5 GHz', 'Follow the handset’s association to the enterprise access point and verify call registration with Unified Communications Manager.'),
      ...keypadControls('legacy'),
      part('Status light', 'Top-edge call and charge LED', 'Read the indicator for an incoming call or the battery charge state.',
        'indicator', 'top', -.58, .51, .085, .10),
      headset('top', .53, 'Bluetooth headset support', true),
      button('Speaker control', 'Right-side audio button', 'Toggle hands-free speaker audio.', 'right', 0, .59, .34, .066),
      button('Application key', 'Left-side shortcut', 'Launch an assigned service such as push-to-talk.', 'left', 0, .58, .34, .065),
      button('Volume rocker', 'Left-side level control', 'Adjust the active audio path or the ring volume.', 'left', 0, .32, .34, .13),
      button('Mute', 'Left-side microphone control', 'Toggle the microphone audio while in a call.', 'left', 0, .085, .30, .064),
      part('Battery compartment', 'Rear replaceable lithium-ion pack', 'Use the battery and the desktop charger specified for this model.',
        'battery', 'rear', 0, -.27, .82, .60),
      magneticPort(model, .65),
    ]);
}

export const wifiHandsetHardwareModels = [
  phone9821,
  androidHandset(840, false),
  androidHandset(840, true),
  androidHandset(860, false),
  androidHandset(860, true),
  installed8821(false),
  installed8821(true),
];
