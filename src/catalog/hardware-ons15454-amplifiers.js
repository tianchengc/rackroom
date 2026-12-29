const guide = 'https://www.cisco.com/c/en/us/td/docs/optical/r11/dwdm/linecard-config/guide/b-ons-line-card-configuration-r11/b-ons-line-card-configuration-r11_chapter_0100.html';

function opticalPort(name,role,detail,note,x,y) {
  return {details:[name,detail,note],bank:{connector:'LC',side:'front',role,x,y,count:1,span:.29}};
}

function pair(name,detail,rx,tx,y) {
  return [opticalPort(name+' RX','data',detail,rx,-.41,y),opticalPort(name+' TX','data',detail,tx,.41,y)];
}

function amplifier(id, purpose, path, ports) {
  const extra = {
    details:['Chassis connection','Internal slot and shelf control','The card is shown upright. The M2 and M6 mount the card horizontally. The shelf reports current optical readings in CTC.'],
    bank:{connector:'Chassis seating connector',side:'rear',role:'expansion',count:1,x:0,y:0,span:.73,moduleHeight:.62},
  };
  return {parentId:'ons15454-amplifiers',product:{id,name:'Cisco '+id.toUpperCase(),purpose,source:guide},path,
    interfaces:[...ports,extra].map(part=>part.details),
    panel:{faceplate:{heightInches:13.11,widthInches:.921,depthInches:9.84,standaloneModule:true,
      banks:[{connector:'Status LED',side:'front',role:'indicator',count:3,rows:3,x:0,y:.83,rowSpacing:.045,span:.21},
        ...[...ports,extra].map(part=>part.bank)]}},
  };
}

const boosterPorts = [
  ...pair('MON','LC power monitor output',
    'Sample the receive direction at the monitor tap. Compare it with the specified monitor reference or the shelf’s calibrated reading.',
    'Sample the transmit direction independently of the active line output.',.43),
  ...pair('COM','LC composite C-band payload',
    'Accept the composite signal from the local optical payload path for amplification toward LINE TX.',
    'Return the incoming payload to the next local optical stage after the supervisory channel separates.',.11),
  ...pair('OSC','LC optical supervisory path',
    'Accept the local controller’s outgoing OSC for insertion into the line.',
    'Send the incoming OSC separated from LINE RX to the local controller receiver. The payload continues toward COM TX.',-.21),
  ...pair('LINE','LC shared fiber span',
    'Receive the composite signal and supervisory channel from the remote span.',
    'Send the amplified composite payload and inserted OSC toward the remote shelf.',-.53),
];

export const ons15454AmplifierModels = [
  amplifier('15454-opt-bst','Boost the outgoing C-band signal and add or drop the supervisory wavelength at the span edge.',
    ['Local payload or controller','COM RX or OSC RX','Booster and optical multiplexer','LINE TX to the span'],boosterPorts),
  amplifier('15454-opt-bst-e','Boost an outgoing C-band span with the enhanced amplifier. Trace the separate return from its OSC TX to the shelf controller.',
    ['Incoming span LINE RX','OSC separation','OSC TX to controller RX','Payload onward through COM TX'],boosterPorts),
  amplifier('15454-opt-pre','Amplify incoming composite C-band traffic before the next local stage. Trace the intermediate fiber path through the dispersion-compensation stage.',
    ['Incoming composite signal','COM RX','Mid-stage DC connection','COM TX toward local wavelength switching'],[
      opticalPort('MON','uplink','LC lower-power monitor tap','Compare the monitor sample with the specified tap reference and CTC readings.',0,.40),
      ...pair('COM','LC C-band payload','Accept the incoming composite signal for preamplification.',
        'Send the amplified composite signal to the local wavelength or demultiplexing stage.',.04),
      ...pair('DC','LC mid-stage connection','Accept the return from the engineered dispersion-compensation connection.',
        'Send the intermediate signal to the engineered dispersion-compensation connection.',-.35),
    ]),
];
