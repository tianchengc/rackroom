import { check, control, diagnostic, healthyIf, lab, link, node, option, patchCable, upIf } from './define.js';

const registrationGuide = 'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/management-center/device-config/740/management-center-device-config-74/get-started-device-registration.html';
const diagnosticsGuide = 'https://www.cisco.com/c/en/us/support/docs/security/firepower-ngfw/216081-troubleshoot-drain-of-fmc-unprocessed-ev.html';
const initialLead = 'test';
const initialAcl = 'ping-only';
const managementPatched = state => state.lead==='ops';
const scoped = state => state.acl==='peer-only';
const peerUp = state => managementPatched(state) && state.acl!=='ping-only';
const ready = state => peerUp(state) && scoped(state);

function deployment(history) {
  const state = {lead:initialLead,acl:initialAcl};
  let latestChange = -1;
  let peerCheck = -1;
  let active = -1;
  let approved = false;
  let lastAttempt = 'idle';
  for (const [index,event] of history.entries()) {
    if (event.controlId==='lead' || event.controlId==='acl') {
      state[event.controlId] = event.value;
      latestChange = index;
    }
    if (event.diagnosticId==='peer' && ready(state)) peerCheck = index;
    if (event.controlId==='submit' && event.value==='run') {
      lastAttempt = peerUp(state) ? 'succeeded' : 'failed';
      if (lastAttempt==='succeeded') {
        active = index;
        approved = ready(state) && peerCheck>latestChange;
      }
    }
  }
  return {active,approved:approved && active>latestChange,lastAttempt};
}

export const firewallManagerRecovery = lab({
  id:'secure-firewall-management-recovery',area:'Firewall operations',level:'Professional',kind:'Incident',minutes:13,
  title:'Restore policy deployment without touching the firewall data path',
  summary:'Move a dedicated management cable, verify the management tunnel beyond ping, and prove that a fresh deployment reaches the registered firewall.',
  ticket:'After a wiring change, Firewall Management Center shows Branch 06 disconnected. The Secure Firewall still forwards the branch application using revision 41. Restore its dedicated management path and deploy approved revision 42, which enables connection logging on the existing application permit. Keep the branch service up and leave data interfaces alone.',
  constraints:[
    'The Secure Firewall 220 and FMC are already registered. Keep their existing addresses and registration. The FTD initiates its management connection to the FMC on TCP 8305 in this lab.',
    'Reconnect the firewall’s management lead to the secured operations switch. The management ACL on that switch should permit only the configured firewall-to-FMC connection, in addition to the existing ping check.',
    'Verify the control and event channels, submit a fresh job, and check that a new application request is logged under revision 42. A deployment request made while disconnected needs to be submitted again.',
  ],
  nodes:[
    node('client','BRANCH CLIENT','Application traffic on the live data LAN'),
    node('firewall','BRANCH 06 FIREWALL','Secure Firewall 220 with a dedicated management interface','csf220'),
    node('app','BRANCH APPLICATION','Production forwarding probe'),
    node('ops','OPERATIONS SWITCH','Management VLAN and approved peer ACL','c9300'),
    node('fmc','FIREWALL MANAGEMENT CENTER','Registration, deployment jobs, and connection events','fmc1800-k9'),
  ],
  links:[
    link('client','firewall','Existing inside data link'),
    link('firewall','app','Existing routed service path'),
    {...link('firewall','ops','Dedicated management RJ-45',upIf(managementPatched)),connected:managementPatched},
    link('ops','fmc','Routed TCP 8305 management path',healthyIf(peerUp)),
  ],
  controls:[
    patchCable('lead','firewall','Firewall dedicated management lead',initialLead,'copper',
      option('test','Test switch jack'),option('ops','Operations switch jack')),
    control('acl','ops','Management ACL',initialAcl,option('ping-only','Keep existing ICMP test only'),
      option('peer-only','Allow registered firewall to FMC TCP 8305'),option('wide','Allow any source to FMC TCP 8305')),
    control('submit','fmc','Deploy approved revision 42','idle',option('idle','Ready for a new Branch 06 deployment job'),
      option('run','Submit Branch 06 deployment job')),
  ],
  diagnostics:[
    diagnostic('local','firewall','Check local management link and FMC ping',state=>{
      if (state.lead===null) return 'The dedicated management port is physically down. The existing application path remains active.';
      return managementPatched(state) ? 'Management link is up on the operations VLAN. Ping from the firewall management interface to FMC succeeds.'
        : 'The dedicated management link is up on the test switch. The FMC address does not reply from this path.';
    }),
    diagnostic('peer','firewall','Read the management control and event channel status',state=>{
      if (!managementPatched(state)) return 'The firewall is still registered. The FMC peer is unavailable over the current management connection.';
      if (!peerUp(state)) return 'Management ping responds. TCP 8305 cannot reach the configured peer, so the control and event channels are down.';
      return scoped(state) ? 'Registered FMC peer connected. Control and event channels are up through the approved firewall-to-FMC rule.'
        : 'Both channels are up, but the management ACL also admits unrelated sources to the listener.';
    }),
    diagnostic('job','fmc','Read deployment job and applied revision',(_state,history)=>{
      const {active,lastAttempt} = deployment(history);
      const policy = active>=0 ? 42 : 41;
      if (lastAttempt==='idle') return 'Revision 42 is pending for Branch 06. The firewall is still using revision 41.';
      if (lastAttempt==='failed') return `The latest deployment could not reach the firewall. Revision ${policy} remains applied. Submit a fresh job once management is healthy.`;
      return 'Successful Branch 06 deployment. The firewall reports applied revision 42.';
    }),
    diagnostic('application','client','Open a fresh application session and check event delivery',(state,history)=>{
      if (deployment(history).active<0) return 'The application responds through the existing permit. Revision 41 does not log this connection.';
      return peerUp(state) ? 'The application responds. FMC receives a fresh Branch 06 connection event for the revision 42 permit.'
        : 'The application responds under revision 42. FMC has no fresh event while the management channel is down.';
    }),
  ],
  checks:[
    check('physical','Restore the dedicated operations link',managementPatched,
      'The management lead terminates on the secured operations switch.',
      'Move the dedicated management lead from the test jack to the operations jack.'),
    check('channel','Prove both management channels over the scoped ACL',(state,history)=>{
      const changed = history.findLastIndex(event=>event.controlId==='lead' || event.controlId==='acl');
      return ready(state) && history.slice(changed+1).some(event=>event.diagnosticId==='peer' && ready(event.state));
    },'The registered peer has active control and event channels over the approved ACL.',
    'Select the registered peer ACL and read the management channel status again.'),
    check('revision','Verify a successful job after the channel check',(state,history)=>{
      const {active,approved,lastAttempt} = deployment(history);
      return ready(state) && approved && lastAttempt==='succeeded' && history.slice(active+1).some(event=>event.diagnosticId==='job');
    },'FMC verified successful delivery of revision 42 after the final management change.',
    'Read the firewall peer status first, submit a fresh job to Branch 06, and inspect the deployment result.'),
    check('service','Verify live forwarding and a new connection event',(state,history)=>{
      const {active,approved} = deployment(history);
      return ready(state) && approved && history.slice(active+1).some(event=>event.diagnosticId==='application' && ready(event.state));
    },'The application still works and FMC receives the event from the updated rule.',
    'Run the application probe after the approved revision is delivered and the peer is healthy.'),
  ],
  resources:[{label:'Cisco device registration and TCP 8305 management path',url:registrationGuide},
    {label:'Cisco troubleshooting FMC event and sensor communication',url:diagnosticsGuide}],
});
