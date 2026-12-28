const compact9800 = 'https://www.cisco.com/c/en/us/products/collateral/wireless/catalyst-9800-series-wireless-controllers/datasheet-c78-742434.html';
const c9800_40 = 'https://www.cisco.com/c/en/us/products/collateral/wireless/catalyst-9800-series-wireless-controllers/nb-06-cat9800-wirel-cont-data-sheet-ctp-en.html';
const c9800_80 = 'https://www.cisco.com/c/en/us/products/collateral/wireless/catalyst-9800-series-wireless-controllers/nb-06-cat9800-80-wirel-mod-data-sheet-ctp-en.html';
const cw9800L = 'https://www.cisco.com/c/en/us/products/collateral/networking/wireless/wireless-lan-controllers/cw9800l-wireless-controller-ds.html';
const cw9800M = 'https://www.cisco.com/c/en/us/products/collateral/networking/wireless/wireless-lan-controllers/catalyst-cw9800m-wireless-controller-ds.html';
const cw9800H = 'https://www.cisco.com/c/en/us/products/collateral/networking/wireless/wireless-lan-controllers/cat-cw9800h1-cw9800h2-wireless-controllers-ds.html';

function component(name, medium, note, layout) {
  return {
    instruction: [name, medium, note],
    bank: {count:1, side:'front', ...layout},
  };
}

function dataPorts(name, medium, layout, note) {
  return component(name, medium, note ??
    'Connect to the wired network for access point CAPWAP tunnels, in-band traffic, and centrally switched wireless clients. Locally switched client traffic exits at the access point.',
  {role:'data', ...layout});
}

function servicePort(x, y = 0, speed = '1 Gigabit Ethernet') {
  return component('Service port (SP)', 'RJ-45 · ' + speed,
    'Connect the dedicated out-of-band management interface to the operations network. Use a production data uplink for access point tunnels.',
    {connector:'RJ-45', role:'management', x, y, span:.06});
}

function redundancyPort(x, y = 0, optics = '') {
  return component('Redundancy port (RP)', optics ? '1 GbE RJ-45 or ' + optics : '1 GbE RJ-45',
    'Link to the standby controller using the supported high-availability design for Stateful Switchover. Keep this path separate from client traffic.' +
      (optics ? ' Select one of the two physical media.' : ''),
    {count:optics ? 2 : 1, connector:'RJ-45',
      ...(optics ? {connectors:[optics.endsWith('SFP+') ? 'SFP+' : 'SFP','RJ-45'], rows:2} : {}),
      role:'redundancy', x, y, span:.06});
}

function consolePorts(x, y = 0, usb = 'Micro-USB', rows = 2) {
  return component('Local console', 'RJ-45 serial or ' + usb,
    'Connect a terminal for local IOS XE configuration or recovery. The serial RJ-45 connector carries console traffic.',
    {count:2, connector:'RJ-45', connectors:['RJ-45',usb], role:'console', x, y, rows, span:rows===2 ? .06 : .15});
}

function storageUsb(x, y = 0, connector = 'USB Type-A', count = 2) {
  return component('USB storage', count + ' × ' + connector,
    'Attach removable storage for supported file transfers. The serial console has its own port.',
    {count, connector, role:'storage', x, y, span:count===2 ? .12 : .06});
}

const dcInput = component('Power input', 'Rear 12 V DC input',
  'Connect the specified 110 W external adapter.',
  {connector:'DC', role:'power', side:'rear', x:-.48, y:0, span:.12});

function powerBays(note, {side = 'rear', x = .64, rows = 1, span = .30} = {}) {
  return component('Power supply bays', '2 power supply bays · ' + (side === 'front' ? 'front' : 'rear'),
    note, {count:2, connector:'Power bay', role:'power', side, x, y:0, rows, span});
}

function controller(name, purpose, source, {widthInches, depthInches, rackUnits = 1}, parts) {
  return {
    parentId:'c9800',
    product:{id:name.toLowerCase(),name,purpose,source},
    interfaces:parts.map(part => part.instruction),
    panel:{faceplate:{rackUnits,widthInches,depthInches,banks:parts.map(part => part.bank)}},
  };
}

function originalCompact(variant, connector, speed) {
  return controller('C9800-L-' + variant + '-K9',
    'Use this half-width branch or small-campus controller with ' + (variant === 'C' ? 'fixed copper' : 'pluggable SFP/SFP+') +
      ' uplinks. The base platform supports up to 250 APs and 5,000 clients. Its performance license raises those limits to 500 APs and 10,000 clients.',
    compact9800, {widthInches:8.5,depthInches:9.06}, [
      dataPorts('10 GbE uplinks', '2 × ' + connector + ' · ' + speed,
        {count:2,connector,x:.20,y:0,span:.19}),
      dataPorts('Multigigabit data ports', '4 × RJ-45 · 1 or 2.5 GbE',
        {count:4,connector:'RJ-45',x:-.34,y:0,span:.37}),
      servicePort(.83,.37), redundancyPort(.83,-.37), consolePorts(.60),
      storageUsb(.43,0,'USB Type-A',1), dcInput,
    ]);
}

function modernRack(name, {purpose, source, dimensions, slowPortCount, fastPortCount, fastConnector, fastSpeed, powerNote}) {
  return controller(name,purpose,source,dimensions,[
    dataPorts('High-speed data uplinks', fastPortCount + ' × ' + fastConnector + ' · ' + fastSpeed,
      {count:fastPortCount,connector:fastConnector,rows:fastPortCount===4 ? 2 : 1,x:.27,y:0,span:fastPortCount===4 ? .15 : .18},
      name==='CW9800H1' ? 'The 25 GbE interfaces are grouped as three ports in fixed bay 1 and one port in fixed bay 2. Select supported SFP28 modules or cables for the upstream switch.' : undefined),
    dataPorts('1/10 GbE data uplinks', slowPortCount + ' × SFP/SFP+ · 1 or 10 GbE',
      {count:slowPortCount,connector:'SFP+',rows:2,x:.65,y:0,span:slowPortCount===8 ? .33 : .19}),
    servicePort(-.29,.42), redundancyPort(-.10,0,'1/10 GbE SFP/SFP+'), consolePorts(-.71),
    storageUsb(-.50), powerBays(powerNote),
  ]);
}

export const wirelessControllerHardwareModels = [
  originalCompact('C','RJ-45','1/2.5/5/10 GbE'),
  originalCompact('F','SFP+','1 or 10 GbE'),
  controller('C9800-40-K9',
    'Use this 1 RU controller for a midsize deployment with up to 2,000 APs and 32,000 clients. The four built-in uplinks connect to the distribution or data-center network.',
    c9800_40,{widthInches:17.3,depthInches:19.5},[
      dataPorts('Data uplinks','4 × SFP/SFP+ · 1 or 10 GbE',
        {count:4,connector:'SFP+',rows:2,x:.56,y:0,span:.20}),
      servicePort(-.20,.43,'10/100/1000 Ethernet'), redundancyPort(-.01,0,'1 GbE SFP'),
      consolePorts(-.69,0,'Mini-USB'), storageUsb(-.45),
      powerBays('Two hot-swappable rear bays provide power redundancy when both compatible modules are installed.'),
    ]),
  controller('C9800-80-K9',
    'Use this 2 RU controller for large installations with up to 6,000 APs and 64,000 clients. Eight fixed data ports and a pluggable Ethernet Port Adapter bay serve higher-volume campus wireless traffic.',
    c9800_80,{widthInches:17.3,depthInches:20.5,rackUnits:2},[
      dataPorts('Fixed 10 GbE uplinks','6 × SFP+ · 10 GbE',
        {count:6,connector:'SFP+',rows:2,x:.26,y:.46,span:.27}),
      dataPorts('Fixed 1/10 GbE uplinks','2 × SFP/SFP+ · 1 or 10 GbE',
        {count:2,connector:'SFP+',rows:2,x:.56,y:.46,span:.08}),
      component('Optional EPA bay','1 hot-swappable modular Ethernet bay',
        'Use a compatible Ethernet Port Adapter when the design calls for additional 1, 10, 40 or 100 GbE ports. The empty bay comes with a blank panel.',
        {connector:'EPA',role:'expansion',x:.56,y:-.42,span:.43}),
      servicePort(-.36,.48,'10/100/1000 Ethernet'), redundancyPort(-.17,.43,'1 GbE SFP'),
      consolePorts(.82,.38,'Mini-USB'), storageUsb(-.13,-.38),
      powerBays('Two redundant AC or DC modules are accessed from the front in this chassis.',
        {side:'front',x:-.72,rows:2,span:.25}),
    ]),
  controller('CW9800L',
    'Use the compact controller for branch and small-campus deployments. It supports up to 500 APs and 10,000 clients. Use the two SFP+ data ports in wireless controller mode.',
    cw9800L,{widthInches:8.5,depthInches:9.24},[
      dataPorts('Data uplinks','2 × SFP/SFP+ · 1 or 10 GbE',
        {count:2,connector:'SFP+',x:-.36,y:0,span:.26}),
      servicePort(.83,.37), redundancyPort(.83,-.37), consolePorts(.51,0,'Micro-USB',1),
      storageUsb(.15,0,'USB Type-C',1),
      component('Power input','Rear 12 V DC input',
        'Use the specified 110 W adapter or the compatible external redundant supply. Both options feed the single chassis connector.',
        {connector:'DC',role:'power',side:'rear',x:-.48,y:0,span:.12}),
    ]),
  modernRack('CW9800M',{
    purpose:'Use this 1 RU controller for midsize campus deployments with up to 3,000 APs and 32,000 clients. The two 25 GbE uplinks can connect higher-capacity peers while separate 1/10 GbE ports handle other data paths.',
    source:cw9800M,dimensions:{widthInches:17.3,depthInches:18.4},
    slowPortCount:4,fastPortCount:2,fastConnector:'SFP28',fastSpeed:'25 GbE',
    powerNote:'The controller ships with one rear AC supply. A second compatible supply provides redundancy.',
  }),
  modernRack('CW9800H1',{
    purpose:'Use this 1 RU controller for a large campus with up to 6,000 APs and 64,000 clients. Choose H1 when the wired network supports four 25 GbE uplinks alongside eight 1/10 GbE ports.',
    source:cw9800H,dimensions:{widthInches:17.5,depthInches:19.87},
    slowPortCount:8,fastPortCount:4,fastConnector:'SFP28',fastSpeed:'25 GbE',
    powerNote:'Two compatible hot-swappable supplies provide power redundancy. They are serviced from the rear.',
  }),
  modernRack('CW9800H2',{
    purpose:'Use this 1 RU controller for a large campus with up to 6,000 APs and 64,000 clients. Choose H2 when the wired network supports two 40 GbE uplinks alongside eight 1/10 GbE ports.',
    source:cw9800H,dimensions:{widthInches:17.5,depthInches:19.87},
    slowPortCount:8,fastPortCount:2,fastConnector:'QSFP+',fastSpeed:'40 GbE',
    powerNote:'Two compatible hot-swappable supplies provide power redundancy. They are serviced from the rear.',
  }),
];
