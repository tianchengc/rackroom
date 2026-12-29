import { check, control, diagnostic, healthyIf, lab, link, node, option as o, patchCable, upIf } from './define.js';

const cinReachable = state => state.cinLead==='cin';
const gcpEstablished = state => cinReachable(state) && state.coreDiscovery==='approved';
const ptpLocked = state => gcpEstablished(state) && state.timingProfile==='domain44';
const pilotOnline = state => ptpLocked(state) && state.rfMapping==='pilot';
const liveOnline = state => state.rfMapping!=='shared';
const timeSettings = ['cinLead','coreDiscovery','timingProfile'];
const approvedCore = '198.51.100.20';
const grandmaster = '198.51.100.44';

function observedAfterChange(id,state,history,predicate,settings) {
  const lastChange = history.findLastIndex(event=>settings.includes(event.controlId));
  return predicate(state) && history.slice(lastChange+1).some(event=>
    event.diagnosticId===id && predicate(event.state));
}

function verifiedExistingService(state,history) {
  if (!pilotOnline(state)) return false;
  const applied = history.findLastIndex(event=>event.controlId==='rfMapping' && event.value==='pilot');
  if (applied===-1) return false;
  const baseline = history.slice(0,applied).findLastIndex(event=>event.diagnosticId==='live-probe' &&
    liveOnline(event.state) && event.state.rfMapping!=='pilot');
  const lastChange = history.findLastIndex(event=>event.controlId);
  return baseline!==-1 &&
    !history.slice(baseline+1).some(event=>event.controlId==='rfMapping' && event.value==='shared') &&
    history.slice(lastChange+1).some(event=>event.diagnosticId==='live-probe' && liveOnline(event.state));
}

function pilotModemProbe(state) {
  if (!cinReachable(state)) return 'The test modem cannot acquire a DOCSIS downstream. The RPD is outside the service CIN.';
  if (!gcpEstablished(state)) return 'A core IP address can be pinged, but the authorized cBR-8 has no GCP association with the RPD. RF service configuration is unavailable.';
  if (!ptpLocked(state)) return 'The RPD has a GCP session but no phase lock. DOCSIS service on the pilot coax is unavailable.';
  if (state.rfMapping==='downstream') return 'The test modem locks downstream RF but stalls at upstream ranging. No upstream controller is assigned to its RF path.';
  if (state.rfMapping==='shared') return 'The selected mapping would reuse live SG 110 resources. The pilot commissioning record requires dedicated SG 120.';
  if (state.rfMapping!=='pilot') return 'The RPD is synchronized, but pilot downstream and upstream controllers still need assignment.';
  return 'The test modem locks downstream 0, ranges through upstream 0, and registers on SG 120. It receives a subscriber address and completes upstream and downstream test transfers over the pilot coax.';
}

export const remotePhyLab = lab({
  id:'remote-phy-cin-turnup',
  area:'Broadband access',
  title:'Commission a Remote PHY service group without interrupting subscribers',
  summary:'Connect the RPD to the CIN, verify cBR control and phase timing, then prove downstream and upstream DOCSIS service on isolated pilot coax.',
  ticket:'Bring the new Remote PHY shelf into service for a pilot coax segment. It has an optical link on the bench VLAN but no approved service path. Move it onto the Converged Interconnect Network (CIN), associate it with the cBR-8, verify phase lock, and commission its dedicated RF service group. Capture live SG 110 service before and after the pilot work.',
  level:'Professional',kind:'Change',minutes:13,
  constraints:[
    'Only the pilot RPD and its DHCP scope are in change scope. The cBR-8 is its principal CCAP core.',
    'The cBR-8 is already phase-aligned to the external grandmaster. Provision the pilot RPD to receive the same unicast G.8275.2 source on domain 44 over its connected Ethernet port.',
    'Pilot coax is already connected to downstream 0 and upstream 0 for dedicated SG 120. Keep the existing SG 110 controller resources and subscriber paths in place.',
  ],
  nodes:[
    node('headend','HEADEND-cBR','Cisco cBR-8 principal CCAP core','cbr8'),
    node('cin','CIN-ACCESS','Service access switch and pilot DHCP scope'),
    node('bench','BENCH VLAN','Isolated optical test handoff'),
    node('gm','PTP-GM','External grandmaster on domain 44'),
    node('rpd','PILOT-RPD','Cisco Compact Shelf Remote PHY Device','remote-phy'),
    node('modem','PILOT-MODEM','Test DOCSIS subscriber on isolated coax'),
    node('live','SG 110','Existing RPD and in-service subscriber modems','remote-phy'),
  ],
  links:[
    link('headend','cin','CCAP core CIN interface'),
    link('gm','cin','PTP unicast · external grandmaster'),
    {...link('bench','rpd','Optical bench circuit',()=> 'degraded'),connected:state=>state.cinLead==='bench'},
    {...link('cin','rpd','10GbE · CIN data, GCP, and PTP',healthyIf(gcpEstablished)),connected:cinReachable},
    link('rpd','modem','Isolated pilot coax · downstream and upstream RF',upIf(pilotOnline)),
    link('cin','live','Existing CIN and live RF service',upIf(liveOnline)),
  ],
  controls:[
    patchCable('cinLead','rpd','Pilot RPD Ethernet 1 optical jumper','bench','fiber',
      o('bench','Bench optical test port'),o('cin','CIN switch · approved RPD access port')),
    control('coreDiscovery','cin','Pilot RPD DHCP option for CCAP cores','staging',
      o('staging','Retired bench CCAP endpoint'),o('approved','Production cBR-8 principal · '+approvedCore)),
    control('timingProfile','headend','Pilot RPD R-DTI profile','wrong-domain',
      o('wrong-domain','G.8275.2 · domain 45 · Ethernet 1'),
      o('domain44','G.8275.2 · domain 44 · Ethernet 1'),
      o('wrong-port','G.8275.2 · domain 44 · Ethernet 2')),
    control('rfMapping','headend','Applied pilot RF service group mapping','unassigned',
      o('unassigned','Unassigned · no pilot RF mapping'),
      o('downstream','SG 120 · downstream 0 only'),
      o('pilot','SG 120 · dedicated downstream 0 and upstream 0'),
      o('shared','Reassign the existing SG 110 controller resources')),
  ],
  diagnostics:[
    diagnostic('cin-status','rpd','Verify the RPD lease and reachability to the cBR-8',state=>{
      if (state.cinLead==='bench') return 'Ethernet 1 has carrier and a bench lease. The bench network has no route to the production core.';
      if (!cinReachable(state)) return 'Ethernet 1 is unplugged. The RPD has no service CIN lease.';
      const learned = state.coreDiscovery==='approved' ? approvedCore : '198.51.100.29 (retired bench endpoint)';
      return `The RPD has a service CIN lease and reaches ${approvedCore} by IP. The DHCP vendor option supplies ${learned} for association.`;
    }),
    diagnostic('gcp-session','headend','Verify the pilot principal core and GCP session',state=>{
      if (!gcpEstablished(state)) return 'The production cBR-8 has no GCP association for PILOT-RPD. Verify the CIN and the pilot DHCP core option.';
      return 'The cBR-8 is the active principal core. The pilot GCP session is established and can provision timing and RF parameters.';
    }),
    diagnostic('ptp-status','rpd','Read the RPD’s actual PTP phase and sync state',state=>{
      if (!gcpEstablished(state)) return 'Pilot R-DTI configuration is unavailable until the authorized core provisions this RPD.';
      if (state.timingProfile==='wrong-domain') return 'The grandmaster is reachable by IP, but it advertises domain 44. The pilot listens on domain 45 and has no phase lock.';
      if (state.timingProfile==='wrong-port') return 'The profile points to Ethernet 2. The CIN jumper is on Ethernet 1, so the RPD has no synchronized PTP session.';
      return `Grandmaster ${grandmaster}, G.8275.2 domain 44, Ethernet 1. RPD reports PHASE_LOCK and SUB_SYNC. The sync and delay counters advance.`;
    }),
    diagnostic('pilot-modem','modem','Check test modem registration and two-way data',pilotModemProbe),
    diagnostic('live-probe','live','Measure established modem count and live data',state=>
      liveOnline(state) ? 'SG 110 has 24 registered subscriber modems. The live downstream and upstream probes pass.' :
        'Reassigning SG 110’s controller resources disrupted the existing service. Restore the original mapping before making another pilot attempt.'),
  ],
  checks:[
    check('cin','Verify service CIN IP reachability',cinReachable,
      'The pilot RPD is connected to the service CIN and can reach the production cBR-8.',
      'Patch Ethernet 1 into the approved CIN access port and confirm the RPD receives its service lease.'),
    check('control','Verify the authorized cBR-8 GCP association',gcpEstablished,
      'The pilot RPD uses the intended cBR-8 as its principal CCAP core.',
      'Update the pilot DHCP core option and verify the GCP session.'),
    check('timing','Record actual RPD PTP phase lock',(state,history)=>
      observedAfterChange('ptp-status',state,history,ptpLocked,timeSettings),
      'The RPD reports PHASE_LOCK and SUB_SYNC against the expected grandmaster.',
      'Match the domain and connected Ethernet port, then read the RPD’s PTP state.'),
    check('pilot','Verify pilot RF, modem registration, and bidirectional traffic',(state,history)=>
      observedAfterChange('pilot-modem',state,history,pilotOnline,[...timeSettings,'rfMapping']),
      'The pilot modem registers on the dedicated downstream and upstream controllers and passes both transfers.',
      'Assign both dedicated SG 120 RF paths after timing is synchronized, then test the pilot modem.'),
    check('live','Verify the existing subscribers stayed in service through the pilot',verifiedExistingService,
      'SG 110 retained 24 registered modems and working upstream and downstream data before and after the pilot.',
      'Record a healthy live baseline before applying the dedicated mapping, and repeat the live probe after the pilot changes. After an unsafe reassignment, unassign the pilot mapping and capture a new baseline.'),
  ],
  resources:[
    {label:'Cisco Remote PHY Compact Shelf Ethernet and RF interfaces',url:'https://www.cisco.com/c/en/us/td/docs/cable/remote-phy-devices/installation/guide/b_cbr_rphy_shelf_hardware_install_guide/overview.html'},
    {label:'Cisco RPD DHCP and CCAP core discovery',url:'https://www.cisco.com/c/en/us/td/docs/cable/remote-phy-devices/configuration/guide/b_rphy_system_startup_config_10_x/bring_up_rpd.html'},
    {label:'Cisco RPD GCP inspection commands',url:'https://www.cisco.com/c/en/us/td/docs/cable/remote-phy-devices/command/b_rpd_cmd_ref/b_rpd_cmd_ref_chapter_010.html'},
    {label:'Cisco PTP recommendations and phase-lock verification for Remote PHY',url:'https://www.cisco.com/c/en/us/support/docs/video/remote-phy-devices/212355-ptp-primer-for-the-cable-dummies.html'},
  ],
});
