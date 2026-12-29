import { mobileCoreSupportRows } from './support-wireless.js';
import { observabilitySupport } from './support-compute.js';

export const officialCatalog = 'https://www.cisco.com/site/us/en/products/index.html';
export const officialSeriesIndex = 'https://www.cisco.com/c/en/us/products/a-to-z-series-index.html';

const cisco = 'https://www.cisco.com';
const products = cisco + '/site/us/en/products';
const meraki = 'https://meraki.cisco.com/products';
const source = (path) => path.startsWith('https:') ? path : products + path;

const access = ['Workstation or AP', 'Access switch', 'Distribution switch', 'Application'];
const campus = ['Access switch', 'Distribution or core', 'WAN edge or data center'];
const branch = ['Branch LAN', 'WAN edge', 'ISP or private WAN', 'Hub or cloud'];
const wireless = ['Wi-Fi client', 'Access point', 'Access switch', 'LAN or controller'];
const fabric = ['Server', 'Leaf switch', 'Spine switch', 'Destination leaf', 'Workload'];
const storage = ['Server HBA', 'SAN switch', 'Storage target'];
const edge = ['User or host', 'Firewall', 'Protected zone'];
const core = ['Customer edge', 'Provider edge', 'Provider core', 'Peer network'];

const copper = ['Ethernet access', 'RJ-45', 'Connect a workstation, phone, or AP. A switchport typically belongs to one access VLAN. PoE-capable variants can also power endpoints.'];
const optic = ['Fiber uplink', 'SFP or QSFP', 'Use compatible optics and fiber, or a supported direct-attach cable, to reach another switch or router. Check form factor, speed, reach, and link budget on both ends.'];
const management = ['Out-of-band management', 'Management Ethernet', 'Connect to a separate management network so engineers can administer the device even when data-plane paths are down. Availability and placement vary by model.'];
const localConsole = ['Local console', 'Serial or USB', 'Connect a laptop with a console cable for initial setup and recovery. A console port does not carry Ethernet traffic.'];
const power = ['Power supply', 'AC or DC input', 'Connect to the power feed specified for the platform. With redundant supplies, independent feeds reduce the risk of a common power failure.'];
const lan = ['LAN interface', 'Ethernet', 'Connect the internal switch or downstream network. This interface faces users and applications inside the site.'];
const wan = ['WAN interface', 'Ethernet handoff', 'Connect to the provider handoff. Compare link status, addressing, routing, and provider circuit health when a site loses connectivity.'];
const poe = ['Wired backhaul', 'PoE Ethernet', 'Connect the AP to a compatible PoE switch. The Ethernet uplink carries data and can deliver power over the same cable.'];
const radio = ['Wireless radio', '802.11 Wi-Fi', 'Clients join an SSID over the air. The AP bridges or tunnels traffic according to how the WLAN was deployed.'];
const fc = ['Storage fabric port', 'Fibre Channel optic', 'Connect a host HBA or storage array to the SAN. Fibre Channel switch zoning controls which endpoints can communicate.'];
const service = (name, type, description) => [name,type,description];

const rackProfiles = {
  access: [copper,optic,localConsole,power],
  aggregation: [optic,localConsole,management,power],
  routing: [lan,wan,management,power],
  fabric: [['Server-facing port','Ethernet NIC link','Connect a server NIC or fabric interconnect to a data-center leaf. The endpoint can carry several VLANs over an Ethernet trunk.'],optic,management,power],
  storage: [fc,['Inter-switch link','Fibre Channel ISL','Connect SAN switches to extend a Fibre Channel fabric. A resilient design typically maintains two independent fabrics.'],management,power],
  wan: [wan,optic,management,power],
  firewall: [['Inside interface','Trust zone','Connect to an internal zone. A stateful firewall tracks allowed sessions and applies policy between interfaces or zones.'],['Outside interface','WAN or untrusted zone','Connect to the upstream network. Inspect policy, routing, NAT, and return traffic when investigating blocked flows.'],management,power],
  controller: [['AP control path','CAPWAP over IP','APs discover the controller and establish control connectivity over a routed network. This is a logical relationship rather than a direct cable from each AP.'],optic,management,power],
  server: [['Data network adapter','Ethernet NIC or VIC','Connect the host to a top-of-rack switch or UCS Fabric Interconnect. Workloads use these links to reach the rest of the data center.'],['Storage and fabric','Ethernet or Fibre Channel','A deployment can separate storage from application traffic. Verify the host adapter, switch, and storage protocol together.'],management,power],
  industrial: [['Machine Ethernet','Industrial copper','Connect a PLC, sensor gateway, or cell switch. Confirm the physical environment and device enclosure requirements.'],optic,localConsole,power],
  industrialRouter: [lan,wan,['Cellular connection','External antenna or cellular module','Connect an approved antenna system. Cellular can be the primary WAN, a backup, or out-of-band access depending on the design.'],power],
  optical: [['Client link','Ethernet client optic','Connect the router, switch, or client system supplying traffic for transport.'],['Line link','Coherent optical wavelength','Send a wavelength over the optical span. Match the optical design, loss budget, and operational compatibility at both ends.'],management,power],
};

function family(id, name, role, layout, interfaces, path, link, entries) {
  return {
    id, name, role, layout, interfaces: Array.isArray(interfaces) ? interfaces : rackProfiles[interfaces],
    path, link: source(link),
    products: entries.map(entry => {
      if (!Array.isArray(entry)) return entry;
      const [id, name, purpose, variant, interfaces] = entry;
      return {id, name, purpose, variant, interfaces};
    }),
  };
}
function domain(id, name, problem, families) {
  return {id, name, problem, families};
}

function splunkSupportProduct(slug,name) {
  const id = 'support-observability-' + slug;
  const {layout,purpose,interfaces,path,url} = observabilitySupport.rows.find(row=>row.id===id);
  return {id,name,variant:layout,purpose,interfaces,path,source:url};
}

const mobileCoreProducts = mobileCoreSupportRows.map(({id,name,purpose,layout,interfaces,path,url})=>
  ({id,name,purpose,variant:layout,interfaces,path,source:url}));
const lteSoftware = new Set([
  'support-wireless-ultra-cloud-core-serving-gateway-function',
  'support-wireless-virtual-packet-core',
]);

export const domains = [
  domain('campus','Campus & branch','Connect employees, offices, and WAN services.', [
    family('catalyst-switching','Catalyst campus switching','Access, distribution, or core switching','switch','access',access,'/networking/switches/catalyst-9000-switches/index.html',[
      ['c9200','Catalyst 9200 Series','Connect office endpoints at the access layer. Think of it as the first wired hop for desks, phones, and APs.'],
      ['c9200cx','Catalyst 9200CX','Use compact access switching in constrained or quiet spaces, such as a room or a small branch.','compact'],
      ['c9300','Catalyst 9300 Series','Build a stackable campus access layer and uplink it to distribution. Configure user VLANs, PoE endpoints, and access policy here.'],
      {id:'c9300-uplink-modules',name:'Catalyst 9300 and 9300X uplink modules',variant:'switch',
        purpose:'Choose the front uplink module that matches the host switch, Ethernet speed, media, and port count. Compare the C9300 and C9300X options before cabling a redundant path.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/hardware/install/b_c9300_hig/Installing-a-network-module.html',
        path:['Switch forwarding hardware','Front network module bay','Uplink ports','Peer switch or router'],interfaces:[
          ['Network module bay','Host and module compatibility','Check the exact switch model and software release. C9300L and C9300LM switches use fixed uplinks.'],
          ['Uplink ports','Copper or pluggable Ethernet optics','Match the connector, speed, cable or optic, and the peer configuration on both ends.'],
          ['Member interfaces','Independent links or EtherChannel','Identify which physical interfaces connect to a common peer. Verify each member and the resulting logical link.'],
        ]},
      ['c9400','Catalyst 9400 Series','Consolidate campus access links into a modular chassis. Line cards, supervisors, and power feed design matter for resilience.','chassis'],
      {id:'c9400-modules',name:'Catalyst 9400 supervisors and line cards',variant:'switch',
        purpose:'Choose the card that matches the campus attachment. Compare supervisor uplink groups, optical speeds, copper rates, and the power standard each line card can negotiate.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9400/hardware/sw_mod_install/b-c9400-mod-note.html',
        path:['Campus endpoint or peer','Supervisor uplink or installed line card','Catalyst 9400 forwarding fabric','Campus service'],interfaces:[
          ['Supervisor engine','Control plane, uplinks, and separate management','Check the supervisor model, slot pair, supported uplink groups, and standby readiness before moving a trunk.'],
          ['Access line card','Copper or optical Ethernet','Identify each bank’s supported speed and the type of network attached. Assess the system power budget independently of the card’s capabilities.'],
          ['Powered endpoint','Cisco UPOE or IEEE 802.3bt by card','Confirm the card’s operating mode and the endpoint’s required power standard. A supported mode change can restart the affected card.'],
        ]},
      ['c9500','Catalyst 9500 Series','Aggregate access switches or form a campus core using a fixed platform. Expect more fiber-facing links than desk-facing copper.','aggregation'],
      ['c9600','Catalyst 9600 Series','Aggregate large campus networks in a modular core chassis. This is where many distribution or building uplinks converge.','coreChassis'],
      {id:'c9600-modules',name:'Catalyst 9600 supervisors and line cards',variant:'aggregation',
        purpose:'Match the installed supervisor to the core line-card layout. Inspect optics, sharing rules for adjacent ports, and the interfaces used by interchassis redundancy.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9600/hardware/install/b-c9600-lc-installation-note.html',
        path:['Campus distribution peer','Core line-card optic','Catalyst 9600 forwarding fabric','Campus or WAN border'],interfaces:[
          ['Supervisor engine','Control, forwarding, and management resources','Confirm the line card’s compatibility with the exact installed supervisor. Keep local management separate from data paths.'],
          ['Core Ethernet bank','SFP-family or QSFP-family interfaces','Match media, lane rate, and port-group rules before commissioning a higher-speed peer. Check the status of any neighboring interface that shares a group.'],
          ['Interchassis circuit','StackWise Virtual Link and direct Fast Hello','Trace the data-carrying interchassis members and the separate dual-active detection protection to their configured peer ports.'],
        ]},
    ]),
    family('installed-catalyst-access','Installed Catalyst access stacks','StackWise campus switches, power sharing, and uplink options','switch','access',access,
      'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3850/hardware/installation/guide/b_c3850_hig/m_prod_over.html',[
      {id:'c3750',name:'Catalyst 3750, 3750G, and 3750-E Series',variant:'switch',
        purpose:'Identify fixed interfaces and physical data-stack connections on installed Catalyst switches. Compare the original Fast Ethernet and Gigabit models with the 3750-E uplink options.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3750/hardware/installation/guide/3750hig/HIGOVERV.html',
        path:['Wired endpoint','Assigned stack member interface','StackWise data path or local uplink','Campus network'],
        interfaces:[
          ['Endpoint ports','Model-specific Fast Ethernet, Gigabit, and PoE','Use the exact switch model and port label to check speed and available power.'],
          ['Optical uplinks','Model-specific SFP or 3750-E X2 and compatible adapters','Identify the native cage and any inserted converter before selecting optics or repatching the uplink.'],
          ['Data stack connectors','StackWise or StackWise Plus according to model','Trace the physical neighbors and verify the logical member number associated with the endpoint’s switch port.'],
        ]},
      {id:'c3750x',name:'Catalyst 3750-X Series',variant:'switch',
        purpose:'Connect wired and powered clients to a campus access stack. Inspect the separate StackWise Plus data path, StackPower sharing links, and removable front network modules.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3750x_3560x/hardware/installation/guide/3750x_3560x_HIG/HIGOVERV.html',
        path:['Endpoint','Member access interface','Local uplink or StackWise data ring','Campus service'],
        interfaces:[
          ['Access and network module','Model-specific Ethernet and PoE, plus interchangeable uplinks','Match the switch and module to the endpoint speed, power, and upstream media requirements.'],
          ['StackWise Plus connectors','Dedicated data links between stack members','Check the stack topology and member state from the active switch before moving interface policy.'],
          ['StackPower connectors and supplies','Separate links that share power','Trace the power pool independently. Verify supply status, allocated draw, and usable reserve before losing a feed.'],
        ]},
      {id:'c3750x-modules',name:'Catalyst 3750-X uplink modules',variant:'embedded',
        purpose:'Identify which front network module occupies the switch bay and the media that its cages accept.',
        source:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-3560-x-series-switches/data_sheet_c78-584733.html',
        path:['Catalyst 3750-X network module bay','Qualified copper or optical port','Upstream switch'],
        interfaces:[
          ['Front panel','Module-specific SFP, SFP+, or copper interfaces','Check the supported port combinations, media and service hardware before selecting cables.'],
          ['Internal module interface','Mates with the documented front bay','Review the chassis and software support matrix. Use the supplied cover when the bay is empty.'],
        ]},
      {id:'c3650',name:'Catalyst 3650 Series',variant:'switch',
        purpose:'Connect access devices through a fixed-uplink IOS XE switch. Compare uplink speeds, PoE options, and the rear StackWise-160 adapter positions.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3650/hardware/installation/guide/Cat3650hig_book/HIGOVERV.html',
        path:['Wired client or AP','Stack member access port','Fixed uplink or StackWise-160 data path','Campus service'],
        interfaces:[
          ['Endpoint ports','Model-specific copper Ethernet and PoE','Check access link rate, powered-device requirements, and supported supply combinations.'],
          ['Fixed optical uplinks','Model-specific SFP, SFP+, or QSFP+ banks','Use the exact chassis and port to determine the usable optics and link rate.'],
          ['StackWise-160 ports','Rear data stack connections on supported models','Verify the installed adapters and physical topology. A healthy stack cable does not establish software compatibility for a newly joined member.'],
        ]},
      {id:'c3850',name:'Catalyst 3850 Series',variant:'switch',
        purpose:'Operate a campus switch or a supported StackWise-480 stack. Compare fixed and modular uplinks, the separate StackPower connections on supported models, and the member number used by each interface.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3850/hardware/installation/guide/b_c3850_hig/m_prod_over.html',
        path:['Wired or optical client','Member-numbered interface','StackWise-480 forwarding to an uplink','Campus network'],
        interfaces:[
          ['Endpoint and uplink ports','Model-specific copper and optical Ethernet','Use the exact switch and network module to check port mode, PoE, and connector compatibility.'],
          ['StackWise-480 ports','Dedicated data connections on supported chassis','Confirm the physical ring, assigned member number, and saved interface configuration when replacing a switch.'],
          ['StackPower and field-replaceable supplies','Model-specific power pool and local inputs','Trace supply and power-sharing status separately from the data stack. Inspect the airflow direction before substituting a supply.'],
        ]},
      {id:'c3850-modules',name:'Catalyst 3650 stack adapters and 3850 uplink modules',variant:'embedded',
        purpose:'Match a network module or stack adapter to its intended connection and host switch. Inspect customer-facing uplink cages separately from internal or stack-facing connectors.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3850/hardware/installation/guide/b_c3850_hig/m_prod_over.html',
        path:['Compatible host switch','Installed bay or adapter position','External Ethernet optic or stack cable','Peer switch'],
        interfaces:[
          ['Ethernet network modules','Model-specific SFP, SFP+, or QSFP+ ports','Check the compatibility table for the chassis and required port speed. Network module support varies across the series.'],
          ['3650 StackWise adapters','Dedicated rear stack hardware on supported 3650 chassis','Identify the adapter, uncovered connection, and matching cable before connecting a member.'],
        ]},
    ]),
    family('installed-catalyst-distribution','Installed Catalyst 4500 distribution','Modular campus switching and fixed 10 GbE aggregation','switch','access',access,
      'https://www.cisco.com/c/en/us/support/switches/catalyst-4500-series-switches/series.html',[
      {id:'c4500',name:'Catalyst 4500 and 4500-E Series',variant:'chassis',
        purpose:'Connect campus endpoints and building uplinks through an installed modular chassis. Identify the CPU and network ports on the supervisor, the access line cards, and the power available for attached devices.',
        path:['Wired or powered client','Installed access line card','Catalyst 4500 supervisor and backplane','Building uplink','Campus service'],
        interfaces:[
          ['Access line cards','Slot-specific Ethernet media and PoE types','Check the card and the per-port limit as well as the chassis power budget. Two RJ-45 ports on different cards can offer different power levels.'],
          ['Supervisor slots','Chassis-dependent supervisor and uplink compatibility','Use the documented supervisor slots and check which physical uplinks operate with the installed supervisor arrangement.'],
          ['Power and cooling','Chassis supplies, PoE budget, and serviceable fans','Verify the input feeds and the usable capacity in the configured redundancy mode. Compare endpoint power separately from system power.'],
        ]},
      {id:'c4500x',name:'Catalyst 4500-X Series',variant:'aggregation',
        purpose:'Aggregate optical building uplinks on a fixed platform. Compare SFP+ banks, the supported expansion option, and the independent management connections.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst4500x/installation/notes/OL_24795.html',
        path:['Building access switches','Fixed or expansion optical ports','4500-X aggregation or VSS pair','Campus core and services'],
        interfaces:[
          ['Fixed SFP-family cages','Model-specific Ethernet bank and speed','Match the optical module and peer. If the switch is part of a Virtual Switching System, trace the assigned Virtual Switch Link (VSL) members separately from ordinary upstream links.'],
          ['Removable expansion ports','Supported eight-port network module','Check the installed module and the actual port allocation before moving an aggregation or dual-active detection link.'],
          ['Operations and power','Dedicated management, console, fans, and power supplies','Identify which connections serve management independently of client traffic. Confirm the airflow and redundant feeds on the exact model.'],
        ]},
      {id:'c4500-modules',name:'Catalyst 4500 supervisors and line cards',variant:'embedded',
        purpose:'Choose the documented supervisor and access module for the installed Catalyst 4500 chassis, operating release, and required endpoint power.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst4500/hardware/configuration/notes/OL_25315.html',
        path:['Endpoint or uplink','Catalyst 4500 line-card port','Chassis backplane and supervisor','Remote service'],
        interfaces:[
          ['Access line card','Copper or optical ports with model-specific PoE','Compare similarly named cards, including IEEE 802.3af and 802.3at variants. Verify power and access policy on the final port.'],
          ['Supervisor front panel','Integrated uplinks and management ports','Distinguish front-panel cages from their availability with one or two installed supervisors.'],
          ['Backplane connection','Chassis and slot compatibility','Check the card, supervisor, chassis, and software support together. A matching case or port count does not establish compatibility.'],
        ]},
    ]),
    family('installed-catalyst-core','Installed Catalyst 6500 and 6800 core','Modular and fixed campus aggregation, control, and forwarding','switch','fabric',access,
      'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst6500/hardware/Chassis_Installation/Cat6500/6500_ins/01over.html',[
      {id:'c6500',name:'Catalyst 6500 Series',variant:'coreChassis',
        purpose:'Inspect a modular campus core or distribution platform. Map the logical port to the slot, installed Ethernet line card, and active supervisor before changing a service.',
        path:['Distribution or access link','Catalyst 6500 line card','Chassis fabric and forwarding policy','Campus core service'],
        interfaces:[
          ['Switching module','Chassis and generation-specific Ethernet line cards','Identify where the client, transit link, or dedicated analyzer terminates. Observe the service path separately from the monitoring copy.'],
          ['Supervisor slots','Control plane, local console, and onboard uplinks','Check which slots accept the installed engine and which software family it runs. Separate local management from data interfaces.'],
          ['System support','Power supplies and fan tray','Identify the approved power, cooling, and chassis arrangement before planning hardware maintenance.'],
        ]},
      {id:'c6500-vss-1440',name:'Catalyst 6500 Virtual Switching System 1440',variant:'coreChassis',
        purpose:'Operate two supported Catalyst 6500 chassis as a logical switch. Identify the active control plane and the separate physical forwarding and interconnect paths.',
        source:'https://www.cisco.com/c/en/us/support/switches/catalyst-6500-virtual-switching-system-1440/series.html',
        path:['Downstream switch','Multi-chassis EtherChannel','Two physical VSS members','Upstream campus service'],
        interfaces:[
          ['Virtual Switch Link','Dedicated inter-chassis EtherChannel','Trace the physical members and confirm which one remains available after a member fault.'],
          ['Multi-chassis EtherChannel','Downstream or upstream bundle spread across both members','Check member ports and the resulting logical interface independently of the VSL.'],
          ['Dual-active detection','Independent detection method for the installed design','Identify the actual detection mechanism and the recovery behavior before changing the interconnect.'],
        ]},
      {id:'c6800',name:'Catalyst 6800 Series',variant:'coreChassis',
        purpose:'Compare fixed and modular campus aggregation. Trace how fixed port banks, removable expansions, and chassis supervisors affect which uplinks fit the deployment.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst6807xl/hardware/installation/guide/b_c6807xl_hig/b_c6807xl_hig_chapter_01010.html',
        path:['Building or client access','Catalyst 6800 interface or parent switch','Campus aggregation','Other building or service'],
        interfaces:[
          ['Fixed interfaces or line-card bays','Model-specific Ethernet and optics','Compare the 6840-X fixed ports, 6880-X expansion positions, and 6807-XL line-card slots before reserving ports.'],
          ['Switch roles and capabilities','Local forwarding and supported virtual switching or extended access','Read the platform’s deployed role. On an Instant Access client, verify the fabric uplink and parent-managed host port rather than assuming an independent switch configuration.'],
          ['Management, fans, and supply bays','Model-specific local service connections','Trace the physical access and feeds separately from upstream campus traffic.'],
        ]},
      {id:'c6500-modules',name:'Catalyst 6500 and 6800 supervisors and Ethernet modules',variant:'embedded',
        purpose:'Compare onboard supervisor uplinks and dedicated maintenance connectors with the Ethernet line cards that attach network peers.',
        source:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-6500-series-switches/white-paper-c11-737405.html',
        path:['Endpoint or peer','Compatible supervisor port or Ethernet module','Chassis fabric','Egress interface'],
        interfaces:[
          ['Supervisor','System control, maintenance ports, and model-specific uplinks','Read the exact engine and connector. Check which chassis slots and software support it.'],
          ['Line card','Endpoint, peer, or optical aggregation links','Match the media, link speed, and forwarding capability to the installed chassis and supervisor.'],
          ['Internal interface','Module-to-chassis data and power connection','Choose a serviceable combination for the target hardware generation.'],
        ]},
    ]),
    family('c9000-smart','Cisco C9000 Smart Switches','Unified campus access, aggregation, and core','switch','access',access,cisco+'/c/en/us/products/collateral/switches/catalyst-9000-switches/c9000-smart-switches-faq.html',[
      {id:'c9350',name:'C9350 Series Smart Switches',purpose:'Use a stackable campus access switch for wired users, high-power APs, and fiber-fed endpoints. Check the downlink media, PoE budget, and installed uplink module on the selected model.',source:'https://www.cisco.com/site/us/en/products/collateral/networking/switches/c9350-series-smart-switches/c9350-series-smart-switches-ds.html',path:['Endpoint or access point','C9350 downlink','Modular uplink','Campus distribution']},
      {id:'c9550',name:'C9550 Series Smart Switches',variant:'aggregation',purpose:'Consolidate building uplinks in a fixed aggregation, campus core, or fabric border role. Compare port-group speed options when sizing the switch for normal traffic and path loss.',source:'https://www.cisco.com/site/us/en/products/collateral/networking/switches/c9550-series-smart-switches/index.html',path:['Building access switch','C9550 aggregation port','Core uplink or fabric handoff','Campus core or external network']},
      {id:'c9610',name:'C9610 Series Smart Switches',variant:'coreChassis',purpose:'Build a modular campus core. Place diverse links on separate line cards and account for supervisor, power, and cooling redundancy.',source:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-9000-switches/c9000-smart-switches-aag.html',path:['Campus distribution','C9610 line card','Chassis switching fabric','Other building or service network']},
    ]),
    family('meraki-switching','Meraki switching','Cloud-managed LAN access','switch','access',access,meraki+'/switches/',[
      ['ms130','Meraki MS130','Use cloud-managed access switching for small sites and branches. Policy and monitoring are administered through Meraki Dashboard.'],
      {id:'ms150',name:'Meraki MS150',variant:'switch',
        purpose:'Build a cloud-managed access layer. Compare Gigabit and multigigabit access ports, Gigabit or 10 GbE uplinks, model-specific PoE, and dedicated rear stack ports.',
        source:'https://documentation.meraki.com/Switching/MS_-_Switches/Product_Information/Overviews_and_Datasheets/MS150_Datasheet',
        path:['Client or powered endpoint','MS150 access port','Stack member or Ethernet uplink','Upstream service'],interfaces:[
          ['Access ports','Gigabit or supported multigigabit Ethernet','Match endpoint speed, access policy, and PoE requirements to the selected port and switch model.'],
          ['Ethernet uplinks','SFP or SFP+ as specified for the model','Trace the front uplink to the upstream switch and verify the intended VLANs and Dashboard reachability.'],
          ['Physical stack ports','Dedicated rear stack connections','Inspect ring membership and active adjacencies separately from each member’s management status. Use the specified stack cables and compatible hardware.'],
        ]},
      {id:'ms350',name:'Meraki MS350',variant:'switch',
        purpose:'Operate a cloud-managed installed campus switch. Compare the models’ copper and multigigabit ports, uplinks, stack connections, and replaceable power supplies.',
        source:'https://documentation.meraki.com/Switching/MS_-_Switches/Product_Information/Overviews_and_Datasheets/MS350_Datasheet',
        path:['Access client or phone','Effective access and voice VLANs','MS350 uplink','Campus LAN and voice services']},
    ]),
    family('catalyst-cloud-switching','Cloud-managed Catalyst switching','Catalyst access hardware and Cloud Management with IOS XE','switch','access',access,
      'https://documentation.meraki.com/Switching/Cloud_Management_with_IOS_XE/Product_Information/Overviews_and_Datasheets/Cloud_Management_with_IOS_XE_Overview',[
      {id:'meraki-catalyst-9300',name:'Catalyst 9300-M Series',variant:'switch',
        purpose:'Compare cloud-orderable Catalyst 9300 access switches and their replaceable uplink modules. A Dashboard-connected Catalyst can use cloud or device configuration according to its supported deployment and selected source.',
        interfaces:[
          ['LAN access','Model-specific copper or fiber ports','Choose ports for endpoint speed, PoE, or optical access and verify the VLAN applied on the switch.'],
          ['Uplink module','Supported Catalyst network module','Check the module installed in the front bay and match its media and port speeds to the upstream device.'],
          ['Configuration source','Dashboard or IOS XE','Read the configuration source before editing. With cloud configuration, Dashboard or its API is authoritative. With device configuration, IOS XE owns the switch configuration.'],
        ]},
      {id:'meraki-catalyst-9300l',name:'Catalyst 9300L-M Series',variant:'switch',
        purpose:'Use a cloud-orderable Catalyst 9300L with fixed uplinks. Compare chassis-specific uplink speeds, physical stack options, and the configured source of truth in Dashboard.'},
      {id:'meraki-catalyst-9300x',name:'Catalyst 9300X-M Series',variant:'switch',
        purpose:'Use a cloud-orderable Catalyst 9300X for higher-demand access and uplinks. Compare power and media on the installed switch and its qualified network module.'},
      {id:'meraki-ms390',name:'Meraki MS390 Series',variant:'switch',
        purpose:'Recognize installed MS390 access switches and compare module bays, stacking, and power options. Check the deployed firmware and the supported Cloud Management with IOS XE path.'},
    ]),
    family('catalyst-edge','Catalyst WAN edge','Branch routing and hub aggregation','router','routing',branch,'/networking/sdwan-routers/index.html',[
      ['c8200','Catalyst 8200 Series','Route a smaller branch toward internet or private WAN circuits. Learn where the LAN gateway ends and the WAN handoff begins.','router',[lan,wan,localConsole,power]],
      ['c8300','Catalyst 8300 Series','Connect a larger or modular branch, with deployment options that include Catalyst SD-WAN.','router',[lan,wan,localConsole,power]],
      ['c8500','Catalyst 8500 Series','Aggregate higher-capacity WAN connections at a hub or large site. Watch throughput and resiliency as branches scale up.'],
      ['c8000v','Catalyst 8000V','Deploy an IOS XE virtual routing instance in a cloud or virtualized environment. Virtual NICs substitute for rack ports.','virtualRouter'],
    ]),
    family('integrated-branch-routing','Integrated branch routing','Compact ISR 1100 and modular ISR G2 branch platforms','router','routing',branch,
      'https://www.cisco.com/c/en/us/support/routers/category.html',[
      {id:'isr1100',name:'Cisco 1100 Series Integrated Services Routers',variant:'compact',
        purpose:'Connect a small branch with native routed WAN links and an integrated Ethernet LAN switch. Compare Ethernet, DSL, cellular, and Wi-Fi variants before tracing the circuit.',
        source:'https://www.cisco.com/c/en/us/td/docs/routers/access/1100/hardware/installation/guide/b-cisco-1100-series-hig/isr1k-hig-overview.html',
        path:['Branch endpoint','Integrated LAN switch','VLAN gateway and routing','Provisioned WAN handoff','Remote application'],interfaces:[
          ['LAN switch bank','Access VLANs and model-specific flex ports','Trace switchport membership to its VLAN interface. On supported software, check the operating role of the last two switch-bank ports before using them.'],
          ['Provider connection','Routed Ethernet, DSL, or cellular','Identify the model and installed circuit. For DSL, read the copper link and the IP session separately before testing applications.'],
          ['Local management and power','Console and compatible supply','Use the labeled console connection for local recovery. Check the installed power supply, especially for a PoE-capable LAN variant.'],
        ]},
      {id:'isr1900',name:'Cisco 1900 Series Integrated Services Routers',variant:'compact',
        purpose:'Identify a small-site ISR G2 with onboard routed Ethernet and interface-card bays. Compare the model’s management, local wireless, and inline power options.',
        source:'https://www.cisco.com/c/en/us/td/docs/routers/access/1900/hardware/installation/guide/1900_HIG/19over.html',
        path:['Branch LAN','Native Ethernet or EHWIC','ISR G2 routing','Carrier handoff'],interfaces:[
          ['Native Ethernet','Integrated routed ports','Follow each physical interface to the LAN or carrier circuit it serves in the installed configuration.'],
          ['Module bays','Enhanced High-Speed WAN Interface Cards','Match the installed slot and card to the provisioned Ethernet, DSL, or other WAN circuit.'],
          ['Local console','Serial or mini-USB on supported models','Use the labeled local console to recover administrative access independently of provider reachability.'],
        ]},
      {id:'isr2900',name:'Cisco 2900 Series Integrated Services Routers',variant:'router',
        purpose:'Trace modular branch routing, switched access, and installed voice resources. Compare native interfaces with ports provided by the selected service or interface module.',
        source:'https://www.cisco.com/c/en/us/td/docs/routers/access/2900/hardware/installation/guide/Hardware_Installation_Guide/Overview.html',
        path:['Branch phone or computer','Native or EtherSwitch attachment','Cisco 2900 routing and services','Central application or call control'],interfaces:[
          ['Branch Ethernet','Native routed ports and installed EtherSwitch ports','Distinguish the native chassis connectors from ports in a numbered slot. Trace each switched port to the applicable VLAN and gateway.'],
          ['Voice resources','Model-specific service module and DSP capacity','When the branch acts as a voice gateway, trace call signaling and media through the installed resources.'],
          ['Power','Model and supply-specific inline power','For a powered endpoint, confirm the card and supply can deliver power and inspect the target port’s current settings.'],
        ]},
      {id:'isr3900',name:'Cisco 3900 Series Integrated Services Routers',variant:'router',
        purpose:'Identify dependencies on a larger ISR G2 before a refresh. Compare native ports, module slots, and the field-replaceable Services Performance Engine.',
        source:'https://www.cisco.com/c/en/us/products/collateral/routers/1900-series-integrated-services-routers-isr/ordering_guide_c07_557736.html',
        path:['Branch LAN and voice','Installed interface or service module','Cisco 3900 routing and services','Enterprise or carrier handoff'],interfaces:[
          ['Services Performance Engine','Route processor, onboard Ethernet, and supported slots','Read the installed engine before interpreting performance or which module positions and interfaces are available.'],
          ['Branch services','EHWIC, service modules, and voice resources','Inventory each cable and installed module alongside the service it supports before planning a replacement.'],
          ['Power and management','Model-specific supply options and local console','Trace the installed feeds and verify the independent access path before maintenance.'],
        ]},
      {id:'isrg2-modules',name:'ISR G2 interface and service modules',variant:'router',
        purpose:'Identify the card between a chassis slot and the cable leaving the rack. Compare the card’s interface role, host requirements, and power capabilities.',
        source:'https://www.cisco.com/c/en/us/td/docs/routers/access/interfaces/software/feature/guide/geshwic_cfg.html',
        path:['Endpoint or circuit','Installed ISR G2 module','Chassis network or service path','Remote service'],interfaces:[
          ['Host connection','EHWIC or service module slot','Match the part to its supported chassis, slot, and Cisco IOS release before changing an installed module.'],
          ['EtherSwitch port','Layer 2 Ethernet and available PoE','Compare switched attachment with native routed Ethernet. For power delivery, identify the PoE-capable variant and compatible chassis supply.'],
        ]},
    ]),
    family('installed-wan-platforms','ISR and ASR WAN routers','Installed branch and aggregation platforms','router','routing',branch,'/networking/sdwan-routers/index.html',[
      {id:'isr4000',name:'ISR 4000 Series',variant:'router',
        purpose:'Route a branch over native copper, optical, or modular WAN interfaces. Compare the ports, Network Interface Module (NIM) and enhanced Service Module (SM-X) slots, performance tier, and recovery connections on the installed chassis.',
        source:'https://www.cisco.com/c/en/us/td/docs/routers/access/4400/hardware/installation/guide4400-4300/C4400_isr/Overview.html',
        path:['Branch client','Routed or switched branch interface','ISR 4000 forwarding and services','WAN handoff','Remote service'],interfaces:[
          ['Routed interface','Native copper, fiber, or combo port','A combo port presents two media connections for one IOS XE interface. Trace the existing peer and operational medium.'],
          ['Expansion slots','NIM and SM-X','Check which kinds of modules fit the installed chassis. Additional interfaces and services depend on the selected hardware and release.'],
          ['Management and console','Out-of-band Ethernet or local serial access','Inspect the chassis for its management and local console options. Verify the recovery path independently before an image activation.'],
          ['Platform forwarding level','Operating throughput tier','A link can negotiate its native line rate while the router forwards at the configured platform tier. Verify the operating value and test real traffic.'],
        ]},
      {id:'asr1000',name:'ASR 1000 Series',variant:'aggregation',
        purpose:'Aggregate branch or provider-facing WAN circuits. Identify the route processor that runs control protocols, the embedded services processor that forwards packets, and the interfaces that connect the circuits.',
        source:'https://www.cisco.com/c/en/us/products/collateral/routers/asr-1000-series-aggregation-services-routers/datasheet-c78-731632.html',
        path:['Branch prefix','WAN interface','ASR 1000 forwarding processor','Aggregation peer','Remote service'],interfaces:[
          ['Route processor (RP)','Routing, supervision, and management','Identify the active controller and supported standby options for the exact chassis and software mode.'],
          ['Embedded services processor (ESP)','Forwarding and datapath services','Check whether the ESP is integrated or replaceable. Observe its state separately from the control processor during maintenance.'],
          ['Network interfaces','Native ports or modular interface slots','Follow the installed optic or copper handoff to its native port or to the interface processor and module bay.'],
          ['Chassis power','Model-specific supply and airflow options','Confirm the populated power and cooling positions before an in-service change.'],
        ]},
      {id:'asr1000-modules',name:'ASR 1000 processors and interface modules',variant:'router',
        purpose:'Identify what a modular ASR uses for routing control, packet forwarding, and line interfaces. Match the processor or adapter to the installed chassis and slot.',
        source:'https://www.cisco.com/c/en/us/products/collateral/routers/asr-1000-series-aggregation-services-routers/datasheet-c78-731632.html',
        path:['Ingress adapter','Interface processor','ESP forwarding and services','Egress interface processor','Circuit'],interfaces:[
          ['Control and forwarding','Route processor and Embedded Services Processor','Compare the management-facing RP with the forwarding-facing ESP. Verify redundancy for each independently.'],
          ['Interface processor','SIP or MIP line-card slot','Use a supported SIP for SPA modules or a supported MIP for Ethernet Port Adapters. Check the installed parent, adapter, and capacity.'],
          ['External handoff','Module connector and media','Map the interface number to the chassis slot, adapter position, and physical port before changing a circuit.'],
        ]},
    ]),
    family('secure-routers','Cisco 8000 Series Secure Routers','Secure branch-to-cloud routing','router','routing',branch,'/networking/sdwan-routers/secure-routers/index.html',[
      ['secure8100','8100 Series Secure Routers','Connect smaller sites and apply integrated edge protection with a suitable operating and management mode.','compact'],
      ['secure8200','8200 Series Secure Routers','Provide branch WAN connectivity and security policy on an integrated platform.'],
      ['secure8300','8300 Series Secure Routers','Support larger branch designs that need more interfaces or throughput.'],
      ['secure8400','8400 Series Secure Routers','Connect high-demand sites with modular WAN connectivity and integrated security. Check the selected network modules, software mode, and service throughput.'],
      ['secure8500','8500 Series Secure Routers','Terminate high-capacity secure site connectivity at aggregation or hub locations.'],
      ['support-router-secure8600','8600 Series Secure Routers','Aggregate high-capacity VPN and routed traffic for large enterprise sites and data centers. Verify the 10, 40, or 100 GbE interface mode and the installed optic.','aggregation'],
    ]),
    family('meraki-edge','Meraki MX & MG','Cloud-managed WAN and cellular access','router','routing',branch,meraki+'/',[
      ['mx','Meraki MX','Apply branch security and connect sites using a dashboard-managed appliance. The LAN and WAN sides have different responsibilities.'],
      ['mg','Meraki MG','Present a cellular connection as an Ethernet WAN handoff to a router or security appliance.','gateway'],
    ]),
    family('wan-policy','Catalyst SD-WAN','WAN overlay management','service',[
      service('Management','HTTPS and APIs','Manage templates, policies, inventory, and operational visibility for WAN edges.'),
      service('Control plane','Overlay routing','Control components distribute reachability and policy. Edge devices forward user traffic across the overlay.'),
    ],['Branch edge','SD-WAN overlay','Hub edge','Application'],'/networking/sdwan-routers/index.html',[
      ['sdwan','Catalyst SD-WAN','Separate WAN underlay circuits from overlay reachability. Diagnose transport health before assuming a policy failure.'],
      ['sdwan-manager','Catalyst SD-WAN Manager','Use the management interface to monitor edges and apply centrally defined configurations.'],
    ]),
  ]),
  domain('small-business','Small business','Connect a smaller site with a right-sized switch, AP, and gateway.',[
    family('catalyst-1000-switching','Catalyst 1000 switching','Fixed small-site access switching','switch','access',
      ['Office endpoint','Small-site switch','Site gateway','Application'],
      cisco+'/c/en/us/support/switches/catalyst-1000-series-switches/series.html',[
      ['c1000','Catalyst 1000 Series','Identify the access switch already serving a small office. Models vary in access speed, PoE capacity, and uplink media. Check the published lifecycle notice before planning a refresh.'],
    ]),
    family('smb-catalyst','Catalyst 1200 & 1300','Small-site managed switching','switch',[
      copper, optic,
      service('Management interface','HTTPS or supported management tools','Configure VLANs, inspect link status, and confirm the management path reaches the switch. Do not assume the platform uses the same interface or features as enterprise Catalyst.'),
      power,
    ],['Endpoint','Small-site switch','Site gateway','Internet'],cisco+'/c/en/us/products/collateral/switches/catalyst-1200-series-switches/nb-06-cat1200-1300-ser-aag-cte-en.html',[
      ['c1200','Catalyst 1200 Series','Use smart switching for a smaller office. Configure required VLANs and confirm whether the selected switch can power phones or APs.','compact'],
      ['c1300','Catalyst 1300 Series','Use managed switching for a growing office. Plan access, uplinks, and remote administration with the specific model and supported features in mind.'],
      ['c1300x','Catalyst 1300X Series','Use managed switching where more uplink capacity or supported stack options are needed. Verify which ports can serve the stack or uplink role.'],
    ]),
    family('business-switching','Cisco Business switches','Unmanaged to managed small-site switching','switch',[copper,optic,localConsole,power],['Endpoint','Office switch','Site gateway','Internet'],cisco+'/c/en/us/support/smb/product-support/small-business.html',[
      ['business110','Cisco Business 110 Series','Add unmanaged wired ports to a simple network. If you need to configure VLAN membership or gain visibility from a managed switch, choose a managed model.','compact',[
        ['Device connection','Ethernet port','Connect a host or supported PoE endpoint directly to an available switch port.'],
        ['Upstream connection','Ethernet link','Connect one port to the existing LAN. Avoid redundant connections that could form a loop.'],
      ]],
      ['business220','Cisco Business 220 Series','Use smart switching for basic segmentation and managed access at a small site. Check management and PoE support on the selected model.','compact'],
      ['business350','Cisco Business 350 Series','Recognize a managed access switch in installed small-business networks. Inspect VLANs and uplinks when a user loses access.'],
    ]),
    family('business-wireless','Cisco Business wireless','Small-site wireless access and mesh','ap',[poe,radio],wireless,cisco+'/c/en/us/support/smb/product-support/small-business.html',[
      {id:'business-ap100',name:'Cisco Business 100 Series APs',variant:'ap',
        purpose:'Serve a small site with a compatible Cisco Business Wireless generation. In a 15x deployment, a wired CBW150AX can provide local Primary AP management.',
        source:'https://www.cisco.com/c/en/us/td/docs/wireless/access_point/csbap/CBW_WiFi_6/Admin_Guide/b_cisco_business_wifi_6_admin_guide/m_0_overview.html',
        path:['Wireless client','Cisco Business access point','Site switch','Local gateway'],interfaces:[
          ['Ethernet and power','Supported AP uplink and PoE source','Verify the wired port and power first. Check whether the AP joined the same compatible Cisco Business Wireless network.'],
          ['Site management','Primary AP and preferred election candidate','Read the AP that owns the local management address. A joined compatible wired AP can take over when the current Primary disappears.'],
          ['Wireless service','Client association, VLAN, and application traffic','Verify that a fresh client gets the intended network access after the maintenance interval.'],
        ]},
      ['business-ap200','Cisco Business 200 Series APs','Deploy managed wireless for a small site and verify AP placement and Ethernet backhaul.'],
      {id:'business-mesh',name:'Cisco Business 100 Series Mesh Extenders',variant:'ap',
        purpose:'Extend coverage with a wireless backhaul to a compatible Cisco Business AP. A 151AXM is a subordinate device in a 15x deployment.',
        source:'https://www.cisco.com/c/en/us/products/collateral/wireless/business-100-series-mesh-extenders/busines-mesh-extender-ds.html',
        path:['Client device','Wall-powered extender','Compatible mesh parent','Site wired network'],interfaces:[
          ['Mesh backhaul','Wireless uplink','Place the extender where it can reach a compatible upstream AP. Check the approved extender inventory and mesh parent.'],
          ['Client access','Wi-Fi radio','Clients join the extended WLAN. Check both client association and a real request to the intended application.'],
          ['Power','Region-specific wall-plug version','Inspect the product housing for its region. The 151AXM receives power at the wall and relays traffic over wireless links.'],
        ]},
    ]),
    family('business-ops','Cisco Business Dashboard','Small-site device management','service',[
      ['Device discovery','Dashboard probe','Identify supported endpoints and infrastructure on the managed site.'],
      ['Administration','HTTPS interface','Read inventory and apply supported configuration or firmware changes.'],
    ],['Site administrator','Cisco Business Dashboard','Supported small-site device'],cisco+'/c/en/us/support/smb/product-support/small-business.html',[
      ['business-dashboard','Cisco Business Dashboard','Monitor and manage supported Cisco Business equipment across small sites.'],
    ]),
  ]),
  domain('wireless','Wireless','Connect people and mobile devices over the air.', [
    family('campus-aps','Catalyst campus access points','Indoor enterprise wireless access','ap',[poe,radio],wireless,'/networking/wireless/index.html',[
      ['catalyst9100','Catalyst 9100 Series','Provide Wi-Fi in campus deployments. Identify model-specific radio generation, management mode, and power needs.'],
      ['cw9166','Catalyst 9166 Series','Deploy Wi-Fi 6E access with a management mode supported by the specific SKU and configuration.'],
    ]),
    family('installed-aironet','Installed Aironet','Indoor access, outdoor mesh, and wireless client measurements','ap',[
      ['Wired attachment','Ethernet and model-specific power','Trace the installed cable, power source, and controller or management reachability.'],
      ['Wireless path','Client access, mesh backhaul, or a test radio','Identify what the radio is doing before changing the AP or interpreting a measurement.'],
    ],wireless,'https://www.cisco.com/c/en/us/support/wireless/category.html',[
      {id:'aironet-indoor',name:'Aironet indoor access points',variant:'ap',
        source:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/technotes/8-3/b_cisco_aironet_series_2800_3800_access_point_deployment_guide/b_cisco_aironet_series_2800_3800_access_point_deployment_guide_chapter_011.html',
        purpose:'Identify the AP at the ceiling or wall plate. Compare Ethernet and antenna connections, and trace client traffic separately from the controller registration path.',
        path:['Wi-Fi or in-room client','Aironet access point','PoE access switch','Client network or controller'],interfaces:[
          ['AP uplink','PoE Ethernet','Match connector, link speed, and supported power mode to the installed model. Check the AP management address and its path to the controller.'],
          ['Client or monitor radio','Model-specific radio assignment','On flexible-radio models, inspect slot roles and effective bands before diagnosing a missing WLAN.'],
          ['Device attachment','Selected antenna or wall-plate port','Compare integrated and external antenna variants and trace downstream Ethernet ports on wall-plate models.'],
        ]},
      {id:'aironet-outdoor',name:'Aironet outdoor and mesh access points',variant:'outdoorAp',
        source:'https://www.cisco.com/c/en/us/td/docs/wireless/access_point/1560/installation/guide/1560hig/1560_ch1.html',
        purpose:'Compare weather-resistant enclosures, antenna patterns, and model-specific wired and power connections. Trace Ethernet and radio hops to the wired network.',
        path:['Outdoor Wi-Fi client or wired endpoint','Mesh AP','Root AP','Wired backhaul'],interfaces:[
          ['Wired and power entry','Model-specific copper, fiber, AC, or DC','Identify the model and power arrangement. Inspect the documented connector and cable seals before moving an outdoor link.'],
          ['Mesh backhaul','Wireless parent and root AP','Read the AP role and current mesh parent before changing the client-facing connection.'],
          ['Wired edge attachment','Ethernet bridging on applicable mesh APs','Verify whether the target AP is permitted to carry its local Ethernet traffic over the established mesh.'],
        ]},
      {id:'aironet-active-sensor',name:'Aironet 1800s Active Sensor',variant:'sensor',
        source:'https://www.cisco.com/c/en/us/td/docs/wireless/access_point/technical-reference/cisco-aironet-active-sensor-dg.html',
        purpose:'Measure access from a specific location using a device that associates as a wireless test client and reports to Catalyst Center, called Cisco DNA Center in the installed release.',
        path:['1800s sensor test radio','Target WLAN','DHCP, DNS, and application probes','Catalyst Center test report'],interfaces:[
          ['Wireless test interface','Client radio','Follow the radio through association and authentication to the application check.'],
          ['Wired management option','AIR-MOD-POE Ethernet and power module','Trace reporting traffic and power through the fitted module independently of the WLAN test.'],
        ]},
    ]),
    family('meraki-access-points','Meraki access points','Dashboard-managed indoor access, outdoor coverage, and mesh','ap',[
      ['Wired uplink','PoE and Ethernet','Trace the AP connection to its switch or injector. The AP management connection and the client data path can use different VLANs.'],
      ['Wireless service','SSID and RF settings','Verify association, the client VLAN or tunnel, and the AP’s effective radio settings before testing applications.'],
    ],['Wi-Fi client','Meraki access point','Switched uplink or mesh gateway','Client service'],
    'https://documentation.meraki.com/Wireless/Product_Information/Overviews_and_Datasheets',[
      {id:'meraki-mr',name:'Indoor Meraki access points',variant:'ap',
        purpose:'Connect clients through cloud-managed indoor access points. Compare ceiling or wall mounting, the AP’s wired connection, and how the SSID carries client traffic.',
        source:'https://documentation.meraki.com/Wireless/Design_and_Configure/Configuration_Guides/Client_Addressing_and_Bridging/VLAN_Tagging',
        path:['Wireless client','Meraki indoor AP','Native management or tagged client VLAN','Site gateway or resource'],interfaces:[
          ['AP management connection','Ethernet, power, and IP reachability','Inspect AP addressing and Dashboard status. Ensure management traffic uses the same path the switch and AP configuration expect.'],
          ['Bridge-mode client access','Default SSID VLAN or a RADIUS VLAN override','Follow the effective VLAN after authentication. Confirm that the AP’s switch trunk carries the tag and that the client gets a lease for the intended segment.'],
          ['Client radios','RF profile and per-AP overrides','Compare the intended profile with the effective radio settings. Check the negotiated link and use a fresh client test before attributing slowness to RF.'],
        ]},
      {id:'meraki-mr-outdoor',name:'Outdoor Meraki access points',variant:'outdoorAp',
        purpose:'Provide Dashboard-managed outdoor coverage. Compare integrated and external antenna models, the powered wired uplink, and the wireless mesh role the AP uses when forwarding.',
        source:'https://documentation.meraki.com/Wireless/Design_and_Configure/Architecture_and_Best_Practices/Wireless_Mesh_Networking',
        path:['Outdoor client','Meraki outdoor AP','Wired gateway or mesh uplink','Site access network'],interfaces:[
          ['Powered Ethernet uplink','PoE switch or supported injector','Check power and the LAN connection separately. An AP powered by an injector can keep running while the injector loses its switched uplink.'],
          ['Mesh role','Gateway or repeater','Confirm the AP’s wired management reachability and the role reported in Dashboard. A mesh uplink can keep an AP visible when its wired connection fails.'],
          ['Coverage design','Integrated or external antennas','Inspect the exact model and matching installation guide. Verify the path used for client data with a test from the actual work area.'],
        ]},
    ]),
    family('wifi7','Wi-Fi 7 access points','Indoor, wall-plate, directional and outdoor wireless access','ap',[poe,radio],wireless,'/networking/wireless/access-points/index.html',[
      ['cw9171','Wireless 9171 Series','Use compact indoor coverage with a 2.4 GHz radio and a configurable 5 or 6 GHz radio.'],
      ['cw9172','Wireless 9172 Series','Use a Wi-Fi 7 access point for appropriately sized spaces. The wall-plate variant has a different form factor from ceiling models.'],
      ['cw9174','Wireless 9174 Series','Choose integrated or external antennas to match the required coverage pattern, then size the wired backhaul and power budget.'],
      ['cw9176','Wireless 9176 Series','Use an enterprise Wi-Fi 7 AP with a PoE Ethernet uplink and compatible management.'],
      ['cw9177','Wireless 9177 Series','Design weather-resistant outdoor service around an omnidirectional, directional, or external antenna model. Trace power separately if the data link uses fiber.','outdoorAp'],
      ['cw9178','Wireless 9178 Series','Plan Wi-Fi 7 access in demanding spaces. Check radios, power requirements, and uplink capacity together.'],
      ['cw9179','Wireless 9179 Series','Aim a configurable directional antenna at a high-density venue and choose the environment pack for the installation.'],
    ]),
    family('wireless-control','Catalyst wireless controllers','AP and WLAN control','router','controller',['Wi-Fi client','Access point','IP network','Wireless controller'],'/networking/wireless/index.html',[
      ['c9800','Catalyst 9800 Series','Manage APs and WLAN policy through a controller. A broken controller path can affect AP join even when the AP has power.'],
      ['c9800cl','Catalyst 9800-CL','Deploy the Catalyst wireless controller as a VM. Connect its virtual interfaces to the networks relevant to management and wireless traffic.','virtualRouter'],
    ]),
    family('legacy-wireless-control','AireOS wireless controllers','Installed controllers and Catalyst 9800 migration','router','controller',['Aironet access point','Routed CAPWAP path','AireOS controller','Client network'],'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/technical-reference/c9800-best-practices.html',[
      {id:'aireos-wlc',name:'Cisco AireOS wireless controllers',variant:'router',
        purpose:'Compare older Cisco controllers found in existing wireless networks. Trace network, service, and peer redundancy ports when inventorying a controller before migration.',
        source:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/technical-reference/c9800-best-practices.html',
        interfaces:[
          ['Controller network links','CAPWAP and WLAN traffic','Check the installed model, AP compatibility, and switch configuration before moving controllers.'],
          ['Service and management paths','Controller and appliance access','Depending on model, the service port handles controller administration and Cisco IMC handles the underlying appliance. Inspect the labels on the model.'],
          ['Redundancy port','Model-specific HA pairing','Verify the applicable port and controller HA design before touching the connection between peers.'],
        ]},
    ]),
    family('meraki-dashboard','Meraki Dashboard','Cloud management plane','service',[
      service('Operations','HTTPS dashboard or API','Operators view status and deploy configuration from the cloud.'),
      service('Device telemetry','Internet connection','Managed devices connect to the cloud service for configuration and monitoring. The dashboard is distinct from the path their user traffic takes.'),
    ],['Operator','Meraki Dashboard','Cloud-managed device'],meraki+'/',[
      ['dashboard','Meraki Dashboard','Manage and monitor supported Meraki switches, APs, security appliances, cameras, and sensors across sites.'],
    ]),
  ]),
  domain('data-center','Data center & compute','Connect workloads, storage, and server infrastructure.', [
    family('nexus','Nexus Ethernet fabrics','Data-center leaf, spine, and fabric switching','switch','fabric',fabric,'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-9000-series-switches/nb-06-nexus-9000-series-switches-so-cte-en.pdf',[
      ['nexus9300','Nexus 9300 Series','Use fixed switches as leaf or spine roles when the selected model and design fit. Learn which ports face servers and which face the fabric.','aggregation'],
      ['nexus9500','Nexus 9500 Series','Use a modular switching platform in designs that need chassis scale. Verify role and capabilities for the installed line cards.','coreChassis'],
      ['nexus9100','N9100 Series','Connect data-center workloads with a fixed switching platform. Check the specific model’s network operating system, port capabilities, and management workflow.','aggregation'],
      ['nexus9400','N9400 Series','Use a modular data-center switch with replaceable expansion modules. Plan host-facing and fabric-facing connectivity around those modules.','chassis'],
      ['nexus9800','Nexus 9800 Series','Use a modular switch in high-scale data-center fabric designs. Verify fabric capacity and power planning under normal and failure conditions.','coreChassis'],
      ['nexus3000','Nexus 3000 Series','Recognize fixed data-center switching in installed low-latency or top-of-rack designs. Confirm lifecycle by model.','aggregation'],
    ]),
    family('installed-nexus','Installed Nexus data-center fabrics','Remote server access, converged Ethernet, and modular aggregation','switch','fabric',fabric,
      'https://www.cisco.com/c/en/us/support/switches/index.html',[
      {id:'nexus2000',name:'Nexus 2000 Series Fabric Extenders',variant:'aggregation',
        purpose:'Extend a supported parent Nexus switch’s server-facing ports to another rack or chassis. The parent configures the extender and its host interfaces.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus2000/hw/installation/guide/nexus_2000_hig/overview_all.html',
        path:['Server','FEX host interface','FEX fabric uplink','Parent Nexus switch','Data-center service'],
        interfaces:[
          ['Host interfaces','Model-specific copper or optical Ethernet','Connect the endpoint to a host-facing port. Inspect its logical interface under the registered FEX ID in the parent switch.'],
          ['Fabric interfaces','Model-specific SFP+ or QSFP+ uplinks','Use the designated ports and a supported parent. Compare the physical link with the parent’s discovery and association status.'],
          ['Local service and power','Model-specific cooling, power, and service access','Check the installed hardware guide for service connectors and airflow. Apply server network policy at the parent.'],
        ]},
      {id:'nexus5000',name:'Nexus 5000 and 5500 Series',variant:'aggregation',
        purpose:'Connect servers and fabric extenders in an installed data center. Compare Ethernet-only and unified port models and the expansion modules that add LAN or SAN connections.',
        source:'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-5000-series-switches/data_sheet_c78-618603.html',
        path:['Servers or fabric extenders','Nexus fixed port or expansion module','Ethernet fabric or SAN','Application or storage'],
        interfaces:[
          ['Fixed Ethernet and fabric ports','Supported copper or SFP+ interfaces','Distinguish direct server-facing Ethernet trunks from FEX fabric interfaces managed by the same parent.'],
          ['Unified or expansion ports','Ethernet, FCoE, and model-dependent native Fibre Channel','Confirm the exact port and mode before cabling to a SAN. FCoE uses an Ethernet link with the relevant VLAN-to-VSAN mapping.'],
          ['Operations connections','Management Ethernet, serial console, and serviceable power and fans','Identify the connector and airflow option on the installed chassis.'],
        ]},
      {id:'nexus5600',name:'Nexus 5600 Series',variant:'aggregation',
        purpose:'Aggregate Ethernet servers and uplinks while carrying Fibre Channel over Ethernet on supported links. Compare fixed front ports with native Fibre Channel-capable unified ports and modular expansion options.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus5600/hw/installation/guide/n56k_hig/chap1overview.html',
        path:['Server adapter','Nexus 5600 Ethernet trunk and vFC','Native Fibre Channel or Ethernet uplink','Storage or application service'],
        interfaces:[
          ['Server-facing Ethernet trunk','Ordinary data VLANs and a dedicated FCoE VLAN','Check what the trunk carries and which logical vFC uses it. A healthy Ethernet link can still lack storage connectivity.'],
          ['Unified SFP+ bank','Native Fibre Channel on supported ports and modes','Read the correct slot and port mode before attaching native Fibre Channel. Distinguish the cage’s physical capabilities from its current configuration.'],
          ['Network-facing cages and expansion','Fixed or modular uplink capacity','Match the platform’s port speed, supported optics, and expansion capabilities to the intended deployment.'],
        ]},
      {id:'nexus6000',name:'Nexus 6000 Series',variant:'aggregation',
        purpose:'Aggregate 10 and 40 Gigabit Ethernet in an installed fabric. Compare the fixed Nexus 6001 and modular Nexus 6004, then inspect how their ports connect to servers, fabric extenders, and the upstream network.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus6000/hw/installation/guide/nexus_6000_hig/overview.html',
        path:['Server or fabric extender','Nexus 6000 Ethernet port or module','Data-center uplink','Destination service'],
        interfaces:[
          ['Fixed ports or expansion modules','Model-specific SFP+ and QSFP+ interfaces','Check the exact switch and installed module before selecting media or splitting a supported port into multiple links.'],
          ['Fabric extender link','Qualified fabric interface and parent relationship','Verify parent compatibility and the actual host interface mapping before troubleshooting workload access.'],
          ['Management and power','Service connectors, fans, and power supplies','Inspect the chassis orientation and maintain the installed airflow direction across replacement components.'],
        ]},
      {id:'nexus7000',name:'Nexus 7000 and 7700 Series',variant:'coreChassis',
        purpose:'Connect an installed data-center core or aggregation network through a modular chassis. Inspect the supervisor, line cards, and fabrics, then follow which logical switch owns a physical interface.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/hw/nexus7000/installation/guide/cisco_nexus_7000_hardware_install/cisco_nexus_7000_hardware_install_chapter_01.html',
        path:['Server or network peer','Ethernet line card','Assigned virtual device context','Switch fabric and egress port','Destination service'],
        interfaces:[
          ['Line-card slots','Model-specific Ethernet cards and port groups','Match the module and slot to the intended optics and feature set. Check which other ports are allocated with one interface.'],
          ['Supervisor','Control plane and dedicated management connections','Identify the active supervisor and the admin virtual device context. The VDC that owns an interface controls its configuration.'],
          ['Fabric, cooling, and power','Chassis-specific fabric bays, fan trays, and power supplies','Look for the correct chassis and operating generation before staging a replacement.'],
        ]},
      {id:'nexus7000-modules',name:'Nexus 7000 and 7700 chassis modules',variant:'embedded',
        purpose:'Compare external I/O cards with supervisor and internal fabric components. Inspect the line-card port groups before moving an interface between virtual device contexts.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus7000/sw/vdc/config/cisco_nexus7000_vdc_config_guide_8x/managing-vdc.html',
        path:['Physical Ethernet port','Line-card port group','Owning virtual switch','Chassis fabric and egress board'],
        interfaces:[
          ['Ethernet I/O card','Chassis-specific data cages','Check speed, connector, and port-group membership for the exact module. Neighboring ports can belong to the same allocation unit.'],
          ['Supervisor','Control, console, and out-of-band management','Inspect the supervisor’s management path separately from customer traffic.'],
          ['Fabric module','Internal connection between line cards','Check the documented family and chassis before replacing a fabric module.'],
        ]},
    ]),
    family('advanced-dc','Nexus smart switching & accelerated networking','Workload security, ultra-low latency, and host offload','switch','fabric',fabric,'/networking/cloud-networking-switches/index.html',[
      ['n9300-smart','N9300 Series Smart Switches','Place supported security and telemetry functions at the data-center access layer. Compare enforcement at the switch with controls managed at the workload boundary.','aggregation'],
      ['nexus3550','Nexus 3550 Series','Use different ultra-low-latency switching and timing capabilities depending on the model. Measure the complete path when validating latency-sensitive designs.','aggregation'],
      {id:'nexus3500',name:'Nexus 3500 Series',purpose:'Identify Nexus 3524 and 3548 switches in installed low-latency Ethernet networks. Check the exact PID, port activation and software before reusing an older chassis.',variant:'aggregation',
        source:'https://www.cisco.com/c/en/us/products/collateral/switches/nexus-3548-switch/data_sheet_c78-707001.html'},
      {id:'nexus-smartnic',name:'Nexus SmartNIC',purpose:'Use a programmable FPGA adapter for supported low-latency workloads. Trace data across the host’s PCIe slot and out the cable-facing network port.',variant:'embedded',
        source:'https://www.cisco.com/c/en/us/products/interfaces-modules/nexus-smartnic/index.html',
        path:['Host application','PCIe Nexus SmartNIC','Ethernet network','Peer'],interfaces:[
          ['Host connection','PCIe interface','Seat the adapter in a supported server system and verify driver or application support.'],
          ['Network connection','Ethernet interface','Connect the adapter to the appropriate fabric port and match speed and optical or copper media. Verify acceleration and timing separately from basic connectivity.'],
        ]},
    ]),
    family('mds','MDS storage networking','Fibre Channel storage fabric','switch','storage',storage,cisco+'/c/en/us/products/collateral/storage-networking/mds-9700-series-multilayer-directors/guide-c07-738795.html',[
      ['mds9100','MDS 9100 Series','Deploy a fixed Fibre Channel switch near hosts and storage. Trace fabric login and zoning at the edge before investigating an upstream SAN path.'],
      ['mds9200','MDS 9200 Series','Connect native Fibre Channel devices or extend storage across an IP network using a supported multiservice model.', 'aggregation',[
        fc,
        ['IP storage connection','Ethernet ports on applicable models','Use the designated IP storage ports for services such as Fibre Channel over IP. Trace the IP path to the remote storage fabric independently.'],
        management,power,
      ]],
      ['mds9300','MDS 9300 Series','Aggregate host and storage Fibre Channel links on a dense fixed SAN switch. Compare interface and fabric statistics when investigating storage latency.','aggregation'],
      ['mds9700','MDS 9700 Series','Scale the SAN fabric using modular Fibre Channel directors.','coreChassis'],
    ]),
    family('fabric-control','ACI & Nexus Dashboard','Fabric control, operations, and assurance','service',[
      service('Fabric API','HTTPS or declarative policy','Operators describe segments, policies, or fabric settings in a controller or orchestrator.'),
      service('Fabric devices','Management network','Switches receive configuration and report telemetry. Workload packets traverse the switch fabric.'),
    ],['Network engineer','Fabric platform','Nexus leaf or spine'],'/software/index.html',[
      ['apic','ACI APIC','Apply policy to an ACI fabric. An endpoint group represents a set of endpoints with common policy. APIC manages the fabric.'],
      {id:'ndfc',name:'Nexus Dashboard Fabric Controller',variant:'service',
        purpose:'Define and deploy network intent for supported NX-OS fabrics. Verify the actual leaf interfaces and overlay after attaching a network in Nexus Dashboard.',
        source:'https://www.cisco.com/c/en/us/td/docs/dcn/nd/4x/articles-421/working-with-fabric-segmentation-and-security-vxlan.html',
        path:['Network intent','Nexus Dashboard attachment preview','Nexus leaf interfaces','VXLAN segment and hosts'],interfaces:[
          ['Network intent','VLAN and Layer 2 VNI','A VXLAN Network defines the segment. A leaf attachment specifies which switch and local interfaces need that segment.'],
          ['Preview and deployment','Pending device configuration','Inspect the generated commands for each leaf. Select the reviewed network deployment scope before applying the pending commands.'],
          ['Leaf forwarding','Local VLAN and remote VTEP','Read the running attachment and EVPN/VXLAN state. Prove that hosts on different leaves can exchange traffic.'],
        ]},
      ['nexus-hyperfabric','Nexus Hyperfabric','Use a managed fabric workflow to design, deploy, and operate supported distributed Nexus fabrics.'],
      ['nexus-nd-insights','Nexus Dashboard Insights','Use network telemetry to identify operational anomalies and fabric issues in supported deployments.'],
      ['nexus-data-broker','Nexus Dashboard Data Broker','Direct mirrored network traffic to appropriate monitoring tools. Verify the copy path without assuming it follows the application’s live path.'],
      {id:'nexus-dashboard',name:'Nexus Dashboard',variant:'service',
        purpose:'Manage, observe, and analyze supported data-center fabrics. A physical cluster has separate paths for operator access, fabric-facing data, and server hardware management.',
        source:'https://www.cisco.com/c/en/us/products/collateral/data-center-analytics/nexus-dashboard/datasheet-c78-744371.html',
        path:['Fabric devices and APIC','Fabric-facing data network','Nexus Dashboard cluster','Operator'],interfaces:[
          ['Dashboard data network','Fabric connectivity','Connect the supported fabric or controller paths for collection and cluster services. Review the deployment guide for the node and release.'],
          ['Dashboard management network','Operator access and management services','Reach the application through the configured cluster management interface.'],
          ['Server hardware management','Cisco IMC','Use the dedicated CIMC connection on physical appliances to provision and inspect the server independently of the Dashboard application.'],
        ]},
      ['nxos','Nexus NX-OS','Recognize the network operating system on Nexus switches. Its interfaces, commands, and operational patterns differ from IOS XE.'],
    ]),
    family('ucs','UCS servers & fabrics','Compute, chassis, and server connectivity','server','server',['Application','UCS host','Fabric Interconnect or leaf','Network'],'/computing/servers-unified-computing-systems/index.html',[
      {id:'ucs-c220',name:'UCS C220 Rack Server',variant:'serverChassis',
        source:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/c220m6/install/c220m6/m_overview.html',
        purpose:'Compare compact 1 RU rack servers across installed and current generations. Trace local drives and workloads separately from the dedicated Cisco IMC path.',
        path:['Host workload','C220 compute and local drives','Host adapter','Leaf or Fabric Interconnect'],interfaces:[
          ['Hardware management','Dedicated Cisco IMC and local service access','Open the remote console over the management connection. Check the boot device and the state of any mapped virtual media separately from the host network.'],
          ['Host network','Integrated Ethernet or installed adapter','Identify the fitted port type and route to the appropriate leaf or Fabric Interconnect before testing an application.'],
          ['Local storage','Generation and backplane-specific front bays','Compare media, bay numbering, and the installed controller before tracing an alert to its physical device.'],
        ]},
      {id:'ucs-c240',name:'UCS C240 Rack Server',variant:'serverChassis',
        source:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/c240m6/install/b-c240-m6-install-guide/m-overview.html',
        purpose:'Compare larger rack servers when local storage or expansion requirements call for them. Distinguish front drive trays, rear I/O, and generation-specific management connections.',
        path:['Application client','Leaf or Fabric Interconnect','Host VIC or integrated Ethernet','C240 compute and storage'],interfaces:[
          ['Front and rear storage','Backplane and supported controller','Trace a physical drive to its numbered bay and the existing virtual drive. Confirm media, layout, and serviceability in the installed configuration.'],
          ['Workload I/O','PCIe, mLOM, or model-specific slots','Map the installed adapter and its uplinks to both the network switch and the host’s logical interfaces.'],
          ['Dedicated management','Cisco IMC network port','Check management from the operations network independently of host traffic, boot, and storage health.'],
        ]},
      {id:'ucs-vic',name:'UCS Virtual Interface Cards',variant:'embedded',
        source:'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/unified-computing-system-adapters/ucs-vic-15000-series-ds.html',
        purpose:'Compare the PCIe, modular LAN-on-motherboard, and internal chassis adapters that present Ethernet and storage interfaces to UCS hosts.',
        path:['Host vNIC or vHBA','UCS VIC logical uplink','External socket or internal chassis fabric','Leaf or Fabric Interconnect'],interfaces:[
          ['Host connection','PCIe, mLOM, or supported chassis connector','Match the adapter part number to the installed server, mounting location, and required firmware.'],
          ['External or internal fabric','Ethernet links and model-specific port groups','Trace the actual adapter sockets or chassis fabric lanes to the upstream switch. Check the cable, selected speed, and physical uplink pairing for the operating mode.'],
          ['Logical host interfaces','vNICs and vHBAs','Identify the uplink bound to each interface. Verify application and storage reachability from the host, and check its dedicated management path independently.'],
        ]},
      ['ucs-x9508','UCS X9508 Chassis','Host modular compute nodes. Chassis fabric modules and upstream fabric design determine the node connectivity.','serverChassis'],
      {id:'ucs-fi',name:'UCS Fabric Interconnect',variant:'aggregation',
        purpose:'Connect server fabrics to upstream Ethernet and storage networks. Compare the exact chassis-facing, unified, and upstream port groups, and separate the UCS management cluster from application traffic.',
        source:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/hw/6454-install-guide/6454/6454_chapter_0111.html',
        path:['Server adapter','IO module or rack server connection','Cisco UCS Fabric Interconnect','Upstream Ethernet or Fibre Channel'],interfaces:[
          ['Server port','Chassis I/O module or supported rack-server connection','Trace each server path to its corresponding Fabric A or Fabric B interconnect. Verify the configured server role and operational member links.'],
          ['Network uplink and unified ports','Ethernet, FCoE, or supported native FC','Use the exact model and software port table. Select compatible port roles, speeds, and media for LAN and storage, then test the intended service independently.'],
          ['Management and cluster','OOB management, serial console, and L1/L2','Identify the management path and the peer cluster links separately from the workload fabrics.'],
        ]},
    ]),
    family('ucs-classic-blade','UCS 5108 and B-Series','Blade servers, chassis enclosures, and I/O modules','serverChassis','server',
      ['Workload','B-Series blade and VIC','UCS 5108 midplane and I/O module','Fabric Interconnect','Ethernet or Fibre Channel network'],
      'https://www.cisco.com/c/en/us/products/collateral/servers-unified-computing/ucs-5100-series-blade-server-chassis/data_sheet_c78-526830.html',[
      {id:'ucs-5108',name:'UCS 5108 blade chassis',variant:'serverChassis',
        purpose:'Host B-Series blades in a shared enclosure with a passive midplane, two chassis fabric bays, and chassis power and cooling. Compare the blade slots, I/O module placements, and power input variants.',
        interfaces:[
          ['Blade attachment','Half-width blade slots through the chassis midplane','Check how much of the slot grid a blade occupies. Its adapter connects inside the enclosure to the installed chassis I/O modules.'],
          ['Chassis fabric bays','Fabric A and B','Trace each rear I/O module to the corresponding external Fabric Interconnect. Confirm the qualified attachment and link members on both sides.'],
          ['Power and cooling','Shared power bays, AC or DC inputs, and fan modules','Trace the fitted supply and its feed before checking the enclosure power policy and airflow.'],
        ]},
      {id:'ucs-5108-iom',name:'UCS 5108 I/O modules',variant:'embedded',
        purpose:'Carry blade Ethernet and storage traffic between the chassis midplane and the corresponding Fabric Interconnect. Inspect the uplink count, media, and pair compatibility for the selected I/O module.',
        source:'https://www.cisco.com/c/en/us/products/collateral/servers-unified-computing/datasheet-c78-742624.html',
        interfaces:[
          ['Midplane side','Internal adapter lanes','Trace the blade VIC through the matching chassis fabric. The internal connection is part of the enclosure assembly.'],
          ['Fabric side','10, 25, or 40 GbE depending on I/O module','Match approved transceivers or cables and the assigned server port on the Fabric Interconnect. Verify discovery and active group membership.'],
        ]},
      {id:'ucs-b-series',name:'UCS B-Series blade servers',variant:'serverChassis',
        purpose:'Run workloads on a blade provisioned through UCS Manager. Compare local storage, chassis slot occupancy, and embedded adapter paths. Follow vNICs and vHBAs separately to LAN and SAN.',
        source:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/hw/blade-servers/B200M6/m_overview.html',
        interfaces:[
          ['Local connections','Blade-dependent drives and service access','Inspect the blade model for storage bays, indicators, and local KVM. Check the boot target before relying on a local drive.'],
          ['Internal fabric connection','VIC and chassis midplane','Map each service-profile interface to the assigned fabric. Verify the compatible hardware and boot path before moving a profile.'],
        ]},
    ]),
    family('ucs-modular-compute','UCS X-Series compute & expansion','Compute blades and chassis-based accelerators','server','server',['Compute node','Chassis connector','Intelligent Fabric Module','Fabric Interconnect'],'https://www.cisco.com/site/us/en/products/computing/servers-unified-computing-systems/x-series/index.html',[
      {id:'ucs-x210c',name:'UCS X210c Compute Node',variant:'serverChassis',purpose:'Use a two-socket Intel Xeon compute node in the X9508 chassis. Compare generations and distinguish local drive bays from the fabric connectors that carry host traffic.',source:'https://www.cisco.com/c/en/us/products/collateral/servers-unified-computing/ucs-x-series-modular-system/ucs-x210c-m8-compute-node-ds.html'},
      {id:'ucs-x215c',name:'UCS X215c Compute Node',variant:'serverChassis',purpose:'Use a two-socket AMD EPYC compute node in X-Series. For a hyperconverged deployment, match CPU, supported local NVMe storage, and redundant host connectivity to the cluster requirements.',source:'https://www.cisco.com/c/en/us/products/collateral/servers-unified-computing/ucs-x-series-modular-system/ucs-x215c-m8-compute-node-ds.html'},
      {id:'ucs-x410c',name:'UCS X410c Compute Node',variant:'serverChassis',purpose:'Use a four-socket compute node for large or memory-intensive workloads. Trace the node’s fabric connections through the X9508 and its profile through Intersight.',source:'https://www.cisco.com/c/en/us/products/collateral/servers-unified-computing/ucs-x-series-modular-system/ucs-x410c-m8-compute-node-aag.html'},
      {id:'ucs-x440p',name:'UCS X440p PCIe Node',variant:'serverChassis',purpose:'Add supported PCIe accelerators to a paired compute node. Their traffic crosses the chassis X-Fabric connection to the host.',path:['GPU or accelerator','X440p PCIe node','X9416 X-Fabric Module','Paired compute node'],source:'https://www.cisco.com/c/en/us/products/collateral/servers-unified-computing/ucs-x-series-modular-system/ucs-x440p-pcle-node-ds.html'},
    ]),
    family('ucs-ai-servers','UCS rack compute & AI servers','Expandable and accelerated rack servers','server','server',['Workload','UCS rack host','Front-end or backend NIC','Ethernet leaf'],'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/UCS_CVDs/cisco_ai_pod_for_training_design.html',[
      {id:'ucs-c245',name:'UCS C245 Rack Server',variant:'serverChassis',purpose:'Use an AMD EPYC rack server for storage-heavy and general-purpose workloads. Compare disk bays, host network expansion, and dedicated server management.',source:'https://www.cisco.com/c/en/us/products/collateral/servers-unified-computing/ucs-c-series-rack-servers/ucs-c245-m8-rack-server-ds.html'},
      {id:'ucs-c845a',name:'UCS C845A M8 AI Server',variant:'serverChassis',purpose:'Scale PCIe GPU capacity on a rack server. Match the chosen accelerator and NIC options to the application, storage, and cluster networks.',source:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/c845am8/install/b-c845A-m8-hig/m-overview.html'},
      {id:'ucs-c880a',name:'UCS C880A M8 AI Server',variant:'serverChassis',purpose:'Connect an eight-GPU Blackwell Ultra server to a high-speed backend. Identify the board-integrated cluster ports, separate front-end adapters, and dedicated server management.',source:'https://www.cisco.com/c/en/us/products/collateral/servers-unified-computing/ucs-c-series-rack-servers/ucs-c880a-m8-rack-server-ds.html'},
      {id:'ucs-c885a',name:'UCS C885A M8 AI Server',variant:'serverChassis',purpose:'Train or serve large models with an eight-GPU rack system. Follow the dedicated backend NICs to their assigned leaves, then identify the separate workload and BMC paths.',source:'https://www.cisco.com/c/en/us/products/collateral/servers-unified-computing/ucs-c-series-rack-servers/ucs-c885a-m8-ds.html'},
    ]),
    family('compute-management','Intersight & hyperconverged infrastructure','Compute operations','service',[
      service('Management identity','HTTPS and API','Operators manage inventory, server policies, and workflows in a management platform.'),
      service('Managed endpoint','Connector session','Supported systems report inventory and receive management changes using a connector or management endpoint.'),
    ],['Compute operator','Management platform','UCS endpoint'],'/computing/index.html',[
      {id:'intersight',name:'Cisco Intersight',variant:'service',
        purpose:'Manage inventory and profiles for supported Cisco compute. Inspect the shared policy scope and compare pending deployment actions against the configuration running on a server.',
        source:'https://www.cisco.com/c/en/us/td/docs/unified_computing/Intersight/b_Intersight_Managed_Mode_Configuration_Guide/m_server_profiles.html',
        path:['Compute operator','Intersight server profile','Fabric Interconnect','Assigned UCS server'],interfaces:[
          ['Operator access','Intersight console or API','Review affected targets, attached policy revisions, and pending deployment or activation before applying a change.'],
          ['Server profile','Desired configuration','Associates policies and hardware resources with the selected node. Templates provide repeatable settings across related profiles.'],
          ['Managed node','Runtime configuration','Check the actual vNIC placement, VLAN availability, and workload reachability after the required changes take effect.'],
        ]},
      {id:'ucs-nutanix',name:'Cisco Compute Hyperconverged with Nutanix',variant:'service',
        purpose:'Run virtual machines and distributed storage on a supported Cisco compute cluster. Trace Controller VM replication, guest traffic, and the management path separately during an uplink failure.',
        source:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/UCS_CVDs/CCHC_Nutanix_IMM.html',
        path:['Guest VM','AHV host and Controller VM','UCS Fabric Interconnect','Cluster peers or workload network'],interfaces:[
          ['Host and Controller VM','Tagged cluster VLAN','Carries peer traffic for the hosts and Controller VMs, which run the distributed storage services.'],
          ['Guest networks','Virtual switch and tagged VLANs','Connect each guest network through its assigned uplink policy. Test whether the application can still do storage I/O.'],
          ['Cluster and server management','Prism and Cisco Intersight','Use Prism for cluster health and Intersight for supported server and fabric configuration. Check the affected node from the remaining peers.'],
        ]},
      ['cimc','Cisco Integrated Management Controller','Administer supported servers out of band. Verify management can remain operational when the host OS network is unavailable.'],
      ['flexpod','FlexPod','Recognize an integrated infrastructure design combining Cisco networking and compute with NetApp storage.'],
    ]),
  ]),
  domain('provider','Provider & optical','Move traffic between sites, carriers, and optical spans.', [
    family('provider-routing','IOS XR routing platforms','Provider access, aggregation, and core','router','wan',core,'/networking/sdwan-routers/8000-series/index.html',[
      ['ncs540','NCS 540 Series','Aggregate service-provider access links near customer or mobile sites.'],
      {id:'ncs560',name:'Cisco NCS 560 Series',variant:'chassis',
        purpose:'Aggregate metro Ethernet and mobile transport services with a modular IOS XR access router. Compare the service-facing interface modules with the route processors, management ports, timing connections, and power feeds.',
        source:'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-560-series-routers/datasheet-c78-740297.html',
        path:['Customer or mobile handoff','NCS 560 interface module','Routed metro aggregation','Provider core'],interfaces:[
          ['Interface modules','Service-facing copper and optical links','Validate the installed module, optics, and supported speed. Compare an affected access circuit with its routed uplink.'],
          ['Route processor management','Management Ethernet and local console','Operate the router through its dedicated management network. Verify telemetry access separately from customer forwarding.'],
          ['Timing interfaces','Clock reference and synchronization','Identify the timing input on the installed route processor. Verify timing independently of packet transport.'],
        ]},
      ['cisco8100xr','Cisco 8100 Series Routers','Use a fixed IOS XR platform in provider or large-scale IP networks. This Cisco 8000 family is distinct from the similarly numbered enterprise secure routers.','aggregation'],
      ['cisco8200xr','Cisco 8200 Series Routers','Use a fixed Cisco 8000 IOS XR router for high-capacity provider edge or aggregation. Plan the handoff around the port media and speeds supported on the selected platform.','aggregation'],
      ['cisco8800','Cisco 8800 Series Routers','Use a modular Cisco 8000 chassis for high-capacity core, aggregation, or edge roles.','coreChassis'],
    ]),
    family('asr9000-edge','ASR 9000 service edge','Fixed and modular IOS XR platforms for provider aggregation and customer services','router','wan',core,
      'https://www.cisco.com/c/en/us/support/routers/asr-9000-series-aggregation-services-routers/series.html',[
      {id:'asr9000',name:'Cisco ASR 9000 Series routers',variant:'coreChassis',
        purpose:'Terminate customer Ethernet, IP VPN, and broadband subscriber services at the provider edge. Compare compact fixed Ethernet systems with chassis that accept separate line cards, control boards, and fabric components.',
        path:['Customer handoff','Ingress Ethernet line card','ASR 9000 forwarding fabric','Egress line card or provider link','Remote customer or IP service'],
        interfaces:[
          ['Service-facing Ethernet','Fixed cages, port adapters, or line cards','Identify the chassis, installed module, port mode, and supported optics before selecting a handoff. IOS XR uses the physical rack, slot, module, and port to identify interfaces.'],
          ['Control and fabric','Route switch processor or separate route processor and fabric cards','Compare chassis that integrate switching fabric with the route switch processor and chassis with separate fabric boards. Verify slot and generation compatibility before a hardware change.'],
          ['Operations access','Dedicated management, local console, and timing','Keep management and synchronization paths identifiable alongside the customer connections. Read control-plane reachability and customer service independently.'],
        ]},
      {id:'asr9000-modules',name:'ASR 9000 line cards and chassis modules',variant:'embedded',
        purpose:'Distinguish the Ethernet module that meets the customer handoff from control, timing, and internal fabric modules. Use the compatibility tables for your exact chassis, paired hardware, and IOS XR release.',
        source:'https://www.cisco.com/c/en/us/td/docs/iosxr/asr9000/hardware-install/overview-reference/b-asr9k-overview-reference-guide/b-asr9k-overview-reference-guide_chapter_01.html',
        path:['Customer or transport optic','ASR 9000 line card','Internal chassis fabric','Other network interface'],
        interfaces:[
          ['Ethernet line card','Customer and provider Ethernet cages','Select the card variant and port mode that support the required access, aggregation, and service policy on the chosen chassis.'],
          ['RSP or RP','Out-of-band management, console, and supported timing connectors','Inspect the front connections and confirm which processor module the chassis uses. A route switch processor also contains switching fabric.'],
          ['Fabric card','Internal chassis attachment','Identify the correct chassis and fabric generation. The fabric moves traffic between installed line cards.'],
        ]},
      {id:'asr9000v',name:'Cisco ASR 9000v and 9000v-V2 satellite shelves',variant:'aggregation',
        purpose:'Place customer-facing Ethernet ports in a separate shelf managed by a supported IOS XR host. Compare the access interfaces, dedicated inter-chassis links, and power connectors before deploying an extender.',
        source:'https://www.cisco.com/c/en/us/td/docs/routers/asr9000/hardware/satellite/installation/guide/b-asr9000-satellite-hig/asr9kvsatovr.html',
        path:['Customer access','Satellite SFP','Satellite ICL','Host IOS XR virtual interface','Provider network'],
        interfaces:[
          ['Customer-facing ports','44 × SFP · up to 1 GbE','Connect the access circuit at its assigned port. The connected host presents the shelf ports as virtual interfaces.'],
          ['Inter-chassis uplinks','4 × SFP+ · 10 GbE','Connect the shelf to the designated host port. Verify discovery, stable satellite state, and the remote port mapping before checking customer traffic.'],
          ['Shelf service and power','Front-mounted cooling, power, local management, and console','Use the local connectors for shelf maintenance. In-band configuration and the deployed service come from the host.'],
        ]},
    ]),
    family('ncs-packet-routing','NCS 5500 and 5700 packet routing','Fixed and modular IOS XR platforms for metro, provider edge, and core','router','wan',core,
      'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5500/hardware-install/b-ncs5500-hardware-installation-guide/b-ncs5500-hardware-install-guide_chapter_01.html',[
      {id:'ncs5500',name:'NCS 5500 Series routers',variant:'aggregation',
        purpose:'Aggregate service and backbone interfaces on a fixed or modular IOS XR router. Compare front network ports, route processor access, timing connections, and the modular fabric behind the rear fan trays.',
        interfaces:[
          ['Service ports and adapter bays','Built-in Ethernet cages or installed interface modules','Match the port group, optic, and hardware-specific mode to the routed or transported service.'],
          ['Modular fabric','Line cards, route processors, fabric cards, and fans','Inspect the slot and fabric generation before planning a card change. A supported modular chassis can use common NCS 5700 cards under the documented hardware and software conditions.'],
          ['Management and timing','Local console, out-of-band Ethernet, and model-specific references','Verify the management and synchronization paths independently of customer-facing interfaces.'],
        ]},
      {id:'ncs5700',name:'NCS 5700 Series fixed routers',variant:'aggregation',
        purpose:'Provide higher-speed IOS XR aggregation through model-specific client cages, port groups, or adapter bays. Compare 25, 100, and 400 GbE attachments and the supported port modes.',
        source:'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5500/hardware-install/b-ncs5700-hardware-installation-guide-fixed-port/m-ncs-5700-router-overview.html',
        interfaces:[
          ['Port groups','Native Ethernet speeds and breakout','Check the supported configuration for the exact router and groups of ports. A change on one cage can change available rates or disable neighboring cages in its group.'],
          ['Modular fixed designs','Replaceable adapter or route processor on selected models','Check where the selected router accepts a port adapter or replaceable route processor before reserving customer circuits.'],
          ['Management and timing','Out-of-band and local service connections','Identify the management interface and the timing references supported on the actual hardware.'],
        ]},
      {id:'ncs5500-line-cards',name:'NCS 5500 and 5700 chassis modules',variant:'embedded',
        purpose:'Choose compatible line cards, modular port adapters, fabric cards, and route processors for a documented chassis and software combination. Distinguish external Ethernet handoffs from internal switching fabric connections.',
        source:'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-5500-series/datasheet-c78-742016.html',
        path:['Provider circuit','Port adapter or line card','Internal fabric','Egress line card or adapter','Remote customer or core router'],interfaces:[
          ['Line card and modular port adapter','Ethernet interfaces and replaceable media banks','Check chassis compatibility, slot, release, and port mode. Verify usable capacity and neighboring-port constraints.'],
          ['Fabric card','Chassis-specific internal switching connection','Identify the required fabric generation and its matched fans. Check the precise chassis and card combination before staging a module.'],
          ['Route processor','Control and management','Identify the control processor and its dedicated service connections. Compare route state and forwarding evidence independently.'],
        ]},
    ]),
    family('crosswork','Crosswork network control and telemetry','Topology, path computation, and collection jobs','service',[
      ['Topology and intent','Network model and policy constraints','Identify the devices, links, and service paths that participate in a proposed change.'],
      ['Live evidence','Device state and telemetry','Confirm which path the router actually selects and whether the corresponding signals arrive at the destination.'],
    ],['Operator','Crosswork Network Controller','Provider routers and collection jobs','Service outcome'],
    'https://www.cisco.com/c/en/us/products/collateral/cloud-systems-management/crosswork-network-automation/datasheet-c78-743456.html',[
      {id:'crosswork-automation',name:'Cisco Crosswork Network Controller',variant:'service',
        purpose:'Model the provider network, coordinate service provisioning and assurance, and manage traffic-engineering policies through the deployed routing and orchestration providers.',
        source:'https://www.cisco.com/c/en/us/products/collateral/cloud-systems-management/crosswork-network-automation/datasheet-c78-743456.html',
        path:['Operator intent','Crosswork Network Controller','Path computation or provisioning provider','Router forwarding and measurement'],interfaces:[
          ['Network view','Topology and inventory','Compare the expected transport paths with the links and constraints learned from the network.'],
          ['Policy decisions','Optimization Engine, SR-PCE, and headend state','Check the candidate path against the stated objective. Verify the installed path at the router and confirm which traffic selects it.'],
          ['Service and data views','VPN Service Health and Data Gateway jobs','Trace current health or telemetry to its underlying collection. Test the customer path independently.'],
        ]},
      {id:'sr-pce',name:'Cisco Segment Routing Path Computation Element',variant:'service',
        purpose:'Compute paths for segment-routing policies from the available topology and operator constraints. Cisco delivers SR-PCE as part of IOS XR on supported deployments.',
        source:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/crosswork-network-controller/7-2/CNC-Traffic-Engineering/b-cnc-traffic-engineering-7-2/traffic-engineering/srpce.html',
        path:['Network topology','SR-PCE path computation','PCEP to the policy headend','Selected forwarding path'],interfaces:[
          ['Topology inputs','Topology, metrics, and affinities','Check the information available to the PCE before relying on its computed path. Link attributes can affect eligibility.'],
          ['Policy and headend','PCEP session and computed segment list','Read the active candidate and confirm it meets the maintenance, delay, and loading objective.'],
          ['Acceptance tests','Headend forwarding and probe traffic','Confirm the intended customer route selects the policy. Check a separate route that stays on the existing forwarding path.'],
        ]},
      {id:'crosswork-data-gateway',name:'Cisco Crosswork Data Gateway',variant:'service',
        purpose:'Run Crosswork collection jobs close to managed devices and forward the collected data to the controller or an authorized external destination.',
        source:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/crosswork-infrastructure/7-1/AdminGuide/b_CiscoCrossworkAdminGuide_7_1/m-crosswork-data-gateway.html',
        path:['Provider router counters','Crosswork Data Gateway','Configured destination','Operator measurements'],interfaces:[
          ['Job assignment','Registered gateway and collection job','Identify the gateway worker, target device, and sensor path for the specific missing signal.'],
          ['Device side','Supported collection protocols, including gNMI dial-in','For dial-in, the collector initiates its session to the device. Check the authorized source, management route, and transport before editing the subscription.'],
          ['Destination side','Controller, Kafka, or gRPC','Verify a fresh sample at its designated destination with the expected source, interface, and timestamp.'],
        ]},
      {id:'support-router-crosswork-planning',name:'Cisco Crosswork Planning',variant:'service',
        purpose:'Model capacity and demand and rehearse how a proposed topology, maintenance event, or traffic shift would affect transport before deployment.',
        source:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/crosswork-planning/doc_portal/CrossworkPlanning_info_center.html',
        path:['Topology and demand inputs','Crosswork Planning model','Failure or growth scenario','Capacity or design decision'],interfaces:[
          ['Model inputs','Topology and traffic demand','Identify the age and coverage of the inputs before making a capacity decision.'],
          ['Scenario results','What-if planning model','Compare the simulated traffic paths and utilization with the design objective. Validate the selected change against live behavior when deployed.'],
        ]},
    ]),
    family('crosswork-orchestration','Crosswork service and workflow orchestration','Service intent, configuration, and job recovery','service',[
      ['Service change','Modeled parameters and ordered workflow steps','Check which provider applies configuration and where the workflow verifies the results.'],
      ['Recovery','Job history and live state','When a response is missing, inspect what actually happened before replaying a write.'],
    ],['Service request','Workflow and NSO','Managed devices','Verified outcome'],
    'https://developer.cisco.com/docs/crosswork/workflow-manager/getting-started/',[
      {id:'crosswork-nso',name:'Crosswork Network Services Orchestrator',variant:'service',
        purpose:'Translate service model inputs into coordinated device configuration. Review the intended service, the configuration database (CDB), and the live devices before deploying a change.',
        source:'https://nso-docs.cisco.com/guides/operation-and-usage/operations/lifecycle-operations',
        path:['Operator or API client','NSO service model and CDB','Network Element Drivers','Managed devices and service probes'],interfaces:[
          ['Service input','Model-based service parameters','Describe the intended service once. Inspect the device-level change it produces before committing it.'],
          ['Device configuration database','Compare, check-sync, and sync-from','Compare the cached device configuration with the device before accepting out-of-band changes into CDB.'],
          ['Device sessions','Network Element Drivers','Translate configuration operations to the supported interface of each managed device. A native dry run shows which commands are planned.'],
          ['Service verification','Live service check and workload probes','Check service-managed configuration on the actual devices and confirm that the service and adjacent traffic work.'],
        ]},
      {id:'crosswork-workflow',name:'Cisco Crosswork Workflow Manager',variant:'service',
        purpose:'Coordinate multistep network jobs using versioned workflow definitions and adapter activities. Inspect the job trail and underlying service state when execution encounters a timeout.',
        source:'https://developer.cisco.com/docs/crosswork/workflow-manager/getting-started/',
        path:['Approved service request','Versioned workflow definition','Worker and adapter activity','Independent service verification'],interfaces:[
          ['Definition','Serverless Workflow states and actions','Review the data supplied to each action and which branch handles an error or timeout.'],
          ['Execution','Job history and worker activity','Read the activity input, outcome, and selected adapter. A missing API response can occur after the server commits the write.'],
          ['Recovery','Read the service instance and test it','Compare the identified instance with the original intent. Verify live forwarding before resolving the job.'],
        ]},
    ]),
    family('crosswork-assurance-suite','Crosswork service assurance','VPN monitoring and independent performance measurements','service',[
      ['Service measurements','Native monitoring or external instruments','Check which probes actually observe each transport service and its endpoints.'],
      ['Operational interpretation','Coverage and service health','Compare telemetry collection status with the actual service’s loss, latency, or traffic outcome.'],
    ],['Provider service','Measurements and monitoring rules','Assurance view','Operator'],
    'https://www.cisco.com/c/en/us/support/cloud-systems-management/provider-connectivity-assurance-sensors/series.html',[
      {id:'crosswork-service-health',name:'Cisco Crosswork Network Controller Service Health',variant:'service',
        purpose:'Monitor modeled VPN services in Crosswork Network Controller. Check the scope of Basic and Advanced monitoring before interpreting a healthy status.',
        source:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/crosswork-network-controller/7-2/ServiceHealthGuide/bk-crosswork-network-controller-7-2-service-health-guide/g-get-started/service-health-monitoring-workflows.html',
        path:['Provisioned VPN','Monitoring rules and profile','Assurance Graph','Independent service evidence'],interfaces:[
          ['Basic monitoring','Device and attachment circuit evidence','Check the service’s active rules and which failures they can detect. A forwarding circuit can still have measurable degradation.'],
          ['Advanced monitoring','Supported performance measurements and thresholds','Choose the approved profile for the target VPN and verify which performance measurements appear.'],
          ['Assurance Graph','Symptoms and monitoring status','Compare an active symptom with a customer traffic test in the same direction.'],
        ]},
      {id:'crosswork-assurance',name:'Cisco Crosswork Assurance',variant:'service',
        purpose:'Collect active and passive measurements for service assurance, using sensors and measurement locations appropriate to the deployment.',
        source:'https://docs.crossworkassurance.cisco.com/docs/product-names-and-workspaces',
        path:['Service or test agent','Assurance measurement','Crosswork Assurance analytics','Operator'],interfaces:[
          ['Measurement sources','Physical and software test points','Confirm which endpoints and traffic paths the configured test observes.'],
          ['Assurance analytics','Service performance over time','Compare measured delay, loss, and availability with the relevant service threshold and customer outcome.'],
        ]},
      {id:'crosswork-sensors',name:'Cisco Crosswork Assurance Sensors',variant:'service',
        purpose:'Place physical or software sensors on the designated service path for active or passive measurements. Check the form factor and lifecycle of the exact model.',
        source:'https://www.cisco.com/c/en/us/support/cloud-systems-management/provider-connectivity-assurance-sensors/series.html',
        path:['Monitored network segment','Assurance sensor','Configured performance tests','Assurance analytics'],interfaces:[
          ['Measurement interfaces','Ethernet ports or software test points','Identify the actual service path attached to the instrument and validate what the measurement represents.'],
          ['Management and reporting','Separate administration and metric collection','Verify the sensor management path and confirm fresh readings appear at the assigned analytics service.'],
        ]},
      {id:'crosswork-cloud',name:'Cisco Crosswork Cloud',variant:'service',
        purpose:'Recognize the installed Crosswork Cloud Network Insights, Traffic Analysis, and Trust Insights services and check the published retirement milestones for the deployment.',
        source:'https://www.cisco.com/c/en/us/products/collateral/cloud-systems-management/crosswork-cloud/crosswork-cloud-network-traffic-trust-insights-eol.html',
        path:['Provider routing and traffic data','Crosswork Cloud analysis','Operations and lifecycle planning']},
    ]),
    family('optical','Ethernet optics and cabling','Client Ethernet media, pluggable ports, and breakout','optical','optical',['Host Ethernet port','Pluggable module','Optical or copper cable','Compatible far-end module'],
      'https://www.cisco.com/c/en/us/products/interfaces-modules/transceiver-modules/index.html',[
      {id:'sfp',name:'SFP, SFP+, and SFP28 modules',variant:'transceiver',
        purpose:'Connect a supported host port using copper Ethernet, a duplex fiber pair, or complementary single-fiber optics. Compare the optic’s Ethernet application, reach, fiber grade, and required port settings.',
        source:'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/gigabit-ethernet-gbic-sfp-modules/datasheet-c78-366584.html',
        interfaces:[
          ['Cable-facing connector','RJ-45, duplex LC, or single LC','Match the connector, medium, optical wavelength, and approved length to the intended peer. Complementary BiDi optics exchange transmit and receive wavelengths over one strand.'],
          ['Electrical host interface','SFP, SFP+, or SFP28 edge','Check the supported speeds and optics for the host port. Where required, match the host and peer forward error correction (FEC) as well.'],
        ]},
      {id:'qsfp',name:'QSFP+ and QSFP28 Ethernet modules',variant:'transceiver',
        purpose:'Connect 40 or 100 GbE with duplex or parallel fiber. A shared connector can carry different optical applications. Use a qualified optical peer and a host mode that supports the intended service.',
        source:'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/datasheet-c78-736282.html',
        interfaces:[
          ['Optical connector','Duplex LC or parallel MPO','Read the exact PID and its interface type. Check whether the module combines wavelengths internally or uses separate fibers for the lanes.'],
          ['Electrical host interface','QSFP+ or QSFP28 edge','Verify the negotiated or configured rate. If using a fanout, confirm that this exact optical module, host port, and release support the breakout mode.'],
        ]},
      {id:'qsfp-dd-ethernet',name:'QSFP-DD Ethernet modules',variant:'transceiver',
        purpose:'Use 400 GbE Ethernet on a qualified higher-density port. Compare duplex optics with parallel alternatives and identify which variants can serve independent lower-rate endpoints.',
        source:'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/datasheet-c78-743172.html',
        path:['400 GbE host cage','QSFP-DD client Ethernet optic','Duplex link or approved parallel fanout','Compatible remote module or breakout peers'],interfaces:[
          ['Optical connector','Duplex LC or parallel MPO','Check fiber type, connector polish, and lane mapping. DR4 uses parallel single-mode fiber, and FR4 multiplexes wavelengths over a duplex pair.'],
          ['Electrical host interface','QSFP-DD edge','Check platform and release support for the selected Ethernet application. For breakout, verify the child interfaces independently of optical power.'],
        ]},
    ]),
    family('coherent-optics','Coherent optics and pluggable line systems','Router-hosted wavelengths and optical amplification','transceiver',[
      ['Host interface','Supported router cage','Identify the module and confirm host and release support for the intended optical application.'],
      ['Optical side','Duplex fiber interface','Follow each port to the coherent optic, multiplexer, or fiber span shown in the engineered optical design.'],
    ],['Router','Coherent wavelength','Optical line system','Remote coherent receiver'],
    'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/datasheet-c78-744377.html',[
      {id:'acacia',name:'Acacia coherent pluggables',variant:'transceiver',
        purpose:'Generate or receive a tunable dense wavelength division multiplexing (DWDM) channel directly from a compatible router cage. Choose a line application supported by the optics, both routers, and the optical design.',
        source:'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/datasheet-c78-744377.html',
        path:['Host Ethernet interface','Coherent QSFP-DD module','Assigned DWDM channel','Far-end coherent receiver'],interfaces:[
          ['Host-side interface','QSFP-DD electrical edge','Check potential differences between the host Ethernet application and the optical line application. Validate the part number against the router’s compatibility documentation.'],
          ['Optical line connector','Duplex single-mode fiber','Match the engineered carrier, line mode, and error correction at both endpoints. Receiver power and decoder lock provide different evidence.'],
        ]},
      {id:'qdd-ols',name:'QSFP-DD Pluggable Open Line System',variant:'transceiver',
        purpose:'Use a supported router to host the booster and preamplifier for a small optical line system. A separate coherent module supplies the optical signal.',
        source:'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/qsfp-dd-plug-open-line-system-ds.html',
        path:['Coherent optic or mux','OLS COM side','OLS LINE side and fiber span','Far-end OLS and coherent optic'],interfaces:[
          ['Host interface','Router cage and management','Confirm router and release support for the amplifier module. The module uses the host for management and power.'],
          ['COM and LINE','Two duplex CS/UPC ports','Trace COM toward the local coherent optic or multiplexer, and LINE toward the span. Use the cable types in the approved optical design.'],
        ]},
    ]),
    family('optical-line','Optical shelves and wavelength switching','Transponders, amplification, and optical add/drop','optical',[
      ['Client handoff','Client Ethernet or transponder','Connect a client signal or router optic to the optical deployment. Identify where the client ends and the line system begins.'],
      ['Line side','DWDM span','Carry multiple wavelengths over fiber. Check channel plan, optical loss, and any amplifier or ROADM stages before commissioning.'],
      management,power,
    ],['Client router','Optical line system','Fiber span','Remote line system','Receiving router'],'https://www.cisco.com/c/en/us/support/optical-networking/category.html',[
      ['ncs1000','NCS 1000 Series','Transport client traffic over optical wavelengths. Trace Ethernet activity and line wavelengths separately when isolating an optical circuit.'],
      {id:'ncs1010',name:'NCS 1010 and 1020',variant:'optical',
        purpose:'Build a physical line for routed optical services. Use shelf measurements to trace optical power, gain, and span loss before changing a router’s coherent application.',
        source:'https://www.cisco.com/c/en/us/td/docs/optical/ncs1010/26xx/optical-apps/guide/optical-apps-config-guide-26xx/otdr/c-otdr-overview.html',
        path:['Local coherent source','Local line system','Fiber span','Remote line system and coherent receiver'],interfaces:[
          ['Add/drop and common paths','Shelf-specific optical interfaces','Identify the optical channel or composite signal you are measuring. Check the far-end direction in the engineered design.'],
          ['Span diagnostics','Optical time-domain reflectometry (OTDR)','Use saved traces and route records to locate a new loss feature. Identify which physical strand each trace describes.'],
          ['Receiver and service verification','Power, line status, and Ethernet traffic','Compare approved reference readings with current power, then verify bidirectional traffic separately.'],
        ]},
      {id:'ncs2000',name:'NCS 2000 Series',variant:'chassis',
        purpose:'Build a modular DWDM shelf that can add or drop selected wavelengths at a site and carry others onward through an express path.',
        source:'https://www.cisco.com/c/en/us/products/collateral/optical-networking/network-convergence-system-2000-series/data_sheet_c78-729221.html',
        path:['Incoming fiber span','Line card and wavelength switch','Local add/drop or express path','Transponder or next line span'],interfaces:[
          ['Shelf and controller','Service slots, controller bays, and management','Compare the installed shelf and card types before drawing conclusions from a card alarm or optical reading.'],
          ['Line and express','ROADM degree and EXP paths','Use the per-channel monitor and circuit plan to identify the assigned path. An express channel can stay live when a locally dropped service has a patch fault.'],
          ['Local add/drop','Fan-out and duplex circuit jumper','Trace the specific local pair from the wavelength-switch stage to the transponder. Verify the client service after restoring its optical path.'],
        ]},
      ['ncs4000','NCS 4000 Series','Recognize a converged optical and packet transport platform. Trace which layer handles the affected service before troubleshooting.','coreChassis'],
      ['ons15454','ONS 15454 Series','Recognize a long-deployed multiservice optical transport platform. Verify the installed card types and support milestones for the specific configuration.','chassis'],
      ['optical-passive','Optical passive components','Recognize passive filters and multiplexing components along a fiber path. They require no management interface, so inspect physical connections and optical measurements.','transceiver'],
    ]),
  ]),
  domain('broadband','Broadband & mobile','Connect subscriber access networks to shared provider services.',[
    family('provider-broadband','Cable broadband headend','DOCSIS MAC, access transport, and core routing','router','wan',
      ['Cable modem','Cable access plant','DOCSIS headend','Provider IP network'],'https://www.cisco.com/c/en/us/support/video/cbr-series-converged-broadband-routers/series.html',[
      ['cbr8','Cisco cBR-8 Converged Broadband Router','Recognize a cable access platform that terminates DOCSIS services and connects subscribers to the provider IP network.','coreChassis',[
        ['Cable access','DOCSIS cable services','The platform serves cable modem traffic. Investigate RF or remote PHY issues separately from upstream IP routing.'],
        ['IP uplink','Provider Ethernet','Forward aggregated traffic to the provider network. Verify the core handoff alongside subscriber-side service health.'],
        management,power,
      ]],
    ]),
    family('remote-phy-access','Remote PHY modules, nodes, and shelves','Digital Ethernet to DOCSIS RF','optical',[
      ['Core-facing transport','Ethernet over fiber','Check the RPD’s core association and phase timing as well as its Ethernet interface.'],
      ['Plant-facing path','Forward and return RF','Trace the downstream and upstream RF assignments to the modem’s service group.'],
    ],['Cable headend','Ethernet CIN','Remote PHY device','Coax segment','Modem'],'https://www.cisco.com/c/en/us/support/video/remote-phy-devices/series.html',[
      ['remote-phy','Remote PHY node modules','Convert between DOCSIS RF and Ethernet inside a compatible field node. Identify the optical module handoff and internal RF connections before tracing the coax distribution.','rugged'],
      ['support-video-gs7000-node','GS7000 nodes and optical hub','Trace fiber and coax through a GS7000 node. Verify whether the node uses analog optics or a compatible Remote PHY module.'],
      ['support-video-remote-phy-devices','Remote PHY shelves','Use a rack-mounted shelf for the physical-layer conversion between Ethernet and the local RF plant. The cBR-8 retains DOCSIS MAC and control functions.','chassis'],
    ]),
    family('broadband-subscribers','Broadband subscriber edge','Subscriber control, addressing, and forwarding','virtualRouter',[
      ['Subscriber onboarding','PPPoE or IPoE session','Identify the subscriber circuit, resolve authorization, and assign the approved address or prefix.'],
      ['Control to user plane','State control and packet redirect','In a disaggregated deployment the control plane installs forwarding state on the user plane.'],
      ['Provider transit','Subscriber IP traffic','The user plane forwards active subscriber traffic and advertises or exports the expected routes into the provider core.'],
    ],['Home router','Access aggregation','BNG user plane','Provider IP services'],'https://www.cisco.com/c/en/us/td/docs/routers/asr9000/software/26xx/cloud-native-bng/configuration/guide/b-cnbng-user-plane-cg-asr9000-26xx/cloud-native-bng-overview.html',[
      ['cloud-bng','Cloud Native Broadband Network Gateway','Separate subscriber management on the control plane from packet forwarding on the user plane. Check both roles when existing subscribers and new activations behave differently.'],
    ]),
    family('radio-transport','Mobile radio transport','Fronthaul Ethernet, timing, and aggregation','router',[
      ['Radio-facing transport','Ethernet eCPRI or supported CPRI','Follow the radio traffic to the optical port and match its configured interface mode to the service.'],
      ['Upstream handoff','Fronthaul Ethernet aggregation','Verify the authorized VLAN attachment, loss, and latency before relying on this path for the radio.'],
      ['Timing and management','Timing inputs and management interfaces','Trace the timing and operations paths separately from subscriber transport.'],
    ],['Radio unit','Cell-site transport','Fronthaul aggregation','Distributed unit'],'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5xx/fronthaul/BestPracticesGuide-CiscoFrontHaul.html',[
      ['ncs540-fronthaul','NCS 540 Fronthaul Routers','Connect radio units and distributed units across a fronthaul fabric. Select the intended Ethernet or legacy radio interface mode and verify transport independently of the mobile core.','aggregation'],
    ]),
    family('mobile-cloud-core','Ultra Cloud Core network functions','Cloud-native registration, sessions, policy, and user traffic','service',[
      ['Mobile signaling','Service-based control interfaces','Trace registration and the selected data session through their owning functions.'],
      ['User plane','N3 and N6 forwarding','Follow the programmed subscriber tunnel to the serving data network.'],
    ],['User equipment','Radio access network','Cloud-native core','Data network'],'https://www.cisco.com/c/en/us/support/wireless/index.html',
    mobileCoreProducts.filter(({id})=>!lteSoftware.has(id))),
    family('mobile-core','LTE packet core and policy','StarOS platforms, LTE gateways, and subscriber policy','service',[
      ['Access-side tunnel','Packet core transport','Receive subscriber traffic from the mobile access network through applicable transport and tunnel interfaces.'],
      ['Policy or session','Subscriber control service','Apply subscriber identity and session rules separately from forwarding user packets.'],
    ],['Mobile user','Radio access network','Mobile packet core','Internet or private service'],'https://www.cisco.com/c/en/us/support/wireless/index.html',[
      ['asr5000','ASR 5000 Series','Recognize an established physical StarOS mobile packet-core platform. Match front packet processing cards to the corresponding rear interfaces and check the installed gateway role.','coreChassis'],
      {id:'asr5500',name:'ASR 5500 Series',variant:'coreChassis',source:cisco+'/c/dam/en/us/td/docs/wireless/asr_5000/platform/ASR5500-Install.pdf',
        purpose:'Inspect the physical StarOS chassis used for mobile gateway workloads. Identify the front fabric and storage cards, then trace rear management, network interfaces, and data processing cards.'},
      ['mobile-policy','Cisco Policy Suite for Mobile','Use subscriber policy and charging interfaces to control allowed service behavior.'],
      ['mobile-epdg','Cisco evolved Packet Data Gateway','Recognize an interworking function that can connect suitable untrusted access such as Wi-Fi to a mobile packet core.'],
      ...mobileCoreProducts.filter(({id})=>lteSoftware.has(id)),
    ]),
  ]),
  domain('industrial','Industrial & IoT','Connect machines, remote sites, and rugged environments.', [
    family('ie','Catalyst Industrial Ethernet','Machine access and industrial aggregation','rugged','industrial',['Machine or PLC','Industrial switch','Cell aggregation','Plant network'],'/networking/switches/index.html',[
      ['ie3100','Catalyst IE3100 Series','Connect industrial endpoints in compact installations such as control cabinets.'],
      ['ie3200','Catalyst IE3200 Series','Use fixed industrial switching to connect machinery or other Ethernet endpoints in a cabinet.'],
      ['ie3300','Catalyst IE3300 Series','Use modular, rugged switching at an industrial cell or remote site.'],
      ['ie3400','Catalyst IE3400 Series','Connect OT devices in harsh locations. Confirm environmental rating, power, and design features for the specific model.'],
      ['ie3500','Catalyst IE3500 Series','Evaluate a newer rugged platform for access in industrial networks. Check the enclosure and front-panel connection requirements for the chosen variant.'],
      ['ie9300','Catalyst IE9300 Series','Aggregate industrial Ethernet using a rack-mount rugged platform.','aggregation'],
    ]),
    family('installed-industrial-switches','Installed Industrial Ethernet switches','Cabinet access, resilient cell networks, and plant aggregation','rugged','industrial',
      ['PLC or instrument','Industrial access switch','Plant aggregation','Operations application'],
      'https://www.cisco.com/c/en/us/support/switches/category.html',[
      {id:'ie2000',name:'Industrial Ethernet 2000 Series',
        purpose:'Connect machines at the cell edge. Compare DIN-rail, utility, and sealed IP67 models before choosing a copper or fiber uplink, power feed, or cabinet connection.',
        source:'https://www.cisco.com/c/en/us/products/collateral/switches/industrial-ethernet-2000-series-switches/datasheet-c78-730729.html'},
      {id:'ie3000',name:'Industrial Ethernet 3000 Series',
        purpose:'Connect controllers and field equipment on a modular DIN-rail switch. Trace the base uplinks and identify the fitted expansion module before tracing a cell port.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie3000/hardware/installation/guide/IE3000HIG/HIGOVERV.html'},
      {id:'industrial-classic-modules',name:'IE 3000 Ethernet expansion modules',
        purpose:'Compare copper, fiber and powered port modules. Follow the connection through the expansion backplane to the base switch and check the power source separately.',
        path:['PLC, field switch or powered endpoint','Expansion port','IE 3000 backplane','Base switch uplink'],
        interfaces:[
          ['Field-side port bank','Copper, fiber, or PoE','Check the installed module, supported media, and port numbering.'],
          ['Expansion connector','IE 3000 side backplane','Attach the expansion module to a compatible base system with the chassis powered down.'],
          ['PoE feed','Model-specific DC power','Confirm a supported supply and PoE budget for the installed module and devices.'],
        ],
        source:'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie3000/hardware/installation/guide/IE3000HIG/HIGOVERV.html'},
      {id:'ie4000',name:'Industrial Ethernet 4000 Series',
        purpose:'Connect machines or cell switches through a DIN-rail platform. Compare model-specific copper, fiber, and PoE banks and identify the port pair assigned to a PRP channel.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie4000/hardware/installation/guide/xml/b-cisco-ie-4000-hig/m-product-overview.html'},
      {id:'ie4010',name:'Industrial Ethernet 4010 Series',variant:'aggregation',
        purpose:'Consolidate cell links and powered devices in a plant rack. Match the optical and PoE banks to the installed model and identify its power feeds.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie4010/hardware/installation/guide/b-cisco-ie-4010-switch-hardware-installation-guide/m-product-overview.html'},
      {id:'ie5000',name:'Industrial Ethernet 5000 Series',variant:'aggregation',
        purpose:'Aggregate cell networks, with 10 GbE uplinks on the applicable model. Trace data uplinks, timing connections, and redundant power as separate systems.',
        source:'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie5000/hardware/installation/guide/ie5000_hig/higoverview.html'},
    ]),
    family('embedded-switching','Cisco embedded switching','Board-level switching for purpose-built systems','embedded',[
      ['System-side network','Board connector or backplane','Connect internal processors, peripherals, and carrier-board interfaces. Read the integrator’s hardware map before assuming a standard rack-switch layout.'],
      ['External network','Carrier or front-panel interface','Use the exported Ethernet or optical interface to reach the rest of the system network.'],
      ['Recovery access','Board-level console','Use the carrier-specific cable and pinout for management or local recovery.'],
      ['Board power','Host DC feed','The host or carrier board provides power. Check system constraints and cooling requirements before integration.'],
    ],['Embedded endpoint','Switch module','Carrier or network uplink','Industrial system'],cisco+'/c/en/us/products/collateral/switches/catalyst-ess9300-embedded-series/datasheet-c78-744825.html',[
      {id:'ess3300',name:'Embedded Services 3300 Series',purpose:'Connect equipment through an embedded switch. The main board offers eight Gigabit Ethernet links and two high-speed links. An optional 16-port expansion board adds carrier connections.',
        source:'https://www.cisco.com/c/en/us/products/collateral/switches/embedded-service-3000-series-switches/embedded-services-3300-series-ds.html',
        path:['Equipment endpoint','Carrier connector','Main or expansion board interface','Industrial network']},
      ['ess9300','Catalyst ESS9300 Embedded Series','Use a custom-carrier board for up to ten 1/10 GbE links, with a console and an optional dedicated management connection exported by the carrier.'],
      ['ess9300xmc','ESS9300 XMC+ module','Use the partner VPX carrier for switched copper, electrical backplane links, and rear optical paths. Plan local and remote management around the interfaces that build exposes.'],
    ]),
    family('embedded-routing','Cisco embedded routing','Board-level routing for rugged systems','embedded',[
      ['Switched LAN','Carrier-board Ethernet','Connect onboard endpoints to the module’s switched interfaces.'],
      ['Routed WAN','Gigabit Ethernet','Connect a routed interface to the host product’s WAN handoff. Validate route design independently of the connector choice.'],
      ['Management','Embedded console','Use the host system’s exposed console and supported management interfaces.'],
      ['Board power','Host DC feed','Power and cooling are part of the integrator’s system design.'],
    ],['Onboard endpoint','Embedded router','External WAN','Operations system'],'/networking/sdwan-routers/6300-embedded-series-router/index.html',[
      {id:'esr6300',name:'ESR6300 Embedded Series Router',purpose:'Connect onboard LAN devices to a remote network through an IOS XE board. Follow Ethernet from the carrier through the switched LAN and one of two routed combo WAN interfaces.',
        source:'https://www.cisco.com/c/en/us/td/docs/routers/embedded/6300/hardware/tech-guide/b-cisco-embedded-service-6300-series-router-hardware-technical-guide/m-product-overview.html',
        path:['Onboard endpoint','Carrier LAN connection','ESR6300 routed WAN','Selected external copper or fiber handoff','Operations system']},
    ]),
    family('ir','Cisco industrial routers','Remote and mobile industrial routing','rugged','industrialRouter',['Remote machine','Industrial router','Cellular or wired WAN','Operations center'],cisco+'/c/en/us/products/collateral/networking/industrial-routers-gateways/industrial-router-portfolio-aag.html',[
      ['ir1000','IR1000 Rugged Secure Routers','Connect a compact field cabinet using a small rugged router. Identify the available wired or cellular handoffs on the chosen model.'],
      ['ir1101','Catalyst IR1101','Connect compact remote deployments where cellular WAN and space constraints matter.'],
      ['ir1800','Catalyst IR1800 Series','Connect mobile and field deployments. Antenna placement and WAN redundancy are part of the network design.'],
      ['ir8100','Catalyst IR8100 Series','Connect outdoor installations using a platform designed for harsh conditions.'],
      ['ir8300','Catalyst IR8300 Series','Aggregate industrial links in a rugged rack-mounted routing platform.','aggregation'],
    ]),
    family('industrial-wireless','Industrial wireless','Rugged industrial access','ap',[poe,radio],['Mobile machine','Rugged AP','Industrial access network','Plant application'],'/networking/industrial-wireless/outdoor-wireless/index.html',[
      {id:'iw9167',name:'Catalyst IW9167 Series',variant:'outdoorAp',
        purpose:'Use a rugged radio as fixed industrial wireless infrastructure or wireless backhaul. For URWB, identify the radio link, Ethernet transport, and Mesh End roles before connecting cables.',
        source:'https://www.cisco.com/c/en/us/products/collateral/wireless/ultra-reliable-wireless-backhaul/ultra-wireless-backhaul-so.html'},
      ['iw9165','Catalyst IW9165 Series','Connect industrial clients or infrastructure using variants designed for mobile or rugged applications.','outdoorAp'],
      {id:'cisco-urwb',name:'Cisco Ultra-Reliable Wireless Backhaul',variant:'service',
        purpose:'Bridge Ethernet traffic for mobile or remote assets over supported industrial radios. Trace the onboard radio, fixed infrastructure, and wired handoff to the application network.',
        source:'https://www.cisco.com/c/en/us/products/collateral/wireless/ultra-reliable-wireless-backhaul/ultra-wireless-backhaul-so.html',
        path:['Onboard Ethernet device','Vehicle or field radio','Fixed infrastructure radio','Mesh End and wired service'],interfaces:[
          ['Onboard attachment','Ethernet to the radio','The vehicle application uses its wired port. The mobile radio supplies the wireless transport.'],
          ['Radio infrastructure','Fixed access points and Fluidity handoff','Trace which fixed infrastructure point serves the radio along the route. Check its wired transport separately.'],
          ['Mesh End','Wired service network','Verify that data and application acknowledgments cross the correct wired handoff after a radio transition.'],
        ]},
    ]),
    family('industrial-security','Industrial security','OT asset discovery, firewalling, and remote access','service',[
      ['OT visibility','Network sensor or mirrored traffic','Monitor industrial communications using an appropriate passive or device-integrated visibility design.'],
      ['Operational policy','Asset inventory or access control','Group OT devices and services by operational role, then monitor or enforce policy at supported points.'],
    ],['OT device','Industrial network','Security service','OT operator'],'/security/industrial-security/index.html',[
      {id:'cyber-vision',name:'Cisco Cyber Vision',variant:'service',
        purpose:'Discover industrial assets and reported communications. Trace a passive sensor’s capture interface separately from the collection session that sends metadata to the Center.',
        source:'https://www.cisco.com/c/en/us/td/docs/security/cyber_vision/deploy-cisco-cyber-vision-sensor-on-switches-and-routers/deploy-cisco-cyber-vision-sensors/pr-setting-up-traffic-mirroring-and-inspection.html',
        path:['Cell traffic','Embedded or separately connected sensor','Sensor collection path','Cyber Vision Center'],interfaces:[
          ['Passive capture','Mirrored OT traffic','Select a supported mirror source for the approved traffic. The original PLC and historian frames keep their normal forwarding path.'],
          ['Sensor collection','Parsed activity metadata','The sensor can be online at the Center when its local capture receives no traffic. Check both readings.'],
          ['Center','Asset inventory and recent activity','Check timestamps and the expected source before relying on an asset entry or an empty view.'],
        ]},
      ['sea','Cisco Secure Equipment Access','Provide governed remote access to industrial equipment. Check which operators and vendors can reach each target and when.'],
      {id:'isa3000',name:'Cisco ISA 3000 Industrial Security Appliance',variant:'rugged',
        purpose:'Place a rugged firewall on an industrial traffic boundary. Compare the normal inspection path with an optional hardware power-fail relay on supported copper port pairs.',
        source:'https://www.cisco.com/c/en/us/td/docs/security/Firewalls/ISA3000/hardware/b-isa-3000-hardware-installation-guide/m-product-overview.html',
        path:['Industrial switch','ISA 3000 data interface and policy','Independent zone boundary','Approved reporting service'],interfaces:[
          ['Data Ethernet','Copper pairs or two copper plus two SFP','Identify the installed chassis and cabling. Hardware relays operate on supported fixed copper pairs.'],
          ['Power-fail relay','Physical path through a fixed pair','When active, the relay carries frames at Layer 1. Verify the independent boundary policy during the test and read the restored firewall state afterward.'],
          ['Management and power','Dedicated Ethernet and DC feeds','Check access to the powered device and its management path separately from traffic through a closed relay.'],
        ]},
      ['iot-fnd','Cisco IoT Field Network Director','Manage supported field network devices and inspect their connectivity and operational state.'],
    ]),
  ]),
  domain('physical-monitoring','Physical monitoring','Connect cameras and sensors, then trace video, alerts, and telemetry to the right destination.',[
    family('meraki-cameras','Meraki MV smart cameras','Edge recording, authenticated viewing, and camera analytics','camera',[
      service('Network and power','Ethernet and PoE or model-specific adapter','The mounting point needs the supported network and power arrangement for the installed camera.'),
      service('Video delivery','Direct HTTPS or cloud proxy','Check the browser path independently of the camera’s connection to Meraki Dashboard.'),
      service('Storage','On-camera storage or Cloud Archive','Review which sources store the selected video and what is retained during WAN loss.'),
    ],['Scene','Meraki camera','LAN or cloud proxy','Authorized viewer'],'https://documentation.meraki.com/IoT/MV_-_Smart_Cameras',[
      ['mv','Meraki MV','Deploy network cameras and verify power, network attachment, and the selected live or recorded video path.'],
      {id:'mv-cloud-archive',name:'MV Cloud Archive',variant:'service',
        source:'https://documentation.meraki.com/IoT/MV_-_Smart_Cameras/Design_and_Configure/Initial_Configuration/MV_Cloud_Archive',
        purpose:'Store a separately licensed copy of continuous video off-site. The WAN-outage backfill window and the camera’s own storage have different retention behavior.',
        path:['Licensed camera','WAN upload','Cloud Archive','Authorized retrieval'],
        interfaces:[service('Archive upload','Camera to cloud storage','Confirm uplink and license for the specific camera.'),
          service('WAN outage cache','Final 30 minutes pending upload','Compare the recovered archive with available footage on a camera that remained powered.')]},
      {id:'mv-sense',name:'MV Sense',variant:'service',source:'https://developer.cisco.com/meraki/mv-sense/mqtt/',
        purpose:'Deliver camera analytics to an application. Verify the camera’s broker connection and the topic the application is authorized to read.',
        path:['Camera analytics','MQTT publisher','Private broker','Approved subscriber'],
        interfaces:[service('Telemetry publishing','MQTT transport','The camera publishes supported analytics topics through its configured broker connection.'),
          service('Application subscription','Scoped broker topic','Authorize the precise telemetry the application needs. Aggregate counts and raw detections use different topics.')]},
    ]),
    family('meraki-sensors','Meraki MT environmental sensors','Probe inputs, BLE gateway reachability, and alert delivery','sensor',[
      service('Measurement','Integrated sensor or wired accessory','Identify what the model measures and which probe, contact, or power input is required.'),
      service('Wireless reporting','Bluetooth Low Energy','A compatible Meraki AP or camera in the assigned network forwards sensor readings.'),
      service('Cloud notification','Dashboard alert profile','Verify the condition, schedule, and recipient separately from the sensor’s latest reading.'),
    ],['Physical condition','Meraki sensor','Compatible BLE gateway','Meraki Dashboard','Alert recipient'],'https://documentation.meraki.com/IoT/MT_-_Sensors',[
      ['mt','Meraki MT','Monitor temperature, water, door state, air quality, or electrical use according to the installed model. Trace Bluetooth reporting through a compatible gateway.'],
    ]),
  ]),
  domain('security','Security','Control access and protect traffic across trust boundaries.', [
    family('secure-firewall','Cisco Secure Firewall','Stateful inspection at zone boundaries','firewall','firewall',edge,'/security/firewalls/index.html',[
      ['firepower1000','Firepower 1000 Series','Recognize a compact firewall you may encounter at existing branches. Check operating mode and lifecycle for the specific model before planning replacements.','compact'],
      ['firepower9300','Firepower 9300 Series','Trace traffic from fixed or modular Ethernet ports through the FXOS chassis fabric to the assigned security module. Inspect the chassis and the logical firewall separately.','coreChassis'],
      ['sf200','Secure Firewall 200 Series','Protect smaller sites with a compact firewall. Compare the 220 and the PoE-capable 240P, with separate data and dedicated management ports.','compact'],
      ['sf1200','Secure Firewall 1200 Series','Inspect traffic at branch and small-campus boundaries. Trace inside and outside interfaces, policy, and translation separately.'],
      ['sf3100','Secure Firewall 3100 Series','Secure higher-capacity campus or data-center traffic. Validate stateful flows and failover behavior.'],
      ['sf4200','Secure Firewall 4200 Series','Inspect high-volume traffic at large data-center or enterprise boundaries.'],
      ['sf6100','Secure Firewall 6100 Series','Inspect fixed high-speed Ethernet and two modular I/O slots. Cisco lists the 6120 and 6130 for ASA and the 6160 and 6170 for ASA or Threat Defense.','coreChassis'],
      ['ftdv','Secure Firewall Threat Defense Virtual','Protect networks using software in a virtual or cloud environment and connect it through virtual NICs.','virtualRouter'],
    ]),
    family('identity','Identity & network access','Authentication and authorization','service',[
      service('Authentication','RADIUS or identity API','Network devices or applications send authentication requests. The identity service can return role- or posture-based decisions.'),
      service('Identity source','Directory or identity provider','Policy can depend on who the user is, the device status, and the network context.'),
    ],['User or endpoint','Authenticator or application','Identity decision','Role or policy'],'/software/index.html',[
      {id:'ise',name:'Cisco Identity Services Engine',variant:'service',
        purpose:'Evaluate network and device-administration requests, publish policy decisions, and collect session evidence. A distributed ISE deployment can run different personas on different nodes.',
        source:'https://www.cisco.com/c/en/us/td/docs/security/ise/3-5/install_guide/b_ise_Installation_Guide_35/b_ise_InstallationGuide_chapter_1/c_node_types_and_personas_in_distributed_deployments.html',
        path:['Endpoint or network administrator','Network access device','ISE Policy Service Node','Decision enforced on the network device'],interfaces:[
          ['Administration persona','Policy Administration Node (PAN)','Define policies and register deployment nodes. This persona distributes configuration to the deployment.'],
          ['Policy Service persona','RADIUS and TACACS+ requests','Process network access and device administration transactions on the Policy Service Node. Check that the network device can reach the intended server.'],
          ['Monitoring persona','Logs, reports, and Live Logs','Review authentication, authorization, and accounting events against the actual network session.'],
          ['pxGrid persona','Context-sharing integration','Exchange approved session and policy context with connected systems using supported integrations.'],
        ]},
      {id:'trustsec',name:'Cisco TrustSec',variant:'service',
        purpose:'Use security group tags and a permissions matrix to enforce access by group. Trace the source tag to the enforcement point before changing an access rule.',
        source:'https://www.cisco.com/c/en/us/support/docs/switches/catalyst-9300-series-switches/220183-troubleshoot-trustsec-inline-tagging.html',
        path:['Endpoint','Access switch classifies source','Network carries source tag','Egress switch applies group policy'],interfaces:[
          ['Classification','Security Group Tag (SGT)','Assign a source group from an authenticated session or another approved mapping. Confirm the actual classification at the access switch.'],
          ['Tag propagation','Inline SGT on trusted network links','Carry the original source tag to a peer that supports it. Verify both sender and receiver treatment on the approved link.'],
          ['Enforcement','Source and destination groups in an SGACL matrix','Resolve the destination group and evaluate the matrix on the enforcement device. Use monitor counters to preview potential denies before enabling enforcement.'],
        ]},
      {id:'duo',name:'Cisco Duo',variant:'service',
        purpose:'Verify user identity, enrolled factors, and supported device trust signals during protected application sign-ins. Check the policy assigned to the app and user group.',
        source:'https://duo.com/docs/policy',
        path:['Enrolled user and endpoint','Protected application','Duo authentication and policy check','Application session'],interfaces:[
          ['Application integration','Duo Universal Prompt','The protected application invokes Duo during sign-in. Use a fresh test session when validating a newly applied policy.'],
          ['Enrollment and factors','Duo Mobile or other approved authentication methods','An enrolled user supplies a permitted authentication factor when the policy requires it.'],
          ['Endpoint trust','Duo Desktop and approved management records','Check whether the device is recognized as managed. A pilot can collect trust results before enforcing an application-specific policy.'],
        ]},
    ]),
    family('security-analytics','Detection, investigation & email security','Analyze traffic, files, and message flow','service',[
      ['Signal intake','Telemetry, mail, or file submission','Capture events from the appropriate sensor or integration. Compare what the collection point can see with what the investigation needs.'],
      ['Response','Detection or policy result','Review evidence and take an appropriate policy action through the supported enforcement or response system.'],
    ],['Signal source','Security platform','Analyst or enforcement point'],'/software/index.html',[
      ['talos','Cisco Talos','Use threat intelligence to inform investigation and policy. Talos operates as a research and intelligence capability, not a wired appliance.'],
      {id:'secure-email',name:'Cisco Secure Email',variant:'service',
        purpose:'Inspect email before delivery. A Secure Email Gateway can receive SMTP, evaluate message policy, and deliver or hold the message. Operators can trace those events by message identifier.',
        source:'https://www.cisco.com/c/en/us/td/docs/security/esa/esa16-0/user_guide/b_ESA_Admin_Guide_16-0/b_ESA_Admin_Guide_12_1_chapter_011110.html',
        path:['Sending mail server','Secure Email Gateway listener','Mail policy and queue','Receiving mail server'],interfaces:[
          ['SMTP listener','Configured on a network interface','Check the listener and recipient policy for the expected inbound or outbound route. SMTP acceptance records that the gateway took responsibility for the message.'],
          ['Tracking and quarantine','Message Tracking and Policy quarantine','Follow the gateway message ID through policy verdict, quarantine, and any subsequent release. Review the independent approval for the exact message.'],
          ['Next-hop delivery','SMTP relay toward the receiving mail service','Check the relay’s response and the actual mailbox. A deployment can also centralize selected tracking and quarantine services on a Secure Email and Web Manager.'],
        ]},
      ['secure-malware','Cisco Secure Malware Analytics','Analyze suspicious files in a controlled environment and consume the resulting report through the appropriate integration.'],
      {id:'secure-network-analytics',name:'Cisco Secure Network Analytics',variant:'service',
        purpose:'Investigate network conversations using traffic records. Compare what the collector can decode with the sources and interfaces the operator expects to see.',
        source:'https://www.cisco.com/c/en/us/support/security/stealthwatch/products-technical-reference-list.html',
        path:['Switch, router, or Flow Sensor','Routed flow records','Flow Collector','Manager or Data Store'],interfaces:[
          ['Flow source','NetFlow, IPFIX, or Flow Sensor','A capable switch or router can export summaries. A Flow Sensor can generate telemetry from an approved copy of packets.'],
          ['Flow Collector','Routed telemetry intake','Check exporter reachability, the configured listener, record templates, and the interfaces observed before interpreting an empty search.'],
          ['Manager and Data Store','Operator search and retention','Use Manager to query recent and historical flows. In a Data Store deployment collectors send the processed records to the data nodes.'],
        ]},
      ['telemetry-broker','Cisco Telemetry Broker','Collect and distribute telemetry to selected analytics tools. Separate source visibility issues from collection and forwarding policy.'],
      ['multicloud-defense','Cisco Multicloud Defense','Manage network security policies and gateway enforcement across supported cloud environments.'],
    ]),
    family('cloud-security','Cloud & endpoint security','Controls beyond the building perimeter','service',[
      service('Traffic entry','Agent, DNS, or tunnel','Direct traffic or metadata to the relevant service using a supported integration.'),
      service('Policy & events','Cloud managed policy','Admins define policy, review events, and investigate outcomes outside the physical switch path.'),
    ],['User or workload','Policy enforcement point','Application'],'/software/index.html',[
      {id:'secure-access',name:'Cisco Secure Access',variant:'service',
        purpose:'Apply cloud-delivered access policies to private applications and outbound Internet traffic. Trace which endpoint module, proxy, or network tunnel brought a request into the service.',
        source:'https://www.cisco.com/c/en/us/solutions/collateral/cisco-validated/security/csa-design-guide.html',
        path:['Endpoint or branch','Secure Access service edge','Access policy','Authorized application'],interfaces:[
          ['Client and network entry','Secure Client, network tunnel, or supported web proxy','Connection options depend on the deployment and the kind of traffic that needs protection. Check the active entry method.'],
          ['Private application policy','Identity, posture, and registered resource','Authorize the request to the intended resource. Read the matched rule before investigating downstream connectivity.'],
          ['Private application transport','Resource Connector group or network tunnel','Check the assigned path and validate each active connector’s reachability to the actual application listener.'],
        ]},
      {id:'secure-access-resource-connector',name:'Cisco Secure Access Resource Connector',variant:'service',
        purpose:'Connect a defined private application network to Cisco Secure Access. Inspect the cloud connection and local application reachability for every connector that can serve a resource.',
        source:'https://www.cisco.com/c/en/us/td/docs/security/secure-access/secure-access-help/CiscoSecureAccessHelp/resource-connectors-groups-intro/troubleshoot_resource_connectors_and_connector_groups.html',
        path:['Cisco Secure Access','Assigned Resource Connector group','Private DNS and routed application LAN','Application listener'],interfaces:[
          ['Cloud connection','Outbound connection from the connector','An online status confirms connectivity to Cisco Secure Access. Check the connector’s local reachability as a separate step.'],
          ['Resource assignment','Connector group selected by the resource','Place the resource on the group that can reach its approved endpoint, then test the enabled members individually.'],
          ['Private application side','Private DNS and routed listener','Resolve the resource on the correct local resolver and open a connection to the intended application port.'],
        ]},
      {id:'umbrella',name:'Cisco Umbrella',variant:'service',
        purpose:'Apply DNS security to queries sent through Umbrella. Confirm the active resolver, device or network identity, and matched policy before interpreting a DNS result.',
        source:'https://www.cisco.com/c/en/us/support/docs/security/umbrella/224762-resolve-unprotected-or-unencrypted.html',
        path:['Client or DNS forwarder','Umbrella DNS resolver','Identity-based DNS policy','DNS reply and activity record'],interfaces:[
          ['Roaming access','Secure Client Umbrella Roaming Security module','Check the enrolled identity and its current protection state. Registration and resolver reachability are separate observations.'],
          ['Internal names','Internal Domains and local DNS','Send the approved private zones to their local resolver. Keep public test names on the intended protection path.'],
          ['Policy evidence','DNS response and Activity Search','Compare fresh allow and block outcomes under the expected identity and policy.'],
        ]},
      {id:'secure-client',name:'Cisco Secure Client',variant:'service',
        purpose:'Host modular endpoint connectivity and security functions. The installed modules and policy determine where DNS, Internet, and private application traffic go.',
        source:'https://www.cisco.com/c/en/us/solutions/collateral/cisco-validated/security/csa-design-guide.html',
        path:['Endpoint application','Configured Secure Client module','Assigned service or tunnel','Policy outcome'],interfaces:[
          ['VPN module','Remote access VPN or VPN as a service','Check the selected gateway and the routes and DNS configuration that apply after tunnel establishment.'],
          ['Zero Trust Access module','Policy-controlled private application access','Inspect the client registration and the resource’s access policy. Verify actual application connectivity separately.'],
          ['Umbrella Roaming Security module','Managed DNS or web protection','Check the roaming identity, protected resolver state, and local match for internal domain names.'],
        ]},
      ['hypershield','Cisco Hypershield','Apply distributed security controls nearer applications and workloads.'],
      {id:'xdr',name:'Cisco XDR',variant:'service',
        purpose:'Correlate detections into an incident, relate the evidence to an asset, and coordinate response through integrated security products.',
        source:'https://docs.xdr.security.cisco.com/Content/Incidents/incident-response.htm',
        path:['Integrated detection sources','Cisco XDR incident','Approved response workflow','Integrated enforcement product'],interfaces:[
          ['Incident evidence','Events, observables, and assets','Compare the detection time, host identity, and the platform’s asset records. A DHCP address can be reused by a different host.'],
          ['Workflow target','Secure Endpoint connector GUID','The Cisco XDR Isolate Host action for Secure Endpoint accepts a connector identifier. Compare the incident with connector inventory before submitting the approved response.'],
          ['Action evidence','Response worklog and enforcement state','Read the workflow result, then verify the actual effect with the product that applied the action.'],
        ]},
      {id:'secure-endpoint',name:'Cisco Secure Endpoint',variant:'service',
        purpose:'Run a connector on managed endpoints for host telemetry, protection policy, and supported response actions. Compare ordinary application reachability with the connector’s separate service traffic.',
        source:'https://www.cisco.com/c/en/us/support/docs/security/secure-endpoint/218064-troubleshoot-secure-endpoint-stuck-in-is.html',
        path:['Managed workstation','Installed connector','Policy and event sessions','Secure Endpoint console'],interfaces:[
          ['Connector management','HTTPS management and policy requests','Use the destination list for the deployed cloud region and the approved proxy settings. Compare the applied endpoint policy with the assigned policy.'],
          ['Reporting','Event intake and Device Trajectory','Confirm that fresh events from the expected connector reach the console. A cached event or registered device does not establish current reporting.'],
          ['Isolation','Supported connector response','An isolation response can block ordinary host traffic while the connector continues to communicate with the Cisco cloud. Verify the connector’s isolation status and the application path.'],
        ]},
      ['secure-workload','Cisco Secure Workload','Observe workload dependencies and build segmentation policies around application flows.'],
      {id:'fmc',name:'Firewall Management Center',variant:'service',
        purpose:'Register supported Threat Defense firewalls, deploy policy, and collect device events. Compare each firewall’s applied policy and management reachability with the current configuration in FMC.',
        source:'https://www.cisco.com/c/en/us/products/collateral/security/firesight-management-center/x800-series-ds.html',
        path:['Security operator','Firewall Management Center','Dedicated management network','Threat Defense device'],interfaces:[
          ['Primary FMC management','eth0','Connect to the administrative network and check reachability to registered peers. Copper or optical media depends on the appliance generation.'],
          ['Events and additional management','eth1 through eth3 on physical appliances','Assign a secondary interface for supported management or event traffic if the design separates those services.'],
          ['Chassis hardware management','Cisco IMC','Access the physical appliance’s hardware management independently of the FMC application.'],
        ]},
    ]),
  ]),
  domain('collaboration','Collaboration','Connect phones, rooms, calling, and meetings.', [
    family('desk-phone','Cisco desk phones','Voice endpoints','phone',[
      service('Network port','PoE Ethernet','Connect to an access switch. Voice VLAN and PoE can be provisioned at the switch and calling platform.'),
      service('Calling registration','SIP or managed calling','The phone registers with a supported calling service. A live switch link alone does not prove registration.'),
    ],['Desk phone','Access switch','Calling service','Remote party'],cisco+'/c/en/us/products/collateral/collaboration-endpoints/ip-phones/desk-phone-9800-series-ds.html',[
      ['phone9800','Cisco Desk Phone 9800 Series','Connect a physical user endpoint to an enterprise calling system. Learn to distinguish network, registration, and media problems.'],
      {id:'phone7800',name:'Cisco IP Phone 7800 Series',variant:'phone',
        source:'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/unified-ip-phone-7800-series/data-sheet-c78-729488.html',
        purpose:'Compare wired office handsets and tabletop conferencing hardware. Trace the network and any downstream workstation connection separately, then identify the deployed firmware and calling platform.'},
      ['wireless-phone','Cisco Wireless Phone 840 & 860','Provide enterprise calling across Wi-Fi. Confirm WLAN roaming and voice QoS as well as registration.','phone',[
        ['Wi-Fi access','Wireless station','Associate the handset to the voice-capable WLAN. Validate signal and roaming at the actual work locations.'],
        ['Call registration','Supported calling service','The phone needs network reachability and credentials for the calling platform.'],
      ]],
      ['dect6800','Cisco IP DECT 6800 Series','Use a DECT handset and base station for mobile voice at a site. The handset’s DECT radio path is distinct from the base station’s Ethernet network.','phone',[
        ['Handset link','DECT radio','The handset registers to a paired DECT base station within radio coverage.'],
        ['Base station uplink','IP connectivity','The base station reaches the calling platform through the site LAN.'],
      ]],
      ['ata190','Cisco ATA 190 Series','Integrate an analog phone or supported endpoint with IP calling. Inspect power, wiring, and signaling on the proper side of the adapter.','compact',[
        ['Analog device','FXS telephone port','Connect the supported analog endpoint with the appropriate telephone wiring.'],
        ['IP uplink','Ethernet','Connect the adapter to the LAN so it can register with the calling service.'],
      ]],
      {id:'phone8800',name:'Cisco IP Phone 8800 Series',variant:'phone',
        source:'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/unified-ip-phone-8800-series/ip-phone_8800-multiplatform-firmware-ds.html',
        purpose:'Compare wired, video, multiplatform, and non-radio variants used in installed calling networks. Verify the model and firmware before changing its calling profile.',
        interfaces:[
          ['Network and PC ports','Model-specific Ethernet switch and PoE','Trace the phone’s network jack separately from a workstation connected through the phone. Check power and registration independently.'],
          ['Line keys and firmware','Unified CM or a supported multiplatform service','Follow the deployed signaling platform. A registered phone can still need a specific shared line assignment and device resync.'],
        ]},
      {id:'phone8875',name:'Cisco Video Phone 8875',variant:'phone',
        source:'https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/unified-ip-phone-8800-series/video-phone-8875-ds.html',
        purpose:'Join an enterprise call or meeting from an integrated camera desk phone. Compare the camera and shutter, touchscreen line controls, and variant-specific connections.',
        path:['Desk user','Video phone and camera','Calling or meeting service','Remote participant'],interfaces:[
          ['Network attachment','Gigabit Ethernet, PoE, and model-specific wireless','Follow the power source, IP network, and supported call-control registration for the installed version.'],
          ['Integrated video','1080p camera and privacy shutter','Verify the local self-view and shutter before checking what the other participant receives.'],
        ]},
    ]),
    family('room','Cisco room devices','Room video, audio, and presentation','room',[
      service('Conference connection','IP network','The room device reaches its calling or meeting services over the network.'),
      service('Room peripherals','Display, camera, or audio','Connect compatible room equipment and verify local signal paths separately from network reachability.'),
    ],['Meeting room','Access network','Meeting service','Remote room'],'https://www.webex.com/us/en/devices/room-devices.html',[
      ['room-bar','Cisco Room Bar','Add video and audio to a meeting room using a compact room device.','camera'],
      ['desk-series','Cisco Desk Series','Use an integrated device for a personal office or small collaboration space. Inspect Ethernet or supported Wi-Fi connectivity and local peripherals.'],
      ['room-navigator','Cisco Room Navigator','Provide room booking or meeting controls from a tabletop or wall-mounted touch panel. Select a model to compare mounting, power, and network connections.','room',[
        service('Power and network','Ethernet with PoE','Connect to the room endpoint’s controller port for direct pairing or a suitable PoE switch for a network-connected deployment.'),
        service('Touch controls','Paired or standalone mode','Choose paired room controls, room booking, or a supported standalone workspace workflow. The room endpoint handles meeting media.'),
      ]],
      ['room-kit','Cisco Room Kit','Build a meeting room with a room collaboration system and supported peripherals.'],
      {id:'room-cameras',name:'Cisco conferencing cameras',variant:'camera',
        source:'https://www.cisco.com/c/dam/en/us/td/docs/telepresence/endpoint/camera/precisionhd/user_guide/cisco-conferencing-camera-guide.pdf',
        purpose:'Match the room camera, codec, and connection guide. Compare cameras with separate Ethernet control and HDMI video with models that can carry video and control over IP.',
        path:['Room participants','Conferencing camera','Room codec and selected input','Meeting service','Remote viewer'],interfaces:[
          ['Local video','HDMI or supported IP video path','Check which codec input or network stream carries the camera feed. Inspect the actual source selected in the meeting.'],
          ['Camera control and power','Ethernet, PoE, or dedicated power by model','A powered camera can respond to control while its video cable is disconnected or on the wrong input. Verify the physical connection for the installed model.'],
        ]},
      ['board-pro','Cisco Board Pro','Equip a collaboration space with an integrated room display and meeting device.'],
    ]),
    family('calling','Webex & enterprise calling','Voice, meetings, and collaboration services','service',[
      service('Signaling','SIP or managed application control','Endpoints register and negotiate sessions over control channels.'),
      service('Media','Voice or video streams','Real-time traffic can use a different path from signaling. Monitor jitter, loss, and latency for media quality.'),
    ],['User or room','Calling or meeting service','Participant'],'https://www.webex.com/',[
      {id:'webex-calling',name:'Webex Calling',variant:'service',
        purpose:'Provide cloud-managed call control for users, workspaces, and phones. A site can use a supported Local Gateway to connect its carrier or an existing enterprise voice system.',
        source:'https://help.webex.com/en-us/article/jr1i3r/Configure-Local-Gateway-on-Cisco-IOS-XE-for-Webex-Calling',
        path:['Phone or workspace','Webex Calling','Provisioned location and dial plan','Internal extension or PSTN route'],interfaces:[
          ['Workspace and endpoint','Control Hub assignment','Check the number, extension, location, and line assignment. Analog endpoints reach the service through a managed gateway port.'],
          ['Premises voice edge','Local Gateway SIP trunk','Check the deployed trunk type, routing, and number format. Compare a working trunk status with the result for the actual dialed number.'],
          ['Call verification','Call setup, destination, and media','Test inbound and outbound calls. Confirm who rings, the caller identity, and audio in both directions.'],
        ]},
      ['webex-meetings','Webex Meetings','Connect participants and meeting rooms to collaboration sessions.'],
      {id:'cucm',name:'Unified Communications Manager',variant:'service',
        purpose:'Provide enterprise phone registration, provisioning, and call routing. Branch phones can receive a local SRST reference from their device pool for loss of central call control.',
        source:'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cusrst/admin/sccp_sip_srst/configuration/guide/SCCP_and_SIP_SRST_Admin_Guide/srst_overview.html',
        path:['Enterprise phone','Unified CM cluster','Route pattern or extension','Voice gateway or called phone'],interfaces:[
          ['Phone provisioning','Device records and device pools','Check the assigned pool, call-control group, and SRST reference. Read the actual configuration on a branch phone after it updates.'],
          ['Primary call control','SIP registration and dial plan','Follow the phone registration and the dialed digits through call routing. Validate audio as a separate observation.'],
          ['Branch survivability','Router running Unified SRST','During loss of central reachability, verify local registration, branch calling, and carrier access. Confirm return to Unified CM when the branch path is restored.'],
        ]},
      ['expressway','Cisco Expressway','Recognize a collaboration edge service used for supported traversal and remote access. Trace the external connection through the correct internal and external components.'],
      ['emergency-responder','Cisco Emergency Responder','Associate enterprise calling endpoints with location information used for emergency call routing. Follow the applicable deployment and jurisdictional requirements.'],
      ['broadworks','Cisco BroadWorks','Recognize a communications platform used by service providers for managed calling services. Trace provisioning and endpoint registration separately.'],
    ]),
    family('voice-gateway','Voice gateways and survivability','Carrier edge, analog stations, and branch fallback','gateway',[
      ['Signaling and media','Deployment-specific voice and IP connections','Identify each call leg and verify the intended port, dial plan, and audio.'],
      ['Administration','Local console or calling platform','Follow the configured device and line from physical hardware to the calling service.'],
    ],['Voice endpoint','Local gateway','Calling system or carrier'],'https://www.cisco.com/c/en/us/products/unified-communications/vg-series-gateways/index.html',[
      {id:'cube',name:'Cisco Unified Border Element (CUBE)',variant:'service',
        purpose:'Run a Cisco session border controller between SIP voice domains. CUBE terminates one SIP call leg and originates another, with separate dial-peer and media behavior.',
        source:'https://help.webex.com/en-us/article/jr1i3r/Configure-Local-Gateway-on-Cisco-IOS-XE-for-Webex-Calling',
        path:['Carrier SIP trunk','Cisco CUBE inbound dial peer','Cisco CUBE outbound dial peer','Webex Calling or Unified CM'],interfaces:[
          ['Carrier-facing SIP leg','Provider trunk and inbound dial peer','Confirm the selected peer and read the calling and called numbers as they arrived from the carrier.'],
          ['Calling-platform SIP leg','Outbound dial peer and translation profile','Inspect what the gateway sent to the calling platform. Apply a called-number translation to the approved range when the destination expects a different format.'],
          ['Media legs','Negotiated RTP or SRTP','Verify the selected call endpoint and audio in both directions. A SIP response alone does not establish media delivery.'],
        ]},
      {id:'series-unified-communications-unified-survivable-remote-site-telephony',name:'Cisco Unified SRST',variant:'service',
        purpose:'Provide local branch call control for supported Unified CM phones during loss of their central registration path. SRST runs on a supported IOS XE platform.',
        source:'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cusrst/admin/sccp_sip_srst/configuration/guide/SCCP_and_SIP_SRST_Admin_Guide/srst_overview.html',
        path:['Branch phones','Local SRST registration during WAN loss','Branch extension or local carrier route'],interfaces:[
          ['Fallback reference','Provisioned through Unified CM','Confirm the endpoint has the local SRST reference while it can still reach its primary cluster.'],
          ['Local registrar','Branch IOS XE SIP registration','Observe the phone and the router during WAN isolation. Verify which features are available on the deployed phone, router, and release.'],
          ['Local calls and failback','Dial plan, carrier route, and WAN recovery','Prove a branch extension call and any scoped local carrier calls. Refresh registration and place a fresh call after restoring the WAN.'],
        ]},
      {id:'vg400',name:'Cisco VG400 Analog Voice Gateway',variant:'gateway',
        purpose:'Connect a small number of analog stations to an IP voice system. Model variants provide two to eight FXS interfaces, with other telephony connectors on selected models.',
        source:'https://www.cisco.com/c/en/us/products/collateral/unified-communications/vg-series-gateways/datasheet-c78-741973.html',
        path:['Analog handset','Individual gateway station port','Ethernet network','Calling platform'],interfaces:[
          ['FXS station port','Individual RJ-11 station connection','An FXS interface supplies the analog line to the handset or fax. Use the model’s port labels before assigning the line.'],
          ['Gateway network','Ethernet uplink','Trace the network connection separately from the analog lead. Verify that the gateway is reachable and its calling service has provisioned the intended line.'],
        ]},
      {id:'vg410',name:'Cisco VG410 Analog Voice Gateway',variant:'gateway',
        purpose:'Bring medium-density analog stations into a Cisco voice network. Choose a 24- or 48-port configuration and check which models include FXO bypass ports.',
        source:'https://www.cisco.com/c/en/us/products/collateral/unified-communications/vg-series-gateways/vg410-analog-voice-gateway-ds.html',
        path:['Analog handset','RJ-11 breakout jack','RJ-21 FXS bank and VG410','Calling platform over IP'],interfaces:[
          ['FXS station bank','RJ-21 multi-pair breakout','Trace the individual station pair from the breakout to its IOS XE voice-port number. Compare hardware port numbering with the calling platform’s line assignment.'],
          ['FXO on selected models','Analog carrier attachment or local hardware bypass','An FXO interface attaches to a line supplied by a carrier or phone system. Cisco’s Webex Calling ATA workflow uses the gateway’s FXS interfaces for handsets.'],
          ['IP side','Ethernet and managed calling','Verify gateway registration, workspace or device association, and a test call from the actual handset.'],
        ]},
      {id:'vg420',name:'Cisco VG420 Analog Voice Gateway',variant:'gateway',
        purpose:'Aggregate a high count of analog stations over RJ-21 FXS banks. Use the installed model’s port count and supported expansion configuration to plan the breakout.',
        source:'https://www.cisco.com/c/en/us/products/collateral/unified-communications/vg-series-gateways/vg420-analog-voice-gateway-ds.html',
        path:['Analog endpoints','Breakout panels','VG420 station banks','Enterprise or cloud calling'],interfaces:[
          ['Fixed station ports','RJ-21 multi-pair banks','Trace the destination pair at the breakout, then verify the numbered station port and its calling assignment.'],
          ['Expansion by chassis','Model-specific expansion bays','Check the supported module, station type, and additional port count before changing the wiring plan.'],
          ['IP service','Ethernet and voice signaling','Verify the voice system sees the gateway and test each impacted subscriber line independently.'],
        ]},
    ]),
    family('customer-contact','Contact center','Customer entry, queue routing, and agent delivery','service',[
      ['Customer entry','Dialed number or supported channel','Find the entry point and follow the interaction into its assigned flow.'],
      ['Agent delivery','Queue, team, and endpoint','Verify which agent was offered the interaction and whether the customer can communicate with them.'],
    ],['Customer','Contact center entry','Queue or self-service flow','Agent'],'https://www.cisco.com/c/en/us/products/contact-center/index.html',[
      {id:'webex-cc',name:'Webex Contact Center',variant:'service',
        purpose:'Route voice and digital contacts through a cloud entry point, flow, and queue to the right team. The agent desktop shows state and offers while the voice endpoint carries the conversation.',
        source:'https://help.webex.com/en-us/article/utqcm7/Webex-Contact-Center-Architecture',
        path:['Customer call','Dialed number and telephony entry point','Published flow and queue','Agent Desktop and media'],interfaces:[
          ['Voice intake','Inbound Telephony entry point','Trace the dialed number to its entry and confirm the published flow. Check how the configured business schedule selects an open or closed path.'],
          ['Queue assignment','Queue Contact and Call Distribution Group','Follow the selected queue to its distribution group and eligible agents. An Available agent on another team may never see the offer.'],
          ['Agent delivery','Agent Desktop and voice endpoint','Compare the reservation and accepted offer with the call at the voice endpoint. Confirm prompt playback and two-way audio from the caller.'],
        ]},
      {id:'series-contact-center-unified-contact-center-enterprise',name:'Cisco Unified Contact Center Enterprise',variant:'service',
        purpose:'Route enterprise-scale contacts through integrated routing scripts, voice treatment, agent state, and reporting.',
        source:'https://www.cisco.com/c/en/us/products/contact-center/unified-contact-center-enterprise/index.html',
        path:['Inbound interaction','Unified CCE routing','Call control and queue','Agent desktop and media'],interfaces:[
          ['Routing control','Routing script, skill, and target','Trace how the call reaches its intended script and confirm that an eligible agent is available.'],
          ['Agent handoff','Voice endpoint, desktop, and reporting','Compare the chosen extension, voice media, and reporting timestamps for the same test contact.'],
        ]},
      {id:'series-contact-center-unified-contact-center-express',name:'Cisco Unified Contact Center Express',variant:'service',
        purpose:'Run voice queues and self-service applications integrated with Unified CM. Follow the application trigger to the Contact Service Queue and available agents.',
        source:'https://www.cisco.com/c/en/us/products/contact-center/unified-contact-center-express/index.html',
        path:['Caller','Unified CM route point','Unified CCX script and queue','Agent'],interfaces:[
          ['Interaction entry','Unified CM route point and application trigger','Verify how the dialed number reaches the expected running script.'],
          ['Contact Service Queue','Agent eligibility and delivery','Confirm the route to a ready agent and validate audio after delivery.'],
        ]},
    ]),
  ]),
  domain('operations','Operations & observability','Manage devices and investigate service health.', [
    family('campus-ops','Campus management','Intent, configuration, and assurance','service',[
      service('Automation interface','HTTPS and APIs','Operators discover devices, define intended configuration, or make controlled changes.'),
      service('Device telemetry','Management network','Managed infrastructure provides status, statistics, and event data on a separate operational path.'),
    ],['Network engineer','Management platform','Campus device'],'/software/index.html',[
      ['cloud-control','Cisco Cloud Control','Relate operations data across supported Cisco management tools. Confirm the native controller and the central platform agree before applying a change.'],
      {id:'catalyst-center',name:'Cisco Catalyst Center',variant:'service',
        purpose:'Plan, provision, and monitor supported campus devices. Trace the separate provisioning, inventory, and operations paths when diagnosing onboarding or device reachability.',
        source:'https://www.cisco.com/c/en/us/support/docs/cloud-systems-management/catalyst-center/225887-understand-switch-onboarding-through.html',
        path:['Factory-new Catalyst switch','Staging DHCP and secure discovery','Catalyst Center enterprise interface','Claim, site, and managed device inventory'],interfaces:[
          ['Enterprise interface','Management network for devices and tools','Confirm which controller address the managed switch can reach. Use the documented enterprise interface when planning the PnP discovery path.'],
          ['Cluster interface','Separate control path for supported cluster designs','Use the appliance installation guide to plan the intracluster connections for the hardware and release.'],
          ['Operator and hardware access','Catalyst Center UI or appliance CIMC','Manage sites, templates, jobs, and inventory from Catalyst Center. The dedicated CIMC interface on supported appliances handles chassis management.'],
        ]},
      {id:'catalyst-center-ai-assistant',name:'Cisco Catalyst Center AI Assistant',variant:'service',
        purpose:'Ask for help investigating network and client health. Validate recommendations against current Catalyst Center observations and independent device evidence before approving a change.',
        source:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/articles/cisco-catalyst-center-ai-assistant.html',
        path:['Operator prompt','Catalyst Center context','Assistant recommendation','Device evidence and service test'],interfaces:[
          ['Operator prompt','Approved input and troubleshooting scope','Name the affected device or site and the time range. Request evidence and read-only checks for the next investigation step.'],
          ['Catalyst Center context','Assurance, inventory, and reported events','Match the cited evidence to the affected device and current incident. Compare with Client 360 or live counters where appropriate.'],
          ['Validated recommendation','Operator review and application test','Distinguish a hypothesis from a confirmed fault. Apply the scoped, approved change and verify the original service independently.'],
        ]},
      {id:'sd-access',name:'Cisco Software-Defined Access',variant:'service',
        purpose:'Provision a campus fabric and place endpoints into isolated virtual networks. Trace a client through access authorization, fabric forwarding, and the border to an external service.',
        source:'https://www.cisco.com/c/en/us/td/docs/solutions/CVD/Campus/cisco-sda-design-guide.html',
        path:['Endpoint','Fabric edge switch','Fabric control plane and overlay','Fabric border and external peer'],interfaces:[
          ['Fabric edge','Access session, IP pool, and virtual network','Apply the endpoint’s approved access policy and verify that it receives an address and a fabric mapping in its assigned network.'],
          ['Control plane','LISP endpoint mapping','In a LISP control-plane deployment, associate an endpoint identity with the fabric edge that currently serves it. VXLAN carries user traffic between fabric nodes.'],
          ['Fabric border','Layer 3 handoff','For an IP-based transit, match the Catalyst Center-provisioned border settings on the upstream VRF-aware peer. Use routes and application probes to verify the return path.'],
        ]},
    ]),
    family('network-programmability','Network operating systems & simulation','Programmatic configuration and rehearsal','service',[
      service('Control interface','CLI or model-driven API','Inspect configuration and operational data through a supported interface on the selected platform.'),
      service('Validation','Isolated rehearsal or device probes','Verify behavior on the target release and capture evidence from the resulting forwarding path.'),
    ],['Operator or automation client','Network operating system','Configuration and forwarding state'],'/software/index.html',[
      {id:'iosxe',name:'Cisco IOS XE',variant:'service',
        purpose:'Run routing and switching on supported Cisco devices. IOS XE exposes CLI and model-driven configuration and operational state alongside the forwarding plane.',
        source:'https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/prog/configuration/1718/b-1718-programmability-cg/netconf_protocol.html',
        path:['Authorized client','IOS XE management interface','Configuration datastore','Switch or router forwarding'],interfaces:[
          ['NETCONF session','RPCs and advertised capabilities','Read the server’s supported capabilities before using a candidate datastore, locks, or a confirmed commit.'],
          ['Candidate and running','Proposed and active configuration','A supported candidate workflow allows a staged edit. Review the pending changes and verify the real forwarding outcome after applying them.'],
          ['Device operation','Operational state and application probes','Read device state separately from the configuration and test that the intended traffic uses the changed path.'],
        ]},
      ['iosxr','IOS XR','Recognize the network operating system used by many Cisco service-provider platforms. Learn how its commit model differs from IOS XE.'],
      {id:'cml',name:'Cisco Modeling Labs',variant:'service',
        purpose:'Use virtual network devices and links to rehearse operations and share reproducible test cases. Verify exported topology and node configuration by importing a fresh copy.',
        source:'https://developer.cisco.com/docs/modeling-labs/extracting-configurations/',
        path:['CML Workbench','Virtual nodes and interfaces','Saved lab topology and bootstraps','Fresh isolated rehearsal'],interfaces:[
          ['Workbench and virtual topology','Simulated nodes and links','Instantiate supported virtual images and connect the test endpoints. Check whether each link stays within the lab.'],
          ['Node configuration','Running, startup, and stored bootstrap','Save intended device changes and extract the node configuration for reproducible imports. Examine the exported content before handing it off.'],
          ['External connectivity','Internal links or configured external connectors','A System Bridge can reach outside the virtual environment. Select the intended boundaries before starting a rehearsal.'],
        ]},
    ]),
    family('observability','Network experience','Network path and end-user visibility','service',[
      service('Signal source','Probes, agents, or logs','Collect information from managed devices, instrumentation, or tests run from selected vantage points.'),
      service('Analysis','Dashboards, search, and alerts','Correlate timing and scope before deciding whether an application, link, provider, or dependency is responsible.'),
    ],['Endpoint or agent','Telemetry platform','Incident responder'],'/observability/index.html',[
      {id:'thousandeyes',name:'ThousandEyes',variant:'service',
        purpose:'Measure user and service experience from specific vantage points. Compare agent results for the same destination and interval before attributing a fault.',
        source:'https://docs.thousandeyes.com/product-documentation/tests/network-tests/network-tests-explained',
        path:['Enterprise or Cloud Agent','Network path under test','Application endpoint','ThousandEyes results'],interfaces:[
          ['Enterprise Agent','Customer-hosted vantage point','Run a synthetic test from inside the branch or data center. Supported Catalyst 9000 switches can host the agent with connectivity to the network under test.'],
          ['Cloud Agent','Independent Internet vantage point','Compare a test from a location outside the branch. One healthy cloud result does not establish how branch clients reach the same service.'],
          ['Endpoint Agent','User device vantage point','Observe experience on a supported user device. The local Wi-Fi, VPN, and resolver can differ from an Enterprise Agent’s test path.'],
          ['Measurements','HTTP phases, end-to-end loss, and path trace','Compare like-for-like intervals. A missing intermediate-hop reply alone does not identify where end-to-end traffic was lost.'],
        ]},
    ]),
    family('telemetry-platform','Data collection and indexing','Source ingestion, index routing, and search','service',[
      ['Ingestion','Forwarding or HTTP Event Collector','Verify that the receiving service accepted the payload, then check which index received it.'],
      ['Search','Index, source, time window, and permissions','Compare a fresh source event with the indexed record before interpreting an empty dashboard.'],
    ],['Device or application','Collector','Splunk index','Search or dashboard'],'https://help.splunk.com/en/data-management',[
      ['splunk','Splunk Platform','Collect and search machine data. Splunk Enterprise runs in a customer-managed environment and Splunk Cloud Platform provides managed indexing and search.'],
      {id:'support-observability-enterprise',name:'Splunk Enterprise',variant:'service',
        purpose:'Run customer-managed indexing and search. Follow data from a source through collection and parsing, then confirm that the same event is visible to the intended search role.',
        source:'https://help.splunk.com/en/splunk-enterprise/get-data-in/collect-http-event-data/set-up-and-use-http-event-collector-in-splunk-web',
        path:['Source event','Collector or forwarder','Splunk Enterprise indexer','Search and Reporting'],interfaces:[
          ['Intake','HTTP Event Collector or supported input','Check the configured endpoint, token, and scope. Match the received payload to the source and current observation window.'],
          ['Indexing','Indexed source, sourcetype, and index','Confirm the event reached the expected index with its source and timestamp. The collection response is one piece of evidence.'],
          ['Search','Search head, index filter, and role','Run a search for the exact new event. If it appears in one index and the target dashboard searches another, inspect source routing.'],
        ]},
      splunkSupportProduct('cloud-platform','Splunk Cloud Platform'),
      {id:'splunk-sc4s',name:'Splunk Connect for Syslog',variant:'service',
        purpose:'Receive syslog from network and other devices, classify supported formats, and deliver the records to an approved Splunk HTTP Event Collector.',
        source:'https://splunk.github.io/splunk-connect-for-syslog/main/sources/vendor/Cisco/cisco_ios/',
        path:['IOS XE device','SC4S syslog listener','HTTP Event Collector','Splunk index'],interfaces:[
          ['Syslog listener','Device-side message delivery','Confirm the event left the right source and appeared at the collector. Compare sender identity and timestamp on both sides.'],
          ['Cisco IOS classification','Vendor defaults and source-specific overrides','Check the expected sourcetype and effective index. An override can route one device differently while the collector keeps receiving events.'],
          ['HEC delivery','Collector to Splunk','Verify the new record reached the expected index. Keep unrelated devices on their approved routes.'],
        ]},
    ]),
    family('application-observability','Application and user experience monitoring','Request traces, infrastructure metrics, and user tests','service',[
      ['Instrumentation','Agents, probes, or OpenTelemetry','Identify where measured requests or metrics originate and what fields connect them across systems.'],
      ['Dependency analysis','Transactions, traces, and network measurements','Compare matching time windows and follow the affected request into the component that adds delay.'],
    ],['User request','Instrumented service','Observability tool','Incident responder'],'https://help.splunk.com/en/splunk-observability-cloud',[
      ['splunk-observability','Splunk Observability Cloud','Explore application performance, infrastructure metrics, and real or synthetic user experience. Compare the vantage point and scope of each signal.'],
      splunkSupportProduct('apm','Splunk Application Performance Monitoring'),
      splunkSupportProduct('infrastructure-monitoring','Splunk Infrastructure Monitoring'),
      splunkSupportProduct('rum','Splunk Real User Monitoring'),
      splunkSupportProduct('synthetics','Splunk Synthetic Monitoring'),
      {id:'appdynamics',name:'Splunk AppDynamics',variant:'service',
        purpose:'Monitor business transactions through instrumented application tiers. Compare a slow transaction with its normal baseline and trace the delayed request into the affected dependency.',
        source:'https://help.splunk.com/en/appdynamics-saas',
        path:['Application request','Instrumented tiers and dependencies','AppDynamics controller','Transaction snapshots and network evidence'],interfaces:[
          ['Business Transactions','Response time, errors, and baseline','Compare the affected transaction with a known healthy transaction and the expected range for the same window.'],
          ['Transaction snapshot','Exit call and correlated downstream call graph','An outbound call’s duration includes more than transport time. Examine the downstream operation and compare it with the independent network measurements.'],
          ['Network Visibility','TCP latency and packet loss','Compare link evidence with affected request time. Confirm the fault by retesting the transaction and a control request after the scoped change.'],
        ]},
    ]),
    family('service-health','Service health and incident operations','Service dependencies, indicators, and incident context','service',[
      ['Service model','Entities and dependencies','Identify the hosts, paths, and other services that contribute to the service being measured.'],
      ['Health indicators','Search, thresholds, and observed state','Read the underlying measurements and independently test the customer path.'],
    ],['Telemetry sources','Service model and indicators','Service Analyzer','Operations team'],'https://help.splunk.com/en/splunk-it-service-intelligence',[
      {id:'support-observability-itsi',name:'Splunk IT Service Intelligence',variant:'service',
        purpose:'Measure operational service health using dependencies, entities, and key performance indicators built from telemetry in Splunk.',
        source:'https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/visualize-and-assess-service-health/5.0/create-services/define-entity-rules-for-a-service-in-itsi',
        path:['Indexed measurements','Entity aliases and services','KPI search and threshold','Service Analyzer'],interfaces:[
          ['Entity rules','Field and alias matches','Preview the matching hosts. Separate production dependencies from test sources without losing production coverage.'],
          ['Key performance indicator','KPI search and entity filter','Check the source data, the field used to split or filter by entity, and whether the KPI uses the service’s currently matched entities.'],
          ['Service Analyzer','Service health and underlying KPIs','Compare an alarm with an independent test, then confirm the service still reports an intentional in-scope degradation.'],
        ]},
    ]),
    family('facility-telemetry','Facility and edge telemetry','Environmental signals and physical-space visibility','service',[
      ['Local measurement','Built-in, attached, or networked sensor','Verify a current reading from the intended device and preserve its units and identity.'],
      ['Delivery','Network path and configured receiver','Check local sensor status, transport, and whether the value appears in the expected platform.'],
    ],['Sensor','Edge gateway or service','Telemetry receiver','Facilities operations'],'https://help.splunk.com/en/splunk-cloud-platform/ot-intelligence',[
      {id:'support-observability-edge-hub',name:'Splunk Edge Hub',variant:'compact',
        purpose:'Collect environmental readings at the point of measurement and send them to a configured Splunk platform. Compare local readings, network connectivity, and metrics indexing independently.',
        source:'https://help.splunk.com/en/splunk-cloud-platform/ot-intelligence/administer-splunk-edge-hub-os/2.6/get-started/installation-and-configuration-overview-for-splunk-edge-hub-os',
        path:['Onboard or compatible external sensor','Splunk Edge Hub','HTTP Event Collector','Splunk metrics index'],interfaces:[
          ['Local sensor input','Onboard and supported external sensors','Read values at the device before checking the server. Compare the expected sensor, units, and sampling window.'],
          ['Wired delivery','Ethernet and configured receiver','Check link, address, gateway, and reachability to the approved receiver. Confirm the device remains powered while moving its network lead.'],
          ['Metrics verification','Splunk App for Edge Hub and metrics indexes','Compare recent device measurements with the correct hub identity and metrics series.'],
        ]},
      {id:'spaces',name:'Cisco Spaces',variant:'service',
        purpose:'Use supported wireless and IoT signals to understand activity and device presence in physical spaces.',
        source:'https://spaces.cisco.com/platform/',
        path:['Wireless or IoT infrastructure','Cisco Spaces integration','Location or occupancy application'],interfaces:[
          ['Source integration','Supported wireless and IoT signals','Check which infrastructure and locations send the signals your application uses.'],
          ['Location context','Sites, floors, and physical zones','Confirm placement and configuration when an activity record appears in the wrong physical area.'],
        ]},
    ]),
  ]),
];

export const catalog = domains.flatMap(domain => domain.families.flatMap(family => family.products.map(product => ({
  domain, family, product,
  path: product.path ?? (['catalyst-switching','c9000-smart'].includes(family.id) && ['aggregation','coreChassis'].includes(product.variant) ? campus : family.path),
  layout: product.variant || family.layout,
  interfaces: product.interfaces ?? (product.variant === 'virtualRouter' ? [
    service('Data interface','Virtual Ethernet NIC','Connect the VM to the intended virtual network. Confirm the platform’s interface mapping before applying policy.'),
    service('Management interface','Virtual management network','Use the VM console or supported management network to administer the appliance.'),
  ] : product.variant === 'transceiver' ? [
    service('Switch or router cage','Electrical host interface','Seat the module in a compatible host port. Confirm supported form factor and software requirements.'),
    service('Optical connector','Fiber link','Choose the right fiber and far-end optic for the interface and reach.'),
  ] : ['catalyst-switching','c9000-smart'].includes(family.id) && ['aggregation','coreChassis'].includes(product.variant) ? rackProfiles.aggregation : family.interfaces),
}))));
