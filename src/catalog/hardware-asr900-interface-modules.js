const asr903Guide = 'https://www.cisco.com/c/en/us/td/docs/wireless/asr_900/hardware/installation/b-asr903u-hig/overview.html';
const interfaceData = 'https://www.cisco.com/c/en/us/products/collateral/routers/asr-903-series-aggregation-services-routers/datasheet-c78-738338.html';

const ethernetPath = ['Customer Ethernet or upstream link','ASR 900 interface module','RSP and packet forwarding','Provider Ethernet or packet core'];
const circuitPath = ['T1, E1 or optical circuit','ASR 900 CEM interface module','Circuit emulation on the packet network','Far-end circuit and service'];
const rsp2Slots = 'On an ASR 903, use slots 3–5 with A900-RSP2A-64 or slots 0–5 with A900-RSP2A-128.';
const rsp3OpticalSlots = 'On an ASR 903 with A900-RSP3C-400, use slot 4 or 5. Check required optics, software, and the host slot restrictions.';

function part(label,medium,note,connector,placement) {
  return {
    details:[label,medium,note],
    bank:{side:'front',connector,role:'data',count:1,markerScale:.59,...placement},
  };
}

const fabricContact = part('Internal chassis interface','ASR 900 interface module connector',
  'The module mates with a supported front slot to reach the router’s forwarding hardware and power. External circuits terminate at the module faceplate.',
  'Chassis connector',{side:'rear',role:'expansion',x:-.06,span:.58,moduleHeight:.46});

function exhibit(pid,purpose,parts,{source=asr903Guide,path=ethernetPath}={}) {
  const interfaces = [...parts,fabricContact];
  return {
    parentId:'asr900-interface-modules',
    product:{id:pid.toLowerCase(),name:'Cisco '+pid,purpose,source},
    path,
    interfaces:interfaces.map(item=>item.details),
    panel:{faceplate:{widthInches:7.2,heightInches:1.25,depthInches:7.75,
      approximateDimensions:true,standaloneModule:true,banks:interfaces.map(item=>item.bank)}},
  };
}

function ethernetModule(pid,{copper=false,combo=false}={}) {
  const media = copper ? 'RJ-45' : 'SFP';
  const access = copper ? '10/100/1000BASE-T' : '1 GbE with supported optics';
  const cable = copper
    ? 'Use the rated twisted-pair cable and check the agreed speed and duplex.'
    : 'Match the supported SFP, optical path, and peer speed before starting service.';
  const host = combo
    ? 'ASR 903 with A900-RSP2A-128 supports this combo in slots 0–5. Review the slot table when using RSP3 or a different host.'
    : rsp2Slots;
  const parts = [
    part('Gigabit access bank','8 × '+media+' · '+access,
      cable+' '+host,media,{count:8,x:combo ? -.21 : -.10,span:combo ? .63 : .78}),
  ];
  if (combo) parts.push(part('Separate 10 GbE cage','1 × SFP+ · 10 GbE',
    'The SFP+ cage provides an independent faster attachment alongside the eight 1 GbE ports. Check its supported optic and the bandwidth available in the host slot.',
    'SFP+',{x:.74,span:.14}));
  return exhibit(pid,
    'Terminate eight '+(copper ? 'copper' : 'SFP')+' Ethernet handoffs on an ASR 900 modular router.'+
    (combo ? ' The separate SFP+ cage carries an additional 10 GbE link.' : ''),parts);
}

const dualTen = exhibit('A900-IMA2Z',
  'Connect two logical 10 GbE links. An SFP+ and an XFP cage share each logical port.',
  [
    part('SFP+ alternatives · ports 0 and 1','2 × SFP+ · 10 GbE',
      'For each port number, choose one optical form factor. Simultaneously inserting its SFP+ and XFP can bring that port down. With an ASR 903 and A900-RSP2A-64, use slot 0, 1, or 2.',
      'SFP+',{count:2,x:-.44,span:.34}),
    part('XFP alternatives · ports 0 and 1','2 × XFP · same 10 GbE interfaces',
      'The XFP cages expose the same two logical interfaces as the SFP+ cages. Trace the number and media at both ends before moving a circuit.',
      'XFP',{count:2,x:.42,span:.38}),
  ]);

const forty = exhibit('A900-IMA2F',
  'Terminate up to two native 40 GbE service or aggregation links using QSFP+ optics.',
  [
    part('40 GbE interface cages','2 × QSFP+ · 40 GbE',
      'Match the supported QSFP+ optic and peer. '+rsp3OpticalSlots,'QSFP+',{count:2,x:-.02,span:.53}),
  ]);

const cpak100 = exhibit('A900-IMA1C',
  'Connect one 100 GbE aggregation or transport circuit using a CPAK optic.',
  [
    part('100 GbE CPAK cage','1 × CPAK · 100 GbE',
      'Select a compatible CPAK optic. '+rsp3OpticalSlots+' On the documented ASR 907 A900-RSP3C-400-W design, the module uses slot 7 or 8.',
      'CPAK',{x:-.12,span:.31}),
  ]);

const qsfp100 = exhibit('A900-IMA2C',
  'Recognize the dual-cage QSFP28 faceplate and the single usable 100 GbE port on ASR 900 RSP3 hosts.',
  [
    part('QSFP28 port 0','1 × QSFP28 · active 100 GbE on RSP3',
      'This port is the 100 GbE handoff supported on RSP3. '+rsp3OpticalSlots+' Check the Cisco slot map before installing another high-bandwidth module nearby.',
      'QSFP28',{x:-.35,span:.23}),
    part('QSFP28 port 1','1 × QSFP28 · disabled on RSP3',
      'The second cage is physically present. The documented ASR 900 RSP3 configuration disables port 1, so provision the link on port 0.',
      'QSFP28',{role:'disabled',x:.33,span:.23}),
  ]);

const directTdm = exhibit('A900-IMA8D',
  'Terminate eight direct T1 or E1 circuits for circuit emulation. The system configures the module for one circuit type.',
  [
    part('Direct T1/E1 circuits 0–7','8 × RJ-48C · direct T1/E1',
      'Connect the existing metallic circuits to the eight RJ-48C jacks. Confirm the configured circuit type, framing, clock source, and accepted service port. '+rsp2Slots,
      'RJ-48C',{count:8,x:-.06,span:.83}),
  ],{path:circuitPath});

const patchPanel = 'Use the documented harness and an external patch panel to present RJ-48 or BNC circuits. Verify the panel label against the logical controller before changing a service.';

const tdm16 = exhibit('A900-IMA16D',
  'Terminate 16 T1 or E1 circuits through a single high-density connector and a separate patch panel.',
  [
    part('T1/E1 patch-panel connector','1 × 100-pin Amplimite · 16 circuits',
      patchPanel+' '+rsp2Slots,'100-pin Amplimite',{role:'expansion',x:-.07,span:.45,moduleHeight:.51}),
  ],{path:circuitPath});

const tdm32 = exhibit('A900-IMA32D',
  'Terminate 32 T1 or E1 circuits with an external patch panel fed by two front harness sockets.',
  [
    part('T1/E1 patch-panel connectors','2 × 68-pin Tyco · 32 circuits total',
      patchPanel+' '+rsp2Slots,'68-pin Tyco',{role:'expansion',count:2,x:-.03,span:.71,moduleHeight:.49}),
  ],{path:circuitPath});

const tdm48 = exhibit('A900-IMA48D-C',
  'Aggregate 48 T1 or E1 circuits on an RSP3 circuit-emulation module.',
  [
    part('High-density T1/E1 harness sockets','3 front sockets · 16 transmit/receive circuit pairs each',
      'Use the specified 16-circuit harness for each socket. Trace the circuit at the patch panel and confirm the RSP3 slot and required high-speed fan configuration.',
      'TDM harness socket',{role:'expansion',count:3,x:-.04,span:.77,moduleHeight:.45}),
  ],{source:interfaceData,path:circuitPath});

const opticalCem = exhibit('A900-IMA8S1Z-CX',
  'Connect optical circuit emulation through the configured low-rate bank or single higher-rate OC-192 handoff.',
  [
    part('Low-rate optical CEM bank','8 × SFP · supported SONET/SDH modes',
      'Match the supported optic and OC/STM rate. For example, an OC-48 setting can make neighboring positions unavailable. Check the slot, mode, and provisioned circuit map.',
      'SFP',{count:8,x:-.19,span:.62}),
    part('High-order optical circuit','1 × SFP+ · OC-192/STM-64',
      'The selected module mode determines which optical bank can serve traffic. On an ASR 903 with A900-RSP3C-400, use slots 2–5.',
      'SFP+',{x:.73,span:.15}),
  ],{path:circuitPath});

export const asr900InterfaceModuleModels = [
  ethernetModule('A900-IMA8T',{copper:true}),
  ethernetModule('A900-IMA8S'),
  ethernetModule('A900-IMA8T1Z',{copper:true,combo:true}),
  ethernetModule('A900-IMA8S1Z',{combo:true}),
  dualTen,forty,cpak100,qsfp100,
  directTdm,tdm16,tdm32,tdm48,opticalCem,
];
