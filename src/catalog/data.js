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
    products: entries.map(([id, name, purpose, variant]) => ({id, name, purpose, variant})),
  };
}
function domain(id, name, problem, families) {
  return {id, name, problem, families};
}

export const domains = [
  domain('campus','Campus & branch','Connect employees, offices, and WAN services.', [
    family('catalyst-switching','Catalyst campus switching','Access, distribution, or core switching','switch','access',access,'/networking/switches/catalyst-9000-switches/index.html',[
      ['c9200','Catalyst 9200 Series','Connect office endpoints at the access layer. Think of it as the first wired hop for desks, phones, and APs.'],
      ['c9200cx','Catalyst 9200CX','Use compact access switching in constrained or quiet spaces, such as a room or a small branch.','compact'],
      ['c9300','Catalyst 9300 Series','Build a stackable campus access layer and uplink it to distribution. Configure user VLANs, PoE endpoints, and access policy here.'],
      ['c9400','Catalyst 9400 Series','Consolidate campus access links into a modular chassis. Line cards, supervisors, and power feed design matter for resilience.','chassis'],
      ['c9500','Catalyst 9500 Series','Aggregate access switches or form a campus core using a fixed platform. Expect more fiber-facing links than desk-facing copper.','aggregation'],
      ['c9600','Catalyst 9600 Series','Aggregate large campus networks in a modular core chassis. This is where many distribution or building uplinks converge.','coreChassis'],
    ]),
    family('meraki-switching','Meraki switching','Cloud-managed LAN access','switch','access',access,meraki+'/switches/',[
      ['ms130','Meraki MS130','Use cloud-managed access switching for small sites and branches. Policy and monitoring are administered through Meraki Dashboard.'],
      ['ms150','Meraki MS150','Connect branch and campus endpoints using cloud-managed switching. Match the model to your uplink and PoE requirements.'],
      ['ms350','Meraki MS350','Build a stackable campus access layer and monitor ports from the cloud. Check the specific model and current lifecycle for new deployments.'],
    ]),
    family('catalyst-edge','Catalyst WAN edge','Branch routing and hub aggregation','router','routing',branch,'/networking/sdwan-routers/index.html',[
      ['c8200','Catalyst 8200 Series','Route a smaller branch toward internet or private WAN circuits. Learn where the LAN gateway ends and the WAN handoff begins.'],
      ['c8300','Catalyst 8300 Series','Connect a larger or modular branch, with deployment options that include Catalyst SD-WAN.'],
      ['c8500','Catalyst 8500 Series','Aggregate higher-capacity WAN connections at a hub or large site. Watch throughput and resiliency as branches scale up.'],
      ['c8000v','Catalyst 8000V','Deploy an IOS XE virtual routing instance in a cloud or virtualized environment. Virtual NICs substitute for rack ports.','virtualRouter'],
      ['isr4000','ISR 4000 Series','Recognize a router family you may still encounter in branches. Verify model lifecycle before choosing it for a new design.'],
      ['asr1000','ASR 1000 Series','Recognize an established WAN aggregation platform in installed networks. In a refresh, compare requirements against modern edge platforms.','aggregation'],
    ]),
    family('secure-routers','Cisco 8000 Series Secure Routers','Secure branch-to-cloud routing','router','routing',branch,'/networking/sdwan-routers/secure-routers/index.html',[
      ['secure8100','8100 Series Secure Routers','Connect smaller sites and apply integrated edge protection with a suitable operating and management mode.','compact'],
      ['secure8200','8200 Series Secure Routers','Provide branch WAN connectivity and security policy on an integrated platform.'],
      ['secure8300','8300 Series Secure Routers','Support larger branch designs that need more interfaces or throughput.'],
      ['secure8500','8500 Series Secure Routers','Terminate high-capacity secure site connectivity at aggregation or hub locations.'],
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
  domain('wireless','Wireless','Connect people and mobile devices over the air.', [
    family('campus-aps','Cisco wireless access points','Wireless access','ap',[poe,radio],wireless,'/networking/wireless/index.html',[
      ['catalyst9100','Catalyst 9100 Series','Provide Wi-Fi in campus deployments. Identify model-specific radio generation, management mode, and power needs.'],
      ['cw9166','Catalyst 9166 Series','Deploy Wi-Fi 6E access with a management mode supported by the specific SKU and configuration.'],
      ['cw9172','Wireless 9172 Series','Use a Wi-Fi 7 access point for appropriately sized spaces. The wall-plate variant has a different form factor from ceiling models.'],
      ['cw9176','Wireless 9176 Series','Use an enterprise Wi-Fi 7 AP with a PoE Ethernet uplink and compatible management.'],
      ['cw9178','Wireless 9178 Series','Plan Wi-Fi 7 access in demanding spaces. Check radios, power requirements, and uplink capacity together.'],
      ['meraki-mr','Meraki MR','Deploy cloud-managed Wi-Fi. Traffic and policy depend on the SSID configuration and how it is bridged or tunneled.'],
    ]),
    family('wireless-control','Catalyst wireless controllers','AP and WLAN control','router','controller',['Wi-Fi client','Access point','IP network','Wireless controller'],'/networking/wireless/index.html',[
      ['c9800','Catalyst 9800 Series','Manage APs and WLAN policy through a controller. A broken controller path can affect AP join even when the AP has power.'],
      ['c9800cl','Catalyst 9800-CL','Deploy the Catalyst wireless controller as a VM. Connect its virtual interfaces to the networks relevant to management and wireless traffic.','virtualRouter'],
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
      ['nexus3000','Nexus 3000 Series','Recognize fixed data-center switching in installed low-latency or top-of-rack designs. Confirm lifecycle by model.','aggregation'],
    ]),
    family('mds','MDS storage networking','Fibre Channel storage fabric','switch','storage',storage,'/networking/switches/index.html',[
      ['mds9100','MDS 9100 Series','Connect hosts and storage in a fixed Fibre Channel SAN switch. Trace application I/O through a host bus adapter and an independent storage fabric.'],
      ['mds9300','MDS 9300 Series','Aggregate host and storage Fibre Channel ports with a fixed SAN switching platform.'],
      ['mds9700','MDS 9700 Series','Scale the SAN fabric using modular Fibre Channel directors.','coreChassis'],
    ]),
    family('fabric-control','ACI & Nexus Dashboard','Fabric control, operations, and assurance','service',[
      service('Fabric API','HTTPS or declarative policy','Operators describe segments, policies, or fabric settings in a controller or orchestrator.'),
      service('Fabric devices','Management network','Switches receive configuration and report telemetry. Workload packets traverse the switch fabric.'),
    ],['Network engineer','Fabric platform','Nexus leaf or spine'],'/software/index.html',[
      ['apic','ACI APIC','Apply policy to an ACI fabric. An endpoint group represents a set of endpoints with common policy. APIC manages the fabric.'],
      ['ndfc','Nexus Dashboard Fabric Controller','Build and operate supported data-center fabrics, including NX-OS VXLAN EVPN deployments.'],
      ['nexus-dashboard','Nexus Dashboard','Use a common operational platform for supported fabric management and visibility functions.'],
      ['nxos','Nexus NX-OS','Recognize the network operating system on Nexus switches. Its interfaces, commands, and operational patterns differ from IOS XE.'],
    ]),
    family('ucs','UCS servers & fabrics','Compute, chassis, and server connectivity','server','server',['Application','UCS host','Fabric Interconnect or leaf','Network'],'/computing/servers-unified-computing-systems/index.html',[
      ['ucs-c220','UCS C220 Rack Server','Deploy a compact rack server for workloads. A server runs applications and depends on its network adapters and management path.'],
      ['ucs-c240','UCS C240 Rack Server','Deploy a larger rack server when local storage and expansion requirements call for it.'],
      ['ucs-x9508','UCS X9508 Chassis','Host modular compute nodes. Chassis fabric modules and upstream fabric design determine the node connectivity.','serverChassis'],
      ['ucs-fi','UCS Fabric Interconnect','Aggregate UCS server connectivity and management at the fabric edge. Trace host traffic through the interconnect to the upstream Ethernet or storage network.','aggregation'],
    ]),
    family('compute-management','Intersight & hyperconverged infrastructure','Compute operations','service',[
      service('Management identity','HTTPS and API','Operators manage inventory, server policies, and workflows in a management platform.'),
      service('Managed endpoint','Connector session','Supported systems report inventory and receive management changes using a connector or management endpoint.'),
    ],['Compute operator','Management platform','UCS endpoint'],'/computing/index.html',[
      ['intersight','Cisco Intersight','Operate supported compute infrastructure from a common management platform.'],
      ['flexpod','FlexPod','Recognize an integrated infrastructure design combining Cisco networking and compute with NetApp storage.'],
    ]),
  ]),
  domain('provider','Provider & optical','Move traffic between sites, carriers, and optical spans.', [
    family('provider-routing','IOS XR routing platforms','Provider access, aggregation, and core','router','wan',core,'/networking/sdwan-routers/8000-series/index.html',[
      ['ncs540','NCS 540 Series','Aggregate service-provider access links near customer or mobile sites.'],
      ['ncs5500','NCS 5500 Series','Build high-density packet aggregation or backbone roles according to the platform and service design.','aggregation'],
      ['cisco8100xr','Cisco 8100 Series Routers','Use a fixed IOS XR platform in provider or large-scale IP networks. This Cisco 8000 family is distinct from the similarly numbered enterprise secure routers.','aggregation'],
      ['cisco8800','Cisco 8800 Series Routers','Use a modular Cisco 8000 chassis for high-capacity core, aggregation, or edge roles.','coreChassis'],
      ['asr9000','ASR 9000 Series','Recognize an IOS XR routing family for high-capacity provider edge and aggregation deployments.','coreChassis'],
    ]),
    family('optical','Optics & transport','Physical-layer connectivity','optical','optical',['Client router','Optic or transport system','Fiber span','Remote receiver'],'/networking/index.html',[
      ['sfp','SFP and SFP+ modules','Convert a compatible small-form-factor port to the appropriate physical interface. Check the device compatibility and optical type before connecting.','transceiver'],
      ['qsfp','QSFP-family modules','Connect higher-speed interfaces or supported breakout paths. The module form factor alone does not tell you which rates or modes are supported.','transceiver'],
      ['acacia','Acacia coherent pluggables','Carry data over an optical wavelength using coherent transport. Validate host support and optical design across the entire span.','transceiver'],
      ['ncs1000','NCS 1000 Series','Transport traffic over an optical line system. Trace client optics and line wavelengths separately when isolating a problem.'],
    ]),
  ]),
  domain('industrial','Industrial & IoT','Connect machines, remote sites, and rugged environments.', [
    family('ie','Catalyst Industrial Ethernet','Machine access and industrial aggregation','rugged','industrial',['Machine or PLC','Industrial switch','Cell aggregation','Plant network'],'/networking/switches/index.html',[
      ['ie3100','Catalyst IE3100 Series','Connect industrial endpoints in compact installations such as control cabinets.'],
      ['ie3300','Catalyst IE3300 Series','Use modular, rugged switching at an industrial cell or remote site.'],
      ['ie3400','Catalyst IE3400 Series','Connect OT devices in harsh locations. Confirm environmental rating, power, and design features for the specific model.'],
      ['ie9300','Catalyst IE9300 Series','Aggregate industrial Ethernet using a rack-mount rugged platform.','aggregation'],
    ]),
    family('ir','Cisco industrial routers','Remote and mobile industrial routing','rugged','industrialRouter',['Remote machine','Industrial router','Cellular or wired WAN','Operations center'],cisco+'/c/en/us/products/collateral/networking/industrial-routers-gateways/industrial-router-portfolio-aag.html',[
      ['ir1101','Catalyst IR1101','Connect compact remote deployments where cellular WAN and space constraints matter.'],
      ['ir1800','Catalyst IR1800 Series','Connect mobile and field deployments. Antenna placement and WAN redundancy are part of the network design.'],
      ['ir8100','Catalyst IR8100 Series','Connect outdoor installations using a platform designed for harsh conditions.'],
      ['ir8300','Catalyst IR8300 Series','Aggregate industrial links in a rugged rack-mounted routing platform.','aggregation'],
    ]),
    family('industrial-wireless','Industrial wireless','Rugged industrial access','ap',[poe,radio],['Mobile machine','Rugged AP','Industrial access network','Plant application'],'/networking/industrial-wireless/outdoor-wireless/index.html',[
      ['iw9167','Catalyst IW9167 Series','Provide wireless connectivity in outdoor or demanding industrial environments. Match software mode to the design.','outdoorAp'],
      ['iw9165','Catalyst IW9165 Series','Connect industrial clients or infrastructure using variants designed for mobile or rugged applications.','outdoorAp'],
    ]),
    family('physical','Meraki smart cameras & sensors','Physical security and environment telemetry','camera',[
      service('Uplink','Network connection','Supported cameras connect by Ethernet or Wi-Fi based on model and deployment. Sensors usually need a compatible gateway.'),
      service('Cloud management','Meraki Dashboard','View device health, events, and configuration through the management plane.'),
    ],['Camera or sensor','Meraki network or gateway','Meraki Dashboard','Operator'],meraki+'/',[
      ['mv','Meraki MV','Deploy network cameras, then check power, network reachability, and event visibility.'],
      ['mt','Meraki MT','Monitor physical conditions such as temperature, leaks, or door state through compatible gateways.','sensor'],
    ]),
  ]),
  domain('security','Security','Control access and protect traffic across trust boundaries.', [
    family('secure-firewall','Cisco Secure Firewall','Stateful inspection at zone boundaries','firewall','firewall',edge,'/security/firewalls/index.html',[
      ['sf200','Secure Firewall 200 Series','Protect smaller locations or distributed edges with a compact security appliance.','compact'],
      ['sf1200','Secure Firewall 1200 Series','Inspect traffic at branch and small-campus boundaries. Trace inside and outside interfaces, policy, and translation separately.'],
      ['sf3100','Secure Firewall 3100 Series','Secure higher-capacity campus or data-center traffic. Validate stateful flows and failover behavior.'],
      ['sf4200','Secure Firewall 4200 Series','Inspect high-volume traffic at large data-center or enterprise boundaries.'],
      ['sf6100','Secure Firewall 6100 Series','Recognize a high-capacity firewall platform. Check software availability and throughput separately for the intended model.','coreChassis'],
      ['ftdv','Secure Firewall Threat Defense Virtual','Protect networks using software in a virtual or cloud environment and connect it through virtual NICs.','virtualRouter'],
    ]),
    family('identity','Identity & network access','Authentication and authorization','service',[
      service('Authentication','RADIUS or identity API','Network devices or applications send authentication requests. The identity service can return role- or posture-based decisions.'),
      service('Identity source','Directory or identity provider','Policy can depend on who the user is, the device status, and the network context.'),
    ],['User or endpoint','Authenticator or application','Identity decision','Role or policy'],'/software/index.html',[
      ['ise','Identity Services Engine','Authorize wired or wireless sessions with policy. The switch or AP enforces the result received from ISE.'],
      ['duo','Duo','Verify users and devices for application access. Consider identity enrollment and recovery as part of deployment.'],
    ]),
    family('cloud-security','Cloud & endpoint security','Controls beyond the building perimeter','service',[
      service('Traffic entry','Agent, DNS, or tunnel','Direct traffic or metadata to the relevant service using a supported integration.'),
      service('Policy & events','Cloud managed policy','Admins define policy, review events, and investigate outcomes outside the physical switch path.'),
    ],['User or workload','Policy enforcement point','Application'],'/software/index.html',[
      ['secure-access','Cisco Secure Access','Apply cloud-delivered controls for access to private apps and internet destinations.'],
      ['umbrella','Cisco Umbrella','Apply DNS-layer security policy and other controls supported by the subscription and deployment.'],
      ['secure-client','Cisco Secure Client','Run endpoint modules for remote access and security functions supported by the deployment.'],
      ['hypershield','Cisco Hypershield','Apply distributed security controls nearer applications and workloads.'],
      ['xdr','Cisco XDR','Correlate security detections and coordinate response actions across integrated systems.'],
      ['secure-endpoint','Cisco Secure Endpoint','Collect endpoint security events and help detect and respond to threats on hosts.'],
      ['secure-workload','Cisco Secure Workload','Observe workload dependencies and build segmentation policies around application flows.'],
      ['fmc','Firewall Management Center','Administer policies and review events for supported Secure Firewall deployments.'],
    ]),
  ]),
  domain('collaboration','Collaboration','Connect phones, rooms, calling, and meetings.', [
    family('desk-phone','Cisco desk phones','Voice endpoints','phone',[
      service('Network port','PoE Ethernet','Connect to an access switch. Voice VLAN and PoE can be provisioned at the switch and calling platform.'),
      service('Calling registration','SIP or managed calling','The phone registers with a supported calling service. A live switch link alone does not prove registration.'),
    ],['Desk phone','Access switch','Calling service','Remote party'],cisco+'/c/en/us/products/collateral/collaboration-endpoints/ip-phones/desk-phone-9800-series-ds.html',[
      ['phone9800','Cisco Desk Phone 9800 Series','Connect a physical user endpoint to an enterprise calling system. Learn to distinguish network, registration, and media problems.'],
      ['phone8800','Cisco IP Phone 8800 Series','Recognize a widely deployed enterprise desk-phone family and verify the specific model’s PoE and calling support.'],
    ]),
    family('room','Cisco room devices','Room video, audio, and presentation','room',[
      service('Conference connection','IP network','The room device reaches its calling or meeting services over the network.'),
      service('Room peripherals','Display, camera, or audio','Connect compatible room equipment and verify local signal paths separately from network reachability.'),
    ],['Meeting room','Access network','Meeting service','Remote room'],'https://www.webex.com/us/en/devices/room-devices.html',[
      ['room-bar','Cisco Room Bar','Add video and audio to a meeting room using a compact room device.','camera'],
      ['room-kit','Cisco Room Kit','Build a meeting room with a room collaboration system and supported peripherals.'],
      ['board-pro','Cisco Board Pro','Equip a collaboration space with an integrated room display and meeting device.'],
    ]),
    family('calling','Webex & enterprise calling','Voice, meetings, and collaboration services','service',[
      service('Signaling','SIP or managed application control','Endpoints register and negotiate sessions over control channels.'),
      service('Media','Voice or video streams','Real-time traffic can use a different path from signaling. Monitor jitter, loss, and latency for media quality.'),
    ],['User or room','Calling or meeting service','Participant'],'https://www.webex.com/',[
      ['webex-calling','Webex Calling','Provide cloud-managed enterprise calling and connect supported phone or application endpoints.'],
      ['webex-meetings','Webex Meetings','Connect participants and meeting rooms to collaboration sessions.'],
      ['webex-cc','Webex Contact Center','Connect customers and agents with cloud contact-center services and workflows.'],
      ['cucm','Unified Communications Manager','Manage enterprise call control in deployments that use Cisco on-premises calling infrastructure.'],
      ['cube','Cisco Unified Border Element','Connect SIP voice domains through a Cisco session border controller.'],
    ]),
  ]),
  domain('operations','Operations & observability','Manage devices and investigate service health.', [
    family('campus-ops','Campus management','Intent, configuration, and assurance','service',[
      service('Automation interface','HTTPS and APIs','Operators discover devices, define intended configuration, or make controlled changes.'),
      service('Device telemetry','Management network','Managed infrastructure provides status, statistics, and event data on a separate operational path.'),
    ],['Network engineer','Management platform','Campus device'],'/software/index.html',[
      ['catalyst-center','Catalyst Center','Plan, provision, and monitor supported campus devices. Use assurance data to narrow down where a client experience failed.'],
      ['iosxe','IOS XE','Recognize the operating system used across many Catalyst platforms. Use CLI or supported APIs to inspect and configure device state.'],
      ['iosxr','IOS XR','Recognize the network operating system used by many Cisco service-provider platforms. Learn how its commit model differs from IOS XE.'],
      ['cml','Cisco Modeling Labs','Use virtual network topologies to practice supported routing, switching, and automation tasks.'],
    ]),
    family('observability','Digital experience & telemetry','Network, application, and event visibility','service',[
      service('Signal source','Probes, agents, or logs','Collect information from managed devices, instrumentation, or tests run from selected vantage points.'),
      service('Analysis','Dashboards, search, and alerts','Correlate timing and scope before deciding whether an application, link, provider, or dependency is responsible.'),
    ],['Endpoint or agent','Telemetry platform','Incident responder'],'/observability/index.html',[
      ['thousandeyes','ThousandEyes','Run active tests from network vantage points to distinguish service reachability from issue location and scope.'],
      ['splunk','Splunk Platform','Index and search logs or events from network, infrastructure, and application sources.'],
      ['splunk-observability','Splunk Observability Cloud','Follow metrics and traces across applications and services.'],
      ['appdynamics','Splunk AppDynamics','Trace application transactions and the components contributing to a slowdown.'],
      ['spaces','Cisco Spaces','Use supported wireless and IoT signals for physical-space analytics and services.'],
    ]),
  ]),
];

export const catalog = domains.flatMap(domain => domain.families.flatMap(family => family.products.map(product => ({
  domain, family, product,
  path: product.variant === 'coreChassis' || product.variant === 'aggregation' && family.id === 'catalyst-switching' ? campus : family.path,
  layout: product.variant || family.layout,
  interfaces: product.variant === 'virtualRouter' ? [
    service('Data interface','Virtual Ethernet NIC','Connect the VM to the intended virtual network. Confirm the platform’s interface mapping before applying policy.'),
    service('Management interface','Virtual management network','Use the VM console or supported management network to administer the appliance.'),
  ] : product.variant === 'transceiver' ? [
    service('Switch or router cage','Electrical host interface','Seat the module in a compatible host port. Confirm supported form factor and software requirements.'),
    service('Optical connector','Fiber link','Choose the right fiber and far-end optic for the interface and reach.'),
  ] : family.id === 'catalyst-switching' && ['aggregation','coreChassis'].includes(product.variant) ? rackProfiles.aggregation : family.interfaces,
}))));
