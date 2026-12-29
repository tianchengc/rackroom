const nexusHardware = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/hw/nexus7000/installation/guide/';
const dataSheets = 'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-7000-series-switches/';
const guide7000 = nexusHardware+'cisco_nexus_7000_hardware_install/cisco_nexus_7000_hardware_install_chapter_01.html';
const guides = {
  7702:nexusHardware+'b_n7702_hardware_install_guide/b_n7702_hardware_install_guide_chapter_01010.html',
  7706:nexusHardware+'b_n7706_hardware_install_guide/b_n7706_hardware_install_guide_chapter_01.html',
  7710:nexusHardware+'b_n7710_hardware_install_guide/b_n7710_hardware_install_guide_chapter_01.html',
  7718:nexusHardware+'b_n7718_hardware_install_guide/b_n7718_hardware_install_guide_chapter_01.html',
};

function part(label,detail,note,connector,placement) {
  return {
    detail:[label,detail,note],
    bank:{side:'front',x:0,count:1,role:'expansion',connector,...placement},
  };
}

function exhibit(parentId,pid,name,purpose,source,dimensions,parts,path) {
  return {
    parentId,
    product:{id:pid.toLowerCase(),name,purpose,source},
    path,
    interfaces:parts.map(({detail})=>detail),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function chassis(model,purpose,rackUnits,heightInches,depthInches,parts) {
  const prefix = model<7700 ? 'N7K' : 'N77';
  return exhibit('nexus7000',prefix+'-C'+model,'Cisco Nexus '+model,purpose,guides[model] ?? guide7000,
    {rackUnits,heightInches,widthInches:17.3,depthInches},parts,
    ['Access or peer switch','Ingress I/O module','Internal chassis forwarding','Egress I/O module','Downstream network']);
}

const ioNote = 'Trace links to Ethernet cages on the installed module. On a chassis running virtual device contexts (VDCs), confirm which context owns the physical port before changing it.';
const supervisorNote = 'The supervisor runs NX-OS and the control plane. Its local console and out-of-band management serve operations. Use matching supported modules for supervisor redundancy.';
const fabricNote = 'These modules carry traffic across the chassis between line cards. Match the installed fabric generation, card support, and required capacity to the chassis.';
const powerNote = 'Size the installed input supplies and feed redundancy for the actual line cards, supervisors, and cooling modules.';

function ioBays(label,detail,count,placement) {
  return part(label,detail,ioNote,'Line-card bay',{count,...placement});
}

function supervisors(detail,count,placement,note=supervisorNote) {
  return part('Supervisor bays',detail,note,'Supervisor bay',{count,...placement});
}

function fabrics(detail,count,placement,note=fabricNote) {
  return part('Fabric module bays',detail,note,'Fabric module bay',{count,...placement});
}

function fans(label,detail,note,count,placement) {
  return part(label,detail,note,'Fan module',{count,...placement});
}

function power(detail,count,placement) {
  return part('Power supply bays',detail,powerNote,'Power supply bay',{count,role:'power',...placement});
}

function nexus7004() {
  return chassis(7004,'Use a compact two-line-card chassis for an installed NX-OS aggregation block. The chassis has two supervisor bays and a direct internal forwarding path between the I/O slots.',7,12.25,24,[
    fans('Fan tray','1 top front tray · N7K-C7004-FAN',
      'The fan tray draws module cooling air from the right side and exhausts it behind the chassis.',1,{y:.94,span:.91,moduleHeight:.18}),
    supervisors('Slots 1 and 2 · horizontal',2,{y:.44,span:.90,rows:2,rowSpacing:.119,moduleHeight:.105}),
    ioBays('Line-card bays','Slots 3 and 4 · horizontal',2,{y:-.19,span:.90,rows:2,rowSpacing:.119,moduleHeight:.105}),
    power('4 bottom front positions · AC, DC, or high-voltage supplies',4,{y:-.92,span:.90,moduleHeight:.19}),
  ]);
}

function nexus7009() {
  return chassis(7009,'Operate a seven-line-card aggregation chassis with front-service Fabric 2 modules and a rear-service fan tray. Trace management and data on separate modules.',14,24.5,24,[
    supervisors('Slots 1 and 2 · horizontal',2,{y:1.01,span:.91,rows:2,rowSpacing:.064,moduleHeight:.055}),
    ioBays('Upper line-card bays','Slots 3–5 · above the fabric modules',3,{y:.58,span:.91,rows:3,rowSpacing:.064,moduleHeight:.055}),
    fabrics('5 front positions · N7K-C7009-FAB-2',5,{y:.12,span:.91,rows:2,rowSpacing:.075,moduleHeight:.066}),
    ioBays('Lower line-card bays','Slots 6–9 · below the fabric modules',4,{y:-.39,span:.91,rows:4,rowSpacing:.064,moduleHeight:.055}),
    fans('Fan tray','1 rear tray · N7K-C7009-FAN',
      'The tray is serviced from the rear. Keep the side-to-side airflow path clear.',1,{side:'rear',y:.18,span:.92,moduleHeight:.69}),
    power('2 bottom rear positions',2,{side:'rear',y:-.94,span:.92,moduleHeight:.20}),
  ]);
}

function nexus7010() {
  return chassis(7010,'Identify a front-to-back airflow chassis with eight vertical line-card positions, central supervisors, and separate system and fabric fan trays.',21,36.75,33.1,[
    ioBays('Left line-card bays','Slots 1–4 · vertical',4,{x:-.57,y:-.05,span:.345,moduleHeight:.46}),
    supervisors('Slots 5 and 6 · vertical',2,{x:0,y:-.05,span:.173,moduleHeight:.46}),
    ioBays('Right line-card bays','Slots 7–10 · vertical',4,{x:.57,y:-.05,span:.345,moduleHeight:.46}),
    fans('System fan trays','2 rear trays · N7K-C7010-FAN-S',
      'These trays cool the front supervisors and I/O modules through the front-to-back airflow path.',2,
      {side:'rear',y:.83,span:.92,rows:2,rowSpacing:.073,moduleHeight:.066}),
    fans('Fabric fan trays','2 rear trays · N7K-C7010-FAN-F',
      'The fabric fan trays provide cooling for the separate rear fabric area.',2,
      {side:'rear',y:.44,span:.92,moduleHeight:.16}),
    fabrics('5 horizontal rear positions · chassis-specific Fabric 1 or Fabric 2',5,
      {side:'rear',y:-.18,span:.92,rows:5,rowSpacing:.055,moduleHeight:.048}),
    power('3 bottom rear positions',3,{side:'rear',y:-.93,span:.92,moduleHeight:.21}),
  ]);
}

function nexus7018() {
  return chassis(7018,'Trace a high-density installed data center core through sixteen horizontal I/O positions and a separate set of vertical fabric modules at the rear.',25,43.75,33.1,[
    ioBays('Upper line-card bays','Slots 1–8 · horizontal',8,{y:.62,span:.91,rows:8,rowSpacing:.046,moduleHeight:.040}),
    supervisors('Slots 9 and 10 · horizontal',2,{y:.024,span:.91,rows:2,rowSpacing:.046,moduleHeight:.040}),
    ioBays('Lower line-card bays','Slots 11–18 · horizontal',8,{y:-.57,span:.91,rows:8,rowSpacing:.046,moduleHeight:.040}),
    fabrics('5 vertical rear positions · chassis-specific Fabric 1 or Fabric 2',5,
      {side:'rear',x:.38,y:.25,span:.54,moduleHeight:.60}),
    fans('Fan trays','2 rear trays beside the fabric module bank',
      'The trays serve the supervisors, I/O modules and fabric. The main modules use side-to-side airflow and the power supplies use front-to-back airflow.',2,
      {side:'rear',x:-.59,y:.25,span:.31,rows:2,rowSpacing:.31,moduleHeight:.29}),
    power('4 bottom rear positions · two rows',4,{side:'rear',y:-.96,span:.92,rows:2,rowSpacing:.105,moduleHeight:.094}),
  ]);
}

function nexus7702() {
  return chassis(7702,'Use a 3 RU Nexus 7700 chassis with one line-card position and one supervisor. All customer traffic terminates on the installed I/O module.',3,5.15,29.1,[
    ioBays('Line-card bay','1 full-width front I/O slot',1,{y:.56,span:.91,moduleHeight:.39}),
    supervisors('1 half-width front position',1,{x:-.50,y:-.57,span:.44,moduleHeight:.40},
      'This chassis uses a single supported supervisor. Its local console and out-of-band management connections serve operations.'),
    power('2 lower-right front positions',2,{x:.50,y:-.57,span:.44,moduleHeight:.40}),
    fans('Fan tray','1 rear tray · N77-C7702-FAN',
      'The tray cools the chassis from front to back. The single I/O module handles network forwarding.',1,
      {side:'rear',span:.92,moduleHeight:.76}),
  ]);
}

function nexus7700(model,rackUnits,height,depth,cards,supplies) {
  const half = cards/2;
  const powerRows = supplies/4;
  const rowPitch = .88/(cards+powerRows+1.22);
  const edge = .425;
  const bankHeight = rowPitch*half;
  const supervisorCenter = edge-bankHeight-rowPitch*.61;
  const lowerBankCenter = supervisorCenter-rowPitch*.61-bankHeight/2;
  const fabricDetail = model===7718
    ? 'N77-C7718-FAB-2'
    : 'N77-C'+model+'-FAB-2 or N77-C'+model+'-FAB-3';

  return chassis(model,'Use '+cards+' I/O slots in a front-to-back airflow Nexus 7700 chassis. Inspect the front line cards and supervisors, then expose the rear fabric bays behind a fan tray.',
    rackUnits,height,depth,[
      ioBays('Upper line-card bays','Slots 1–'+half+' · horizontal',half,
        {y:(edge-bankHeight/2)/.39,span:.91,rows:half,rowSpacing:rowPitch,moduleHeight:rowPitch*.86}),
      supervisors('Slots '+(half+1)+' and '+(half+2)+' · half-width front positions',2,
        {y:supervisorCenter/.39,span:.91,moduleHeight:rowPitch*1.05}),
      ioBays('Lower line-card bays','Slots '+(half+3)+'–'+(cards+2)+' · horizontal',half,
        {y:lowerBankCenter/.39,span:.91,rows:half,rowSpacing:rowPitch,moduleHeight:rowPitch*.86}),
      power(supplies+' bottom front positions · '+(powerRows===1 ? 'one row' : powerRows+' rows'),supplies,
        {y:(-.455+powerRows*rowPitch/2)/.39,span:.91,rows:powerRows,rowSpacing:rowPitch,moduleHeight:rowPitch*.82}),
      fans('Fan trays','3 rear vertical trays · two fabric positions behind each',
        'Match the supported fan generation to the installed line cards. The original fan trays cover the chassis fabric positions.',3,
        {side:'rear',y:.17,span:.91,moduleHeight:.78,covers:'fabric',coverIndex:1}),
      fabrics('6 rear slots · slots 3 and 4 shown behind fan tray 2',2,
        {side:'rear',y:.17,span:.91/3,moduleHeight:.74,layer:'fabric'},
        'The cutaway reveals the middle pair. Check the supported '+fabricDetail+' fabric model and required capacity for this chassis.'),
    ]);
}

function card(pid,purpose,source,dimensions,parts,path) {
  return exhibit('nexus7000-modules',pid,'Cisco '+pid,purpose,source,{mounting:'Chassis module',...dimensions},parts,path);
}

const chassisInterface = part('Internal chassis interface','Chassis midplane contact',
  'This interface joins the line card to chassis power and internal forwarding. The external links terminate on the front of the card.',
  'Midplane edge connector',{side:'rear',span:.73,moduleHeight:.70});
const lineCardPath = ['Server or peer link','Ingress Ethernet port','Line-card forwarding ASIC','Internal chassis fabric','Egress I/O module'];
const dims7000 = {heightInches:1.733,widthInches:15.3,depthInches:21.9};
const dims7700 = {heightInches:1.75,widthInches:15.9,depthInches:21.8};

function ioCard(pid,purpose,source,dimensions,portBanks) {
  return card(pid,purpose,source,dimensions,[...portBanks,chassisInterface],lineCardPath);
}

function optical(label,connector,count,rate,note,placement) {
  return part(label,count+' × '+connector+' · '+rate,note,connector,{role:'data',count,...placement});
}

function f3TenGigabit(platform) {
  const is7000 = platform===7000;
  const banks = Array.from({length:6},(_,index)=>{
    const first = index*8+1;
    return optical('Port group '+(index+1)+' · ports '+first+'–'+(first+7),'SFP/SFP+',8,'1/10 GbE',
      'The eight ports in this hardware group are allocated together to one virtual device context. Check the existing context ownership of the whole group.',
      {x:-.72+index*.266,span:.112,rows:2,rowSpacing:.40});
  });
  return ioCard(is7000?'N7K-F348XP-25':'N77-F348XP-23',
    'Connect 1 or 10 GbE links on a Nexus '+platform+' F3 module. Compare six hardware groups of eight ports before allocating interfaces to a virtual device context.',
    dataSheets+(is7000?'datasheet-c78-733366.html':'datasheet-c78-730273.html'),is7000?dims7000:dims7700,banks);
}

function f3FortyGigabit(platform) {
  const is7000 = platform===7000;
  const count = is7000 ? 12 : 24;
  return ioCard(is7000?'N7K-F312FQ-25':'N77-F324FQ-25',
    'Terminate '+count+' 40 GbE links on a Nexus '+platform+' F3 module and plan any virtual device context handoff in groups of two ports.',
    is7000 ? dataSheets+'data_sheet_c78-728412.html' : guides[7706],is7000?dims7000:dims7700,[
      optical('40 GbE network ports','QSFP+',count,'40 GbE',
        'Coordinate the physical transceiver and both ports of the hardware group. Breakout child interfaces belong to the same context as the parent port group.',
        {x:-.08,span:.77,rows:2,rowSpacing:.40}),
    ]);
}

function n7kF2e() {
  return ioCard('N7K-F248XP-25E','Provide dense 1 or 10 GbE access on a Nexus 7000 F2e line card. Identify its four-port groups for context or service planning.',
    dataSheets+'data_sheet_c78-720322.html',dims7000,[
      optical('1/10 GbE network ports','SFP/SFP+',48,'1/10 GbE',
        'Use supported optics for the negotiated rate. The F2e grouping differs from that of the eight-port F3 design.',
        {x:-.08,span:.80,rows:2,rowSpacing:.40}),
    ]);
}

function n7kHundredGigabit() {
  return ioCard('N7K-F306CK-25','Identify a Nexus 7000 F3 100 GbE line card with six CPAK cages. Inspect the installed optical form factor before planning an uplink.',
    dataSheets+'data_sheet_c78-728422.html',dims7000,[
      optical('100 GbE network ports','CPAK',6,'100 GbE',
        'Select a supported CPAK module and fiber type. Each of the six ports is a separate hardware group for VDC allocation.',
        {x:-.08,span:.76}),
    ]);
}

function supervisorCard(platform) {
  const is7000 = platform===7000;
  const dimensions = is7000
    ? {heightInches:1.18,widthInches:15.35,depthInches:21.85}
    : {heightInches:2.04,widthInches:7.94,depthInches:21.85};
  const ports = [
    part('Management Ethernet','1 × RJ-45 · 10/100/1000 Mb/s',
      'Attach mgmt0 to the out-of-band operations network. The front I/O modules supply user-facing and transit ports.',
      'RJ-45',{role:'management',x:.57,span:.13}),
    part('Serial console','1 × RJ-45 · local console',
      'Use this asynchronous serial port for local NX-OS access before management Ethernet is available.',
      'RJ-45',{role:'console',x:.31,span:.11}),
    part('USB host ports','2 × USB for supported removable storage',
      'Identify the documented storage slot when using a USB device for a maintenance operation.',
      'USB Type-A',{role:'storage',count:2,x:-.50,span:.26}),
  ];
  if (is7000) ports.push(
    part('Auxiliary serial','1 × RJ-45 · asynchronous AUX',
      'This is the separate auxiliary serial connection on the Nexus 7000 Supervisor 2E.',
      'RJ-45',{role:'console',x:.06,span:.11}),
    part('USB device port','1 × USB device connection',
      'The device-side service connector is separate from the USB host storage ports.',
      'USB device',{role:'console',x:-.17,span:.10}),
  );
  return card(is7000?'N7K-SUP2E':'N77-SUP2E',
    'Run the Nexus '+platform+' NX-OS control plane and manage chassis resources and VDCs. Compare the supervisor form factor and management ports with the corresponding '+(is7000?'7700':'7000')+' module.',
    dataSheets+(is7000?'data_sheet_c78-710881.html':'data_sheet_c78-728591.html'),dimensions,
    [...ports,part('Internal chassis interface','Supervisor-to-chassis contact',
      'This connection joins the supervisor to chassis control and power.',
      'Midplane edge connector',{side:'rear',span:.72,moduleHeight:.68})],
    ['Operator console or management network','Supervisor module','NX-OS chassis controls','Configured virtual device context']);
}

function fabricCard(pid,position,source,dimensions) {
  return card(pid,'Provide one internal forwarding plane in the '+position+'. Its service face identifies the module state and its internal contact mates with the chassis.',
    source,{...dimensions,mounting:position+' · schematic'},[
      part('Fabric service face','Status indicators and extraction hardware','Identify the correct fabric slot from chassis inventory.',
        'Fabric module face',{span:.85,moduleHeight:.75}),
      part('Internal fabric contact','Chassis midplane connection','Traffic crosses the chassis through the fabric. External Ethernet connects to the I/O cards.',
        'Fabric midplane connector',{side:'rear',span:.75,moduleHeight:.76}),
    ],['Ingress I/O module','Chassis midplane','Internal fabric plane','Egress I/O module']);
}

export const installedNexusChassisModels = [
  nexus7004(),nexus7009(),nexus7010(),nexus7018(),nexus7702(),
  nexus7700(7706,9,15.75,32,4,4),
  nexus7700(7710,14,24.5,34,8,8),
  nexus7700(7718,26,45.25,35,16,16),
  n7kF2e(),f3TenGigabit(7000),f3FortyGigabit(7000),n7kHundredGigabit(),
  f3TenGigabit(7700),f3FortyGigabit(7700),supervisorCard(7000),supervisorCard(7700),
  fabricCard('N7K-C7009-FAB-2','Nexus 7009 front fabric shelf',guide7000,
    {heightInches:1.4,widthInches:5.3,depthInches:16}),
  fabricCard('N77-C7710-FAB-2','Nexus 7710 rear fabric shelf',guides[7710],
    {heightInches:17,widthInches:2.5,depthInches:15}),
];
