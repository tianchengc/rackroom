import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const hostPort = 'Ethernet1/21';
const dataVlan = 40;
const storageVlan = 3102;
const storageVsan = 102;
const hostWwpn = '21:00:00:25:b5:00:21:02';
const allowedLists = {
  lan:[dataVlan],
  fcoe:[storageVlan],
  converged:[dataVlan,storageVlan],
  none:[],
};
const hasLan = state=>allowedLists[state.trunk].includes(dataVlan);
const hasFcoe = state=>allowedLists[state.trunk].includes(storageVlan);
const healthy = state=>hasLan(state) && hasFcoe(state);
const mapReference = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus5600/sw/fcoe/7x/b_5600_FCoE_Config_7x/configuring_fcoe_vlans_and_virtual_interfaces.html';

const readings = {
  'show interface ethernet1/21 switchport':'trunk',
  'show vlan fcoe':'mapping',
  'show interface vfc 21':'vfc',
  'show flogi database':'flogi',
};

function openFcoeConsole(hostname,api) {
  let mode = 'exec';
  const prompt = ()=> hostname + {exec:'#',config:'(config)#',interface:'(config-if)#'}[mode];

  function interpret(line) {
    const command = line.replace(/\b(ethernet|eth|e)\s*1\/21\b/g,'ethernet1/21');
    const inConfig = mode !== 'exec';
    if (command==='?' || command==='help') {
      const choices = Object.keys(readings);
      if (!inConfig) return ['configure terminal',...choices].join('\n');
      const local = mode==='config' ? ['interface '+hostPort] : ['switchport trunk allowed vlan [add | remove] <vlan-list>'];
      return [...local,...choices,'exit','end'].join('\n');
    }
    const read = command.startsWith('do ') ? command.slice(3) : command;
    if (Object.hasOwn(readings,read)) return api.inspect(readings[read]);
    if (!inConfig && ['configure terminal','conf t','config t'].includes(command)) {
      mode = 'config';
      return '';
    }
    if (inConfig && command==='end') {
      mode = 'exec';
      return '';
    }
    if (inConfig && command==='exit') {
      mode = mode==='interface' ? 'config' : 'exec';
      return '';
    }
    if (inConfig && /^(?:int|interface) ethernet1\/21$/.test(command)) {
      mode = 'interface';
      return '';
    }
    const selection = mode==='interface' && /^switchport trunk allowed vlan (?:(add|remove) )?(none|\d+(?:,\s*\d+)*)$/.exec(command);
    if (selection) {
      const [,operation,value] = selection;
      const entries = value==='none' ? [] : value.split(',').map(Number);
      if (entries.some(vlan=>vlan!==dataVlan && vlan!==storageVlan) || (operation && value==='none')) {
        return '% The approved trunk change only permits VLAN 40 and VLAN 3102.';
      }
      const existing = allowedLists[api.state().trunk];
      const next = new Set(operation==='remove' ? existing.filter(vlan=>!entries.includes(vlan))
        : operation==='add' ? [...existing,...entries] : entries);
      const key = Object.keys(allowedLists).find(name=>allowedLists[name].length===next.size &&
        allowedLists[name].every(vlan=>next.has(vlan)));
      api.apply('trunk',key);
      return '';
    }
    return '% Command outside this ticket’s change scope or configuration mode. Type ? for help.';
  }

  return {prompt,interpret};
}

function recent(history,...ids) {
  const observations = history.slice(history.findLastIndex(event=>event.controlId==='trunk')+1);
  return ids.every(id=>observations.some(event=>event.diagnosticId===id));
}

export const nexusFcoeTrunkLab = lab({
  id:'nexus-fcoe-trunk-recovery',area:'Installed Nexus operations',level:'Professional',kind:'Incident',minutes:12,
  title:'Restore one storage path on a converged server link',
  summary:'Trace a missing Fibre Channel over Ethernet login alongside working LAN traffic on the same cable.',
  ticket:'The backup server lost its Fabric B storage path after the server-facing trunk was tidied. Its data network and Fabric A remain available. Determine how Fabric B reaches the storage array and restore that path without disrupting the other traffic.',
  constraints:[
    'The converged network adapter carries regular Ethernet and Fibre Channel over Ethernet (FCoE). Its storage subinterface reaches a virtual Fibre Channel interface (vFC) on the Nexus.',
    'Only the allowed VLAN list on '+hostPort+' is approved for change. The separate native Fibre Channel uplink, vFC binding, virtual SAN (VSAN) membership, zoning, native VLAN, and mapping are provisioned.',
    'Retain the backup VLAN. Verify a fresh FLOGI entry and a read pinned to Fabric B even though the multipath driver can currently serve I/O through Fabric A.',
  ],
  nodes:[
    node('host','BACKUP SERVER','Converged adapter · tagged LAN and FCoE on one 10 GbE link'),
    node('access','N5K-B','Nexus 5672UP-16G · NX-OS console','n5k-c5672up-16g'),
    node('lan','BACKUP COORDINATOR','LAN control path through VLAN 40'),
    node('fabric-b','MDS-B','Native Fibre Channel transport for VSAN 102','mds9300'),
    node('fabric-a','MDS-A','Independent working Fibre Channel fabric','mds9300'),
    node('array','STORAGE ARRAY','Backup volume with two separately testable initiator paths'),
    node('reference','REFERENCE HOST','Separate FCoE host on correctly configured Ethernet1/22'),
  ],
  links:[
    link('host','access','10 GbE converged link on '+hostPort),
    link('access','lan','Tagged backup LAN VLAN 40',upIf(hasLan)),
    link('access','fabric-b','Native FC uplink fc2/24 · VSAN 102'),
    link('fabric-b','array','Fabric B array port'),
    link('host','fabric-a','Separate Fabric A adapter'),
    link('fabric-a','array','Fabric A array port'),
    link('reference','access','Independent FCoE trunk Ethernet1/22'),
  ],
  consoles:{access:{label:'NX-OS',hint:'show interface ethernet 1/21 switchport',openSession:openFcoeConsole}},
  controls:[{
    ...control('trunk','access',hostPort+' allowed VLANs','lan',
      option('lan','40'),option('fcoe','3102'),option('converged','40,3102'),option('none','None')),
    consoleOnly:true,
  }],
  diagnostics:[
    diagnostic('trunk','access','Read the allowed VLANs on the affected server trunk',state=>
      'Name: '+hostPort+'\nSwitchport: Enabled\nOperational Mode: trunk\nTrunking VLANs Enabled: '+
      (allowedLists[state.trunk].join(',') || 'none')+'\nTrunking Native Mode VLAN: 1 (unused).'),
    diagnostic('mapping','access','Read the bound VLAN and VSAN for FCoE',()=>
      'VLAN    VSAN    Status\n3102    102     Operational\nA separate Ethernet1/22 trunk is using this mapping.'),
    diagnostic('vfc','access','Check the vFC state and its bound physical interface',state=>
      'vfc21 is '+(hasFcoe(state) ? 'up' : 'down (no FIP login)')+
      '\nBound interface: '+hostPort+'\nPort VSAN: '+storageVsan+'\nAdmin port mode: F.'),
    diagnostic('flogi','access','Check the switch for a fresh Fibre Channel fabric login',state=>
      'Interface  VSAN  FCID      Port WWN\n'+
      (hasFcoe(state) ? 'vfc21      102   0x660100  '+hostWwpn+'\n' : '')+
      'vfc22      102   0x660101  21:00:00:25:b5:00:22:02'+
      (hasFcoe(state) ? '' : '\nNo entry for the affected initiator.')),
    diagnostic('multipath','host','Read the current host multipath state',state=>
      'Fabric A: active. Fabric B: '+(hasFcoe(state) ? 'active; approved target and LUN visible.' : 'unavailable; no session for the Fabric B initiator.')+
      '\nThe multipath driver can keep the volume accessible through Fabric A.'),
    diagnostic('fabric-b-read','host','Run a fresh volume read pinned to Fabric B',state=>hasFcoe(state)
      ? 'Fabric B path selected. The requested block read completed through VSAN 102.'
      : 'There is no usable Fabric B path. No I/O was sent via Fabric A for this pinned check.'),
    diagnostic('lan-probe','host','Open a fresh backup coordinator connection from VLAN 40',state=>hasLan(state)
      ? 'New backup coordinator session established over '+hostPort+' on VLAN 40.'
      : 'The coordinator request times out. VLAN 40 does not traverse the server trunk.'),
    diagnostic('fabric-a-read','host','Run a fresh reference read pinned to Fabric A',()=>
      'Fabric A completed a new block read over its independent link.'),
    diagnostic('reference-probe','reference','Test the separate Fabric B host on Ethernet1/22',()=>
      'The reference initiator logs into VSAN 102 and completes a fresh block read on its original path.'),
  ],
  checks:[
    check('baseline','Identify the missing storage path with LAN and VLAN mapping intact',(_state,history)=>
      ['trunk','mapping','vfc','multipath','lan-probe'].every(id=>history.some(event=>event.diagnosticId===id && event.state.trunk==='lan')),
      'The Ethernet link and LAN worked. The global storage mapping was present, but the affected trunk carried only the LAN VLAN.',
      'Capture the trunk, VLAN mapping, vFC, host paths, and a LAN connection from the starting configuration.'),
    check('fabric-b','Verify Fabric B login and actual volume access',(state,history)=>
      healthy(state) && recent(history,'trunk','vfc','flogi','fabric-b-read'),
      'The trunk carries both approved VLANs. The vFC is active, the initiator logged into VSAN 102, and the pinned volume read passed.',
      'Add storage VLAN 3102 while retaining VLAN 40. Recheck the trunk, vFC, login table, and pinned Fabric B read.'),
    check('scope','Verify the LAN and both comparison storage paths',(state,history)=>
      healthy(state) && recent(history,'lan-probe','fabric-a-read','reference-probe'),
      'A fresh coordinator session, the independent Fabric A read, and the separate Fabric B host all passed.',
      'Retain VLAN 40 and repeat the LAN, Fabric A, and separate Fabric B checks after the final change.'),
  ],
  resources:[
    {label:'Cisco Nexus 5600 FCoE VLANs, vFC bindings, and VSANs',url:mapReference},
    {label:'Cisco Nexus 5600 Fibre Channel interface modes and verification',url:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus5600/sw/san_switching/7x/b_5600_SAN_Switching_Config_7x/b_5600_SAN_Switching_Config_7x_chapter_010001.html'},
  ],
});
