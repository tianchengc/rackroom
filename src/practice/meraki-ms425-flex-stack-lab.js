import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const instructions = 'https://documentation.meraki.com/Switching/MS_-_Switches/Design_and_Configure/Architecture_and_Best_Practices/Switch_Stacks';
const install = 'https://documentation.meraki.com/Switching/MS_-_Switches/Install_and_Get_Started/Installation_Guides/MS425_Series_Installation_Guide';
const design = 'https://documentation.meraki.com/Switching/MS_-_Switches/Design_and_Configure/Architecture_and_Best_Practices/Meraki_Campus_LAN%3B_Planning%2C_Design_Guidelines_and_Best_Practices';
const hardware = 'ms425-32';
const cable = 'MA-CBL-40G-1M';
const stackPortsReady = state => state.portsA==='stack' && state.portsB==='stack';
const fullRing = state => stackPortsReady(state) && state.ringA==='b-lower' && state.ringB==='b-upper';
const forwarding = state => state.provisioned && stackPortsReady(state) && Boolean(state.ringA || state.ringB);
const observed = (history,...ids) => ids.every(id=>history.some(event=>event.diagnosticId===id));
const fresh = history => history.slice(history.findLastIndex(event=>event.controlId)+1);

function portRole(id,name) {
  return {...control(id,'dashboard',`${name} · both front QSFP+ ports`,'ethernet',
    option('ethernet','Ethernet'),option('stack','Enable flexible stacking')),
  blockReason:(state,value)=>{
    if (state.ringA || state.ringB) return 'Disconnect the pilot stack cables before editing the port roles.';
    if (id==='portsB' && value==='stack' && !state.tempUplink) return 'Bring B online through its temporary SFP+ uplink to download this role.';
    return '';
  }};
}

function ringLead(id,label,target,targetLabel) {
  return {...patchCable(id,'member-b',label,null,'stack',option(target,targetLabel)),
    blockReason:(state,value)=>value && !stackPortsReady(state) ? 'Both switches must download their front QSFP+ stack-port configuration first.' : ''};
}

export const merakiMs425FlexStackLab = lab({
  id:'meraki-ms425-flexible-stack',area:'Installed Meraki switching',level:'Professional',kind:'Change',minutes:14,
  title:'Provision a Meraki MS425 flexible distribution stack',
  summary:'Convert four spare front QSFP+ ports to stack roles, patch a 40G ring, and verify that both pilot closets forward through the stack’s single upstream handoff.',
  ticket:'Two standalone MS425s are staged beside the production distribution switch. Build a pilot flexible stack without modifying the production network. The pilot collector is on member B and the final upstream handoff is on member A.',
  constraints:[
    'Both pilot switches have synchronized supported firmware. A has a permanent 10 GbE SFP+ trunk. B has a temporary 10 GbE SFP+ provisioning uplink, which must be removed before the final stack is provisioned.',
    'Both spare front QSFP+ cages on each switch are assigned to the pilot. Use two Meraki 40 Gb/s direct-attach stack cables. The adjacent SFP+ trunks keep their Ethernet roles.',
    'The staging VLAN on B’s temporary uplink provides Dashboard connectivity. The collector’s VLAN reaches the service through A after the stack is provisioned. Production runs through a separate distribution path.',
  ],
  nodes:[
    node('dashboard','MERAKI DASHBOARD','Switch port roles, downloaded configuration, and stack provisioning','dashboard'),
    node('member-a','PILOT MS425 A','Permanent 10 GbE upstream · two spare front QSFP+ cages',hardware),
    node('member-b','PILOT MS425 B','Temporary SFP+ uplink · matching front QSFP+ cages',hardware),
    node('collector','FIELD COLLECTOR','Pilot service VLAN 175 · endpoint on B'),
    node('upstream','PILOT UPSTREAM','Permanent A trunk to the inspection service'),
    node('reference','PRODUCTION REFERENCE','Existing service through an independent distribution switch','ms410-32'),
  ],
  links:[
    link('dashboard','member-a','Permanent A management path'),
    link('dashboard','member-b','B management over staging or the provisioned stack',upIf(state=>state.tempUplink || forwarding(state))),
    {...link('member-a','member-b','A upper to B lower · QSFP+ stack leg',upIf(state=>stackPortsReady(state) && state.ringA)),connected:state=>Boolean(state.ringA)},
    {...link('member-a','member-b','A lower to B upper · QSFP+ stack leg',upIf(state=>stackPortsReady(state) && state.ringB)),connected:state=>Boolean(state.ringB)},
    link('member-a','upstream','Permanent 10 GbE Ethernet trunk · VLAN 175'),
    link('collector','member-b','Pilot collector access link'),
  ],
  controls:[
    portRole('portsA','MS425 A'),portRole('portsB','MS425 B'),
    ringLead('ringA','40G stack cable · preconnected to A upper QSFP+','b-lower','B lower QSFP+'),
    ringLead('ringB','40G stack cable · preconnected to A lower QSFP+','b-upper','B upper QSFP+'),
    {...control('tempUplink','member-b','B temporary provisioning uplink',true,
      option(true,'Temporary SFP+ uplink connected'),option(false,'Remove temporary B uplink')),
    blockReason:(state,value)=>{
      if (value && state.provisioned) return 'The active pilot stack uses A’s permanent upstream. Deprovision the stack before restoring standalone B access.';
      if (!value && !fullRing(state)) return 'Keep B reachable while staging the port roles and connecting both stack legs.';
      return '';
    }},
    {...control('provisioned','dashboard','Pilot switch stack',false,option(false,'Standalone devices'),option(true,'Provision detected stack')),
    blockReason:(state,value)=>value && (!fullRing(state) || state.tempUplink)
      ? 'Verify both configured stack legs and remove B’s temporary uplink before provisioning.' : ''},
  ],
  diagnostics:[
    diagnostic('inventory','dashboard','Read pilot device enrollment, firmware, and port roles',state=>
      `A and B are claimed MS425-32s on the same approved firmware. A’s QSFP+ pair: ${state.portsA}. B’s QSFP+ pair: ${state.portsB}. A’s permanent SFP+ trunk stays in Ethernet mode. B’s temporary uplink is ${state.tempUplink ? 'connected' : 'removed'}.`),
    diagnostic('cages','member-b','Trace the two front QSFP+ stack cages and both SFP+ uplinks',()=>
      `The approved patch map crosses A upper to B lower and A lower to B upper with ${cable} assemblies. The 10G SFP+ provisioning link uses a separate cage.`),
    diagnostic('stack','dashboard','Check both stack members and their active adjacencies',state=>{
      if (!state.provisioned) return fullRing(state) ? 'Dashboard detects two cabled members. The pilot stack has not been provisioned.' : 'The switches are standalone. Check both port roles and qualified stack cables.';
      const active = Number(Boolean(state.ringA))+Number(Boolean(state.ringB));
      return `${forwarding(state) ? 'Both members online' : 'B stack path unavailable'} · ${active} of 2 active 40 Gb/s stack legs. A is the only external upstream.`;
    }),
    diagnostic('collector','collector','Start a new transaction through member B',state=>forwarding(state)
      ? 'Collector sends a fresh request on VLAN 175. It crosses the stack to A’s permanent trunk and receives the service reply.'
      : 'Collector has local Ethernet carrier. It cannot reach the inspection service from B on VLAN 175.'),
    diagnostic('reference','reference','Run the independent production control transaction',()=>
      'The production client receives a fresh reply through its original distribution switch.'),
  ],
  checks:[
    check('stage','Record the matching switch inventory and baseline service',(_state,history)=>
      observed(history.filter(event=>event.state?.portsA==='ethernet' && event.state.portsB==='ethernet' && event.state.tempUplink),
        'inventory','cages','collector','reference'),
    'The pilot is a matched pair with distinct front QSFP+ ports and an independent production control.',
    'While both switches are standalone with Ethernet port roles, read the inventory, port map, and both service probes.'),
    check('stack','Verify two live stack legs and a single upstream',(state,history)=>
      state.provisioned && fullRing(state) && !state.tempUplink && observed(fresh(history),'inventory','stack'),
    'Both 40G stack legs are active. Only A’s permanent upstream carries externally forwarded traffic.',
    'Stage the two pairs in Dashboard, patch both 40G cables, remove B’s staging uplink, and provision the pair. Refresh inventory and stack status.'),
    check('traffic','Verify fresh pilot and production traffic',(state,history)=>
      state.provisioned && fullRing(state) && !state.tempUplink && observed(fresh(history),'collector','reference'),
    'Fresh traffic from B crosses A’s upstream, and the independent production client still reaches its service.',
    'After provisioning the full stack, run new transactions from the collector and the independent production client.'),
  ],
  resources:[{label:'Cisco Meraki flexible switch stack workflow',url:instructions},
    {label:'Cisco Meraki MS425 port layout and installation',url:install},
    {label:'Cisco Meraki campus stack staging and uplink planning',url:design}],
});
