const sheets = {
  ie3100:'https://www.cisco.com/c/en/us/products/collateral/networking/industrial-switches/catalyst-ie3100-rugged-series/catalyst-ie3100-rugged-series-ds.html',
  ie3100h:'https://www.cisco.com/c/en/us/products/collateral/networking/industrial-switches/catalyst-ie3100-heavy-duty-series/catalyst-ie3100-heavy-duty-series-ds.html',
  ie3200:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-ie3200-rugged-series/cat-ie3200-rugged-series-ds.html',
  ie3300:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-ie3300-rugged-series/catalyst-ie3300-rugged-series-ds.html',
  ie3400:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-ie3400-rugged-series/cat-ie3400-rugged-series-ds.html',
  ie3400h:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-ie3400-heavy-duty-series/datasheet-c78-742313.html',
};

function part(label, medium, note, geometry) {
  return {interface:[label,medium,note],bank:{side:'front',count:1,...geometry}};
}

function model(parentId,name,purpose,source,[heightInches,widthInches,depthInches],mounting,parts) {
  return {
    parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    layout:'switch',
    interfaces:parts.map(({interface:connection})=>connection),
    panel:{faceplate:{
      heightInches,widthInches,depthInches,mounting,
      banks:parts.map(({bank})=>bank),
    }},
  };
}

const powerBlock = part('DC power inputs','2 independent DC input connectors',
  'DC-A and DC-B power the switch from external DC feeds. Use the specified supplies and size them for the switch and any endpoint PoE load.',
  {connector:'Terminal block',role:'power',count:2,rows:2,x:.64,y:.66,span:.28});

const alarmBlock = part('Alarm contacts','2 dry-contact inputs and 1 Form-C relay output',
  'Use the industrial alarm terminals for an input sensor or a switch status signal. Ethernet traffic uses the data ports.',
  {connector:'Terminal block',role:'alarm',x:.64,y:-.76,span:.28});

const serial = part('Serial console','RJ-45 · RS-232',
  'Use the serial console cable for local configuration and troubleshooting. An Ethernet cable on a data port serves a different function.',
  {connector:'RJ-45',role:'console',x:.64,y:.18,span:.24});

function usbConsole(variant) {
  return part('USB console',variant,
    'Use the USB terminal connection for local access. Check which console connection is active before troubleshooting a silent terminal.',
    {connector:variant,role:'console',x:.64,y:-.03,span:.24});
}

const sdSlot = part('Removable storage','Optional SD card',
  'Use a supported SD card for the platform’s configured image or file operations.',
  {connector:'SD card',role:'storage',x:.64,y:-.38,span:.26});

const expansion = part('Side expansion interface','Optional Catalyst IE expansion module',
  'Choose an expansion module supported by the base switch and software release. Additional Ethernet or PoE ports depend on the installed module and power design.',
  {connector:'Expansion module',role:'expansion',side:'right',x:0,y:0,span:.58});

function copper(count, {label='Copper downlinks',power='',budget='',x=-.4,y=-.24,span=.48,rows=Math.ceil(count/2)} = {}) {
  const note = power
    ? 'Connect and power compatible industrial endpoints. ' + budget + ' Check the external DC supply and the release-specific PoE table for the planned load.'
    : 'Connect PLCs, HMIs or another Ethernet device on the assigned VLAN. A powered endpoint needs its approved external supply.';
  return part(label,count + ' × RJ-45 · 10/100/1000 Mbps' + (power ? ' · ' + power : ''),note,
    {count,rows,connector:'RJ-45',role:'data',x,y,span});
}

function uplinks(count,{fast=false,combo=false,x=-.40,y=.68,span=.46} = {}) {
  return part(combo ? 'Combo uplinks · optical cages' : 'Optical uplinks',
    count + ' × ' + (fast ? 'SFP+ · 1/10 GbE' : 'SFP · up to 1 GbE'),
    (combo ? 'Each optical cage shares its uplink number with the corresponding copper jack. One medium forwards at a time. ' : '') +
    'Use a compatible industrial-rated transceiver, and match both ends for rate, fiber and reach.',
    {count,rows:count>2 ? 2 : 1,connector:fast ? 'SFP+' : 'SFP',role:'data',x,y,span});
}

function comboCopper() {
  return part('Combo uplinks · copper jacks','2 × RJ-45 · up to 1 GbE',
    'Use the copper jack or the matching optical cage for each logical uplink. The available attachment points provide a media choice for two uplinks.',
    {count:2,connector:'RJ-45',role:'data',x:-.40,y:.34,span:.46});
}

function rugged3100({name,purpose,dimensions,ports,poe,highPower=0,budget='',optical=2,combo=false}) {
  const downlinks = highPower
    ? [
      copper(ports-highPower,{label:'PoE+ downlinks',power:'PoE / PoE+',budget,x:-.66,span:.22,rows:ports-highPower}),
      copper(highPower,{label:'4PPoE downlinks',power:'4PPoE · up to 90 W per port',budget,x:-.10,y:-.48,span:.22,rows:highPower}),
    ]
    : [copper(ports,{power:poe,budget,rows:ports===18 ? 9 : Math.ceil(ports/2)})];
  return model('ie3100',name,purpose,sheets.ie3100,dimensions,'DIN rail',[
    ...downlinks,
    uplinks(optical,{combo}),
    ...(combo ? [comboCopper()] : []),
    powerBlock,serial,usbConsole('Micro-USB Type B'),sdSlot,alarmBlock,
  ]);
}

const ie3100 = [
  rugged3100({
    name:'IE-3100-4T2S-E', purpose:'Attach up to four copper Ethernet devices in a small control cabinet, with two fixed fiber uplink cages.',
    dimensions:[5,2.55,4.37], ports:4,
  }),
  rugged3100({
    name:'IE-3100-8T2C-E', purpose:'Attach eight copper Ethernet devices and choose copper or optics independently for each of the two combo uplinks.',
    dimensions:[5,3,4.37], ports:8, combo:true,
  }),
  rugged3100({
    name:'IE-3100-8T4S-E', purpose:'Use four optical uplinks where a compact switch must serve multiple fiber paths alongside eight copper devices.',
    dimensions:[5,3,4.37], ports:8, optical:4,
  }),
  rugged3100({
    name:'IE-3100-18T2C-E', purpose:'Provide 18 copper downlinks for a dense cabinet. The two combo uplinks give a choice of copper or optical media.',
    dimensions:[5,4.3,5.12], ports:18, combo:true,
  }),
  rugged3100({
    name:'IE-3100-18T2C-CC-E', purpose:'Use the conformal-coated 18-port model where the cabinet design calls for added protection against moisture or contaminants.',
    dimensions:[5,4.3,5.12], ports:18, combo:true,
  }),
  rugged3100({
    name:'IE-3100-4P2S-E', purpose:'Power up to four compatible devices, such as industrial access points or cameras, in a compact cabinet.',
    dimensions:[5,2.55,5.12], ports:4, poe:'PoE / PoE+',budget:'The specified chassis budget is 120 W.',
  }),
  rugged3100({
    name:'IE-3100-8P2C-E', purpose:'Power up to eight compatible devices and choose the uplink medium independently for each combo port.',
    dimensions:[5,3,5.12], ports:8, poe:'PoE / PoE+',budget:'The specified chassis budget is 240 W.',combo:true,
  }),
  rugged3100({
    name:'IE-3100-3P1U2S-E', purpose:'Connect three PoE+ endpoints and a higher-power 4PPoE endpoint using separate downlink groups.',
    dimensions:[5,2.55,5.12], ports:4, highPower:1,budget:'The groups share a 120 W chassis budget.',
  }),
  rugged3100({
    name:'IE-3100-6P2U2C-E', purpose:'Connect six PoE+ endpoints and up to two higher-power 4PPoE endpoints. Allocate the shared power budget across the cabinet.',
    dimensions:[5,3,5.12], ports:8, highPower:2,budget:'The groups share a 240 W chassis budget.',combo:true,
  }),
  rugged3100({
    name:'IE-3105-8T2C-E', purpose:'Use eight copper downlinks and two combo uplinks where the design calls for a supported FPGA data path.',
    dimensions:[5,3,5.12], ports:8, combo:true,
  }),
  rugged3100({
    name:'IE-3105-18T2C-E', purpose:'Use 18 copper downlinks and two combo uplinks in dense cabinets that need a supported FPGA data path.',
    dimensions:[5,4.3,5.12], ports:18, combo:true,
  }),
];

function modularDIN(parentId,name,purpose,width,{fast=false,poe='',budget='',modular=true} = {}) {
  return model(parentId,name,purpose,sheets[parentId],[6,width,5.3],'DIN rail',[
    copper(8,{power:poe,budget}),
    uplinks(2,{fast}),
    powerBlock,serial,usbConsole('Mini-USB Type B'),
    part('USB storage','USB 2.0',
      'Use supported USB media for switch images or configuration transfers.',
      {connector:'USB Type A',role:'storage',x:.64,y:-.23,span:.25}),
    sdSlot,alarmBlock,
    ...(modular ? [expansion] : []),
  ]);
}

// The -A suffix selects a Network Advantage entitlement on the same IE3300 and IE3400 hardware.
const modularProfiles = [
  modularDIN('ie3200','IE-3200-8T2S-E',
    'Use a fixed 10-port cabinet switch for copper devices with separate power and two optical uplinks.',3.6,{modular:false}),
  modularDIN('ie3200','IE-3200-8P2S-E',
    'Use a fixed 10-port switch for cabinet devices that need Gigabit Ethernet and PoE or PoE+.',3.6,
    {modular:false,poe:'PoE / PoE+',budget:'The specified base budget is 240 W.'}),
  modularDIN('ie3300','IE-3300-8T2S-E',
    'Connect eight devices with separate power and use two optical uplinks. Add a compatible side module if the cabinet needs more ports.',3.6),
  modularDIN('ie3300','IE-3300-8P2S-E',
    'Connect and power industrial endpoints on the base switch, then choose a supported expansion module for the required port mix.',3.6,
    {poe:'PoE / PoE+',budget:'Cisco lists 240 W for the base switch and up to 360 W with a supported module.'}),
  modularDIN('ie3300','IE-3300-8T2X-E',
    'Use faster fiber uplinks for a cabinet with eight Gigabit copper endpoints, such as a cell with multiple high-bandwidth flows.',3.8,{fast:true}),
  modularDIN('ie3300','IE-3300-8U2X-E',
    'Combine higher-power camera or access point connections with two 10 GbE uplink cages. Check the base and expansion power limits separately.',4.4,
    {fast:true,poe:'IEEE 802.3bt Type 3',budget:'The eight base ports can share up to 480 W under the documented power conditions.'}),
  modularDIN('ie3400','IE-3400-8T2S-E',
    'Use the modular IE3400 base switch to connect OT devices with separate power. Check module and software support for the chosen segmentation features.',3.6),
  modularDIN('ie3400','IE-3400-8P2S-E',
    'Power industrial endpoints and extend the base switch with a supported module. Plan segmentation and power availability for the installed combination.',4.4,
    {poe:'PoE / PoE+',budget:'Cisco lists 240 W for the base switch and up to 480 W with a supported module.'}),
];

function sealedPorts(count,gigabit,{x,y,span}) {
  const connector = 'M12 ' + (gigabit ? 'X-coded' : 'D-coded');
  return part(gigabit ? 'Gigabit Ethernet ports' : 'Fast Ethernet ports',
    count + ' × ' + connector + ' · ' + (gigabit ? '10/100/1000' : '10/100') + ' Mbps',
    'Connect a compatible sealed copper Ethernet cable. Match the keyed connector, link rate and installation requirements to the device on the far end.',
    {count,rows:Math.min(8,count),connector,role:'data',x,y,span});
}

function sealedConsole(x,y) {
  return part('Management console','M12 A-coded serial',
    'Use the supported A-coded console cable for local configuration. Network devices connect to the keyed Ethernet ports.',
    {connector:'M12 A-coded',role:'console',x,y,span:.14});
}

function sealedPower(connector,x,y) {
  return part('DC power input',connector + ' · single DC feed',
    'Supply power through the specified sealed DC connector. Verify the approved supply, cable and enclosure requirements in the installation guide.',
    {connector,role:'power',x,y,span:.16});
}

const ie3100HeavyDuty = [
  model('ie3100','IE-3100H-6FT2T-E',
    'Use this wall-mounted sealed switch where six Fast Ethernet field connections share a cell with two Gigabit paths.',
    sheets.ie3100h,[7.90,2.71,2.35],'Wall mount',[
      sealedPorts(6,false,{x:-.39,y:.24,span:.29}),
      sealedPorts(2,true,{x:-.39,y:-.68,span:.29}),
      sealedConsole(.53,.53),sealedPower('M12 L-coded',.53,-.66),
    ]),
  model('ie3100','IE-3100H-8T-E',
    'Use eight sealed Gigabit Ethernet connections on a wall-mounted industrial access switch.',
    sheets.ie3100h,[7.90,2.71,2.33],'Wall mount',[
      sealedPorts(8,true,{x:-.39,y:0,span:.29}),
      sealedConsole(.53,.53),sealedPower('M12 L-coded',.53,-.66),
    ]),
];

// The -A ordering options use the same wall-mount chassis with a different license.
const ie3400HeavyDuty = [[8,7.90],[16,10.90],[24,13.90]].flatMap(([count,width]) => [false,true].map(gigabit => {
  const name = 'IE-3400H-' + count + (gigabit ? 'T' : 'FT') + '-E';
  return model('ie3400',name,
    'Connect ' + count + ' ' + (gigabit ? 'Gigabit' : 'Fast') + ' Ethernet devices using sealed M12 ports on this wall-mounted industrial switch.',
    sheets.ie3400h,[9.58,width,3.15],'Wall mount',[
      sealedPorts(count,gigabit,{x:.32,y:.07,span:count===8 ? .24 : .50}),
      sealedConsole(-.62,.52),sealedPower('Mini-Change',-.39,-.74),
      part('Alarm connection','M12 A-coded · alarm input and relay output',
        'Use the sealed alarm connection for industrial status signaling. Check the device’s specified alarm ratings.',
        {connector:'M12 A-coded',role:'alarm',x:-.62,y:.15,span:.13}),
    ]);
}));

export const industrialHardwareModels = [
  ...ie3100,
  ...ie3100HeavyDuty,
  ...modularProfiles,
  ...ie3400HeavyDuty,
];
