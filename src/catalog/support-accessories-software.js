const support = 'https://www.cisco.com/c/en/us/support';
const accessories = support + '/interfaces-modules';
const software = support + '/ios-nx-os-software';
const accessorySeries = slug => accessories + '/' + slug + '/series.html';
const softwareSeries = slug => software + '/' + slug + '/series.html';

function guide(name, url, existingId, status = '') {
  return {name,url,existingId,status};
}

function profile(id, name, url, layout, purpose, interfaces, path, status = '') {
  return {id,name,url,layout,purpose,interfaces,path,status};
}

export const accessoriesSupport = {
  id:'accessories',
  label:'Accessories, interfaces, and modules',
  source:accessories + '/category.html',
  rows:[
    profile('support-accessories-5g-wwan','5G Wireless WAN Interfaces',accessorySeries('5g-wireless-wan-interfaces'),'embedded',
      'Add a 5G cellular uplink to a compatible branch or industrial router. The router can use it as the primary site connection or as a backup to a wired WAN.',
      [
        ['Router attachment','Supported cellular module slot','Check the router model, software, modem, and provider compatibility together.'],
        ['Radio path','Cellular antennas and provider network','Verify the documented antenna connections, SIM registration, and assigned IP service before testing site reachability.'],
      ],
      ['Branch LAN','Host router','5G interface','Mobile provider','WAN destination']),
    profile('support-accessories-10gbase','10GBASE Modules',accessorySeries('10gbase-modules'),'transceiver',
      'Recognize 10 Gigabit Ethernet attachment options such as the XENPAK modules documented in this family. The host socket, link standard, and remote interface determine compatibility.',
      [
        ['Host attachment','Supported 10 GbE module cage','Match the plug-in form factor and supported switch, optical platform, or line card.'],
        ['Network side','10GBASE optical or copper link','Identify the documented link standard and choose its corresponding media. Verify the far-end standard and allowed path length.'],
      ],
      ['10 GbE host port','10GBASE module','Matched link medium','Peer 10 GbE port']),
    guide('Access Point Modules',accessorySeries('aironet-access-point-modules'),'series-interfaces-modules-aironet-access-point-modules'),
    profile('support-accessories-asa5500-modules','ASA 5500 Security Appliance Modules',accessorySeries('security-modules-security-appliances'),'embedded',
      'Recognize the add-on inspection hardware used in legacy ASA 5500 appliances. Identify the installed inspection module and the firewall policy that directs supported flows to it.',
      [
        ['Service path','Internal ASA module connection','Trace how the ASA forwards selected traffic through the module and back through the firewall.'],
        ['Module administration','Model-specific management interface','Identify the separate inspection service and review its health along with the host ASA before legacy maintenance.'],
      ],
      ['Firewall ingress','ASA policy','Security services module','Firewall egress'],'End of Support'),
    profile('support-accessories-connected-grid','Connected Grid Modules',accessorySeries('connected-grid-modules'),'embedded',
      'Extend a compatible Connected Grid field router with dedicated utility communications interfaces. Module choice depends on the field network and the site backhaul design.',
      [
        ['Router installation','Connected Grid expansion slot','Identify the installed module and verify chassis and software support in the field cabinet.'],
        ['Field or backhaul link','Module-specific radio, serial, or network medium','Trace the connection to its documented endpoint. Confirm which interface carries field traffic back to the utility network.'],
      ],
      ['Field device or neighborhood network','Connected Grid module','Field router','Utility backhaul'],'End of Sale'),
    profile('support-accessories-crs1-modules','CRS-1 Modules',accessorySeries('crs-1-modules'),'embedded',
      'Identify the line-card, interface, and fabric roles in a Cisco CRS-1 carrier routing system. Follow the physical port to its slot and the chassis path that carries traffic to egress.',
      [
        ['External attachment','Modular physical layer interface','Match the installed interface module, supported line card, optics, and service handoff.'],
        ['Chassis path','Internal switch fabric','Map the ingress and egress slots to the CRS fabric design when diagnosing a slot or forwarding fault.'],
      ],
      ['Provider-facing port','CRS-1 interface and line card','Switch fabric','Egress slot']),
    profile('support-accessories-cwdm-optics','CWDM GBIC/SFP',accessorySeries('cwdm-gbic-sfp'),'transceiver',
      'Put separate coarse wavelength-division multiplexing channels on a shared fiber path. Each GBIC or SFP uses its documented optical wavelength and matches the corresponding mux port.',
      [
        ['Host socket','Supported GBIC or SFP cage','Check form factor, interface speed, and the specific switch or router support.'],
        ['Fiber connection','Wavelength-specific optical channel','Match the optics and mux channel assignments at each end. Include patching and mux loss in the link budget.'],
      ],
      ['Switch port','CWDM optic','Local mux','Shared fiber','Remote mux and optic']),
    guide('Ethernet Switching Network Modules',accessorySeries('ethernet-switching-network-modules'),'series-interfaces-modules-ethernet-switching-network-modules','End of Support'),
    profile('support-accessories-hwic','High-Speed WAN Interface Cards',accessorySeries('high-speed-wan-interface-cards'),'embedded',
      'Add a supported WAN or Ethernet port to a legacy integrated services router. Identify the card model before choosing its cable, framing, or carrier handoff.',
      [
        ['Host socket','Router HWIC slot','Check card compatibility and the interface identifier assigned by the router.'],
        ['Network connection','Card-specific serial or Ethernet medium','Trace the provider connection and confirm the installed port type and corresponding service parameters.'],
      ],
      ['Provider demarcation','HWIC port','ISR forwarding','Branch network'],'End of Support'),
    profile('support-accessories-isr-modules','Integrated Services Router (ISR) Modules',accessorySeries('integrated-services-router-isr-modules'),'embedded',
      'Extend an ISR using the module types specified for its router generation. Read the installed part number to distinguish an added network port from an internal service resource.',
      [
        ['Module support','Router-specific expansion slot','Verify slot, software release, and module support on the exact ISR model.'],
        ['Module handoff','Model-specific data or service interface','Identify whether the module presents an external connector or provides an internal service to the router.'],
      ],
      ['Branch device or carrier handoff','ISR module','Router forwarding or service plane','Site network'],'End of Sale'),
    guide('Line Cards',accessorySeries('line-cards'),'series-interfaces-modules-line-cards'),
    profile('support-accessories-lte-wwan','LTE Wireless WAN Interfaces',accessorySeries('lte-wireless-wan-interfaces'),'embedded',
      'Provide a 4G LTE data uplink for a compatible router. A network engineer can verify cellular registration and routed reachability separately when testing failover.',
      [
        ['Modem integration','Compatible router slot or embedded modem','Identify the modem model, driver support, carrier band coverage, and SIM provisioning.'],
        ['Radio link','LTE antenna and carrier profile','Check registration, signal quality, and the data profile used for the site before validating application connectivity.'],
      ],
      ['Branch LAN','Site router','LTE interface','Mobile provider','WAN service']),
    guide('Network Modules',accessorySeries('network-modules'),'series-interfaces-modules-network-modules'),
    guide('Nexus SmartNIC',accessorySeries('nexus-smartnic'),'series-interfaces-modules-nexus-smartnic'),
    guide('Port Adapters',accessorySeries('port-adapters'),'series-interfaces-modules-port-adapters'),
    guide('Route Processors and Route Switch Processors',accessorySeries('route-processors-route-switch-processors'),'series-interfaces-modules-route-processors-route-switch-processors'),
    guide('Services Modules',accessorySeries('services-modules'),'series-interfaces-modules-services-modules','End of Support'),
    profile('support-accessories-sfps','SFPs',accessorySeries('sfps'),'transceiver',
      'Match a small form-factor pluggable module to the host and the far-end connection. This support family includes 1000BASE-T copper and 1000BASE-SX, LX/LH, and ZX optical modules.',
      [
        ['Device side','SFP cage','Check the switch or router compatibility and the link rate supported in that cage.'],
        ['Link side','SFP-specific optical or copper connection','Match speed and media at both ends. For fiber, verify wavelength, strand type, and receive power.'],
      ],
      ['Switch or router port','Local SFP','Cable or fiber span','Far-end SFP']),
    profile('support-accessories-spa-sip','Shared Port Adapters/SPA Interface Processors',accessorySeries('shared-port-adapters-spa-interface-processors'),'embedded',
      'Add a particular WAN interface using a Shared Port Adapter in a compatible chassis interface processor. The adapter carries the physical ports and the carrier connects them to chassis forwarding.',
      [
        ['Provider handoff','SPA-specific Ethernet, optical, or other link','Identify the SPA model and match its port standard and media to the service.'],
        ['Chassis attachment','SPA bay in a compatible interface processor','Check the SPA, carrier, chassis slot, and software combination before moving a live circuit.'],
      ],
      ['WAN circuit','SPA port','SPA Interface Processor','Chassis forwarding']),
    guide('Small Business Network Accessories',accessorySeries('small-business-network-accessories'),'series-interfaces-modules-small-business-network-accessories'),
    guide('Storage Networking Modules',accessorySeries('storage-networking-modules'),'series-interfaces-modules-storage-networking-modules'),
    guide('Transceiver Modules',accessorySeries('transceiver-modules'),'series-interfaces-modules-transceiver-modules'),
    guide('Unified Computing System Adapters',accessorySeries('unified-computing-system-adapters'),'series-interfaces-modules-unified-computing-system-adapters'),
  ],
};

function release(slug, name, purpose, interfaces, path, status = '', layout = 'service') {
  return profile('support-network-software-' + slug,name,softwareSeries(slug),layout,purpose,interfaces,path,status);
}

export const networkSoftwareSupport = {
  id:'network-software',
  label:'IOS and NX-OS networking software',
  source:software + '/index.html',
  rows:[
    release('ios-15-0se','Cisco IOS 15.0 SE',
      'Identify this legacy IOS release train on supported Catalyst switches. Inspect the running image and collect a VLAN and uplink baseline before planning a migration.',
      [
        ['Switch administration','IOS console or supported management access','Record the exact device model, running version, and image name from show version.'],
        ['Local switching','VLAN access and trunk state','Check endpoint VLANs and the intended uplink membership against the documented configuration.'],
      ],
      ['Workstation','IOS 15.0 SE access switch','Campus uplink','Distribution switch'],'End of Support'),
    release('ios-15-2e','Cisco IOS 15.2 E',
      'Identify the IOS 15.2 E train on applicable Ethernet switching platforms. Compare supported model and feature combinations before replacing an image or migrating the switch role.',
      [
        ['Image and model inventory','IOS CLI','Capture exact hardware, image filename, and sub-release for the migration record.'],
        ['Switching baseline','VLANs, trunks, and neighbor state','Record allowed VLANs and Layer 2 adjacency before the change, then repeat the same checks after it.'],
      ],
      ['Site endpoint','IOS 15.2 E switch','802.1Q uplink','Site gateway'],'End of Support'),
    release('ios-15-7m-t','Cisco IOS 15.7 M & T',
      'Recognize the legacy IOS 15.7 M and T routing releases in a branch inventory. Use the platform-specific image and running network behavior to scope a supported migration.',
      [
        ['Software inventory','IOS CLI and image records','Capture the exact 15.7 sub-release and device model before reviewing the maintenance plan.'],
        ['Branch routing','Routed LAN and WAN interfaces','Compare expected prefixes and next hops with the live route table and an authorized end-to-end test.'],
      ],
      ['Branch subnet','IOS 15.7 M/T router','WAN handoff','Remote subnet'],'End of Support'),
    release('ios-15-8m-t','Cisco IOS 15.8 M & T',
      'Recognize the IOS 15.8 M and T trains for supported routing platforms. Trace how WAN handoffs, routing, and deployed site features depend on the installed platform and image.',
      [
        ['Version and platform','IOS management CLI','Confirm the exact image and WAN interface types from the platform inventory.'],
        ['WAN path baseline','Interface state and routing table','Record the expected WAN next hop and destination reachability before migrating the site.'],
      ],
      ['Site client','IOS 15.8 M/T router','Provider handoff','Routed destination'],'End of Sale'),
    release('ios-15-9m-t','Cisco IOS 15.9 M & T',
      'Recognize the IOS 15.9 M and T trains on eligible routers. Preserve the working site configuration and verify forwarding before and after changing or replacing a legacy router.',
      [
        ['Configuration baseline','IOS running and startup configuration','Record the installed sub-release and compare saved settings with the approved site configuration.'],
        ['Routed reachability','Local and WAN device state','Collect route, interface, and test destination evidence from the original path to guide the cutover.'],
      ],
      ['Branch LAN','IOS 15.9 M/T router','WAN transit','Site service'],'End of Sale'),
    guide('Cisco NX-OS Software',softwareSeries('nx-os-software'),'nxos'),
    release('ios-xe-3e','Cisco IOS XE 3E',
      'Identify this earlier IOS XE switching train in Catalyst deployments. A migration starts with the exact chassis, supervisor, and image in use.',
      [
        ['Device baseline','IOS XE CLI','Record the active software and supervisor state where applicable before checking replacement requirements.'],
        ['Campus switching','Ethernet ports and trunks','Compare VLAN reachability and uplink forwarding across the change using a known working path.'],
      ],
      ['Campus endpoint','IOS XE 3E switch','Trunk path','Campus gateway'],'End of Life'),
    release('ios-xe-16','Cisco IOS XE 16',
      'Identify the IOS XE 16 train on supported Cisco switches or routers. Inspect installed software and features to choose a platform-appropriate migration and validation plan.',
      [
        ['Image state','CLI and platform install records','Check the exact version and how the device boots its software packages.'],
        ['Feature baseline','Management and forwarding checks','Capture the installed protocols, enabled features, and a working network path before a software change.'],
      ],
      ['Administrator','IOS XE 16 device','Local forwarding','Peer device'],'End of Support'),
    release('ios-xe-17','Cisco IOS XE 17',
      'Operate the IOS XE 17 train on eligible enterprise switches and routers. Pick a specific sub-release using the hardware and feature documentation and validate the original forwarding path after an upgrade.',
      [
        ['Software management','CLI and supported installation workflow','Inspect version and install state. Match the target package to the platform and approved release.'],
        ['Automation and health','Supported model-driven management or CLI','Check that configuration access, operational data, and the deployed traffic path behave as expected for the release.'],
      ],
      ['Administrator or automation','IOS XE 17 management','Switch or router forwarding','Connected networks'],'End of Sale Announced'),
    release('ios-xe-26','Cisco IOS XE 26',
      'Assess the IOS XE 26 train for a software rollout. Check the target hardware and desired features against the specific 26.x release before approving a change.',
      [
        ['Compatibility review','Release and hardware documentation','Verify the supported image and upgrade path for the exact platform and current version.'],
        ['Rollout validation','Management, control plane, and forwarding observations','Repeat the documented feature and reachability checks on an approved pilot and capture the result.'],
      ],
      ['Release selection','IOS XE 26 pilot device','Peer and client checks','Approved rollout']),
    guide('Cisco IOS XR Software',softwareSeries('ios-xr-software'),'iosxr'),
    release('ios-xr-software-end-of-sale','Cisco IOS XR Software (End-of-Sale)',
      'Identify retired IOS XR releases in provider inventories. Capture the installed package set and routing services before mapping viable upgrade or hardware replacement paths.',
      [
        ['Release inventory','IOS XR CLI and package state','Record the exact platform, installed version, and package inventory before reviewing migration constraints.'],
        ['Provider routing','Service and core adjacencies','Collect a baseline of neighbors, labeled or routed services in use, and working site paths before cutover.'],
      ],
      ['Customer or core neighbor','Legacy IOS XR router','Provider forwarding','Service endpoint'],'End of Life'),
    release('ios-xrv-software','Cisco IOS XRv Software',
      'Run the IOS XRv virtual router to practice provider routing and configuration in a virtual topology. Attach each virtual interface to the intended hypervisor or lab network to form adjacencies.',
      [
        ['VM administration','Virtual console or management network','Access the router over the documented VM console or an authorized management interface.'],
        ['Routed connections','Virtual NICs on lab segments','Map each IOS XR interface to its corresponding virtual link and verify neighbor reachability across it.'],
      ],
      ['Virtual router neighbor','Lab network segment','IOS XRv virtual router','Another lab segment'],'','virtualRouter'),
  ],
};
