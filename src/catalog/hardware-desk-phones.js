const connectionGuide = 'https://help.webex.com/en-us/article/29odsb/Get-started-with-Cisco-Desk-Phone-9800-Series';

function part(label, medium, note, kind, side, x, z) {
  return { details:[label,medium,note], feature:{kind,side,x,z} };
}

function ethernet(speed, poeClass) {
  return [
    part('Network Ethernet',`RJ-45 · ${speed} · PoE Class ${poeClass}`,
      'Patch the wall jack or access switch here. This connection carries phone traffic, passes PC traffic when enabled, and powers the phone when the switch supplies PoE.',
      'rj45','bottom',.13,-.20),
    part('PC Ethernet',`RJ-45 · ${speed}`,
      'Connect a workstation to the phone’s internal switch. A common access port serves the untagged data VLAN for the PC and a separate tagged voice VLAN for the phone.',
      'rj45','bottom',-.09,-.20),
  ];
}

const localPower = part('Local power input','48 V DC · Cisco Power Adapter 3',
  'Supply local power when the network jack cannot provide PoE. A phone using Wi-Fi also needs local power.',
  'dc','bottom',.32,-.49);
const auxiliary = part('Auxiliary log port','Service connector',
  'Use the supported service procedure to collect console logs.',
  'aux','bottom',.35,-.20);
const usbC = part('USB-C port','USB-C · up to 2.5 W',
  'Connect a supported USB-C headset or a low-power device for charging. The port provides up to 2.5 W with PoE or the Cisco adapter.',
  'usb-c','bottom',.35,-.20);

function usbA(model) {
  if (model===9811) return [];
  const medium = model===9841 ? 'USB-A · up to 1.25 W with PoE'
    : 'USB-A · up to 2.5 W with PoE';
  const note = model===9841
    ? 'Connect a supported USB-A headset or headset dongle. Check the accessory power requirement against the phone’s power source.'
    : model===9851
    ? 'Connect a supported USB-A headset or one 9800 Key Expansion Module. The phone can power one module via PoE Class 3 or the Cisco adapter.'
    : 'Connect a supported USB-A headset or a 9800 Key Expansion Module. Use one module with PoE Class 3 or up to three with the Cisco adapter.';
  return [part('USB-A port',medium,note,'usb-a','right',0,.25)];
}

function displayFor(diagonal,resolution,color,touch,lineKeys) {
  const [horizontal,vertical] = resolution;
  const mode = touch ? 'color touchscreen' : color ? 'color LCD' : 'grayscale LCD';
  const keys = touch ? 'Use the on-screen line controls.' : `Use the ${lineKeys} physical line keys beside the display.`;
  return part('Display and line controls',`${diagonal}-inch ${mode} · ${horizontal} × ${vertical}`,
    `Read the phone’s line and call state. ${keys} Check network and registration status under Settings.`,
    'display','top',.22,-.43);
}

const radio = part('Wireless and Bluetooth','2.4/5 GHz Wi-Fi · Bluetooth headset support',
  'Use a supported wireless network or pair a compatible Bluetooth headset. Connect local power when using Wi-Fi.',
  'radio','top',.79,-.66);
const nfc = part('NFC onboarding','Integrated NFC tag',
  'Use a supported NFC reader or administrator onboarding app to write provisioning information during deployment.',
  'nfc','top',.65,-.04);
const headset = part('Analog headset','RJ-9',
  'Connect a supported analog headset. The 9811 uses this dedicated port for a wired headset.',
  'rj9','bottom',-.27,-.47);

function phone({model,dimensions,screen,lineKeys,purpose},isNR=false) {
  const [depthInches,widthInches,heightInches] = dimensions;
  const [diagonal,resolution,color=false,touch=false] = screen;
  const [speed,poeClass] = model===9811 ? ['10/100 Mb/s',2]
    : model===9841 ? ['1 Gb/s',2] : ['1 Gb/s',3];
  const handset = part('Handset','RJ-9 handset cable',
    model===9811 ? 'Attach the supplied narrowband handset for calls. Cisco also supports an optional wideband handset on this phone.'
      : 'Attach the supplied wideband handset using its coiled cable.',
    'rj9','bottom',-.34,-.20);
  const parts = [
    displayFor(diagonal,resolution,color,touch,lineKeys),
    ...ethernet(speed,poeClass),
    localPower,
    handset,
    ...(model===9811 ? [headset] : []),
    model<=9841 ? auxiliary : usbC,
    ...usbA(model),
    ...(model>=9861 && !isNR ? [radio] : []),
    ...(model!==9811 && !isNR ? [nfc] : []),
  ];
  const variant = isNR ? 'NR' : '';
  const variantPurpose = model>=9861
    ? 'This wired SKU omits Wi-Fi, Bluetooth, and NFC while retaining the handset, switched Ethernet ports, and USB accessory connections.'
    : 'This wired SKU omits the NFC provisioning tag while retaining the handset, switched Ethernet ports, and USB accessory connections.';
  return {
    parentId:'phone9800',
    product:{
      id:`dp-${model}${variant.toLowerCase()}`,
      name:`Cisco Desk Phone ${model}${variant}`,
      purpose:isNR ? variantPurpose : purpose,
      source:connectionGuide,
    },
    interfaces:parts.map(part=>part.details),
    panel:{deskPhone:{
      widthInches,depthInches,heightInches,
      display:{diagonal,resolution,color,touch},
      lineKeys,
      features:parts.map(part=>part.feature),
    }},
  };
}

const specifications = [
  {
    model:9811,dimensions:[8.2,7.9,1.9],screen:[2.6,[256,132]],lineKeys:2,
    purpose:'Deploy a shared or lobby calling endpoint. The Fast Ethernet switch serves the phone and a connected workstation, and the separate RJ-9 headset jack provides wired audio.',
  },
  {
    model:9841,dimensions:[8.4,8.4,1.9],screen:[3.5,[384,160]],lineKeys:4,
    purpose:'Connect a wired office calling endpoint and a workstation through one gigabit uplink. The built-in grayscale display has four physical line keys.',
  },
  {
    model:9851,dimensions:[8.9,8.4,1.9],screen:[3.7,[480,240],true],lineKeys:6,
    purpose:'Equip a user with a color display, six physical line keys, USB-C headset support, and the option to add one 9800 Key Expansion Module.',
  },
  {
    model:9861,dimensions:[8.9,9,1.9],screen:[5,[800,480],true],lineKeys:10,
    purpose:'Deploy a calling endpoint with ten physical line keys and Wi-Fi as an alternative to Ethernet. Use a supported power arrangement when adding expansion modules.',
  },
  {
    model:9871,dimensions:[8.9,8.4,1.9],screen:[5,[1280,720],true,true],lineKeys:0,
    purpose:'Use touch controls to manage multiple lines. The phone can use wired Ethernet or Wi-Fi and supports USB headsets and key expansion modules.',
  },
];

export const deskPhoneHardwareModels = specifications.flatMap(specification =>
  specification.model===9811 ? [phone(specification)] : [phone(specification),phone(specification,true)]);
