const enterpriseGuide = 'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cata/191/english/admin-guide/at91_b_ata191-admin-guide/at91_b_ata191-admin-guide_chapter_00.html';
const multiplatformGuide = 'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cata/19x/3PCC/english/admin-guide/at9x_b_ata191-192-admin-mp/at9x_b_ata191-192-admin-mp_chapter_00.html';
const legacyGuide = 'https://www.cisco.com/c/en/us/products/collateral/unified-communications/ata190-2-port-adapter/datasheet-c78-731473.pdf';

function part(label,medium,note,connector,role,x,side='rear',count=1,span=.15) {
  return {detail:[label,medium,note],bank:{connector,role,x,side,count,span,markerScale:.40}};
}

function adapter(id,name,purpose,source,{localLan=false,legacy=false}={}) {
  const size=localLan ? 3.94 : 3.98;
  const parts=[
    part('PHONE 1','RJ-11 · FXS station port','Attach an analog phone or fax to the first provisioned line. Check the port label and line association before moving the handset lead.',
      'RJ-11','data',-.59),
    part('PHONE 2','RJ-11 · FXS station port','Connect the second analog device here if its independent line is provisioned. An adapter restart interrupts both attached lines.',
      'RJ-11','data',-.28),
    ...(localLan ? [part('ETHERNET','RJ-45 · 10/100 Mb/s local LAN','Connect a supported local Ethernet device through the ATA 192’s router. Trace the upstream network through the separate NETWORK port.',
      'RJ-45','data',.02)] : []),
    part('NETWORK','RJ-45 · 10/100 Mb/s IP uplink','Connect the ATA to its designated voice network. Verify IP reachability and calling registration separately from the analog lead.',
      'RJ-45','data',localLan ? .33 : .24),
    part('DC 5V POWER','5 V DC · External adapter','Connect the supported power supply to the DC jack. The network connection carries Ethernet data.',
      'DC','power',.74),
    part('Status indicators',legacy ? 'Power, network, and line LEDs' : 'Power, network, and two line LEDs',
      'Check power and Ethernet link first. Then use the individual line LEDs to observe on-hook, active, or unavailable line state.',
      'Status LED','indicator',-.12,'front',4,.36),
  ];
  if (!legacy) parts.push(
    part('Problem Report Tool','PRT button and status LED','Use the approved support procedure to collect a problem report. Check its separate status indicator for the upload result.',
      'Status LED','indicator',.52,'front'),
    part('RESET','Recessed hardware button','Use only during an approved reset or recovery. The operation can interrupt both configured lines.',
      'Reset button','indicator',-.88,'rear',1,.07),
  );
  return {
    parentId:'ata190',product:{id,name,purpose,source},
    interfaces:parts.map(part=>part.detail),
    panel:{faceplate:{widthInches:size,depthInches:size,heightInches:1.1,mounting:'Desktop',banks:parts.map(part=>part.bank)}},
  };
}

export const ata190HardwareModels = [
  adapter('ata190-adapter','Cisco ATA 190',
    'Recognize an installed two-line Unified CM adapter. Trace each analog station to its individual port and follow the separate IP connection to call control.',legacyGuide,{legacy:true}),
  adapter('ata191-k9','Cisco ATA 191 · Unified CM',
    'Connect two independent analog lines to Unified CM. Verify the deployed fax mode on the device record and follow registration separately from fax media negotiation.',enterpriseGuide),
  adapter('ata191-3pw-k9','Cisco ATA 191 · Multiplatform',
    'Connect two analog stations to a supported managed calling or SIP platform. Check which platform provisions the lines before changing the adapter.',multiplatformGuide),
  adapter('ata192-3pw-k9','Cisco ATA 192 · Multiplatform',
    'Compare the two analog lines with the separate upstream network and downstream Ethernet ports of the ATA with integrated routing.',multiplatformGuide,{localLan:true}),
];
