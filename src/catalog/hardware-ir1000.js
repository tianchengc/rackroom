const ir1000Sheet = 'https://www.cisco.com/site/us/en/products/collateral/networking/industrial-routers-gateways/ir1000-rugged-series-secure-routers-ds.html';

function part(label,detail,note,connector,geometry) {
  return {
    entry:[label,detail,note],
    bank:{connector,role:'data',side:'front',count:1,...geometry},
  };
}

const frontPanel = [
  part('Gigabit Ethernet ports','2 × RJ-45 · 10/100/1000 Mbps · Gi0/0/0–1',
    'Use either port for a local Ethernet device or a wired uplink. Configure routed Layer 3 operation or Layer 2 switching to match the site design.',
    'RJ-45',{count:2,x:-.65,y:-.43,span:.29}),
  part('Field serial port','1 × RJ-45 · RS-232 or RS-485 · Async0/2/0',
    'Connect a compatible serial controller or remote terminal unit. Match the line mode, pinout, and cabling to the field device.',
    'RJ-45',{role:'serial',x:-.20,y:-.43,span:.14}),
  part('Local console','1 × USB-C console',
    'Use this USB serial connection for local IOS XE setup or recovery.',
    'USB-C',{role:'console',x:.10,y:-.43,span:.11}),
  part('USB host port','1 × USB-C · USB 2.0',
    'Use supported USB storage or connect to a peer router’s USB console for out-of-band access.',
    'USB-C',{role:'peripheral',x:.57,y:-.43,span:.11}),
  part('DC power and digital I/O','Shared 4-pin terminal · 12–24 V DC nominal',
    'Connect the specified external DC supply. The same terminal block carries one configurable digital input or output and its return for field signaling.',
    'Terminal block',{role:'power',x:-.67,y:.49,span:.25}),
  part('Cellular module bay','1 × Pluggable Interface Module slot',
    'Add a supported LTE, 5G RedCap, or 5G module for cellular WAN. Antenna, GNSS, and SIM connections depend on the installed module.',
    'PIM',{role:'expansion',x:.53,y:.45,span:.37,moduleHeight:.34}),
  part('Reset control','Recessed front-panel button',
    'Use the documented power-on reset procedure to restore factory configuration when required.',
    'Reset button',{role:'button',x:.83,y:-.43,span:.044}),
];

function model(name,purpose) {
  return {
    parentId:'ir1000',
    product:{id:name.toLowerCase(),name,purpose,source:ir1000Sheet},
    interfaces:frontPanel.map(({entry})=>entry),
    panel:{faceplate:{
      heightInches:1.5,widthInches:5.22,depthInches:4.93,mounting:'DIN rail',
      banks:frontPanel.map(({bank})=>bank),
    }},
  };
}

export const ir1000Models = [
  model('IR1001-G2','Backhaul sensors and controllers from a compact field cabinet using two Gigabit Ethernet ports, industrial serial, and an optional cellular uplink.'),
  model('IR1005-G2','Backhaul sensors and controllers and host IOx applications locally. This 8 GB model uses the same wired interfaces and cellular module bay as the IR1001-G2.'),
];
