import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createPatchView } from './patch-view.js';

function material(color, emissive = 0) {
  return new T.MeshStandardMaterial({color, emissive, roughness: .72, metalness: .18});
}

function box(parent, mat, at, size) {
  const mesh = new T.Mesh(new T.BoxGeometry(...size),mat);
  mesh.position.set(...at);
  parent.add(mesh);
  return mesh;
}

function modelFor(node, materials) {
  const group = new T.Group();
  const {metal, dark, light, led, base, screen} = materials;
  const role = node.role.toLowerCase();
  box(group,base,[0,.07,0],[1.5,.14,1.1]);
  if (node.productId==='phone9800' || node.productId?.startsWith('dp-')) {
    box(group,metal,[0,.24,0],[1.03,.19,.72]);
    box(group,screen,[.17,.36,-.12],[.48,.035,.29]);
    box(group,dark,[-.36,.38,0],[.15,.12,.63]);
    for (const z of [-.25,.25]) box(group,dark,[-.36,.36,z],[.23,.15,.19]);
    for (const x of [.03,.16,.29]) {
      for (const z of [.08,.17,.26]) box(group,light,[x,.35,z],[.065,.04,.055]);
    }
  } else if (node.productId==='room-navigator') {
    const tablet = box(group,metal,[0,.42,0],[.85,.10,.62]);
    tablet.rotation.x = .58;
    const display = box(group,screen,[0,.46,.03],[.72,.035,.49]);
    display.rotation.x = .58;
  } else if (node.productId==='room-bar' || node.productId?.startsWith('room-bar-')) {
    box(group,metal,[0,.28,0],[1.24,.24,.38]);
    box(group,dark,[0,.28,.20],[1.15,.18,.04]);
    const lens = new T.Mesh(new T.CylinderGeometry(.063,.063,.035,18),screen);
    lens.rotation.x = Math.PI/2;
    lens.position.set(0,.28,.24);
    group.add(lens);
  } else if (/access point|wireless ap|\bap\b/.test(role)) {
    const cap = new T.Mesh(new T.CylinderGeometry(.46,.48,.14,28),light);
    cap.position.y = .29;
    group.add(cap);
    box(group,led,[0,.38,0],[.12,.014,.035]);
  } else if (/client|workstation|endpoint|phone|laptop/.test(role)) {
    box(group,dark,[0,.24,0],[.88,.1,.65]);
    box(group,metal,[0,.55,-.21],[.87,.61,.08]);
    box(group,screen,[0,.55,-.16],[.75,.47,.04]);
    box(group,led,[.25,.34,-.134],[.09,.03,.012]);
  } else if (/cloud|internet|provider|isp/.test(role)) {
    for (const [x,y,s] of [[-.26,.4,.24],[.02,.54,.31],[.29,.42,.23]]) {
      const sphere = new T.Mesh(new T.SphereGeometry(s,18,12),light);
      sphere.position.set(x,y,0);
      group.add(sphere);
    }
  } else {
    const shelves = /server|host|cluster|storage|compute/.test(role) ? 3 : 2;
    const casing = /firewall|security|policy/.test(role) ? materials.security : metal;
    for (let shelf = 0; shelf < shelves; shelf++) {
      const y = .25 + shelf * .2;
      box(group,casing,[0,y,0],[1.23,.17,.67]);
      for (let port = 0; port < 5; port++) {
        box(group,dark,[-.42 + port*.14,y,.35],[.094,.067,.037]);
      }
      box(group,led,[.47,y,.35],[.055,.032,.035]);
    }
  }
  return group;
}

function gridPositions(nodes) {
  const rowWidth = nodes.length > 6 ? Math.ceil(nodes.length / 2) : nodes.length <= 4 ? nodes.length : 3;
  const rows = Math.ceil(nodes.length / rowWidth);
  return nodes.map((node, index) => {
    const row = Math.floor(index / rowWidth);
    const rowCount = Math.min(rowWidth, nodes.length - row * rowWidth);
    const column = index % rowWidth;
    return {node,position: new T.Vector3((column - (rowCount - 1) / 2) * 2.35, 0, (row - (rows - 1) / 2) * 2.45)};
  });
}

export function createTopology(host, scenario, run, selectNode, patchPort) {
  const renderer = new T.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.4;
  renderer.domElement.setAttribute('aria-hidden','true');
  renderer.domElement.tabIndex = -1;
  host.append(renderer.domElement);

  const stage = new T.Scene();
  stage.background = new T.Color(0x122131);
  const light = new T.DirectionalLight(0xdef1ff,2.65);
  light.position.set(1.8,6,5);
  stage.add(light,new T.HemisphereLight(0xb6deff,0x4d6f8b,2.45));

  const camera = new T.PerspectiveCamera(37,1,.03,80);
  const orbit = new OrbitControls(camera,renderer.domElement);
  orbit.enablePan = false;
  orbit.minPolarAngle = .21;
  orbit.maxPolarAngle = 1.40;
  const labels = document.createElement('div');
  labels.className = 'scene-labels';
  host.append(labels);
  const note = document.createElement('div');
  note.className = 'scene-note';
  const pad = document.createElement('div');
  pad.className = 'walk-pad';
  pad.setAttribute('aria-label','Walk controls');
  for (const [letter,label,symbol] of [['KeyA','Step left','←'],['KeyW','Step forward','↑'],['KeyS','Step back','↓'],['KeyD','Step right','→']]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button';
    button.textContent = symbol;
    button.dataset.key = letter;
    button.setAttribute('aria-label',label);
    pad.append(button);
  }
  pad.hidden = true;
  note.textContent = 'Drag to orbit · Select a device to inspect';
  host.append(note,pad);
  const patchControls = scenario.controls.filter(control => control.patch);
  const patchEntry = document.createElement('button');
  patchEntry.type = 'button';
  patchEntry.className = 'button scene-patch-launch';
  patchEntry.textContent = 'Inspect patch ports';
  patchEntry.hidden = true;
  if (patchControls.length) host.append(patchEntry);
  let selectedPatch;
  let patch;
  const floor = new T.GridHelper(36,36,0x2b4257,0x20364a);
  floor.position.y = -.04;
  stage.add(floor);
  const materials = {
    metal:material(0x436783), dark:material(0x101e2c), light:material(0x7daecc),
    led:material(0x87f5c0,0x27794e), base:material(0x20374a), selected:material(0x648ca7),
    screen:material(0x1d526e,0x102937), security:material(0x7e5f49),
  };
  const linkMaterials = {
    up: material(0x53c79a,0x124b37),
    down: material(0xef827b,0x512020),
    degraded: material(0xffbd68,0x663d12),
  };
  const devices = new Map();
  const clickTargets = [];
  for (const {node,position} of gridPositions(scenario.nodes)) {
    const model = modelFor(node,materials);
    model.position.copy(position);
    stage.add(model);
    model.traverse(object => {
      if (object.isMesh) {
        object.userData.node = node.id;
        clickTargets.push(object);
      }
    });
    const badge = document.createElement('button');
    badge.type = 'button';
    badge.className = 'scene-label';
    badge.textContent = node.label;
    badge.title = node.label + ', ' + node.role;
    badge.setAttribute('aria-label',node.label + ', ' + node.role);
    const activate = () => selectNode(node.id);
    badge.addEventListener('click',activate);
    labels.append(badge);
    devices.set(node.id,{model,badge,position});
  }
  const links = [];
  const pairKey = link => [link.from,link.to].sort().join('|');
  const pairCount = new Map();
  const pairIndex = new Map();
  for (const link of scenario.links) {
    const key = pairKey(link);
    pairCount.set(key,(pairCount.get(key) ?? 0) + 1);
  }
  for (const link of scenario.links) {
    const from = devices.get(link.from)?.position;
    const to = devices.get(link.to)?.position;
    if (!from || !to || from === to) continue;
    const start = new T.Vector3(from.x,.17,from.z);
    const end = new T.Vector3(to.x,.17,to.z);
    const key = pairKey(link);
    const index = pairIndex.get(key) ?? 0;
    pairIndex.set(key,index + 1);
    const parallelOffset = (index - (pairCount.get(key) - 1) / 2) * .39;
    const lane = new T.Vector3(end.z-start.z,0,start.x-end.x).normalize();
    if (link.from > link.to) lane.negate();
    const middle = start.clone().lerp(end,.5);
    const goesThroughDevice = Array.from(devices.values()).some(device =>
      device.position !== from && device.position !== to &&
      Math.hypot(middle.x-device.position.x,middle.z-device.position.z) < .95);
    middle.y = .29;
    middle.addScaledVector(lane,parallelOffset + (goesThroughDevice ? 1.08 : 0));
    const path = new T.CatmullRomCurve3([start,middle,end]);
    const wire = new T.Mesh(new T.TubeGeometry(path,18,.034,6,false),linkMaterials.up);
    stage.add(wire);
    links.push({link,wire});
  }

  const projected = new T.Vector3();
  function render() {
    if (patch) {
      patch.view.render(camera.aspect,run.state[patch.control.id]);
      return;
    }
    camera.updateMatrixWorld();
    renderer.render(stage,camera);
    for (const {badge, position} of devices.values()) {
      projected.copy(position);
      projected.y = 1.02;
      projected.project(camera);
      badge.hidden = Math.abs(projected.x) > .93 || Math.abs(projected.y) > .93;
      badge.style.left = (50 + projected.x * 50) + '%';
      badge.style.top = (50 - projected.y * 50) + '%';
    }
  }
  const origin = new T.Vector3();
  const savedPosition = new T.Vector3();
  const angles = new T.Euler(0,0,0,'YXZ');
  let walking = false;
  let radius = 3;
  let fitted = false;
  let fittedAspect = 0;
  function closePatch(restoreFocus = false) {
    if (!patch) return;
    const opener = patch.opener;
    patch.view.dispose();
    patch = undefined;
    labels.hidden = false;
    note.hidden = false;
    note.textContent = walking ? 'WASD or arrows to walk · Drag to look' : 'Drag to orbit · Select a device to inspect';
    pad.hidden = !walking;
    patchEntry.hidden = !selectedPatch;
    orbit.enabled = !walking;
    renderer.domElement.style.cursor = '';
    render();
    if (restoreFocus) (opener?.isConnected ? opener : patchEntry).focus({preventScroll:true});
  }
  function activatePatch(port) {
    const result = patchPort(patch.control,port);
    if (!result.changed) patch.view.message(result.text);
  }
  function openPatch(control,requireProximity = false) {
    if (patch) closePatch();
    const device = devices.get(control.node);
    if (requireProximity && walking && device &&
        Math.hypot(camera.position.x-device.position.x,camera.position.z-device.position.z) > 2.65) {
      note.textContent = 'Walk closer to the selected device to inspect its patch ports.';
      return;
    }
    stopMove();
    const opener = document.activeElement;
    const view = createPatchView(host,renderer,control,activatePatch,() => closePatch(true));
    patch = {control,view,opener};
    labels.hidden = true;
    note.hidden = true;
    pad.hidden = true;
    patchEntry.hidden = true;
    orbit.enabled = false;
    render();
    view.focus();
  }
  patchEntry.addEventListener('click',() => { if (selectedPatch) openPatch(selectedPatch,true); });
  function resize() {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (width < 1 || height < 1) return;
    renderer.setSize(width,height,false);
    camera.aspect = width/height;
    camera.updateProjectionMatrix();
    if (!walking && (!fitted || Math.abs(camera.aspect - fittedAspect) > .08)) {
      const positions = Array.from(devices.values(),device => device.position);
      radius = Math.max(1,...positions.map(position => position.length() + 1));
      const extentX = Math.max(1,...positions.map(position => Math.abs(position.x) + .85));
      const extentZ = Math.max(.6,...positions.map(position => Math.abs(position.z) + .6));
      const halfHeight = Math.tan(T.MathUtils.degToRad(camera.fov/2));
      const fitHeight = (extentZ * .57 + .85) / halfHeight;
      const fitWidth = extentX / (halfHeight * camera.aspect);
      const distance = Math.max(fitHeight,fitWidth,3.4) * 1.23 + extentZ * .65;
      camera.position.set(0,distance * .57,distance * .82);
      orbit.minDistance = distance*.55;
      orbit.maxDistance = distance*1.45;
      orbit.update();
      fitted = true;
      fittedAspect = camera.aspect;
    }
    render();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  orbit.addEventListener('change',render);
  const raycaster = new T.Raycaster();
  let dragStart = null;
  const movement = {
    KeyW:[0,1], ArrowUp:[0,1], KeyS:[0,-1], ArrowDown:[0,-1],
    KeyA:[-1,0], ArrowLeft:[-1,0], KeyD:[1,0], ArrowRight:[1,0],
  };
  const keys = new Set();
  const ahead = new T.Vector3();
  const sideways = new T.Vector3();
  const delta = new T.Vector3();
  let frame = 0;
  let last = 0;
  function step(seconds) {
    camera.getWorldDirection(ahead);
    ahead.y = 0;
    ahead.normalize();
    sideways.set(-ahead.z,0,ahead.x);
    delta.set(0,0,0);
    for (const key of keys) {
      delta.addScaledVector(sideways,movement[key][0]).addScaledVector(ahead,movement[key][1]);
    }
    delta.normalize().multiplyScalar(seconds*2.6);
    const nextX = T.MathUtils.clamp(camera.position.x + delta.x, -radius-3, radius+3);
    const nextZ = T.MathUtils.clamp(camera.position.z + delta.z, -radius-3, radius+3);
    const blocked = Array.from(devices.values()).some(device =>
      Math.abs(nextX - device.position.x) < .83 && Math.abs(nextZ - device.position.z) < .7);
    if (!blocked) {
      camera.position.x = nextX;
      camera.position.z = nextZ;
      render();
    }
  }
  function tick(now) {
    frame = 0;
    if (!walking || !keys.size) return;
    if (last) step(Math.min((now-last)/1000,.04));
    last = now;
    frame = requestAnimationFrame(tick);
  }
  function startMove(key) {
    keys.add(key);
    if (!frame) {
      last = 0;
      frame = requestAnimationFrame(tick);
    }
  }
  function keyDown(event) {
    if (patch && event.key==='Escape') {
      event.preventDefault();
      closePatch(true);
      return;
    }
    if (patch || !walking || event.target.closest('input,select,textarea') || event.metaKey || event.altKey || event.ctrlKey) return;
    if (movement[event.code]) {
      event.preventDefault();
      startMove(event.code);
    }
  }
  function keyUp(event) {
    keys.delete(event.code);
  }
  function stopMove() {
    keys.clear();
    cancelAnimationFrame(frame);
    frame = 0;
  }
  window.addEventListener('keydown',keyDown);
  window.addEventListener('keyup',keyUp);
  window.addEventListener('blur',stopMove);
  for (const button of pad.querySelectorAll('button')) {
    const key = button.dataset.key;
    button.addEventListener('pointerdown',event => {
      button.setPointerCapture(event.pointerId);
      startMove(key);
      step(.06);
    });
    for (const name of ['pointerup','pointercancel','lostpointercapture']) {
      button.addEventListener(name,() => keys.delete(key));
    }
    button.addEventListener('click',event => {
      if (event.detail) return;
      keys.add(key);
      step(.11);
      keys.delete(key);
    });
  }
  renderer.domElement.addEventListener('pointerdown',event => {
    dragStart = {x:event.clientX,y:event.clientY,lastX:event.clientX,lastY:event.clientY};
    if (walking && !patch) renderer.domElement.setPointerCapture(event.pointerId);
  });
  renderer.domElement.addEventListener('pointermove',event => {
    if (patch) {
      renderer.domElement.style.cursor = patch.view.pointerAt(event) != null ? 'pointer' : '';
      return;
    }
    if (!walking || !dragStart) return;
    angles.setFromQuaternion(camera.quaternion);
    angles.y -= (event.clientX-dragStart.lastX)*.005;
    angles.x = T.MathUtils.clamp(angles.x-(event.clientY-dragStart.lastY)*.005,-1.15,1.15);
    camera.quaternion.setFromEuler(angles);
    dragStart.lastX = event.clientX;
    dragStart.lastY = event.clientY;
    render();
  });
  renderer.domElement.addEventListener('pointercancel',() => { dragStart = null; });
  renderer.domElement.addEventListener('pointerup',event => {
    if (dragStart && Math.hypot(dragStart.x-event.clientX,dragStart.y-event.clientY) < 5) {
      if (patch) {
        const port = patch.view.pointerAt(event);
        if (port != null) activatePatch(port);
      } else {
        const box = renderer.domElement.getBoundingClientRect();
        raycaster.setFromCamera(new T.Vector2(
          (event.clientX-box.left)/box.width*2-1,
          1-(event.clientY-box.top)/box.height*2,
        ),camera);
        const hit = raycaster.intersectObjects(clickTargets)[0];
        if (hit) selectNode(hit.object.userData.node);
      }
    }
    dragStart = null;
  });
  resize();

  return {
    openPatch,
    closePatch,
    setWalking(value) {
      closePatch();
      if (value === walking) return;
      walking = value;
      orbit.enabled = !walking;
      pad.hidden = !walking;
      note.textContent = walking ? 'WASD or arrows to walk · Drag to look' : 'Drag to orbit · Select a device to inspect';
      if (walking) {
        savedPosition.copy(camera.position);
        camera.position.set(0,1.62,radius + .9);
        camera.lookAt(origin);
      } else {
        stopMove();
        camera.position.copy(savedPosition);
        orbit.update();
      }
      render();
    },
    update(selected) {
      selectedPatch = patchControls.find(control => control.node===selected);
      patchEntry.hidden = Boolean(patch) || !selectedPatch;
      for (const [id,device] of devices) {
        device.badge.setAttribute('aria-pressed',String(id === selected));
        device.model.children[0].material = id === selected ? materials.selected : materials.base;
      }
      for (const {link,wire} of links) {
        wire.visible = run.linkPresent(link);
        wire.material = linkMaterials[run.linkState(link)] ?? linkMaterials.up;
      }
      render();
    },
    dispose() {
      patch?.view.dispose();
      observer.disconnect();
      stopMove();
      window.removeEventListener('keydown',keyDown);
      window.removeEventListener('keyup',keyUp);
      window.removeEventListener('blur',stopMove);
      orbit.dispose();
      const geometries = new Set();
      stage.traverse(object => { if (object.geometry) geometries.add(object.geometry); });
      for (const geometry of geometries) geometry.dispose();
      for (const entry of [...Object.values(materials),...Object.values(linkMaterials),floor.material].flat()) entry.dispose();
      renderer.dispose();
      host.replaceChildren();
    },
  };
}
