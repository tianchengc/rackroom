import { check, control, diagnostic, lab, link, node, option as o, patchCable, upIf } from './define.js';

const supervisorReady = state => state.redundancy === 'hot';
const chassisForwarding = state => state.failure !== 'active-supervisor' || supervisorReady(state);
const memberA = state => chassisForwarding(state) && state.failure !== 'slot-1';
const memberB = state => chassisForwarding(state) && state.blueLead !== null &&
  (state.blueLead === 'slot-2' || state.failure !== 'slot-1');
const reachable = state => memberA(state) || memberB(state);

function observationAfterStaging(history,id,condition) {
  const staged = history.findLastIndex(event => ['blueLead','redundancy'].includes(event.controlId));
  return history.slice(staged+1).some(event => event.diagnosticId === id && condition(event.state));
}

export const chassisLab = lab({
  id:'chassis-uplink-failover',area:'Campus switching',title:'Move a core uplink to a second line card',
  summary:'Move a fiber lead between Catalyst 9606R slots and prove forwarding through two separate maintenance events.',
  ticket:'Both members of the building uplink bundle land on slot 1 of CORE-1. Keep member A in place and move member B to the preconfigured slot 2 port. Verify that the campus service stays reachable during a simulated card outage and a separate active-supervisor switchover.',
  constraints:[
    'Member A must stay connected while you move the blue lead.',
    'Confirm a hot standby before simulating a supervisor switchover.',
    'Observe reachability during each event. Restore normal operation before handing back the network.',
  ],
  level:'Professional',kind:'Change',minutes:12,
  nodes:[
    node('core','CORE-1','Catalyst 9606R modular core switch'),
    node('dist','DIST-1','Building distribution switch'),
    node('client','TEST-CLIENT','Building workstation'),
    node('service','CAMPUS-APP','Campus application server'),
  ],
  links:[
    link('client','dist','Building access path'),
    link('dist','core','Member A · slot 1',upIf(memberA)),
    {...link('dist','core','Member B · slot 1',upIf(memberB)),connected:state => state.blueLead==='slot-1'},
    {...link('dist','core','Member B · slot 2',upIf(memberB)),connected:state => state.blueLead==='slot-2'},
    link('core','service','Service network',upIf(chassisForwarding)),
  ],
  controls:[
    patchCable('blueLead','core','Blue fiber lead · member B','slot-1','fiber',
      o('slot-1','Slot 1 port B'),o('slot-2','Slot 2 port B')),
    control('redundancy','core','Supervisor readiness','cold',
      o('cold','Standby not synchronized'),o('hot','Compatible pair with SSO standby hot')),
    control('failure','core','Maintenance event','normal',
      o('normal','Normal operation'),o('slot-1','Take slot 1 out of service'),
      o('active-supervisor','Initiate active-supervisor switchover')),
  ],
  diagnostics:[
    diagnostic('hardware','core','Read card, supervisor, and bundle state',state => {
      const leads = state.blueLead === null ? 'unplugged' : 'connected to ' + state.blueLead.replace('-',' ');
      const redundancy = supervisorReady(state) ? 'SSO standby hot' : 'standby not synchronized';
      return 'Member A is physically connected to slot 1. Member B is ' + leads +
        '. Supervisor mode: ' + redundancy + '. Forwarding member count: ' + (Number(memberA(state))+Number(memberB(state))) + '.';
    }),
    diagnostic('service-probe','client','Ping the campus application during the event',state => {
      if (!reachable(state)) return 'The campus application did not reply during this event.';
      const member = memberA(state) && memberB(state) ? 'both bundle members available'
        : memberA(state) ? 'only member A available' : 'only member B available';
      return 'The campus application replied with ' + member + '.';
    }),
  ],
  checks:[
    check('distributed','Confirm that both members forward on different slots',
      state => state.blueLead==='slot-2' && state.failure==='normal' && memberA(state) && memberB(state),
      'Members A and B are active on different line cards.',
      'Restore normal operation and land member B on the preconfigured slot 2 interface.'),
    check('card-failure','Show service continuity during the slot 1 outage',
      (state,history) => observationAfterStaging(history,'service-probe',snapshot => snapshot.failure==='slot-1' && snapshot.blueLead==='slot-2' && reachable(snapshot)),
      'The test client reached the service through slot 2 while slot 1 was down.',
      'Take slot 1 out of service and run the client probe with member B forwarding through slot 2.'),
    check('supervisor-failure','Show service continuity during the active-supervisor switchover',
      (state,history) => supervisorReady(state) && observationAfterStaging(history,'service-probe',
        snapshot => snapshot.failure==='active-supervisor' && supervisorReady(snapshot) && reachable(snapshot)),
      'The test client reached the service through the simulated SSO event.',
      'Stage the hot standby, trigger a supervisor switchover, and run the client probe while the event is active.'),
  ],
  resources:[
    {label:'Cisco Catalyst 9600 hardware overview',url:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9600/hardware/install/b_9600_hig/b_9600_hig_chapter_01.html'},
    {label:'Cisco campus design guide for link and supervisor redundancy',url:'https://www.cisco.com/c/en/us/td/docs/solutions/CVD/Campus/cisco-campus-lan-wlan-design-guide.html'},
  ],
});
