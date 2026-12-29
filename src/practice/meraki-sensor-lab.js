import { check, control, diagnostic, lab, link, node, option as o, upIf } from './define.js';

const probeConnected = state => state.probe==='seated';
const gatewayReady = state => state.networkBinding!=='unmatched';
const usersOnline = state => state.networkBinding!=='ap-to-staging';
const wetReading = state => probeConnected(state) && gatewayReady(state) && state.tray==='wet';
const dryReading = state => probeConnected(state) && gatewayReady(state) && state.tray==='dry';
const approvedAlert = state => state.alertProfile==='facilities';
const sensorSettings = ['probe','networkBinding'];
const alertSettings = [...sensorSettings,'alertProfile'];

function latestWetEvent(history) {
  return history.findLastIndex(event=>event.controlId==='tray' && event.value==='wet');
}

function wetEventAfterSettings(history,settings) {
  return latestWetEvent(history)>history.findLastIndex(event=>settings.includes(event.controlId));
}

function recordedCycle(history) {
  const wet = latestWetEvent(history);
  if (wet===-1) return {wet:false,alert:false,dry:false};
  const observations = history.slice(wet+1);
  const detected = wetEventAfterSettings(history,sensorSettings) && observations.some(event=>
    event.diagnosticId==='event-log' && wetReading(event.state));
  const receipt = observations.findIndex(event=>event.diagnosticId==='alert-receipt' &&
    wetReading(event.state) && approvedAlert(event.state));
  const alerted = detected && receipt!==-1 && wetEventAfterSettings(history,alertSettings);
  const dried = observations.findIndex((event,index)=>index>receipt &&
    event.controlId==='tray' && event.value==='dry');
  return {
    wet:detected,
    alert:alerted,
    dry:alerted && dried!==-1 && observations.slice(dried+1).some(event=>
      event.diagnosticId==='event-log' && dryReading(event.state)),
  };
}

function clientsStayedOnline(state,history) {
  const wet = latestWetEvent(history);
  if (wet===-1 || !usersOnline(state)) return false;
  const baseline = history.slice(0,wet).findLastIndex(event=>
    event.diagnosticId==='wifi-check' && usersOnline(event.state) && event.state.tray==='dry');
  const lastTrayChange = history.findLastIndex(event=>event.controlId==='tray');
  return baseline!==-1 &&
    !history.slice(baseline+1).some(event=>event.controlId==='networkBinding' && event.value==='ap-to-staging') &&
    history.slice(lastTrayChange+1).some(event=>event.diagnosticId==='wifi-check' && usersOnline(event.state) &&
      event.state.tray==='dry');
}

function notificationReceipt(state,history) {
  if (!wetReading(state)) return 'No fresh water notification is visible for this test. First verify that the connected sensor reports wet through its gateway.';
  if (!wetEventAfterSettings(history,alertSettings)) {
    return 'Dashboard has a wet reading. Clear the fixture and create a new wet event under the current alert configuration.';
  }
  if (state.alertProfile==='office') return 'Dashboard reports wet, but the office-hours profile sends no 21:00 notification.';
  if (state.alertProfile==='wide') return 'The 21:00 notification was delivered using the broad network recipient list. This exceeds the approved notification scope.';
  return 'Facilities on-call received the 21:00 test notification naming this sensor and location. The assigned Water Detection profile is active around the clock.';
}

export const merakiSensorLab = lab({
  id:'meraki-mt12-leak-alert',
  area:'Physical monitoring',
  title:'Commission an after-hours rack leak alert',
  summary:'Verify the MT12 probe, its BLE gateway, and the notification schedule independently while keeping staff Wi-Fi in service.',
  ticket:'Commission the rack drip-tray alert before the site closes. The new MT12 is still in the staging Dashboard network, and the leak cable has not seated. Restore reporting through the existing MR36, route test alerts to Facilities on-call at 21:00 local time, and record the dry recovery. Verify staff Wi-Fi before and after the test.',
  level:'Associate',kind:'Change',minutes:10,
  constraints:[
    'Use the simulated leak fixture. The test tray is separate from all powered equipment.',
    'The MR36 is already within BLE range, cloud-connected, on supported firmware, and operating at full power with IoT radio enabled. Keep it in the Office Dashboard network so its production SSIDs remain active.',
    'Assign the dedicated Water Detection profile to this one MT12. It must notify only Facilities on-call around the clock.',
  ],
  nodes:[
    node('fixture','DRIP-TRAY','Simulated wet and dry leak fixture'),
    node('sensor','MT12','Meraki water sensor and detection lead','mt12-hw'),
    node('ap','OFFICE-MR36','In-service staff AP and compatible BLE gateway','meraki-mr'),
    node('dashboard','DASHBOARD','Sensor event history and notification profile','dashboard'),
    node('facilities','FACILITIES','24-hour facilities notification inbox'),
    node('client','STAFF-LAPTOP','Existing office Wi-Fi service probe'),
  ],
  links:[
    link('fixture','sensor','Water detection cable',upIf(probeConnected)),
    link('sensor','ap','Automatic BLE gateway selection',upIf(gatewayReady)),
    link('ap','dashboard','AP cloud connection'),
    link('dashboard','facilities','Facilities notification path',upIf(state=>gatewayReady(state) && approvedAlert(state))),
    link('ap','client','Office staff SSID',upIf(usersOnline)),
  ],
  controls:[
    control('probe','sensor','Leak cable seating','loose',
      o('loose','Cable plug unseated'),o('seated','Seat the detection lead in the MT12')),
    control('networkBinding','dashboard','Sensor and AP Dashboard networks','unmatched',
      o('unmatched','Sensor in Staging, AP in Office'),
      o('sensor-to-office','Move only MT12 to Office'),
      o('ap-to-staging','Move the staff AP to match Staging')),
    control('alertProfile','dashboard','Assigned water alert profile','office',
      o('office','Office-hours schedule'),
      o('facilities','24×7 · this MT12 · Facilities on-call'),
      o('wide','24×7 · broad office sensor and recipient scope')),
    control('tray','fixture','Test tray state at 21:00','dry',
      o('dry','Dry fixture'),o('wet','Simulated water contact')),
  ],
  diagnostics:[
    diagnostic('gateway-sync','sensor','Wake the sensor and read the gateway LED',state=>
      gatewayReady(state) ? 'The MT12 shows green after waking and connects by BLE to the full-power MR36 in the same Dashboard network.'
        : 'The MT12 shows amber after waking. The MR36 is available, but its Dashboard network differs from the sensor’s.'),
    diagnostic('event-log','dashboard','Read the current sensor condition in Dashboard',(state,history)=>{
      if (!gatewayReady(state)) return 'This sensor has no current reading in Dashboard. Check its automatic BLE gateway path.';
      if (!probeConnected(state)) return 'Dashboard records the leak cable as disconnected. A valid wet or dry reading requires the detection lead.';
      if (wetReading(state)) return 'Dashboard records Water detected from the MT12 in the test tray. A sensor reading is separate from the schedule and recipients for notifications.';
      const recordedWet = history.some(event=>event.diagnosticId==='event-log' && wetReading(event.state));
      return recordedWet ? 'Dashboard now records Dry. The previous wet reading remains in the history.' : 'Dashboard records Dry.';
    }),
    diagnostic('alert-receipt','facilities','Check the on-call inbox for the wet notification',notificationReceipt),
    diagnostic('wifi-check','client','Verify staff Wi-Fi and an internal application request',state=>
      usersOnline(state) ? 'Staff Wi-Fi is associated through OFFICE-MR36 and the internal request succeeds.'
        : 'The staff SSID is unavailable because OFFICE-MR36 was moved into the Staging network.'),
  ],
  checks:[
    check('detection','Record a wet reading through the BLE gateway',
      (state,history)=>probeConnected(state) && gatewayReady(state) && recordedCycle(history).wet,
      'The seated probe detected the simulated leak and Dashboard received the reading through the compatible BLE gateway.',
      'Seat the leak cable, match the sensor to its gateway’s network, and read Dashboard during a fresh wet test.'),
    check('alert','Verify the scoped after-hours Facilities notification',
      (state,history)=>approvedAlert(state) && recordedCycle(history).alert,
      'The 21:00 test notified only Facilities on-call under this sensor’s dedicated 24×7 profile.',
      'Apply the approved profile. Use a new wet event, read it in Dashboard, and check the on-call inbox.'),
    check('dry-recovery','Confirm recovery with a fresh dry reading',
      (state,history)=>dryReading(state) && recordedCycle(history).dry,
      'Dashboard received a dry reading after the wet alert and retained the event history.',
      'Once the after-hours alert arrives, dry the simulated tray and confirm that Dashboard updates.'),
    check('wifi','Keep the staff network in service during the test',
      (state,history)=>state.networkBinding==='sensor-to-office' && clientsStayedOnline(state,history),
      'The MR36 remained in Office. Staff Wi-Fi and the application probe passed before and after the leak test.',
      'Move only the sensor. Verify staff service before the fresh wet test and again after the fixture is dry.'),
  ],
  resources:[
    {label:'Cisco MT12 installation, detection cable, and gateway LED',url:'https://documentation.meraki.com/IoT/MT_-_Sensors/Install_and_Get_Started/MT12_Installation_Guide_-_Water_Detection'},
    {label:'Cisco Meraki MT same-network gateway troubleshooting',url:'https://documentation.meraki.com/IoT/MT_-_Sensors/Troubleshooting_and_Support/MT_Troubleshooting_Guide'},
    {label:'Cisco Meraki sensor alert profiles and schedules',url:'https://documentation.meraki.com/IoT/MT_-_Sensors/Design_and_Configure/Sensor_Alert_Profiles'},
    {label:'Cisco Meraki sensor event log meanings',url:'https://documentation.meraki.com/IoT/MT_-_Sensors/Operate_and_Maintain/Common_Sensor_%28MT%29_Event_Log_Messages'},
  ],
});
