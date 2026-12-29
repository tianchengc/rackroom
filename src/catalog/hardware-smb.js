const c1200DataSheet = 'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-1200-series-switches/nb-06-cat1200-ser-data-sheet-cte-en.html';
const c1300DataSheet = 'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-1300-series-switches/nb-06-cat1300-ser-data-sheet-cte-en.html';

const gigabit = '1 Gigabit Ethernet';
const tenGigabit = '1/10 Gigabit Ethernet';
const poePlus = 'PoE+ up to 30 W per port';
const poePlusPlus = 'PoE++ up to 60 W per port';

function front(label, medium, note, connector, role, count, position = {}) {
  return { details:[label,medium,note], bank:{side:'front',connector,role,count,...position} };
}

const serialConsole = front('Serial console','RJ-45 serial',
  'Connect a Cisco serial console cable for local setup or recovery.',
  'RJ-45','console',1,{x:-.84,y:.35,span:.064});
const usbConsole = front('USB console','USB-C',
  'Connect a laptop for local CLI access. USB-C takes precedence when both console connections are present.',
  'USB-C','console',1,{x:-.84,y:-.36,span:.05});
const dedicatedManagement = front('Out-of-band management','RJ-45 · ' + gigabit,
  'Attach a separate management network and reach the switch independently of the normal switching interfaces.',
  'RJ-45','management',1,{x:-.68,span:.064});

function powerInput(external) {
  return {
    details:external
      ? ['DC power input','External AC-to-DC adapter','Connect the DC output of the supported external adapter to this inlet.']
      : ['AC power input','Internal universal AC supply','Connect the rated AC power cord to this inlet on the back of the chassis.'],
    bank:{side:'rear',connector:external ? 'DC' : 'AC',role:'power',count:1,x:.78,span:.14},
  };
}

function access(count, speed = gigabit, poe = '') {
  return front(count + ' copper data ports', speed + (poe ? ' · ' + poe : ''),
    poe ? 'Connect and power compatible phones, cameras or access points. Sum their power draw against the switch budget.'
      : 'Connect wired devices over twisted-pair Ethernet. A copper data port can also carry the upstream connection when configured for that role.',
    'RJ-45','data',count);
}

function optics(count, connector, dedicatedData = false) {
  const speed = connector === 'SFP' ? gigabit : connector === 'SFP28' ? '10G uplink · 25G stack' : tenGigabit;
  const note = connector === 'SFP28'
    ? 'Use supported modules or direct-attach cables for 10G network uplinks. Select compatible 25G links for stacking within the Catalyst 1300X family.'
    : 'Choose supported optics or direct-attach cables to match the far-end interface, speed and reach.';
  return front(count + ' ' + connector + (dedicatedData ? ' data ports' : ' uplinks'),speed,note,
    connector,dedicatedData ? 'data' : 'uplink',count,{x:.84,span:.15,rows:count === 4 ? 2 : 1});
}

function combo(count, connector, role = 'uplink') {
  const speed = connector === 'SFP' ? gigabit : tenGigabit;
  const guidance = 'The ' + count + ' pairs provide ' + count + ' logical ports. Each pair uses either its copper jack or its transceiver slot at one time.';
  return [
    front('Combo ' + connector + ' cages',speed,guidance,connector,role,count,{x:.84,y:-.42,span:.15}),
    front('Combo copper jacks',speed,guidance,'RJ-45',role,count,{x:.84,y:.42,span:.15}),
  ];
}

function positionData(parts, {desktop,management,hasUplinks}) {
  const total = parts.reduce((sum,{bank}) => sum + bank.count,0);
  const left = desktop ? -.55 : management ? -.56 : -.69;
  const right = hasUplinks ? .67 : .94;
  let start = left;
  return parts.map(part => {
    const width = (right-left)*part.bank.count/total;
    const positioned = {...part,bank:{...part.bank,x:start+width/2,span:width*.46,rows:desktop ? 1 : 2}};
    start += width;
    return positioned;
  });
}

function model(parentId, sku, [width,depth,height], data, uplinks, {budget=0,external=false,desktop=false,management=false,purpose,budgetNote=''} = {}) {
  const widthInches = Number((width/25.4).toFixed(2));
  const depthInches = Number((depth/25.4).toFixed(2));
  const heightInches = Number((height/25.4).toFixed(2));
  const ports = data.reduce((sum,{bank}) => sum+bank.count,0);
  const size = desktop ? 'desktop' : width < 300 ? 'compact' : 'rack-mount';
  const use = purpose ?? 'Use this ' + size + ' switch to connect ' + ports + ' wired devices in a branch, classroom or small office.';
  const power = budget ? ' Powered devices share a ' + budget + ' W PoE budget.' + budgetNote : '';
  const parts = [
    ...positionData(data,{desktop,management,hasUplinks:uplinks.length>0}),...uplinks,
    ...(desktop ? [] : [serialConsole,usbConsole]),...(management ? [dedicatedManagement] : []),powerInput(external),
  ];
  return {
    parentId,
    product:{id:sku.toLowerCase(),name:sku,purpose:use+power,source:parentId === 'c1200' ? c1200DataSheet : c1300DataSheet},
    layout:width < 300 ? 'compact' : 'switch',
    interfaces:parts.map(({details}) => details),
    panel:{faceplate:{widthInches,depthInches,heightInches,...(desktop ? {} : {rackUnits:1}),banks:parts.map(({bank}) => bank)}},
  };
}

function accessModel(parentId, suffix, count, depth, uplinks, {budget=0,external=false,multigig,budgetNote} = {}) {
  const width = count < 24 ? 268 : parentId === 'c1200' ? 445 : 444.3;
  const height = parentId === 'c1200' ? 44 : 43.94;
  const name = parentId.toUpperCase() + '-' + suffix;
  const data = multigig ? [access(count-multigig.bank.count,gigabit,poePlus),multigig]
    : [access(count,gigabit,budget ? poePlus : '')];
  return model(parentId,name,[width,depth,height],data,uplinks,{budget,external,budgetNote});
}

const combo1G = combo(2,'SFP');
const twoSfp = [optics(2,'SFP')];
const fourSfp = [optics(4,'SFP')];
const twoSfpPlus = [optics(2,'SFP+')];
const fourSfpPlus = [optics(4,'SFP+')];
const fourSfp28 = [optics(4,'SFP28')];

const desktopPoeIn = {
  ...access(1),
  details:['Port 1 · PoE input','RJ-45 · ' + gigabit + ' · 802.3af input',
    'Connect this port to an upstream PoE switch to carry data and power the desktop switch. The external adapter is preferred when both sources are connected.'],
};

const c1200Models = [
  model('c1200','C1200-8T-D',[160,128,30],[desktopPoeIn,access(7)],[],{
    desktop:true,external:true,
    purpose:'Place this eight-port desktop switch near a small group of wired devices. Use its network-based management and power it through port 1 or the external adapter.',
  }),
  accessModel('c1200','8T-E-2G',8,185,combo1G,{external:true}),
  accessModel('c1200','8P-E-2G',8,185,combo1G,{budget:67,external:true}),
  accessModel('c1200','8FP-2G',8,185,combo1G,{budget:120}),
  accessModel('c1200','16T-2G',16,272,twoSfp),
  accessModel('c1200','16P-2G',16,297,twoSfp,{budget:120}),
  accessModel('c1200','24T-4G',24,240,fourSfp),
  accessModel('c1200','24P-4G',24,299,fourSfp,{budget:195}),
  accessModel('c1200','24FP-4G',24,345,fourSfp,{budget:375}),
  accessModel('c1200','48T-4G',48,288,fourSfp),
  accessModel('c1200','48P-4G',48,350,fourSfp,{budget:375}),
  accessModel('c1200','24T-4X',24,240,fourSfpPlus),
  accessModel('c1200','24P-4X',24,299,fourSfpPlus,{budget:195}),
  accessModel('c1200','24FP-4X',24,345,fourSfpPlus,{budget:375}),
  accessModel('c1200','48T-4X',48,288,fourSfpPlus),
  accessModel('c1200','48P-4X',48,350,fourSfpPlus,{budget:375}),
];

const c1300xModels = [
  model('c1300x','C1300X-10NU-2X',[268,308,43.94],[access(10,'5 Gigabit Ethernet',poePlusPlus)],[optics(2,'SFP28')],{budget:385}),
  accessModel('c1300x','24T-4X',24,270,fourSfp28),
  accessModel('c1300x','24P-4X',24,270,fourSfp28,{budget:385}),
  model('c1300x','C1300X-24MU-4X',[444.3,270,43.94],[access(16,'2.5 Gigabit Ethernet',poePlus),access(8,'2.5 Gigabit Ethernet',poePlusPlus)],fourSfp28,{budget:740}),
  accessModel('c1300x','24NGU-4X',24,270,fourSfp28,{budget:740,multigig:access(8,'5 Gigabit Ethernet',poePlusPlus)}),
  accessModel('c1300x','48T-4X',48,270,fourSfp28),
  accessModel('c1300x','48P-4X',48,340,fourSfp28,{budget:740}),
  accessModel('c1300x','48NGU-4X',48,340,fourSfp28,{budget:740,multigig:access(8,'5 Gigabit Ethernet',poePlusPlus)}),
];

const verifyPowerBudget = ' Cisco lists 370 W in the ordering table and 375 W in the PoE specifications. Verify the available budget on the installed switch.';
const c1300Models = [
  accessModel('c1300','8T-E-2G',8,185,combo1G,{external:true}),
  accessModel('c1300','8P-E-2G',8,185,combo1G,{budget:67,external:true}),
  accessModel('c1300','8FP-2G',8,297,combo1G,{budget:120}),
  accessModel('c1300','16T-2G',16,272,twoSfp),
  accessModel('c1300','16P-2G',16,297,twoSfp,{budget:120}),
  accessModel('c1300','16FP-2G',16,323.3,twoSfp,{budget:240}),
  accessModel('c1300','24T-4G',24,240,fourSfp),
  accessModel('c1300','24P-4G',24,299,fourSfp,{budget:195}),
  accessModel('c1300','24FP-4G',24,350,fourSfp,{budget:375,budgetNote:verifyPowerBudget}),
  accessModel('c1300','48T-4G',48,288,fourSfp),
  accessModel('c1300','48P-4G',48,350,fourSfp,{budget:375,budgetNote:verifyPowerBudget}),
  accessModel('c1300','48FP-4G',48,350,fourSfp,{budget:740}),
  accessModel('c1300','16P-4X',16,297,fourSfpPlus,{budget:120}),
  accessModel('c1300','24T-4X',24,240,fourSfpPlus),
  accessModel('c1300','24P-4X',24,299,fourSfpPlus,{budget:195}),
  accessModel('c1300','24FP-4X',24,350,fourSfpPlus,{budget:375,budgetNote:verifyPowerBudget}),
  accessModel('c1300','48T-4X',48,288,fourSfpPlus),
  accessModel('c1300','48P-4X',48,350,fourSfpPlus,{budget:375,budgetNote:verifyPowerBudget}),
  accessModel('c1300','48FP-4X',48,350,fourSfpPlus,{budget:740}),
  accessModel('c1300','8MGP-2X',8,298,twoSfpPlus,{budget:120,multigig:access(4,'2.5 Gigabit Ethernet',poePlus)}),
  accessModel('c1300','24MGP-4X',24,350,fourSfpPlus,{budget:375,multigig:access(8,'2.5 Gigabit Ethernet',poePlus)}),
  accessModel('c1300','48MGP-4X',48,350,fourSfpPlus,{budget:740,multigig:access(16,'2.5 Gigabit Ethernet',poePlus)}),
  model('c1300','C1300-12XT-2X',[268,300,43.94],[access(12,tenGigabit)],twoSfpPlus,{management:true}),
  model('c1300','C1300-12XS',[268,300,43.94],[optics(10,'SFP+',true)],combo(2,'SFP+','data'),{
    management:true,purpose:'Connect up to 12 switched 10G links using ten dedicated SFP+ cages and two shared copper or SFP+ ports.',
  }),
  model('c1300','C1300-16XTS',[268,300,43.94],[access(8,tenGigabit),optics(8,'SFP+',true)],[],{management:true}),
  model('c1300','C1300-24XS',[444.3,286,43.94],[optics(20,'SFP+',true)],combo(4,'SFP+','data'),{
    management:true,purpose:'Connect up to 24 switched 10G links using 20 dedicated SFP+ cages and four shared copper or SFP+ ports.',
  }),
  model('c1300','C1300-24XT',[444.3,286,43.94],[access(20,tenGigabit)],combo(4,'SFP+','data'),{
    management:true,purpose:'Connect up to 24 switched 10G links using 20 dedicated copper jacks and four shared copper or SFP+ ports.',
  }),
  model('c1300','C1300-24XTS',[444.3,273,43.94],[access(12,tenGigabit),optics(12,'SFP+',true)],[],{management:true}),
];

export const smbHardwareModels = [...c1200Models,...c1300Models,...c1300xModels];
