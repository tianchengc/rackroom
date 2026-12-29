import { check, control, diagnostic, lab, link, node, option, patchCable } from './define.js';

const stackPowerGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3750x_3560x/software/release/15-2_4_e/configurationguide/b_1524e_consolidated_3750x_3560x_cg/b_1524e_consolidated_3750x_3560x_cg_chapter_01000.html';
const stackHardwareGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3750x_3560x/hardware/installation/guide/3750x_3560x_HIG/HIGINSTL.html';
const switchModel = 'ws-c3750x-48p-s';
const pool = 'powerstack-1';
const supplyWatts = 715;
const fixtureWatts = 30;
const poolOverhead = 35;
const normalAllocation = 1380;
const singleLossCapacity = 2*supplyWatts-poolOverhead;

const allocatedWatts = state => normalAllocation + (state.surveyLead ? fixtureWatts : 0);
const allSupplies = state => state.feed==='present';
const reserveConfigured = state => state.poolMode==='redundant' && !state.surveyLead;
const initialState = state => state.poolMode==='sharing' && Boolean(state.surveyLead) && allSupplies(state);

const readings = {
  'show switch detail':'data-ring',
  'show stack-power':'budget',
  'show stack-power detail':'budget',
  'show env power':'supplies',
  'show environment power':'supplies',
  'show power inline gigabitethernet3/0/24':'survey-poe',
};

function openStackPowerConsole(hostname,api) {
  let mode = 'exec';
  const prompt = ()=>hostname+{exec:'#',config:'(config)#',pool:'(config-stackpower)#'}[mode];
  function interpret(line) {
    const command = line.replace(/\b(?:gi|gigabitethernet)\s*3\/0\/24\b/g,'gigabitethernet3/0/24');
    if (command==='?' || command==='help') {
      if (mode==='exec') return ['configure terminal',...Object.keys(readings)].join('\n');
      const local = mode==='config' ? ['stack-power stack '+pool] : ['mode redundant','mode power-sharing'];
      return [...local,'exit','end',...Object.keys(readings).map(reading=>'do '+reading)].join('\n');
    }
    const read = mode==='exec' ? command : command.startsWith('do ') && command.slice(3);
    if (Object.hasOwn(readings,read)) return api.inspect(readings[read]);
    if (mode==='exec' && ['configure terminal','conf t','config t'].includes(command)) {
      mode = 'config';
      return '';
    }
    if (mode!=='exec' && ['end','exit'].includes(command)) {
      mode = command==='exit' && mode==='pool' ? 'config' : 'exec';
      return '';
    }
    if (mode==='config' && command==='stack-power stack '+pool) {
      mode = 'pool';
      return '';
    }
    if (mode==='pool' && ['mode redundant','mode power-sharing'].includes(command)) {
      const result = api.apply('poolMode',command==='mode redundant' ? 'redundant' : 'sharing');
      return result.changed ? '' : result.text;
    }
    return '% Command outside the approved power stack or current mode. Type ? for help.';
  }
  return {prompt,interpret};
}

function containsReadings(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

function recentReadings(history,...ids) {
  return containsReadings(history.slice(history.findLastIndex(event=>event.controlId)+1),...ids);
}

function validatedOutage(history) {
  const latestPlanChange = history.findLastIndex(event=>['surveyLead','poolMode'].includes(event.controlId));
  const lastLoss = history.findLastIndex(event=>event.controlId==='feed' && event.value==='lost');
  const lastRestore = history.findLastIndex(event=>event.controlId==='feed' && event.value==='present');
  if (lastLoss<=latestPlanChange || lastRestore<=lastLoss) return false;
  const underLoad = history.slice(lastLoss+1,lastRestore).filter(event=>
    event.state && reserveConfigured(event.state) && !allSupplies(event.state));
  return containsReadings(underLoad,'supplies','budget','data-ring','voice','reference-service');
}

export const catalystStackPowerLab = lab({
  id:'catalyst-stackpower-reserve',area:'Installed access stack operations',level:'Professional',kind:'Change',minutes:14,
  title:'Restore a single-supply reserve on a Catalyst StackPower ring',
  summary:'Separate data stacking from pooled power, release a temporary PoE load, and verify service through a simulated supply failure.',
  ticket:'The shipping closet’s three Catalyst 3750-X switches forward normally after a wireless survey, but the power stack was left in power-sharing mode. Restore the planned single-supply reserve and prove that a phone on member 3 can make a new call through the failure rehearsal.',
  constraints:[
    'Both the StackWise Plus data ring and the separately cabled StackPower ring must stay connected. The temporary survey fixture on member 3 Gi3/0/24 has finished its work. Its copper drop to the switch is the only cable authorized for removal.',
    'Leave the rest of the PoE load, supply ratings, power priorities, and all other port settings as found. The single-supply reserve must cover the allocated load and the controller’s measured allowance.',
    'The lab’s test feed replays the loss of member 2 supply A. It does not require extracting a power supply or handling a StackPower connector. Restore the feed after checking service while the fault is active.',
  ],
  nodes:[
    node('switch1','STACK MASTER','Catalyst 3750-X member 1 · IOS console and surviving uplink',switchModel),
    node('switch2','STACK MEMBER 2','Catalyst 3750-X member 2 · supply A is the rehearsal target',switchModel),
    node('switch3','STACK MEMBER 3','Catalyst 3750-X member 3 · production phone and survey port',switchModel),
    node('fixture','SURVEY FIXTURE','Retired 802.3at test load · switch allocates 30 W'),
    node('test-feed','TEST FEED','Single-supply loss replay for member 2 supply A'),
    node('phone','SHIPPING PHONE','Production powered endpoint on member 3'),
    node('call-service','CAMPUS SERVICES','Registered voice service and reference application'),
    node('reference','REFERENCE AISLE','Independent client and access switch outside the pilot'),
  ],
  links:[
    link('switch1','switch2','StackWise Plus data · 1/1 to 2/2'),
    link('switch2','switch3','StackWise Plus data · 2/1 to 3/2'),
    link('switch3','switch1','StackWise Plus data · 3/1 to 1/2'),
    link('switch1','switch2','StackPower · member 1 S-PWR 1 to member 2 S-PWR 2'),
    link('switch2','switch3','StackPower · member 2 S-PWR 1 to member 3 S-PWR 2'),
    link('switch3','switch1','StackPower · member 3 S-PWR 1 to member 1 S-PWR 2'),
    {...link('switch3','fixture','Temporary PoE test drop · Gi3/0/24'),connected:state=>Boolean(state.surveyLead)},
    link('test-feed','switch2','Simulated AC input to supply A only',state=>allSupplies(state) ? 'up' : 'down'),
    link('phone','switch3','Untouched production voice and PoE access port'),
    link('switch1','call-service','Dedicated access uplink to campus services'),
    link('reference','call-service','Independent reference aisle access path'),
  ],
  consoles:{switch1:{label:'IOS',hint:'show stack-power detail',openSession:openStackPowerConsole}},
  controls:[
    {...patchCable('surveyLead','switch3','Retired survey fixture · switch end','socket','copper',
      option('socket','Gi3/0/24 · survey fixture')),
    blockReason:(state,value)=>value!==null && state.poolMode==='redundant'
      ? 'Reconnecting the retired fixture would exceed the approved single-supply budget.' : undefined},
    {...control('poolMode','switch1','Existing StackPower mode','sharing',
      option('sharing','Power sharing'),option('redundant','Redundant')),consoleOnly:true,
    blockReason:(state,value)=>{
      if (!allSupplies(state)) return 'Restore the test feed before changing the pool policy.';
      if (value==='redundant' && allocatedWatts(state)>singleLossCapacity) {
        return 'Rehearsal preflight: current allocation exceeds the single-supply-loss budget. Release the approved temporary load first.';
      }
    }},
    {...control('feed','test-feed','Member 2 supply A · rehearsal','present',
      option('lost','Replay loss of this supply'),option('present','Restore this supply')),
    blockReason:(state,value)=>value==='lost' && !reserveConfigured(state)
      ? 'Release the approved test load and configure the reserve before rehearsing a supply loss.' : undefined},
  ],
  diagnostics:[
    diagnostic('data-ring','switch1','Read the separate StackWise Plus membership and neighbor ports',()=>
      'Switch   Role     State     Port 1 / neighbor   Port 2 / neighbor\n'+
      '*1       Master   Ready     OK / 2              OK / 3\n'+
      ' 2       Member   Ready     OK / 3              OK / 1\n'+
      ' 3       Member   Ready     OK / 1              OK / 2\n'+
      'The three data links form a closed ring.'),
    diagnostic('budget','switch1','Read the StackPower ring, allocated watts, and held reserve',state=>{
      const installed = (allSupplies(state) ? 3 : 2)*supplyWatts;
      const heldSupply = state.poolMode==='redundant' && allSupplies(state) ? supplyWatts : 0;
      const operational = heldSupply ? 'Redundant' : 'Power sharing';
      return 'Power stack name: '+pool+' · Ring, 3 switches, '+(allSupplies(state) ? '3' : '2')+' available supplies.\n'+
        'Configured mode: '+(state.poolMode==='redundant' ? 'Redundant' : 'Power sharing')+
        ' · Operational mode: '+operational+'.\n'+
        'Supply capacity: '+installed+' W · controller allowance: '+poolOverhead+' W · held supply reserve: '+heldSupply+' W.\n'+
        'Allocated: '+allocatedWatts(state)+' W · unused after reserve and allowance: '+
        (installed-heldSupply-poolOverhead-allocatedWatts(state))+' W.'+
        (!allSupplies(state) ? ' The supply reserve is in use.' : '');
    }),
    diagnostic('supplies','switch1','Read supply presence and status independently of the power-stack neighbors',state=>
      'Supply   Rating   State\n'+
      '1A       715 W    OK\n'+
      '2A       715 W    '+(allSupplies(state) ? 'OK' : 'AC input absent in replay')+'\n'+
      '3A       715 W    OK\n'+
      'Other supply bays are empty.'),
    diagnostic('survey-poe','switch1','Read the authorized survey port’s current PoE allocation',state=>
      'Interface   Admin  Oper  Allocated\n'+
      'Gi3/0/24    auto   '+(state.surveyLead ? 'on    30.0 W · survey fixture' : 'off    0.0 W · no powered device')),
    diagnostic('voice','phone','Place a fresh test call from the production phone on member 3',state=>
      'The phone remains powered on its original port. A new call registers bidirectional audio through the master uplink.'+
      (!allSupplies(state) ? ' Supply 2A is still offline.' : '')),
    diagnostic('reference-service','reference','Send a fresh request through the independent reference aisle',()=>
      'A new inventory reply reaches the reference workstation through its separate powered access switch and uplink.'),
  ],
  checks:[
    check('baseline','Identify the missing power reserve while the data ring works',(_state,history)=>
      containsReadings(history.filter(event=>event.state && initialState(event.state)),
        'data-ring','budget','supplies','survey-poe','voice'),
      'StackWise Plus was healthy. StackPower had no dedicated supply reserve, and the 30 W survey fixture put the allocation above the single-loss budget.',
      'Before changing the lead or mode, capture the data ring, power stack, supply inventory, survey allocation, and a fresh phone call.'),
    check('reserve','Verify the retired load is gone and the reserve is rearmed',(state,history)=>
      reserveConfigured(state) && allSupplies(state) && recentReadings(history,'budget','supplies','survey-poe'),
      'The survey drop has zero allocation. With 715 W held in reserve and the controller allowance subtracted, the stack has 15 W of headroom.',
      'Release the approved survey drop, configure the existing power stack for redundancy, and read the budget, supplies, and survey port with all supplies restored.'),
    check('rehearsal','Prove forwarding and power during one supply loss, then restore the feed',(state,history)=>
      reserveConfigured(state) && allSupplies(state) && validatedOutage(history),
      'While supply 2A was unavailable, the power reserve carried the load, all data members remained ready, and the phone and reference checks succeeded. Supply 2A is back.',
      'With the reserve configured, replay loss of supply 2A. Read the supplies, budget, data ring, and both services while the fault is active. Then restore the feed.'),
    check('final-services','Verify both service paths again after the feed is restored',(state,history)=>
      reserveConfigured(state) && allSupplies(state) && validatedOutage(history) &&
      recentReadings(history,'data-ring','voice','reference-service'),
      'Fresh observations confirm the unchanged data ring, production voice call, and independent reference path after recovery.',
      'Complete the rehearsal and refresh the data ring, call test, and independent reference request after restoring power.'),
  ],
  resources:[
    {label:'Cisco Catalyst 3750-X StackPower modes and power allocation',url:stackPowerGuide},
    {label:'Cisco Catalyst 3750-X hardware guide for StackWise and separate StackPower cabling',url:stackHardwareGuide},
    {label:'Cisco Catalyst 3750-X IOS show switch and show stack-power commands',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3750x_3560x/software/release/15-2_4_e/command/reference/CR_3750X/cli2.html'},
  ],
});
