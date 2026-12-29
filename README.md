# Rackroom

Rackroom is an interactive Three.js network lab. The first ticket asks you to move a workstation to VLAN 20 and verify that it can reach a test server.

## Play

Open [outputs/index.html](outputs/index.html) to start. The [VLAN 20 lab](outputs/rackroom.html) runs offline in a WebGL-capable browser.

The homepage links to the [CCNA practice track](outputs/labs.html#learning-paths/ccna), with exercises grouped by infrastructure, switching, routing, services and security, and network operations. Switch tracks to explore other [learning paths](outputs/labs.html#learning-paths). Each pairs a device exhibit with a practice ticket and has a bookmarkable link.

The [Cisco device guide](outputs/device-guide.html) groups products by network domain, product family, and product. Select an interface or open a network map to follow traffic across a campus, wireless network, branch WAN, data center, industrial cell, provider network, small office, storage fabric, or voice network. The maps link to product illustrations and practice tickets. The 3D figures illustrate major connections and form factors. Use the linked Cisco references and A–Z index for exact port layouts, SKUs, and lifecycle details.

The series directory has 364 A–Z links and 635 product listings across the 17 categories on [Cisco’s support landing page](https://www.cisco.com/c/en/us/support/all-products.html). Choose **All Cisco Support catalogs** to search across categories, or open one category and filter by its published lifecycle markers. Multiple directory listings can open the same guide when Cisco lists a product in more than one category. Lifecycle markers reflect each source snapshot. Check the notice for your specific product identifier.

Use the hardware model selector in the Catalyst 1000, 9200, 9200CX, 9300, 9400, 9500, and 9600 guides to compare 118 hardware models. Fixed switches show port counts and media. Modular chassis show line-card and supervisor slots, power supply bays, and the fan tray. The Catalyst 1000 guide covers 29 base hardware PIDs listed in Cisco’s end-of-sale notice. The 9300 guide covers the 40 models in the four switch-model tables of its hardware installation guide.

The modular campus guides show [Catalyst 9400 supervisors and line cards](outputs/device-guide.html#c9400-modules) and [Catalyst 9600 supervisors and line cards](outputs/device-guide.html#c9600-modules). Compare supervisor uplink groups, copper speed and power options, optical connector banks, and the port groups that share 400 GbE capacity.

The Catalyst 8200 and 8300 guides cover six base branch router models. The Catalyst 9800 guide covers eight physical controllers. Inspect the front and rear connections to distinguish native data ports, local console, expansion bays, power, and controller redundancy and management ports.

The Cisco enterprise Secure Router guide covers 27 Cisco 8100 through 8600 IOS XE models and two Meraki OS variants. Inspect DSL and embedded 5G branches, modular expansion bays, the UCS XE9305 router node, and hub optical port groups. The Catalyst Cellular Gateway guide covers the CG418-E LTE and CG522-E 5G models. The secure branch WAN map links the cellular backup, SD-WAN onboarding, and inspected Internet paths to their practice tickets. Guides with similar series names link to nearby Catalyst, Secure Router, and provider IOS XR families.

The [Catalyst SD-WAN guide](outputs/device-guide.html#sdwan) has six interactive logical exhibits. Inspect [Validator admission](outputs/device-guide.html#sdwan-validator), [Manager deployment](outputs/device-guide.html#sdwan-manager), [Controller OMP exchange](outputs/device-guide.html#sdwan-controller), [WAN edge transports and service VPNs](outputs/device-guide.html#support-router-iosxe-sdwan), and [Analytics collection](outputs/device-guide.html#sdwan-analytics). The **Catalyst SD-WAN roles** network map connects these views to physical branch and hub routers.

The [classic vEdge guide](outputs/device-guide.html#support-router-vedge) adds 12 hardware schematics for seven compact and rack models and their [2000 PIM and 5000 NIM options](outputs/device-guide.html#vedge-interface-modules). Compare wired and cellular branch connections, fixed SFP cages, independent management, and slot-specific expansion. The [vEdge Cloud guide](outputs/device-guide.html#vedge-cloud) follows the same routing role through virtual network attachments.

The installed WAN guides cover nine [ISR 4000 chassis](outputs/device-guide.html#isr4000), twelve [ASR 1000 chassis](outputs/device-guide.html#asr1000), and five [ASR processor and interface modules](outputs/device-guide.html#asr1000-modules). On the ISR, inspect native combo ports, local recovery, and NIM and SM-X positions. On the ASR, compare fixed ports with line-card shelves and distinguish control-plane, forwarding, and adapter roles. The installed WAN edge network map connects those views to maintenance tickets and a physical branch replacement rehearsal.

The integrated branch guide pairs [ISR 1100](outputs/device-guide.html#isr1100) Ethernet, DSL, and wireless WAN variants with the installed [1900](outputs/device-guide.html#isr1900), [2900](outputs/device-guide.html#isr2900), and [3900](outputs/device-guide.html#isr3900) ISR G2 families. Compare built-in switch ports, native routed ports, and [replaceable interface and service modules](outputs/device-guide.html#isrg2-modules) to identify the attachment behind each branch circuit.

The [installed integrated branch routing track](outputs/labs.html#learning-paths/integrated-branch-routing) pairs three tickets with those device and network views. Reclaim a routed flex port for checkout, diagnose a large HTTPS transfer failure on a working DSL and PPPoE circuit, and recover PoE and calls on an ISR G2 EtherSwitch port.

The MDS 9100, 9200 and 9300 guides cover ten fabric switches from Cisco's recommended-release table. The Firepower 1000 and Secure Firewall 1200, 3100 and 4200 guides cover 19 appliances. Compare native Fibre Channel and Ethernet storage links, and distinguish firewall data ports from dedicated management.

The firewall operations guides add 30 exhibits for the Secure Firewall 200 and 6100, Firepower 9300 chassis and modules, and six Firewall Management Center appliances. Compare dedicated management with production ports, trace how FXOS assigns chassis interfaces to a security module, and inspect the optical or copper primary management port on different FMC generations.

The [installed ASA guide](outputs/device-guide.html#support-security-asa-5500-series-next-generation-firewalls) adds 14 ASA 5500-X chassis configurations, from compact and rugged 5506 models to 5585-X security processor bundles. Inspect inside and outside port banks, dedicated administration connections, expansion, and power. The [Threat Defense VPN](outputs/device-guide.html#secure-firewall-vpn), [high availability](outputs/device-guide.html#secure-firewall-ha), and [migration](outputs/device-guide.html#series-security-secure-firewall-migration-tool) guides trace the associated software and network roles.

The identity guides cover nine Cisco Secure Network Server appliances across the SNS 3600, 3700, and 3800 families. Compare ISE application ports with dedicated CIMC management, inspect the storage configurations, and follow the identity map from authenticator to policy decision and switch enforcement. The map also traces TrustSec tag propagation and TACACS+ operator accounting.

The Secure Web Appliance guide covers 12 x95, x96, and x98 appliances. Compare dedicated M1 administration, P1 and P2 proxy data, and passive monitoring interfaces. The cloud and web security map also traces Secure Client DNS forwarding, Duo trust at sign-in, and the two sides of a Secure Access Resource Connector. [Cisco x95 lifecycle notice](https://www.cisco.com/c/en/us/products/collateral/security/web-security-appliance/secure-web-x95-hardware-app-eol.html) · [Cisco x96 lifecycle notice](https://www.cisco.com/c/en/us/products/collateral/security/web-security-appliance/secure-web-x96-hardware-app-eol.html)

The [Secure Email guide](outputs/device-guide.html#secure-email) covers four x95 gateway and four x95 management appliances from installed networks. Inspect the data interfaces, management and remote power connections, drive trays, and power supplies. The security operations map follows the SMTP and quarantine path, Secure Endpoint policy and event reporting, and Cisco XDR containment through the integrated endpoint connector. [Cisco x95 hardware lifecycle](https://www.cisco.com/c/en/us/products/collateral/security/email-security-appliance/email-security-x95-hardware-appliance-eol.html)

The Catalyst Center guide covers nine DN2, DN3, and DN4 physical appliances. Compare device-facing Enterprise ports, Intracluster links, optional application management, dedicated CIMC, and model-specific storage. The automation map connects those roles to Plug and Play and traces how CML, IOS XE NETCONF, and NSO handle configuration changes at different stages.

The UCS compute guides cover X210c, X215c, and X410c blades, the X440p PCIe node, and C245, C845A, C880A, and C885A rack servers. Compare local storage, chassis connectors, and PCIe expansion. On accelerated servers, inspect the separate cluster, workload, and hardware management connections. The compute operations map connects these exhibits to profile deployment, Nutanix uplink verification, and GPU rail repair.

The campus smart switch guides show C9350 access switches, C9550 fixed aggregation and fabric border switches, and the C9610R modular core. Follow copper or fiber access through modular uplinks and fixed optical port groups, then inspect where redundant line cards and supervisors sit in the core. The controller-managed fabrics map links SD-Access endpoint registration, a campus border handoff, and Nexus Dashboard VXLAN attachment to their labs.

The [Catalyst 9300 uplink guide](outputs/device-guide.html#c9300-uplink-modules) shows eleven C9300 and C9300X exhibits, including copper and optical modules and blank covers. Compare host compatibility and connector counts. Select the CCNA network map to trace a routed EtherChannel through the applicable optical module or follow the IPv6, access protection, backup, and automation tickets.

The [AireOS controller guide](outputs/device-guide.html#aireos-wlc) compares the 2504, 3504, 5508, 5520, and 8540. Inspect the model-specific data, console, service, and redundancy connections, then use the wireless deployment map to follow a pilot WLAN or migrate an AP to Catalyst 9800. The [Prime Network Registrar guide](outputs/device-guide.html#series-cloud-systems-management-prime-network-registrar) connects authoritative and caching DNS to the new web and mail troubleshooting tickets.

The [ISA 3000 guide](outputs/device-guide.html#isa3000) compares all-copper and hybrid models and their ASA and FTD ordering options. Separate exhibits show the [IC3000 sensor appliance](outputs/device-guide.html#ic3000-2c2f-k9) and IW9165E, IW9165D, and IW9167E radio configurations. The industrial operations map links passive monitoring, a cabinet power-loss rehearsal, and a mobile radio handoff to their practice tickets.

The Catalyst 2960-S, 2960-X, and 2960-XR guides add six schematic models for comparing fixed uplinks, PoE access, FlexStack, and power options. The campus resilience and refresh map connects them to the [access switch replacement ticket](outputs/labs.html#lab/campus-switch-replacement) and traces the spanning-tree, OSPF, and VRRP exercises.

The access stack guides add 85 schematic exhibits for [Catalyst 3750, 3750G, and 3750-E](outputs/device-guide.html#c3750), [3750-X](outputs/device-guide.html#c3750x), [3650](outputs/device-guide.html#c3650), and [3850](outputs/device-guide.html#c3850). Compare fixed X2 and SFP uplinks with removable [3750-X](outputs/device-guide.html#c3750x-modules) and [3850](outputs/device-guide.html#c3850-modules) modules. Inspect the rear to distinguish StackWise data links, StackPower power-sharing links, and the 3650's optional stack adapters. [Cisco 3750-X hardware guide](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3750x_3560x/hardware/installation/guide/3750x_3560x_HIG/HIGOVERV.html) · [Cisco 3650 hardware guide](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3650/hardware/installation/guide/Cat3650hig_book/HIGOVERV.html) · [Cisco 3850 hardware guide](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3850/hardware/installation/guide/b_c3850_hig/m_prod_over.html)

The installed Catalyst guides add 68 schematic exhibits across [4500 and 4500-E chassis](outputs/device-guide.html#c4500), [4500-X fixed aggregation](outputs/device-guide.html#c4500x), [6500 chassis](outputs/device-guide.html#c6500), and [6800 fixed, modular, and Instant Access hardware](outputs/device-guide.html#c6800). Inspect supervisor slots and service connections, compare PoE on [4500 line cards](outputs/device-guide.html#c4500-modules), and distinguish [6500 and 6800 data ports from supervisor connections](outputs/device-guide.html#c6500-modules). [Cisco Catalyst 4500 module guide](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst4500/hardware/configuration/notes/OL_25315.html) · [Cisco Catalyst 6500 chassis guide](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst6500/hardware/Chassis_Installation/Cat6500/6500_ins/01over.html)

The compact campus guides add 26 schematic exhibits across the [2960-C](outputs/device-guide.html#support-switches-catalyst-2960-c-series-switches), [2960-CX](outputs/device-guide.html#support-switches-catalyst-2960-cx-series-switches), [3560-C](outputs/device-guide.html#support-switches-catalyst-3560-c-series-switches), [3560-CX](outputs/device-guide.html#support-switches-catalyst-3560-cx-series-switches), [Catalyst Digital Building](outputs/device-guide.html#support-switches-catalyst-digital-building-series-switches), and [Catalyst Micro](outputs/device-guide.html#support-switches-catalyst-micro-switches). Compare copper and fiber uplinks, switched PoE outputs, independent power inputs, and model-specific room and cabinet mounting layouts.

The Catalyst wireless guide covers 32 access-point models, including 13 CW917x base variants in Cisco's wireless ordering guide and 19 Catalyst Wi-Fi 6 and 6E models. Rotate the enclosure to inspect the cover, mounting side, uplinks, and antenna connectors. Model geometry illustrates the documented connections and form factors.

The installed Aironet guide groups [indoor APs](outputs/device-guide.html#aironet-indoor), [outdoor and mesh APs](outputs/device-guide.html#aironet-outdoor), and the [1800s Active Sensor](outputs/device-guide.html#air-ap1800s). Compare wall-plate room ports, flexible radios, outdoor copper and fiber connections, and the sensor’s fitted PoE backhaul module.

The Meraki guide adds eight [indoor](outputs/device-guide.html#meraki-mr) and three [outdoor](outputs/device-guide.html#meraki-mr-outdoor) APs, from the MR36H room AP with wired client ports to the MR57 with two multigigabit links and the MR76 with external antennas. The Cisco Business Wireless guide shows the [CBW150AX wired AP](outputs/device-guide.html#cbw150ax-b-na) and four regional [CBW151AXM mesh extender housings](outputs/device-guide.html#business-mesh). Choose **Wireless site operations** in the network maps to trace the client VLAN, mesh backhaul, channel plan, or Primary AP election into its practice ticket.

The cloud campus guides add 51 schematic switches across [MS150](outputs/device-guide.html#ms150), [MS350](outputs/device-guide.html#ms350), [MS390](outputs/device-guide.html#meraki-ms390), Catalyst [9300-M](outputs/device-guide.html#meraki-catalyst-9300), [9300L-M](outputs/device-guide.html#meraki-catalyst-9300l), and [9300X-M](outputs/device-guide.html#meraki-catalyst-9300x). Inspect dedicated stack links, front fixed or modular uplinks, and model-specific PoE and power supplies. The network map shows where to verify configuration ownership for a Catalyst switch connected to Dashboard. [Cisco Cloud Management with IOS XE overview](https://documentation.meraki.com/Switching/Cloud_Management_with_IOS_XE/Product_Information/Overviews_and_Datasheets/Cloud_Management_with_IOS_XE_Overview)

The Nexus 9300 guide covers 15 documented FX3, FX3H, FX3S, GX, and GX2 variants. The UCS C220 and C240 guides cover nine M7 and M8 base rack-server configurations. Open **Compare hardware models** within a series to inspect two chassis and their documented connections side by side.

The installed [UCS C220](outputs/device-guide.html#ucs-c220) and [UCS C240](outputs/device-guide.html#ucs-c240) exhibits cover M4 through M6 chassis layouts. Compare local drive bays, server management, and host expansion connections. The [UCS VIC guide](outputs/device-guide.html#ucs-vic) shows adapter mounting, external Ethernet sockets, and internal fabric links across three generations.

The installed Nexus guides add 50 schematic exhibits. Compare 16 [Nexus fabric extenders](outputs/device-guide.html#nexus2000), 16 [Nexus 5000, 5500](outputs/device-guide.html#nexus5000), [5600](outputs/device-guide.html#nexus5600), and [6000](outputs/device-guide.html#nexus6000) switches, plus eight [Nexus 7000 and 7700 chassis](outputs/device-guide.html#nexus7000) and ten [chassis modules](outputs/device-guide.html#nexus7000-modules). Identify server ports and the links that connect a fabric extender to its parent. On the F3 48-port card, select one of the eight-port groups to see which ports a virtual device context must own together. [Cisco fabric extender hardware guide](https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus2000/hw/installation/guide/nexus_2000_hig/overview_all.html) · [Cisco Nexus 7000 port-group tables](https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus7000/sw/vdc/config/cisco_nexus7000_vdc_config_guide_8x/managing-vdc.html)

The advanced data-center guides add 19 hardware exhibits across Nexus switching and SmartNICs. Compare N9300 Smart Switch internal DPU paths, 800G SG2 fabric cages, Nexus 3550 timing and capture connections, the 24-port and 48-port Nexus 3500 licenses, and host-side PCIe on K3P adapters. The advanced fabric map shows which devices classify ACI endpoints, inspect routed traffic, act on RoCEv2 congestion, and copy a feed for analysis.

The assurance guides cover four Nexus Dashboard appliance models and six Secure Network Analytics appliances. Inspect hardware management, Dashboard data and management links, NetFlow collection, private Data Store links, and Flow Sensor capture inputs. The network map also shows where a ThousandEyes agent can run and how its vantage point changes the evidence it sees.

The device guide groups Splunk products by collection and indexing, application and user experience monitoring, service health, and facility telemetry. The [Edge Hub exhibit](outputs/device-guide.html#splkeh201gl) shows the Ethernet, separate power, sensor and peripheral connections, and local display for the Actineon-built SPLKEH201GL. The service observability map traces syslog, sensor samples, application requests, and service indicators from their sources. [Edge Hub hardware manual](https://static.edgehubcentral.com/concrete/files/1017/2315/0414/SPLKEH201GL-Edge-Hub-User_Manual-rev3-1.pdf)

The modular data-center guides cover six Nexus 9400, 9500, and 9800 chassis and the three MDS 9700 directors. Select a rear fabric bay to reveal the modules behind one fan tray on supported models. The UCS fabric guides compare the X9508 chassis bays, 25G and 100G IFM builds, and X-Series Direct. Inspect the UCS 6536 to follow a server port to the correct Ethernet or Fibre Channel uplink.

The UCS blade guides add 28 schematic exhibits. Inspect six [5108 chassis layouts](outputs/device-guide.html#ucs-5108), six [I/O modules](outputs/device-guide.html#ucs-5108-iom), nine [B-Series blades](outputs/device-guide.html#ucs-b-series), and seven additional [Fabric Interconnects](outputs/device-guide.html#ucs-fi), including the UCS Mini 6324 and the 6454. The populated 5108 view exposes the two 2408 uplink banks, and the network maps trace chassis discovery, service-profile reassociation, and native Fibre Channel through the matching practice tickets. [Cisco UCS 5108 installation guide](https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/hw/chassis-install-guide/ucs5108_install/ucs5108_install_chapter_01.html)

The industrial guides cover 27 Catalyst IE3100, IE3200, IE3300, and IE3400 variants. The provider guides cover all four Catalyst 8500/8500L base routers and 13 NCS 540 models from the Small Density and 400 GbE Large Density tables. Compare DIN-rail and wall-mounted enclosures, copper and optical ports, and separate timing and management connections.

The installed industrial switch guides add 63 schematic exhibits. Compare [IE 2000 cabinet, utility and sealed switches](outputs/device-guide.html#ie2000), [IE 3000 base units](outputs/device-guide.html#ie3000) and their [expansion modules](outputs/device-guide.html#industrial-classic-modules), [IE 4000 cell switches](outputs/device-guide.html#ie4000), and [IE 4010](outputs/device-guide.html#ie4010) and [IE 5000](outputs/device-guide.html#ie5000) rack switches. Inspect media banks, power and alarm connectors, and timing connections where the model provides them.

The industrial router guides cover ten IR1000, IR1100, IR1800, IR8100, and IR8300 chassis, including older vehicle units found in installed networks. Inspect serial and Ethernet sockets, vehicle ignition and optional radio bays, and the top and underside of the IR8140 outdoor enclosure. The IR8340 guide identifies combo sockets that share a logical port. The industrial field edge map links these device roles to the serial, fleet, fiber backup, and vendor access tickets.

The embedded guides add fourteen board and ordering exhibits across the [ESS3300](outputs/device-guide.html#ess3300), [ESS9300](outputs/device-guide.html#ess9300), [ESS9300 XMC+](outputs/device-guide.html#ess9300xmc), and [ESR6300](outputs/device-guide.html#esr6300) families. Inspect underside carrier connectors, compare conduction plates with integrator-cooled variants, and follow the ESS3300 main-to-expansion connection in an exploded view. The embedded system networking map links exposed enclosure jacks to the board interfaces and the corresponding practice tickets.

The Cisco 8000 provider guides cover 12 fixed IOS XR 8100 and 8200 routers and four modular 8800 chassis. Inspect the fixed routers’ optical, management, and timing connections. On an 8800, select the rear fabric bays to see the two positions behind one fan tray. The service-provider map links the 400G optical path, IS-IS maintenance path, and MPLS Layer 3 VPN path to their practice tickets.

The NCS packet-routing guides add 55 exhibits across [NCS 5500 routers](outputs/device-guide.html#ncs5500), [NCS 5700 fixed routers](outputs/device-guide.html#ncs5700), and [chassis modules](outputs/device-guide.html#ncs5500-line-cards). Compare 28 fixed routers, three modular chassis, and 24 line cards, adapters, fabric cards, and route processors. On the NCS 5508, select the fabric bays to expose the two positions behind the center fan tray. The provider routing operations map connects the hardware to MPLS transport recovery, a 400 GbE port-group change, and line-card qualification. [Cisco NCS 5500 modular hardware guide](https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5500/hardware-install/b-ncs5500-hardware-installation-guide/b-ncs5500-hardware-install-guide_chapter_01.html)

The ASR 9000 guides add ten [fixed and modular chassis](outputs/device-guide.html#asr9000), fourteen [line cards and internal modules](outputs/device-guide.html#asr9000-modules), and seven [ASR 9000v satellite shelves](outputs/device-guide.html#asr9000v). Compare front line-card banks with chassis-specific fabric bays, control processors, and power shelves. On a satellite, trace the customer SFP ports through a 10 GbE inter-chassis link to the IOS XR host. [Cisco ASR 9000 chassis guide](https://www.cisco.com/c/en/us/td/docs/iosxr/asr9000/hardware-install/overview-reference/b-asr9k-overview-reference-guide/b-asr9k-overview-reference-guide_chapter_01.html) · [Cisco satellite shelf guide](https://www.cisco.com/c/en/us/td/docs/routers/asr9000/hardware/satellite/installation/guide/b-asr9000-satellite-hig/asr9kvsatovr.html)

The [NCS 560 guide](outputs/device-guide.html#ncs560) compares four 4 RU and 7 RU systems, two route processors, and two high-speed interface modules. The [Crosswork sensor guide](outputs/device-guide.html#crosswork-sensors) shows four physical measurement points with model-specific fiber, copper, and power connections. The provider automation map connects router forwarding, Crosswork path computation and telemetry, service monitoring, and provisioning workflows. [Cisco NCS 560 interface modules](https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-560-series-routers/datasheet-c78-740295.html) · [Cisco Assurance Modules](https://www.cisco.com/c/en/us/products/collateral/cloud-systems-management/provider-connectivity-assurance-sensors/provider-connect-assurance-sensor-module-ds.html)

The broadband guide covers the Cisco cBR-8 chassis and six rear interface cards, Remote PHY node modules and shelves, ASR 9902 and 9903 subscriber-edge routers, and both ASR 9903 port expansion cards. Compare integrated coax interfaces with digital Ethernet cards, inspect the plant side of a Remote PHY shelf, and use the broadband map to trace DOCSIS, IPoE, PPPoE IPv6, and disaggregated subscriber control.

The mobile guide covers two NCS 540 fronthaul routers, the legacy ASR 5000 and ASR 5500 chassis, and two ASR 5500 rear cards. Inspect CPRI and Ethernet port modes, StarOS management and packet processing, and the different paths used by Ultra Cloud Core registration, session control, and subscriber packets.

The small-office guides cover 52 Catalyst 1200, 1300, and 1300X switches from Cisco's current data sheets. Compare desktop and rack models, uplink media, PoE capabilities, and stacking ports. The optical guides cover seven NCS 1000 Series chassis variants from Cisco's hardware guides. Inspect fixed optical ports, empty line-card bays, common fiber ports, and the separate timing and management connections.

The Ethernet media guide adds 40 [SFP, SFP+, and SFP28 exhibits](outputs/device-guide.html#sfp) and 36 [QSFP](outputs/device-guide.html#qsfp) and [QSFP-DD exhibits](outputs/device-guide.html#qsfp-dd-ethernet). Compare RJ-45, single and duplex LC, MPO-12, and MPO-16, then use the network maps to trace both BiDi wavelengths, a duplex building uplink, 25 GbE error correction, and a parallel DR4 fanout. [Cisco optics-to-device compatibility matrix](https://tmgmatrix.cisco.com/)

The [NCS 2000 guide](outputs/device-guide.html#ncs2000) adds four shelf variants and three module exhibits, including the SMR20 FS wavelength-selective card, its compatible breakout, and the TNCS-2O controller. The [coherent optics guide](outputs/device-guide.html#acacia) compares the 400ZR and OpenZR+ modules, while the [pluggable line system exhibit](outputs/device-guide.html#ons-qdd-ols) shows its separate COM and LINE connections. Four optical maps link the exhibits to real commissioning and troubleshooting workflows. [Cisco NCS 2000 data sheet](https://www.cisco.com/c/en/us/products/collateral/optical-networking/network-convergence-system-2000-series/data_sheet_c78-729221.html) · [Cisco pluggable OLS data sheet](https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/qsfp-dd-plug-open-line-system-ds.html)

The collaboration guides cover five Cisco Desk Phone 9800 base models and four NR variants, plus eight Cisco room endpoints and controllers. Inspect the underside LAN and PC connections on a desk phone, then trace separate LAN, control, and AV connections on room hardware. In the Webex meeting-room map, switch between HTTPS setup and the UDP media path.

The installed endpoint guides compare [Cisco 7800 phones](outputs/device-guide.html#phone7800), [8800 phones](outputs/device-guide.html#phone8800), the [8875 video phone](outputs/device-guide.html#phone8875), and [ATA 190 Series adapters](outputs/device-guide.html#ata190). The [room camera](outputs/device-guide.html#room-cameras), [Room Kit](outputs/device-guide.html#room-kit), [Board Pro](outputs/device-guide.html#board-pro), and [Desk Series](outputs/device-guide.html#desk-series) exhibits show local video, control, USB, network, and power connections by model.

The [voice gateway and survivability guides](outputs/device-guide.html#vg410) cover ten VG400, VG410, and VG420 base models, CUBE at a carrier boundary, and Unified SRST on a branch router. Compare individual RJ-11 station and line jacks, multi-pair RJ-21 banks, and VG420 expansion slots. The [contact center guide](outputs/device-guide.html#webex-cc) groups Webex Contact Center with Unified CCE and Unified CCX. Use the voice edge map to trace a carrier call, an analog station pair, a WAN failure, or a customer queue before opening its ticket.

The Video & signage guide adds 11 hardware schematics across [Cisco Digital Media Players](outputs/device-guide.html#cisco-digital-media-players) and [Cisco Vision players](outputs/device-guide.html#cisco-vision-media-players). Compare power and Ethernet, HDMI input and output, display controls, and local storage on each model. The logical guides cover [Director](outputs/device-guide.html#cisco-vision-director), [Digital Media Manager](outputs/device-guide.html#cisco-digital-media-manager), and [IOS XE multicast delivery](outputs/device-guide.html#campus-video-multicast).

The Meraki guides cover 12 MS130 and MS130R switches, 12 MX appliance variants, and four MG41 and MG51 gateways. Compare PoE budgets, optical and copper WAN ports, SIM slots, antenna connectors, and rugged switch power inputs. In the Meraki branch map, switch between Auto VPN, local guest Internet, and Dashboard management to see which devices each path uses.

The physical monitoring guides cover 18 Meraki MV cameras and eight MT sensors. Compare camera mounts, lens arrangements, PoE, onboard recording, sensor probe connections, and Bluetooth Low Energy gateway placement. The network map links direct and proxy video, archive recovery, sensor alerts, and MQTT telemetry to their practice tickets.

The [task index](outputs/labs.html#practice-tasks) lists engineering and architecture use cases by the work you want to practice. Choose a task such as [rehearsing failover](outputs/labs.html#practice-tasks/rehearse-failover), then narrow the results by network area, difficulty, ticket type, or search. Each task has a shareable link. Each scenario includes a ticket, an interactive topology, configurable devices, diagnostic output, and acceptance criteria. The original VLAN 20 lab has a rack close-up and command interpreter.

Try the branch edge refresh to select a chassis that fits the rack, then move the pilot fiber and rehearse a power feed failure. In the wireless high-availability ticket, connect the controller redundancy lead, confirm the standby is hot, and verify the pilot client stays connected during a simulated restart.

For tickets with a cable change, select the device and open **Inspect patch ports** in the 3D topology. In Walk mode, move near the device first. Select the connected plug to unplug it and the destination socket to reconnect it. The same controls are available under **Change** in the device list.

In the branch route ticket, select either router and open **Console**. Use `show ip route` to inspect forwarding, configure or remove the assigned static route, and compare a transit-sourced ping with a LAN-sourced ping. The wireless tickets cover wall-plate installation, FlexConnect WAN isolation, and a staged 6 GHz pilot.

In the [VLAN 30 trunk ticket](outputs/labs.html#lab/trunk-allow-list), compare `show interfaces trunk` on both switches before configuring the ASW-2 uplink. The checks distinguish restoring connectivity from preserving the approved VLAN list.

The data-center tickets cover vPC peer-link failure, scoped EVPN Type 5 route export, and dedicated UCS management. Repatch the keepalive or management cable in the 3D panel, then collect evidence while the relevant data path is down.

The [Fibre Channel storage track](outputs/labs.html#learning-paths/storage) covers host multipathing, Fibre Channel credit-loss troubleshooting, and a director maintenance drain. The UCS X9508 ticket asks you to commission Fabric B and verify application and SAN boot volume access during a simulated loss of Fabric A.

The [installed Nexus operations track](outputs/labs.html#learning-paths/installed-nexus) covers restoring a fabric extender by moving its parent-side fiber, recovering Fibre Channel over Ethernet on a working server trunk, and moving a pilot fiber to an unused hardware port group before assigning it to a virtual device context. The device guide maps each workflow from the physical connection to the application or storage check.

The field tickets cover Industrial Ethernet MRP ring recovery, provider Ethernet handoff VLAN mapping, and separate verification of SyncE frequency and PTP phase.

The [installed industrial switching track](outputs/labs.html#learning-paths/installed-industrial-switching) starts with reconnecting a REP ring and recovering an independent path on a PRP RedBox. Then match a PTP boundary clock to the site domain and use Layer 2 NAT to publish distinct plant-side addresses for two PLCs with the same local IP. Each ticket asks for an observation before the change and a fresh service check afterward.

The [industrial edge track](outputs/labs.html#learning-paths/industrial-edge) covers forwarding serial cabinet reports over a routed WAN, preserving a vehicle’s locally buffered telemetry through shutdown, putting copper and fiber backup on independent routed interfaces, and granting a vendor scheduled access to one equipment status page.

The [embedded system networking track](outputs/labs.html#learning-paths/embedded-systems) covers tracing a carrier jack to an ESS3300 expansion port, commissioning an ESR6300 optical WAN through the IOS XE console and a 3D patch panel, and restoring isolated operator access after an ESS9300 carrier migration. Each ticket verifies an application and a separate service outside the intended change.

The [industrial operations and security track](outputs/labs.html#learning-paths/industrial-operations) covers Cyber Vision passive capture and collection, an ISA 3000 power-loss rehearsal with an independent boundary policy, and vehicle backhaul handoff with application-level telemetry checks.

The [provider core track](outputs/labs.html#learning-paths/provider-core) covers a 400G FR4 turn-up, an IS-IS drain using the IOS XR candidate configuration and confirmed commit, and a customer VPN return route with separate tenant isolation checks.

The [provider routing operations track](outputs/labs.html#learning-paths/provider-routing-ops) covers restoring LDP transport while IP reachability still works, commissioning a 400 GbE pilot on an independent NCS port, and qualifying a compatible NCS 5700 line card on second-generation NCS 5500 fabric hardware. Each ticket includes a separate service to verify the change’s scope.

The [Carrier Ethernet operations track](outputs/labs.html#learning-paths/carrier-ethernet) begins with moving a 10 GbE satellite uplink at the host rack. Then activate a tagged Ethernet service across two sites, reconcile a continuity alarm after an endpoint replacement, and verify a scoped egress QoS change under concurrent voice and backup load. The device guide’s Carrier Ethernet map follows each path into its ticket.

The [provider automation track](outputs/labs.html#learning-paths/provider-automation) covers steering a selected service around maintenance, monitoring an SLA impairment on a working circuit, restoring a Crosswork Data Gateway telemetry stream, and verifying the outcome of a timed-out provisioning request before retrying it.

The [broadband subscriber access track](outputs/labs.html#learning-paths/broadband) covers Remote PHY phase lock and modem registration, circuit authorization and DHCP for a new IPoE subscriber, IPv6 prefix delegation and return routing for a PPPoE home LAN, and control-path recovery on a Cloud Native BNG user plane with live traffic.

The [mobile access and packet core track](outputs/labs.html#learning-paths/mobile) covers commissioning an eCPRI fronthaul with a loaded traffic replay, restoring a private 5G data session, repairing user traffic after a cell handover, and admitting a dedicated VoLTE media bearer while preserving signaling and data service.

The small-office and optical tickets cover an unmanaged-to-managed switch replacement, Meraki cloud management recovery with local forwarding in service, and commissioning a wavelength while an adjacent channel stays live.

The [Ethernet optics and cabling track](outputs/labs.html#learning-paths/ethernet-optics) covers a complementary 1 GbE BiDi pair on one fiber, optical loss and polarity on a duplex building link, matching 25 GbE FEC in a Nexus console, and activating a 400G DR4 fanout with four 100 GbE child ports. The tickets combine physical-link evidence with fresh application probes.

The [optical transport operations track](outputs/labs.html#learning-paths/optical-operations) covers reading reflectometry traces from opposite ends of the same fiber, restoring one ROADM add/drop circuit while an express channel stays live, matching coherent line framing and checking forward error correction, and patching the COM and LINE sides of a pluggable Open Line System.

The voice and video track covers desk phone registration, separate admission for a phone and a workstation on one switch port, Room Navigator turn-up with a Webex media check, and diagnosis of one-way audio after call setup succeeds.

The [installed collaboration endpoints track](outputs/labs.html#learning-paths/installed-collaboration) covers applying a shared Webex Calling line to one 8851, tracing Quad Camera control and HDMI video independently, and recovering analog fax delivery through an ATA 191. Each ticket compares a fresh end-to-end result with an unaffected line or media path.

The [voice edge and contact center track](outputs/labs.html#learning-paths/voice-edge) covers scoped called-number normalization on Cisco CUBE, connecting an analog handset through a VG410, rehearsing branch call control through a WAN outage, and fixing a Webex Contact Center queue-to-agent handoff. Each ticket includes a comparison call outside the change.

The [Meraki branches track](outputs/labs.html#learning-paths/meraki) covers cloud management, a staged SmartPorts change with a camera rollback, a second WAN circuit with failback, scoped Auto VPN routes, and pilot sizing. The sizing ticket compares separate Cisco benchmark columns and requires a concurrent Internet and VPN replay with intrusion prevention enabled.

The [wireless site operations track](outputs/labs.html#learning-paths/wireless-site-operations) covers carrying a RADIUS-assigned client VLAN on a Meraki AP trunk, returning an outdoor mesh repeater to its intended wired gateway role, correcting a per-AP channel-width override, and rehearsing Cisco Business Wireless Primary AP failover with a fresh mesh client test.

The [installed Aironet operations track](outputs/labs.html#learning-paths/installed-aironet) covers recovering 2.4 GHz service through the AireOS console, patching an active sensor’s wired reporting connection and running a fresh WLAN test, and restoring a wired camera through an outdoor mesh bridge. The corresponding network maps trace the radio, reporting, and camera paths into each ticket.

The [cloud-managed campus switching track](outputs/labs.html#learning-paths/cloud-campus-switching) covers closing a physical MS150 stack ring, resolving named data and voice VLANs on one MS350 switch, and changing two Catalyst access ports through their actual configuration sources. Compare Dashboard device visibility with the controls available to an operator, and verify new client service after each change.

The [multicast video and campus delivery track](outputs/labs.html#learning-paths/multicast-delivery) covers IGMP membership aging, a PIM shared tree, source-specific subscriptions, multicast reverse-path forwarding, and local display output. Use the simulated switch console and packet observations to locate the failure, then test fresh playback and any path that should remain outside the change.

The [camera and sensor operations track](outputs/labs.html#learning-paths/physical-monitoring) covers verifying an after-hours rack leak alert, restoring direct LAN viewing while retaining authorized remote access, comparing edge and cloud recordings after a WAN outage, and delivering aggregate camera counts to an application through MQTT.

The [advanced data-center fabrics track](outputs/labs.html#learning-paths/advanced-fabric) covers endpoint classification and application contracts in ACI, a stateful firewall pilot on a Nexus Smart Switch, RoCEv2 congestion during a GPU checkpoint, and a physical patch to a Nexus 3550 hardware-timestamped monitor output. Each ticket includes a check for a service or flow outside the requested change.

The [network visibility and assurance track](outputs/labs.html#learning-paths/network-assurance) covers comparing branch and cloud ThousandEyes probes during a SaaS incident, recovering bidirectional application flow records in Secure Network Analytics, and reviewing an ACI policy in Nexus Dashboard before applying it and testing live application access.

The [service observability track](outputs/labs.html#learning-paths/service-observability) covers correcting which Splunk index receives a Cisco switch’s syslog, patching an Edge Hub and verifying a fresh sensor sample, localizing a slow application transaction with AppDynamics, and correcting which hosts contribute to an ITSI service health indicator.

The [firewall operations track](outputs/labs.html#learning-paths/firewall-operations) covers restoring a dedicated management link and deploying a pending policy, tuning one intrusion signature on a narrowly scoped access rule, and rejoining a Firepower 9300 cluster member after verifying its control-link MTU and production EtherChannels under load.

The [identity and network access track](outputs/labs.html#learning-paths/identity-access) starts with wired 802.1X, then covers profiling and targeted reauthentication for a headless endpoint, RADIUS backup and critical access, inline TrustSec group tags, and TACACS+ command authorization, accounting, and emergency access.

The [cloud and web security track](outputs/labs.html#learning-paths/cloud-web-security) covers public and private DNS routing with Umbrella, a Duo Trusted Endpoints pilot, a private application served by two Secure Access Resource Connectors, and a physical patch and browser cutover to a replacement Secure Web Appliance.

The [security operations track](outputs/labs.html#learning-paths/security-operations) covers tracing and releasing one verified policy-quarantined message, restoring a managed connector’s cloud access through an approved proxy rule, and using a Cisco XDR incident to contain one identified workstation. Each ticket asks you to verify the result and use a separate comparison to check the scope of the change.

The [network automation and change control track](outputs/labs.html#learning-paths/network-automation) covers checking a fresh CML import, patching and claiming a Catalyst switch through Plug and Play, using IOS XE NETCONF candidate and confirmed commits, and reconciling NSO service drift before deploying a reviewed native diff to two switches.

The [compute and fabric operations track](outputs/labs.html#learning-paths/compute-fabric) covers deploying and activating a scoped Intersight server profile, testing Nutanix storage and guest traffic on a standby UCS uplink, and repatching a UCS C885A M8 backend network interface to the correct 400G leaf before testing a two-server GPU collective.

The [installed UCS rack operations track](outputs/labs.html#learning-paths/installed-ucs-rack) covers one-time Cisco IMC virtual media boot, a front-drive RAID 1 rebuild with a serving application, and moving a standby VIC DAC before exercising host failover and failback. The network maps trace management, local storage, and workload Ethernet into their respective tickets.

The [UCS blade and fabric operations track](outputs/labs.html#learning-paths/classic-ucs) covers routing a 5108 I/O module lead to the assigned server port, moving an existing UCS Manager service profile between compatible blades while retaining its SAN boot identity, and commissioning a native FC uplink on a 6454. Verify port-channel membership, the active boot LUN, and independent storage and Ethernet service during the relevant changes.

The [controller-managed fabrics track](outputs/labs.html#learning-paths/controller-fabrics) covers placing an endpoint in the approved SD-Access virtual network, commissioning a campus border handoff with an explicit server return path, and staging and deploying one VXLAN network across two Nexus leaves.

The [CCNA practice track](outputs/labs.html#learning-paths/ccna) connects Cisco devices to foundational tickets across infrastructure, switching, routing, services, security, and network operations. Troubleshoot for real outcomes such as dual-stack HTTPS, DNS mail delivery, a scoped WPA2-Personal WLAN, storm-control recovery, and a switch port change guided by current evidence. Use Cisco’s linked exam outlines for the topics that apply to your exam date.

The [campus resilience track](outputs/labs.html#learning-paths/campus-resilience) covers Root Guard, one-way BPDU loss and Loop Guard, broadcast OSPF designated-router election, and gateway recovery with HSRP and VRRP. Verify the control-plane state and the application path during each change.

The [installed Catalyst operations track](outputs/labs.html#learning-paths/installed-catalyst) covers restoring full AP radio operation on a PoE+ line card, repatching one member of a 4500-X Virtual Switch Link while the other member stays up, and recovering a 6500 remote SPAN capture without changing application forwarding. The network map links each path to its hardware and practice ticket.

The [Catalyst modular campus operations track](outputs/labs.html#learning-paths/modular-campus) covers recovering a standby-supervisor uplink before an SSO rehearsal, enabling IEEE 802.3bt on one 9400 line card, repairing a 9600 direct Fast Hello circuit, and commissioning one 400 GbE port group without interrupting neighboring 100 GbE links.

The [installed access stack track](outputs/labs.html#learning-paths/installed-access-stacks) covers restoring one supply’s worth of StackPower reserve, preparing and cabling a 3850 replacement at the original member number, and reconciling a version-mismatched 3650 without rebooting the working members. Each ticket verifies a fresh result through the affected path and a separate service.

The [compact campus and building edge track](outputs/labs.html#learning-paths/compact-building-edge) covers commissioning an optical wall jack, recovering a PoE pass-through AP during a powered-uplink rehearsal, and migrating a lighting fixture to a UPOE port. The final design ticket compares four classroom switch candidates for PoE reserve, spare access ports, and a routed 10 GbE optical handoff before rehearsing the refresh.

The [secure branch WAN track](outputs/labs.html#learning-paths/secure-branch) covers repatching an Ethernet lead to a 5G gateway, verifying essential service during failover and recovery, and rolling a Catalyst SD-WAN pilot back to a legacy path. The Internet breakout ticket asks you to verify that staff and payment traffic use approved exits through two faults and restoration.

The [Catalyst SD-WAN overlay operations track](outputs/labs.html#learning-paths/sdwan-overlay) starts with an app prefix missing after OMP policy and a backup tunnel that fails despite established control sessions. Replace a failed vEdge LX optic while an independent transport stays live, share an approved service between two VPNs, and preview, deploy, and reverse a device-specific Configuration Group change. Use the simulated IOS XE and Viptela consoles and Manager controls to compare current state with fresh application and isolation checks.

The [installed WAN edge track](outputs/labs.html#learning-paths/installed-wan-edge) covers diagnosing an ISR4331 forwarding limit, staging and testing an uncommitted ISR4351 IOS XE release, and observing an ASR1006-X route processor switchover while its forwarding processor stays active. The ISR tickets use a simulated IOS XE console, and the ASR ticket replays the intervals before, during, and after BGP convergence.

### VLAN 20 rack controls

- Walk with **WASD** or the on-screen arrows. Drag to look around.
- Press **E** near Rack A01 or select **Inspect rack** to get a close-up.
- Unplug the amber lead from SW1 Gi0/2 and reconnect it to Gi0/6.
- Configure the port in **SW1 console**, then run a ping from **Workstation**.

The lab simulates a subset of switch commands and network behavior for this exercise. Type `?` in the console to see the commands available in your current mode.

## Build

With Node.js 22 or newer:

```sh
npm ci
npm run build
```

The build bundles the site and training logic in `src/` into standalone pages under `outputs/`. Keep these pages in the same directory so navigation works offline.

The homepage uses Elaya’s [landing-page-design skill](https://github.com/elayadesign/ai-design-skills/tree/main/skills/landing-page-design), installed at `.agents/skills/landing-page-design`. It embeds the Geist typeface and screenshots from the playable VLAN 20 lab.

To refresh the A–Z snapshot, save Cisco’s index HTML and run `python3 scripts/import-cisco-series.py saved-cisco-index.html`. The script writes the new JSON to standard output for review against `src/catalog/cisco-series.json`. Add interactive profiles for newly listed series before replacing the bundled snapshot.
