const supervisorGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9400/hardware/sup_install/b-c9400-sup-note.html';
const lineCardGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9400/hardware/sw_mod_install/b-c9400-mod-note.html';
const supervisorPath = ['Management station or upstream switch','Supervisor console, management port, or uplink','Supervisor and switching fabric','Chassis line card'];
const lineCardPath = ['Wired device or peer switch','Line-card Ethernet port','Chassis backplane and supervisor fabric','Destination interface'];
const dimensions = {heightInches:1.6,widthInches:14.92,depthInches:14.57,mounting:'Catalyst 9400 module slot'};

function part(name,medium,description,connector,placement) {
  return {
    detail:[name,medium,description],
    bank:{side:'front',count:1,connector,...placement},
  };
}

function ethernet(name,count,connector,rate,description,placement) {
  return part(name,count+' × '+connector+' · '+rate,description,connector,{role:'data',count,...placement});
}

function exhibit(pid,purpose,source,path,parts) {
  return {
    parentId:'c9400-modules',
    product:{id:pid.toLowerCase(),name:'Cisco Catalyst 9400 · '+pid,purpose,source},
    path,
    interfaces:parts.map(({detail})=>detail),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

const backplane = part('Chassis backplane connector','Internal switching, control, and power interface',
  'Seat the module in its supported slot. The backplane carries traffic to the chassis switching fabric and powers the installed card.',
  'Backplane edge connector',{side:'rear',role:'expansion',x:0,span:.76,moduleHeight:.73,markerScale:.57});

const localAccess = [
  part('Supervisor status LEDs','System, locator, and active-supervisor indicators',
    'Correlate the LEDs with chassis inventory and active or standby status.',
    'Status LED',{role:'indicator',count:3,x:-.79,y:.78,span:.10,markerScale:.40}),
  part('USB host','USB Type A · storage',
    'Use supported storage for local file operations. The adjacent Mini-B socket provides serial console access.',
    'USB Type A',{role:'storage',x:-.85,y:-.54,span:.061,markerScale:.41}),
  part('USB console','USB Mini-B · local serial',
    'Connect a local terminal with the appropriate USB serial driver. Follow the platform console selection rules if both console connectors are attached.',
    'Mini-USB',{role:'console',x:-.73,y:-.61,span:.052,markerScale:.40}),
  part('Out-of-band management','RJ-45 · 10/100/1000 Ethernet',
    'Connect the top jack to the designated management network and check reachability independently of the production uplinks.',
    'RJ-45',{role:'management',x:-.60,y:.37,span:.068,markerScale:.43}),
  part('Serial console','RJ-45 · RS-232',
    'Use the lower jack and a serial console lead for local recovery or a terminal-server connection.',
    'RJ-45',{role:'console',x:-.60,y:-.43,span:.068,markerScale:.43}),
];

const uplinkNote = 'Check the permitted port combination for single or redundant supervisors before repatching. A physical cage can be unavailable in the selected uplink mode.';
const firstGenerationUplinks = [
  ethernet('SFP-family uplinks 1–8',8,'SFP+','1/10 GbE',uplinkNote,
    {rows:2,x:.44,span:.16,rowSpacing:.43,markerScale:.56}),
  ethernet('QSFP uplinks 9–10',2,'QSFP+','40 GbE',uplinkNote,
    {x:.73,y:-.47,span:.11,markerScale:.51}),
];
const secondGenerationUplinks = [
  ethernet('SFP-family uplinks 1–4',4,'SFP28','10/25 GbE',
    'Use supported SFP+ or SFP28 media. The four ports are available when QSFP-family port 5 is disabled.',
    {rows:2,x:.385,span:.111,rowSpacing:.43,markerScale:.53}),
  ethernet('QSFP-family uplinks 5–8',4,'QSFP28','40/100 GbE',
    'Use supported QSFP+ or QSFP28 media. Enabling port 5 disables ports 1–4. Ports 7 and 8 are inactive with redundant supervisors.',
    {x:.725,y:-.46,span:.219,markerScale:.53}),
];

function supervisor(pid,purpose,uplinks) {
  return exhibit(pid,purpose,supervisorGuide,supervisorPath,[...localAccess,...uplinks,backplane]);
}

const cardStatus = part('Card status and locator','Diagnostic status and blue beacon',
  'Use the LEDs and chassis inventory to identify the slot before troubleshooting a port or performing maintenance.',
  'Status LED',{role:'indicator',count:2,x:-.81,y:.8,span:.067,markerScale:.41});

function lineCard(pid,purpose,banks) {
  return exhibit(pid,purpose,lineCardGuide,lineCardPath,[...banks,cardStatus,backplane]);
}

function fourBanks(portsPerBank,connector,rate,description,{rows=2,y=0,secondHalfRate=rate}={}) {
  return Array.from({length:4},(_,index)=>{
    const first = index*portsPerBank+1;
    return ethernet('Ports '+first+'–'+(first+portsPerBank-1),portsPerBank,connector,index<2 ? rate : secondHalfRate,description,
      {rows,x:-.71+index*.472,y,span:.212,rowSpacing:.43,markerScale:.49});
  });
}

const copperNote = 'Trace the switch port to its endpoint or peer before moving a patch lead.';
const poePlusNote = 'An eligible device can negotiate up to 30 W of PoE+. Check per-port allocation and remaining chassis power.';
const upoeNote = 'Check the connected device’s negotiated inline power and remaining chassis budget. Cisco UPOE operation can allocate up to 60 W.';
const btNote = 'An eligible IEEE 802.3bt device can negotiate up to 90 W. Check the actual negotiation, cabling, and chassis power budget.';
const fiberNote = 'Match the installed transceiver and link speed at both ends. Check the host supervisor and software compatibility.';
const uxModeNote = upoeNote+' A supported software configuration can enable IEEE 802.3bt Type 3 on this card. Activating that mode restarts the card, so account for all attached endpoints.';
const fiber25Note = fiberNote+' Across the panel, ports 1 and 5–9 share one 120 Gbps group, ports 2 and 10–14 another, ports 3 and 15–19 another, and ports 4 and 20–24 another.';
const gigabit = '10/100/1000 Mb/s';
const tenGigabit = '100M/1G/2.5G/5G/10G';

export const catalyst9400ExpansionModels = [
  supervisor('C9400-SUP-1','Identify the first-generation supervisor, its separate management connections, and the 80 Gbps fabric bandwidth per line-card slot.',firstGenerationUplinks),
  supervisor('C9400-SUP-1XL','Compare the Supervisor 1XL’s 1/10 GbE and 40 GbE uplink groups. Backplane bandwidth per slot depends on the chassis.',firstGenerationUplinks),
  supervisor('C9400-SUP-1XL-Y','Identify the Supervisor 1XL-Y and the two front ports that can operate at 25 GbE.',[
    ethernet('SFP-family uplinks 1–8',8,'SFP+','1/10 GbE · 25 GbE on ports 1 and 5',
      'Ports 1 and 5 take SFP28 transceivers in 25 GbE mode. '+uplinkNote,
      {rows:2,x:.44,span:.16,rowSpacing:.43,markerScale:.56,connectors:['SFP28','SFP+','SFP+','SFP+','SFP28','SFP+','SFP+','SFP+']}),
    firstGenerationUplinks[1],
  ]),
  supervisor('C9400X-SUP-2','Trace 10/25 and 40/100 GbE supervisor uplinks. This engine provides up to 240 Gbps of backplane bandwidth per line-card slot.',secondGenerationUplinks),
  supervisor('C9400X-SUP-2XL','Inspect the same front uplink groups as Supervisor 2 with up to 480 Gbps of backplane bandwidth per line-card slot.',secondGenerationUplinks),

  lineCard('C9400-LC-48P','Connect desktops, phones, or access points on a 48-port Gigabit Ethernet card with PoE+.',
    fourBanks(12,'RJ-45',gigabit,poePlusNote)),
  lineCard('C9400-LC-48T','Connect copper Ethernet devices on a 48-port Gigabit data-only card.',
    fourBanks(12,'RJ-45',gigabit,copperNote+' Use an independent power source if the endpoint requires power.')),
  lineCard('C9400-LC-48U','Compare the 48 copper Gigabit Ethernet ports with up to 60 W per port in Cisco UPOE mode.',
    fourBanks(12,'RJ-45',gigabit,upoeNote)),
  lineCard('C9400-LC-48UX','Compare two speed tiers on one 48-port powered card. The first 24 ports are Gigabit Ethernet and the second 24 ports support multigigabit Ethernet.',
    fourBanks(12,'RJ-45',gigabit,uxModeNote,{secondHalfRate:tenGigabit})),
  lineCard('C9400-LC-48H','Connect Gigabit Ethernet endpoints that require up to 90 W IEEE 802.3bt inline power.',
    fourBanks(12,'RJ-45',gigabit,btNote)),
  lineCard('C9400-LC-48HM','Connect multigigabit endpoints at up to 2.5 GbE with up to 90 W IEEE 802.3bt. Use a Supervisor 2 or 2XL and IOS XE 26.2.1 or later.',
    fourBanks(12,'RJ-45','100M/1G/2.5G',btNote)),
  lineCard('C9400-LC-48HN','Connect 5 GbE access points and other multigigabit endpoints with up to 90 W IEEE 802.3bt.',
    fourBanks(12,'RJ-45','100M/1G/2.5G/5G',btNote)),
  lineCard('C9400-LC-48HX','Connect high-speed access endpoints with up to 10 GbE and up to 90 W IEEE 802.3bt. Use a Supervisor 2 or 2XL.',
    fourBanks(12,'RJ-45',tenGigabit,btNote)),
  lineCard('C9400-LC-48TX','Use all 48 RJ-45 ports for multigigabit data service through a Supervisor 2 or 2XL.',
    fourBanks(12,'RJ-45',tenGigabit,copperNote+' This card supplies data only.')),

  lineCard('C9400-LC-24S','Connect up to 24 Gigabit Ethernet links from SFP modules on one line card.',[
    ethernet('Ports 1–12',12,'SFP','1 GbE',fiberNote,{rows:2,x:-.71,span:.212,rowSpacing:.43,markerScale:.49}),
    ethernet('Ports 13–24',12,'SFP','1 GbE',fiberNote,{rows:2,x:-.238,span:.212,rowSpacing:.43,markerScale:.49}),
  ]),
  lineCard('C9400-LC-24XS','Connect 24 individually selectable 1/10 GbE SFP-family links. Check the available backplane bandwidth for the installed supervisor and chassis.',
    fourBanks(6,'SFP+','1/10 GbE',fiberNote,{rows:1,y:-.52})),
  lineCard('C9400-LC-24XY','Compare four 1/10 GbE cages with twenty 1/10/25 GbE cages on a Supervisor 2 or 2XL. Check the bandwidth limit in each group.',[
    ethernet('Ports 1–4',4,'SFP+','1/10 GbE',fiber25Note,{x:-.785,y:-.52,span:.141,markerScale:.44}),
    ethernet('Ports 5–6',2,'SFP28','1/10/25 GbE',fiber25Note,{x:-.560,y:-.52,span:.071,markerScale:.44}),
    ...fourBanks(6,'SFP28','1/10/25 GbE',fiber25Note,{rows:1,y:-.52}).slice(1),
  ]),
  lineCard('C9400-LC-48S','Connect 48 Gigabit Ethernet links using SFP transceivers on a dense campus fiber line card.',
    fourBanks(12,'SFP','1 GbE',fiberNote)),
  lineCard('C9400-LC-48XS','Connect up to 48 SFP-family links at 1/10 GbE through a Supervisor 2 or 2XL.',
    fourBanks(12,'SFP+','1/10 GbE',fiberNote)),
  lineCard('C9400-LC-12QC','Connect up to twelve 40 GbE links or a mix with up to four 100 GbE links. Use a Supervisor 2 or 2XL and check the shared port groups.',[
    ethernet('Ports 1–4',4,'QSFP+','40 GbE · supported 10 GbE adapter',fiberNote+' These ports stay available in mixed 40/100 GbE mode.',
      {x:-.58,y:-.44,span:.28,markerScale:.50}),
    ethernet('Ports 5–8',4,'QSFP+','40 GbE',
      'Check the corresponding port in the 9–12 bank before using this bank. Selecting 100 GbE or 25 GbE on ports 9–12 disables ports 5–8 in the same group.',
      {x:.02,y:-.44,span:.28,markerScale:.50}),
    ethernet('Ports 9–12',4,'QSFP28','40/100 GbE · supported 25 GbE adapter',
      'Check the speed configuration and use a compatible transceiver or adapter. Enabling 100 GbE or 25 GbE on a port here disables the paired port in the 5–8 bank.',
      {x:.62,y:-.44,span:.28,markerScale:.50}),
  ]),
];
