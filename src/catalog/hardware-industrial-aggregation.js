const ir8140Guide = 'https://www.cisco.com/c/en/us/td/docs/IIOT/routers/ir8140/hw-install-guide/b-ir8140h-hig/m-description.html';
const ir8340Guide = 'https://www.cisco.com/c/en/us/td/docs/routers/ir8340/hardware/installation/b-ir8340-hig/m_intro.html';

function part(label, detail, note, connector, geometry) {
  return {
    entry:[label,detail,note],
    bank:{connector,role:'data',side:'front',count:1,...geometry},
  };
}

function model(parentId,name,purpose,source,dimensions,parts) {
  return {
    parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    interfaces:parts.map(({entry})=>entry),
    panel:{faceplate:{...dimensions,banks:parts.map(({bank})=>bank)}},
  };
}

function outdoorRouter(poe) {
  const name = poe ? 'IR8140H-P-K9' : 'IR8140H-K9';
  return model('ir8100',name,
    'Backhaul a utility field network from a weather-sealed, pole-mounted enclosure. ' +
      (poe ? 'The copper Ethernet interface can also power an attached device.' : 'Use the auxiliary DC output for a compatible external device.'),
    ir8140Guide,{heightInches:13.4,widthInches:9.4,depthInches:9.9,mounting:'Pole mount'},[
      part('Copper Ethernet','1 × RJ-45 · 10/100/1000 Mbps · Gi0/0/0' + (poe ? ' · PoE up to 15 W' : ''),
        'Connect a copper field device or a backhaul link through the PG13 cable gland.' +
          (poe ? ' Choose between PoE on this port and the auxiliary DC output.' : ''),
        'RJ-45',{side:'bottom',x:-.57,y:.20,span:.12}),
      part('Optical Ethernet','1 × SFP · up to 1 GbE · Gi0/0/1',
        'Connect a fiber backhaul using a supported SFP and the weather-sealing SFP adapter kit. This is a second Ethernet interface.',
        'SFP',{side:'bottom',x:-.57,y:-.12,span:.12}),
      part('Alarm I/O','Micro-Fit 4-pin · two alarm channels',
        'Use the alarm connection for field monitoring through a sealed cable gland. The two channels have separate input/output contacts and a common connection.',
        'Micro-Fit',{role:'alarm',side:'bottom',x:-.57,y:.52,span:.12}),
      part('Local serial console','RJ-45 console behind the M42 plug',
        'Use a serial console cable to reach the local CLI. The console and reset control are behind the same service plug.',
        'RJ-45',{role:'console',side:'bottom',x:-.57,y:-.53,span:.115}),
      part('Optional SSD access','mSATA storage position on the CPU module',
        'Fit a supported storage module if the application requires one.',
        'mSATA',{role:'storage',side:'bottom',x:-.27,y:-.55,span:.12}),
      part('AC power input','Keyed 7/8-inch circular three-pin inlet · 100–240 V AC',
        'The AC inlet supplies the mandatory 60 W power module mounted on the back of the enclosure.',
        'Circular AC',{role:'power',side:'bottom',x:.08,y:.72,span:.13}),
      part('Auxiliary DC output','12 V DC · up to 1 A · Micro-Fit 4-pin',
        'Use the sealed auxiliary output to power a compatible external device.' +
          (poe ? ' This output is available only when Ethernet PoE is idle.' : ''),
        'Micro-Fit',{role:'power',side:'bottom',x:.12,y:.36,span:.12}),
      part('UIM slot 1','Down-facing universal interface module bay',
        'Commonly used for a Wi-SUN field-area radio module and its antenna. Keep the cover fitted when the bay is empty.',
        'UIM',{role:'expansion',side:'bottom',x:.57,y:-.38,span:.28,moduleHeight:.42}),
      part('UIM slot 2','Up-facing universal interface module bay',
        'Fit a supported radio module for the selected slot. Its antennas connect to that module. Use the sealed cover when the slot is empty.',
        'UIM',{role:'expansion',side:'top',x:-.67,y:-.05,span:.30,moduleHeight:.46}),
      part('UIM slot 3','Up-facing universal interface module bay',
        'Verify the supported module combination for this chassis. Use the sealed cover when the slot is empty.',
        'UIM',{role:'expansion',side:'top',x:.67,y:-.05,span:.30,moduleHeight:.46}),
      part('GNSS location and time','Onboard GNSS receiver · factory antenna',
        'The fixed antenna feeds timing and location information to the router. Cellular and Wi-SUN use antennas attached to their radio modules.',
        'GNSS puck',{role:'antenna',side:'top',x:0,y:.31,span:.12}),
      part('Battery compartment','0–3 optional 4 Ah backup batteries',
        'Install approved batteries under the sealed cover when the field site needs the router to keep operating during AC loss.',
        'Battery compartment',{role:'expansion',x:-.13,y:.03,span:.66,moduleHeight:.69}),
      part('Required AC supply','60 W AC power module · rear-mounted',
        'This module takes power from the underside AC inlet. The 12 V DC output supplies an external device.',
        'Power supply module',{role:'expansion',side:'rear',x:0,y:.04,span:.55,moduleHeight:.63}),
    ]);
}

function combo(count,network,connector,x,y,span) {
  const optical = connector==='SFP';
  return part(network + ' combo ' + (optical ? 'optical cages' : 'copper jacks'),
    count + ' × ' + (optical ? '100/1000 Mbps SFP' : '10/100/1000 Mbps RJ-45'),
    'Each combo interface shares one port number between the copper and SFP sockets in the same column. Only one medium forwards at a time.',
    connector,{count,x,y,span});
}

const ir8340 = model('ir8300','IR8340-K9',
  'Aggregate industrial Ethernet and WAN traffic in a fanless 2 RU router. Add optional serial, cellular, or dedicated timing hardware as the substation design requires.',
  ir8340Guide,{rackUnits:2,heightInches:3.5,widthInches:17.25,depthInches:15},[
    part('Powered copper LAN','4 × RJ-45 · 10/100/1000 Mbps · Gi0/1/0–3',
      'Use these ports for Ethernet devices that need PoE. Gi0/1/0–1 also support Cisco UPOE. Gi0/1/2–3 support up to PoE+. Size the shared power budget for the installed supply.',
      'RJ-45',{count:4,rows:2,x:-.82,y:.59,span:.15}),
    combo(4,'LAN','SFP',-.54,.90,.26),
    combo(4,'LAN','RJ-45',-.54,.37,.26),
    part('Dedicated optical LAN','4 × SFP · 100/1000 Mbps',
      'Connect a fiber link to another industrial switch or a field device using a supported SFP.',
      'SFP',{count:4,x:-.23,y:.70,span:.23}),
    combo(2,'WAN','SFP',.08,.90,.15),
    combo(2,'WAN','RJ-45',.08,.37,.15),
    part('Timing module bay','Optional IRM-TIMING-MOD',
      'The optional module adds an SMA GNSS antenna input, two mini-BNC IRIG-B interfaces, and a dedicated RJ-45 Time of Day and 1 PPS interface. Use the Ethernet WAN ports for supported PTP and SyncE profiles.',
      'Timing module',{role:'expansion',x:.66,y:.63,span:.22,moduleHeight:.27}),
    part('Network interface module bays','2 × single-wide IRM-NIM bays',
      'Add compatible T1/E1 or RS-232 modules for legacy utility communications. The base router shows both bays covered.',
      'IRM-NIM',{role:'expansion',count:2,x:-.61,y:-.54,span:.36,moduleHeight:.35}),
    part('Cellular module bays','2 × Pluggable Interface Module bays',
      'Add supported LTE or 5G modules when the WAN design needs cellular. Connect the appropriate antennas to each installed module.',
      'PIM',{role:'expansion',count:2,x:.04,y:-.57,span:.22,moduleHeight:.32}),
    part('Local serial console','RJ-45 · RS-232',
      'Use a compatible serial console cable for setup or recovery.',
      'RJ-45',{role:'console',x:.34,y:-.67,span:.06}),
    part('Alarm I/O','1 × RJ-45 · two dry-contact inputs and one relay output',
      'Connect field sensors or a status alarm circuit here. This modular jack carries discrete alarm signals.',
      'RJ-45',{role:'alarm',x:.33,y:-.15,span:.06}),
    part('USB service port','USB Type-A · USB 2.0',
      'Use supported removable media for image and file operations.',
      'USB-A',{role:'storage',x:.46,y:-.67,span:.062}),
    part('Optional SSD slot','mSATA module slot',
      'Fit a supported industrial SSD when local application or data storage is required.',
      'mSATA',{role:'expansion',x:.35,y:.71,span:.11,moduleHeight:.20}),
    part('SD card slot','Removable SD storage',
      'Use a supported SD flash card for file and image storage.',
      'SD card',{role:'storage',x:.67,y:.14,span:.085}),
    part('Power input terminal','Covered screw terminals for PSU 1 and PSU 2',
      'Each feed connects to the terminals for the installed supply type. Cisco lists 150 W low-voltage DC, 150 W high-voltage AC/DC, and 250 W high-voltage AC/DC options.',
      'Terminal block',{role:'power',count:2,x:.75,y:-.57,span:.23}),
    part('Rear power module bays','2 × removable supply positions · 1 or 2 supplies supported',
      'Fit the required AC/DC or DC modules from the power-supply side. For redundancy, use separate feeds connected at the cable-side terminal block.',
      'Power supply bay',{role:'expansion',side:'rear',count:2,x:-.04,span:.76,moduleHeight:.73}),
  ]);

export const industrialAggregationModels = [outdoorRouter(false),outdoorRouter(true),ir8340];
