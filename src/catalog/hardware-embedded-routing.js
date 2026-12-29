const hardwareGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/embedded/6300/hardware/tech-guide/b-cisco-embedded-service-6300-series-router-hardware-technical-guide/m-product-overview.html';
const carrierPath = ['Onboard endpoint','Carrier-board LAN connection','ESR6300 routing and WAN media selection','Carrier-board WAN handoff','Remote operations network'];

function connection(name,medium,note,feature) {
  return {instruction:[name,medium,note],feature};
}

function signal(name,medium,note,x,z=-.56) {
  return connection(name,medium,note,{kind:'signal',side:'bottom',x,z});
}

function wanLink(index,x) {
  const port = 'Gi0/0/' + index;
  return signal(port + ' · Routed WAN', 'J1 signals · 10/100/1000 copper or Gigabit SFP',
    'Trace the carrier’s copper and SFP paths to ' + port + '. Both media share this one Layer 3 WAN interface, including its IP configuration. Check which medium IOS XE has selected before moving the circuit.',x);
}

const boardConnections = [
  connection('J1 board-to-board connector','240-pin Samtec SEARAY receptacle',
    'The router board mates to the host carrier through this connector. The carrier provides the external jacks and signal circuitry. Check its wiring map before identifying ports on the finished enclosure.',
    {kind:'connector',side:'bottom',x:-.12,z:-.88,width:.75,depth:.08}),
  signal('Gi0/1/0–Gi0/1/3 · Switched LAN','J1 signals · 4 × 10/100/1000 copper Ethernet',
    'Use these Layer 2 links for onboard or external LAN devices. The carrier supplies the Ethernet magnetics and jacks. PoE or PoE+ requires a carrier design with its own power sourcing circuitry.',-.68),
  wanLink(0,-.34),
  wanLink(1,0),
  signal('Console and serial','J1 signals · Console UART and asynchronous serial UART',
    'Use the carrier’s serial console for local IOS XE access when the IP path is unavailable. The separate asynchronous serial interface has its own host circuitry and role.',.34),
  signal('Board power and alarm','J1 signals · 3.3 V and 5 V DC inputs · One alarm input',
    'Follow the host’s regulated rails to the module and check the external dry-contact alarm wiring independently. The finished enclosure’s supply can have a different input voltage.',.68),
  signal('USB storage and pluggable module','J1 signals · USB 3.0 host · Cisco pluggable module interface',
    'The carrier can implement a USB storage port and a supported Cisco LTE pluggable module. Check which interfaces this enclosure exposes before planning storage or cellular access.',.42,-.22),
];

const mounting = connection('Board mounting','Four attachment points',
  'Locate the attachment points and check the integrator’s board orientation and clearance drawing. Allow space for the actual J1 mating connector and enclosure thermal design.',
  {kind:'mount',side:'top',x:.86,z:.89});

const coolingPlate = connection('Factory cooling plate','Conduction-cooled board',
  'The flat Cisco cooling plate transfers heat into the enclosure’s thermal path. Use the published mechanical drawing and check how the plate contacts the host enclosure.',
  {kind:'thermal',side:'top',x:0,z:0,width:.99,depth:.99});

function model(name,purpose,parts) {
  return {
    parentId:'esr6300',layout:'embedded',
    product:{id:name.toLowerCase(),name:'Cisco ' + name,purpose,source:hardwareGuide},
    path:carrierPath,
    interfaces:parts.map(({instruction})=>instruction),
    panel:{embedded:{widthMm:76.2,depthMm:95.885,features:parts.map(({feature})=>feature)}},
  };
}

export const embeddedRoutingModels = [
  model('ESR-6300-NCP-K9',
    'Add IOS XE routing and switching to a purpose-built enclosure. This version leaves the thermal solution to the system integrator.',[...boardConnections,mounting]),
  model('ESR-6300-CON-K9',
    'Add IOS XE routing and switching with a factory cooling plate for conduction into the host enclosure. Both versions use the same carrier interface.',[...boardConnections,coolingPlate,mounting]),
];
