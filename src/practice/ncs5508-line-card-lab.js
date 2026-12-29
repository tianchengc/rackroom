import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const hardware = 'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5500/hardware-install/b-ncs5500-hardware-installation-guide/b-ncs5500-hardware-install-guide_chapter_01.html';
const lineCards = 'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-5500-series/datasheet-c78-742016.html';
const ready = state=>state.plan==='lab-5508' && state.card==='ready' && state.lead==='pilot';

export const ncs5508LineCardLab = lab({
  id:'ncs5508-gen2-card-staging',area:'Provider routing operations',level:'Architect',kind:'Design',minutes:11,
  title:'Stage a 400G NCS 5700 line card in a compatible NCS 5500 chassis',
  summary:'Compare the chassis size, fabric and fan generation, and line-card support before turning up an isolated handoff.',
  ticket:'The provider lab needs to qualify a new native 400 GbE handoff on an NC57-18DD-SE line card. Three candidate chassis are available. Select a supported chassis and verify the staged circuit before moving anything on the existing production NCS 5508.',
  constraints:[
    'Pick a chassis and installed fabric and fan combination that Cisco supports for the exact NC57-18DD-SE card. Use the prevalidated IOS XR image and optics in this exercise.',
    'The production NCS 5508 has first-generation fabrics and serves existing links. Do not convert those fabrics or move the production service in this qualification ticket.',
  ],
  nodes:[
    node('inventory','CHASSIS INVENTORY','Recorded fabric and fan generations and empty qualification slots','ncs-5508-sys'),
    node('card','NC57-18DD-SE','Staged 400 GbE line card awaiting a qualified chassis slot','nc57-18dd-se'),
    node('staging','LAB PATCH PANEL','Isolated staged shelf with the designated 400 GbE pilot handoff'),
    node('pilot','PILOT ENDPOINT','Runs new bidirectional forwarding and counter checks'),
    node('live','PRODUCTION REFERENCE','Existing service uses an unrelated line card on the live NCS 5508','ncs-5508-sys'),
    node('customer','EXISTING CUSTOMER','Runs a reference request on the established production circuit'),
  ],
  links:[
    link('inventory','card','Chassis generation and line-card fit decision'),
    link('card','staging','Qualified slot and 400 GbE pilot port',upIf(ready)),
    link('staging','pilot','Designated qualification circuit',upIf(ready)),
    link('customer','live','Independent production reference circuit'),
  ],
  controls:[
    {...control('plan','inventory','Proposed line-card destination','unselected',
      option('unselected','Choose a candidate'),option('live-5508','Production 5508 with Gen 1 fabrics'),
      option('lab-5504','Lab 5504 with matching Gen 2 fabrics and fans'),option('lab-5508','Lab 5508 with matching Gen 2 fabrics and fans')),
    blockReason:state=>state.card==='ready' ? 'Unstage the pilot card before changing its proposed chassis.' : undefined},
    {...control('card','card','Qualification line-card state','unstaged',
      option('unstaged','Unstaged card'),option('ready','Stage the card in the selected empty slot')),
    blockReason(state,value) {
      if (value==='ready' && state.plan!=='lab-5508') return 'Review the exact line-card compatibility before staging in the proposed chassis.';
      if (value==='unstaged' && state.lead==='pilot') return 'Unplug the pilot lead before removing the staged card.';
    }},
    patchCable('lead','staging','Isolated 400 GbE qualification lead','parked','fiber',
      option('parked','P01 · Test fiber park'),option('pilot','Lab slot 3 port 0 · 400 GbE pilot')),
  ],
  diagnostics:[
    diagnostic('hardware','inventory','Read candidate chassis and rear fabric inventory',()=>
      'Production is an NCS 5508 with first-generation fabric cards. The staged 5504 and 5508 both have their matching second-generation fabric and FAN2 hardware. Staged 5508 has an empty slot 3.'),
    diagnostic('compatibility','card','Compare the exact line-card matrix with the proposal',state=>{
      const details = {
        unselected:'Select a staging chassis before loading the card.',
        'live-5508':'The production 5508 is the right chassis size, but its Gen 1 fabrics do not support this NC57 card.',
        'lab-5504':'The staged 5504 has Gen 2 fabric and fan trays, but the NC57-18DD-SE is documented for supported Gen 2 5508 or 5516 chassis.',
        'lab-5508':'The staged 5508 has NC55-5508-FC2 cards, matching NC55-5508-FAN2 trays, and the approved release for the NC57-18DD-SE.',
      };
      return details[state.plan];
    }),
    diagnostic('card-state','card','Read the staged card and active 400 GbE port',state=>ready(state) ?
      'The NC57-18DD-SE is operational in staging location 0/3/CPU0. Port 0 of that card reports a native 400 GbE link on the pilot.' :
      state.card==='ready' ? 'The NC57-18DD-SE is online in the lab 5508. The assigned 400 GbE port still lacks the connected pilot lead.' :
        'No qualification card is online in the selected chassis.'),
    diagnostic('pilot-flow','pilot','Test the isolated 400 GbE forwarding path',state=>ready(state) ?
      'The qualification flow succeeds in both directions on the staged 400 GbE port. Receive and transmit counters advance without new uncorrectable blocks.' :
      'The pilot has no bidirectional path through the staged card.'),
    diagnostic('prod-flow','customer','Run an independent check on the production chassis',()=>
      'The existing production service returns a fresh reply through its original card. Its chassis fabric inventory and forwarding path did not change.'),
  ],
  checks:[
    check('compatibility','Review the chassis inventory and select the supported NC57 build',(state,history)=>
      state.plan==='lab-5508' && history.some(event=>event.diagnosticId==='hardware') &&
        history.some(event=>event.diagnosticId==='compatibility' && event.state.plan==='lab-5508' && event.state.card==='unstaged'),
      'The staged 5508 was reviewed against the exact card matrix before the card was brought online.',
      'Read the chassis inventory and the exact compatibility check for your selected plan before staging the card.'),
    check('staging','Verify an operational card and native 400 GbE handoff',(state,history)=>
      ready(state) && fresh(history,'card-state'),
      'The card is operational in the supported chassis and its native 400 GbE pilot port is up.',
      'Stage the card in the compatible lab chassis, connect the pilot lead, and recheck the installed card and port.'),
    check('traffic','Verify pilot forwarding and unchanged production service',(state,history)=>
      ready(state) && fresh(history,'pilot-flow','prod-flow'),
      'The qualification flow passes both directions and the separate production path still works.',
      'Repeat both pilot and production probes after the final change.'),
  ],
  resources:[{label:'Cisco NCS 5700 line-card and chassis compatibility tables',url:lineCards},
    {label:'Cisco NCS 5500 modular chassis and fabric installation guide',url:hardware}],
});

function fresh(history,...ids) {
  const after = history.slice(history.findLastIndex(event=>event.controlId)+1);
  return ids.every(id=>after.some(event=>event.diagnosticId===id));
}
