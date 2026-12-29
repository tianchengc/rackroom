const installGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/hardware/install/b_c9300_hig/Installing-a-network-module.html';
const switchDataSheet = 'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-9300-series-switches/nb-06-cat9300-ser-data-sheet-cte-en.html';

const uplinkPath = ['Local switch ports','Switching fabric','Removable uplink module','Upstream switch or router'];
const hxnEightPortNote = ' On C9300X-48HXN with IOS XE 17.8.1 or later, ports 1–6 are usable and ports 7–8 stay disabled. Earlier releases enable ports 1–4.';

function part(label, medium, note, geometry) {
  return {details:[label,medium,note],bank:{side:'front',count:1,...geometry}};
}

function ports(connector, count, rates, note, {rows=1,span=.62}={}) {
  return part('Uplink ports '+(count===2 ? '1 and 2' : '1–'+count),
    `${count} × ${connector} · ${rates}`,note,
    {role:'data',connector,count,rows,x:-.18,y:-.12,span,rowSpacing:.35,markerScale:.43});
}

function latch(chassis) {
  if (chassis==='C9300X') {
    return part('Module latch and ejector','C9300X front retention handle',
      'Use the latch and ejector to secure this card in the compatible front uplink bay. The card seats with its faceplate flush to the chassis.',
      {connector:'Ejector and latch',role:'expansion',x:.76,span:.13,moduleHeight:.69,markerScale:.40});
  }
  return part('Module retention hardware','C9300 captive screw or jackscrew',
    'Cisco specifies captive screws for C9300 modules. On the C9300-NM-8X, the jackscrew draws the module fully into the bay.',
    {connector:'Retention screw',role:'mount',x:.77,span:.12,markerScale:.40});
}

function faceplateModule(name, chassis, purpose, uplinks, hostNote, source=installGuide) {
  const parts = [uplinks,latch(chassis),part('Internal host connection',`${chassis} front module bay`,hostNote,
    {side:'rear',connector:'Board connector',role:'expansion',x:0,span:.52,moduleHeight:.56,markerScale:.42})];
  return {
    parentId:'c9300-uplink-modules',
    product:{id:name.toLowerCase(),name,purpose,source},
    path:uplinkPath,
    interfaces:parts.map(({details})=>details),
    // The card shell is schematic. Port counts and connector types follow Cisco's module table.
    panel:{faceplate:{widthInches:6.0,heightInches:1.42,depthInches:4.6,banks:parts.map(({bank})=>bank)}},
  };
}

function blank(name, chassis) {
  const partGuide = part('Uplink bay cover','Blank faceplate · no network ports',
    `Install the blank in the ${chassis} front module bay when the switch has no uplink module. The cover maintains the intended airflow through the switch.`,
    {connector:'Blank faceplate',role:'expansion',x:0,span:.86,moduleHeight:.70,markerScale:.43});
  return {
    parentId:'c9300-uplink-modules',
    product:{id:name.toLowerCase(),name,purpose:`Close an unused ${chassis} network module bay with the documented airflow cover.`,source:installGuide},
    path:['Compatible switch','Unused network module bay','Airflow cover'],
    interfaces:[partGuide.details],
    panel:{faceplate:{widthInches:6.0,heightInches:1.42,depthInches:.45,banks:[partGuide.bank]}},
  };
}

function c9300(name,purpose,uplinks) {
  return faceplateModule('C9300-NM-'+name,'C9300',purpose,uplinks,
    'Use this module with a modular-uplink C9300 SKU. The C9300L and C9300LM have their uplinks built into the switch.');
}

function c9300x(name,purpose,uplinks,hostNote) {
  return faceplateModule('C9300X-NM-'+name,'C9300X',purpose,uplinks,
    hostNote ?? 'Use a supported C9300X switch. Check the chassis and software for active port and breakout limits.',switchDataSheet);
}

export const c9300UplinkHardwareModels = [
  c9300('4G','Connect up to four existing 1 GbE links using supported SFP transceivers.',
    ports('SFP',4,'1 GbE',
      'Use GigabitEthernet interfaces 1/1/1 through 1/1/4 on stack member 1. This module accepts supported 1 GbE SFPs.',{span:.68})),
  c9300('4M','Add four multigigabit twisted-pair Ethernet uplinks to a C9300.',
    ports('RJ-45',4,'100 Mb/s to 10 GbE',
      'The fixed copper jacks negotiate supported speeds of 100 Mb/s, 1, 2.5, 5 or 10 GbE. Verify the far-end speed and cable rating.',{span:.68})),
  c9300('8X','Connect eight 1 or 10 GbE uplinks through an SFP+ module.',
    ports('SFP+',8,'1/10 GbE',
      'Use supported SFP or SFP+ transceivers. On stack member 1, the ports use TenGigabitEthernet1/1/1 through 1/1/8 even with 1 GbE optics.',{rows:2,span:.72})),
  c9300('2Y','Connect two uplinks that can migrate between 1, 10 and 25 GbE as the peer changes.',
    ports('SFP28',2,'1/10/25 GbE',
      'Match a supported SFP, SFP+ or SFP28 transceiver to the far end. Cisco shows TwentyFiveGigabitEthernet interfaces for the 25 GbE configuration.',{span:.45})),
  c9300('2Q','Add two native 40 GbE uplinks to a compatible C9300.',
    ports('QSFP+',2,'40 GbE',
      'In native 40 GbE mode use FortyGigabitEthernet1/1/1 and 1/1/2 on stack member 1. Alternate TenGigabitEthernet entries in the CLI do not represent additional cages.',{span:.51})),
  blank('C9300-NM-BLANK','C9300'),
  c9300x('8M','Add eight multigigabit copper uplinks to a compatible C9300X.',
    ports('RJ-45',8,'multigigabit up to 10 GbE',
      'The eight integrated RJ-45 jacks connect twisted-pair Ethernet.'+hxnEightPortNote,{rows:2,span:.75})),
  c9300x('8Y','Add eight multi-rate SFP28 uplink cages to a compatible C9300X.',
    ports('SFP28',8,'1/10/25 GbE',
      'Confirm the chosen transceiver, configured port speed, and far-end media.'+hxnEightPortNote,{rows:2,span:.75})),
  c9300x('2C','Add two dual-rate uplinks for a 40 or 100 GbE campus backbone.',
    ports('QSFP28',2,'40/100 GbE',
      'Both ports can operate at their native rates on the C9300X-48HXN. Cisco documents breakout on port 1 only on that chassis with IOS XE 17.8.1 or later.',{span:.51})),
  c9300x('4C','Add four dual-rate 40 or 100 GbE uplinks on one of the supported high-bandwidth C9300X models.',
    ports('QSFP28',4,'40/100 GbE',
      'Use matching supported QSFP+ or QSFP28 hardware on the planned link. Verify the port and media at both ends.',{rows:2,span:.55}),
    'Cisco lists this module for C9300X-24Y, C9300X-48HX and C9300X-48TX. Check the exact chassis identifier before installing it.'),
  blank('C9300X-NM-BLANK','C9300X'),
];
