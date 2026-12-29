const installationGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/wireless-wan/Cisco-Catalyst-Cellular-Gateways/b-cisco-catalyst-cellular-gateways-hig/m-overview-Cisco-catalyst-cellular-gateway.html';

function part(name,medium,note,placement) {
  return {
    interface:[name,medium,note],
    bank:{side:'front',count:1,...placement},
  };
}

function antennaPair(name,side) {
  return part(name,'2 × SMA · external cellular dipoles',
    'Connect the supported antennas to both pairs for 4 × 4 MIMO. Place the gateway where it can receive a reliable cellular signal.',
    {side,connector:'SMA',role:'antenna',count:2,x:0,span:.93,antennaSpread:.87});
}

function gateway(name,purpose,hasGps) {
  const parts = [
    part('Ethernet handoff','RJ-45 · multigigabit Ethernet',
      'Connect to the branch router’s WAN interface. Cisco’s deployment guidance describes 2.5 Gb/s operation with fallback to 1 Gb/s. The data sheet also lists 10 Gb/s, so confirm the negotiated rate. A PoE-capable unit can take 802.3at power through this jack.',
      {connector:'RJ-45',role:'data',x:-.46,span:.111}),
    part('DC power input','4-pin · 12 V DC, 2.5 A',
      'Use the supplied AC-to-DC adapter. A unit marked for PoE can use a PoE+ source or supported injector instead.',
      {connector:'4-pin DC',role:'power',x:-.72,span:.10,moduleHeight:.52}),
    part('SIM compartment','SIM 0 and SIM 1 · two micro-SIMs (3FF)',
      'Install carrier-provisioned SIMs under the cover. One SIM is active at a time, and a second can be configured as standby.',
      {connector:'Micro-SIM cover',role:'sim',x:hasGps ? .02 : -.14,span:.16}),
    part('Reset button','Recessed reset',
      'Identify the reset control beside the SIM cover before troubleshooting.',
      {connector:'Reset button',role:'button',x:.28,span:.026}),
    part('AUX connector','RJ-45 auxiliary',
      'Identify the auxiliary connector beside the local serial console.',
      {connector:'RJ-45',role:'peripheral',x:.50,span:.10}),
    part('Local serial console','RJ-45 serial',
      'Attach a serial console cable for local setup and recovery.',
      {connector:'RJ-45',role:'console',x:.73,span:.10}),
    antennaPair('Front cellular antenna pair','front'),
    antennaPair('Rear cellular antenna pair','rear'),
  ];
  if (hasGps) {
    parts.push(
      part('GPS antenna connector','SMA · GPS',
        'Attach a compatible external GPS antenna for location services. This is separate from the four cellular antenna connections.',
        {connector:'SMA',role:'radio',x:-.23,span:.065}),
      part('Cellular status','Tricolor status LED',
        'Use the indicator to check gateway startup, cellular signal and Ethernet status.',
        {side:'rear',connector:'LED',role:'indicator',x:.02,span:.04}),
    );
  } else {
    parts.push(
      part('4G status','4G status LED',
        'Use the 4G indicator to identify LTE operation and cellular signal status.',
        {side:'rear',connector:'LED',role:'indicator',x:-.09,span:.036}),
      part('5G status','5G status LED',
        'Use the 5G indicator to identify 5G operation and cellular signal status.',
        {side:'rear',connector:'LED',role:'indicator',x:.09,span:.036}),
    );
  }
  return {
    parentId:'series-routers-catalyst-cellular-gateways',
    product:{id:name.toLowerCase(),name,purpose,source:installationGuide},
    path:['Cellular provider','Catalyst Cellular Gateway','Branch router WAN interface','Branch network'],
    interfaces:parts.map(({interface:detail}) => detail),
    panel:{faceplate:{
      widthInches:7.6,depthInches:7.6,heightInches:1.5,mounting:'Desktop or wall mount',
      banks:parts.map(({bank}) => bank),
    }},
  };
}

export const catalystCellularModels = [
  gateway('CG418-E','Deliver LTE Advanced Pro (Cat 18) over Ethernet to a branch router for primary or backup WAN service.',true),
  gateway('CG522-E','Deliver sub-6 GHz 5G over Ethernet to a branch router. Use LTE fallback where 5G coverage is unavailable.',false),
];
