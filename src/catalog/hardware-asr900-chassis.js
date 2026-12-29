const guide902 = 'https://www.cisco.com/c/en/us/td/docs/routers/asr902/hardware/guide/b-asr902-hig/cisco_asr_902_router_overview.html';
const guide903 = 'https://www.cisco.com/c/en/us/td/docs/wireless/asr_900/hardware/installation/b-asr903u-hig/overview.html';
const guide907 = 'https://www.cisco.com/c/en/us/td/docs/routers/asr907/hardware/installation/guide/b-asr907-hig/cisco_asr_907_router_overview.html';
const guide914 = 'https://www.cisco.com/c/en/us/td/docs/routers/asr903/hardware/asr914/guide/b-asr914-hig/cisco_asr_914_router_overview.html';

function part(label, medium, note, connector, role, placement) {
  return {detail:[label,medium,note],bank:{side:'front',count:1,connector,role,...placement}};
}

const slotNote = 'Check compatibility between the chassis slot, route switch processor, software release, and interface module. Match the installed card and its physical port to the configured IOS XE interface.';

function interfaceSlots(numbers, x, bottom, step, span, moduleHeight) {
  return numbers.map((number,index)=>part(`Interface module slot ${number}`,'1 × front interface-module position',slotNote,
    'Interface module bay','expansion',{x,y:bottom+step*index,span,moduleHeight,markerScale:.53}));
}

function rsp(number, x, y, span, moduleHeight, note) {
  return part(`RSP position ${number}`,'1 × route switch processor',note,
    'RSP bay','expansion',{x,y,span,moduleHeight,markerScale:.58});
}

function powerSlots(count, x, y, span, moduleHeight, note, feedDepth = .17) {
  return [
    part('Power supply bays',`${count} × front power-supply positions`,note,
      'Power supply bay','power',{x,y,span,count,moduleHeight,markerScale:.60}),
    part('DC input positions','Power connectors on the installed DC modules',
      'Identify the installed module and feed labels before service. The drawing depicts DC power modules.',
      'DC terminal block','power',{x,y,span:feedDepth,count,spread:span*(count-1)/count,markerScale:.51}),
  ];
}

function fan(label, medium, note, x, y, span, moduleHeight) {
  return part(label,medium,note,'Fan module','expansion',{x,y,span,moduleHeight,markerScale:.55});
}

const smallPowerNote = 'The left bay is PSU 0 and the right bay is PSU 1. Verify the compatible AC or DC module and the power budget for the fitted RSP and fan assembly. Two supported supplies can provide redundant power.';
const sideCooling = [
  part('Side air intake','Right-hand chassis inlet',
    'The chassis draws cooling air from the right when viewed from the front. Leave the intake clear and check the rack airflow arrangement.',
    'Vent','vent',{side:'right',x:0,y:0,span:.58}),
  part('Side exhaust','Left-hand chassis outlet',
    'Keep the left-side exhaust free of cables and rack obstructions. Follow the approved plenum or baffle design if airflow is redirected.',
    'Vent','vent',{side:'left',x:0,y:0,span:.58}),
];

function compactFan(x, moduleHeight, note, alarmContacts) {
  return [
    fan('Fan tray','Front-removable fan assembly',note,x,0,.083,moduleHeight),
    part('Fan-tray alarm connector',alarmContacts,'Check the alarm cabling and input assignments independently of the management RSP and customer data ports.',
      'RJ-45','management',{x,y:-.81,span:.040,markerScale:.51}),
  ];
}

function panels902(utility) {
  return [
    ...interfaceSlots([0,1,2,3],-.64,-.86,.59,.37,.19),
    rsp(0,.31,.51,.49,.44,utility
      ? 'This utility chassis uses the documented A900U-RSP2A-64 or A900U-RSP2A-128. A single RSP handles control, forwarding, and timing. Plan an outage for its replacement.'
      : 'This chassis has one RSP for control, forwarding, and timing. Its management and console connectors belong to the installed processor. Plan an outage for RSP replacement.'),
    ...powerSlots(2,.30,-.74,.49,.32,smallPowerNote),
    ...compactFan(.94,.86,'Check the side-to-side cooling path and the fan tray LEDs. Cisco documents an enhanced tray and a serviceable dust filter for this chassis.',
      'External alarm inputs on the fan tray'),
    ...sideCooling,
  ];
}

function panels903(utility) {
  const note = utility
    ? 'Select the documented utility A900U-RSP2A-64 or A900U-RSP2A-128. Use matching RSPs for chassis redundancy and verify active and standby state before service.'
    : 'Install a compatible RSP. With two identical supported RSPs, verify active and standby roles. Console, out-of-band management, and timing are provided by the installed RSP.';
  return [
    ...interfaceSlots([0,1,2,3,4,5],-.64,-.96,.403,.37,.134),
    rsp(0,.31,-.10,.49,.30,note),
    rsp(1,.31,.84,.49,.30,note),
    ...powerSlots(2,.31,-.91,.49,.227,smallPowerNote),
    ...compactFan(.94,.90,'Use the fan tray specified for the installed RSP and interface modules. The enhanced tray can take a serviceable dust filter.',
      '1 × RJ-45 alarm jack · four inputs'),
    ...sideCooling,
  ];
}

const wideRspNote = 'Install compatible wide RSPs in the two center positions. Check that the installed pair matches and compare active, standby, and synchronization state. Out-of-band management, console, and timing connectors reside on the fitted RSPs.';

const panels907 = [
  part('Lower interface slots 0–7','8 × positions in four pairs',slotNote,
    'Interface module bay','expansion',{count:8,rows:4,x:-.16,y:-.55,span:.79,rowSpacing:.083,moduleHeight:.073,markerScale:.60}),
  part('Upper interface slots 8–15','8 × positions in four pairs',slotNote,
    'Interface module bay','expansion',{count:8,rows:4,x:-.16,y:.84,span:.79,rowSpacing:.082,moduleHeight:.073,markerScale:.60}),
  rsp(0,-.16,0,.80,.091,wideRspNote),
  rsp(1,-.16,.30,.80,.091,wideRspNote),
  ...powerSlots(2,-.49,-1.10,.55,.088,
    'Cisco documents 1200 W AC or DC modules and 1+1 redundancy. Verify both feed and supply health before replacing a module.'),
  fan('Fan tray','Front-removable cooling assembly',
    'Check fan tray status before service. The chassis uses side-to-side airflow unless the supported airflow baffle redirects it front to back.',.88,0,.119,.92),
  part('Fan tray filter','Narrow removable filter position',
    'Inspect the optional front-serviceable filter when troubleshooting restricted cooling. Follow the procedure for this fan assembly.',
    'Filter cover','expansion',{x:1.024,y:0,span:.031,moduleHeight:.90,markerScale:.50}),
  ...sideCooling,
];

const panels914 = [
  ...interfaceSlots([0,2,4,6],-.50,-.417,.112,.35,.038),
  ...interfaceSlots([1,3,5,7],.235,-.417,.112,.35,.038),
  ...interfaceSlots([8,10,12,14],-.50,.269,.107,.35,.038),
  ...interfaceSlots([9,11,13,15],.235,.269,.107,.35,.038),
  rsp(0,-.13,.048,.725,.048,wideRspNote),
  rsp(1,-.13,.192,.725,.048,wideRspNote),
  ...powerSlots(3,-.14,-.52,.70,.053,
    'Cisco specifies three dual-feed 900 W DC power positions in a 2+1 arrangement. Normal chassis operation requires at least two supplies powered on.',.21),
  fan('Upper fan grille','Front intake for the upper fan section',
    'The 14 RU chassis uses front-to-back airflow. Keep the upper intake clear and verify the upper fan section reports healthy.',-.04,.99,.68,.22),
  fan('Lower fan grille','Front intake for the lower fan section',
    'Keep the lower intake clear. Check both fan sections when investigating cooling or power alarms.',-.04,-.98,.68,.22),
  fan('Fan 3 position','Front auxiliary fan position',
    'Identify the separate fan position beside the DC supply row using the chassis service labels.',.76,-.51,.09,.058),
  part('Fan tray input','Separate fan-tray power terminal block',
    'Identify this separately protected fan supply connection on the lower front before servicing a cooling assembly. Use the documented facility power design.',
    'DC terminal block','power',{x:.89,y:-.99,span:.10,markerScale:.51}),
  part('Grounding lugs','Two chassis bonding positions',
    'Use the grounding points shown at the left of the upper and lower fan sections and the approved rack bonding design.',
    'Ground lug','mount',{x:-.84,y:0,count:2,rows:2,rowSpacing:.74,span:.079,markerScale:.51}),
  part('Rear airflow outlet','Front-to-back exhaust',
    'Leave the rear airflow path open. The documented operator service positions and customer interfaces are accessed from the front.',
    'Exhaust','vent',{side:'rear',x:0,count:12,span:.89,markerScale:.57}),
];

function chassis(pid, purpose, source, {rackUnits,widthInches,heightInches,depthInches}, parts) {
  return {
    parentId:'series-routers-asr-903-series-aggregation-services-routers',layout:'coreChassis',
    product:{id:pid.toLowerCase(),name:`Cisco ${pid}`,purpose,source},
    path:['Customer or access router','Installed ASR 900 interface module','RSP forwarding and service policy','Installed aggregation uplink'],
    interfaces:parts.map(({detail})=>detail),
    panel:{faceplate:{rackUnits,widthInches,heightInches,depthInches,banks:parts.map(({bank})=>bank)}},
  };
}

const dimensions902 = {rackUnits:2,widthInches:17.44,heightInches:3.56,depthInches:10.565};
const dimensions903 = {rackUnits:3,widthInches:17.44,heightInches:5.22,depthInches:9.22};

export const asr900ChassisModels = [
  chassis('ASR-902','Use a 2 RU modular aggregation chassis with four interface module slots and a single route switch processor.',guide902,dimensions902,panels902(false)),
  chassis('ASR-902U','Identify the separately documented utility 2 RU chassis with four interface module slots and one utility RSP position.',guide902,dimensions902,panels902(true)),
  chassis('ASR-903','Use a 3 RU modular aggregation chassis with six interface module slots, two RSP positions, and redundant power.',guide903,dimensions903,panels903(false)),
  chassis('ASR-903U','Identify the utility 3 RU chassis with six interface module slots and two positions for matching supported utility RSPs.',guide903,dimensions903,panels903(true)),
  chassis('ASR-907','Use a 7 RU modular chassis with two eight-slot interface banks, two central RSP positions, and a front-serviceable side cooling assembly.',
    guide907,{rackUnits:7,widthInches:17.426,heightInches:12.224,depthInches:10.705},panels907),
  chassis('ASR-914','Use a 14 RU modular aggregation chassis with 16 interface positions, two RSP positions, front-to-back cooling, and three DC power supply bays.',
    guide914,{rackUnits:14,widthInches:21.25,heightInches:24.5,depthInches:17.1},panels914),
];
