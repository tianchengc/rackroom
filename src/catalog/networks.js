const environments = [
  {
    name:'Campus',
    story:'Follow an employee’s web request from their desk to a protected service.',
    nodes:[
      ['Workstation','Source','Creates an IP packet and sends it toward its default gateway if the server is on another subnet.'],
      ['Access switch','Copper Ethernet','Learns the workstation MAC address and forwards frames in the user VLAN.','c9300'],
      ['Distribution','Fiber uplink','Acts as the default gateway in this design. It routes the packet out of the source VLAN.','c9500'],
      ['Security boundary','Routed link','Applies policy between the user and service zones. Whether the session is allowed depends on the policy and return path.','sf1200'],
      ['Application server','Service VLAN','Accepts the request on its application port and sends a response through its gateway.','ucs-c220'],
    ],
    supporting:['Network management','Catalyst Center uses a management path for inventory, visibility, and configuration. The user’s application request does not pass through it.','catalyst-center'],
    reference:'https://www.cisco.com/c/en/us/td/docs/solutions/CVD/Campus/cisco-campus-lan-wlan-design-guide.html',
    lab:'inter-vlan',
  },
  {
    name:'Campus commissioning and maintenance',
    track:['campus-commissioning','Campus commissioning and maintenance learning path'],
    flows:[
      {
        name:'Commission two diverse routed uplinks',
        story:'Follow the building gateway through two physical conduits to separate distribution peers. Test the measured load after removing each conduit.',
        nodes:[
          ['Science client network','Local VLAN and gateway','The building switch routes external traffic while keeping client broadcasts in the building.','iosxe-routed-campus-access'],
          ['Catalyst 9300X uplink module','Two 25 GbE links across separate conduits','Trace both fiber paths. A spare pair can reach the expected peer through the same conduit as the first link.','c9300x-nm-8y'],
          ['Catalyst 9500 distribution','Two independent routed peer switches','Confirm OSPF and routing in both directions. Verify the remaining link carries the full offered load in each rehearsal.','c9500-48y4c'],
          ['Campus services and the Library','Affected flow and independent reference','Test the new building and a neighboring building on its existing path.'],
        ],
        lab:'campus-routed-building',
        reference:'https://www.cisco.com/c/en/us/td/docs/solutions/Enterprise/Campus/routed-ex.html',
      },
      {
        name:'Stage and activate one switch image',
        story:'Follow the approved image from the repository to switch flash, then check when it becomes the active release.',
        nodes:[
          ['Catalyst Center inventory','Golden image and exact device selection','Verify the desired release and the individual device selected for the pilot.','catalyst-center-swim'],
          ['East Catalyst 9300','Readiness and image distribution','Check management reachability and flash space. Copy the image and read the version that is still running.','c9300-48p'],
          ['Scheduled activation','Reload, controller postchecks, and version read','Once the window opens, verify that the switch boots the target image and that the controller reports it.','catalyst-center-swim'],
          ['East and West workstations','Affected service and excluded closet','Start a new request through each closet. West keeps its installed release.'],
        ],
        lab:'catalyst-center-swim-pilot',
        reference:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/3-1-x/user_guide/b_cisco_catalyst_center_user_guide_3_1_x/b_cisco_catalyst_center_ug_3_1_x_chapter_0100.html',
      },
      {
        name:'Restore address capacity for new clients',
        story:'Trace the failed new address request and the healthy renewal, then load a safe scope expansion and repeat the client tests.',
        nodes:[
          ['New workstation','DHCP Discover','A client without a lease must complete the full exchange before it can use the normal gateway and DNS settings.'],
          ['Campus gateway','DHCP relay and client subnet','Confirm that the request reaches the intended local DHCP server with the expected gateway address.','c9500'],
          ['Prime Network Registrar','Loaded scope and staged addition','Compare free addresses with the authorized range. Load only the approved addition and keep existing assignments.','prime-network-registrar-dhcp-scopes'],
          ['Existing and new clients','New leases, renewal, and comparison VLAN','Verify new addresses and a fresh application request while preserving a live kiosk lease and a neighboring scope.'],
        ],
        lab:'prime-dhcp-pool-exhaustion',
        reference:'https://www.cisco.com/c/en/us/td/docs/net_mgmt/prime/network_registrar/11-4/dhcp/guide/DHCP_Guide/DHCP_Guide_chapter_0100.html',
      },
    ],
    supporting:['Where management runs','Compare the Catalyst Center appliance interfaces with its ESXi and AWS deployments.','catalyst-center'],
  },
  {
    name:'Brownfield campus operations',
    track:['brownfield-campus','Brownfield campus operations learning path'],
    flows:[
      {
        name:'Recover discovery for an existing switch',
        story:'Follow the dedicated management jump lead into the campus operations network and verify each stage of discovery.',
        nodes:[
          ['Installed Catalyst 9300','Dedicated management Ethernet','Ethernet carrier can stay up on an isolated bench jack. Trace the active port to the authorized management network.','c9300-48p'],
          ['Catalyst Center discovery','Single-device job, SSH, and SNMPv3','Check management reachability, collection credentials, and whether the job includes the existing inventory row.','catalyst-center-device-discovery'],
          ['Managed inventory','Fresh collection and device identity','Match the switch’s address and serial. Run a new application request and verify the neighboring switch’s independent management path.'],
        ],
        lab:'catalyst-center-brownfield-discovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/3-1-x/user_guide/b_cisco_catalyst_center_user_guide_3_1_x/b_cisco_catalyst_center_ug_3_1_x_chapter_010.html',
      },
      {
        name:'Migrate one Prime Infrastructure floor',
        story:'Follow one floor’s map and inventory from Prime to Catalyst Center, then test live collection after reconciling the records.',
        nodes:[
          ['Prime Infrastructure appliance','Source floor, map, and wireless inventory','Verify the migration tool version and the source controller’s CLI reachability before reviewing the selected floor.','pi-ucsm5-apl-k9'],
          ['Prime Data Migration Tool','One-time floor and device transfer','Review the pilot scope and its dependencies, then inspect the completed history.','prime-infrastructure-migration'],
          ['Catalyst Center inventory','Reconciled site assignment and device collection','Identify the new switch and the existing controller by address, verify the AP location, then resynchronize only the pilot devices.','catalyst-center-device-discovery'],
          ['East and West clients','Post-transfer service at the affected and reference floors','Verify a new application request from each floor.'],
        ],
        lab:'prime-infrastructure-pdmt-pilot',
        reference:'https://www.cisco.com/c/en/us/td/docs/net_mgmt/prime/infrastructure/3-9/migration/guide/bk_Cisco_Prime_Infrastructure_to_DNAC_Co-existence_guide/m-migrate-cisco-prime-infrastructure-data-to-cisco-dna-center-using-prime-data-migration-tool-update-08-01.html',
      },
      {
        name:'Resolve an AP trunk compliance violation',
        story:'Compare the controller’s saved report with a fresh audit and follow the guest VLAN from the AP to the campus switch.',
        nodes:[
          ['Catalyst Center','Deployed profile and per-device audit','Read the intended VLANs and compare the profile audit with the separate startup and running check.','catalyst-center-configuration-compliance'],
          ['Hall switch','Live AP trunk and approved phone port label','Restore the exact AP allow-list. Save the approved phone description along with the corrected trunk.','c9300-48p'],
          ['Staff, guest, and voice endpoints','Application requests and VLAN scope','Check that the guest gets a lease, staff and voice services pass, and the Facilities VLAN stays excluded.','catalyst-center-client-assurance'],
        ],
        lab:'catalyst-center-compliance-drift',
        reference:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/3-3-x/user-guide/cisco-catalyst-center-user-guide-3-3-x/m-compliance-audit-for-network-devices.html',
      },
    ],
    supporting:['Prime appliance administration','Identify the application management interface and separate chassis management jack on both installed generations.','support-management-prime-infrastructure'],
  },
  {
    name:'Enterprise IPv6 operations',
    track:['enterprise-ipv6','Enterprise IPv6 operations learning path'],
    flows:[
      {
        name:'Deliver DNS options on a SLAAC subnet',
        story:'Follow separate exchanges that give a client its IPv6 address, default router, and DNS configuration.',
        nodes:[
          ['Pilot workstation','SLAAC address and default gateway','Verify a global address and a successful request to a literal IPv6 address before changing the DNS path.'],
          ['Catalyst 9300 gateway','Router advertisements and DHCPv6 relay','Read the Other configuration flag and the relay destination configured on the SVI.','c9300-48p'],
          ['DHCPv6 options server','Information-request and Reply','Verify DNS server and search list options, then start a new connection using the resulting name.','iosxe-stateless-dhcpv6'],
        ],
        lab:'ipv6-stateless-dhcp-relay',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-15/configuration_guide/ip/b_1715_ip_9300_cg/configuring_ipv6_client_ip_address_learning.html',
      },
      {
        name:'Protect the router advertisement path',
        story:'Compare the authorized gateway advertisement with a test advertisement received on a client-facing port.',
        nodes:[
          ['Default gateway','Authorized router advertisement','Record the expected prefix and default router before comparing advertisements at the access layer.'],
          ['Catalyst switch','RA Guard interface policy','Confirm which direction the switch receives each advertisement and which port role lets it pass.','iosxe-ipv6-first-hop-security'],
          ['IPv6 client','Selected default router and connectivity','Check the client route and prove that a fresh application request follows the expected gateway.'],
        ],
        lab:'ccna-ipv6-ra-guard',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-17/configuration_guide/sec/b_1717_sec_9300_cg/configuring_ipv6_first_hop_security.html',
      },
      {
        name:'Restore IPv6 Packet Too Big feedback',
        story:'Follow an oversized packet to the smaller link and trace the returned MTU information back through the branch filter.',
        nodes:[
          ['IPv6 upload client','Small request and larger upload','Compare the working connection setup with the stalled data transfer.'],
          ['ASR 920 metro router','Smaller IPv6 link MTU','Locate the router that emits the Packet Too Big message and read the reported next-hop MTU.','asr-920-24sz-im'],
          ['Catalyst 8300 branch edge','WAN ingress ACL','Match the feedback source, destination prefix, and ICMPv6 type before the existing deny.','c8300-1n1s-6t'],
          ['IPv6 source and inventory API','New full-size application test','Verify receipt of the feedback and a complete upload. Test the separate IPv4 session and the existing out-of-scope policy.','iosxe-ipv6-pmtud'],
        ],
        lab:'ipv6-path-mtu-feedback',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/asr920/configuration/guide/ipv6/17-1-1/b-ip6b-xe-17-1-asr920/b-ip6b-xe-17-1-asr920_chapter_011.html',
      },
      {
        name:'Translate an IPv6 connection to an IPv4 service',
        story:'Trace the synthesized destination address, the stateful translation, and the route that sends both clients’ IPv4 replies back.',
        nodes:[
          ['IPv6-only workstation','A service name with no native AAAA','Read the original A record and compare it with the IPv6 destination delivered by the pilot resolver.'],
          ['DNS64 and Catalyst 9500','Consistent synthesis and translation prefix','Match the prefix that the resolver uses with the one installed on the stateful translator.','iosxe-nat64-dns64'],
          ['Catalyst 8300 services edge','IPv4 return route for the pool','Verify that each translated IPv4 source maps back to the translator through the full prefix.','c8300-1n1s-4t2x'],
          ['IPv4 inventory endpoint','Two fresh HTTPS sessions and references','Correlate translation bindings with server observations. Repeat the native IPv6 and direct IPv4 tests.'],
        ],
        lab:'ipv6-nat64-dns64',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9500/software/release/17-12/configuration_guide/ip/b_1712_ip_9500_cg/configuring_stateful_network_address_translation64.html',
      },
    ],
    supporting:['Metro interface roles','Inspect the ASR 920’s uplinks, customer ports, and the separate management and timing connectors.','series-routers-asr-920-series-aggregation-services-router'],
  },
  {
    name:'ASR 900 metro and circuit operations',
    track:['asr900-metro-circuits','ASR 900 metro and circuit operations learning path'],
    flows:[
      {
        name:'Recover a legacy T1 across MPLS',
        story:'Follow the physical T1 into circuit emulation and across its virtual circuit. Verify the end service and the separate metering line.',
        nodes:[
          ['Dispatch endpoint','Existing T1 circuit','Read the approved circuit order and identify the tagged RJ-48C lead.'],
          ['ASR 903 interface module','Assigned direct T1 jack','Check the assigned controller’s receive alarms and patch to the correct A900-IMA8D port.','a900-ima8d'],
          ['CEM group and MPLS core','Whole-line SAToP and virtual circuit ID','Confirm the attachment state and match the VC ID with the far end. An existing LDP session can carry several independent circuits.','iosxe-asr900-cem'],
          ['Far-end T1 and applications','Fresh dispatch reply and independent metering result','Confirm that the reassembled circuit supports the application transaction while the neighboring circuit stays in service.'],
        ],
        lab:'asr900-satop-circuit',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/asr903/software/guide/tdm/17-1-1/b-tdm-xe-17-1-asr900/pseudowire.html',
      },
      {
        name:'Commission a direct Ethernet hop with OAM',
        story:'Follow the maintenance test frame to the remote loopback, then trace a new application transaction after forwarding resumes.',
        nodes:[
          ['Near ASR 903','Active discovery on the pilot port','Check carrier, OAM discovery, and the far client’s advertised capability.','asr-903'],
          ['Direct metro fiber','One Ethernet OAM segment','Run the test on the approved pilot link while monitoring the separate reference service.','iosxe-asr900-link-oam'],
          ['Far ASR 903','Scoped remote loopback on the pilot port','Use a line-side capture to measure the reflected frames. Release the loopback for normal forwarding.','asr-903'],
          ['Pilot and reference endpoints','Fresh application transactions','Confirm both services respond after release and that the OAM session remains operational.'],
        ],
        lab:'asr900-link-oam-loopback',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/asr903/software/guide/ce/17x/b-ce-xe-17-1-asr900/m_ce-oam.html',
      },
      {
        name:'Recover Time of Day at a boundary clock',
        story:'Trace frequency, phase, and serial time into the active RSP. Check which clock the downstream device selects.',
        nodes:[
          ['External clock shelf','10 MHz, 1 PPS, and electrical ToD','Inspect the independent coax and serial outputs and note the approved serial message format.'],
          ['Active ASR 903 RSP','Correct timing input and format','Trace the ToD lead to the active card’s shielded input and verify the dedicated PPS connection.','a900-rsp3c-400-s'],
          ['Boundary clock','G.8275.2 external reference virtual port','Verify the virtual port input, domain, hybrid clock mode, and current time state.','iosxe-asr900-ptp-reference'],
          ['Timing receiver and analyzer','Selected source, UTC, and phase','Compare the receiver with an independent reference and separately verify the routed data path.'],
        ],
        lab:'asr900-ptp-time-of-day',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/asr903/software/guide/timing/17-1-1/b-timing-sync-xe-17-1-asr900/g-dot-8275-2.html',
      },
    ],
    supporting:['Modular chassis and service cards','Compare each chassis slot and trace the separation between the RSP and service-facing interface modules.','series-routers-asr-903-series-aggregation-services-routers'],
  },
  {
    name:'CCNA practice',
    track:['ccna','CCNA practice track'],
    flows:[
      {
        name:'Access-port broadcast storm control',
        story:'Trace a burst at one access interface, the switch’s suppression decision, and the traffic it continues to forward.',
        nodes:[
          ['Test endpoint','Ingress packet-rate sample','Compare ordinary broadcast rates with the brief burst and its recovery interval.'],
          ['Catalyst access switch','Rising and falling thresholds','Limit the affected traffic class on the ingress port. Check when suppression starts and when forwarding resumes.','c9300-24t'],
          ['Monitoring collector','Storm notification','Verify the SNMP trap while traffic is being suppressed. Compare established unicast and a separate user port during the same interval.'],
        ],
        lab:'ccna-storm-control',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/sec/b_1718_sec_9300_cg/configuring_port_based_traffic_control.html',
      },
      {
        name:'Routed EtherChannel and fiber uplinks',
        story:'Trace two physical connections through the module ports into one routed interface, then verify service on the surviving member.',
        nodes:[
          ['West switch','Routed member interfaces','Configure matching routed ports and have at least one end initiate LACP. Put the transit IP on the logical Port-channel interface.','c9300-24t'],
          ['Optical uplink module','Two verified fiber terminations','Match the peer ports and verify that both leads are connected to members of the intended bundle.','c9300-nm-8x'],
          ['East switch','Operational Port-channel','Check actual membership and run an application probe with both links, with one member down, and after both links are available again.','c9300-24t'],
        ],
        lab:'ccna-routed-etherchannel',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/lyr2/b_1718_lyr2_9300_cg/configuring_etherchannels.html',
      },
      {
        name:'SSH switch management',
        story:'Follow an operator’s remote session into a switch management VLAN while office traffic uses separate switch ports.',
        nodes:[
          ['Operations jump host','Management network','Test reachability to the switch management address before attempting an SSH login.'],
          ['Management gateway','Routed return path','The switch needs a gateway to send its response back to a jump host on another subnet.','c8200-1n-4t'],
          ['Catalyst access switch','SVI and virtual terminal lines','The SVI gives the switch a management address. Configure SSH transport and a local login on the VTY lines.','c9300-24t'],
          ['Office workstation','Independent traffic check','Open the office application while checking management reachability and the SSH-only setting.'],
        ],
        lab:'ccna-ssh-switch-management',
        reference:'https://www.cisco.com/c/en/us/support/docs/security-vpn/secure-shell-ssh/4145-ssh.html',
      },
      {
        name:'Static route selection and failover',
        story:'See how the router chooses a matching destination prefix before testing a standby route.',
        nodes:[
          ['Branch client','Destination address','The destination address can match a host route, a subnet route, and a less specific summary at the same time.'],
          ['Catalyst branch router','Installed routing table','The longest installed prefix wins a forwarding lookup. Administrative distance helps choose among route sources for the same prefix.','c8200-1n-4t'],
          ['Primary and standby routers','Dynamic route and floating static route','The higher-distance static route takes over after the preferred route for the same prefix is removed. Verify the application before, during, and after the outage.','c8300-1n1s-4t2x'],
        ],
        lab:'ccna-route-selection-backup',
        reference:'https://www.cisco.com/c/en/us/support/docs/ip/border-gateway-protocol-bgp/15986-admin-distance.html',
      },
      {
        name:'IPv6 link-local static routes',
        story:'Follow the floating default route when two separate Ethernet links have peers with the same link-local IPv6 address.',
        nodes:[
          ['Branch router','Fully specified IPv6 route','Include both the outgoing interface and link-local next hop. Check the installed route after the preferred path is withdrawn.','c8200-1n-4t'],
          ['Backup peer','Separate link-local scope','Confirm the neighbor on the intended Ethernet link. Check that the peer can route the application reply to the branch LAN.','c8300-1n1s-4t2x'],
          ['Inventory server','IPv6 application response','Check a complete request and reply across the standby path and again after restoring the primary.'],
        ],
        lab:'ccna-ipv6-link-local-static',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ip-routing/b-ip-routing/m_ip6-route-static-xe.html',
      },
      {
        name:'OSPFv3 adjacency and IPv6 routes',
        story:'Trace an IPv6 packet from HQ to an application in a branch subnet advertised by OSPFv3.',
        nodes:[
          ['HQ client','IPv6 default gateway','Sends traffic to its router when the application address is outside the local prefix.'],
          ['HQ router','OSPFv3 forwarding lookup','Checks which interface leads to the neighbor and uses the neighbor’s link-local address as the next hop.','c8300-1n1s-4t2x'],
          ['Branch router','Router ID and passive LAN','Forms an adjacency across the transit link and advertises the LAN prefix without sending Hellos on the passive interface.','c8200-1n-4t'],
          ['Branch application','IPv6 response','Returns through the branch router and its installed route back to the HQ client subnet.'],
        ],
        lab:'ccna-ospfv3-branch',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/ios-xe/ip-routing/b-ip-routing/m_ip6-route-ospfv3-xe.html',
      },
      {
        name:'IPv4 extended access list',
        story:'Follow a client request through an inbound ACL and check which rule matches before the packet reaches its destination.',
        nodes:[
          ['Lab workstation','Source address, destination address, and port','HTTPS, SSH, and DNS have different match criteria. Test the approved destination and at least one path that should be denied.'],
          ['Catalyst Layer 3 switch','First matching rule on ingress','The ACL evaluates routed traffic as it enters from the lab VLAN. Use the sequence numbers to find the first rule the client’s packet matches.','c9300-48p'],
          ['Approved application','Independent traffic check','Verify HTTPS from the lab workstation and check that the unaffected staff path still works.'],
        ],
        lab:'ccna-ipv4-extended-acl',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/sec/b_1718_sec_9300_cg/configuring_ipv4_acls.html',
      },
      {
        name:'IPv6 Router Advertisement Guard',
        story:'Trace an authorized router advertisement through an access switch while the switch checks router advertisements from user ports.',
        nodes:[
          ['Campus gateway','Router-facing uplink','The approved router advertises the IPv6 prefix and default router on the client VLAN.','c8200-1n-4t'],
          ['Catalyst access switch','RA Guard on ingress','Designate host-facing and router-facing ports. Verify that a user port cannot introduce its own router advertisement.','c9300-24t'],
          ['New workstation','IPv6 prefix and default route','Inspect the fresh client’s address and router, then test an application using IPv6.'],
        ],
        lab:'ccna-ipv6-ra-guard',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-17/configuration_guide/sec/b_1717_sec_9300_cg/configuring_ipv6_first_hop_security.html',
      },
      {
        name:'Access port security and dock replacement',
        story:'Follow frames from an authorized replacement dock through a switch port that permits one source MAC address.',
        nodes:[
          ['Approved dock','Inventory and source MAC','Confirm which device should replace the retired binding before changing the secured access port.'],
          ['Catalyst access switch','Sticky secure MAC and restrict mode','Keep the one-address limit. Verify that the expected source is forwarded and that an unexpected source is dropped and recorded.','c9300-24t'],
          ['Helpdesk service','Positive access check','Test the application from the approved replacement after verifying the switchport policy.'],
        ],
        lab:'ccna-port-security-move',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/sec/b_1718_sec_9300_cg/port_security.html',
      },
      {
        name:'Switch configuration backup over SCP',
        story:'Follow a snapshot of the running configuration over the management path to an approved archive.',
        nodes:[
          ['Catalyst access switch','Running and startup configurations','Inspect the active and saved settings before selecting which configuration to send.','c9300-24t'],
          ['Management gateway','Routed management traffic','The switch reaches an archive server through the management gateway using SCP.','c8200-1n-4t'],
          ['Configuration archive','Received file and content','Open the archived file and confirm it contains the expected running settings. Check the local startup file separately.'],
        ],
        lab:'ccna-secure-config-backup',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/sys_mgmt/b_1718_sys_mgmt_9300_cg/secure_copy.html',
      },
      {
        name:'Ansible inventory and pilot audit',
        story:'Trace a read-only audit from the inventory and host preview to the command results returned by each switch.',
        nodes:[
          ['Ansible control node','Inventory and playbook limit','Check the approved group and its management addresses. Preview the target host names before the run.'],
          ['IOS XE management session','Network CLI and IOS command module','Connect over the management path using the network CLI plug-in. Run the authorized show command on the selected switches.','iosxe'],
          ['Pilot switch','Device output and unchanged settings','Validate the results for both switches, then confirm the office service independently.','c9300-48p'],
        ],
        lab:'ccna-ansible-pilot-audit',
        reference:'https://docs.ansible.com/projects/ansible/latest/collections/cisco/ios/ios_command_module.html',
      },
      {
        name:'AI-assisted client troubleshooting',
        story:'Compare an assistant’s proposed action with current radio and Ethernet evidence before touching a network connection.',
        nodes:[
          ['Catalyst Center AI Assistant','Scoped prompt and evidence review','Specify the affected AP, time window, and request for read-only checks. Compare the cited events with current observations.','catalyst-center-ai-assistant'],
          ['Meeting-room AP','Client and radio state','Verify whether the affected client associated, received a lease, and had matching radio problems in this interval.','cw9172i'],
          ['Catalyst access switch','Current ingress counters and approved spare','Compare the active AP link’s CRC delta with application failures. Test the prepared alternate path and observe the counters again.','c9300-48p'],
          ['Meeting-room client','Service verification','Repeat the portal test after the port move and compare it with an unaffected client.'],
        ],
        lab:'ccna-ai-assurance-review',
        reference:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/articles/cisco-catalyst-center-ai-assistant.html',
      },
      {
        name:'Dynamic ARP Inspection',
        story:'Trace how a campus access switch validates a leased host and an approved static endpoint.',
        nodes:[
          ['Staff laptop','DHCP lease','A leased address creates a binding that the switch can check when it inspects ARP.'],
          ['Access switch','DAI on the selected VLAN','Validate ARP on untrusted ports. On the lab VLAN, a narrow ARP ACL permits the static printer and other legitimate leases use the DHCP binding database.','c9300-24t'],
          ['Distribution gateway','Trusted infrastructure uplink','Identify the approved infrastructure trust boundary and check that endpoint-facing ports still inspect ARP.','c9500-48y4c'],
        ],
        lab:'ccna-dynamic-arp-inspection',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/sec/b_1718_sec_9300_cg/configuring_dynamic_arp_inspection.html',
      },
    ],
    supporting:['Physical rack practice','Start with a switch access port and a patch lead, then verify the workstation’s VLAN assignment and connectivity.','c9300'],
  },
  {
    name:'Compact campus and building edge',
    track:['compact-building-edge','Compact campus and building edge learning path'],
    flows:[
      {
        name:'Commission a fiber-fed wall jack',
        story:'Trace an optical trunk from the wiring closet to a locally powered room switch, then follow the kiosk’s PoE and campus service paths.',
        nodes:[
          ['Closet access switch','Staged optical trunk and existing phone port','Match the approved fiber position to the kiosk VLAN. The voice endpoint has its own existing copper and PoE connection.','c9200l-24p-4g'],
          ['CMICR-4PC','Fixed SFP uplink and independent DC supply','Seat the fiber at the closet patch field. Check optical carrier and the allowed VLAN while preserving the wall switch’s adapter feed.','cmicr-4pc'],
          ['Visitor kiosk','Local PoE+ access port and access VLAN','Enable automatic PoE on the authorized port. Confirm the allocated power, the kiosk VLAN, and a fresh directory request.'],
          ['Existing help phone','Independent voice reference','Place a new call to check the unchanged service after commissioning.','cp-7841-k9'],
        ],
        lab:'catalyst-micro-walljack',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst_microswitches/hardware/install/b-micro-hig/m-micro-product-overview.html',
      },
      {
        name:'Recover a PoE pass-through access point',
        story:'Follow data and input power together on the closet uplinks, then compare the switch’s remaining output power with its endpoint allocations.',
        nodes:[
          ['Closet power source','Copper UPOE data links','Locate the approved second powered feed. An Ethernet link can forward while its negotiated power still falls short.','c9300-48u'],
          ['Catalyst 3560CX-8PT-S','Two powered inputs, output pool, and auxiliary input','Use the input report and port-channel state to distinguish one working member from two UPOE feeds. Compare the downstream allocation under each patch.','ws-c3560cx-8pt-s'],
          ['Room phone and AP','Separate power allocations and services','Rehearse loss of the second uplink. Read a phone call and an AP client test during the rehearsal and after restoring the connection.'],
        ],
        lab:'catalyst3560cx-uplink-power',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960cx_3650cx/software/release/15-2_7_e/configuration_guide/b_1527e_consolidated_3560cx_2960cx_cg/b_1527e_consolidated_3560cx_2960cx_cg_chapter_0110.html',
      },
      {
        name:'Migrate a high-power lighting fixture',
        story:'Compare connector-compatible switch ports with different power limits, then trace the replacement fixture’s controller VLAN.',
        nodes:[
          ['CDB-8P','PoE+ and the unchanged reference fixture','Compare the replacement’s 42 W requirement with the per-port limit. Leave the working 16 W fixture in place.','cdb-8p'],
          ['CDB-8U','UPOE port and existing building trunk','Move the affected lead and verify the new allocation. Assign only the approved fixture port to its lighting VLAN.','cdb-8u'],
          ['Lighting controller','Application commands and acknowledgments','Send new commands to both fixtures to confirm that power, VLAN forwarding, and application control all work.'],
        ],
        lab:'catalyst-building-lighting',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst_digital_building_series_switches/hardware/install/b-cdb-hig/b-cdb-hig_chapter_01.html',
      },
      {
        name:'Size and rehearse a compact classroom refresh',
        story:'Size a replacement using the equipment schedule, then prove the proposed uplink and room services on a separate rehearsal switch.',
        nodes:[
          ['Existing classroom','Catalyst 2960-C and independent reference call','Inventory the working switch, its legacy uplink, and the voice path that stays live during the rehearsal.','ws-c2960c-8pc-l'],
          ['Candidate chassis','Access ports, power reserve, and uplink capabilities','Compare fanless candidates against the active outlet count, planned growth, and switch-side PoE allocations.','c9200cx-12p-2x2g'],
          ['Distribution handoff','SFP+ over OM3 and routed OSPF adjacency','Match the approved optical rate at both ends and apply the routed profile. Confirm that the peer learns the room routes.'],
          ['Rehearsal classroom','Fresh wireless, video, voice, badge, and wired checks','Run the new room tests and place another reference call from the original classroom.'],
        ],
        lab:'catalyst-compact-refresh',
        reference:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-9200-series-switches/catalyst-9200cx-architecture-wp.html',
      },
    ],
    supporting:['Other compact power designs','The CMICR-4PT has a powered uplink input, a combo data uplink, and a budget shared between PoE downlinks and USB-C outputs.','cmicr-4pt'],
  },
  {
    name:'Installed access stack operations',
    track:['installed-access-stacks','Installed access stack operations track'],
    flows:[
      {
        name:'Reclaim a single-supply power reserve',
        story:'Follow the data ring and the separate power ring in the same access closet.',
        nodes:[
          ['Catalyst 3750-X data stack','StackWise Plus connectors','Read the ready members and their neighbors. The data path can work while the power pool lacks sufficient reserve.','ws-c3750x-48p-s'],
          ['StackPower pool','Separate S-PWR connections and rated supplies','Account for allocated endpoint power, platform allowance, and the capacity held back for the largest supply. Inspect the separate power connections on the rear.','ws-c3750x-48p-s'],
          ['Retired survey fixture','One approved PoE drop','Remove the temporary load and verify that the switch releases its allocation before changing the reserve policy.'],
          ['Phone and comparison client','Fresh calls and service checks during the replay','Observe the pool and the surviving path while one supply is unavailable. Restore its feed and verify that the reserve is available again.'],
        ],
        lab:'catalyst-stackpower-reserve',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3750x_3560x/software/release/15-2_4_e/configurationguide/b_1524e_consolidated_3750x_3560x_cg/b_1524e_consolidated_3750x_3560x_cg_chapter_01000.html',
      },
      {
        name:'Replace a failed member at its saved identity',
        story:'Follow the physical replacement from an isolated console to the existing stack and its saved interface configuration.',
        nodes:[
          ['Production access stack','Provisioned member and saved access port','Read the missing member’s assigned number, model, and interface configuration through the active switch. Preserve them for the replacement.','ws-c3850-48p'],
          ['Isolated Catalyst 3850 spare','Stage and verify the member number locally','Confirm the renumber request and reload only the isolated spare. Read the effective number before powering it off to connect the stack leads.','ws-c3850-48p'],
          ['StackWise-480 ring','Two assigned data connectors','Trace the two leads to their labeled sockets. Once the spare boots, verify the neighbors and the inherited access interface.','ws-c3850-48p'],
          ['Workstation and reference client','Saved port policy and independent service','Reconnect the workstation to the original physical port on the replacement. Run new transactions on the restored and surviving members.'],
        ],
        lab:'catalyst3850-stack-member-replacement',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3850/hardware/installation/guide/b_c3850_hig/b_c3850_hig_chapter_0110.html',
      },
      {
        name:'Reconcile a version-mismatched member',
        story:'Distinguish an intact physical ring from whether all members can run in the same software stack.',
        nodes:[
          ['Catalyst 3650 stack','Active, standby, and version-mismatched member','Compare stack link status with membership. Confirm the only incompatible switch has both leads connected.','ws-c3650-48ps'],
          ['Replacement record','Install mode, matching feature set, and free flash','Read the approved spare’s standalone staging evidence and compare it with the active stack’s recorded runtime.'],
          ['Active stack console','One-time software auto-upgrade','Start the approved operation for incompatible members. Check the installer and an independent service while the lone candidate is still working through it.','ws-c3650-48ps'],
          ['Pilot client and live reference','Post-reload membership and fresh application checks','Verify the approved release and Ready state, repeat both service transactions, and check the standing upgrade policy.'],
        ],
        lab:'catalyst3650-stack-image-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3650/software/release/16-12/configuration_guide/stck_mgr_ha/b_1612_stck_mgr_ha_3650_cg.pdf#page=16',
      },
    ],
    supporting:['Older StackWise and X2 hardware','Compare the 3750-E’s X2 uplinks and rear data stack with the removable uplink modules and separate power connections introduced on the 3750-X.','ws-c3750e-48pd-s'],
  },
  {
    name:'Catalyst modular campus operations',
    track:['modular-campus','Catalyst modular campus operations track'],
    flows:[
      {
        name:'Reclaim a standby-supervisor uplink',
        story:'Follow the two links of a distribution bundle through separate supervisors in one chassis.',
        nodes:[
          ['Catalyst 9407R','In-chassis supervisor redundancy','Identify the active and hot standby slots. Read SSO and IOMD readiness before transferring control.','c9407r'],
          ['Supervisor 2XL','100 GbE uplink groups','Trace the second jumper from the port unavailable with two supervisors to the prepared port 5 on the standby card.','c9400x-sup-2xl'],
          ['Distribution peer','Two-member LACP EtherChannel','Confirm each 100 GbE link joins the same bundle. Check the bundle again after the supervisor handoff.','c9500'],
          ['Inventory service','Through-traffic and independent local check','Measure fresh requests across the distribution bundle during the replay and verify the separate local service.'],
        ],
        lab:'catalyst9400-sso-uplink-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9400/software/release/17-12/configuration_guide/int_hw/b_1712_int_and_hw_9400_cg/configuring_interface_characteristics.html',
      },
      {
        name:'Convert one access line card to IEEE 802.3bt',
        story:'Trace camera power from the chassis budget through two different line-card types and check how the pilot restart affects service.',
        nodes:[
          ['Catalyst 9407R','Module inventory and power budget','Confirm adequate chassis capacity and identify the one slot whose power mode the change covers.','c9407r'],
          ['Catalyst 9400 48UX','Configurable Type 3 PoE','Switch the approved 48UX card to its supported IEEE mode. The slot restarts, so observe the pilot outage and recovery.','c9400-lc-48ux'],
          ['Catalyst 9400 48HX','Reference card with native Type 4 PoE','Verify the independent lobby camera remains powered and can start a new stream during the restart.','c9400-lc-48hx'],
          ['Pilot camera','Four-pair power and full camera load','Check the recovered Class 6 allocation and run a simultaneous pan and heater test with live video.'],
        ],
        lab:'catalyst9400-bt-power-mode',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9400/software/release/17-17/configuration_guide/int_hw/b_1717_int_and_hw_9400_cg/configuring_poe.html',
      },
      {
        name:'Restore the direct Fast Hello protection circuit',
        story:'Trace Fast Hello protection and the two forwarding links between the same pair of core chassis.',
        nodes:[
          ['Catalyst 9606R switch 1','StackWise Virtual supervisor and live forwarding','Record both SVL members, peer roles, and the current direct detection status.','c9606r'],
          ['Catalyst 9600 24C','Dedicated native 40 GbE DAD port','Repatch the second end to the configured Fast Hello port on the slot 1 card and verify the circuit on both ends.','c9600-lc-24c'],
          ['Catalyst 9606R switch 2','SSO standby and operational data interfaces','Confirm the second chassis remains Standby Hot and both independently cabled interchassis members keep forwarding.','c9606r'],
          ['Campus clients','Cross-chassis request and access bundle','Run fresh tests across one SVL path and through the separate distribution multichassis EtherChannel.'],
        ],
        lab:'catalyst9600-direct-dad-repair',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9600/software/release/17-14/configuration_guide/ha/b_1714_ha_9600_cg/configuring_cisco_stackwise_virtual.html',
      },
      {
        name:'Commission a 400 GbE group beside live 100 GbE links',
        story:'Trace the group that can be converted for an analytics pilot and account for the interfaces removed by the change.',
        nodes:[
          ['Catalyst 9600 Supervisor 2','Matching chassis forwarding hardware','Verify the C9606R has a compatible supervisor and check which slot contains the port group to change.','c9600x-sup-2'],
          ['Catalyst 9600X 32CD','Group 2 and native 400 GbE port 31','Inventory both groups. Convert the cleared group, then reapply the approved routed interface template after its settings reset.','c9600x-lc-32cd'],
          ['400GBASE-LR4 optic','Duplex single-mode fiber pair','Seat the prepared jumper on port 31. Verify the negotiated line rate and peer reachability in both directions.','qdd-400g-lr4-s'],
          ['Analytics pilot and campus clients','Independent 400 GbE and 100 GbE transactions','Send fresh traffic through the pilot and check the protected production interfaces in group 1.'],
        ],
        lab:'catalyst9600-400g-port-group',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9600/software/release/17-16/configuration_guide/int_hw/b_1716_int_and_hw_9600_cg/configuring_interface_characteristics.html',
      },
    ],
    supporting:['Modular campus comparison','Compare the Catalyst 9400’s supervisor-based uplinks with Catalyst 9600 line-card uplinks and local management.','c9600-modules'],
  },
  {
    name:'Installed Catalyst operations',
    track:['installed-catalyst','Installed Catalyst operations track'],
    flows:[
      {
        name:'Trace power to a reduced-capacity access point',
        story:'Compare the AP’s power state with the chassis capacity and the limits on the actual access port.',
        nodes:[
          ['Catalyst 9120AXI','Controller registration and radio profile','The AP can join using legacy PoE with reduced radios. Check the reported power level and use traffic from a fresh Wi-Fi session.','c9120axi'],
          ['Classic 4500 line card','802.3af PoE in slot 2','The original RJ-45 port provides legacy PoE. A working Ethernet link or spare chassis power does not raise the card’s per-port capability.','ws-x4548-gb-rj45v'],
          ['4500-E PoE+ line card','802.3at and IOS XE port limit in slot 5','The alternate card can offer PoE+. Verify both the provisioned trunk and the administrative power limit before confirming the negotiated result.','ws-x4748-rj45v+e'],
          ['4507R+E power system','Usable budget with redundant supplies','Read the power budget in the existing redundancy mode. Verify client association and an independent voice call after transferring the AP.','ws-c4507r+e'],
        ],
        lab:'catalyst4500-poe-ap-move',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst4500/hardware/configuration/notes/OL_25315.html',
      },
      {
        name:'Restore a Virtual Switch Link member',
        story:'Follow a cross-chassis request while the pair uses one surviving interconnect, then restore the second physical path.',
        nodes:[
          ['4500-X active member','Fixed optical banks and VSS control role','Read the logical VSL status and the per-port bundle membership. An up bundle can have lost redundancy.','ws-c4500x-40x-es'],
          ['4500-X standby member','Approved optical cage on the matching peer','Follow the standby end of the fiber to its intended VSL member. Preserve the live member so cross-chassis forwarding stays available.','ws-c4500x-40x-es'],
          ['Independent detection link','Fast Hello between the pair','Check both ends of the dedicated detection link independently of the VSL and the downstream EtherChannel.','c4kx-nm-8sfp+'],
          ['Access and inventory devices','Downstream bundle and cross-chassis service','Verify the two VSL peers, active and standby roles, and fresh requests through the transit and access paths.','c9300'],
        ],
        lab:'catalyst4500x-vsl-member-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst4500/XE3-11-0E/configuration/guide/xe-311-cg/vss.html',
      },
      {
        name:'Restore a remote packet capture',
        story:'Follow a synthetic application request and the separate path that carries its monitoring copy.',
        nodes:[
          ['Catalyst 6509-E source switch','RX-only copy of the approved test port','Verify the source port and the RSPAN VLAN assigned to the copy. Observe the application request separately.','ws-c6509-e'],
          ['Layer 2 transit trunk','Dedicated forwarding VLAN for packet copies','Confirm both switches designate the intended RSPAN VLAN and forward it on the trunk. A working application VLAN does not verify an analyzer session.'],
          ['Supervisor 2T collector','Destination session and receive-only analyzer port','Match the collector session to the source RSPAN VLAN. Keep the assigned destination port and the independent reference session intact.','vs-s2t-10g'],
          ['Packet analyzer','Fresh marked request and comparison capture','Send a new request after the update. Match its marker in the analyzer and check that the comparison session still receives its own capture.'],
        ],
        lab:'catalyst6500-rspan-destination',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst6500/ios/15-5SY/config_guide/sup2T/15_4_sy_swcg_2T/span_rspan_erspan.html',
      },
    ],
    supporting:['Modular campus aggregation','Compare the Catalyst 6807-XL supervisor and line-card slots, power entry, and supported uplinks with a fixed optical distribution switch.','c6807-xl'],
  },
  {
    name:'Campus resilience and refresh',
    track:['campus-resilience','Campus resilience learning path'],
    flows:[
      {
        name:'Root Guard at a downstream handoff',
        story:'Follow a superior BPDU into a designated port and see where the switch keeps it from changing the campus root.',
        nodes:[
          ['Campus core','Approved spanning-tree root','Determine which link leads to the intended root before choosing a port for Root Guard.','c9500-48y4c'],
          ['Catalyst distribution switch','Root-inconsistent state','Root Guard blocks the downstream port when it sees a superior BPDU. Verify production forwarding through the other uplink.','c9300-48p'],
          ['Training switch','Ordinary and superior BPDUs','When the superior BPDUs stop, check that the downstream port returns to forwarding and the training client regains access.'],
        ],
        lab:'ccna-stp-root-guard',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/26-x/configuration_guide/lyr2/b_26x_lyr2_9300_cg/configuring_optional_spanning_tree_features.html',
      },
      {
        name:'Loop Guard and alternate fiber',
        story:'Follow the alternate port’s spanning-tree state when it stops receiving BPDUs despite having Ethernet carrier.',
        nodes:[
          ['Catalyst access switch','Alternate port with Loop Guard','When received BPDUs disappear, Loop Guard prevents the alternate from becoming designated and forwarding.','c9300-24t'],
          ['Fiber uplinks','Original and prepared spare','Identify the exact ends of the alternate lead and match its optics and configuration on the spare port.','c9300-nm-8x'],
          ['Campus core','Primary forwarding path','The root port continues to receive BPDUs and carries application traffic throughout the alternate-link repair.','c9500-48y4c'],
        ],
        lab:'ccna-stp-loop-guard',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/26-x/configuration_guide/lyr2/b_26x_lyr2_9300_cg/configuring_optional_spanning_tree_features.html',
      },
      {
        name:'OSPF broadcast election',
        story:'Follow an Ethernet transit segment through a designated router maintenance window.',
        nodes:[
          ['Primary core router','Original designated router','Read which routers are DR, BDR, or DROTHER before isolating the maintenance attachment.','c8300-1n1s-4t2x'],
          ['Shared Ethernet switch','Area 0 broadcast segment','The BDR can become DR when the original DR leaves. A returning router does not displace an established DR simply by having higher priority.','c9300-24t'],
          ['Branch edge router','Neighbor state and next hop','Two DROTHERs can remain 2-WAY with each other. Compare that observation with the installed route and an application test.','c8200-1n-4t'],
        ],
        lab:'ccna-ospf-broadcast-election',
        reference:'https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/13685-13.html',
      },
      {
        name:'VRRP route tracking',
        story:'Follow a client’s virtual gateway when the active distribution router loses its upstream application route.',
        nodes:[
          ['Campus workstation','Same virtual IP and MAC','The resolved first-hop entry can stay valid even when the active router no longer has an application route.'],
          ['Preferred distribution router','VRRP priority and route tracking','Match the tracked object to the upstream route. Compare effective priorities when the route becomes unavailable.','c9500-48y4c'],
          ['Alternate distribution router','Independent application path','Verify which router owns the virtual gateway, then make a new service request during failover and again after restoration.','c9500-48y4c'],
        ],
        lab:'ccna-vrrp-gateway-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/lyr3-fwd/fhrp/fhrp-configuration-guide/vrrp.html',
      },
      {
        name:'Catalyst access switch replacement',
        story:'Compare the installed access switch with the replacement before rehearsing an uplink and desk cutover.',
        nodes:[
          ['Catalyst 2960-S','Original PoE and fixed SFP uplinks','Record the live VLANs, native VLAN, optics, and spanning-tree root. Keep its configuration and cabling ready for rollback.','ws-c2960s-48fps-l'],
          ['Catalyst 9300','Replacement access and management','Stage the phone and workstation VLANs, match the optics, and verify the approved management path before the move.','c9300-48p'],
          ['Distribution switch','Uplink and spanning-tree root','Verify voice and application access after cutover and check that the root stays in distribution.','c9500-48y4c'],
        ],
        lab:'campus-switch-replacement',
        reference:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-9000/nb-06-upgrading-cat-9000-cte-en.html',
      },
    ],
    supporting:['Power design during refresh','Compare fixed supply and external RPS connections with field-replaceable power bays before moving a powered access layer.','ws-c2960xr-48fpd-i'],
  },
  {
    name:'Campus smart switches',
    story:'Follow campus traffic across fixed access and aggregation switches into a modular core. Compare connector and failure boundaries at each layer.',
    nodes:[
      ['Endpoint or AP','Access and power','Select the correct copper speed and confirm the required PoE power at the access switch. Check model support if the endpoint needs multigigabit connectivity.','cw9176i'],
      ['C9350 access switch','Downlinks and modular uplink','Connect the endpoint to the appropriate downlink bank. Select a supported uplink module and connect it to the aggregation switch at a mutually supported speed.','c9350-48hxn'],
      ['C9550 aggregation switch','Fixed optical interfaces','Aggregate independent building uplinks. Check the supported breakout or port-group modes before budgeting core bandwidth.','c9550-48l4cd'],
      ['C9610 campus core','Modular line cards','Route between building and service networks. Place redundant uplinks on separate line cards and verify the surviving capacity during maintenance.','c9610r'],
    ],
    supporting:['Separate switch management','An out-of-band management port gives operators another way to reach the switch during service-path changes. Confirm where that port lives on the model you selected.','c9550-96l4d'],
    reference:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-9000-switches/c9000-smart-switches-aag.html',
    lab:'campus-failure-domain',
    track:['campus','Campus networking learning path'],
  },
  {
    name:'Campus smart switch operations',
    track:['campus-smart-switches','Campus smart switch operations learning path'],
    flows:[
      {
        name:'Move a pilot uplink to the active 50 GbE row',
        story:'Check the C9350’s configured network-module mode and follow the affected fiber to the campus distribution handoff.',
        nodes:[
          ['C9350 access switch','Installed module and port names','Read the module-wide mode and compare effective interface speeds and carrier against the old patch plan.','c9350-48hxn'],
          ['C9350-NM-8Y module','Upper and lower cages','With 50G mode active, patch the pilot into the prepared upper cage. Preserve the separate live upper-row circuit.','c9350-nm-8y'],
          ['Campus distribution','50 GbE link and trunk VLAN','A neighboring cage can show carrier on the staging trunk. Verify the exact approved VLAN on the pilot circuit.'],
          ['Pilot and reference endpoints','Independent fresh service checks','Repeat the pilot and existing campus transactions after the move.'],
        ],
        lab:'c9350-uplink-pairing',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco9350/hig/c9350-smart-hig/install-a-switch/installing-a-network-module-on-the-switch.html',
      },
      {
        name:'Recover the separate management network',
        story:'Use a local console to trace the rear management lead and confirm the switch has a return route to the authorized workstation.',
        nodes:[
          ['C9550 rear panel','MGMT, CONSOLE, and timing jacks','Identify the dedicated Ethernet management port before moving the lead. The front optical links continue to carry campus traffic.','c9550-48l4cd'],
          ['Management switch','Dedicated Ethernet network','Check the active management link and reachability to the current next hop in Mgmt-vrf.'],
          ['Management gateway','Scoped return route','Confirm the configured and installed routes select only the approved next hop for the remote management subnet.'],
          ['Remote workstation and building client','Management session and existing application','Open a fresh SSH session to the management address and repeat a separate application request through the campus network.'],
        ],
        lab:'c9550-management-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/ciscoc9550/hardware-install/cisco-c9550-series-smart-switches-hig/intro-to-c9550/rear-panel-components.html',
      },
      {
        name:'Reuse a copper line card with the C9610R adapter',
        story:'Follow the chassis attachment from a new collector’s 10 GbE copper port through the installed line card and adapter.',
        nodes:[
          ['Reserved chassis slot','C9610R with matched supervisors','Identify slot 8 and verify the other line card and supervisor pair remain in service.','c9610r'],
          ['C9610 adapter','Host tray and line-card seating','Seat the adapter in the reserved chassis slot, then install the supported retained Catalyst 9600 card.','c9610-lc-adpt'],
          ['Retained copper card','Module OK and the reserved VLAN','Verify detection, use the assigned 10 GbE port, and confirm that the local access VLAN matches the collector.','c9600-lc-48tx'],
          ['Collector and reference','Fresh transactions through separate cards','Test the new copper path and the independent building path on the native optical card.','c9610-lc-40yl4cd'],
        ],
        lab:'c9610-line-card-adapter',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco9610/hardware/c9610-series-line-card-installation-note.html',
      },
    ],
    supporting:['Existing campus wiring','Compare how the access, aggregation, and modular core chassis fit together before choosing where to place new connections.','c9610'],
  },
  {
    name:'Identity and network access',
    track:['identity-access','Identity and network access learning path'],
    flows:[
      {
        name:'Wired 802.1X admission',
        story:'Follow a managed workstation through wired authentication and verify which permissions the access switch puts into effect.',
        nodes:[
          ['Managed workstation','802.1X supplicant','Begins an EAP exchange with the access switch. Inspect session state when a live link has no useful application access.'],
          ['Catalyst access switch','Authenticator and RADIUS client','Conveys the authentication exchange to ISE. Check the requested method and the returned authorization for this session.','c9300'],
          ['ISE Policy Service Node','Authentication and authorization','Evaluates identity and policy, then returns the authorization for the session.','ise'],
          ['Access session','Switch enforcement','Verify the actual VLAN or access policy on the switch, then open an application connection.','c9300'],
        ],
        lab:'dot1x-onboarding',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/sec/b_1718_sec_9300_cg/configuring_ieee_8021x_port_based_authentication.html',
      },
      {
        name:'Headless endpoint profiling and CoA',
        story:'Trace a scanner through MAC Authentication Bypass, endpoint classification, and the reauthorization of one existing session.',
        nodes:[
          ['Inventory scanner','Headless endpoint','Connects without an 802.1X supplicant. Its session starts with a restricted onboarding authorization.'],
          ['Catalyst access switch','Device Sensor and RADIUS accounting','Collects the approved DHCP and LLDP attributes and sends them to ISE for classification.','c9300'],
          ['ISE Policy Service Node','Profiling and identity groups','Evaluates both the dynamic scanner profile and the static inventory approval. Sends the targeted reauthentication request to the switch.','sns-3855-k9'],
          ['Scanner access session','Downloadable ACL','The switch applies the new authorization after reauthentication. Verify access to the inventory API and denial of an unrelated service.','c9300'],
        ],
        lab:'ise-mab-profile-coa',
        reference:'https://www.cisco.com/c/en/us/td/docs/security/ise/3-4/admin_guide/b_ise_admin_3_4/b_ISE_admin_asset_visibility.html',
      },
      {
        name:'RADIUS backup and critical access',
        story:'Follow a new wired session during a single policy node failure and during a complete RADIUS outage.',
        nodes:[
          ['Test workstation','Fresh 802.1X attempt','Start a new session after each change so the result reflects the current server availability.'],
          ['Catalyst access switch','RADIUS group and retry criteria','Tries the alternate PSN after a primary timeout. A valid Access-Reject proves the responder is reachable and denies the request.','c9300'],
          ['Available ISE policy node','Normal RADIUS decision','The backup PSN provides an authorization decision using the deployment policy when the preferred node is unavailable.','sns-3855-k9'],
          ['Critical VLAN','Restricted local recovery','When both configured nodes are unreachable, the switch’s pilot fallback allows only remediation. Verify that it denies the production service.','c9300'],
        ],
        lab:'ise-radius-psn-resilience',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/sec/b_1718_sec_9300_cg/configuring_aaa_dead-server_detection.html',
      },
      {
        name:'TrustSec tag transport and enforcement',
        story:'Follow a source security group tag to the switch that has the destination mapping and applies the policy.',
        nodes:[
          ['Access switch','Authenticated source SGT','Learns distinct employee and contractor security group tags from ISE authorization.','c9300'],
          ['Inter-switch link','Inline source tag','Carries the original tag between the two approved peers. The receiving port must preserve the tag for the intended policy cell to match.','trustsec'],
          ['Service switch','SGACL matrix','Uses the local destination group and the received source tag to look up policy. Evaluate monitor counters first, then check live enforcement.','c9300'],
          ['Reporting application','End-to-end validation','Verify the permitted and denied clients. Test the separate DNS service to confirm its policy still works.'],
        ],
        lab:'ise-trustsec-inline-enforcement',
        reference:'https://www.cisco.com/c/en/us/support/docs/switches/catalyst-9300-series-switches/220183-troubleshoot-trustsec-inline-tagging.html',
      },
      {
        name:'TACACS+ device administration',
        story:'Follow an operator from a restricted management network through login, per-command authorization, and accounting.',
        nodes:[
          ['Operations jump host','Approved SSH source','Check whether the switch accepts the connection from the intended source before testing operator permissions.'],
          ['Catalyst pilot switch','Named AAA methods','Uses the ISE decision to authorize commands. Independently verify the local recovery path before applying a new management policy.','c9300'],
          ['ISE Policy Service Node','TACACS+ command set','Evaluates login and command requests separately. The operator can establish a shell while configuration commands remain denied.','ise'],
          ['ISE monitoring reports','Command accounting','Verify the allowed command’s accounting and the rejected command’s authorization record in the same change window.','sns-3895-k9'],
        ],
        lab:'ise-tacacs-operator-approval',
        reference:'https://www.cisco.com/c/en/us/td/docs/security/ise/3-4/admin_guide/b_ise_admin_3_4/b_ISE_admin_device_admin.html',
      },
    ],
    supporting:['ISE personas','Policy Service Nodes handle requests, the Policy Administration Node distributes configuration, the Monitoring persona collects evidence, and pxGrid shares approved context with other services.','ise'],
  },
  {
    name:'Cloud and web security',
    track:['cloud-web-security','Cloud and web security learning path'],
    flows:[
      {
        name:'Protected public DNS',
        story:'Follow a public DNS query from a roaming laptop to Umbrella, then verify which identity and policy handled it.',
        nodes:[
          ['Roaming laptop','Umbrella module','Identifies the enrolled endpoint and sends eligible DNS queries to the configured resolver. Verify resolver reachability after registration.','secure-client'],
          ['Site edge','Approved resolver egress','Permits the selected DNS transport to the approved resolver addresses. Compare the client’s protection status with the egress test.','c8300'],
          ['Umbrella resolver','Identity and DNS policy','Evaluates the destination name under the assigned roaming policy. Verify one approved lookup and one benign block test using Activity Search.','umbrella'],
        ],
        lab:'umbrella-roaming-dns-policy',
        reference:'https://www.cisco.com/c/en/us/support/docs/security/umbrella/224762-resolve-unprotected-or-unencrypted.html',
      },
      {
        name:'Private DNS on the local resolver',
        story:'Follow the inventory portal’s private name via the configured Internal Domains list to the site resolver.',
        nodes:[
          ['Roaming laptop','Internal Domains list','Matches the designated private zone while other names continue to use the public policy.','secure-client'],
          ['Site resolver','Private authoritative data or forwarding','Answers the internal inventory name on the local DNS path. Check the resolver’s fresh query evidence.'],
          ['Inventory portal','Private application connection','The client uses the returned private address. Confirm both the DNS result and the application response.'],
        ],
        lab:'umbrella-roaming-dns-policy',
        reference:'https://www.cisco.com/c/en/us/support/docs/security/umbrella/224693-configure-umbrella-roaming-client-on-a.html',
      },
      {
        name:'Duo device trust at application sign-in',
        story:'Follow a fresh Payroll sign-in while Duo evaluates the enrolled user, the allowed factor, and the endpoint’s approved trust status.',
        nodes:[
          ['User and endpoint','Enrolled user and Duo Desktop','Start a new browser session. Device trust depends on the approved management information associated with the endpoint.'],
          ['Duo Universal Prompt','Application-group policy','Evaluates the applicable device trust requirement and the enrolled factor for the Payroll pilot.','duo'],
          ['Payroll application','Authorized browser session','A recognized managed laptop can complete the sign-in. Enforcement denies the unmanaged device. Test the Training Portal separately.'],
        ],
        lab:'duo-trusted-endpoints-payroll-pilot',
        reference:'https://duo.com/docs/trusted-endpoints',
      },
      {
        name:'Secure Access private application',
        story:'Trace a Finance request through client-based Zero Trust Access to the private Ledger listener, including the connector’s route to the server.',
        nodes:[
          ['Managed Finance endpoint','Secure Client Zero Trust Access module','Starts a connection for the assigned private resource. Confirm the client, intended resource, and supported posture checks.','secure-client'],
          ['Cisco Secure Access','Private access policy','Matches identity, posture, and destination, then sends the session through the group assigned to the allowed resource.','secure-access'],
          ['Resource Connector group','Private DNS and application transport','Each eligible connector must resolve and reach the private application listener. Verify application reachability even when all members show online.','secure-access-resource-connector'],
          ['Ledger application','Private TCP 8443 listener','Expect a fresh eligible request to complete through both healthy members. Recheck the neighboring denied destination independently.'],
        ],
        lab:'secure-access-private-app-connector',
        reference:'https://www.cisco.com/c/en/us/solutions/collateral/cisco-validated/security/csa-design-guide.html',
      },
      {
        name:'Explicit on-premises web proxy',
        story:'Follow a managed browser’s HTTPS request through the Secure Web Appliance data interfaces. Operations uses the separate M1 network.',
        nodes:[
          ['Managed browser','PAC selection','Uses its managed auto-configuration to choose the replacement proxy and TCP 3128 for the partner URL.'],
          ['Secure Web Appliance P1','Explicit proxy listener','Receives the HTTP CONNECT request, challenges for the approved credentials, and evaluates the scoped Access Policy.','wsa-s398-k9'],
          ['Secure Web Appliance P2','Upstream connection','Opens the approved connection toward the origin. Compare an authentication challenge, a policy denial, and a successful upstream transaction.','wsa-s398-k9'],
          ['Partner origin','HTTPS response','Check the user-visible response and the proxy transaction from the same test window.'],
        ],
        lab:'secure-web-explicit-proxy-staging',
        reference:'https://www.cisco.com/c/en/us/support/docs/security/secure-web-appliance/221980-understand-packet-flow-in-secure-web-app.html',
      },
    ],
    supporting:['Cisco Secure Client modules','The VPN, Zero Trust Access, and Umbrella Roaming Security modules send different traffic to their configured network or service. Inspect which module is handling the tested request.','secure-client'],
  },
  {
    name:'Security operations',
    track:['security-operations','Security operations learning path'],
    flows:[
      {
        name:'Email delivery and policy quarantine',
        story:'Follow a vendor message through the SMTP listener, the gateway’s local quarantine, and onward delivery after an approved release.',
        nodes:[
          ['Vendor mail server','Inbound SMTP','The vendor receives an SMTP 250 response when the company gateway accepts the transaction. Track what the gateway does with the accepted message.'],
          ['Secure Email Gateway','Configured listener on a data interface','The gateway inspects the message, assigns a message ID, and records the applied content filter.','esa-c395-k9'],
          ['Policy quarantine','Held message and approved release','Compare the original Message-ID, sender, recipient, and gateway MID with the independent approval. Release the authorized message only.','secure-email'],
          ['Receiving mail server','Downstream SMTP and mailbox','Confirm that the receiving server accepted the released message and it appeared in the intended inbox.'],
        ],
        lab:'secure-email-quarantine-release',
        reference:'https://www.cisco.com/c/en/us/td/docs/security/esa/esa16-0/user_guide/b_ESA_Admin_Guide_16-0/b_ESA_Admin_Guide_12_1_chapter_011110.html',
      },
      {
        name:'Endpoint policy and event reporting',
        story:'Follow a managed Windows connector through a proxy to its cloud services, and verify its independent internal application path.',
        nodes:[
          ['Managed Windows workstation','Installed Secure Endpoint connector','Compare the current device address, applied policy, and cached policy with the console’s assignment.','secure-endpoint'],
          ['Managed proxy','Scoped source and destination rule','Permit the authorized workstation to reach the required regional cloud hostnames over outbound HTTPS. Verify the applied rule in the proxy logs.'],
          ['Secure Endpoint cloud','Management, policy, and event intake','Confirm a fresh policy update and an event from that connector. Check the internal portal from the endpoint using its separate application path.','secure-endpoint'],
        ],
        lab:'secure-endpoint-connector-restore',
        reference:'https://www.cisco.com/c/en/us/support/docs/security/sourcefire-amp-appliances/118121-technote-sourcefire-00.html',
      },
      {
        name:'XDR incident and endpoint isolation',
        story:'Trace a containment request from correlated evidence to the integrated product that applies it.',
        nodes:[
          ['Cisco XDR incident','Original event and asset identity','Compare the evidence timestamp and the endpoint connector identity with the host identity. Check when the incident IP was reassigned.','xdr'],
          ['Integrated Secure Endpoint action','Verified connector GUID','Submit the approved response, review the worklog, and check the connector’s actual isolation status.','secure-endpoint'],
          ['Finance and Shipping workstations','Application and management checks','The isolated connector can still communicate with the Cisco cloud. Compare ordinary portal requests from the scoped workstation and a neighboring workstation.'],
        ],
        lab:'xdr-scoped-endpoint-containment',
        reference:'https://connect.xdr.security.cisco.com/automation/atomic/cisco-secure-endpoint-isolate-host',
      },
    ],
    supporting:['Secure Email and Web Manager','An M-Series appliance can centralize tracking and quarantine across supported gateways. The illustrated mail ticket uses a local gateway quarantine.','sma-m395-k9'],
  },
  {
    name:'Network automation and change control',
    track:['network-automation','Network automation and change control learning path'],
    flows:[
      {
        name:'CML rehearsal export and replay',
        story:'Follow a verified virtual switch change from its running configuration into an export and through a fresh isolated import.',
        nodes:[
          ['Original lab switch','Running and startup configuration','First prove the working VLAN and save the approved revision to startup. Verify the source before extraction.','iosxe'],
          ['CML Workbench','Stored node configuration','Extract the supported node’s configuration. Confirm the stored bootstrap contains the intended revision.','cml'],
          ['Downloaded topology','YAML and stored bootstrap','Download after extracting the wanted configuration. The topology file carries the virtual nodes and their stored configurations.','cml'],
          ['Fresh test lab','Isolated import','Start a new instance using only internal links. Confirm what it boots with and verify the client-to-server path.','cml'],
        ],
        lab:'cml-reproducible-lab-export',
        reference:'https://developer.cisco.com/docs/modeling-labs/extracting-configurations/',
      },
      {
        name:'Catalyst Center Plug and Play',
        story:'Follow a factory-new switch through the staging network to Catalyst Center, then verify its claim and pilot access port.',
        nodes:[
          ['New Catalyst switch','Provisioning uplink','A supported switch with no startup configuration runs its embedded PnP agent when it can reach the onboarding network.','c9300'],
          ['Staging DHCP and DNS','Option 43 discovery','Provide an approved controller address or name and resolve the intended identity. The HTTPS name must match the server certificate.'],
          ['Catalyst Center appliance','PnP enterprise address','Accepts the device connection. The operator compares the unclaimed serial, reviews site and template variables, then submits the claim.','dn4-hw-apl'],
          ['Provisioned switch','Inventory and user traffic','After the job, compare the inventory entry with the physical device and test a client on the intended access VLAN.','c9300'],
        ],
        lab:'catalyst-center-pnp-branch-switch',
        reference:'https://www.cisco.com/c/en/us/support/docs/cloud-systems-management/catalyst-center/225887-understand-switch-onboarding-through.html',
      },
      {
        name:'IOS XE NETCONF candidate change',
        story:'Follow one automated access-port change from capability discovery through a confirmed trial and a client test.',
        nodes:[
          ['Automation client','NETCONF session','Reads the server’s capabilities and inspects the shared candidate before changing it. Coordinate the lock handoff with the prior session.','iosxe'],
          ['IOS XE candidate datastore','Staged edit and validation','Locks the target configuration and stages the approved edit. Compare the candidate with active running configuration.','iosxe'],
          ['Catalyst switch','Confirmed commit to running','Temporarily applies the change with rollback pending. Test the application before confirming and releasing the locks.','c9300'],
          ['Workstation and service','Independent data-path test','Renew the address and request the approved service. A valid model payload by itself does not prove the service is reachable.'],
        ],
        lab:'iosxe-netconf-candidate-change',
        reference:'https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/prog/configuration/1718/b-1718-programmability-cg/netconf_protocol.html',
      },
      {
        name:'NSO service change and drift',
        story:'Follow one service request from its intended parameters to reviewed commands and the resulting traffic on two managed trunks.',
        nodes:[
          ['Operator','Service model input','Specify the approved service change at the model level and identify any live device changes outside its scope.'],
          ['Crosswork NSO','Service model and configuration database','Compare the live device with its CDB copy before accepting drift. Review both the cached and live service checks.','crosswork-nso'],
          ['Managed switches','Native device changes','Review the output from the device adapter before committing. Verify the expected VLAN lists on both actual trunks.','c9300'],
          ['Monitoring and facilities clients','Independent service tests','Confirm the monitoring VLANs work on both switches and the separate facilities handoff stays reachable.'],
        ],
        lab:'nso-service-drift-change',
        reference:'https://nso-docs.cisco.com/guides/operation-and-usage/operations/lifecycle-operations',
      },
    ],
    supporting:['Appliance hardware access','Catalyst Center appliances have a separate CIMC connection for chassis service and remote console. Inspect it independently of the Enterprise connection used to manage network devices.','dn4-hw-apl'],
  },
  {
    name:'Controller-managed fabrics',
    track:['controller-fabrics','Controller-managed fabrics learning path'],
    flows:[
      {
        name:'SD-Access endpoint registration',
        story:'Trace a managed endpoint from its fabric edge port into the approved virtual network.',
        nodes:[
          ['Catalyst Center','Fabric port assignment','Review the intended data VLAN, IP pool, and authentication template before deploying the port assignment.','catalyst-center'],
          ['Catalyst fabric edge','802.1X, DHCP, and VXLAN','Authorize the session and obtain a lease from the approved pool. Read the virtual network that actually contains the endpoint.','c9300'],
          ['Fabric control plane','LISP EID-to-RLOC mapping','Verify that the endpoint identifier is registered to the correct edge locator in its approved virtual network.','sd-access'],
          ['Remote application','Independent same-VN connection','Test application traffic from the managed endpoint. Confirm an unknown endpoint cannot use that port to obtain the same access.'],
        ],
        lab:'sda-edge-endpoint-registration',
        reference:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/3-3-x/user-guide/cisco-catalyst-center-user-guide-3-3-x/b_cisco_catalyst_center_ug_3_1_x_chapter_01110.html',
      },
      {
        name:'SD-Access Layer 3 handoff',
        story:'Trace a campus application request across a VRF-aware Layer 3 handoff to an external services network.',
        nodes:[
          ['Fabric edge','Source virtual network','The endpoint’s fabric virtual network determines which routing table carries its request to the border.','sd-access'],
          ['Fabric border','Tagged SVI and eBGP','Catalyst Center provisions the handoff for the approved virtual network. Verify the peering in the corresponding VRF.','c9500-48y4c'],
          ['Services peer','Peer subinterface and routing policy','Align the physical-side VLAN tag. Verify the exact service prefix advertised toward the border and the approved client return route in the services table.','c8300-1n1s-4t2x'],
          ['Reporting service','Bidirectional application test','Confirm the reply arrives at the campus client and that neighboring services are excluded from the route policy.'],
        ],
        lab:'sda-campus-l3-handoff',
        reference:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/cisco-validated-solution-profiles/validated-profile-sda-deployment.html',
      },
      {
        name:'Nexus Dashboard network attachment',
        story:'Follow one VXLAN network from the controller’s intended attachments to a live transfer between two Nexus leaves.',
        nodes:[
          ['Nexus Dashboard','Network attachment and preview','Review the pending interface and VNI commands on both intended leaves. Use the deployment scope approved for this network.','ndfc'],
          ['Source leaf','Local access VLAN','Maps the source interface’s Ethernet frames to the shared Layer 2 VNI. Verify the applied port configuration.','nexus9300'],
          ['Destination leaf','Matching VNI and local VLAN','Receives encapsulated traffic and forwards it on the attached interface. The local VLAN can differ from the source leaf’s VLAN.','nexus9300'],
          ['Test workstation','Independent data-path test','Verify the remote endpoint and test the preexisting service after deployment.'],
        ],
        lab:'ndfc-staged-vxlan-attachment',
        reference:'https://www.cisco.com/c/en/us/td/docs/dcn/nd/4x/articles-421/working-with-fabric-segmentation-and-security-vxlan.html',
      },
    ],
    supporting:['Fabric underlay','A routed underlay provides connectivity between fabric nodes. Validate endpoint placement, overlay forwarding, and management independently.','c9500'],
  },
  {
    name:'Wireless',
    story:'Follow a laptop on a centrally switched WLAN. The AP tunnels client traffic to a controller in this example.',
    nodes:[
      ['Laptop','Source','Joins an SSID. Association and authentication must succeed before ordinary client traffic can flow.'],
      ['Access point','Wi-Fi','Receives the wireless frame and sends client data toward the controller over its wired connection.','cw9166'],
      ['Access switch','PoE Ethernet','Powers the AP and carries its traffic into the routed infrastructure. A live Ethernet link does not establish a controller session.','c9300'],
      ['Wireless controller','CAPWAP over IP','Terminates the AP tunnel for this WLAN and places the traffic onto the appropriate client network. Local switching follows a different data path.','c9800'],
      ['Client gateway','Client VLAN','Routes traffic from the wireless client subnet to other networks. DHCP scope and policy need to match the WLAN’s VLAN assignment.','c9500'],
    ],
    supporting:['Authentication','Cisco ISE can act as the RADIUS server for an enterprise WLAN. Identity messages support admission, while client application traffic follows the path above.','ise'],
    reference:'https://www.cisco.com/c/en/us/td/docs/solutions/CVD/Campus/cisco-campus-lan-wlan-design-guide.html',
    lab:'ssid-vlan',
  },
  {
    name:'DNS operations',
    track:['ccna','CCNA practice track'],
    flows:[
      {
        name:'Dual-stack application lookup',
        story:'Follow the CNAME alias to the canonical name, then compare the IPv4 and IPv6 answers clients actually receive.',
        nodes:[
          ['Branch client','DNS and address-family probes','Check both A and AAAA, then test IPv4 and IPv6 separately. One family can connect while the other times out.'],
          ['Caching resolver','Remaining TTL','Read the answer served to the client, then compare it with the authority. The old record can remain cached after the authoritative correction.','series-cloud-systems-management-prime-network-registrar'],
          ['Authoritative DNS','CNAME, A, and AAAA','Update the record where the canonical target’s address is defined. Keep the healthy address family available.','series-cloud-systems-management-prime-network-registrar'],
          ['Portal','Service reachability','Verify the known server addresses and confirm the portal responds using both families.'],
        ],
        lab:'ccna-dns-dual-stack',
        reference:'https://www.cisco.com/c/en/us/td/docs/net_mgmt/prime/network_registrar/11-4/dns/guide/DNS_Guide/DNS_Guide_appendix_01111.html',
      },
      {
        name:'Delegated mail domain',
        story:'Follow an NS referral to a delegated child zone, resolve its mail exchanger, and compare the sender’s reverse and forward names.',
        nodes:[
          ['Parent DNS','NS delegation','Return the intended child authority. Check its answer directly when a resolving client receives a referral to an old server.','series-cloud-systems-management-prime-network-registrar'],
          ['Child DNS','MX and mail exchanger address','Return the exchanger hostname via MX. Resolve that host’s address separately before testing SMTP.','series-cloud-systems-management-prime-network-registrar'],
          ['Reverse DNS','PTR for the sender’s IP','Resolve the relay’s IP to a name, then look up that name’s address. A receiver can compare those results with its view of the sender.','series-cloud-systems-management-prime-network-registrar'],
          ['Test mail receiver','Independent SMTP result','Check inbound delivery and the validation receiver’s outbound delivery policy using fresh DNS lookups.'],
        ],
        lab:'ccna-dns-mail-delegation',
        reference:'https://www.cisco.com/c/en/us/td/docs/net_mgmt/prime/network_registrar/11-4/dns/guide/DNS_Guide/DNS_Guide_chapter_01010.html',
      },
    ],
    supporting:['Lease and DNS link','A DHCP lease can supply a resolver address. Check the actual client lease before deciding where its DNS queries go.','series-cloud-systems-management-prime-network-registrar'],
  },
  {
    name:'Wireless deployment and migration',
    track:['wireless','Wireless access learning path'],
    flows:[
      {
        name:'WPA2-Personal pilot WLAN',
        story:'Follow a client from its pilot WLAN authentication to the policy profile, assigned VLAN, and enrollment portal.',
        nodes:[
          ['Pilot client','Managed pre-shared key','Verify the client authenticates on the expected 5 GHz pilot WLAN. Test addressing separately.'],
          ['Pilot AP','Assigned policy tag','Confirm the intended WLAN is available only on the APs in the pilot scope.','cw9172i'],
          ['Catalyst 9800-L','WLAN and policy profile','The WLAN defines WPA2-Personal security. The policy profile defines VLAN and central switching. The AP’s policy tag maps them together.','c9800-l-c-k9'],
          ['Client gateway','DHCP and application access','Verify the onboarding VLAN’s lease and the enrollment portal. Test the separate corporate WLAN as well.','c9500-48y4c'],
        ],
        lab:'ccna-wlan-personal',
        reference:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/17-18/config-guide/b_wl_17_18_cg/m_config_model.html',
      },
      {
        name:'AireOS to Catalyst 9800 migration',
        story:'Follow an AP from its existing AireOS join path to a staged Catalyst 9800 pilot and verify service after the move.',
        nodes:[
          ['AireOS controller','Existing AP join and WLANs','Inventory the hardware, join path, network interfaces, and WLAN-to-VLAN mapping before changing the pilot AP.','air-ct5520-k9'],
          ['Catalyst 9800-L','New join path and policy','Stage the intended WLAN and policy profiles before redirecting the pilot AP. Check the new controller’s wired port media.','c9800-l-c-k9'],
          ['Pilot AP','Controlled AP move','Check model and release compatibility, then confirm AP registration and the intended client WLAN and VLAN after migration.','catalyst9100'],
          ['Test client','Service and rollback evidence','Run a fresh client test on the pilot and verify the rest of the APs before completing the ticket.'],
        ],
        lab:'wireless-controller-migration',
        reference:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/technical-reference/c9800-best-practices.html',
      },
    ],
    supporting:['Controller comparison','Inspect AireOS network, service, and redundancy connectors, then compare them with the target controller’s hardware guide.','aireos-wlc'],
  },
  {
    name:'Catalyst 9800 wireless operations',
    track:['catalyst9800-operations','Catalyst 9800 wireless operations learning path'],
    flows:[
      {
        name:'Guest mobility and DMZ egress',
        story:'Follow a new guest session from a campus AP through the foreign controller to an anchor in the DMZ.',
        nodes:[
          ['Campus AP','Guest WLAN and AP policy tag','The AP advertises the visitor WLAN and maps it to the guest policy on the foreign controller.','cw9166i'],
          ['Foreign controller','Guest profile and selected mobility peer','After guest authentication, export the client session to the approved anchor. Check the session role even when the mobility peer is up.','cw9800m'],
          ['DMZ anchor','Export Anchor and DMZ guest VLAN','The virtual controller terminates the mobility data tunnel and hands guest traffic to the DMZ network.','c9800cl'],
          ['Guest gateway','DMZ lease, egress, and isolation','Verify addressing and a new public HTTPS session, then confirm that the internal staff service is denied to guests.'],
        ],
        lab:'catalyst9800-guest-anchor',
        reference:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/17-15/config-guide/b_wl_17_15_cg/m_pol_guest_foreign_vewlc.html',
      },
      {
        name:'ISE authorization and per-client VLAN',
        story:'Compare an accepted 802.1X session with the VLAN installed by the controller, then renew the client connection and lease.',
        nodes:[
          ['Pilot AP','WLAN and AP policy tag','Identify the serving AP and use its tag to find the correct pilot policy profile.','cw9166i'],
          ['Catalyst 9800-L','Central switching and AAA Override','The profile provides the default VLAN and determines whether incoming RADIUS attributes can override it.','c9800-l-c-k9'],
          ['Cisco ISE','RADIUS Access-Accept','Inspect the tunnel attributes for the pilot identity and compare with a second accepted client without VLAN attributes.','sns-3715-k9'],
          ['Client gateway','VLAN and lease evidence','After a fresh connection, compare the two leases and application results. The regular client should still use the default VLAN.','c9500-48y4c'],
        ],
        lab:'catalyst9800-aaa-vlan',
        reference:'https://www.cisco.com/c/en/us/support/docs/wireless-mobility/wlan-security/217043-configure-dynamic-vlan-assignment-with-c.html',
      },
      {
        name:'AP Service Pack pilot',
        story:'Follow the selected package from the controller’s bootflash to the AP’s standby image, then check the resulting running image after rejoin.',
        nodes:[
          ['Catalyst 9800-40','Controller install state and site filter','Check the package’s base release and AP image family. Select only the approved pilot site tag.','c9800-40-k9'],
          ['Pilot AP','Predownload, activation, and rejoin','Complete predownload before activation. After reload, confirm the AP rejoins the controller with the intended running image.','cw9166i'],
          ['Adjacent AP','Client service during the reload','Exercise the overlapping 5 GHz radio coverage with a fresh scanner transaction while the pilot AP is reloading.','support-wireless-industrial-wireless-3700-series'],
          ['Reference site','Original image and service','Compare a matched AP in an excluded site tag and verify it retains its running image and client service.','cw9166i'],
        ],
        lab:'catalyst9800-ap-service-pack',
        reference:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/17-15/config-guide/b_wl_17_15_cg/m_smu_ewlc.html',
      },
      {
        name:'Printer discovery with a Bonjour service policy',
        story:'Trace the printer advertisement, the discovery response to a wireless client, and the separate IP path used to print.',
        nodes:[
          ['Wireless client','Discovery query','Compare a fresh printer lookup with a successful IPP request sent directly to the printer address.'],
          ['Catalyst 9800-80','mDNS cache and WLAN policy','Check the learned service record. The wireless policy’s egress service list determines which service responses this WLAN receives.','c9800-80-k9'],
          ['Catalyst 9300','Bonjour service discovery gateway','Learn the wired service advertisements in the services VLAN and exchange records with the controller over the service-routing peer.','c9300-48p'],
          ['Wired services','IPP printer and excluded AirPlay display','Confirm the client discovers and prints to the approved printer. Repeat the checks for the display and the separate WLAN.','c9800-mdns'],
        ],
        lab:'catalyst9800-mdns-discovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/17-15/config-guide/b_wl_17_15_cg/m_conf_la_bonjour_lmode.html',
      },
    ],
    supporting:['Controller connection guide','Compare a hardware controller’s cabling with a 9800-CL virtual deployment. Trace the wireless management, operator, and client paths independently.','c9800'],
  },
  {
    name:'Branch WAN',
    story:'Follow a branch user to an application at a hub over a Catalyst SD-WAN overlay.',
    nodes:[
      ['Branch client','Source','Starts a session to an internal application.'],
      ['Branch switch','Ethernet','Connects the user to the LAN and forwards toward the branch gateway.','c9200'],
      ['Branch WAN edge','Routed handoff','Classifies application traffic and selects an available tunnel according to routing and policy.','c8300'],
      ['Hub WAN edge','Overlay tunnel','Receives the tunneled traffic via a working WAN underlay, removes the overlay encapsulation, and routes toward the hub service network.','c8500'],
      ['Hub application','Service network','Responds using a route back to the branch. Healthy tunnels alone do not guarantee that the application or its return path works.'],
    ],
    supporting:['WAN management','SD-WAN Manager provisions policy and collects operational data. WAN edges forward application traffic across the overlay.','sdwan-manager'],
    reference:'https://www.cisco.com/c/en/us/td/docs/solutions/CVD/SDWAN/cisco-sdwan-design-guide.html',
    lab:'sdwan-sla',
  },
  {
    name:'IOS XE enterprise routing',
    track:['iosxe-enterprise-routing','IOS XE enterprise routing learning path'],
    flows:[
      {
        name:'BGP local preference for one destination',
        story:'Trace an exact prefix match through BGP best-path selection, the forwarding table, and fresh application traffic.',
        nodes:[
          ['Transit neighbors','Established eBGP sessions','Both peers offer the same two prefixes. The Transit A path is shorter in AS hops.'],
          ['Enterprise edge','Neighbor-specific inbound route policy','The edge changes local preference for the application prefix learned from Transit B. A scoped route refresh reevaluates the received paths.','c8500-12x'],
          ['BGP and forwarding','Best path and installed CEF next hop','Check the selected attributes and the operational next hop for both destination prefixes.','iosxe-bgp-path-policy'],
          ['Application client','Fresh application and telemetry sessions','Both requests should succeed. Only the application egress changes to Transit B.'],
        ],
        lab:'iosxe-bgp-local-preference',
        reference:'https://www.cisco.com/c/en/us/support/docs/ip/border-gateway-protocol-bgp/13753-25.html',
      },
      {
        name:'Partner BGP maximum-prefix recovery',
        story:'Identify why a partner session went down, contain excess advertisements, then verify the peer and approved routes after recovery.',
        nodes:[
          ['Partner router','Outbound prefix policy','Compare the exported routes with the agreed prefixes and scope the partner advertisements before recovery.','asr1001-x'],
          ['Enterprise edge','Neighbor-specific maximum-prefix guard','Check the peer failure reason. Keep the approved limit and recover only the affected neighbor.','c8500-12x'],
          ['Control plane','Accepted prefix count and routing state','Read the state of the recovered peer and the separate transit, along with the installed route inventory.','iosxe-bgp-prefix-limit'],
          ['Service clients','Partner and comparison tests','Start fresh sessions to the partner and the reference service to confirm the intended paths.'],
        ],
        lab:'iosxe-bgp-max-prefix',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ip-routing/b-ip-routing/m_irg-max-prefix.html',
      },
      {
        name:'Branch PBR with a tracked service next hop',
        story:'Follow an HTTPS upload through the LAN ingress policy, then trace the same flow during a remote service failure and recovery.',
        nodes:[
          ['Backup client','Approved source, destination, and destination port','Only the backup worker’s upload should be selected. Its status request and the staff browser serve as references.'],
          ['Branch router','Ingress route map on Gi0/0/0','Match the approved backup flow and attach the route map on the interface receiving it.','c8300-1n1s-6t'],
          ['Object tracking','SLA probe on the preferred circuit','A reachable local peer can coexist with an upstream outage. Verify the remote target through that circuit.','iosxe-policy-based-routing'],
          ['Backup service','Preferred path, fallback, and return','Compare new transactions and traffic paths during each replay phase.'],
        ],
        lab:'iosxe-pbr-tracking',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ip-routing/b-ip-routing/m_iri-pbr-mult-track-0.html',
      },
    ],
    supporting:['Execution environment','Autonomous IOS XE applies neighbor or interface policy on the device. Verify both the control-plane state and the path a new flow takes.','iosxe'],
  },
  {
    name:'Catalyst SD-WAN roles',
    flows:[
      {
        name:'Join the fabric and provision an edge',
        story:'Follow a new router from its first WAN connection through fabric admission, discovery, and management. Each step can succeed or fail independently.',
        nodes:[
          ['Branch WAN edge','Bootstrap transport in VPN 0','Identify the physical WAN port and verify that the edge can reach its assigned Validator.','c8300-1n1s-4t2x'],
          ['SD-WAN Validator','Fabric admission and control component discovery','Confirm the enrolled device identity and discover the assigned Manager and Controllers.','sdwan-validator'],
          ['SD-WAN Manager','Configuration and monitoring','Verify the managed device and which configuration is deployed. Review the result on the intended edge.','sdwan-manager'],
          ['SD-WAN Controller','OMP neighbor and route exchange','Once admitted, the edge establishes its OMP adjacency. Follow the route to confirm what is advertised or learned.','sdwan-controller'],
        ],
        lab:'secure-sdwan-validated-cutover',
        reference:'https://www.cisco.com/c/en/us/td/docs/solutions/CVD/SDWAN/cisco-sdwan-design-guide.html',
      },
      {
        name:'Publish a route and transport locator',
        story:'Follow a service prefix from the edge where it originates, through an OMP advertisement, to the receiving edge’s routing table.',
        nodes:[
          ['Hub WAN edge','Local service VRF and OMP advertisement','Verify that the source prefix is present in the intended service VRF before looking for its OMP advertisement.','c8500-12x'],
          ['SD-WAN Controller','OMP routes and centralized control policy','Check the VPN, prefix, site scope, and advertised transport locator after policy.','sdwan-controller'],
          ['Branch WAN edge','Received route and forwarding context','Compare OMP route state with the corresponding service routing table and selected data tunnel.','support-router-iosxe-sdwan'],
        ],
        lab:'sdwan-omp-prefix-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/solutions/CVD/SDWAN/cisco-sdwan-design-guide.html',
      },
      {
        name:'Forward and observe application traffic',
        story:'Follow a user packet through the edge-to-edge data path, then follow operational measurements to the separate management and analytics views.',
        nodes:[
          ['Branch edge','Service-side VRF and tunnel selection','Confirm the gateway and service routing table that selected the overlay path.','c8300-1n1s-4t2x'],
          ['Hub edge','Data tunnel terminates at the peer','Match the selected transport and VPN to the observed application path. Check the response through its own routing context.','c8500-12x'],
          ['SD-WAN Manager','Device monitoring and collection','Identify which site, transport, and measurement window the observations cover.','sdwan-manager'],
          ['SD-WAN Analytics','Application and path trends','Compare measured loss, latency, and jitter with the reported time and site. Verify current service separately.','sdwan-analytics'],
        ],
        lab:'sdwan-sla',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/configuration/vAnalytics/vAnalytics-book/vAnalytics.html',
      },
    ],
    supporting:['Virtual edge option','A Catalyst 8000V uses virtual NICs for the transport and service attachments. Follow the hosting network as well as the overlay.','c8000v'],
  },
  {
    name:'Catalyst SD-WAN overlay operations',
    track:['sdwan-overlay','Catalyst SD-WAN overlay operations learning path'],
    flows:[
      {
        name:'Recover a missing OMP prefix',
        story:'Trace the application route from the hub’s service routing table to the branch. Use the existing control sessions and tunnels to narrow the fault to policy.',
        nodes:[
          ['Hub WAN edge','Service VRF and originating OMP route','Confirm the application prefix is locally reachable and that the hub advertises it in the intended VPN.','c8500-12x'],
          ['SD-WAN Controller','Learned routes and outbound policy scope','Compare what the Controller received with its advertisements to the branch site list. Use an exact match for the required prefix in its VPN.','sdwan-controller'],
          ['Branch WAN edge','Received OMP route and installed service route','Verify the selected route in OMP and the destination VRF. Test the affected and reference app and check the excluded segments.','c8300-1n1s-4t2x'],
        ],
        lab:'sdwan-omp-prefix-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/command/iosxe/qualified-cli-command-reference-guide/m-troubleshooting-commands.html',
      },
      {
        name:'Restore a standby transport tunnel',
        story:'Compare the backup handoff, local transport locator, and hub advertisement. Prove that a new request actually uses the recovered path during the fault replay.',
        nodes:[
          ['Branch WAN edge','Secondary Ethernet handoff and restricted color','Read carrier and local TLOC properties. Stage the supported tunnel color on the authorized transport and commit the change.','c8300-1n1s-4t2x'],
          ['Hub WAN edge','Matching advertised TLOC and BFD peer','Confirm the peer advertises the intended color and that the operational backup BFD session comes up.','c8500-12x'],
          ['Branch application client','Fresh HTTPS probe with observed path','Temporarily isolate the primary data path, read the control and tunnel state, and check the new request uses the backup. Restore and verify the primary.'],
        ],
        lab:'sdwan-tloc-bfd-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/solutions/CVD/SDWAN/cisco-sdwan-design-guide.html',
      },
      {
        name:'Replace an optical module on a classic vEdge',
        story:'Follow a carrier fiber into the vEdge SFP cage. Compare the transmitter and receiver readings, then check how the recovered optical path affects control and data traffic.',
        nodes:[
          ['Classic vEdge 1000','Fixed 1 GbE SFP cage ge0/5','Confirm the port’s admin state, read the optic inventory and transmitter alarm, and keep the active Internet transport connected.','vedge-1000-ac-k9'],
          ['Carrier patch','Duplex LC single-mode fiber and matched LX spare','Unplug the optical lead before removing the module. Match the spare to the carrier wavelength and media before reconnecting.'],
          ['SD-WAN Controller and hub','Separate control and BFD over each transport','Use native vEdge diagnostics to verify the carrier’s control and data sessions alongside the Internet path.','sdwan-controller'],
          ['Warehouse test client','New carrier request and Internet reference','Submit a new request over each authorized path after the swap. Repeat the independent Internet test with the old module removed.'],
        ],
        lab:'vedge-transport-fiber',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/vedge/hardware/vEdge-routers-hardware-installation-guide/vEdge-routers-hardware-installation-guide_chapter_0100.html',
      },
      {
        name:'Share a local service between two VPNs',
        story:'Follow the request and response in separate service routing tables. The hub imports only the approved portal and staff return routes.',
        nodes:[
          ['Staff VPN 10','Destination route to the shared portal','Check the staff table for the portal host route. Confirm the adjacent admin route stays outside the import.'],
          ['Site WAN edge','Two directional static route imports','Apply the prepared route policies through Manager, then compare the installed routes in both local VRFs.','support-router-iosxe-sdwan'],
          ['Shared services VPN 20','Return route and local reference','Verify the staff training subnet is present as the return route and the portal still responds inside its own VPN.'],
          ['Guest VPN 30','Independent table and negative probe','Verify guest still lacks the portal route and cannot make the same request.'],
        ],
        lab:'sdwan-service-vpn-sharing',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/configuration/routing/ios-xe-17/routing-configuration-guide-17-x/route-leaking-between-vpns-ref/configure-route-leaking.html',
      },
      {
        name:'Deploy and reverse a pilot-only device value',
        story:'Follow a single device-specific input from the saved Configuration Group value through preview and deployment, then restore and redeploy the previous value.',
        nodes:[
          ['SD-WAN Manager','Configuration Group and device variable','Confirm the selected device and inspect the rendered CLI difference before submitting a deployment.','sdwan-manager'],
          ['Pilot branch','Running service interface and overlay state','Verify the applied description and current control, data, and service route state. Repeat after restoring the old value.','c8200-1n-4t'],
          ['Reference branch','Same group with its own values','Read the comparison branch’s live interface and repeat a reference inventory transaction.','c8200-1n-4t'],
          ['Pilot client','Fresh inventory request','Run a new service check after each deployment while validating the Manager task result separately.'],
        ],
        lab:'sdwan-config-group-pilot',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/sdwan/configuration/config-groups/configuration-group-guide/using-configuration-groups.html',
      },
    ],
    supporting:['Application observations over time','Compare fresh device and client evidence with the relevant site and measurement window in SD-WAN Analytics.','sdwan-analytics'],
  },
  {
    name:'Secure branch WAN',
    track:['secure-branch','Secure branch WAN learning path'],
    flows:[
      {
        name:'5G backup for essential service',
        story:'Follow an order request after the branch’s wired ISP stops forwarding upstream but its Ethernet handoff stays up.',
        nodes:[
          ['Order terminal','Branch LAN','Sends transactions to the order service through its WAN gateway.'],
          ['Branch Secure Router','Tracked WAN exit','Detects loss of upstream reachability and uses the cellular path for the allowed application. Check which traffic is eligible before simulating the failure.','secure8200'],
          ['Catalyst Cellular Gateway','Ethernet to 5G','Presents the carrier connection to the WAN router over Ethernet. Install the gateway where the serving signal is usable.','cg522-e'],
          ['Order service','Internet or hosted service','Verify a real application response over the backup. After restoring the wired path, check whether the session uses the primary again.'],
        ],
        lab:'secure-branch-5g-essential',
        reference:'https://www.cisco.com/c/en/us/support/docs/routers/catalyst-cellular-gateways/222733-configure-day-zero-cellular-gateway-522.html',
      },
      {
        name:'SD-WAN control and pilot cutover',
        story:'Trace onboarding from the candidate edge through its transport VPN. Separately verify traffic from a pilot client over the overlay.',
        nodes:[
          ['Candidate Secure Router','Identity and trust','Confirm the intended controller mode, device authorization, and approved trust before adding branch traffic.','secure8300'],
          ['WAN transport','VPN 0','Provides reachability to the control components. The underlay and the user’s service VPN have separate routing roles.'],
          ['SD-WAN control components','Authenticated control sessions','Check the validator, Controller, and Manager connections required by the deployment before cutting over a pilot.','sdwan-manager'],
        ],
        lab:'secure-sdwan-validated-cutover',
      },
      {
        name:'Inspected Internet breakout',
        story:'Follow staff HTTPS traffic through the local ISP when the inspected exit is healthy. Payment traffic goes through the inspected hub.',
        nodes:[
          ['Staff client','Service VPN 10','Enters the branch router in the service VPN eligible for direct Internet access.'],
          ['Branch Secure Router','Scoped NAT policy','Matches the staff VPN, inspects the session, and uses the local transport’s NAT exit while its tracker reports reachability.','secure8300'],
          ['Local provider','Internet handoff','Carries the translated traffic. A carrier-up handoff can still lose upstream reachability.'],
          ['Public application','HTTPS','Returns through the chosen NAT exit. When the local path fails, replay the application through the inspected hub and check the egress.'],
        ],
        lab:'secure-branch-scoped-breakout',
        reference:'https://www.cisco.com/c/en/us/support/docs/routers/xe-sd-wan-routers/222299-configure-and-verify-dia-nat-tracker-and.html',
      },
    ],
    supporting:['WAN hub','The hub terminates overlay tunnels and routes traffic toward enterprise services. Its inspected Internet exit can serve payment traffic and approved staff fallback.','secure8500'],
    reference:'https://www.cisco.com/c/en/us/td/docs/solutions/CVD/SDWAN/cisco-sdwan-design-guide.html',
    lab:'secure-sdwan-validated-cutover',
  },
  {
    name:'Secure Firewall perimeter and VPN operations',
    track:['secure-firewall-perimeter','Secure Firewall perimeter and VPN operations learning path'],
    flows:[
      {
        name:'Correct remote-access VPN authorization',
        story:'Follow a successful Secure Client login through the RADIUS decision to the firewall’s applied session group.',
        nodes:[
          ['Pilot Secure Client','Existing connection profile and authentication','Connect with the approved profile. Record which applications and routes the session actually permits.','secure-client'],
          ['ISE policy service','RADIUS Class authorization result','Compare the pilot rule and the exact group name returned in the latest successful authorization. Keep the separate comparison identity scoped.','ise'],
          ['Threat Defense headend','Applied group policy for the current session','Compare the RADIUS result with the group shown in the session table. Reconnect the pilot session to obtain a fresh authorization after the change.','fpr3130'],
          ['Operations portal and comparison client','Fresh authorized and denied traffic','Verify the pilot reaches the operations application while management and comparison access remain restricted.'],
        ],
        lab:'secure-firewall-vpn-authorization',
        reference:'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/management-center/device-config/760/management-center-device-config-76/secure-connections-remote-access.html',
      },
      {
        name:'Recover a return route over an established VTI',
        story:'Trace the original request through an established site-to-site tunnel, then follow its reply in the remote firewall’s virtual router.',
        nodes:[
          ['Branch firewall','Existing route-based VPN','Inspect the branch path and the already-established IKE and IPsec state. Start a fresh request to the remote application.','csf1230'],
          ['Remote firewall','Static VTI and service routing context','Compare the received packet with the return route in the affected virtual router. Verify the specific prefix and the branch’s tunnel-side next hop.','fpr3130'],
          ['Firewall Management Center','Preview and selective routing deployment','Preview the single approved return route on the intended device. Confirm the deployment job and the resulting routing table.','fmc1800-k9'],
          ['Orders and comparison client','New request, reply, and preserved office route','Test a new session in both directions. Verify the established tunnel and the separate office application path.'],
        ],
        lab:'secure-firewall-vti-return',
        reference:'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/management-center/device-config/760/management-center-device-config-76/secure-connections-s2s.html',
      },
      {
        name:'Restore the dedicated firewall state link',
        story:'Follow the peer heartbeat and connection replication over separate links, then prove what happens to a running transfer during an approved role change.',
        nodes:[
          ['Active and standby firewalls','Separate control and state interfaces','Verify the existing control link. Trace the parked state lead and reconnect it to the assigned standby interface.','fpr3130'],
          ['Test upload','Established eligible TCP connection','Start the upload, record its tuple and confirm a copy exists in the standby peer’s connection state.'],
          ['Firewall Management Center','Switch Active Peer','Change the active peer during the controlled rehearsal. Inspect the resulting roles, the existing upload, and a separate new request.','fmc1800-k9'],
          ['Restored pair','Original active role and synchronized state','Return the primary to active and verify both peer roles, the state link, and a fresh application request.','secure-firewall-ha'],
        ],
        lab:'secure-firewall-state-link',
        reference:'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/management-center/device-config/760/management-center-device-config-76/ha-scale-high-availability.html',
      },
      {
        name:'Migrate a standalone ASA to Threat Defense',
        story:'Follow the source policy through parsing, review, and deployment. Rehearse the production patch in both directions before leaving the replacement active.',
        nodes:[
          ['ASA 5508-X','Current inside and outside interfaces','Record the expected HTTPS and PAT outcome, denied connection and log destination. Keep the source ready for fallback.','asa5508-k9'],
          ['Migration Tool','Reports, mapping, and validation','Review unsupported items and interface mappings. Push the validated candidate to Management Center.','series-security-secure-firewall-migration-tool'],
          ['Threat Defense replacement','Approved manual logging and isolated deployment','Apply the missed inside syslog setting, deploy, and trace both leads to their intended mapped zones.','fpr3130'],
          ['Test client and log collector','Fresh HTTPS, denial, and event evidence','Repeat the same probes and compare the event on the target, during an ASA rollback, and after returning to the target.'],
        ],
        lab:'secure-firewall-asa-migration',
        reference:'https://www.cisco.com/c/en/us/td/docs/security/firepower/migration-tool/migration-guide/ASA2FTD-with-FP-Migration-Tool/m-asa-to-threat-defense-migration-workflow.html',
      },
    ],
    supporting:['Management and forwarding roles','Use the Manager to inspect and deploy policy, then trace packets and authorization at the Threat Defense device.','support-security-firepower-ngfw'],
  },
  {
    name:'Firewall operations',
    track:['firewall-operations','Firewall operations learning path'],
    flows:[
      {
        name:'Dedicated firewall management',
        story:'Follow policy and event traffic over a dedicated management connection while the branch application continues to pass through the firewall data interfaces.',
        nodes:[
          ['Branch Secure Firewall','Dedicated RJ-45 management','The registered Threat Defense device initiates the management connection from the secured operations VLAN in this example.','csf220'],
          ['Operations switch','Management routing and ACL','The approved path permits TCP 8305 to the registered peer. Compare the session status with a basic ping.','c9300'],
          ['Firewall Management Center','Policy deployment and events','Send the pending revision to the registered firewall. Verify the job result and a new connection event from that appliance.','fmc1800-k9'],
        ],
        lab:'secure-firewall-management-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/management-center/device-config/740/management-center-device-config-74/get-started-device-registration.html',
      },
      {
        name:'Access rule and intrusion action',
        story:'Trace an approved import connection through both policy decisions and correlate its outcome with the event seen by the operator.',
        nodes:[
          ['Import job runner','Approved source network','Opens an HTTP transfer to the authorized importer. A session can establish before the inspection engine examines its content.'],
          ['Secure Firewall 3130','Access rule and inline Snort policy','An access rule can allow a connection while its assigned intrusion policy blocks matching content. Isolate the intended application scope when tuning a rule.','fpr3130'],
          ['Importer','Completed application transfer','Verify the transfer can finish under the reviewed policy, then test the separate flow that still requires blocking.'],
          ['Firewall Management Center','Intrusion event view','Correlate the rule and action with the application sample. Verify both the intended alert and the separate block event.','fmc'],
        ],
        lab:'secure-firewall-scoped-intrusion-tuning',
        reference:'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/management-center/device-config/100/management-center-device-config-10-0/access-intrusion.html',
      },
      {
        name:'Firepower 9300 data path',
        story:'Follow a production flow through a Firepower 9300 chassis and its assigned Threat Defense logical device.',
        nodes:[
          ['Production switch','Spanned data EtherChannel','Sends traffic toward the firewall cluster over the production bundle. Check which members actually collect and distribute frames.','nexus9300'],
          ['Firepower 9300 chassis','Assigned front-panel interface','A fixed Supervisor port or an installed network module connects the chassis fabric to the adjacent switches.','fpr-c9300-ac'],
          ['Security module','Internal chassis fabric','The SM-40 runs the firewall application. FXOS connects its logical interfaces to the allocated chassis ports.','fpr9k-sm-40'],
          ['Protected service','End-to-end workload','Check application response and flow ownership under load after the maintenance change.'],
        ],
        lab:'secure-firewall-cluster-rejoin',
        reference:'https://www.cisco.com/c/en/us/td/docs/security/firepower/9300/hw/guide/b_install_guide_9300/b_install_guide_9300_chapter_01.html',
      },
      {
        name:'Cluster control link',
        story:'Follow inter-member traffic between device-local control bundles on an isolated Layer 2 network.',
        nodes:[
          ['First Firepower 9300','100 GbE control link','The configured CCL member uses a chassis network module port. It can carry cluster state and redirected flow traffic.','fpr9k-nm-2x100g'],
          ['CCL switch','Dedicated network and jumbo profile','Confirm the intended port channel and sufficient MTU. A lit link or joined member can still fail the full-size CCL probe.','nexus9300'],
          ['Returning Firepower 9300','Device-local CCL bundle','Verify the node status and full-size reachability after reconnecting. Check the public-facing and protected network bundles separately.','fpr-c9300-ac'],
        ],
        lab:'secure-firewall-cluster-rejoin',
        reference:'https://www.cisco.com/c/en/us/td/docs/security/firepower/fxos/clustering/ftd-4100-9300-cluster.html',
      },
    ],
    supporting:['Secure Firewall 6100','High-capacity boundaries can use fixed optical ports or supported network modules. Check the exact 6100 model and its supported firewall software before choosing the management workflow.','sf6100'],
  },
  {
    name:'Meraki branch',
    track:['meraki','Meraki branches learning path'],
    flows:[
      {
        name:'Private application',
        story:'Follow a staff request to an application behind an Auto VPN hub. In this example the branch uses split tunneling.',
        nodes:[
          ['Branch workstation','Staff VLAN','Sends the private destination to its default gateway.'],
          ['Branch switch','Tagged uplink','Carries staff Ethernet frames on the assigned VLAN toward the MX.','ms130-24p'],
          ['Branch MX','Auto VPN spoke','Matches the advertised private prefix and sends the traffic over the overlay to the hub.','mx95'],
          ['Hub MX','Auto VPN hub','Receives the VPN traffic and forwards it towards the private application. The hub and application network also need a path back to the branch subnet.','mx250'],
          ['Private application','Hub service network','Accepts the request and returns it through its configured gateway. Test both directions across the whole path.'],
        ],
        lab:'meraki-auto-vpn-subnets',
        reference:'https://documentation.meraki.com/SASE_and_SD-WAN/MX/Design_and_Configure/Configuration_Guides/Site-to-site_VPN/Site-to-Site_VPN_Settings',
      },
      {
        name:'Guest Internet',
        story:'Follow a guest Wi-Fi request through the branch’s local Internet gateway. The guest network stays local and uses its own firewall policy.',
        nodes:[
          ['Guest client','Guest SSID','Uses a guest address and the gateway assigned for that segment.'],
          ['Access point','Wireless bridge','Bridges guest traffic to its assigned wired VLAN. An association only proves the wireless leg is up.','meraki-mr'],
          ['Branch switch','Guest VLAN','Carries guest frames to the MX on its uplink. Verify the VLAN is present on the AP link and the uplink.','ms130-24p'],
          ['Branch MX','Local firewall and NAT','Applies the guest firewall rules and forwards permitted Internet traffic on the local WAN. Verify denial toward the staff subnet separately.','mx95'],
          ['Internet service','Provider path','Receives the request through the branch provider and returns it to the MX’s translated address.'],
        ],
        lab:'small-office-managed-uplink',
      },
      {
        name:'Dashboard management',
        story:'Follow configuration and telemetry between a branch switch and the Meraki cloud.',
        nodes:[
          ['Branch switch','Management VLAN','Uses its management address, resolver and default gateway to reach the cloud. Local traffic continues under the last active configuration during a cloud connectivity loss.','ms130-24p'],
          ['Branch MX','Management egress','Permits the required management connections under site policy. Inspect DNS and cloud-session reachability independently.','mx95'],
          ['Meraki Dashboard','Cloud management','Shows device status and distributes configuration. Use it with local checks to confirm a change reached the device.','dashboard'],
        ],
        lab:'meraki-cloud-management-path',
        reference:'https://documentation.meraki.com/Platform_Management/Dashboard_Administration/Design_and_Configure/Architectures_and_Best_Practices/Cisco_Meraki_Best_Practice_Design/Meraki_Cloud_Architecture',
      },
    ],
    supporting:['Secondary WAN','An MG can present cellular service as a wired uplink to an MX. Confirm application and VPN behavior on the alternate provider before relying on it.','mg51'],
    reference:'https://documentation.meraki.com/Platform_Management/Dashboard_Administration/Design_and_Configure/Architectures_and_Best_Practices/Cisco_Meraki_Best_Practice_Design/Meraki_Cloud_Architecture',
    lab:'meraki-branch-sizing',
  },
  {
    name:'Camera and sensor operations',
    track:['physical-monitoring','Camera and sensor operations learning path'],
    flows:[
      {
        name:'Direct LAN video',
        story:'Follow the media path for an authorized on-site browser. The camera and Dashboard keep their own management connection.',
        nodes:[
          ['Operations browser','Direct-stream hostname','Resolves the generated camera hostname to a private address after authenticating in Dashboard.'],
          ['Site security gateway','Inter-VLAN HTTPS policy','Allows the approved browser to reach the camera on TCP 443. The guest segment has no camera path.','mx'],
          ['Meraki MV camera','Powered Ethernet','Sends the video to the authorized browser over the LAN. Check the stream indicator to confirm the path.','mv13-hw'],
        ],
        lab:'meraki-mv-direct-stream',
        reference:'https://documentation.meraki.com/IoT/MV_-_Smart_Cameras/Operate_and_Maintain/Viewing_Video/Video_Streaming',
      },
      {
        name:'Remote proxy video',
        story:'Follow an authorized browser that has no route to the private camera network.',
        nodes:[
          ['Remote browser','Authorized Dashboard session','Requests the camera through its cloud access role. The browser has no direct route to the camera address.'],
          ['Meraki cloud','Cloud proxy stream','Relays the video between the camera and the remote browser. The site WAN carries that media.','dashboard'],
          ['Meraki MV camera','Existing outbound cloud path','Serves the video over its approved cloud connection. Verify outbound reachability and camera permission independently.','mv13-hw'],
        ],
        lab:'meraki-mv-direct-stream',
        reference:'https://documentation.meraki.com/IoT/MV_-_Smart_Cameras/Operate_and_Maintain/Viewing_Video/Video_Streaming',
      },
      {
        name:'Edge recording and cloud backfill',
        story:'Compare two recording sources after a 45-minute WAN outage while the camera keeps its independent power.',
        nodes:[
          ['Camera access switch','Independent PoE+','Supplies camera power even when the WAN rack is down. A common feed could cut both services.','ms130'],
          ['Meraki MV63','On-camera storage','Continues continuous recording during WAN isolation when it remains powered. Early and late samples can both remain on the camera.','mv63-hw'],
          ['Restored WAN','Archive upload resumes','Carries the buffered archive video after reconnection. For the cloud backup, the camera caches only the final 30 minutes of the outage.','mx'],
          ['Cloud Archive','Separately licensed recording copy','Contains the backfilled late sample. Compare it with the earlier sample kept on the camera.','mv-cloud-archive'],
        ],
        lab:'meraki-mv-archive-outage',
        reference:'https://documentation.meraki.com/IoT/MV_-_Smart_Cameras/Design_and_Configure/Initial_Configuration/MV_Cloud_Archive',
      },
      {
        name:'Leak detection and notification',
        story:'Follow a wet reading from its wired cable through a BLE gateway to an after-hours facilities alert.',
        nodes:[
          ['Detection cable','Wired accessory','Detects water contact. One compatible detection cable or spot cradle is connected to the MT12.'],
          ['Meraki MT12','Battery power and BLE','Reads the cable and reports wet or dry by Bluetooth Low Energy.','mt12-hw'],
          ['Meraki MR gateway','BLE to cloud network','Receives the reading and sends it to Dashboard. It continues providing the existing Wi-Fi service.','meraki-mr'],
          ['Meraki Dashboard','Sensor events and scheduled alert','Records the wet reading. The configured alert profile separately determines who receives a notification and when.','dashboard'],
        ],
        lab:'meraki-mt12-leak-alert',
        reference:'https://documentation.meraki.com/IoT/MT_-_Sensors/Design_and_Configure/Sensor_Alert_Profiles',
      },
      {
        name:'MQTT count telemetry',
        story:'Follow aggregate camera counts from the device to a subscribed application through a private MQTT broker.',
        nodes:[
          ['Meraki MV33','Analytics source','Counts objects in the test view. It can have working analytics before any data has reached a broker.','mv33-hw'],
          ['MV Sense publisher','Outbound TLS session','Publishes supported camera topics to the configured broker. Verify the certificate and hostname and scope the connection.','mv-sense'],
          ['Private broker','Topic authorization','Accepts the camera feed and grants the application only the approved aggregate count topic.'],
          ['Occupancy display','Authorized subscription','Receives a fresh count message. Confirm the same app identity is denied raw detections and other camera topics.'],
        ],
        lab:'meraki-mv-sense-counts',
        reference:'https://developer.cisco.com/meraki/mv-sense/mqtt/',
      },
    ],
    supporting:['Separate management path','Meraki Dashboard reports camera and gateway health and applies user and alert policy. Verify the media, sensor, or MQTT path used by the workflow itself.','dashboard'],
    reference:'https://documentation.meraki.com/IoT/MV_-_Smart_Cameras',
    lab:'meraki-mv-direct-stream',
  },
  {
    name:'Data center',
    story:'Follow traffic between workloads on different leaves of a VXLAN fabric.',
    nodes:[
      ['Source workload','Source','Sends an Ethernet frame into the host’s network adapter.','ucs-c220'],
      ['Source leaf','Server Ethernet','Classifies the source network and encapsulates the traffic in VXLAN when the destination is on another VTEP.','nexus9300'],
      ['Spine','Routed fabric link','Forwards the outer IP packet toward the destination leaf. It does not need to terminate the workload VLAN for this path.','nexus9500'],
      ['Destination leaf','VXLAN tunnel','Removes the encapsulation, then delivers traffic toward the destination network or host.','nexus9300'],
      ['Destination workload','Server Ethernet','Consumes the original traffic. Reachability depends on both the routed underlay and the overlay mapping.','ucs-c240'],
    ],
    supporting:['Fabric operations','Nexus Dashboard provides supported fabric management and visibility. It is a separate operational service.','nexus-dashboard'],
    reference:'https://www.cisco.com/c/en/us/support/docs/switches/nexus-9000-series-switches/118978-config-vxlan-00.html',
    lab:'vxlan-vni',
  },
  {
    name:'Cisco ACI external routing',
    track:['aci-external-routing','Cisco ACI external routing learning path'],
    flows:[
      {
        name:'Commission a routed-port eBGP L3Out',
        story:'Follow the approved routed interface from APIC’s node and port profiles to the physical border leaf and its ASR peer.',
        nodes:[
          ['Cisco APIC','Tenant VRF, node profile, and routed port','Bind the reserved leaf, untagged interface, and eBGP peer. Review the external EPG and its consumed contract.','apic-server-m4'],
          ['Nexus border leaf','Eth1/47 and optical patch point','Move the parked duplex lead to the assigned port. Verify carrier, the peer state, and the learned route.','n9k-c93180yc-fx3'],
          ['ASR partner router','Routed handoff and external BGP','Compare adjacency and the learned tenant application prefix at the far end.','asr1001-x'],
          ['Application and reference','HTTPS permit, TCP/22 denial, and monitoring','Test fresh traffic under the intended contract and confirm that the existing monitoring handoff still works.'],
        ],
        lab:'aci-l3out-bgp-bringup',
        reference:'https://www.cisco.com/c/en/us/td/docs/dcn/aci/apic/6x/l3-configuration/cisco-apic-layer-3-networking-configuration-guide-63x/routed-connectivity-to-external-nets-layer3-config-63x.html',
      },
      {
        name:'Recover a missing tenant return route',
        story:'Trace a bridge-domain subnet from APIC to the border leaf export list and the external router’s installed return route.',
        nodes:[
          ['Cisco APIC','Advertised Externally scope and BD association','Verify the bridge domain already references the correct L3Out. Change the approved subnet’s scope and preserve the private subnet.','apic-server-l4'],
          ['Nexus border leaf','Local route and advertised prefix','Read the tenant routing table and what this leaf actually sends to the external BGP peer.','n9k-c93180yc-fx3'],
          ['ASR external peer','Established adjacency and installed return path','Look for the client prefix in received routes and the forwarding table. Confirm that the existing export remains and the private subnet stays absent.','asr1001-x'],
          ['Tenant client and partner service','Fresh round trip','Start a new application request and use the partner capture to verify the response returns through the L3Out.'],
        ],
        lab:'aci-l3out-return-route',
        reference:'https://www.cisco.com/c/en/us/solutions/collateral/data-center-virtualization/application-centric-infrastructure/guide-c07-743150.html',
      },
      {
        name:'Classify one external client and permit HTTPS',
        story:'Follow two clients that arrive through the same routed connection but should have different application access.',
        nodes:[
          ['External router','One announced network has two test clients','Verify the shared BGP route and return prefix. The classification will be more specific than the route.','asr1001-x'],
          ['APIC external EPG','Longest matching subnet in the tenant VRF','Classify the approved host in the intended external EPG. Set the existing HTTPS contract’s consumer relationship.','aci-external-epg'],
          ['ACI border leaf','Installed zoning rule','Compare the source and destination EPG class IDs with the installed filter and its VRF scope.','n9k-c93180yc-fx3'],
          ['WEB application','Fresh approved and denied sessions','Run the same HTTPS request from both external clients and compare the policy outcomes.'],
        ],
        lab:'aci-l3out-external-epg',
        reference:'https://www.cisco.com/c/en/us/products/collateral/networking/cloud-networking/application-centric-infrastructure/contract-guide.html',
      },
      {
        name:'Share an external DNS service across VRFs',
        story:'Follow one resolver host route from the Services VRF into Apps and trace the return route back to the app client.',
        nodes:[
          ['Services L3Out','Learned external resolver route','Confirm the resolver is already reachable in its own VRF. Check that an adjacent admin endpoint stays out of the Apps route table.','n9k-c93180yc-fx3'],
          ['Shared L3Out policy','Route import and shared security classification','Use the exact resolver host’s scopes and the existing tenant DNS contract to link the two approved EPGs.','aci-shared-l3out'],
          ['External service router','Return advertisement for the client bridge domain','Verify the App subnet is shared and advertised through the L3Out so that the external resolver’s reply can return.','asr1001-x'],
          ['Apps and Guest VRFs','Authorized response and excluded paths','Run a new DNS query from Apps and Guest. Check that the adjacent admin endpoint stays in Services.'],
        ],
        lab:'aci-shared-l3out-dns',
        reference:'https://www.cisco.com/c/en/us/td/docs/dcn/aci/apic/6x/l3-configuration/cisco-apic-layer-3-networking-configuration-guide-62x/g_shared_l3out/inter-vrf-route-leaking-between-layer-3-Outs.html',
      },
    ],
    supporting:['Controller connection paths','Inspect APIC’s leaf-facing links, controller administration connections, and independent Cisco IMC management.','apic-server-g5'],
  },
  {
    name:'Hyperfabric and N9100 fabrics',
    track:['hyperfabric-and-n9100','Hyperfabric and N9100 operations learning path'],
    flows:[
      {
        name:'Bring up a 100G fabric secondary',
        story:'Follow a new secondary from independent management into the live fabric, then trace its cloud and workload traffic through the expected peer.',
        nodes:[
          ['Nexus Hyperfabric cloud','Claimed device and blueprint bind','Claim the hardware, bind it to the pilot position, and review the change before pushing.','hyperfabric-device-onboarding'],
          ['Secondary HF6100-32D','Copper management and front QSFP-DD peer','Use independent management to apply the approved 100G Fabric role. Verify the live peer and application before returning the temporary cable.','hf6100-32d'],
          ['Primary HF6100-60L4D','Existing cloud exit and 100G peer','Confirm the link uses the assigned QSFP-DD port on each side. Read the secondary’s current cloud path through the primary.','hf6100-60l4d'],
          ['Pilot and reference services','Independent application observations','Run a new request behind the secondary and compare the existing workload on the primary.'],
        ],
        lab:'hyperfabric-secondary-100g',
        reference:'https://www.cisco.com/c/en/us/td/docs/dcn/hyperfabric/software/cisco-nexus-hyperfabric-bringing-up-100g-fabric-non-seed-switches.html',
      },
      {
        name:'Keep the 25G neighbor while adding a 50G host',
        story:'Trace the new storage worker to an independent SFP56 socket and verify the existing telemetry endpoint’s speed before pushing.',
        nodes:[
          ['Storage worker','Qualified 50 GbE NIC and duplex patch','Read the expected operating rate and find its current switch socket.'],
          ['HF6100-60L4D host ports','Paired group and separate bottom-row socket','The two ports in the group share a speed. The separate position can run at the intended host rate.','hf6100-60l4d'],
          ['Hyperfabric running and draft views','Review the affected sockets before pushing','Confirm the pending Host role and speed apply only to the reserved socket.','hyperfabric-port-roles'],
          ['Storage and telemetry','Verify two live application paths','Run a new worker transfer and confirm the original telemetry server still works at 25 GbE.'],
        ],
        lab:'hyperfabric-access-port-group',
        reference:'https://www.cisco.com/c/en/us/td/docs/dcn/hyperfabric/software/cisco-nexus-hyperfabric-configure-switches.html',
      },
      {
        name:'Recover redundant cooling on an N9100 spine',
        story:'Trace the environmental alert to the failed rear slot, then verify that front-port traffic continues during the repair.',
        nodes:[
          ['N9164E front panel','Environment status and port-side intake','Identify the switch and compare the optical links with the cooling alarm.','n9164e-ns4-o'],
          ['NX-OS environmental readings','Fans, supplies, and temperature','Check that three modules circulate air and identify the failed position and matching airflow.','n9164e-ns4-o'],
          ['Chassis rear','Approved port-side intake spare','Replace the failed part at the rear. Confirm all four fans are operational and the chassis temperature stays within range.','n9164e-ns4-o'],
          ['Replication and reference workload','Fresh transfers from both paths','Check real traffic after the fan comes online and compare a service through the other spine.'],
        ],
        lab:'nexus-n9100-fan-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus9000/hw/n9164E-NS4-O/cisco-n9164e-ns4-o-hardware-installation-guide/replace-components/replace-fan-tray.html',
      },
    ],
    supporting:['Compare high-density fabric ports','Inspect the dedicated management and PIE connections on the Cisco 6000 64-port 800 GbE platform.','hf6100-64ed'],
  },
  {
    name:'Installed Nexus 3000 operations',
    track:['installed-nexus-3000','Installed Nexus 3000 operations learning path'],
    flows:[
      {
        name:'Restore a four-lane 25 GbE host handoff',
        story:'Trace a fanout from a physically present but removed socket to a supported cage in the current hardware template.',
        nodes:[
          ['Storage workers','Four 25 GbE adapters','Their four connections meet at one switch-side QSFP28 plug. Trace its local end first.'],
          ['Nexus 3264C-E','Mixed 25/100 GbE hardware profile','Read the active template. Ports 1–24 can expose four 25 GbE lanes, while sockets 25–28 and 33–36 are removed.','n3k-c3264c-e'],
          ['Reserved host-facing cage','Eth1/17 and its children','Connect the plug to the assigned cage and verify a new storage exchange for each child.','nexus3200'],
          ['Replication service','Independent native 100 GbE uplink','Verify the original application transfer through Eth1/29 after the host change.'],
        ],
        lab:'nexus-3264c-breakout-template',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus3000/hw/installation/guide/b_n3000_hardware_install_guide/b_n3000_hardware_install_guide_chapter_01.html',
      },
      {
        name:'Qualify Warp forwarding before changing a switch',
        story:'Compare the same Nexus model in two roles, then test the forwarding profile on a switch that meets its limits.',
        nodes:[
          ['Shared Nexus 3548-XL','Existing route count and ECMP','Inspect the projected route load and supported features before identifying a change target.','n3k-c3548p-xl'],
          ['Isolated Nexus 3548-XL','Projected route, host, and MAC entries','Compare each table with the reduced capacity. Measure the original fixed-load replay.','nexus3500'],
          ['Pilot startup and active profiles','Save and reload','Confirm the hardware mode came up after reload. Rerun the same replay and the separate production request.','n3k-c3548p-xl'],
        ],
        lab:'nexus-3548-warp-mode-pilot',
        reference:'https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus3548/106x/configuration/sys-mgmt/cisco-nexus-3548-switch-nx-os-system-management-configuration-guide-106x/m-configuring-traffic-forwarding-modes.html',
      },
      {
        name:'Capture a live stream with Warp SPAN',
        story:'Follow the original traffic and the separate monitoring copy from the same fixed ingress.',
        nodes:[
          ['Lab client','Fixed ingress Eth1/36','Start a fresh request and confirm the live endpoint responds.'],
          ['Nexus 3548-XL','Assigned group 9, Eth1/33–35','Prepare all reserved group members as monitor ports, then verify the session’s ingress and destination list.','n3k-c3548p-xl'],
          ['Analyzer','Independent cable and captured frames','Connect to the approved member of the group and compare the fresh capture marker with the original request.'],
        ],
        lab:'nexus-3548-warp-span',
        reference:'https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus3548/105x/configuration/system-mgmt/cisco-nexus-3548-switch-nx-os-system-management-configuration-guide-105x/m-configuring-warp-span.html',
      },
    ],
    supporting:['Compare the installed generations','Inspect dedicated and multiplexed uplinks on the 3100-V platform before planning a port migration.','nexus3100v'],
  },
  {
    name:'Advanced data-center fabrics',
    track:['advanced-fabric','Advanced data-center fabrics learning path'],
    flows:[
      {
        name:'ACI application contract',
        story:'Follow a request from a moved web endpoint to an application in another endpoint group under an enforced VRF.',
        nodes:[
          ['Web endpoint','802.1Q tag 310','Sends a request to TCP 8443. A live Ethernet link and a responding gateway can coexist with an application policy failure.'],
          ['ACI leaf','Endpoint group classification','Uses the leaf port and tag to place the endpoint in WEB. The switch applies the policy APIC configured.','nexus9300'],
          ['Application provider','Contract enforcement','APP provides the contract to WEB. When both directions use reversed filter ports, the request matches destination 8443 and the reply matches source 8443.'],
        ],
        lab:'aci-epg-contract-turnup',
        reference:'https://www.cisco.com/c/en/us/products/collateral/networking/cloud-networking/application-centric-infrastructure/contract-guide.html',
      },
      {
        name:'Embedded DPU inspection',
        story:'Follow one routed pilot connection through an embedded firewall service while a separate storage VRF keeps its normal forwarding path.',
        nodes:[
          ['Pilot workload','Routed PILOT VRF','Opens a PostgreSQL connection to the approved destination on TCP 5432.'],
          ['Nexus Smart Switch','Network processing','Selects the service path for the configured pilot VRF after onboarding, policy deployment, and firewall activation.','n9324c-se1u'],
          ['Onboard DPU','Internal switch path','Checks the pilot rule and tracks the TCP session. The ordinary storage VRF stays outside the redirect.','n9324c-se1u'],
          ['Database','Approved service','Receives the inspected request. Replies in the same TCP flow pass the stateful check.'],
        ],
        lab:'nexus-smart-dpu-policy-pilot',
        reference:'https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus9000/106x/configuration/cisco-smart-switches-configuration-guide-for-dpu-security-mode-release-106x/onboarding-and-security-enablement/configure-traffic-redirection-to-the-firewall-service.html',
      },
      {
        name:'RoCEv2 checkpoint and feedback',
        story:'Trace two simultaneous checkpoint streams through a shared egress, then follow the resulting congestion notification back to a sender.',
        nodes:[
          ['GPU worker','RoCEv2 packets','Sends checkpoint data with the site-approved DSCP marking for the RDMA queue.'],
          ['Nexus 400GbE leaf','Congested egress queue','Marks eligible packets with ECN before sustained priority pause is necessary. Priority Flow Control applies backpressure for the configured class on an individual link.','n9k-c9332d-gx2b'],
          ['Checkpoint receiver','ECN feedback','Receives a congestion-marked packet and sends a congestion notification packet (CNP) toward the original sender.'],
          ['GPU worker','Sender rate control','Responds to the CNP by reducing the flow’s sending rate. Measure checkpoint throughput, packet loss, and metadata latency in the same loaded window.'],
        ],
        lab:'roce-congestion-acceptance',
        reference:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/UCS_CVDs/cisco_ai_pod_for_training_design.html',
      },
      {
        name:'Hardware-timestamped monitor copy',
        story:'Follow a copy of one ingress feed to a recorder on a separate 10 GbE output. The live destinations retain their established paths.',
        nodes:[
          ['Monitored feed','Optical Ethernet input','Enters the switch on its assigned port. The analyzer ticket authorizes a copy of this input.'],
          ['Nexus 3550-F Fusion HPT','Ingress mirror','Keeps transparent forwarding to the live destination and creates a second frame for monitoring.','n35-fhpt-48x'],
          ['Monitor output','Reserved optical port','Carries the mirrored frame with its appended hardware timestamp and ingress identity. Aggregate copies must fit the single link at the sustained replay rate.','n35-fhpt-48x'],
          ['Analyzer','HPT decoder','Checks the ingress identity, decodes the timestamp, and compares recorded and transmitted sequence counts.'],
        ],
        lab:'nexus3550-hpt-monitor-copy',
        reference:'https://www.cisco.com/c/en/us/td/docs/dcn/nexus3550/3550-f/sw/user-guide/cisco-nexus-3550-f-fusion-user-guide/mirror-hpt.html',
      },
    ],
    supporting:['Fabric policy controller','APIC publishes endpoint classification and contracts to an ACI fabric. Verify the resulting state at the leaf that handles the endpoint.','apic'],
  },
  {
    name:'Modular Nexus spine',
    track:['modular-nexus','Modular Nexus operations learning path'],
    flows:[
      {
        name:'Restore the existing link after 800G card rejection',
        story:'Follow a workload into a modular spine and check where the front optics, chassis inventory, and internal fabric determine whether it can forward.',
        nodes:[
          ['800G candidate','OSFP faceplate and module state','The card is physically inserted. Its port cages cannot forward until the chassis admits the line card.','n9k-x9836e-sp2r-o'],
          ['Nexus 9808','Supervisor and fabric inventory','The chassis has SUP-B supervisors but still has FM-A fabric modules. Check the combination against the release requirements.','n9k-c9808'],
          ['400G baseline','Approved QSFP-DD circuit','Recover the separate duplex LC link to the original line card and verify the trunk and workload VLAN.','n9k-x9836dm-a'],
          ['Workload and reference','Bidirectional service checks','Repeat the failed workload transaction and its independent 400G control to verify the scope.'],
        ],
        lab:'nexus-9800-linecard-admission',
        reference:'https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus9000/107x/release-notes/cisco-n9000-series-nxos-release-notes-1071F.html',
      },
      {
        name:'Restore a redundant internal fabric plane',
        story:'Trace a live 800G transfer between two line cards and see why a successful payload test alone leaves fabric redundancy unverified.',
        nodes:[
          ['Ingress line card','External 800G OSFP link','The source’s traffic enters one front card. The egress optical port lives on a different card.','n9k-x9836e-sp2r-o'],
          ['Rear FM-B modules','Eight internal planes in the chassis','Seven compatible planes provide the card’s line-rate capacity. The eighth provides fabric-module redundancy.','n9k-c9808-fm-b'],
          ['Nexus 9808 chassis','Fan tray and internal slots','The failed plane is accessed from behind the second rear fan tray. Return the matching module to service and confirm the neighboring plane.','n9k-c9808'],
          ['Replication service','Live inter-card transfer','Verify new traffic and read the active plane count after the change. Both results are needed to close the ticket.'],
        ],
        lab:'nexus-9800-fabric-redundancy',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus9000/hw/9800/9808/nx-os/cisco-nexus-9808-nx-os-mode-switch-hardware-installation-guide/replace_chassis_components.html',
      },
    ],
    supporting:['Supervisor maintenance connections','Inspect the supervisor that manages the chassis and provides separate console, operations Ethernet, and timing connections.','n9k-c9800-sup-b'],
  },
  {
    name:'Service observability',
    track:['service-observability','Service observability learning path'],
    flows:[
      {
        name:'Cisco syslog to a Splunk index',
        story:'Follow a new switch event through syslog classification and collection into the index the operations dashboard actually searches.',
        nodes:[
          ['Catalyst access switch','Numbered IOS XE syslog event','Record the emitter and send a fresh event. Compare its timestamp and sequence across the processing path.','c9300-24t'],
          ['Splunk Connect for Syslog','Cisco classification and source overrides','Confirm the selected sourcetype and check whether an exception changes the destination index for just this switch.','splunk-sc4s'],
          ['Splunk Enterprise','HTTP Event Collector and indexing','Check whether the record was accepted and indexed in the expected location with source and time intact. An authorized test switch keeps its own index.','support-observability-enterprise'],
          ['Network operations dashboard','Scoped search across indexed records','Find the fresh floor switch event in the production view. Confirm the old event stayed in its original index.','splunk'],
        ],
        lab:'splunk-network-log-pipeline',
        reference:'https://splunk.github.io/splunk-connect-for-syslog/main/sources/vendor/Cisco/cisco_ios/',
      },
      {
        name:'Edge Hub measurement to a metrics index',
        story:'Trace a local temperature reading from the powered hub through a wired monitoring network to Splunk.',
        nodes:[
          ['Splunk Edge Hub','Onboard environmental sensor','Read the temperature on the powered device. The onboard sensor can still record a local value during an Ethernet fault.','splkeh201gl'],
          ['Industrial access switch','Approved monitoring VLAN','Move the Ethernet lead to the monitoring jack and verify the pilot’s reserved address and gateway.','ie-3400-8t2s-e'],
          ['Facilities firewall','Scoped collector egress','Permit this pilot’s connection to the authorized HEC endpoint and retain the unrelated destination denial.','sf1200'],
          ['Splunk Enterprise','HEC and metrics index','Compare HEC acceptance with a fresh temperature indexed for the same device and window.','support-observability-enterprise'],
        ],
        lab:'splunk-edge-hub-telemetry',
        reference:'https://help.splunk.com/en/splunk-cloud-platform/ot-intelligence/administer-splunk-edge-hub-os/2.6/get-started/installation-and-configuration-overview-for-splunk-edge-hub-os',
      },
      {
        name:'AppDynamics transaction and downstream dependency',
        story:'Follow the slow shipping quote beyond the entry tier, then compare application processing with the same-window network measurements.',
        nodes:[
          ['Warehouse request','Shipping Quote and Label Status','Compare the customer’s request time with a healthy neighboring request through the same fabric.'],
          ['Instrumented API','Business Transaction and exit call','Find where the extra time first appears, then follow the correlated snapshot into Fulfillment.','appdynamics'],
          ['Fabric path','Independent TCP latency and loss','Check whether transport delay could account for the backend slowdown before selecting a standby path.','nexus9300'],
          ['Fulfillment dependency','Scoped rollback and application verification','Restore the approved endpoint, repeat the affected quote and the control lookup, and check the active release policy.','appdynamics'],
        ],
        lab:'appdynamics-dependency-triage',
        reference:'https://help.splunk.com/en/appdynamics-saas/application-performance-monitoring/25.8.0/business-transactions/troubleshoot-business-transaction-performance-with-transaction-snapshots/view-transaction-snapshots',
      },
      {
        name:'ITSI service health from entity measurements',
        story:'See why an application can look unhealthy in a dashboard when its service model includes a test host.',
        nodes:[
          ['Production and load-test hosts','Indexed response measurements','Read the contributing rows, comparing the highest latency sample with the host names and environment.','support-observability-enterprise'],
          ['Splunk IT Service Intelligence','Service entity rules and KPI filter','Preview the matched aliases. Keep both production members and exclude the unrelated test harness from the production KPI.','support-observability-itsi'],
          ['Service Analyzer','Health indicator and isolated replay','Refresh the expected service state. Replay a genuinely slow production sample and verify the original threshold still detects it.','support-observability-itsi'],
          ['Independent checkout probe','Synthetic customer path','Check the customer transaction separately from the service model and preserve the unrelated Load Test service.','support-observability-synthetics'],
        ],
        lab:'splunk-itsi-service-health',
        reference:'https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/visualize-and-assess-service-health/5.0/create-services/define-entity-rules-for-a-service-in-itsi',
      },
    ],
    supporting:['Splunk Observability Cloud','Application, infrastructure, and digital experience tools provide their own measurement paths. Compare the signal they collect and the vantage point used by the investigation.','splunk-observability'],
  },
  {
    name:'Network visibility and assurance',
    track:['network-assurance','Network visibility and assurance learning path'],
    flows:[
      {
        name:'Synthetic SaaS test',
        story:'Follow a branch test to a public service, then compare it with the same target seen from an independent Cloud Agent.',
        nodes:[
          ['Enterprise Agent','Branch staff VLAN','A supported Catalyst 9300 can host the agent. Give it connectivity representative of the affected clients.','c9300'],
          ['Branch WAN edge','Scoped egress policy','Observe which WAN link the branch test uses. Confirm the endpoint’s loss rate before treating a missing trace reply as a fault location.','c8300'],
          ['SaaS readiness endpoint','TCP and HTTPS tests','The independent agent measures the same target from another path. Distinguish connection setup from server response time.'],
          ['ThousandEyes','Compare by vantage point','Compare time-aligned HTTP and network data. Confirm recovery and measure an unrelated flow to check the scope of a path change.','thousandeyes'],
        ],
        lab:'thousandeyes-saas-path-incident',
        reference:'https://docs.thousandeyes.com/product-documentation/tests/network-tests/network-tests-explained',
      },
      {
        name:'Switch flow export',
        story:'Follow summarized NetFlow records from two monitored ingress points. The client’s HTTPS session uses the existing production path.',
        nodes:[
          ['Catalyst switch','Flexible NetFlow ingress monitors','Record request ingress at the client port and reply ingress at the server handoff. The monitor scope controls which conversations appear.','c9300'],
          ['Flow Collector 4400','Routed NetFlow export','The prepared listener receives approved UDP exports and interprets records using the corresponding template.','st-fc4400-k9'],
          ['Data Node 6400','Collector-to-store link','In a Data Store deployment, receives flow data from the collectors. A separate private network supports communication between data nodes.','st-dn6400-k9'],
          ['Manager 2400','Flow search','Search the approved endpoints and interval. Compare tuples and ingress interfaces, then check the out-of-scope probe separately.','st-smc2400-k9'],
        ],
        lab:'secure-network-analytics-flow-visibility',
        reference:'https://www.cisco.com/c/en/us/support/docs/security/secure-network-analytics-flow-collector-4300/222009-troubleshoot-netflow-ipfix-telemetry-ing.html',
      },
      {
        name:'Flow Sensor on a mirrored link',
        story:'Follow a packet copy from a switch mirror or network tap into a sensor and the resulting flow records to a collector.',
        nodes:[
          ['Switch or tap','Authorized packet copy','Select the interfaces or directions the investigation is allowed to capture. Original application traffic follows its established forwarding path.','c9300'],
          ['Flow Sensor 4400','Dedicated capture interface','Receives the packet copy and creates flow records. Check the source feed, the negotiated rate, and the documented capture capacity.','st-fs4400-k9'],
          ['Flow Collector 4400','Routed export from sensor eth0','Receives the sensor’s records over its collection network. Verify the telemetry path independently of the mirror connection.','st-fc4400-k9'],
        ],
        lab:'secure-network-analytics-flow-visibility',
        reference:'https://www.cisco.com/c/dam/en/us/td/docs/security/stealthwatch/M8/FS_4400_Spec-Sheet_DV_1_0.pdf',
      },
      {
        name:'ACI snapshot and pre-change analysis',
        story:'Follow the current ACI model into a pre-change job, then trace how the reviewed policy and the live checks reach the fabric.',
        nodes:[
          ['ACI APIC','Current fabric snapshot','Provides the current logical configuration and endpoint group definitions for analysis. Check that the snapshot includes recent changes.','apic'],
          ['Nexus Dashboard cluster','Pre-Change Analysis','Models the prospective policy against that snapshot. Review results for the expected clients and the group that must remain denied.','nd-node-g5s'],
          ['ACI APIC','Separate deployment','The operator applies the reviewed policy in the maintenance window after examining compliance.','apic'],
          ['ACI leaf and applications','Live enforcement and probes','The leaf enforces the deployed policy. Open fresh connections from every relevant endpoint group to verify the result.','nexus9300'],
        ],
        lab:'nexus-dashboard-aci-prechange',
        reference:'https://www.cisco.com/c/en/us/td/docs/dcn/nd/4x/articles-421/analyzing-and-troubleshooting-your-network.html',
      },
    ],
    supporting:['Endpoint experience','A ThousandEyes Endpoint Agent observes the user’s actual access network and device. It complements a controlled branch or Internet synthetic probe.','series-cloud-systems-management-thousandeyes-end-user-monitoring'],
  },
  {
    name:'Industrial',
    story:'Trace approved telemetry from a production cell to a historian in the industrial DMZ.',
    nodes:[
      ['PLC','Source','Produces operating data. Time-sensitive local control flows can remain inside the cell.'],
      ['Cell switch','Industrial Ethernet','Connects the PLC and its local peers to the cell access network.','ie3400'],
      ['Industrial boundary','Routed or firewall link','Enforces the zone policy. The authorized historian flow crosses the boundary without giving enterprise workstations direct access to the cell.','sf1200'],
      ['Historian','Industrial DMZ','Records telemetry for later analysis. Its placement keeps the production and enterprise trust zones distinct.'],
    ],
    supporting:['Remote connectivity','When an isolated industrial site needs backhaul, a rugged router can provide a managed WAN or cellular uplink. It is an alternate design choice.','ir1101'],
    reference:'https://www.cisco.com/c/en/us/solutions/design-zone/industrial-iot-cisco-validated/manufacturing/sd-access-for-manufacturing-fabric-to-distribution-layer.html',
    lab:'industrial-cell-segmentation',
  },
  {
    name:'Catalyst IE3500 access operations',
    track:['ie3500-access','Catalyst IE3500 access operations learning path'],
    flows:[
      {
        name:'Bring a legacy optical recorder into a new cabinet',
        story:'Follow a 100BASE-FX field lead through an expansion optic and the cabinet’s independent 10 GbE plant uplink.',
        nodes:[
          ['Temperature recorder','Duplex LC multimode','The recorder has a fixed 100BASE-FX handoff. Identify the compatible receiver at the cabinet.'],
          ['IE3500 expansion','100 Mb/s SFP and VLAN assignment','Find the supported optics in the module and connect the recorder to the port assigned to its telemetry VLAN.','iem-3500-8s'],
          ['IE3500 base','Side expansion connector and 1/10 GbE uplinks','Traffic moves from the expansion through the base switch. Trace the working plant uplink and the independent line terminal.','ie-3500-8t3x-e'],
          ['Plant distribution','Existing trunk and service path','Verify that the plant still forwards the terminal traffic and carries fresh recorder telemetry.','c9500-48y4c'],
        ],
        lab:'ie3500-expansion-handoff',
        reference:'https://www.cisco.com/c/en/us/products/collateral/networking/industrial-switches/ie3500-rugged-series/ie3500-rugged-series-ds.html',
      },
      {
        name:'Recover the full power grant for an M12 camera',
        story:'Follow an X-coded M12 lead from a low-power camera session to the port that supplies its full power requirement.',
        nodes:[
          ['Yard camera','X-coded M12 copper','The camera can stream in a low-power mode. Its self-test adds the heater and PTZ load.'],
          ['Sealed IE3500H','PoE+ and 4-pair PoE port banks','Match the keyed lead to the prepared high-power port, then confirm the port state and allocated watts.','ie-3500h-12p2mu2xa'],
          ['Video network','Access VLAN and optical uplink','Trace the assigned VLAN to the video recorder. The staging port can supply power in a different VLAN.'],
          ['Video recorder','New video and camera diagnostic','Test full yard service and confirm that the adjacent overview camera continues to stream.'],
        ],
        lab:'ie3500h-camera-power',
        reference:'https://www.cisco.com/c/en/us/products/collateral/networking/industrial-switches/ie3500-heavy-duty-series/ie3500-heavy-duty-series-ds.html',
      },
      {
        name:'Close a ring and rehearse one failed leg',
        story:'Trace the two directions of an HSR ring and the single Ethernet attachment of the maintenance workstation.',
        nodes:[
          ['Maintenance workstation','Ordinary Ethernet attachment','A single Ethernet lead connects to the RedBox interlink. The workstation sends ordinary Ethernet frames.'],
          ['IE3505 RedBox','HSR ports Gi1/4 and Gi1/5','The RedBox handles HSR framing for the workstation and suppresses duplicate replies before they cross the interlink.','ie-3505-8t3s-e'],
          ['Industrial ring','Two directions around the ring','Connect the second ring lead. Observe which ingress counters increment before, during, and after the replayed fault.','ie3505'],
          ['Remote controller','Native HSR endpoint','Verify one delivered reply per request while each surviving ring path can carry the return traffic.'],
        ],
        lab:'ie3505-hsr-ring-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/IIOT/switches/ie35xx/sw-config-guide/26-1-1/ie3500-262x-cg/m-hsr-ie9300.html',
      },
    ],
    supporting:['Plant aggregation','An IE9300 can collect optical and copper handoffs from the cabinet and field switches into the rest of the plant.','ie9300'],
  },
  {
    name:'Installed industrial switching',
    track:['installed-industrial-switching','Installed industrial switching learning path'],
    flows:[
      {
        name:'Close a Resilient Ethernet Protocol ring',
        story:'Follow the working path through two cells, then trace the parked return fiber to the second edge port on the same switch.',
        nodes:[
          ['Ring edge','IE 2000 primary and secondary trunks','Gi1/1 provides the existing path. Stage the secondary REP role on the shut Gi1/2 trunk before seating its return fiber.','ie-2000-16tc-g-e'],
          ['Cell A and Cell B','Two IE 3000 regular members','Trace the working trunks and each cell sampler. The last cell provides the return fiber for the secondary edge.','ie-3000-8tc'],
          ['Restored edge','Carrier and alternate forwarding role','Verify the link has carrier and REP elected a port that blocks the data loop.','ie-2000-16tc-g-e'],
          ['Telemetry collector','Fresh reports from both cells','Read a new sample from each cell and confirm both still report through the primary path.'],
        ],
        lab:'industrial-rep-secondary-edge',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie2000/software/release/15_0_2_eb/configuration/guide/scg-ie2000/swrep.html',
      },
      {
        name:'Restore a PRP RedBox’s second network',
        story:'Follow the same reply over two independent LANs and observe how the RedBox presents one reply to a single-port workstation.',
        nodes:[
          ['Packaging controller','Native doubly attached PRP node','The controller sends a copy of each reply over each of its two independent Ethernet attachments.'],
          ['LAN A and LAN B','Separate transport networks','Trace the healthy LAN A path and the parked panel end of LAN B. Keep the networks independent while repatching.'],
          ['IE 4000 RedBox','Gi1/1 and Gi1/2 PRP channel and Gi1/5 interlink','Use ingress counter deltas around fresh replies to verify the RedBox passes one copy and discards the duplicate.','ie-4000-8gt4g-e'],
          ['Maintenance workstation','Single Ethernet attachment','Test fresh reads when both paths are available, during the authorized LAN A isolation, and after both paths are restored.'],
        ],
        lab:'industrial-prp-redbox-lan-b',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/industrial/software/configuration/guide/b_prp_ie4k_5k.html',
      },
      {
        name:'Recover a precision time boundary clock',
        story:'Follow the grandmaster through the boundary clock to the recorder and compare it with the independent timing and ordinary data paths.',
        nodes:[
          ['Site grandmaster','IEEE 1588 Default Profile','Read the commissioned clock domain and source identity.'],
          ['IE 5000 boundary clock','Upstream follower and downstream time source','Match the site domain, verify the selected grandmaster, and inspect the state of each PTP port.','ie-5000-12s12p-10g'],
          ['Event recorder','PTP receiver and live Ethernet sender','Measure a fresh offset and collect a new upload. The two observations answer different questions.'],
          ['Independent reference','Separate path to the same grandmaster','Take another timing sample on the reference path and compare its source with the repaired receiver.'],
        ],
        lab:'industrial-ptp-boundary-domain',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie4000/software/release/15-2_4_e/b_ptp_ie4k.html',
      },
      {
        name:'Restore timing on an IE9320 recorder port',
        story:'Trace why a healthy Ethernet link and working PoE can coexist with an unsynchronized industrial recorder.',
        nodes:[
          ['Plant grandmaster','GNSS and IEEE 1588 domain 0','This fiber model can take timing from its built-in GNSS receiver and advertise PTP across an eligible Ethernet link.','ie-9320-22s2c4x-a'],
          ['IE9320 cabinet switch','1 GbE PoE+ and 2.5 GbE 4PPoE','Use the reserved 1 GbE PoE+ port for the recorder. The 2.5 GbE port bank can carry data and power, including the adjacent inspection camera.','ie-9320-16p8u4x-a'],
          ['Line recorder','One moved copper lead','Confirm the recorder reconnects in its original VLAN and synchronizes to the same clock domain.'],
          ['Event collector','Fresh timestamps and an independent camera check','Compare a new event against the site clock and confirm the reference camera still has power and a live stream.'],
        ],
        lab:'ie9300-ptp-access-port',
        reference:'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-ie9300-rugged-series/catalyst-ie9300-rugged-series-ds.html',
      },
      {
        name:'Reach two machines with overlapping addresses',
        story:'Trace two isolated machines with the same local address through separate Layer 2 NAT instances to the shared plant network.',
        nodes:[
          ['Cell A and B PLCs','Identical private addresses in separate cells','Read the local labels and distinguish the machine identities before changing the plant-facing alias.'],
          ['IE 2000 cell uplinks','Per-cell NAT instance on Gi1/1 VLAN 240','Keep each instance bound to its own uplink. Replace the stale inside mapping for Cell B and preserve its HMI mapping.','ie-2000-16tc-g-n'],
          ['Plant switch','Shared supervisory VLAN','The translated addresses are reachable on the plant side. Each approved alias identifies one PLC.'],
          ['Supervisory HMI','Distinct aliases and a retired address','Probe both approved aliases to confirm they still reach the right PLCs, then check that the retired alias has stopped responding.'],
        ],
        lab:'industrial-l2nat-overlap',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie2000/software/release/15_0_2_eb/configuration/guide/scg-ie2000/l2nat.html',
      },
    ],
    supporting:['Rack-mounted cell aggregation','Compare IE 4010 optical and PoE banks when several cabinets feed one plant rack.','ie4010'],
  },
  {
    name:'Industrial operations and security',
    track:['industrial-operations','Industrial operations and security learning path'],
    flows:[
      {
        name:'Embedded Cyber Vision capture and collection',
        story:'Follow the original cell exchange and the sensor’s copy as they take different paths through the same switch.',
        nodes:[
          ['Packaging PLC and historian','Original read-only exchange','A working PLC read confirms that production forwarding is available. It does not establish whether passive monitoring works.'],
          ['Catalyst IE3400','Scoped local mirror','Copy the approved packaging VLAN to the local sensor path while keeping the engineering VLAN outside this capture.','ie-3400-8t2s-e'],
          ['Embedded sensor','Capture and collection interfaces','Read a fresh local sample. Verify the separate collection connection sends metadata to the Center.','cyber-vision'],
          ['Cyber Vision Center','Current observations','Verify the sensor is online, find the expected new cell conversation, and confirm the known engineering exchange is excluded.','cyber-vision'],
        ],
        lab:'cyber-vision-embedded-sensor',
        reference:'https://www.cisco.com/c/en/us/td/docs/security/cyber_vision/deploy-cisco-cyber-vision-sensor-on-switches-and-routers/deploy-cisco-cyber-vision-sensors/pr-setting-up-traffic-mirroring-and-inspection.html',
      },
      {
        name:'ISA 3000 reporting path during power loss',
        story:'Follow a historian connection over a supported copper relay during a power rehearsal and through the inspected path after startup.',
        nodes:[
          ['Cell switch','Approved reporting access port','Both sides of the firewall connect to switch access ports in the prepared reporting network.','ie-3400-8t2s-e'],
          ['ISA 3000','Copper hardware pair','Match the cables to a single approved relay pair. A live relay carries frames at Layer 1 while the firewall is without power.','isa-3000-4c-ftd'],
          ['Independent zone gateway','Boundary remains enforced','Verify the separate boundary’s deny case during the test. After power returns, read the ISA 3000 state before closing the ticket.'],
          ['Historian','New application connection','Start a fresh request before, during, and after the power rehearsal to verify service and post-recovery inspection.'],
        ],
        lab:'isa3000-hardware-bypass-rehearsal',
        reference:'https://www.cisco.com/c/en/us/td/docs/security/Firewalls/ISA3000/hardware/b-isa-3000-hardware-installation-guide/m-hardware-bypass.html',
      },
      {
        name:'Vehicle URWB handoff',
        story:'Follow telemetry from the vehicle’s Ethernet device through a radio handoff to the wired collector.',
        nodes:[
          ['Vehicle radio','Onboard Ethernet and Vehicle mode','The application stays on the onboard Ethernet network. Verify the mobile radio’s attachment as the cart changes aisles.','iw9165e-b-urwb'],
          ['Infrastructure radio','Fixed RF point and wired uplink','An available radio signal does not confirm the wired pilot transport. Check the radio’s Ethernet jack and its path to the Mesh End.','iw9167eh-b-urwb'],
          ['Mesh End','Bridge to the application network','Trace the Layer 2 backhaul into the wired collector and keep the test within the same pilot network.','cisco-urwb'],
          ['Telemetry collector','Sequence and reply checks','Compare the received sample and acknowledgments before the move, at the new location, and after returning.'],
        ],
        lab:'industrial-urwb-vehicle-handoff',
        reference:'https://www.cisco.com/c/en/us/support/docs/wireless/ultra-reliable-wireless-backhaul/223260-configure-fluidity-parameters-on.html',
      },
    ],
    supporting:['Standalone OT sensor option','An installed IC3000 can run a Cyber Vision sensor with a separate mirrored-traffic feed and collection attachment. Inspect the data ports and management port before moving cables.','ic3000-2c2f-k9'],
  },
  {
    name:'Industrial field edge',
    track:['industrial-edge','Industrial edge and field routing learning path'],
    flows:[
      {
        name:'Serial cabinet telemetry',
        story:'Follow a cabinet temperature report from an RS-232 device into the plant’s IP collector.',
        nodes:[
          ['Cabinet logger','RS-232 signal','Sends a report using the serial framing expected by the installed adapter and router.'],
          ['Cabinet router','Async input and Raw Socket','Receives the characters on its dedicated serial port. The configured Raw Socket TCP client carries them to the relay.','ir1101-k9'],
          ['Protected OT WAN','Private routing instance','Keeps the relay path in the intended routing domain. A healthy async input can coexist with a WAN fault.'],
          ['Telemetry relay','Raw Socket TCP collector','Receives a new report when the TCP session and source serial format both work.'],
        ],
        lab:'ir1101-serial-telemetry',
        reference:'https://www.cisco.com/c/en/us/td/docs/IIOT/routers/IR1101/software/configuration/guide/b-cisco-ir1101-scg/m-raw-socket-transport.html',
      },
      {
        name:'Vehicle position and cellular upload',
        story:'Trace GNSS position from the vehicle to dispatch while the application can also store an event locally.',
        nodes:[
          ['GNSS antenna','Satellite reception','Feeds the position receiver. The cellular carrier is a separate connection.'],
          ['Vehicle router','Accessory signal and vehicle LAN','Provides positioning to the local application and routes network traffic toward dispatch. Ignition settings govern when the router stays powered.','ir1835-k9'],
          ['Vehicle collector','Local storage','Records the event on persistent storage when cellular data is unavailable. Keeps the original reading through a router restart.'],
          ['Dispatch','Cellular WAN','Acknowledges delivery after the routed cellular path recovers. Check the event ID against the stored sample.'],
        ],
        lab:'ir1800-fleet-ignition',
        reference:'https://www.cisco.com/c/en/us/td/docs/IIOT/routers/IR1800/software/b-cisco-ir1800-scg/m-ignition-power-management.html',
      },
      {
        name:'Outdoor fiber backup',
        story:'Trace the alternate routed path between a field enclosure and the operations center after a copper failure.',
        nodes:[
          ['Outdoor router','Sealed SFP connection','Uses its optical interface for the proven backup path. Keep the weather seal around the installed handoff.','ir8140h-k9'],
          ['Optical span','Qualified fiber path','Carries the backup independently of the existing copper circuit.'],
          ['Operations router','WAN 1 optical','Terminates fiber on a logical interface separate from WAN 0. The two sockets of one combo port share an interface.','ir8340-k9'],
          ['Telemetry service','Operations network','Replies through the restored or backup route. Verify return traffic during the failure drill.'],
        ],
        lab:'ir8340-combo-wan-backup',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/ir8340/hardware/installation/b-ir8340-hig/m_Internal_Modules.html',
      },
      {
        name:'Scheduled vendor access',
        story:'Follow a vendor’s browser session to one approved equipment page. The gateway reaches the broker through an outbound connection.',
        nodes:[
          ['Vendor','Browser sign-in','Signs in with the assigned identity. The scope and maintenance window determine the assets offered.'],
          ['Access broker','Identity, asset, and schedule','Authorizes the requested connection and brokers it through the site gateway.','sea'],
          ['Industrial switch','Site gateway','Hosts the Secure Equipment Access agent and connects outbound to the broker.','ie3400'],
          ['Packaging monitor','HTTPS status page','Serves the approved local web session. The monitor’s own account governs what the vendor can change.'],
        ],
        lab:'sea-vendor-maintenance-window',
        reference:'https://www.cisco.com/c/en/us/products/collateral/security/industrial-security/secure-equipment-access/sec-equipment-access-ds.html',
      },
    ],
    supporting:['Compact field router','The IR1000 family offers a compact cabinet footprint and configurable serial and Ethernet connections. Inspect the installed model when choosing an edge router.','ir1000'],
    reference:'https://www.cisco.com/c/en/us/products/collateral/networking/industrial-routers-gateways/industrial-router-portfolio-aag.html',
    lab:'ir1101-serial-telemetry',
  },
  {
    name:'Broadband subscriber access',
    track:['broadband','Broadband subscriber access learning path'],
    flows:[
      {
        name:'DOCSIS over Remote PHY',
        story:'Follow a cable modem’s upstream signal from coax to the DOCSIS headend over a digital interconnect.',
        nodes:[
          ['Cable modem','Customer coax','Acquires a downstream channel, ranges upstream, and completes registration before passing subscriber data.'],
          ['Remote PHY shelf','Coax to Ethernet','Combines the physical-layer RF connection with a digital Ethernet backhaul. The shelf needs synchronized timing and the correct RF service assignment.','rphyshlf-3x6ac'],
          ['Converged Interconnect Network','Digital transport','Carries Remote PHY traffic between the shelf and the cBR-8. Verify core discovery, control association, and PTP phase independently.'],
          ['cBR-8 DOCSIS core','Digital interface card','Terminates DOCSIS control and forwards subscriber traffic through its provider uplink. A digital interface card faces the RPD.','cbr-dpic-8x10g'],
        ],
        lab:'remote-phy-cin-turnup',
        reference:'https://www.cisco.com/c/en/us/td/docs/cable/remote-phy-devices/configuration/guide/b_rphy_system_startup_config_10_x/bring_up_rpd.html',
      },
      {
        name:'IPoE activation',
        story:'Follow a home gateway’s DHCP request through a double-tagged access network and verify who is authorized for service.',
        nodes:[
          ['Home gateway','DHCP subscriber','Sends a DHCP discover to request an address and initiate its IPoE service.'],
          ['Access shelf','Customer and service tags','Preserves the customer VLAN, adds the provider service tag, and identifies the trusted access circuit in Option 82.'],
          ['Subscriber edge','BNG session and policy','Matches the service tags and authorizes the access circuit. Installs the approved profile and subscriber binding.','asr-9902'],
          ['Provider IP service','Routed test destination','Replies when the customer has a valid lease and can forward traffic in its subscriber session.'],
        ],
        lab:'bng-ipoe-circuit-activation',
      },
      {
        name:'PPPoE downstream IPv6',
        story:'Follow an IPv6 client’s routed path when its home gateway receives a delegated prefix over an active subscriber session.',
        nodes:[
          ['Home LAN client','Downstream /64','Learns the gateway and the advertised LAN subnet from an IPv6 router advertisement.'],
          ['Home gateway','Delegated /56','Receives a prefix from DHCPv6 and assigns a /64 from it to the LAN. A WAN-only address leaves the LAN without its delegated block.'],
          ['Subscriber edge','PPPoE session','Terminates the subscriber session and installs the route toward the home gateway for the delegated block.','asr-9902'],
          ['Provider core','Return route','Learns the planned prefix aggregate toward the BNG. Check replies from a client on the downstream LAN.'],
        ],
        lab:'bng-pppoe-prefix-delegation',
      },
      {
        name:'Cloud BNG session control',
        story:'Trace a fresh activation request through a split BNG. Established subscriber traffic follows the user plane’s installed state.',
        nodes:[
          ['Subscriber gateway','Session-start packets','Requests service from the access network. Compare its first attachment with a test from a customer who is already online.'],
          ['BNG user plane','Packet redirect and forwarding','Relays subscriber control packets and forwards active sessions using installed state.','asr-9903'],
          ['Dedicated control path','Packet redirect and PFCP','Carries subscriber control packets to the control plane and state programming back to the user plane. Check both exchanges.'],
          ['BNG control plane','Subscriber authorization and state','Coordinates addressing and policy with the backend systems and installs subscriber state on the user plane.','cloud-bng'],
        ],
        lab:'cnbng-control-path-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/cnBNG/cnBNG-CP/2026-04-x/config-guide/b_cnbng-cp-config-guide-2026-04-0/cp-up-association.html',
      },
    ],
    supporting:['Integrated RF alternative','When the cBR-8 performs both DOCSIS MAC and PHY in the headend, the RF Through PIC connects downstream and upstream coax. The Digital PIC serves a different installation.','cbr-rf-pic'],
    reference:'https://www.cisco.com/c/en/us/td/docs/routers/asr9000/software/26xx/bng/configuration/guide/b-bng-cg-asr9000-26xx/establishing-subscriber-sessions.html',
    lab:'remote-phy-cin-turnup',
  },
  {
    name:'Mobile access and packet core',
    track:['mobile','Mobile access and packet core learning path'],
    flows:[
      {
        name:'Radio fronthaul',
        story:'Follow packet-based eCPRI from a radio unit to its distributed unit. Test delay and sequence loss while the transport carries competing traffic.',
        nodes:[
          ['Radio unit','Ethernet optics','Sends the eCPRI stream to the assigned Ethernet-capable cage. Radio management can be working before this data path is connected.'],
          ['Cell-site router','Fronthaul VLAN','Classifies the permitted Ethernet service and places the eCPRI stream into the bounded priority queue.','n540-fh-csr-sys'],
          ['Aggregation router','Packet fronthaul','Aggregates the individual radio paths. Keep maintenance traffic on its own service.','n540-fh-agg-sys'],
          ['Distributed unit','eCPRI receiver','Receives the test stream and measures sequence delivery and one-way latency under load.'],
        ],
        lab:'mobile-fronthaul-turnup',
        reference:'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5xx/fronthaul/BestPracticesGuide-CiscoFrontHaul.html',
      },
      {
        name:'5G registration and session programming',
        story:'Trace the control exchanges needed before a registered device can send telemetry to a factory service.',
        nodes:[
          ['gNodeB','N2 signaling','Carries registration and session-related control information between radio access and the core.'],
          ['Access and Mobility Management Function','Registration and mobility','Terminates N2 and coordinates registration. A registered device can still lack an authorized data session.','support-wireless-ultra-cloud-core-access-mobility-management-function'],
          ['Session Management Function','DNN and slice selection','Uses the requested data network and the subscriber entitlement to select the correct user plane.','support-wireless-ultra-cloud-core-session-management-function'],
          ['User Plane Function','N4 PFCP programming','Receives session forwarding rules from the session manager. Confirm the installed tunnel and data-network rules before testing the data path.','support-wireless-ultra-cloud-core-user-plane-function'],
        ],
        lab:'five-g-private-pdu-session',
      },
      {
        name:'5G subscriber application traffic',
        story:'Follow an application packet from the radio network through the selected user plane into the approved data network.',
        nodes:[
          ['Sensor','5G radio access','Uses its established private data session to send the measurement.'],
          ['gNodeB','N3 GTP-U transport','Encapsulates subscriber packets and sends them to the session’s UPF.'],
          ['User Plane Function','N6 network attachment','Applies the installed forwarding rules and sends traffic into the approved factory data network.','support-wireless-ultra-cloud-core-user-plane-function'],
          ['Factory application','Bidirectional test','Acknowledges the request. Confirm the reply and packet counters on the authorized session.'],
        ],
        lab:'five-g-private-pdu-session',
      },
      {
        name:'5G handover traffic',
        story:'Trace the same device session after it moves to a neighboring cell and the user plane updates its access tunnel.',
        nodes:[
          ['Mobile test device','Same PDU session','Keeps its session and address as it moves from the source cell to the target.'],
          ['Target gNodeB','Target N3 tunnel endpoint','Provides the new downlink tunnel information in path switch signaling.'],
          ['Radio transport','Routed GTP-U delivery','Permits the target and UPF pair to exchange subscriber packets. A healthy ping only verifies the health-probe path.','ncs540'],
          ['User Plane Function','Unchanged session anchor','Forwards through the new radio tunnel after the N4 update. Verify real packets in both directions.','support-wireless-ultra-cloud-core-user-plane-function'],
        ],
        lab:'five-g-handover-n3-transport',
        reference:'https://www.cisco.com/c/en/us/td/docs/wireless/ucc/smf/b_SMF/SMF_chapter_01000.html',
      },
      {
        name:'VoLTE voice bearer',
        story:'Trace the voice media path after a dedicated LTE bearer is admitted. SIP signaling has its own bearer treatment.',
        nodes:[
          ['LTE phone','Negotiated voice media','Starts the voice flow using the media information negotiated by the call.'],
          ['Pilot eNodeB','Dedicated radio bearer','Applies the admitted voice bearer on the radio and sends packets into the LTE transport.'],
          ['Serving gateway','S1-U and S5/S8 user plane','Forwards the bearer between the radio and packet gateway.','support-wireless-ultra-cloud-core-serving-gateway-function'],
          ['Packet gateway','Policy enforcement','Applies the PCRF’s matching voice-flow rule on the StarOS gateway. The same flow must retain its service priority under load.','asr55-chs-sys'],
          ['Call peer','Voice test destination','Receives and returns the test media. Check ordinary data separately to detect an overly broad voice policy.'],
        ],
        lab:'volte-dedicated-voice-bearer',
        reference:'https://www.cisco.com/c/en/us/td/docs/wireless/quantum-policy-suite/R24-2-0/CPS-MobileConfigurationGuide/cps24-2-0mobileconfigurationguide/m_rxservices_1910.html',
      },
    ],
    supporting:['LTE voice policy','The IMS application function requests media authorization over Rx. The policy function sends the rule to the packet gateway over Gx. These exchanges prepare the bearer that carries the voice media.','mobile-policy'],
    reference:'https://www.cisco.com/c/en/us/td/docs/wireless/ucc/smf/2026-04/config-and-admin/ucc-5g-smf-configuration-and-administration-guide-release-2026-04/m_5g-smf-overview.html',
    lab:'five-g-private-pdu-session',
  },
  {
    name:'Provider routing operations',
    track:['provider-routing-ops','Provider routing operations track'],
    flows:[
      {
        name:'Restore transport labels to an MPLS VPN egress',
        story:'Follow a customer packet across a healthy IP underlay, then verify how MPLS carries it to the correct customer site.',
        nodes:[
          ['Ingress provider edge','Customer VRF and two-label stack','The provider edge learns the customer service label in VPNv4. It also needs an outer transport label to reach the remote provider edge.','ncs-55a1-36h-s'],
          ['NCS 5500 transit router','100 GbE link and LDP discovery','Compare the working IS-IS adjacency with discovery and neighbor state on the assigned interface. When the remote edge advertises implicit null, the transit router removes only the outer label.','ncs-55a1-36h-s'],
          ['Egress provider edge','VPN label and return path','The remaining service label selects the destination context. Verify labeled forwarding back toward the ingress edge and confirm tenant prefixes stay separate.','ncs5500'],
          ['Customer application','Fresh request and return traffic','Verify the application exchange in both directions and independently test the reference circuit.'],
        ],
        lab:'ncs5500-ldp-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5500/mpls/26xx/configuration/guide/b-mpls-cg-ncs5500-26xx/implementing-mpls-ldp.html',
      },
      {
        name:'Preserve a 100 GbE quad during a 400 GbE turn-up',
        story:'Compare ports that share a physical allocation with a non-quad port that can handle the pilot independently.',
        nodes:[
          ['Live customer links','100 GbE ports 13–15','The customer links share a quad with port 12. Enabling native 400 GbE at that quad’s P0 would disable the other three positions.','ncs-57d2-18dd-sys'],
          ['NCS independent port','Native 400 GbE on port 64','Check the allocation and use a non-quad port where the pilot leaves the existing group working.','ncs-57d2-18dd-sys'],
          ['Metro 400ZR peer','Qualified optic and line path','Follow the pilot jumper to its assigned cage. Verify that the supported line configuration and Ethernet port reached operational state.','qdd-400g-zr-s'],
          ['Application and reference clients','Pilot and all existing links','Run fresh bidirectional traffic through port 64 and repeat the three independent 100 GbE customer checks.'],
        ],
        lab:'ncs57d2-independent-400g',
        reference:'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5500/hardware-install/b-ncs5700-hardware-installation-guide-fixed-port/m-ncs-5700-router-overview.html',
      },
      {
        name:'Qualify an NC57 line card on Gen 2 fabric',
        story:'Trace the selected 400 GbE port through its line card and internal fabric before accepting a staged chassis configuration.',
        nodes:[
          ['Staged NCS 5508','Front slot and rear hardware inventory','Verify the card fits the exact chassis and supports its current release. Read both installed fabric and fan generations before bringing the card online.','ncs-5508-sys'],
          ['Gen 2 fabric card','Internal connection behind the fan tray','The fabric carries packets between line cards. Inspect the center fabric positions behind the center fan tray and check for the matching fan generation.','nc55-5508-fc2'],
          ['NC57-18DD-SE','External 400 GbE handoff','Use a supported cage and qualified optic. Check line-card state, operational port rate, and the pilot patch independently.','nc57-18dd-se'],
          ['Pilot and production endpoints','Independent forwarding samples','Run a new qualification flow and a fresh reference request. Existing service stays on its original chassis.'],
        ],
        lab:'ncs5508-gen2-card-staging',
        reference:'https://www.cisco.com/c/en/us/products/collateral/routers/network-convergence-system-5500-series/datasheet-c78-742016.html',
      },
    ],
    supporting:['Route processor role','Inspect dedicated management, console, and timing connections separately from the line-card traffic and the internal fabric.','nc55-rp2-e'],
  },
  {
    name:'Installed Nexus operations',
    track:['installed-nexus','Installed Nexus operations track'],
    flows:[
      {
        name:'Restore a fabric extender’s server connection',
        story:'Trace a server through the remote shelf to the parent switch that owns its Ethernet interface.',
        nodes:[
          ['Pilot server','Copper host link','The server connects to a host-facing port. Its application can still be down while the physical circuit at the parent reports a link.'],
          ['Nexus 2248TP-E','Host ports and separate fabric uplinks','Identify the extender by shelf label. Trace its optical fabric cable independently of the server’s copper connection.','n2k-c2248tp-e'],
          ['Nexus 5548UP parent','Discovery and assigned FEX ID','The parent maps the approved fabric port to a FEX ID. Once the extender is online, the parent exposes the remote host interface for configuration and inspection.','n5k-c5548up'],
          ['Application and reference server','Independent connection checks','Send a fresh request from the repaired server and a separate server on the reference extender.'],
        ],
        lab:'nexus-fex-fabric-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus5500/sw/layer2/7x/b_5500_Layer2_Config_7x/configuring_the_fabric_extender.html',
      },
      {
        name:'Restore storage on a converged Ethernet trunk',
        story:'Follow an application control request and a storage read that leave the server over the same physical adapter.',
        nodes:[
          ['Backup server','Converged network adapter','The adapter sends ordinary Ethernet and Fibre Channel over Ethernet. Its multipath driver can continue using the separate healthy SAN path.'],
          ['Nexus 5672UP-16G','Ethernet trunk, dedicated FCoE VLAN, and vFC','The allowed VLAN list must include the FCoE tag. Compare it with the mapped VSAN, the bound virtual Fibre Channel port, and the initiator’s fabric login.','n5k-c5672up-16g'],
          ['MDS storage switch','Native Fibre Channel','The Nexus uses a separate native Fibre Channel uplink to the SAN. Keep that established path and its zoning intact while restoring the server trunk.','mds9300'],
          ['Backup coordinator and storage volume','Separate LAN and SAN checks','Verify the LAN connection, then send a read pinned to each SAN path to identify which fabric delivered the data.'],
        ],
        lab:'nexus-fcoe-trunk-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus5600/sw/fcoe/7x/b_5600_FCoE_Config_7x/configuring_fcoe_vlans_and_virtual_interfaces.html',
      },
      {
        name:'Allocate a hardware port group to an isolated pilot',
        story:'Trace an optical connection from its physical slot to its virtual device context before configuring the service.',
        nodes:[
          ['Nexus 7009 admin VDC','Chassis resources and interface assignment','Read line-card inventory and context ownership. Allocating an interface can move its whole hardware group and remove the former configuration.','n7k-c7009'],
          ['F3 48-port line card','Six hardware groups of eight ports','Inspect which ports the requested socket shares. Use an unused group when a neighbor carries production traffic.','n7k-f348xp-25'],
          ['Pilot virtual device context','Newly assigned interface and existing pilot VLAN','Switch into the owning context to bring up the new physical interface. A VLAN number can exist independently in both pilot and production.'],
          ['Pilot and production services','Reachability and scope checks','Test pilot connectivity and the production backup path, then confirm that the pilot cannot reach the production service.'],
        ],
        lab:'nexus-vdc-port-group-allocation',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus7000/sw/vdc/config/cisco_nexus7000_vdc_config_guide_8x/managing-vdc.html',
      },
    ],
    supporting:['Other installed aggregation hardware','Compare the fixed Nexus 6001 with the modular Nexus 6004. Verify installed expansion modules, media, and parent switch support before choosing a FEX connection.','nexus6000'],
  },
  {
    name:'Carrier Ethernet operations',
    track:['carrier-ethernet','Carrier Ethernet operations track'],
    flows:[
      {
        name:'Connect the remote access shelf',
        story:'Follow the customer port through its satellite shelf to the IOS XR host that configures its service.',
        nodes:[
          ['Pilot customer','Assigned 1 GbE access port','The pilot client enters the remote shelf on port 4. Existing customer links use their own attachments.'],
          ['ASR 9000v-V2','10 GbE satellite uplink','Follow the shelf end of the fiber from its designated inter-chassis port. The shelf depends on host discovery and provisioning.','a9kv-v2-ac'],
          ['ASR 9001 host','Approved native SFP+ cage','A connected optic can show carrier on the wrong port. Confirm the configured inter-chassis link, satellite discovery, and the remote port range in IOS XR.','asr-9001'],
          ['Metro application','Host-managed virtual access interface','Use a fresh request from each satellite and check that the pilot and reference use their assigned host links.'],
        ],
        lab:'asr9000-satellite-icl',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/asr9000/software/asr9k-r6-4/nV/configuration/guide/b-nv-system-cg-asr9000-64x.pdf',
      },
      {
        name:'Activate a tagged customer Ethernet attachment',
        story:'Trace a customer frame from a shared Ethernet handoff to the remote customer site.',
        nodes:[
          ['Customer handoff','Market VLAN 310 on a shared link','Identify the new customer tag alongside the existing River service. Their frames arrive on the same physical fiber.'],
          ['ASR 9006 provider edge','Ethernet flow point and bridge domain','Classify the requested VLAN on its own subinterface, normalize its tag for forwarding, and join the approved bridge domain.','asr-9006'],
          ['Remote ASR 9006','Pseudowire and delivery tag','The pseudowire carries Ethernet between the sites. The remote edge delivers Market traffic with its local handoff tag.','asr-9006'],
          ['Market and River endpoints','Forward, return, and scope checks','Verify Market in each direction, confirm the existing River path still works, and check that frames cannot cross between the customers.'],
        ],
        lab:'asr9000-evc-handoff',
        reference:'https://www.cisco.com/c/en/us/support/docs/routers/asr-9000-series-aggregation-services-routers/116453-technote-ios-xr-l2vpn-00.html',
      },
      {
        name:'Reconcile the circuit continuity alarm',
        story:'Compare Ethernet maintenance messages with a customer request after a provider edge was replaced.',
        nodes:[
          ['Replacement ASR 9910','Ethernet maintenance endpoint','Read the approved replacement record and the live endpoint ID. The new endpoint sends periodic continuity-check messages over the existing service.','asr-9910'],
          ['West ASR 9906','CFM cross-check','Compare the endpoint heard on the wire with the configured expectation. A missing expected ID and an unexpected live ID can coexist with working customer traffic.','asr-9906'],
          ['Operation and application checks','Layer 2 loopback and customer transaction','Verify the Ethernet endpoint answers at Layer 2, then collect an independent application response on the same circuit and on a comparison circuit.'],
        ],
        lab:'asr9000-cfm-crosscheck',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/asr9000/software/26xx/interfaces/configuration/guide/b-interfaces-hardware-component-cg-asr9000-26xx/configuring-ethernet-oam.html',
      },
      {
        name:'Validate shaping and priority under load',
        story:'Trace the egress queue that voice and backups share before deciding where to apply the approved policy.',
        nodes:[
          ['Replay source','Concurrent voice, backup, and comparison traffic','Measure the pilot and sibling services in the same load interval. This exposes contention that an idle probe misses.'],
          ['ASR 9904','Pilot VLAN output policy','Read the programmed policy on the pilot subinterface and confirm the neighboring VLAN has its own output policy.','asr-9904'],
          ['Dual-rate service-edge line card','Parent shaping and child queues','Keep the pilot rate limit while giving voice a separate priority queue within it. Read the active queue counters after deployment.','a9k-24x10ge-1g-se'],
          ['Pilot and sibling applications','Fresh performance readings','Confirm voice delay and loss, delivered backup throughput, and the comparison service during a concurrent replay.'],
        ],
        lab:'asr9000-carrier-egress-qos',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/asr9000/software/711x/qos/configuration/guide/b-qos-cg-asr9k-711x/config-hierarchical-mod-qos.html',
      },
    ],
    supporting:['Chassis service access','The route switch processor provides console and management connections. Customer handoffs connect to the installed Ethernet card.','a9k-rsp5-se'],
  },
  {
    name:'Provider automation',
    track:['provider-automation','Provider automation learning path'],
    flows:[
      {
        name:'Steer a service around a maintenance link',
        story:'Trace a segment-routing policy from the controller’s path constraints through the headend’s installed forwarding.',
        nodes:[
          ['Crosswork Network Controller','Traffic-engineering topology and intent','Identify the maintenance affinity and the service that needs a constrained path. Compare candidate paths for required loading and delay.','crosswork-automation'],
          ['SR-PCE','Candidate path computation','Compute a path from the advertised topology and constraints. Confirm which candidate is selected and estimate its headroom under the pilot load.','sr-pce'],
          ['IOS XR headend','Policy and BGP route color','Check the active policy and forwarding for the colored route. An uncolored route to the same tail end can keep using the IGP path.','8101-32fh'],
          ['Pilot and comparison services','Traffic probes','Verify the selected path, offered load, and delay for the pilot. Check the neighboring service independently.'],
        ],
        lab:'crosswork-sr-policy-steering',
        reference:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/crosswork-network-controller/7-2/CNC-Traffic-Engineering/b-cnc-traffic-engineering-7-2/traffic-engineering/srpce.html',
      },
      {
        name:'Measure a forwarding VPWS against its SLA',
        story:'Compare what a VPN service health view measures with the loss and delay an application actually experiences.',
        nodes:[
          ['Provider edge','Attachment and cross-connect state','Confirm both attachment circuits are up. A functioning virtual wire can still have loss in one direction.','ncs5500'],
          ['Crosswork Service Health','Monitoring level and profile','Check which rules evaluate the service. Enable the approved performance monitoring for the specific VPN.','crosswork-service-health'],
          ['Assurance Graph','Directional Y.1731 results','Inspect fresh measurements and the active symptom. The monitoring system can collect successfully while the service breaches its thresholds.','crosswork-service-health'],
          ['Customer and neighboring VPN tests','Independent service evidence','Verify the reported loss direction and confirm that monitoring and service behavior on the adjacent VPN are preserved.'],
        ],
        lab:'crosswork-service-health-probe',
        reference:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/crosswork-network-controller/7-2/ServiceHealthGuide/bk-crosswork-network-controller-7-2-service-health-guide/g-get-started/service-health-monitoring-workflows.html',
      },
      {
        name:'Follow a dial-in telemetry collection job',
        story:'Trace a missing interface sample across the management network and into the configured operations stream.',
        nodes:[
          ['Crosswork Data Gateway','gNMI dial-in client','Identify the gateway assigned to the job, the requested model and path, and the approved source address.','crosswork-data-gateway'],
          ['Provider router management','NCS 560 route processor','Follow the separate operations network from the collector’s source to the router’s gRPC server. Compare access with the approved source rule.','n560-4-rsp4e'],
          ['IOS XR service interface','Current counter value','Read the interface counters directly and check customer forwarding independently. Confirm which sample represents the monitored link.','n560-4-sys-e'],
          ['Operations stream','Configured Kafka destination','Check that a sample from this router and interface appears in the current interval. A working neighboring stream confirms only its own path.','crosswork-data-gateway'],
        ],
        lab:'crosswork-data-gateway-telemetry',
        reference:'https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/crosswork-infrastructure/7-1/AdminGuide/b_CiscoCrossworkAdminGuide_7_1/m-crosswork-data-gateway.html',
      },
      {
        name:'Recover a workflow after a timed-out write',
        story:'Compare a failed workflow step with NSO’s recorded service and live forwarding before choosing how to recover.',
        nodes:[
          ['Crosswork Workflow Manager','Original job and timed-out request','Read the attempted operation and the stable service key. Identify which response is missing.','crosswork-workflow'],
          ['Crosswork NSO','Service read through RESTCONF','Look up the requested service by key and compare the stored attachments against the approved intent.','crosswork-nso'],
          ['Provider edge','Operational attachment and frame test','Verify live forwarding on the requested service. Check another customer circuit separately.','n560-4-sys'],
          ['Workflow replay','Expected and conflicting outcomes','Replay the committed, missing, and conflicting cases. Confirm when the recovery can rely on live state and when it should stop for review.','crosswork-workflow'],
        ],
        lab:'crosswork-workflow-timeout-recovery',
        reference:'https://developer.cisco.com/docs/crosswork/workflow-manager/getting-started/',
      },
    ],
    supporting:['Standalone assurance instruments','A Crosswork Assurance sensor can provide an independent measurement point in a supported deployment. The VPWS practice ticket measures the circuit from its native router endpoints.','sky-mod10g-a'],
  },
  {
    name:'Service provider',
    track:['provider-core','Provider core operations learning path'],
    flows:[
      {
        name:'400G optical handoff',
        story:'Trace a native 400GbE routed link over a duplex single-mode fiber pair.',
        nodes:[
          ['West router','400GbE port','Set the intended native port mode and verify the hardware supports the optic and mode.','8101-32fh'],
          ['Patch frame','Duplex single-mode fiber','Trace the lead to the expected remote router. Light from a local loop does not verify the intended far end.'],
          ['East router','400GbE far end','Match the optic and approved MTU. Use a traffic sample to verify link health and forward error correction.','8808-sys'],
        ],
        lab:'provider-400g-fr4-turnup',
        reference:'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/datasheet-c78-743172.html',
      },
      {
        name:'IS-IS maintenance drain',
        story:'Follow the installed west-to-east path after a metric change moves traffic onto the alternate core router.',
        nodes:[
          ['PE-WEST','IS-IS path selection','Stage the new north-facing link metric, then apply it for a short confirmation window. The running route changes only after commit.','8101-32h'],
          ['P-SOUTH','Alternate core path','Becomes the selected next hop when the north path has a higher total metric. The north link stays available to IS-IS.','8808-sys'],
          ['PE-EAST','Loopback destination','Replies to the test traffic. Examine the west-to-east route and use a probe before you confirm the change.','cisco8200xr'],
        ],
        lab:'ios-xr-confirmed-drain',
        reference:'https://www.cisco.com/c/en/us/td/docs/iosxr/cisco8000/system-management/b-system-management/m-conf-mgmt-commands.html',
      },
      {
        name:'MPLS Layer 3 VPN',
        story:'Follow a customer packet across the provider core, then account for the separate return route.',
        nodes:[
          ['Customer edge','Source site','Sends packets to the carrier handoff and exchanges customer routing information with the provider edge.','c8300'],
          ['Ingress provider edge','Customer VRF','Looks up the destination in the customer routing table and adds labels for transport and VPN forwarding.','cisco8100xr'],
          ['Provider core','MPLS backbone','Forwards based on the transport label. Customer routes live on the provider edges in this design.','8808-sys'],
          ['Egress provider edge','VPN route import','Uses the VPN label and routing information for delivery. Check that this edge imports the permitted customer-prefix route for return traffic.','ncs5500'],
          ['Remote customer edge','Access circuit','Receives the packet and routes toward the remote LAN. Probe the service in both directions.','c8300'],
        ],
        lab:'provider-l3vpn-return-target',
        reference:'https://www.cisco.com/c/en/us/td/docs/iosxr/cisco8000/l3vpn/l3vpn-config-cisco8000/mpls-l3vpn-fundamentals-and-core-deployment-w/mpls-layer-3-vpn-services.html',
      },
    ],
    supporting:['Optical transport','A packet router’s port may hand off to an optical transport system. The wavelength moves bits between sites and does not participate in the customer’s VRF.','ncs1000'],
    reference:'https://www.cisco.com/c/en/us/td/docs/iosxr/cisco8000/l3vpn/l3vpn-config-cisco8000/mpls-l3vpn-fundamentals-and-core-deployment-w/mpls-layer-3-vpn-services.html',
    lab:'bgp-import-policy',
  },
  {
    name:'Industrial ring failover',
    story:'Trace the alternate path to a machine endpoint after a single fiber span fails.',
    nodes:[
      ['Cell monitor','Source','Sends a service probe from the production cell.'],
      ['Ring manager','Machine Ethernet','Keeps a loop-free path while the ring is healthy. When a span fails, it opens the alternate forwarding path.','ie3400'],
      ['Replacement ring client','Return fiber','Forwards the probe over the surviving span. Its ring ports and domain must match the ring design.','ie3300'],
      ['Remote I/O','Machine Ethernet','Receives the probe. Test reachability during the fault and again after the span is restored.'],
    ],
    supporting:['Normally blocked segment','The ring manager blocks data on one ring port while the physical ring is healthy. The same port can forward after a single break.'],
    reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/cisco_ie3X00/software/17_4/b_redundancy_17-4_iot_switch_cg/m_mrp_iosxe_iotswitch_17_4.html',
    lab:'industrial-mrp-ring',
  },
  {
    name:'Provider Ethernet handoff',
    story:'Follow a frame from customer VLAN 110 to VLAN 230 through a local provider Ethernet service.',
    nodes:[
      ['West customer edge','Source · VLAN 110','Transmits a tagged Ethernet frame at the assigned handoff.'],
      ['Provider ingress','Attachment circuit','Matches VLAN 110 and removes its local tag before bridging.','ncs540'],
      ['Provider egress','Same bridge domain','Forwards toward the east attachment circuit, which applies its local VLAN 230 tag.','ncs540'],
      ['East customer edge','Destination · VLAN 230','Receives the Ethernet frame with its configured tag. Send a reverse probe to verify the west handoff as well.'],
    ],
    supporting:['Separate customer','An unrelated attachment stays in its own bridge domain even when the two intended customer handoffs can communicate.'],
    reference:'https://www.cisco.com/c/en/us/td/docs/iosxr/ncs5xx/l2vpn/25xx/b-l2vpn-cg-25xx-ncs540/config-virtual-lans-for-layer2-vpns.html',
    lab:'provider-evc-handoff',
  },
  {
    name:'Small office',
    story:'Follow web traffic from a wired small-office device through its Internet gateway.',
    nodes:[
      ['Office endpoint','Source','Uses its local gateway to reach a destination outside the office subnet.'],
      ['Small-site switch','Ethernet','Provides staff access and carries the tagged guest VLAN on the uplink.','c1200'],
      ['Office gateway','LAN uplink','Routes toward the provider and applies the office’s firewall and translation policy.','mx'],
      ['Internet service','WAN handoff','Receives the request. Check the LAN, gateway policy, and WAN handoff independently when Internet access fails.'],
    ],
    supporting:['Device administration','Cisco Business Dashboard manages supported devices. Verify compatibility before using it with equipment from multiple product families.','business-dashboard'],
    reference:'https://www.cisco.com/c/en/us/support/smb/product-support/small-business.html',
    lab:'small-office-managed-uplink',
  },
  {
    name:'Metro optical transport',
    story:'Follow an Ethernet circuit across a shared fiber span and identify where its wavelength is added and dropped.',
    nodes:[
      ['Client handoff','Ethernet','Presents the client signal to a transponder. A live client link can coexist with a down line-side circuit.'],
      ['West transponder','Coherent line signal','Maps client data onto the assigned wavelength. Match the line frequency to the downstream filter.','ncs1004'],
      ['West mux','Channel to common port','Combines the assigned wavelength and existing channels on one shared fiber span.','optical-passive'],
      ['East demux','Common to channel port','Splits the wavelengths by their physical channel ports. The drop port must match the remote receiver allocation.','optical-passive'],
      ['East transponder','Coherent receive','Locks to the assigned line signal and delivers client traffic. Verify both the new circuit and neighboring services after commissioning.','ncs1004'],
    ],
    supporting:['Active line systems','Longer or more complex deployments can add amplification or wavelength switching. Account for those stages separately from the client Ethernet handoffs.','ncs1010'],
    reference:'https://www.cisco.com/c/en/us/td/docs/optical/ncs1014/26xx/configuration/guide/ncs1014-config-guide-26xx/m-mols-20.html',
    lab:'optical-wavelength-handoff',
  },
  {
    name:'Installed optical transport',
    track:['installed-optical-transport','Installed optical transport learning path'],
    flows:[
      {
        name:'Restore an ODU0 client on a healthy OTU4 trunk',
        story:'Trace one Gigabit Ethernet handoff through the carrier shelf, the assigned optical data unit, and the far-end dispatch port.',
        nodes:[
          ['West Gigabit client','SFP faceplate and local Ethernet carrier','Trace the port where the lead lands and compare it with the approved client assignment.','ncs4k-24lr-o-s'],
          ['NCS 4016 fabric','Local permanent ODU0 connection','Read which client the programmed connection binds to the trunk subchannel and update the one affected mapping.','ncs4016-sa-ac'],
          ['Shared OTN trunk','OTU4 framing over matching CPAK optics','Read line framing separately from the lower-rate service and protect the independent metering subchannel.','ncs4k-2h-o-k'],
          ['East NCS 4009','Fixed remote client mapping','Compare the dispatch test in both directions with a fresh metering record on the shared trunk.','ncs4009-sa-ac'],
        ],
        lab:'ncs4000-odu0-handoff',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/ncs4000/software/configure/guide/configurationguide/configure-circuits-ctc.html',
      },
      {
        name:'Restore the optical supervisory neighbor',
        story:'Follow the 1510 nm supervisory signal from the line into the local controller while customer wavelengths stay in service.',
        nodes:[
          ['Remote ANSI shelf','Shared incoming optical span','The protected Ethernet circuit still forwards while the remote shelf is missing in CTC.','15454-sa-hd'],
          ['OPT-BST-E','LINE RX and OSC TX','Follow the incoming OSC signal to the booster’s local OSC output. The C-band payload continues through the original optical path.','15454-opt-bst-e'],
          ['ONS 15454 M6 TNCE','Primary physical SFP1 receiver','Use the labeled receive jumper and verify the distinction between the controller faceplate and CTC’s provisioning port numbers.','15454-m-tnce-k9'],
          ['Cisco Transport Controller and customer endpoints','Management and payload evidence','Refresh the remote shelf and current alarms. Independently run a new bidirectional Ethernet test.','15454-m6-sa'],
        ],
        lab:'ons15454-osc-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/optical/r11/dwdm/linecard-config/guide/b-ons-line-card-configuration-r11/b-ons-line-card-configuration-r11_chapter_011.html',
      },
      {
        name:'Commission an ODU circuit on a diverse duct',
        story:'Compare the routed fiber records for two proposed paths and see which links share a physical risk.',
        nodes:[
          ['Existing ODU tunnel','Original service on the River duct','Read the established 1+0 circuit’s head node, recorded route, and shared-risk group.','ncs4016-sa-ac'],
          ['Universal OTN card','Second circuit and CTC route record','Request diversity against the existing circuit and verify the new route’s available capacity and recorded shared-risk groups.','ncs4k-4h-opw-qc2'],
          ['River and Ridge conduits','Independent physical failure domains','Simulate loss of the River duct. Check which optical paths actually fail together.'],
          ['East OTN terminal','Separate service probes','Compare both ODU circuits and the independent meter before, during, and after the rehearsal.','ncs4009-sa-ac'],
        ],
        lab:'ncs4000-srlg-diversity',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/ncs4000/software/configure/guide/configurationguide/configure-circuits-ctc.html',
      },
    ],
    supporting:['Optical receiver and amplifier ports','Compare the ONS 15454 booster’s span, local payload, monitor, and supervisory connections.','15454-opt-bst-e'],
  },
  {
    name:'Optical transport operations',
    track:['optical-operations','Optical transport operations learning path'],
    flows:[
      {
        name:'Locate excess loss on a span',
        story:'Compare saved traces from both ends of the same fiber and line them up with the route record before interpreting the loss.',
        nodes:[
          ['West line shelf','Archived OTDR trace','Look for a new loss event at its distance from the west measurement point. Note which strand the trace covers.','ncs1010-sa'],
          ['Passive fiber route','Junction distances from both ends','Compare the two viewing distances with the route record. A similar distance from the opposite direction can refer to a different panel.','optical-passive'],
          ['East line shelf','Reverse OTDR and received power','Check the same strand from the far end. Compare post-repair loss and receive power with the approved reference.','ncs1010-sa'],
          ['Training service','Frame and comparison checks','Run traffic on the repaired training circuit in both directions. Compare the independent reference service before reporting recovery.'],
        ],
        lab:'ncs-optical-span-reflectometry',
        reference:'https://www.cisco.com/c/en/us/td/docs/optical/ncs1010/26xx/optical-apps/guide/optical-apps-config-guide-26xx/otdr/c-otdr-overview.html',
      },
      {
        name:'Local ROADM drop and express service',
        story:'Follow an incoming DWDM signal through a node that terminates one wavelength locally and passes another one onward.',
        nodes:[
          ['West line fiber','Composite DWDM signal','The shared span brings both the Midtown pilot and the eastbound reference channel to the same node.'],
          ['NCS 2000 ROADM line card','LINE input and EXP paths','Read the per-channel spectrum and circuit record. Trace which EXP path leads to the local transponder and which path carries the through service.','ncs2k-20-smrfs'],
          ['Midtown local fan-out','MPO-16 to distinct LC pairs','Keep the shared fiber in place. Move only the pilot’s jumper to the assigned pair and check the line receiver.','ncs2k-mf-mpo-16lc'],
          ['Local transponder and east terminal','Client Ethernet and through-channel tests','Restore the pilot client port on the approved drop. Test both pilot directions and independently verify the channel continuing east.','ncs2006-sa'],
        ],
        lab:'ncs2000-roadm-selective-drop',
        reference:'https://www.cisco.com/c/en/us/td/docs/optical/ncs2000/123/b-svo-config-guide-r12-3/provision-reconfigurable-optical-add-drop-cards.html',
      },
      {
        name:'Coherent wavelength and framing',
        story:'Follow a router’s coherent channel across an approved slot and compare optical power, frame lock, and traffic.',
        nodes:[
          ['West router','Hosted coherent QSFP-DD','Check the intended optical application and the actual forward error correction (FEC) mode separately from the 400 GbE client setting.','qdd-400g-zrp-s'],
          ['NCS 1010 line terminals','Assigned slot on shared fiber','Confirm the carrier and that both receivers get light. Optical power alone tells little about how the receivers decode that carrier.','ncs1010-sa'],
          ['East router','Reference profile and coherent DSP','Compare line framing on both ends, then read the coherent processor’s error counters after the west profile matches.','8101-32fh'],
          ['Verification interface','Bidirectional traffic and comparison wavelength','Send a fresh Ethernet test on the pilot interface. Recheck the neighboring wavelength on its own established service.'],
        ],
        lab:'coherent-zrp-line-mode',
        reference:'https://www.cisco.com/c/en/us/td/docs/iosxr/cisco8000/optics-hardware/optics-and-hardware-configuration-guide-cisco8000/configuring-400g-optics-overview/traffic-configuration.html',
      },
      {
        name:'Pluggable line system COM and LINE',
        story:'Distinguish two modules in a router. One creates the coherent wavelength and the other amplifies the two directions of the span.',
        nodes:[
          ['Hosted coherent optic','Duplex LC','The coherent optic sends and receives the wavelength. In a single-channel design its local fiber pair connects to OLS COM.','qdd-400g-zr-s'],
          ['Pluggable OLS','COM and LINE connections','Trace COM toward the local optic and LINE toward the engineered span. Identify the hybrid CS-to-LC cord for each connection.','ons-qdd-ols'],
          ['Engineered span','Designated fiber pair','Check the intended termination in the fiber record. A dark spare pair does not continue to the commissioned endpoint.'],
          ['Far-end router','Coherent receive and Ethernet verification','Verify line lock and traffic in both directions after both cords are installed. Compare a reference service on a physically separate pair.','8201-32fh'],
        ],
        lab:'pluggable-ols-com-line',
        reference:'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/qsfp-dd-plug-open-line-system-ds.html',
      },
    ],
    supporting:['NCS 2000 shelves','Compare controller and service card bays before following line, service-channel, and express connections on the installed cards.','ncs2000'],
  },
  {
    name:'UCS blade and fabric operations',
    track:['classic-ucs','UCS blade and fabric operations track'],
    flows:[
      {
        name:'Trace a 5108 chassis discovery link',
        story:'Follow a staged blade through its chassis I/O module and check whether the Fabric Interconnect recognizes each physical link.',
        nodes:[
          ['UCS 5108 chassis','Blade slots and rear fabric bays','Find the enclosure slot and then locate the two rear I/O modules. Each chassis fabric follows its own connection to the upstream interconnect.','ucsb-5108-ac2-2408'],
          ['UCS 2408 I/O module','25 GbE chassis uplinks','Trace the affected physical lead from IOM B to its assigned server port on FI-B. Keep the working first link and the other chassis fabric connected.','ucs-iom-2408'],
          ['UCS 6454','Server port and active member role','Compare the cable destination with the role configured on the interconnect. A spare port can accept a connector without counting as a recognized chassis member.','ucs-fi-6454'],
          ['UCS Manager inventory','Discovery and operational membership','Verify that the recognized links satisfy the chassis policy and that the per-IOM port channel comes up. Run the staged and existing chassis application checks.','series-servers-unified-computing-ucs-manager'],
        ],
        lab:'ucs5108-uplink-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/ucs-manager/GUI-User-Guides/Infrastructure-Mgmt/4-2/b_UCSM_GUI_Infrastructure_Management_Guide_4_2/b_UCSM_GUI_Infrastructure_Management_Guide_chapter_011.html',
      },
      {
        name:'Reassociate a blade and keep its SAN boot identity',
        story:'Follow a logical server profile from an existing blade to a qualified replacement, then follow its boot request to the same target.',
        nodes:[
          ['UCS Manager','Service profile release and reassociation','Record the current boot policy and assigned identities. Check that the original blade is shut down and the service profile is unassigned before associating the replacement.','series-servers-unified-computing-ucs-manager'],
          ['Replacement B200 M6','Compatible blade VIC','Use a blade with the approved hardware and firmware. Confirm that the new association presents the profile’s existing vNIC and vHBA identities.','ucsb-b200-m6'],
          ['Fabric Interconnect','vHBA traffic onto SAN A or SAN B','Trace each initiator over its assigned fabric. Verify the logged-in WWPN and SAN membership for each path.','ucs-fi-6454'],
          ['Boot array and replacement OS','Existing SAN boot volume','Verify that the replacement boots the same LUN and serves a fresh application request. Compare a reference blade that stayed in service.'],
        ],
        lab:'ucsm-san-profile-move',
        reference:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/ucs-manager/GUI-User-Guides/Server-Mgmt/4-3/b_cisco_ucs_manager_server_mgmt_guide_4_3/m_service_profile_configuraiton.html',
      },
      {
        name:'Commission a native Fibre Channel uplink',
        story:'Keep the working storage path in service while preparing an independent native FC uplink on a replacement interconnect.',
        nodes:[
          ['Blade storage client','Independent Fabric A path','Drain the staged Fabric B path and prove a real I/O request still succeeds over Fabric A before the planned FI-B reload.','ucsb-b200-m6'],
          ['UCS 6454 FI-B','Contiguous unified-port group','Check the configured group in UCS Manager. Set native Fibre Channel for the reserved block while keeping the neighboring Ethernet group in service after the reload.','ucs-fi-6454'],
          ['MDS-B','Native Fibre Channel handoff on VSAN 22','Follow the LC patch and verify the expected initiator login in the correct VSAN. FC carrier alone does not confirm that the server can log in.','mds9300'],
          ['Storage and Ethernet services','Independent post-change probes','Run a fresh I/O check over each storage path and a separate request through the FI-B Ethernet connection.'],
        ],
        lab:'ucs6454-unified-san-uplink',
        reference:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/ucs-manager/GUI-User-Guides/Network-Mgmt/4-3/b_UCSM_Network_Mgmt_Guide_4_3/b_UCSM_Network_Mgmt_Guide_chapter_0100.html',
      },
    ],
    supporting:['Classic and compact fabrics','Compare external Fabric Interconnects with the in-chassis UCS Mini 6324 before tracing ports and chassis attachment.','ucs-fi-6324'],
  },
  {
    name:'UCS X-Series',
    track:['data-center','Data-center fabrics learning path'],
    flows:[
      {
        name:'Application Ethernet',
        story:'Follow traffic from an X-Series blade to a Nexus network through external fabric interconnects.',
        nodes:[
          ['Compute node','Virtual NIC','The server profile attaches a virtual NIC to a selected fabric. The traffic crosses the chassis connector to its Intelligent Fabric Module.','ucs-x410c'],
          ['X9508 fabric module','100 GbE chassis link','The IFM sends traffic to its matching external interconnect. IFM A and IFM B use separate sets of cables.','ucs-x9508-ifm100'],
          ['Fabric Interconnect','Server port to uplink','Discovers the chassis on a server port and forwards Ethernet toward the application network using an upstream link.','ucs-fi-6536'],
          ['Nexus leaf','Data-center Ethernet','Forwards within the assigned network or routes to the application service. A failover test checks whether the alternate server fabric still reaches this destination.','nexus9300'],
        ],
      },
      {
        name:'SAN boot volume',
        story:'Follow a Fibre Channel storage read across the same chassis attachment and out into a separate SAN.',
        nodes:[
          ['Compute node','Virtual HBA','The server uses its Fibre Channel adapter identity to access the authorized boot volume.','ucs-x410c'],
          ['X9508 fabric module','FCoE over unified fabric','The Ethernet chassis link carries Fibre Channel traffic to the corresponding external interconnect.','ucs-x9508-ifm100'],
          ['Fabric Interconnect','FCoE to native Fibre Channel','The interconnect sends FC frames on the configured native FC uplink. Keep the Fabric A and B SAN connections independent.','ucs-fi-6536'],
          ['MDS switch','Fibre Channel fabric','Forwards the frames in the assigned VSAN. Zoning and target-side volume access must permit the initiator.','mds9300'],
          ['Boot array','Storage target','Returns the requested blocks from the boot volume. An in-service read can prove access over one path without rebooting the host.'],
        ],
      },
    ],
    supporting:['PCIe expansion','X-Fabric modules use internal PCIe connectivity for compatible accelerator nodes. Inspect the lower rear module bays to see where those links are implemented.','ucs-x9508-bays'],
    reference:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/UCS_CVDs/hitachi_adaptive_vmware_vsp_design.html',
    lab:'ucs-x9508-fabric-b',
  },
  {
    name:'Installed UCS rack operations',
    track:['installed-ucs-rack','Installed UCS rack operations learning path'],
    flows:[
      {
        name:'Boot a diagnostic image once through Cisco IMC',
        story:'Trace the remote console and one-time boot device through the dedicated management path, then verify the installed system over the separate host network.',
        nodes:[
          ['Operations station','Independent management access and approved image','Verify the dedicated management route and the staged diagnostic image before interrupting the server.'],
          ['Cisco IMC','vKVM and temporary virtual DVD','Open virtual KVM, map the approved image and verify the one-time vDVD override alongside the saved boot order.','cimc'],
          ['UCS C220 M6S','UEFI, local storage, and installed system','Boot the read-only diagnostic, capture the volume report, and unmap the image before resetting to the existing system disk.','ucsc-c220-m6s'],
          ['Inventory client','Application access over the original host link','Run a fresh request from the workload network and verify the management path still responds.'],
        ],
        lab:'ucs-cimc-virtual-media-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/sw/gui/config/guide/4_2/b_cisco_ucs_c-series_gui_configuration_guide_42/b_Cisco_UCS_C-series_GUI_Configuration_Guide_41_chapter_0111.html',
      },
      {
        name:'Recover a degraded local RAID 1 mirror',
        story:'Follow a physical-drive alarm from the management plane to its slot, through rebuild and back to an optimal local volume.',
        nodes:[
          ['Cisco IMC','Controller alarm and chassis identification','Read the original virtual drive and the failed member’s slot. Turn on the target chassis Locator LED and verify the workload is still serving.','cimc'],
          ['UCS C240 M6SX','Numbered front SAS drive bays','Confirm the amber drive indicator at the expected slot. Remove the authorized failed member and seat the approved spare in the same bay.','ucsc-c240-m6sx'],
          ['Local RAID controller','Rebuild of the existing mirrored volume','Observe the rebuild in progress and confirm the original volume becomes optimal with both members online.'],
          ['Application client','Independent network and storage check','Write a fresh order canary and read it back through the server workload network during and after the rebuild.'],
        ],
        lab:'ucs-c240-m6-raid-drive-rebuild',
        reference:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/c240m6/install/b-c240-m6-install-guide/m-maintaining-the-server.html',
      },
      {
        name:'Fail over between two independent VIC hardware groups',
        story:'Match two host vNICs to separate physical port groups and prove the serving path actually changes during a planned link fault.',
        nodes:[
          ['UCS C240 M6SX','Host active-backup bond','Read the preferred and standby vNICs. Cisco IMC remains available through its dedicated management interface.','ucsc-c240-m6sx'],
          ['UCS VIC 1467','Two hardware uplink groups','Trace the existing and proposed 25 GbE connections to the installed port pairs. Preserve the adapter configuration and move only the standby DAC.','ucsc-m-v25-04'],
          ['Nexus top-of-rack switches','Two distinct workload attachments','Enable the approved standby switchport, verify both host arms, and briefly isolate the assigned preferred port.','n9k-c93180yc-fx3'],
          ['Application client','Failover, management, and preferred-path recovery','Check a new application transaction over the standby group, confirm management reachability, and verify return to the original preferred group.'],
        ],
        lab:'ucs-vic-1467-uplink-pair',
        reference:'https://www.cisco.com/c/en/us/support/docs/servers-unified-computing/ucs-c-series-rack-servers/214564-vic-14xx-in-standalone-and-ucsm-integra.html',
      },
    ],
    supporting:['Rack server connection comparison','Compare dedicated Cisco IMC, onboard Ethernet, and optional adapter slots across C220 rack-server generations.','ucs-c220'],
  },
  {
    name:'Compute and fabric operations',
    track:['compute-fabric','Compute and fabric operations learning path'],
    flows:[
      {
        name:'Intersight server profile',
        story:'Follow a reviewed pilot policy from a template and profile to the running host and its two data paths.',
        nodes:[
          ['Intersight operator','Policy and template associations','Estimate which profiles a shared policy change affects. Attach pilot-specific policies before deploying.','intersight'],
          ['Assigned server profile','Deployment and activation','Inspect what is staged and what is running. Respect the approved workload evacuation and reboot window when the change requires activation.','intersight'],
          ['X410c pilot','Virtual NIC placement','After activation, check the effective VLAN configuration on data-a and data-b. Each vNIC connects to a different UCS fabric.','ucsx-410c-m8'],
          ['Fabric Interconnect','Upstream application access','Verify an application request through each fabric before returning the original workload to the pilot.','ucs-fi-6536'],
        ],
        lab:'intersight-server-profile-pilot',
        reference:'https://www.cisco.com/c/en/us/td/docs/unified_computing/Intersight/b_Intersight_Managed_Mode_Configuration_Guide/m_server_profiles.html',
      },
      {
        name:'Nutanix standby uplink',
        story:'Follow a storage operation from an AHV guest to its Controller VM and across the surviving UCS fabric.',
        nodes:[
          ['AHV guest','Datastore operation','A guest application can have network connectivity during failover and still depend on distributed storage for a successful response.','ucs-nutanix'],
          ['X215c host','Virtual switch bond','When the active uplink becomes unavailable, the standby vNIC takes over. It must carry the host and Controller VM VLAN as well as the guest VLAN.','ucsx-215c-m8'],
          ['Fabric Interconnect B','Tagged cluster and guest paths','Forward tags between the host-facing vNIC and the data-center network. Verify the allowed VLANs on the affected host and upstream.','ucs-fi-6536'],
          ['Peer Controller VM','Replicated storage','Check peer connectivity and a read-back of a replicated test write. Test the guest service before restoring the preferred uplink.','ucs-nutanix'],
        ],
        lab:'ucs-nutanix-redundant-uplink',
        reference:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/UCS_CVDs/CCHC_Nutanix_IMM.html',
      },
      {
        name:'GPU backend rail',
        story:'Follow a 400GbE transfer between same-rank NICs on separate servers using the assigned leaf.',
        nodes:[
          ['C885A GPU server','A GPU-associated backend NIC','Match the NIC rank and the leaf in the rack plan. Verify the far end even when the NIC sees 400GbE carrier.','ucsc-885a-m8-h23'],
          ['Nexus backend leaf','Two-way rail design','In this design, odd NICs attach to the first leaf and even NICs attach to the second. Same-rank peers share a leaf.','n9k-c9332d-gx2b'],
          ['C885A peer','RDMA and collective test','Confirm a transfer across the repaired rail, then run a collective that depends on all GPU ranks.','ucsc-885a-m8-h23'],
        ],
        lab:'ucs-gpu-backend-rail-repair',
        reference:'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/UCS_CVDs/cisco_aipod_pure.html',
      },
    ],
    supporting:['Server hardware management','Cisco IMC provides an independent view of server power and console. Compare it with the workload front end and the GPU backend when triaging a rack outage.','cimc'],
  },
  {
    name:'Storage fabric',
    track:['storage','Fibre Channel storage learning path'],
    flows:[
      {
        name:'Host-to-volume path',
        story:'Trace a storage operation over one path of an independently redundant Fibre Channel SAN.',
        nodes:[
          ['Database server','Fibre Channel HBA','An application issues storage I/O. One of the host’s available paths carries it to the storage fabric.','ucs-c240'],
          ['SAN edge switch','Host port','Logs in the initiator and forwards frames for the assigned fabric. The active zone determines which target the initiator can reach.','mds9100'],
          ['SAN director','Fabric switching','Moves traffic between installed line cards. Reserve capacity on the surviving fabric before taking a director out of service.','ds-c9710'],
          ['Storage array','Target port','Presents the assigned volume to the host. Verify the target’s volume permissions as well as fabric zoning.'],
        ],
      },
      {
        name:'Inter-switch trunk',
        story:'Follow Fibre Channel traffic on a two-member PortChannel between switches in the same SAN.',
        nodes:[
          ['Host-facing switch','VSAN membership','Classifies the frames into their fabric and forwards them on a working trunk member.','mds9300'],
          ['Inter-switch PortChannel','Trunk members','Carries the approved VSANs across both switches. Compare per-member CRC, transmit wait, and credit-loss counters under load.','mds9300'],
          ['SAN director','Remote trunk','Receives the frames through its installed Fibre Channel card. A trunk can carry traffic on one member while the other reports physical errors.','ds-c9710'],
          ['Storage array','Test workload','Confirms that the recovered trunk carries storage I/O. Test the approved VSANs while replaying load.'],
        ],
        lab:'mds-isl-credit-loss-repair',
        reference:'https://www.cisco.com/c/en/us/td/docs/dcn/mds9000/sw/9x/configuration/interfaces/cisco-mds-9000-nx-os-interfaces-configuration-guide-9x/congestion_avoidance_isolation.html',
      },
    ],
    supporting:['Second fabric','A separate HBA, switch, and target connection can provide another path. Host multipathing and a controlled failover exercise prove whether it can carry the workload.','mds9300'],
    reference:'https://www.cisco.com/c/en/us/td/docs/dcn/mds9000/sw/9x/configuration/fabric/cisco-mds-9000-nx-os-fabric-configuration-guide-9x.pdf',
    lab:'san-fabric-failover',
  },
  {
    name:'Desk phone',
    story:'Follow boot and registration for a Cisco desk phone on an office voice VLAN.',
    nodes:[
      ['Desk phone','Source','Powers on and learns voice network settings from the access network.','phone9800'],
      ['Access switch','PoE Ethernet','Provides power and advertises, through a supported discovery protocol, the voice VLAN to use.','c9300'],
      ['Voice network','Voice VLAN','Provides IP configuration through DHCP. In this example, Option 150 supplies the provisioning server address.'],
      ['Call control','Routed IP path','Receives SIP registration after the phone obtains its provisioning configuration. Media transport may follow a separate path.','cucm'],
    ],
    supporting:['Provisioning','The provisioning service supplies endpoint configuration. A working phone Ethernet link alone says little about whether provisioning or registration succeeded.','cucm'],
    reference:'https://www.cisco.com/c/en/us/support/docs/unified-communications/unified-communications-manager-version-115/220669-understand-sip-ip-phone-registration-pro.pdf',
    lab:'phone-registration',
  },
  {
    name:'Multicast video and campus delivery',
    track:['multicast-delivery','Multicast video and campus delivery learning path'],
    flows:[
      {
        name:'Keep receiver memberships active',
        story:'Follow a video group through an isolated Layer 2 VLAN. Compare which ports get video right after a tune and after dynamic memberships have had time to age.',
        nodes:[
          ['Classroom encoder','Continuous multicast stream','Verify the source is still sending when a decoder loses video.'],
          ['Catalyst 9300 access switch','IGMP snooping and local querier','Compare group members over time. The querier sends periodic queries that let receivers refresh the switch’s membership state.','c9300-24p'],
          ['Subscribed decoders and fixed recorder','Dynamic and static forwarding entries','Read both dynamic receiver ports after the aging window. Use the fixed recorder to confirm the video source remains available.'],
          ['Nonmember capture port','Independent video payload observation','Capture video separately from listener control traffic to verify which traffic reaches the nonmember port.'],
        ],
        lab:'multicast-snooping-querier',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-12/configuration_guide/ip_mcast_rtng/b_1712_ip_mcast_rtng_9300_cg/configuring_igmp.html',
      },
      {
        name:'Restore a shared multicast tree between buildings',
        story:'Follow receiver interest toward a rendezvous point, then check that forwarding reaches the correct access ports.',
        nodes:[
          ['Video encoder','Existing administratively scoped multicast group','Confirm the address used by the video source and select the corresponding group at the receiver.'],
          ['Multicast core','Rendezvous point for PIM sparse mode','Read the RP mapping and compare it with the approved shared tree.','campus-video-multicast'],
          ['Building last hop','PIM transit and receiver VLAN','Restore PIM on the appropriate routed interface while preserving unicast routes.','c9500-48y4c'],
          ['Receiver access switch','IGMP snooping forwards to known members','Confirm the subscribed decoder gets the video and the nonmember access port does not.','c9300-24p'],
        ],
        lab:'pim-video-stream',
        reference:'https://www.cisco.com/c/en/us/support/docs/ip/ip-multicast/9356-48.html',
      },
      {
        name:'Receive only the intended SSM source',
        story:'Follow an IGMPv3 INCLUDE report as it selects one source while two encoders can transmit to the same group.',
        nodes:[
          ['Program and test encoders','Two sources use a shared group address','Identify the approved source in the channel plan. Check the competing sender actually transmits during the exclusion test.'],
          ['Catalyst 8300 first hop','Routed source networks','Compare source-side counters for the program and test encoders.','c8300-1n1s-4t2x'],
          ['Catalyst 9500 last hop','IGMPv3 receiver VLAN and SSM state','Confirm the subscription includes the source address. Compare the resulting multicast route and its outgoing VLAN.','c9500-48y4c'],
          ['Room decoder','Fresh capture and playback','Decode a new frame from the approved source and confirm the other sender stays outside the receiver VLAN.'],
        ],
        lab:'multicast-ssm-subscription',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9500/software/release/17-18/configuration_guide/ip_mcast_rtng/b_1718_ip_mcast_rtng_9500_cg/configuring_ssm.html',
      },
      {
        name:'Correct the multicast reverse path',
        story:'Compare the route selected for unicast with the upstream neighbor that can carry the multicast tree.',
        nodes:[
          ['Video source','Known SSM source and group','Confirm a sender is active before diagnosing the receiving gateway.'],
          ['Building last-hop Catalyst','Unicast-only transit and PIM transit','Compare the unicast route, selected RPF interface, and actual PIM neighbors. Apply an authorized host-specific multicast route.','c9500-48y4c'],
          ['Subscribed decoder','Receiver VLAN on the outgoing interface list','Verify the new incoming interface and the existing receiver VLAN, then decode a fresh sample.'],
          ['Unicast test client','Independent application check','Recheck the unicast table and perform a new request over the original transit.'],
        ],
        lab:'multicast-rpf-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9500/software/release/26-x/configuration_guide/ip_mcast_rtng/b_26x_ip_mcast_rtng_9500_cg/configuring_basic_ip___multicast_routing.html',
      },
      {
        name:'Recover a Cisco Vision display output',
        story:'Follow a live channel to the media player, then trace the separate HDMI link. A local test sample helps locate the break.',
        nodes:[
          ['Video headend','Live video multicast channel','Compare the channel in the venue plan with the packets at the intended player-facing port.'],
          ['Venue access switch','Wired multicast, management traffic, and PoE+','Check link, power, and reception while the comparison player remains on its own port.','c9300-24p'],
          ['Cisco Vision SV-4K','HDMI ingest and separate display output','Trace the display lead to the correct output. Keep the channel assignment and the live network connection in service.','sv-dmp-4k-na-k9'],
          ['Target and reference displays','New local pattern and live content','Verify a local picture on the target screen, then confirm new frames at both displays on the expected live channel.'],
        ],
        lab:'vision-display-output',
        reference:'https://www.cisco.com/c/en/us/td/docs/Sports_Entertainment/cisco-vision/dynamic-signage-director/operations-guides/6-2/cv-ops-gd-6-2/opsguide-10.html',
      },
    ],
    supporting:['Player management','Use Cisco Vision Director to verify channel assignments and player status while checking multicast transport and HDMI on their own paths.','cisco-vision-director'],
  },
  {
    name:'Installed collaboration endpoints',
    track:['installed-collaboration','Installed collaboration endpoint learning path'],
    flows:[
      {
        name:'Restore a shared line on one registered phone',
        story:'Trace the Dispatch number from its virtual line record to the key currently loaded on the replacement reception phone.',
        nodes:[
          ['Cisco 8851 MPP','Registered desk endpoint','Confirm the primary line and read the physical phone’s line keys. Keep the existing voice LAN and registered device in service.','cp-8851-3pcc-k9'],
          ['Webex Calling','Virtual line and device assignment','In Control Hub, verify the existing Dispatch line and add an appearance through Configure Lines. Use Actions › Apply Changes on the target device.','webex-calling'],
          ['Reception and Dispatch','New and existing line appearances','Place a fresh call to Dispatch. Confirm that the replacement rings alongside the original desk, then answer on the intended device.','cp-8851-3pcc-k9'],
          ['Test caller','Primary, shared, and reference calls','Verify a call from the newly available line key and confirm the original Dispatch desk and Reception primary line still work.'],
        ],
        lab:'webex-8851-shared-line',
        reference:'https://help.webex.com/en-us/article/nthc9kbb/Multi-line-support-in-Webex-Calling-using-virtual-profiles',
      },
      {
        name:'Separate camera control from a missing HDMI feed',
        story:'Follow the room camera, presentation input, and external meeting connection from the room to a remote participant.',
        nodes:[
          ['Cisco Quad Camera','Separate Ethernet control and HDMI video','Trace the powered camera’s Ethernet connection and HDMI output. The control path can work while the selected video input has no signal.','quad-camera'],
          ['Cisco Codec EQ','Camera input and independent laptop input','Read the detected connector and main input state. Move only the camera HDMI lead in the maintenance window and leave the laptop input on its original path.','codec-eq'],
          ['Webex test meeting','External room network and participant media','Start a fresh call after the room returns. Check that video and audio reach the remote participant.','webex-meetings'],
          ['Remote participant','Separate camera and presentation checks','Verify live motion in the room video and receive a fresh slide on the presentation stream.'],
        ],
        lab:'room-camera-signal-path',
        reference:'https://www.cisco.com/c/dam/en/us/td/docs/telepresence/endpoint/camera/precisionhd/user_guide/cisco-conferencing-camera-guide.pdf#page=16',
      },
      {
        name:'Diagnose fax delivery after call setup succeeds',
        story:'Follow the analog station lead through the ATA and compare the signaling and media states of the fax call.',
        nodes:[
          ['Cisco ATA 191','Analog FXS line and separate IP uplink','Move the fax jumper to its assigned station port. Verify dial tone and Ethernet registration independently.','ata191-k9'],
          ['Cisco Unified CM','Preferred Fax Mode on the selected device','Read the original applied profile. Save and apply the approved fax relay mode for this ATA in the maintenance window.','cucm'],
          ['SIP voice gateway','Voice call setup and fax media negotiation','Compare G.711 pass-through before the change with successful T.38 negotiation after the adapter receives its profile.','cube'],
          ['Far-end fax and reference phone','Fresh page delivery and voice check','Send new test pages in both directions and place a separate two-way voice call.'],
        ],
        lab:'ata191-fax-relay',
        reference:'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cata/191/english/admin-guide/at91_b_ata191-admin-guide/at91_b_ata191-admin-guide_chapter_0100.html',
      },
    ],
    supporting:['Room and desk peripherals','Compare the Room Kit’s codec and peripherals with an integrated Board Pro that has its own display, camera, and microphones.','board-pro-75-g2'],
  },
  {
    name:'Mobile voice access',
    track:['mobile-voice','Mobile voice access learning path'],
    flows:[
      {
        name:'Follow downstream wireless voice priority',
        story:'Trace one side of the call from the wired RTP stream to the access point’s wireless voice queue.',
        nodes:[
          ['Far-end test phone','Wired RTP marked EF','Confirm that RTP reaches the controller with the intended marking and that call setup has already succeeded.'],
          ['Catalyst 9800-L','WLAN egress QoS and CAPWAP','Check the output policy for the assigned WLAN profile. Compare the marking received from the wire with the marking sent toward the AP.','c9800-l-c-k9'],
          ['CW9166I radio','User priority and wireless access category','Follow the DSCP mapping into the wireless queue. Compare test voice and ordinary best-effort traffic.','cw9166i'],
          ['Cisco 9821','Fresh two-way audio while other traffic is active','Test the repaired phone and the independent reference handset. Compare the direction that was affected.','wp-9821-bun-k9'],
        ],
        lab:'wireless-phone-downstream-qos',
        reference:'https://www.cisco.com/c/en/us/support/docs/wireless/catalyst-9800-series-wireless-controllers/222241-configure-validate-and-troubleshoot-wire.html',
      },
      {
        name:'Restore a DECT multicell branch',
        story:'Follow a live call from one DECT cell to the next and confirm the serving base changes while the call stays active.',
        nodes:[
          ['Roving handset','Paired DECT device with an active call','Start at the working East cell and walk through the overlap at the corridor toward the West cell.','cp-6825-rgd-na-k9'],
          ['Replacement DBS210','PoE uplink and multicell chain ID','The base can reach the LAN while it waits for DECT synchronization. Confirm the intended chain settings and verify the secondary becomes ready.','dbs-210-3pc-na-k9'],
          ['Voice access switch','Existing Ethernet and SIP path','Verify the base still has power and LAN connectivity through the scoped reboot and after the handoff.','c9300'],
          ['Remote call peer','Live two-way media and a stationary reference call','Check the same call survives the movement and that the stationary East handset still works.'],
        ],
        lab:'dect-multicell-sync',
        reference:'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cuipph/MPP/6800-DECT/adminguide/p685_b_dect-phone-6800-administration-guide/p685_b_dect-phone-6825-administration-guide_chapter_0101.html',
      },
      {
        name:'Extend coverage with a DECT repeater',
        story:'Plan the overlap between the serving base and a locally powered repeater, then place a new call from the extended coverage area.',
        nodes:[
          ['Hall base','Serving DECT cell and wired IP uplink','Use the base’s Repeaters page to register the supported repeater. Account for the temporary base reboot during registration.','dbs-210-3pc-na-k9'],
          ['Hall repeater','Local DC and DECT backhaul','Use a location the serving base can reach that also extends coverage to the hallway. Verify the registered DECT sync source.','rpt-110-3pc-na-k9'],
          ['Hallway handset','Coverage survey and live audio','Take a new survey reading and place a fresh call from the previously uncovered location.','cp-6825-rgd-na-k9'],
          ['Office base','Independent DECT cell','Compare a fresh office reference call to confirm the scoped change did not affect the separate serving base.','dbs-110-3pc-na-k9'],
        ],
        lab:'dect-repeater-placement',
        reference:'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cuipph/MPP/6800-DECT/adminguide/p685_b_dect-phone-6800-administration-guide/p685_b_dect-phone-6825-administration-guide_chapter_0101.html',
      },
    ],
    supporting:['Calling and network verification','Trace endpoint registration, media flow, and radio coverage as separate observations from the affected device.','dect6800'],
  },
  {
    name:'Voice edge and contact center',
    track:['voice-edge','Voice edge and contact center learning path'],
    flows:[
      {
        name:'Inbound carrier call through CUBE',
        story:'Follow the same called number across the carrier leg and the Webex Calling leg of a Local Gateway.',
        nodes:[
          ['Carrier call','Inbound SIP INVITE','Read the carrier’s called number and caller identity separately. Check which format it uses for the newly assigned destination.'],
          ['Cisco CUBE Local Gateway','Inbound and outbound dial peers','Compare each leg. Normalize only the approved called number before sending it to Webex Calling. The router hosts the voice-edge function.','cube'],
          ['Webex Calling','Trunk and assigned number','Verify the trunk, then trace the actual destination’s lookup and call routing. A registered trunk can carry a call that the remote dial plan rejects.','webex-calling'],
          ['Reception phone','Answer and two-way media','Confirm the expected phone rings and verify audio in both directions. Repeat the control call to the existing service desk.','dp-9861'],
        ],
        lab:'webex-local-gateway-pstn',
        reference:'https://help.webex.com/en-us/article/jr1i3r/Configure-Local-Gateway-on-Cisco-IOS-XE-for-Webex-Calling',
      },
      {
        name:'Analog handset on a multi-pair breakout',
        story:'Match an individual handset pair to the gateway station port and its cloud workspace assignment.',
        nodes:[
          ['Analog handset','RJ-11 station lead','The handset goes off-hook on an analog pair. In this installation it plugs into its assigned breakout jack.'],
          ['Voice breakout','RJ-11 jacks to the shared RJ-21 bank','Trace the individual station pair before unplugging anything. Other handsets share this RJ-21 trunk.'],
          ['VG410 voice gateway','FXS bank and IP uplink','Read the hook state on the numbered FXS interface. The gateway connects the station to call control over Ethernet.','vg410-24fxs'],
          ['Webex Calling','Control Hub port and workspace','Compare the line selected in Control Hub with the IOS XE port. A call in each direction confirms the correct workspace and handset.','webex-calling'],
        ],
        lab:'vg410-analog-handset',
        reference:'https://help.webex.com/en-us/article/nj4t084/Configure-Your-Cisco-Voice-Gateway-VG400-ATA-in-Control-Hub',
      },
      {
        name:'Branch call control through WAN loss',
        story:'Trace the phone’s normal Unified CM registration and its local SRST path during a controlled WAN outage.',
        nodes:[
          ['Branch SIP phones','Endpoint registration','Find the active call-control server and the provisioned backup registrar on the phone.','dp-9861'],
          ['Central Unified CM','Primary call control and device pool','Install the correct branch reference in the device pool and verify that the phones receive it before the rehearsal.','cucm'],
          ['Branch IOS XE router','Local Unified SRST registrar','When the central path is isolated, verify local registration and place a call between branch extensions.','series-unified-communications-unified-survivable-remote-site-telephony'],
          ['Local carrier route','Separate branch SIP trunk','Verify the approved carrier test while the HQ path is isolated. Then restore the branch WAN and confirm central call control again.','c8300-1n1s-4t2x'],
        ],
        lab:'cucm-branch-srst-rehearsal',
        reference:'https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/cusrst/admin/sccp_sip_srst/configuration/guide/SCCP_and_SIP_SRST_Admin_Guide/srst_overview.html',
      },
      {
        name:'Customer call from entry point to agent',
        story:'Trace a customer’s call through its inbound entry point, queue, and agent offer, then verify the voice handoff.',
        nodes:[
          ['Customer call','Support number and entry point','The inbound number selects an entry point. Confirm that it started the expected published flow.','webex-cc'],
          ['Published flow','Business hours and Queue Contact','Check which flow branch runs and which queue receives the contact during the open interval.','webex-cc'],
          ['Contact-center queue','Call Distribution Group','Compare assigned teams, current agent states, and the intended destination before broadening eligibility.','webex-cc'],
          ['Returns agent','Desktop offer and media','Read the offer at the desktop and confirm that the correct agent can hear and speak with the customer.'],
        ],
        lab:'webex-contact-center-queue',
        reference:'https://help.webex.com/en-us/article/ubg5qd/Create-queues-and-configure-routing-patterns',
      },
    ],
    supporting:['On-premises contact center','Unified CCX uses a Unified CM route point and its own Contact Service Queue. Compare the call path with the Webex Contact Center flow.','series-contact-center-unified-contact-center-express'],
  },
  {
    name:'Webex meeting room',
    track:['collaboration','Voice and video learning path'],
    flows:[
      {
        name:'Meeting setup',
        story:'Follow signaling from a cloud-registered room device through a site that sends Webex HTTPS traffic through an enterprise proxy.',
        nodes:[
          ['Room Bar','Meeting request','The room device asks Webex to join the meeting. For this design, it uses its configured proxy for HTTPS signaling.','room-bar-standard'],
          ['Access switch','Room Ethernet','Provides the room device with a LAN path to its gateway and the configured proxy.','c9300'],
          ['Enterprise proxy','HTTPS signaling','Allows Webex signaling using the published domains. Review the proxy decision when joining fails before media begins.'],
          ['Webex cloud','Session setup','Uses signaling to establish the meeting session and coordinate available media resources. Check the media path before declaring the room ready.','webex-meetings'],
        ],
      },
      {
        name:'Audio, video, and sharing',
        story:'Follow the preferred UDP path for audio, video, and content once the room has joined the meeting.',
        nodes:[
          ['Room Bar','Real-time media','Sends media from its camera, microphone, or presentation input. The room initiates the flow and expects media back from the meeting.','room-bar-standard'],
          ['Access switch','Room Ethernet','Forwards the media packets toward the room gateway. Compare errors and loss here with the readings from the WAN edge.','c9300'],
          ['Internet firewall','Outbound UDP','Allows media to the published Webex media networks and admits replies for the established flow. Verify the selected transport if a meeting joins with poor quality.','sf1200'],
          ['Webex media node','Media exchange','Receives the room stream and returns media from the meeting. Check packet loss and jitter with a live room-to-remote-participant test.','webex-meetings'],
        ],
      },
    ],
    supporting:['Room Navigator','A directly connected Navigator uses the controller port for local control and power. Check this cable independently of the Room Bar’s LAN uplink.','room-navigator-table'],
    reference:'https://help.webex.com/article/WBX000028782',
    lab:'room-navigator-turnup',
  },
  {
    name:'Ethernet optics and cabling',
    track:['ethernet-optics','Ethernet optics and cabling track'],
    flows:[
      {
        name:'Match a single-fiber BiDi pair',
        story:'Follow both transmission directions over one strand from a building meter connection to a central switch.',
        nodes:[
          ['Closet GLC-BX-U','1310 nm transmit, 1490 nm receive','Match the local module to the far-end wavelength pair. The simplex LC socket carries both directions.','glc-bx-u'],
          ['Building fiber frame','Assigned single-mode strand','Confirm the intended route and its measured insertion loss. The panel connects the same strand end to end.'],
          ['Central GLC-BX-D','1490 nm transmit, 1310 nm receive','This optic sends on the wavelength the closet module receives, and listens for the closet’s transmission.','glc-bx-d'],
          ['Meter collector','New reading over the restored link','Verify both switch ports regain link and check a fresh reading from the repaired and reference buildings.'],
        ],
        lab:'ethernet-bx10-strand',
        reference:'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/gigabit-ethernet-gbic-sfp-modules/datasheet-c78-366584.html',
      },
      {
        name:'Validate a duplex 10 GbE building link',
        story:'Trace separate transmit and receive fibers through the distribution frames and compare measured loss with the endpoint application.',
        nodes:[
          ['Local 10GBASE-LR','Duplex LC on single-mode fiber','Confirm the far-end application and local optic before changing the fiber route. Read transmit and receive power as distinct observations.','sfp-10g-lr'],
          ['Building distribution frames','Paired fibers and insertion loss','Trace local transmit to remote receive and the reverse path. Check loss against the approved budget on each direction.'],
          ['Far-end 10GBASE-LR','Compatible 10 GbE optical interface','Confirm the remote device sees usable receive power and a working Ethernet link.','sfp-10g-lr'],
          ['Building service','End-to-end reachability','Verify that a restored physical link carries the intended service.'],
        ],
        lab:'fiber-link-budget',
        reference:'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/data_sheet_c78-455693.html',
      },
      {
        name:'Check 25 GbE power and frame decoding',
        story:'Trace a 25 GbE server connection and identify why optical receive power can be present while the Ethernet link stays down.',
        nodes:[
          ['Nexus host port','Operational Ethernet and FEC mode','Inspect the configured FEC against the optic and far end. A receive power reading establishes optical signal level but cannot establish matching FEC.','n9k-c93180yc-fx3'],
          ['SFP-25G-SR-S pair','Duplex OM4 and RS-FEC requirement','Check that optics and fiber match. This transceiver’s supported application requires RS-FEC.','sfp-25g-sr-s'],
          ['Server VIC','Peer FEC and application traffic','Verify both interfaces use the compatible mode. Check operational speed and error counters during a fresh transfer.'],
          ['Reference server','Independent traffic control','Compare a healthy service request from a different link on the same setup.'],
        ],
        lab:'ethernet-25g-fec',
        reference:'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/unified-computing-system-adapters/ucs-vic-15000-series-ether-fabric-wp.html',
      },
      {
        name:'Trace one DR4 fanout lane',
        story:'Follow four independent 100 GbE links from a configured leaf port through the parallel fiber harness to their assigned remote optics.',
        nodes:[
          ['Nexus leaf','4 × 100 GbE breakout policy','Reserve a supported parent and verify all four child interfaces exist. Check the separate production port independently.','n9k-c9332d-gx2b'],
          ['QDD-400G-DR4-S','MPO-12 APC and four parallel pairs','The approved single-mode harness carries a separate transmit and receive pair for each child. Trace the numbered LC tails at the test rack.','qdd-400g-dr4-s'],
          ['QSFP-100G-DR-S','One compatible 100 GbE optical lane','Use the assigned single-lambda DR endpoint. Both DR and LR4 can have LC sockets even though their optical signals differ.','qsfp-100g-dr-s'],
          ['Storage test endpoint','Fresh traffic through child 3','Confirm the assigned child shows traffic in both directions. Check another child and the unaffected native link as controls.'],
        ],
        lab:'ethernet-dr4-breakout',
        reference:'https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/datasheet-c78-743172.html',
      },
    ],
    supporting:['Duplex 400G comparison','Compare the FR4 module’s duplex LC connection and internally multiplexed wavelengths with the DR4 module’s parallel MPO and independent breakout lanes.','qdd-400g-fr4-s'],
  },
  {
    name:'Installed integrated branch routing',
    track:['integrated-branch-routing','Installed integrated branch routing track'],
    flows:[
      {
        name:'Reclaim a routed flex port for the branch LAN',
        story:'Follow a workstation from the patch panel to its VLAN gateway through an ISR with native routed WAN ports.',
        nodes:[
          ['Checkout workstation','Patch lead and client addressing','Move the lead to the designated port. Check its Ethernet link and see whether a DHCP lease arrives on VLAN 34.'],
          ['Cisco C1111-8P','Integrated flex port and VLAN gateway','Inspect Gi0/1/6, which was left in routed mode after a pilot. Return it to switched access and use the existing gateway Vlan34.','c1111-8p'],
          ['Native WAN handoff','Existing routed Ethernet','Follow the payment service route through GigabitEthernet0/0/0. Preserve the circuit while reclaiming the LAN port.'],
          ['Payment simulator','Checkout and reference tests','Test a fresh checkout transaction from the recovered segment and repeat a transaction from the office PC.'],
        ],
        lab:'isr1100-flex-lan-handoff',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/access/isr1100/software/configuration/guide/isr1100-sw-config/configuring_ethernet_switchports.html',
      },
      {
        name:'Diagnose a DSL download that stalls at larger packet sizes',
        story:'Trace packets from a branch workstation through VDSL2 and PPPoE to an HTTPS server, then compare the size limit with what the TCP sender uses.',
        nodes:[
          ['Cisco C1117-4P','LAN gateway, DSL modem, and PPPoE client','Read the VDSL2 state and Dialer1 MTU. The approved TCP adjustment belongs on the catalog LAN’s routed interface.','c1117-4p'],
          ['DSL access multiplexer','Copper and Packet Transfer Mode','The DSL line carries Ethernet traffic from the branch modem. Verify sync before attributing an IP or application problem to the copper pair.'],
          ['Broadband network gateway','PPPoE termination and IP path','Confirm the active session and probe the path at the measured size limit. Preserve the established provider session.'],
          ['Catalog application','Fresh TCP capture and complete download','Compare the offered maximum segment size with the observed IP budget. Verify a complete transfer over a new connection.'],
        ],
        lab:'isr1100-dsl-pppoe-mtu',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/access/isr1100/software/configuration/guide/isr1100-sw-config/m_configuring_adsl_vdsl.html',
      },
      {
        name:'Restore handset power through an ISR G2 expansion card',
        story:'Trace the phone through the correct EtherSwitch module and then verify both inline power and end-to-end calling.',
        nodes:[
          ['Counter handset','Physical patch and powered device','Identify the copper lead and follow it to the slot and port that can power the handset.'],
          ['EHWIC-4ESG-P','PoE-capable switchport and negotiation','Compare the reference port to the target and check the target speed, duplex, and inline power state.','ehwic-4esg-p'],
          ['Cisco 2911','Compatible power supply and routed services','Confirm the card and PoE supply from inventory. The router’s native Ethernet interfaces have a different role from the EHWIC switchports.','cisco2911-k9'],
          ['Call control','Registration and two-way media','Place fresh calls on both handsets after power returns. Verify the separate branch application stays in service.'],
        ],
        lab:'isrg2-ehwic-poe-negotiation',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/access/interfaces/software/feature/guide/geshwic_cfg.html',
      },
    ],
    supporting:['Branch equipment refresh','Compare the ISR G2’s EHWIC and service module bays with the ISR 4000 generation’s native interfaces and module positions.','isr4331'],
  },
  {
    name:'Installed WAN edge operations',
    track:['installed-wan-edge','Installed WAN edge operations track'],
    flows:[
      {
        name:'Isolate a branch forwarding limit',
        story:'Follow a backup upload across a physical Ethernet handoff and check the router tier and circuit capacity separately.',
        nodes:[
          ['Branch backup host','Repeatable offered load','Send the same upload before and after the change. Use the remote received rate to distinguish link speed from application throughput.'],
          ['ISR4331','Routed WAN port and platform throughput','Compare the negotiated physical link with the operating forwarding tier. Confirm the Performance entitlement and check that the saved setting takes effect after reload.','isr4331'],
          ['Provider circuit','Service capacity','The branch-facing port negotiates at 1 GbE. The contracted circuit serves a lower rate, which the application test must account for.'],
          ['Backup service','Throughput and request completion','Verify the new upload reaches its target. Repeat the independent order status request while the upload runs.'],
        ],
        lab:'isr4000-throughput-recovery',
        reference:'https://www.cisco.com/c/en/us/support/docs/routers/4000-series-integrated-services-routers/217135-performance-license-on-cisco-isr4000.html',
      },
      {
        name:'Stage, activate, and verify IOS XE',
        story:'Trace branch requests first through the standby route, then through the pilot running new software under an uncommitted trial.',
        nodes:[
          ['Branch distribution','Temporary maintenance path','Confirm the branch uses the standby edge during the pilot reload. Run a real request over that path before activating the new package.','c9300'],
          ['Pilot ISR4351','Local console and install-mode flash','Use the independent console to read the installed state and start the approved activation while branch traffic uses the standby.','isr4351'],
          ['Standby edge','Independent routed WAN','Carries the branch requests during the pilot reload. Restore the path through the pilot once the uncommitted image is running.','c8300'],
          ['Inventory API','Trial and committed service checks','Send a fresh request through the pilot before committing. After the commit, verify the install state and both the pilot and neighboring branch application paths.'],
        ],
        lab:'isr4000-staged-install',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/access/isr4400/software/configuration/xe-17/isr4400-sw-config-xe-17/m_installing-the-software-using-install-commands.html',
      },
      {
        name:'Observe a stateful route processor switchover',
        story:'Follow a branch flow during a planned control processor switchover and see what the independent BGP peer retains.',
        nodes:[
          ['Branch client','Continuous application sample','Open new inventory requests throughout the captured switchover interval. Check responses as well as requests.'],
          ['ASR1006-X','Redundant route processors and active ESP','The standby RP takes control. The separate active ESP continues forwarding through the installed interface processor in this autonomous IOS XE rehearsal.','asr1006-x'],
          ['WAN peer','Negotiated BGP graceful restart','Retains the return route during the restart interval. After the neighbor reconnects, verify a refreshed route and a cleared stale flag.','c8500'],
          ['Inventory service','Return route and service continuity','Compare fresh responses during switchover and after route and processor recovery.'],
        ],
        lab:'asr1000-rp-switchover',
        reference:'https://www.cisco.com/c/en/us/td/docs/routers/asr1000/software/configuration/xe-17/asr1000-sw-config-xe-17/high_availability-1.html',
      },
      {
        name:'Stage a physical branch edge replacement',
        story:'Follow an isolated 10 GbE pilot circuit from an installed ISR to a new chassis while the production circuit remains in service.',
        nodes:[
          ['Installed ISR4461','Native optics and service module','Inspect existing 10 GbE handoffs and identify which services depend on the installed module.','isr4461'],
          ['Catalyst 8300 candidate','Required rack space, optics, and service bay','Match the replacement chassis to the available rack space, optics, module requirements, and two independent supplies.','c8300-1n1s-4t2x'],
          ['Pilot client','Physical patch and feed-loss test','Move the 10 GbE pilot lead. Verify the remote test service with both feeds, then with one simulated feed unavailable.'],
        ],
        lab:'branch-edge-refresh',
        reference:'https://www.cisco.com/c/en/us/products/collateral/routers/catalyst-8300-series-edge-platforms/cat-8300-8200-series-edge-plat-og.html',
      },
    ],
    supporting:['ASR 1000 replaceable modules','Compare the route processor’s management and console access, the ESP’s internal forwarding connection, and the adapter that carries the circuit.','asr1000-modules'],
  },
  {
    name:'Embedded system networking',
    track:['embedded-systems','Embedded system networking track'],
    flows:[
      {
        name:'Trace an expansion-board Ethernet jack',
        story:'Follow a packaging scanner from the enclosure jack through the carrier and expansion board to the plant network.',
        nodes:[
          ['Barcode reader','External Ethernet lead','Check the enclosure label against its carrier map before assuming the printed jack number matches an IOS XE port.'],
          ['ESS3300 expansion board','J2 network interface','The carrier forwards the external jack’s Ethernet signals to one of the expansion board interfaces. Read the port status and learned MAC to verify the mapping.','ess-3300-16t-con'],
          ['ESS3300 assembly','Expansion J1 to main-board J2','Four QSGMII lanes carry the expansion traffic to the main switch through the carrier. The switch then forwards the scanner VLAN over its plant uplink.','ess-3300-24t-con-e'],
          ['Plant access switch','Optical trunk','Carries the scanner VLAN and the independent console VLAN. Verify a fresh request on each path after the attachment change.','ie3300'],
          ['Scan collector','New scan event','A fresh barcode and acknowledgement confirm that traffic traversed the correct network end to end.'],
        ],
        lab:'ess3300-expansion-handoff',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/embedded/ess3300/hardware/b-cisco-embedded-services-3300-series-switches-hardware-technical-guide/m-interface-connectors.html',
      },
      {
        name:'Turn up the optical side of a combo WAN',
        story:'Trace a telemetry submission from the cabinet’s switched LAN to its routed optical WAN and the collector.',
        nodes:[
          ['Cabinet logger','Onboard switched Ethernet','Sends a telemetry request through a carrier LAN connection to the router’s internal switched ports.'],
          ['ESR6300','J1, switched LAN, and routed WAN','The carrier’s electrical and SFP paths each lead to a logical WAN. Confirm the interface that owns the plant address and select the approved medium.','esr-6300-con-k9'],
          ['Host carrier','SFP cage for the selected WAN','Trace the fiber to the cage paired with Gi0/0/0. Confirm the active medium independently of the existing copper maintenance circuit on Gi0/0/1.'],
          ['Plant collector','Fresh bidirectional application check','Confirm the new sample and its response traverse the designated optical circuit. Verify maintenance in a separate session over the second WAN.'],
        ],
        lab:'esr6300-carrier-wan',
        reference:'https://www.cisco.com/c/en/us/td/docs/IIOT/routers/embedded/6300/software/config/b_ESR6300_config/b_ESR6300_config_chapter_011000.html',
      },
      {
        name:'Recover management on an XMC+ carrier',
        story:'Compare the management connections of two ESS9300 designs and trace an authorized session after the migration.',
        nodes:[
          ['Previous ESS9300','Dedicated management through the custom carrier','This build exported the board’s optional GigabitEthernet0/0 interface to a dedicated external jack.','ess-9300-10x-e'],
          ['Operations jump host','Isolated management VLAN','Connects to the new switch address through the approved carrier Ethernet jack and the site operations network.'],
          ['ESS9300 XMC+','Carrier copper port and management SVI','Use the supported switched copper path and the operations VLAN interface on this variant. Its enclosure also presents separate rear optical paths for production.','ess-9300-8x16t-w-a'],
          ['Review service','Independent optical workload','Verify a fresh workload record and check that a host in the production VLAN lacks access to the management listener.'],
        ],
        lab:'ess9300-carrier-management',
        reference:'https://www.cisco.com/c/en/us/td/docs/switches/lan/embedded/ess9300/config/b-cisco-embedded-service-9300-series-switches-configuration-guide/m-ESS9300-overview.html',
      },
    ],
    supporting:['Enclosure cooling','Compare the bare ESR6300 board with the factory cooling plate version. Both use the same J1 carrier connector. The thermal implementation depends on the installed board and enclosure.','esr-6300-ncp-k9'],
  },
  {
    name:'Meraki teleworker and VPN hubs',
    track:['meraki-teleworker-hubs','Meraki teleworker and hub operations learning path'],
    flows:[
      {
        name:'Connect a home office phone to corporate calling',
        story:'Follow a powered desk phone from the Z4’s rear LAN jack to the approved voice subnet, private provisioning server, and calling platform.',
        nodes:[
          ['Cisco desk phone','PoE and private provisioning','Read the live power and DHCP lease. Check whether the phone can reach the private provisioning server and register.','cp-8841-k9'],
          ['Meraki Z4','Far-right PoE+ LAN jack','Attach the phone to its prepared voice access port. Check VPN participation separately from the physical handoff.','z4'],
          ['Physical VPN hub','Voice-only advertisement and return route','Verify the hub learns the voice subnet while the guest subnet stays local.','mx450'],
          ['Unified Communications Manager and guest client','Independent call and browsing checks','Place a fresh call and confirm that the guest client’s traffic continues to exit over local broadband.','cucm'],
        ],
        lab:'meraki-z4-teleworker-voice',
        reference:'https://documentation.meraki.com/Platform_Management/Dashboard_Administration/Design_and_Configure/Architectures_and_Best_Practices/Meraki_and_Cisco_Collaboration_Teleworker_Solution_for_Businesses',
      },
      {
        name:'Restore a one-armed concentrator warm spare',
        story:'Trace the teleworker’s private application request through the active MX and confirm where the core sends its reply during an appliance outage.',
        nodes:[
          ['Z4 spoke','Existing Auto VPN tunnel','Check a new private application request separately from the ordinary home Internet path.','z4'],
          ['MX450 appliance pair','One Internet port on each concentrator','Trace the present physical Internet connections to the same transit network and compare Dashboard’s Active and Passive roles.','mx450'],
          ['Data-center transit and core','Shared virtual IP and packet return','Read the stable core next hop, then locate its active owner during failover and after recovery.','ms225-48lp'],
          ['Private application','Remote and campus service measurements','Repeat the portal request and the independent campus comparison through the rehearsal.'],
        ],
        lab:'meraki-one-arm-warm-spare',
        reference:'https://documentation.meraki.com/SASE_and_SD-WAN/MX/Design_and_Configure/Deployment_Guides/MX_Warm_Spare_-_High_Availability_Pair',
      },
      {
        name:'Restore the AWS workload’s return route',
        story:'Follow a private application request across Auto VPN and compare the forward path with the actual AWS route table used by the server’s reply.',
        nodes:[
          ['Pilot branch','Advertised private cloud subnet','Confirm the branch has the cloud prefix over its existing VPN peer.','mx67'],
          ['vMX on AWS','Active network interface and one-arm deployment','Verify the exact elastic network interface that can forward a return packet into the VPN.','meraki-vmx-aws'],
          ['Application subnet route table','Approved branch prefix through the vMX','Read the subnet association, then compare its effective route with the transit subnet table.'],
          ['Checkout workload','TCP response and independent VPC control','Confirm the server trace and a fresh checkout after the scoped route change.'],
        ],
        lab:'meraki-vmx-aws-return-route',
        reference:'https://documentation.meraki.com/SASE_and_SD-WAN/MX/Install_and_Get_Started/Installation_Guides/vMX_Setup_Guide_for_Amazon_Web_Services_%28AWS%29',
      },
    ],
    supporting:['Compare a virtual deployment','Inspect the separately routed appliance and workload subnets in the Azure vMX example.','meraki-vmx-azure'],
  },
  {
    name:'Installed Meraki switches',
    track:['installed-meraki-switching','Installed Meraki switching learning path'],
    flows:[
      {
        name:'Replace a member of an MS210 and MS225 stack',
        story:'Trace the failed member and its cart, then follow the restored service over the two rear leads and the original front uplink.',
        nodes:[
          ['Warehouse cart','Front access port on member B','Record the original copper port and confirm why the cart lost its upstream service.'],
          ['MS225 replacement','Approved spare and retained access configuration','Use Dashboard to replace the failed member with the matching switch. Transfer its rear stack cables and front copper lead.','ms225-48lp'],
          ['MS210 survivor','Two dedicated rear links and a front SFP uplink','The MS210 and MS225 can share a physical stack. Verify the stack path beside the original Ethernet handoff.','ms210-48lp'],
          ['Distribution and inventory service','Live traffic during adjacent-link loss','Run new requests from the cart, a local device on the surviving member, and an outside reference.'],
        ],
        lab:'meraki-mixed-access-stack-repair',
        reference:'https://documentation.meraki.com/Switching/MS_-_Switches/Design_and_Configure/Architecture_and_Best_Practices/Switch_Stacks',
      },
      {
        name:'Turn up an MS425 flexible distribution stack',
        story:'Follow a pilot collector from the second switch across front QSFP+ ports to the first switch’s permanent SFP+ handoff.',
        nodes:[
          ['Meraki Dashboard','Downloaded stack port assignments','Configure both members while their standalone Ethernet uplinks are available.','dashboard'],
          ['MS425 pilot pair','Front QSFP+ roles and two 40 Gb/s links','Patch the two configured port pairs. Remove the temporary uplink on the second switch and provision the detected stack.','ms425-32'],
          ['Permanent upstream','Separate SFP+ Ethernet link','Confirm that the pilot collector’s VLAN exits through the first switch and that both internal stack links are active.','ms425-32'],
          ['Production comparison','Independent distribution path','Confirm that the existing client still reaches its application through its original switch.','ms410-32'],
        ],
        lab:'meraki-ms425-flexible-stack',
        reference:'https://documentation.meraki.com/Switching/MS_-_Switches/Install_and_Get_Started/Installation_Guides/MS425_Series_Installation_Guide',
      },
      {
        name:'Move a wireless AP to the correct multigigabit bank',
        story:'Follow the AP’s powered copper link from its original gigabit port to the assigned multigigabit port, then test the client across the uplink.',
        nodes:[
          ['Wireless client','Authorized 6 GHz WLAN','Check that the client joins the expected wireless network and can start a fresh transfer.'],
          ['CW9166I access point','Powered copper uplink','Read the radio, power, and Ethernet link rate independently. A powered AP can still have a constrained or misconfigured data link.','cw9166i'],
          ['MS355 access switch','Gigabit and multigigabit access banks','Match the cable and port capabilities to the approved AP handoff, including the allowed management and client VLANs.','ms355-48x2'],
          ['Application and camera','Separate verification paths','Verify the new client transfer and compare the existing camera’s wired service outside the change.'],
        ],
        lab:'meraki-ms355-mgig-ap',
        reference:'https://documentation.meraki.com/Wireless/Product_Information/Overviews_and_Datasheets/CW9166_Datasheet',
      },
    ],
    supporting:['Dedicated physical stack ports','Compare the rear 100 Gb/s ports on the MS450 with the front stacking roles used on the MS425.','ms450-12'],
  },
  {
    name:'Cloud-managed campus switching',
    track:['cloud-campus-switching','Cloud-managed campus switching track'],
    flows:[
      {
        name:'Trace the links in an MS150 stack',
        story:'Follow a client request through a multi-member stack and check the physical ring separately from cloud membership.',
        nodes:[
          ['Shipping cart','Branch access port','The shipping client learns its address and forwards toward the uplink through the stack member it is physically attached to.'],
          ['MS150 member C','Rear stack ports','Trace the dedicated stack cable from member C to the assigned rear port on member A. The other links maintain a path before the ring is repaired.','ms150-24p-4x'],
          ['MS150 member A','Front SFP+ Ethernet uplink','Follow application traffic over the separate Ethernet uplink. Verify the three-member ring and the actual client request after the patch.','ms150-24p-4x'],
          ['Meraki Dashboard','Configured members and live stack links','Refresh the inventory and confirm all three physical stack adjacencies alongside each member’s Dashboard status.','dashboard'],
        ],
        lab:'meraki-ms150-stack-ring',
        reference:'https://documentation.meraki.com/Switching/MS_-_Switches/Design_and_Configure/Architecture_and_Best_Practices/Switch_Stacks',
      },
      {
        name:'Resolve data and voice names on one switch',
        story:'Follow a desk phone and workstation to a named access port and see how the assigned switch profile resolves two VLAN numbers.',
        nodes:[
          ['Phone and attached workstation','Tagged voice and untagged data','The phone sends voice with its configured tag. The workstation sends untagged traffic through the phone pass-through.','phone8800'],
          ['Floor 2 MS350','Named switchport and effective VLAN IDs','Read the assigned profile and both effective VLAN numbers. Matching names at two sites can map to different numeric VLANs.','ms350-24p'],
          ['Meraki Dashboard','Assignment for one switch','Assign the approved Floor 2 profile to the affected switch. Leave shared name definitions, Floor 1, and management untouched.','dashboard'],
          ['Staff and voice services','New lease and new call','Verify that the workstation renews on its intended VLAN and places an application request. Verify phone registration and a new call, then check the separate reference floor.'],
        ],
        lab:'meraki-named-vlan-profile',
        reference:'https://documentation.meraki.com/Platform_Management/Dashboard_Administration/Design_and_Configure/Configuration_Guides/Routing_and_Firewall/VLAN_Profiles',
      },
      {
        name:'Find the authoritative Catalyst configuration source',
        story:'Start with two online switches in Dashboard and follow each port change through the interface that owns its configuration.',
        nodes:[
          ['Meraki Dashboard','Configuration-source field','Identify Cloud configuration or Device configuration for each connected switch before editing anything. The Dashboard still provides visibility for both sources.','dashboard'],
          ['Cloud-configured Catalyst 9300','Dashboard-owned port configuration','Use the Dashboard editor for the cloud-owned access port. The Cloud CLI provides read-only operational evidence in this mode.','c9300-48p-m'],
          ['Device-configured Catalyst 9300','Local IOS XE configuration','Make and save the approved switchport change through the supported local IOS XE console. Check the running and saved settings.','c9300-48p'],
          ['Two campus clients','Leases, application traffic, and reference path','Renew both clients and check the inventory application from their assigned networks. Confirm that the independent client and both management connections remain healthy.'],
        ],
        lab:'catalyst-cloud-config-source',
        reference:'https://documentation.meraki.com/Switching/Cloud_Management_with_IOS_XE/Product_Information/Overviews_and_Datasheets/Cloud_Management_with_IOS_XE_Overview',
      },
    ],
    supporting:['Fixed or modular uplinks','Compare a fixed-uplink 9300L-M with the corresponding modular 9300-M and the 9300X-M models. Check configuration ownership separately from the chassis design.','meraki-catalyst-9300l'],
  },
  {
    name:'Wireless site operations',
    track:['wireless-site-operations','Wireless site operations track'],
    flows:[
      {
        name:'Bridge a RADIUS-assigned client VLAN',
        story:'Trace a warehouse scanner session from its enterprise Wi-Fi login to the application over tagged Ethernet.',
        nodes:[
          ['Scanner','Enterprise wireless login','Associates to the operations SSID and supplies its enterprise identity. A staff client on the same SSID uses the default client VLAN.'],
          ['Identity service','RADIUS VLAN assignment','Authenticates the scanner and returns VLAN 42 for that session. Confirm the assignment before investigating the trunk.','ise'],
          ['Meraki MR36','SSID bridge and Ethernet VLAN tag','Bridges scanner traffic with the VLAN 42 tag on the uplink. Its own management traffic uses the native VLAN in this design.','mr36-hw'],
          ['Meraki MS130','AP-facing trunk','Admits the required tagged VLAN alongside the existing staff VLAN and native management network.','ms130-24p'],
          ['Site gateway','DHCP and application path','Offers the scanner an address in VLAN 42. Validate the scanning application and repeat the independent staff check.','mx95'],
        ],
        lab:'meraki-ap-vlan-handoff',
        reference:'https://documentation.meraki.com/Wireless/Design_and_Configure/Configuration_Guides/Client_Addressing_and_Bridging/VLAN_Tagging',
      },
      {
        name:'Restore an outdoor mesh gateway',
        story:'Trace yard traffic through the outdoor radio, its powered Ethernet link, and the approved network port.',
        nodes:[
          ['Meraki MR76','PoE and wired mesh uplink','Check the AP role and route in Dashboard. With power still present, an AP that loses the wired path can stay reachable over wireless mesh.','mr76-hw'],
          ['PoE+ injector','Power and data toward the AP','Follow the separate LAN input cable to the switch. Keep the outdoor AP powered while correcting the injector’s data path.'],
          ['Closet switch','Approved yard uplink port','Check the wired path to the yard network. Confirm the AP returns to Gateway and the separate gate AP remains an intentional Repeater.','ms130'],
          ['Yard scanner','Production application check','Verify the scanner can reach the inventory application over its restored wired backhaul.'],
        ],
        lab:'meraki-mesh-gateway-recovery',
        reference:'https://documentation.meraki.com/Wireless/Design_and_Configure/Architecture_and_Best_Practices/Wireless_Mesh_Networking',
      },
      {
        name:'Validate the effective 5 GHz channel plan',
        story:'Compare neighboring clients and a wired control while checking the affected AP’s actual channel width.',
        nodes:[
          ['Meraki Dashboard','Shared RF profile','Read the warehouse profile and the AP-specific settings to see which width the dock AP actually uses.','dashboard'],
          ['Dock MR44','Effective 5 GHz settings','Compare the occupied channel range with the nearby sort AP. Recheck the effective width after the override is cleared.','mr44-hw'],
          ['Sort MR44','Neighboring AP reference','Verify this AP still uses the approved profile and that the local change leaves its test client healthy.','mr44-hw'],
          ['Inventory service','Wired and wireless application probes','Run a fresh test from the two wireless clients and a wired control to distinguish a local RF problem from an application outage.'],
        ],
        lab:'meraki-rf-width-override',
        reference:'https://documentation.meraki.com/Wireless/Operate_and_Maintain/User_Guides/Radio_Settings/RF_Profiles',
      },
      {
        name:'Rehearse Cisco Business Primary AP failover',
        story:'Trace how local management changes hands, then follow a new mesh client session after the original Primary is isolated.',
        nodes:[
          ['Front CBW150AX','Current Primary and local management','Record which AP owns the management address and designate the prepared wired backup before starting the rehearsal.','cbw150ax-b-na'],
          ['Stockroom CBW150AX','Preferred Primary on the wired network','Verify this AP takes over local management after the original Primary is isolated. After restoring the front AP, check where management remains.','cbw150ax-b-na'],
          ['Backroom CBW151AXM','AC power and wireless mesh backhaul','Check the extender’s mesh parent and use a freshly associated client to verify the stock application.','cbw151axm-na'],
          ['Wired register','Independent wired checkout','Verify checkout service over the wired segment during the same rehearsal.'],
        ],
        lab:'cbw-primary-ap-rehearsal',
        reference:'https://www.cisco.com/c/en/us/td/docs/wireless/access_point/csbap/CBW_WiFi_6/Admin_Guide/b_cisco_business_wifi_6_admin_guide/m_8_appendix_a_supporting_topics.html',
      },
    ],
    supporting:['Access-point comparison','Compare the MR36H wired room ports with the MR57’s two multigigabit uplinks. A model’s physical ports help determine the roles it can serve in a network.','mr36h-hw'],
  },
  {
    name:'Installed Aironet operations',
    track:['installed-aironet','Installed Aironet operations track'],
    flows:[
      {
        name:'Restore the flexible radio’s 2.4 GHz service',
        story:'Trace the scanner, the target Aironet’s two radios, and the controller settings behind the missing WLAN.',
        nodes:[
          ['Packing scanner','2.4 GHz client','Check whether a fresh scan sees the approved WLAN at the affected AP.'],
          ['Aironet 3802I','Flexible slot 0 and dedicated slot 1','Compare the band and role of each slot. Preserve established 5 GHz coverage on the dedicated radio.','air-ap3802i'],
          ['Cisco 3504','AireOS per-AP radio configuration','Check registration, then disable only the selected radio before adjusting its band. Re-enable it and save the working profile.','air-ct3504-k9'],
          ['Aironet 2802I','Independent reference AP','Compare fresh requests from the scanner, the dedicated 5 GHz client, and a client associated to a separate AP.','air-ap2802i'],
        ],
        lab:'aironet-flex-radio-recovery',
        reference:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/8-10/config-guide/b_cg810/radio_resource_management.html',
      },
      {
        name:'Recover sensor reporting and run a new WLAN test',
        story:'Follow the sensor’s test traffic over Wi-Fi and its reporting traffic over a separate wired path.',
        nodes:[
          ['Aironet 1800s','Wireless client and synthetic test','The sensor joins the WLAN as a client and checks authentication, addressing, DNS, and the application.','air-ap1800s'],
          ['Aironet 2802I','Existing production WLAN','Follow the sensor’s wireless path to its configured targets. Use a fresh run to evaluate service.','air-ap2802i'],
          ['Catalyst access switch','PoE and sensor management network','Both switch ports can power the sensor. Trace which port carries reports from its fitted AIR-MOD-POE module to the operations network.','c9300'],
          ['Catalyst Center','Sensor inventory and test results','Check that sensor reporting resumes, use Run Now on the existing template, and compare the fresh report with a reference workstation.','catalyst-center'],
        ],
        lab:'aironet-active-sensor-backhaul',
        reference:'https://www.cisco.com/c/en/us/td/docs/wireless/access_point/technical-reference/cisco-aironet-active-sensor-dg.html',
      },
      {
        name:'Bridge a camera across outdoor mesh',
        story:'Follow a wired camera across an outdoor wireless hop to the security desk.',
        nodes:[
          ['RAMP-CAM','Copper patch through a cabinet','Move the camera lead from the parking jack to the jack with a wired connection to the ramp AP.'],
          ['Aironet 1562E','Mesh AP and local Ethernet bridge','Verify the wireless parent and the AP-specific Ethernet Bridging setting before changing the camera path.','air-ap1562e'],
          ['Aironet 1562I','Root AP and wired campus uplink','The existing root AP carries the camera segment from the mesh to the campus switch.','air-ap1562i'],
          ['Security desk','Separate ramp and gate image requests','Request a fresh image from each camera and confirm the repaired path and the independent gate circuit.'],
        ],
        lab:'aironet-mesh-ethernet-bridge',
        reference:'https://www.cisco.com/c/en/us/td/docs/wireless/controller/8-10/config-guide/b_cg810/connecting-mesh-aps.html',
      },
    ],
    supporting:['Controller registration','Inspect the Cisco 3504 controller’s data and management connections. Compare AP registration evidence with client or camera service.','air-ct3504-k9'],
  },
];

export function buildNetworkMaps(deviceEntries) {
  const section = document.createElement('section');
  section.className = 'network-maps';
  section.id = 'network-maps';
  section.setAttribute('aria-labelledby','network-maps-title');
  section.innerHTML = `
    <h2 id="network-maps-title">Where devices work together</h2>
    <p>Select a stage to see what each device does along the traffic path.</p>
    <div class="environment-selectors">
      <label>Network example <select class="environment-choice"></select></label>
      <label hidden>Traffic flow <select class="flow-choice"></select></label>
    </div>
    <p class="environment-story"></p>
    <ol class="environment-path" aria-label="Traffic path"></ol>
    <div class="environment-detail" aria-live="polite"></div>
    <aside class="environment-support" aria-label="Supporting service or infrastructure"></aside>
    <div class="article-links">
      <a class="environment-lab">Practice this network role</a>
      <a class="environment-track" hidden></a>
      <a class="environment-source" target="_blank" rel="noopener">Cisco design reference ↗</a>
    </div>
  `;
  const choice = section.querySelector('.environment-choice');
  const flowChoice = section.querySelector('.flow-choice');
  const path = section.querySelector('.environment-path');
  const detail = section.querySelector('.environment-detail');
  const supporting = section.querySelector('.environment-support');
  function productLink(id) {
    const product = deviceEntries.find(entry => entry.product.id === id)?.product;
    if (!product) return null;
    const anchor = document.createElement('a');
    anchor.href = '#' + product.id;
    anchor.dataset.mapProduct = '';
    anchor.textContent = 'Inspect ' + product.name + ' ↑';
    return anchor;
  }
  function describe(container,name,description,productId) {
    const title = document.createElement('h3');
    const caption = document.createElement('p');
    title.textContent = name;
    caption.textContent = description;
    container.replaceChildren(title,caption);
    const anchor = productLink(productId);
    if (anchor) container.append(anchor);
  }
  function renderNetwork() {
    const network = environments[Number(choice.value)];
    const flow = network.flows?.[Number(flowChoice.value)] ?? network;
    section.querySelector('.environment-story').textContent = flow.story;
    section.querySelector('.environment-lab').href = 'labs.html#lab/' + (flow.lab ?? network.lab);
    section.querySelector('.environment-source').href = flow.reference ?? network.reference;
    const track = section.querySelector('.environment-track');
    track.hidden = !network.track;
    if (network.track) {
      const [id,label] = network.track;
      track.href = 'labs.html#learning-paths/' + id;
      track.textContent = label;
    }
    const next = flow.nodes.map(([name,connection,note,id],index) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      const label = document.createElement('strong');
      const metadata = document.createElement('span');
      button.type = 'button';
      button.setAttribute('aria-pressed',String(index===0));
      label.textContent = name;
      metadata.textContent = connection;
      button.append(metadata,label);
      button.addEventListener('click',() => {
        for (const other of path.querySelectorAll('button')) other.setAttribute('aria-pressed',String(other===button));
        describe(detail,name,note,id);
      });
      item.append(button);
      return item;
    });
    path.replaceChildren(...next);
    const [name,,note,id] = flow.nodes[0];
    describe(detail,name,note,id);
    describe(supporting,...network.supporting);
  }
  for (const [index,network] of environments.entries()) choice.add(new Option(network.name,String(index)));
  choice.addEventListener('change',() => {
    const flows = environments[Number(choice.value)].flows ?? [];
    flowChoice.replaceChildren(...flows.map((flow,index)=>new Option(flow.name,String(index))));
    flowChoice.parentElement.hidden = flows.length===0;
    renderNetwork();
  });
  flowChoice.addEventListener('change',renderNetwork);
  renderNetwork();
  return section;
}
