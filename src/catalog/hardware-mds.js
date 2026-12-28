const guide = 'https://www.cisco.com/c/en/us/td/docs/';
const legacy = guide + 'switches/datacenter/mds9000/hw/';
const current = guide + 'dcn/mds9000/hw/';

function front(label, medium, note, bank) {
  return {instruction:[label,medium,note],bank:{side:'front',count:1,...bank}};
}

function fibreChannel(count, speeds, {x=.16,span=.77,rows=2,y=0,connector='SFP+',label='Fibre Channel ports',license} = {}) {
  return front(label,count + ' × ' + connector + ' · ' + speeds + ' Gbps Fibre Channel',
    'Connect a host bus adapter or storage target to the fabric, or use an inter-switch link to another Fibre Channel switch. Match the optics and fiber at both ends.' +
    (license ? ' ' + license : ''),
    {count,connector,role:'data',x,y,rows,span});
}

function ipsPorts(label,count,connector,speed,x,span,y=0) {
  return front(label,count + ' × ' + connector + ' · ' + speed + ' GbE',
    'Carry IP storage traffic separately from native Fibre Channel. For Fibre Channel over IP (FCIP), use a routed path to the peer extension switch and check the supported active port combinations.',
    {count,connector,role:'data',x,y,span});
}

function consolePort(x=-.88,y=.45) {
  return front('Local serial console','RJ-45 · RS-232',
    'Connect a console cable to configure or recover the switch locally. Use the Ethernet management port for remote operations.',
    {connector:'RJ-45',role:'console',x,y,span:.055});
}

function management(speed='10/100/1000 Mbps',x=-.88,y=-.38) {
  return front('Out-of-band management','RJ-45 · ' + speed,
    'Connect the primary Ethernet management port to the operations network. Fibre Channel storage traffic uses the optical ports.',
    {connector:'RJ-45',role:'management',x,y,span:.055});
}

function secondaryManagement() {
  return front('Secondary Ethernet jack','RJ-45 · MGMT1',
    'Identify the second Ethernet jack separately from MGMT0. Check the NX-OS release and platform documentation before using it for analytics or other supported functions.',
    {connector:'RJ-45',role:'management',x:-.73,y:-.38,span:.055});
}

function usbPort() {
  return front('USB storage','USB Type-A',
    'Use removable media for supported file operations. Check the model and release documentation for supported uses.',
    {connector:'USB Type-A',role:'storage',x:-.73,y:.45,span:.055});
}

function rear(label,medium,note,{count=1,connector,role,x,span,rows=1}) {
  return {instruction:[label,medium,note],bank:{side:'rear',count,connector,role,x,y:0,span,rows}};
}

function powerSupply(number,x) {
  return rear('Power supply bay ' + number,'1 removable power supply',
    'Use a power supply supported by the chassis and match the airflow direction of the fan modules. Follow the platform’s redundant feed and capacity requirements.',
    {connector:'Power bay',role:'power',x,span:.16});
}

function fanBays(count, x=0, span=.46) {
  return rear('Fan modules',count + ' rear fan module bays',
    'Check the intake and exhaust direction of installed fan and power modules before placing the switch in a rack aisle.',
    {count,connector:'Fan module',role:'expansion',x,span});
}

function pairedPower(fanCount,left=1) {
  return [powerSupply(left,-.77),fanBays(fanCount),powerSupply(3-left,.77)];
}

function mdsModel(parentId,name,pid,purpose,source,[rackUnits,widthInches,depthInches],parts) {
  return {
    parentId,
    product:{id:pid.toLowerCase(),name:name + ' · ' + pid,purpose,source},
    interfaces:parts.map(part => part.instruction),
    panel:{faceplate:{rackUnits,widthInches,depthInches,banks:parts.map(part => part.bank)}},
  };
}

function fixedModel(parentId,name,pid,purpose,source,dimensions,{count,speeds,rows=2,secondEthernet=false,fans,license,leftPower}) {
  return mdsModel(parentId,name,pid,purpose,source,dimensions,[
    fibreChannel(count,speeds,{rows,license}),
    consolePort(),management(),usbPort(),
    ...(secondEthernet ? [secondaryManagement()] : []),
    ...pairedPower(fans,leftPower),
  ]);
}

export const mdsHardwareModels = [
  fixedModel('mds9100','MDS 9124V','DS-C9124V-K9',
    'Use a compact 1 RU, 24-port switch to connect servers and arrays on a smaller 64G Fibre Channel fabric. Expand usable ports in license increments as the fabric grows.',
    legacy + '9124v-k9/installation/cisco-mds-9124v-k9-switch-hardware-installation-guide/overview.html',
    [1,17.3,18],{count:24,speeds:'8/16/32/64',secondEthernet:true,fans:4,license:'The base configuration starts with eight licensed ports.'}),
  mdsModel('mds9100','MDS 9132T','DS-C9132T-K9',
    'Start with 16 built-in Fibre Channel ports in one rack unit. Add the optional line-card expansion module for another 16 optical ports.',
    legacy + '9132t/cisco_mds9132T_hardware_install_guide/overview.html',[1,17.3,20.11],[
      fibreChannel(16,'4/8/16/32',{label:'Built-in Fibre Channel ports',x:-.33,span:.33,
        license:'The base configuration starts with eight licensed ports.'}),
      front('Line-card expansion bay','Optional 16-port Fibre Channel module',
        'Install the compatible line-card expansion module to add 16 more physical ports. Check licensing for the installed ports.',
        {connector:'LEM',role:'expansion',x:.48,y:0,span:.43}),
      consolePort(),management(),usbPort(),secondaryManagement(),...pairedPower(4),
    ]),
  fixedModel('mds9100','MDS 9148S','DS-C9148S-K9',
    'Recognize a 48-port 16G switch in existing SAN installations. Its one rack unit chassis can serve host and target access or link to another Fibre Channel switch.',
    legacy + '9148S/install/guide/9148S_hig/overview.html',
    [1,17.16,16.34],{count:48,speeds:'2/4/8/16',fans:2,leftPower:2,
      license:'The licensed port count depends on the bundle and installed licenses.'}),
  fixedModel('mds9100','MDS 9148T','DS-C9148T-K9',
    'Aggregate servers, arrays, and inter-switch links on a fixed 48-port 32G Fibre Channel switch. Cisco documents three 16-port groups for spreading PortChannel members.',
    legacy + '9148T/cisco_mds9148T_hardware_install_guide/overview.html',
    [1,17.3,22.3],{count:48,speeds:'4/8/16/32',secondEthernet:true,fans:4,
      license:'Additional port licenses activate ports in eight-port increments.'}),
  fixedModel('mds9100','MDS 9148V','DS-C9148V-K9',
    'Connect up to 48 physical Fibre Channel links at the SAN edge in one rack unit. Two 24-port groups allow link placement across groups when building an inter-switch PortChannel.',
    legacy + '9148v-k9/installation/cisco-mds-9148v-k9-switch-hardware-installation-guide/overview.html',
    [1,17.3,18],{count:48,speeds:'8/16/32/64',secondEthernet:true,fans:4,
      license:'The common base configuration starts with 24 licensed ports.'}),
  mdsModel('mds9200','MDS 9220i','DS-C9220I-K9',
    'Extend Fibre Channel between sites over an IP network. The 1 RU switch combines 12 native Fibre Channel ports with six physical IP storage ports. Check the release, licenses, and speed mode to see which IP storage ports can run together.',
    current + 'hig/9220i/cisco-mds-9220i-hardware-installation-guide/overview.html',[1,17.3,20.11],[
      fibreChannel(12,'8/16/32',{label:'Native Fibre Channel ports',x:-.30,span:.35}),
      ipsPorts('IP storage ports 1–3',3,'SFP+','1 or 10',.26,.16),
      ipsPorts('IP storage port 4',1,'SFP28','1, 10 or 25',.52,.055),
      ipsPorts('IP storage port 5',1,'SFP28','25',.68,.055),
      ipsPorts('IP storage port 6',1,'QSFP+','40',.85,.08),
      consolePort(),management(),usbPort(),...pairedPower(4),
    ]),
  mdsModel('mds9200','MDS 9250i','DS-C9250I-K9',
    'Recognize an installed multiservice fabric switch that combines native Fibre Channel, Fibre Channel over Ethernet, and IP storage extension in two rack units.',
    legacy + '9250i/installation/guide/mds_9250i_hig/overview.html',[2,17.22,21.4],[
      fibreChannel(40,'2/4/8/16',{label:'Native Fibre Channel ports',x:-.04,y:-.45,span:.63,
        license:'The base chassis includes licenses for 20 native Fibre Channel ports.'}),
      front('Fibre Channel over Ethernet ports','8 × SFP+ · 10 GbE FCoE',
        'Carry Fibre Channel frames on a compatible converged Ethernet link. Verify the FCoE and Data Center Bridging configuration on the connected equipment.',
        {count:8,connector:'SFP+',role:'data',x:.73,y:-.35,span:.21,rows:2}),
      ipsPorts('IP storage services ports',2,'SFP+','1 or 10',-.49,.13,.19),
      consolePort(),management('10/100 Mbps'),usbPort(),
      powerSupply(1,-.78),
      fanBays(2,0,.40),
      rear('Power supply bays 2 and 3','2 stacked rear 300 W AC power supply bays',
        'The chassis accommodates three supplies in total. Check the active FCoE configuration and the Cisco power redundancy guidance before changing feeds.',
        {count:2,connector:'Power bay',role:'power',x:.78,span:.17,rows:2}),
    ]),
  fixedModel('mds9300','MDS 9396S','DS-C9396S-K9',
    'Recognize the 96-port 16G switch used for higher-density SAN access or aggregation in existing installations.',
    legacy + '9396S/installation/guide/b_mds9396_hardware_install_guide/overview.html',
    [2,17.42,22.28],{count:96,speeds:'2/4/8/10/16',rows:4,fans:2,
      license:'The base chassis starts with 48 licensed ports.'}),
  mdsModel('mds9300','MDS 9396T','DS-C9396T-K9',
    'Aggregate a dense Fibre Channel fabric with 48 base ports and three 16-port line-card expansion modules. Spread redundant links across port groups when planning the fabric.',
    legacy + '9396T/cisco_mds9396T_hardware_install_guide/overview.html',[2,17.42,22.28],[
      fibreChannel(48,'4/8/16/32',{label:'Base Fibre Channel ports',x:.15,y:-.55,span:.76,
        license:'The base chassis starts with 48 licensed ports.'}),
      ...[-.45,.16,.75].map((x,index) => fibreChannel(16,'4/8/16/32',{
        label:'Line-card expansion module ' + (index+1),x,y:.59,span:.25,
        license:'Check port availability and licensing for the installed module.',
      })),
      consolePort(),management(),usbPort(),secondaryManagement(),...pairedPower(2),
    ]),
  fixedModel('mds9300','MDS 9396V','DS-C9396V-K9',
    'Use four 24-port groups to build a dense 64G Fibre Channel access or aggregation switch in two rack units. Match capacity and optic speeds to the connected hosts, arrays, or fabric peers.',
    current + '9396v/cisco_mds9396v_hardware_install_guide/product-overview.html',
    [2,17.4,23.9],{count:96,speeds:'8/16/32/64',rows:4,secondEthernet:true,fans:3,
      license:'The base chassis starts with 48 licensed ports.'}),
];
