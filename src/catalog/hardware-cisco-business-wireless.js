const apSheet = 'https://www.cisco.com/c/en/us/products/collateral/wireless/business-100-series-access-points/business-access-point-ds.html';
const extenderSheet = 'https://www.cisco.com/c/en/us/products/collateral/wireless/business-100-series-mesh-extenders/busines-mesh-extender-ds.html';

function part(name,medium,note,kind,side,x=0,z=0,details={}) {
  return {instruction:[name,medium,note],feature:{kind,side,x,z,...details}};
}

function model(parentId,product,shape,[widthInches,depthInches,heightInches],parts) {
  return {
    parentId,product,layout:'ap',
    interfaces:parts.map(({instruction})=>instruction),
    panel:{accessPoint:{shape,widthInches,depthInches,heightInches,features:parts.map(({feature})=>feature)}},
  };
}

const accessPoint = model('business-ap100',{
  id:'cbw150ax-b-na',name:'Cisco CBW150AX-B-NA',source:apSheet,
  purpose:'Provide indoor Wi-Fi 6 on a wired Ethernet uplink. This hardware can host the Primary AP role or join the same 15x network as a subordinate AP.',
},'ceiling',[5.92,5.92,1.57],[
  part('Ethernet and power input','1 × Gigabit RJ-45 · PoE',
    'The single uplink carries Ethernet and can receive power from a supported PoE switch or the supported injector. Check the site’s switch port and management network.',
    'rj45','bottom',.38,.52),
  part('Serial service connection','RJ-45 serial · Local service',
    'Identify the serial service connection independently of the Ethernet and PoE input beside it.',
    'console','bottom',-.39,.52),
  part('Reset pinhole','Hardware reset control',
    'Locate the reset control. The Primary AP role is checked in the web interface.',
    'button','bottom',0,.52),
  part('Ceiling or wall mount','Supplied mounting bracket',
    'Use the documented bracket and keep access to the Ethernet cable.',
    'mount','bottom',0,-.34),
  part('Client radios','Wi-Fi 6 · 2.4 and 5 GHz',
    'The cover faces the intended coverage area. Verify which AP a client uses and test its application from that location.',
    'radio','top'),
]);

function extender(region,plug,height) {
  return model('business-mesh',{
    id:'cbw151axm-' + region.toLowerCase(),name:'Cisco CBW151AXM · ' + plug,
    purpose:'Extend the compatible Cisco Business Wireless 15x network through a wireless backhaul. The illustrated housing is the '+plug+' AC version.',
    source:extenderSheet,
  },'wall',[3.6,6.7,height],[
    part('AC plug',plug+' housing · Integrated plug',
      'The extender takes power at its wall outlet. Its path to the Cisco Business Wireless network runs over Wi-Fi.',
      'power-plug','bottom',0,-.34,{connector:region}),
    part('Mesh and client radios','Wi-Fi 6 · Wireless backhaul and client access',
      'Check the connection from the extender to its mesh parent as well as the client’s signal at the extender.',
      'radio','top'),
    part('Power button','Local power control',
      'Check power state, then verify the extender’s association in the Primary AP web interface.',
      'button','front',-.26),
    part('Reserved USB-C connector','USB-C · Reserved connector',
      'Use the wireless backhaul for this model. The published enclosure diagram identifies this connector as unused.',
      'disabled','front',.26),
  ]);
}

export const ciscoBusinessWirelessModels = [
  accessPoint,
  extender('NA','North America',2.1),
  extender('EU','European Union',2.7),
  extender('UK','United Kingdom',2.4),
  extender('AU','Australia and New Zealand',2.2),
];
