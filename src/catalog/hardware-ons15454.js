const cisco = 'https://www.cisco.com/c/en/us/';
const hardware = `${cisco}td/docs/optical/hardware/15454install/guide/`;
const m2Guide = `${hardware}b-hig-onsinstall.pdf#page=207`;
const m6Guide = `${cisco}products/collateral/optical-networking/ons-15454-m6-multiservice-transport-platform-mstp/data_sheet_c78-601956.html`;
const m12Guide = `${hardware}b-hig-onsinstall.pdf#page=56`;
const legacyCards = `${cisco}td/docs/optical/15000r9_2/dwdm/reference/guide/454d92_ref/454d92_ctrlcard.html`;
const controls = `${cisco}td/docs/optical/r11/dwdm/controlcard-config/guide/b-ons-11-control-card-node-config/b-ons-11-control-card-node-config_chapter_0100.html`;
const controlSheet = `${cisco}products/collateral/optical-networking/ons-15454-series-multiservice-transport-platforms/datasheet-c78-602903.html`;
const legacyRelease = 'Cisco removed support for the M12 shelf and TCC3 card from the DWDM and WSON packages starting with Release 11.1.4.';

const servicePath = ['Client or adjacent line site', 'Installed optical service card', 'DWDM wavelength path', 'Remote line site'];
const controlPath = ['Local terminal or operations LAN', 'Shelf controller', 'Optical service channel', 'Adjacent optical node'];

function part(label, medium, action, connector, placement) {
  return {
    detail: [label, medium, action],
    bank: { connector, role: 'expansion', side: 'front', count: 1, x: 0, ...placement },
  };
}

function exhibit(parentId, pid, name, purpose, source, shape, parts, path) {
  return {
    parentId,
    product: { id: pid.toLowerCase(), name: `Cisco ONS 15454 ${name} · ${pid}`, purpose, source },
    path,
    interfaces: parts.map(({ detail }) => detail),
    panel: { faceplate: { ...shape, banks: parts.map(({ bank }) => bank) } },
  };
}

function shelf(pid, name, purpose, source, shape, parts) {
  return exhibit('ons15454', pid, name, purpose, source, { ...shape, approximateDimensions: true }, parts, servicePath);
}

function bay(label, medium, action, placement) {
  return part(label, medium, action, 'Module bay', placement);
}

const wavelengthCards = 'Install a compatible transponder, muxponder, amplifier, or ROADM card according to the shelf and card compatibility tables. Patch the client or line fiber to the fitted card.';
const m2 = shelf('15454-M2-SA', 'M2 shelf',
  'Recognize the compact ONS 15454 shelf with one controller and two optical service positions. Use the EMS jack on the fitted power module or the controller LAN to reach the node.', m2Guide,
  { rackUnits: 2, widthInches: 17.18, heightInches: 3.46, depthInches: 11.02 }, [
    bay('Service slots 2–3', 'Two horizontal optical card bays', wavelengthCards,
      { count: 2, rows: 2, x: .28, y: .39, span: .60, rowSpacing: .23, moduleHeight: .20 }),
    bay('Controller slot 1', 'Single controller · below the optical service cards',
      'Install one supported controller here. With a compatible node controller fitted, the OSC cages are on that card’s front panel.',
      { x: .28, y: -.24, span: .60, moduleHeight: .20 }),
    bay('Power module', 'One front AC or DC module position',
      'Identify the module and feed type. Some DC modules accept redundant feeds on the same module.',
      { role: 'power', x: -.73, y: -.28, span: .23, moduleHeight: .38 }),
    part('EMS management', '1 × RJ-45 · on the power module face',
      'Use the EMS jack to reach Cisco Transport Controller over the element-management network.',
      'RJ-45', { role: 'management', x: -.78, y: .51, span: .06 }),
    part('Fan tray and LCD', 'Front cooling assembly with shelf status display',
      'Read the slot, port, and status information at the fan tray’s LCD.',
      'Fan module', { x: .28, y: -.89, span: .60, moduleHeight: .105 }),
  ]);

const m6 = shelf('15454-M6-SA', 'M6 shelf',
  'Identify a six-service-slot DWDM shelf with redundant controller and AC or DC power positions. The Optical Service Channel uses the fitted controller.', m6Guide,
  { rackUnits: 6, widthInches: 17.45, heightInches: 10.45, depthInches: 11.02 }, [
    bay('Service slots 2–7', 'Six horizontal optical card bays between the controllers', wavelengthCards,
      { count: 6, rows: 6, x: .10, y: -.23, span: .73, rowSpacing: .102, moduleHeight: .085 }),
    bay('Controller slot 1', 'Horizontal timing and control position above the service cards',
      'A compatible node controller can provide craft LAN and its own optical service channels.',
      { x: .10, y: .68, span: .73, moduleHeight: .085 }),
    bay('Controller slot 8', 'Horizontal timing and control position below the service cards',
      'Use a supported active/standby combination. Check that the fitted controllers and OSC framing are compatible with the running release.',
      { x: .10, y: -1.15, span: .73, moduleHeight: .085 }),
    bay('External Connection Unit', 'ECU or ECU2 · front shelf interfaces',
      'Use the EMS jack for management, the craft connection for terminal access, and the multishelf ports for supported shelf connections. BITS carries the external timing reference.',
      { x: -.69, y: 1.04, span: .20, moduleHeight: .11 }),
    part('Shelf LCD', 'Local slot, port, and status display in the top section',
      'Use the LCD readout to identify equipment and corroborate shelf status in Cisco Transport Controller.',
      'Status LCD', { role: 'indicator', x: .53, y: 1.04, span: .21 }),
    bay('Power slot A', 'First front AC or DC module position',
      'Match the incoming feed to the fitted power supply and check the supported load.',
      { role: 'power', x: -.23, y: 1.04, span: .17, moduleHeight: .11 }),
    bay('Power slot B', 'Second front AC or DC module position',
      'Use the second compatible supply with its own power feed for redundancy.',
      { role: 'power', x: .13, y: 1.04, span: .17, moduleHeight: .11 }),
    part('Fan tray', 'Front serviceable shelf cooling',
      'Identify the fan tray separately from the power modules and keep the shelf airflow path clear.',
      'Fan module', { x: -.80, y: -.23, span: .11, moduleHeight: .76 }),
    part('Air filter and fiber guide', 'Vertical service strip on the right side of the card cage',
      'Follow the faceplate fibers into the cable guide. The adjacent replaceable filter belongs to the airflow path.',
      'Filter access', { x: .94, y: -.23, span: .065, moduleHeight: .76 }),
  ]);

const m12 = shelf('15454-SA-HD', 'M12 ANSI shelf',
  `Inspect the legacy high-density ANSI shelf with twelve optical service positions and separate timing and control slots. ${legacyRelease}`, m12Guide,
  { widthInches: 17.6, heightInches: 18.5, depthInches: 12 }, [
    bay('Service slots 1–6', 'Six left optical service card positions', wavelengthCards,
      { count: 6, x: -.61, y: .09, span: .30, moduleHeight: .72 }),
    bay('Centre common equipment slots 7–11', 'TCC 7 and 11 · positions 8–10 depend on the fitted equipment',
      'Use slots 7 and 11 for the supported timing and control pair. In DWDM layouts, slot 9 can hold an AIC-I and slots 8 and 10 can be used by an OSCM when the card plan supports it.',
      { count: 5, x: 0, y: .09, span: .25, moduleHeight: .72 }),
    bay('Service slots 12–17', 'Six right optical service card positions', wavelengthCards,
      { count: 6, x: .61, y: .09, span: .30, moduleHeight: .72 }),
    part('Cooling and fiber guide', 'Front fan tray below the card cage',
      'The installed fan tray cools the shelf. Route the optical jumpers through the front fiber guide.',
      'Fan module', { x: 0, y: -.97, span: .82, moduleHeight: .12 }),
    part('Rear alarm, timing and craft terminals', 'ANSI backplane · LAN, BITS, craft and alarm connections',
      'Use the ANSI wiring schedule for the rear management and alarm terminals. The controller also provides front craft access.',
      'Backplane terminal area', { side: 'rear', role: 'management', x: 0, y: -.43, span: .40 }),
    part('Rear DC feeds A and B', 'Protected −48 V nominal DC terminals',
      'Identify the feeds and the external fuse and alarm panel. Power enters at the protected rear terminals.',
      'DC terminal block', { side: 'rear', role: 'power', count: 2, x: .70, y: .52, span: .20 }),
  ]);

const legacyCardShape = { widthInches: .92, heightInches: 12.65, depthInches: 9.25, standaloneModule: true };
const modernCardShape = { widthInches: 12.65, heightInches: .92, depthInches: 9.25, standaloneModule: true };

function controller(pid, name, purpose, source, shape, parts, path = controlPath) {
  return exhibit('ons15454-control-cards', pid, name, purpose, source, shape, parts, path);
}

function nodeController(pid, name, purpose, source, oc3) {
  return controller(pid, name, purpose, source, modernCardShape, [
    part('Controller state', 'Front active, standby and fault indicators',
      'Compare the card status with the Cisco Transport Controller shelf view.',
      'Status LED', { role: 'indicator', count: 3, x: -.77, span: .17 }),
    ...(oc3 ? [part('Local craft serial', 'DB-9 · RS-232',
      'Connect a local craft terminal to the active controller of the node. The craft port is separate from LAN and optical service traffic.',
      'DB-9', { role: 'console', x: -.48, span: .10 })] : []),
    part('Local management LAN', 'RJ-45 Ethernet · Cisco Transport Controller access',
      'Use the copper LAN for local access. Shelf EMS and OSC have separate connection paths.',
      'RJ-45', { role: 'management', x: -.21, span: .10 }),
    part(oc3 ? 'SFP1 · primary OSC' : 'OSC 1', oc3 ? 'SFP · OC-3/STM-1 or Fast/Gigabit Ethernet' : 'SFP · Fast/Gigabit Ethernet',
      oc3 ? 'Use a supported optic and match OSC framing to the adjacent node. The OSC guide calls this cage SFP-0. CTC uses PPM port 1 for OC-3 provisioning.'
        : 'Use a supported FE or GE optic and match framing at the adjacent node. Before migrating from an OC-3 controller, reprovision the span for an Ethernet OSC.',
      'SFP', { role: 'management', x: .13, span: .105 }),
    part(oc3 ? 'SFP2 · secondary OSC' : 'OSC 2', 'SFP · Fast/Gigabit Ethernet',
      'The OSC carries supervisory traffic between optical nodes. Choose the supported transport and optics at both endpoints.',
      'SFP', { role: 'management', x: .35, span: .105 }),
    part('Shelf backplane connection', 'Control position and card seating',
      'Use slot 1 in the M2, or slots 1 and 8 in the M6 for redundant control. The shelf connector is internal.',
      'Backplane connector', { side: 'rear', x: .35, span: .34, moduleHeight: .54 }),
  ]);
}

const tcc3 = controller('15454-TCC3-K9', 'TCC3 controller',
  `Recognize timing, control, and local craft access on this legacy ONS 15454 ANSI card. ${legacyRelease}`, legacyCards, legacyCardShape, [
    part('Controller state', 'Front active, standby and service indicators',
      'Check the controller role and alarms against the chassis inventory.',
      'Status LED', { role: 'indicator', count: 2, rows: 2, y: .74, rowSpacing: .07, span: .62 }),
    part('Local craft serial', 'DB-9 · RS-232', 'Use the active card’s craft port for serial access to the node.',
      'DB-9', { role: 'console', y: .16, span: .85 }),
    part('Local management LAN', 'RJ-45 Ethernet · Cisco Transport Controller access',
      'Use the LAN jack for node management. On this chassis a separate optical card terminates the OSC.',
      'RJ-45', { role: 'management', y: -.15, span: .80 }),
    part('Shelf backplane connection', 'M12 timing and control slots 7 or 11',
      'The two controller bays provide active/standby control and seat against the shelf backplane.',
      'Backplane connector', { side: 'rear', span: .77, moduleHeight: .64 }),
  ], ['Local terminal or management LAN', 'TCC3 shelf controller', 'Chassis backplane', 'Separate OSC or line equipment']);

export const ons15454HardwareModels = [
  m2, m6, m12,
  nodeController('15454-M-TNC-K9', 'TNC controller',
    'Use the Transport Node Controller for system management, system timing and two optical service channel cages on a compatible M2 or M6.', controlSheet, true),
  nodeController('15454-M-TNCE-K9', 'TNCE controller',
    'Use the enhanced Transport Node Controller for system management and OSC handling. In a mixed legacy span, place OC-3 framing on the first cage.', controlSheet, true),
  nodeController('NCS2K-TNCS-2-K9', 'TNCS-2 controller',
    'Use this second-generation controller with compatible M2 and M6 configurations on Release 11.0 or later. Both OSC cages support FE or GE.', controls, false),
  tcc3,
];
