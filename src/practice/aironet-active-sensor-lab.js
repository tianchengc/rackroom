import { check, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const sensorGuide = 'https://www.cisco.com/c/en/us/td/docs/wireless/access_point/technical-reference/cisco-aironet-active-sensor-dg.html';
const initial = state=>state.backhaul==='staging';
const connected = state=>state.backhaul==='approved';
const powered = state=>state.backhaul!==null;

function currentHistory(history) {
  return history.slice(history.findLastIndex(event=>event.controlId==='backhaul')+1);
}

function latestRun(history, increment=0) {
  const runs = history.filter(event=>event.diagnosticId==='run-now' && connected(event.state));
  return 'SENSOR-'+String(runs.length+increment).padStart(2,'0');
}

export const aironetActiveSensorLab = lab({
  id:'aironet-active-sensor-backhaul',area:'Installed Aironet operations',level:'Professional',kind:'Incident',minutes:13,
  title:'Restore Aironet sensor reporting and run a fresh wireless test',
  summary:'Separate the sensor’s wired management connection from its role as a wireless test client.',
  ticket:'The packing area’s Aironet 1800s is powered but its synthetic WLAN report stopped updating after a closet patch. A live packing workstation still works. Recover sensor reporting and run the approved wireless test before deciding whether the WLAN needs any change.',
  constraints:[
    'The already-provisioned sensor uses an AIR-MOD-POE adapter for wired backhaul and power. Its radio joins PACKING as a test client. Catalyst Center was called Cisco DNA Center in this installed release.',
    'Only the sensor Ethernet lead is in scope. Both labeled switch ports supply power, but only the approved sensor network reaches the management system. Preserve WLAN, sensor enrollment, credentials, test template, and the other clients.',
    'After the patch, confirm sensor status and use Run Now on the existing PACKING test. Read the next result and compare it with the independent client path.',
  ],
  nodes:[
    node('sensor','PACKING SENSOR','Aironet 1800s active test station on its existing wired backhaul','air-ap1800s'),
    node('adapter','WIRED BACKHAUL MODULE','AIR-MOD-POE provides Ethernet and power to the sensor','air-ap1800s'),
    node('closet','PACKING CLOSET','Catalyst access switch · approved sensor and staging ports','c9300'),
    node('center','CATALYST CENTER','Installed DNA Center release · sensor inventory and test schedule','catalyst-center'),
    node('ap','PACKING AP','Existing Aironet AP serving the target WLAN','air-ap2802i'),
    node('client','PACKING REFERENCE','Separate wired workstation and live application transaction'),
    node('app','INVENTORY APPLICATION','Approved probe and reference service'),
  ],
  links:[
    link('sensor','adapter','Installed wired power and backhaul adapter',upIf(powered)),
    {...link('adapter','closet','Powered staging network · no management reachability',()=> 'degraded'),connected:initial},
    {...link('adapter','closet','Approved sensor-management Ethernet and PoE'),connected},
    link('closet','center','Operations network for sensor management and results',upIf(connected)),
    link('sensor','ap','Sensor joins PACKING as a test client',upIf(powered)),
    link('ap','app','Production wireless application path'),
    link('client','app','Separate wired reference path'),
  ],
  controls:[
    patchCable('backhaul','closet','Aironet 1800s Ethernet lead · switch end','staging','copper',
      option('staging','Gi1/0/20 · staging PoE VLAN 210'),
      option('approved','Gi1/0/21 · sensor management PoE VLAN 208')),
  ],
  diagnostics:[
    diagnostic('patch-trace','closet','Trace the sensor adapter cable and compare the two access ports',state=>{
      const patch = !powered(state) ? 'The sensor lead is unplugged.' : initial(state) ? 'Powered link on Gi1/0/20, VLAN 210.' : 'Powered link on Gi1/0/21, VLAN 208.';
      return patch+'\nBoth ports offer 802.3af. Only VLAN 208 has a route to the approved Catalyst Center management address.';
    }),
    diagnostic('backhaul','sensor','Read the sensor’s management path separately from its wireless radio',state=>{
      if (!powered(state)) return 'Ethernet is disconnected and PoE is absent.';
      return 'PoE and Ethernet link are up through AIR-MOD-POE. '+(connected(state)
        ? 'Wired backhaul is on the sensor VLAN and can reach Catalyst Center.'
        : 'The current staging network cannot reach Catalyst Center. The WLAN test radio is separate from this wired path.');
    }),
    diagnostic('inventory','center','Read the sensor’s reachability and last report in Catalyst Center',(state,history)=>{
      if (!connected(state)) return 'PACKING SENSOR has missed recent backhaul updates. The stored PACKING result is historical.';
      const requested = currentHistory(history).some(event=>event.diagnosticId==='run-now' && connected(event.state));
      return 'PACKING SENSOR is connected via wired backhaul. '+(requested
        ? 'The latest PACKING run is '+latestRun(history)+'.'
        : 'A new sensor run is needed to refresh the stored PACKING WLAN result.');
    }),
    diagnostic('run-now','center','Select Run Now for the existing PACKING sensor test',(state,history)=>{
      if (!connected(state)) return 'The sensor is unreachable over its management path, so this run cannot start.';
      return 'Started '+latestRun(history,1)+' using the existing PACKING test template.';
    }),
    diagnostic('result','center','Read the latest result and its test run ID',(state,history)=>{
      const requested = currentHistory(history).some(event=>event.diagnosticId==='run-now' && connected(event.state));
      if (!connected(state) || !requested) return 'No fresh result was delivered for the current patch. The older result remains historical.';
      return latestRun(history)+' · PACKING WLAN test reported over wired backhaul.\n'+
        'Wireless association, authentication, DHCP, DNS, and the approved inventory application request all passed.';
    }),
    diagnostic('reference','client','Run a fresh transaction from the independent reference client',()=>
      'A fresh inventory application request succeeds on the unchanged wired production path.'),
  ],
  checks:[
    check('baseline','Distinguish stale telemetry from a confirmed service outage',(_state,history)=>
      ['patch-trace','backhaul','inventory','reference'].every(id=>history.some(event=>event.diagnosticId===id && initial(event.state))),
      'The existing client had service. The sensor had PoE, but its wired network could not deliver a current report to Catalyst Center.',
      'Capture the initial switch patch, sensor backhaul, last report, and live reference request before moving the lead.'),
    check('backhaul-restored','Verify the sensor’s approved management connection',(state,history)=>
      connected(state) && ['patch-trace','backhaul','inventory'].every(id=>currentHistory(history).some(event=>event.diagnosticId===id)),
      'The sensor is on the approved port and reports online in Catalyst Center over its wired backhaul.',
      'Move the lead to the approved sensor port and refresh the switch, sensor, and Catalyst Center observations.'),
    check('wireless-proof','Verify a fresh wireless test and a separate service transaction',(state,history)=>{
      const current = currentHistory(history);
      const run = current.findLastIndex(event=>event.diagnosticId==='run-now' && connected(event.state));
      return connected(state) && run>=0 && current.slice(run+1).some(event=>event.diagnosticId==='result') &&
        current.some(event=>event.diagnosticId==='reference');
    },'A fresh PACKING test reports good client-side service. The independent wired workstation also receives a new reply.',
    'With the sensor online, use Run Now, inspect the new run ID, and repeat the independent workstation transaction.'),
  ],
  resources:[
    {label:'Cisco Aironet active sensor wired backhaul and on-demand tests',url:sensorGuide},
    {label:'Cisco Aironet 1800s installation and wired PoE module',url:'https://www.cisco.com/c/en/us/td/docs/wireless/access_point/1800/quick/guide/ap1800sgetstart.html'},
  ],
});
