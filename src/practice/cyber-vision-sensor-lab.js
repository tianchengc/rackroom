import { check, control, diagnostic, healthyIf, lab, link, node, option, upIf } from './define.js';

const collectionReady = state => state.appTrunk!=='capture-only' && state.centerHandoff==='collection';
const captureReady = state => state.appTrunk!=='collection-only';
const observesCell = state => captureReady(state) && state.monitorSource!=='engineering';
const observesEngineering = state => captureReady(state) && state.monitorSource!=='cell';
const approvedSettings = state => collectionReady(state) && captureReady(state) && state.monitorSource==='cell';

function observedCurrent(history, id) {
  const lastChange = history.findLastIndex(event => event.controlId);
  return history.slice(lastChange+1).some(event => event.diagnosticId===id);
}

export const cyberVisionSensorLab = lab({
  id:'cyber-vision-embedded-sensor',area:'Industrial networks',level:'Professional',kind:'Incident',minutes:12,
  title:'Restore passive asset visibility on a Cyber Vision sensor',
  summary:'Trace switch mirroring and sensor collection separately, then verify a read-only historian exchange with no new engineering records.',
  ticket:'A packaging historian still reads its PLC, but Cyber Vision Center stopped showing fresh cell activity after an IE3400 configuration restore. Restore passive monitoring for the packaging cell and prove that the Center receives its metadata. Keep the engineering VLAN outside the pilot and verify that production reads still work.',
  constraints:[
    'The IOx sensor is installed and enrolled. Use the approved VLAN-based mirror of the packaging cell VLAN 120. Both endpoints attach to this IE3400, so their requests and replies enter the switch on the monitored VLAN. VLAN 130 is outside the pilot.',
    'RSPAN VLAN 2508 carries the local packet copies to the sensor capture interface. Keep it off the external handoff. AppGigabitEthernet1/1 is the internal application trunk and must carry the approved VLANs 120, 507, and 2508.',
    'The sensor collection interface sends metadata to the Center on VLAN 507. The Center collection port is cabled directly to Gi1/8. The PLC and historian use their existing forwarding path. Active discovery and PLC writes are outside this ticket.',
    'Each inspection represents a fresh simulated interval with a normal historian read and an unrelated engineering exchange.',
  ],
  nodes:[
    node('plc','PACK-PLC','Packaging controller on VLAN 120'),
    node('historian','HISTORIAN','Existing read-only PLC polling on VLAN 120'),
    node('engineering','ENGINEERING','Separate engineering exchange on VLAN 130'),
    node('switch','CELL-SW','Catalyst IE3400 switching and local traffic mirror','ie-3400-8t2s-e'),
    node('sensor','IOX-SENSOR','Hosted Cyber Vision sensor with capture and collection interfaces','cyber-vision'),
    node('center','CYBER VISION CENTER','Collection intake and recent activity view','cyber-vision'),
  ],
  links:[
    link('plc','switch','Original PLC traffic · VLAN 120'),
    link('historian','switch','Original historian traffic · VLAN 120'),
    link('engineering','switch','Unrelated traffic · VLAN 130'),
    link('switch','sensor','Local capture copies · RSPAN VLAN 2508',healthyIf(captureReady)),
    link('sensor','switch','Collection metadata · AppGigabitEthernet1/1 VLAN 507',upIf(state=>state.appTrunk!=='capture-only')),
    link('switch','center','Dedicated collection handoff · Gi1/8',upIf(collectionReady)),
  ],
  controls:[
    control('monitorSource','switch','VLAN source for the local monitor session','engineering',
      option('engineering','Mirror VLAN 130 · engineering only'),option('cell','Mirror VLAN 120 · packaging cell only'),
      option('both','Mirror VLANs 120 and 130 · both zones')),
    control('appTrunk','switch','AppGigabitEthernet1/1 allowed VLANs','collection-only',
      option('collection-only','120 and 507 · collection path only'),option('capture-only','120 and 2508 · capture path only'),
      option('approved','120, 507, and 2508 · cell, collection, and capture')),
    control('centerHandoff','switch','Gi1/8 switchport VLAN toward the Center','staging',
      option('staging','Access VLAN 506 · staging network'),option('collection','Access VLAN 507 · collection network')),
  ],
  diagnostics:[
    diagnostic('production-read','historian','Run an ordinary PLC polling cycle',()=>
      'HISTORIAN reads the test value from PACK-PLC and receives a reply on VLAN 120. The production exchange traverses the switch without depending on the monitor session, sensor, or Center.'),
    diagnostic('local-capture','sensor','Check fresh mirrored traffic at the sensor',state=>{
      if (!captureReady(state)) return 'IOx is running, but the sensor receives no packet copies. RSPAN VLAN 2508 is missing from the internal application trunk.';
      const cell = observesCell(state) ? 'The sensor sees the historian request to PACK-PLC and the PLC reply on VLAN 120.' : 'No packaging traffic appears in local capture.';
      const engineering = observesEngineering(state) ? 'Unintended VLAN 130 engineering traffic is visible.' : 'The unrelated engineering exchange is absent.';
      return `${cell} ${engineering}`;
    }),
    diagnostic('collection-path','center','Inspect the sensor collection session',state=>{
      if (state.appTrunk==='capture-only') return 'Sensor collection is offline. VLAN 507 is missing from the internal application trunk.';
      if (state.centerHandoff!=='collection') return 'Sensor collection is offline. Gi1/8 is physically up but assigned to the staging VLAN 506.';
      return 'The sensor is online at the Center through collection VLAN 507 on Gi1/8. This status does not confirm that its capture interface is receiving traffic.';
    }),
    diagnostic('cell-activity','center','Find the PLC and historian in current activity',state=>{
      if (!collectionReady(state)) return 'No fresh metadata from this sensor reaches the Center. An older asset entry does not prove that the sensor is reporting.';
      if (!observesCell(state)) return 'The sensor collection session is online. No historian-to-PLC activity appears in this interval.';
      return 'Fresh activity shows HISTORIAN polling PACK-PLC and the PLC replying on VLAN 120. The Center received parsed conversation metadata from IOX-SENSOR.';
    }),
    diagnostic('engineering-scope','center','Check the known engineering exchange against the pilot scope',state=>{
      if (!collectionReady(state) || !observesCell(state)) return 'Verify a fresh packaging conversation first. With no confirmed pilot activity, an empty engineering view does not establish scope.';
      return observesEngineering(state) ? 'The Center reports the out-of-scope VLAN 130 engineering exchange from this sensor.'
        : 'The engineering exchange ran on VLAN 130. The Center received the packaging conversation from this sensor with no new engineering activity.';
    }),
  ],
  checks:[
    check('collection','Verify that the sensor is online through the approved collection network',(state,history)=>
      collectionReady(state) && observedCurrent(history,'collection-path'),
      'The Center confirms a recent collection session from the sensor through VLAN 507.',
      'Restore the collection VLAN on the application trunk and Gi1/8, then check the session at the Center.'),
    check('capture','Verify local capture and recent asset activity from the cell',(state,history)=>
      collectionReady(state) && observesCell(state) && observedCurrent(history,'local-capture') && observedCurrent(history,'cell-activity'),
      'The sensor captured the PLC and historian exchange, and the Center received its metadata.',
      'Verify the local mirror and look up the resulting activity at the Center after applying the final settings.'),
    check('scope','Verify that the sensor excludes the engineering VLAN',(state,history)=>
      approvedSettings(state) && observedCurrent(history,'engineering-scope'),
      'The Center received packaging-cell activity without capturing the known engineering exchange.',
      'Mirror only VLAN 120. With pilot activity working, verify that VLAN 130 stays out of this sensor’s new records.'),
    check('production','Verify the production read independently after the change',(_state,history)=>
      observedCurrent(history,'production-read'),
      'The historian received a fresh PLC reply through the normal cell forwarding path.',
      'Run the historian polling test after the final monitoring change.'),
  ],
  resources:[
    {label:'Cisco Cyber Vision OT traffic monitoring on switches',url:'https://www.cisco.com/c/en/us/td/docs/security/cyber_vision/deploy-cisco-cyber-vision-sensor-on-switches-and-routers/deploy-cisco-cyber-vision-sensors/pr-setting-up-traffic-mirroring-and-inspection.html'},
    {label:'Cisco Cyber Vision hosted sensor interface bindings and deployment',url:'https://www.cisco.com/c/en/us/td/docs/security/cyber_vision/deploy-cisco-cyber-vision-sensor-on-switches-and-routers/deploy-cisco-cyber-vision-sensors/pr-deploy-sensor-application-application.html'},
  ],
});
