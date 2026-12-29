import { check, control, diagnostic, lab, link, node, option as o, patchCable, upIf } from './define.js';

const elapsedAfterIgnitionOff = {'short-stop':180,parked:420};
const approvedTimer = '360';
const shutdownPreparation = 100;
const bufferedEvent = 'FLEET-180';
const vehicleLanAttached = state => state.collectorLead==='vehicle';
const accessorySense = state => state.ignitionMode==='accessory';
const uplinkAvailable = state => state.uplink==='available';
const commissioningSettings = ['collectorLead','ignitionMode','offTimer'];

function powerPhase(state) {
  const elapsed = elapsedAfterIgnitionOff[state.vehicleState];
  if (!elapsed || !accessorySense(state)) return 'on';
  const timer = Number(state.offTimer);
  if (elapsed>=timer) return 'off';
  if (elapsed>=timer-shutdownPreparation) return 'preparing';
  return 'delayed';
}

const localServiceReady = state => ['on','delayed'].includes(powerPhase(state));
const launchReady = state => vehicleLanAttached(state) && accessorySense(state) && state.offTimer===approvedTimer;
const receiveLocal = state => vehicleLanAttached(state) && localServiceReady(state);
const canUpload = state => receiveLocal(state) && uplinkAvailable(state);

function observedRehearsal(history) {
  const lastSetup = history.findLastIndex(event=>commissioningSettings.includes(event.controlId));
  const observations = history.slice(lastSetup+1).filter(event=>event.diagnosticId);
  const sample = observations.findIndex(event=>event.diagnosticId==='local-sample' && launchReady(event.state) &&
    event.state.vehicleState==='short-stop' && powerPhase(event.state)==='delayed' && !uplinkAvailable(event.state));
  const shutdown = observations.findIndex((event,index)=>index>sample && event.diagnosticId==='power-log' &&
    event.state.vehicleState==='parked' && powerPhase(event.state)==='off' && !uplinkAvailable(event.state));
  const restart = observations.findIndex((event,index)=>index>shutdown && event.diagnosticId==='power-log' &&
    event.state.vehicleState==='running' && !uplinkAvailable(event.state));
  const stopped = sample!==-1 && shutdown!==-1;
  const restarted = stopped && restart!==-1;
  return {
    buffered:sample!==-1,
    stopped,
    restarted,
    uploaded:restarted && observations.slice(restart+1).some(event=>
      event.diagnosticId==='upload-batch' && event.state.vehicleState==='running' && canUpload(event.state)),
  };
}

function observedPower(state) {
  const phase = powerPhase(state);
  if (state.vehicleState==='running') {
    return 'The accessory signal is on and the router is running. The accessory LAN responds. Cellular status can be checked independently.';
  }
  const elapsed = elapsedAfterIgnitionOff[state.vehicleState];
  if (!accessorySense(state)) {
    return state.ignitionMode==='voltage' ?
      `At ${elapsed} seconds, the accessory contact is off, but the regulated feed still reads 13.8 V. Voltage sensing reports ignition on and leaves the router running.`
      : `At ${elapsed} seconds, the accessory contact is off. Ignition management is disabled and the router stays on.`;
  }
  if (phase==='off') {
    return `At ${elapsed} seconds, the bench logger confirms the ignition timer expired and the router powered off gracefully. Constant DC is still present at the input.`;
  }
  if (phase==='preparing') {
    return `At ${elapsed} seconds, the router is entering its shutdown sequence. The timer allows roughly 100 seconds for power-down preparation before the scheduled cut.`;
  }
  return `At ${elapsed} seconds, the accessory contact is off and the router continues operating. The ignition timer has ${Number(state.offTimer)-elapsed} seconds until the scheduled power-off.`;
}

export const industrialFleetLab = lab({
  id:'ir1800-fleet-ignition',
  area:'Industrial networks',
  title:'Commission ignition-aware fleet telemetry on an IR1835',
  summary:'Separate ignition power management, local GNSS collection, and cellular delivery during a vehicle acceptance test.',
  ticket:'Commission the test vehicle’s IR1835 for position reporting. Connect the vehicle collector to the accessory LAN and verify a brief stop leaves local collection running. Simulate a cellular gap, capture an event locally, and demonstrate that the router powers down after the longer stop. Start the vehicle again and confirm the same buffered event reaches dispatch.',
  level:'Professional',kind:'Change',minutes:12,
  constraints:[
    'This test rig has a regulated constant DC feed and an already verified digital accessory signal. Use the IR1835’s accessory input with ignition management enabled. Set the approved 360-second off timer.',
    'The separately powered vehicle application collector stores its queue locally and survives the simulated router shutdown. The IR1835 supplies GNSS positions on the vehicle LAN and separately routes the upload over cellular.',
    'The short-stop sample is 180 seconds after ignition off. The parked sample is at 420 seconds. Keep cellular unavailable through the shutdown and restart observations, then restore it for upload.',
  ],
  nodes:[
    node('rig','VEHICLE TEST RIG','Ignition switch and independent power logger'),
    node('router','IR1835','Cisco rugged router with dedicated GNSS and cellular modules','ir1800'),
    node('collector','VEHICLE COLLECTOR','Local application with persistent event queue'),
    node('antenna','GNSS ANTENNA','Receives satellite position signals'),
    node('mobile','CELLULAR','Independent wide-area transport'),
    node('service','DISPATCH','Remote GPS event intake'),
  ],
  links:[
    link('rig','router','Constant DC and accessory signal'),
    link('antenna','router','GNSS positioning',upIf(localServiceReady)),
    {...link('collector','router','Vehicle accessory Ethernet',upIf(receiveLocal)),connected:vehicleLanAttached},
    link('router','mobile','Wide-area cellular data',upIf(state=>localServiceReady(state) && uplinkAvailable(state))),
    link('mobile','service','Dispatch upload'),
  ],
  controls:[
    patchCable('collectorLead','collector','Collector Ethernet lead','bench','copper',
      o('bench','Isolated bench jack'),o('vehicle','IR1835 accessory LAN jack')),
    control('ignitionMode','router','Ignition power management source','voltage',
      o('voltage','Enabled · monitor DC input voltage'),
      o('accessory','Enabled · use digital accessory signal'),
      o('disabled','Disable ignition power management')),
    control('offTimer','router','Ignition-off timer','120',
      o('120','120 seconds'),o('360','360 seconds'),o('900','900 seconds')),
    control('vehicleState','rig','Vehicle ignition checkpoint','running',
      o('running','Ignition on · router settled'),
      o('short-stop','Ignition off · 180 seconds elapsed'),
      o('parked','Ignition off · 420 seconds elapsed')),
    control('uplink','mobile','Cellular coverage simulation','available',
      o('available','Cellular transport available'),o('loss','Cellular transport unavailable')),
  ],
  diagnostics:[
    diagnostic('power-log','rig','Read the independent ignition and power log',observedPower),
    diagnostic('position','router','Check local GNSS and cellular states separately',state=>{
      if (!localServiceReady(state)) return 'The router is off or preparing to shut down. Wait for it to restart before checking its current position.';
      const wan = uplinkAvailable(state) ? 'Cellular data transport is available.' : 'Cellular data transport is unavailable.';
      return 'The dedicated GNSS receiver has a position fix. '+wan;
    }),
    diagnostic('local-sample','collector','Capture a local GPS event and check the application queue',state=>{
      if (!vehicleLanAttached(state)) return 'The collector is on the isolated bench jack and cannot receive positions from the IR1835.';
      if (!localServiceReady(state)) return 'The collector’s disk is available, but the router is off or entering its shutdown sequence. There is no current router position sample.';
      return canUpload(state) ? 'The collector receives a valid GNSS position and the dispatch service acknowledges a live test event.' :
        `The collector receives a GNSS position over the vehicle LAN while cellular is unavailable. Its application writes ${bufferedEvent} to its persistent local queue.`;
    }),
    diagnostic('upload-batch','service','Read the replayed event ID at dispatch', (state,history)=>{
      if (!canUpload(state)) return 'No new dispatch upload is possible. Check the restored local connection and cellular path.';
      if (!observedRehearsal(history).restarted) return `The server answers a live test. Observe the short-stop save, graceful shutdown, and ignition restart to demonstrate delivery of ${bufferedEvent}.`;
      return `Dispatch acknowledges queued event ${bufferedEvent}, including its original position and timestamp. The vehicle collector clears that event after acknowledgment.`;
    }),
  ],
  checks:[
    check('short-stop','Capture a local GNSS event during the short stop and cellular gap',
      (state,history)=>launchReady(state) && observedRehearsal(history).buffered,
      'The ignition delay preserved the router’s LAN and GNSS receiver. The vehicle application queued the position while cellular data was unavailable.',
      'Use the accessory signal, approved timer, and vehicle LAN. Read the collector at the 180-second stop with cellular unavailable.'),
    check('parked-shutdown','Verify graceful shutdown while the constant DC feed remains',
      (state,history)=>launchReady(state) && observedRehearsal(history).stopped,
      'At the long stop, the independent logger confirmed the router completed its ignition-managed power-off while DC remained available.',
      'After capturing the local sample, advance to the 420-second parked checkpoint and read the independent power logger.'),
    check('restart-and-deliver','Verify ignition restart and delivery of the same buffered event',
      (state,history)=>launchReady(state) && state.vehicleState==='running' && canUpload(state) && observedRehearsal(history).uploaded,
      `The accessory signal restarted the router. After cellular recovered, dispatch received ${bufferedEvent} from the vehicle collector’s persistent queue.`,
      'After observing shutdown, turn the ignition on and read the power logger while cellular is unavailable. Restore coverage and read the dispatch acknowledgment.'),
  ],
  resources:[
    {label:'Cisco IR1835 digital ignition input and ignition status',url:'https://www.cisco.com/c/en/us/td/docs/IIOT/routers/IR1800/software/b-cisco-ir1800-scg/m-ignition-power-management.html'},
    {label:'Cisco Catalyst SD-WAN ignition management CLI and shutdown timing',url:'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/command/iosxe/qualified-cli-command-reference-guide/m-ignition-power-management-commands.html'},
    {label:'Cisco IR1800 GNSS modules and delivery of positioning data',url:'https://www.cisco.com/c/en/us/td/docs/IIOT/routers/IR1800/software/b-cisco-ir1800-scg/m-configuring-gps.html'},
  ],
});
