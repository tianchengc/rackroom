const merakiSwitchDocs = 'https://documentation.meraki.com/Switching/MS_-_Switches';
const ms150 = {
  id:'ms150',
  datasheet:merakiSwitchDocs + '/Product_Information/Overviews_and_Datasheets/MS150_Datasheet',
  width:19,
  stackConnector:'QSFP28 stack',
  stackBandwidth:80,
  stackCable:'MA-CBL-100G-1M',
};
const ms350 = {
  id:'ms350',
  datasheet:merakiSwitchDocs + '/Product_Information/Overviews_and_Datasheets/MS350_Datasheet',
  width:19.07,
  stackConnector:'QSFP+ stack',
  stackBandwidth:160,
  stackCable:'MA-CBL-40G-1M',
};

function part(name, medium, note, bank) {
  return {
    instruction:[name,medium,note],
    bank:{side:'front',count:1,...bank},
  };
}

function copper(count, medium, note, position) {
  return part(count + ' ' + medium + ' access ports',note.connection,note.instructions,
    {connector:'RJ-45',role:'data',count,rows:2,...position});
}

function accessPorts({ports,multigig=0,multigigRate,budget,combined,poeSetup=''}) {
  const position = ports === 24
    ? {single:{x:.255,span:.39},gigabit:{x:.112,span:.262},multigig:{x:.516,span:.131}}
    : {single:{x:-.105,span:.745},gigabit:{x:-.385,span:.485},multigig:{x:.400,span:.246}};
  const powerBudget = 'The switch has ' + budget + ' W of shared PoE with its standard power configuration.'
    + (combined ? ' Two supported supplies in Combined Power mode provide up to ' + combined + ' W of shared PoE.' : '');
  const gigabit = copper(ports-multigig,'gigabit',{
    connection:'RJ-45 · 10, 100 or 1000 Mb/s' + (budget ? ' · Up to 30 W per port' : ''),
    instructions:budget
      ? 'Connect phones, cameras, access points or computers to the assigned VLAN. ' + powerBudget
      : 'Connect self-powered Ethernet endpoints to the assigned VLAN.',
  },multigig ? position.gigabit : position.single);
  if (!multigig) return [gigabit];

  return [gigabit,copper(multigig,'multigigabit',{
    connection:'RJ-45 · ' + multigigRate + ' · Up to 60 W per port',
    instructions:'Use ports ' + (ports-multigig+1) + '–' + ports
      + ' for compatible high-speed access points and other devices that need multigigabit Ethernet or up to 60 W of PoE. '
      + powerBudget + poeSetup,
  },position.multigig)];
}

function uplinks(connector) {
  const speed = connector === 'SFP+' ? '1 or 10 GbE' : '1 GbE';
  return part('4 ' + connector + ' uplinks',connector + ' · ' + speed,
    'Connect to distribution or aggregation with a supported module and matching link settings at both ends. Physical stacking uses the numbered connections on the rear.',
    {connector,role:'uplink',count:4,x:.805,y:-.38,span:.139});
}

function stackPorts(family) {
  const name = family.id.toUpperCase();
  return part('Stack ports 1 and 2',family.stackConnector + ' · ' + family.stackBandwidth + ' Gb/s stack bandwidth',
    'Use a supported Meraki stacking cable such as ' + family.stackCable + ' between numbered rear stack ports. Up to eight members from the '
      + name + ' series can form a physical stack. In a ring, each member uses both ports to form two paths around the stack.',
    {side:'rear',connector:family.stackConnector,role:'stack',count:2,x:-.637,y:-.24,span:.166});
}

const localManagement = part('Local management','RJ-45 · dedicated local-status connection',
  'Connect a laptop to reach this switch’s Local Status Page. Each member has its own management IP address, and Dashboard traffic follows the configured management network.',
  {side:'rear',connector:'RJ-45',role:'management',x:-.845,y:-.23,span:.065});

const cloudIndicator = part('Power and cloud status','Front-panel status light',
  'A steady white light means the switch is operational and has checked in to Dashboard. A steady orange light means the switch cannot connect to the Meraki cloud.',
  {connector:'Status LED',role:'indicator',x:-.902,y:.16,span:.027});

function reset(side) {
  return part('Factory reset','Recessed service control',
    'Use the documented restore procedure when replacing or recovering a switch. A factory reset reboots the device and interrupts links.',
    {side,connector:'Reset button',role:'button',x:-.923,y:-.40,span:.029});
}

function model(family, suffix, purpose, depthInches, parts) {
  const id = family.id + '-' + suffix;
  return {
    parentId:family.id,
    product:{id,name:'Meraki ' + id.toUpperCase(),purpose,source:family.datasheet},
    interfaces:parts.map(({instruction}) => instruction),
    panel:{faceplate:{rackUnits:1,heightInches:1.72,widthInches:family.width,depthInches,
      banks:parts.map(({bank}) => bank)}},
  };
}

const ms150Fan = part('Fixed cooling','Rear chassis fan vent',
  'Keep the rear ventilation clear and leave room for the stack cables and power cord.',
  {side:'rear',connector:'Fan vent',role:'vent',x:-.164,span:.15});

const ms150Power = part('Power input','100–240 V AC · fixed internal supply',
  'Connect the region-appropriate AC power cord to the inlet on the right when facing the rear panel.',
  {side:'rear',connector:'IEC C14',role:'power',x:.848,span:.135});

function ms150Model({modelId,ports,budget=0,multigig=0,uplink,purpose}) {
  return model(ms150,modelId,purpose,ports===24 ? 9.84 : 13.38,[
    ...accessPorts({ports,multigig,multigigRate:'100 Mb/s, 1, 2.5 or 5 GbE',budget}),
    uplinks(uplink),cloudIndicator,reset('front'),localManagement,stackPorts(ms150),ms150Fan,ms150Power,
  ]);
}

const ms150Models = [
  {modelId:'24t-4g',ports:24,uplink:'SFP',
    purpose:'Connect 24 self-powered office devices and attach the closet to a gigabit distribution network.'},
  {modelId:'24p-4g',ports:24,budget:370,uplink:'SFP',
    purpose:'Power a small closet of phones and cameras with 370 W of shared PoE and gigabit uplinks.'},
  {modelId:'24t-4x',ports:24,uplink:'SFP+',
    purpose:'Connect 24 self-powered endpoints and use 10 GbE upstream links where the closet needs more capacity.'},
  {modelId:'24p-4x',ports:24,budget:370,uplink:'SFP+',
    purpose:'Connect and power phones, cameras and access points with 370 W of shared PoE. Use 10 GbE uplinks and build a physical stack in a wiring closet.'},
  {modelId:'24mp-4x',ports:24,budget:370,multigig:8,uplink:'SFP+',
    purpose:'Give eight access points or specialty endpoints up to 5 GbE and 60 W per port, with 370 W of shared PoE.'},
  {modelId:'48t-4g',ports:48,uplink:'SFP',
    purpose:'Terminate 48 copper runs for self-powered office endpoints with four gigabit upstream connections.'},
  {modelId:'48lp-4g',ports:48,budget:370,uplink:'SFP',
    purpose:'Build a dense closet with a mix of self-powered and PoE endpoints, 370 W of shared PoE and gigabit uplinks.'},
  {modelId:'48fp-4g',ports:48,budget:740,uplink:'SFP',
    purpose:'Serve a dense mix of phones and cameras using 740 W of shared PoE and gigabit uplinks.'},
  {modelId:'48t-4x',ports:48,uplink:'SFP+',
    purpose:'Connect 48 self-powered endpoints and use the 10 GbE uplinks to reach campus distribution.'},
  {modelId:'48lp-4x',ports:48,budget:370,uplink:'SFP+',
    purpose:'Mix powered and self-powered devices in a 48-port closet with 370 W of shared PoE and 10 GbE uplinks.'},
  {modelId:'48fp-4x',ports:48,budget:740,uplink:'SFP+',
    purpose:'Power a dense set of cameras, phones and access points using 740 W of shared PoE and 10 GbE uplinks.'},
  {modelId:'48mp-4x',ports:48,budget:740,multigig:16,uplink:'SFP+',
    purpose:'Serve a high-density access layer with 16 multigigabit ports and 740 W of shared PoE for faster access points.'},
];

const psuPids = {250:'MA-PWR-250WAC',640:'MA-PWR-640WAC',1025:'MA-PWR-1025WAC'};

function ms350PowerSlot(number, watts, budget, combined) {
  const medium = watts + ' W AC · ' + psuPids[watts];
  const note = number === 1
    ? 'The switch ships with a field-replaceable AC power supply in the right-hand bay when viewed from the rear.'
      + (budget ? ' The standard configuration supplies up to ' + budget + ' W of shared PoE.' : '')
    : 'The left-hand bay accepts an optional second compatible supply. Use Redundant Power mode for supply failover.'
      + (combined ? ' Combined Power mode raises the shared PoE budget to ' + combined + ' W across both supplies.' : '');
  return part('Power supply slot ' + number,medium,note,
    {side:'rear',connector:'Power supply bay',role:'power',x:number === 1 ? .762 : .272,span:.215});
}

const ms350Fans = part('Fan modules','2 field-replaceable fans',
  'Leave the rear intake and exhaust path clear. Follow the model’s service instructions when replacing a fan module.',
  {side:'rear',connector:'Fan module',role:'expansion',count:2,x:-.246,span:.218});

function ms350Model({modelId,ports,budget=0,combined,multigig=0,watts,depth=18.85,purpose}) {
  const poeSetup = ' For 45 or 60 W output on the multigigabit ports, run the latest firmware and request the required configuration from Meraki Support.';
  return model(ms350,modelId,purpose,depth,[
    ...accessPorts({ports,multigig,multigigRate:'100 Mb/s, 1, 2.5, 5 or 10 GbE',budget,combined,poeSetup}),
    uplinks('SFP+'),cloudIndicator,reset('rear'),localManagement,stackPorts(ms350),ms350Fans,
    ms350PowerSlot(2,watts,budget,combined),ms350PowerSlot(1,watts,budget,combined),
  ]);
}

const ms350Models = [
  {modelId:'24',ports:24,watts:250,
    purpose:'Connect 24 self-powered endpoints in a campus closet with 10 GbE uplinks and an optional redundant AC supply.'},
  {modelId:'24p',ports:24,budget:370,combined:720,watts:640,
    purpose:'Power phones, cameras and access points in a smaller closet. Add a second compatible supply for redundancy or extra PoE capacity.'},
  {modelId:'24x',ports:24,budget:740,combined:1440,multigig:8,watts:1025,depth:20.32,
    purpose:'Connect eight multigigabit endpoints at up to 10 GbE with up to 60 W per port alongside 16 gigabit access links.'},
  {modelId:'48',ports:48,watts:250,
    purpose:'Terminate 48 self-powered endpoints and use dedicated rear stack links to join other MS350 members in the same closet.'},
  {modelId:'48lp',ports:48,budget:370,combined:740,watts:640,
    purpose:'Bring 48 copper runs into a closet with 370 W of shared PoE from the standard supply and 10 GbE upstream capacity.'},
  {modelId:'48fp',ports:48,budget:740,combined:1440,watts:1025,depth:20.32,
    purpose:'Support higher-density phones, cameras or access points with 740 W of shared PoE from the standard supply.'},
];

export const merakiCampusSwitchModels = [
  ...ms150Models.map(ms150Model),
  ...ms350Models.map(ms350Model),
];
