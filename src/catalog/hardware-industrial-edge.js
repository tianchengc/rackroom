const installation1101 = 'https://www.cisco.com/c/en/us/td/docs/IIOT/routers/ir1101/hw-install-guide/b-ir1101-hig/m-product-overview.html';
const installation1800 = 'https://www.cisco.com/c/en/us/td/docs/IIOT/routers/IR1800/hw-install-guide/b-ir1800-hig/m-pview.html';

function part(name,medium,note,placement) {
  return {
    interface:[name,medium,note],
    bank:{side:'front',count:1,...placement},
  };
}

function model(parentId,name,purpose,source,dimensions,parts) {
  return {
    parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    interfaces:parts.map(({interface:detail}) => detail),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank}) => bank)}},
  };
}

function lan(rate,note,placement) {
  return part('LAN switch ports','4 × RJ-45 · ' + rate,note,
    {connector:'RJ-45',role:'data',count:4,rows:2,...placement});
}

function comboWan(x,copperY,opticalY,span) {
  return [
    part('Combo WAN copper jack','RJ-45 · 10/100/1000 Mb/s',
      'Connect a copper WAN handoff. The RJ-45 jack and SFP cage share a single routed interface. Select one medium for that connection.',
      {connector:'RJ-45',role:'data',x,y:copperY,span}),
    part('Combo WAN optical cage','SFP · 100BASE-FX or 1000BASE-X',
      'Use a supported industrial-rated SFP for the fiber WAN handoff. The optical cage shares its routed interface with the copper WAN jack.',
      {connector:'SFP',role:'data',x,y:opticalY,span}),
  ];
}

function consolePort(connector,x,y,span) {
  return part('Local USB console',connector,
    'Connect a console cable for local IOS XE configuration and recovery.',
    {connector,role:'console',x,y,span});
}

function usbHost(x,y,span) {
  return part('USB host','USB 2.0 Type-A',
    'Connect supported USB storage for local maintenance.',
    {connector:'USB Type-A',role:'storage',x,y,span});
}

function serial(name,standard,x,y,span) {
  return part(name,'RJ-45 · ' + standard,
    'Connect compatible serial equipment, such as an industrial controller, using the matching serial mode and cable pinout.',
    {connector:'RJ-45',role:'peripheral',x,y,span});
}

function reset(x,y) {
  return part('Reset button','Recessed control',
    'Locate the reset control before performing the documented factory reset procedure.',
    {connector:'Reset button',role:'button',x,y,span:.032});
}

function expansion(name,medium,note,connector,placement) {
  return part(name,medium,note,{connector,role:'expansion',...placement});
}

function cellularSlot(name,x,y,span,side='front') {
  return expansion(name,'Optional cellular Pluggable Interface Module',
    'Fit a supported LTE or 5G PIM for a cellular WAN path. The installed module provides the radio, SIM slots and antenna connectors.',
    'PIM',{side,x,y,span,moduleHeight:side === 'rear' ? .72 : .32});
}

const ir1101Dimensions = {heightInches:2.36,widthInches:5.22,depthInches:4.92,mounting:'DIN rail'};
const ir1800Dimensions = {heightInches:2.20,widthInches:11.04,depthInches:8.06,mounting:'Panel mount'};
const localLanNote = 'Connect industrial endpoints or an access switch on the configured LAN.';

function compactRouter() {
  return model('ir1101','IR1101-K9',
    'Connect a small cabinet or remote industrial site over copper or fiber WAN, with Fast Ethernet LAN and optional cellular backup.',
    installation1101,ir1101Dimensions,[
      lan('10/100 Mb/s',localLanNote,{x:.04,y:.10,span:.32}),
      ...comboWan(.62,.51,-.01,.20),
      part('DC input and alarm','4-pin terminal block · 9.6–60 V DC',
        'Power the router from the field DC supply. The same terminal block carries a separate alarm input and reference.',
        {connector:'Terminal block',role:'power',x:-.58,y:.58,span:.27}),
      usbHost(-.24,.62,.12),
      serial('Serial S0','RS-232 DTE',-.52,-.04,.16),
      consolePort('Mini-USB Type-B',-.52,-.58,.15),
      reset(-.80,-.46),
      cellularSlot('Optional cellular bay',.52,-.60,.32),
      part('Chassis earth ground','Grounding point',
        'Locate the cabinet equipment grounding connection on the chassis. A supported external expansion module can add more interfaces.',
        {side:'left',connector:'Ground lug',role:'ground',x:.48,y:-.18,span:.12}),
    ]);
}

function vehicleRouter(name,purpose,{secondModem=true,secondSerial=true,poe=false,ignitionSignal=false}={}) {
  const powerNote = 'Use the approved vehicle harness for chassis power and CAN bus. The router can infer ignition state from supply voltage.';
  const lanNote = poe
    ? localLanNote + ' The four switched ports share 30.8 W of 802.3af/at PoE or PoE+ budget.'
    : localLanNote;
  const parts = [
    lan('10/100/1000 Mb/s',lanNote,{x:.42,y:.10,span:.22}),
    ...comboWan(.78,.50,-.45,.13),
    part('Vehicle power and CAN bus','4-pin Molex Mini-Fit · 9–36 V DC',
      powerNote,{connector:'4-pin power/CAN',role:'power',x:-.81,y:.39,span:.16,moduleHeight:.41}),
    usbHost(-.54,.53,.095),
    consolePort('Micro-USB Type-B',-.34,.53,.095),
    serial('Serial S0','RS-232 DTE',-.09,.42,.095),
    reset(-.34,-.02),
    expansion('Optional Wi-Fi module bay','1 × rear Wireless Interface Module',
      'Fit a supported Wi-Fi 6 WIM for local wireless access or a workgroup bridge. Its antenna connections are on the module.',
      'WIM',{side:'rear',x:-.64,span:.26,moduleHeight:.72}),
    cellularSlot('Optional cellular bay 1',-.10,0,.23,'rear'),
  ];
  if (secondModem) parts.push(cellularSlot('Optional cellular bay 2',.49,0,.23,'rear'));
  if (secondSerial) {
    parts.push(serial('Serial S1',ignitionSignal ? 'RS-232 DCE / RS-422 / RS-485' : 'RS-232 DCE',.11,.42,.095));
  }
  if (poe) {
    parts.push(
      expansion('Optional GNSS and dead reckoning','1 × IRM-GNSS-ADR bay',
        'Fit the automotive dead reckoning module for more accurate positioning when GNSS coverage is interrupted.',
        'GNSS module bay',{x:-.32,y:-.62,span:.19,moduleHeight:.38}),
      expansion('Optional industrial storage','1 × IRM-SSD-100G bay',
        'Fit the supported industrial SSD when the application requires local storage.',
        'SSD module bay',{x:-.04,y:-.62,span:.17,moduleHeight:.38}),
    );
  }
  if (ignitionSignal) {
    parts.push(part('Digital I/O and ignition input','6-pin connector · 4 digital I/O signals and ignition sense',
      'Connect compatible external signals or use the dedicated ignition input to control the router’s vehicle power-management timers.',
      {connector:'Terminal block',role:'alarm',x:-.76,y:-.52,span:.18}));
  }
  return model('ir1800',name,purpose,installation1800,ir1800Dimensions,parts);
}

export const industrialEdgeModels = [
  compactRouter(),
  vehicleRouter('IR1821-K9',
    'Identify an installed fleet router with one cellular module bay, one Wi-Fi bay and one serial device port.',
    {secondModem:false,secondSerial:false}),
  vehicleRouter('IR1831-K9',
    'Identify an installed fleet router with two optional cellular modules and two RS-232 serial ports.',
  ),
  vehicleRouter('IR1833-K9',
    'Connect a fleet or field site with two optional cellular modules, powered LAN endpoints, and bays for positioning and storage.',
    {poe:true}),
  vehicleRouter('IR1835-K9',
    'Connect a fleet or field site that also needs discrete ignition sensing, digital I/O, or a selectable industrial serial interface.',
    {poe:true,ignitionSignal:true}),
];
