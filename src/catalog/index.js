import { officialCatalog, officialSeriesIndex } from './data.js';
import { catalog, domains, support } from './series-materials.js';
import { createDeviceModel } from './model.js';
import { mountModelComparison } from './model-comparison.js';
import { buildNetworkMaps } from './networks.js';
import { buildSeriesDirectory } from './series-directory.js';

const initialDevice = 'c9300';
const byId = new Map(catalog.map(entry => [entry.product.id,entry]));
byId.set('support-switches-catalyst-1000-series-switches',byId.get('c1000'));
byId.set('series-storage-networking-mds-9100-series-multilayer-fabric-switches',byId.get('mds9100'));
byId.set('series-storage-networking-mds-9200-series-multiservice-switches',byId.get('mds9200'));
byId.set('series-storage-networking-mds-9300-series-multilayer-fabric-switches',byId.get('mds9300'));
byId.set('support-wireless-wireless-9171-series-access-points',byId.get('cw9171'));
byId.set('support-wireless-catalyst-9174-series-access-points',byId.get('cw9174'));
byId.set('series-wireless-wireless-9177-series-access-points',byId.get('cw9177'));
byId.set('support-wireless-wireless-9179-series-access-points',byId.get('cw9179'));
byId.set('series-collaboration-endpoints-webex-room-navigator',byId.get('room-navigator'));
byId.set('series-collaboration-endpoints-webex-wireless-phone',byId.get('wireless-phone'));
byId.set('series-collaboration-endpoints-ip-dect-6800-series-multiplatform-firmware',byId.get('dect6800'));
byId.set('series-interfaces-modules-nexus-smartnic',byId.get('nexus-smartnic'));
byId.set('support-security-defense-center',byId.get('fmc'));
byId.set('series-unified-communications-unified-border-element',byId.get('cube'));
byId.set('series-contact-center-webex-contact-center',byId.get('webex-cc'));
byId.set('support-compute-ucs5100',byId.get('ucs-5108'));
byId.set('support-compute-ucs-b-series',byId.get('ucs-b-series'));
byId.set('support-switches-nexus-2000-series-fabric-extenders',byId.get('nexus2000'));
byId.set('support-switches-nexus-5000-series-switches',byId.get('nexus5000'));
byId.set('support-switches-nexus-6000-series-switches',byId.get('nexus6000'));
byId.set('support-switches-nexus-7000-series-switches',byId.get('nexus7000'));
byId.set('support-switches-catalyst-4500-series-switches',byId.get('c4500'));
byId.set('support-switches-catalyst-4500-x-series-switches',byId.get('c4500x'));
byId.set('support-switches-catalyst-6500-series-switches',byId.get('c6500'));
byId.set('support-switches-catalyst-6500-virtual-switching-system-1440',byId.get('c6500-vss-1440'));
byId.set('support-switches-catalyst-6800-series-switches',byId.get('c6800'));
byId.set('support-switches-catalyst-3650-series-switches',byId.get('c3650'));
byId.set('support-switches-catalyst-3750-series-switches',byId.get('c3750'));
byId.set('support-switches-catalyst-3750-x-series-switches',byId.get('c3750x'));
byId.set('support-switches-catalyst-3850-series-switches',byId.get('c3850'));
byId.set('support-switches-industrial-ethernet-2000-series-switches',byId.get('ie2000'));
byId.set('support-switches-industrial-ethernet-2000u-series-switches',byId.get('ie-2000u-8tc-g'));
byId.set('support-switches-industrial-ethernet-3000-series-switches',byId.get('ie3000'));
byId.set('support-switches-industrial-ethernet-4000-series-switches',byId.get('ie4000'));
byId.set('support-switches-industrial-ethernet-4010-series-switches',byId.get('ie4010'));
byId.set('support-switches-industrial-ethernet-5000-series-switches',byId.get('ie5000'));
byId.set('support-router-isr1900',byId.get('isr1900'));
byId.set('support-router-isr2900',byId.get('isr2900'));
byId.set('support-router-isr3900',byId.get('isr3900'));
const aironetSupportExhibits = {
  'aironet-1800-access-points':'aironet-indoor',
  'aironet-1800-series':'aironet-indoor',
  'aironet-active-sensor':'air-ap1800s',
  'aironet-1810w-series-access-points':'air-ap1810w',
  'aironet-1815-series-access-points':'air-ap1815i',
  'aironet-1830-series-access-points':'air-ap1832i',
  'aironet-1840-series-access-points':'air-ap1840i',
  'aironet-1850-series-access-points':'air-ap1852i',
  'aironet-2800-series-access-points':'air-ap2802i',
  'aironet-3800-series-access-points':'air-ap3802i',
  'aironet-4800-series-access-points':'air-ap4800',
  'aironet-1540-series':'air-ap1542i',
  'aironet-1560-series':'air-ap1562i',
  'aironet-1570-series':'air-ap1572eac',
};
const productPractice = {
  'asr900-interface-modules':'asr900-satop-circuit',
  'asr900-route-processors':'asr900-ptp-time-of-day',
  'iosxe-asr900-cem':'asr900-satop-circuit',
  'iosxe-asr900-link-oam':'asr900-link-oam-loopback',
  'iosxe-asr900-ptp-reference':'asr900-ptp-time-of-day',
  'iosxe-stateless-dhcpv6':'ipv6-stateless-dhcp-relay',
  'iosxe-ipv6-first-hop-security':'ccna-ipv6-ra-guard',
  'iosxe-ipv6-pmtud':'ipv6-path-mtu-feedback',
  'iosxe-nat64-dns64':'ipv6-nat64-dns64',
  'catalyst-center-device-discovery':'catalyst-center-brownfield-discovery',
  'catalyst-center-configuration-compliance':'catalyst-center-compliance-drift',
  'prime-infrastructure-migration':'prime-infrastructure-pdmt-pilot',
  'support-management-prime-infrastructure':'prime-infrastructure-pdmt-pilot',
  'iosxe-routed-campus-access':'campus-routed-building',
  'c9300x-nm-8y':'campus-routed-building',
  'catalyst-center-swim':'catalyst-center-swim-pilot',
  'prime-network-registrar-dhcp-scopes':'prime-dhcp-pool-exhaustion',
  nexus3200:'nexus-3264c-breakout-template',
  'n3k-c3264c-e':'nexus-3264c-breakout-template',
  nexus3500:'nexus-3548-warp-mode-pilot',
  'n3k-c3548p-xl':'nexus-3548-warp-span',
  nexus9100:'nexus-n9100-fan-recovery',
  'n9164e-ns4-o':'nexus-n9100-fan-recovery',
  'nexus-hyperfabric':'hyperfabric-secondary-100g',
  'hyperfabric-6000':'hyperfabric-secondary-100g',
  'hyperfabric-device-onboarding':'hyperfabric-secondary-100g',
  'hyperfabric-port-roles':'hyperfabric-access-port-group',
  'hf6100-60l4d':'hyperfabric-access-port-group',
  'meraki-z-series':'meraki-z4-teleworker-voice',
  'meraki-mx-concentrators':'meraki-one-arm-warm-spare',
  'mx450':'meraki-one-arm-warm-spare',
  'meraki-vmx':'meraki-vmx-aws-return-route',
  'meraki-vmx-aws':'meraki-vmx-aws-return-route',
  'cisco-vision-director':'vision-display-output',
  'cisco-vision-media-players':'vision-display-output',
  'campus-video-multicast':'pim-video-stream',
  sdwan:'sdwan-omp-prefix-recovery',
  'sdwan-manager':'sdwan-config-group-pilot',
  'sdwan-controller':'sdwan-omp-prefix-recovery',
  'sdwan-validator':'secure-sdwan-validated-cutover',
  'support-router-iosxe-sdwan':'sdwan-service-vpn-sharing',
  'c8300-1n1s-4t2x':'sdwan-tloc-bfd-recovery',
  'c8500-12x':'sdwan-omp-prefix-recovery',
  'iosxe-bgp-path-policy':'iosxe-bgp-local-preference',
  'iosxe-bgp-prefix-limit':'iosxe-bgp-max-prefix',
  'iosxe-policy-based-routing':'iosxe-pbr-tracking',
  'vedge-1000-ac-k9':'vedge-transport-fiber',
  'support-router-vedge':'vedge-transport-fiber',
  'vedge-cloud':'sdwan-sla',
  'support-switches-catalyst-2960-c-series-switches':'catalyst-compact-refresh',
  'support-switches-catalyst-2960-cx-series-switches':'catalyst-compact-refresh',
  'support-switches-catalyst-3560-c-series-switches':'catalyst3560cx-uplink-power',
  'support-switches-catalyst-3560-cx-series-switches':'catalyst3560cx-uplink-power',
  'support-switches-catalyst-digital-building-series-switches':'catalyst-building-lighting',
  'support-switches-catalyst-micro-switches':'catalyst-micro-walljack',
  'c9200cx-12p-2x2g':'catalyst-compact-refresh',
  c3750:'catalyst3850-stack-member-replacement',
  c3750x:'catalyst-stackpower-reserve',
  c3650:'catalyst3650-stack-image-recovery',
  'c3650-stack-kit':'catalyst3650-stack-image-recovery',
  c3850:'catalyst3850-stack-member-replacement',
  c4500:'catalyst4500-poe-ap-move',
  'c4500-modules':'catalyst4500-poe-ap-move',
  c4500x:'catalyst4500x-vsl-member-recovery',
  c6500:'catalyst6500-rspan-destination',
  'c6500-modules':'catalyst6500-rspan-destination',
  'c6500-vss-1440':'catalyst4500x-vsl-member-recovery',
  c6800:'catalyst4500x-vsl-member-recovery',
  ms150:'meraki-ms150-stack-ring',
  ms350:'meraki-named-vlan-profile',
  ms210:'meraki-mixed-access-stack-repair',
  ms225:'meraki-mixed-access-stack-repair',
  ms355:'meraki-ms355-mgig-ap',
  ms425:'meraki-ms425-flexible-stack',
  'meraki-catalyst-9300':'catalyst-cloud-config-source',
  'meraki-catalyst-9300l':'catalyst-cloud-config-source',
  'meraki-catalyst-9300x':'catalyst-cloud-config-source',
  'meraki-ms390':'catalyst-cloud-config-source',
  nexus2000:'nexus-fex-fabric-recovery',
  nexus5000:'nexus-fex-fabric-recovery',
  nexus5600:'nexus-fcoe-trunk-recovery',
  nexus6000:'nexus-fex-fabric-recovery',
  nexus7000:'nexus-vdc-port-group-allocation',
  'nexus7000-modules':'nexus-vdc-port-group-allocation',
  'n9k-c9808':'nexus-9800-fabric-redundancy',
  'nexus9800-line-cards':'nexus-9800-linecard-admission',
  'nexus9800-internal-modules':'nexus-9800-fabric-redundancy',
  'n9k-c9808-fm-a':'nexus-9800-linecard-admission',
  'n9k-x9836e-sp2r-o':'nexus-9800-linecard-admission',
  ncs5500:'ncs5500-ldp-recovery',
  ncs5700:'ncs57d2-independent-400g',
  'ncs-57d2-18dd-sys':'ncs57d2-independent-400g',
  'ncs-5508-sys':'ncs5508-gen2-card-staging',
  'ncs5500-line-cards':'ncs5508-gen2-card-staging',
  'ucs-5108':'ucs5108-uplink-recovery',
  'ucs-5108-iom':'ucs5108-uplink-recovery',
  'ucs-b-series':'ucsm-san-profile-move',
  'ucs-fi-6454':'ucs6454-unified-san-uplink',
  'series-servers-unified-computing-ucs-manager':'ucsm-san-profile-move',
  'glc-bx-d':'ethernet-bx10-strand',
  'glc-bx-u':'ethernet-bx10-strand',
  'sfp-25g-sr-s':'ethernet-25g-fec',
  'sfp-10g-lr':'fiber-link-budget',
  'qsfp-100g-dr-s':'ethernet-dr4-breakout',
  'qsfp-dd-ethernet':'ethernet-dr4-breakout',
  'qdd-400g-dr4-s':'ethernet-dr4-breakout',
  isr1100:'isr1100-flex-lan-handoff',
  'c1117-4p':'isr1100-dsl-pppoe-mtu',
  isr2900:'isrg2-ehwic-poe-negotiation',
  'ehwic-4esg-p':'isrg2-ehwic-poe-negotiation',
  isr4000:'isr4000-throughput-recovery',
  isr4351:'isr4000-staged-install',
  isr4461:'branch-edge-refresh',
  asr1000:'asr1000-rp-switchover',
  'asr1000-modules':'asr1000-rp-switchover',
  ess3300:'ess3300-expansion-handoff',
  ess9300:'ess9300-carrier-management',
  ess9300xmc:'ess9300-carrier-management',
  esr6300:'esr6300-carrier-wan',
  'meraki-mr':'meraki-ap-vlan-handoff',
  'meraki-mr-outdoor':'meraki-mesh-gateway-recovery',
  'aironet-indoor':'aironet-flex-radio-recovery',
  'aironet-outdoor':'aironet-mesh-ethernet-bridge',
  'aironet-active-sensor':'aironet-active-sensor-backhaul',
  'mr44-hw':'meraki-rf-width-override',
  'business-ap100':'cbw-primary-ap-rehearsal',
  'business-mesh':'cbw-primary-ap-rehearsal',
  c1000:'poe-budget',
  c1200:'small-office-managed-uplink',
  c1300:'small-office-managed-uplink',
  c1300x:'small-office-managed-uplink',
  c9300:'campus-switch-replacement',
  'c9300-uplink-modules':'ccna-routed-etherchannel',
  c9400:'catalyst9400-sso-uplink-recovery',
  'c9400-modules':'catalyst9400-sso-uplink-recovery',
  'c9400-lc-48ux':'catalyst9400-bt-power-mode',
  c9600:'catalyst9600-direct-dad-repair',
  'c9600-modules':'catalyst9600-direct-dad-repair',
  'c9600x-lc-32cd':'catalyst9600-400g-port-group',
  c9350:'poe-budget',
  'c9350-uplink-modules':'c9350-uplink-pairing',
  'c9350-nm-8y':'c9350-uplink-pairing',
  c9550:'campus-failure-domain',
  'c9550-48l4cd':'c9550-management-recovery',
  c9610:'chassis-uplink-failover',
  'c9610-modules':'c9610-line-card-adapter',
  'c9610-lc-adpt':'c9610-line-card-adapter',
  c9800:'wireless-controller-migration',
  c9800cl:'catalyst9800-guest-anchor',
  'c9800-mobility':'catalyst9800-guest-anchor',
  'c9800-aaa-policy':'catalyst9800-aaa-vlan',
  'c9800-ap-lifecycle':'catalyst9800-ap-service-pack',
  'c9800-mdns':'catalyst9800-mdns-discovery',
  'c9800-40-k9':'catalyst9800-ap-service-pack',
  'c9800-80-k9':'catalyst9800-mdns-discovery',
  'aireos-wlc':'wireless-controller-migration',
  cw9800m:'wireless-controller-ha',
  c8200:'branch-edge-refresh',
  c8300:'branch-edge-refresh',
  secure8100:'secure-branch-5g-essential',
  secure8200:'secure-branch-5g-essential',
  secure8300:'secure-sdwan-validated-cutover',
  secure8400:'secure-branch-scoped-breakout',
  secure8500:'secure-branch-scoped-breakout',
  'support-router-secure8600':'secure-branch-scoped-breakout',
  'c8355-g2-mx':'meraki-auto-vpn-subnets',
  'c8455-g2-mx':'meraki-auto-vpn-subnets',
  mds9100:'san-npiv-guest-login',
  mds9300:'san-vsan-trunk',
  mds9700:'mds-director-maintenance-drain',
  sf1200:'firewall-dmz-static-nat',
  'secure-firewall-vpn':'secure-firewall-vpn-authorization',
  'secure-firewall-ha':'secure-firewall-state-link',
  'support-security-firepower-ngfw':'secure-firewall-vti-return',
  'support-security-asa-5500-series-next-generation-firewalls':'secure-firewall-asa-migration',
  'support-security-asa-firepower-services':'secure-firewall-asa-migration',
  'support-security-adaptive-security-appliance-asa-software':'secure-firewall-asa-migration',
  sf3100:'firewall-asymmetric-return',
  fpr3130:'secure-firewall-scoped-intrusion-tuning',
  sf200:'secure-firewall-management-recovery',
  fmc:'secure-firewall-management-recovery',
  firepower9300:'secure-firewall-cluster-rejoin',
  trustsec:'ise-trustsec-inline-enforcement',
  'sns-3855-k9':'ise-radius-psn-resilience',
  duo:'duo-trusted-endpoints-payroll-pilot',
  'secure-access':'secure-access-private-app-connector',
  'secure-access-resource-connector':'secure-access-private-app-connector',
  'secure-client':'secure-access-private-app-connector',
  umbrella:'umbrella-roaming-dns-policy',
  'secure-email':'secure-email-quarantine-release',
  'secure-endpoint':'secure-endpoint-connector-restore',
  xdr:'xdr-scoped-endpoint-containment',
  splunk:'splunk-network-log-pipeline',
  'support-observability-enterprise':'splunk-network-log-pipeline',
  'splunk-sc4s':'splunk-network-log-pipeline',
  'support-observability-edge-hub':'splunk-edge-hub-telemetry',
  appdynamics:'appdynamics-dependency-triage',
  'support-observability-itsi':'splunk-itsi-service-health',
  cube:'webex-local-gateway-pstn',
  'webex-calling':'webex-local-gateway-pstn',
  vg400:'vg410-analog-handset',
  vg410:'vg410-analog-handset',
  vg420:'vg410-analog-handset',
  'series-unified-communications-unified-survivable-remote-site-telephony':'cucm-branch-srst-rehearsal',
  'webex-cc':'webex-contact-center-queue',
  'series-security-web-security-appliance':'secure-web-explicit-proxy-staging',
  'catalyst-center':'catalyst-center-pnp-branch-switch',
  'catalyst-center-ai-assistant':'ccna-ai-assurance-review',
  'sd-access':'sda-edge-endpoint-registration',
  cml:'cml-reproducible-lab-export',
  iosxe:'iosxe-netconf-candidate-change',
  'crosswork-nso':'nso-service-drift-change',
  'crosswork-automation':'crosswork-sr-policy-steering',
  'sr-pce':'crosswork-sr-policy-steering',
  'crosswork-service-health':'crosswork-service-health-probe',
  'crosswork-data-gateway':'crosswork-data-gateway-telemetry',
  'crosswork-workflow':'crosswork-workflow-timeout-recovery',
  ncs560:'crosswork-data-gateway-telemetry',
  cw9172:'wallplate-ap-refresh',
  cw9166:'six-ghz-enterprise-pilot',
  catalyst9100:'flexconnect-wan-outage',
  nexus9300:'vpc-peer-link-drill',
  apic:'aci-epg-contract-turnup',
  'apic-server-m4':'aci-l3out-bgp-bringup',
  'apic-server-l4':'aci-l3out-return-route',
  'aci-l3out':'aci-l3out-bgp-bringup',
  'aci-external-epg':'aci-l3out-external-epg',
  'aci-shared-l3out':'aci-shared-l3out-dns',
  ndfc:'ndfc-staged-vxlan-attachment',
  'n9300-smart':'nexus-smart-dpu-policy-pilot',
  'n9k-c9332d-gx2b':'roce-congestion-acceptance',
  nexus3550:'nexus3550-hpt-monitor-copy',
  'nexus-dashboard':'nexus-dashboard-aci-prechange',
  'nexus-nd-insights':'nexus-dashboard-aci-prechange',
  'secure-network-analytics':'secure-network-analytics-flow-visibility',
  thousandeyes:'thousandeyes-saas-path-incident',
  'series-cloud-systems-management-thousandeyes-network-application-synthetics':'thousandeyes-saas-path-incident',
  nexus9500:'leaf-spine-capacity',
  nexus9800:'leaf-spine-capacity',
  'ucs-c220':'ucs-imc-dedicated',
  'ucs-c240':'ucs-imc-dedicated',
  'ucsc-c220-m6s':'ucs-cimc-virtual-media-recovery',
  'ucsc-c240-m6sx':'ucs-c240-m6-raid-drive-rebuild',
  'ucs-vic':'ucs-vic-1467-uplink-pair',
  cimc:'ucs-cimc-virtual-media-recovery',
  'ucs-x9508':'ucs-x9508-fabric-b',
  'ucs-fi':'ucs-x9508-fabric-b',
  'ucs-x210c':'ucs-x9508-fabric-b',
  'ucs-x215c':'ucs-nutanix-redundant-uplink',
  'ucs-x410c':'intersight-server-profile-pilot',
  'ucs-c885a':'ucs-gpu-backend-rail-repair',
  'ucs-nutanix':'ucs-nutanix-redundant-uplink',
  intersight:'intersight-server-profile-pilot',
  ie3300:'industrial-mrp-ring',
  ie3400:'industrial-mrp-ring',
  ie2000:'industrial-rep-secondary-edge',
  'ie-2000-16tc-g-n':'industrial-l2nat-overlap',
  ie3000:'industrial-rep-secondary-edge',
  'industrial-classic-modules':'industrial-rep-secondary-edge',
  ie4000:'industrial-prp-redbox-lan-b',
  ie4010:'industrial-prp-redbox-lan-b',
  ie5000:'industrial-ptp-boundary-domain',
  ie9300:'ie9300-ptp-access-port',
  ie3500:'ie3500-expansion-handoff',
  ie3505:'ie3505-hsr-ring-recovery',
  'ie3500-expansion':'ie3500-expansion-handoff',
  'series-switches-catalyst-ie3500-heavy-duty-series':'ie3500h-camera-power',
  'cyber-vision':'cyber-vision-embedded-sensor',
  isa3000:'isa3000-hardware-bypass-rehearsal',
  iw9167:'industrial-urwb-vehicle-handoff',
  'cisco-urwb':'industrial-urwb-vehicle-handoff',
  ir1000:'ir1101-serial-telemetry',
  ir1101:'ir1101-serial-telemetry',
  ir1800:'ir1800-fleet-ignition',
  ir8100:'ir8340-combo-wan-backup',
  ir8300:'ir8340-combo-wan-backup',
  sea:'sea-vendor-maintenance-window',
  ncs540:'provider-evc-handoff',
  ncs1000:'optical-wavelength-handoff',
  ncs1010:'ncs-optical-span-reflectometry',
  ncs2000:'ncs2000-roadm-selective-drop',
  ncs4000:'ncs4000-odu0-handoff',
  'ncs4000-line-cards':'ncs4000-odu0-handoff',
  'ncs4k-4h-opw-qc2':'ncs4000-srlg-diversity',
  ons15454:'ons15454-osc-recovery',
  'ons15454-control-cards':'ons15454-osc-recovery',
  'ons15454-amplifiers':'ons15454-osc-recovery',
  acacia:'coherent-zrp-line-mode',
  'qdd-ols':'pluggable-ols-com-line',
  cisco8100xr:'provider-400g-fr4-turnup',
  cisco8200xr:'provider-l3vpn-return-target',
  cisco8800:'ios-xr-confirmed-drain',
  'ncs540-fronthaul':'mobile-fronthaul-turnup',
  asr5000:'volte-dedicated-voice-bearer',
  asr5500:'volte-dedicated-voice-bearer',
  'mobile-policy':'volte-dedicated-voice-bearer',
  'support-wireless-ultra-cloud-core-access-mobility-management-function':'five-g-private-pdu-session',
  'support-wireless-ultra-cloud-core-session-management-function':'five-g-private-pdu-session',
  'support-wireless-ultra-cloud-core-user-plane-function':'five-g-handover-n3-transport',
  asr9000:'asr9000-evc-handoff',
  'asr-9006':'asr9000-evc-handoff',
  'asr-9906':'asr9000-cfm-crosscheck',
  'asr-9910':'asr9000-cfm-crosscheck',
  'asr-9904':'asr9000-carrier-egress-qos',
  'a9k-24x10ge-1g-se':'asr9000-carrier-egress-qos',
  'asr-9001':'asr9000-satellite-icl',
  asr9000v:'asr9000-satellite-icl',
  'asr-9902':'bng-ipoe-circuit-activation',
  'asr-9903':'cnbng-control-path-recovery',
  cbr8:'remote-phy-cin-turnup',
  'cloud-bng':'cnbng-control-path-recovery',
  'remote-phy':'remote-phy-cin-turnup',
  'support-video-gs7000-node':'remote-phy-cin-turnup',
  'support-video-remote-phy-devices':'remote-phy-cin-turnup',
  'optical-passive':'optical-wavelength-handoff',
  ms130:'meraki-cloud-management-path',
  'ms130-24p':'meraki-ms-port-profile-staging',
  mx:'meraki-branch-sizing',
  mx95:'meraki-wan2-turnup',
  mx250:'meraki-auto-vpn-subnets',
  dashboard:'meraki-cloud-management-path',
  mv:'meraki-mv-direct-stream',
  mt:'meraki-mt12-leak-alert',
  'mv-cloud-archive':'meraki-mv-archive-outage',
  'mv-sense':'meraki-mv-sense-counts',
  phone9800:'desk-phone-pass-through',
  'wireless-phone':'wireless-phone-downstream-qos',
  'wireless-ip-phone-8821':'wifi-roaming',
  dect6800:'dect-multicell-sync',
  'room-bar':'room-navigator-turnup',
  'cp-8851-3pcc-k9':'webex-8851-shared-line',
  'room-kit':'room-camera-signal-path',
  'room-cameras':'room-camera-signal-path',
  ata190:'ata191-fax-relay',
  'room-navigator':'room-navigator-turnup',
  'webex-meetings':'room-navigator-turnup',
  cucm:'one-way-call-audio',
  c8500:'sdwan-sla',
};
const relatedProducts = [
  {
    'series-routers-asr-903-series-aggregation-services-routers':'ASR 900 · Compare modular chassis',
    'asr900-route-processors':'ASR 900 · Route processors and timing ports',
    'asr900-interface-modules':'ASR 900 · Ethernet and TDM interface modules',
    'iosxe-asr900-cem':'ASR 900 · TDM circuit emulation',
    'iosxe-asr900-link-oam':'ASR 900 · Ethernet link OAM',
    'iosxe-asr900-ptp-reference':'ASR 900 · External PTP reference',
  },
  {'iosxe-stateless-dhcpv6':'Stateless DHCPv6 · Address, default route, and DNS options',
    'iosxe-ipv6-first-hop-security':'IPv6 first-hop security · Router and DHCPv6 source roles',
    'iosxe-ipv6-pmtud':'IPv6 Path MTU Discovery · Packet Too Big feedback',
    'iosxe-nat64-dns64':'NAT64 and DNS64 · Reach an IPv4 service from IPv6'},
  {'catalyst-center':'Catalyst Center · Appliance and inventory',
    'catalyst-center-swim':'Software Image Management · Readiness, distribution, activation',
    'catalyst-center-device-discovery':'Device discovery · Brownfield inventory and credentials',
    'catalyst-center-configuration-compliance':'Configuration compliance · Deployed intent and live state',
    'catalyst-center-client-assurance':'Client 360 · Client health and connection events',
    'catalyst-center-esxi':'Catalyst Center on ESXi · Enterprise and management vNICs',
    'catalyst-center-aws':'Catalyst Center on AWS · Private routing',
    'support-management-catalyst-center-global-manager':'Catalyst Center Global Manager · Cross-controller operations',
    'prime-infrastructure-migration':'Prime Infrastructure migration · Inventory and site data',
    'support-management-prime-infrastructure':'Prime Infrastructure · Installed management',
    'series-wireless-prime-network-control-system-series-appliances':'Prime NCS · First-generation management role'},
  {'series-cloud-systems-management-prime-network-registrar':'Prime Network Registrar · DHCP and DNS',
    'prime-network-registrar-dhcp-scopes':'DHCPv4 scopes · Lease capacity and relay',
    'prime-network-registrar-dhcp-failover':'DHCP failover · Server and partner'},
  {nexus3000:'Nexus 3000 · Fixed 1, 10, and 40 GbE platforms',
    nexus3100:'Nexus 3100 · Higher-density installed platforms',
    nexus3100v:'Nexus 3100-V · 10 GbE access and 100 GbE uplinks',
    nexus3200:'Nexus 3200 · Mixed-speed port templates',
    nexus3500:'Nexus 3500 · Low-latency forwarding and monitoring'},
  {nexus9100:'Cisco N9100 · Fixed high-speed fabrics',
    'n9164f-ns6-ml':'N9164F-NS6-ML · Compute fabric architecture reference',
    nexus9300:'Nexus 9300 · Fixed models and 100G attachments',
    'nexus-hyperfabric':'Nexus Hyperfabric · Cloud-managed fabric design',
    'hyperfabric-6000':'Cisco 6000 · Hyperfabric leaf and spine hardware',
    'hyperfabric-device-onboarding':'Device onboarding · Independent management, claim, and bind',
    'hyperfabric-port-roles':'Port roles and groups · Host, fabric, and shared speeds'},
  {mx:'Meraki MX · Current physical branch and hub hardware',
    'meraki-z-series':'Meraki Z-Series · Teleworker gateways',
    'meraki-mx-installed':'Installed Meraki MX · Branch security appliances',
    'meraki-mx-concentrators':'Meraki MX physical hubs · Warm-spare and one-arm connections'},
  {'meraki-vmx':'Meraki vMX · Virtual appliance roles','vmx-s':'vMX-S · Smaller virtual VPN hub',
    'vmx-m':'vMX-M · Midrange virtual VPN hub','vmx-l':'vMX-L · Higher-capacity virtual VPN hub',
    'meraki-vmx-aws':'vMX on AWS · VPC virtual interfaces and routing',
    'meraki-vmx-azure':'vMX on Azure · Subnets and user-defined routes',
    vmx100:'vMX100 · Installed virtual hub and migration',
    'meraki-mx-concentrators':'Meraki MX physical hubs · Warm-spare and one-arm connections'},
  {ncs4000:'NCS 4000 · Chassis, slots, and shelf management',
    'ncs4000-line-cards':'NCS 4000 line cards · Client ODU and transport ports',
    ons15454:'ONS 15454 · Optical shelf chassis',
    'ons15454-control-cards':'ONS 15454 control cards · Management and OSC',
    'ons15454-amplifiers':'ONS 15454 optical amplifiers · Line, payload, and OSC paths'},
  {nexus9800:'Nexus 9800 · Chassis and rear fabric bays',
    'nexus9800-line-cards':'Nexus 9800 line cards · QSFP-DD, QSFP28, and OSFP',
    'nexus9800-internal-modules':'Nexus 9800 internal modules · Supervisors and fabric planes'},
  {c9350:'C9350 · Access switch faceplates',
    'c9350-uplink-modules':'C9350 modules · Uplink media and modes',
    c9550:'C9550 · Fixed optical aggregation and management',
    c9610:'C9610R · Chassis slots and redundant hardware',
    'c9610-modules':'C9610 modules · Supervisors, line cards, and adapter'},
  {'wireless-phone':'Cisco Wireless Phone · Wi-Fi handsets and accessories',
    'wireless-ip-phone-8821':'Cisco 8821 and 8821-EX · Installed portable Wi-Fi phones',
    dect6800:'Cisco IP DECT · Handsets, bases, and repeaters'},
  {ie3500:'Catalyst IE3500 · Modular DIN-rail access',ie3505:'Catalyst IE3505 · Redundant industrial access',
    'ie3500-expansion':'IE3500 expansions · Copper, optical, and powered ports',
    'series-switches-catalyst-ie3500-heavy-duty-series':'IE3500 Heavy Duty · Sealed field connections'},
  {iosxe:'Cisco IOS XE · Device operations and configuration',
    'iosxe-bgp-path-policy':'BGP path policy · Neighbor-specific route attributes',
    'iosxe-bgp-prefix-limit':'BGP prefix protection · Limit and recovery',
    'iosxe-policy-based-routing':'Tracked PBR · Flow classification and fallback'},
  {c9800:'Catalyst 9800 · Controller interfaces and model selector',
    c9800cl:'Catalyst 9800-CL · Virtual interfaces and DMZ attachment',
    'c9800-mobility':'Guest anchoring · Campus-to-DMZ mobility',
    'c9800-aaa-policy':'AAA and WLAN policy · Per-client VLAN assignment',
    'c9800-ap-lifecycle':'AP image lifecycle · Pilot site rollout',
    'c9800-mdns':'Bonjour · Scoped WLAN service discovery'},
  {
    apic:'Cisco APIC · Controller hardware and administration',
    'aci-l3out':'ACI L3Out · Border-leaf interfaces and external routing',
    'aci-external-epg':'ACI external EPGs · Classification and contracts',
    'aci-shared-l3out':'ACI shared L3Out · Inter-VRF service access',
  },
  {
    'support-security-asa-5500-series-next-generation-firewalls':'ASA 5500-X · Installed firewall chassis',
    'support-security-asa-firepower-services':'ASA with FirePOWER · Separate forwarding and inspection roles',
    'support-security-adaptive-security-appliance-asa-software':'ASA Software · Firewall, NAT, and VPN',
    'support-security-firepower-ngfw':'Threat Defense · Integrated firewall and inspection',
    'series-security-secure-firewall-migration-tool':'Secure Firewall Migration Tool · ASA to Threat Defense',
    'secure-firewall-vpn':'Secure Firewall VPN · Remote user and site connectivity',
    'secure-firewall-ha':'Secure Firewall high availability · Peer control and state synchronization',
  },
  {
    'cisco-vision-director':'Cisco Vision Director · Venue display management',
    'cisco-vision-media-players':'Cisco Vision Players · Network video and HDMI output',
    'campus-video-multicast':'Cisco IOS XE · Multicast forwarding and membership',
    'cisco-digital-media-manager':'Digital Media Manager · Digital Media Suite publishing',
    'cisco-digital-media-players':'Digital Media Players · Installed signage hardware',
  },
  {
    sdwan:'Catalyst SD-WAN · Fabric overview',
    'sdwan-manager':'SD-WAN Manager · Provisioning and monitoring',
    'sdwan-controller':'SD-WAN Controller · OMP route and TLOC distribution',
    'sdwan-validator':'SD-WAN Validator · Fabric admission and discovery',
    'support-router-iosxe-sdwan':'IOS XE WAN Edge · Transport, tunnels, and service VPNs',
    'sdwan-analytics':'SD-WAN Analytics · Application and transport visibility',
    c8000v:'Catalyst 8000V · Virtual WAN edge',
    'support-router-vedge':'Classic vEdge · Branch and aggregation hardware',
    'vedge-interface-modules':'Classic vEdge · PIM and NIM ports',
    'vedge-cloud':'vEdge Cloud · Viptela OS in a virtual deployment',
  },
  {
    'support-switches-catalyst-2960-c-series-switches':'Catalyst 2960-C · Legacy compact Layer 2 access',
    'support-switches-catalyst-2960-cx-series-switches':'Catalyst 2960-CX · Fanless Gigabit access',
    'support-switches-catalyst-3560-c-series-switches':'Catalyst 3560-C · Compact routing and power options',
    'support-switches-catalyst-3560-cx-series-switches':'Catalyst 3560-CX · Multigigabit and PoE pass-through',
    'support-switches-catalyst-digital-building-series-switches':'Catalyst Digital Building · Network-powered controls',
    'support-switches-catalyst-micro-switches':'Catalyst Micro · Desk and wall-jack switching',
  },
  {'ucs-c220':'UCS C220 · Rack servers','ucs-c240':'UCS C240 · Storage and expansion',
    'ucs-vic':'UCS VIC · Host adapters','ucs-c245':'UCS C245 · Rack compute'},
  {phone7800:'Cisco 7800 · Installed audio phones',phone8800:'Cisco 8800 · Audio and video variants',
    phone8875:'Cisco 8875 · Video phone',phone9800:'Cisco 9800 · Desk phones',ata190:'Cisco ATA · Analog lines'},
  {'room-kit':'Room Kit · Codecs and room systems','room-cameras':'Conferencing cameras · Video and control',
    'board-pro':'Board Pro · Integrated collaboration displays','desk-series':'Desk Series · Personal collaboration',
    'room-navigator':'Room Navigator · Room controls'},
  {'series-collaboration-endpoints-unified-ip-phone-7800-series':'Cisco 7800 · Unified CM',
    'series-collaboration-endpoints-ip-phone-7800-series-multiplatform-firmware':'Cisco 7800 · Multiplatform',
    phone7800:'Cisco 7800 · Hardware models'},
  {'series-collaboration-endpoints-unified-ip-phone-8800-series':'Cisco 8800 · Unified CM',
    'series-collaboration-endpoints-ip-phone-8800-series-multiplatform-firmware':'Cisco 8800 · Multiplatform',
    phone8800:'Cisco 8800 · Hardware models'},
  {'series-unified-communications-ata-190-series-analog-telephone-adapters':'Cisco ATA 190 · Series overview',ata190:'Cisco ATA 190 · Hardware models'},
  {'series-collaboration-endpoints-webex-board':'Cisco Board · Series overview','board-pro':'Cisco Board Pro · Hardware models'},
  {'series-collaboration-endpoints-webex-desk-series':'Cisco Desk · Series overview','desk-series':'Cisco Desk · Hardware models'},
  {'support-collaboration-endpoints-conferencing-cameras':'Cisco conferencing cameras · Support overview','room-cameras':'Cisco cameras · Hardware models'},
  {c9400:'Catalyst 9400 · Access chassis','c9400-modules':'Catalyst 9400 · Supervisors and line cards',
    c9500:'Catalyst 9500 · Fixed campus aggregation','c9500-uplink-modules':'Catalyst 9500 · Removable 1/10 and 40 GbE uplinks',
    c9600:'Catalyst 9600 · Core chassis','c9600-modules':'Catalyst 9600 · Supervisors and line cards'},
  {
    c3750:'Catalyst 3750 · Classic access stacks',
    c3750x:'Catalyst 3750-X · StackWise Plus and StackPower',
    'c3750x-modules':'Catalyst 3750-X · Front network modules',
    c3650:'Catalyst 3650 · Fixed uplinks and StackWise-160',
    c3850:'Catalyst 3850 · IOS XE and StackWise-480',
    'c3850-modules':'Catalyst 3650 and 3850 · Stack adapters and optical uplinks',
  },
  {
    c4500:'Catalyst 4500 and 4500-E · Modular distribution',
    c4500x:'Catalyst 4500-X · Fixed optical aggregation',
    'c4500-modules':'Catalyst 4500 · Supervisors and access modules',
  },
  {
    c6500:'Catalyst 6500 · Modular campus core',
    'c6500-vss-1440':'Catalyst 6500 VSS 1440 · Paired chassis',
    c6800:'Catalyst 6800 · Fixed and modular aggregation',
    'c6500-modules':'Catalyst 6500 and 6800 · Supervisors and Ethernet modules',
  },
  {
    nexus2000:'Nexus 2000 · Remote server interfaces',
    nexus5000:'Nexus 5000 and 5500 · Installed server and FEX access',
    nexus5600:'Nexus 5600 · Converged server and storage links',
    nexus6000:'Nexus 6000 · Fixed and modular aggregation',
    nexus7000:'Nexus 7000 and 7700 · Modular aggregation and VDCs',
    'nexus7000-modules':'Nexus 7000 and 7700 · I/O, supervisor, and fabric modules',
  },
  {ms130:'MS130 · Cloud-managed site access',ms150:'MS150 · Access and physical stacking',ms350:'MS350 · Installed stackable access'},
  {ms210:'MS210 · Gigabit uplinks and physical stacking',ms225:'MS225 · 10 GbE uplinks and physical stacking',
    ms250:'MS250 · Routed access and redundant power',ms355:'MS355 · Multigigabit access and 100G stack links'},
  {ms410:'MS410 · Dedicated stack ports',ms420:'MS420 · Flexible SFP+ stacking',
    ms425:'MS425 · Flexible SFP+ or QSFP+ stacking',ms450:'MS450 · 100 GbE aggregation and dedicated stacking'},
  {
    c9300:'Catalyst 9300 · Base hardware exhibits',
    'meraki-catalyst-9300':'Catalyst 9300-M · Modular uplinks',
    'meraki-catalyst-9300l':'Catalyst 9300L-M · Fixed uplinks',
    'meraki-catalyst-9300x':'Catalyst 9300X-M · Higher-speed access',
    'meraki-ms390':'MS390 · Installed cloud-managed access',
  },
  {
    ncs5500:'NCS 5500 · Fixed and modular routers',
    ncs5700:'NCS 5700 · Fixed routers',
    'ncs5500-line-cards':'NCS 5500 and 5700 · Line cards and chassis modules',
  },
  {
    'ucs-5108':'UCS 5108 · Chassis',
    'ucs-5108-iom':'UCS 5108 · I/O modules',
    'ucs-b-series':'UCS B-Series · Blades',
    'ucs-fi':'UCS Fabric Interconnects',
    'series-servers-unified-computing-ucs-manager':'UCS Manager · Service profiles and fabric policy',
  },
  {'series-servers-unified-computing-ucs-6400-series-fabric-interconnects':'UCS 6400 Series overview','ucs-fi':'Fabric Interconnect · Hardware models'},
  {
    'series-interfaces-modules-transceiver-modules':'Transceiver Modules · Cisco series overview',
    sfp:'SFP, SFP+, and SFP28 · Ethernet',
    qsfp:'QSFP+ and QSFP28 · Ethernet',
    'qsfp-dd-ethernet':'QSFP-DD · Client Ethernet optics',
    acacia:'Acacia · Coherent DWDM optics',
  },
  {
    'series-routers-1000-series-integrated-services-routers-isr':'ISR 1000 · Cisco series overview',
    isr1100:'ISR 1100 · Integrated switch and WAN variants',
    isr1900:'ISR 1900 · Compact modular branch',
    isr2900:'ISR 2900 · Modular branch access and voice',
    isr3900:'ISR 3900 · Larger branch and removable engine',
    'isrg2-modules':'ISR G2 · Interface and service modules',
  },
  {
    isr4000:'ISR 4000 · Installed IOS XE branch edge',
    asr1000:'ASR 1000 · IOS XE WAN edge',
    'asr1000-modules':'ASR 1000 · Processors and interface modules',
    asr9000:'ASR 9000 · IOS XR provider edge',
    'asr9000-modules':'ASR 9000 · Line cards and chassis modules',
    asr9000v:'ASR 9000v · Remote customer-facing ports',
  },
  {ess3300:'ESS3300 · Embedded switching and expansion',ess9300:'ESS9300 · Custom-carrier optical switching',ess9300xmc:'ESS9300 XMC+ · VPX carrier switching',esr6300:'ESR6300 · Embedded routing'},
  {ie2000:'IE 2000 · Cabinet, utility, and sealed access',ie3000:'IE 3000 · Modular cell access',
    'industrial-classic-modules':'IE 3000 · Copper, fiber, and PoE expansion modules',ie4000:'IE 4000 · Resilient DIN-rail switching',
    ie4010:'IE 4010 · Rack-mounted plant access',ie5000:'IE 5000 · Industrial aggregation and timing'},
  {'meraki-mr':'Meraki MR · Indoor access points','meraki-mr-outdoor':'Meraki MR · Outdoor access points',dashboard:'Meraki Dashboard · Cloud management'},
  {'aironet-indoor':'Aironet · Indoor coverage','aironet-outdoor':'Aironet · Outdoor coverage and mesh',
    'aironet-active-sensor':'Aironet · Active wireless tests','aireos-wlc':'AireOS · AP and WLAN control'},
  {'business-ap100':'Cisco Business Wireless · Wired access points','business-mesh':'Cisco Business Wireless · Mesh extenders'},
  {secure8100:'8100 Secure · Enterprise edge',cisco8100xr:'Cisco 8100 · Provider IOS XR'},
  {secure8200:'8200 Secure · Enterprise edge',c8200:'Catalyst 8200 · Branch edge',cisco8200xr:'Cisco 8200 · Provider IOS XR'},
  {secure8300:'8300 Secure · Enterprise edge',c8300:'Catalyst 8300 · Branch edge'},
  {secure8500:'8500 Secure · Secure hub',c8500:'Catalyst 8500 · WAN aggregation'},
  {
    ncs1000:'NCS 1000 · Transponder and line systems',
    ncs1010:'NCS 1010 and 1020 · Modular line systems',
    ncs2000:'NCS 2000 · Wavelength switching',
    'qdd-ols':'Pluggable open line system · Router-hosted amplification',
  },
  {
    'series-unified-communications-vg-series-gateways':'VG Series overview',
    vg400:'VG400 · Individual station jacks',
    vg410:'VG410 · Multi-pair station banks',
    vg420:'VG420 · High-density station banks',
  },
  {
    'webex-cc':'Webex Contact Center · Cloud',
    'series-contact-center-unified-contact-center-enterprise':'Unified CCE · On-premises',
    'series-contact-center-unified-contact-center-express':'Unified CCX · On-premises',
  },
];
const modelFamilies = new Map();
for (const entry of catalog) {
  if (!entry.parentId) continue;
  if (!modelFamilies.has(entry.parentId)) modelFamilies.set(entry.parentId,[byId.get(entry.parentId)]);
  modelFamilies.get(entry.parentId).push(entry);
}
const relatedPractice = {
  'installed-asa':'acl-segmentation',
  'secure-firewall-perimeter':'acl-segmentation',
  'classic-vedge':'static-branch-route',
  'catalyst-switching': 'trunk-allow-list',
  'meraki-switching': 'poe-budget',
  'catalyst-edge': 'static-branch-route',
  'secure-routers': 'secure-sdwan-validated-cutover',
  'meraki-edge': 'wan-failover',
  'wan-policy': 'sdwan-sla',
  'campus-aps': 'ap-join',
  wifi7: 'six-ghz-enterprise-pilot',
  'wireless-control': 'ssid-vlan',
  nexus: 'vxlan-vni',
  mds: 'san-fabric-failover',
  ucs: 'server-redundancy',
  'ucs-modular-compute': 'ucs-x9508-fabric-b',
  'ucs-ai-servers': 'ucs-gpu-backend-rail-repair',
  'compute-management': 'intersight-server-profile-pilot',
  'provider-routing': 'bgp-import-policy',
  'mobile-cloud-core': 'five-g-private-pdu-session',
  'mobile-core': 'volte-dedicated-voice-bearer',
  optical: 'fiber-link-budget',
  ie: 'industrial-cell-segmentation',
  'secure-firewall': 'acl-segmentation',
  identity: 'dot1x-onboarding',
  'desk-phone': 'phone-registration',
  'campus-ops': 'safe-config-rollout',
  observability: 'ntp-syslog',
};

function elements(root) {
  return Object.fromEntries([...root.querySelectorAll('[data-ui]')].map(node => [node.dataset.ui,node]));
}

export function mountCatalog(root) {
  root.innerHTML = `
    <div class="intro">
      <div>
        <h1>Cisco device guide</h1>
        <p>Start with a network role, then explore product families, inspect their interfaces, and trace where traffic goes. The interactive guide covers ${catalog.length} selected product entries.</p>
      </div>
      <div class="official-links">
        <a class="official" href="#network-maps">Network maps ↓</a>
        <a class="official" href="#series-directory">Series directory ↓</a>
        <a class="official" href="${officialCatalog}" target="_blank" rel="noopener">Cisco product catalog ↗</a>
      </div>
    </div>
    <div class="columns">
      <aside class="library" aria-labelledby="search-label">
        <div class="library-header">
          <h2 id="search-label">Browse the portfolio</h2>
          <input class="search" data-ui="search" type="search" aria-labelledby="search-label" placeholder="Search by series, role, or model">
        </div>
        <div class="tree" data-ui="tree"></div>
      </aside>
      <article class="article" aria-labelledby="product-title">
        <div class="article-head">
          <div class="crumbs" data-ui="crumbs"></div>
          <h2 id="product-title" data-ui="title" tabindex="-1"></h2>
          <p data-ui="purpose"></p>
          <ul class="product-lifecycle" data-ui="lifecycle" aria-label="Cisco lifecycle markers" hidden></ul>
          <label class="model-options" data-ui="models" hidden>Hardware model <select data-ui="modelChoice"></select></label>
        </div>
        <details class="comparison" data-ui="comparison" hidden>
          <summary>Compare hardware models</summary>
          <div class="comparison-views" aria-label="Both model views">
            <button type="button" data-compare-side="front">Front</button>
            <button type="button" data-compare-side="rear">Rear</button>
            <button type="button" data-compare-side="profile">Top</button>
            <button type="button" data-compare-side="bottom" hidden>Mounting side</button>
          </div>
          <div class="comparison-grid"></div>
        </details>
        <div class="exhibit">
          <div class="stage" data-ui="stage">
            <div class="stage-tools" data-ui="view" aria-label="Model views">
              <button type="button" data-side="front" aria-pressed="true">Front</button>
              <button type="button" data-side="rear" aria-pressed="false">Rear</button>
              <button type="button" data-side="profile" data-ui="profileView" aria-pressed="false">Top</button>
              <button type="button" data-side="bottom" data-ui="mountView" aria-pressed="false" hidden>Mounting side</button>
              <button type="button" data-side="right" data-ui="sideView" aria-pressed="false" hidden>Side</button>
              <button type="button" data-side="left" data-ui="leftView" aria-pressed="false" hidden>Left</button>
            </div>
            <div class="model-label" data-ui="modelLabel">Training model · Drag to rotate</div>
            <div class="model-fallback" data-ui="fallback">Open this page in a WebGL-capable browser to rotate the illustration. The interface guide and traffic path are available below.</div>
          </div>
          <section class="connections" aria-labelledby="connections-title">
            <h3 id="connections-title" data-ui="connectionsTitle">Inspect connections</h3>
            <div class="interface-list" data-ui="interfaces"></div>
            <div aria-live="polite">
              <p class="interface-meta" data-ui="interfaceType"></p>
              <p class="interface-note" data-ui="interfaceNote"></p>
            </div>
          </section>
        </div>
        <section class="topology" aria-labelledby="topology-title">
          <div class="topology-head">
            <h3 id="topology-title">Where it connects</h3>
            <button class="trace" data-ui="trace" type="button">Trace next hop</button>
          </div>
          <ol class="path" data-ui="path"></ol>
          <p class="path-note" data-ui="pathNote" aria-live="polite"></p>
        </section>
        <footer class="article-links">
          <a data-ui="source" target="_blank" rel="noopener"></a>
          <a data-ui="practice" href="labs.html">Find a practice lab</a>
          <a data-ui="uplinkModules" data-map-product href="#c9300-uplink-modules" hidden>Compare removable uplink modules ↑</a>
        </footer>
        <nav class="article-links" data-ui="relatedProducts" aria-label="Related product families"></nav>
      </article>
    </div>
  `;
  const ui = elements(root);
  const showComparison = mountModelComparison(ui.comparison);
  root.append(buildNetworkMaps(catalog),buildSeriesDirectory());
  root.addEventListener('click',event => {
    if (!event.target.closest('[data-map-product]')) return;
    ui.search.value = '';
    renderTree();
    ui.title.focus({preventScroll:true});
    root.querySelector('.article').scrollIntoView({block:'start'});
  });
  let current;
  let activeInterface=0;
  let activeHop=0;
  let model;
  function setViewStatus(side) {
    for (const button of ui.view.querySelectorAll('button')) button.setAttribute('aria-pressed',String(button.dataset.side===side));
  }
  try {
    model=createDeviceModel(ui.stage,index=>inspect(index,false),setViewStatus);
  } catch {
    ui.view.hidden=true;
    ui.modelLabel.hidden=true;
    ui.fallback.classList.add('active');
  }

  function renderTree() {
    const terms=ui.search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const found=catalog.filter(({domain,family,product}) => {
      const markers=(support.evidence.get(product.id) ?? []).flatMap(record=>[record.name,record.status]);
      const text=[domain.name,domain.problem,family.name,family.role,product.id,product.name,product.purpose,...markers].join(' ').toLowerCase();
      return terms.every(term=>text.includes(term) || term.startsWith(product.id + '-') || term.startsWith('ws-' + product.id + '-'));
    });
    ui.tree.replaceChildren();
    for (const domain of domains) {
      const matches=found.filter(entry=>entry.domain===domain);
      if (!matches.length) continue;
      const group=document.createElement('details');
      group.className='domain';
      group.open=Boolean(terms.length || domain===current.domain);
      const caption=document.createElement('summary');
      caption.textContent=domain.name;
      caption.title=domain.problem;
      group.append(caption);
      for(const family of domain.families) {
        const entries=matches.filter(entry=>entry.family===family);
        if (!entries.length) continue;
        const subgroup=document.createElement('details');
        subgroup.className='family';
        subgroup.open=Boolean(terms.length || family===current.family);
        const label=document.createElement('summary');
        label.textContent=family.name;
        subgroup.append(label);
        const series = new Map();
        for (const entry of entries) {
          const parent = entry.parentId ? byId.get(entry.parentId) : entry;
          if (!series.has(parent)) series.set(parent,[]);
          if (entry.parentId) series.get(parent).push(entry);
        }
        for (const [parent,variants] of series) {
          subgroup.append(productLink(parent));
          if (!variants.length) continue;
          const models = document.createElement('details');
          models.className = 'tree-models';
          models.open = Boolean(terms.length || current.parentId === parent.product.id);
          const label = document.createElement('summary');
          label.textContent = 'Hardware models';
          label.setAttribute('aria-label',parent.product.name + ' hardware models');
          models.append(label,...variants.map(productLink));
          subgroup.append(models);
        }
        group.append(subgroup);
      }
      ui.tree.append(group);
    }
    if (!found.length) {
      const note=document.createElement('p');
      const index=document.createElement('a');
      index.href=officialSeriesIndex;
      index.target='_blank';
      index.rel='noopener';
      index.textContent='Check Cisco’s A–Z index ↗';
      note.append('No matching entries. Try a network role or a model family. ',index);
      ui.tree.append(note);
    }
  }

  function productLink({product}) {
    const link=document.createElement('a');
    link.className='product';
    link.href='#'+product.id;
    link.textContent=product.name;
    if (current.product===product) link.setAttribute('aria-current','page');
    return link;
  }

  function inspect(index,reframe) {
    activeInterface=index;
    const [,type,note]=current.interfaces[index];
    ui.interfaceType.textContent=type;
    ui.interfaceNote.textContent=note;
    ui.modelLabel.textContent=current.panel?.faceplate?.banks[index]?.layer
      ? 'Fabric bays behind one fan tray · Drag to rotate'
      : ui.modelLabel.dataset.defaultLabel;
    for (const [i,button] of [...ui.interfaces.children].entries()) {
      button.setAttribute('aria-pressed',String(i===activeInterface));
    }
    model?.select(index,reframe);
  }

  function trace(index) {
    activeHop=index;
    for (const [i,step] of [...ui.path.children].entries()) step.firstChild.setAttribute('aria-pressed',String(i===index));
    const path=current.path;
    const subject = path[index];
    const previous=path[index-1];
    const next=path[index+1];
    if (!previous) ui.pathNote.textContent=subject + ' starts the example path. The next hop is ' + next + '.';
    else if (!next) ui.pathNote.textContent=subject + ' is the destination in this example.';
    else ui.pathNote.textContent=subject + ' connects ' + previous + ' to ' + next + ' on this path.';
    ui.trace.textContent=next ? 'Trace next hop' : 'Restart trace';
  }

  function show(productId) {
    current=byId.get(productId) ?? byId.get(initialDevice);
    ui.crumbs.textContent=current.domain.name + ' / ' + current.family.name;
    ui.title.textContent=current.product.name;
    ui.purpose.textContent=current.product.purpose;
    const modelFamily = current.parentId ?? current.product.id;
    const lifecycle = (support.evidence.get(modelFamily) ?? []).filter(record => record.status);
    ui.lifecycle.hidden = !lifecycle.length;
    ui.lifecycle.replaceChildren(...lifecycle.map(record => {
      const item = document.createElement('li');
      const marker = document.createElement('span');
      const source = document.createElement('a');
      marker.className = 'lifecycle-marker';
      marker.textContent = record.status;
      source.href = record.categoryUrl;
      source.target = '_blank';
      source.rel = 'noopener';
      source.textContent = (current.parentId ? 'Cisco Support series listing · ' : 'Cisco Support · ') + record.name + ' ↗';
      item.append(marker,source);
      return item;
    }));
    const variants = modelFamilies.get(modelFamily) ?? [];
    ui.models.hidden = !variants.length;
    if (variants.length) {
      if (ui.modelChoice.dataset.family !== modelFamily) {
        ui.modelChoice.replaceChildren(...variants.map(({product}) =>
          new Option(product.id === modelFamily ? 'Series overview' : product.name,product.id)
        ));
        ui.modelChoice.dataset.family = modelFamily;
      }
      ui.modelChoice.value = current.product.id;
    }
    showComparison(variants,current.product.id);
    const productSource = current.product.source;
    ui.source.textContent='Cisco reference for ' + (productSource ? current.product.name : current.family.name) + ' ↗';
    ui.source.href=productSource ?? current.family.link;
    const practiceId = current.lab ?? productPractice[current.product.id] ??
      productPractice[modelFamily] ?? relatedPractice[current.family.id];
    ui.practice.href = practiceId ? 'labs.html#lab/' + practiceId : 'labs.html';
    ui.practice.textContent = practiceId ? 'Try a related lab' : 'Find a practice lab';
    ui.uplinkModules.hidden = modelFamily!=='c9300' || Boolean(current.parentId && !current.panel?.modularBay);
    const supportSlug = modelFamily.startsWith('support-wireless-') ? modelFamily.slice('support-wireless-'.length) : '';
    const exhibit = byId.get(aironetSupportExhibits[supportSlug])?.product;
    const related = exhibit ? {[exhibit.id]:'Explore hardware · '+exhibit.name}
      : relatedProducts.find(group => modelFamily in group) ?? {};
    ui.relatedProducts.replaceChildren(...Object.entries(related).filter(([id]) => id !== modelFamily).map(([id,label]) => {
      const link = document.createElement('a');
      link.href = '#' + id;
      link.dataset.mapProduct = '';
      link.textContent = label + ' ↑';
      return link;
    }));
    ui.relatedProducts.hidden = !ui.relatedProducts.childElementCount;
    const accessPoint = current.panel?.accessPoint;
    const embedded = current.panel?.embedded;
    const deskPhone = current.panel?.deskPhone;
    const handheld = current.panel?.handheld;
    const ports = (deskPhone ?? handheld ?? embedded)?.features ?? current.panel?.faceplate?.banks ?? [];
    const bottomPorts = ports.some(port=>port.side==='bottom');
    ui.profileView.textContent = accessPoint ? 'Cover' : 'Top';
    ui.mountView.textContent = deskPhone || embedded || bottomPorts ? 'Underside' : 'Mounting side';
    ui.mountView.hidden = !accessPoint && !deskPhone && !embedded && !bottomPorts;
    ui.sideView.hidden = !ports.some(port=>port.side==='right');
    ui.leftView.hidden = !ports.some(port=>port.side==='left');
    ui.modelLabel.dataset.defaultLabel=accessPoint || current.panel?.faceplate?.touchPanel ? 'Ports and mounting · Drag to rotate'
      : embedded ? (embedded.expansion ? 'Exploded board view · Drag to rotate' : 'Board and carrier connections · Drag to rotate')
      : deskPhone || handheld ? 'Display and connections · Drag to rotate'
      : current.panel?.faceplate?.cameraShape ? 'Camera and mount · Drag to rotate'
      : current.panel?.opticalModule ? 'Host edge and cable connector · Drag to rotate'
      : current.layout==='sensor' && current.panel?.faceplate ? 'Sensor and connections · Drag to rotate'
      : current.layout==='outdoorAp' && current.panel?.faceplate ? 'Radio enclosure and connections · Drag to rotate'
      : current.panel?.chassis ? 'Chassis slots by model · Drag to rotate'
      : current.panel?.faceplate?.mounting ? 'Cabinet hardware · Drag to rotate'
      : current.panel?.faceplate ? 'Hardware ports and bays · Drag to rotate'
      : current.panel ? 'Port counts by SKU · Illustrative chassis' : ['virtualRouter','service'].includes(current.layout)
      ? 'Logical illustration · Drag to rotate'
      : 'Illustrative model · Drag to rotate';
    ui.connectionsTitle.textContent = current.panel?.chassis ? 'Inspect chassis' : handheld ? 'Inspect the handset' : 'Inspect connections';
    ui.interfaces.replaceChildren(...current.interfaces.map(([name],index)=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=name;
      button.addEventListener('click',()=>inspect(index,true));
      return button;
    }));
    ui.path.replaceChildren(...current.path.map((name,index)=>{
      const li=document.createElement('li');
      const button=document.createElement('button');
      button.type='button';
      button.textContent=name;
      button.addEventListener('click',()=>trace(index));
      li.append(button);
      return li;
    }));
    model?.set(current);
    inspect(0,!accessPoint && !embedded);
    trace(0);
    renderTree();
  }

  ui.search.addEventListener('input',renderTree);
  ui.modelChoice.addEventListener('change',() => {location.hash=ui.modelChoice.value;});
  ui.trace.addEventListener('click',()=>trace((activeHop+1)%current.path.length));
  ui.view.addEventListener('click',event=>{
    const side=event.target.dataset.side;
    if (!side) return;
    model?.pose(side);
  });
  function showProductHash() {
    const fragment = location.hash.slice(1);
    let productId;
    try {
      productId = decodeURIComponent(fragment);
    } catch {
      productId = fragment;
    }
    show(productId);
  }
  showProductHash();
  window.addEventListener('hashchange',()=>{
    if (!['#network-maps','#series-directory'].includes(location.hash)) showProductHash();
  });
}
const root=document.getElementById('catalog');
if (root) mountCatalog(root);
