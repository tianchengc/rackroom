const source = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9500/hardware/install/b_catalyst_9500_hig/9500_installing-network-module.html';
const parentId = 'c9500-uplink-modules';
const path = ['Catalyst 9500 forwarding hardware','Front uplink bay','Uplink module','Upstream peer'];

function component(label, medium, note, bank) {
  return {detail:[label,medium,note],bank:{side:'front',count:1,...bank}};
}

function exhibit(name,purpose,parts,cardPath = path) {
  return {
    parentId,
    product:{id:name.toLowerCase(),name,source,purpose},
    interfaces:parts.map(({detail})=>detail),
    // The training shell follows the faceplate layout and uses schematic module dimensions.
    panel:{faceplate:{widthInches:3.8,heightInches:1.6,depthInches:7.7,banks:parts.map(({bank})=>bank)}},
    path:cardPath,
  };
}

const latch = component('Front latch','Captive ejector and latch',
  'The latch locks the faceplate in the bay. The replacement module fits flush when installed in a supported switch.',
  {x:0,y:-.73,span:.75,connector:'Retention latch',role:'mount',moduleHeight:.16});
const host = component('Host connection','Internal mounting and electrical connection',
  'This internal connection joins the module to the forwarding hardware of a Catalyst 9500-16X or 9500-40X.',
  {side:'rear',x:0,span:.64,connector:'Board connector',role:'expansion',moduleHeight:.42});

export const c9500UplinkHardwareModels = [
  exhibit('C9500-NM-8X','Add eight 1 or 10 GbE SFP and SFP+ links to a Catalyst 9500-16X or 9500-40X.',[
    component('Uplink cages','8 × SFP/SFP+ · 1/10 GbE','The panel has two rows of four cages. Match the transceiver, line rate, and remote port before moving a link.',
      {x:0,y:-.06,span:.79,count:8,rows:2,rowSpacing:.31,connector:'SFP+',role:'data'}),
    component('Link indicators','Port status LEDs','Read the LEDs after connecting the peer, then confirm the link state and line rate in IOS XE.',
      {x:0,y:.51,span:.79,count:8,connector:'LED',role:'indicator'}),
    latch,host,
  ]),
  exhibit('C9500-NM-2Q','Add two native 40 GbE QSFP+ connections to a Catalyst 9500-16X or 9500-40X.',[
    component('Uplink cages','2 × QSFP+ · 40 GbE','The two cages are stacked vertically in the middle of the faceplate. Inspect and match the optic and far-end 40 GbE capability.',
      {x:0,y:-.05,span:.29,count:2,rows:2,rowSpacing:.31,connector:'QSFP+',role:'data'}),
    component('Link indicators','Port status LEDs','Use the indicators together with the switch interface state to verify which 40 GbE link has carrier.',
      {x:0,y:.51,span:.52,count:2,connector:'LED',role:'indicator'}),
    latch,host,
  ]),
  exhibit('NM-C4-10G-BLANK','Close the unpopulated module bay on a supported Catalyst 9500 to maintain the intended airflow.',[
    component('Bay cover','Blank faceplate · no network sockets','Install the cover when the module bay is unused. The switch continues to use its fixed ports.',
      {x:0,y:.05,span:.84,connector:'Blank faceplate',role:'expansion',moduleHeight:.55}),
    latch,
  ],['Catalyst 9500-16X or 9500-40X','Unused front uplink bay','Airflow cover']),
];
