const installation5000 = 'https://www.cisco.com/c/dam/en/us/td/docs/wireless/asr_5000/platform/ASR5000-Install.pdf';
const installation5500 = 'https://www.cisco.com/c/dam/en/us/td/docs/wireless/asr_5000/platform/ASR5500-Install.pdf';

function part(name,medium,note,connector,placement) {
  return {
    interface:[name,medium,note],
    bank:{side:'front',role:'expansion',connector,count:1,x:0,...placement},
  };
}

function model(parentId,id,name,purpose,source,dimensions,parts) {
  return {
    parentId,
    product:{id,name,purpose,source},
    path:['Mobile device','Radio access and transport','StarOS mobile gateway','Packet data network'],
    interfaces:parts.map(({interface:detail}) => detail),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank}) => bank)}},
  };
}

function slots(first,count,total,placement) {
  const span = .92;
  return {count,x:((first+count/2)/total-.5)*span/.47,span:count*span/total,...placement};
}

function fan(name,note,side,y,moduleHeight) {
  return part(name,'1 × ' + side + '-access fan tray',note,'Fan module',{side,y,span:.94,moduleHeight});
}

const application5000 = {moduleHeight:.67};
const upper5000 = {side:'rear',y:.45,moduleHeight:.32};
const lower5000 = {side:'rear',y:-.45,moduleHeight:.32};
const packetCards5000 = 'Install supported Packet Services Cards for packet and subscriber-session processing. Each application slot has corresponding rear network-card positions.';
const networkCards5000 = 'Install a supported line card for the intended transport. The QGLC provides four Gigabit Ethernet SFP ports. An XGLC provides one 10 Gigabit Ethernet SFP+ port and spans both rear rows at the matching position.';
const lowerNetworkCards5000 = 'These accept supported half-height interface cards. A full-height XGLC that starts in the matching upper slot occupies this position as well.';

function asr5000() {
  return model('asr5000','asr5000-chs-sys-k9','Cisco ASR 5000 · ASR5000-CHS-SYS-K9',
    'Inspect a 14 RU legacy mobile packet-core chassis that hosts StarOS services such as a PDN Gateway. Front processors and rear interface cards work together to connect the configured service to the network.',
    installation5000,{rackUnits:14,heightInches:24.50,widthInches:17.5,depthInches:24},[
      part('Left application-card bank','7 front slots · 1–7',packetCards5000,'Packet Services Card bay',slots(0,7,16,application5000)),
      part('System management cards','2 front slots · 8–9',
        'The System Management Card starts the chassis and loads software images onto the other cards. The companion card provides standby control. Management connections are on the associated rear SPIOs.',
        'SMC bay',slots(7,2,16,application5000)),
      part('Right application-card bank','7 front slots · 10–16',packetCards5000,'Packet Services Card bay',slots(9,7,16,application5000)),
      part('Upper left network-card bank','7 rear slots · 32 down to 26',networkCards5000,'Line-card bay',slots(0,7,16,upper5000)),
      part('Switch Processor I/O cards','2 upper rear slots · 25–24',
        'The rear SPIOs provide copper management Ethernet and RS-232 console access, plus central-office alarm connections and optional BITS timing. The card in slot 24 pairs with the SMC in slot 8, and slot 25 pairs with slot 9.',
        'SPIO bay',slots(7,2,16,upper5000)),
      part('Upper right network-card bank','7 rear slots · 23 down to 17',networkCards5000,'Line-card bay',slots(9,7,16,upper5000)),
      part('Lower left network-card bank','7 rear slots · 48 down to 42',lowerNetworkCards5000,'Line-card bay',slots(0,7,16,lower5000)),
      part('Redundancy crossbar cards','2 lower rear slots · 41–40',
        'The redundancy crossbar cards can route a rear line card to a standby packet processor. RCC 40 serves the upper rear row, and RCC 41 serves the lower rear row.',
        'RCC bay',slots(7,2,16,lower5000)),
      part('Lower right network-card bank','7 rear slots · 39 down to 33',lowerNetworkCards5000,'Line-card bay',slots(9,7,16,lower5000)),
      fan('Upper exhaust fan tray','The upper tray pulls air across the cards and exhausts warmed air through the upper rear vents.','front',1.03,.108),
      fan('Lower intake fan tray','The lower tray draws air in from the lower front and sides. A replaceable particulate filter sits above the tray.','front',-1.04,.095),
      part('DC power filter units','2 rear PFU positions · nominal –48 V DC',
        'Two independent, load-sharing power filter units at the lower rear feed the chassis and its cards from the site power distribution system.',
        'Power Filter Unit',{side:'rear',role:'power',count:2,y:-1.04,span:.93,moduleHeight:.135}),
    ]);
}

const front5500 = {y:-.02,moduleHeight:.536};
const rear5500 = {side:'rear',y:-.02,moduleHeight:.587};
const packetCards5500 = 'Install supported DPC, DPC2 or Universal processing cards. These modules run StarOS traffic and session processing across the shared chassis fabric. External traffic connects through the MIO or UMIO cards.';

function asr5500() {
  return model('asr5500','asr55-chs-sys','Cisco ASR 5500 · ASR55-CHS-SYS',
    'Inspect a 21 RU legacy carrier chassis used for physical StarOS functions such as LTE Serving Gateway and PDN Gateway. Virtualized Packet Core uses software instances on compute servers.',
    installation5500,{rackUnits:21,heightInches:36.75,widthInches:17.25,depthInches:27.5},[
      part('System status cards','2 front slots · 11–12',
        'The system status cards provide chassis status and alarm indicators. Chassis management and external connections are provided by the rear MIO or UMIO cards.',
        'SSC bay',slots(0,2,10,front5500)),
      part('Fabric and storage cards','6 front slots · 13–18',
        'Fabric and Storage Cards connect the processing and I/O cards through the switching fabric and provide shared storage. Cisco specifies four cards for normal redundant operation and supports up to six.',
        'FSC bay',slots(2,6,10,front5500)),
      part('Reserved baffle positions','2 front slots · 19–20',
        'These positions use baffles to maintain airflow through the card cage.',
        'Slot baffle',slots(8,2,10,front5500)),
      part('Left data-processing bank','4 rear slots · 1–4',packetCards5500,'Data Processing Card bay',slots(0,4,10,rear5500)),
      part('Management and external I/O','2 rear slots · 5–6',
        'The MIO or UMIO cards provide local copper management, serial console and optical service handoffs. Supported daughter cards each provide ten 10 GbE SFP+ links. Corresponding ports on the two cards form active and standby pairs.',
        'MIO or UMIO bay',slots(4,2,10,rear5500)),
      part('Right data-processing bank','4 rear slots · 7–10',packetCards5500,'Data Processing Card bay',slots(6,4,10,rear5500)),
      fan('Upper front fan tray','The front and rear trays provide airflow for the front fabric cards and the rear processing and I/O banks.','front',.84,.044),
      fan('Lower front fan tray','Air enters at the front and sides. The lower tray has a replaceable particulate filter.','front',-.94,.044),
      fan('Upper rear fan tray','Warmed air exits at the upper rear and side vents. Keep the exhaust paths clear.','rear',.84,.058),
      fan('Lower rear fan tray','The rear lower tray works with the front and upper trays to cool the chassis. It incorporates a replaceable air filter.','rear',-.94,.058),
      part('Power filter units','2 front PFU positions · A and B',
        'The PFUs are accessed from the upper front. Each serves all four chassis power planes. Cisco also lists this chassis, PFU and fan assembly under the Universal system SKU ASR55-CHS-SYS-U.',
        'Power Filter Unit',{role:'power',count:2,y:1.08,span:.92,moduleHeight:.090}),
      part('Facility DC feed groups','8 feed circuits · 4 per PFU · nominal –48 V DC',
        'The upper rear terminals connect the facility feeds to the two PFUs. Plan redundant site feeds for the four power planes.',
        'DC feed terminals',{side:'rear',role:'power',count:8,y:1.08,span:.92,moduleHeight:.090}),
    ]);
}

const mioCabling = 'https://www.cisco.com/c/dam/en/us/td/docs/wireless/asr_5000/platform/Install-ASR5500/b_ASR5500_Install_chapter_0110.html';
const dpcIndicators = 'https://www.cisco.com/c/en/us/td/docs/wireless/asr_5000/21-28/asr5500-sys-admin/21-28-asr5500-sys-admin/m_troubleshooting_asr5500.html';
const card5500Dimensions = {heightInches:21.75,widthInches:1.75,depthInches:19.5,mounting:'ASR 5500 rear card slot'};

function mio5500() {
  const service = 'Connect a service network using the short-reach optical interfaces. A second MIO in the chassis can provide matching standby ports.';
  return model('asr5500','asr55-mio-10gs2k9','Cisco ASR 5500 MIO · ASR55-MIO-10GS2K9',
    'Inspect the original 20-port short-reach Management and I/O card for rear slot 5 or 6. The Universal UMIO is a separate revision with its own part number and license.',
    mioCabling,card5500Dimensions,[
      part('Upper optical bank · DC-1','10 × SFP+ · 10GBASE-SR · ports 10–19',service,
        'SFP+',{role:'data',count:10,rows:10,y:.33,span:.65,rowSpacing:.031}),
      part('Lower optical bank · DC-2','10 × SFP+ · 10GBASE-SR · ports 20–29',service,
        'SFP+',{role:'data',count:10,rows:10,y:-.48,span:.65,rowSpacing:.031}),
      part('Management Ethernet','2 × 1 GbE RJ-45 · ports 1 and 2',
        'Connect the separate operations and management network.',
        'RJ-45',{role:'management',count:2,rows:2,y:-.99,span:.57,rowSpacing:.038}),
      part('Local console','1 × RS-232 RJ-45 · port 3',
        'Attach a serial terminal for local StarOS CLI access and boot messages.',
        'RJ-45',{role:'console',y:.85,span:.57}),
      part('Local USB','1 × USB port',
        'Use supported USB media for local configuration or maintenance files.',
        'USB',{role:'storage',y:.74,span:.49}),
      part('Card status indicators','Run/Fail, Active, Redundancy, Master and Busy',
        'Use the five indicators to distinguish overall card health, service readiness, standby operation, the active controller, and storage activity.',
        'LED',{role:'indicator',count:5,rows:5,y:1.07,span:.26,rowSpacing:.016}),
    ]);
}

function dpc5500() {
  return model('asr5500','asr55-dpc-k9','Cisco ASR 5500 DPC · ASR55-DPC-K9',
    'Inspect the original Data Processing Card. It handles StarOS packets and sessions over the chassis fabric. DPC2 and UDPC2 are later processing-card revisions.',
    dpcIndicators,card5500Dimensions,[
      part('Run/Fail indicator','Card health LED',
        'Check the overall health of the processor. Steady green indicates normal operation.',
        'LED',{role:'indicator',y:.066,span:.28}),
      part('Active indicator','Processing status LED',
        'Check whether the processor is active and ready to carry its assigned workload.',
        'LED',{role:'indicator',y:0,span:.28}),
      part('Redundancy indicator','Standby status LED',
        'Identify the standby processing card in the chassis redundancy group.',
        'LED',{role:'indicator',y:-.066,span:.28}),
    ]);
}

export const mobilePacketCoreModels = [asr5000(),asr5500(),mio5500(),dpc5500()];
