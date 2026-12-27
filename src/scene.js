import * as T from 'three';

export function createScene({ host, onPort, onView, onNotice }) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x243849);
  scene.fog = new T.Fog(0x243849, 9, 24);
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
  renderer.setClearColor(0x243849);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', '3D lab. Use WASD to move, drag to look, and E to inspect Rack A01 nearby.');
  host.prepend(canvas);

  const camera = new T.PerspectiveCamera(54, 1, 0.04, 38);
  const start = new T.Vector3(2.6, 1.66, 5.4);
  const cameraRotation = new T.Euler(0, 0, 0, 'YXZ');
  const materials = new Map();
  function material(color, metalness = 0) {
    const key = color + ':' + metalness;
    if (!materials.has(key)) materials.set(key, new T.MeshStandardMaterial({ color, metalness, roughness: .64 }));
    return materials.get(key);
  }
  function box(parent, x, y, z, w, h, d, color, metalness) {
    const mesh = new T.Mesh(new T.BoxGeometry(w,h,d), material(color, metalness));
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }
  function label(parent, value, x, y, z, w, h, ink = '#d7e8f5', back = '#182530') {
    const picture = document.createElement('canvas');
    picture.width = 512;
    picture.height = Math.max(64, Math.round(512 * h / w));
    const ctx = picture.getContext('2d');
    ctx.fillStyle = back;
    ctx.fillRect(0,0,picture.width,picture.height);
    ctx.font = '650 ' + Math.min(picture.height * .64, 480 / (value.length * .61)) + 'px monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillStyle = ink;
    ctx.fillText(value,256,picture.height/2);
    const tex = new T.CanvasTexture(picture);
    tex.colorSpace = T.SRGBColorSpace;
    const mesh = new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}));
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }
  function strip(x,y,z,w,h,d,color) {
    const mesh = new T.Mesh(new T.BoxGeometry(w,h,d), new T.MeshBasicMaterial({color}));
    mesh.position.set(x,y,z);
    scene.add(mesh);
  }

  scene.add(new T.HemisphereLight(0xcce5ff, 0x465166, 2.05));
  const keyLight = new T.DirectionalLight(0xd9ebff, 3);
  keyLight.position.set(1,5,5);
  scene.add(keyLight);
  const sideLight = new T.DirectionalLight(0x7bb8ef, 1.25);
  sideLight.position.set(-6,3,-2);
  scene.add(sideLight);
  box(scene,0,-.1,2,16,.2,16,0x34434e);
  const tiles = new T.GridHelper(16,16,0x5f717d,0x495a65);
  tiles.position.set(0,.004,2);
  scene.add(tiles);
  box(scene,0,2,-3.4,16,4,.2,0x334454);
  box(scene,-7.1,2,2,.15,4,12,0x3a4b5a);
  box(scene,7.1,2,2,.15,4,12,0x3a4b5a);
  box(scene,0,3.95,2,15,.16,12,0x25323d);
  for (let x = -6; x <= 6; x += 3) {
    box(scene,x,2,-3.24,.12,4,.13,0x223241);
    box(scene,x,3.8,2,.19,.2,12,0x293845);
    strip(x+.55,3.81,2,.15,.025,8.5,0xd1ecff);
  }
  box(scene,0,.12,-3.24,14,.24,.15,0x1b252d);
  for (const x of [-1.06,1.06]) {
    box(scene,x,.012,2.09,.055,.016,3.1,0xd39548);
  }
  for (let n = 0; n < 8; n++) {
    box(scene,-1 + n*.273,.012,3.66,.14,.013,.063,0xd39548);
  }

  function rack(x, z, name, active = false) {
    const root = new T.Group();
    root.position.set(x,0,z);
    scene.add(root);
    box(root,0,.055,0,1.82,.11,1.43,0x17222b);
    box(root,0,2.82,0,1.84,.15,1.43,0x3e5365,.28);
    box(root,0,1.42,-.67,1.77,2.76,.11,0x17232c);
    box(root,-.91,1.44,0,.08,2.76,1.38,0x25323e);
    box(root,.91,1.44,0,.08,2.76,1.38,0x25323e);
    for (const side of [-1,1]) {
      box(root,side*.85,1.44,.66,.104,2.77,.11,0x637588,.5);
      for (let n = 0; n < 28; n++) {
        box(root,side*.85,.21+n*.087,.72,.033,.035,.011,0x111b23);
      }
    }
    label(root,name,0,2.66,.689,.93,.16,active?'#cae9ff':'#8298ab');
    for (const [y,h] of [[.37,.42],[.76,.32],[1.09,.27],[2.35,.23]]) {
      box(root,0,y,.35,1.57,h,.55,0x253441,.28);
      for(let v = 0; v < 5; v++) box(root,-.4,y+(v-2)*h*.125,.632,.66,.018,.012,0x121e27);
      box(root,.59,y,.639,.052,.014,.015,active?0x75a8bd:0x516976);
    }
    return root;
  }
  rack(-2.41,-.35,'A00');
  rack(2.41,-.35,'A02');
  rack(4.73,-.7,'A03');
  const activeRack = rack(0,0,'RACK A01',true);
  box(activeRack,0,1.94,.34,1.6,.23,.66,0x506375,.3);
  box(activeRack,0,1.56,.34,1.6,.29,.66,0x637c91,.3);
  label(activeRack,'PP01',-.655,1.98,.679,.237,.08);
  label(activeRack,'SW1',-.662,1.584,.68,.205,.09);
  label(activeRack,'ACCESS SWITCH',-.643,1.485,.68,.24,.041,'#b9d9f0');
  const ports = [];
  const pickable = [];
  const ledOn = new T.MeshBasicMaterial({color:0x88ffd2});
  const ledOff = new T.MeshBasicMaterial({color:0x3e515e});
  const amber = material(0xeaa23c);
  const blue = material(0x478fc7);
  const source = new T.Vector3(-.12,1.945,.705);
  const uplinkSource = new T.Vector3(.77,2.295,.715);
  const face = .691;
  for (let index = 0; index < 8; index++) {
    const number = index+1;
    const x = -.43 + index*.158;
    box(activeRack,x,1.943,face,.111,.071,.035,0x1b2a36);
    label(activeRack,String(number).padStart(2,'0'),x,2.017,face,.102,.043);
    const rim = box(activeRack,x,1.573,face,.128,.093,.034,0x21323f);
    rim.userData.port = number;
    pickable.push(rim);
    box(activeRack,x,1.574,.712,.091,.057,.014,0x10161b);
    for(let contact = 0; contact < 5; contact++) box(activeRack,x+(contact-2)*.012,1.592,.721,.005,.008,.003,0xbd9151);
    label(activeRack,'Gi0/'+number,x,1.488,face,.145,.053);
    const led = box(activeRack,x,1.655,face,.034,.016,.016,0x393939);
    const plug = box(activeRack,x,1.573,.753,.092,.062,.098,0xffffff);
    ports.push({number,x,rim,led,plug});
  }
  const sourcePlug = box(activeRack,source.x,source.y,.745,.094,.068,.085,0xeaa23c);
  sourcePlug.material = amber;
  box(activeRack,uplinkSource.x,uplinkSource.y,.745,.1,.06,.085,0x478fc7);
  const wires = [new T.Mesh(new T.BufferGeometry(),amber),new T.Mesh(new T.BufferGeometry(),blue)];
  activeRack.add(...wires);
  const loosePlug = box(activeRack,0,0,0,.09,.06,.1,0xeaa23c);
  function drawCable(wire, from, to, side) {
    const outward = side ? .25 : .21;
    const curve = new T.CatmullRomCurve3([
      from.clone().add(new T.Vector3(0,0,.074)),
      new T.Vector3(from.x,from.y-.1,.88 + outward),
      new T.Vector3((from.x+to.x)/2,Math.min(from.y,to.y)-.23,1.04 + outward),
      new T.Vector3(to.x,to.y-.075,.88 + outward),
      to.clone().add(new T.Vector3(0,0,.086)),
    ]);
    wire.geometry.dispose();
    wire.geometry = new T.TubeGeometry(curve,40,.017,7,false);
  }
  function updateLinks(workstation, uplink, isUp) {
    for (const port of ports) {
      const hasWorkstation = port.number === workstation;
      const hasUplink = uplink && port.number === 8;
      port.plug.visible = hasWorkstation || hasUplink;
      port.plug.material = hasWorkstation ? amber : blue;
      port.led.material = isUp(port.number) ? ledOn : ledOff;
    }
    const workstationEnd = workstation === null
      ? new T.Vector3(-.41,1.26,1.02)
      : new T.Vector3(ports[workstation-1].x,1.573,.734);
    loosePlug.visible = workstation === null;
    loosePlug.position.copy(workstationEnd).z += .08;
    drawCable(wires[0],source,workstationEnd,false);
    wires[1].visible = uplink;
    if (uplink) drawCable(wires[1],uplinkSource,new T.Vector3(ports[7].x,1.573,.733),true);
  }

  const walkPosition = start.clone();
  const walkRotation = new T.Quaternion();
  let inspecting = false;
  let drag = null;
  let hovered = null;
  const held = new Set();
  const pointer = new T.Vector2();
  const caster = new T.Raycaster();
  const tag = host.querySelector('.port-tag');
  function resize() {
    const {clientWidth:w,clientHeight:h} = host;
    if (!w || !h) return;
    renderer.setSize(w,h,false);
    camera.aspect = w/h;
    camera.updateProjectionMatrix();
    if (inspecting) framePorts();
  }
  function framePorts() {
    const vertical = Math.tan(T.MathUtils.degToRad(camera.fov/2));
    const distance = Math.max(1.25,.95/(vertical * camera.aspect));
    camera.position.set(0,1.68,.72+distance);
    camera.lookAt(0,1.68,.72);
  }
  function inspect() {
    if (!inspecting) {
      walkPosition.copy(camera.position);
      walkRotation.copy(camera.quaternion);
    }
    inspecting = true;
    held.clear();
    framePorts();
    onView(true);
  }
  function walk() {
    if (inspecting) {
      camera.position.copy(walkPosition);
      camera.quaternion.copy(walkRotation);
    }
    inspecting = false;
    clearHover();
    onView(false);
  }
  function resetPosition() {
    camera.position.copy(start);
    camera.lookAt(0,1.47,.15);
    walkPosition.copy(camera.position);
    walkRotation.copy(camera.quaternion);
    inspecting = false;
    held.clear();
    clearHover();
    onView(false);
  }
  function clearHover() {
    if (hovered) hovered.material = material(0x21323f);
    hovered = null;
    tag.style.display = 'none';
    canvas.style.cursor = '';
  }
  function rackPort(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    pointer.set(x / rect.width * 2 - 1, -(y / rect.height) * 2 + 1);
    caster.setFromCamera(pointer,camera);
    const hit = caster.intersectObjects(pickable,false)[0];
    return { mesh: hit?.object, x, y };
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    drag = {x:event.clientX,y:event.clientY,moved:false};
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({preventScroll:true});
  });
  canvas.addEventListener('pointermove', event => {
    if (drag && !inspecting) {
      const dx = event.clientX-drag.x;
      const dy = event.clientY-drag.y;
      if (!drag.moved && Math.hypot(dx,dy)<3) return;
      drag.moved = true;
      drag.x = event.clientX;
      drag.y = event.clientY;
      cameraRotation.setFromQuaternion(camera.quaternion,'YXZ');
      cameraRotation.y -= dx*.004;
      cameraRotation.x = T.MathUtils.clamp(cameraRotation.x - dy*.004,-1.08,1.08);
      camera.quaternion.setFromEuler(cameraRotation);
      clearHover();
      return;
    }
    const {mesh,x,y} = rackPort(event);
    clearHover();
    if (mesh && (inspecting || camera.position.distanceTo(mesh.getWorldPosition(new T.Vector3())) < 2.45)) {
      hovered = mesh;
      hovered.material = material(0x80adce);
      canvas.style.cursor = 'pointer';
      tag.textContent = 'SW1 Gi0/' + mesh.userData.port;
      tag.style.left = Math.min(x,host.clientWidth-108)+'px';
      tag.style.top = y+'px';
      tag.style.display = 'block';
    }
  });
  canvas.addEventListener('pointerup', event => {
    if (drag && !drag.moved) {
      const {mesh} = rackPort(event);
      if (mesh) {
        if (inspecting || camera.position.distanceTo(mesh.getWorldPosition(new T.Vector3())) < 2.45) onPort(mesh.userData.port);
        else onNotice('Move closer to the rack or select Inspect rack.');
      }
    }
    drag = null;
  });
  canvas.addEventListener('pointerleave', clearHover);
  canvas.addEventListener('pointercancel', () => {drag = null; clearHover();});
  const movement = {
    KeyW:[0,1], ArrowUp:[0,1], KeyS:[0,-1], ArrowDown:[0,-1],
    KeyA:[-1,0], ArrowLeft:[-1,0], KeyD:[1,0], ArrowRight:[1,0],
  };
  window.addEventListener('keydown', event => {
    if (event.target.closest('input,button,.log') || event.ctrlKey || event.metaKey || event.altKey) return;
    if (movement[event.code]) {
      event.preventDefault();
      if (!inspecting) held.add(event.code);
    }
    if (event.code === 'KeyE' && !event.repeat) {
      if (inspecting) walk();
      else if (Math.hypot(camera.position.x,camera.position.z-.68)<2.55) inspect();
      else onNotice('Move closer to Rack A01 to inspect it.');
    }
    if (event.code === 'Escape' && inspecting) walk();
  });
  window.addEventListener('keyup', event => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  for (const button of host.querySelectorAll('[data-key]')) {
    const {key} = button.dataset;
    button.addEventListener('pointerdown', event => {
      if (inspecting) walk();
      button.setPointerCapture(event.pointerId);
      held.add(key);
      move(.065);
    });
    for (const eventName of ['pointerup','pointercancel','lostpointercapture']) {
      button.addEventListener(eventName, () => held.delete(key));
    }
    button.addEventListener('click', event => {
      if (event.detail !== 0) return;
      if (inspecting) walk();
      held.add(key);
      move(.13);
      held.delete(key);
    });
  }
  const forward = new T.Vector3();
  const right = new T.Vector3();
  const delta = new T.Vector3();
  function canWalk(x,z) {
    if (x < -6.65 || x > 6.65 || z < -3 || z > 7.8) return false;
    return ![[0,0],[-2.41,-.35],[2.41,-.35],[4.73,-.7]].some(
      ([rackX,rackZ]) => Math.abs(x-rackX)<1.1 && Math.abs(z-rackZ)<.93
    );
  }
  function move(dt) {
    if (!held.size) return;
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    right.set(-forward.z,0,forward.x);
    delta.set(0,0,0);
    for (const code of held) {
      delta.addScaledVector(right,movement[code][0]);
      delta.addScaledVector(forward,movement[code][1]);
    }
    delta.normalize().multiplyScalar(dt*2.2);
    const {x,z} = camera.position;
    if (canWalk(x+delta.x,z)) camera.position.x += delta.x;
    if (canWalk(camera.position.x,z+delta.z)) camera.position.z += delta.z;
  }
  new ResizeObserver(resize).observe(host);
  resize();
  resetPosition();
  let last = performance.now();
  renderer.setAnimationLoop(now => {
    move(Math.min((now-last)/1000,.045));
    last = now;
    renderer.render(scene,camera);
  });
  return { inspect, walk, resetPosition, updateLinks };
}
