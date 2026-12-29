const coherentDataSheet = 'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/datasheet-c78-744377.html';
const olsDataSheet = 'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/qsfp-dd-plug-open-line-system-ds.html';

const host = ['Host-side electrical edge','QSFP-DD electrical interface',
  'Fit the module into a compatible host cage. Check platform, software, and module support before using the required line profile.'];

function coherent(id,name,purpose,mode) {
  return {
    parentId:'acacia',
    product:{id,name,purpose,source:coherentDataSheet},
    interfaces:[
      ['Coherent line connector','Duplex LC · Single-mode DWDM',mode],
      host,
    ],
    panel:{opticalModule:{ports:1}},
  };
}

export const coherentOpticalModels = [
  coherent('qdd-400g-zr-s','QDD-400G-ZR-S',
    'Put a coherent 400 GbE wavelength directly on the line from a supported router or switch.',
    'Use the assigned C-band channel and a compatible 400ZR interface at the other end. Match OIF 400ZR framing and C-FEC for the service.'),
  coherent('qdd-400g-zrp-s','QDD-400G-ZRP-S',
    'Set up a tunable coherent wavelength with the line modes supported by the chosen platform and software.',
    'Compare the intended center frequency, line application, and FEC at each end. In OpenZR+ mode, the supported configuration uses oFEC.'),
  {
    parentId:'qdd-ols',
    product:{id:'ons-qdd-ols',name:'ONS-QDD-OLS',source:olsDataSheet,
      purpose:'Amplify both directions of a fiber span with a pluggable open line system hosted on a supported Cisco router.'},
    interfaces:[
      ['COM · Coherent or mux side','Duplex CS/UPC · COM-RX/TX',
        'Connect the local coherent optic through a compatible CS-to-LC lead for one channel. In a multi-channel design, COM connects toward the local multiplexer and demultiplexer.'],
      ['LINE · Span side','Duplex CS/UPC · LINE-TX/RX',
        'Connect toward the fiber span with the designated lead. Follow transmit from the booster toward the line and receive from the line into the preamplifier.'],
      ['Host-side electrical edge','QSFP-DD · Power and management',
        'Fit the module in a compatible router cage. The module provides optical amplification between COM and LINE. The coherent optic handles Ethernet traffic and wavelength framing.'],
    ],
    panel:{opticalModule:{ports:2,connector:'cs-duplex'}},
  },
];
