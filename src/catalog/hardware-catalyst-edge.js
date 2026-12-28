const overview8200 = 'https://www.cisco.com/c/en/us/td/docs/routers/cloud_edge/c8200/hardware_install/b-cat-8200-series-edge-platforms-hig/m-overview-c8200.html';
const overview8300 = 'https://www.cisco.com/c/en/us/td/docs/routers/cloud_edge/c8300/hardware_installation/b-catalyst-8300-series-edge-platforms-hig/m-overview.html';

function bank(count,connector,role,side,x,y,span,rows=1) {
  return {count,connector,role,side,x,y,span,rows};
}

function model(parentId,name,purpose,source,dimensions,connections) {
  return {
    parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    interfaces:connections.map(({label}) => label),
    panel:{faceplate:{...dimensions,banks:connections.map(({part}) => part)}},
  };
}

const moduleNames = {
  NIM:'Network Interface Module',
  SM:'Service Module',
  PIM:'Pluggable Interface Module',
};

const moduleNotes = {
  NIM:'Install a compatible optional interface module to add routed Ethernet, LAN switching, voice, or the provider handoff the branch needs. Check support for this chassis and software release.',
  SM:'Install a compatible optional service module for higher-density switching or branch services such as voice. Check the module size, platform support, power budget, and software before choosing it.',
  PIM:'Install a supported cellular modem and connect its antennas to use LTE or 5G as an alternate transport. Match the pluggable, carrier, and antennas to the deployment.',
};

function expansion(kind,count,side,x,y,span) {
  return {
    part:bank(count,kind,'expansion',side,x,y,span),
    label:[
      kind + (count === 1 ? ' slot' : ' slots'),
      count + ' × ' + moduleNames[kind],
      moduleNotes[kind],
    ],
  };
}

function copper(count,x,y,span) {
  return {
    part:bank(count,'RJ-45','data','front',x,y,span,2),
    label:[
      count + ' × 1G RJ-45',
      'Built-in routed Ethernet · GE 0/0/0–0/0/' + (count-1),
      'Connect a branch switch or a copper provider handoff. IP addressing and the routing configuration decide which network the port serves.',
    ],
  };
}

function pluggable(first,fast,x,y) {
  const connector = fast ? 'SFP+' : 'SFP';
  return {
    part:bank(2,connector,'data','front',x,y,.10,2),
    label:[
      '2 × ' + (fast ? '10G' : '1G') + ' ' + connector,
      'Built-in routed Ethernet · ' + (fast ? '10G' : 'GE') + ' 0/0/' + first + '–0/0/' + (first+1),
      'Use a supported transceiver or cable to reach a switch or WAN handoff. Match the port speed, media, and far-end interface.',
    ],
  };
}

function consolePort(x,y,microUsb=false) {
  const part = bank(microUsb ? 2 : 1,'RJ-45','console','front',x,y,.12);
  if (microUsb) part.connectors = ['RJ-45','Micro-USB'];
  return {
    part,
    label:[
      'Local console',
      microUsb ? 'RJ-45 serial or Micro-USB' : 'RJ-45 serial',
      'Use a console cable for local setup or recovery. Remote management uses configured routed connectivity.',
    ],
  };
}

function powerBay(number,x,y,poe) {
  return {
    part:bank(1,'AC/DC','power','rear',x,y,.20),
    label:[
      'Power supply ' + number,
      'Field-replaceable PSU bay',
      'Install the compatible AC or DC supply. Use independent feeds for redundant operation. ' + poe,
    ],
  };
}

const dimensions8200 = {rackUnits:1,widthInches:17.25,depthInches:11.8};
const connections8200 = [
  copper(2,-.64,.10,.09),
  pluggable(2,false,-.43,.10),
  expansion('PIM',1,'front',-.02,.04,.23),
  expansion('NIM',1,'front',.56,.06,.36),
  consolePort(-.84,-.36),
  {
    part:bank(1,'AC','power','rear',-.67,0,.15),
    label:[
      'Chassis power input',
      'Single fixed internal AC supply',
      'Connect the chassis AC input in the branch rack. This chassis has one system power supply.',
    ],
  },
  {
    part:bank(1,'DC','power','rear',-.42,0,.08),
    label:[
      'Optional PoE adapter input',
      'External module power',
      'Attach the approved external PoE supply when a compatible interface module must power endpoints. The separate AC input powers the chassis.',
    ],
  },
];

function model8300(name,rackUnits,fast) {
  const larger = rackUnits === 2;
  const dimensions = {
    rackUnits,
    widthInches:larger ? 17.25 : 17.5,
    depthInches:larger ? 18.52 : 16.25,
  };
  const ioY = larger ? .50 : .04;
  const connections = [
    copper(4,-.61,ioY,.19),
    pluggable(4,fast,-.36,ioY),
    expansion('NIM',rackUnits,'front',larger ? .16 : -.06,ioY,larger ? .42 : .22),
    expansion('SM',rackUnits,'front',larger ? 0 : .51,larger ? -.51 : .04,larger ? .86 : .36),
    larger ? expansion('PIM',1,'front',.73,.50,.18) : expansion('PIM',1,'rear',.32,0,.19),
    consolePort(-.86,larger ? .44 : -.24,true),
  ];
  const poe = larger ? 'PoE for supported cards requires a separate converter with the AC supply.'
    : 'Supported PoE cards can use the optional AC power supply with integrated PoE.';
  connections.push(powerBay(1,-.75,0,poe),powerBay(0,.75,0,poe));

  const role = larger
    ? 'Fit two network interface modules and two service modules in a 2 RU branch router.'
    : 'Fit a network interface module and a service module in a 1 RU branch router.';
  const uplinks = fast
    ? 'Use the two built-in 10G SFP+ links for higher-capacity handoffs, alongside four 1G copper ports.'
    : 'Use four 1G copper ports and two 1G SFP links for the branch LAN and WAN handoffs.';
  return model('c8300',name,role + ' ' + uplinks,overview8300,dimensions,connections);
}

export const catalystEdgeModels = [
  model('c8200','C8200L-1N-4T',
    'Connect a small branch to its LAN and upstream services with four built-in 1G routed ports. The 8200L ships with 4 GB of DRAM and can use an optional cellular path.',
    overview8200,dimensions8200,connections8200),
  model('c8200','C8200-1N-4T',
    'Connect a small or midsize branch with the same four built-in 1G routed ports as the 8200L. This model ships with 8 GB of DRAM for higher-scale use.',
    overview8200,dimensions8200,connections8200),
  model8300('C8300-1N1S-6T',1,false),
  model8300('C8300-1N1S-4T2X',1,true),
  model8300('C8300-2N2S-6T',2,false),
  model8300('C8300-2N2S-4T2X',2,true),
];
