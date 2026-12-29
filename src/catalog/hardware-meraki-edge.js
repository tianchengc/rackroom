const install = 'https://documentation.meraki.com/SASE_and_SD-WAN/MX/Install_and_Get_Started/Installation_Guides/';
const branchGuide = install + 'MX67%2F%2FMX68_Installation_Guide';
const pairedWan = 'Confirm the active media and configured uplink role in Dashboard. An SFP can take precedence over its paired copper port, and the Backup Uplink feature assigns a supported port to standby.';
const lanNote = 'Connect inside devices or a downstream switch. Match the port mode and VLANs to the branch design.';
const poeLanNote = 'Connect compatible phones, access points, or other powered endpoints. Each port can supply up to 30 W over 802.3at.';

function part(label, medium, note, connector, {role = 'data',side = 'front',count = 1,...position}) {
  return {
    interface:[label,medium,note],
    bank:{connector,role,side,count,...position},
  };
}

function copper(label, speed, note, position) {
  return part(label,'RJ-45 · ' + speed,note,'RJ-45',position);
}

function optical(label, connector, speed, note, position) {
  return part(label,connector + ' · ' + speed,note,connector,position);
}

function localStatus(x, y) {
  return part('Local management','RJ-45 · local status page',
    'Connect a laptop for local onboarding and uplink diagnostics. Dashboard management uses the appliance’s network connectivity.',
    'RJ-45',{role:'management',x,y,span:.064});
}

function usb(side, x, speed, y) {
  return part('USB port',speed + ' · Type-A',
    'Use this port as a USB power source. Meraki ended support for third-party USB modem uplinks on June 30, 2026.',
    'USB-A',{side,role:'peripheral',x,y,span:.066});
}

function sim(side, x) {
  return part('Cellular SIM tray','SIM · integrated LTE uplink',
    'Insert an activated SIM for a supported carrier. Connect the wired WAN for initial Dashboard provisioning before verifying cellular.',
    'SIM',{side,role:'sim',x,span:.076});
}

function dcPower(x, watts) {
  return part('Power input',watts ? watts + ' W external adapter' : 'External DC adapter',
    'Connect the specified Meraki power adapter to the rear DC input.',
    'DC',{side:'rear',role:'power',x,span:.086});
}

function acPower(x) {
  return part('Power input','Single AC inlet',
    'The appliance has one internal AC supply. Appliance redundancy requires a separately powered peer.',
    'AC',{side:'rear',role:'power',x,span:.095});
}

function rackModules(watts) {
  return [
    part('Fan modules','2 × fan modules',
      'Two accessible fan modules cool the chassis. Keep the airflow path clear.',
      'Fan module',{side:'rear',role:'expansion',count:2,x:-.37,span:.23}),
    part('Redundant AC power','2 × ' + watts + ' W removable supplies',
      'The supplies operate in active/standby redundancy. Connect to separate power feeds where the design calls for independent feeds.',
      'Power supply bay',{side:'rear',role:'power',count:2,x:.49,span:.46}),
  ];
}

function antenna(kind) {
  const radios = {
    wifi:['Wi-Fi antennas','2 × RP-SMA · dual-band Wi-Fi','RP-SMA',
      'Attach the specified dual-band antennas. These serve local wireless clients.'],
    lte:['LTE antennas','2 × external LTE antennas','LTE antenna',
      'Attach the specified Cisco Meraki LTE antenna pair for the appliance’s cellular uplink.'],
    both:['Wi-Fi and LTE antennas','2 × fixed dual-purpose antennas','Fixed antenna',
      'These fixed antennas serve both local Wi-Fi and the integrated cellular uplink.'],
  };
  const [label,medium,connector,note] = radios[kind];
  return part(label,medium,note,connector,
    {side:'rear',role:'antenna',count:2,x:0,span:.90,antennaSpread:.84});
}

function model(number, purpose, source, dimensions, parts) {
  return {
    parentId:'mx',
    product:{id:'mx' + number.toLowerCase(),name:'Meraki MX' + number,purpose,source},
    layout:'firewall',
    interfaces:parts.map(({interface:entry})=>entry),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function mx67(number, depth, purpose, radio) {
  return model(number,purpose,branchGuide,{widthInches:9.4,depthInches:depth,heightInches:1.1},[
    copper('Dedicated Internet port','1 GbE',
      'Connect the branch Internet circuit to the dedicated WAN jack. Use its local status page for initial uplink checks.',
      {side:'rear',x:-.22,span:.088}),
    copper('Convertible LAN 2 / second Internet','1 GbE',
      'Use this jack as LAN 2, or change its role to Internet and configure the secondary WAN uplink.',
      {side:'rear',x:-.04,span:.082}),
    copper('Dedicated LAN ports','3 × 1 GbE',lanNote,
      {side:'rear',count:3,x:.24,span:.27}),
    usb('rear',-.50,'USB 3.0'),
    ...(radio==='lte' ? [sim('rear',-.68)] : []),
    dcPower(.56),
    ...(radio ? [antenna(radio)] : []),
  ]);
}

function mx68(number, depth, purpose, radio) {
  return model(number,purpose,branchGuide,{widthInches:11.2,depthInches:depth,heightInches:1.1},[
    copper('Dedicated Internet ports','2 × 1 GbE',
      'Connect primary and secondary Internet circuits directly to their WAN jacks. The ten LAN jacks retain their LAN roles.',
      {side:'rear',count:2,x:-.62,span:.16}),
    copper('Dedicated LAN ports','8 × 1 GbE',lanNote,
      {side:'rear',count:8,x:-.055,span:.45}),
    copper('PoE+ LAN ports','2 × 1 GbE · 802.3at',poeLanNote,
      {side:'rear',count:2,x:.50,span:.17}),
    usb('left',0,'USB 2.0'),
    ...(radio==='both' ? [sim('left',.34)] : []),
    dcPower(.72,'100'),
    ...(radio ? [antenna(radio)] : []),
  ]);
}

function mx75() {
  return model('75',
    'Protect a small site and connect a fiber or copper WAN handoff. The ten copper LAN jacks include two PoE+ ports for local equipment.',
    install + 'MX75_Hardware_Installation_Guide',
    {widthInches:11.14,depthInches:5.83,heightInches:1.06},[
      optical('Internet 1','SFP','1 GbE',pairedWan,
        {side:'rear',x:-.68,span:.075}),
      copper('Internet 2 and 3','2 × 1 GbE',pairedWan,
        {side:'rear',count:2,x:-.49,span:.14}),
      copper('LAN 4–11','8 × 1 GbE',lanNote,
        {side:'rear',count:8,x:.07,span:.49}),
      copper('PoE+ LAN 12 and 13','2 × 1 GbE · 802.3at',poeLanNote,
        {side:'rear',count:2,x:.61,span:.145}),
      usb('rear',-.86,'USB 3.0'),
      dcPower(.84,'100'),
    ]);
}

function rackBranch(number, purpose, depth, integratedPower) {
  const gigabit = number==='85';
  const speed = gigabit ? '1 GbE' : '10 GbE';
  const connector = gigabit ? 'SFP' : 'SFP+';
  const wanCopper = gigabit ? '1 GbE' : 'Up to 2.5 GbE';
  const source = gigabit ? 'MX85_Series_Hardware_Installation_Guide' : 'MX95%2F%2FMX105_Series_Hardware_Installation_Guide';
  return model(number,purpose,install + source,
    {rackUnits:1,widthInches:19,depthInches:depth,heightInches:gigabit ? 1.7 : 1.73},[
      optical('Optical WAN 1 and 2',connector,'2 × ' + speed,pairedWan,
        {count:2,rows:2,x:-.14,span:.075}),
      copper('Copper WAN 3',wanCopper,pairedWan,
        {x:-.035,y:.37,span:.066}),
      copper('Copper WAN 4 with PoE+',wanCopper + ' · 802.3at',
        'Connect and power a compatible Ethernet cellular gateway for a secondary or backup Internet circuit. Confirm the active WAN port role in Dashboard.',
        {x:-.035,y:-.38,span:.066}),
      copper('Copper LAN ports',(gigabit ? '8' : '4') + ' × 1 GbE',lanNote,
        {count:gigabit ? 8 : 4,rows:2,x:gigabit ? .22 : .14,span:gigabit ? .36 : .19}),
      optical('Optical LAN ports',connector,'2 × ' + speed,
        'Connect a compatible switch or inside network using an approved transceiver or cable.',
        {count:2,rows:2,x:gigabit ? .45 : .27,span:.075}),
      localStatus(-.255,-.34),
      usb('front',-.39,'USB 3.0',-.50),
      ...(integratedPower ? [acPower(.81)] : rackModules(150)),
    ]);
}

function hub(number, purpose) {
  return model(number,purpose,install + 'MX' + number + '_Installation_Guide',
    {rackUnits:1,widthInches:19,depthInches:17.3,heightInches:1.75},[
      optical('Dedicated WAN 1 and 2','SFP+','2 × 10 GbE',
        'Connect upstream Internet or transit links with supported optics. These two interfaces provide the appliance’s dedicated wired WAN handoffs.',
        {count:2,rows:2,x:-.215,span:.073}),
      copper('Copper LAN 3–10','8 × 1 GbE',lanNote,
        {count:8,rows:2,x:-.025,span:.27}),
      optical('Optical LAN 11–18','SFP','8 × 1 GbE',
        'Connect compatible gigabit fiber handoffs to the local switching infrastructure.',
        {count:8,rows:2,x:.255,span:.27}),
      optical('Optical LAN 19–26','SFP+','8 × 10 GbE',
        'Use these higher-speed ports for inside aggregation links and compatible transceivers.',
        {count:8,rows:2,x:.54,span:.27}),
      localStatus(-.33,-.31),
      usb('front',-.46,'USB',-.43),
      ...rackModules(250),
    ]);
}

export const merakiEdgeHardwareModels = [
  mx67('67',5.1,'Secure a small wired branch. A convertible LAN port can provide the second wired WAN.'),
  mx67('67W',6.5,'Secure a small branch and provide local Wi-Fi from the appliance’s dual-band antennas.','wifi'),
  mx67('67C',6.9,'Secure a small wired branch and add a cellular Internet path with the integrated LTE modem.','lte'),
  mx68('68',5.8,'Connect a small site with two dedicated wired WAN ports and ten copper LAN ports, including two for PoE+ devices.'),
  mx68('68W',6.8,'Provide small-site routing, security, and Wi-Fi. Two LAN ports power compatible local endpoints.','wifi'),
  mx68('68CW',7.0,'Combine wired Internet, integrated cellular, branch Wi-Fi, and powered LAN connections in one appliance.','both'),
  mx75(),
  rackBranch('85','Fit a small or midsize branch rack with gigabit SFP and copper handoffs on both sides of the firewall.',9.8,true),
  rackBranch('95','Secure a medium or large branch using multigigabit copper and 10 GbE optical WAN ports, with separate optical LAN ports.',11.23,true),
  rackBranch('105','Secure a larger branch with multigigabit copper and 10 GbE handoffs, plus two removable power supplies.',12.4,false),
  hub('250','Protect a campus edge or terminate branch VPNs at a hub. Use dedicated optical WAN interfaces and three distinct LAN port banks.'),
  hub('450','Concentrate VPNs and inspect traffic at a large campus or hub using the same physical interface layout as the MX250.'),
];
