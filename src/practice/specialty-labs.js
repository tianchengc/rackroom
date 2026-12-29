import { check, control, diagnostic, healthyIf, lab, link, node, option, upIf } from './define.js';

const fiberLoss = { original: 7.1, repaired: 3.4, bypass: 1.2 };
const opticalUp = state => state.optic === 'lr' && state.polarity === 'paired' && fiberLoss[state.span] <= 6.2;
const fiber = lab({
  id: 'fiber-link-budget',
  area: 'Physical infrastructure',
  title: 'Recover a building fiber uplink',
  level: 'Associate',
  minutes: 10,
  summary: 'Use the far-end optic, span loss, and polarity to explain why a building uplink is down.',
  ticket: 'Bring up the 10 Gb/s uplink over the approved 1.8 km single-mode span. The far end is fixed to 10GBASE-LR. Keep the approved route through the building distribution frames.',
  constraints: ['Keep the approved fiber route.', 'The far-end transceiver is fixed.', 'Use the 6.2 dB insertion-loss limit for these optics.'],
  nodes: [
    node('access', 'Building A switch', 'Access switch with a selectable local SFP+', 'sfp'),
    node('odf', 'Building fiber span', 'Patch panels and OS2 fiber'),
    node('core', 'Building B core', 'Fixed 10GBASE-LR port', 'sfp-10g-lr'),
  ],
  links: [
    link('access','odf','Duplex LC',healthyIf(state => state.polarity === 'paired')),
    link('odf','core','1.8 km OS2',upIf(opticalUp)),
  ],
  controls: [
    control('optic','access','Local transceiver','sr',option('sr','10GBASE-SR'),option('lr','10GBASE-LR')),
    control('polarity','access','Duplex polarity','reversed',option('reversed','Tx to Tx / Rx to Rx'),option('paired','Tx to Rx / Rx to Tx')),
    control('span','odf','Span repair','original',option('original','As found'),option('repaired','Reseat and clean the approved patch panels'),option('bypass','Use an unapproved direct bypass')),
  ],
  diagnostics: [
    diagnostic('dom','core','Read far-end optic and Rx power',state =>
      !opticalUp(state) ? 'Far end: 10GBASE-LR, 1310 nm\nRx: loss of signal or below supported budget'
      : 'Far end: 10GBASE-LR, 1310 nm\nRx: ' + (-8.2 - fiberLoss[state.span]).toFixed(1) + ' dBm at modeled minimum Tx power'),
    diagnostic('loss','odf','Read measured insertion loss',state =>
      'Fiber: OS2 duplex\nMeasured loss: ' + fiberLoss[state.span].toFixed(1) + ' dB\nBudget: 6.2 dB\nMargin: ' + (6.2 - fiberLoss[state.span]).toFixed(1) + ' dB'),
    diagnostic('service','core','Run a fresh remote building service probe',state => opticalUp(state)
      ? 'The new building status request succeeds in both directions across the 10 GbE link.'
      : 'The building status request receives no reply. The fiber link is down.'),
  ],
  checks: [
    check('carrier','10 Gb/s carrier is present at both ends',opticalUp,'Both ports show 10 Gb/s, link up.','Carrier is down. Check optic type, polarity, and measured loss.'),
    check('route','Approved span is within its loss budget',state => state.span === 'repaired','Approved span measures 3.4 dB. Margin is 2.8 dB.','Repair the approved span. A bypass does not close this ticket.'),
  ],
  resources: [{ label: 'Cisco optics specifications for 10GBASE-LR', url: 'https://copi.cisco.com/?tpid=79' }],
});

const cellReady = state => state.cell === 'production';
const historianReady = state => cellReady(state) && state.permit !== 'deny';
const industrial = lab({
  id: 'industrial-cell-segmentation',
  area: 'Industrial networks',
  title: 'Add a historian without opening the production cell',
  level: 'Architect',
  kind: 'Design',
  minutes: 12,
  summary: 'Keep local machine control available while adding one approved flow to an industrial DMZ.',
  ticket: 'Move the PLC and its I/O peer into the production cell and allow the PLC to send its one approved application flow to the historian in the industrial DMZ.',
  constraints: ['PLC-to-I/O remains local.', 'An enterprise workstation cannot initiate connections to PLCs or I/O.', 'Only the approved historian flow crosses the boundary.'],
  nodes: [
    node('plc','PLC and remote I/O','Production equipment'),
    node('ie','Industrial Ethernet switch','Cell access'),
    node('fw','Cell boundary firewall','Industrial zones'),
    node('historian','Historian','Industrial DMZ'),
    node('office','Office workstation','Enterprise network'),
  ],
  links: [
    link('plc','ie','Local control VLAN',upIf(cellReady)),
    link('ie','fw','Production zone',upIf(cellReady)),
    link('fw','historian','Approved telemetry',upIf(historianReady)),
    link('office','fw','Enterprise zone'),
  ],
  controls: [
    control('cell','ie','PLC and I/O access zone','shared',option('shared','Shared staging LAN'),option('production','Production cell VLAN')),
    control('permit','fw','Interzone policy','deny',option('deny','Deny all interzone sessions'),option('scoped','Permit PLC to historian application only'),option('wide','Permit all enterprise and DMZ access to the cell')),
  ],
  diagnostics: [
    diagnostic('vlan','ie','Inspect the PLC and I/O switchports',state => cellReady(state) ? 'PLC and remote I/O are in the same dedicated production VLAN.' : 'PLC and remote I/O remain in the flat staging LAN.'),
    diagnostic('policy','fw','Read ordered policy decisions',state => ({
      deny: 'Deny interzone traffic. Historian telemetry is blocked.',
      scoped: 'Permit the specified PLC-to-historian flow. Deny other interzone traffic.',
      wide: 'Broad interzone permit. Office devices can initiate sessions to the production cell.',
    })[state.permit]),
  ],
  checks: [
    check('local','Local PLC-to-I/O control stays in the production cell',cellReady,'PLC and I/O exchange control traffic inside the cell.','Move both endpoints to the dedicated production cell.'),
    check('telemetry','Historian receives the approved PLC flow',historianReady,'The historian receives PLC telemetry.','Check the access zone and historian policy.'),
    check('isolation','Enterprise access to the cell is denied',state => cellReady(state) && state.permit === 'scoped','Office initiation denied. Other interzone traffic falls through to deny.','Use a scoped permit and a default deny.'),
  ],
  resources: [{ label:'Cisco manufacturing cell and zone design',url:'https://www.cisco.com/c/en/us/solutions/design-zone/industrial-iot-cisco-validated/manufacturing/sd-access-for-manufacturing-fabric-to-distribution-layer.html' }],
});

const sanA = state => state.fabricA === 'online';
const sanB = state => state.zoneB === 'scoped';
const ranFailover = (state, history) => {
  const zoneChange = history.findLastIndex(entry => entry.controlId === 'zoneB');
  return sanB(state) && history.slice(zoneChange + 1).some(entry =>
    entry.diagnosticId === 'io-probe' && entry.state.fabricA === 'isolated' && sanB(entry.state)
  );
};
const san = lab({
  id: 'san-fabric-failover',
  area: 'Data center',
  title: 'Recover the second storage fabric path',
  level: 'Professional',
  kind: 'Change',
  minutes: 12,
  summary: 'Bring up the missing Fibre Channel path and prove multipathing during an approved failover window.',
  ticket: 'Give the database host a second path to its assigned LUN through MDS-B. Run the host storage I/O probe while Fabric A is temporarily isolated, then restore Fabric A and verify both paths.',
  constraints: ['Zoning permits only the database initiator and its assigned target.', 'Use the approved Fabric A isolation control.', 'Restore both fabrics before closing the change.'],
  nodes: [
    node('db','Database host','Dual HBA'),
    node('a','MDS-A','Fabric A'),
    node('b','MDS-B','Independent Fabric B'),
    node('array','Storage array','Dual fabric targets'),
  ],
  links: [
    link('db','a','HBA-A',upIf(sanA)),
    link('db','b','HBA-B'),
    link('a','array','Active FC path A',upIf(sanA)),
    link('b','array','Zoned FC path B',healthyIf(sanB)),
  ],
  controls: [
    control('fabricA','a','Fabric A test isolation','online',option('online','Online'),option('isolated','Isolated for approved failover test')),
    control('zoneB','b','Active Fabric B zone','missing',option('missing','No database zone'),option('scoped','Database initiator and database target'),option('wide','All initiators and all targets')),
  ],
  diagnostics: [
    diagnostic('paths','db','Read multipath status',state => 'Assigned database LUN visible through ' + ([sanA(state) && 'Fabric A',sanB(state) && 'Fabric B'].filter(Boolean).join(' and ') || 'no approved paths') + '.'),
    diagnostic('io-probe','db','Run host storage I/O probe',state =>
      sanA(state) ? 'Storage probe succeeded with Fabric A available. Isolate Fabric A to prove the second path.'
        : sanB(state) ? 'Storage probe succeeded with Fabric A isolated. I/O is flowing over Fabric B.'
          : 'Storage probe failed. No approved fabric path is available.'),
    diagnostic('fcns','b','Compare FC logins and the active zoneset',state =>
      'Initiator and target are logged into Fabric B. ' + (sanB(state) ? 'Their scoped zone is active.' : 'The active zoneset does not contain the required scoped zone.')),
  ],
  checks: [
    check('host-failover','Database can access its LUN during Fabric A isolation',ranFailover,'Storage I/O succeeded on Fabric B while Fabric A was isolated.','Activate the scoped zone, isolate Fabric A, and run the host storage I/O probe.'),
    check('both-paths','Both independent paths are available at close',state => sanA(state) && sanB(state),'Two approved and independent host-to-array paths are active.','Restore Fabric A and verify that Fabric B has the scoped zone.'),
    check('other-lun','The database host is isolated from unrelated storage',sanB,'The active zone contains only the assigned initiator and target.','Activate the single-initiator, single-target zone.'),
  ],
  resources: [{ label:'Cisco MDS 9000 fabric configuration guide',url:'https://www.cisco.com/c/en/us/td/docs/dcn/mds9000/sw/9x/configuration/fabric/cisco-mds-9000-nx-os-fabric-configuration-guide-9x.pdf' }],
});

const voiceIp = state => state.voice === 'vlan40';
const provisioned = state => voiceIp(state) && state.tftp === 'approved';
const phone = lab({
  id: 'phone-registration',
  area: 'Collaboration and voice',
  title: 'Restore a desk phone after a closet migration',
  level: 'Associate',
  kind: 'Incident',
  minutes: 10,
  summary: 'Trace phone boot from voice VLAN discovery to provisioning and call registration.',
  ticket: 'Register the new desk phone with call control. The connected workstation must remain on data VLAN 10 and the phone must get its approved provisioning address from the voice scope.',
  constraints: ['Keep the workstation on data VLAN 10.', 'Use voice VLAN 40.', 'Publish only the approved TFTP address in voice DHCP Option 150.'],
  nodes: [
    node('pc','Desk workstation','Data VLAN 10'),
    node('phone','Cisco desk phone','Voice endpoint and PC pass-through','phone9800'),
    node('sw','Access switch','PoE and voice VLAN advertisement','c9300'),
    node('dhcp','DHCP server','Voice and workstation scopes'),
    node('cucm','Call control','TFTP provisioning and SIP registration','cucm'),
  ],
  links: [
    link('pc','phone','Untagged data',upIf(state => state.data === 'vlan10')),
    link('phone','sw','PoE and Ethernet'),
    link('sw','dhcp','Voice DHCP scope',healthyIf(voiceIp)),
    link('sw','cucm','Provisioning and SIP',upIf(provisioned)),
  ],
  controls: [
    control('voice','sw','Advertised voice VLAN','none',option('none','Voice VLAN disabled'),option('vlan30','VLAN 30'),option('vlan40','VLAN 40')),
    control('data','sw','Untagged data VLAN','vlan10',option('vlan10','VLAN 10'),option('vlan40','VLAN 40')),
    control('tftp','dhcp','Voice DHCP Option 150','old',option('none','Option absent'),option('old','192.168.40.90 (retired)'),option('approved','192.168.40.12 (approved)')),
  ],
  diagnostics: [
    diagnostic('boot','phone','Read IP phone boot status',state => !voiceIp(state) ? 'PoE up. Voice VLAN 40 unavailable; phone has no valid voice scope lease.' : !provisioned(state) ? 'Phone joined voice VLAN 40 and has a lease. It could not get a configuration from the advertised TFTP server.' : 'Voice IP and provisioning configuration received. SIP registration is up.'),
    diagnostic('scope','dhcp','Read the active voice scope settings',state => 'Voice scope: 192.168.40.0/24\nOption 150: ' + ({none:'not configured',old:'192.168.40.90',approved:'192.168.40.12'})[state.tftp]),
  ],
  checks: [
    check('sip','Phone registers and setup test call succeeds',provisioned,'SIP registration is active and the test call completes.','Check voice VLAN discovery and Option 150.'),
    check('office','Workstation keeps connectivity on VLAN 10',state => state.data === 'vlan10','Workstation retains its data VLAN connection.','Restore the data port to VLAN 10.'),
  ],
  resources: [{ label:'Cisco SIP IP phone registration flow',url:'https://www.cisco.com/c/en/us/support/docs/unified-communications/unified-communications-manager-version-115/220669-understand-sip-ip-phone-registration-pro.pdf' }],
});

const correctRp = state => state.rp === 'loopback';
const videoFlows = state => correctRp(state) && state.lastHop === 'sparse';
const multicast = lab({
  id: 'pim-video-stream',
  area: 'Routing and resilience',
  title: 'Restore a multicast stream across buildings',
  level: 'Professional',
  kind: 'Incident',
  minutes: 12,
  summary: 'Follow an IGMP join from a receiver and recover PIM sparse-mode forwarding to the multicast source.',
  ticket: 'An existing video source sends to multicast group 239.10.10.10. Restore that group to receivers in the second building. The network uses the shared rendezvous point at 10.0.0.10.',
  constraints: ['Preserve PIM sparse mode.', 'Only the subscribed receiver port should get the video stream.', 'Preserve the existing unicast routes.'],
  nodes: [
    node('encoder','Video encoder','Source for 239.10.10.10'),
    node('core','Multicast core','Rendezvous point'),
    node('building','Building router','PIM last-hop router'),
    node('switch','Receiver switch','IGMP snooping'),
    node('decoder','Subscribed decoder','IGMP receiver'),
    node('guest','Unsubscribed endpoint','Same access VLAN'),
  ],
  links: [
    link('encoder','core','Source registration'),
    link('core','building','PIM shared tree',upIf(videoFlows)),
    link('building','switch','Receiver VLAN',upIf(videoFlows)),
    link('switch','decoder','Subscribed stream',upIf(videoFlows)),
    link('switch','guest','Unicast only when scoped',healthyIf(state => state.snoop === 'on')),
  ],
  controls: [
    control('rp','building','RP for 239.10.10.0/24','old',option('old','10.0.0.9 (retired)'),option('loopback','10.0.0.10 (shared RP)')),
    control('lastHop','building','PIM on the routed uplink','off',option('off','Disabled'),option('sparse','Sparse mode')),
    control('snoop','switch','IGMP snooping','off',option('off','Flood multicast in VLAN'),option('on','Forward to learned receiver ports')),
  ],
  diagnostics: [
    diagnostic('igmp','building','Read IGMP and PIM state',state =>
      'IGMP: local member for 239.10.10.10\nPIM uplink: ' + state.lastHop + '\nMapped RP: ' + (correctRp(state) ? '10.0.0.10' : '10.0.0.9')),
    diagnostic('capture','guest','Capture traffic from the unsubscribed port',state =>
      videoFlows(state) && state.snoop === 'off' ? 'Unexpected traffic to 239.10.10.10 appears on this port.' : 'No packets to 239.10.10.10 captured on this port.'),
  ],
  checks: [
    check('decoder','Subscribed receiver decodes the video stream',videoFlows,'The receiver joins the group and decodes video.','Check the mapped RP and PIM on the routed uplink.'),
    check('scope','The unsubscribed port does not carry the stream',state => videoFlows(state) && state.snoop === 'on','IGMP snooping forwards to the subscribed port only.','First restore the stream, then verify that the switch forwards only to learned receivers.'),
  ],
  resources: [{ label:'Cisco IP multicast and PIM quick-start guide',url:'https://www.cisco.com/c/en/us/support/docs/ip/ip-multicast/9356-48.html' }],
});

export const specialtyLabs = [fiber, industrial, san, phone, multicast];
