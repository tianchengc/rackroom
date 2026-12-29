const fixedPorts = 'https://www.cisco.com/c/en/us/td/docs/iosxr/asr9000/hardware-install/9001-hig/b-asr9001-hardware-installation-guide/b-asr9001-hardware-installation-guide_chapter_011.html';
const data9903 = 'https://www.cisco.com/c/en/us/products/collateral/routers/asr-9000-series-aggregation-services-routers/datasheet-c78-744035.html';

function part(name,medium,note,placement) {
  return {
    interface:[name,medium,note],
    bank:{side:'front',count:1,...placement},
  };
}

function optical(name,count,connector,rate,note,placement) {
  return part(name,count + ' × ' + connector + ' · ' + rate,note,{connector,count,role:'data',...placement});
}

function routeProcessor(number,x) {
  const name = 'RP' + number;
  const timingConnectors = ['RJ-45','RJ-45','RJ-45','Coax DIN 1.0/2.3','Coax DIN 1.0/2.3'];
  const y = .77;
  return [
    part(name + ' timing','2 × SYNC, ToD, 10 MHz and 1 PPS',
      'SYNC ports connect to a supported BITS or J.211 timing source. ToD and the two coax inputs or outputs carry the reference required by the timing design.',
      {connector:'RJ-45',connectors:timingConnectors,role:'timing',count:5,x:x-.23,y,span:.20}),
    part(name + ' management','2 × RJ-45 · 10/100/1000 Mb/s',
      'Connect the route processor to the dedicated out-of-band management network.',
      {connector:'RJ-45',role:'management',count:2,x:x+.08,y,span:.075}),
    part(name + ' console and AUX','2 × RJ-45 · RS-232',
      'Use console for local IOS XR setup or recovery. AUX provides a separate asynchronous serial connection.',
      {connector:'RJ-45',role:'console',count:2,x:x+.25,y,span:.075}),
    part(name + ' service USB','USB 2.0 Type-A','Use supported USB storage for install or maintenance files.',
      {connector:'USB Type-A',role:'storage',x:x+.41,y,span:.040}),
  ];
}

function power(count,placement) {
  return part('Power supply bays',count + ' × rear AC or DC supply positions',
    'Install the compatible power supply type and size the feeds for the expected chassis and optics load. Verify the required redundancy for the site.',
    {side:'rear',connector:'Power supply bay',role:'power',count,...placement});
}

function cooling(count,placement) {
  return part('Fan trays',count + ' rear fan modules',
    'Cooling air moves from front to back. The rear modules are serviced separately from the route processors and fixed interface board.',
    {side:'rear',connector:'Fan module',role:'expansion',count,...placement});
}

function router(name,purpose,source,dimensions,parts) {
  return {
    parentId:'asr9000',
    product:{id:name.toLowerCase(),name:'Cisco ' + name,purpose,source},
    path:['Broadband subscriber','Access and aggregation network','ASR subscriber termination','Provider IP network'],
    interfaces:parts.map(({interface:detail}) => detail),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank}) => bank)}},
  };
}

function slice9902(number,direction) {
  const label = 'Slice ' + number;
  const modes = 'Port modes apply to the whole slice. For example, the default exposes two 100G links and two groups of ten 10G links per slice.';
  const y = -.54;
  return [
    optical(label + ' QSFP-DD',1,'QSFP-DD','up to 100G',
      'The built-in interfaces operate at up to 100 Gb/s per cage on this chassis. Select supported 100G, 40G or breakout options. ' + modes,
      {x:direction*.048,y,span:.041}),
    optical(label + ' QSFP28',3,'QSFP28','up to 100G',
      'Use a supported optic and the slice mode that activates the planned port group. 40G mode requires IOS XR 7.8.x or later.',
      {x:direction*.169,y,span:.067,rows:2,rowSpacing:.18}),
    optical(label + ' SFP28',8,'SFP28','10/25G',
      'Use a supported slice mode for 25G. The mode table includes options for one or two groups of four 25G ports per slice.',
      {x:direction*.821,y,span:.133,rows:2,rowSpacing:.18}),
    optical(label + ' SFP+',12,'SFP+','10G LAN/WAN OTN',
      'These are physical cages. The selected slice mode determines which services are active simultaneously, including supported 1G options.',
      {x:direction*.476,y,span:.181,rows:2,rowSpacing:.18}),
  ];
}

const routeProcessors = [...routeProcessor(0,-.49),...routeProcessor(1,.49)];

function asr9902() {
  return router('ASR-9902',
    'Use a compact 2 RU service edge to terminate broadband subscriber sessions. The fixed board provides up to 800 Gb/s across two independently configured port groups.',
    fixedPorts,{rackUnits:2,heightInches:3.45,widthInches:17.3,depthInches:19},[
      ...slice9902(0,-1),
      ...slice9902(1,1),
      ...routeProcessors,
      cooling(3,{x:0,span:.54,moduleHeight:.74}),
      power(2,{x:0,span:.39,spread:.77,moduleHeight:.74}),
    ]);
}

function asr9903() {
  return router('ASR-9903',
    'Terminate broadband subscriber sessions on a 3 RU service-edge router. Use the fixed Ethernet ports or plan capacity with one supported Port Expansion Card.',
    data9903,{rackUnits:3,heightInches:5.18,widthInches:17.475,depthInches:23.62},[
      optical('Fixed QSFP28 bank · ports 0–15',16,'QSFP28','up to 100G',
        'The fixed board supports up to 1.6 Tb/s. The published 100G and 10G combinations are sixteen 100G, fifteen 100G plus ten 10G, or fourteen 100G plus twenty 10G.',
        {x:-.55,y:.04,span:.40,rows:2,rowSpacing:.13}),
      optical('Fixed SFP+ bank · ports 16–35',20,'SFP+','10G · supported 1G modes',
        'The two ten-port groups share capacity with QSFP28 ports 10 and 14. Choose a 1G or 10G mode for these SFP+ cages. A supported QSFP28 breakout mode provides 25G links.',
        {x:.48,y:.04,span:.48,rows:2,rowSpacing:.13}),
      ...routeProcessors,
      part('Port Expansion Card bay','1 front PEC slot · optional',
        'Install one supported card. A9903-8HG-PEC provides 32 dual-rate 10/25G cages and 16 10G cages. A9903-20HG-PEC provides 15 QSFP28 and 5 QSFP-DD cages, with licensed 400G modes within its 2 Tb/s capacity. Cisco supports BNG on both cards from IOS XR 7.8.1.',
        {connector:'PEC bay',role:'expansion',x:0,y:-.67,span:.93,moduleHeight:.28}),
      power(4,{x:0,y:.54,span:.92,moduleHeight:.39}),
      cooling(4,{x:0,y:-.56,span:.92,moduleHeight:.38}),
    ]);
}

const pecDimensions = {heightInches:1.47,widthInches:16.31,depthInches:15.09,mounting:'ASR 9903 expansion card'};

function pec800G() {
  const dualRate = 'This slice can operate as 16 × 25G on the SFP28 cages or as 24 × 10G across both banks.';
  const tenGigabit = 'These eight cages are active when their slice is configured for 24 × 10G.';
  return router('A9903-8HG-PEC',
    'Add up to 800 Gb/s of port capacity to the ASR 9903. The two independently configured slices let you choose 10G density or 25G access links.',
    fixedPorts,pecDimensions,[
      optical('Slice 4 · ports 0–15',16,'SFP28','10/25G',dualRate,{x:-.72,span:.24,rows:2}),
      optical('Slice 4 · ports 16–23',8,'SFP+','10G',tenGigabit,{x:-.28,span:.16,rows:2}),
      optical('Slice 5 · ports 24–31',8,'SFP+','10G',tenGigabit,{x:.19,span:.16,rows:2}),
      optical('Slice 5 · ports 32–47',16,'SFP28','10/25G',dualRate,{x:.66,span:.24,rows:2}),
    ]);
}

function pec2T() {
  const portGroups = [0,4,8,12,16].map((first,index) =>
    part('Port group ' + (index+1) + ' · ports ' + first + '–' + (first+3),
      '1 × QSFP-DD · 3 × QSFP28',
      'The first cage supports 100G, 200G and licensed 400G modes. The three QSFP28 cages offer 40G or 100G and supported 10G or 25G breakouts. Selecting 400G makes the other three cages in this group unavailable.',
      {connector:'QSFP28',connectors:['QSFP-DD','QSFP28','QSFP28','QSFP28'],role:'data',
        count:4,x:(index-2)*.37,span:.16}));
  return router('A9903-20HG-PEC',
    'Add up to 2 Tb/s to the ASR 9903. Each of the five physical port groups can support a 400G handoff or a combination of lower-rate links.',
    fixedPorts,pecDimensions,portGroups);
}

export const asr9000CompactModels = [asr9902(),asr9903(),pec800G(),pec2T()];
