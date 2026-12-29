const manual = 'https://static.edgehubcentral.com/concrete/files/1017/2315/0414/SPLKEH201GL-Edge-Hub-User_Manual-rev3-1.pdf';

const parts = [
  {details:['Ethernet and optional PoE','RJ-45 · 1 GbE',
    'Connect to the monitoring network. A data-only switchport works when the approved USB-C adapter supplies power.'],
  bank:{side:'front',connector:'RJ-45',role:'data',x:-.70,span:.16}},
  {details:['Peripheral USB ports','2 × USB 3.0 Type-A',
    'Connect supported external peripherals. Confirm the intended input in the Edge Hub configuration.'],
  bank:{side:'front',connector:'USB Type-A',role:'peripheral',rows:2,count:2,x:-.31,span:.13,rowSpacing:.37}},
  {details:['External sensor jack','3.5 mm · Supported sensor connection',
    'Use a compatible external temperature or leak-rope sensor. Identify its reading separately from the onboard sensors.'],
  bank:{side:'front',connector:'3.5 mm',role:'data',x:.01,span:.10}},
  {details:['Cellular antenna fitting','SMA · Optional external antenna',
    'Use only with the appropriate cellular configuration and approved external antenna. The wired pilot uses Ethernet.'],
  bank:{side:'front',connector:'SMA',role:'data',x:.32,span:.13}},
  {details:['USB-C power input','USB-C Power Delivery',
    'Use the approved adapter. A separately powered hub can continue taking local readings during a wired network change.'],
  bank:{side:'front',connector:'USB-C',role:'power',x:.66,span:.13}},
  {details:['Display','4.97-inch touch display',
    'Read local device status and measurements independently of what Splunk received from the hub.'],
  bank:{side:'top',role:'display',x:0,y:.10}},
  {details:['Mounting position','Wall or DIN-rail bracket',
    'Use the appropriate mounting hardware for the installation. Place the enclosure where its onboard measurements represent the monitored location.'],
  bank:{side:'bottom',role:'mount',connector:'Bracket',x:0,span:.30}},
];

export const splunkEdgeHubModels = [{
  parentId:'support-observability-edge-hub',
  product:{
    id:'splkeh201gl',name:'Splunk Edge Hub SPLKEH201GL',source:manual,
    purpose:'Collect local environmental measurements and deliver them to a configured Splunk platform. The illustrated hardware was made by Actineon for Splunk Edge Hub.',
  },
  interfaces:parts.map(({details})=>details),
  panel:{faceplate:{
    widthInches:5.87,depthInches:4.80,heightInches:1.57,sensorShell:true,mounting:'DIN rail',
    banks:parts.map(({bank})=>({count:1,y:0,...bank})),
  }},
}];
