import { accessLabs, routingLabs, servicesLabs } from './network-labs.js';
import { wirelessLabs, securityLabs } from './secure-access-labs.js';
import { wanLabs, dataCenterLabs } from './infrastructure-labs.js';
import { operationsLabs, designLabs } from './operations-labs.js';
import { specialtyLabs } from './specialty-labs.js';
import { multicastSnoopingQuerierLab } from './multicast-snooping-querier-lab.js';
import { multicastSsmSubscriptionLab } from './multicast-ssm-subscription-lab.js';
import { multicastRpfRecoveryLab } from './multicast-rpf-recovery-lab.js';
import { visionDisplayOutputLab } from './vision-display-output-lab.js';
import { fieldLabs } from './field-labs.js';
import { migrationLabs } from './migration-labs.js';
import { resilienceLabs } from './resilience-labs.js';
import { chassisLab } from './chassis-lab.js';
import { branchEdgeRefresh } from './branch-edge-refresh.js';
import { controllerHaLab } from './controller-ha-lab.js';
import { dailyOperationsLabs } from './daily-operations-labs.js';
import { systemsLabs } from './systems-labs.js';
import { wirelessDesignLabs } from './wireless-design-labs.js';
import { fabricLabs } from './fabric-labs.js';
import { fieldNetworkLabs } from './field-network-labs.js';
import { smallSiteLabs } from './small-site-labs.js';
import { collaborationLabs } from './collaboration-labs.js';
import { webexSharedLineLab } from './webex-shared-line-lab.js';
import { roomCameraSignalPathLab } from './room-camera-signal-path-lab.js';
import { ata191FaxRelayLab } from './ata191-fax-relay-lab.js';
import { merakiSizing } from './meraki-sizing.js';
import { merakiSwitchStaging } from './meraki-switch-staging.js';
import { merakiLabs } from './meraki-labs.js';
import { merakiOneArmWarmSpareLab } from './meraki-one-arm-warm-spare-lab.js';
import { merakiVmxAwsReturnLab } from './meraki-vmx-aws-return-lab.js';
import { merakiZ4TeleworkerVoiceLab } from './meraki-z4-teleworker-voice-lab.js';
import { storageChangeLabs } from './storage-change-labs.js';
import { ucsXFabricLab } from './ucs-x-fabric-lab.js';
import { intersightProfileLab } from './intersight-profile-lab.js';
import { ucsNutanixUplinkLab } from './ucs-nutanix-uplink-lab.js';
import { ucsGpuRailLab } from './ucs-gpu-rail-lab.js';
import { providerTransportLabs } from './provider-transport-labs.js';
import { asr900SatopCircuitLab } from './asr900-satop-circuit-lab.js';
import { asr900LinkOamLab } from './asr900-link-oam-lab.js';
import { asr900PtpTodRecoveryLab } from './asr900-ptp-tod-recovery-lab.js';
import { iosXrDrainLab } from './ios-xr-isis-drain.js';
import { secureBranchLabs } from './secure-branch-labs.js';
import { secureBranchBreakout } from './secure-branch-breakout.js';
import { sdwanOmpPrefixLab } from './sdwan-omp-prefix-lab.js';
import { sdwanTlocBfdLab } from './sdwan-tloc-bfd-lab.js';
import { sdwanServiceVpnSharingLab } from './sdwan-service-vpn-sharing-lab.js';
import { sdwanConfigGroupPilotLab } from './sdwan-config-group-pilot-lab.js';
import { vedgeTransportFiberLab } from './vedge-transport-fiber-lab.js';
import { industrialEdgeLabs } from './industrial-edge-labs.js';
import { industrialFleetLab } from './industrial-fleet-lab.js';
import { industrialRepEdgeLab } from './industrial-rep-edge-lab.js';
import { industrialPrpRedboxLab } from './industrial-prp-redbox-lab.js';
import { industrialPtpDomainLab } from './industrial-ptp-domain-lab.js';
import { industrialL2NatOverlapLab } from './industrial-l2nat-overlap-lab.js';
import { broadbandSubscriberLabs } from './broadband-subscriber-labs.js';
import { remotePhyLab } from './remote-phy-lab.js';
import { mobileCoreLabs } from './mobile-core-labs.js';
import { mobileFronthaulLab } from './mobile-fronthaul-lab.js';
import { merakiCameraLabs } from './meraki-camera-labs.js';
import { merakiSensorLab } from './meraki-sensor-lab.js';
import { advancedFabricLabs } from './advanced-fabric-labs.js';
import { aciL3OutBgpBringupLab } from './aci-l3out-bgp-bringup-lab.js';
import { aciL3OutReturnRouteLab } from './aci-l3out-return-route-lab.js';
import { aciL3OutExternalEpgLab } from './aci-l3out-external-epg-lab.js';
import { aciSharedL3OutDnsLab } from './aci-shared-l3out-dns-lab.js';
import { catalyst9800GuestAnchorLab } from './catalyst9800-guest-anchor-lab.js';
import { catalyst9800AaaVlanLab } from './catalyst9800-aaa-vlan-lab.js';
import { catalyst9800ApServicePackLab } from './catalyst9800-ap-service-pack-lab.js';
import { catalyst9800MdnsLab } from './catalyst9800-mdns-lab.js';
import { iosxeBgpLocalPrefLab } from './iosxe-bgp-local-pref-lab.js';
import { iosxeBgpMaxPrefixLab } from './iosxe-bgp-max-prefix-lab.js';
import { iosxePbrTrackingLab } from './iosxe-pbr-tracking-lab.js';
import { ie9300PtpAccessLab } from './ie9300-ptp-access-lab.js';
import { ie3500ExpansionLab } from './ie3500-expansion-lab.js';
import { ie3500hCameraPowerLab } from './ie3500h-camera-power-lab.js';
import { ie3505HsrRingLab } from './ie3505-hsr-ring-lab.js';
import { wifiPhoneQosLab } from './wifi-phone-qos-lab.js';
import { dectMulticellSyncLab } from './dect-multicell-sync-lab.js';
import { dectRepeaterPlacementLab } from './dect-repeater-placement-lab.js';
import { c9350UplinkPairingLab } from './c9350-uplink-pairing-lab.js';
import { c9550ManagementRecoveryLab } from './c9550-management-recovery-lab.js';
import { c9610LineCardAdapterLab } from './c9610-line-card-adapter-lab.js';
import { roceCongestionLab } from './roce-congestion-lab.js';
import { nexusPrechangeLab } from './nexus-prechange-lab.js';
import { secureNetworkAnalyticsLab } from './secure-network-analytics-lab.js';
import { thousandEyesIncidentLab } from './thousandeyes-incident-lab.js';
import { firewallClusterLab } from './firewall-cluster-lab.js';
import { firewallIntrusionTuning } from './firewall-intrusion-tuning.js';
import { firewallManagerRecovery } from './firewall-manager-recovery.js';
import { secureFirewallVpnAuthorizationLab } from './secure-firewall-vpn-authorization-lab.js';
import { secureFirewallVtiReturnLab } from './secure-firewall-vti-return-lab.js';
import { secureFirewallStateLinkLab } from './secure-firewall-state-link-lab.js';
import { secureFirewallAsaMigrationLab } from './secure-firewall-asa-migration-lab.js';
import { iseDeviceAdminLab } from './ise-device-admin-lab.js';
import { iseProfilingLab } from './ise-profiling-lab.js';
import { iseRadiusResilienceLab } from './ise-radius-resilience-lab.js';
import { iseTrustSecLab } from './ise-trustsec-lab.js';
import { duoTrustedEndpointLab } from './duo-trusted-endpoint-lab.js';
import { secureAccessPrivateAppLab } from './secure-access-private-app-lab.js';
import { secureWebProxyLab } from './secure-web-proxy-lab.js';
import { umbrellaDnsSecurityLab } from './umbrella-dns-security-lab.js';
import { catalystCenterPnpLab } from './catalyst-center-pnp-lab.js';
import { catalystCenterBrownfieldDiscoveryLab } from './catalyst-center-brownfield-discovery-lab.js';
import { catalystCenterComplianceDriftLab } from './catalyst-center-compliance-drift-lab.js';
import { primeInfrastructurePdmtLab } from './prime-infrastructure-pdmt-lab.js';
import { ipv6StatelessDhcpRelayLab } from './ipv6-stateless-dhcp-relay-lab.js';
import { ipv6Nat64Dns64Lab } from './ipv6-nat64-dns64-lab.js';
import { ipv6PathMtuFeedbackLab } from './ipv6-path-mtu-feedback-lab.js';
import { campusRoutedBuildingLab } from './campus-routed-building-lab.js';
import { catalystCenterSwimPilotLab } from './catalyst-center-swim-pilot-lab.js';
import { primeDhcpPoolExhaustionLab } from './prime-dhcp-pool-exhaustion-lab.js';
import { cmlReplayLab } from './cml-replay-lab.js';
import { iosxeNetconfChangeLab } from './iosxe-netconf-change-lab.js';
import { nsoServiceChangeLab } from './nso-service-change-lab.js';
import { sdaBorderHandoffLab } from './sda-border-handoff-lab.js';
import { sdaEdgeLab } from './sda-edge-lab.js';
import { ndfcVxlanAttachmentLab } from './ndfc-vxlan-attachment-lab.js';
import { ccnaRouteSelectionLab } from './ccna-route-selection-lab.js';
import { ccnaSshManagementLab } from './ccna-ssh-management-lab.js';
import { ccnaOspfv3Lab } from './ccna-ospfv3-lab.js';
import { ccnaDynamicArpInspectionLab } from './ccna-dynamic-arp-inspection-lab.js';
import { ccnaIpv4AclLab } from './ccna-ipv4-acl-lab.js';
import { ccnaRoutedEtherChannelLab } from './ccna-routed-etherchannel-lab.js';
import { ccnaIpv6StaticLab } from './ccna-ipv6-static-lab.js';
import { ccnaRaGuardLab } from './ccna-ra-guard-lab.js';
import { ccnaSecureConfigBackupLab } from './ccna-secure-config-backup-lab.js';
import { ccnaAnsibleAuditLab } from './ccna-ansible-audit-lab.js';
import { ccnaPortSecurityLab } from './ccna-port-security-lab.js';
import { ccnaDnsDualStackLab } from './ccna-dns-dual-stack-lab.js';
import { ccnaDnsMailDelegationLab } from './ccna-dns-mail-delegation-lab.js';
import { ccnaWlanPersonalLab } from './ccna-wlan-personal-lab.js';
import { ccnaStormControlLab } from './ccna-storm-control-lab.js';
import { ccnaAiAssuranceReviewLab } from './ccna-ai-assurance-review-lab.js';
import { ccnaRootGuardLab } from './ccna-root-guard-lab.js';
import { ccnaLoopGuardLab } from './ccna-loop-guard-lab.js';
import { ccnaOspfElectionLab } from './ccna-ospf-election-lab.js';
import { ccnaVrrpLab } from './ccna-vrrp-lab.js';
import { cyberVisionSensorLab } from './cyber-vision-sensor-lab.js';
import { isa3000BypassRehearsalLab } from './isa3000-bypass-rehearsal-lab.js';
import { industrialUrwbHandoffLab } from './industrial-urwb-handoff-lab.js';
import { secureEmailQuarantineLab } from './secure-email-quarantine-lab.js';
import { secureEndpointConnectorLab } from './secure-endpoint-connector-lab.js';
import { ciscoXdrIncidentLab } from './cisco-xdr-incident-lab.js';
import { webexLocalGatewayLab } from './webex-local-gateway-lab.js';
import { vg410AnalogHandsetLab } from './vg410-analog-handset-lab.js';
import { cucmSrstRehearsalLab } from './cucm-srst-rehearsal-lab.js';
import { webexContactCenterLab } from './webex-contact-center-lab.js';
import { splunkNetworkLogsLab } from './splunk-network-logs-lab.js';
import { splunkEdgeHubTelemetryLab } from './splunk-edge-hub-telemetry-lab.js';
import { appDynamicsDependencyLab } from './appdynamics-dependency-lab.js';
import { splunkItsiServiceLab } from './splunk-itsi-service-lab.js';
import { ncsOpticalReflectometryLab } from './ncs-optical-reflectometry-lab.js';
import { ncs2000RoadmDropLab } from './ncs2000-roadm-drop-lab.js';
import { ncs4000Odu0HandoffLab } from './ncs4000-odu0-handoff-lab.js';
import { ncs4000SrlgDiversityLab } from './ncs4000-srlg-diversity-lab.js';
import { ons15454OscRecoveryLab } from './ons15454-osc-recovery-lab.js';
import { coherentZrpTurnupLab } from './coherent-zrp-turnup-lab.js';
import { pluggableOlsCommissionLab } from './pluggable-ols-commission-lab.js';
import { crossworkSrPolicyLab } from './crosswork-sr-policy-lab.js';
import { crossworkServiceHealthLab } from './crosswork-service-health-lab.js';
import { crossworkDataGatewayLab } from './crosswork-data-gateway-lab.js';
import { crossworkWorkflowTimeoutLab } from './crosswork-workflow-timeout-lab.js';
import { merakiApVlanHandoffLab } from './meraki-ap-vlan-handoff-lab.js';
import { merakiMeshGatewayLab } from './meraki-mesh-gateway-lab.js';
import { merakiRfOverrideLab } from './meraki-rf-override-lab.js';
import { cbwPrimaryRehearsalLab } from './cbw-primary-rehearsal-lab.js';
import { aironetFlexRadioLab } from './aironet-flex-radio-lab.js';
import { aironetActiveSensorLab } from './aironet-active-sensor-lab.js';
import { aironetMeshBridgeLab } from './aironet-mesh-bridge-lab.js';
import { ess3300ExpansionLab } from './ess3300-expansion-lab.js';
import { ess9300CarrierManagementLab } from './ess9300-carrier-management-lab.js';
import { esr6300CarrierWanLab } from './esr6300-carrier-wan-lab.js';
import { isr4000ThroughputLab } from './isr4000-throughput-lab.js';
import { isr1100FlexLanLab } from './isr1100-flex-lan-lab.js';
import { isr1100DslPppoeLab } from './isr1100-dsl-pppoe-lab.js';
import { isrG2EhwicPoeLab } from './isrg2-ehwic-poe-lab.js';
import { isr4000SoftwareInstallLab } from './isr4000-software-install-lab.js';
import { asr1000RpSwitchoverLab } from './asr1000-rp-switchover-lab.js';
import { ethernetBidiLinkLab } from './ethernet-bidi-link-lab.js';
import { ethernetFecRecoveryLab } from './ethernet-fec-recovery-lab.js';
import { ethernetBreakoutLab } from './ethernet-breakout-lab.js';
import { ucs5108UplinkLab } from './ucs5108-uplink-lab.js';
import { ucsCimcVirtualMediaLab } from './ucs-cimc-virtual-media-lab.js';
import { ucsC240RaidDriveLab } from './ucs-c240-raid-drive-lab.js';
import { ucsVicUplinkPairLab } from './ucs-vic-uplink-pair-lab.js';
import { ucsmSanProfileMoveLab } from './ucsm-san-profile-move-lab.js';
import { ucs6454UnifiedSanLab } from './ucs6454-unified-san-lab.js';
import { ncs5500LdpRecoveryLab } from './ncs5500-ldp-recovery-lab.js';
import { ncs57d2PortGroupLab } from './ncs57d2-port-group-lab.js';
import { ncs5508LineCardLab } from './ncs5508-line-card-lab.js';
import { merakiMs150StackLab } from './meraki-ms150-stack-lab.js';
import { merakiMixedAccessStackLab } from './meraki-mixed-access-stack-lab.js';
import { merakiMs425FlexStackLab } from './meraki-ms425-flex-stack-lab.js';
import { merakiMs355MgigApLab } from './meraki-ms355-mgig-ap-lab.js';
import { merakiVlanProfileLab } from './meraki-vlan-profile-lab.js';
import { catalystCloudConfigSourceLab } from './catalyst-cloud-config-source-lab.js';
import { asr9000EvcLab } from './asr9000-evc-lab.js';
import { asr9000CfmLab } from './asr9000-cfm-lab.js';
import { asr9000CarrierQosLab } from './asr9000-carrier-qos-lab.js';
import { asr9000SatelliteIclLab } from './asr9000-satellite-icl-lab.js';
import { nexusFexRecoveryLab } from './nexus-fex-recovery-lab.js';
import { nexusFcoeTrunkLab } from './nexus-fcoe-trunk-lab.js';
import { nexusVdcPortGroupLab } from './nexus-vdc-port-group-lab.js';
import { nexus9800FabricLab } from './nexus-9800-fabric-lab.js';
import { nexus9800LineCardLab } from './nexus-9800-linecard-lab.js';
import { hyperfabricSecondaryOnboardingLab } from './hyperfabric-secondary-onboarding-lab.js';
import { hyperfabricAccessPortGroupLab } from './hyperfabric-access-port-group-lab.js';
import { nexusN9100FanRecoveryLab } from './nexus-n9100-fan-recovery-lab.js';
import { nexus3264cBreakoutLab } from './nexus-3264c-breakout-lab.js';
import { nexus3548WarpModeLab } from './nexus-3548-warp-mode-lab.js';
import { nexus3548WarpSpanLab } from './nexus-3548-warp-span-lab.js';
import { catalyst9400SupervisorUplinkLab } from './catalyst9400-supervisor-uplink-lab.js';
import { catalyst9400BtPowerLab } from './catalyst9400-bt-power-lab.js';
import { catalyst9600DadRepairLab } from './catalyst9600-dad-repair-lab.js';
import { catalyst9600400gPortGroupLab } from './catalyst9600-400g-port-group-lab.js';
import { catalyst4500PoeApLab } from './catalyst4500-poe-ap-lab.js';
import { catalyst3560CxUplinkPowerLab } from './catalyst-3560cx-uplink-power-lab.js';
import { catalystBuildingLightingLab } from './catalyst-building-lighting-lab.js';
import { catalystMicroWalljackLab } from './catalyst-micro-walljack-lab.js';
import { catalystCompactRefreshLab } from './catalyst-compact-refresh-lab.js';
import { catalyst4500xVslRepairLab } from './catalyst4500x-vsl-repair-lab.js';
import { catalyst6500RspanLab } from './catalyst6500-rspan-lab.js';
import { catalystStackPowerLab } from './catalyst-stackpower-lab.js';
import { catalyst3850StackReplacementLab } from './catalyst3850-stack-replacement-lab.js';
import { catalyst3650StackImageLab } from './catalyst3650-stack-image-lab.js';

export const scenarios = [
  ...accessLabs,
  ...routingLabs,
  ...servicesLabs,
  ...wirelessLabs,
  ...securityLabs,
  ...wanLabs,
  ...dataCenterLabs,
  ...operationsLabs,
  ...designLabs,
  ...specialtyLabs,
  multicastSnoopingQuerierLab,
  multicastSsmSubscriptionLab,
  multicastRpfRecoveryLab,
  visionDisplayOutputLab,
  ...fieldLabs,
  ...migrationLabs,
  ...resilienceLabs,
  chassisLab,
  branchEdgeRefresh,
  controllerHaLab,
  ...dailyOperationsLabs,
  ...systemsLabs,
  ...wirelessDesignLabs,
  ...fabricLabs,
  ...fieldNetworkLabs,
  ...smallSiteLabs,
  ...collaborationLabs,
  webexSharedLineLab,
  roomCameraSignalPathLab,
  ata191FaxRelayLab,
  merakiSwitchStaging,
  ...merakiLabs,
  merakiOneArmWarmSpareLab,
  merakiVmxAwsReturnLab,
  merakiZ4TeleworkerVoiceLab,
  merakiSizing,
  ...storageChangeLabs,
  ucsXFabricLab,
  intersightProfileLab,
  ucsNutanixUplinkLab,
  ucsGpuRailLab,
  ...providerTransportLabs,
  asr900SatopCircuitLab,
  asr900LinkOamLab,
  asr900PtpTodRecoveryLab,
  iosXrDrainLab,
  ...secureBranchLabs,
  secureBranchBreakout,
  sdwanOmpPrefixLab,
  sdwanTlocBfdLab,
  sdwanServiceVpnSharingLab,
  sdwanConfigGroupPilotLab,
  vedgeTransportFiberLab,
  ...industrialEdgeLabs,
  industrialFleetLab,
  industrialRepEdgeLab,
  industrialPrpRedboxLab,
  industrialPtpDomainLab,
  industrialL2NatOverlapLab,
  remotePhyLab,
  ...broadbandSubscriberLabs,
  mobileFronthaulLab,
  ...mobileCoreLabs,
  merakiSensorLab,
  ...merakiCameraLabs,
  ...advancedFabricLabs,
  aciL3OutBgpBringupLab,
  aciL3OutReturnRouteLab,
  aciL3OutExternalEpgLab,
  aciSharedL3OutDnsLab,
  catalyst9800GuestAnchorLab,
  catalyst9800AaaVlanLab,
  catalyst9800ApServicePackLab,
  catalyst9800MdnsLab,
  iosxeBgpLocalPrefLab,
  iosxeBgpMaxPrefixLab,
  iosxePbrTrackingLab,
  ie9300PtpAccessLab,
  ie3500ExpansionLab,
  ie3500hCameraPowerLab,
  ie3505HsrRingLab,
  wifiPhoneQosLab,
  dectMulticellSyncLab,
  dectRepeaterPlacementLab,
  c9350UplinkPairingLab,
  c9550ManagementRecoveryLab,
  c9610LineCardAdapterLab,
  roceCongestionLab,
  thousandEyesIncidentLab,
  secureNetworkAnalyticsLab,
  nexusPrechangeLab,
  firewallManagerRecovery,
  firewallIntrusionTuning,
  firewallClusterLab,
  secureFirewallVpnAuthorizationLab,
  secureFirewallVtiReturnLab,
  secureFirewallStateLinkLab,
  secureFirewallAsaMigrationLab,
  iseProfilingLab,
  iseRadiusResilienceLab,
  iseTrustSecLab,
  iseDeviceAdminLab,
  umbrellaDnsSecurityLab,
  duoTrustedEndpointLab,
  secureAccessPrivateAppLab,
  secureWebProxyLab,
  cmlReplayLab,
  catalystCenterPnpLab,
  catalystCenterBrownfieldDiscoveryLab,
  primeInfrastructurePdmtLab,
  catalystCenterComplianceDriftLab,
  ipv6StatelessDhcpRelayLab,
  ipv6PathMtuFeedbackLab,
  ipv6Nat64Dns64Lab,
  campusRoutedBuildingLab,
  catalystCenterSwimPilotLab,
  primeDhcpPoolExhaustionLab,
  iosxeNetconfChangeLab,
  nsoServiceChangeLab,
  sdaEdgeLab,
  sdaBorderHandoffLab,
  ndfcVxlanAttachmentLab,
  ccnaRouteSelectionLab,
  ccnaSshManagementLab,
  ccnaOspfv3Lab,
  ccnaIpv4AclLab,
  ccnaDynamicArpInspectionLab,
  ccnaRoutedEtherChannelLab,
  ccnaIpv6StaticLab,
  ccnaRaGuardLab,
  ccnaSecureConfigBackupLab,
  ccnaAnsibleAuditLab,
  ccnaPortSecurityLab,
  ccnaDnsDualStackLab,
  ccnaDnsMailDelegationLab,
  ccnaWlanPersonalLab,
  ccnaStormControlLab,
  ccnaAiAssuranceReviewLab,
  ccnaRootGuardLab,
  ccnaLoopGuardLab,
  ccnaOspfElectionLab,
  ccnaVrrpLab,
  cyberVisionSensorLab,
  isa3000BypassRehearsalLab,
  industrialUrwbHandoffLab,
  secureEmailQuarantineLab,
  secureEndpointConnectorLab,
  ciscoXdrIncidentLab,
  webexLocalGatewayLab,
  vg410AnalogHandsetLab,
  cucmSrstRehearsalLab,
  webexContactCenterLab,
  splunkNetworkLogsLab,
  splunkEdgeHubTelemetryLab,
  appDynamicsDependencyLab,
  splunkItsiServiceLab,
  ncsOpticalReflectometryLab,
  ncs2000RoadmDropLab,
  ncs4000Odu0HandoffLab,
  ncs4000SrlgDiversityLab,
  ons15454OscRecoveryLab,
  coherentZrpTurnupLab,
  pluggableOlsCommissionLab,
  crossworkSrPolicyLab,
  crossworkServiceHealthLab,
  crossworkDataGatewayLab,
  crossworkWorkflowTimeoutLab,
  merakiApVlanHandoffLab,
  merakiMeshGatewayLab,
  merakiRfOverrideLab,
  cbwPrimaryRehearsalLab,
  aironetFlexRadioLab,
  aironetActiveSensorLab,
  aironetMeshBridgeLab,
  ess3300ExpansionLab,
  esr6300CarrierWanLab,
  ess9300CarrierManagementLab,
  isr1100FlexLanLab,
  isr1100DslPppoeLab,
  isrG2EhwicPoeLab,
  isr4000ThroughputLab,
  isr4000SoftwareInstallLab,
  asr1000RpSwitchoverLab,
  ethernetBidiLinkLab,
  ethernetFecRecoveryLab,
  ethernetBreakoutLab,
  ucs5108UplinkLab,
  ucsCimcVirtualMediaLab,
  ucsC240RaidDriveLab,
  ucsVicUplinkPairLab,
  ucsmSanProfileMoveLab,
  ucs6454UnifiedSanLab,
  ncs5500LdpRecoveryLab,
  ncs57d2PortGroupLab,
  ncs5508LineCardLab,
  merakiMs150StackLab,
  merakiMixedAccessStackLab,
  merakiMs425FlexStackLab,
  merakiMs355MgigApLab,
  merakiVlanProfileLab,
  catalystCloudConfigSourceLab,
  asr9000EvcLab,
  asr9000CfmLab,
  asr9000CarrierQosLab,
  asr9000SatelliteIclLab,
  nexusFexRecoveryLab,
  nexusFcoeTrunkLab,
  nexusVdcPortGroupLab,
  nexus9800FabricLab,
  nexus9800LineCardLab,
  hyperfabricSecondaryOnboardingLab,
  hyperfabricAccessPortGroupLab,
  nexusN9100FanRecoveryLab,
  nexus3264cBreakoutLab,
  nexus3548WarpModeLab,
  nexus3548WarpSpanLab,
  catalyst9400SupervisorUplinkLab,
  catalyst9400BtPowerLab,
  catalyst9600DadRepairLab,
  catalyst9600400gPortGroupLab,
  catalyst4500PoeApLab,
  catalyst3560CxUplinkPowerLab,
  catalystBuildingLightingLab,
  catalystMicroWalljackLab,
  catalystCompactRefreshLab,
  catalyst4500xVslRepairLab,
  catalyst6500RspanLab,
  catalystStackPowerLab,
  catalyst3850StackReplacementLab,
  catalyst3650StackImageLab,
];

function diagnosticResult(definition, state, history) {
  return {
    id: definition.id,
    label: definition.label,
    text: definition.observe(state, history),
  };
}

function verificationResult(definition, state, history) {
  const pass = definition.passes(state, history);
  const message = pass ? definition.passed : definition.failed;
  return {
    id: definition.id,
    label: definition.label,
    text: typeof message === 'function' ? message(state, history) : message,
    pass,
  };
}

export function createRun(scenarioId) {
  const scenario = scenarios.find(({ id }) => id === scenarioId);
  if (!scenario) throw new RangeError('Unknown lab: ' + scenarioId);

  let state;
  let results;
  let history;

  function reset() {
    state = Object.fromEntries(scenario.controls.map(({ id, initial }) => [id, initial]));
    results = {};
    history = [];
  }

  function apply(controlId, value) {
    const setting = scenario.controls.find(({ id }) => id === controlId);
    const option = setting?.options.find(candidate => candidate.value === value);
    if (!option) throw new RangeError('Unknown setting or value.');
    const before = state[controlId];
    if (before === option.value) return { changed: false, text: setting.label + ' is already ' + option.label + '.' };
    if (setting.patch && before !== null && option.value !== null) {
      return { changed: false, text: setting.medium==='drive'
        ? 'Remove the drive from its current position before inserting it.'
        : 'Unplug the lead from its current port before reconnecting it.' };
    }
    const restriction = setting.blockReason?.(state, value);
    if (restriction) return { changed: false, text: restriction };
    state[controlId] = option.value;
    history.push({ controlId, before, value: option.value });
    results = {};
    return { changed: true, text: setting.label + ' set to ' + option.label + '.' };
  }

  function inspect(diagnosticId) {
    const definition = scenario.diagnostics.find(({ id }) => id === diagnosticId);
    if (!definition) throw new RangeError('Unknown diagnostic.');
    const result = diagnosticResult(definition, state, history);
    history.push({ diagnosticId, state: { ...state } });
    results[diagnosticId] = result;
    return result;
  }

  function verify(checkId) {
    const definition = scenario.checks.find(({ id }) => id === checkId);
    if (!definition) throw new RangeError('Unknown acceptance check.');
    const result = verificationResult(definition, state, history);
    results[checkId] = result;
    return result;
  }

  function progress() {
    return scenario.checks.map(({ id, label }) => ({ id, label, pass: results[id]?.pass === true }));
  }

  reset();
  return {
    get state() { return { ...state }; },
    get results() { return { ...results }; },
    get progress() { return progress(); },
    get complete() { return progress().every(criterion => criterion.pass); },
    apply,
    inspect,
    verify,
    reset,
    linkState(connection) { return connection.status(state, history); },
    linkPresent(connection) { return connection.connected?.(state) ?? true; },
  };
}
