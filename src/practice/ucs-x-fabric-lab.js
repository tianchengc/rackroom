import { check, control, diagnostic, healthyIf, lab, link, node, option as o, patchCable, upIf } from './define.js';

const fabricAOnline = state => state.fabricA==='online';
const cabledToB = state => state.ifmBLead==='fi-b-server';
const fabricBOnline = state => cabledToB(state) && state.fiBPortRole==='server';

function observedFabricB(diagnosticId, state, history) {
  const lastIsolation = history.findLastIndex(event => event.controlId==='fabricA' && event.value==='isolated');
  const lastBChange = history.findLastIndex(event => ['ifmBLead','fiBPortRole'].includes(event.controlId));
  return fabricBOnline(state) && lastIsolation>lastBChange && history.slice(lastIsolation+1).some(event =>
    event.diagnosticId===diagnosticId && !fabricAOnline(event.state) && fabricBOnline(event.state));
}

function verifiedRestoration(state, history) {
  const lastIsolation = history.findLastIndex(event => event.controlId==='fabricA' && event.value==='isolated');
  const lastChange = history.findLastIndex(event => event.controlId);
  return fabricAOnline(state) && fabricBOnline(state) && lastIsolation!==-1 &&
    history.slice(lastChange+1).some(event => event.diagnosticId==='path-inventory');
}

export const ucsXFabricLab = lab({
  id:'ucs-x9508-fabric-b',
  area:'Data center',
  title:'Commission Fabric B for a UCS X9508 chassis',
  summary:'Repatch a 100G Intelligent Fabric Module uplink, assign a UCS server port, and verify Ethernet and SAN access on the second fabric.',
  ticket:'The X9508 pilot node runs on Fabric A, but Fabric B has no discovered chassis link. Trace and repatch the 9108-100G IFM B uplink, configure the reserved FI-B port, and prove the node retains application and SAN boot volume access during a simulated Fabric A outage. Return both paths to service before closeout.',
  level:'Professional',kind:'Change',minutes:11,
  constraints:[
    'The X9508 has separate 9108-100G IFMs for A and B and a pair of external UCS 6536 Fabric Interconnects. The lab uses one chassis link on each side.',
    'Change only the IFM B link and its reserved Ethernet1/5 server-facing port on FI-B. The current IFM A link, upstream LAN connections, and native Fibre Channel breakout ports are already provisioned.',
    'The node’s vNIC B, vHBA B, SAN boot policy, and SAN zoning are preset. During the isolation window, read from the existing boot LUN without rebooting the node.',
  ],
  nodes:[
    node('chassis','UCS-X9508','Pilot node and paired 9108-100G IFMs','ucs-x9508'),
    node('fia','FI-A','UCS 6536 on Fabric A','ucs-fi-6536'),
    node('fib','FI-B','UCS 6536 on Fabric B','ucs-fi-6536'),
    node('lan','APP-LAN','Nexus application fabric','nexus9300'),
    node('sana','MDS-A','Independent Fibre Channel Fabric A','mds9300'),
    node('sanb','MDS-B','Independent Fibre Channel Fabric B','mds9300'),
    node('array','BOOT-ARRAY','Boot LUN with targets on both SAN fabrics'),
  ],
  links:[
    link('chassis','fia','IFM A · 100G unified fabric',upIf(fabricAOnline)),
    {...link('chassis','fia','IFM B on incorrect FI-A spare',()=> 'down'),connected:state=>state.ifmBLead==='fi-a-spare'},
    {...link('chassis','fib','IFM B · 100G unified fabric',healthyIf(fabricBOnline)),connected:cabledToB},
    link('fia','lan','Fabric A Ethernet uplink',upIf(fabricAOnline)),
    link('fib','lan','Fabric B Ethernet uplink'),
    link('fia','sana','Fabric A native FC uplink',upIf(fabricAOnline)),
    link('fib','sanb','Fabric B native FC uplink'),
    link('sana','array','Fabric A target'),
    link('sanb','array','Fabric B target'),
  ],
  controls:[
    patchCable('ifmBLead','chassis','IFM B port 1 · 100G optical lead','fi-a-spare','fiber',
      o('fi-a-spare','FI-A Ethernet1/8 · spare'),o('fi-b-server','FI-B Ethernet1/5 · reserved chassis port')),
    control('fiBPortRole','fib','FI-B Ethernet1/5 port role','ethernet-uplink',
      o('ethernet-uplink','Ethernet Uplink'),o('server','Server'),o('unconfigured','Unconfigured')),
    control('fabricA','fia','Fabric A outage simulation','online',
      o('online','Fabric A available'),o('isolated','Simulate Fabric A unavailable')),
  ],
  diagnostics:[
    diagnostic('chassis-links','chassis','Read the IFM link labels and fabric assignment',state=>{
      const farEnd = state.ifmBLead==='fi-a-spare' ? 'FI-A Ethernet1/8'
        : cabledToB(state) ? 'FI-B Ethernet1/5' : 'unplugged';
      return 'IFM A is assigned to FI-A. IFM B must attach to FI-B. The IFM B lead currently ends at '+farEnd+'.';
    }),
    diagnostic('port-discovery','fib','Read the effective Ethernet1/5 role and chassis neighbor',state=>{
      if (!cabledToB(state)) return 'Ethernet1/5 detects no IFM B connection.';
      if (!fabricBOnline(state)) return 'The IFM B lead reaches Ethernet1/5, but this port has no Server role. Chassis discovery on Fabric B is incomplete.';
      return 'The Server role is applied at 100 Gb/s. FI-B discovers IFM B and the chassis link is operational.';
    }),
    diagnostic('app-probe','chassis','Send a test request through vNIC B',state=>{
      if (!fabricBOnline(state)) return 'The vNIC B request fails. Check the Fabric B chassis attachment.';
      if (fabricAOnline(state)) return 'The vNIC B application request succeeds. Repeat the probe during Fabric A isolation to prove the remaining path.';
      return 'The application responds through vNIC B, IFM B, and the FI-B Ethernet uplink while Fabric A is isolated.';
    }),
    diagnostic('san-probe','chassis','Read the SAN boot LUN through vHBA B',state=>{
      if (!fabricBOnline(state)) return 'The vHBA B path to the boot LUN is unavailable. The native Fibre Channel uplink is up, but the B chassis link is not usable.';
      if (fabricAOnline(state)) return 'vHBA B reads the existing boot LUN. Repeat the read during Fabric A isolation to test the remaining storage path.';
      return 'vHBA B reads blocks from the existing SAN boot LUN. FI-B hands off the chassis’s FCoE traffic as native Fibre Channel to MDS-B, which reaches the B target.';
    }),
    diagnostic('path-inventory','chassis','Confirm current LAN and SAN paths on both fabrics',state=>
      `Fabric A: ${fabricAOnline(state) ? 'vNIC A and vHBA A available' : 'isolated'}. Fabric B: ${fabricBOnline(state) ? 'vNIC B and vHBA B available' : 'chassis link unavailable'}.`),
  ],
  checks:[
    check('server-link','Verify the reserved Fabric B server port and chassis discovery',fabricBOnline,
      'IFM B connects to FI-B Ethernet1/5, which is configured as a Server port. FI-B discovers the chassis.',
      'Trace IFM B to the reserved FI-B port and apply its Server role.'),
    check('app-b','Verify application connectivity during Fabric A isolation',(state,history)=>observedFabricB('app-probe',state,history),
      'The recorded test shows the application responded through Fabric B with Fabric A isolated.',
      'Bring Fabric B into service before isolating Fabric A. Then run the vNIC B application test during the outage.'),
    check('boot-lun-b','Verify SAN boot volume access during Fabric A isolation',(state,history)=>observedFabricB('san-probe',state,history),
      'The recorded test shows vHBA B read from the existing SAN boot LUN while Fabric A was isolated.',
      'Bring Fabric B into service before isolating Fabric A. Then read the SAN boot LUN through vHBA B during the outage.'),
    check('restored','Verify both LAN and SAN paths after restoring Fabric A',verifiedRestoration,
      'Both chassis links and both sets of Ethernet and storage paths are available after the outage test.',
      'Bring Fabric A back online and read the current path inventory with Fabric B still operational.'),
  ],
  resources:[
    {label:'Cisco FlashStack 100G X9508 and 6536 physical topology',url:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/UCS_CVDs/flashstack_ucs_xseries_e2e_5gen.pdf#page=9'},
    {label:'Cisco UCS 6536 ports and unified fabric',url:'https://www.cisco.com/c/en/us/products/collateral/servers-unified-computing/ucs6536-fabric-interconnect-ds.html'},
    {label:'Cisco Intersight UCS domain port policies and roles',url:'https://www.cisco.com/c/en/us/td/docs/unified_computing/Intersight/b_Intersight_Managed_Mode_Configuration_Guide/m_switch_policies.html'},
  ],
});
