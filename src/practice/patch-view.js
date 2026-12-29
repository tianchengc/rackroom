import * as T from 'three';

export function createPatchView(host,renderer,control,activate,close) {
  const ports = control.options.filter(option => option.value !== null);
  const simplex = control.medium === 'fiber-simplex';
  const fiber = simplex || control.medium === 'fiber';
  const analog = control.medium === 'analog';
  const hdmi = control.medium === 'hdmi';
  const m12 = control.medium === 'm12-x';
  const drive = control.medium === 'drive';
  const dac = control.medium === 'dac';
  const stackwise = control.medium === 'stackwise';
  const stack = stackwise || control.medium === 'stack';
  const width = Math.max(3.6,ports.length*1.5+.55);
  const scene = new T.Scene();
  scene.background = new T.Color(0x142536);
  scene.add(new T.HemisphereLight(0xd8edff,0x293a49,2.6));
  const key = new T.DirectionalLight(0xfff4df,2.1);
  key.position.set(-2,4,5);
  scene.add(key);
  const camera = new T.PerspectiveCamera(34,1,.1,30);
  const overlay = document.createElement('div');
  overlay.className = 'patch-scene';
  overlay.setAttribute('role','group');
  overlay.setAttribute('aria-label',control.label + (drive ? ' drive service view' : ' patch panel'));
  const title = document.createElement('strong');
  title.className = 'patch-scene-title';
  title.textContent = control.label;
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'button patch-back';
  back.textContent = 'Back to topology';
  back.addEventListener('click',close);
  const status = document.createElement('p');
  status.className = 'scene-note patch-scene-status';
  status.setAttribute('role','status');
  overlay.append(title,back,status);
  host.append(overlay);

  const materials = Object.fromEntries(Object.entries({
    body:0x2c475c, face:0x678393, shell:0x283c4a, opening:0x12202a, metal:0xb8c8cc,
    contact:0xc79358, plug:stack || dac ? 0x9bb0bd : fiber ? 0x517da7 : analog ? 0xbfc6c9 : hdmi ? 0x889cac : 0xe3a34e,
    cable:stack ? 0x68869a : fiber ? 0x42a4e5 : analog ? 0xd7dadb : hdmi || dac ? 0x788b98 : 0xe9b562,
  }).map(([name,color]) => [name,new T.MeshStandardMaterial({color,roughness:.67,metalness:.14})]));
  function block(material,size,position) {
    const mesh = new T.Mesh(new T.BoxGeometry(...size),materials[material]);
    mesh.position.set(...position);
    scene.add(mesh);
    return mesh;
  }
  function fastener(material,radius,depth,x,y,z) {
    const mesh = new T.Mesh(new T.CylinderGeometry(radius,radius,depth,12),materials[material]);
    mesh.rotation.x = Math.PI/2;
    mesh.position.set(x,y,z);
    scene.add(mesh);
    return mesh;
  }
  function hdmiConnector(material,width,height,depth,x,y,z) {
    const outline = new T.Shape();
    outline.moveTo(-width/2,height/2);
    outline.lineTo(width/2,height/2);
    outline.lineTo(width/2,-height*.06);
    outline.lineTo(width*.36,-height/2);
    outline.lineTo(-width*.36,-height/2);
    outline.lineTo(-width/2,-height*.06);
    outline.closePath();
    const geometry = new T.ExtrudeGeometry(outline,{depth,bevelEnabled:false});
    geometry.translate(0,0,-depth/2);
    const mesh = new T.Mesh(geometry,materials[material]);
    mesh.position.set(x,y,z);
    scene.add(mesh);
    return mesh;
  }

  block('body',[width,1.06,.51],[0,.28,-.25]);
  block('face',[width,1.04,.08],[0,.28,0]);
  for (const x of [-width*.46,width*.46]) {
    block('metal',[.10,.10,.045],[x,.28,.058]);
    block('shell',[.064,.013,.018],[x,.28,.084]);
  }
  const sockets = [];
  for (const [index,port] of ports.entries()) {
    const x = (index-(ports.length-1)/2)*1.42;
    block('shell',[drive ? 1.08 : analog ? .67 : .82,drive ? .48 : .59,.11],[x,.28,.087]);
    const jack = m12 ? fastener('metal',.31,.14,x,.28,.12)
      : hdmi ? hdmiConnector('metal',.68,.28,.10,x,.28,.15)
      : block('opening',[drive ? .96 : analog ? .50 : .65,drive ? .34 : .44,.16],[x,.28,.12]);
    jack.userData.port = port.value;
    if (drive) {
      for (const offset of [-.43,.43]) block('metal',[.045,.31,.03],[x+offset,.28,.212]);
    } else if (fiber) {
      block('metal',[simplex ? .31 : .56,.28,.035],[x,.28,.191]);
      for (const offset of simplex ? [0] : [-.14,.14]) block('opening',[.215,.16,.02],[x+offset,.28,.214]);
    } else if (m12) {
      fastener('opening',.24,.13,x,.28,.16);
      for (const angle of [-Math.PI/4,Math.PI/4]) {
        const divider = block('metal',[.32,.025,.016],[x,.28,.234]);
        divider.rotation.z = angle;
      }
    } else if (hdmi) {
      hdmiConnector('opening',.57,.19,.024,x,.28,.202);
      block('contact',[.34,.023,.012],[x,.28,.222]);
    } else if (stack || dac) {
      block('metal',[.59,.28,.047],[x,.28,.20]);
      block('opening',[.49,.19,.021],[x,.28,.229]);
      block('shell',[.36,.036,.018],[x,dac ? .22 : .34,.243]);
      if (stackwise) {
        for (const offset of [-.35,.35]) fastener('opening',.038,.02,x+offset,.28,.20);
      }
    } else {
      block('metal',[analog ? .45 : .60,.06,.035],[x,.50,.186]);
      const pins = analog ? [-.045,.045] : [-.135,-.045,.045,.135];
      for (const offset of pins) block('contact',[.041,.054,.012],[x+offset,.43,.208]);
    }
    const button = document.createElement('button');
    button.className = 'button scene-port';
    button.type = 'button';
    button.textContent = port.label;
    button.addEventListener('click',() => activate(port.value));
    overlay.append(button);
    sockets.push({port,x,button,jack});
  }
  const plug = m12 ? fastener('metal',.25,.46,0,0,0)
    : hdmi ? hdmiConnector('plug',.53,.18,.46,0,0,0)
    : drive ? block('metal',[.87,.28,.74],[0,0,0])
    : block('plug',[stack ? .56 : simplex ? .25 : fiber ? .52 : analog ? .34 : .42,fiber || stack || dac ? .22 : .29,.46],[0,0,0]);
  const boot = m12 ? fastener('plug',.17,.24,0,0,0)
    : block('shell',drive ? [.76,.164,.06] : [simplex ? .17 : .29,.22,.24],[0,0,0]);
  const pullTab = control.medium==='stack' || dac ? block('plug',[.20,.04,.32],[0,0,0]) : null;
  const stackScrews = stackwise ? [-.35,.35].map(offset => ({
    offset,
    mesh:fastener('metal',.055,.26,0,0,0),
  })) : [];
  const plugTargets = [plug,...stackScrews.map(({mesh})=>mesh),...(pullTab ? [pullTab] : [])];
  const ray = new T.Raycaster();
  const projected = new T.Vector3();
  let cable;
  let connected;

  function routeLead(value) {
    if (cable) {
      scene.remove(cable);
      cable.geometry.dispose();
    }
    const socket = sockets.find(item => item.port.value === value);
    const end = socket ? new T.Vector3(socket.x,.28,.51) : new T.Vector3(0,-.88,.25);
    plug.position.copy(end).z -= drive ? .56 : .17;
    boot.position.copy(plug.position).z += drive ? .391 : .29;
    connected = value;
    for (const {port,button} of sockets) button.setAttribute('aria-pressed',String(value===port.value));
    if (drive) {
      if (!socket) {
        plug.position.z += .50;
        boot.position.z += .50;
      }
      status.textContent = socket ? 'Drive seated in ' + socket.port.label + '. Select it to remove the tray.'
        : 'Drive removed. Select the destination.';
      return;
    }
    if (pullTab) pullTab.position.copy(end).add(new T.Vector3(0,-.07,.29));
    for (const {mesh,offset} of stackScrews) mesh.position.set(end.x+offset,end.y,end.z-.22);
    const path = socket
      ? [end,end.clone().add(new T.Vector3(.03,-.12,.40)),new T.Vector3(end.x*.5,-.77,.78)]
      : [end,end.clone().add(new T.Vector3(-.18,-.07,.35))];
    path.push(new T.Vector3(-width*.34,-1.21,.56));
    cable = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path),24,simplex ? .043 : .066,9,false),materials.cable);
    scene.add(cable);
    status.textContent = socket ? 'Lead connected to ' + socket.port.label + '. Select it to unplug.'
      : 'Lead unplugged. Select the destination port.';
  }

  return {
    focus() { back.focus({preventScroll:true}); },
    message(text) { status.textContent = text; },
    render(aspect,value) {
      if (connected !== value) routeLead(value);
      camera.aspect = aspect;
      const distance = Math.max(4.4,width*1.40/aspect);
      camera.position.set(0,.78,distance);
      camera.lookAt(0,-.21,0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      renderer.render(scene,camera);
      for (const {x,button} of sockets) {
        projected.set(x,-.40,.28).project(camera);
        button.style.left = (50+projected.x*50) + '%';
        button.style.top = (50-projected.y*50) + '%';
      }
    },
    pointerAt(event) {
      const rect = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(new T.Vector2(
        (event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2,
      ),camera);
      const target = ray.intersectObjects([...plugTargets,...sockets.map(({jack}) => jack)])[0]?.object;
      return plugTargets.includes(target) ? connected : target?.userData.port;
    },
    dispose() {
      for (const child of scene.children) child.geometry?.dispose();
      for (const material of Object.values(materials)) material.dispose();
      overlay.remove();
    },
  };
}
