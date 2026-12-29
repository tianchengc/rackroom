const installation = 'https://www.cisco.com/c/en/us/td/docs/routers/ncs4000/16_slot/hig/guide/b-ncs4000-hig/';
const dataSheets = 'https://www.cisco.com/c/en/us/products/collateral/optical-networking/network-convergence-system-4000-series/';
const otnData = dataSheets + 'data_sheet_c78-729398.html';
const universalData = dataSheets + 'datasheet-c78-736495.html';
const chassisPath = ['Ethernet, SONET/SDH or OTN client', 'Ingress service card', 'Internal cross-connect fabric', 'Egress service card', 'Client or engineered DWDM span'];

function part(name, medium, note, connector, placement) {
  return {
    detail: [name, medium, note],
    bank: { side: 'front', role: 'expansion', count: 1, x: 0, connector, ...placement },
  };
}

function exhibit(parentId, pid, purpose, source, dimensions, parts, path = chassisPath) {
  return {
    parentId,
    product: { id: pid.toLowerCase(), name: 'Cisco ' + pid, purpose, source },
    path,
    interfaces: parts.map(({ detail }) => detail),
    panel: { faceplate: { ...dimensions, banks: parts.map(({ bank }) => bank) } },
  };
}

function lineSlots(first, count, placement) {
  const label = 'LC' + first + '–LC' + (first + count - 1);
  return part('Line card slots ' + label, count + ' vertical service card positions',
    'Optical client and line circuits enter through the installed service cards. Check the slot symbol, supported card, and optic before planning a circuit.',
    'Line-card bay', { count, ...placement });
}

function routeProcessor(number, location, placement) {
  return part('Route processor ' + number, 'RP' + number + ' · ' + location,
    'The route processor controls the shelf, monitors alarms and fans, and runs IOS XR. Service staff reach the installed RP through its RJ-45 console or management LAN ports.',
    'Route processor bay', placement);
}

function fabricSlots(pair, count, note, placement) {
  return part('Fabric card slots ' + pair, count + ' dedicated cross-connect positions', note +
    ' Traffic crosses the internal fabric from ingress to egress line card. An OTN service can reach a separate WDM card through the backplane.',
    'Fabric card bay', { count, ...placement });
}

function craftAndControl(small) {
  return part('Craft panel and external connection unit', small ? 'Front craft panel and ECU' : 'Front craft panel and ECU or ECU2',
    'Use the craft panel to inspect shelf status and alarms. The ECU connects electrical shelf I/O to the route processors.' +
    (small ? '' : ' An installed ECU2 adds four timing expansion connections for phase synchronization across supported multichassis configurations.'),
    'Craft panel and ECU', { y: small ? .76 : .94, span: .9, moduleHeight: small ? .09 : .065 });
}

function cooling(label, medium, note, placement) {
  return part(label, medium, note, 'Fan module', placement);
}

function chassisPower(dc, small) {
  const supply = dc ? 'DC' : 'AC';
  const y = small ? 1.10 : 1.12;
  return [
    part('Power shelves PS0 and PS1', '2 front ' + supply + ' trays · up to 4 modules per tray',
      'PS0 is above PS1. Each tray has positions PM0–PM3 and can power the chassis with the required population. Feed connections are on the rear.',
      'Power supply bay', { role: 'power', count: 8, rows: 2, y, span: .87, rowSpacing: small ? .064 : .047, moduleHeight: small ? .053 : .040 }),
    part(supply + ' feed connections', dc ? 'Rear terminal blocks · −48 or −60 V DC nominal' : 'Rear AC inlets · 200–240 V AC nominal',
      dc ? 'The DC power trays terminate the source and return connections for their modules. This view shows the standard rear-fed chassis.'
        : 'Each AC shelf has four dedicated inputs. Trace the circuit to the corresponding module and shelf in the redundancy plan.',
      dc ? 'Terminal block' : 'AC inlet', { side: 'rear', role: 'power', count: 8, rows: 2, y, span: .85,
        rowSpacing: small ? .056 : .045, moduleHeight: small ? .044 : .032 }),
  ];
}

function cage4009() {
  const verticalSlots = { y: -.20, moduleHeight: .355 };
  return [
    routeProcessor(0, 'left end of card cage', { ...verticalSlots, x: -.86, span: .074 }),
    lineSlots(0, 9, { ...verticalSlots, span: .73 }),
    routeProcessor(1, 'right end of card cage', { ...verticalSlots, x: .86, span: .074 }),
    part('Front intake and filter', 'Removable grille above the fabric card slots',
      'Front intake supplies the card cage. Inspect the fabric positions beneath this grille.',
      'Air intake grille', { y: -1.02, span: .91, moduleHeight: .15, covers: 'fabric' }),
    fabricSlots('FC0–FC3', 4, 'Removing the front air filter provides service access to the four positions.',
      { y: -1.02, span: .87, moduleHeight: .15, layer: 'fabric' }),
    cooling('Front fan tray', 'One tray · six axial fans', 'The tray beneath the craft panel pulls air through the card cage to the rear.',
      { y: .54, span: .87, moduleHeight: .080 }),
    part('Fiber management shelf', 'Front guide above the card cage', 'Route client and line fibers to the appropriate pluggable optics.',
      'Fiber guide', { y: .34, span: .92, moduleHeight: .048 }),
  ];
}

function cage4016(lower) {
  const shelf = lower ? 'lower' : 'upper';
  const layout = { y: lower ? -.634 : .344, moduleHeight: .248 };
  const first = lower ? 8 : 0;
  return [
    lineSlots(first, 4, { ...layout, x: -.60, span: .325 }),
    fabricSlots(lower ? 'FC2–FC3' : 'FC0–FC1', 2, 'These fabric slots sit between the line card groups in the ' + shelf + ' cage.',
      { ...layout, x: -.09, span: .161 }),
    lineSlots(first + 4, 4, { ...layout, x: .43, span: .325 }),
    routeProcessor(lower ? 1 : 0, 'right end of ' + shelf + ' cage', { ...layout, x: .86, span: .075 }),
    part(shelf === 'upper' ? 'Upper fiber management shelf' : 'Lower fiber management shelf', 'Front guides at card-cage edge',
      lower ? 'Bottom-cage cards are inserted upside down compared with the top cage. Follow the actual connector labels when tracing fibers.'
        : 'Route fibers from the upper cage through the guide above its service slots.',
      'Fiber guide', { y: lower ? -1.01 : .71, span: .92, moduleHeight: lower ? .038 : .028 }),
  ];
}

function chassis(number, dc) {
  const small = number === 4009;
  const slots = small ? 9 : 16;
  const rus = small ? 15 : 24;
  const cooling4016 = [
    cooling('Front upper fan tray', 'Fan tray 0 · six axial fans', 'Cools the upper cage using air drawn from the central intake.',
      { y: .815, span: .87, moduleHeight: .05 }),
    cooling('Front lower fan tray', 'Fan tray 1 · six axial fans', 'Cools the lower cage using air drawn from the central intake.',
      { y: -1.128, span: .87, moduleHeight: .051 }),
    part('Central intake and filters', 'Two independent filters behind the grille', 'The upper and lower card cages have separate filters at the central air inlet.',
      'Air intake grille', { y: -.143, span: .88, moduleHeight: .097 }),
  ];
  const outlets = [
    part('Upper rear air outlet', 'Exhaust behind the craft panel', 'Follow the front-to-rear cooling path when selecting the rack location.',
      'Air outlet grille', { side: 'rear', y: small ? .75 : .92, span: .91, moduleHeight: .080 }),
  ];
  if (!small) outlets.push(part('Lower rear air outlet', 'Exhaust below the lower fan tray',
    'The lower cage has a separate rear exhaust.', 'Air outlet grille', { side: 'rear', y: -1.15, span: .91, moduleHeight: .057 }));

  return exhibit('ncs4000', 'NCS' + number + '-SA-' + (dc ? 'DC' : 'AC'),
    'Cross-connect optical transport and packet services with ' + slots + ' service slots and up to ' + (small ? '3.6' : '6.4') + ' Tb/s per chassis.',
    installation + 'ncs' + number + '-chassis-overview.html',
    { rackUnits: rus, widthInches: 18.5, heightInches: small ? 26.25 : 42, depthInches: dc ? 17.73 : 19.05 }, [
      ...(small ? cage4009() : [...cage4016(false), ...cage4016(true), ...cooling4016]),
      craftAndControl(small), ...chassisPower(dc, small), ...outlets,
    ]);
}

function optics(name, medium, note, connector, placement) {
  return part(name, medium, note, connector, { role: 'data', ...placement });
}

function lineCard(pid, purpose, source, front, path, approximateDimensions = false) {
  const chassisConnector = part('Internal chassis mating connector', 'One NCS 4000 line-card slot · electrical backplane',
    'The card receives chassis power and exchanges traffic with the fabric through its internal connection. Service fibers attach to the front optics.',
    'Chassis mating area', { side: 'rear', span: .88, moduleHeight: .63, markerScale: .53 });
  return exhibit('ncs4000-line-cards', pid, purpose, source, {
    widthInches: 10, heightInches: 1.55, depthInches: 12.5, standaloneModule: true, approximateDimensions,
    mounting: 'NCS 4000 line card shown flat',
  }, [...front, chassisConnector], path);
}

const otnPath = ['Client device', 'Qualified client transceiver', 'OTN mapping', 'Chassis cross-connect fabric', 'Egress line card'];

const lowRate = lineCard('NCS4K-24LR-O-S', 'Aggregate lower-rate Ethernet, SONET/SDH and OTN client circuits onto the NCS 4000 cross-connect.', otnData, [
  optics('24 low-rate client ports', 'SFP cages · four SFP+ positions',
    'The six groups of four cages support up to 24 × 1 GbE or 16 × OC-48, STM-16 or OTU1. Ports 10, 11, 22 and 23 also support qualified SFP+ modes for up to four 10 GbE, OC-192 or OTU2 interfaces. Check the shared datapath rules before mixing rates.',
    'SFP/SFP+', { count: 24, rows: 2, rowSpacing: .34, span: .80, markerScale: .53 }),
], otnPath);

const twoCpak = lineCard('NCS4K-2H-O-K', 'Terminate two 100 GbE or OTU4 optical circuits and switch their OTN containers through the chassis fabric.', otnData, [
  optics('Two 100G OTN optical ports', '2 × CPAK · 100 GbE or OTU4',
    'Either cage supports qualified CPAK modules for 100 GbE or OTU4. Ethernet can be mapped into ODU4; an OTU4 handoff can carry multiplexed ODU services. Dedicated coherent wavelengths use a WDM line card.',
    'CPAK', { count: 2, x: .02, spread: .43, span: .71, markerScale: .53 }),
], otnPath);

const universal = lineCard('NCS4K-4H-OPW-QC2', 'Combine packet and OTN services with up to two coherent DWDM carriers on a single 400 Gb/s universal line card.', universalData, [
  optics('Client ports 0, 1, 5 and 6', '4 × QSFP28/QSFP+ · 100G or lower-rate modes',
    'Use qualified QSFP28 optics for 100 GbE or OTU4. Supported QSFP+ modules can run lower-rate Ethernet or OTN modes. Check port, optic, IOS XR, and bandwidth compatibility for the planned mix.',
    'QSFP28', { count: 4, rows: 2, x: -.65, rowSpacing: .33, span: .177, markerScale: .48 }),
  optics('Other client ports', '6 × QSFP+ · 40G or supported 4 × 10G',
    'Use the supported breakout or OTU3-family mode for lower-rate client circuits. The combined client modes share the card capacity.',
    'QSFP+', { count: 6, rows: 2, x: -.16, rowSpacing: .33, span: .265, markerScale: .48 }),
  optics('DWDM line ports 10 and 11', '2 × CFP2-ACO · coherent DWDM',
    'Select a supported coherent pluggable and engineered wavelength. The two ports can carry independent optical carriers or combine two 200 Gb/s carriers for a dual-wavelength 400 Gb/s service. Check chassis operating limits and the matching optical path.',
    'CFP2-ACO', { role: 'uplink', count: 2, x: .53, span: .365, markerScale: .52 }),
], ['Client router or OTN equipment', 'QSFP client modes', 'OTN or packet switching', 'Coherent CFP2 line interfaces', 'Engineered DWDM span'], true);

export const ncs4000HardwareModels = [
  chassis(4009, false), chassis(4009, true), chassis(4016, false), chassis(4016, true), lowRate, twoCpak, universal,
];
