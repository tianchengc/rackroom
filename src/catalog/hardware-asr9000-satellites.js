const installation = 'https://www.cisco.com/c/en/us/td/docs/routers/asr9000/hardware/satellite/installation/guide/b-asr9000-satellite-hig/asr9kvsatovr.html';
const powerVariants = {
  ac:['AC','Single front AC inlet','Three-pole AC inlet',1],
  ansi24:['ANSI 24 V DC','One four-pole block · two DC feeds','DC terminal block',1],
  ansi48:['ANSI 48 V DC','One four-pole block · two DC feeds','DC terminal block',1],
  etsi48:['ETSI 48 V DC','Two two-pole sockets · two DC feeds','DC feed socket',2],
};
const variants = [
  ['ASR-9000v-AC','9000v','ac'],
  ['ASR-9000v-24-A','9000v','ansi24'],
  ['ASR-9000v-DC-A','9000v','ansi48'],
  ['ASR-9000v-DC-E','9000v','etsi48'],
  ['A9KV-V2-AC','9000v-V2','ac'],
  ['A9KV-V2-DC-A','9000v-V2','ansi48'],
  ['A9KV-V2-DC-E','9000v-V2','etsi48'],
];

export const asr9000SatelliteModels = variants.map(([pid,family,power])=>{
  const [feed,feedDetails,connector,count] = powerVariants[power];
  return {
    parentId:'asr9000v',
    product:{
      id:pid.toLowerCase(),
      name:'Cisco ASR '+family+' · '+pid,
      purpose:'Extend the IOS XR host’s access ports from a compact shelf. This '+feed+' variant has four dedicated 10 GbE uplink cages to the host.',
      source:installation,
    },
    path:['Customer Ethernet port','ASR 9000v access cage','10 GbE inter-chassis link','Host virtual interface','Provider forwarding'],
    interfaces:[
      ['Power input',feedDetails,power==='ac'
        ? 'The shelf receives power from one AC feed. Confirm the rack feed and power variant independently of link discovery.'
        : 'Feeds A and B can power the shelf redundantly. Match the documented voltage and connector for this chassis.'],
      ['Customer Ethernet · ports 0–43','44 × SFP · up to 1 GbE','Connect customer or access equipment to the assigned cage. The host exposes and configures these access ports over the inter-chassis link.'],
      ['Host inter-chassis link · ports 0–3','4 × SFP+ · 10 GbE','Connect to an approved host ICL for discovery, management, and customer traffic. A lit optical link alone does not establish the satellite relationship.'],
      ['Cooling','Front-removable fan tray','The tray provides shelf cooling and is accessible from the front.'],
      ['EOBC','Local Ethernet management','Use this Ethernet interface for local maintenance. In-band provisioning and management of the satellite come from the IOS XR host over the ICL.'],
      ['Console','Local serial service','Use this connector for shelf diagnostics. Provision host-side service interfaces through the IOS XR host.'],
    ],
    panel:{faceplate:{rackUnits:1,heightInches:1.56,widthInches:17.42,depthInches:9.1,banks:[
      {side:'front',role:'power',connector,count,x:-.89,span:.14,moduleHeight:.63},
      {side:'front',role:'data',connector:'SFP',count:44,rows:2,x:-.18,span:.53,rowSpacing:.43},
      {side:'front',role:'uplink',connector:'SFP+',count:4,rows:2,x:.48,span:.085,rowSpacing:.43},
      {side:'front',role:'expansion',connector:'Fan module',count:1,x:.70,span:.098,moduleHeight:.76},
      {side:'front',role:'management',connector:'RJ-45',count:1,x:.88,y:.58,span:.06},
      {side:'front',role:'console',connector:'RJ-45',count:1,x:.88,y:-.58,span:.06},
    ]}},
  };
});
