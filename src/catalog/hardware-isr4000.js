const installation = 'https://www.cisco.com/c/en/us/td/docs/routers/access/4400/hardware/installation/guide4400-4300/C4400_isr/Overview.html';
const datasheet = 'https://www.cisco.com/c/en/us/products/collateral/routers/4000-series-integrated-services-routers-isr/data_sheet-c78-732542.html';

function connection(name,medium,note,connector,role,x,y,span,details={}) {
  return {
    guide:[name,medium,note],
    bank:{count:1,side:'rear',connector,role,x,y,span,markerScale:.52,...details},
  };
}

function gigabit(index,media,x,y=0,poe=false) {
  const id = 'GE 0/0/' + index;
  if (media==='combo') {
    const power = poe ? ' Supplying power over the copper jack requires the supported onboard PoE option.' : '';
    return connection(id + ' · Combo','RJ-45 or SFP · one Gigabit Ethernet interface',
      'Both connectors share the same IOS XE interface. Check its selected medium before moving the handoff.' + power,
      'RJ-45','data',x,y,.094,{count:2,connectors:['RJ-45','SFP']});
  }
  return media==='fiber'
    ? connection(id + ' · SFP','Dedicated Gigabit Ethernet SFP cage',
      'Use a supported transceiver and match the far-end Ethernet speed and optical medium. This interface has its own port number.',
      'SFP','data',x,y,.060)
    : connection(id + ' · Copper','Dedicated 10/100/1000BASE-T',
      'Connect the branch LAN or a copper handoff. Check the routed interface and its addressing as well as the physical link.',
      'RJ-45','data',x,y,.060);
}

function tenGigabit(x,y) {
  return connection('TE 0/0/4 and TE 0/0/5','2 × 10 Gigabit Ethernet SFP+',
    'Use each cage as its own routed interface. Match the optics and check both the link speed and the provisioned circuit.',
    'SFP+','data',x,y,.14,{count:2});
}

function management(side,x,y) {
  return connection('Dedicated Ethernet management','GE 0 · 10/100/1000BASE-T',
    'Connect to the out-of-band management network. GE 0 is separate from WAN and LAN interfaces such as GE 0/0/0.',
    'RJ-45','management',x,y,.070,{side});
}

function consolePort(side,x,y,variant='mini') {
  if (variant==='shared') {
    return connection('Serial CON/AUX','Shared RJ-45 serial port',
      'Use the local serial console for setup or recovery. There is no dedicated Ethernet management jack or separate USB console on this chassis.',
      'RJ-45','console',x,y,.070,{side});
  }
  const usb = variant==='micro' ? 'Micro-USB' : 'Mini-USB';
  const media = variant==='micro' ? 'RJ-45 serial or USB · Mini-B/Micro-B' : 'RJ-45 serial or Mini-USB';
  return connection('Local console',media,
    'Use the local serial console during commissioning or when the IP management path is unavailable. Check the connector on the installed router before selecting the USB console cable.',
    'RJ-45','console',x,y,.135,{side,count:2,connectors:['RJ-45',usb]});
}

function auxiliary(side,x,y) {
  return connection('AUX serial','RJ-45 auxiliary port',
    'Identify this serial port before connecting a remote console device. It is separate from Ethernet management and the local CON port.',
    'RJ-45','console',x,y,.065,{side});
}

function storage(side,count,x,y,rows=1) {
  return connection('USB storage',count + ' × USB Type-A host',
    'Use a supported storage device for operations such as carrying a software image. The Type-A host port is separate from the serial console.',
    'USB-A','storage',x,y,.066*Math.ceil(count/rows),{side,count,rows});
}

function nim(count,x,y,span) {
  return connection(count + ' NIM bays','Network Interface Module slots',
    'A compatible NIM provides a new port type, such as routed Ethernet, serial WAN, or voice. Check the installed module and its IOS XE interface numbering.',
    'NIM','expansion',x,y,span,{count});
}

function service(count,x,y,span,note) {
  return connection(count === 1 ? 'SM-X bay' : count + ' SM-X bays','Enhanced Service Module positions',
    'Check the chassis, module dimensions, and IOS XE support before choosing a service module. ' + note,
    'SM-X','expansion',x,y,span,{count});
}

function adapter(note,x) {
  return connection('External adapter input','DC input from external power supply',note,'DC','power',x,0,.084);
}

function bezelPower(x,kind) {
  return connection('Single chassis power supply',kind,
    'This chassis uses a single supply. Check the installed power option and the site feed during a replacement or refresh.',
    kind.startsWith('DC') ? 'DC terminal block' : 'AC PSU','power',x,0,.23,{side:'front'});
}

function redundantPower(number,x) {
  return connection('Power supply ' + number,'Field-replaceable chassis supply position',
    'Check the installed AC or DC supply type. A redundant build depends on both installed supplies and the independent site power feeds.',
    'AC or DC PSU','power',x,0,.19,{side:'front'});
}

function indicators(x,y=0) {
  return connection('Bezel status indicators','Chassis and power state',
    'Read the chassis status on the bezel, then check the selected network interface from its own indicators or the console.',
    'LED','indicator',x,y,.08,{side:'front',count:3,markerScale:.42});
}

function model(id,pid,purpose,dimensions,parts,source=installation) {
  return {
    parentId:'isr4000',layout:'router',product:{id,name:'Cisco ' + pid,purpose,source},
    interfaces:parts.map(({guide})=>guide),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

const dimensions4221 = {rackUnits:1,widthInches:12.7,depthInches:10};
const ports4221 = [
  gigabit(0,'combo',-.14),gigabit(1,'copper',.12),nim(2,.66,0,.39),
  consolePort('rear',-.53,0,'shared'),storage('rear',1,-.39,0),
  adapter('Use the model’s supported external supply. Check the adapter and site power independently of the circuit.',-.84),
  indicators(-.77),
];

const dimensions4331 = {rackUnits:1,widthInches:17.25,depthInches:17.25};
function ports4331(power) {
  return [
    gigabit(0,'combo',-.82),gigabit(1,'copper',-.57),gigabit(2,'fiber',-.42),
    nim(2,-.04,0,.32),service(1,.58,0,.44,'This chassis has one single-wide SM-X position.'),
    management('front',-.34,0),consolePort('front',-.84,0),auxiliary('front',-.64,0),storage('front',1,-.48,0),
    bezelPower(.71,power),indicators(.06),
  ];
}

const dimensions4351 = {rackUnits:2,widthInches:17.25,depthInches:18.5};
const ports4351 = [
  gigabit(0,'combo',-.82,-.46,true),gigabit(1,'combo',-.57,-.46,true),gigabit(2,'combo',-.32,-.46),
  nim(3,.50,.46,.47),
  service(2,.49,-.46,.55,'A supported double-wide module can occupy the pair of single-wide positions.'),
  management('rear',-.89,.55),consolePort('rear',-.64,.55),auxiliary('rear',-.41,.55),storage('rear',2,-.21,.55,2),
  bezelPower(.71,'Internal chassis supply'),indicators(-.14),
];

function ports4400(layout) {
  const fourCombo = layout!=='4461';
  const position = layout==='4431' ? -.14 : -.43;
  const parts = [
    gigabit(0,'combo',-.89,position,layout==='4451'),gigabit(1,'combo',-.70,position,layout==='4451'),
    gigabit(2,fourCombo ? 'combo' : 'copper',-.47,position),
    gigabit(3,fourCombo ? 'combo' : 'copper',-.23,position),
  ];
  if (!fourCombo) parts.push(tenGigabit(-.26,-.02));
  parts.push(nim(3,.49,layout==='4431' ? 0 : .47,.50));
  if (layout==='4451') parts.push(service(2,.48,-.46,.55,
    'A supported double-wide module can occupy the pair of single-wide positions.'));
  if (layout==='4461') parts.push(service(3,.49,-.46,.55,
    'The single- or double-wide arrangement and availability of the third position depend on the chassis kit and IOS XE support.'));
  return [...parts,
    management('rear',-.90,.66),consolePort('rear',-.69,.66,layout==='4461' ? 'micro' : 'mini'),
    auxiliary('rear',-.48,.66),storage('rear',2,-.29,.66,2),
    redundantPower(0,-.75),redundantPower(1,.75),indicators(.34),
  ];
}

export const isr4000HardwareModels = [
  model('isr4221','ISR4221/K9','Connect a small branch with two native Gigabit Ethernet interfaces and two NIM bays. Use the shared serial port for local recovery.',
    dimensions4221,ports4221),
  model('isr4221x','ISR4221X/K9','Use the same compact branch connections as the 4221. The 4221X configuration came with 8 GB of DRAM.',
    dimensions4221,ports4221,datasheet),
  model('isr4321','ISR4321/K9','Route between two Gigabit Ethernet handoffs in a compact branch enclosure. This model adds a dedicated Ethernet management connection.',
    {rackUnits:1,widthInches:14.55,depthInches:11.6},[
      gigabit(0,'combo',.00),gigabit(1,'copper',.26),nim(2,.68,0,.36),
      management('rear',-.67,.39),consolePort('rear',-.43,0),auxiliary('rear',-.20,0),storage('rear',1,-.67,-.40),
      adapter('Use the model’s external supply and verify the site feed. Check the power option separately when a supported module serves PoE endpoints.',-.88),
      indicators(-.74),
    ]),
  model('isr4331','ISR4331/K9','Connect a branch to copper or fiber circuits and put the supported service module in its dedicated back-panel bay. This variant shipped with an AC supply.',
    dimensions4331,ports4331('Internal AC supply')),
  model('isr4331-dc','ISR4331-DC/K9','Use the 4331 branching and expansion interfaces on a site with a supported DC feed. This model shipped with a DC supply.',
    dimensions4331,ports4331('DC input · internal DC supply'),datasheet),
  model('isr4351','ISR4351/K9','Terminate three native combo interfaces and expand an installed branch router with three NIMs or two single-wide service modules.',
    dimensions4351,ports4351),
  model('isr4431','ISR4431/K9','Aggregate four Gigabit Ethernet handoffs in 1 RU. Use the NIM bays for expansion and a second supply in a redundant build.',
    {rackUnits:1,widthInches:17.25,depthInches:19.97},ports4400('4431')),
  model('isr4451-x','ISR4451-X/K9','Aggregate four combo Gigabit Ethernet links in a modular branch or headend. Compare the independent power positions and the NIM and SM-X bays.',
    {rackUnits:2,widthInches:17.25,depthInches:18.5},ports4400('4451')),
  model('isr4461','ISR4461/K9','Combine four 1 GbE handoffs with two native 10 GbE SFP+ interfaces. Inspect the three NIM positions and the distinct service module row.',
    {rackUnits:3,widthInches:17.25,depthInches:18.5},ports4400('4461')),
];
