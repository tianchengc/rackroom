import { check, control, diagnostic, healthyIf, lab, link, node, option, upIf } from './define.js';

const dataSheet = 'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-9000-series-switches/nexus9800-series-switches-ds.html';
const replacement = 'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus9000/hw/9800/9808/nx-os/cisco-nexus-9808-nx-os-mode-switch-hardware-installation-guide/replace_chassis_components.html';
const releaseNotes = 'https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus9000/107x/release-notes/cisco-n9000-series-nxos-release-notes-1071F.html';
const fmB = 'N9K-C9808-FM-B';
const restored = state => state.module === 'online' && state.plane && state.fan;
const observed = (history, ...ids) => ids.every(id=>history.some(event=>event.diagnosticId===id));
const afterChange = history => history.slice(history.findLastIndex(event=>event.controlId)+1);
const commands = { 'show inventory':'inventory', 'show module':'modules' };
const moduleStatus = {
  failed:fmB+' · failed, plane isolated',
  empty:'slot empty, plane isolated',
  seated:fmB+' · seated, reload pending',
  online:fmB+' · operational',
};

export const nexus9800FabricLab = lab({
  id:'nexus-9800-fabric-redundancy',area:'Modular Nexus operations',level:'Professional',kind:'Incident',minutes:13,
  title:'Restore the spare fabric plane in a live Nexus 9808 spine',
  summary:'Trace an 800G workload through the internal fabric, replace an isolated fabric module, and verify that the spine can tolerate another fabric-plane loss.',
  ticket:'Fabric module FM3 has failed in a Nexus 9808 carrying storage replication. Seven modules still forward traffic. The failed slot has already been isolated, and the change window covers a like-for-like exchange. Restore the eighth plane and record fresh evidence from both the spine and the workload.',
  constraints:[
    'The chassis is an N9808 on NX-OS 10.7(1)F with matched SUP-Bs and N9K-X9836E-SP2R-O line cards. That 800G design needs seven compatible planes for line rate and eight for 7+1.',
    'Use the authorized spare for FM3 behind fan tray 2. FM4 shares that tray and stays in service. The tray-off maintenance phase is a checkpoint in the simulator. Follow the Cisco cooling limits during physical maintenance.',
    'Restore the tray, bring the replacement module online, and then rejoin its fabric plane. Keep the neighboring plane and both live data links in service.',
  ],
  nodes:[
    node('spine','NEXUS 9808 SPINE','Eight-slot chassis · rear fabric modules and fan trays','n9k-c9808'),
    node('shelf','APPROVED SPARES','Eight-slot FM-B and a look-alike FM-A','n9k-c9808-fm-b'),
    node('peer','FM4 REFERENCE','Healthy internal plane sharing the tray that covers FM3','n9k-c9808-fm-b'),
    node('source','REPLICATION SOURCE','800 GbE ingress through the first OSFP line card','n9k-x9836e-sp2r-o'),
    node('sink','STORAGE SERVICE','800 GbE egress through a different line card','n9k-x9836e-sp2r-o'),
  ],
  links:[
    link('source','spine','800 GbE ingress · line card 1'),
    link('spine','sink','800 GbE egress · line card 2'),
    link('spine','peer','FM4 internal path · independent of FM3'),
    {...link('shelf','spine','FM3 internal plane',upIf(restored)),connected:state=>['seated','online'].includes(state.module)},
    link('source','sink','Replication path · capacity and redundancy',healthyIf(restored)),
  ],
  consoles:{spine:{
    label:'Nexus NX-OS',hint:'show module',help:Object.keys(commands).join('\n'),
    execute(command,mode,api) {
      if (['user','privileged'].includes(mode) && Object.hasOwn(commands,command)) return api.inspect(commands[command]);
      return '% Command unavailable in this mode. Type ? for help.';
    },
  }},
  controls:[
    {...control('fan','spine','Rear fan tray 2',true,option(false,'Remove tray 2 to access FM3'),option(true,'Reinstall tray 2')),
      blockReason:state=>state.plane ? 'The serviced plane is live. Close out the ticket with the tray installed.' : ''},
    {...control('module','spine','FM3 hardware and detection','failed',
      option('failed','Original failed module installed'),option('empty','Remove the isolated or uncommissioned module'),option('seated','Seat N9K-C9808-FM-B'),
      option('wrong','Seat N9K-C9808-FM-A'),option('online','Reload FM3 and wait for operational status')),
      blockReason:(state,target)=>{
        if (target==='failed') return 'The original module is marked failed. Use the approved replacement.';
        if (target==='wrong') return 'The 800G line cards in this chassis require N9K-C9808-FM-B.';
        if (target==='online') return state.fan && state.module==='seated' ? '' : 'Seat the approved module and reinstall tray 2 before advancing the reload.';
        if (state.fan || state.plane) return 'FM3 must stay isolated and fan tray 2 must be removed to access the slot.';
        if (target==='seated' && state.module!=='empty') return 'Remove the old module from FM3 before seating the replacement.';
        return '';
      }},
    {...control('plane','spine','FM3 fabric plane',false,option(false,'Isolated'),option(true,'Rejoin the forwarding fabric')),
      blockReason:(state,enable)=>enable && (state.module!=='online' || !state.fan) ? 'Confirm FM3 is operational and tray 2 is installed before rejoining its plane.' : ''},
  ],
  diagnostics:[
    diagnostic('inventory','spine','Read line cards, installed fabric SKU, and cooling state',state=>
      `N9K-C9808 · NX-OS 10.7(1)F · two N9K-C9800-SUP-B. Both traffic cards are N9K-X9836E-SP2R-O. The other seven fabric slots hold ${fmB}. Fan tray 2: ${state.fan ? 'installed' : 'temporarily removed'}.`),
    diagnostic('modules','spine','Read FM3 module and active fabric-plane state',state=>
      `FM3: ${moduleStatus[state.module]}. Fabric planes forwarding: ${restored(state) ? '8 of 8' : '7 of 8'}. ${restored(state) ? 'The 800G cards have capacity for one fabric-plane failure.' : 'The workload retains line-rate capacity. No spare plane is available.'}`),
    diagnostic('spare','shelf','Compare the spare labels with this chassis and line card',()=>
      'The 800G OSFP cards in this 9808 require the second-generation 9808 FM-B and SUP-B. The FM-A on the shelf belongs to the earlier fabric build. The boxed FM-B is approved and staged.'),
    diagnostic('neighbor','peer','Check the shared tray’s neighboring FM4 plane',()=>
      'FM4 and the other six unaffected planes remain active. The independent fabric health probe across these planes completes cleanly.'),
    diagnostic('workload','sink','Replay an inter-card replication transfer',state=>
      `A fresh transfer completes with both 800 GbE ports up and no lost blocks. ${restored(state) ? 'Eight planes forward and the chassis has recovered 7+1 capacity.' : 'The transfer still works over seven planes. Fabric redundancy remains degraded.'}`),
  ],
  checks:[
    check('preflight','Record the failed slot, compatible spare, and traffic baseline',(_state,history)=>
      observed(history.filter(event=>event.state?.module==='failed' && event.state.fan),'inventory','modules','spare','neighbor','workload'),
    'The baseline shows an isolated FM3, seven working paths, a matching spare, and a successful inter-card transfer.',
    'With the original module and fan tray still in place, record the chassis inventory, module state, spare label, neighbor, and replication baseline.'),
    check('hardware','Verify the replacement and fully installed cooling',(state,history)=>
      restored(state) && observed(afterChange(history),'inventory','modules'),
    'FM3 is operational and forwarding with tray 2 installed. The spine has eight active fabric planes.',
    'Complete the exchange, reinstall the tray, reload the replacement, and rejoin its plane. Refresh the inventory and module state.'),
    check('traffic','Prove redundancy and confirm existing traffic',(state,history)=>
      restored(state) && observed(afterChange(history),'neighbor','workload'),
    'The adjacent FM4 plane still works and a fresh replication transfer passes with 7+1 fabric capacity restored.',
    'After rejoining FM3, repeat the independent FM4 probe and the inter-card replication transfer.'),
  ],
  resources:[{label:'Cisco N9800 chassis and fabric compatibility',url:dataSheet},
    {label:'Cisco N9808 fan tray and fabric module replacement',url:replacement},
    {label:'Cisco NX-OS 10.7(1)F hardware support',url:releaseNotes}],
});
