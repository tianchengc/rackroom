import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const modeGuide = 'https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus3548/106x/configuration/sys-mgmt/cisco-nexus-3548-switch-nx-os-system-management-configuration-guide-106x/m-configuring-traffic-forwarding-modes.html';
const hardwareGuide = 'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-3548-switch/data_sheet_c78-707001.html';
const modeCommand = 'hardware profile forwarding-mode warp';
const profileCommand = 'show hardware profile forwarding-mode';
const saveCommand = 'copy running-config startup-config';
const active = state => state.forwarding==='warp';
const fresh = (history,...ids) => {
  const recent = history.slice(history.findLastIndex(event => event.controlId)+1);
  return ids.every(id => recent.some(event => event.diagnosticId===id));
};
const modes = [option('normal','Normal'),option('warp','Warp')];

export const nexus3548WarpModeLab = lab({
  id:'nexus-3548-warp-mode-pilot',area:'Installed Nexus 3000 operations',level:'Architect',kind:'Design',minutes:12,
  title:'Qualify a low-latency forwarding profile before a reload',
  summary:'Compare two Nexus 3548s against Warp mode limits, then save and reload the eligible pilot switch and measure its forwarding.',
  ticket:'A market-data replay needs lower switch latency. Two Nexus 3548-XL switches are available. Evaluate their routes, hosts, MAC addresses, and required features against Warp mode. Choose a switch that can meet the requirements with the documented limits. Validate the approved profile and the latency change using the same replay load.',
  constraints:[
    'The shared switch carries production routes across two equal-cost paths. Only the isolated pilot has a reload window. Neither switch may drop required routes or features to fit a forwarding mode.',
    'The pilot must support the planned 3,200 IPv4 unicast routes, 5,800 host entries, and 6,400 MAC entries. Its traffic uses one next hop and does not need the ACL and redirect features excluded by Warp mode.',
    'Use the same offered load before and after the change. The acceptance target is at least 10% lower switch traversal time, no loss in the sample, and no loss on the independent production check.',
  ],
  nodes:[
    node('design','CHANGE DESK','Compare forwarding-table budgets and select a candidate'),
    node('shared','SHARED-3548','Production switch with an ECMP dependency','n3k-c3548p-xl'),
    node('pilot','PILOT-3548','Dedicated Nexus 3548-XL with an approved maintenance window','n3k-c3548p-xl'),
    node('replay','REPLAY HOST','Replays the same input and checks received payloads'),
    node('service','PRODUCTION CLIENT','Independent request on the original shared switch'),
  ],
  links:[
    link('design','pilot','Approved change target',upIf(state => state.target==='pilot')),
    link('design','shared','Read-only dependency review'),
    link('pilot','replay','Isolated measurement path'),
    link('shared','service','Existing shared production path'),
  ],
  consoles:{pilot:{
    label:'NX-OS',hint:profileCommand,help:profileCommand,
    configHelp:modeCommand+'\nno '+modeCommand+'\n'+saveCommand,
    privilegedHelp:saveCommand+'\nreload',
    execute(command,mode,api) {
      const exec = mode==='user' || mode==='privileged';
      if (exec && command===profileCommand) return api.inspect('profile');
      if (mode==='config' && command===modeCommand) return api.apply('running','warp').text;
      if (mode==='config' && command==='no '+modeCommand) return api.apply('running','normal').text;
      if ((mode==='config' || mode==='privileged') && command===saveCommand) {
        return api.apply('startup',api.state().running).text;
      }
      if (mode==='privileged' && command==='reload') {
        const state = api.state();
        if (state.target!=='pilot') return '% The isolated pilot must be selected in the change plan.';
        if (state.running!==state.startup) return '% Save the intended running profile before reloading.';
        const result = api.apply('forwarding',state.startup);
        return result.changed ? result.text+' The simulated switch has completed its reload.' : result.text;
      }
      return '% Command unavailable in this mode. Type ? for help.';
    },
  }},
  controls:[
    control('target','design','Target for the forwarding-profile change','review',
      option('review','Review open · no switch selected'),option('shared','Shared production switch'),option('pilot','Isolated pilot switch')),
    {...control('running','pilot','Configured profile','normal',...modes),consoleOnly:true,
      blockReason:state => state.target==='pilot' ? '' : 'Select the eligible isolated pilot in the change plan first.'},
    {...control('startup','pilot','Saved startup profile','normal',...modes),consoleOnly:true},
    {...control('forwarding','pilot','Active hardware forwarding mode','normal',...modes),consoleOnly:true},
  ],
  diagnostics:[
    diagnostic('limits','design','Compare forwarding-table limits and feature support',() =>
      'Warp mode can use 4,096 unicast route entries, 8,192 host entries, and 8,192 Layer 2 entries. ECMP, port ACLs, egress routed ACLs, and IP redirect are unavailable. The change requires a save and reload.'),
    diagnostic('shared-scale','shared','Read shared switch table use and forwarding dependencies',() =>
      'Projected use is 5,200 unicast routes, 7,400 host entries, and 7,900 MAC entries. Two active equal-cost paths carry the production workload. The route count and ECMP dependency both disqualify Warp mode here.'),
    diagnostic('pilot-scale','pilot','Read pilot projected table use and features',() =>
      'Planned use is 3,200 unicast routes, 5,800 host entries, and 6,400 MAC entries. The isolated replay uses one next hop. It has no policy or redirect dependency excluded by Warp mode.'),
    diagnostic('profile','pilot','Read active, configured, and saved forwarding profiles',state =>
      'forwarding-mode : '+state.forwarding+'\nConfigured profile: '+state.running+'\nSaved startup profile: '+state.startup+
      (active(state) ? '\nHost 8192 · unicast 4096 · multicast 8192 · Layer 2 8192.' : '')),
    diagnostic('replay','replay','Run the fixed-load replay and measure switch latency',state =>
      (active(state) ? 'Sample p99 switch traversal is 238 ns.' : 'Sample p99 switch traversal is 280 ns.')+
      ' All 100,000 expected packets arrive and their payloads match. These measurements are simulated for this ticket.'),
    diagnostic('production','service','Run a new request on the shared production switch',() =>
      'The request succeeds. Both original equal-cost next hops remain active on SHARED-3548 with its normal forwarding profile.'),
  ],
  checks:[
    check('design','Demonstrate that the pilot fits the profile and the shared switch does not', (state,history) =>
      state.target==='pilot' && ['limits','shared-scale','pilot-scale','replay'].every(id => history.some(event =>
        event.diagnosticId===id && event.state.running==='normal' && event.state.forwarding==='normal')),
      'You compared the tables and feature dependencies and established the normal forwarding measurement before the configuration change.',
      'Read both devices, compare the profile limits, measure the original replay, and select the qualified candidate.'),
    check('mode','Confirm the requested profile was saved and is active', (state,history) =>
      active(state) && state.running==='warp' && state.startup==='warp' && fresh(history,'profile'),
      'The active, configured, and startup profiles all report Warp mode after the reload.',
      'Use the pilot console to configure Warp mode, save the profile, reload, and confirm the active hardware mode.'),
    check('traffic','Verify a faster replay and the separate production path', (state,history) =>
      active(state) && fresh(history,'replay','production'),
      'The same replay measures 15% lower simulated switch latency with no lost packets. The production request still succeeds.',
      'After activating the pilot profile, rerun the fixed-load replay and test the shared production path.'),
  ],
  resources:[
    {label:'Cisco Nexus 3548 Warp forwarding mode, limits, and verification',url:modeGuide},
    {label:'Cisco Nexus 3548 and 3524 platform data sheet',url:hardwareGuide},
  ],
});
