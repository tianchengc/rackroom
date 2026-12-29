const sheets = 'https://www.cisco.com/c/dam/en/us/td/docs/security/stealthwatch/M8/';
const software = ' Cisco supports this appliance starting with Secure Network Analytics 7.6.0.';

function part(label, media, note, geometry) {
  return {instruction:[label,media,note],bank:{count:1,side:'rear',...geometry}};
}

function optical(label, media, note, {connector='SFP28',role='data',y=-.48,span=.09,...geometry}) {
  return part(label,media,note,{connector,role,y,span,...geometry});
}

function reserved(portNames, geometry) {
  return optical('Reserved ' + portNames,'SFP28 cages · reserved by Cisco',
    'Leave these cages available for their documented purpose. Check the appliance release before planning any use.',
    {role:'disabled',...geometry});
}

const managementMedia = 'SFP28 cage · supported 1/10/25 GbE modules';
const powerNote = 'Match the supported AC or DC supplies to the rack feeds. Use independent feeds for redundant power.';

const rearService = [
  part('CIMC hardware management','RJ-45 · 1 GbE',
    'Use the Cisco Integrated Management Controller for out-of-band chassis access. Appliance UI access and telemetry use the appliance interfaces.',
    {connector:'RJ-45',role:'management',x:-.02,y:-.48,span:.063}),
  part('Local serial console','RJ-45 · 115200 bps · 8-N-1',
    'Attach a compatible serial cable for initial appliance setup or recovery.',
    {connector:'RJ-45',role:'console',x:.10,y:-.48,span:.063}),
  part('VGA console','DB-15 · local display',
    'Connect a local display when accessing the appliance on site.',
    {connector:'VGA',role:'console',x:.23,y:-.48,span:.073}),
  part('USB peripherals','2 × USB 3.0 Type-A',
    'Connect a local keyboard or other supported peripheral during service.',
    {connector:'USB Type-A',role:'console',count:2,x:.40,y:-.48,span:.15}),
  part('Power supply bays','2 × replaceable rear power supply bays',powerNote,
    {connector:'Power bay',role:'power',count:2,x:.78,span:.36}),
];

const frontKvm = part('Front KVM connector','Cisco KVM breakout cable',
  'Attach a compatible breakout for local keyboard, video, or serial access.',
  {connector:'KVM',role:'console',side:'front',x:.94,y:-.35,span:.05});

function driveBays(rackUnits, description, note) {
  return part('Front drive bays',description,note,{side:'front',connector:'2.5-inch SFF bay',role:'drive',
    count:rackUnits===2 ? 24 : 10,rows:rackUnits===2 ? 1 : 2,x:-.04,span:.82});
}

function appliance(name, purpose, sheet, path, ports, {rackUnits=1,storage,storageNote}) {
  const parts = [...ports,...rearService,driveBays(rackUnits,storage,storageNote),frontKvm];
  return {
    parentId:'secure-network-analytics',
    product:{id:name.toLowerCase(),name,purpose:purpose+software,source:sheets+sheet},
    layout:'server',path,
    interfaces:parts.map(({instruction})=>instruction),
    panel:{faceplate:{rackUnits,widthInches:16.9,depthInches:30,heightInches:rackUnits===2 ? 3.42 : 1.7,
      banks:parts.map(({bank})=>bank)}},
  };
}

const collectorStorage = {storage:'10 × 2.5-inch drive bays',
  storageNote:'The appliance uses ten 1.2 TB data drives in RAID 6. The operating system uses internal mirrored M.2 storage.'};

const manager = appliance('ST-SMC2400-K9',
  'Use Manager 2400 for operator access, appliance coordination, and queries. It talks to Flow Collectors or the Data Store over the routed appliance network.',
  'Manager_2400_Spec_Sheet_DV_1_0.pdf',
  ['Analyst browser','Manager web interface','Flow Collector or Data Store','Results in the analyst view'],[
    optical('eth0 · Manager service',managementMedia,
      'Reach the appliance web interface here. The same link communicates with Flow Collectors or the Data Store and can receive syslog.',
      {role:'management',x:-.85}),
    reserved('eth1–eth3',{count:3,x:-.60,span:.32}),
  ],collectorStorage);

const collector = appliance('ST-FC4400-K9',
  'Use Flow Collector 4400 to receive, decode, and aggregate exported flow records. It can keep data locally or send it to a Data Store.',
  'FC_4400_Spec_Sheet_DV_1_0.pdf',
  ['Switch, router, or Flow Sensor','Routed flow exports','Flow Collector','Manager or Data Store'],[
    optical('eth0 · Management and flow ingress',managementMedia,
      'Connect the routable appliance interface for management, the Manager or Data Store, and eligible flow exports.',
      {role:'management',x:-.85}),
    optical('eth1 · Additional flow ingress',managementMedia,
      'Use a second link for an independently connected monitoring network. Configure its ingress collection role as appropriate for the deployment.',
      {x:-.73}),
    reserved('eth2–eth3',{count:2,x:-.54,span:.20}),
  ],collectorStorage);

const node = appliance('ST-DN6400-K9',
  'Use Data Node 6400 to ingest records from Flow Collectors and provide historical queries to the Manager. One node can serve its own deployment, or matching nodes can form a Data Store cluster.',
  'DN_6400_Spec_Sheet_DV_1_0.pdf',
  ['Flow Collector','Data Node ingest','Data Store queries','Manager analyst view'],[
    optical('eth0 · Ingest, management, and queries','SFP28 · 10/25 GbE',
      'Receive flow data from collectors and carry Manager communication and query results.',
      {role:'management',x:-.85}),
    reserved('eth1',{x:-.73}),
    optical('eth2 · Required inter-node interface','SFP28 · 10/25 GbE',
      'Connect the required private Data Store link. It carries database-cluster communication between Data Nodes.',
      {x:-.61}),
    optical('eth3 · Optional inter-node interface','SFP28 · 10/25 GbE',
      'Aggregate this link with eth2 in a supported redundant-switch design for the private Data Store network.',
      {x:-.49}),
  ],{rackUnits:2,storage:'24 × 2.5-inch data drive bays',
    storageNote:'The node uses twenty-four 2.4 TB drives in RAID 6 for data. The operating system uses internal mirrored M.2 storage.'});

const sensorPath = ['Switch SPAN or network TAP','Sensor monitoring port','Sensor eth0 flow export','Flow Collector'];
const sensorManagement = optical('eth0 · Sensor management and export',managementMedia,
  'Connect the routed network used for web management and flow export to Flow Collectors.',
  {role:'management',x:-.85});
const monitorNote = 'Receive packet copies from a switch mirror or TAP. Routed ERSPAN uses a configured capture-interface IP. Flow records leave by eth0.';

function captureBank(label, connector, speed, count, position, note=monitorNote) {
  return optical(label,count + ' × ' + connector + ' · ' + speed,note,{connector,count,y:.45,...position});
}

const sensorStorage = {storage:'10 × 2.5-inch drive bay positions',
  storageNote:'The appliance specification lists six 1.2 TB data drives in RAID 6 and internal mirrored M.2 drives for the operating system. Check bay occupancy on the unit.'};

const smallSensor = appliance('ST-FS1400-K9',
  'Use Flow Sensor 1400 to generate flow records from copied packets. Its four primary capture cages support 1/10 GbE links. Cisco’s default HTTPS test profile rates each primary capture port at 4 Gb/s.',
  'FS_1400_Spec_Sheet_DV_1_0.pdf',sensorPath,[
    sensorManagement,
    optical('eth1 · Optional monitoring','SFP28 · 10/25 GbE link',
      'Cisco documents this interface as an optional rate-limited capture input. Check the monitoring profile before assigning a feed.',
      {x:-.72}),
    captureBank('eth2–eth5 · Primary monitoring','SFP+','1/10 GbE',4,{x:-.64,span:.41}),
  ],{storage:'10 × 2.5-inch drive bay positions',
    storageNote:'The Flow Sensor 1400 specification lists internal mirrored M.2 storage for both the operating system and appliance data.'});

const mediumSensor = appliance('ST-FS3400-K9',
  'Use Flow Sensor 3400 for up to eight 1/10 GbE capture links. Choose the correct optic for the mirror source and verify coverage at the actual traffic rate.',
  'FS_3400_Spec-Sheet_DV_1_0.pdf',sensorPath,[
    sensorManagement,
    reserved('eth1',{x:-.72}),
    captureBank('eth2–eth5 · Monitoring','SFP+','1/10 GbE',4,{x:-.64,span:.41}),
    captureBank('eth6–eth9 · Monitoring','SFP+','1/10 GbE',4,{x:-.18,span:.41}),
  ],sensorStorage);

const fastSensor = appliance('ST-FS4400-K9',
  'Use Flow Sensor 4400 for higher-speed mirrored paths. It offers 1/10 GbE SFP+ and 40/100 GbE QSFP capture banks. Verify processing capacity independently of the optic’s negotiated link speed.',
  'FS_4400_Spec-Sheet_DV_1_0.pdf',sensorPath,[
    sensorManagement,
    reserved('eth1',{x:-.72}),
    captureBank('eth2–eth5 · Monitoring','SFP+','1/10 GbE',4,{x:-.64,span:.41},
      monitorNote + ' Use compatible optics at the same speed across the SFP bank.'),
    captureBank('eth6–eth7 · High-speed monitoring','QSFP28','40/100 GbE',2,{x:-.24,span:.25},
      'Use supported QSFP+ or QSFP28 media for the mirrored link. Cisco’s 100 GbE capture rating is 85 Gb/s of processing per port in its test profile.'),
  ],sensorStorage);

export const networkAnalyticsHardwareModels = [manager,collector,node,smallSensor,mediumSensor,fastSensor];
