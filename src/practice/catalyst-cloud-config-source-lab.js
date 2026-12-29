import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const overview = 'https://documentation.meraki.com/Switching/Cloud_Management_with_IOS_XE/Product_Information/Overviews_and_Datasheets/Cloud_Management_with_IOS_XE_Overview';
const cloudCliGuide = 'https://documentation.meraki.com/Switching/Cloud_Management_with_IOS_XE/Operate_and_Maintain/Cloud_CLI_for_Cloud-Managed_IOS_XE_Switches';
const port = 'GigabitEthernet1/0/5';
const showPort = 'show interfaces ' + port.toLowerCase() + ' switchport';
const cloudReady = state=>state.cloudVlan==='43';
const deviceReady = state=>state.deviceVlan==='25';

const localConsole = {
  label:'Local IOS XE console',hint:showPort,help:showPort,
  privilegedHelp:'write memory',configHelp:'interface '+port,interfaceHelp:'switchport access vlan {25|90}',
  configurationInterface:['gigabitethernet1/0/5','gi1/0/5','g1/0/5'],
  execute(command,mode,api) {
    if (['user','privileged'].includes(mode) && command===showPort) return api.inspect('device-port');
    const vlan = /^switchport access vlan (25|90)$/.exec(command)?.[1];
    if (vlan && mode==='interface') return api.apply('deviceVlan',vlan).text;
    if (command==='write memory' && mode==='privileged') {
      api.apply('startupVlan',api.state().deviceVlan);
      return 'Building configuration... [OK]';
    }
    return '% Command unavailable in this mode. Type ? for help.';
  },
};

const cloudConsole = {
  label:'Read-only Cloud CLI',hint:showPort,
  openSession(hostname,api) {
    return {
      prompt:()=>hostname+'>',
      interpret(command) {
        if (command===showPort) return api.inspect('cloud-port');
        if (command==='?' || command==='help') return showPort;
        return '% Cloud CLI is read-only for this cloud-configuration switch. Use the Dashboard switchport configuration.';
      },
    };
  },
};

export const catalystCloudConfigSourceLab = lab({
  id:'catalyst-cloud-config-source',area:'Cloud-managed campus switching',level:'Professional',kind:'Incident',minutes:12,
  title:'Repair two Catalyst switchports through their actual configuration sources',
  summary:'Compare two online Catalyst switches, then use Dashboard for the cloud-configured switch and local IOS XE for the device-configured switch.',
  ticket:'Two pilot workstations still sit on the staging VLAN after a campus refresh. Dashboard shows both Catalyst 9300 switches online. Find which system owns each switch’s configuration and commission only port Gi1/0/5 on each switch.',
  constraints:[
    'Both switches run qualified IOS XE for Cloud Management with IOS XE. CLOUD-ACCESS uses cloud configuration on a non-template network. DEVICE-ACCESS uses device configuration and has an approved local console session.',
    'CLOUD-ACCESS port Gi1/0/5 belongs in VLAN 43. DEVICE-ACCESS port Gi1/0/5 belongs in VLAN 25. The upstream trunks and DHCP scopes are already provisioned. Preserve the configuration source, all other ports, and Dashboard reachability.',
  ],
  nodes:[
    node('dashboard','MERAKI DASHBOARD','Observes both switches and writes cloud-owned switchport configuration','dashboard'),
    node('cloud','CLOUD-ACCESS','Catalyst 9300 with cloud configuration and read-only Cloud CLI','c9300-48p-m'),
    node('device','DEVICE-ACCESS','Catalyst 9300 with device configuration and an IOS XE console','c9300-48p'),
    node('cloud-client','CLOUD CLOSET CLIENT','Tests the VLAN 43 lease and service reachability'),
    node('device-client','DEVICE CLOSET CLIENT','Tests the VLAN 25 lease and service reachability'),
    node('service','INVENTORY SERVICE','Receives reference and client requests from separate VLANs'),
    node('reference','EXISTING CLIENT','Known-good station on another access port'),
  ],
  links:[
    link('dashboard','cloud','Dashboard-owned configuration and monitoring'),
    link('dashboard','device','Device configuration visibility and monitoring'),
    link('cloud-client','cloud','CLOUD-ACCESS Gi1/0/5 access VLAN',upIf(cloudReady)),
    link('device-client','device','DEVICE-ACCESS Gi1/0/5 access VLAN',upIf(deviceReady)),
    link('cloud','service','Existing routed service path'),
    link('device','service','Existing routed service path'),
    link('reference','service','Independent test from a different switchport'),
  ],
  consoles:{cloud:cloudConsole,device:localConsole},
  controls:[
    control('cloudVlan','dashboard','CLOUD-ACCESS Gi1/0/5 Dashboard access VLAN','90',option('90','VLAN 90 · staging'),option('43','VLAN 43 · assigned client access')),
    {...control('deviceVlan','device','DEVICE-ACCESS Gi1/0/5 running access VLAN','90',option('90','VLAN 90 · staging'),option('25','VLAN 25 · assigned client access')),consoleOnly:true},
    {...control('startupVlan','device','DEVICE-ACCESS Gi1/0/5 saved access VLAN','90',option('90','VLAN 90 · staging'),option('25','VLAN 25 · assigned client access')),consoleOnly:true},
  ],
  diagnostics:[
    diagnostic('config-source','dashboard','Compare the configuration sources in Dashboard',()=>
      'Both switches are online. CLOUD-ACCESS lists Cloud configuration and supports the Dashboard’s switchport editor. DEVICE-ACCESS lists Device configuration; its IOS XE configuration is authoritative and Dashboard shows its observed state.'),
    diagnostic('cloud-port','cloud','Read the effective cloud-owned access port',state=>
      port+' · access VLAN '+state.cloudVlan+'. The configuration source is Cloud. The Cloud CLI can read operational state.'),
    diagnostic('device-port','device','Read the IOS XE running and saved switchport state',state=>
      port+' · running access VLAN '+state.deviceVlan+'; saved access VLAN '+state.startupVlan+'. The configuration source is Device.'),
    diagnostic('cloud-lease','cloud-client','Renew the cloud-side client lease and test inventory',state=>cloudReady(state) ?
      'The client renews into VLAN 43 and receives a fresh inventory reply.' : 'The client remains on staging VLAN 90 and cannot reach inventory.'),
    diagnostic('device-lease','device-client','Renew the device-side client lease and test inventory',state=>deviceReady(state) ?
      'The client renews into VLAN 25 and receives a fresh inventory reply.' : 'The client remains on staging VLAN 90 and cannot reach inventory.'),
    diagnostic('reference','reference','Check the existing client and both management paths',()=>
      'The existing client completes its own inventory request. Both switches still report online with their original configuration sources.'),
  ],
  checks:[
    check('authority','Identify both configuration sources and initial port assignments',(_state,history)=>
      ['config-source','cloud-port','device-port'].every(id=>history.some(event=>
        event.diagnosticId===id && event.state.cloudVlan==='90' && event.state.deviceVlan==='90')),
      'Dashboard shows two operational devices with different configuration sources and both scoped ports initially on staging.',
      'Compare the Dashboard modes and read both initial ports before editing either switch.'),
    check('ports','Verify the cloud assignment and the saved IOS XE assignment',(state,history)=>
      cloudReady(state) && deviceReady(state) && state.startupVlan==='25' && current(history,'cloud-port','device-port'),
      'Dashboard applied VLAN 43 to the cloud-owned port, and the device-owned port uses VLAN 25 in running and saved configuration.',
      'Apply VLAN 43 in Dashboard and VLAN 25 through the local IOS XE console. Save the local change and refresh both port readings.'),
    check('service','Verify both client leases, inventory, and independent connectivity',(state,history)=>
      cloudReady(state) && deviceReady(state) && current(history,'cloud-lease','device-lease','reference'),
      'Both pilot clients receive their assigned service. The independent client and both Dashboard connections still work.',
      'Repeat both lease and application checks and the reference test after the final configuration change.'),
  ],
  resources:[{label:'Cisco Cloud Management with IOS XE configuration sources',url:overview},
    {label:'Cisco Cloud CLI read-only and configuration access',url:cloudCliGuide}],
});

function current(history,...ids) {
  const change = history.findLastIndex(event=>event.controlId);
  return ids.every(id=>history.slice(change+1).some(event=>event.diagnosticId===id));
}
