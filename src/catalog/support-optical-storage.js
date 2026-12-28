const base = 'https://www.cisco.com/c/en/us/support';

function guide(name, path, status, existingId) {
  return {name,url:base + '/' + path,status,existingId};
}

function profile(id, name, path, layout, purpose, interfaces, hops, status = '') {
  return {id,name,url:base + '/' + path,layout,purpose,interfaces,path:hops,status};
}

export const opticalSupport = {
  id:'optical',
  label:'Optical networking',
  source:base + '/optical-networking/category.html',
  rows:[
    guide('NCS 1000 Series','optical-networking/network-convergence-system-1000-series/series.html','','ncs1000'),
    guide('NCS 2000 Series','optical-networking/network-convergence-system-2000-series/series.html','','ncs2000'),
    guide('NCS 4000 Series','optical-networking/network-convergence-system-4000-series/series.html','','ncs4000'),
    guide('NCS 4200 Series','optical-networking/network-convergence-system-4200-series/series.html','End of Sale Announced','series-optical-networking-network-convergence-system-4200-series'),
    guide('NCS 520 Router','routers/network-convergence-system-520-router/model.html','End of Sale','support-router-ncs520'),
    guide('NCS 540 Series Routers','routers/network-convergence-system-540-series-routers/series.html','','ncs540'),
    guide('NCS 560 Series Routers','routers/network-convergence-system-560-series-routers/series.html','','ncs560'),
    guide('NCS 5000 Series Routers','routers/network-convergence-system-5000-series/series.html','End of Sale','support-router-ncs5000'),
    guide('NCS 5500 Series Routers','routers/network-convergence-system-5500-series/series.html','','ncs5500'),
    guide('NCS 5700 Series Routers','routers/network-convergence-system-5700-series/series.html','','ncs5700'),
    guide('NCS 6000 Series Routers','routers/network-convergence-system-6000-series-router/series.html','End of Sale','support-router-ncs6000'),
    profile('support-optical-subsea-tuning','Cisco Automated Subsea Tuning','optical-networking/automated-subsea-tuning/series.html','service',
      'Use supported optical endpoint measurements and an automated tuning workflow to commission wavelengths on a subsea span. Engineers review tuning results and validate the commissioned service at both endpoints.',
      [
        ['Measurements from the span','Supported transponder telemetry','Confirm the optical measurements correspond to the intended channel, test span, and endpoint.'],
        ['Tuning and acceptance','Optical management workflow','Apply only approved commissioning adjustments. Review the resulting service margin and ensure any other channels still meet the design targets.'],
      ],
      ['Landing station transponder','Subsea fiber span','Remote transponder','Commissioning workflow']),
    profile('support-optical-network-controller','Cisco Optical Network Controller','optical-networking/optical-network-controller/series.html','service',
      'Operate the optical domain by discovering managed elements, tracking service topology, and computing paths subject to optical constraints. The controller acts on management interfaces while the optical equipment carries traffic.',
      [
        ['Domain discovery','Managed optical device connection','Verify that the controller can discover the intended nodes, spans, and services before interpreting a service topology.'],
        ['Service intent','Operator interface or transport API','Submit an approved optical service request. Verify the path and constraints independently after provisioning.'],
      ],
      ['Optical engineer or orchestrator','Optical Network Controller','Managed optical line system','Provisioned service']),
    profile('support-optical-network-planner','Cisco Optical Network Planner','optical-networking/optical-network-planner/series.html','service',
      'Model a supported optical network before commissioning. Compare proposed fiber routes, installed equipment, and service requirements to the design constraints.',
      [
        ['Design input','Sites, fiber characteristics, and demand','Enter the measured or documented loss, span layout, and channel needs for the proposed design.'],
        ['Design output','Modeled service path and equipment plan','Review whether each path meets the modeled optical requirements. Validate the assumptions during field commissioning.'],
      ],
      ['Fiber and site records','Optical Network Planner','Feasible line-system design','Field commissioning']),
    guide('Cisco Routed Optical Networking','optical-networking/routed-optical-networking/series.html','','series-optical-networking-routed-optical-networking'),
    profile('support-optical-transportplanner','Cisco TransportPlanner','optical-networking/transportplanner/series.html','service',
      'Plan services and equipment for a Cisco ONS 15454 multiservice transport deployment. Use the topology model to check traffic demands and optical design before provisioning the physical network.',
      [
        ['Network design','ONS 15454 topology and demand model','Describe the nodes, spans, service demands, and available hardware using the appropriate project records.'],
        ['Deployment plan','Equipment list and path design','Review recommended nodes and service paths, then compare the physical optical inventory with the planned design.'],
      ],
      ['ONS 15454 sites and spans','TransportPlanner project','Reviewed deployment plan','Optical installation']),
    profile('support-optical-ons-15200-15216','Cisco ONS 15200/15216 DWDM Systems','optical-networking/ons-15216-dwdm-system/model.html','optical',
      'Recognize passive optical multiplexers, add/drop units, and other supported components in the ONS 15200/15216 portfolio. Trace the channel-facing connections separately from the shared line path.',
      [
        ['Individual channel connection','Optical patch lead','Identify the wavelength and direction on the documented add/drop or multiplexer port.'],
        ['Common connection','Shared optical fiber','Follow the combined line signal downstream. Verify the passive path against the optical design and measured loss.'],
      ],
      ['Optical transponder','ONS 15200/15216 module','Shared fiber span','Remote optical component']),
    guide('Cisco ONS 15454 Multiservice Transport Platforms','optical-networking/ons-15454-series-multiservice-transport-platforms/series.html','','ons15454'),
  ],
};

export const storageSupport = {
  id:'storage',
  label:'Storage networking',
  source:base + '/storage-networking/category.html',
  rows:[
    guide('MDS 9000 Multilayer Switches','storage-networking/mds-9000-series-multilayer-switches/series.html','','series-storage-networking-mds-9000-series-multilayer-switches'),
    guide('MDS 9100 Multilayer Fabric Switches','storage-networking/mds-9100-series-multilayer-fabric-switches/series.html','','series-storage-networking-mds-9100-series-multilayer-fabric-switches'),
    guide('MDS 9200 Multiservice Switches','storage-networking/mds-9200-series-multiservice-switches/series.html','','series-storage-networking-mds-9200-series-multiservice-switches'),
    guide('MDS 9300 Multilayer Fabric Switches','storage-networking/mds-9300-series-multilayer-fabric-switches/series.html','','series-storage-networking-mds-9300-series-multilayer-fabric-switches'),
    profile('support-storage-mds9500','Cisco MDS 9500 Multilayer Directors','storage-networking/mds-9500-series-multilayer-directors/series.html','coreChassis',
      'Recognize a legacy modular SAN director. Identify the installed Fibre Channel line cards and supervisors, then trace server-to-storage connectivity across the intended independent SAN fabric.',
      [
        ['Storage or host attachment','Fibre Channel line-card port','Trace a documented host bus adapter or storage target to its installed port. Confirm fabric login and zoning with the authorized configuration.'],
        ['Inter-switch link','Fibre Channel fabric link','Trace the link to the adjacent SAN switch and verify which fabric or virtual SAN it extends.'],
        ['Management','Supervisor management network','Check which supervisor is active and whether the management path can reach it.'],
        ['Chassis power','Supported redundant power feeds','Compare power supply and feed state with the chassis plan before planned maintenance.'],
      ],
      ['Server host bus adapter','MDS 9500 director','Storage fabric','Storage target'],'End of Support'),
    guide('MDS 9700 Multilayer Directors','storage-networking/mds-9700-series-multilayer-directors/series.html','','series-storage-networking-mds-9700-series-multilayer-directors'),
    guide('MDS 9000 Storage Networking Modules','interfaces-modules/storage-networking-modules/series.html','','series-interfaces-modules-storage-networking-modules'),
    guide('MDS 9000 NX-OS and SAN-OS Software','storage-networking/mds-9000-nx-os-san-os-software/series.html','','series-storage-networking-mds-9000-nx-os-san-os-software'),
    profile('support-storage-san-insights-discovery','Cisco SAN Insights Discovery','storage-networking/san-insights-discovery/series.html','service',
      'Collect and analyze supported Fibre Channel SAN switch information to understand fabric health and inventory. Use the findings to choose where to investigate, then verify relevant links and workloads.',
      [
        ['Discovery input','Authorized SAN switch information','Identify which fabrics and switches are represented in the collection and the time of the snapshot.'],
        ['Assessment output','Inventory and health report','Review findings in the context of the site design. Confirm observed faults or constraints on the underlying switches and storage path.'],
      ],
      ['MDS switch data','SAN Insights Discovery','Fabric assessment','Storage engineer']),
    profile('support-storage-mds-licensing','Cisco MDS 9000 Software Licensing','storage-networking/mds-9000-software-licensing/series.html','service',
      'Verify which software features a particular MDS platform and release are entitled to use. Track licensing state as part of migration or feature rollout planning.',
      [
        ['Feature and entitlement record','Device software and license inventory','Compare the desired feature to the platform, release, and license documented for that fabric.'],
        ['Licensing workflow','Supported registration or reporting path','Confirm the deployed licensing mode and current reporting state before changing feature usage.'],
      ],
      ['Storage engineer','MDS feature inventory','Licensing review','Approved SAN feature rollout']),
  ],
};
