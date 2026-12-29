export const useCases = [
  {
    id:'trace-and-patch', title:'Trace and patch a link',
    description:'Follow copper, fiber, or an optical lane from its assigned connector to the working service.',
    areas:['Physical infrastructure','Ethernet optics and cabling','Optical transport','Optical transport operations'],
    labs:['bad-patch','provider-400g-fr4-turnup','ir8340-combo-wan-backup','ucs-gpu-backend-rail-repair','meraki-mesh-gateway-recovery',
      'esr6300-carrier-wan','ess3300-expansion-handoff','ucs5108-uplink-recovery','ncs57d2-independent-400g','meraki-ms150-stack-ring',
      'asr9000-satellite-icl','nexus-fex-fabric-recovery','nexus-vdc-port-group-allocation','catalyst4500-poe-ap-move',
      'catalyst4500x-vsl-member-recovery','catalyst-stackpower-reserve','catalyst3850-stack-member-replacement',
      'aironet-active-sensor-backhaul','aironet-mesh-ethernet-bridge','isr1100-flex-lan-handoff','isrg2-ehwic-poe-negotiation',
      'catalyst9400-sso-uplink-recovery','catalyst9600-direct-dad-repair','catalyst9600-400g-port-group'],
  },
  {
    id:'campus-connectivity', title:'Connect users and campus devices',
    description:'Turn up access ports and VLANs, restore trunk membership, and verify user access through the campus or branch LAN.',
    areas:['Campus switching','Small office networks','Meraki branches','Cloud-managed campus switching','Installed access stack operations'],
    labs:['isr1100-flex-lan-handoff','isrg2-ehwic-poe-negotiation'],
  },
  {
    id:'route-and-forward', title:'Route traffic between networks',
    description:'Trace next hops, routing protocol state, WAN policies, and the return path to the end user.',
    areas:['Routing and resilience','Routing','WAN and cloud','Secure branches','Service provider','Provider routing operations'],
    labs:['inter-vlan','ccna-routed-etherchannel','meraki-auto-vpn-subnets','sda-campus-l3-handoff','evpn-type5-export','isr1100-dsl-pppoe-mtu'],
  },
  {
    id:'carrier-services', title:'Activate and assure carrier Ethernet',
    description:'Connect a remote access shelf or customer circuit, verify Ethernet maintenance endpoints, and check performance with concurrent traffic.',
    areas:['Carrier Ethernet operations'],
    labs:['provider-evc-handoff','crosswork-service-health-probe'],
  },
  {
    id:'wireless-service', title:'Deploy and repair Wi-Fi',
    description:'Configure APs and controllers, validate client VLANs and roaming, and troubleshoot mesh or radio behavior.',
    areas:['Wireless','Wireless site operations','Installed Aironet operations'],
    labs:['poe-budget','industrial-urwb-vehicle-handoff','catalyst4500-poe-ap-move'],
  },
  {
    id:'secure-access', title:'Control and verify access',
    description:'Work with identity, segmentation, firewall rules, remote access, and scoped incident response.',
    areas:['Security and identity','Identity and network access','Firewall operations','Cloud and web security','Security operations'],
    labs:['ccna-port-security-move','desk-phone-pass-through','industrial-cell-segmentation','sea-vendor-maintenance-window',
      'microseg-east-west','nexus-smart-dpu-policy-pilot','aci-epg-contract-turnup'],
  },
  {
    id:'compute-and-storage', title:'Connect workloads and storage',
    description:'Trace server connections through a leaf, chassis, or fabric interconnect, then prove that the host can reach its data.',
    areas:['Data center','Compute and fabric operations','Advanced data-center fabrics','Controller-managed fabrics','UCS blade and fabric operations','Installed Nexus operations'],
  },
  {
    id:'network-services', title:'Restore shared services',
    description:'Recover addressing, DNS, application access, calling, and meeting traffic using tests from the affected endpoints.',
    areas:['Network services','Collaboration and voice','Voice edge and contact center'],
    labs:['remote-access-payroll','secure-access-private-app-connector','five-g-private-pdu-session','volte-dedicated-voice-bearer','isrg2-ehwic-poe-negotiation'],
  },
  {
    id:'assurance-and-triage', title:'Investigate with telemetry',
    description:'Compare counters, captures, logs, and monitoring vantage points before changing the network.',
    areas:['Network operations','Network visibility and assurance','Service observability','Physical monitoring'],
    labs:['provider-ptp-phase','crosswork-service-health-probe','crosswork-data-gateway-telemetry','ncs-optical-span-reflectometry',
      'nexus3550-hpt-monitor-copy','isr4000-throughput-recovery','cyber-vision-embedded-sensor','asr9000-cfm-crosscheck','asr9000-carrier-egress-qos',
      'catalyst6500-rspan-destination','aironet-active-sensor-backhaul'],
  },
  {
    id:'field-and-subscriber', title:'Connect field and subscriber networks',
    description:'Bring up industrial, embedded, broadband, and mobile connectivity, then check the service at its source.',
    areas:['Industrial networks','Embedded system networking','Broadband access','Mobile networks'],
  },
  {
    id:'rehearse-failover', title:'Rehearse failover and recovery',
    description:'Observe a planned outage or handoff and verify that traffic, management, or storage survives on the expected path.',
    labs:['chassis-uplink-failover','first-hop-redundancy','ccna-route-selection-backup','ccna-ipv6-link-local-static','ccna-vrrp-gateway-recovery',
      'dhcp-hot-standby','wireless-controller-ha','flexconnect-wan-outage','cbw-primary-ap-rehearsal','firewall-stateful-failover',
      'wan-failover','secure-branch-5g-essential','san-fabric-failover','vpc-peer-link-drill','ucs-imc-dedicated','ucs-nutanix-redundant-uplink',
      'ucs6454-unified-san-uplink','disaster-restore','ir8340-combo-wan-backup','industrial-mrp-ring','isa3000-hardware-bypass-rehearsal',
      'ise-radius-psn-resilience','cucm-branch-srst-rehearsal','asr1000-rp-switchover','meraki-mv-archive-outage',
      'catalyst4500x-vsl-member-recovery','catalyst-stackpower-reserve','catalyst9400-sso-uplink-recovery','catalyst9600-direct-dad-repair'],
  },
  {
    id:'design-a-network', title:'Design or size a network',
    description:'Compare equipment, capacity, addressing, and recovery requirements before committing to a design.',
    areas:['Architecture and design'],
    labs:['catalyst9600-400g-port-group'],
    kind:'Design',
  },
  {
    id:'maintain-and-automate', title:'Stage and automate changes',
    description:'Rehearse cutovers, backups, upgrades, and configuration changes, then validate the result or roll it back.',
    areas:['Network automation and change control','Installed WAN edge operations','Provider automation'],
    labs:['safe-config-rollout','firmware-staged','ccna-secure-config-backup','ccna-ansible-pilot-audit','ios-xr-confirmed-drain',
      'wireless-controller-migration','firewall-change-review','branch-edge-refresh','secure-sdwan-validated-cutover',
      'ucsm-san-profile-move','meraki-ms-port-profile-staging','mds-director-maintenance-drain','nexus-dashboard-aci-prechange','ncs5508-gen2-card-staging',
      'nexus-vdc-port-group-allocation','catalyst3850-stack-member-replacement','catalyst3650-stack-image-recovery','catalyst9400-bt-power-mode',
      'catalyst9600-400g-port-group'],
  },
];

export function matchesUseCase(useCase,scenario) {
  return Boolean(useCase && (useCase.areas?.includes(scenario.area) || useCase.labs?.includes(scenario.id) || (useCase.kind && useCase.kind===scenario.kind)));
}
