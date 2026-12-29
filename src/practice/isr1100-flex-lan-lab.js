import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const port = 'GigabitEthernet0/1/6';
const vlan = '34';
const placed = state=>state.checkoutLead==='flex';
const assigned = state=>state.portRole==='switched' && state.accessVlan===vlan;
const online = state=>placed(state) && assigned(state);
const switchportGuide = 'https://www.cisco.com/c/en/us/td/docs/routers/access/isr1100/software/configuration/guide/isr1100-sw-config/configuring_ethernet_switchports.html';

const reads = {
  ['show interfaces '+port.toLowerCase()+' switchport']:'port-role',
  'show ip interface brief':'interfaces',
  'show ip route 203.0.113.34':'route',
};

function execute(line,mode,api) {
  const command = line.replace(/\b(?:gi|gigabitethernet)\s*0\/1\/6\b/g,port.toLowerCase());
  if (['user','privileged'].includes(mode) && Object.hasOwn(reads,command)) return api.inspect(reads[command]);
  if (mode==='interface') {
    if (command==='switchport' || command==='no switchport') {
      api.apply('portRole',command==='switchport' ? 'switched' : 'routed');
      return '';
    }
    const vlanChange = /^switchport access vlan (1|34)$/.exec(command);
    if (vlanChange) {
      if (api.state().portRole==='routed') return '% Convert the flex interface to a Layer 2 port first.';
      api.apply('accessVlan',vlanChange[1]);
      return '';
    }
  }
  return '% Command unavailable in this mode. Type ? for help.';
}

function observed(history,ids,condition=()=>true) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id && condition(event.state)));
}

export const isr1100FlexLanLab = lab({
  id:'isr1100-flex-lan-handoff',area:'Installed integrated branch routing',level:'Professional',kind:'Change',minutes:13,
  title:'Return an ISR 1100 flex port to the checkout LAN',
  summary:'Move the workstation to an approved flex port and restore its switched path through the branch gateway.',
  ticket:'A seasonal checkout PC needs an access port in the existing checkout LAN. A previous WAN pilot left the assigned ISR 1100 flex port in routed mode. Move the checkout lead and reclaim the approved port while the branch uplink and office PC stay in service.',
  constraints:[
    'The C1111-8P runs IOS XE 17.12. GigabitEthernet0/1/6 is a flex port and currently has no Layer 3 address. The checkout PC has its own power. Its lead is on the passive PARK jack after staging.',
    'The target port uses its existing static access mode when returned to Layer 2. Only change its role and access VLAN. VLAN 34, its gateway Vlan34, DHCP service, and the route to the payment simulator are provisioned. Leave the native WAN and reference LAN alone.',
    'Patch the checkout lead and capture the port role, VLAN interface, and failed renewal before configuring. Finish with a new DHCP lease, an application transaction, and the independent office test.',
  ],
  nodes:[
    node('checkout','CHECKOUT PC','Self-powered workstation · move its copper uplink'),
    node('panel','COUNTER PATCH PANEL','Passive PARK jack and live router-facing patch'),
    node('router','BRANCH ISR','C1111-8P · built-in LAN switch, Vlan34, and native WAN','c1111-8p'),
    node('office','OFFICE PC','Independent LAN port and application session'),
    node('provider','WAN HANDOFF','Existing routed GigabitEthernet0/0/0 link'),
    node('app','PAYMENT SIMULATOR','Approved remote HTTPS transaction · 203.0.113.34'),
  ],
  links:[
    {...link('checkout','panel','PARK · isolated copper jack',()=> 'down'),connected:state=>state.checkoutLead==='park'},
    {...link('checkout','panel','Checkout lead → Gi0/1/6'),connected:placed},
    link('panel','router','Gi0/1/6 joins VLAN 34 and its branch gateway',upIf(online)),
    link('office','router','Independent switchport and office VLAN'),
    link('router','provider','Gi0/0/0 · unchanged routed WAN handoff'),
    link('provider','app','Current payment simulator route and reply path'),
  ],
  consoles:{router:{label:'IOS XE',hint:'show ip interface brief',
    help:Object.keys(reads).join('\n'),configHelp:'interface '+port,interfaceHelp:'switchport\nswitchport access vlan {1|34}',
    configurationInterface:[port.toLowerCase(),'gi0/1/6'],execute}},
  controls:[
    patchCable('checkoutLead','panel','Checkout workstation copper lead','park','copper',
      option('park','PARK · isolated jack'),option('flex','CHECKOUT · router Gi0/1/6')),
    {...control('portRole','router',port+' role','routed',
      option('routed','Routed'),option('switched','Switched')),consoleOnly:true},
    {...control('accessVlan','router',port+' access VLAN','1',
      option('1','Default VLAN 1'),option(vlan,'Checkout VLAN 34')),consoleOnly:true},
  ],
  diagnostics:[
    diagnostic('port-role','router','Read the flex port’s operational role and access VLAN',state=>
      'Name: Gi0/1/6\nSwitchport: '+(state.portRole==='routed' ? 'Disabled' :
        'Enabled\nAdministrative Mode: static access\nAccess Mode VLAN: '+state.accessVlan)),
    diagnostic('interfaces','router','Compare the flex port, gateway, and native routed WAN',state=>
      'Interface                 IP-Address       Status   Protocol\n'+
      'GigabitEthernet0/0/0      192.0.2.2        up       up\n'+
      'GigabitEthernet0/1/6      unassigned       '+(placed(state) ? 'up       up' : 'down     down')+'\n'+
      'Vlan34                    198.51.100.1     up       up'),
    diagnostic('route','router','Read the payment simulator route via the existing WAN',()=>
      'The active route to 203.0.113.34 uses next hop 192.0.2.1 on native WAN GigabitEthernet0/0/0.'),
    diagnostic('checkout-lease','checkout','Release and renew the checkout DHCP lease',state=>{
      if (!placed(state)) return 'No Ethernet link to the router. The PC received no DHCP lease.';
      return assigned(state)
        ? 'The PC received 198.51.100.20/24 with gateway 198.51.100.1 from the checkout VLAN 34 DHCP scope.'
        : 'Ethernet link is up. No offer arrives from the checkout VLAN 34 DHCP scope.';
    }),
    diagnostic('checkout-app','checkout','Start a new payment simulator transaction',state=>
      online(state) ? 'A fresh transaction from the checkout PC reaches 203.0.113.34 over Vlan34 and the native WAN. HTTPS response: 200.'
        : 'The checkout workstation cannot reach the gateway on VLAN 34. The new transaction does not complete.'),
    diagnostic('office-test','office','Start a fresh transaction from the independent branch LAN',()=>
      'The office client keeps its original lease and receives a successful application response over the existing WAN path.'),
  ],
  checks:[
    check('baseline','Distinguish physical link, switchport role, and IP reachability',(_state,history)=>
      observed(history,['port-role','interfaces','checkout-lease'],state=>placed(state) && state.portRole==='routed'),
      'The assigned port had link and was still in routed mode. Vlan34 and the native WAN were up, but the checkout PC could not join VLAN 34.',
      'Patch to the designated flex port and capture the port role, interface summary, and failed checkout lease while it is still routed.'),
    check('lan','Verify the approved Layer 2 path and fresh checkout lease',(state,history)=>{
      const recent=history.slice(history.findLastIndex(event=>event.controlId)+1);
      return online(state) && observed(recent,['port-role','checkout-lease']);
    },'The flex port is switched in VLAN 34 and the checkout PC received an address through the existing gateway.',
    'Convert only Gi0/1/6 to Layer 2, assign VLAN 34, then reread the port and renew the checkout lease.'),
    check('service','Verify checkout traffic and the independent branch path',(state,history)=>{
      const recent=history.slice(history.findLastIndex(event=>event.controlId)+1);
      return online(state) && observed(recent,['route','checkout-app','office-test']);
    },'The checkout and office transactions succeeded, and the simulator still uses the original WAN next hop.',
    'Read the current WAN route and run fresh transactions from both workstations after the final change.'),
  ],
  resources:[
    {label:'Cisco ISR 1000 Ethernet switch ports and flex port configuration',url:switchportGuide},
    {label:'Cisco ISR 1100 chassis ports and installed hardware',url:'https://www.cisco.com/c/en/us/td/docs/routers/access/1100/hardware/installation/guide/b-cisco-1100-series-hig/isr1k-hig-overview.html'},
  ],
});
