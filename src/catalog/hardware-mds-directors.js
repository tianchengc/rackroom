const installation = 'https://www.cisco.com/c/en/us/td/docs/dcn/mds9000/hw/9700/cisco-mds-9700-switching-module-installation-guide/product-overview.html';

function part(name, medium, note, placement) {
  return {
    interface:[name,medium,note],
    bank:{count:1,side:'front',...placement},
  };
}

function lineCards(position, firstSlot, slots, placement) {
  const lastSlot = firstSlot+slots-1;
  return part(position + ' line-card bays',slots + ' horizontal bays · slots ' + firstSlot + '–' + lastSlot,
    'Install the compatible I/O modules for the fabric design. The selected cards determine the available Fibre Channel and storage services ports.',
    {connector:'Line-card bay',role:'expansion',count:slots,rows:slots,...placement});
}

function director({name,purpose,rackUnits,heightInches,widthInches,depthInches,lineSlots,powerRows}) {
  const perHalf = lineSlots/2;
  const powerBays = powerRows*4;
  const frontPitch = .90/(lineSlots+1+powerRows);
  const bankAt = (firstRow, rows) => ({
    x:0,y:(.45-(firstRow+rows/2)*frontPitch)/.39,
    span:.89,rowSpacing:frontPitch,moduleHeight:frontPitch*.86,
  });
  const rearHeight = (lineSlots+1)*frontPitch;
  const rearY = (.45-rearHeight/2)/.39;
  const rear = {side:'rear',y:rearY,moduleHeight:rearHeight*.94};
  const parts = [
    lineCards('Upper',1,perHalf,bankAt(0,perHalf)),
    part('Supervisor bays','2 half-width bays · slots ' + (perHalf+1) + ' and ' + (perHalf+2),
      'Use compatible supervisor modules for fabric control and management. One supervisor operates the chassis and a second can take over if the active supervisor fails.',
      {connector:'Supervisor bay',role:'expansion',count:2,...bankAt(perHalf,1)}),
    lineCards('Lower',perHalf+3,perHalf,bankAt(perHalf+1,perHalf)),
    part('Power supply bays',powerBays + ' front-access bays · ' + powerRows + (powerRows===1 ? ' row' : ' rows') + ' of four',
      'Install supported power supplies and size the separate power grids for the chassis, fabric modules, and installed cards. Verify the remaining capacity when one grid loses power.',
      {connector:'Power supply bay',role:'power',count:powerBays,rows:powerRows,...bankAt(lineSlots+1,powerRows)}),
    part('Rear fan trays','3 trays · front-to-back chassis airflow',
      'Air enters at the port side and exhausts through the rear. From left to right, the trays cover fabric bays 1–2, 3–4, and 5–6. Keep rear exhaust paths clear.',
      {connector:'Fan module',role:'expansion',count:3,...rear,x:0,span:.89,covers:'fabric',coverIndex:1}),
    part('Crossbar fabric module bays','6 rear bays · inspect slots 3 and 4',
      'The crossbar fabric modules carry traffic between line cards. This view reveals the two bays behind tray 2 while the other trays stay in place.',
      {connector:'Fabric module bay',role:'expansion',count:2,...rear,x:0,span:.27,layer:'fabric'}),
  ];
  return {
    parentId:'mds9700',
    product:{id:name.toLowerCase(),name,purpose,source:installation},
    interfaces:parts.map(({interface:detail}) => detail),
    panel:{faceplate:{rackUnits,heightInches,widthInches,depthInches,banks:parts.map(({bank}) => bank)}},
  };
}

export const mdsDirectorHardwareModels = [
  director({
    name:'DS-C9706',
    purpose:'Build a modular Fibre Channel fabric in 9 RU. Four line-card bays serve storage and host connections or links to other Fibre Channel switches.',
    rackUnits:9,heightInches:15.6,widthInches:17.3,depthInches:32,lineSlots:4,powerRows:1,
  }),
  director({
    name:'DS-C9710',
    purpose:'Consolidate a data-center storage fabric in 14 RU. Use the eight line-card bays to spread ports across modules and reserve capacity for maintenance and growth.',
    rackUnits:14,heightInches:24.5,widthInches:17.37,depthInches:34,lineSlots:8,powerRows:2,
  }),
  director({
    name:'DS-C9718',
    purpose:'Aggregate a large Fibre Channel fabric in 26 RU. This 16-line-card chassis calls for planning rack depth, rear service space, fabric capacity and the load on each power grid.',
    rackUnits:26,heightInches:45.25,widthInches:17.3,depthInches:35,lineSlots:16,powerRows:4,
  }),
];
