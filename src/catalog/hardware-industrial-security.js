const isaInstallation = 'https://www.cisco.com/c/en/us/td/docs/security/Firewalls/ISA3000/hardware/b-isa-3000-hardware-installation-guide/m-product-overview.html';
const icInstallation = 'https://www.cisco.com/c/en/us/td/docs/routers/ic3000/hardware/install/b_ic3000-hig/b_ic3000-hig_chapter_01.html';

const enclosure = {heightInches:5.13,widthInches:4.42,depthInches:6.31,mounting:'DIN rail'};

function part(name,medium,note,placement) {
  return {
    details:[name,medium,note],
    bank:{side:'front',count:1,markerScale:.30,...placement},
  };
}

function model(parentId,name,purpose,source,parts) {
  return {
    parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    interfaces:parts.map(({details}) => details),
    panel:{faceplate:{...enclosure,banks:parts.map(({bank}) => bank)}},
  };
}

function management(note) {
  return part('MGMT ENET','RJ-45 · Gigabit Ethernet',note,
    {role:'management',connector:'RJ-45',x:.08,y:.68,span:.15});
}

function dataPair(name,connector,rate,note,y) {
  return part(name,'2 × ' + connector + ' · ' + rate,note,
    {role:'data',connector,count:2,rows:2,rowSpacing:.124,x:.06,y,span:.16});
}

const localConsole = [
  part('RJ-45 console','RJ-45 · RS-232 serial',
    'Attach a serial console cable for local CLI setup and recovery. Use MGMT ENET for Ethernet administration.',
    {role:'console',connector:'RJ-45',x:-.42,y:.15,span:.15}),
  part('Mini-USB console','Mini-USB Type-B',
    'Use this alternate local console with a supported USB cable and driver. The console switches to USB when that connection is active.',
    {role:'console',connector:'Mini-USB Type-B',x:-.42,y:-.22,span:.12}),
  part('USB host ports','2 × USB 2.0 Type-A',
    'Find the two covered host ports below the console. Keep required protective covers fitted in hazardous locations.',
    {role:'storage',connector:'USB Type-A',count:2,x:-.43,y:-.64,span:.25}),
];

const chassisParts = [
  part('DC power inputs A and B','2 × DC terminal block · 12–48 V DC nominal',
    'Identify the redundant cabinet power inputs. Independent DC supplies let the appliance stay on when one feed is unavailable.',
    {role:'power',connector:'Terminal block',count:2,rows:2,rowSpacing:.222,x:.52,y:.47,span:.16}),
  part('Removable flash slot','Covered SDHC slot',
    'Locate the card behind the narrow retaining cover. Check the hardware guide for supported industrial flash media.',
    {role:'expansion',connector:'SD card cover',x:.43,y:-.69,span:.09,moduleHeight:.31}),
  part('Chassis earth ground','Front grounding point',
    'Locate the protective earth attachment on the lower right of the front panel.',
    {role:'mount',connector:'Ground lug',x:.92,y:-.62,span:.10}),
  part('System and console lights','SYS and CON status LEDs',
    'Inspect system state and see which local console is active.',
    {role:'indicator',connector:'Status LED',count:2,x:-.40,y:.46,span:.16,markerScale:.26}),
  part('Reset pinhole','Recessed reset control',
    'Identify the hardware reset control before service. Check the device guide for its reset behavior.',
    {role:'button',connector:'Reset button',buttonSize:.022,x:-.37,y:.64,span:.05,markerScale:.26}),
  part('DIN rail mounting bracket','Rear cabinet mounting',
    'Identify the bracket that secures the fanless enclosure to a standard equipment rail.',
    {side:'rear',role:'expansion',connector:'DIN rail bracket',x:0,y:0,span:.56,moduleHeight:.29}),
];

const relayNote = 'With hardware bypass enabled, a power interruption can bridge this pair through the physical relay. Traffic using the relay passes without firewall inspection.';

function firewall(name,software,allCopper) {
  const layout = allCopper
    ? 'four copper data ports across two hardware-bypass pairs'
    : 'one copper hardware-bypass pair and two optical data ports';
  return model('isa3000',name,
    'Fanless industrial firewall ordered with ' + software + '. Inspect ' + layout + ' and the separate management path.',
    isaInstallation,[
      dataPair('Data ports 1 and 2','RJ-45','10/100/1000 Mb/s',
        'GigabitEthernet 1/1 and 1/2 form the first copper bypass pair. ' + relayNote,.10),
      allCopper
        ? dataPair('Data ports 3 and 4','RJ-45','10/100/1000 Mb/s',
          'GigabitEthernet 1/3 and 1/4 form a separate copper bypass pair. ' + relayNote,-.66)
        : dataPair('Data ports 3 and 4','SFP','100 Mb/s or 1 Gb/s',
          'Use supported industrial fiber transceivers for GigabitEthernet 1/3 and 1/4. Hardware bypass is available through copper ports 1 and 2.',-.66),
      management('Connect the management network to administer the firewall through Management 1/1. The numbered data ports carry production traffic.'),
      part('Data-port LEDs','Four link and bypass indicators',
        'Look for two amber LEDs flashing together to identify a copper pair in bypass while the firewall has power.',
        {role:'indicator',connector:'Status LED',count:4,x:.15,y:-.28,span:.20,markerScale:.26}),
      ...localConsole,
      part('Alarm connector','Terminal block · two dry-contact inputs and one Form C output',
        'Use supported alarm functions to connect external cabinet signals and report conditions through the relay output.',
        {role:'alarm',connector:'Terminal block',x:.69,y:-.62,span:.15}),
      ...chassisParts,
    ]);
}

function computeGateway() {
  return model('support-router-ic3000','IC3000-2C2F-K9',
    'Fanless DIN-rail edge computer that can host a Cisco Cyber Vision network sensor. Cisco lists end of sale on July 31, 2026 and last support on July 31, 2031.',
    icInstallation,[
      dataPair('Data ports 1 and 2','RJ-45','10/100/1000 Mb/s',
        'Connect mirrored Ethernet traffic from a supported switch SPAN session for a Cyber Vision sensor deployment.',.10),
      dataPair('Data ports 3 and 4','SFP','1 GbE cages',
        'Connect mirrored traffic over fiber using a supported industrial SFP. Cisco lists both Fast Ethernet and Gigabit optical SFPs.',-.66),
      management('Connect the IC3000 management interface here. For a Cyber Vision deployment, the sensor collection connection to Cyber Vision Center also uses this physical jack.'),
      ...localConsole,
      part('Alarm connector','Terminal block · unsupported on the IC3000',
        'Identify the physical connector. Cisco lists it as unsupported for the IC3000.',
        {role:'alarm',connector:'Terminal block',x:.69,y:-.62,span:.15}),
      ...chassisParts,
    ]);
}

export const industrialSecurityHardwareModels = [
  firewall('ISA-3000-4C-K9','Cisco ASA software',true),
  firewall('ISA-3000-2C2F-K9','Cisco ASA software',false),
  firewall('ISA-3000-4C-FTD','Cisco Secure Firewall Threat Defense',true),
  firewall('ISA-3000-2C2F-FTD','Cisco Secure Firewall Threat Defense',false),
  computeGateway(),
];
