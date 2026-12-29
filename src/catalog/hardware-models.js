import { analogVoiceGatewayModels } from './hardware-vg400.js';
import { installedApicModels } from './hardware-apic-installed.js';
import { asr1000HardwareModels } from './hardware-asr1000.js';
import { asr900ChassisModels } from './hardware-asr900-chassis.js';
import { asr900InterfaceModuleModels } from './hardware-asr900-interface-modules.js';
import { asr900RouteProcessorModels } from './hardware-asr900-route-processors.js';
import { asr920HardwareModels } from './hardware-asr920.js';
import { asr9000CompactModels } from './hardware-asr9000-compact.js';
import { asr9000ModularModels } from './hardware-asr9000-modular.js';
import { asr9000SatelliteModels } from './hardware-asr9000-satellites.js';
import { ata190HardwareModels } from './hardware-ata190.js';
import { installedAsaModels } from './hardware-asa-installed.js';
import { c1000Models } from './hardware-c1000.js';
import { ciscoMediaPlayerModels } from './hardware-cisco-media-players.js';
import { installedCompactCatalystModels } from './hardware-catalyst-compact-installed.js';
import { catalystBuildingEdgeModels } from './hardware-catalyst-building-edge.js';
import { catalystCellularModels } from './hardware-catalyst-cellular.js';
import { catalystCenterHardwareModels } from './hardware-catalyst-center.js';
import { primeInfrastructureHardwareModels } from './hardware-prime-infrastructure.js';
import { catalystEdgeModels } from './hardware-catalyst-edge.js';
import { catalyst9400ExpansionModels } from './hardware-catalyst9400.js';
import { catalyst9600ExpansionModels } from './hardware-catalyst9600.js';
import { installedCatalyst4500Models } from './hardware-catalyst-4500.js';
import { installedCatalystCoreModels } from './hardware-catalyst-6500-6800.js';
import { installedCatalystClassicStackModels } from './hardware-catalyst-3750.js';
import { installedCatalystIosXeStackModels } from './hardware-catalyst-3650-3850.js';
import { cbrHardwareModels } from './hardware-cbr.js';
import { cbrCardModels } from './hardware-cbr-cards.js';
import { cisco8000FixedHardwareModels } from './hardware-cisco8000-fixed.js';
import { cisco8800ChassisHardwareModels } from './hardware-cisco8800.js';
import { ciscoBusinessWirelessModels } from './hardware-cisco-business-wireless.js';
import { coherentOpticalModels } from './hardware-coherent-optics.js';
import { crossworkAssuranceHardwareModels } from './hardware-crosswork-assurance.js';
import { deskPhoneHardwareModels } from './hardware-desk-phones.js';
import { wifiHandsetHardwareModels } from './hardware-wifi-handsets.js';
import { ipDectModels } from './hardware-ip-dect.js';
import { installedPhoneModels } from './hardware-installed-phones.js';
import { embeddedRoutingModels } from './hardware-embedded-routing.js';
import { embeddedSwitchingModels } from './hardware-embedded-switching.js';
import { enterpriseSecureEdgeModels } from './hardware-enterprise-secure-edge.js';
import { enterpriseSecureHighModels } from './hardware-enterprise-secure-high.js';
import { ethernetQsfpModels } from './hardware-ethernet-qsfp.js';
import { ethernetSfpModels } from './hardware-ethernet-sfp.js';
import { firepower9300HardwareModels } from './hardware-firepower9300.js';
import { firewallManagerHardwareModels } from './hardware-firewall-manager.js';
import { industrialAggregationModels } from './hardware-industrial-aggregation.js';
import { industrialEdgeModels } from './hardware-industrial-edge.js';
import { industrialSecurityHardwareModels } from './hardware-industrial-security.js';
import { industrialUrwbHardwareModels } from './hardware-industrial-wireless-urwb.js';
import { industrialHardwareModels } from './hardware-industrial.js';
import { ie3500HardwareModels } from './hardware-ie3500.js';
import { ie3500HeavyDutyModels } from './hardware-ie3500-heavy-duty.js';
import { ie9300HardwareModels } from './hardware-ie9300.js';
import { installedIndustrialClassicModels } from './hardware-industrial-classic.js';
import { installedIndustrialRackModels } from './hardware-industrial-installed.js';
import { vedgeCompactModels } from './hardware-vedge-compact.js';
import { vedgeRackModels } from './hardware-vedge-rack.js';
import { ir1000Models } from './hardware-ir1000.js';
import { isr1100HardwareModels } from './hardware-isr1100.js';
import { isr4000HardwareModels } from './hardware-isr4000.js';
import { isrG2HardwareModels } from './hardware-isrg2.js';
import { iseHardwareModels } from './hardware-ise.js';
import { mdsHardwareModels } from './hardware-mds.js';
import { mdsDirectorHardwareModels } from './hardware-mds-directors.js';
import { merakiEdgeHardwareModels } from './hardware-meraki-edge.js';
import { merakiInstalledMxModels } from './hardware-meraki-mx-installed.js';
import { merakiTeleworkerHardwareModels } from './hardware-meraki-teleworker.js';
import { merakiCellularHardwareModels } from './hardware-meraki-mg.js';
import { merakiMrHardwareModels } from './hardware-meraki-mr.js';
import { aironetIndoorModels } from './hardware-aironet-indoor.js';
import { aironetOutdoorModels } from './hardware-aironet-outdoor.js';
import { merakiSwitchHardwareModels } from './hardware-meraki-ms.js';
import { merakiCampusSwitchModels } from './hardware-meraki-campus-switches.js';
import { merakiInstalledAccessModels } from './hardware-meraki-installed-access.js';
import { merakiInstalledAggregationModels } from './hardware-meraki-installed-aggregation.js';
import { merakiMs355Models } from './hardware-meraki-ms355.js';
import { merakiCatalystHardwareModels } from './hardware-meraki-catalyst.js';
import { merakiMtModels } from './hardware-meraki-mt.js';
import { merakiMvModels } from './hardware-meraki-mv.js';
import { mobilePacketCoreModels } from './hardware-mobile-packet-core.js';
import { mobileTransportModels } from './hardware-mobile-transport.js';
import { modularHardwareModels } from './hardware-modular.js';
import { networkAnalyticsHardwareModels } from './hardware-network-analytics.js';
import { ncs2000HardwareModels } from './hardware-ncs2000.js';
import { ncs4000HardwareModels } from './hardware-ncs4000.js';
import { ons15454HardwareModels } from './hardware-ons15454.js';
import { ons15454AmplifierModels } from './hardware-ons15454-amplifiers.js';
import { ncs560HardwareModels } from './hardware-ncs560.js';
import { ncsFixedHardwareModels } from './hardware-ncs-fixed.js';
import { ncsModularHardwareModels } from './hardware-ncs-modular.js';
import { nexusChassisHardwareModels } from './hardware-nexus-chassis.js';
import { nexus9100HardwareModels } from './hardware-nexus-9100.js';
import { nexus9336Se1HardwareModels } from './hardware-nexus-9336-se1.js';
import { nexusHyperfabricHardwareModels } from './hardware-nexus-hyperfabric.js';
import { nexus3000Models, nexus3100Models } from './hardware-nexus-3000-3100.js';
import { nexus3100vModels, nexus3200Models } from './hardware-nexus-3100v-3200.js';
import { nexus9800InternalHardwareModels } from './hardware-nexus-9800-internal.js';
import { nexus9800LineCardHardwareModels } from './hardware-nexus-9800-linecards.js';
import { installedNexusChassisModels } from './hardware-nexus-7000.js';
import { installedNexusAccessModels } from './hardware-nexus-access-legacy.js';
import { nexusDashboardHardwareModels } from './hardware-nexus-dashboard.js';
import { nexusLowLatencyModels } from './hardware-nexus-low-latency.js';
import { nexusSmartModels } from './hardware-nexus-smart.js';
import { nexusHardwareModels } from './hardware-nexus.js';
import { opticalHardwareModels } from './hardware-optical.js';
import { providerHardwareModels } from './hardware-provider.js';
import { remotePhyHardwareModels } from './hardware-remote-phy.js';
import { roomVideoHardwareModels } from './hardware-room-video.js';
import { roomExpansionModels } from './hardware-room-expansion.js';
import { secureEmailHardwareModels } from './hardware-secure-email.js';
import { secureFirewallModels } from './hardware-secure-firewall.js';
import { secureFirewallNewModels } from './hardware-secure-firewall-new.js';
import { secureWebHardwareModels } from './hardware-secure-web.js';
import { smbHardwareModels } from './hardware-smb.js';
import { smartCampusHardwareModels } from './hardware-smart-campus.js';
import { c9350UplinkModels } from './hardware-c9350-uplink-modules.js';
import { c9610ModuleModels } from './hardware-c9610-modules.js';
import { splunkEdgeHubModels } from './hardware-splunk-edge-hub.js';
import { c9300UplinkHardwareModels } from './hardware-c9300-uplinks.js';
import { c9500UplinkHardwareModels } from './hardware-c9500-uplinks.js';
import { legacyCatalystAccessModels } from './hardware-catalyst-legacy-access.js';
import { ucsHardwareModels } from './hardware-ucs.js';
import { installedUcsRackModels } from './hardware-ucs-installed-rack.js';
import { ucsVicHardwareModels } from './hardware-ucs-vic.js';
import { ucsFabricHardwareModels } from './hardware-ucs-fabric.js';
import { ucsBSeriesHardwareModels } from './hardware-ucs-b-series.js';
import { ucsInstalledFabricModels } from './hardware-ucs-fabric-interconnects.js';
import { ucsXComputeHardwareModels } from './hardware-ucs-x-compute.js';
import { ucsAcceleratedHardwareModels } from './hardware-ucs-accelerated.js';
import { wirelessControllerHardwareModels } from './hardware-wireless-controllers.js';
import { aireosWlcHardwareModels } from './hardware-aireos-wlc.js';
import { wifi6HardwareModels } from './hardware-wifi6.js';
import { wifi7Models } from './hardware-wifi7.js';

const installation9200 = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9200/hardware/install/b-c9200-hig/product_overview.html';
const installation9200cx = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9200/hardware/install/b-c9200cx-hig/b-c9200cx-product-overview.html';
const dataSheet9200 = 'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-9200-series-switches/nb-06-cat9200-ser-data-sheet-cte-en.html';
const installation9300 = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/hardware/install/b_c9300_hig/Product-overview.html';
const dataSheet9300 = 'https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-9300-series-switches/nb-06-cat9300-ser-data-sheet-cte-en.html';
const installation9500 = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9500/hardware/install/b_catalyst_9500_hig/9500_product-overview.html';
const installation9500X = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9500/hardware/install/b-c9500x-hig/9500x_product-overview.html';

function bank(count, connector, speed) {
  return {count,connector,speed};
}

const fixedUplinks = {
  '4G': bank(4,'SFP','fixed 1 Gigabit Ethernet'),
  '4X': bank(4,'SFP+','fixed 10 Gigabit Ethernet'),
  '2Q': bank(2,'QSFP+','fixed 40 Gigabit Ethernet'),
  '2Y': bank(2,'SFP28','fixed 25 Gigabit Ethernet'),
  '4Y': bank(4,'SFP28','fixed 25 Gigabit Ethernet'),
};

function fixedModel(name,count,poe = '',multigigabit = 0) {
  const uplink = fixedUplinks[name.split('-').at(-1)];
  const power = poe ? ' with ' + poe : '';
  const banks = [bank(count-multigigabit,'RJ-45','1 Gigabit Ethernet'+power)];
  if (multigigabit) banks.push(bank(multigigabit,'RJ-45','multigigabit Ethernet'+power));
  banks.push(uplink);
  const purpose = 'Connect ' + count + ' copper endpoints to the access layer with ' + uplink.count + ' ' + uplink.speed + ' uplinks.'
    + (multigigabit ? ' Use the ' + multigigabit + ' multigigabit ports for compatible higher-speed devices.' : '')
    + (poe ? ' Check the installed power supply and aggregate endpoint power.' : ' Plan separate power for devices that need it.');
  return [name,{banks,purpose,separateUplink:true}];
}

function modular9200(name,count,poe='',multigigabit=0,description='') {
  const power = poe ? ' with ' + poe : '';
  const banks = [bank(count-multigigabit,'RJ-45','1 Gigabit Ethernet'+power)];
  if (multigigabit) banks.push(bank(multigigabit,'RJ-45','multigigabit Ethernet with PoE+'));
  const purpose = 'Connect ' + count + ' copper endpoints through a modular-uplink Catalyst 9200.'
    + (multigigabit ? ' The eight multigigabit ports support up to 10 Gigabit Ethernet.' : '')
    + (description ? ' '+description : ' Select the uplink module for the upstream media and speed.');
  return [name,{banks,purpose,module:multigigabit?'C9200-NM-4X, C9200-NM-2Y or C9200-NM-2Q':'C9200-NM-4G or C9200-NM-4X'}];
}

const catalog9200 = Object.fromEntries([
  ...[
    ['C9200-24T',24],['C9200-24P',24,'PoE+'],
    ['C9200-24PB',24,'PoE+',0,'The enhanced VRF hardware has different stacking compatibility from the standard 9200 models.'],
    ['C9200-24PXG',24,'PoE+',8],['C9200-48T',48],['C9200-48P',48,'PoE+'],
    ['C9200-48PL',48,'partial PoE+'],
    ['C9200-48PB',48,'PoE+',0,'Check the enhanced virtual network scale and supported stack members for this hardware.'],
    ['C9200-48PXG',48,'PoE+',8],
  ].map(args=>modular9200(...args)),
  ...[
    ['C9200L-24T-4G',24],['C9200L-24P-4G',24,'PoE+'],
    ['C9200L-24T-4X',24],['C9200L-24P-4X',24,'PoE+'],
    ['C9200L-48T-4G',48],['C9200L-48P-4G',48,'PoE+'],
    ['C9200L-48PL-4G',48,'partial PoE+'],['C9200L-48T-4X',48],
    ['C9200L-48P-4X',48,'PoE+'],['C9200L-48PL-4X',48,'partial PoE+'],
    ['C9200L-24PXG-4X',24,'PoE+',8],['C9200L-24PXG-2Y',24,'PoE+',8],
    ['C9200L-48PXG-4X',48,'PoE+',12],['C9200L-48PXG-2Y',48,'PoE+',12],
  ].map(args=>fixedModel(...args)),
]);

const copperUplink = bank(2,'RJ-45','fixed 1 Gigabit Ethernet copper uplink');
const opticalUplink = bank(2,'SFP+','fixed 10 Gigabit Ethernet optical uplink');

function compactModel(banks,purpose) {
  return {banks,purpose,compact:true};
}

const catalog9200cx = {
  'C9200CX-12T-2X2G':compactModel([bank(12,'RJ-45','1 Gigabit Ethernet data'),copperUplink,opticalUplink],
    'A compact fanless data switch with copper and optical uplinks. Supply power through a supported adapter or its designated powered-device uplink.'),
  'C9200CX-12P-2X2G':compactModel([bank(12,'RJ-45','1 Gigabit Ethernet with PoE+'),copperUplink,opticalUplink],
    'A compact fanless switch for 12 PoE+ endpoints. Choose from two copper and two optical uplink interfaces.'),
  'C9200CX-8P-2X2G':compactModel([bank(8,'RJ-45','1 Gigabit Ethernet with PoE+'),copperUplink,opticalUplink],
    'An eight-port PoE+ access switch for confined or quiet installations. Copper and optical uplinks offer different reach and media options.'),
  'C9200CX-8UXG-2X':compactModel([bank(4,'RJ-45','1 Gigabit Ethernet with UPOE'),bank(4,'RJ-45','multigigabit Ethernet with UPOE'),opticalUplink],
    'An AC-powered compact switch with four multigigabit and four gigabit copper endpoints. Both groups support UPOE.'),
  'C9200CX-12P-2XGH':compactModel([bank(12,'RJ-45','1 Gigabit Ethernet with PoE+'),copperUplink,opticalUplink],
    'A 12-port compact model for installations using the documented AC or high-voltage DC input. The downlinks provide PoE+ to compatible endpoints.'),
  'C9200CX-8P-2XGH':compactModel([bank(8,'RJ-45','1 Gigabit Ethernet with PoE+'),copperUplink,opticalUplink],
    'An eight-port PoE+ switch with documented AC or high-voltage DC input options. Check the approved feed and connector before comparing it with the AC model.'),
  'C9200CX-8UXG-2XH':compactModel([bank(4,'RJ-45','1 Gigabit Ethernet with UPOE'),bank(4,'RJ-45','multigigabit Ethernet with UPOE'),opticalUplink],
    'The compact high-voltage DC multigigabit option. Reserve the faster RJ-45 interfaces for compatible powered endpoints and use the SFP+ ports upstream.'),
  'C9200CX-8PT-2G':compactModel([bank(8,'RJ-45','1 Gigabit Ethernet with PoE+'),bank(2,'RJ-45','1 Gigabit Ethernet uplink with Class 8 power input')],
    'Pass power from supported upstream powered-device uplinks or an optional adapter to eight downstream PoE+ ports. Available downstream power depends on the input configuration.'),
};

const catalog9300 = {
  'C9300-24H': {
    banks:[bank(24,'RJ-45','1 Gigabit Ethernet with UPOE+')],
    purpose:'Use 24 gigabit copper ports for higher-power endpoints. Size the power supply and wiring for the endpoint requirements and the switch’s total PoE budget.',
  },
  'C9300-24P': {
    banks:[bank(24,'RJ-45','1 Gigabit Ethernet with PoE+')],
    purpose:'Connect and power gigabit office devices on 24 access ports. Leave enough aggregate PoE budget for phones and access points to start together.',
  },
  'C9300-24S': {
    banks:[bank(24,'SFP','1 Gigabit Ethernet')],
    purpose:'Build an access layer around 24 gigabit SFP ports. Select the installed transceivers based on the required media, reach, and compatibility.',
  },
  'C9300-24T': {
    banks:[bank(24,'RJ-45','1 Gigabit Ethernet')],
    purpose:'Use 24 copper ports for workstations and other individually powered endpoints. Use a separate PoE source for a phone or access point that needs one.',
  },
  'C9300-24U': {
    banks:[bank(24,'RJ-45','1 Gigabit Ethernet with UPOE')],
    purpose:'Connect powered endpoints that need a gigabit link and an appropriate UPOE power class. Verify the power source before connecting the full endpoint load.',
  },
  'C9300-24UB': {
    banks:[bank(24,'RJ-45','1 Gigabit Ethernet with UPOE')],
    purpose:'Use the 24-port UPOE model with deeper buffers where the design needs more tolerance for traffic bursts. Size the uplink for sustained traffic independently.',
  },
  'C9300-24UX': {
    banks:[bank(24,'RJ-45','multigigabit Ethernet with UPOE')],
    purpose:'Connect 24 multigigabit copper endpoints such as compatible access points. Check the maximum negotiated speed for each cable and endpoint.',
  },
  'C9300-24UXB': {
    banks:[bank(24,'RJ-45','multigigabit Ethernet with UPOE')],
    purpose:'Use multigigabit access with the deeper-buffer variant. Consider burst absorption, uplink utilization, and the chassis power budget as separate design inputs.',
  },
  'C9300-48H': {
    banks:[bank(48,'RJ-45','1 Gigabit Ethernet with UPOE+')],
    purpose:'Serve a dense set of powered gigabit devices with UPOE+. Count the endpoints that need high power and compare their total demand with the installed supply.',
  },
  'C9300-48P': {
    banks:[bank(48,'RJ-45','1 Gigabit Ethernet with PoE+')],
    purpose:'Connect up to 48 copper endpoints at the access layer. Plan the chassis PoE budget before filling the switch with powered endpoints such as phones and cameras.',
  },
  'C9300-48S': {
    banks:[bank(48,'SFP','1 Gigabit Ethernet')],
    purpose:'Use 48 native SFP ports for deployments that need extended reach or optical isolation. The small form factor does not imply 10 Gigabit Ethernet on these access ports.',
  },
  'C9300-48T': {
    banks:[bank(48,'RJ-45','1 Gigabit Ethernet')],
    purpose:'Connect 48 independently powered endpoints on copper gigabit ports. Choose the optional uplink module separately to suit the distribution layer.',
  },
  'C9300-48U': {
    banks:[bank(48,'RJ-45','1 Gigabit Ethernet with UPOE')],
    purpose:'Use 48 copper access ports for gigabit powered devices. Total chassis PoE depends on the supplies, so check power before filling the switch.',
  },
  'C9300-48UB': {
    banks:[bank(48,'RJ-45','1 Gigabit Ethernet with UPOE')],
    purpose:'Use the deeper-buffer 48-port UPOE model in bursty gigabit access deployments. Check both the supported scale and the uplink path when planning for congestion.',
  },
  'C9300-48UN': {
    banks:[bank(48,'RJ-45','multigigabit Ethernet up to 5 Gbps with UPOE')],
    reference:dataSheet9300,
    purpose:'Connect powered endpoints on the 48-port model documented for 5 Gigabit Ethernet access. Check rate negotiation and installed power against the target client mix.',
  },
  'C9300-48UXM': {
    banks:[bank(36,'RJ-45','multigigabit Ethernet up to 2.5 Gbps with UPOE'),bank(12,'RJ-45','multigigabit Ethernet up to 10 Gbps with UPOE')],
    reference:dataSheet9300,
    purpose:'Use ports 1–36 for up to 2.5 Gigabit Ethernet and reserve 37–48 for compatible endpoints requiring up to 10 Gigabit Ethernet.',
  },
  'C9300X-12Y': {
    banks:[bank(12,'SFP28','1/10/25 Gigabit Ethernet')],
    purpose:'Provide a smaller set of fiber-capable 25 Gigabit Ethernet downlinks. Select a compatible optic and a C9300X uplink module for the upstream connection.',
  },
  'C9300X-24Y': {
    banks:[bank(24,'SFP28','1/10/25 Gigabit Ethernet')],
    purpose:'Provide 24 optical or direct-attach access links up to 25 Gigabit Ethernet. Verify stacking and uplink compatibility for the 9300X platform.',
  },
  'C9300X-24HX': {
    banks:[bank(24,'RJ-45','multigigabit Ethernet with UPOE+')],
    purpose:'Use up to 10 Gigabit Ethernet on 24 multigigabit ports with UPOE+. Review high-power endpoint demand before selecting the power configuration.',
  },
  'C9300X-48HX': {
    banks:[bank(48,'RJ-45','multigigabit Ethernet with UPOE+')],
    purpose:'Deploy multigigabit copper throughout a high-density access switch. Check the endpoint, cable, installed power supplies, and compatible C9300X uplink module for the intended deployment.',
  },
  'C9300X-48HXN': {
    banks:[bank(40,'RJ-45','multigigabit Ethernet up to 5 Gbps with UPOE+'),bank(8,'RJ-45','multigigabit Ethernet up to 10 Gbps with UPOE+')],
    purpose:'Allocate the eight higher-speed ports to endpoints requiring 10 Gigabit Ethernet. The other 40 copper ports support multigigabit rates up to 5 Gbps.',
  },
  'C9300X-48TX': {
    banks:[bank(48,'RJ-45','multigigabit Ethernet up to 10 Gbps')],
    purpose:'Use dense multigigabit data access for independently powered endpoints. Plan upstream capacity with the installed C9300X network module.',
  },
  ...Object.fromEntries([
    ['C9300L-24T-4G',24],['C9300L-24P-4G',24,'PoE+'],
    ['C9300L-24T-4X',24],['C9300L-24P-4X',24,'PoE+'],
    ['C9300L-48T-4G',48],['C9300L-48P-4G',48,'PoE+'],
    ['C9300L-48T-4X',48],['C9300L-48P-4X',48,'PoE+'],
    ['C9300L-48PF-4G',48,'PoE+'],['C9300L-48PF-4X',48,'PoE+'],
    ['C9300L-24UXG-4X',24,'UPOE',8],['C9300L-24UXG-2Q',24,'UPOE',8],
    ['C9300L-48UXG-4X',48,'UPOE',12],['C9300L-48UXG-2Q',48,'UPOE',12],
    ['C9300LM-48T-4Y',48],['C9300LM-24U-4Y',24,'UPOE'],
    ['C9300LM-48U-4Y',48,'UPOE'],['C9300LM-48UX-4Y',48,'UPOE',8],
  ].map(args => fixedModel(...args))),
};

const catalog9500 = {
  'C9500-12Q': {
    banks:[bank(12,'QSFP+','40 Gigabit Ethernet')],
    purpose:'Aggregate a smaller set of 40 Gigabit Ethernet connections. Use Cisco’s port map when selecting native or supported breakout connectivity.',
  },
  'C9500-24Q': {
    banks:[bank(24,'QSFP+','40 Gigabit Ethernet')],
    purpose:'Bring 24 native 40 Gigabit Ethernet links together at distribution or core. Check breakout mapping before treating a native port as multiple lower-speed links.',
  },
  'C9500-16X': {
    banks:[bank(16,'SFP+','10 Gigabit Ethernet')],
    module:'C9500-NM-8X or C9500-NM-2Q',
    purpose:'Aggregate 10 Gigabit Ethernet links with an optional module for extra 10 Gigabit Ethernet or 40 Gigabit Ethernet connections.',
  },
  'C9500-40X': {
    banks:[bank(40,'SFP+','10 Gigabit Ethernet')],
    module:'C9500-NM-8X or C9500-NM-2Q',
    purpose:'Combine 40 native 10 Gigabit Ethernet links. Account for the installed module when calculating available upstream capacity.',
  },
  'C9500-24Y4C': {
    banks:[bank(24,'SFP28','1/10/25 Gigabit Ethernet'),bank(4,'QSFP28','40/100 Gigabit Ethernet')],
    separateUplink:true,
    purpose:'Aggregate uplinks in a design that needs 24 SFP28 ports and four separate high-speed uplinks. Verify module compatibility at both ends when selecting optics.',
  },
  'C9500-48Y4C': {
    banks:[bank(48,'SFP28','1/10/25 Gigabit Ethernet'),bank(4,'QSFP28','40/100 Gigabit Ethernet')],
    separateUplink:true,
    purpose:'Connect more building or access-switch uplinks with 48 SFP28 ports. Compare total ingress bandwidth and the available uplinks when sizing the switch for a failure.',
  },
  'C9500-32C': {
    banks:[bank(32,'QSFP28','40/100 Gigabit Ethernet')],
    purpose:'Use 32 native high-speed ports in the distribution or core layer. Breakout availability varies by port on this SKU, so check Cisco’s port mapping before planning breakout links.',
  },
  'C9500-32QC': {
    banks:[bank(32,'QSFP28','32 × 40G mode or 16 × 100G mode')],
    purpose:'Choose the native 40G or 100G operating mode to fit the design. Only ports on the upper row operate at 100G in the 16-port mode.',
  },
  'C9500-16X-2Q': {
    banks:[bank(16,'SFP+','10 Gigabit Ethernet'),bank(2,'QSFP+','40 Gigabit Ethernet')],
    separateUplink:true,
    purpose:'The 16X bundle includes the two-port 40 Gigabit Ethernet module. Use its ports as installed uplinks, separate from the 16 native ports.',
  },
  'C9500-40X-2Q': {
    banks:[bank(40,'SFP+','10 Gigabit Ethernet'),bank(2,'QSFP+','40 Gigabit Ethernet')],
    separateUplink:true,
    purpose:'The 40X bundle includes a pair of 40 Gigabit Ethernet module ports. Calculate oversubscription for the intended mix of access and upstream traffic.',
  },
  'C9500-24X': {
    banks:[bank(16,'SFP+','native 10 Gigabit Ethernet'),bank(8,'SFP+','10 Gigabit Ethernet uplink module')],
    separateUplink:true,
    purpose:'This bundle combines 16 native ports and an eight-port network module. Inspect the module separately when a remote link does not come up.',
  },
  'C9500-48X': {
    banks:[bank(40,'SFP+','native 10 Gigabit Ethernet'),bank(8,'SFP+','10 Gigabit Ethernet uplink module')],
    separateUplink:true,
    purpose:'This bundle combines 40 native ports and an eight-port network module. Distinguish native interfaces from the module during maintenance.',
  },
  'C9500X-28C8D': {
    banks:[bank(28,'QSFP28','40/100 Gigabit Ethernet'),bank(8,'QSFP-DD','up to 400 Gigabit Ethernet')],
    reference:installation9500X, centerBank:true, rows:1,
    purpose:'Aggregate high-rate links on 28 native ports and connect faster peers on the eight separate up-to-400G ports. Confirm each endpoint, optic, and breakout mode.',
  },
  'C9500X-60L4D': {
    banks:[bank(60,'SFP56','10/25/50 Gigabit Ethernet'),bank(4,'QSFP-DD','up to 400 Gigabit Ethernet')],
    reference:installation9500X, centerBank:true,
    purpose:'Use 60 SFP56 ports for dense aggregation and four faster ports to connect upstream. Verify transceiver support, especially when reusing lower-speed optics.',
  },
};

function connectionFor({count,connector,speed}) {
  const hint = connector === 'RJ-45'
    ? 'Match the endpoint speed and twisted-pair cable category. Verify the PoE class and budget when the port supplies power.'
    : 'Match the supported transceiver or cable, link speed, and far-end interface. Check optical media and reach for fiber links.';
  return [count + ' ' + connector + ' ports',speed,hint];
}

function modelsFor(parentId,models,source) {
  return Object.entries(models).map(([name,{purpose,banks,separateUplink=false,centerBank=false,compact=false,rows=2,module,reference}]) => {
    const modules = module ?? (parentId === 'c9300' && !separateUplink
      ? (name.startsWith('C9300X') ? 'C9300X-NM' : 'C9300-NM')
      : null);
    const frontManagement = parentId === 'c9500' && !centerBank;
    const interfaces = banks.map(connectionFor);
    if (modules) {
      interfaces.push(['Network module bay','Optional ' + modules + ' uplink module','Supported port count and speed depend on the installed module. The illustration shows the bay without an installed module.']);
    }
    interfaces.push(compact
      ? ['Local console','USB micro Type-B','Use the documented USB console connection during installation and troubleshooting.']
      : ['Ethernet management','Out-of-band RJ-45','Connect to the management network and verify its routing independently of data ports.']);
    return {
      parentId,
      product:{id:name.toLowerCase(),name,purpose,source:reference ?? source},
      interfaces,
      panel:{banks,separateUplink,centerBank,compact,rows,modularBay:Boolean(modules),frontManagement},
    };
  });
}

export const hardwareModels = [
  ...ethernetSfpModels,
  ...ethernetQsfpModels,
  ...c1000Models,
  ...ciscoMediaPlayerModels,
  ...installedApicModels,
  ...installedAsaModels,
  ...installedCompactCatalystModels,
  ...catalystBuildingEdgeModels,
  ...modelsFor('c9200',catalog9200,installation9200),
  ...modelsFor('c9200cx',catalog9200cx,installation9200cx),
  ...modelsFor('c9300',catalog9300,installation9300),
  ...modelsFor('c9500',catalog9500,installation9500),
  ...modularHardwareModels,
  ...catalyst9400ExpansionModels,
  ...catalyst9600ExpansionModels,
  ...catalystEdgeModels,
  ...installedCatalyst4500Models,
  ...installedCatalystCoreModels,
  ...installedCatalystClassicStackModels,
  ...installedCatalystIosXeStackModels,
  ...isr1100HardwareModels,
  ...isrG2HardwareModels,
  ...isr4000HardwareModels,
  ...asr1000HardwareModels,
  ...asr900ChassisModels,
  ...asr900InterfaceModuleModels,
  ...asr900RouteProcessorModels,
  ...asr920HardwareModels,
  ...enterpriseSecureEdgeModels,
  ...enterpriseSecureHighModels,
  ...catalystCellularModels,
  ...wirelessControllerHardwareModels,
  ...aireosWlcHardwareModels,
  ...mdsHardwareModels,
  ...mdsDirectorHardwareModels,
  ...secureFirewallModels,
  ...secureFirewallNewModels,
  ...firepower9300HardwareModels,
  ...firewallManagerHardwareModels,
  ...secureEmailHardwareModels,
  ...secureWebHardwareModels,
  ...iseHardwareModels,
  ...networkAnalyticsHardwareModels,
  ...catalystCenterHardwareModels,
  ...primeInfrastructureHardwareModels,
  ...wifi6HardwareModels,
  ...wifi7Models,
  ...merakiMrHardwareModels,
  ...aironetIndoorModels,
  ...aironetOutdoorModels,
  ...ciscoBusinessWirelessModels,
  ...nexusHardwareModels,
  ...nexusChassisHardwareModels,
  ...nexus9100HardwareModels,
  ...nexus9336Se1HardwareModels,
  ...nexusHyperfabricHardwareModels,
  ...nexus3000Models,
  ...nexus3100Models,
  ...nexus3100vModels,
  ...nexus3200Models,
  ...nexus9800InternalHardwareModels,
  ...nexus9800LineCardHardwareModels,
  ...installedNexusChassisModels,
  ...installedNexusAccessModels,
  ...nexusDashboardHardwareModels,
  ...nexusLowLatencyModels,
  ...nexusSmartModels,
  ...ucsHardwareModels,
  ...installedUcsRackModels,
  ...ucsVicHardwareModels,
  ...ucsXComputeHardwareModels,
  ...ucsAcceleratedHardwareModels,
  ...ucsFabricHardwareModels,
  ...ucsBSeriesHardwareModels,
  ...ucsInstalledFabricModels,
  ...industrialHardwareModels,
  ...ie3500HardwareModels,
  ...ie3500HeavyDutyModels,
  ...ie9300HardwareModels,
  ...installedIndustrialClassicModels,
  ...installedIndustrialRackModels,
  ...vedgeCompactModels,
  ...vedgeRackModels,
  ...embeddedRoutingModels,
  ...embeddedSwitchingModels,
  ...ir1000Models,
  ...industrialEdgeModels,
  ...industrialSecurityHardwareModels,
  ...industrialUrwbHardwareModels,
  ...industrialAggregationModels,
  ...providerHardwareModels,
  ...mobileTransportModels,
  ...mobilePacketCoreModels,
  ...asr9000CompactModels,
  ...asr9000ModularModels,
  ...asr9000SatelliteModels,
  ...cbrHardwareModels,
  ...cbrCardModels,
  ...remotePhyHardwareModels,
  ...cisco8000FixedHardwareModels,
  ...cisco8800ChassisHardwareModels,
  ...smbHardwareModels,
  ...smartCampusHardwareModels,
  ...c9350UplinkModels,
  ...c9610ModuleModels,
  ...splunkEdgeHubModels,
  ...c9300UplinkHardwareModels,
  ...c9500UplinkHardwareModels,
  ...legacyCatalystAccessModels,
  ...opticalHardwareModels,
  ...ncs2000HardwareModels,
  ...ncs4000HardwareModels,
  ...ons15454HardwareModels,
  ...ons15454AmplifierModels,
  ...ncs560HardwareModels,
  ...ncsFixedHardwareModels,
  ...ncsModularHardwareModels,
  ...coherentOpticalModels,
  ...crossworkAssuranceHardwareModels,
  ...deskPhoneHardwareModels,
  ...wifiHandsetHardwareModels,
  ...ipDectModels,
  ...installedPhoneModels,
  ...ata190HardwareModels,
  ...analogVoiceGatewayModels,
  ...roomVideoHardwareModels,
  ...roomExpansionModels,
  ...merakiSwitchHardwareModels,
  ...merakiCampusSwitchModels,
  ...merakiInstalledAccessModels,
  ...merakiInstalledAggregationModels,
  ...merakiMs355Models,
  ...merakiCatalystHardwareModels,
  ...merakiEdgeHardwareModels,
  ...merakiInstalledMxModels,
  ...merakiTeleworkerHardwareModels,
  ...merakiCellularHardwareModels,
  ...merakiMvModels,
  ...merakiMtModels,
];
