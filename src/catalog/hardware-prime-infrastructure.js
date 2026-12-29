const install = 'https://www.cisco.com/c/en/us/td/docs/net_mgmt/prime/infrastructure/3-10/hardware_install/guide/cisco_prime_infrastructure_3_10_appliance_hardware_installation_guide/installation_initial_configuration.html';

function part(label, medium, note, connector, role, placement) {
  return {detail:[label,medium,note],bank:{side:'rear',count:1,connector,role,...placement}};
}

function drives(label, medium, note, count, x, y, span, blank = false) {
  return part(label,medium,note,blank ? 'Drive blank' : 'Drive tray',blank ? 'expansion' : 'drive',
    {side:'front',count,x,y,span,moduleHeight:.31});
}

function frontControl(label, medium, note, connector, role, x, y, placement = {}) {
  return part(label,medium,note,connector,role,{side:'front',x,y,span:.032,...placement});
}

const powerNote = 'Check the front power indicator to distinguish standby power from a running server.';
const locateNote = 'Use the unit identification LED to locate the chassis before servicing it.';
const statusNote = 'Read the system, fan, temperature, power, and network indicators before inspecting service state in Prime Infrastructure.';
const kvmNote = 'Attach the Cisco KVM breakout cable for direct local video, keyboard, and serial console access.';
const blankNote = 'This four-drive example shows the remaining bays with their airflow blanks installed. Record drive positions before moving storage to a replacement chassis.';

const gen2Front = [
  drives('Upper drive bays 1–3','3 populated 2.5-inch bays shown',
    'Cisco documents four 900 GB SAS hard drives in RAID 10 for Gen 2. The example places three drives in the top row and the fourth in the first lower bay.',3,-.42,.43,.59),
  drives('Drive bay 4','1 populated 2.5-inch bay shown',
    'The leftmost lower bay is the fourth populated bay in this example. Identify each installed drive and its array membership in CIMC.',1,-.85,-.51,.196),
  drives('Lower drive bays 5–8','4 example airflow blanks',blankNote,4,.21,-.51,.784,true),
  frontControl('Power','Power button and status LED',powerNote,'Power button','button',.54,.70),
  frontControl('Locator','Unit identification button and LED',locateNote,'Locate','button',.60,.70),
  frontControl('Chassis status','5 hardware status indicators',statusNote,'Status LED','indicator',.70,.70,{count:5,span:.12}),
  frontControl('Front KVM','Cisco VGA, serial, and USB breakout',kvmNote,'KVM','console',.89,.70,{span:.065}),
];

const gen3Front = [
  drives('Upper drive bays 1–4','4 populated 2.5-inch bays shown',
    'Cisco documents a four-drive RAID 10 configuration. This example uses the 1.2 TB SAS hard drive configuration. Cisco also documents a four-drive SSD configuration. Check the exact installed drive inventory in CIMC.',4,-.24,.43,.73),
  drives('Upper drive bay 5','1 example airflow blank',blankNote,1,.73,.43,.18,true),
  drives('Lower drive bays 6–10','5 example airflow blanks',blankNote,5,-.04,-.51,.92,true),
  frontControl('Power','Power button and status LED',powerNote,'Power button','button',.969,.77),
  frontControl('Locator','Unit identification button and LED',locateNote,'Locate','button',.969,.25),
  frontControl('Chassis status','5 hardware status indicators',statusNote,'Status LED','indicator',.967,-.54,{count:5,rows:3,rowSpacing:.14,span:.030}),
  frontControl('Front KVM','Cisco VGA, serial, and USB breakout',kvmNote,'KVM','console',1.016,0,{span:.026}),
];

function rearPorts({lan1,lan2,cimc,serial,vga,usb,locator,power,risers,mlom}) {
  return [
    part('Application management','LAN 1 · RJ-45 · Prime Infrastructure GigabitEthernet0',
      'Configure the Prime Infrastructure management IP on GigabitEthernet0 and use that interface for network-device management, telemetry and application access. Sign in with the Prime Infrastructure account configured during setup.',
      'RJ-45','data',{x:lan1,y:-.49,span:.049}),
    part('Second embedded Ethernet port','LAN 2 · RJ-45',
      'Identify the second motherboard Ethernet connection separately. Verify interface assignment in the appliance configuration before connecting a second link.',
      'RJ-45','data',{x:lan2,y:-.49,span:.049}),
    part('Dedicated Cisco IMC','RJ-45 · 1 GbE · out-of-band hardware access',
      'Configure a separate Cisco IMC address and sign in with the controller account to read drive or power status, use vKVM, or mount a virtual installation image. Access the Prime Infrastructure application through its own management interface.',
      'RJ-45','management',{x:cimc,y:-.49,span:.049}),
    part('Serial console','RJ-45 · RS-232',
      'Use a local serial connection to reach the installer or appliance console. Cisco IMC also supports a separately configured Serial over LAN session.',
      'RJ-45','console',{x:serial,y:-.49,span:.049}),
    part('Rear USB','2 × USB 3.0 Type-A',
      'Connect a local keyboard for service with the VGA output. Remove storage peripherals before installing the appliance image.',
      'USB Type-A','console',{x:usb,y:-.49,count:2,rows:2,rowSpacing:.18,span:.044}),
    part('Rear VGA','DB-15 · monitor output',
      'Connect a monitor to observe the local appliance console.',
      'VGA','console',{x:vga,y:-.49,span:.077}),
    part('Rear locator','Unit identification button and LED',locateNote,'Locate','button',{x:locator,y:-.49,span:.025}),
    part('Power supply bays','2 × 770 W hot-plug AC · 1+1',
      'Connect both installed 770 W supplies for redundancy. Verify input and module health using the power indicators or IMC before servicing a feed.',
      'IEC C14','power',{x:power,span:.36,count:2}),
    part('PCIe riser positions','2 rear PCIe positions',
      'These chassis expansion positions sit above the embedded I/O. Prime Infrastructure uses the documented motherboard ports for network management.',
      'PCIe riser','expansion',{x:risers,y:.53,span:.42,count:2,moduleHeight:.25}),
    part('Modular LAN slot','mLOM chassis bay',
      'This expansion position can accommodate a supported card on the underlying UCS chassis. The Prime Infrastructure model uses its embedded LAN interface for the documented installation.',
      'mLOM bay','expansion',{x:mlom,y:-.46,span:.22,moduleHeight:.29}),
  ];
}

function appliance(pid, displayName, purpose, dimensions, front, rear) {
  const parts = [...front,...rearPorts(rear)];
  return {
    parentId:'support-management-prime-infrastructure',layout:'server',
    product:{id:pid,name:displayName,purpose,source:install},
    interfaces:parts.map(({detail})=>detail),
    panel:{faceplate:{rackUnits:1,heightInches:1.7,...dimensions,banks:parts.map(({bank})=>bank)}},
    path:['Network operator','Prime Infrastructure application','GigabitEthernet0 management network','Monitored network device'],
  };
}

export const primeInfrastructureHardwareModels = [
  appliance('pi-ucs-apl-k9','PI-UCS-APL-K9 · Prime Infrastructure Gen 2',
    'Identify an installed Prime Infrastructure appliance based on the UCS C220 M4 SFF chassis. The documented appliance has 10 CPU cores, 64 GB of memory, and four 900 GB drives. Cisco lists this generation as end of sale.',
    {widthInches:16.89,depthInches:29.8},gen2Front,
    {lan1:-.17,lan2:-.07,cimc:-.38,serial:-.28,vga:.07,usb:-.49,locator:.19,power:.57,risers:-.15,mlom:-.78}),
  appliance('pi-ucsm5-apl-k9','PI-UCSM5-APL-K9 · Prime Infrastructure Gen 3',
    'Identify the 20-core, 64 GB Prime Infrastructure appliance based on the UCS C220 M5 SFF chassis. Cisco also published this generation under the upgrade order PID PI-UCSM5-APL-U-K9. Check the lifecycle notice for service entitlement.',
    {widthInches:16.9,depthInches:29.5},gen3Front,
    {lan1:-.38,lan2:-.27,cimc:.02,serial:.13,vga:-.13,usb:-.48,locator:.21,power:.56,risers:-.08,mlom:-.80}),
];
