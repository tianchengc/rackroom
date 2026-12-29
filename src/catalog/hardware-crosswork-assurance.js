const guideRoot = 'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/provider-connectivity-assurance/hardware/assurance-sensor-module-';
const guide1g = guideRoot + '1g/module-1g-install/m_overview.html';
const guide10g = guideRoot + '10g/module-10g-install/m_overview.html';
const lifecycle = 'Cisco lists October 1, 2027 as end of sale and September 30, 2032 as the last date of support.';

const enclosure1g = {rackUnits:1,widthInches:4.67,heightInches:1.42,depthInches:5.25};
const enclosure10g = {rackUnits:1,widthInches:5.7,heightInches:1.5,depthInches:7.8};
const sensorPath = ['Ethernet measurement point','Assurance Sensor Module','Assurance Sensor Control','Crosswork Assurance'];

function part(label,media,note,placement) {
  return {
    instruction:[label,media,note],
    bank:{side:'front',count:1,markerScale:.32,y:0,...placement},
  };
}

function comboPort(number,opticalX,copperX,relay) {
  const copperNote = relay
    ? 'On this relay-equipped model, electrical hardware bypass applies along the copper path. Confirm both physical ports and the approved inline design before using that feature.'
    : 'Select the copper medium in the port settings. This model uses the standard two-port design without the electrical bypass relay.';
  return [
    part('Port '+number+' optical connector','SFP · 1 GbE',
      'Fit a supported optical SFP and select the media mode for this shared Ethernet port. The adjacent RJ-45 connector is its alternative copper interface.',
      {connector:'SFP',role:'data',x:opticalX,span:.19}),
    part('Port '+number+' copper connector','RJ-45 · 100 Mb/s or 1 GbE',
      'This RJ-45 and the adjacent SFP use one logical combo port. '+copperNote,
      {connector:'RJ-45',role:'data',x:copperX,span:.19}),
  ];
}

function opticalPort(number,x) {
  return part('Optical port '+number,'SFP+ cage · 1 GbE or 10 GbE',
    'Choose a supported optical module and match the configured rate to the peer. Sensor discovery and management reach the module through the network attached to its Ethernet ports.',
    {connector:'SFP+',role:'data',x,span:.22});
}

const status = part('System status indicators','Power and remote management LEDs',
  'Check power and sensor readiness independently. A slow status flash indicates management by a remote controller. Use the per-port indicators to check link and traffic activity.',
  {connector:'Status LED',role:'indicator',count:2,x:0,y:-.3,span:.14});

const acInput = part('Rear AC power inlet','IEC C6 inlet · 100–240 V AC, 50–60 Hz',
  'Identify the internal AC supply’s inlet and cord retainer. Cisco lists approved regional cords with a C5 termination for this module.',
  {side:'rear',connector:'IEC C6',role:'power',x:0,span:.28,moduleHeight:.48});

const dcInput = part('Rear DC input · feeds A and B','Dual-feed DC input · 20–57 V DC',
  'Identify both labeled DC feeds on the shared connector. The DC chassis has a separate functional ground connection.',
  {side:'rear',connector:'DC terminal block',role:'power',x:-.61,span:.30});

const dcGround = part('Functional ground','Rear ground connection',
  'Locate the labeled chassis ground point beside the DC feed connector.',
  {side:'rear',connector:'Ground lug',role:'mount',x:.12,span:.16});

function model(name,purpose,source,dimensions,ports,power) {
  const parts = [...ports,status,...power];
  return {
    parentId:'crosswork-sensors',
    layout:'sensor',
    product:{id:name.toLowerCase(),name,purpose:purpose+' '+lifecycle,source},
    interfaces:parts.map(({instruction})=>instruction),
    path:sensorPath,
    panel:{faceplate:{...dimensions,sensorShell:true,banks:parts.map(({bank})=>bank)}},
  };
}

function oneGigabit(name,purpose,hasRelay,power) {
  return model(name,purpose,guide1g,enclosure1g,
    [...comboPort(1,-.79,-.36,hasRelay),...comboPort(2,.36,.79,hasRelay).reverse()],power);
}

function tenGigabit(name,purpose,power) {
  return model(name,purpose,guide10g,enclosure10g,[opticalPort(1,-.62),opticalPort(2,.62)],power);
}

export const crossworkAssuranceHardwareModels = [
  oneGigabit('SKY-MOD1G-HR-A',
    'Hardened 1G Assurance Sensor Module with two copper-or-optical combo ports, an internal AC supply, and an electrical bypass relay.',
    true,[acInput]),
  oneGigabit('SKY-MOD1G-DD',
    '1G Assurance Sensor Module with two copper-or-optical combo ports and dual DC feeds for a provider measurement point.',
    false,[dcInput,dcGround]),
  tenGigabit('SKY-MOD10G-A',
    '10G Assurance Sensor Module with two optical measurement ports and an internal AC supply.',
    [acInput]),
  tenGigabit('SKY-MOD10G-H-DD',
    'Hardened 10G Assurance Sensor Module with dual DC feeds. Cisco specifies the CoolBreeze fan tray for the extended industrial operating range.',
    [dcInput,dcGround]),
];
