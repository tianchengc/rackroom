const catalystData = 'https://www.cisco.com/c/en/us/products/collateral/routers/catalyst-8500-series-edge-platforms/datasheet-c78-744089.html';
const catalystGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/cloud_edge/c8500/hardware-installation-guide/b_C8500_HIG/m_Router_Overview.html';
const catalystLightGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/cloud_edge/c8500l/b-catalyst-8500L-8S4X-edge-platform-hig/m-overview_85L.html';
const ncsSmallData = 'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-500-series-routers/datasheet-c78-744713.html';
const ncsSmallGuide = 'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5xx/hardware/installation/guide/b-ncs540-small-density-routers-hig/m-overview-ncs540-small-density-routers.html';
const ncsPassiveGuide = 'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5xx/hardware/installation/guide/b-ncs540-small-density-passive-cooled-routers/m-overview-ncs540-small-density-passive-cooled-routers.html';
const ncsLargeGuide = 'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5xx/hardware/installation/guide/b-ncs-540-large-density-routers-hig/m-overview-ncs540-arches.html';
const ncsLargeData = 'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-500-series-routers/ncs-540-large-density-router-ds.html';

function part(name, medium, note, layout) {
  return {
    instruction:[name,medium,note],
    bank:{count:1,side:'front',y:0,...layout},
  };
}

function model(parentId, name, purpose, source, {widthInches,depthInches,rackUnits=1}, parts) {
  return {
    parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    interfaces:parts.map(({instruction}) => instruction),
    panel:{faceplate:{rackUnits,widthInches,depthInches,banks:parts.map(({bank}) => bank)}},
  };
}

function ethernet(count, connector, speed, location, x, span, note, rows=2, y=0) {
  return part(`${count} × ${speed} ${connector}`,location,note,
    {count,connector,role:'data',rows,x,y,span});
}

function management(x, y, speed='') {
  return part('Out-of-band management',`RJ-45 Ethernet${speed ? ` · ${speed}` : ''} · front`,
    'Connect to the operations network for IP-based administration. This port has its own management role apart from the forwarding interfaces.',
    {connector:'RJ-45',role:'management',x,y,span:.058});
}

function serialConsole(x, y, side='front') {
  return part('Serial console',`RJ-45 RS-232 · ${side}`,
    'Attach a serial console cable for initial setup or recovery when the IP management path is unavailable.',
    {connector:'RJ-45',role:'console',side,x,y,span:.055});
}

function usbConsole(connector, x, y) {
  return part('USB console',`${connector} · front`,
    'Attach a host computer for local command-line access. The separate USB storage connection is for removable media.',
    {connector,role:'console',x,y,span:.047});
}

function usbStorage(connectors, x, y, rows=1) {
  return part('USB storage',connectors.join(' + '),
    'Attach supported removable media to transfer configuration files, software images, or diagnostics.',
    {count:connectors.length,connector:connectors[0],connectors,role:'storage',rows,x,y,span:rows===2 ? .048 : .055*connectors.length});
}

function externalAlarm(x, y, side='front') {
  return part('External alarms',`RJ-45 dry contact interface · ${side}`,
    'Connect cabinet or site alarm contacts so the operations team can monitor environmental or equipment events.',
    {connector:'RJ-45',role:'alarm',side,x,y,span:.052});
}

function frequencyTiming(x, y, rows=1) {
  return part('Frequency and pulse timing','2 × SMB · 10 MHz and 1 pulse per second',
    'Connect an external clock reference for frequency or phase alignment in a mobile transport network.',
    {count:2,connector:'SMB',role:'timing',rows,x,y,span:rows===2 ? .049 : .09});
}

function timeOfDay(x, y, side='front', combined=false) {
  return part('Time of day',`RJ-45 · ${combined ? 'ToD and 1 PPS' : 'ToD'} · ${side}`,
    'Exchange a time-of-day reference with an external timing system to synchronize equipment across the network.',
    {connector:'RJ-45',role:'timing',side,x,y,span:.053});
}

function power(count, connector, medium, note, {x,span,y=0,side='front',rows=1}) {
  return part(`${side==='front' ? 'Front' : 'Rear'} power`,medium,note,
    {count,connector,role:'power',side,x,y,span,rows});
}

function cooling(count, medium, note, x, span) {
  return part('Rear cooling',medium,note,
    {count,connector:'Fan module',role:'expansion',side:'rear',x,span});
}

const routedOptics = 'Connect a switch, router, or provider handoff with a supported transceiver or direct-attach cable. Match link speeds and media at both ends.';
const edgeBandwidth = 'Choose a supported optic or cable for an upstream aggregation or WAN link.';
const catalystMixedNote = 'This model supports up to 240 Gb/s of simultaneous port bandwidth. Check the Bay 1 and Bay 2 configuration tables before assigning links.';
const catalystStandardSize = {widthInches:17.5,depthInches:18.46};

const catalystStandardRear = [
  power(2,'Power bay','2 hot-swappable bays · 750 W AC or 950 W DC',
    'Use matching power supply PIDs in both bays for power redundancy.',{side:'rear',x:.65,span:.31}),
  cooling(1,'Field-replaceable fan tray','Move air from the port side towards the rear of the chassis.',-.27,.54),
];

function catalystService(y=0, compact=false) {
  return [
    management(-.67,y,'10/100/1000 Mb/s'),
    serialConsole(-.87,y+.27), usbConsole('Micro-USB',-.87,y-.27),
    usbStorage(compact ? ['USB Type-A','USB Type-C'] : ['USB Type-A','USB Type-A'],-.48,y,2),
  ];
}

const catalyst8500 = [
  model('c8500','C8500-12X',
    'Aggregate branch WAN or internet links at an enterprise hub with twelve dual-rate ports in one rack unit. Compare this model with the 12X4QC when the upstream links need 40 or 100 GbE.',
    catalystGuide,catalystStandardSize,[
      ethernet(12,'SFP+','1/10 GbE','Bay 0',.35,.53,routedOptics),
      ...catalystService(),...catalystStandardRear,
    ]),
  model('c8500','C8500-12X4QC',
    'Aggregate high-speed WAN circuits at a hub with physical cages for twelve 1/10 GbE and four 40/100 GbE connections. Budget the active links around the chassis’s 240 Gb/s simultaneous port capacity.',
    catalystData,catalystStandardSize,[
      ethernet(8,'SFP+','1/10 GbE','Bay 0',-.01,.24,catalystMixedNote),
      ethernet(4,'SFP+','1/10 GbE','Bay 1',.34,.12,catalystMixedNote),
      ethernet(1,'QSFP28','40/100 GbE','Bay 1',.56,.067,catalystMixedNote,1),
      part('Bay 2 high-speed ports','2 × 40 GbE QSFP+ + 1 × 40/100 GbE QSFP28',
        `Fit a supported transceiver for each planned uplink. ${catalystMixedNote}`,
        {count:3,connector:'QSFP+',connectors:['QSFP+','QSFP+','QSFP28'],role:'data',x:.80,span:.15,rows:2}),
      ...catalystService(),...catalystStandardRear,
    ]),
  model('c8500','C8500-20X6C',
    'Concentrate WAN and internet connections at a large campus, data center, or regional hub. All twenty 1/10 GbE and six 40/100 GbE ports can be enabled in the same configuration.',
    catalystData,{rackUnits:3,widthInches:17.25,depthInches:26.85},[
      ethernet(20,'SFP+','1/10 GbE','Bay 0',.08,.45,routedOptics,2,.45),
      ethernet(6,'QSFP28','40/100 GbE','High-speed uplinks',.76,.19,edgeBandwidth,2,.45),
      ...catalystService(.45),
      power(4,'Power bay','4 hot-swappable bays · 1100 W AC or 950 W DC',
        'Use matching power supplies. Two modules are required and all installed modules share load.',{x:0,y:-.55,span:.90}),
      cooling(3,'3 field-replaceable fan modules','Each module contributes to front-to-back cooling. The chassis can run with two working fans if one fails.',0,.84),
    ]),
  model('c8500','C8500L-8S4X',
    'Connect an enterprise WAN hub with eight 1 GbE links and four faster 1/10 GbE uplinks in a shorter one-rack-unit chassis.',
    catalystLightGuide,{widthInches:17.5,depthInches:16.25},[
      ethernet(8,'SFP','1 GbE','Built-in Gigabit Ethernet',-.03,.26,routedOptics),
      ethernet(4,'SFP+','1/10 GbE','Built-in dual-rate Ethernet',.44,.15,routedOptics),
      ...catalystService(0,true),
      part('Optional M.2 storage','M.2 module bay','Install supported M.2 storage when the deployment needs local storage capacity.',
        {connector:'M.2',role:'storage',x:.79,span:.123}),
      power(2,'Power bay','2 hot-swappable bays · 400 W AC, DC, or HVAC/HVDC',
        'Use matching power supply PIDs in both bays for power redundancy.',{side:'rear',x:.65,span:.31}),
      cooling(1,'Field-replaceable fan tray','Move air from the port side towards the rear of the chassis.',-.27,.54),
    ]),
];

const smallSize = {widthInches:17.52,depthInches:9.13};
const smallXSize = {widthInches:17.30,depthInches:9.13};
const passiveSize = {rackUnits:2.5,widthInches:17.52,depthInches:15.12};
const largeSize = {widthInches:17.30,depthInches:11.77};
const providerAccess = 'Connect a cell site, access switch, or customer handoff using matched media at both ends.';
const providerUplink = 'Carry aggregated access traffic to the next provider router. Choose supported optics and match the remote port speed.';

function ncsService(timing, taller=false) {
  const lower = taller ? -.28 : -.35;
  const upper = taller ? .22 : .24;
  return [
    management(-.49,upper), externalAlarm(-.49,lower),
    usbConsole('USB Type-A',-.62,upper), usbStorage(['USB Type-A'],-.62,lower),
    serialConsole(-.37,lower),
    ...(timing ? [timeOfDay(-.37,upper),frequencyTiming(-.24,0,2)] : []),
  ];
}

function fixedPower(suffix, feeds=2, singleSupply=false) {
  const dc = suffix==='D';
  const current = dc ? 'DC' : 'AC';
  const medium = `${feeds} × ${current} ${feeds===1 ? 'input' : 'inputs'}`;
  const note = feeds===1 ? 'One fixed internal power supply takes a single AC feed.'
    : singleSupply ? 'Two DC feeds enter one fixed internal power supply. An alternate feed protects against a source failure.'
      : `Two fixed internal ${current} power supplies provide 1+1 redundancy.`;
  return power(feeds,current,medium,note,{x:-.84,span:.18,rows:feeds});
}

function compactSfp(count, first, x, span) {
  return ethernet(count,'SFP/cSFP','1 GbE',`Interfaces ${first}–${first+count*2-1} with cSFP`,x,span,
    `Each physical cage takes a supported single-port SFP or a compact cSFP module. Populate all ${count} cages with dual-port cSFPs to expose ${count*2} logical links.`);
}

const data6Z18G = [
  ethernet(18,'SFP','1 GbE','Interfaces 0–17',.25,.41,providerAccess),
  ethernet(6,'SFP+','1/10 GbE','Interfaces 18–23',.80,.17,providerUplink),
];

const data8Z16G = [
  ethernet(4,'RJ-45','1 GbE','Interfaces 0–3',-.08,.12,providerAccess),
  ethernet(4,'SFP','1 GbE','Interfaces 4–7',.20,.12,providerAccess),
  compactSfp(8,8,.46,.19),
  ethernet(8,'SFP+','1/10 GbE','Interfaces 24–31',.85,.18,providerUplink),
];

const data4Z14G2Q = [
  part('4 × 1 GbE combo interfaces','4 RJ-45 + 4 SFP physical openings · interfaces 0–3',
    'Each logical interface has two physical openings. Choose the copper socket or the paired SFP cage for that interface.',
    {count:8,connector:'SFP',connectors:['RJ-45','SFP','RJ-45','SFP','RJ-45','SFP','RJ-45','SFP'],role:'data',x:.04,span:.20,rows:2}),
  ethernet(10,'SFP','1 GbE','Interfaces 4–13',.43,.25,providerAccess),
  ethernet(4,'SFP+','1/10 GbE','Interfaces 14–17',.75,.10,providerUplink),
  ethernet(2,'SFP28','1/10/25 GbE','Interfaces 18–19',.93,.065,providerUplink),
];

function activePair(pid, purpose, source, dimensions, connections, environmentalTiming=true) {
  return ['A','D'].map(suffix => {
    const powerSupply = environmentalTiming ? fixedPower(suffix) : fixedPower(suffix,suffix==='A' ? 1 : 2,true);
    const variant = suffix==='A' ? 'This model connects to AC power.' : 'This model connects to DC power.';
    return model('ncs540',`${pid}-${suffix}`,`${purpose} ${variant}`,source,dimensions,
      [...connections,...ncsService(environmentalTiming),powerSupply]);
  });
}

function passiveModel(pid, compactCount, uplinkCount) {
  const firstUplink = 8 + compactCount*2;
  return model('ncs540',pid,
    `Use fanless cooling in a provider cabinet. This model aggregates copper and optical access links and offers ${uplinkCount} dual-rate 10 GbE cages for the transport uplink.`,
    ncsPassiveGuide,passiveSize,[
      ethernet(4,'RJ-45','1 GbE','Interfaces 0–3',-.08,.12,providerAccess),
      ethernet(4,'SFP','1 GbE','Interfaces 4–7',.20,.12,providerAccess),
      compactSfp(compactCount,8,.46,.19),
      ethernet(uplinkCount,'SFP+','1/10 GbE',`Interfaces ${firstUplink}–${firstUplink+uplinkCount-1}`,.85,.18,providerUplink),
      ...ncsService(true,true),fixedPower('D'),
    ]);
}

function largeModel(pid, fasterGroup) {
  const fiftyGigabit = fasterGroup==='SFP56';
  return model('ncs540',pid,
    `Aggregate metro or mobile traffic with two links up to 400 GbE, twenty-four cages up to 25 GbE, and ${fiftyGigabit ? 'eight cages up to 50 GbE' : 'two additional cages up to 100 GbE'}.`,
    fiftyGigabit ? ncsLargeGuide : ncsLargeData,largeSize,[
      ethernet(2,'QSFP56-DD','40/100/200/400 GbE','Interfaces 0 and 1',-.21,.105,
        'Use supported high-capacity optics for transport uplinks. Confirm any required breakout mode, optic, and far-end interface together.',1),
      fiftyGigabit ? ethernet(8,'SFP56','1/10/25/50 GbE','Interfaces 2–9',.04,.15,providerUplink)
        : ethernet(2,'QSFP28','40/100 GbE','Interfaces 2 and 3',.04,.105,providerUplink,1),
      ethernet(24,'SFP28','1/10/25 GbE',fiftyGigabit ? 'Interfaces 10–33' : 'Interfaces 4–27',.61,.39,providerAccess),
      power(2,'Power bay','2 hot-swappable 400 W bays · AC and DC',
        'Two supplies provide 1+1 redundancy. This platform supports a mix of AC and DC supplies.',{x:-.82,span:.20}),
      management(-.56,.35),usbStorage(['USB Type-A'],-.56,-.35),usbConsole('USB Type-A',-.45,-.35),
      frequencyTiming(-.39,.35),
      part('GNSS antenna','SMA antenna connector · front',
        'Connect a supported GNSS antenna to derive time and frequency from navigation satellites.',
        {connector:'SMA',role:'timing',x:-.34,y:-.35,span:.05}),
      serialConsole(.61,.28,'rear'),externalAlarm(.77,.28,'rear'),timeOfDay(.84,-.32,'rear',true),
      cooling(6,'6 fixed fans · 5+1 redundancy','Air flows from front to rear through six internal fans.',-.24,.64),
    ]);
}

// All four Catalyst 8500/8500L base PIDs and every PID in the cited NCS 540
// small-density (active and passive cooling) and 400 GbE large-density tables.
// NCS chassis dimensions and power variants use the ordering-table data sheets.
// Layout and service connectors follow the corresponding installation guides.
export const providerHardwareModels = [
  ...catalyst8500,
  ...activePair('N540X-6Z18G-SYS',
    'Aggregate eighteen 1 GbE access links and six dual-rate uplinks at a temperature-hardened provider site.',
    ncsSmallGuide,smallXSize,data6Z18G),
  ...activePair('N540X-8Z16G-SYS',
    'Combine copper and fiber provider handoffs, using compact SFP modules where two 1 GbE links per cage are needed.',
    ncsSmallData,smallSize,data8Z16G),
  ...activePair('N540X-4Z14G2Q',
    'Use copper or fiber for the four combo handoffs and carry aggregated access traffic upstream at up to 25 GbE.',
    ncsSmallData,smallSize,data4Z14G2Q),
  ...activePair('N540-6Z18G-SYS',
    'Use this commercial-temperature chassis for an indoor provider site with eighteen 1 GbE access links and six dual-rate uplinks.',
    ncsSmallData,smallSize,data6Z18G,false),
  model('ncs540','N540X-6Z6G-SYS',
    'Fit six 1 GbE access links, six dual-rate uplinks, and field-replaceable power and cooling in one rack unit.',
    ncsSmallGuide,smallSize,[
      ethernet(6,'SFP','1 GbE','Interfaces 0–5',.14,.29,providerAccess),
      ethernet(6,'SFP+','1/10 GbE','Interfaces 6–11',.70,.29,providerUplink),
      ...ncsService(true),
      power(2,'Power bay','2 field-replaceable AC/DC bays',
        'Fit two modules for 1+1 redundancy. The chassis supports concurrent AC and DC supplies.',{x:-.84,span:.18,rows:2}),
      cooling(1,'Field-replaceable fan tray','Fan redundancy within the tray helps maintain front-to-back cooling.',0,.63),
    ]),
  passiveModel('N540-6Z14S-SYS-D',6,6),
  passiveModel('N540-8Z12G-SYS-D',4,8),
  largeModel('N540-24Q8L2DD-SYS','SFP56'),
  largeModel('N540-24Q2C2DD-SYS','QSFP28'),
];
