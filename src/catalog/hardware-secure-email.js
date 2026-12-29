const guideRoot = 'https://www.cisco.com/c/en/us/td/docs/security/content_security/x95_series/hw/guide/';
const lifecycle = 'Cisco ended sales on October 31, 2023 and lists October 31, 2028 as the last date of support.';

const compact = {rackUnits:1,widthInches:16.89,heightInches:1.7,depthInches:29.8};
const fullHeight = {rackUnits:2,widthInches:16.9,heightInches:3.4,depthInches:29.5};

const gateway = {
  parentId:'secure-email',prefix:'ESA',source:guideRoot+'esa/install-esa-x95/overview.html',
  purpose:'Inspect SMTP mail and apply delivery, rejection or quarantine policy at the mail perimeter.',
  dataNote:'Connect to the intended mail network. AsyncOS listener and routing settings determine which interfaces accept or deliver SMTP traffic.',
  opticsNote:' Match the link speed and use Cisco-listed optics. Use the same optic speed in both cages.',
  path:['Sending mail server','Secure Email Gateway SMTP listener','Mail security policy','Receiving mail server'],
};

const manager = {
  parentId:'series-security-content-security-management-appliance',prefix:'SMA',source:guideRoot+'sma/install-sma-x95/overview.html',
  purpose:'Centralize message tracking, reports and quarantine for supported gateways. Inbound mail inspection runs on Secure Email Gateway.',
  dataNote:'Connect to the network that reaches managed gateways. The configured service can receive reports, tracking data or quarantined messages.',
  opticsNote:' Match the link speed and use Cisco-listed optics.',
  path:['Managed Secure Email Gateway','Central tracking or quarantine','Secure Email and Web Manager console','Security operator'],
};

const compactBase = {
  size:compact,usb:[-.69,-.52],management:[-.39,-.52],copper:[[-.29,-.52]],rpc:[-.10,-.52],console:[.01,-.52],
  supply:{x:.66,span:.39,moduleHeight:.69},
};

const copperExpansion = {
  ...compactBase,copper:[[-.54,.44],[-.44,.44],[-.34,.44],[-.24,.44],...compactBase.copper],
};

const fiberExpansion = {
  ...compactBase,fiber:[[-.51,.44],[-.40,.44]],
};

const largeBase = {
  size:fullHeight,usb:[-.28,-.77],management:[-.03,-.77],copper:[[.07,-.77]],rpc:[.22,-.77],console:[.32,-.77],
  supply:{x:.78,span:.18,rows:2,rowSpacing:.50,moduleHeight:.36},
};

const largeCopper = {
  ...largeBase,copper:[[-.57,-.28],[-.47,-.28],[-.37,-.28],[-.27,-.28],...largeBase.copper],
};

const largeFiber = {
  ...largeBase,fiber:[[-.48,.37],[-.37,.37]],
};

function part(label,media,note,bank) {
  return {details:[label,media,note],bank:{side:'rear',count:1,...bank}};
}

function port(label,media,note,connector,role,[x,y],geometry={}) {
  return part(label,media,note,{connector,role,x,y,span:.054,...geometry});
}

function rearParts(family,layout,entryModel) {
  return [
    port(entryModel?'DATA 1 · Management':'MGMT · Management','RJ-45 · Ethernet',
      'Use this interface to reach AsyncOS administration from the management network.','RJ-45','management',layout.management),
    ...layout.copper.map((position,index)=>port(`DATA ${entryModel?2:index+1} · Copper`,
      'RJ-45 · 1 GbE',family.dataNote,'RJ-45','data',position)),
    ...(layout.fiber ?? []).map((position,index)=>port(`DATA ${index+2} · Optical`,
      'SFP+ · 1/10 GbE optical',family.dataNote+family.opticsNote,
      'SFP+','data',position)),
    port('RPC · Remote power cycling','RJ-45 · 1 GbE',
      'Use the separate hardware management connection for remote power cycling.','RJ-45','management',layout.rpc),
    port('Serial console','RJ-45 · RS-232',
      'Connect a local computer with a compatible serial cable for appliance console access.','RJ-45','console',layout.console),
    port('USB 1 and USB 2','2 × USB Type-A',
      'Leave these unsupported connectors unused.','USB Type-A','disabled',layout.usb,{count:2,span:.15}),
  ];
}

function appliance(family,model,layout,drives,watts=770) {
  const entryModel = model.endsWith('195');
  const installedSupplies = entryModel?1:2;
  const {size,supply} = layout;
  const supplyBank = entryModel?{...supply,x:.51,span:.16}:supply;
  const parts = [
    ...rearParts(family,layout,entryModel),
    part('Installed AC power supplies',`${installedSupplies} × ${watts} W AC`,
      entryModel?'The appliance ships with one supply. A second matching supply provides 1+1 redundancy.'
        :'Two hot-swappable supplies provide 1+1 redundancy.',
      {connector:'Power bay',role:'power',...supplyBank,count:installedSupplies}),
    part('Installed storage',`${drives} × 600 GB SAS HDD · ${drives===2?'RAID 1':'RAID 10'}`,
      `The hot-swappable drives occupy front slots 1–${drives}.`,
      {side:'front',connector:'SAS drive tray',role:'drive',count:drives,rows:drives===16?2:1,
        x:drives===2?-.52:0,span:drives===2?.24:.82}),
  ];
  if (entryModel) {
    parts.push(part('Optional PSU 2 bay','Second AC supply position',
      `Install a matching ${watts} W supply here for 1+1 redundancy.`,
      {connector:'Power bay',role:'expansion',...supplyBank,x:.84}));
  }

  const pid = `${family.prefix}-${model}-K9`;
  return {
    parentId:family.parentId,layout:'server',
    product:{id:pid.toLowerCase(),name:pid,source:family.source,purpose:`${family.purpose} ${lifecycle}`},
    interfaces:parts.map(({details})=>details),
    panel:{faceplate:{...size,banks:parts.map(({bank})=>bank)}},
    path:family.path,
  };
}

export const secureEmailHardwareModels = [
  appliance(gateway,'C195',compactBase,2),
  appliance(gateway,'C395',copperExpansion,2),
  appliance(gateway,'C695',copperExpansion,8),
  appliance(gateway,'C695F',fiberExpansion,8),
  appliance(manager,'M195',compactBase,2),
  appliance(manager,'M395',copperExpansion,8),
  appliance(manager,'M695',largeCopper,16,1050),
  appliance(manager,'M695F',largeFiber,16,1050),
];
