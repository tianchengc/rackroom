const guides = 'https://documentation.meraki.com/IoT/MT_-_Sensors/Install_and_Get_Started/';
const datasheets = 'https://documentation.meraki.com/IoT/MT_-_Sensors/Product_Information/MT_Overviews_and_Datasheets/';
const compactSensor = [65.9,117.1,26];
const gateway = 'Compatible MR access point or MV camera';

function part(label, medium, note, connector, role, {side='front',x=0,y=0,span=.25,...geometry}={}) {
  return {
    instruction:[label,medium,note],
    bank:{count:1,connector,role,side,x,y,span,markerScale:.29,...geometry},
  };
}

function status(note='The multicolor LED shows startup, gateway connection and battery state.', geometry={y:.68}) {
  return part('Status light','Multicolor LED',note,'Status LED','indicator',geometry);
}

function gatewayButton(geometry={side:'top',x:.15}) {
  return part('Gateway check button','Momentary button',
    'Wake the sensor and check its Bluetooth Low Energy link to a compatible gateway. The status light shows whether the check succeeded.',
    'Button','button',geometry);
}

function batteries(count, side='rear') {
  return part('Battery compartment',`${count} × AA alkaline`,
    `Replace ${count===1 ? 'the single cell' : 'the cells'} through the battery cover. A recessed factory reset button is in or near the compartment.`,
    'Battery cover','expansion',{side,span:.66});
}

function usbPower(note, geometry={side:'bottom',x:.46}) {
  return part('External DC power','USB-C · 5 V power only',note,'USB-C','power',geometry);
}

const usbAdapter = 'Use the optional MA-PWR-USB regional AC adapter or the MA-PWR-ETH PoE adapter. Both supply power through USB-C.';

function model(name, purpose, source, [width,height,depth], pathStart, parts, {sensorShell=true,pathEnd='Meraki Dashboard'}={}) {
  return {
    parentId:'mt',
    product:{id:name.toLowerCase(),name,purpose,source},
    path:[pathStart,name,gateway,pathEnd],
    interfaces:parts.map(({instruction}) => instruction),
    panel:{faceplate:{
      widthInches:width/25.4,heightInches:height/25.4,depthInches:depth/25.4,
      sensorShell,banks:parts.map(({bank}) => bank),
    }},
  };
}

export const merakiMtModels = [
  model('MT10-HW',
    'Measure ambient temperature and relative humidity in a network closet or equipment room. The sensing elements are built into the body. Readings travel over Bluetooth Low Energy to a compatible access point or smart camera gateway.',
    `${guides}MT10_Installation_Guide_-_Temperature_and_Humidity`,compactSensor,'Room air',[
      part('Temperature and humidity sensor','Built-in air sensor',
        'Mount the unit where it samples representative room air. A warming rack or an air-conditioning outlet can bias the reading.',
        'Sensor vents','vent',{side:'bottom',x:-.42}),
      status(),gatewayButton(),batteries(2),usbPower(usbAdapter),
    ]),
  model('MT11-HW',
    'Measure temperature inside a refrigerator or freezer from a wired probe. Keep the radio and batteries outside the cold compartment, within Bluetooth Low Energy range of the gateway.',
    `${guides}MT11_Installation_Guide_-_Probe_Sensor`,compactSensor,'Wired temperature probe',[
      part('Temperature probe connection','3.5 mm female pigtail · one probe required',
        'Attach a separately sold MA-CBL-TEMP-ME-1 bare-metal probe for quick air-temperature changes or MA-CBL-TEMP-GL-1 glycol-encased probe for a buffered reading closer to stored goods. Both use 10 ft cables and measure −40 to 55 °C.',
        '3.5 mm probe pigtail','sensor',{side:'bottom',x:-.44}),
      status(),gatewayButton(),batteries(2),usbPower(usbAdapter),
    ]),
  model('MT12-HW',
    'Detect water near IT racks, pipe fittings or cooling equipment. The sensor reports a wet or dry state by Bluetooth Low Energy. A separate sensing cable or spot cradle is required.',
    `${guides}MT12_Installation_Guide_-_Water_Detection`,compactSensor,'Leak cable or spot cradle',[
      part('Leak detection connection','Female pigtail · one accessory required',
        'Fit MA-CBL-LEAK-1 to detect water along an 8 ft (2.4 m) cable or MA-CBL-LEAK-2 to monitor a single spot under a fitting. Two MA-CBL-LEAK-1 cables can be joined for 16 ft (4.8 m) of coverage. The braided section senses water.',
        'Leak-sensor pigtail','sensor',{side:'bottom',x:-.44}),
      status(),gatewayButton(),batteries(2),usbPower(usbAdapter),
    ]),
  model('MT14-HW',
    'Monitor indoor temperature, humidity, volatile organic compounds and ambient noise. Add external power to enable fine particulate measurements. The sensor reports over Bluetooth Low Energy.',
    `${guides}MT14_Installation_Guide_-_Indoor_Air_Quality`,[75.4,130,31.6],'Room air and ambient sound',[
      part('Air sampling vents','Temperature, humidity, TVOCs, PM2.5 and ambient noise',
        'Mount upright with the vents facing down and clear of forced air. The PM2.5 sampling fan needs external USB-C power.',
        'Sensor vents','vent',{side:'bottom',x:-.25,span:.70}),
      status(),gatewayButton(),batteries(4),
      usbPower(`${usbAdapter} External power enables particulate sampling and higher-rate sampling modes.`,{side:'right',x:.16}),
    ]),
  model('MT15-HW',
    'Monitor carbon dioxide alongside indoor temperature, humidity, fine particulates, volatile organic compounds and ambient noise. Use the front LED ring to show an air-quality metric in the room.',
    `${datasheets}MT15_Datasheet_-_Indoor_Air_Quality_w%2F%2FCO2`,[125,115,33.5],'Room air and ambient sound',[
      status('The color ring shows the metric selected in Dashboard. It gives room occupants local feedback even without the Dashboard open.',{x:0,y:0,span:.50,indicatorShape:'ring'}),
      part('Air sampling vents','Intakes along both sides',
        'Keep the left and right vents clear. Mount the sensor upright on a wall or with the LED ring facing down on the ceiling.',
        'Sensor vents','vent',{side:'right',span:.70}),
      gatewayButton(),
      part('Power over Ethernet input','RJ-45 · IEEE 802.3af power only',
        'Connect to a compatible PoE switch for power. The sensor sends its readings over Bluetooth Low Energy through a nearby compatible gateway.',
        'RJ-45','power',{side:'bottom',x:.20}),
      usbPower('Use a compatible MA-PWR-USB regional AC adapter as the alternate power source. The MT15 requires external power.',{side:'rear',x:-.37,y:-.54}),
    ]),
  model('MT20-HW',
    'Detect when a door or cabinet moves away from a fixed magnet. The sensor reports open and closed events over Bluetooth Low Energy and can alert on magnet tampering.',
    `${guides}MT20_Installation_Guide_-_Open%2F%2FClose_Detection`,[39.7,81.2,19.5],'Door and frame magnet',[
      part('Door magnet','Separate enclosure · 59.5 × 12 × 13.35 mm',
        'Mount the sensor on the moving leaf and the magnet on the frame, with their marked faces aligned. Cisco specifies at least a 5 mm gap. The included spacers and right-angle bracket accommodate different frames.',
        'Magnet enclosure','accessory',{side:'right',x:0,accessorySizeMm:[12,59.5,13.35]}),
      status(),gatewayButton({side:'top',x:.15}),batteries(1,'left'),
    ]),
  model('MT30-HW',
    'Send a manual event to Meraki Dashboard with a short or long press. Typical automations trigger an alert, send a webhook, capture a camera snapshot or toggle a managed network setting.',
    `${guides}MT30_Installation_Guide_-_Smart_Automation_Button`,compactSensor,'Button press',[
      part('Automation button','Front action button · short or long press',
        'Assign a Dashboard action to each press type. The button sends the event over Bluetooth Low Energy to its gateway and indicates delivery status with its LED.',
        'Action button','button',{span:.63,buttonSize:.17}),
      status('The LED shows when a press is in progress and whether the gateway received it.',{y:.69}),
      batteries(1),usbPower(usbAdapter),
    ],{pathEnd:'Meraki Dashboard automation'}),
  model('MT40-HW',
    'Monitor and switch power to one device inline. The MT40 measures electrical usage and receives on, off or power-cycle commands through a Bluetooth Low Energy gateway.',
    `${guides}MT40_Installation_Guide_-_Smart_Power_Controller`,[161,59.5,40.7],'Upstream AC and downstream device',[
      part('Remote control lockout','Physical selector switch',
        'Switching to locked restores downstream power if it was off and blocks Dashboard switching commands. Unlock it to allow remote on, off and power cycling.',
        'Lockout switch','button',{x:-.35}),
      status('The indicator reports the sensor state and whether downstream power is enabled.',{x:.46,y:.45}),
      gatewayButton({x:.46,y:-.35}),
      part('AC supply inlet','IEC C14 · upstream AC',
        'Connect to the AC source with a correctly rated regional MA-PWR-CORD cable. Cisco specifies 12 A maximum at 100–120 V AC and 10 A at 200–240 V AC.',
        'IEC C14','power',{side:'left',span:.65}),
      part('Switched outlet','IEC C13 · downstream AC',
        'Connect one compatible device using MA-PWR-C14-C15-1 or a correctly rated cord. A Dashboard power cycle turns output off for ten seconds before restoring it.',
        'IEC C13','power',{side:'right',span:.65}),
    ],{sensorShell:false}),
];
