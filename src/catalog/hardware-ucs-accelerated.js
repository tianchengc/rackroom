const c245Guide = 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/c245m8/install/b-cisco-ucs-c245-m8/m-overview.html';
const c845Guide = 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/c845am8/install/b-c845A-m8-hig/m-overview.html';
const c880Spec = 'https://www.cisco.com/c/en/us/products/collateral/servers-unified-computing/ucs-c-series-rack-servers/ucs-c880a-m8-rack-server-ds.html';
const c885Guide = 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/c885A/install/b_c885a-m8-server-hig/m_overview.html';

function part(label, media, note, bank) {
  return {instruction:[label, media, note], bank:{side:'rear', count:1, ...bank}};
}

function server(parentId, name, purpose, source, dimensions, parts) {
  return {
    parentId,
    product:{id:name.toLowerCase(), name, purpose, source},
    layout:'server',
    interfaces:parts.map(({instruction}) => instruction),
    panel:{faceplate:{...dimensions, banks:parts.map(({bank}) => bank)}},
  };
}

function dedicatedManagement(x, y, side = 'rear') {
  return part('Dedicated BMC management', 'RJ-45 · 1 GbE',
    'Cable this port to the out-of-band management switch. The baseboard management controller provides server health, remote console, and power control independently of the host networking.',
    {role:'management', connector:'RJ-45', side, x, y, span:.052});
}

function hostCopper(x, y, {optional = false, side = 'rear'} = {}) {
  return part('Copper host networking', '2 × 10GBASE-T · Intel X710-T2L OCP NIC',
    (optional ? 'When the illustrated optional OCP card is installed, use ' : 'Use ') +
    'these copper links for host or in-band operations traffic. The nearby 1GbE management port leads to the server controller.',
    {role:'data', connector:'RJ-45', side, count:2, x, y, span:.14});
}

function frontFans(count, rows, x, y, span, moduleHeight, rowSpacing) {
  return part('Front cooling modules', count + ' × hot-swappable system fans',
    'The fans draw air through the front and exhaust through the rear. Reserve intake and exhaust clearance when laying out the rack.',
    {role:'expansion', connector:'Fan module', side:'front', count, rows, x, y, span, moduleHeight, rowSpacing});
}

function gpuRiser(riser, slot, x) {
  return part('GPU on riser ' + riser, 'PCIe Gen 4 ×16 · slot ' + slot,
    'This is one of the three double-wide NVIDIA L40S positions shown. Check the selected riser, two-CPU configuration, thermal limits, and power budget for the exact GPU build.',
    {role:'expansion', connector:'GPU bracket', x, y:.46, span:.24, moduleHeight:.38});
}

const c245 = server(
  'ucs-c245', 'UCSC-C245-M8SX',
  'Use this 2 RU AMD EPYC server for virtualization or workloads that also need PCIe acceleration. The exhibit shows the 24-drive front and an optional three-GPU NVIDIA L40S configuration.',
  c245Guide, {rackUnits:2, widthInches:16.9, heightInches:3.42, depthInches:30}, [
    part('Front storage', '24 × 2.5-inch SFF bays',
      'Use a compatible controller and backplane for SAS, SATA, or U.3 NVMe. Slots 1–4 can support direct-attached NVMe with the correct cables.',
      {role:'drive', connector:'SFF drive bay', side:'front', count:24, x:-.03, span:.87}),
    part('Front service connector', 'Cisco KVM breakout cable',
      'The optional breakout cable gives local access to VGA, USB and the serial console.',
      {role:'console', connector:'KVM', side:'front', x:.95, y:-.35, span:.05}),
    gpuRiser('1A', 2, -.61),
    gpuRiser('2A', 5, -.02),
    gpuRiser('3A', 7, .60),
    part('Optional host adapter bay', 'mLOM Cisco VIC or supported OCP 3.0 adapter',
      'Use the installed network adapter to reach a leaf switch or UCS Fabric Interconnect, depending on your deployment. Match the selected VIC or NIC, port speeds, and media to the switch.',
      {role:'expansion', connector:'mLOM/OCP bay', x:-.68, y:-.89, span:.23}),
    dedicatedManagement(-.04, -.89),
    part('Rear serial console', 'RJ-45 · RS-232',
      'Use serial console cabling for local access to the BMC or host according to the configured console mode.',
      {role:'console', connector:'RJ-45', x:.09, y:-.89, span:.05}),
    part('Rear peripheral I/O', '2 × USB 3.0 Type-A',
      'Connect supported local service media or input devices.',
      {role:'console', connector:'USB Type-A', count:2, x:-.37, y:-.89, span:.12}),
    part('Rear video', 'VGA · DB-15',
      'Connect a local service monitor to view boot or commissioning output.',
      {role:'console', connector:'VGA', x:.22, y:-.89, span:.065}),
    part('Server power', '2 × hot-swappable power supplies',
      'Size both supplies and feeds for the accelerator build. A correctly sized pair can be configured for 1+1 redundancy.',
      {role:'power', connector:'Power supply bay', count:2, x:.60, y:-.55, span:.33, moduleHeight:.39}),
  ],
);

const c845 = server(
  'ucs-c845a', 'UCSC-C845A-M8',
  'Use this 4 RU NVIDIA MGX-based server for inference, fine-tuning, or an accelerated compute cluster. Build options support two to eight compatible PCIe GPUs. The exhibit shows the eight GPU positions and a ConnectX-7 networking configuration.',
  c845Guide, {rackUnits:4, widthInches:19, heightInches:6.8, depthInches:31.6}, [
    part('Front flash storage', '20 × E1.S NVMe bays',
      'These bays take supported E1.S solid-state drives for datasets, cache, or local application data. Boot storage can use the separately configured M.2 controller.',
      {role:'drive', connector:'E1.S drive bay', side:'front', count:20, x:.23, y:.35, span:.69, moduleHeight:.22}),
    frontFans(5, 1, 0, -.56, .90, .43),
    part('Front peripheral I/O', '2 × USB 3.0 Type-A',
      'Connect a supported keyboard or service media at the front of the rack.',
      {role:'console', connector:'USB Type-A', side:'front', count:2, rows:2, x:-.86, y:.38, span:.060, rowSpacing:.082}),
    part('Front video', 'Mini DisplayPort',
      'Connect a monitor for local commissioning.',
      {role:'console', connector:'Mini DisplayPort', side:'front', x:-.86, y:.92, span:.063}),
    part('PCIe GPU positions 1–8', '8 × PCIe Gen 5 ×16 accelerator positions',
      'The rear graphics card brackets correspond to the eight GPU positions. Use a supported population of two, four, six, or eight matched GPUs and check the required fillers, cooling, and slot rules.',
      {role:'expansion', connector:'GPU bracket', count:8, x:-.23, y:.39, span:.66, moduleHeight:.57}),
    part('East–west NIC slot 9', '1 × 400 GbE · QSFP112',
      'In the illustrated ConnectX-7 build, this port joins the back-end fabric that carries GPU traffic between servers.',
      {role:'data', connector:'QSFP112', x:.51, y:.61, span:.052}),
    part('North–south NIC slot 10', '2 × 200 GbE · QSFP112',
      'Use this dual-port ConnectX-7 card for the front-end network that carries client, storage, or other traffic into and out of the compute cluster.',
      {role:'data', connector:'QSFP112', count:2, rows:2, x:.60, y:.62, span:.058, rowSpacing:.10}),
    part('East–west NIC slots 11–13', '3 × 400 GbE · QSFP112',
      'These three ConnectX-7 ports join the same back-end fabric as slot 9. Map the NICs to the intended leaf switches and use compatible optics at both ends.',
      {role:'data', connector:'QSFP112', count:3, x:.79, y:.61, span:.135}),
    hostCopper(.02, -.53, {optional:true}),
    dedicatedManagement(.10, -1.12),
    part('Rear peripheral I/O', 'USB 3.2 Gen 1 Type-A and Type-C',
      'Connect supported local peripherals. The service module also has a separate UART-over-USB debug interface.',
      {role:'console', connector:'USB Type-A', connectors:['USB Type-C', 'USB Type-A'], count:2, x:-.06, y:-1.12, span:.095}),
    part('Rear video', 'Mini DisplayPort',
      'Use this output when working from the rear service panel.',
      {role:'console', connector:'Mini DisplayPort', x:.19, y:-1.12, span:.052}),
    part('Left chassis power supplies', '2 × 3.2 kW hot-swappable PSUs',
      'These are two of the four 12 V supplies in the chassis N+1 design. Provision rated AC feeds for the selected GPU configuration.',
      {role:'power', connector:'Power supply bay', count:2, x:-.63, y:-.92, span:.32, moduleHeight:.20}),
    part('Right chassis power supplies', '2 × 3.2 kW hot-swappable PSUs',
      'These are the remaining two power positions. Use the documented PDU and feed layout for the complete server.',
      {role:'power', connector:'Power supply bay', count:2, x:.66, y:-.92, span:.32, moduleHeight:.20}),
  ],
);

function blueFieldFrontEnd(label, x) {
  return part(label, '2 × 400 GbE · QSFP112 · NVIDIA BlueField-3 B3240',
    'Use these two front-end ports in Ethernet mode to reach the storage or services network. This adapter can also support InfiniBand. Match the port mode and optics to the connected switch.',
    {role:'data', connector:'QSFP112', side:'front', count:2, x, y:-1.02, span:.15});
}

const c880 = server(
  'ucs-c880a', 'UCSC-880A-M8-B315',
  'Use this 10 RU air-cooled NVIDIA HGX B300 server for AI training and high-throughput inference. The schematic shows the front-facing network connections and rear power inlets for the B315 configuration.',
  c880Spec, {rackUnits:10, widthInches:17.6, heightInches:17.39, depthInches:31.49}, [
    part('Accelerator tray', '8 × NVIDIA HGX B300 SXM GPUs',
      'The GPUs share an NVLink fabric inside the chassis. For scale-out training, the GPU board integrates one ConnectX-8 SuperNIC per GPU.',
      {role:'expansion', connector:'Accelerator tray', side:'front', x:0, y:.06, span:.92, moduleHeight:.49}),
    part('Left GPU fabric ports', '4 × 800 Gb/s OSFP · Integrated ConnectX-8',
      'These ports carry east–west traffic between GPUs in different servers. Cisco’s dual-plane reference design uses a supported dual-MPO OSFP transceiver with two 400 GbE links per cage.',
      {role:'data', connector:'OSFP', side:'front', count:4, x:-.59, y:-.78, span:.26}),
    part('Right GPU fabric ports', '4 × 800 Gb/s OSFP · Integrated ConnectX-8',
      'These four ports serve the other four GPUs. In a dual-plane design, one 400 GbE link per SuperNIC goes to each independent fabric plane.',
      {role:'data', connector:'OSFP', side:'front', count:4, x:.59, y:-.78, span:.26}),
    blueFieldFrontEnd('Left north–south DPU', -.55),
    blueFieldFrontEnd('Right north–south DPU', .56),
    part('Front data-drive bays', '8 × E1.S NVMe positions · 2 drives included',
      'This fixed configuration ships with two 3.84 TB data SSDs. The server uses separate M.2 SATA drives for boot.',
      {role:'drive', connector:'E1.S drive bay', side:'front', count:8, x:0, y:-1.01, span:.26, moduleHeight:.12}),
    hostCopper(0, -1.19, {side:'front'}),
    dedicatedManagement(.59, -1.18, 'front'),
    part('Front peripheral I/O', 'USB 3.2 Type-A and Mini DisplayPort',
      'Connect local service media or an active display adapter as appropriate. The control module has a separate Micro-USB debug port.',
      {role:'console', connector:'USB Type-A', connectors:['USB Type-A', 'Mini DisplayPort'], side:'front',
        count:2, x:.72, y:-1.18, span:.100}),
    part('Onboard auxiliary network', 'RJ-45 · 1 GbE onboard NIC',
      'The front CPU tray has a second onboard 1 GbE RJ-45 port. Identify the dedicated BMC jack by its chassis label when cabling management.',
      {role:'data', connector:'RJ-45', side:'front', x:.82, y:-1.18, span:.052}),
    part('Front power modules', '12 × 3.2 kW hot-swappable PSUs · 6+6',
      'Service the power modules from the front. The incoming AC power is cabled at the rear of the chassis.',
      {role:'power', connector:'Power supply bay', side:'front', count:12, rows:2, x:0, y:.99, span:.93,
        moduleHeight:.10, rowSpacing:.10}),
    part('Rear power inputs', '12 × IEC C20 AC inlets · 6+6',
      'Connect rated power cords from the rack PDUs to the AC inlets. Plan enough capacity for this server’s redundant feed configuration.',
      {role:'power', connector:'IEC C20', count:12, rows:2, x:0, y:1.01, span:.93, rowSpacing:.10}),
    part('Rear cooling modules', '20 × dual-rotor system fans',
      'The rear fan wall exhausts the server’s airflow. Reserve clearance in the hot aisle for cooling and service access.',
      {role:'expansion', connector:'Fan module', count:20, rows:4, x:0, y:-.23, span:.93,
        moduleHeight:.174, rowSpacing:.191}),
  ],
);

function c885(name, accelerator, platform, useCase) {
  return server('ucs-c885a', name, useCase, c885Guide,
    {rackUnits:8, widthInches:17.6, heightInches:13.9, depthInches:31.5}, [
    part('Front data storage', '2 × 1.92 TB U.2 NVMe SSDs included',
      'This fixed configuration includes two front-accessible data drives. The CPU tray has separate M.2 boot storage.',
      {role:'drive', connector:'U.2 NVMe drive', side:'front', count:2, x:-.73, y:-.98, span:.105, moduleHeight:.17}),
    frontFans(12, 3, -.05, .31, .90, .215, .244),
    part('Front peripheral I/O', '2 × USB 2.0 Type-A',
      'Connect supported peripherals under the bezel beside the unit ID and power controls.',
      {role:'console', connector:'USB Type-A', side:'front', count:2, rows:2, x:.95, y:.01, span:.045, rowSpacing:.05}),
    part('Accelerator tray', accelerator,
      'The upper rear tray carries ' + platform + '. These accelerators exchange data inside the chassis. Inter-server GPU traffic uses the east–west Ethernet adapters on the CPU tray below.',
      {role:'expansion', connector:'Accelerator tray', x:0, y:.67, span:.94, moduleHeight:.43}),
    part('East–west GPU fabric', '8 × 400 GbE · NVIDIA ConnectX-7',
      'Cable these eight ports on the CPU tray to the dedicated back-end fabric. This network carries GPU-to-GPU traffic between servers. Follow the switch and adapter optics compatibility lists.',
      {role:'data', connector:'QSFP112', count:8, x:0, y:-.21, span:.35}),
    part('North–south NICs', '2 × dual-port 200 GbE · NVIDIA ConnectX-7',
      'Cable the four front-end Ethernet ports on these two NICs for client, storage, or other traffic with the rest of the data center.',
      {role:'data', connector:'QSFP112', count:4, rows:2, x:.66, y:-.34, span:.19, rowSpacing:.06}),
    hostCopper(.40, -.79),
    dedicatedManagement(-.30, -.79),
    part('Rear peripheral I/O', 'USB 3.2 Gen 1 Type-A and Type-C',
      'Connect supported local peripherals at the control module. Its separate USB-C port is for debugging.',
      {role:'console', connector:'USB Type-A', connectors:['USB Type-C', 'USB Type-A'], count:2, x:-.44, y:-.79, span:.14}),
    part('Rear video', 'Mini DisplayPort',
      'Connect a local monitor with compatible native cabling or an active display adapter.',
      {role:'console', connector:'Mini DisplayPort', x:-.21, y:-.79, span:.06}),
    part('M.2 boot module', '2 × M.2 NVMe boot drives',
      'The CPU tray’s OCP 3.0 module houses boot storage independently of the front-accessible data SSDs.',
      {role:'expansion', connector:'OCP boot module', x:0, y:-.79, span:.17, moduleHeight:.068}),
    part('CPU tray power supplies', '2 × 2.7 kW · 12 V output · 1+1 redundancy',
      'The two outer supplies on the CPU tray power the host tray. Match both AC feeds and power supplies to the chassis requirements.',
      {role:'power', connector:'Power supply bay', count:2, x:0, y:-.75, span:.16, spread:.79, moduleHeight:.13}),
    part('Accelerator power supplies', '6 × 3 kW · 54 V output · N+2 redundancy',
      'The lower row of six supplies serves the accelerator power system. Plan rack PDUs and circuits for both the accelerator and CPU tray power requirements.',
      {role:'power', connector:'Power supply bay', count:6, x:0, y:-1.12, span:.94, moduleHeight:.10}),
  ]);
}

export const ucsAcceleratedHardwareModels = [
  c245,
  c845,
  c880,
  c885('UCSC-885A-M8-H23', '8 × NVIDIA H200 SXM GPUs', 'eight NVIDIA H200 GPUs on an HGX baseboard',
    'Use this 8 RU NVIDIA HGX H200 configuration for multi-server training, fine-tuning, or high-throughput inference. The front-end and GPU fabrics have separate Ethernet adapters.'),
  c885('UCSC-885A-M8-M353', '8 × AMD Instinct MI350X OAM GPUs', 'eight AMD Instinct MI350X GPUs on a universal baseboard',
    'Use this 8 RU AMD Instinct MI350X configuration for dense AI compute. ConnectX-7 adapters provide the dedicated 400 GbE GPU fabric and separate front-end links.'),
];
