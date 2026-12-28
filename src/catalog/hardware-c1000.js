const compactGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst1000/hardware/installation/8_16_port_hig/b_c1000_8_16_hig/product_overview.html';
const dataSheet = 'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-1000-series-switches/nb-06-cat1k-ser-switch-ds-cte-en.html';
const regionalDataSheet = 'https://www.cisco.com/c/zh_cn/products/collateral/switches/catalyst-1000-series-switches/nb-06-cat1k-ser-switch-ds-cte-en.html';

const gigabit = '1 Gigabit Ethernet';
const combo = {count:2,connector:'SFP',alternateConnector:'RJ-45',speed:gigabit,uplink:true};
const twoSfp = {count:2,connector:'SFP',speed:gigabit,uplink:true};
const fourSfp = {count:4,connector:'SFP',speed:gigabit,uplink:true};
const fourSfpPlus = {count:4,connector:'SFP+',speed:'10 Gigabit Ethernet',uplink:true};
const consolePort = [
  'Local console','Serial RJ-45 (EIA/TIA-232)',
  'Connect a serial console cable to the front panel for setup and recovery. The connector carries serial traffic.',
];

function accessBank(first,count,speed,poe = '') {
  const last = first + count - 1;
  return {
    panel:{count,connector:'RJ-45',speed:poe ? speed + ' with PoE+' : speed},
    interface:[
      'Access ports ' + first + '–' + last,
      speed + (poe ? ' · ' + poe : ''),
      poe
        ? 'Connect and power compatible access points, phones or cameras. Compare their total power draw with the switch budget.'
        : 'Connect wired endpoints over copper Ethernet. Provide a separate power source for devices that need it.',
    ],
  };
}

function uplinkInterface({count,connector,alternateConnector,speed}) {
  return alternateConnector
    ? [count + ' combo uplinks', speed + ' · SFP or RJ-45',
      'Each logical uplink can use one of its two connector choices. Use an SFP transceiver for supported optics or the associated RJ-45 jack for twisted-pair copper.']
    : [count + ' ' + connector + ' uplinks', speed,
      'Connect toward the upstream switch. Match the transceiver or direct-attach cable to the slot, speed and far-end interface.'];
}

function model(name,count,uplinks,{budget=0,poePorts=budget ? count : 0,externalPower=false,orderingBudget} = {}) {
  const compact = count <= 16;
  const fastEthernet = name.startsWith('C1000FE-');
  const accessSpeed = fastEthernet ? '10/100 Fast Ethernet' : gigabit;
  const partial = poePorts > 0 && poePorts < count;
  const role = compact
    ? 'Use a compact fanless access switch for ' + count + ' wired endpoints in a branch, room or retail space.'
    : 'Use ' + count + ' fixed ' + accessSpeed + ' ports to connect endpoints in a branch wiring closet.';
  const power = partial
    ? ' Ports 1–' + poePorts + ' supply PoE+. Cisco lists ' + budget + ' W in its configuration table and ' + orderingBudget + ' W in its ordering table. Verify available power on the installed switch.'
    : budget
      ? ' The access ports share a ' + budget + ' W PoE+ budget.'
      : ' Connected endpoints use a separate power source.';
  const chassis = externalPower ? ' This model uses an external power adapter.' : '';
  const edge = fastEthernet
    ? ' Its gigabit uplinks carry aggregated traffic from the slower endpoints.'
    : uplinks.includes(fourSfpPlus)
      ? ' Use the 10G uplinks where aggregate endpoint traffic needs additional upstream capacity.'
      : '';
  const access = [];
  if (poePorts) access.push(accessBank(1,poePorts,accessSpeed,partial ? 'PoE+ · Shared power budget' : budget + ' W total PoE+'));
  if (poePorts < count) access.push(accessBank(poePorts + 1,count - poePorts,accessSpeed));
  const powerInput = externalPower
    ? ['Power input','External DC adapter','Connect the supported power adapter to the rear DC input.']
    : ['Power input','Internal AC power supply','Connect the rated AC supply to the rear power input.'];
  return {
    parentId:'c1000',
    product:{
      id:name.toLowerCase(),name,purpose:role + power + chassis + edge,
      source:partial ? regionalDataSheet : compact ? compactGuide : dataSheet,
    },
    layout:compact ? 'compact' : 'switch',
    interfaces:[...access.map(bank => bank.interface),...uplinks.map(uplinkInterface),consolePort,powerInput],
    panel:{
      banks:[...access.map(bank => bank.panel),...uplinks],
      separateUplink:true,frontConsole:true,compact,rows:2,
      powerInput:externalPower ? 'dc' : 'ac',
    },
  };
}

export const c1000Models = [
  model('C1000-8T-2G-L',8,[combo]),
  model('C1000-8T-E-2G-L',8,[combo],{externalPower:true}),
  model('C1000-8P-2G-L',8,[combo],{budget:67}),
  model('C1000-8P-E-2G-L',8,[combo],{budget:67,externalPower:true}),
  model('C1000-8FP-2G-L',8,[combo],{budget:120}),
  model('C1000-8FP-E-2G-L',8,[combo],{budget:120,externalPower:true}),
  model('C1000-16T-2G-L',16,[twoSfp]),
  model('C1000-16T-E-2G-L',16,[twoSfp],{externalPower:true}),
  model('C1000-16P-2G-L',16,[twoSfp],{budget:120}),
  model('C1000-16P-E-2G-L',16,[twoSfp],{budget:120,externalPower:true}),
  model('C1000-16FP-2G-L',16,[twoSfp],{budget:240}),
  model('C1000-24T-4G-L',24,[fourSfp]),
  model('C1000-24PP-4G-L',24,[fourSfp],{budget:120,poePorts:8,orderingBudget:195}),
  model('C1000-24P-4G-L',24,[fourSfp],{budget:195}),
  model('C1000-24FP-4G-L',24,[fourSfp],{budget:370}),
  model('C1000-48T-4G-L',48,[fourSfp]),
  model('C1000-48PP-4G-L',48,[fourSfp],{budget:180,poePorts:12,orderingBudget:370}),
  model('C1000-48P-4G-L',48,[fourSfp],{budget:370}),
  model('C1000-48FP-4G-L',48,[fourSfp],{budget:740}),
  model('C1000-24T-4X-L',24,[fourSfpPlus]),
  model('C1000-24P-4X-L',24,[fourSfpPlus],{budget:195}),
  model('C1000-24FP-4X-L',24,[fourSfpPlus],{budget:370}),
  model('C1000-48T-4X-L',48,[fourSfpPlus]),
  model('C1000-48P-4X-L',48,[fourSfpPlus],{budget:370}),
  model('C1000-48FP-4X-L',48,[fourSfpPlus],{budget:740}),
  model('C1000FE-24T-4G-L',24,[combo,twoSfp]),
  model('C1000FE-24P-4G-L',24,[combo,twoSfp],{budget:195}),
  model('C1000FE-48T-4G-L',48,[combo,twoSfp]),
  model('C1000FE-48P-4G-L',48,[combo,twoSfp],{budget:370}),
];
