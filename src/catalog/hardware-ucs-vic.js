const adapters = 'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/unified-computing-system-adapters/';
const legacy1340 = 'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/ucs-virtual-interface-card-1340/datasheet-c78-732517.html';
const legacy1380 = 'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/ucs-virtual-interface-card-1380/datasheet-c78-732516.html';
const series1400 = adapters+'datasheet-c78-741130.html';
const series15000 = adapters+'ucs-vic-15000-series-ds.html';

const rackPath = ['Host vNIC or vHBA','Cisco VIC','C-Series rear Ethernet port','Fabric Interconnect or qualified ToR switch','Network or storage fabric'];
const bladePath = ['Blade vNIC or vHBA','Cisco VIC','UCS 5108 midplane','Chassis I/O module and Fabric Interconnect','Network or storage fabric'];
const computePath = ['Compute node vNIC or vHBA','Cisco VIC','X9508 node-to-chassis connector','Intelligent Fabric Module and Fabric Interconnect','Network or storage fabric'];

const media40 = {count:2,connector:'QSFP+',rate:'40 GbE'};
const media25 = {count:4,connector:'SFP28',rate:'10/25 GbE'};
const media100 = {count:2,connector:'QSFP28',rate:'40/100 GbE'};
const media50 = {count:4,connector:'SFP56',rate:'10/25/50 GbE'};
const media200 = {count:2,connector:'QSFP56',rate:'40/100/200 GbE'};

const qualifyMedia = 'Match the configured Ethernet rate, Cisco-qualified media, and far-end port. Verify the operational link independently of the logical vNIC or vHBA.';
const rackPairs = 'If hardware port-channeling is enabled, ports 1–2 form one pair and ports 3–4 form the other. Verify the VIC mode and connect each pair according to its approved switch design.';
const legacyBreakout = 'Support for a 4 × 10 GbE breakout on a 40 GbE port depends on the media and the peer. Cisco qualifies breakout on selected standalone switches. Check the indicated combination before using it.';

function product(pid,model,purpose,source) {
  return {id:pid.toLowerCase(),name:'Cisco UCS VIC '+model+' · '+pid,purpose,source};
}

function rackVic(pid,model,purpose,source,formFactor,dimensions,media,portNote='') {
  const [depthInches,widthInches,heightInches]=dimensions;
  const pcie = formFactor==='PCIe';
  const note = [qualifyMedia,portNote].filter(Boolean).join(' ');
  const external = Array.from({length:media.count},(_,index)=>({
    guide:['Network port '+(index+1),media.connector+' cage · '+media.rate,note],
    bank:{side:'front',role:'data',connector:media.connector,count:1,x:(index-(media.count-1)/2)*1.55/media.count,
      span:media.count===4 ? .19 : .30,markerScale:.34},
  }));
  const attachment = {
    guide:pcie ? ['PCIe host edge','PCIe expansion card in a supported riser',
      'Match the card and bracket to a qualified slot in the installed server. The host can see provisioned NICs or storage adapters through this connection.'] :
      ['mLOM host connector','Dedicated modular LAN-on-motherboard bay',
        'Seat the VIC in the dedicated Cisco mLOM position on the supported server generation. Check the hardware guide before substituting an adapter or mapping its ports.'],
    bank:{side:'bottom',role:'expansion',connector:pcie ? 'PCIe edge' : 'mLOM connector',count:1,
      x:0,y:pcie ? .10 : -.42,span:pcie ? .72 : .52,moduleHeight:.16,markerScale:.38},
  };
  const parts = [...external,attachment];
  return {
    parentId:'ucs-vic',layout:'compact',product:product(pid,model,purpose,source),path:rackPath,
    interfaces:parts.map(part=>part.guide),
    panel:{faceplate:{widthInches,depthInches,heightInches,mounting:formFactor,banks:parts.map(part=>part.bank)}},
  };
}

function internalVic(pid,model,purpose,source,dimensions,{family,slot,rate,network,expansion}) {
  const [depthInches,widthInches]=dimensions;
  const blade = family==='blade';
  const parts = [
    {guide:[slot,'Internal host connection',
      'Use the matching connector in the supported compute node or blade. The VIC exposes its provisioned virtual PCIe devices to the host.'],
    feature:{kind:'connector',side:'bottom',x:0,z:.69,width:.55,depth:.09}},
    {guide:[blade ? 'Chassis fabric lanes' : 'IFM fabric lanes',rate,network],
      feature:{kind:'signal',side:'top',x:-.38,z:-.62}},
    {guide:['Cooling and clearance','Heatsink and supported slot position',
      'Check access, heatsink clearance, and the required airflow for the installed server before reseating the card.'],
    feature:{kind:'thermal',side:'top',x:0,z:.08,width:.58,depth:.54}},
  ];
  if (expansion) parts.push({guide:expansion,
    feature:{kind:'connector',side:'bottom',x:.28,z:-.64,width:.41,depth:.10}});
  return {
    parentId:'ucs-vic',layout:'embedded',product:product(pid,model,purpose,source),path:blade ? bladePath : computePath,
    interfaces:parts.map(part=>part.guide),
    panel:{embedded:{widthMm:widthInches*25.4,depthMm:depthInches*25.4,features:parts.map(part=>part.feature)}},
  };
}

const throughMidplane = 'Follow the internal lanes through the blade and the UCS 5108 midplane to the installed I/O modules. Verify the qualifying IOM, Fabric Interconnect, and firmware for the requested speed.';
const bladeExpander = ['Port expander connection','Optional internal port expander',
  'Check the compatible port expander and its I/O module support when the installation needs additional lanes.'];
const bladeMlom = 'Blade mLOM connector';
const bladeMezz = 'Blade mezzanine connector';
const computeMlom = 'Compute-node mLOM connector';
const computeMezz = 'Compute-node mezzanine connector';
const throughIfm = 'Trace the internal connections to the X9508’s two Intelligent Fabric Modules (IFMs). Use the VIC, IFM and Fabric Interconnect support tables to determine the available rate per fabric.';

export const ucsVicHardwareModels = [
  internalVic('UCSB-MLOM-40G-03','1340',
    'Connect an installed UCS blade to the 5108 fabric with the 1300-series mLOM. The blade and optional port expander determine how many internal lanes reach each I/O module.',
    legacy1340,[7.25,3.65],{family:'blade',slot:bladeMlom,rate:'Up to 40 GbE per fabric with supported expander and IOM',
      network:throughMidplane,expansion:bladeExpander}),
  internalVic('UCSB-VIC-M83-8P','1380',
    'Add Ethernet or Fibre Channel over Ethernet (FCoE) connectivity to a supported blade through a separate mezzanine card.',
    legacy1380,[7.25,3.65],{family:'blade',slot:bladeMezz,rate:'2 × 40 GbE or 2 × 4 lanes at 10 GbE',network:throughMidplane}),
  rackVic('UCSC-PCIE-C40Q-03','1385',
    'Inspect a dual 40 GbE C-Series adapter in a half-height PCIe slot. Match the installed transceiver or cable to the server network design.',
    adapters+'datasheet-c78-734727.html','PCIe',[6.60,2.5,.60],media40,legacyBreakout),
  rackVic('UCSC-MLOM-C40Q-03','1387',
    'Inspect a dual 40 GbE C-Series adapter in the dedicated mLOM bay. Distinguish its data links from the server’s management port.',
    adapters+'datasheet-c78-736683.html','mLOM',[4.90,3.90,.60],media40,legacyBreakout),

  internalVic('UCSB-MLOM-40G-04','1440',
    'Connect a compatible UCS B-Series M5 or M6 blade through its mLOM and optional port expander.',
    series1400,[5.85,3.40],{family:'blade',slot:bladeMlom,rate:'40 GbE or 4 × 10G lanes. Supports a qualified port expander.',
      network:throughMidplane,expansion:bladeExpander}),
  internalVic('UCSB-VIC-M84-4P','1480',
    'Provide a mezzanine fabric path on a compatible UCS B-Series M5 or M6 blade without occupying the blade’s mLOM position.',
    series1400,[5.85,2.90],{family:'blade',slot:bladeMezz,rate:'40 GbE or 4 × 10G Ethernet/FCoE lanes',network:throughMidplane}),
  internalVic('UCSX-V4-Q25GML','14425',
    'Inspect the 25 GbE lane groups between an X210c M6 compute node and its X9508 fabric modules.',
    series1400,[4.29,5.03],{family:'compute',slot:computeMlom,rate:'4 × 25 GbE Ethernet/FCoE',network:throughIfm}),
  internalVic('UCSX-V4-Q25GME','14825',
    'Add Ethernet/FCoE capacity in the X210c M6 mezzanine position. The matching bridge carries the links into the existing 25 GbE fabric design.',
    series1400,[5.71,5.19],{family:'compute',slot:computeMezz,rate:'4 × 25 GbE Ethernet/FCoE',network:throughIfm,
      expansion:['VIC bridge connection','UCSX-V4-BRIDGE',
        'Use the qualified bridge to reach the UCSX-I-9108-25G IFMs through the supported node assembly.']}),
  rackVic('UCSC-PCIE-C25Q-04','1455',
    'Add four 10/25 GbE connections in a PCIe riser on a supported C-Series M5 or M6 server. Compare the physical cage numbers with the logical uplinks shown by the management plane.',
    series1400,'PCIe',[6.60,2.50,.53],media25,rackPairs),
  rackVic('UCSC-MLOM-C25Q-04','1457',
    'Add four 10/25 GbE connections in the dedicated mLOM bay on a supported C-Series M5 server.',
    series1400,'mLOM',[5.75,3.70,.63],media25,rackPairs),
  rackVic('UCSC-M-V25-04','1467',
    'Trace the four physical 10/25 GbE ports of a C-Series M6 mLOM VIC. For a standalone server, confirm in Cisco IMC how the vNIC is assigned to the approved uplink path.',
    series1400,'mLOM',[6.26,3.99,.74],media25,rackPairs),
  rackVic('UCSC-PCIE-C100-04','1495',
    'Add two 40/100 GbE uplinks through PCIe on a supported C-Series rack server. Verify the configured lane rate, optics, and switch mode together.',
    series1400,'PCIe',[6.60,2.50,.53],media100),
  rackVic('UCSC-MLOM-C100-04','1497',
    'Add two 40/100 GbE uplinks through the C-Series M5 mLOM bay. Check the server and software release when ordering a replacement.',
    series1400,'mLOM',[5.75,3.70,.63],media100),
  rackVic('UCSC-M-V100-04','1477',
    'Add two 40/100 GbE uplinks through the C-Series M6 mLOM bay. Check the hardware fit and qualified Fabric Interconnect or standalone peer.',
    series1400,'mLOM',[6.29,3.99,.74],media100),

  internalVic('UCSX-ML-V5Q50G','15420',
    'Connect an X-Series compute node to the X9508 fabric through a 25 GbE lane group on each side of the integrated adapter.',
    series15000,[4.29,5.03],{family:'compute',slot:computeMlom,rate:'4 × 25 GbE Ethernet/FCoE',network:throughIfm}),
  internalVic('UCSX-ME-V5Q50G','15422',
    'Add an internal four-lane X-Series mezzanine adapter. Check the bridge and compute-node configuration before planning capacity on the chassis uplinks.',
    series15000,[5.71,5.19],{family:'compute',slot:computeMezz,rate:'4 × 25 GbE Ethernet/FCoE',network:throughIfm,
      expansion:['VIC bridge connection','UCSX-V5-BRIDGE family',
        'Use the supported UCS VIC 15000 bridge between the 15420 mLOM and the 15422 mezzanine adapter. Match the orderable bridge to the compute-node generation.']}),
  internalVic('UCSX-ML-V5D200G','15231',
    'Recognize the installed dual-100 GbE X-Series mLOM variant. Validate the selected IFMs and supported replacement before a node refresh.',
    series15000,[4.29,5.03],{family:'compute',slot:computeMlom,rate:'2 × 100 GbE Ethernet/FCoE',network:throughIfm}),
  internalVic('UCSX-ML-V5D200GV2','15230',
    'Provide up to 100 GbE toward each X-Series fabric on a qualified installation. Confirm the compute-node model and its ordering generation.',
    series15000,[4.29,5.03],{family:'compute',slot:computeMlom,rate:'2 × 100 GbE Ethernet/FCoE',network:throughIfm}),
  internalVic('UCSB-ML-V5Q10G','15411',
    'Connect a UCS B-Series M6 blade through its mLOM and supported 5108 I/O modules. Check the expansion arrangement when planning fabric capacity.',
    series15000,[5.85,3.40],{family:'blade',slot:bladeMlom,rate:'40 GbE or 4 × 10G lanes. Supports a qualified port expander.',
      network:throughMidplane,expansion:bladeExpander}),
  rackVic('UCSC-P-V5Q50G','15425',
    'Add four 10/25/50 GbE ports through a PCIe riser on a supported C-Series host. Use the exact PID for the server generation.',
    series15000,'PCIe',[7.17,2.35,.85],media50,rackPairs),
  rackVic('UCSC-M-V5Q50G','15428',
    'Recognize the installed precursor to the VIC 15427 with four 10/25/50 GbE connections in a dedicated C-Series mLOM bay.',
    series15000,'mLOM',[6.60,2.50,.53],media50,rackPairs),
  rackVic('UCSC-M-V5Q50GV2','15427',
    'Inspect the four 10/25/50 GbE connections on the C-Series M6 mLOM variant with secure boot. On a standalone host, use Cisco IMC or supported Intersight policies to provision the approved port mode.',
    series15000,'mLOM',[6.60,2.50,.53],media50,rackPairs),
  rackVic('UCSC-P-V5D200G','15235',
    'Add two 40/100/200 GbE ports through a PCIe riser in a supported C-Series host. Confirm the far-end switch, optics, and speed qualification as a combination.',
    series15000,'PCIe',[7.17,2.35,.85],media200),
  rackVic('UCSC-M-V5D200G','15238',
    'Recognize an installed dual-200 GbE C-Series mLOM adapter. Check server-generation support before specifying a replacement.',
    series15000,'mLOM',[6.28,3.94,.74],media200),
  rackVic('UCSC-M-V5D200GV2','15237',
    'Inspect the C-Series M6 dual 40/100/200 GbE mLOM variant with secure boot. Confirm the ordering PID and qualified link mode for the installed server and fabric.',
    series15000,'mLOM',[6.28,3.94,.74],media200),
];
