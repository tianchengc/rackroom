export const learningPaths = [
  {
    id:'campus',
    title:'Campus networking',
    objective:'Trace a wired endpoint from its access port through a trunk and a routed return path.',
    steps:[
      ['Access ports and VLANs','Catalyst access switch','c9300','rackroom'],
      ['Trunks between switches','Catalyst distribution switch','c9500','trunk-allow-list'],
      ['Forward and return routes','Catalyst branch router','c8200','static-branch-route'],
    ],
  },
  {
    id:'wireless',
    title:'Wireless access',
    objective:'Connect, provision, and verify a wireless deployment from the room jack to the controller.',
    steps:[
      ['Wired AP connections and power','CW9172H wall-plate AP','cw9172h','wallplate-ap-refresh'],
      ['Controller discovery and AP join','Catalyst 9800 controller','c9800','ap-join'],
      ['Wireless redundancy','CW9800M controller','cw9800m','wireless-controller-ha'],
    ],
  },
  {
    id:'data-center',
    title:'Data-center fabrics',
    objective:'Follow server connectivity into the fabric, then verify reachability when a link or route changes.',
    steps:[
      ['Host data and management paths','UCS C220 rack server','ucs-c220','ucs-imc-dedicated'],
      ['Independent UCS chassis fabrics','UCS X9508 chassis','ucs-x9508','ucs-x9508-fabric-b'],
      ['Redundant Nexus attachment','Nexus 9300 switch','nexus9300','vpc-peer-link-drill'],
      ['Layer 3 routes between sites and workloads','Nexus 9300 fabric switch','nexus9300','evpn-type5-export'],
    ],
  },
  {
    id:'storage',
    title:'Fibre Channel storage',
    objective:'Verify redundant host paths, isolate a faulty fabric link, and keep storage responsive through a maintenance window.',
    steps:[
      ['Host multipathing and zoning','Cisco MDS 9100 switch','mds9100','san-fabric-failover'],
      ['Inter-switch trunk and member health','Cisco MDS 9300 switch','mds9300','mds-isl-credit-loss-repair'],
      ['Director maintenance and restoration','Cisco MDS 9700 director','mds9700','mds-director-maintenance-drain'],
    ],
  },
  {
    id:'industrial',
    title:'Industrial networks',
    objective:'Commission a rugged cabinet connection, verify a resilient ring, and keep production traffic in its zone.',
    steps:[
      ['Optics and the physical uplink','Catalyst IE3100 switch','ie3100','fiber-link-budget'],
      ['Industrial ring recovery','Catalyst IE3300 switch','ie3300','industrial-mrp-ring'],
      ['Cell-to-DMZ policy','Catalyst IE3400 switch','ie3400','industrial-cell-segmentation'],
    ],
  },
  {
    id:'industrial-edge',
    title:'Industrial edge and field routing',
    objective:'Commission legacy telemetry, verify a mobile gateway, recover a field uplink, and grant a vendor limited maintenance access.',
    steps:[
      ['Carry serial telemetry over a private WAN','Catalyst IR1101 cabinet router','ir1101','ir1101-serial-telemetry'],
      ['Commission a vehicle telemetry router','Catalyst IR1800 vehicle router','ir1800','ir1800-fleet-ignition'],
      ['Put primary and backup on separate routed ports','Catalyst IR8300 aggregation router','ir8300','ir8340-combo-wan-backup'],
      ['Authorize one scheduled remote session path','Cisco Secure Equipment Access','sea','sea-vendor-maintenance-window'],
    ],
  },
  {
    id:'small-office',
    title:'Small-office networking',
    objective:'Migrate wired access and guest Wi-Fi, then troubleshoot cloud management separately from user traffic.',
    steps:[
      ['Replace an unmanaged switch','Catalyst 1200 switch','c1200','small-office-managed-uplink'],
      ['Restore cloud management','Meraki MS130 switch','ms130','meraki-cloud-management-path'],
    ],
  },
  {
    id:'collaboration',
    title:'Voice and video',
    objective:'Connect phones and room systems, then diagnose registration, media, and access policy separately.',
    steps:[
      ['Phone boot and registration','Catalyst 9300 access switch','c9300','phone-registration'],
      ['Shared desk access','Cisco Desk Phone 9800','phone9800','desk-phone-pass-through'],
      ['Room controls and media paths','Cisco Room Bar','room-bar','room-navigator-turnup'],
      ['One-way call audio','Unified Communications Manager','cucm','one-way-call-audio'],
    ],
  },
  {
    id:'meraki',
    title:'Meraki branches',
    objective:'Trace management, Internet access, and Auto VPN, then verify a branch design under failure and load.',
    steps:[
      ['Cloud management and local forwarding','Meraki MS130 switch','ms130','meraki-cloud-management-path'],
      ['Staged switch-port changes','Meraki MS130 switch','ms130','meraki-ms-port-profile-staging'],
      ['Backup circuit and failback','Meraki MX appliance','mx','meraki-wan2-turnup'],
      ['Private application and return path','Meraki MX appliance','mx','meraki-auto-vpn-subnets'],
      ['Capacity with security enabled','Meraki MX appliance','mx','meraki-branch-sizing'],
    ],
  },
  {
    id:'physical-monitoring',
    title:'Camera and sensor operations',
    objective:'Verify sensor reporting, secure the local viewing path, compare two recording sources, and deliver aggregate telemetry to an application.',
    steps:[
      ['Commission a leak sensor and its after-hours alert','Meraki MT12','mt12-hw','meraki-mt12-leak-alert'],
      ['Trace direct and cloud-proxy video','Meraki MV13','mv13-hw','meraki-mv-direct-stream'],
      ['Preserve recording through WAN isolation','Meraki MV63','mv63-hw','meraki-mv-archive-outage'],
      ['Deliver aggregate camera counts to an authorized app','Meraki MV Sense','mv-sense','meraki-mv-sense-counts'],
    ],
  },
  {
    id:'advanced-fabric',
    title:'Advanced data-center fabrics',
    objective:'Restore an application policy, stage a DPU service, validate congestion under load, and commission a hardware-timestamped capture.',
    steps:[
      ['Restore the endpoint group and contract','Cisco ACI APIC','apic','aci-epg-contract-turnup'],
      ['Steer a pilot VRF through stateful inspection','Nexus N9324C-SE1U','n9324c-se1u','nexus-smart-dpu-policy-pilot'],
      ['Verify RoCEv2 under a loaded checkpoint','Nexus 9332D-GX2B leaf','n9k-c9332d-gx2b','roce-congestion-acceptance'],
      ['Patch and verify a hardware-timestamped capture','Nexus 3550-F Fusion HPT','n35-fhpt-48x','nexus3550-hpt-monitor-copy'],
    ],
  },
  {
    id:'network-assurance',
    title:'Network visibility and assurance',
    objective:'Localize a SaaS failure, restore flow collection, and validate a fabric policy with the right baseline and live evidence.',
    steps:[
      ['Compare branch and cloud views of a SaaS incident','ThousandEyes','thousandeyes','thousandeyes-saas-path-incident'],
      ['Recover application flow visibility','Secure Network Analytics Flow Collector 4400','st-fc4400-k9','secure-network-analytics-flow-visibility'],
      ['Analyze a proposed policy against the current ACI snapshot','Nexus Dashboard ND-NODE-G5S','nd-node-g5s','nexus-dashboard-aci-prechange'],
    ],
  },
  {
    id:'firewall-operations',
    title:'Firewall operations',
    objective:'Restore a firewall’s management path, tune one inspection decision, and return a cluster member to service under load.',
    steps:[
      ['Restore a dedicated management path and deploy policy','Firewall Management Center 1800','fmc1800-k9','secure-firewall-management-recovery'],
      ['Tune a scoped inspection rule and keep its alert','Secure Firewall 3130','fpr3130','secure-firewall-scoped-intrusion-tuning'],
      ['Rejoin a cluster member and verify its control link','Firepower 9300 AC chassis','fpr-c9300-ac','secure-firewall-cluster-rejoin'],
    ],
  },
  {
    id:'identity-access',
    title:'Identity and network access',
    objective:'Authorize wired clients, stage resilient access policy, and verify restricted administrator access on a switch.',
    steps:[
      ['Restore a managed laptop’s wired access','Catalyst 9300 access switch','c9300','dot1x-onboarding'],
      ['Reauthorize a profiled headless scanner','Identity Services Engine','ise','ise-mab-profile-coa'],
      ['Verify backup RADIUS and restricted critical access','Cisco SNS-3855 Policy Service Node','sns-3855-k9','ise-radius-psn-resilience'],
      ['Preserve identity tags through the enforcement point','Cisco TrustSec','trustsec','ise-trustsec-inline-enforcement'],
      ['Stage and audit operator command authorization','Cisco IOS XE','iosxe','ise-tacacs-operator-approval'],
    ],
  },
  {
    id:'cloud-web-security',
    title:'Cloud and web security',
    objective:'Verify which service receives a request, which policy controls it, and whether the approved destination is reachable.',
    steps:[
      ['Verify protected public DNS and local private DNS','Cisco Umbrella','umbrella','umbrella-roaming-dns-policy'],
      ['Pilot device trust for one finance application','Cisco Duo','duo','duo-trusted-endpoints-payroll-pilot'],
      ['Restore access through the private app connector group','Cisco Secure Access','secure-access','secure-access-private-app-connector'],
      ['Repatch and commission an explicit web proxy','Cisco Secure Web Appliance','series-security-web-security-appliance','secure-web-explicit-proxy-staging'],
    ],
  },
  {
    id:'secure-branch',
    title:'Secure branch WAN',
    objective:'Prove that an essential service survives a WAN fault, stage a pilot edge, and enforce the approved Internet path through an outage.',
    steps:[
      ['Patch and verify a cellular backup','Cisco 8200 Series Secure Router','secure8200','secure-branch-5g-essential'],
      ['Stage and roll back an SD-WAN pilot','Cisco 8300 Series Secure Router','secure8300','secure-sdwan-validated-cutover'],
      ['Scope direct Internet access and its fallback','Cisco 8500 Series Secure Router','secure8500','secure-branch-scoped-breakout'],
    ],
  },
  {
    id:'broadband',
    title:'Broadband subscriber access',
    objective:'Bring a cable access node into service, authorize a subscriber, restore downstream IPv6, and diagnose a split BNG control path.',
    steps:[
      ['Commission a DOCSIS service group over Remote PHY','Cisco cBR-8','cbr8','remote-phy-cin-turnup'],
      ['Authorize the correct IPoE circuit','Cisco ASR 9000','asr9000','bng-ipoe-circuit-activation'],
      ['Delegate and route a customer IPv6 prefix','Cisco ASR 9000','asr9000','bng-pppoe-prefix-delegation'],
      ['Restore new session activation while preserving forwarding','Cisco Cloud Native BNG','cloud-bng','cnbng-control-path-recovery'],
    ],
  },
  {
    id:'mobile',
    title:'Mobile access and packet core',
    objective:'Connect a radio, establish a 5G data session, preserve it through handover, and verify LTE voice media under load.',
    steps:[
      ['Patch and verify the radio fronthaul','Cisco NCS 540 Fronthaul Router','n540-fh-csr-sys','mobile-fronthaul-turnup'],
      ['Establish a private 5G data session','Cisco Ultra Cloud Core SMF','support-wireless-ultra-cloud-core-session-management-function','five-g-private-pdu-session'],
      ['Recover subscriber traffic through a cell handover','Cisco Ultra Cloud Core UPF','support-wireless-ultra-cloud-core-user-plane-function','five-g-handover-n3-transport'],
      ['Activate a dedicated LTE voice bearer','Cisco Policy Suite for Mobile','mobile-policy','volte-dedicated-voice-bearer'],
    ],
  },
  {
    id:'provider-core',
    title:'Provider core operations',
    objective:'Bring up a high-speed link, work through an IOS XR maintenance change, and verify customer routes in both directions.',
    steps:[
      ['Commission a 400G span','Cisco 8100 router','cisco8100xr','provider-400g-fr4-turnup'],
      ['Drain one path with an IOS XR trial','Cisco 8800 alternate core','cisco8800','ios-xr-confirmed-drain'],
      ['Repair a customer VPN return route','Cisco 8100 provider edge','cisco8100xr','provider-l3vpn-return-target'],
    ],
  },
  {
    id:'provider',
    title:'WAN and service provider',
    objective:'Verify the WAN path, a mapped Ethernet service, optical transport, and timing delivered to a remote site.',
    steps:[
      ['WAN path health','Catalyst 8500 hub router','c8500','sdwan-sla'],
      ['Ethernet service handoff','NCS 540 router','ncs540','provider-evc-handoff'],
      ['Wavelength turn-up','NCS 1000 optical system','ncs1000','optical-wavelength-handoff'],
      ['Frequency and phase delivery','NCS 540 router','ncs540','provider-ptp-phase'],
    ],
  },
];
