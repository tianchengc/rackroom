import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const stackGuide = 'https://documentation.meraki.com/Switching/MS_-_Switches/Design_and_Configure/Architecture_and_Best_Practices/Switch_Stacks';
const ms150Guide = 'https://documentation.meraki.com/Switching/MS_-_Switches/Product_Information/Overviews_and_Datasheets/MS150_Datasheet';
const powerOn = state => state.power==='on';
const ringClosed = state => state.closingLead==='a2';
const ringActive = state => powerOn(state) && ringClosed(state);
const degraded = state => powerOn(state) && state.closingLead==='parked';

function freshReadings(history,...ids) {
  const latestChange = history.findLastIndex(event=>event.controlId);
  const readings = history.slice(latestChange+1);
  return ids.every(id=>readings.some(event=>event.diagnosticId===id));
}

export const merakiMs150StackLab = lab({
  id:'meraki-ms150-stack-ring',area:'Cloud-managed campus switching',level:'Associate',kind:'Incident',minutes:11,
  title:'Close the missing leg of a Meraki MS150 stack ring',
  summary:'Compare Dashboard membership with the rear stack links, restore the planned ring in 3D, and verify traffic across members.',
  ticket:'The three MS150-24P-4X switches in the shipping pilot rack are online and the cart can reach inventory, but the handover report shows only two stack links. Find the missing connection and restore the complete physical ring before approving the rack for use.',
  constraints:[
    'The approved window permits a brief shutdown of all three pilot members for the rear patch. The separate reference aisle stays in service throughout.',
    'Keep the existing Dashboard stack membership, the two working stack cables, and the SFP+ Ethernet uplink on member A. Use the labeled Meraki MA-CBL-100G-1M stack lead already connected at its member C end.',
  ],
  nodes:[
    node('dashboard','MERAKI DASHBOARD','Switch stacks inventory and physical adjacency view','dashboard'),
    node('a','MS150 MEMBER A','Top switch, active in Dashboard, with the separate SFP+ uplink','ms150-24p-4x'),
    node('b','MS150 MEMBER B','Middle switch with both stack links already in place','ms150-24p-4x'),
    node('c','MS150 MEMBER C','Bottom switch and access port for the shipping cart','ms150-24p-4x'),
    node('cart','SHIPPING CART','Pilot workstation on member C'),
    node('distribution','DISTRIBUTION','Upstream Ethernet connection to the inventory service'),
    node('reference','REFERENCE AISLE','Independent workstation on a separate access switch','ms130'),
  ],
  links:[
    link('dashboard','distribution','Existing path to cloud management'),
    link('distribution','a','Member A SFP+ Ethernet uplink',upIf(powerOn)),
    link('a','b','Stack A port 1 to B port 2',upIf(powerOn)),
    link('b','c','Stack B port 1 to C port 2',upIf(powerOn)),
    link('c','a','Closing stack leg C port 1 to A port 2',upIf(ringActive)),
    link('cart','c','Existing shipping cart access port',upIf(powerOn)),
    link('reference','distribution','Separate reference Ethernet uplink'),
  ],
  controls:[
    {...control('power','a','Pilot stack power','on',
      option('on','Power on the three pilot members'),option('off','Shut down the three pilot members')),
    blockReason:(state,value)=>value==='on' && !ringClosed(state)
      ? 'Complete the rear stack patch while the pilot members are shut down before powering them back on.' : undefined},
    {...patchCable('closingLead','a','C stack port 1 lead · rear end at member A','parked','stack',
      option('parked','P03 · Maintenance parking clip'),option('a2','Member A · rear stack port 2')),
    blockReason:state=>powerOn(state)
      ? 'Use the approved shutdown for the pilot stack before moving the rear stacking lead.' : undefined},
  ],
  diagnostics:[
    diagnostic('membership','dashboard','Compare configured members with the observed stack links',state=>{
      if (!powerOn(state)) return 'The three configured pilot members are offline during the maintenance shutdown. Wait for them to return before assessing current stack links.';
      const observed = ringActive(state) ? 'All three stack connections are present, including C port 1 to A port 2.' :
        'Only A port 1 to B port 2 and B port 1 to C port 2 have links. The closing C-to-A connection is absent.';
      return 'Switch stacks lists A, B, and C with their own management addresses. A is Active and B and C are Members. '+observed;
    }),
    diagnostic('cable-plan','a','Trace the labeled rear cable against the approved ring',state=>{
      const endpoint = {parked:'in maintenance parking clip P03',a2:'seated in member A rear stack port 2'}[state.closingLead] ?? 'unplugged';
      return 'The MA-CBL-100G-1M lead is attached to C stack port 1. The connector at the other end is '+endpoint+'. The ring record assigns that connector to A rear stack port 2.';
    }),
    diagnostic('stack-ports','c','Read both closing-link indicators and neighbor ports',state=>{
      if (!powerOn(state)) return 'The pilot is powered down. Stack link LEDs are off.';
      if (!ringActive(state)) return 'C stack port 1 and A stack port 2 have no active link. The two links through B are up.';
      return 'C stack port 1 and A stack port 2 both show an active link. The two links through B are also up. The three links form the approved ring.';
    }),
    diagnostic('cart-probe','cart','Run a fresh inventory request from member C',state=>{
      if (!powerOn(state)) return 'The shipping cart cannot reach inventory during the pilot shutdown.';
      if (!ringActive(state)) return 'A new inventory request succeeds across the two working stack links through B to the SFP+ uplink on A.';
      return 'A new inventory request succeeds from member C through the restored stack and the Ethernet uplink on A.';
    }),
    diagnostic('reference-probe','reference','Run a fresh inventory request from the reference aisle',()=>
      'The reference aisle gets a new inventory reply through its separate access switch and Ethernet uplink.'),
  ],
  checks:[
    check('baseline','Explain why the reachable stack has a missing ring leg',(_state,history)=>
      ['membership','cable-plan','cart-probe'].every(id=>history.some(event=>event.diagnosticId===id && degraded(event.state))),
      'The original Dashboard view, rear cable trace, and cart probe show three members forwarding through two stack links.',
      'Before changing power or cabling, capture Dashboard membership, trace the closing lead, and test the cart.'),
    check('ring','Verify the repaired rear link and current Dashboard ring', (state,history)=>
      ringActive(state) && freshReadings(history,'membership','stack-ports'),
      'The pilot members are back online and both rear endpoints of the closing cable are active. Dashboard shows all three stack links.',
      'Finish the rear patch during the shutdown, power the pilot back on, and refresh Dashboard and both closing-port readings.'),
    check('services','Verify the restored cart path and separate aisle service',(state,history)=>
      ringActive(state) && freshReadings(history,'cart-probe','reference-probe'),
      'The cart reaches inventory across the restored stack and the separate reference aisle still gets a fresh reply.',
      'Repeat both inventory requests after the pilot returns to service.'),
  ],
  resources:[
    {label:'Cisco Meraki MS150 models, approved stacking leads, and rear port indicators',url:ms150Guide},
    {label:'Cisco Meraki physical switch stacking and the Dashboard stack health view',url:stackGuide},
  ],
});
