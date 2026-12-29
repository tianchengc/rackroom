import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const nxosGuide = 'https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus9000/107x/configuration/interfaces/cisco-nexus-9000-series-nx-os-interfaces-configuration-guide-release-107x/m_overview_9x.html';
const vicGuide = 'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/unified-computing-system-adapters/ucs-vic-15000-series-ether-fabric-wp.html';
const port = 'Ethernet1/17';
const labels = {fc:'Clause 74 FC-FEC',rs:'IEEE Clause 91 RS-FEC',off:'FEC off'};
const works = state=>state.fec==='rs';

const fecConsole = {
  label:'Nexus NX-OS',
  hint:'show interface ethernet1/17',
  help:'show interface ethernet1/17\nshow interface ethernet1/17 transceiver details',
  configHelp:'interface ethernet1/17',
  interfaceHelp:'fec rs-ieee',
  configurationInterface:['ethernet1/17','eth1/17','e1/17'],
  execute(command,mode,api) {
    if (['user','privileged'].includes(mode)) {
      if (command==='show interface ethernet1/17') return api.inspect('switch-fec');
      if (command==='show interface ethernet1/17 transceiver details') return api.inspect('optical');
    }
    if (mode==='interface' && command==='fec rs-ieee') return api.apply('fec','rs').text;
    if (mode==='interface' && command==='fec off') return api.apply('fec','off').text;
    return '% Command unavailable in this mode. Type ? for help.';
  },
};

export const ethernetFecRecoveryLab = lab({
  id:'ethernet-25g-fec',area:'Ethernet optics and cabling',level:'Professional',kind:'Incident',minutes:10,
  title:'Recover a 25 GbE uplink with healthy optical receive power',
  summary:'Compare the transceiver’s minimum forward error correction with the modes configured on a Nexus switch and its server adapter.',
  ticket:'A replacement Nexus leaf port receives optical power but the server’s 25 GbE link remains down. The switchport inherited the previous link’s FEC profile. Determine whether the hardware, fiber, or framing is at fault and restore the approved configuration on the affected port.',
  constraints:[
    'The fixed port uses a qualified SFP-25G-SR-S at each end over 60 m of OM4. A separate server link is the production control. Move neither cable during this ticket.',
    'The server VIC 15425 remains fixed at Clause 91 RS-FEC. Match the server-facing switchport’s FEC to the qualified optics and peer, then run fresh link and transfer observations.',
  ],
  nodes:[
    node('leaf','NEXUS LEAF','Nexus 93180YC-FX3, affected host Ethernet1/17','n9k-c93180yc-fx3'),
    node('optic','25G SR OPTICS','Qualified SFP-25G-SR-S pair on existing duplex multimode fiber','sfp-25g-sr-s'),
    node('server','SERVER VIC','UCS VIC 15425 with independent configuration'),
    node('sink','TRANSFER SERVICE','Verifies a new data transfer through the affected link'),
    node('reference','REFERENCE SERVER','Separate server and port carrying its own health request'),
  ],
  links:[
    link('leaf','optic','Ethernet1/17 · light detected, link depends on FEC',upIf(works)),
    link('optic','server','60 m duplex OM4',upIf(works)),
    link('server','sink','Tested application path',upIf(works)),
    link('reference','sink','Independent server connection'),
  ],
  consoles:{leaf:fecConsole},
  controls:[
    control('fec','leaf','Ethernet1/17 forward error correction','fc',option('fc',labels.fc),option('rs',labels.rs),option('off',labels.off)),
  ],
  diagnostics:[
    diagnostic('optical','optic','Check the module IDs, path type, and both RX levels',()=>
      'Both ends report SFP-25G-SR-S and the plant record shows a 60 m OM4 duplex path. RX is −3.1 dBm at Nexus and −3.4 dBm at the server, within the lab’s normal range. Optical power alone does not verify frame decoding.'),
    diagnostic('switch-fec','leaf','Read the configured FEC and port status',state=>
      port+' has '+labels[state.fec]+' configured. '+(works(state) ? 'Link is up, operating at 25 GbE, with RS-FEC active.' : 'The optic is present and there is RX signal. Ethernet link remains down.' )),
    diagnostic('vic-fec','server','Read the VIC FEC mode and required optic profile',()=>
      'The VIC is fixed to Clause 91 RS-FEC. That is the minimum Cisco lists for SFP-25G-SR-S. The peer must use a matching mode.'),
    diagnostic('link-sample','leaf','Check operational FEC and errors under the transfer replay',state=>works(state) ?
      '25 GbE and RS-FEC are operational. The transfer sample records 18 corrected codewords, zero uncorrectable codewords, and no new frame CRC errors.' :
      'The optical signal is present but the port has no operational 25 GbE link. A transfer cannot provide clean error-counter evidence until the link recovers.'),
    diagnostic('transfer','sink','Run a new transfer through the affected server link',state=>works(state) ?
      'The service receives the new transfer across Ethernet1/17 and validates all data blocks.' : 'The affected server cannot start a transfer over Ethernet1/17.'),
    diagnostic('reference','reference','Run the existing service probe on the independent server',()=>
      'The control server completes its separate health request using its existing switch port.'),
  ],
  checks:[
    check('diagnosis','Identify the FEC mismatch with normal optical readings',(_state,history)=>
      ['optical','switch-fec','vic-fec'].every(id=>history.some(event=>event.diagnosticId===id && event.state.fec==='fc')),
      'Power is within range. The original switch setting was Clause 74, while the optic and VIC require Clause 91 in this design.',
      'Read both configuration modes and the optical evidence before changing the switch.'),
    check('decoded-link','Verify live 25G RS-FEC and clean forwarded frames',(state,history)=>
      works(state) && currentReadings(history,'switch-fec','link-sample'),
      'The recovered port reports 25 GbE with RS-FEC active and forwards the observed traffic without uncorrectable codewords.',
      'Set the peer-compatible FEC on Ethernet1/17, then refresh the live port and replay counters.'),
    check('application','Verify the new transfer and independent reference request',(state,history)=>
      works(state) && currentReadings(history,'transfer','reference'),
      'The affected server passed a new transfer and the independent server retained its service.',
      'Repeat both service checks after changing the FEC setting.'),
  ],
  resources:[{label:'Cisco Nexus 9000 NX-OS FEC modes and interface commands',url:nxosGuide},
    {label:'Cisco UCS VIC 15000 and Nexus 25 GbE optics FEC requirements',url:vicGuide}],
});

function currentReadings(history,...ids) {
  const after = history.slice(history.findLastIndex(event=>event.controlId==='fec')+1);
  return ids.every(id=>after.some(event=>event.diagnosticId===id));
}
