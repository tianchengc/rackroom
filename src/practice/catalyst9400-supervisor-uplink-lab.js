import { check, control, diagnostic, healthyIf, lab, link, node, option, patchCable } from './define.js';

const activePort = 'Hu3/0/5';
const standbyPort = 'Hu4/0/5';
const inactivePort = 'Hu4/0/7';
const moved = state=>state.uplink==='supported';
const switched = state=>state.supervisor==='slot4';
const interfaceGuide = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9400/software/release/17-12/configuration_guide/int_hw/b_1712_int_and_hw_9400_cg/configuring_interface_characteristics.html';
const releaseNotes = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9400/software/release/17-15/release_notes/ol-17-15-9400.html';
const reads = {
  'show redundancy':'redundancy',
  'show platform software iomd redundancy':'iomd',
  'show interfaces status':'uplinks',
  'show etherchannel summary':'channel',
};

function readAll(history,ids,condition=()=>true) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id && condition(event.state)));
}

function openConsole(hostname,api) {
  let confirming = false;
  return {
    prompt:()=>hostname+'#',
    interpret(command) {
      if (confirming) {
        if (command==='n' || command==='no') {
          confirming=false;
          return 'Switchover cancelled.';
        }
        if (command==='y' || command==='yes') {
          confirming=false;
          return api.apply('supervisor','slot4').text;
        }
        return 'Enter y to confirm or n to cancel the switchover.';
      }
      if (command==='?' || command==='help') return [...Object.keys(reads),'redundancy force-switchover'].join('\n');
      if (Object.hasOwn(reads,command)) return api.inspect(reads[command]);
      if (command==='redundancy force-switchover') {
        if (switched(api.state())) return '% The authorized switchover to slot 4 is already complete.';
        confirming=true;
        return 'Confirm the approved supervisor switchover to slot 4? (y/n)';
      }
      return '% Command unavailable in this maintenance console. Type ? for help.';
    },
  };
}

export const catalyst9400SupervisorUplinkLab = lab({
  id:'catalyst9400-sso-uplink-recovery',area:'Catalyst modular campus operations',level:'Professional',kind:'Change',minutes:15,
  title:'Restore a Catalyst 9400 uplink on the standby supervisor',
  summary:'Find an uplink that can operate in the dual-supervisor port layout, then verify stateful switchover with the restored bundle.',
  ticket:'A Catalyst 9407R now has redundant supervisors, but its distribution EtherChannel has only one bundled link. Restore the intended uplink and carry out the approved supervisor handoff. Verify that the members and two production paths still work with the new active supervisor.',
  constraints:[
    'The C9407R runs IOS XE 17.12 with two C9400X-SUP-2XL modules. Slot 3 begins active and slot 4 is Standby Hot. On both supervisors, the QSFP28 port 5 is in the selected operating group and the SFP28 ports 1–4 are unused. QSFP28 port 7 is inactive with two supervisors.',
    'The slot 4 end of the 100 GbE duplex LC jumper was placed on '+inactivePort+'. The matching supported optics are in the sockets. '+standbyPort+' is preconfigured in LACP Po40 with its peer, and '+activePort+' already forwards. Move only the slot 4 jumper.',
    'After the move, read Po40, both uplink states, SSO, and line-card I/O management daemon (IOMD) readiness. Run a fresh distribution request before executing the approved switchover. The lab runs the switchover and recovery interval as one replay.',
  ],
  nodes:[
    node('chassis','CAMPUS 9407R','Single modular chassis · IOS XE SSO with supervisors in slots 3 and 4','c9407r'),
    node('sup3','SUPERVISOR SLOT 3','C9400X-SUP-2XL · existing operational 100 GbE member','c9400x-sup-2xl'),
    node('sup4','SUPERVISOR SLOT 4','C9400X-SUP-2XL · authorized optical patch point','c9400x-sup-2xl'),
    node('distribution','DISTRIBUTION PEER','Two 100 GbE links terminate in the preconfigured channel','c9500'),
    node('client','ACCESS CLIENT','Fresh application request through the existing distribution link'),
    node('server','INVENTORY SERVICE','Remote application reached through distribution'),
    node('reference','LOCAL CONTROL CLIENT','Unchanged line-card port and local service'),
  ],
  links:[
    link('chassis','sup3','Supervisor slot 3 and in-chassis state synchronization'),
    link('chassis','sup4','Supervisor slot 4 and in-chassis state synchronization'),
    link('sup3','distribution',activePort+' · existing 100 GbE Po40 member'),
    {...link('sup4','distribution',inactivePort+' · inactive in the dual-supervisor layout',()=> 'down'),connected:state=>state.uplink==='inactive'},
    {...link('sup4','distribution',standbyPort+' · restored 100 GbE Po40 member'),connected:moved},
    link('client','chassis','Existing access client VLAN'),
    link('distribution','server','Transit to the inventory API',healthyIf(moved)),
    link('reference','chassis','Separate local application path through access line card'),
  ],
  consoles:{chassis:{label:'IOS XE',hint:'show redundancy',openSession:openConsole}},
  controls:[
    patchCable('uplink','sup4','Slot 4 end of the second distribution jumper','inactive','fiber',
      option('inactive',inactivePort+' · inactive in redundant setup'),option('supported',standbyPort+' · prepared Po40 member')),
    {...control('supervisor','chassis','Active supervisor after the approved rehearsal','slot3',
      option('slot3','Active slot 3'),option('slot4','Active slot 4')),
    consoleOnly:true,blockReason:state=>!moved(state) ? '% Restore and verify the second Po40 member before switching supervisors.' : ''},
  ],
  diagnostics:[
    diagnostic('trace','sup4','Trace the slot 4 jumper and the two module ports',state=>{
      if (!state.uplink) return 'The slot 4 end is unplugged. The distribution peer and slot 3 jumper remain connected.';
      return 'The distribution jumper ends on '+(moved(state) ? standbyPort+', the prepared 100 GbE member.'
        : inactivePort+', the inactive port in the dual-supervisor layout.');
    }),
    diagnostic('uplinks','chassis','Read the selected uplink groups and current link states',state=>
      activePort+' · connected · 100 GbE\n'+standbyPort+' · '+(moved(state) ? 'connected · 100 GbE' : 'notconnect · 100 GbE capable')+
      '\n'+inactivePort+' · inactive · unavailable with two supervisors'),
    diagnostic('channel','chassis','Read which links are bundled in distribution Po40',state=>
      'Group  Port-channel  Protocol  Ports\n40     Po40(SU)      LACP      '+activePort+'(P) '+standbyPort+(moved(state) ? '(P)' : '(D)')),
    diagnostic('redundancy','chassis','Confirm SSO and the current active and standby slots',state=>
      'Configured and operating redundancy mode: SSO\nACTIVE: slot '+(switched(state) ? '4' : '3')+'\nSTANDBY HOT: slot '+(switched(state) ? '3' : '4')),
    diagnostic('iomd','chassis','Verify the line-card I/O management readiness for switchover',()=>
      'Installed line cards: ready\nActive IOMD: ready\nStandby IOMD: ready'),
    diagnostic('client-probe','client','Run a fresh inventory application sample through Po40',state=>
      '20 of 20 simulated HTTPS requests succeeded. '+(switched(state)
        ? 'The sample includes the supervisor handoff and the role recovery interval.' : 'The sample ran through the working distribution bundle.')),
    diagnostic('local-probe','reference','Send a fresh request through the unchanged local access path',()=>
      'The independent local request returns HTTP 200 over its original line-card attachment.'),
  ],
  checks:[
    check('baseline','Distinguish an inactive supervisor port from a failed chassis',(_state,history)=>
      readAll(history,['trace','uplinks','channel'],state=>state.uplink==='inactive'),
      'The chassis and Po40 were forwarding through slot 3. Slot 4’s jumper was on a port unavailable with the redundant supervisors.',
      'Read the initial patch, port status, and distribution bundle before moving the jumper.'),
    check('prepared','Prove both links and both supervisors were ready before the handoff',(state,history)=>{
      const before=history.findLastIndex(event=>event.controlId==='supervisor');
      const readings=before<0 ? history : history.slice(0,before);
      const lastPatch=readings.findLastIndex(event=>event.controlId==='uplink');
      return moved(state) && readAll(readings.slice(lastPatch+1),['trace','uplinks','channel','redundancy','iomd','client-probe'],sample=>moved(sample) && !switched(sample));
    },'Both slots had operational 100 GbE members in Po40. SSO and IOMD were ready and the baseline request succeeded.',
    'Move the slot 4 jumper and record link and bundle health, SSO and IOMD readiness, and a fresh request before initiating switchover.'),
    check('handoff','Verify active slot 4 and both application paths after SSO',(state,history)=>{
      const recent=history.slice(history.findLastIndex(event=>event.controlId)+1);
      return moved(state) && switched(state) && readAll(recent,['redundancy','iomd','uplinks','channel','client-probe','local-probe']);
    },'Slot 4 is active and slot 3 is Standby Hot. Both Po40 links are bundled, the replay’s handoff requests succeeded, and the local service still responds.',
    'Run redundancy force-switchover, confirm it in the console, and refresh redundancy, IOMD, links, bundle, and both requests.'),
  ],
  resources:[
    {label:'Cisco Catalyst 9400 supervisor uplink port groups and interface modes',url:interfaceGuide},
    {label:'Cisco Catalyst 9400 supervisor slot assignments and uplink options',url:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-9400-series-switches/nb-06-cat9400-ser-sup-eng-data-sheet-cte-en.html'},
    {label:'Cisco Catalyst 9400 readiness checks and redundancy force-switchover',url:releaseNotes},
  ],
});
