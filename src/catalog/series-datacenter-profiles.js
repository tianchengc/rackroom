export const dataCenterProfiles = {
  'cloud-control': { existingId: 'cloud-control' },
  'compute-hyperconverged': { existingId: 'ucs-nutanix' },
  'nexus-dashboard': { existingId: 'nexus-dashboard' },
  'nexus-hyperfabric': { existingId: 'nexus-hyperfabric' },
  'compute-hyperconverged-vmware-vsan': {
    purpose: 'Run VMware workloads on Cisco UCS ReadyNodes. vSAN combines participating hosts’ local storage into a shared datastore, so a virtual machine’s storage I/O can depend on other cluster nodes and their network.',
    layout: 'server',
    reference: 'https://www.cisco.com/c/en/us/products/collateral/hyperconverged-infrastructure/compute-hyperconverged/vsan-c220-m8-rack-server-family-ds.html',
    interfaces: [
      ['Workload uplinks','Host Ethernet','Virtual machine networks attach through hypervisor uplinks and the supported fabric or top-of-rack switches.'],
      ['Cluster storage path','vSAN over IP','Participating hosts exchange storage data across the configured vSAN VMkernel network. Check reachability and MTU along the full path.'],
      ['Management','vCenter and supporting hardware management','Use vCenter for vSphere and vSAN operational state. Cisco Intersight, where deployed, provides hardware lifecycle management.'],
    ],
    path: ['Virtual machine','Local ESXi host','vSAN storage network','Participating host storage'],
  },
  'nexus-insights': {
    purpose: 'Analyze fabric telemetry and correlate anomalies in Nexus Dashboard. Insights helps an operator investigate traffic drops, changes, and unhealthy paths without sitting inline with workload traffic.',
    layout: 'service',
    lab: 'nexus-dashboard-aci-prechange',
    interfaces: [
      ['Fabric telemetry','On-box telemetry and supported collector paths','Fabric devices publish operating signals for analysis. Collection depends on the supported platform, release, and configuration.'],
      ['Operator investigation','Dashboard and alerts','Start with a time window and affected endpoints. Correlate fabric events and path evidence before changing configuration.'],
    ],
    path: ['Fabric device','Nexus Dashboard Insights','Operator investigation'],
  },
};
