import { check, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const guide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960cx_3650cx/software/release/15-2_7_e/configuration_guide/b_1527e_consolidated_3560cx_2960cx_cg/b_1527e_consolidated_3560cx_2960cx_cg_chapter_0110.html';
const twoFeeds = state=>state.secondFeed==='upoe';
const hasSecondLink = state=>twoFeeds(state) || state.secondFeed==='poe-plus';
const available = state=>twoFeeds(state) ? 68 : state.secondFeed==='poe-plus' ? 44 : 22;
const phoneWatts = 15.4;
const apWatts = 30;
const apPowered = state=>available(state)>=phoneWatts+apWatts;
const commands = {
  'show env power':'input',
  'show power inline':'budget',
  'show etherchannel summary':'bundle',
};

function observed(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

export const catalyst3560CxUplinkPowerLab = lab({
  id:'catalyst3560cx-uplink-power',area:'Compact campus and building edge',level:'Professional',kind:'Incident',minutes:13,
  title:'Restore PoE pass-through to a room access point',
  summary:'Reconnect a second powered uplink and verify that a fanless Catalyst switch has enough downstream power for its phone and AP.',
  ticket:'The training room phone still works after closet patch maintenance, but the room AP never boots. The room switch gets all its power over Ethernet. Trace the second powered uplink, restore the approved patch, and verify both application paths.',
  constraints:[
    'WS-C3560CX-8PT-S uses Gi0/9 and Gi0/10 as powered-device inputs. Gi0/9 already carries data and Cisco UPOE from the closet. No auxiliary adapter is connected. The Gi0/10 lead is parked at the closet.',
    'The original two-member Layer 2 Port-channel 4 stays in place. The panel has a commissioning jack fed by a 30 W PoE+ source and the approved jack fed by a 60 W UPOE source. Both test attachments carry the same VLANs. Only the panel end of Gi0/10 is in scope.',
    'The phone has a preassigned 15.4 W output reservation. This training AP requires a full 30 W allocation before startup. Record input power, output budget, and both services before changing the patch. Rehearse loss of the restored feed with the same patch and return it to service.',
  ],
  nodes:[
    node('closet','CLOSET PSE','Catalyst 9300 · negotiated UPOE on the working and approved ports','c9300-48u'),
    node('panel','CLOSET PATCH PANEL','Gi0/10 closet end · active UPOE, commissioning PoE+, and parking jacks'),
    node('room','ROOM ACCESS SWITCH','Catalyst WS-C3560CX-8PT-S · two PD inputs and PoE+ endpoint ports','ws-c3560cx-8pt-s'),
    node('phone','ROOM PHONE','Gi0/1 · preassigned 15.4 W output and voice VLAN'),
    node('ap','ROOM AP','Gi0/2 · requires a 30 W output allocation to boot this test AP'),
    node('services','CAMPUS SERVICES','Voice registration and WLAN test service on separate VLANs'),
  ],
  links:[
    link('closet','room','Gi0/9 · working UPOE input and Port-channel 4 member'),
    link('closet','panel','Closet PSE ports to fixed panel jacks'),
    link('panel','room','Gi0/10 · second PD input and Port-channel 4 member',upIf(hasSecondLink)),
    link('room','phone','Gi0/1 · PoE output and voice VLAN'),
    link('room','ap','Gi0/2 · PoE+ output and AP VLAN',upIf(apPowered)),
    link('closet','services','Existing campus voice and WLAN paths'),
  ],
  consoles:{room:{
    label:'Cisco IOS',readOnly:true,hint:'show env power',help:Object.keys(commands).join('\n'),
    execute(command,mode,api) {
      if (Object.hasOwn(commands,command)) {
        if (command==='show env power' && mode!=='privileged') return '% Enter enable to read the input power summary.';
        return api.inspect(commands[command]);
      }
      return '% Command unavailable in this read-only console. Type ? for help.';
    },
  }},
  controls:[
    patchCable('secondFeed','panel','Gi0/10 closet end · copper patch','parked','copper',
      option('parked','PARK · no Ethernet or power'),
      option('poe-plus','P-10 · commissioning trunk · PoE+'),
      option('upoe','P-11 · approved trunk · UPOE')),
  ],
  diagnostics:[
    diagnostic('trace','panel','Trace the Gi0/10 lead and read the jack assignments',state=>{
      const where = {parked:'PARK with no source', 'poe-plus':'P-10 with PoE+', upoe:'P-11 with UPOE'};
      return 'Gi0/9 is on the original powered circuit. Gi0/10 is '+(where[state.secondFeed] ? 'on '+where[state.secondFeed] : 'unplugged')+
        '. P-11 is the approved UPOE source for this room.';
    }),
    diagnostic('input','room','Read the switch’s negotiated input sources',state=>
      'Power Source       Type       Power(w)  Mode\nInput Auxiliary    —          —         Absent\n'+
      '      Gi0/9        UPOE       60        Available\n      Gi0/10       '+
      (twoFeeds(state) ? 'UPOE       60        Available' : hasSecondLink(state) ? 'PoE+       30        Available' : '—          —         Absent')),
    diagnostic('budget','room','Compare available pass-through power and the endpoint allocations',state=>{
      const used = phoneWatts+(apPowered(state) ? apWatts : 0);
      return 'Available: '+available(state).toFixed(1)+' W  Used: '+used.toFixed(1)+' W  Remaining: '+(available(state)-used).toFixed(1)+' W\n'+
        'Interface  Admin   Oper        Power   Device\nGi0/1      static  on          15.4 W  Room phone\n'+
        (apPowered(state) ? 'Gi0/2      auto    on          30.0 W  Room AP' : 'Gi0/2      auto    power-deny   0.0 W  Room AP needs a 30.0 W allocation');
    }),
    diagnostic('bundle','room','Check which links are forwarding in Port-channel 4',state=>
      'Group  Port-channel  Protocol  Ports\n4      Po4(SU)       LACP      Gi0/9(P)  Gi0/10('+
      (hasSecondLink(state) ? 'P' : 'D')+')'),
    diagnostic('call','phone','Place a fresh internal test call',()=>
      'The phone remains powered, registers on the voice VLAN, and completes a new internal call.'),
    diagnostic('wireless','ap','Try a new client association and request the test page',state=>
      apPowered(state) ? 'The AP boots on the allocated power. The test client associates and downloads the campus test page.' :
        'The AP lacks the required output allocation. It stays offline and a new client cannot associate.'),
  ],
  checks:[
    check('baseline','Confirm why the phone works while the AP is offline',(_state,history)=>{
      const firstMove = history.findIndex(event=>event.controlId==='secondFeed');
      return observed(history.slice(0,firstMove<0 ? history.length : firstMove),'trace','input','budget','bundle','call','wireless');
    },'The switch and phone run on Gi0/9. The 22 W output budget cannot fund the AP alongside the phone.',
    'Before changing the panel, trace both sources, read input power, output allocation and bundle state, and test both services.'),
    check('rehearsal','Prove the restored feed supplies the additional power',(_state,history)=>{
      const unplug = history.findIndex(event=>event.controlId==='secondFeed' && event.before==='upoe' && event.value===null);
      if (unplug<0) return false;
      const firstRestore = history.findLastIndex((event,index)=>index<unplug && event.controlId==='secondFeed' && event.value==='upoe');
      const reconnect = history.findIndex((event,index)=>index>unplug && event.controlId==='secondFeed');
      return observed(history.slice(firstRestore+1,unplug),'input','budget','wireless') &&
        observed(history.slice(unplug+1,reconnect<0 ? history.length : reconnect),'budget','call','wireless');
    },'A successful AP test on two UPOE inputs was followed by a phone-only test when Gi0/10 was unplugged.',
    'Restore P-11 and read inputs and output power, then test the AP. Briefly unplug only Gi0/10, reread the budget and retest the phone and AP before restoring the lead.'),
    check('recovery','Leave both powered links in service and verify both applications',(state,history)=>{
      const lastMove = history.findLastIndex(event=>event.controlId==='secondFeed');
      return twoFeeds(state) && observed(history.slice(lastMove+1),'input','budget','bundle','call','wireless');
    },'Both members forward, the downstream budget is 68 W, and a fresh call and WLAN client transaction pass.',
    'Finish on the approved UPOE jack. Refresh the input, budget, bundle, and both service checks.'),
  ],
  resources:[
    {label:'Cisco Catalyst 3560-CX PoE pass-through budgets and show commands',url:guide},
    {label:'Cisco Catalyst 3560-CX and 2960-CX model and power comparison',url:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-3560-cx-series-switches/datasheet-c78-733229.html'},
  ],
});
