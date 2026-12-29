import { check, control, diagnostic, healthyIf, lab, link, node, option, patchCable } from './define.js';

const repairGuide = 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/c240m6/install/b-c240-m6-install-guide/m-maintaining-the-server.html';
const seated = state=>state.replacement==='bay6';
const finished = state=>seated(state) && state.rebuild==='complete';
const rebuilding = state=>seated(state) && state.rebuild==='tracking';
const original = state=>state.failedTray==='bay6';

function readAll(history,ids,condition=()=>true) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id && condition(event.state)));
}

export const ucsC240RaidDriveLab = lab({
  id:'ucs-c240-m6-raid-drive-rebuild',area:'Installed UCS rack operations',level:'Professional',kind:'Incident',minutes:15,
  title:'Replace a failed front drive in a serving UCS RAID 1 array',
  summary:'Confirm the rack, chassis, and failed slot, replace the right drive in 3D, and verify rebuild and application continuity.',
  ticket:'A C240 M6 serving order lookup reports a degraded local RAID 1 volume. The service still responds. Match the controller alarm to the physical drive, replace the authorized member, and verify the existing volume and workload after the rebuild.',
  constraints:[
    'RACK-C240-07 is a UCSC-C240-M6SX with a 24-bay SAS/SATA front backplane, UCSC-RAID-M6SD, and one mirrored application volume. The healthy member in bay 5 must stay seated. The approved 2.5-inch SAS spare is ready on the service tray.',
    'The site approved an online swap of the confirmed failed member in bay 6. Use the Cisco IMC chassis Locator LED and the controller slot and drive fault indicator to identify the correct unit and disk. Move only the failed drive and the compatible replacement.',
    'This controller is set to accept a clean compatible replacement in the missing member slot and rebuild automatically. Capture the rebuild interval in the replay before advancing to completion. Preserve the existing virtual drive and verify a fresh write and read from the service.',
  ],
  nodes:[
    node('imc','CISCO IMC','Dedicated management · locator and installed storage controller','cimc'),
    node('server','RACK-C240-07','C240 M6SX · front SAS/SATA trays and independent host NIC','ucsc-c240-m6sx'),
    node('volume','EXISTING RAID 1 VOLUME','Local mirrored storage · drives in front bays 5 and 6'),
    node('leaf','TOP-OF-RACK SWITCH','Original application network path','nexus9300'),
    node('client','ORDER LOOKUP CLIENT','Independent workstation performing read and write checks'),
  ],
  links:[
    link('imc','server','Dedicated Cisco IMC management and chassis locator'),
    link('server','volume','Local SAS RAID 1 redundancy and controller status',healthyIf(finished)),
    link('client','leaf','Unchanged application network'),
    link('leaf','server','Separate workload Ethernet'),
  ],
  controls:[
    control('locator','imc','Chassis Locator LED','off',option('off','Off'),option('on','Identify RACK-C240-07')),
    {...patchCable('failedTray','server','Failed drive tray · remove and quarantine','bay6','drive',
      option('bay6','Front bay 6 · failed member'),option('quarantine','Service tray · quarantine')),
    blockReason:(state,value)=>{
      if (state.locator!=='on') return 'Turn on the target chassis Locator LED and confirm the drive before handling the tray.';
      if (value==='bay6') return 'The failed drive belongs in quarantine.';
      if (state.failedTray==='quarantine') return 'Leave the failed drive in quarantine for this ticket.';
      return undefined;
    }},
    {...patchCable('replacement','server','Approved spare drive tray','service','drive',
      option('service','Service tray · clean compatible SAS spare'),option('bay6','Front bay 6 · replacement position')),
    blockReason:(state,value)=>{
      if (finished(state)) return 'The rebuilt drive is in service now.';
      if (value==='bay6' && state.failedTray!=='quarantine') return 'Remove and quarantine the failed tray before inserting its replacement.';
      return undefined;
    }},
    {...control('rebuild','imc','Drive rebuild replay','tracking',
      option('tracking','Observe the rebuilding interval'),option('complete','Advance to the completion checkpoint')),
    blockReason:(state)=>!seated(state) ? 'Seat the approved replacement drive before checking the rebuild.' : undefined},
  ],
  diagnostics:[
    diagnostic('inventory','imc','Inspect the controller, the current physical drives, and their slots',state=>{
      const current=original(state) ? 'Bay 6: FAILED · drive SAS-017.' : finished(state) ? 'Bay 6: ONLINE · spare SAS-403.' :
        rebuilding(state) ? 'Bay 6: REBUILD · spare SAS-403 · 32%.' : 'Bay 6: missing member.';
      return 'RACK-C240-07 · UCSC-RAID-M6SD\nBay 5: ONLINE · healthy member SAS-016.\n'+current;
    }),
    diagnostic('volume','imc','Inspect the state and identity of the existing virtual drive',state=>
      'Virtual drive ORDER-DATA · RAID 1 · '+(finished(state) ? 'Optimal · original volume identifier unchanged.' :
        rebuilding(state) ? 'Degraded · drive rebuild in progress; volume still available.' : 'Degraded · one online copy; volume still available.')),
    diagnostic('bezel','server','Check the chassis identifier and both front drive indicators',state=>
      (state.locator==='on' ? 'The blue locator is flashing on RACK-C240-07.' : 'The chassis locator is off.')+' '+
      (original(state) ? 'Bay 6 drive fault is steady amber. Bay 5 remains active.' : finished(state) ?
        'Bay 6 is active with no fault indicator. Bay 5 remains active.' : rebuilding(state) ?
          'Bay 6 fault and activity indicators blink during rebuild. Bay 5 remains active.' : 'Bay 6 is empty. Bay 5 remains active.')),
    diagnostic('application','client','Write and read back an order canary over the original host network',state=>
      'A fresh order write is read back successfully through the unchanged workload NIC. '+(finished(state) ?
        'The existing RAID 1 volume is optimal.' : 'The workload is serving with reduced storage redundancy.')),
  ],
  checks:[
    check('identify','Identify the failed member while the workload still serves requests',(_state,history)=>
      readAll(history,['inventory','volume','application'],original) && readAll(history,['bezel'],state=>original(state) && state.locator==='on'),
      'The original RAID 1 volume was degraded but available. The locator, controller inventory, and amber fault indicator identified bay 6 on the correct chassis.',
      'Read the controller slots, volume, and a current application test. Turn on the chassis locator and match the drive’s front fault indicator before removing it.'),
    check('rebuild','Verify the correct drive swap and the in-progress rebuild',(state,history)=>
      seated(state) && state.failedTray==='quarantine' && readAll(history,['inventory','volume','bezel','application'],rebuilding),
      'The failed tray is quarantined. The clean spare in bay 6 began rebuilding against bay 5 while the original volume and service remained available.',
      'Replace the confirmed bay 6 member in 3D. Before advancing the replay, read physical drives, volume and indicators, and run a fresh canary.'),
    check('service','Verify optimal RAID 1 and a fresh application transaction',(state,history)=>{
      const recent=history.slice(history.findLastIndex(event=>event.controlId)+1);
      return finished(state) && state.locator==='off' && readAll(recent,['inventory','volume','application']);
    },'Both members are online on the original optimal RAID 1 volume. The locator is off and the application canary completes over the original uplink.',
    'Advance the rebuild replay, turn off the locator, and refresh the controller, volume, and application observations.'),
  ],
  resources:[
    {label:'Cisco C240 M6 front-drive replacement and drive indicators',url:repairGuide},
    {label:'Cisco C240 M6 storage controllers and bay numbering',url:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/c240m6/install/b-c240-m6-install-guide/m-storage-controller-.html'},
    {label:'Cisco C220 and C240 M6 service procedure and rebuild verification',url:'https://community.cisco.com/t5/tkb-%E3%83%87%E3%83%BC%E3%82%BF-%E3%82%BB%E3%83%B3%E3%82%BF-%E3%82%AF%E3%83%A9%E3%82%A6%E3%83%89-%E8%A3%BD%E5%93%81%E3%83%89%E3%82%AD%E3%83%A5%E3%83%A1%E3%83%B3%E3%83%88/ucs-c-c220m6-c240m6-hdd-ssd-%E4%BA%A4%E6%8F%9B%E6%89%8B%E9%A0%86/ta-p/4842489'},
  ],
});
