import { check, control, diagnostic, healthyIf, lab, link, node, option, patchCable, upIf } from './define.js';

const pnpGuide = 'https://www.cisco.com/c/en/us/support/docs/cloud-systems-management/catalyst-center/225887-understand-switch-onboarding-through.html';
const certificateGuide = 'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/articles/hardening_guide/m_cisco_catalyst_center_security_best_practices_guide.html';
const initial = {lead:'bench',profile:'ip',site:'unassigned',template:'unassigned'};
const patched = state => state.lead==='staging';
const discovered = state => patched(state) && state.profile==='fqdn';
const assigned = state => state.site==='branch' && state.template==='approved';
const settings = Object.keys(initial);

function claimStatus(history) {
  const state = {...initial};
  let lastChange = -1;
  let preview = -1;
  let status = 'pending';
  let claimed;
  for (const [index,event] of history.entries()) {
    if (settings.includes(event.controlId)) {
      state[event.controlId] = event.value;
      lastChange = index;
    }
    if (event.diagnosticId==='preview' && discovered(state) && assigned(state)) preview = index;
    if (event.controlId!=='submit' || event.value!=='claim' || claimed) continue;
    if (!discovered(state) || state.site==='unassigned') {
      status = 'blocked';
      continue;
    }
    status = 'provisioned';
    claimed = {index,site:state.site,template:state.template,reviewed:preview>lastChange};
  }
  return {status,claimed};
}

function applied(history) {
  const {claimed} = claimStatus(history);
  return claimed?.site==='branch' && claimed.template==='approved';
}

export const catalystCenterPnpLab = lab({
  id:'catalyst-center-pnp-branch-switch',area:'Network automation and change control',level:'Professional',kind:'Change',minutes:13,
  title:'Claim a factory-new branch switch through Catalyst Center Plug and Play',
  summary:'Patch a new switch to its provisioning network, fix secure discovery, then verify the claimed device and a live user port.',
  ticket:'Prepare factory-new switch BR07-ASW2 on the isolated branch staging network. Its discovery profile currently targets Catalyst Center’s raw IP, while the server certificate identifies its DNS name. Correct discovery without changing server trust, review the authorized serial and deployment preview, then claim the switch and verify the pilot desk can reach its intended service.',
  constraints:[
    'Use only the reserved onboarding jack and its staging DHCP profile. The expected switch serial in this lab is LABBR070002. DNS, NTP, and the approved trust bundle are already available to the staging network.',
    'Keep HTTPS with certificate verification. Choose the DNS name configured in the Catalyst Center enterprise interface certificate, then confirm the switch appears as an unclaimed device.',
    'Select the Branch 07 site and its published onboarding template. Preview the resolved variables for the pilot user port. A completed claim is retained for that switch. Reset the exercise to repeat from a factory-new state.',
  ],
  nodes:[
    node('switch','FACTORY-NEW C9300','BR07-ASW2 · expected serial LABBR070002','c9300'),
    node('staging','STAGING SWITCH','Isolated onboarding uplink and approved DHCP path','c9300'),
    node('dhcp','STAGING DHCP','Option 43 profile for secure PnP discovery'),
    node('controller','CATALYST CENTER','PnP enterprise interface, inventory, and site templates','catalyst-center'),
    node('desk','PILOT DESK','VLAN 20 client application probe on the new switch'),
    node('service','BRANCH SERVICE','Approved application used to validate the supplied configuration'),
  ],
  links:[
    {...link('switch','staging','Reserved staging uplink',upIf(patched)),connected:patched},
    link('staging','dhcp','DHCP and staging options'),
    link('staging','controller','HTTPS to Catalyst Center enterprise address',healthyIf(discovered)),
    link('desk','switch','Pilot user port'),
    link('switch','service','Deployed branch service path',(state,history)=>patched(state) && applied(history) ? 'up' : 'down'),
  ],
  controls:[
    patchCable('lead','switch','New switch onboarding uplink',initial.lead,'copper',
      option('bench','Isolated bench jack'),option('staging','Reserved branch provisioning jack')),
    control('profile','dhcp','Staging Option 43 secure discovery target',initial.profile,
      option('ip','HTTPS to enterprise IP address 192.0.2.44'),option('fqdn','HTTPS to pnp.ops.example.net with the approved trust bundle')),
    control('site','controller','Site assignment',initial.site,option('unassigned','No site selected'),
      option('branch','Sites / Branch 07'),option('warehouse','Sites / Warehouse')),
    control('template','controller','Published Day 0 onboarding template',initial.template,option('unassigned','Skip the onboarding template'),
      option('approved','Branch 07 rev 3 · user port VLAN 20'),option('old','Branch rev 1 · legacy user VLAN 10')),
    control('submit','controller','Claim request','preview',option('preview','Keep request in preparation'),
      option('claim','Submit claim for LABBR070002')),
  ],
  diagnostics:[
    diagnostic('discovery','switch','Read PnP discovery and certificate identity',state=>{
      if (!patched(state)) return 'No DHCP lease on the bench jack. The switch has not reached the provisioning network.';
      if (!discovered(state)) return 'The switch has a staging lease and reaches TCP 443. Certificate identity fails because the server lists pnp.ops.example.net, with no IP address in its SAN.';
      return 'The switch obtains the staging lease, resolves pnp.ops.example.net, and verifies the controller’s certificate identity over HTTPS.';
    }),
    diagnostic('preview','controller','Review the unclaimed serial and resolved Day 0 settings',(state,history)=>{
      if (claimStatus(history).claimed) return 'This serial is already claimed.';
      if (!discovered(state)) return 'No unclaimed device matches LABBR070002. Check PnP discovery first.';
      if (!assigned(state)) return 'Unclaimed serial LABBR070002 is visible. The site or template does not match the Branch 07 ticket.';
      return 'Unclaimed LABBR070002. Preview: Sites / Branch 07, Branch 07 rev 3, access port VLAN 20. Management reachability is preserved.';
    }),
    diagnostic('job','controller','Read claim job and inventory placement',(_state,history)=>{
      const {status,claimed} = claimStatus(history);
      if (status==='blocked') return 'The claim could not start. Confirm the unclaimed serial and its site, then submit a new request.';
      if (!claimed) return 'No claim job has been submitted for this switch.';
      const site = claimed.site==='branch' ? 'Branch 07' : 'Warehouse';
      return 'Provisioned · LABBR070002 · inventory site '+site+'. The application path still needs a client test.';
    }),
    diagnostic('desk','desk','Check the deployed switch port and open the branch application',(state,history)=>{
      if (!patched(state) || !claimStatus(history).claimed) return 'The new switch is unavailable for a production client test.';
      if (!applied(history)) return 'The applied site or configuration does not match the pilot. The desk has no authorized VLAN 20 application path.';
      return 'The desk gets its VLAN 20 address and reaches the branch application. Catalyst Center retains the managed switch in Branch 07 inventory.';
    }),
  ],
  checks:[
    check('discovery','Verify secure PnP discovery on the approved staging path',(state,history)=>discovered(state) &&
      history.slice(history.findLastIndex(event=>event.controlId==='profile' || event.controlId==='lead')+1)
        .some(event=>event.diagnosticId==='discovery' && discovered(event.state)),
    'The switch reached the verified PnP server over the intended staging link.',
    'Patch the approved staging jack, select the registered DNS name, and repeat discovery.'),
    check('review','Review the authorized device and final template before claiming',(_state,history)=>
      applied(history) && claimStatus(history).claimed.reviewed,
    'The matching serial, site, and effective VLAN were reviewed before the claim was submitted.',
    'Preview the unclaimed switch with the correct site and template before submitting. Reset the simulation if it was already claimed.'),
    check('inventory','Verify the successful job and managed inventory placement',(_state,history)=>applied(history) &&
      history.slice(claimStatus(history).claimed.index+1).some(event=>event.diagnosticId==='job'),
    'The job completed and the matching switch appears in the correct site.',
    'Read the job and inventory placement after claiming the switch.'),
    check('service','Verify the pilot client uses the deployed access policy',(state,history)=>patched(state) && applied(history) &&
      history.slice(Math.max(claimStatus(history).claimed.index,history.findLastIndex(event=>event.controlId==='lead'))+1)
        .some(event=>event.diagnosticId==='desk' && patched(event.state)),
    'A client on the new access port reaches the expected application over VLAN 20.',
    'Open a new client connection after the switch is provisioned and its uplink is connected.'),
  ],
  resources:[{label:'Cisco Catalyst Center switch onboarding with Plug and Play',url:pnpGuide},
    {label:'Cisco Catalyst Center PnP certificate identity guidance',url:certificateGuide}],
});
