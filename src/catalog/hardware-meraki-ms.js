const ms130Data = 'https://documentation.meraki.com/Switching/MS_-_Switches/Product_Information/Overviews_and_Datasheets/MS130_Datasheet';
const ms130rData = 'https://documentation.meraki.com/Switching/MS_-_Switches/Product_Information/Overviews_and_Datasheets/MS130R_Datasheet';

function part(name, medium, note, bank) {
  return {
    instruction:[name,medium,note],
    bank:{side:'front',count:1,...bank},
  };
}

function copper(count, speed, budget, position, budgetNote = '') {
  const rate = speed===2.5 ? '100 Mb/s, 1 or 2.5 Gb/s' : '10, 100 or 1000 Mb/s';
  const poe = budget ? ' · PoE+ up to 30 W per port' : '';
  const note = budget
    ? 'Connect and power compatible access points, phones or cameras on the configured VLAN. Powered devices share up to ' + budget + ' W across the switch.' + budgetNote
    : 'Connect wired endpoints on their assigned VLANs. Use separate power for equipment that needs it.';
  return part(count + (speed===2.5 ? ' multigigabit access ports' : ' gigabit access ports'),
    'RJ-45 · ' + rate + poe,note,{connector:'RJ-45',role:'data',count,...position});
}

function uplinks(count, connector, position) {
  const speed = connector==='SFP+' ? '1 or 10 GbE' : '1 GbE';
  const note = connector==='SFP+'
    ? 'Connect the upstream switch with a supported module or direct-attach cable. Match speed and reach at the far end.'
    : 'Connect the upstream switch with a supported 1 GbE module. Check the transceiver and link media at both ends.';
  return part(count + ' ' + connector + ' uplinks',connector + ' · ' + speed,note,
    {connector,role:'uplink',count,...position});
}

function rearPower(voltage, x = .72) {
  return part('Power input',voltage ? voltage + ' DC · external power adapter' : '100–240 V AC · fixed internal supply',
    voltage ? 'Use the supported external adapter for this model.' : 'Connect the region-appropriate AC power cord to the rear inlet.',
    {side:'rear',connector:voltage ? 'DC' : 'AC',role:'power',x,span:.12});
}

const localManagement = part('Local management', 'RJ-45 · dedicated local-status connection',
  'Connect a laptop using DHCP to reach the switch’s Local Status Page. Dashboard check-in follows a switching uplink over the management VLAN.',
  {side:'rear',connector:'RJ-45',role:'management',x:-.72,span:.066});

const cloudIndicator = part('Power and cloud status','Front-panel status light',
  'A steady white light means the switch is operational and connected to the cloud. A steady orange light means the cloud is unreachable.',
  {connector:'Status LED',role:'indicator',x:-.89,y:.45,span:.037});

const factoryReset = part('Factory reset','Recessed service control',
  'Use the documented recovery procedure when needed. A reset reboots the switch and interrupts the links.',
  {connector:'Reset button',role:'button',x:-.89,y:-.39,span:.025});

function model(name, purpose, dimensions, parts, source = ms130Data) {
  return {
    parentId:'ms130',
    product:{id:name.toLowerCase(),name:'Meraki ' + name,purpose,source},
    interfaces:parts.map(({instruction}) => instruction),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank}) => bank)}},
  };
}

const lowDesktop = {heightInches:1.1,widthInches:8.74,depthInches:6,mounting:'Wall mount'};
const tallDesktop = {heightInches:1.75,widthInches:9,depthInches:8.58,mounting:'Wall mount'};

function compact(name, purpose, {gigabit=8,multigig=0,budget=0,voltage,dimensions}) {
  const rows = gigabit+multigig>8 ? 2 : 1;
  const ge = copper(gigabit,1,budget,multigig
    ? {x:-.33,span:.43,rows}
    : {x:-.20,span:.63,rows});
  const faster = multigig ? [copper(multigig,2.5,budget,{x:.41,span:.19,rows})] : [];
  return model('MS130-' + name,purpose,dimensions,[
    ge,...faster,uplinks(2,multigig ? 'SFP+' : 'SFP',{x:.80,span:.17,rows}),
    rearPower(voltage),cloudIndicator,factoryReset,
  ]);
}

function rack(name, purpose, {ports,multigig=0,budget=0,depthInches=10}) {
  const ge = copper(ports-multigig,1,budget,multigig
    ? {x:-.27,span:.50,rows:2}
    : {x:-.14,span:.65,rows:2});
  const faster = multigig ? [copper(multigig,2.5,budget,{x:.48,span:.18,rows:2})] : [];
  return model('MS130-' + name,purpose,{rackUnits:1,heightInches:1.73,widthInches:17.32,depthInches},[
    ge,...faster,uplinks(4,multigig ? 'SFP+' : 'SFP',{x:.82,span:.143,rows:2}),
    localManagement,rearPower(),cloudIndicator,factoryReset,
  ]);
}

const rugged = model('MS130R-8P',
  'Connect industrial access points, cameras or controllers from a fanless edge switch. Install it on a DIN rail, desktop or approved wall bracket and size the PoE load for the available power and enclosure cooling.',
  {heightInches:1.75,widthInches:6.18,depthInches:6.69,mounting:'DIN rail'},[
    copper(8,1,240,{x:-.12,span:.64,rows:2},
      ' The actual budget depends on the external supply and ambient temperature.'),
    uplinks(2,'SFP',{x:.73,span:.20,rows:2}),
    part('DC-A power input','50–54 V DC · supported external adapter',
      'Feed the switch from the supported external AC-to-DC adapter. Size the available PoE budget for its temperature limits.',
      {side:'right',connector:'DC',role:'power',x:-.69,y:.31,span:.14}),
    part('DC-B power input','50–54 V DC · terminal-block input',
      'Use the supported DIN-rail power supply for a cabinet deployment.',
      {side:'right',connector:'Terminal block',role:'power',x:-.34,y:.31,span:.15}),
    part('Protective ground','Grounding screw',
      'Connect the chassis to protective earth as shown in the installation guide.',
      {side:'right',connector:'Ground screw',role:'ground',x:-.53,y:-.56,span:.09}),
    cloudIndicator,factoryReset,
  ],ms130rData);

export const merakiSwitchHardwareModels = [
  compact('8','Connect a point-of-sale station, printer or other self-powered equipment in a small branch. Mount the switch on a desktop or wall and use either SFP slot for an uplink.',
    {voltage:'12 V',dimensions:lowDesktop}),
  compact('8P','Power phones, cameras or access points from a compact desktop or wall-mounted switch. Connect the external adapter and budget the endpoint load across its eight PoE+ ports.',
    {budget:120,voltage:'54 V',dimensions:lowDesktop}),
  compact('8P-I','Connect a region-appropriate AC cord directly to this compact eight-port PoE+ switch. Use the built-in AC supply to power phones, cameras or access points.',
    {budget:120,dimensions:tallDesktop}),
  compact('8X','Use two 2.5 GbE access ports for higher-throughput devices in a small branch. The 10 GbE optical cages support an uplink to an upstream switch.',
    {gigabit:6,multigig:2,budget:120,voltage:'54 V',dimensions:tallDesktop}),
  compact('12X','Connect up to twelve copper endpoints where desk or wall space is limited. The four multigigabit ports and larger shared power budget suit a denser access point deployment.',
    {gigabit:8,multigig:4,budget:240,voltage:'54 V',dimensions:tallDesktop}),
  rack('24','Rack-mount a 24-port access switch for self-powered office Ethernet endpoints. Use a 1 GbE SFP uplink and the dedicated rear jack for local diagnostics.',
    {ports:24}),
  rack('24P','Connect and power up to 24 compatible endpoints from one wiring-closet switch. Compare the combined endpoint load with the 370 W budget before deployment.',
    {ports:24,budget:370}),
  rack('24X','Serve standard Ethernet clients and higher-speed access points on the same closet switch. Six multigigabit ports serve the faster devices and four SFP+ cages carry the uplinks.',
    {ports:24,multigig:6,budget:370}),
  rack('48','Terminate a high-density patch panel of self-powered clients in one rack unit. Four 1 GbE SFP uplinks connect the closet to upstream switching.',
    {ports:48}),
  rack('48P','Serve a closet full of phones, cameras and access points with a 740 W shared PoE budget. Use the four 1 GbE SFP cages to reach upstream switching.',
    {ports:48,budget:740,depthInches:13.4}),
  rack('48X','Provide high-density copper PoE access while giving eight faster devices 2.5 GbE ports. Four SFP+ uplinks carry traffic toward the campus or branch aggregation layer.',
    {ports:48,multigig:8,budget:740,depthInches:13.4}),
  rugged,
];
