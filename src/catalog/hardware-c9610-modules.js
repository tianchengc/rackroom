const lineCardGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco9610/hardware/c9610-series-line-card-installation-note.html';
const supervisorGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco9610/installation/cisco-c9610-supervisor-install-note/c9610-series-supervisor-engine-installation-note/front-panel-components.html';
const orderingGuide = 'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-9000-switches/c9610-series-smart-switches-og.html';
const architecture = 'https://www.cisco.com/c/en/us/products/collateral/networking/switches/c9610-series-smart-switches/c9610-series-smart-switches-architecture-wp.html';
const lineCardSlots = 'C9610R line-card slots 1–4 and 7–10';

function part(label,medium,note,connector,placement) {
  return {details:[label,medium,note],bank:{connector,side:'front',count:1,markerScale:.56,...placement}};
}

function exhibit(name,purpose,source,path,dimensions,parts) {
  return {
    parentId:'c9610-modules',
    product:{id:name.toLowerCase(),name,purpose,source},
    path,
    interfaces:parts.map(({details})=>details),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function port(label,medium,note,connector,x,y,span,role='data') {
  return part(label,medium,note,connector,{role,x,y,span});
}

function handles() {
  return part('Ejector levers','Left and right service handles',
    'The two ejectors seat or disengage the module. Inspect the slot assignment and captive fasteners before a chassis change.',
    'Ejector lever',{role:'expansion',count:2,x:0,y:-.68,span:.086,spread:.90,moduleHeight:.24});
}

const supervisorPath = ['Local operator or management LAN','C9610 supervisor','Internal fabric','Installed line cards'];
const supervisorSize = {widthInches:16.64,heightInches:4.30,depthInches:18.78};
const supervisorParts = [
  port('RJ-45 serial console','RS-232 · local CLI','The USB-C console takes priority when a supported host is connected. Use the documented serial console cable.','RJ-45',-.12,-.32,.053,'console'),
  port('Copper management · Gi0/0','RJ-45 · 10/100/1000BASE-T','Use this interface in Mgmt-vrf for copper out-of-band management. Select one management connection.','RJ-45',-.12,-.59,.053,'management'),
  port('Optical management · Te0/1','SFP+ · 10 GbE','Connect the optical management network using a supported 10 GbE optic. This is the alternative to the copper management port.','SFP+',.05,-.59,.061,'management'),
  port('USB Type-A host','USB 3.0 · removable storage','Use supported removable storage for local maintenance. The USB-C console handles serial access.','USB-A',.22,-.59,.043,'storage'),
  port('USB-C console','Local serial access','Use a supported USB-C connection to reach the local switch console.','USB-C',.34,-.59,.045,'console'),
  port('10 MHz timing connector','DIN coax · physically fitted','The 10 MHz timing interface is disabled on these supervisors.','Mini coax',-.52,-.59,.045,'disabled'),
  port('1PPS timing connector','DIN coax · physically fitted','The 1PPS timing interface is disabled on these supervisors.','Mini coax',-.39,-.59,.045,'disabled'),
  port('TOD/PTP timing connector','RJ-45 · physically fitted','This disabled timing connector is separate from the copper Ethernet management and serial console ports.','RJ-45',-.25,-.59,.051,'disabled'),
  part('Optional SATA SSD','Front serviceable storage bay','Use the documented release control before removing an installed SSD. The storage option is separate from USB removable media.',
    'SSD bay',{role:'expansion',x:.58,y:.68,span:.25,moduleHeight:.155}),
  part('Supervisor status lamps','Active, status, system, and locator indicators','Compare the active and standby state with the chassis report when diagnosing supervisor redundancy.',
    'Status LED',{role:'indicator',count:4,rows:2,x:-.67,y:-.37,span:.15,rowSpacing:.16}),
  port('Recessed reset','Supervisor reset control','Locate the reset control independently of the management or console links.','Reset',-.69,.10,.035,'button'),
  handles(),
];

function supervisor(name,purpose,source) {
  return exhibit(name,purpose,source,supervisorPath,supervisorSize,supervisorParts);
}

const cardPath = ['Optical peer','Native C9610 line card','Chassis backplane','C9610R forwarding fabric'];
const cardShape = {widthInches:16.64,heightInches:2.10,depthInches:19.5,approximateDimensions:true};
const cardStatus = part('Line card status and locator','Two front indicators',
  'Use the locator to confirm the card and slot. Compare the status light with show module after the chassis discovers the card.',
  'Status LED',{role:'indicator',count:2,x:-.79,y:.77,span:.11});
const opticalBank = (label,count,connector,medium,note,x,span) =>
  part(label,medium,note,connector,{role:'data',count,rows:2,rowSpacing:.39,x,y:-.08,span});

const denseOptical = exhibit('C9610-LC-32CD',
  'Aggregate high-density 100 GbE or assign selected port groups to 400 GbE. Check the effective lane mode before committing a design.',
  architecture,cardPath,cardShape,[
    opticalBank('Main optical bank',24,'QSFP28','24 main cages · 40/100 GbE',
      `Use supported optics and check link speed and reach. Native card for ${lineCardSlots}.`,-.22,.59),
    opticalBank('Right-hand port group A',4,'QSFP-DD','Four cages in the shared uplink section',
      'Inspect the configured port-group mode before selecting a 400 GbE handoff. Enabled 400 GbE capacity is shared with adjacent 100 GbE ports.',.54,.14),
    opticalBank('Right-hand port group B',4,'QSFP-DD','Four cages in the shared uplink section',
      'Documented card modes include 32 × 100 GbE, 28 × 100 GbE with one 400 GbE link, and 24 × 100 GbE with two 400 GbE links.',.72,.14),
    cardStatus,handles(),
  ]);

const mixedOptical = exhibit('C9610-LC-40YL4CD',
  'Use one native card for mixed-rate optical building links and faster aggregation uplinks.',lineCardGuide,cardPath,cardShape,[
    opticalBank('Building downlinks',40,'SFP56','40 × 1/10/25/50 GbE',
      `Match the optical module and speed at both ends. Native card for ${lineCardSlots}.`,-.14,.70),
    opticalBank('QSFP56 uplinks',2,'QSFP56','2 × 40/100/200 GbE',
      'Use supported QSFP56 or compatible optics and confirm the configured speed on the peer.',.63,.092),
    opticalBank('QSFP-DD uplinks',2,'QSFP-DD','2 × 40/100/200/400 GbE',
      'Use the QSFP-DD bank for the highest-rate upstream paths. Check support for the optic and release.',.78,.092),
    cardStatus,handles(),
  ]);

const adapter = exhibit('C9610-LC-ADPT',
  'Mount an explicitly supported Catalyst 9600 line card in a C9610R. The adapter is an open carrier with an internal connection to the chassis.',
  lineCardGuide,['Supported Catalyst 9600 card','Adapter carrier','C9610R line-card slot','Chassis fabric'],
  {widthInches:16.64,heightInches:2.10,depthInches:21.5,approximateDimensions:true,openCarrier:true},[
    part('Open line-card carrier','Mechanical tray and guide rails',
      `Seat the adapter in ${lineCardSlots}, then slide the compatible line card into its open front. The external network cables connect to that line card.`,
      'Carrier rails',{role:'expansion',count:2,x:0,y:.08,span:.10,spread:.89,moduleHeight:.65}),
    part('Internal mating interface','Chassis and card backplane connection',
      'The adapter supports the C9600-LC-40YL4CD, C9600-LC-48TX, C9600X-LC-32CD, and C9600X-LC-56YL4C. Check the installed IOS XE release for the combination.',
      'Backplane connectors',{side:'rear',role:'expansion',count:2,x:.18,y:.10,span:.39,moduleHeight:.52}),
    handles(),
  ]);

export const c9610ModuleModels = [
  supervisor('C9610-SUP-3','Operate a C9610R from this supervisor in slot 5 or 6. Use the same supervisor model in both slots for redundancy.',supervisorGuide),
  supervisor('C9610-SUP-3-XL','Use the Supervisor 3XL option, referred to as C9610-SUP-3XL in the installation guide. Pair it with another 3XL for redundancy.',orderingGuide),
  denseOptical,
  mixedOptical,
  adapter,
];
