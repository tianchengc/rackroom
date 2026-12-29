const overview9324 = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus9000/hw/n9324c-se1u/nxos/cisco-nexus-9324c-se1u-nx-os-mode-switch-hardware-installation-guide/m_overview1.html';
const overview9348 = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus9000/hw/n9348y2c6d-se1u/cisco-nexus-9348y2c6d-se1u-nx-os-mode-switch-hardware-installation-guide/m-overview.html';
const overview9364Q = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus9000/hw/n9364e-sg2-q/cisco-nexus-9364e-sg2-q-nx-os-mode-switch-hardware-installation-guide/m_overview.html';
const overview9364O = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus9000/hw/n9364e-sg2-o/nxos/cisco-nexus-9364e-sg2-0-nx-os-mode-hardware-installation-guide/m_overview.html';
const adapterSheets = 'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/nexus-smartnic/';

function part(name,medium,note,placement) {
  return {
    interface:[name,medium,note],
    bank:{side:'front',count:1,...placement},
  };
}

function optics(name,count,connector,rate,note,placement) {
  return part(name,count + ' × ' + connector + ' · ' + rate,note,{connector,count,role:'data',...placement});
}

function model(parentId,name,purpose,source,dimensions,parts,path) {
  return {
    parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    ...(path ? {path} : {}),
    interfaces:parts.map(({interface:detail}) => detail),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank}) => bank)}},
  };
}

function services(side,x,usbX=x+.13,usbY=-.53) {
  return [
    part('Serial console','RJ-45 · RS-232','Use a serial console for initial setup or local recovery.',
      {side,connector:'RJ-45',role:'console',x,y:.53,span:.060}),
    part('USB service port','USB Type-A','Connect supported media for local software maintenance.',
      {side,connector:'USB Type-A',role:'storage',x:usbX,y:usbY,span:.056}),
  ];
}

function management(side,x,y,opticalCount=0) {
  const parts = [
    part('Copper management','RJ-45 · up to 1 GbE','Connect the out-of-band management network.',
      {side,connector:'RJ-45',role:'management',x,y,span:.063}),
  ];
  if (opticalCount) {
    const connector = opticalCount===1 ? 'SFP' : 'SFP+';
    const rate = opticalCount===1 ? '1G' : '1/10G';
    parts.push(part('Optical management',opticalCount + ' × ' + connector + ' · ' + rate,
      'Use a supported transceiver for out-of-band management over optical Ethernet.',
      {side,connector,role:'management',count:opticalCount,x:x+.15,y:opticalCount===1 ? y : 0,
        span:opticalCount===1 ? .065 : .13,rows:opticalCount}));
  }
  return parts;
}

function coolingAndPower(count,airflow,power,fanPlacement) {
  return [
    part('Fan modules',count + ' replaceable rear fans',airflow,{
      side:'rear',connector:'Fan module',role:'expansion',count,moduleHeight:.82,...fanPlacement,
    }),
    part('Rear power supply bays','2 hot-swappable supply positions · 1+1',power,{
      side:'rear',connector:'Power supply bay',role:'power',count:2,x:0,span:.30,spread:.78,moduleHeight:.82,
    }),
  ];
}

const intakeOnly = 'Air enters the data-port side and exhausts at the fans. Use port-side intake fan modules and matching supplies.';
const smartPath = ['Server or upstream switch','Nexus Ethernet port','Silicon One forwarding ASIC','Embedded DPU service when selected','Egress Ethernet port'];

function dpuPath(count,processor) {
  return [
    part('Silicon One switching ASIC','E100 switch ASIC · internal forwarding',
      'The ASIC forwards data between Ethernet ports and steers eligible traffic to a DPU when a service redirection policy applies.',
      {side:'top',connector:'Switch ASIC',role:'expansion',x:-.49,y:0,span:.21,moduleHeight:.18}),
    part('Embedded DPU services',count + ' × AMD ' + processor + ' · 800 Gb/s aggregate service throughput',
      'This schematic shows the onboard processing group. Selected traffic takes the internal service path for configured DPU policies, then returns to the switch forwarding path.',
      {side:'top',connector:'Onboard DPU',role:'expansion',count,x:.35,y:0,span:.46,rows:2,rowSpacing:.17,moduleHeight:.13}),
  ];
}

function smart9324() {
  return model('n9300-smart','N9324C-SE1U',
    'Use a 24-port 100G data-center switch for aggregation or policy enforcement. The onboard AMD DPUs accelerate selected services alongside the Ethernet forwarding ASIC.',
    overview9324,{rackUnits:1,heightInches:1.72,widthInches:17.29,depthInches:29.96},[
      optics('Upper Ethernet bank · odd ports 1–23',12,'QSFP28','40/100G',
        'The upper row carries the odd-numbered ports. Supported breakout modes include 4 × 10G, 4 × 25G and 2 × 50G.',
        {x:.17,y:.53,span:.72}),
      optics('Lower Ethernet bank · even ports 2–24',12,'QSFP28','40/100G',
        'The lower row carries the even-numbered ports. Supported breakout modes include 4 × 10G, 4 × 25G and 2 × 50G.',
        {x:.17,y:-.53,span:.72}),
      ...management('front',-.83,0,1),
      ...services('rear',.48),
      ...coolingAndPower(6,intakeOnly,'Use supported port-side intake 1400 W AC power supplies.',
        {x:-.14,span:.54}),
      ...dpuPath(4,'Elba'),
    ],smartPath);
}

function smart9348() {
  return model('n9300-smart','N9348Y2C6D-SE1U',
    'Connect 25G servers to a data-center fabric with dedicated 100G and 400G uplink cages. The onboard AMD DPUs provide a service path for selected workload traffic.',
    overview9348,{rackUnits:1,heightInches:1.72,widthInches:17.29,depthInches:24},[
      optics('Server-facing Ethernet · ports 1–48',48,'SFP28','1/10/25G',
        'Connect compatible server or fabric links. Odd ports are in the upper row and even ports in the lower row.',
        {x:-.23,span:.68,rows:2}),
      optics('100G uplink cages · ports 49–50',2,'QSFP28','40/100G',
        'Match optics and rate at the upstream switch.',
        {x:.56,span:.08,rows:2}),
      optics('400G uplink cages · ports 51–56',6,'QSFP-DD','up to 400G',
        'Use supported optics for native 400G or supported 4 × 100G breakout uplinks.',
        {x:.78,span:.14,rows:2}),
      ...services('rear',.28,.64,0),
      ...management('rear',.28,-.53,2),
      ...coolingAndPower(6,'Match the supported port-side intake or exhaust fan modules to the power supply airflow.',
        'Use model-supported 1100 W AC supplies. Cisco also documents port-side intake DC and high-voltage supply options.',
        {x:-.25,span:.44}),
      ...dpuPath(2,'Giglio'),
    ],smartPath);
}

function fabric9364(name,connector,source,placement,servicePorts) {
  return model('nexus9300',name,
    'Connect high-bandwidth data-center links through a 64-port 800G leaf or spine built on Cisco Silicon One G200.',
    source,{rackUnits:2,heightInches:3.45,widthInches:17.3,depthInches:24.70},[
      optics('800G fabric cages',64,connector,'up to 800G',
        'Connect high-speed fabric or workload links. Cisco documents 2 × 400G and 8 × 100G breakout modes with supported optics and cables.',
        {rows:4,rowSpacing:.21,...placement}),
      ...servicePorts,
      ...coolingAndPower(4,intakeOnly,'Use the supported PSU3KW-HVPI 3 kW port-side intake supply.',
        {x:0,span:.57}),
    ]);
}

const fabric9364Q = fabric9364('N9364E-SG2-Q','QSFP-DD800',overview9364Q,{x:.02,span:.68},[
  ...services('front',-.91),
  ...management('front',-.80,.53),
  part('Punt Injection Engine','2 × SFP28 diagnostic cages',
    'These interfaces provide access to the Punt Injection Engine for supported packet diagnostics.',
    {connector:'SFP28',role:'peripheral',count:2,x:.89,y:.31,span:.11,rows:2}),
]);
const fabric9364O = fabric9364('N9364E-SG2-O','OSFP800',overview9364O,{x:.11,span:.74},[
  part('Serial console','RJ-45 · RS-232','Use a serial console for initial setup or local recovery.',
    {connector:'RJ-45',role:'console',x:-.92,y:-.53,span:.060}),
  part('USB service port','USB 3.0 Type-A','Connect supported media for local software maintenance.',
    {connector:'USB Type-A',role:'storage',x:-.92,y:0,span:.056}),
  ...management('front',-.77,-.53),
  part('Punt Injection Engine','1 × QSFP28 diagnostic cage',
    'The hardware guide specifies supported 10G SFP+ optics in this cage through the CVR-QSFP28-SFP25G adapter.',
    {connector:'QSFP28',role:'peripheral',x:-.90,y:.53,span:.09}),
]);

function smartNic(name,purpose,sheet,connector,rate,note) {
  return model('nexus-smartnic',name,purpose,adapterSheets+sheet,
    {widthInches:2.68,depthInches:4.61,rackUnits:.28,mounting:'Low-profile PCIe adapter'},[
      optics('Network cages',2,connector,rate,note,{x:-.17,span:.60}),
      part('PPS timing connector','SMA · pulse per second input/output',
        'Connect a compatible timing reference when using external pulse per second.',
        {connector:'SMA',role:'timing',x:.68,span:.12}),
      part('Server-side connection','PCIe Gen 3 ×8 edge',
        'Seat the board in a compatible server slot. The PCIe connection carries data between the host and the adapter’s FPGA.',
        {side:'left',connector:'PCIe edge',role:'expansion',x:.07,span:.63}),
    ],['Host application','PCIe connection','Onboard FPGA','Ethernet fabric','Peer workload']);
}

const k3pS = smartNic('NXN-K3P-2X',
  'Use the Nexus K3P-S (X25) FPGA adapter for low-latency host Ethernet, hardware timestamping and supported network offloads.',
  'datasheet-c78-743827.html','SFP28','up to 25G',
  'Use supported optics or direct-attach cabling for the selected 25G or 10G link. Lower speeds depend on the optic and firmware.');
const k3pQ = smartNic('NXN-K3P-8X',
  'Use the Nexus K3P-Q (X100) FPGA adapter for multi-channel host Ethernet, hardware timestamping and supported network offloads.',
  'datasheet-c78-743828.html','QSFP28','10/25G lanes · supported 40G modes',
  'The adapter provides two QSFP28 cages and up to eight logical lanes. Check firmware support for 25G lanes or 40G operation and select matching optics or breakout cabling.');

export const nexusSmartModels = [smart9324(),smart9348(),fabric9364Q,fabric9364O,k3pS,k3pQ];
