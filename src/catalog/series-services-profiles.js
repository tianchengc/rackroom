function service(purpose, interfaces, path) {
  return { purpose, layout: 'service', interfaces, path };
}

export const servicesProfiles = {
  'access-manager': service(
    'Add identity-based network access policy to supported Meraki-managed wired and wireless devices. Access Manager is a cloud policy service while the access infrastructure controls the user session.',
    [
      ['Session admission','802.1X, MAB, or supported wireless identity','A switch or access point handles endpoint authentication. Check whether the endpoint used certificate authentication or the policy for unmanaged devices.'],
      ['Cloud identity policy','Meraki Dashboard and identity provider','Access Manager evaluates identity and context. Check directory integration and the device’s management connection separately from the user traffic path.'],
      ['Enforcement result','Access role and segmentation','Inspect the assigned role or security group at the network device. A successful login alone does not prove the endpoint landed in the intended segment.'],
    ],
    ['Endpoint','Meraki switch or AP','Access Manager decision','Enforced network access'],
  ),
  'breach-protection-suite': service(
    'Correlate endpoint, email, network, cloud, and identity detections through Cisco XDR. This suite combines several security systems under an investigation and response workflow.',
    [
      ['Signal intake','Endpoint, email, network, and cloud integrations','Check whether the affected host and network segment are covered by enabled telemetry sources. The suite needs evidence from those integrations to correlate an incident.'],
      ['Investigation','Cisco XDR incident view','Compare observations by host, user, and time. A shared incident record relates events that would otherwise appear in independent consoles.'],
      ['Response','Integrated enforcement system','An approved containment action can use an integrated endpoint or security product. Check the result in that product to confirm enforcement.'],
    ],
    ['Security sensors','Cisco XDR correlation','Incident responder','Integrated response system'],
  ),
  'email-encryption': service(
    'Apply a mail policy that wraps selected outbound messages in a protected envelope. The mail gateway handles the outbound action, while the recipient’s access and key service enable the message to be opened.',
    [
      ['Outbound policy','Secure Email Gateway content filter','Match the relevant sender, recipient, or content policy. Check message tracking to confirm the gateway applied the encryption action.'],
      ['Message delivery','SMTP and encrypted attachment','The recipient receives an encrypted message. Diagnose blocked delivery and failure to open the message as separate events.'],
      ['Recipient access','Browser and approved key service','The recipient authenticates to obtain message access. Check identity and reachability to the service if the envelope arrives but cannot be opened.'],
    ],
    ['Sender','Mail gateway policy','Encrypted message','Recipient authentication and access'],
  ),
  'firepower-9000-series': { existingId: 'firepower9300' },
  'meraki-cloud-managed-security-appliances': { existingId: 'mx' },
  'registered-envelope-service': service(
    'Recognize the hosted recipient-registration and key service used with Cisco Registered Envelopes. Mail is delivered independently of the service that authorizes the recipient to open it.',
    [
      ['Envelope arrival','Recipient mail system','Confirm the recipient received and can open the supported envelope format. Delivery alone does not show that the recipient identity is authorized.'],
      ['Registration and login','Hosted recipient identity','Use the matching email identity when registering or authenticating. An alias or browser access issue can prevent opening an otherwise delivered envelope.'],
      ['Message access','Hosted per-message key service','The service handles access to the message key. Check whether the sender enabled restrictions that affect opening or forwarding the envelope.'],
    ],
    ['Mail gateway','Recipient mailbox','Registered Envelope Service','Authorized recipient'],
  ),
  'secure-access': { existingId: 'secure-access' },
  'anyconnect-secure-mobility-client': { existingId: 'secure-client' },
  'secure-ddos-protection': service(
    'Apply Cisco’s DDoS protection where unwanted traffic can be detected and mitigated before it overwhelms a protected service. Deployment options may use cloud scrubbing, edge mitigation, or a combination.',
    [
      ['Traffic observation','Edge telemetry or mitigation service','Identify the protected prefix and the traffic measured at the intended collection point. Inspect packet rate, bandwidth, and service availability together.'],
      ['Mitigation steering','Always-on service or on-demand diversion','For a cloud-scrubbing design, validate the route for diverted traffic and the clean return path. In an edge deployment confirm where the edge action applies.'],
      ['Service validation','Application availability and mitigation metrics','Use a known-good application probe and inspect delivered clean traffic. A mitigation counter alone does not show all customers can reach the origin.'],
    ],
    ['Client traffic','Detection and mitigation','Clean traffic path','Protected service'],
  ),
  'content-security-management-appliance': {...service(
    'Centralize reporting, tracking, and supported quarantine operations for Secure Email and Web deployments. The manager receives and administers security data while the managed gateways handle inspection.',
    [
      ['Gateway integration','Managed Secure Email or Web gateway','Register compatible appliances and verify the management connection. Inspection still occurs on the appropriate gateway.'],
      ['Message tracking','Aggregated delivery and security records','Search across gateway records for a sender, recipient, or message. Follow scanning and disposition results independently of the appliance that stored the report.'],
      ['Policy quarantine','Central quarantine workflow','Confirm where policy violations are quarantined and who can release them. The related ticket uses a local gateway quarantine to practice tracking and verifying the release.'],
    ],
    ['Email or web gateway','Central management','Security operator'],
  ),lab:'secure-email-quarantine-release'},
  'amp-for-endpoints': { existingId: 'secure-endpoint' },
  'fireamp-private-cloud-virtual-appliance': service(
    'Host supported Secure Endpoint management and analysis services in a customer-controlled private-cloud deployment. Endpoints still need an installed connector and a reachable service endpoint.',
    [
      ['Endpoint connector','Endpoint-to-private-cloud service','Confirm the active connector has the correct private-cloud address and can post its telemetry. Compare connector check-in and policy delivery independently.'],
      ['Deployment platform','Supported private appliance or VM','Match the private-cloud mode to the supported appliance or virtual deployment and verify required capacity and update connectivity.'],
      ['Security operations','Private management and detection console','Review telemetry arrival, detections, and connector policy in the private instance. Confirm feature and update behavior for the installed software version.'],
    ],
    ['Endpoint connector','Customer-managed Secure Endpoint service','Security operator'],
  ),
  'secure-firewall-6100-series': { existingId: 'sf6100' },
  'secure-firewall-4200-series': { existingId: 'sf4200' },
  'secure-firewall-3100-series': { existingId: 'sf3100' },
  'secure-firewall-1200-series': { existingId: 'sf1200' },
  'secure-firewall-200-series': { existingId: 'sf200' },
  umbrella: { existingId: 'umbrella' },
  'secure-web-application-firewall': service(
    'Inspect public web and API traffic before it reaches an application origin. Cisco’s cloud WAAP offering combines controls such as web application firewall rules, API protection, and bot management.',
    [
      ['Client entry','Public application hostname','Verify public resolution and the edge TLS endpoint in the selected deployment. A direct origin path can bypass an intended edge control.'],
      ['Application policy','HTTP and API inspection','Compare an allowed request with a deliberately denied test request. Match protection policy to the expected paths and client behavior.'],
      ['Origin handoff','Protected load balancer or web service','Confirm the edge reaches the origin and can pass a valid health check. An edge policy denial and an unhealthy origin require different fixes.'],
    ],
    ['Web or API client','Cloud WAAP enforcement','Origin load balancer','Application'],
  ),
  xdr: { existingId: 'xdr' },

  'broadband-configurator': service(
    'Create and maintain configuration files for supported older DOCSIS modems and PacketCable media terminal adapters. Broadband Configurator edits the file that the cable provisioning system later delivers.',
    [
      ['Operator workstation','Java configuration tool','Select the supported DOCSIS or PacketCable file format. Validate the edited settings before copying the file to provisioning infrastructure.'],
      ['Config delivery','Provisioning file repository','Put the generated file where the cable provisioning workflow expects it. Compare file name and contents against the subscriber service profile.'],
      ['Cable endpoint','Boot-time configuration fetch','A modem or MTA retrieves its assigned file during provisioning. Check whether the endpoint’s recorded file matches the approved artifact.'],
    ],
    ['Provisioning engineer','Broadband Configurator','Provisioning server','Cable modem or MTA'],
  ),
  'dna-center': { existingId: 'catalyst-center' },
  'edge-intelligence': service(
    'Collect industrial asset data at the network edge, apply a data policy, and publish selected observations to cloud or application destinations. The edge agent handles the data, while the portal configures the policy.',
    [
      ['Industrial input','Edge asset protocol such as OPC UA','Verify the gateway can read the intended tag, unit, and timestamp from the asset. Treat plant collection independently of cloud publication.'],
      ['Edge runtime','Edge Intelligence agent on supported gateway','An agent normalizes or filters the collected input according to the configured data policy. Check the active asset mapping and policy revision on the gateway.'],
      ['Application output','Supported destination such as MQTT','Confirm the destination receives the expected fields and timestamps. Client or broker errors can occur even when edge collection is healthy.'],
    ],
    ['PLC or sensor','Edge Intelligence agent','MQTT or app destination','Industrial dashboard'],
  ),
  'elastic-services-controller-esc': service(
    'Manage a virtual network function’s lifecycle across supported infrastructure. ESC coordinates instantiation and operational actions while the deployed virtual function processes its own network traffic.',
    [
      ['Orchestration request','REST, NETCONF/YANG, or supported NFV interface','The orchestration layer submits the desired VNF deployment. Inspect job status and the input model when deployment does not converge.'],
      ['Infrastructure action','Supported virtual infrastructure manager','ESC requests resource allocation, placement and initial configuration. Verify underlying VM, network, and image availability and the resulting attachment.'],
      ['VNF operation','Health monitoring and lifecycle actions','Confirm the managed function actually reports healthy and forwards the intended test flow. A successful instantiation is only one lifecycle stage.'],
    ],
    ['NFV orchestrator','Elastic Services Controller','Virtual infrastructure','Running VNF'],
  ),
  'media-gateway-controller-node-manager': service(
    'Manage the fault, configuration, and performance state of a Cisco PGW 2200 Softswitch node and its signaling components. The manager presents operations data without carrying the voice media.',
    [
      ['Softswitch management','PGW 2200 host and signaling components','Check which element in the logical SS7 node is affected. A system-level alarm may originate from a single signaling link or host.'],
      ['Operator view','Event Browser and node records','Inspect alarm time, severity, and generating component. The aggregated view helps correlate alarms within the voice gateway node.'],
      ['Performance data','Managed host and signaling statistics','Compare resource load and signaling health with observed call setup failures. Inspect voice media with the relevant gateway rather than relying on node-manager counters alone.'],
    ],
    ['PGW and signaling elements','MGC Node Manager','Voice operations'],
  ),
  'prime-cable-provisioning': service(
    'Provision cable modem and subscriber devices with a common device inventory and policy workflow. DHCP and file-delivery services participate when an endpoint starts.',
    [
      ['Subscriber record','Regional distribution unit','Check the endpoint identifier and service policy in the central provisioning record. An incorrect profile can produce a valid but unintended boot configuration.'],
      ['Provisioning engine','Device provisioning engine and DHCP integration','Confirm the DHCP interaction maps the modem to the intended configuration. Device provisioning engines serve distributed requests under the central policy.'],
      ['Config retrieval','TFTP delivery to cable device','Check the selected filename and file fetch for the modem or other supported device to distinguish address assignment from subsequent provisioning.'],
    ],
    ['Subscriber policy','Prime Cable provisioning','DHCP and configuration delivery','Cable device'],
  ),
  'secure-equipment-access': { existingId: 'sea' },
  'terminal-services-gateways': {
    purpose: 'Use a Cisco terminal gateway to reach console ports on routers, switches and servers over a separate operations path. A device console can remain reachable if ordinary device management fails.',
    layout: 'router',
    interfaces: [
      ['Operator ingress','Management Ethernet or backup WAN','Provide a reachable, authorized path independent of the managed device’s production uplink. Verify you can reach the gateway itself first.'],
      ['Console fan-out','Asynchronous serial lines','Wire each line to the intended device console. Match the device cable and serial parameters, and label both ends against the rack assignment.'],
      ['Session control','Authenticated console access','Associate operator login and permissions with the intended line. Confirm the banner or prompt identifies the expected chassis before making changes.'],
    ],
    path: ['Network operations','Terminal gateway','Asynchronous console line','Managed device console'],
  },
  'thousandeyes-end-user-monitoring': service(
    'Use ThousandEyes Endpoint Agents to measure experience from an employee’s actual device, including its local network and the path to an application. The agent’s vantage point can show problems that a data-center probe misses.',
    [
      ['Endpoint vantage point','ThousandEyes Endpoint Agent','Record the selected endpoint and whether it was on Wi-Fi, wired access or a VPN. Compare affected and healthy employees in the same time window.'],
      ['Application measurement','Scheduled or real-user test','Inspect the HTTP or network measurement alongside endpoint access conditions. Check whether the delay begins at Wi-Fi, DNS, proxy, VPN, or a remote network path.'],
      ['Analysis','Cloud test results and path visualization','Compare endpoints or networks and check whether the same service slowdown is widespread. The dashboard aggregates observations but does not forward user traffic.'],
    ],
    ['Employee endpoint','Local access, VPN or Internet','Application','ThousandEyes analysis'],
  ),
  'virtual-topology-system': service(
    'Automate a data-center overlay with Cisco Virtual Topology System. A controller manages intended topology and device programming while physical or virtual VTEPs carry tenant traffic.',
    [
      ['Overlay configuration','Virtual Topology System controller','Create and inspect tenant overlay intent. Verify the controller’s view of the affected device and topology.'],
      ['Control and fabric state','BGP EVPN and supported underlay integrations','Compare tenant route distribution and underlay reachability before blaming VXLAN encapsulation.'],
      ['Data plane','Hardware or software virtual tunnel endpoint','Trace the VNI and tunnel endpoint for a workload. Confirm that the chosen forwarding node actually installs and uses the intended tenant state.'],
    ],
    ['Tenant intent','Virtual Topology System','Physical or virtual VTEP','Tenant workload'],
  ),

  'differentiated-services': service(
    'Classify, mark, and queue IP packets by service class. Differentiated Services is implemented by participating routers and switches and depends on how each hop treats the packet’s marking.',
    [
      ['Boundary classification','Ingress policy and DSCP','Identify the traffic class and where its DSCP is trusted or rewritten. Inspect classification counters before checking a downstream queue.'],
      ['Per-hop treatment','Scheduling, queues, and drop policy','Read queue counters during the same traffic interval. A marking has an effect only where a hop maps it to an appropriate forwarding behavior.'],
      ['Capacity validation','Delay, jitter, loss, and throughput','Measure voice and bulk flows during contention. Separate loss on a tested hop from loss caused by a downstream carrier or another queue.'],
    ],
    ['Application flow','Marking boundary','Per-hop queues','Receiving application'],
  ),
  'ios-embedded-event-manager-eem': service(
    'Run a controlled local automation policy when a Cisco IOS event is observed. EEM executes on the device, so its trigger and privilege context need verification even if a central collector is offline.',
    [
      ['Event detector','Supported syslog, timer, or state event','Match the triggering event as documented for the installed release. Check event history and adjust the trigger to avoid repeated activation.'],
      ['Local policy','Applet or supported script','Perform a narrowly scoped local action or generate a notification. An action can succeed or fail independently of event detection.'],
      ['Operator confirmation','Execution history and syslog','Correlate the event, selected action, and resulting log entry. Use a safe validation event before relying on a policy in production.'],
    ],
    ['Device event','EEM policy','Local action','Observed outcome'],
  ),
  'ios-embedded-packet-capture': service(
    'Capture selected traffic locally on a Cisco IOS device. A capture point and filter determine what can be observed, and an export can move the result to an analyzer without changing the application path.',
    [
      ['Capture point','Interface or supported forwarding point','Select the point and direction that bracket the suspected failure. A capture on the wrong interface can miss one side of an exchange.'],
      ['Capture policy','Traffic matching and bounded buffer','Filter to the authorized test flow and limit capture size and duration. Compare timestamps and request/reply packets.'],
      ['Analysis output','Packet capture export','Export the captured packets to the approved reader and verify whether the expected reply was visible at the device under investigation.'],
    ],
    ['Test client','IOS capture point','Live packet buffer','Packet analyzer'],
  ),
  'ios-ip-service-level-agreements-slas': service(
    'Generate active probes from a Cisco IOS device to measure service reachability and performance. Operations can feed alerts or tracking associated with a routing decision.',
    [
      ['Probe configuration','Selected source and test target','Choose a source interface, target, and measurement type that represent the intended path. A device can pass one probe while the application path fails.'],
      ['Probe result','Reachability, latency, or jitter','Compare the newest result with scheduling and timeout thresholds. Distinguish a missed probe from a measured threshold violation.'],
      ['Decision consumer','Object tracking or monitoring','Check whether a route or alert consumes the intended track state and changes when the monitored path degrades.'],
    ],
    ['IOS probe source','Network path','Probe target','Tracking or alert decision'],
  ),
  'ios-ipsec': {
    purpose: 'Apply IPsec on supported Cisco IOS devices to protect traffic between selected endpoints. Session setup and protected forwarding are distinct stages of a site-to-site connection.',
    layout: 'virtualRouter',
    interfaces: [
      ['Peer path','Routed network between VPN endpoints','Confirm that the peer addresses are reachable and that the expected tunnel negotiations complete using the approved configuration.'],
      ['Protected network','Route, selector, or tunnel interface','Identify which local and remote prefixes must use the protected path. A live peer association does not guarantee that the test flow uses it.'],
      ['Forwarding evidence','IPsec counters and routed test','Compare transmit and receive counters for an authorized test and check the return path at the far end.'],
    ],
    path: ['Local LAN','IOS VPN endpoint','Protected transit','Remote VPN endpoint','Remote LAN'],
  },
  'ios-netflow': service(
    'Export flow records from a Cisco IOS observation point so a collector can attribute network traffic to endpoints, interfaces or application groupings. Flow export sends metadata rather than live user packets.',
    [
      ['Observed interface','Ingress or egress flow measurement','Select the side of NAT or tunneling that preserves the addresses needed for the investigation. The observed flow identifiers depend on placement.'],
      ['Record format','Flexible NetFlow record and exporter','Confirm match fields, counters, and collector destination. Verify the exporter has recently sent data and the collector has the corresponding template.'],
      ['Collector analysis','Per-flow records and top talkers','Use a defined interval and confirm exporter coverage before interpreting a top-talker result as the cause of congestion.'],
    ],
    ['Transit flows','IOS observation point','Flow exporter','Collector'],
  ),
  'ios-packaging': service(
    'Identify how Cisco IOS capabilities are organized in feature sets for supported image and platform combinations. An image choice affects availability but does not itself connect an interface or provision a service.',
    [
      ['Platform and image','Device inventory and image metadata','Read the actual model, image and software version from the device. Compare those values with the supported package instead of choosing an image by feature name alone.'],
      ['Feature selection','Feature-set and release documentation','Verify whether the target image contains the required routing or security capability. Confirm the platform and memory requirements before planning a change.'],
      ['Change validation','Boot image and post-upgrade checks','After a scheduled change, confirm the running image and the configured service work as expected. Keep the previous known-good image available for rollback.'],
    ],
    ['Platform inventory','Supported IOS package','Boot and activation','Feature validation'],
  ),
  'ios-xr-software': { existingId: 'iosxr' },
  'layer-3-vpns-l3vpn': service(
    'Connect customer IP networks using separate provider edge VRFs. The provider distributes customer routes and carries traffic across a shared core while keeping customer routing tables separate.',
    [
      ['Customer handoff','CE-to-PE routed link','Inspect the customer prefix at the edge and make sure it is installed in the intended VRF. A global route lookup will not show an isolated customer route.'],
      ['VPN route exchange','MP-BGP and route target policy','Check whether the remote PE receives and imports the expected VPN route. Match route-target policy to allowed connectivity between sites.'],
      ['Provider forwarding','Transport and VPN labels','Verify the provider core reaches the remote PE and the remote label maps to the expected customer VRF. Use both directions of a customer-sourced probe.'],
    ],
    ['Customer edge','PE VRF','Provider core','Remote PE VRF','Remote customer edge'],
  ),
  'layer-2-vpns': service(
    'Carry customer Ethernet frames between provider edges over a shared transport network. The provider offers a Layer 2 service while participating customer networks own their Layer 3 routing.',
    [
      ['Customer attachment','Ethernet port or service VLAN','Map customer frames to the intended instance. Confirm tagging assumptions and service MTU at both ends.'],
      ['VPN service','Pseudowire or multipoint Ethernet instance','Inspect remote service endpoint state and the binding to the local Ethernet attachment. Broadcast or MAC learning behavior depends on the service type.'],
      ['Transport path','Provider forwarding underlay','Check that transport reachability and customer frame delivery both work. A live core path does not establish that the service binding is correct.'],
    ],
    ['Customer Ethernet','Provider edge attachment','Layer 2 VPN transport','Remote attachment','Customer Ethernet'],
  ),
  'network-based-application-recognition-nbar': service(
    'Classify observed traffic by recognized application protocols so a device can feed reporting or QoS policies. NBAR supplies application identity, while the attached policy determines the action.',
    [
      ['Application detection','Supported protocol classification','Check whether the platform and installed protocol pack recognize the traffic. Encryption or tunneling can limit what the observation point sees.'],
      ['Policy attachment','QoS classification or application visibility','Reference the intended application classification on the correct interface and direction. Check class counters after generating known traffic.'],
      ['Operational result','Queue statistics or application report','Validate the actual marking or scheduling where policy uses the classification. A recognized application does not automatically receive priority.'],
    ],
    ['Application traffic','NBAR classification','Operator visibility or QoS policy','Measured result'],
  ),

  'data-center-networking-subscription': service(
    'Track tiered software entitlements for supported Cisco data-center networking deployments, such as ACI and Nexus switches. The subscription conveys feature rights, while controllers and switches implement the fabric.',
    [
      ['Deployment inventory','Fabric and licensed device list','Identify the operating mode, Nexus switches in scope, and software features required. Entitlement depends on the selected platform and subscription.'],
      ['Entitlement','Cisco account and subscription term','Review current license assignments, term, and tier for the intended fabric. Compare the authoritative order and entitlement record with visible inventory.'],
      ['Fabric verification','Controller and switch feature state','Confirm the desired feature is supported and operational on the deployed release. Licensing and actual network policy state need independent checks.'],
    ],
    ['Fabric requirements','Software entitlement','ACI or Nexus deployment','Feature verification'],
  ),
  'one-advanced-security': service(
    'Recognize Cisco ONE for Advanced Security as a software purchasing and entitlement offer organized around infrastructure roles. The licensed firewall, identity, VPN, or other products carry out the security functions.',
    [
      ['Suite scope','Access, WAN and edge, or data center','Identify the specific offer and included components documented for the deployment. A suite name does not describe which products are running at a site.'],
      ['Activation','Software entitlement and deployment record','Compare licensed products and activation evidence with the ordered suite. Track expiration and platform dependencies per deployed component.'],
      ['Enforcement path','Each licensed security product','Follow the real traffic path through firewalls, VPN endpoints, or access infrastructure. Verify policy and forwarding on those devices while treating the suite as an entitlement.'],
    ],
    ['Security requirements','Cisco ONE suite entitlement','Licensed component deployment','Policy verification'],
  ),
  'secure-choice-enterprise-agreement': service(
    'Track security subscription rights and lifecycle through the Secure Choice Enterprise Agreement. It provides contract-based access to eligible suites, while enforcement remains with deployed products.',
    [
      ['Agreement scope','Selected security suites and contract terms','Identify enrolled suites and quantities from the actual agreement. Review adjustments and term information with the authorized account owner.'],
      ['Entitlement visibility','Cisco Smart Account','Read available and consumed entitlements for security products covered by the agreement. Confirm the organizational account and delegated access.'],
      ['Product onboarding','Individual product activation','Activate and verify the appropriate product separately. A listed entitlement does not show that its sensor or firewall is configured and protecting the intended scope.'],
    ],
    ['Agreement owner','Secure Choice agreement','Smart Account entitlements','Individual security deployment'],
  ),

  finesse: service(
    'Give contact-center agents a browser desktop to manage their state and supported call actions. Finesse receives call-control events, while media travels through the agent’s telephony connection.',
    [
      ['Agent session','Browser and HTTPS','Verify the agent can sign in and see the expected ready state. Browser connectivity does not establish phone registration or voice quality.'],
      ['Call-control events','Supported contact-center platform integration','When a call is offered check whether the event reaches the desktop and matches the agent extension and state.'],
      ['Media path','Agent phone or supported soft client','An agent can see the call while audio is impaired. Trace media and endpoint registration separately from the browser desktop connection.'],
    ],
    ['Contact-center routing','Finesse desktop','Agent call control','Agent telephony endpoint'],
  ),
  'packaged-contact-center-enterprise': service(
    'Deploy a packaged Cisco enterprise contact center with integrated call control, voice self-service, queue routing, reporting, and the Finesse desktop.',
    [
      ['Voice ingress','SIP edge and Unified Customer Voice Portal','Trace the call through the configured ingress into voice self-service or queue treatment. Identify where signaling hands off to routing.'],
      ['Contact routing','Unified CCE and Unified CM','Inspect the queue, routing script and selected agent extension. A queued caller can remain waiting when agent availability or call-control signaling fails.'],
      ['Agent and operational views','Finesse and reporting','Compare agent ready state and call treatment with reporting timestamps. Validate a test call from ingress to a live agent and verify two-way media.'],
    ],
    ['Incoming caller','Voice portal and queue','Unified CCE routing','Finesse agent and phone'],
  ),
  'webex-contact-center': service(
    'Route customer voice and digital interactions to available agents using a cloud contact center. Configure flows and queues in the service and validate separately how agents and customers connect.',
    [
      ['Customer channel','Voice ingress or supported digital connector','Verify the interaction reaches the configured entry point and enters the intended flow. Telephony and digital delivery have different dependencies.'],
      ['Queue and routing','Webex Contact Center flow and agent assignment','Read the queue and routing outcome against expected skills and agent availability. Distinguish self-service flow from actual agent connection.'],
      ['Agent interaction','Agent Desktop and channel endpoint','Check desktop reachability, agent state, and the voice or digital handoff. A healthy desktop session does not establish voice media quality.'],
    ],
    ['Customer channel','Webex Contact Center flow','Queue and routing','Agent Desktop'],
  ),

  'industrial-security-appliance-isa': { existingId: 'isa3000' },
  'application-centric-infrastructure-simulator': service(
    'Practice ACI fabric provisioning with a simulated controller and switch inventory. Use it to review policy relationships and controller workflows before applying them to physical switches.',
    [
      ['Simulator access','APIC web interface or API','Create a tenant, bridge domain, and endpoint group in the simulated inventory. Compare the resulting managed policy objects.'],
      ['Fabric simulation','Modeled APIC, leaf, and spine behavior','Use switch discovery and policy deployment to learn the management workflow. Use a physical fabric or a suitable emulator for performance and physical forwarding validation.'],
    ],
    ['Learner','Simulated APIC','Modeled fabric','Policy inspection'],
  ),
  'application-policy-infrastructure-controller-apic': { existingId: 'apic' },
  'business-mobile-app': service(
    'Use the Cisco Business Mobile app to discover and manage supported small-business networking equipment from a mobile device. Traffic still passes through the switch or access point being configured.',
    [
      ['Mobile onboarding','Business Mobile app and local network','Connect to the installation network and select the correct devices. Verify model support if a switch or AP never appears.'],
      ['Configuration','Device settings and health view','Review the selected network and intended wireless or switching changes. Check a connected client to verify the device applied them.'],
    ],
    ['Installer phone','Business Mobile discovery','Supported switch or AP','Client network'],
  ),
  'business-dashboard': { existingId: 'business-dashboard' },
  'dna-subscription-wan': service(
    'Associate Cisco DNA for Routing entitlements with eligible WAN edge devices and selected routing or Catalyst SD-WAN capabilities. The entitlement determines available features while the edge forwards traffic.',
    [
      ['Entitlement assignment','Cisco account and supported router','Match the edge model, operating mode and subscription tier. Check the active term when a centrally managed feature is unavailable.'],
      ['Controller and edge','Catalyst SD-WAN management and device policy','Confirm that the controller sees the router and that a supported entitlement covers the intended service. Verify an overlay flow in the installed topology.'],
    ],
    ['WAN requirements','Routing entitlement','WAN edge and management','Branch traffic'],
  ),
  'dna-subscription-switching': service(
    'Identify Cisco DNA for Switching subscription features for an eligible Catalyst deployment. Keep the switch platform capabilities distinct from the automation, assurance, and other functions delivered through a subscription tier.',
    [
      ['Switch entitlement','Model, tier, and active term','Check the specific port platform and how it is licensed. Record which functions come from the active subscription rather than assuming every Catalyst switch has them.'],
      ['Operations workflow','Catalyst Center or supported management','Confirm the switch is inventoried and the desired automation or assurance function is operational. The physical port continues to handle its configured traffic.'],
    ],
    ['Catalyst platform','Switching entitlement','Management feature','Operational validation'],
  ),
  'dna-subscription-wireless': service(
    'Identify Cisco DNA for Wireless subscription features attached to an eligible wireless access deployment. Access points and controllers handle client sessions while the selected tier provides supported management and assurance capabilities.',
    [
      ['Entitlement scope','AP and controller compatibility','Check the AP family, controller compatibility, deployment mode, and license count. Validate subscription status separately from AP power and discovery.'],
      ['Wireless operations','Management and client assurance','Where in scope, confirm that a known access point and client report usable operational data. Licensing cannot substitute for radio coverage and client authentication checks.'],
    ],
    ['Wireless inventory','Wireless entitlement','AP and controller','Client experience validation'],
  ),
  'telemetry-broker': { existingId: 'telemetry-broker' },
  'cloud-protection-suite': service(
    'Combine Cisco capabilities for securing applications and data across on-premises and cloud boundaries. A hybrid mesh firewall design can use several enforcement points with common visibility and policy goals.',
    [
      ['Workload inventory','Applications, dependencies, and security scope','Identify protected workloads and where east-west or cloud ingress flows actually cross enforcement.'],
      ['Policy and enforcement','Selected cloud and on-premises components','Verify which deployed product enforces each rule. Follow a permitted application flow and a denied test at the applicable enforcement point.'],
    ],
    ['Workload and cloud inventory','Security policy','Distributed enforcement','Protected application'],
  ),
  cloudlock: service(
    'Use a cloud access security broker to inspect activity and data in connected cloud services. Check integration with the SaaS application before expecting visibility or policy outcomes.',
    [
      ['Application connection','Supported cloud service API','Authorize only required integration scope. Check sync time and whether the expected activity or file exists within collection scope.'],
      ['Security findings','Cloud app and data policy','Investigate selected events or sensitive-data findings and confirm the supported response in the target service. API-based observation is separate from routing user traffic.'],
    ],
    ['Cloud tenant','SaaS integration','Cloudlock policy and analysis','Cloud security operator'],
  ),
  'configuration-engine': service(
    'Use Cisco Configuration Engine to distribute intended CLI-based configurations to registered devices. It applies management changes to network elements that continue to forward production traffic.',
    [
      ['Intended config','Template with per-device parameters','Verify device identity and rendered variables before deployment. One incorrect variable can produce a valid config for the wrong site.'],
      ['Device management','Device registration and configuration service','Identify the registered management agent/session. Compare requested deployment, delivery, and resulting running config.'],
    ],
    ['Operator or automation','Config template','Registered device','Running-config verification'],
  ),
  'cam-for-iot-intelligence': service(
    'Combine and visualize operational data from connected industrial assets and installed legacy systems. The platform gives plant personnel a common view while machine controllers retain their local control paths.',
    [
      ['Plant data input','Connected assets and existing data sources','Map a sensor signal to a named plant asset and confirm time units and data source freshness.'],
      ['Operations display','Asset dashboards and reports','Show the chosen asset measurements in context. Check whether a dashboard discrepancy comes from source data or the selected display transformation.'],
    ],
    ['Industrial source','Asset data integration','Connected Asset Manager','Plant operator'],
  ),
  connectivity: service(
    'Understand Cisco IOS WAN Layer 2 connectivity features such as PPP, Multilink PPP, and tunneling. The directly connected WAN session must work before an IP route can make use of it.',
    [
      ['WAN link','Peer encapsulation and physical handoff','Compare line state and configured framing at both ends. For a serial or PPP design distinguish physical carrier from protocol negotiation.'],
      ['Bundling or tunneling','Logical adjacency over WAN transport','Confirm eligible links join the intended bundle, or that tunnel endpoints see one another across their underlay. Validate a routed test across the established logical link.'],
    ],
    ['Customer router','WAN connection','Peer router','Routed destination'],
  ),
  'accedian-skylight': { existingId: 'crosswork-assurance' },
  'provider-connectivity-assurance-sensors': { existingId: 'crosswork-sensors' },
  'crosswork-cloud': { existingId: 'crosswork-cloud' },
  'crosswork-network-automation': { existingId: 'crosswork-automation' },
  'network-services-orchestrator': { existingId: 'crosswork-nso' },
  'crosswork-workflow-manager': { existingId: 'crosswork-workflow' },
  'cyber-vision': { existingId: 'cyber-vision' },
  duo: { existingId: 'duo' },
  'dynamic-fabric-automation': service(
    'Recognize Cisco Dynamic Fabric Automation as an approach to provisioning and operating a data-center fabric. Fabric automation coordinates network definition and attachment while switch forwarding carries workload traffic.',
    [
      ['Fabric provisioning','Data-center management and fabric templates','Verify role and topology assignment for the intended leaf and spine. Compare the intended tenant segment with the installed switch state.'],
      ['Workload attachment','Leaf-facing compute connection','Validate which virtual or physical host attachment maps to the intended segment. Trace a known test flow between leaves to verify actual forwarding.'],
    ],
    ['Tenant and fabric intent','Fabric management','Leaf and spine forwarding','Workload attachment'],
  ),
  'enterprise-class-teleworker-ect-solution': service(
    'Extend managed enterprise connectivity to home or small remote offices. A remote router, an Internet uplink, and a central policy or VPN design work together to support enterprise voice and application access.',
    [
      ['Remote installation','Preconfigured office router and home uplink','Confirm the router has an upstream address and can complete its managed provisioning before testing corporate access.'],
      ['Enterprise reachability','Authorized secure tunnel and service policy','Check that the configured corporate prefixes and intended voice or application flows use the protected path. Distinguish Internet availability from access to enterprise services.'],
    ],
    ['Remote employee','Home or small-office router','Enterprise access headend','Corporate service'],
  ),
  'evolved-programmable-network-epn-manager': service(
    'Operate supported service-provider and packet-optical networks with topology, provisioning, fault, and performance context. EPN Manager interacts with managed infrastructure without being in the subscriber forwarding path.',
    [
      ['Network inventory','Packet and optical device discovery','Check which device, port, and circuit an identified service uses. Reconcile a missing or stale element before using the topology to localize a fault.'],
      ['Service operations','Provisioning, alarm, and performance views','Correlate an impact window with the supporting transport path. Validate a service probe after applying or restoring device configuration.'],
    ],
    ['Provider elements','EPN Manager inventory and services','Operations engineer','Verified service path'],
  ),
  'extensible-provisioning-operations-manager': service(
    'Administer and provision supported components of a Cisco BTS 10200 Softswitch from a web application. EPOM acts on configured nodes, while the softswitch handles call processing.',
    [
      ['Operator access','EPOM web permissions','Select the authorized provisioning role and target softswitch. Verify the chosen node before creating or changing a subscriber record.'],
      ['Provisioning action','BTS 10200 component configuration','Compare requested subscriber or service data with the resulting softswitch record. Use a test call to validate behavior beyond the provisioning response.'],
    ],
    ['Voice operator','EPOM server','BTS 10200','Test subscriber'],
  ),
  'firepower-1000-series': { existingId: 'firepower1000' },
  'fog-director': service(
    'Use Cisco Fog Director to manage supported applications at network-edge compute locations. The management application handles deployment and lifecycle while the edge runtime executes the workload locally.',
    [
      ['Application inventory','Supported edge app package','Verify the application version and its CPU, memory, and connectivity requirements before placement.'],
      ['Edge deployment','Managed Cisco IOx host','Check that the device is reachable and the runtime reports the application running. Validate the app’s own input and output independently of installation success.'],
    ],
    ['Application package','Fog Director','Cisco IOx edge runtime','Local data or service'],
  ),
  'group-encrypted-transport-vpn': {
    purpose: 'Apply Cisco GET VPN group policy to protect traffic across a managed routed WAN while retaining native paths between group members.',
    layout: 'virtualRouter',
    interfaces: [
      ['Group membership','Approved policy and key server','Verify authorized member registration and the expected group policy at the branch router. Inspect current membership through the supported operational interface.'],
      ['Forwarded traffic','Member-to-member protected WAN path','Confirm the selected application flow follows the existing route and matches the policy. Test forwarding across the relevant pair of members.'],
    ],
    path: ['Branch LAN','GET VPN group member','Managed WAN path','Remote group member','Remote LAN'],
  },
  'hybrid-cloud-platform-google-cloud': service(
    'Connect on-premises and Google Cloud application environments using the documented Cisco and Google integration design. Cluster management, private network reachability, and workload policy are separate dependencies.',
    [
      ['Workload placement','On-premises Kubernetes and Google Cloud','Identify where the test application and its dependencies run. Verify the selected cluster and credentials before deployment.'],
      ['Network and policy','Private connectivity and supported cloud networking','Check CIDRs, routes, and access policies for the actual application path between cloud and on-premises systems. Verify the service at both ends after deployment.'],
    ],
    ['On-premises cluster','Hybrid connectivity and policy','Google Cloud workload','Application probe'],
  ),
  'hybrid-solution-kubernetes-on-aws': service(
    'Manage supported on-premises and Amazon cloud Kubernetes workloads as a coordinated deployment. Verify the platform or cloud credentials, cluster networking, and the deployed app separately.',
    [
      ['Placement and identity','Cisco Container Platform and AWS integration','Confirm the intended cluster and authorized AWS identity. A successful platform sign-in does not prove a workload can reach the cloud dependency.'],
      ['Hybrid workload path','Local Kubernetes and AWS service connectivity','Check service discovery and cloud route/security policy using an application probe from the cluster that actually hosts the workload.'],
    ],
    ['Deployment operator','Cisco Container Platform','Local or AWS Kubernetes','Workload service'],
  ),
  hypershield: { existingId: 'hypershield' },
  'ip-routing': {
    purpose: 'Use Cisco IOS routing features to learn and select paths between IP networks. Verify what the control plane learns and what the device installs for forwarding.',
    layout: 'virtualRouter',
    interfaces: [
      ['Route learning','Connected, static, or dynamic routing','Identify the prefix, source, administrative preference, and next hop. Confirm learned routes are installed in the lookup table used by the traffic.'],
      ['Forwarding check','Resolved next hop and egress interface','Compare a source-specific ping or trace with a forwarding lookup and the far end’s return route.'],
    ],
    path: ['Source network','IOS forwarding table','Next-hop router','Destination network'],
  },
  'ip-services': service(
    'Use Cisco IOS IP services such as DHCP, NAT, and IPv4 or IPv6 operational features to connect clients to required network services.',
    [
      ['Client addressing','DHCP, relay, and interface parameters','Record the assigned address, subnet, and expected gateway. Inspect which relay and scope selected the lease.'],
      ['Transit service','NAT or other IOS IP service policy','For traffic crossing the service boundary, inspect the expected matching and resulting translation or forwarding behavior. Confirm the return path from the service side.'],
    ],
    ['Client','IOS address or transit service','Upstream network','Application'],
  ),
  'ipv6-first-hop-security-fhs': service(
    'Use first-hop switch protections to constrain IPv6 control traffic from untrusted access ports. Ensure legitimate router advertisements and expected neighbor behavior still work.',
    [
      ['Access port roles','Trusted router or untrusted endpoint','Bind the policy to the correct VLAN and port role. Check that managed routers can advertise where expected.'],
      ['Validation','RA Guard or supported first-hop policy','Observe allowed router advertisements and the protected edge behavior. Confirm the endpoint retains its expected IPv6 address and default route.'],
    ],
    ['IPv6 endpoint','First-hop access switch policy','Authorized IPv6 router','Application'],
  ),
  'identity-services-engine': { existingId: 'ise' },
  'in-service-software-upgrade-issu': service(
    'Coordinate a software upgrade on supported redundant Cisco platforms while keeping an eligible forwarding path available. Supported hardware, release transitions, and redundancy state determine which upgrade method is possible.',
    [
      ['Readiness','Platform compatibility and redundancy state','Check the exact upgrade path and active/standby health. Verify feature and topology requirements before selecting an ISSU procedure.'],
      ['Upgrade progression','Standby update and controlled switchover','Observe switchover and synchronization before upgrading remaining components. Use a service probe to verify continuous forwarding during the operation.'],
    ],
    ['Maintenance plan','Redundant system','Controlled switchover','Service and software verification'],
  ),
  'integrated-services': service(
    'Reserve network resources for individual application flows through Integrated Services. RSVP signals requirements across participating hops, and admission depends on available capacity along the path.',
    [
      ['Application request','RSVP flow signaling','Check whether the flow requested its intended service and each relevant hop sees the signaling.'],
      ['Admission and forwarding','Per-hop reservation state','Check whether devices admitted the request and allocated the resource. Confirm the flow meets its measured service requirement after admission.'],
    ],
    ['Real-time source','RSVP request','Participating routers','Reserved destination flow'],
  ),
  intersight: { existingId: 'intersight' },
  'iot-field-network-director': { existingId: 'iot-fnd' },
  'mobile-ad-hoc-networking': service(
    'Build reachability among mobile nodes when neighboring devices and radio links can change. The routing topology depends on which IP neighbors are visible at each node.',
    [
      ['Radio connectivity','Changing local neighbor links','Verify node-to-node reachability at the observation time. Distinguish a disappearing radio neighbor from a route-selection issue.'],
      ['Mobile routing','Ad hoc neighbor and route state','Compare route changes with the expected topology change. Recheck end-to-end service after a node moves or an intermediate path disappears.'],
    ],
    ['Mobile node','Changing peer links','Ad hoc IP path','Remote mobile node'],
  ),
  'mobile-vpn': service(
    'Preserve an authorized corporate session as a device moves between supported access networks. Cisco Mobile VPN combines a mobility design with a protected enterprise access path.',
    [
      ['Physical access','Wi-Fi or mobile connectivity','Check that the new access network gives the device usable Internet reachability. Local connectivity can change even while corporate service is intended to persist.'],
      ['Mobility and security','Mobility anchor and VPN gateway','Verify session continuity and access to the approved internal targets after roaming. Check tunnel reachability independently of local wireless association.'],
    ],
    ['Mobile device','Changing access network','Mobility anchor and VPN gateway','Corporate application'],
  ),
  'multicast-label-distribution-protocol-mldp': service(
    'Use multipoint label switched paths to carry multicast traffic through participating MPLS provider networks. Label distribution builds the tree while edge participation determines where the traffic is delivered.',
    [
      ['Tree state','mLDP root, leaf, and multipoint label binding','Identify the root and intended leaf provider routers. Confirm that receiver interest results in the expected branch on the labeled tree.'],
      ['Multicast forwarding','Replication at the relevant provider node','Compare traffic counters on the shared branch and receiver-facing links. A unicast route to the root does not prove multicast forwarding.'],
    ],
    ['Multicast source','Provider root','Multipoint label switched tree','Receiver-side provider edge'],
  ),
  'multicloud-defense': { existingId: 'multicloud-defense' },
  'multiprotocol-label-switching-archive': service(
    'Use Cisco’s archived MPLS material to understand labeled forwarding in applicable legacy or service-provider designs. Check the actual platform and release before using a historical configuration example.',
    [
      ['Label distribution','Control-plane bindings','Look up the expected label for the destination or service and verify the adjacent router exchanged the intended binding.'],
      ['Packet forwarding','Push, swap, and pop along the path','Compare the forwarding table and counters at ingress and egress. Distinguish transport labels from the label used to identify an attached VPN service.'],
    ],
    ['Ingress IP packet','MPLS label edge','Label switching core','Egress IP or VPN service'],
  ),
  'network-services-manager': service(
    'Provision multi-tenant data-center network containers from a coordinated management service. Network Services Manager translates a requested tenant topology into configuration on the relevant devices.',
    [
      ['Service request','Tenant network container definition','Confirm the intended tenant, private segments, network services and isolation limits in the requested design.'],
      ['Device realization','Configured routers, switches, and firewalls','Compare service status with concrete device state. Validate application connectivity and blocked tenant crossing using test endpoints.'],
    ],
    ['Tenant request','Network Services Manager','Configured network and firewall','Isolated workload service'],
  ),
  'nexus-data-broker': { existingId: 'nexus-data-broker' },
  'prime-data-center-network-manager': { existingId: 'ndfc' },
  'multi-site-orchestrator': service(
    'Coordinate supported network policy across multiple data-center sites with Nexus Dashboard Orchestrator. Each site’s controller still implements and reports its own forwarding state.',
    [
      ['Multi-site policy','Schemas or templates and managed sites','Confirm the intended policy and site assignment. Inspect whether each site received the same required configuration revision.'],
      ['Site realization','Local controller or fabric integration','Verify deployed policy on both source and destination sites. Compare tenant path behavior with intersite connectivity rather than assuming a successful template push proves data delivery.'],
    ],
    ['Multi-site operator','Nexus Dashboard Orchestrator','Per-site controller','Workload path'],
  ),
  'nexus-firmware-development-kit-fdk': service(
    'Create custom application behavior for supported FPGA-based Nexus Programmable Platforms and SmartNICs. The development kit builds logic for the target hardware rather than operating as an inline box itself.',
    [
      ['Development input','FDK framework and compatible target','Select the exact supported FPGA target and follow its validated build workflow. Match the design to the available packet ingress and egress interfaces.'],
      ['Deployment verification','Programmed device and captured results','Deploy approved firmware in a controlled test system and compare test packets, counters, and latency with the expected behavior.'],
    ],
    ['Application logic','Nexus FDK build','Compatible FPGA platform','Line-rate validation'],
  ),
  'prime-network-registrar': {
    ...service(
      'Operate DHCP, authoritative DNS, and caching DNS. Trace which component assigned an address, which zone owns a record, and which resolver supplied the answer the client actually used.',
      [
        ['Address allocation','DHCP scope, relay, and client lease','Inspect which pool and policy produced a lease. Verify lease options and renewal from the client segment.'],
        ['Authoritative DNS','Forward and reverse zones','Use a CNAME to point an alias at its canonical owner, then check that owner’s A and AAAA records. Follow NS delegation to the correct child authority before editing MX or other records.'],
        ['Caching DNS','Recursive lookup and remaining TTL','Compare the client resolver’s answer with the current authority. A previously cached answer can stay in use until it expires.'],
        ['Mail DNS','MX selection and reverse PTR','Resolve the mail exchanger’s hostname to its address. Check the reverse zone for the origin IP when a receiver checks consistency between forward and reverse answers.'],
      ],
      ['Client segment','Caching DNS resolver','Authoritative zone','Resolved result and service connection'],
    ),
    reference:'https://www.cisco.com/c/en/us/td/docs/net_mgmt/prime/network_registrar/11-4/dns/guide/DNS_Guide/DNS_Guide_appendix_01111.html',
    lab:'ccna-dns-dual-stack',
  },
  'provisioning-monitoring-management': service(
    'Provision and measure quality-of-service policy in Cisco IOS networks. Combine intended per-interface policy with proof from observed traffic behavior.',
    [
      ['Policy deployment','Interface class maps, scheduling and policing','Verify the intended QoS policy attaches on the correct interface and direction. Compare its classifications with the traffic generated for validation.'],
      ['Measurement','Queue counters and active service probes','Use drops, measured jitter, delay, and traffic rate to verify the expected effect. Compare unloaded and loaded conditions as separate observations.'],
    ],
    ['QoS intent','IOS interface policy','Measured traffic flows','Operational decision'],
  ),
  'router-security': {
    purpose: 'Protect a Cisco router’s access, control plane, and forwarded network boundaries with supported controls. Verify authorized operations and traffic still work after tightening policy.',
    layout: 'virtualRouter',
    interfaces: [
      ['Management','Approved source and authenticated login','Check that administrative access is limited to the management path and that fallback console access remains available.'],
      ['Policy boundaries','Control-plane protection and supported interface filtering','Validate a permitted packet and a denied packet with the intended sources. Apply controls consistent with established routing and operations traffic.'],
    ],
    path: ['Authorized operator or flow','Router protection policy','Approved network function'],
  },
  'router-web-setup-tool': service(
    'Recognize the browser-based configuration tool for supported early Cisco 800-series and SOHO routers. The setup tool sets the router parameters that determine WAN service and LAN access.',
    [
      ['Local setup','Browser and supported router utility','Use the correct utility and model and confirm local reachability before editing WAN settings.'],
      ['WAN validation','ISP access link and configured parameters','Apply the provider-approved WAN values. Check link or session status and test a client’s path beyond the local router.'],
    ],
    ['Setup workstation','Router Web SetUp Tool','SOHO router','Provider connection'],
  ),
  'adaptive-security-device-manager': service(
    'Use Secure Firewall ASDM to administer supported ASA deployments. ASDM applies configuration and displays operational state while the firewall processes zone traffic and remote access.',
    [
      ['Administration','Authorized ASDM management connection','Verify that the managed ASA and installed ASDM release are compatible. Connect through the approved management interface and operator account.'],
      ['Policy verification','ASA configuration and connection state','Compare the applied change with a matching ASA rule and logged connection. Administration path health alone does not verify application forwarding.'],
    ],
    ['Firewall administrator','ASDM','Supported ASA device','Observed connection'],
  ),
  'firepower-management-center': { existingId: 'fmc' },
  'secure-firewall-migration-tool': service(
    'Translate a supported source firewall configuration into a candidate for Cisco Secure Firewall. Engineers review translation and test required policy before deploying to a target.',
    [
      ['Input and conversion','Supported configuration export','Use the appropriate source and target version and inspect all unsupported objects or rules from conversion. Check route, NAT, and VPN objects independently.'],
      ['Review and destination','Candidate policy and management center','Resolve translation gaps and map interfaces before deployment. Compare permitted and denied flows and retain the previous path for rollback.'],
    ],
    ['Existing firewall config','Migration Tool conversion','Candidate Secure Firewall policy','Controlled flow validation'],
  ),
  'threat-grid': service(
    'Analyze submitted files in the Secure Malware Analytics appliance deployment. Analysts inspect observed behavior and share a verdict or investigation evidence with supported tools.',
    [
      ['Submission','Authorized file analysis workflow','Submit the selected sample through the supported interface and check that the analysis job finishes. Use approved isolation and scope for handling the sample.'],
      ['Behavior report','Sandbox observations and indicator export','Compare the reported behavior with the alert that triggered analysis. A verdict feeds investigation and later enforcement in the product applying policy.'],
    ],
    ['Authorized sample','Secure Malware Analytics appliance','Behavior report','Security investigator'],
  ),
  stealthwatch: { existingId: 'secure-network-analytics' },
  'secure-sign-on': service(
    'Use Cisco Secure Sign-On where a supported Cisco security service offers it. It establishes the operator identity and access context for a console or service.',
    [
      ['Identity entry','Cisco sign-in and supported identity provider','Confirm the browser is on the expected login surface and the account belongs to the intended organization. Check the configured verification step if login fails.'],
      ['Application access','Product-specific access role','Compare successful sign-in with authorization to the destination console. An authenticated identity can still lack access to a specific security tenant or role.'],
    ],
    ['Security operator','Secure Sign-On','Service tenant and role','Authorized console'],
  ),
  'web-security-appliance': service(
    'Inspect outbound web traffic using an on-premises Cisco Secure Web Appliance deployment. User requests must follow the configured proxy path before web policy can take effect.',
    [
      ['Client request','Explicit proxy or supported transparent redirection','Confirm the test client actually uses the appliance. Check lookup and reachability to the proxy address separately from Internet resolution.'],
      ['Web decision','URL or content policy and outbound connectivity','Compare allowed and denied test URLs in the appliance log. Distinguish an upstream connection failure from an explicit proxy policy block.'],
      ['Management connection','M1 or the configured management path','Verify appliance access as a separate observation. Inspect the assigned data interface and the selected proxy listener before testing policy.'],
    ],
    ['Employee browser','Secure Web Appliance','Web policy and inspection','Allowed external site'],
  ),
  tetration: { existingId: 'secure-workload' },
  'security-cloud': service(
    'Organize Cisco security capabilities across network, identity, endpoint, and cloud environments. Security Cloud represents a suite architecture whose individual products collect, enforce, or respond.',
    [
      ['Deployment context','Security products and integrations','Inventory the endpoint, cloud, identity, and network integration points relevant to an investigation. Determine which product receives each observation.'],
      ['Operations and enforcement','Cloud management and deployed controls','Follow a policy or incident to the actual enforcement point. Verify the result there and check that it is visible in the configured management service.'],
    ],
    ['Environment and signals','Cisco security services','Deployed control','Verified security outcome'],
  ),
  'defense-orchestrator': service(
    'Manage policies and operational work across supported Cisco enforcement products using Security Cloud Control. Devices still apply their deployed configuration to the network traffic they see.',
    [
      ['Management inventory','Onboarded firewalls and cloud integrations','Verify the selected device is reachable from management and reports synchronized state before editing shared policy.'],
      ['Deployment follow-through','Published policy and managed runtime','Compare staged changes with the delivered revision on the device, then probe an allowed and a denied flow through the actual enforcement path.'],
    ],
    ['Administrator','Security Cloud Control','Managed enforcement device','Observed decision'],
  ),
  'security-connector': service(
    'Extend supported Cisco security visibility and web protection to supervised iOS endpoints. Device management enrolls the iPhone or iPad while the connector supplies supported Umbrella or endpoint capabilities.',
    [
      ['Enrollment','Supervised iOS and mobile device management','Confirm the device is supervised and the required profiles and app are installed. Check enrollment independently of Wi-Fi or mobile connectivity.'],
      ['Security service connection','Umbrella or endpoint visibility integration','Verify a known test request and the associated security event. Ensure the organization and device identity match where policy or telemetry is expected.'],
    ],
    ['Supervised iOS device','Security Connector','Supported cloud security service','Administrator evidence'],
  ),
  'stack-automation-quali': service(
    'Standardize and deploy complete cloud environments using Stack Automation by Quali. An orchestration control plane coordinates infrastructure, application artifacts and dependencies.',
    [
      ['Blueprint definition','Version control, infrastructure as code, and manifests','Review inputs and target environments for a deployable stack. Compare the approved template version and requirements before starting a deployment.'],
      ['Environment execution','Cloud resources and deployment workflow','Follow created resources, credentials, dependencies and application health. A finished workflow still needs an application probe and a cleanup or lifecycle check.'],
    ],
    ['Stack blueprint','Quali orchestration','Provisioned infrastructure','Validated application'],
  ),
  'thousandeyes-internet-insights': service(
    'Use ThousandEyes Internet Insights to recognize outages affecting public network and application infrastructure beyond one organization’s own monitoring vantage points.',
    [
      ['Outage context','Correlated Internet measurement','Compare the outage provider, location and period with your own user reports. An overlapping event provides context but does not erase the need for a local path test.'],
      ['Own-service verification','Enterprise or external test vantage point','Validate whether the measured service traverses the affected location or provider. Compare affected and unaffected paths to bound the incident.'],
    ],
    ['Distributed test vantage points','Outage correlation','Operator incident view','Affected service confirmation'],
  ),
  'thousandeyes-network-application-synthetics': service(
    'Measure network and application behavior by running repeatable tests from selected ThousandEyes agents. A controlled synthetic request can expose where DNS, connection setup, or application timing changed.',
    [
      ['Test source and target','Cloud Agent, Enterprise Agent, or supported vantage point','Choose a vantage point that represents users and the relevant path. Verify test destination, intervals, and dependencies.'],
      ['Network and application results','Path visualization and layer timing','Compare loss, routing and response timing across sources. Check whether the slowdown appears at transport or application layers on a known test path.'],
    ],
    ['Synthetic agent','Network and application test','Measured destination','ThousandEyes result'],
  ),
  'unified-contact-center-enterprise': service(
    'Route enterprise-scale contact-center interactions using customer context, routing scripts, and agent state. Unified CCE integrates telephony, voice treatment, agent desktops, and reporting.',
    [
      ['Routing control','Unified CCE routing configuration','Follow an incoming interaction to its script, skill, and target. Check agent availability and record the actual queue treatment.'],
      ['Delivery and reporting','Call-control, agent platform, and media','Check the selected agent’s extension and media separately from the routing result. Align agent reports with telephony timestamps during an incident.'],
    ],
    ['Inbound interaction','Unified CCE routing','Call control and queue','Agent desktop and media'],
  ),
  'unified-contact-center-express': service(
    'Run contact-center queues and customer self-service applications in a Cisco Unified Contact Center Express deployment integrated with Unified CM.',
    [
      ['Interaction entry','Unified CM route point and application trigger','Check the called number maps to the correct trigger and that the application script starts.'],
      ['Queue and agent','Contact Service Queue and agent resources','Inspect resource state and skill or queue assignment. Validate both test-call routing and audio after the call is delivered.'],
    ],
    ['Caller','Unified CM route point','Unified CCX script and queue','Agent'],
  ),
  'unified-customer-voice-portal': service(
    'Handle voice call treatment, interactive self-service, and queue announcements through a Cisco Unified Customer Voice Portal deployment.',
    [
      ['Voice ingress','SIP call path and call server','Follow the call from the border or gateway to the intended voice application. A SIP connection can succeed even if caller prompts never load.'],
      ['Self-service and routing','Voice browser, application, and contact-center decisions','Check prompt playback or input handling as well as the later route to an agent. Validate the caller’s media independently of successful script execution.'],
    ],
    ['SIP caller','Unified CVP','Voice self-service or queue treatment','Contact-center agent'],
  ),
  'unified-intelligence-center': service(
    'Report on contact-center activity using Cisco Unified Intelligence Center. Reports read historical or real-time operational data without performing call routing.',
    [
      ['Data source','Supported contact-center reporting source','Check the connection and its freshness relative to the event under investigation. Use the correct time zone and report interval.'],
      ['Report output','Metric definition and filters','Compare queue, team and agent filters with the relevant incident or shift. Validate the metric interpretation before using it for staffing decisions.'],
    ],
    ['Contact-center event data','Unified Intelligence Center','Filtered report','Operations analyst'],
  ),
  'unified-intelligent-contact-management-enterprise': service(
    'Use Cisco Unified ICM Enterprise to coordinate routing decisions across contact-center infrastructure. The routing engine evaluates the interaction and tells the selected call-control system where to send it.',
    [
      ['Routing request','Carrier, gateway or contact-center integration','Verify the network routing request reaches the routing controller and identifies the expected dialed service.'],
      ['Routing decision','Scripts and peripheral status','Check script decisions against agent or queue state from connected peripherals. Confirm the destination actually received the contact after selection.'],
    ],
    ['Incoming routing request','Unified ICM routing engine','Destination peripheral','Delivered interaction'],
  ),
  'user-protection-suite': service(
    'Coordinate Cisco controls that protect workforce access, identity, and devices across local and remote work. The suite bundles capabilities that apply at different points in a user session.',
    [
      ['Identity and device','Supported identity and endpoint products','Compare user authentication, authorized access, and device posture observations. Find which decision actually rejected a test user.'],
      ['Traffic and application','Supported security enforcement for user access','Trace a permitted work session and a policy-denied test through the actual enforcement product. Verify user experience along with the security outcome.'],
    ],
    ['User and managed device','Identity and access controls','User security enforcement','Approved application'],
  ),
  'voice-services-provisioning-tool': service(
    'Provision Cisco PGW 2200 gateways used in legacy packet telephony. The graphical tool configures how the gateway communicates with signaling networks and media gateways.',
    [
      ['Gateway configuration','Provisioned PGW 2200 target','Select the correct gateway and prepare the change against its signaling and media-gateway inventory.'],
      ['Service verification','SS7 and packet voice dependencies','After provisioning, confirm expected signaling state and complete a controlled call. Verify that two-way media works independently of successful call setup.'],
    ],
    ['Voice engineer','Provisioning tool','PGW 2200 and signaling network','Test call'],
  ),
  'vulnerability-management': service(
    'Prioritize remediation across assets using Cisco Vulnerability Management. It aggregates vulnerability and asset information to support decisions about which items to fix and verify.',
    [
      ['Finding ingestion','Supported scanner and asset integrations','Verify source coverage, scan recency, and asset deduplication. Correlate the affected finding with the real host or device record.'],
      ['Remediation cycle','Risk prioritization, ownership, and verification scan','Assign the highest relevant risk to the accountable owner. Confirm remediation with a new observation rather than relying on ticket closure alone.'],
    ],
    ['Scanner and asset inventory','Vulnerability Management','Assigned remediation','Observed verification'],
  ),
};
