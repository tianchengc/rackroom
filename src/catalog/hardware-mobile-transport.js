const fronthaulGuide = 'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5xx/hardware/installation/guide/b-ncs540-fh-csr-sys/m-overview-ncs540-fh-csr-sys.html';

function part(name, medium, note, connector, role, {x, span, y=0, count=1, rows=1, side='front', spread}) {
  return {
    instruction:[name,medium,note],
    bank:{connector,role,x,span,y,count,rows,side,spread,markerScale:span<.055 ? .44 : undefined},
  };
}

function opticalPorts(name, range, note, connector, count, x, span) {
  return part(name,`${count} × ${connector} · front ports ${range}`,note,connector,'data',{x,span,count,rows:2});
}

const servicePorts = [
  part('GNSS antenna','Coaxial GNSS RF input · front',
    'Connect an external GNSS antenna to the internal receiver for a site time reference. The router can distribute time over the mobile network using PTP.',
    'Coax','timing',{x:-.94,y:.64,span:.047}),
  part('10 MHz reference','SMB mini-coax · front',
    'Connect an external clock for a frequency reference. The connector supports input or output.',
    'SMB','timing',{x:-.94,span:.047}),
  part('One pulse per second','SMB mini-coax · front',
    'Connect a 1 PPS phase reference for clock alignment. The connector supports input or output.',
    'SMB','timing',{x:-.94,y:-.64,span:.047}),
  part('Out-of-band management','10/100/1000 Mb/s RJ-45 · front',
    'Attach this port to the operations network for remote administration.',
    'RJ-45','management',{x:-.82,y:.66,span:.053}),
  part('USB console','USB 2.0 Type-A · front',
    'Use the supported Type-A to Type-A console cable to reach IOS XR or ROMMON from a computer. The USB and serial console paths are mutually exclusive.',
    'USB Type-A','console',{x:-.82,span:.047}),
  part('USB storage','USB Type-A · front',
    'Insert compatible removable media to transfer software or logs or to boot a supported image.',
    'USB Type-A','storage',{x:-.82,y:-.63,span:.047}),
  part('Time of day','RJ-45 RS-422 · ToD and 1 PPS · front',
    'Connect an external timing system. The shared port carries a time-of-day signal and a 1 PPS reference, with input or output configured in software.',
    'RJ-45','timing',{x:-.71,y:.45,span:.047}),
  part('BITS timing reference','RJ-48 · T1/E1 BITS · front',
    'Connect a Building Integrated Timing Supply for a traditional telecom clock reference.',
    'RJ-48','timing',{x:-.60,y:.45,span:.047}),
  part('Serial console','RJ-45 RS-232 · front',
    'Use a serial console cable for initial setup or recovery when IP management is unavailable.',
    'RJ-45','console',{x:-.71,y:-.45,span:.047}),
  part('External alarms','RJ-45 dry contact interface · ALM',
    'Connect up to four external dry contacts, such as cabinet or site alarms. Use the jack marked ALM shown in the installation diagrams.',
    'RJ-45','alarm',{x:-.60,y:-.45,span:.047}),
];

function rearService(watts, modularFans) {
  return [
    part('Dual power supply bays',`2 hot-swappable ${watts} W AC or DC bays · rear`,
      `Install the chassis-specific N540-PWR${watts}-A or N540-PWR${watts}-D power supplies. The two bays provide 1+1 power redundancy.`,
      'Power bay','power',{x:0,span:.32,count:2,side:'rear',spread:.77}),
    part('Rear cooling',`${modularFans ? '6 replaceable fan modules' : '6 internal fans'} · front-to-back airflow`,
      modularFans ? 'The six individual rear fan modules provide 5+1 cooling redundancy.' :
        'The six internal fans provide 5+1 cooling redundancy behind the rear grilles.',
      'Fan module','expansion',{x:0,span:.56,count:6,side:'rear'}),
  ];
}

function model(name, purpose, depthInches, parts) {
  return {
    parentId:'ncs540-fronthaul',
    product:{id:name.toLowerCase(),name,purpose,source:fronthaulGuide},
    interfaces:parts.map(({instruction}) => instruction),
    panel:{faceplate:{rackUnits:1,widthInches:17.5,heightInches:1.72,depthInches,banks:parts.map(({bank}) => bank)}},
  };
}

export const mobileTransportModels = [
  model('N540-FH-CSR-SYS',
    'Connect radios at a cell site and send their traffic upstream. The IOS XR chassis has eight dedicated legacy CPRI ports and four ports that can carry CPRI or Ethernet, including packet-based eCPRI. Cisco demonstrated a hosted fronthaul gateway on the cell-site router to integrate legacy radios with Open RAN.',
    15,[
      opticalPorts('Dedicated legacy CPRI','0–7',
        'Attach supported radio or baseband optics using CPRI options 3 through 8. These eight ports are dedicated to CPRI.',
        'SFP+',8,-.38,.196),
      opticalPorts('CPRI or 1/10 GbE','8–11',
        'Configure each port for legacy CPRI options 3 through 8 or for 1/10 GbE. Ethernet mode can carry packet-based eCPRI.',
        'SFP+',4,-.065,.098),
      opticalPorts('10/25 GbE time-sensitive networking','12–13',
        'Use these Ethernet ports for time-sensitive traffic. Cisco documents IEEE 802.1Qbu frame preemption on this pair.',
        'SFP28',2,.093,.048),
      opticalPorts('1/10 GbE','14–21',
        'Attach Ethernet access devices or a transport handoff with transceivers that match the selected speed.',
        'SFP+',8,.353,.196),
      opticalPorts('1/10/25 GbE','22–25',
        'Use these multi-rate Ethernet ports when a handoff needs up to 25 Gb/s per link.',
        'SFP28',4,.666,.098),
      opticalPorts('100 GbE uplinks','26–27',
        'Carry site traffic toward a fronthaul aggregation router using supported QSFP28 optics.',
        'QSFP28',2,.861,.068),
      ...servicePorts,...rearService(400,false),
    ]),
  model('N540-FH-AGG-SYS',
    'Concentrate mobile fronthaul links at a provider central office. The IOS XR chassis has twenty-four configurable CPRI or Ethernet ports, including support for eCPRI in Ethernet mode, and four 100 GbE uplinks.',
    22.82,[
      opticalPorts('Universal fronthaul ports','0–23',
        'Select legacy CPRI options 3 through 8 or 1/10/25 GbE per port. Ethernet mode can carry eCPRI and supports time-sensitive networking with IEEE 802.1Qbu frame preemption.',
        'SFP28',24,.055,.605),
      opticalPorts('100 GbE uplinks','24–27',
        'Carry aggregated fronthaul traffic toward the transport backbone using supported QSFP28 optics.',
        'QSFP28',4,.863,.14),
      ...servicePorts,...rearService(750,true),
    ]),
];
