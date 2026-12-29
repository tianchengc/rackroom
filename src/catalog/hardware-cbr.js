const installation = 'https://www.cisco.com/c/en/us/td/docs/cable/cbr/installation/guide/b_cbr_hardware_installation_guide/what_is_cbr.html';
const heightInches = 22.75;
const cardPitch = 1.48/heightInches;
const supervisorPitch = 2.75/heightInches;
const fanPitch = 3.50/heightInches;
const cassetteHeight = 3.70/heightInches;
const top = .46;
const supervisorTop = top-4*cardPitch;
const lowerTop = supervisorTop-2*supervisorPitch;
const cassetteTop = lowerTop-4*cardPitch;

function part(name,medium,note,connector,placement) {
  return {
    interface:[name,medium,note],
    bank:{side:'front',role:'expansion',connector,count:1,x:0,...placement},
  };
}

function horizontalSlots(topEdge,rows,pitch,placement) {
  return {
    count:rows,rows,y:(topEdge-rows*pitch/2)/.39,span:.94,
    rowSpacing:pitch,moduleHeight:pitch*.86,...placement,
  };
}

const rearCards = {side:'rear',x:-.30,span:.68};
const lineCardPurpose = 'Use a supported DOCSIS MAC/PHY line card for a local RF plant or a supported Remote PHY MAC line card for digital transport. Match the line card to its rear physical interface card.';
const sameBays = 'Either group can host the appropriate PIC for its front line card.';

const parts = [
  part('Upper cable line-card bays','4 front slots · 0–3',lineCardPurpose,
    'Cable line-card bay',horizontalSlots(top,4,cardPitch)),
  part('Supervisor bays','2 front slots · SUP0 (4) and SUP1 (5)',
    'The supervisor handles control and network forwarding. Use matching supervisors for redundancy and a corresponding rear PIC for each supervisor.',
    'Supervisor bay',horizontalSlots(supervisorTop,2,supervisorPitch)),
  part('Lower cable line-card bays','4 front slots · 6–9',lineCardPurpose,
    'Cable line-card bay',horizontalSlots(lowerTop,4,cardPitch)),
  part('RF physical interface cards','4 upper rear PIC bays · 0/1–3/1',
    'An RF Through PIC connects a DOCSIS MAC/PHY card to the coaxial plant with 8 downstream and 16 upstream connections. An N+1 RF Protect PIC occupies the top position in its protection zone and carries backup RF through the midplane. ' + sameBays,
    'Line-card PIC bay',horizontalSlots(top,4,cardPitch,rearCards)),
  part('Supervisor backhaul and management','2 rear supervisor PIC bays · 4/1 and 5/1',
    'Permanent supervisor connections are on the rear PIC. Supported options include 8 × 10G SFP+ and a matching 2 × 100G QSFP PIC for the 250G supervisor. Connect provider backhaul and use the management and console interfaces on the selected PIC.',
    'Supervisor PIC bay',horizontalSlots(supervisorTop,2,supervisorPitch,rearCards)),
  part('Remote PHY digital interface cards','4 lower rear PIC bays · 6/1–9/1',
    'Use a supported digital PIC, such as the 8 × 10G SFP+ or 2 × 100G QSFP model, to reach Remote PHY nodes or shelves over Ethernet. Use these links for DOCSIS transport and control. The Remote PHY device connects to the coaxial plant. ' + sameBays,
    'Line-card PIC bay',horizontalSlots(lowerTop,4,cardPitch,rearCards)),
  part('Cooling modules','5 rear fan bays · P10–P14, top to bottom',
    'The five rear modules cool the front and rear card sections. Each module contains two fans controlled by the supervisor.',
    'Fan module',horizontalSlots(top,5,fanPitch,{side:'rear',x:.73,span:.27})),
  part('Power supply cassette','6 front supply bays · P0–P5 in two rows',
    'The front cassette takes the supplies that match its keying and the facility power entry module. The chassis supports AC and DC cassette configurations.',
    'Power supply bay',{
      role:'power',count:6,rows:2,y:(cassetteTop-cassetteHeight/2)/.39,
      span:.87,rowSpacing:cassetteHeight/2,moduleHeight:cassetteHeight*.42,
    }),
  part('Facility power entry','1 rear facility power entry module · AC or DC',
    'Facility connections enter through the module at the lower rear. Use a matching AC or DC entry module, cassette and supplies. Verify feed capacity and redundancy for the installed card population.',
    'Facility power entry module',{
      side:'rear',role:'power',y:(cassetteTop-cassetteHeight/2)/.39,span:.92,moduleHeight:cassetteHeight*.81,
    }),
];

export const cbrHardwareModels = [{
  parentId:'cbr8',
  product:{
    id:'cbr-8-ccap-chass',
    name:'Cisco cBR-8 · CBR-8-CCAP-CHASS',
    purpose:'Connect DOCSIS cable subscribers to the provider network through an integrated RF headend or Remote PHY. Inspect the 13 RU chassis bays and match front cards to their rear interfaces.',
    source:installation,
  },
  path:['Cable modems','Coaxial access plant','Local RF or Remote PHY link','cBR-8 DOCSIS processing','Provider IP network'],
  interfaces:parts.map(({interface:detail}) => detail),
  panel:{faceplate:{
    rackUnits:13,heightInches,widthInches:17.45,depthInches:28.075,
    banks:parts.map(({bank}) => bank),
  }},
}];
