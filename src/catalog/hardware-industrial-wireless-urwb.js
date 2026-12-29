const guide9165E = 'https://www.cisco.com/c/en/us/td/docs/IIOT/wireless/iw9165e/b-iw9165e-hig/m-about-iw9165e.html';
const guide9165D = 'https://www.cisco.com/c/en/us/td/docs/wireless/outdoor_industrial/iw9165d/hardware/installation/b-iw9165d-hig/m-about-iw9165d.html';
const guide9167E = 'https://www.cisco.com/c/en/us/td/docs/IIOT/wireless/iw9167eh/base-hig/b-iw9167eh-hig/m-about-iw9167e.html';

function part(label,medium,note,side,x,span,connector,role,geometry={}) {
  return {
    interface:[label,medium,note],
    bank:{side,x,span,connector,role,count:1,markerScale:.5,...geometry},
  };
}

function radio(parentId,name,purpose,source,[widthInches,depthInches,heightInches],mounting,parts) {
  return {
    parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    layout:'outdoorAp',
    interfaces:parts.map(part=>part.interface),
    panel:{faceplate:{widthInches,depthInches,heightInches,mounting,sensorShell:true,banks:parts.map(part=>part.bank)}},
  };
}

function input9165(side,x) {
  return part('ETH0 / PoE in','Up to 2.5 GbE · RJ-45 · PoE input',
    'This is the powered copper port. Use 802.3at PoE+ for full performance. With 802.3af power, ETH0 is limited to 1 Gb/s, ETH1 is disabled, and the radios run in 1×1 mode. An X-coded M12 Ethernet adapter is available.',
    side,x,.15,'RJ-45','data');
}

function secondary9165(side,x,note) {
  return part('ETH1','100 Mb/s or 1 Gb/s · RJ-45 copper',note,side,x,.15,'RJ-45','data');
}

function dcInput(side,x,note) {
  return part('DC power input','24–48 V DC nominal · 4-pin Micro-Fit',note,side,x,.10,'Micro-Fit','power',{moduleHeight:.38});
}

function consolePort(side,x) {
  return part('Local console','RJ-45 serial',
    'Attach a serial console cable for local administration. Use the Ethernet ports for network traffic.',
    side,x,.13,'RJ-45','console');
}

function reset(side,x) {
  return part('Reset control','Recessed button','Use Cisco’s reset procedure when recovery calls for it.',
    side,x,.035,'Reset button','button');
}

function led(label,note,side,x) {
  return part(label,'LED',note,side,x,.029,'LED','indicator');
}

function gnss(connector,x,geometry) {
  return part('GNSS antenna',connector + ' · GNSS',
    'Attach the supported GNSS antenna when the deployment requires location information.',
    'top',x,.075,'Coax ' + connector,'radio',geometry);
}

const iw9165e = radio('series-wireless-catalyst-iw9165-rugged-series','IW9165E-B-URWB',
  'Bridge a vehicle or mobile machine to fixed Cisco Ultra-Reliable Wireless Backhaul radios. A wired endpoint such as a vehicle controller stays connected to the onboard radio as the vehicle moves.',
  guide9165E,[6,4.9,1.7],'DIN rail or wall mount',[
    input9165('front',.18),
    secondary9165('front',.77,'Carry the vehicle endpoint’s Ethernet traffic to the onboard radio. ETH1 does not supply or accept PoE.'),
    dcInput('front',-.80,'Use the supported local DC supply when onboard equipment provides power separately from Ethernet.'),
    part('Digital I/O','3-pin connector · two GPIO signals and one return',
      'Check feature support for the installed software before planning to use the external contacts.',
      'front',-.48,.095,'Terminal block','peripheral'),
    led('System status','Read the system indicator for startup and device state.','front',-.20),
    led('RSSI status','Use the received signal strength indicator as a quick radio link check.','front',.48),
    part('Antenna ports 4 and 3','2 × RP-SMA · 5/6 GHz',
      'Viewed from the front, the two left RF connectors are ports 4 and 3. Port 3 supports compatible self-identifying antennas.',
      'top',-.62,.26,'Coax RP-SMA','radio',{count:2}),
    part('Antenna ports 1 and 2','2 × RP-SMA · 5 GHz',
      'Viewed from the front, ports 1 and 2 are to the right of center. Port 1 also serves the IoT radio and supports compatible self-identifying antennas.',
      'top',.35,.26,'Coax RP-SMA','radio',{count:2}),
    gnss('SMA',.83),
    consolePort('right',-.29),
    reset('right',.31),
  ]);

const iw9165d = radio('series-wireless-catalyst-iw9165-heavy-duty-series','IW9165DH-B-URWB',
  'Aim the built-in directional 5 GHz antenna toward a defined industrial coverage area or a remote peer. The external 5/6 GHz radio uses the two top N-type ports.',
  guide9165D,[7.2,3.6,7.1],'Pole or wall mount',[
    input9165('bottom',0),
    secondary9165('bottom',.69,'Use this data-only copper port for a second wired connection. An X-coded M12 Ethernet adapter is available.'),
    dcInput('bottom',-.69,'Power the radio from a supported local DC supply. An A-coded M12 power adapter is available.'),
    led('System status','Read the system indicator for startup and device state.','bottom',-.35),
    led('RSSI status','Use the received signal strength indicator as a quick radio link check.','bottom',.35),
    part('External antenna port 1','N-type · 5/6 GHz',
      'Connect the left external antenna for the 5/6 GHz radio. The built-in directional antenna serves the separate 5 GHz radio.',
      'top',-.65,.12,'Coax N-type','radio'),
    gnss('TNC',0),
    part('External antenna port 3','N-type · 5/6 GHz',
      'Connect the right external antenna for the 5/6 GHz radio. This port supports compatible self-identifying antennas.',
      'top',.65,.12,'Coax N-type','radio'),
    part('Chassis ground','Ground connection point','Bond the enclosure using the grounding instructions for the installation.',
      'right',.45,.1,'Ground lug','ground',{y:-.78}),
    consolePort('right',-.25),
    reset('right',.24),
  ]);

const iw9167e = radio('iw9167','IW9167EH-B-URWB',
  'Connect a fixed IW9167E radio to the industrial switch and provide a wireless link for mobile units. This ordering code identifies Cisco’s URWB software option for the B regulatory domain.',
  guide9167E,[11.5,2.8,10.5],'Pole or wall mount',[
    part('ETH0 / PoE in','Up to 5 GbE · RJ-45 · PoE input',
      'Use the primary copper Ethernet port for the fixed radio’s connection to the switch. It accepts 802.3at, 802.3bt, or Cisco UPOE. An optional X-coded M12 Ethernet adapter limits this port to 2.5 Gb/s.',
      'bottom',.34,.122,'RJ-45','data'),
    part('ETH1','SFP interface · factory-orderable 1/10 GbE fiber option',
      'The cage represents the fiber option. Verify the installed option and select a supported transceiver. Cisco also lists supported copper modules for ETH1. Supply power separately through ETH0 or the DC input when carrying data over fiber.',
      'bottom',.05,.126,'SFP','data'),
    dcInput('bottom',.62,'Power the radio with the supported local DC supply when required. An A-coded M12 power adapter is available for this standard model.'),
    consolePort('bottom',-.60),
    reset('bottom',-.39),
    led('System status','Read the system indicator for startup and device state.','bottom',-.22),
    part('Antenna ports 1 and 2','2 × N-type · lower edge',
      'Ports 1 and 2 are on either end of the service panel. Their supported bands and modes depend on the configured radio and antenna design.',
      'bottom',0,.12,'Coax N-type','radio',{count:2,spread:.84}),
    part('Antenna ports 3 through 8','6 × N-type · upper edge',
      'Viewed from the front, these connectors are ordered 3, 7, 5, 6, 8, 4. Check Cisco’s port-to-radio table before connecting external antennas.',
      'top',0,.90,'Coax N-type','radio',{count:6}),
    gnss('TNC',0,{y:.78}),
  ]);

export const industrialUrwbHardwareModels = [iw9165e,iw9165d,iw9167e];
