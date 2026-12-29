const docs = 'https://documentation.meraki.com/Switching/MS_-_Switches';
const install = docs+'/Install_and_Get_Started/Installation_Guides/MS355_Series_Installation_Guide';
const powerNote = 'The documented shared PoE budget is 740 W. Check aggregate load before installing additional powered devices.';

function part(label, detail, note, connector, position) {
  return {
    details:[label,detail,note],
    bank:{side:'front',count:1,connector,...position},
  };
}

const front = [
  part('Power and cloud status','Front status light','Steady white indicates a working Dashboard connection. A switch with a working local data link can still lack cloud reachability.',
    'Status LED',{role:'indicator',x:-.92,y:.16,span:.027}),
  part('10 GbE uplinks','4 × SFP+ · 1 or 10 GbE','Connect an appropriate optical or direct-attach circuit to the upstream switch. Check the permitted uplink grouping on both peers.',
    'SFP+',{role:'uplink',count:4,rows:2,x:.63,y:-.05,span:.10,rowSpacing:.34}),
  part('40 GbE uplinks','2 × QSFP+','Connect to a 40 GbE aggregation switch using a supported optic or assembly. Dedicated stack cables attach at the back.',
    'QSFP+',{role:'uplink',count:2,rows:2,x:.835,y:-.05,span:.081,rowSpacing:.34}),
];

const rear = [
  part('Restore','Recessed button','A restore can clear local configuration and interrupt forwarding. Confirm the approved switch and window before using it.',
    'Reset button',{side:'rear',role:'button',x:-.922,y:-.30,span:.03}),
  part('Local management','RJ-45 · Local Status Page','Connect a laptop here to read local management and cloud reachability. Dashboard traffic uses the configured management network.',
    'RJ-45',{side:'rear',role:'management',x:-.83,y:-.25,span:.069}),
  part('Physical stack ports 1 and 2','2 × dedicated 100 Gb/s · 400 Gb/s stack bandwidth',
    'Use supported Meraki 100G stack cables between MS355 members. Patch network uplinks to the separate front cages.',
    'QSFP28 stack',{side:'rear',role:'stack',count:2,x:-.604,y:-.25,span:.18}),
  part('Hot-swap fans','3 rear fan modules','Keep ventilation clear and use a replacement with the supported airflow direction.',
    'Fan module',{side:'rear',role:'vent',count:3,x:-.13,span:.30,moduleHeight:.66}),
  part('Hot-swap AC supplies','2 rear bays · 1025 W supported supply','Use the second supply on its planned feed when the installation requires redundant power. The switch’s PoE budget is specified separately.',
    'IEC C14',{side:'rear',role:'power',count:2,x:.59,span:.37,moduleHeight:.66}),
];

function model(suffix,gigabit,multigig) {
  const count = gigabit+multigig;
  const wide = count===48;
  let left = wide ? .065 : .33;
  let first = 1;
  const groups = suffix==='48x2' ? [16,8,8,16] : [gigabit,multigig].filter(Boolean);
  const banks = groups.map(size=>{
    const isMultigig = first>gigabit;
    const span = size/2*(wide ? .026 : .028);
    const end = first+size-1;
    const name = isMultigig ? 'Multigigabit access ports' : 'Gigabit access ports';
    const note = isMultigig
      ? 'Use this bank for endpoints such as multigigabit APs. Match the cable category and PoE requirement to the endpoint.'
      : 'Use this bank for phones, cameras, and wired clients with the assigned access VLAN.';
    const label = part(`${name} ${first}–${end}`,`${size} × RJ-45 · up to ${isMultigig ? 10 : 1} GbE`,
      note+' '+powerNote,'RJ-45',{role:'data',count:size,rows:2,x:(left+span/2-.5)/.47,span});
    first = end+1;
    left += span+.012;
    return label;
  });
  const parts = [...banks,...front,...rear];
  const id = 'ms355-'+suffix;
  return {
    parentId:'ms355',
    product:{id,name:'Meraki '+id.toUpperCase(),source:install,
      purpose:`Connect ${count} wired endpoints in an installed campus closet, including ${multigig} at multigigabit speeds. Use the front optical uplinks toward aggregation and the rear stack ports between MS355 members.`},
    interfaces:parts.map(({details})=>details),
    panel:{faceplate:{rackUnits:1,widthInches:19.1,heightInches:1.72,depthInches:20.34,banks:parts.map(({bank})=>bank)}},
  };
}

export const merakiMs355Models = [
  model('24x',16,8),
  model('24x2',0,24),
  model('48x',32,16),
  model('48x2',24,24),
];
