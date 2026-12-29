const mg41Source = 'https://documentation.meraki.com/SASE_and_SD-WAN/Cellular/Product_Information/Overviews_and_Datasheets/MG41%2F%2F41E_Datasheet';
const mg51Source = 'https://documentation.meraki.com/SASE_and_SD-WAN/Cellular/Product_Information/Overviews_and_Datasheets/MG51%2F%2F51E_Technical_Specifications';

function part(name, medium, note, bank) {
  return {
    instruction:[name,medium,note],
    bank:{side:'rear',count:1,...bank},
  };
}

function ethernet(rate, power) {
  const medium = 'RJ-45 · ' + rate + ' · ' + power + ' input';
  return [
    part('Port 1 · convertible Ethernet',medium,
      'Connect a downstream router’s WAN interface for the default cellular handoff. In Safe Mode this port can take a wired uplink for setup and diagnostics. Power the MG through either PoE-capable port.',
      {connector:'RJ-45',role:'data',x:-.15,y:-.58,span:.13}),
    part('Port 2 · dedicated LAN handoff',medium,
      'Connect a downstream router’s WAN interface to carry the cellular connection into the site. Use this handoff when port 1 is reserved for diagnostics.',
      {connector:'RJ-45',role:'data',x:.10,y:-.58,span:.13}),
  ];
}

const adapter = part('DC power inlet','12 V DC · external power adapter',
  'Supply power through the approved adapter when the Ethernet link carries data only. The adapter takes priority when both inputs are connected.',
  {connector:'DC',role:'power',x:.36,y:-.58,span:.10});

const simSlots = part('SIM compartment','2 × nano-SIM · 4FF',
  'Install active carrier SIMs in the covered compartment. Choose the primary SIM and use the second for failover where the deployment requires it.',
  {connector:'Nano-SIM',role:'sim',count:2,x:-.57,y:-.58,span:.18});

const reset = part('Factory reset','Recessed button',
  'A factory reset clears the local configuration and interrupts service while the unit starts and retrieves the assigned Dashboard configuration.',
  {connector:'Reset button',role:'button',x:.56,y:-.58,span:.028});

const indicator = part('Cellular and cloud status','Status light',
  'A steady purple light indicates cellular connectivity. A steady orange light means the gateway has power and is still disconnected from Dashboard.',
  {side:'front',connector:'Status LED',role:'indicator',x:0,y:-.75,span:.044});

function antennaPair(edge, y) {
  return part(edge + ' antenna pair','2 × RP-SMA · external cellular antennas',
    'Attach the supported Meraki dipoles or patch antenna leads using the color markings. Plan the antenna position for the serving cellular signal.',
    {connector:'SMA (RP-SMA)',role:'radio',count:2,x:0,y,span:.90});
}

function model(name, purpose, {panelSize,thickness,rate,power,source}, external = false) {
  const parts = [
    ...ethernet(rate,power),simSlots,adapter,reset,indicator,
    ...(external ? [antennaPair('Upper',.95),antennaPair('Lower',-.95)] : []),
  ];
  return {
    parentId:'mg',
    product:{id:name.toLowerCase(),name:'Meraki ' + name,purpose,source},
    path:['Cellular provider','MG gateway','Branch router WAN port','Site network'],
    interfaces:parts.map(({instruction}) => instruction),
    panel:{faceplate:{
      widthInches:panelSize,heightInches:panelSize,depthInches:thickness,mounting:'Wall mount',
      banks:parts.map(({bank}) => bank),
    }},
  };
}

const mg41 = {panelSize:6.61,thickness:1.38,rate:'1 GbE',power:'802.3af PoE',source:mg41Source};
const mg51 = {panelSize:6.81,thickness:1.44,rate:'2.5 GbE',power:'802.3at PoE+',source:mg51Source};

export const merakiCellularHardwareModels = [
  model('MG41','Convert LTE Advanced Pro (Cat 18) to a wired WAN handoff for a branch router. Mount the integrated-antenna gateway where it receives a stable cellular signal.',mg41),
  model('MG41E','Convert LTE Advanced Pro (Cat 18) to a wired WAN handoff where the site calls for external antennas. Connect the four approved antenna leads at the gateway.',mg41,true),
  model('MG51','Provide a 2.5 GbE handoff for a sub-6 GHz 5G NSA connection with LTE fallback. Position the integrated antennas to serve both the LTE anchor and 5G signal.',mg51),
  model('MG51E','Provide a 2.5 GbE handoff for sub-6 GHz 5G NSA with LTE fallback. Use supported external dipoles or patch antennas when the installation needs a separate antenna position.',mg51,true),
];
