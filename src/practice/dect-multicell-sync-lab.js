import { check, control, diagnostic, lab, link, node, option } from './define.js';

const baseModel = 'dbs-210-3pc-na-k9';
const mobileModel = 'cp-6825-rgd-na-k9';
const referenceModel = 'cp-6823-3pc-na-k9';
const productionChain = '62418';
const retiredChain = '64218';
const caller = '4206';
const reference = '4208';
const cells = {
  east: { name: 'EAST BASE', rpn: '04', ip: '192.0.2.42' },
  corridor: { name: 'PRIMARY BASE', rpn: '00', ip: '192.0.2.41' },
  west: { name: 'WEST BASE', rpn: '08', ip: '192.0.2.43' },
};
const guide = 'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cuipph/MPP/6800-DECT/adminguide/p685_b_dect-phone-6800-administration-guide/';

const isReboot = event => event.controlId === 'west-action' && event.value === 'reboot';
const readAt = (history, id) => history.findLastIndex(event => event.diagnosticId === id);
const observed = (history, ...ids) => ids.every(id => readAt(history, id) >= 0);

function westState(history) {
  const reboot = history.findLastIndex(isReboot);
  const prior = history.slice(0, reboot < 0 ? 0 : reboot);
  const chain = prior.findLast(event => event.controlId === 'west-chain')?.value ?? retiredChain;
  const refreshes = reboot < 0 ? 0 : history.slice(reboot + 1).filter(event => event.diagnosticId === 'west-status').length;
  return { reboot, chain, refreshes, ready: chain === productionChain && refreshes >= 1 };
}

function westStatus(_state, history) {
  const { chain, ready } = westState(history);
  const status = ready ? 'Multi cell Ready (Keep Alive) Secondary'
    : chain === productionChain ? 'Multi cell Unchained(Initial sync 1) Secondary Waiting for Primary'
      : 'Multi cell Unchained(Unchained) Allowed to join as primary';
  return `Home/Status · ${cells.west.ip}\nSystem Information: ${status}`;
}

function memberTable(_state, history) {
  const { ready } = westState(history);
  return [
    'Multi Cell · Base Station Group',
    'RPN     IP Address       IP Status   DECT sync source   DECT property   Base Station Name',
    'RPN00   192.0.2.41       This Unit   —                  Primary         PRIMARY BASE',
    'RPN04   192.0.2.42       Connected   RPN00              Locked          EAST BASE',
    ready ? 'RPN08   192.0.2.43       Connected   RPN00              Locked          WEST BASE'
      : 'WEST BASE has no entry in the production Base Station Group.',
  ].join('\n');
}

function availableCell(location, history) {
  return location !== 'west' || westState(history).ready ? cells[location] : undefined;
}

function lastCall(history) {
  const index = readAt(history, 'dial');
  if (index < 0) return;
  const start = history[index].state.location;
  const sequence = history.filter(event => event.diagnosticId === 'dial').length;
  let cell = availableCell(start, history.slice(0, index));
  const connectedAtStart = Boolean(cell);
  let crossedCorridor = false;
  let loss;
  for (const [offset,event] of history.slice(index + 1).entries()) {
    if (!cell) break;
    if (isReboot(event) && cell === cells.west) {
      cell = undefined;
      loss = 'WEST BASE restarted during the call.';
    } else if (event.controlId === 'location') {
      cell = availableCell(event.value, history.slice(0, index + offset + 2));
      if (event.value === 'corridor') crossedCorridor = true;
      if (!cell) loss = 'The handset left production DECT coverage at the loading door.';
    }
  }
  return { index, start, sequence, cell, connectedAtStart, crossedCorridor, loss };
}

function callPath(_state, history) {
  const call = lastCall(history);
  if (!call) return 'No mobile test call has been placed.';
  if (!call.connectedAtStart) return `Test call #${call.sequence} never started. The handset had no production DECT cell.`;
  if (call.loss) return `Test call #${call.sequence} completed SIP setup and carried two-way RTP when it started. ${call.loss} The original call dropped.`;
  return `Test call #${call.sequence} · SIP call established\nTwo-way RTP live via ${call.cell.name} (${call.cell.ip}). The original call is still active.`;
}

function terminalLocation(state, history) {
  const cell = availableCell(state.location, history);
  return `Extensions · Rover ${caller}\nState: ${cell ? `Present@RPN${cell.rpn}` : 'Detached'}`;
}

function firstReadyStatus(history, reboot) {
  const waiting = history.findIndex((event,index)=>index>reboot && event.diagnosticId==='west-status');
  return waiting < 0 ? -1 : history.findIndex((event,index)=>index>waiting && event.diagnosticId==='west-status');
}

export const dectMulticellSyncLab = lab({
  id: 'dect-multicell-sync', area: 'Mobile voice access', level: 'Professional', kind: 'Incident', minutes: 16,
  title: 'Restore a cordless call handoff at a loading door',
  summary: 'Compare the DECT chain and IP paths, join one replacement DBS210 to the multicell system, and take an active call through the affected area.',
  ticket: 'A warehouse handset can call from the east dispatch bay, but calls drop at the west loading door after a base station replacement. WEST BASE has power and answers on the management network. Restore the west handoff while the reference handset at East keeps working.',
  constraints: [
    'The three DBS210 bases use the same North American radio band, the same voice VLAN, and a surveyed overlap through the corridor. The existing system uses over-the-air DECT synchronization. Base data synchronization and the SIP service are already provisioned.',
    'Compare the System chain ID and Base Station Group with the replacement unit’s Multi Cell and Home/Status pages. Save and Reboot only WEST BASE. After it reboots, refresh Home/Status through initial sync, then verify a Locked secondary in the primary’s Base Station Group.',
    'The existing Servers setting RTP from own base station is Disabled, so the serving base carries RTP. Place a new test call in the east bay, walk through the corridor to the west loading door, and compare the current DECT attachment and audio without redialing.',
  ],
  nodes: [
    node('primary','PRIMARY BASE','DBS210 · Corridor · Production multicell primary',baseModel),
    node('east','EAST BASE','DBS210 · Dispatch bay · Existing locked secondary',baseModel),
    node('west','WEST BASE','DBS210 · Loading door · Replacement secondary',baseModel),
    node('rover','ROVING HANDSET',`Rugged DECT 6825 · Extension ${caller}`,mobileModel),
    node('reference','REFERENCE HANDSET',`DECT 6823 · Extension ${reference} · Stationary East reference`,referenceModel),
    node('access','VOICE ACCESS SWITCH','Existing PoE and Ethernet path for all three bases','c9300'),
    node('voice','SIP SERVICE AND TEST PEER','Existing call control and two-way audio monitor'),
  ],
  links: [
    link('primary','access','Primary base Ethernet and PoE'),
    link('east','access','East base Ethernet and PoE'),
    link('west','access','West base Ethernet and PoE'),
    link('access','voice','Voice VLAN forwarding'),
    link('primary','east','Existing over-the-air synchronization'),
    link('primary','west','Over-the-air synchronization',(_state,history)=>westState(history).ready ? 'up' : 'down'),
    link('reference','east','Reference handset DECT link'),
    {...link('rover','east','East bay DECT'), connected:state=>state.location==='east'},
    {...link('rover','primary','Corridor DECT'), connected:state=>state.location==='corridor'},
    {...link('rover','west','West door DECT',(_state,history)=>westState(history).ready ? 'up' : 'down'), connected:state=>state.location==='west'},
  ],
  controls: [
    control('west-chain','west','Multi Cell · System chain ID',retiredChain,
      option(retiredChain,retiredChain),option(productionChain,productionChain),option('62481','62481')),
    control('west-action','west','Multi Cell · Submit settings','edit',
      option('edit','Continue editing'),option('reboot','Save and Reboot')),
    {...control('location','rover','Move the roving handset','east',
      option('east','East dispatch bay'),option('corridor','Corridor overlap'),option('west','West loading door')),
    blockReason:(state,value)=>state.location!=='corridor' && value!=='corridor' ? 'Walk through the corridor overlap between the east bay and west door.' : undefined},
  ],
  diagnostics: [
    diagnostic('primary-settings','primary','Read Multi Cell settings on the primary',()=>
      `Multi cell system: Enabled\nSystem chain ID: ${productionChain}\nAuto configure DECT sync source tree: Enabled`),
    diagnostic('group','primary','Read Multi Cell · Base Station Group',memberTable),
    diagnostic('extensions','primary',`Read the handset location in Extensions for ${caller}`,terminalLocation),
    diagnostic('west-settings','west','Read the replacement’s Multi Cell settings',(state,history)=>{
      const {chain} = westState(history);
      return `Multi cell system: Enabled\nSystem chain ID: ${chain}${state['west-chain']===chain ? '' : `\nPending field value: ${state['west-chain']}. Choose Save and Reboot to apply it.`}`;
    }),
    diagnostic('west-status','west','Refresh WEST BASE Home/Status',westStatus),
    diagnostic('west-network','access','Check WEST BASE Ethernet, PoE, and voice VLAN',(_state,history)=>{
      const { reboot, refreshes } = westState(history);
      const ip = reboot>=0 && !refreshes ? 'Its management page is restarting.' : `${cells.west.ip} responds on the voice VLAN.`;
      return `The switch grants PoE to WEST BASE and its Ethernet link is up. ${ip}`;
    }),
    diagnostic('dial','rover','Place a new mobile test call',(state,history)=>{
      const number = 1 + history.filter(event=>event.diagnosticId==='dial').length;
      const cell = availableCell(state.location,history);
      return cell ? `Test call #${number} starts from ${cell.name} on extension ${caller}. The peer answers with two-way audio.`
        : `Test call #${number} cannot start. The handset has no production DECT cell at the west door.`;
    }),
    diagnostic('call-path','voice','Read the current mobile call’s SIP and RTP result',callPath),
    diagnostic('reference-call','reference','Place a new stationary reference call',(_state,history)=>{
      const number = 1 + history.filter(event=>event.diagnosticId==='reference-call').length;
      return `Reference call #${number}, extension ${reference}: The handset remains Present@RPN04 on EAST BASE. SIP call setup succeeds and two-way RTP flows via ${cells.east.ip}.`;
    }),
  ],
  checks: [
    check('baseline','Identify the missing multicell branch before the change',(_state,history)=>{
      const firstReboot = history.findIndex(isReboot);
      const before = firstReboot < 0 ? history : history.slice(0,firstReboot);
      const observedCall = readAt(before,'call-path');
      const call = observedCall < 0 ? undefined : lastCall(before.slice(0,observedCall));
      return observed(before,'primary-settings','group','west-settings','west-status','west-network','reference-call')
        && Boolean(call?.start==='east' && call.connectedAtStart && call.crossedCorridor && call.loss);
    },'The west base had a working wired path but a different chain ID. The mobile call started normally and dropped at the west door. The east reference call passed.',
    'Before rebooting, read both bases, the group, and the wired path. Start a mobile call in East, walk through the corridor to West, read the call result, and test the East reference.'),
    check('sync','Verify the replacement joined the production DECT chain',(state,history)=>{
      const {reboot,ready} = westState(history);
      const status = firstReadyStatus(history,reboot);
      return ready && status>=0 && state['west-chain']===productionChain && observed(history.slice(status+1),'group');
    },'WEST BASE is a ready secondary and the primary lists it as Connected and Locked to RPN00.',
    'On WEST BASE, set the primary’s chain ID and use Save and Reboot. Refresh Home/Status through initial sync and read the primary’s Base Station Group.'),
    check('handoff','Keep a new active call through the west door',(state,history)=>{
      const {reboot,ready} = westState(history);
      const status = firstReadyStatus(history,reboot);
      const call = lastCall(history);
      const move = history.findLastIndex(event=>event.controlId==='location');
      return ready && status>=0 && Boolean(call && call.index>status && call.start==='east' && call.crossedCorridor && call.cell===cells.west)
        && state.location==='west' && observed(history.slice(move+1),'call-path','extensions');
    },'The same call stayed active all the way to WEST BASE. The handset appears at RPN08 and two-way RTP continues.',
    'After synchronization, start a new call in East and walk the full route without redialing. At West, read the handset location and the active call result.'),
    check('reference','Verify the east reference handset and wired path after the repair',(_state,history)=>{
      const {reboot,ready} = westState(history);
      const status = firstReadyStatus(history,reboot);
      return ready && status>=0 && observed(history.slice(status+1),'reference-call','west-network');
    },'A fresh call from the east reference handset still has two-way audio. The west base’s PoE and Ethernet path are healthy.',
    'After the west base joins, retest the east reference call and recheck the west Ethernet and PoE path.'),
  ],
  resources: [
    {label:'Cisco DBS210 primary and secondary Multi Cell setup',url:guide+'p685_b_dect-phone-6825-administration-guide_chapter_0101.html'},
    {label:'Cisco DECT Base Station Group, Extensions, and RTP settings',url:guide+'p685_b_dect-phone-6825-administration-guide_chapter_01001.html'},
    {label:'Cisco IP DECT 6800 deployment and handoff coverage',url:'https://www.cisco.com/c/dam/en/us/td/docs/voice_ip_comm/cuipph/MPP/6800-DECT/deployment/CiscoDECT6800DeploymentGuide.pdf'},
    {label:'Cisco DBS210 and North American handset model details',url:'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/ip-dect-6800-series-multiplatform-firmware/ip-dect-6800-series-ds.html'},
  ],
});
