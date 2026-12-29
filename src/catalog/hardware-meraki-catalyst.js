const catalystDatasheets = 'https://documentation.meraki.com/Switching/Cloud_Management_with_IOS_XE/Product_Information/Overviews_and_Datasheets/';
const ms390Datasheet = 'https://documentation.meraki.com/Switching/MS_-_Switches/Product_Information/Overviews_and_Datasheets/MS390_Datasheet';

const poePlus = 'PoE+ up to 30 W per port';
const upoe = 'Cisco UPOE up to 60 W per port';
const upoePlus = 'Cisco UPOE+ up to 90 W per port';

const families = {
  c9300: {
    parentId:'meraki-catalyst-9300', source:catalystDatasheets + 'Catalyst_9300-M_Datasheet',
    uplinkFamily:'C9300-NM', uplinkExample:'C9300-NM-8X-M for eight 1/10 GbE SFP+ uplinks',
    stacking:'StackWise-480 · 480 Gb/s aggregate', stackCable:'STACK-T1-50CM-M',
    stackPowerFamily:'StackPower', stackPowerCable:'CAB-SPWR-30CM-M',
  },
  c9300l: {
    parentId:'meraki-catalyst-9300l', source:catalystDatasheets + 'Catalyst_9300L-M_Datasheet',
    stacking:'StackWise-320 · 320 Gb/s aggregate', stackCable:'STACK-T3A-50CM-M',
  },
  c9300x: {
    parentId:'meraki-catalyst-9300x', source:catalystDatasheets + 'Catalyst_9300X-M_Datasheet',
    uplinkFamily:'C9300X-NM', uplinkExample:'C9300X-NM-8Y-M for 25 GbE SFP28 or C9300X-NM-2C-M for 40/100 GbE QSFP28',
    stacking:'StackWise-1T · up to 1 Tb/s aggregate', stackCable:'STACK-T1-50CM-M',
    stackPowerFamily:'StackPower+', stackPowerCable:'CAB-SPWR-30CM-M',
  },
  ms390: {
    parentId:'meraki-ms390', source:ms390Datasheet,
    uplinkFamily:'MS390 uplink module', uplinkExample:'MA-MOD-8X10G for eight 10 GbE SFP+ uplinks or MA-MOD-2X40G for two 40 GbE QSFP+ uplinks',
    stacking:'480 Gb/s aggregate', stackCable:'MA-CBL-120G-50CM',
    stackPowerFamily:'StackPower', stackPowerCable:'MA-CBL-SPWR-30CM',
  },
};

function part(name, medium, note, bank) {
  return {instruction:[name,medium,note],bank:{side:'front',count:1,...bank}};
}

function accessBanks({ports,fastPorts=0,speed=1,fastSpeed,optic,power,budget}) {
  const dataSpan = ports === 48 ? .75 : ports === 24 ? .41 : .22;
  const groups = fastPorts ? [[ports-fastPorts,speed],[fastPorts,fastSpeed]] : [[ports,speed]];
  let left = .28-dataSpan;
  return groups.map(([count,rate]) => {
    const span = dataSpan*count/ports;
    const x = (left+span/2)/.47;
    left += span+.021;
    const connector = optic ?? 'RJ-45';
    const rateLabel = optic === 'SFP28' ? '1/10/25 GbE' : rate === 1 ? '1 GbE' : 'up to ' + rate + ' GbE';
    const label = optic ? 'fiber access ports' : (rate === 1 ? 'gigabit access ports' : rate + ' GbE multigigabit access ports');
    const connection = optic
      ? 'Match supported transceivers, optical reach and link speed to the far end.'
      : 'Patch wired endpoints to their assigned VLANs using the cable category required for the link speed.';
    const powerNote = power ? ' Compatible powered devices share ' + budget + ' W with the default supply.' : '';
    return part(count + ' ' + label,connector + ' · ' + rateLabel + (power ? ' · ' + power : ''),connection + powerNote,
      {connector,role:'data',count,rows:2,x,y:-.16,span});
  });
}

function uplink({uplinkFamily,uplinkExample}, pid) {
  if (!uplinkFamily) {
    return part('Fixed optical uplinks','4 × SFP+ · 1/10 GbE',
      'Connect the next switch with supported optics or direct-attach cables. These four ports are built into the front panel.',
      {connector:'SFP+',role:'uplink',count:4,x:.84,y:-.34,span:.15});
  }
  const limitation = pid === 'C9300X-48HXN-M'
    ? ' The 8Y module can use ports 1–6 on this chassis. Ports 7 and 8 are disabled.' : '';
  return part('Modular uplink bay',uplinkFamily,
    'Fit a compatible module such as ' + uplinkExample + '. Check the module and software support for the intended rate.' + limitation,
    {connector:'Uplink module',role:'expansion',x:.84,span:.16});
}

function frontControls(installedMeraki) {
  const ledNote = installedMeraki
    ? 'A white power light means the switch is running and connected to the Meraki cloud. An amber light can indicate initial boot or a cloud connectivity problem.'
    : 'In Cloud configuration, a solid green system light indicates a running switch connected to the Meraki cloud. The blue beacon helps identify the chassis.';
  const status = part('Power and cloud status','Front-panel status light',ledNote,
    {connector:'Status LED',role:'indicator',x:-.92,y:.72,span:.024,markerScale:.70});
  if (installedMeraki) return [status];
  return [status,part('USB console','USB mini Type-B · serial console',
    'Connect a local terminal for supported IOS XE access. Console access depends on firmware and the active configuration source.',
    {connector:'USB mini Type-B',role:'console',x:-.68,y:.72,span:.036,markerScale:.70})];
}

function rearParts(family, {supply}, fixedUplinks, installedMeraki) {
  const {stacking,stackCable,stackPowerFamily,stackPowerCable} = family;
  const rear = (name, medium, note, bank) => part(name,medium,note,{side:'rear',...bank});
  const localManagement = rear('Local management','RJ-45 · dedicated management jack',
    installedMeraki
      ? 'Connect a laptop to reach the Local Status Page. Dashboard connectivity follows the upstream network through a switching port.'
      : 'Use this jack for the Local Status Page in Cloud configuration. Dashboard connectivity follows the upstream network. In Device configuration, management follows the IOS XE setup.',
    {connector:'RJ-45',role:'management',x:fixedUplinks ? -.87 : -.80,y:-.39,span:.042,markerScale:.75});
  const serialConsole = rear('Serial console','RJ-45 · serial console cable',
    'Connect a serial terminal for supported local IOS XE access. Check the device’s firmware and configuration source for console availability.',
    {connector:'RJ-45',role:'console',x:fixedUplinks ? -.87 : -.905,y:fixedUplinks ? .39 : -.39,span:.042,markerScale:.75});
  const dataStackNote = fixedUplinks
    ? 'Install the two port adapters from the optional C9300L-STAK-KIT2-M, then close the data ring with ' + stackCable + ' leads. Stack with compatible 9300L switches.'
    : 'Connect the data ring with supported leads such as ' + stackCable + '.' + (family === families.c9300x
      ? ' A supported mixed 9300X/9300 stack operates at 480 Gb/s.' : '');
  const stackData = rear(fixedUplinks ? 'Optional data stack ports' : 'Data stack ports',stacking,dataStackNote,
    {connector:'StackWise',role:'stack',count:2,x:-.38,span:.074,spread:.147,markerScale:.80});
  const powerStack = stackPowerFamily ? [rear(stackPowerFamily,'2 × dedicated power stack connectors',
    'Link compatible switches using supported cables such as ' + stackPowerCable + ' to share supply capacity in a power ring.',
    {connector:stackPowerFamily,role:'power',count:2,rows:2,x:.102,span:.085,moduleHeight:.30,markerScale:.80})] : [];
  const fans = rear('Cooling modules','3 × replaceable fan modules',
    'Check the fan status before replacing a module and keep airflow clear around the rack.',
    {connector:'Fan module',role:'expansion',count:3,x:-.38,span:.345,spread:.294});
  const supplyPart = installedMeraki ? 'MA-PWR-' + supply + 'WAC' : 'PWR-C1-' + supply + 'WAC-P-M';
  const power = rear('Power supply bays','2 × removable AC supply bays',
    'This SKU ships with one ' + supply + ' W supply (' + supplyPart + '). An approved second supply can provide redundancy or increase the available power budget.',
    {connector:'Power supply',role:'power',count:2,x:.58,span:.39});
  return [localManagement,...(installedMeraki ? [] : [serialConsole]),stackData,...powerStack,fans,power];
}

function exhibit(pid, family, spec) {
  const installedMeraki = family === families.ms390;
  const fixedUplinks = family === families.c9300l;
  const parts = [...accessBanks(spec),uplink(family,pid),...frontControls(installedMeraki),
    ...rearParts(family,spec,fixedUplinks,installedMeraki)];
  return {
    parentId:family.parentId,
    product:{id:pid.toLowerCase(),name:(installedMeraki ? 'Cisco Meraki ' : 'Cisco Catalyst ') + pid,
      purpose:spec.purpose,source:family.source},
    interfaces:parts.map(({instruction}) => instruction),
    panel:{faceplate:{widthInches:17.5,heightInches:1.73,depthInches:spec.depth,rackUnits:1,
      banks:parts.map(({bank}) => bank)}},
  };
}

const classicModels = {
  '24S':{ports:24,optic:'SFP',depth:17.7,supply:715,
    purpose:'Terminate 24 one-gigabit fiber access connections for equipment that needs extended reach or electrical isolation.'},
  '24T':{ports:24,depth:17.7,supply:350,
    purpose:'Connect up to 24 independently powered office endpoints. Select the uplink module separately for the distribution link.'},
  '24P':{ports:24,depth:17.7,supply:715,power:poePlus,budget:445,
    purpose:'Connect and power up to 24 compatible gigabit phones, cameras or access points from a campus wiring closet.'},
  '24U':{ports:24,depth:19.2,supply:1100,power:upoe,budget:830,
    purpose:'Serve gigabit endpoints that need more power than PoE+, such as compatible access points or building devices.'},
  '24UX':{ports:24,speed:10,depth:20.2,supply:1100,power:upoe,budget:560,
    purpose:'Connect higher-speed Wi‑Fi access points on any of the 24 multigigabit ports and budget power for the full group.'},
  '48S':{ports:48,optic:'SFP',depth:19.2,supply:715,
    purpose:'Consolidate 48 one-gigabit fiber access connections into one rack unit and size the upstream connection separately.'},
  '48T':{ports:48,depth:17.7,supply:350,
    purpose:'Terminate a dense set of self-powered gigabit endpoints on a campus access switch with a replaceable uplink module.'},
  '48P':{ports:48,depth:17.7,supply:715,power:poePlus,budget:437,
    purpose:'Patch a floor’s worth of gigabit phones, cameras and access points into a shared PoE+ access switch.'},
  '48U':{ports:48,depth:19.2,supply:1100,power:upoe,budget:822,
    purpose:'Provide dense gigabit access where devices need the higher power available through Cisco UPOE.'},
  '48UXM':{ports:48,speed:2.5,fastPorts:12,fastSpeed:10,depth:22.2,supply:1100,power:upoe,budget:490,
    purpose:'Use ports 1–36 for up to 2.5 GbE and ports 37–48 for compatible equipment that needs up to 10 GbE.'},
  '48UN':{ports:48,speed:5,depth:22.2,supply:1100,power:upoe,budget:645,
    purpose:'Give a dense closet of powered, multigigabit access points up to 5 GbE per access link.'},
};

const fixedModels = {
  '24T':{ports:24,depth:17.7,supply:350,
    purpose:'Connect a compact floor of self-powered gigabit devices with four built-in optical uplinks.'},
  '24P':{ports:24,depth:17.7,supply:715,power:poePlus,budget:505,
    purpose:'Connect phones and access points on 24 gigabit PoE+ ports with four optical uplinks already in the chassis.'},
  '24UXG':{ports:24,fastPorts:8,fastSpeed:10,depth:19.2,supply:1100,power:upoe,budget:880,
    purpose:'Mix 16 gigabit devices and eight higher-speed access links for powered equipment on the same switch.'},
  '48T':{ports:48,depth:17.7,supply:350,
    purpose:'Serve up to 48 independently powered gigabit endpoints where four fixed 1/10 GbE uplinks meet the upstream requirement.'},
  '48P':{ports:48,depth:17.7,supply:715,power:poePlus,budget:505,
    purpose:'Patch gigabit PoE+ endpoints for a floor and use the fixed optical ports to reach the distribution layer.'},
  '48PF':{ports:48,depth:19.2,supply:1100,power:poePlus,budget:890,
    purpose:'Select a larger default PoE+ budget for a closet with many powered gigabit endpoints.'},
  '48UXG':{ports:48,fastPorts:12,fastSpeed:10,depth:19.2,supply:1100,power:upoe,budget:675,
    purpose:'Combine 36 gigabit drops and 12 multigigabit access links while using fixed optical uplinks to reach distribution.'},
};

const highSpeedModels = {
  '12Y':{ports:12,optic:'SFP28',depth:19.2,supply:715,
    purpose:'Connect a small group of fiber or supported direct-attach access links at up to 25 GbE.'},
  '24Y':{ports:24,optic:'SFP28',depth:20.7,supply:715,
    purpose:'Terminate 24 fiber-capable access links at up to 25 GbE and select a separate uplink module for aggregation.'},
  '24HX':{ports:24,speed:10,depth:20.63,supply:1100,power:upoePlus,budget:735,
    purpose:'Run high-speed copper access with UPOE+ for compatible endpoints that need both bandwidth and power.'},
  '48TX':{ports:48,speed:10,depth:22.03,supply:715,
    purpose:'Pack 48 multigigabit copper links for independently powered endpoints into one rack unit.'},
  '48HX':{ports:48,speed:10,depth:22.03,supply:1100,power:upoePlus,budget:590,
    purpose:'Build a dense multigigabit copper access layer. Cisco limits how many ports can supply 90 W, and the installed supplies set the shared power budget.'},
  '48HXN':{ports:48,speed:5,fastPorts:8,fastSpeed:10,depth:20.63,supply:1100,power:upoePlus,budget:690,
    purpose:'Allocate 40 multigigabit links for speeds up to 5 GbE and eight for equipment requiring up to 10 GbE.'},
};

// These installed MS390 variants share the listed physical access and power specifications with the corresponding 9300-M variants.
const ms390Models = {'24':'24T','24P':'24P','24U':'24U','24UX':'24UX',
  '48':'48T','48P':'48P','48U':'48U','48UX':'48UXM','48UX2':'48UN'};

export const merakiCatalystHardwareModels = [
  ...Object.entries(classicModels).map(([sku,spec]) => exhibit('C9300-' + sku + '-M',families.c9300,spec)),
  ...Object.entries(fixedModels).map(([sku,spec]) => exhibit('C9300L-' + sku + '-4X-M',families.c9300l,spec)),
  ...Object.entries(highSpeedModels).map(([sku,spec]) => exhibit('C9300X-' + sku + '-M',families.c9300x,spec)),
  ...Object.entries(ms390Models).map(([sku,classic]) => exhibit('MS390-' + sku + '-HW',families.ms390,classicModels[classic])),
];
