import * as THREE from './vendor/three/three.module.js';

const host = document.querySelector('#drive-scene');
const canvas = document.querySelector('#drive-canvas');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = () => innerWidth < 760;
let renderer;

try {
  renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: false, powerPreference: 'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile() ? 1.35 : 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  init();
} catch (error) {
  host.dataset.state = 'fallback';
  document.querySelector('#scene-status').textContent = '静态光影 · 当前设备未启用三维';
  document.querySelectorAll('[data-camera], [data-light]').forEach(button => { button.disabled = true; });
  console.warn('Three-dimensional scene unavailable', error.message);
}

function init() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, .1, 240);
  const target = new THREE.Vector3(0, .8, -1.35);
  const targetCamera = new THREE.Vector3(-8.8, 3.4, 7.2);
  const currentLook = target.clone();
  camera.position.copy(targetCamera);
  const gradient = document.createElement('canvas'); gradient.width = 4; gradient.height = 256;
  const skyContext = gradient.getContext('2d');
  const sky = new THREE.CanvasTexture(gradient); sky.colorSpace = THREE.SRGBColorSpace;
  scene.background = sky;
  scene.fog = new THREE.FogExp2(0x1a2941, .017);

  // An authored studio environment gives the dark paint readable reflections.
  const reflectionScene = new THREE.Scene(); reflectionScene.background = new THREE.Color(0x1d2a3e);
  for (const [x, y, z, w, h, color] of [[0, 8, 0, 12, 6, 0xdbeaff], [2, 3, -6, 16, 4, 0x6e92d3], [-6, 4, 1, 4, 8, 0xf9d5af]]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color, side: THREE.DoubleSide}));
    panel.position.set(x, y, z); panel.lookAt(0, 0, 0); reflectionScene.add(panel);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(reflectionScene, .035);
  scene.environment = environment.texture;
  pmrem.dispose();
  reflectionScene.traverse(object => { object.geometry?.dispose(); if (object.material) object.material.dispose(); });

  const hemisphere = new THREE.HemisphereLight(0xb5c9ff, 0x172436, .9); scene.add(hemisphere);
  const key = new THREE.DirectionalLight(0xe7eafe, 2.5); key.position.set(-4, 8, 7); key.castShadow = true;
  key.shadow.mapSize.set(mobile() ? 1024 : 2048, mobile() ? 1024 : 2048);
  Object.assign(key.shadow.camera, {left: -10, right: 10, top: 10, bottom: -10, near: .5, far: 35});
  key.shadow.normalBias = .04; key.shadow.camera.updateProjectionMatrix(); scene.add(key);
  const rim = new THREE.DirectionalLight(0xc9b9d9, 2.2); rim.position.set(8, 4, -6); scene.add(rim);
  const warm = new THREE.PointLight(0xffd1aa, 20, 22, 2); warm.position.set(-5, 4, -3); scene.add(warm);

  const roadZ = x => Math.sin(x * .065) * 4.5;
  const roadAngle = Math.atan2(roadZ(.1) - roadZ(-.1), .2);
  function terrainY(x, z) {
    const offset = Math.max(0, Math.abs(z - roadZ(x)) - 4.2);
    const wave = Math.sin(x * .13 + z * .11) * Math.cos(z * .09 - x * .04);
    return -.14 + Math.min(offset / 10, 1) * (1.4 + wave * 2.8 + offset * .075);
  }
  const terrainGeometry = new THREE.PlaneGeometry(180, 150, 100, 84);
  terrainGeometry.rotateX(-Math.PI / 2);
  const vertices = terrainGeometry.attributes.position;
  const colors = [];
  const low = new THREE.Color(0x101d2d), high = new THREE.Color(0x344966);
  for (let i = 0; i < vertices.count; i++) {
    const height = terrainY(vertices.getX(i), vertices.getZ(i)); vertices.setY(i, height);
    const color = low.clone().lerp(high, Math.max(0, Math.min(1, height / 9)));
    colors.push(color.r, color.g, color.b);
  }
  terrainGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrainGeometry.computeVertexNormals();
  const terrainMaterial = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: .05});
  const terrain = new THREE.Mesh(terrainGeometry, terrainMaterial); terrain.receiveShadow = true; scene.add(terrain);

  // A horizontal ribbon follows the road, with actual raised road markings.
  const positions = [], indices = [];
  for (let i = 0; i <= 250; i++) {
    const x = -100 + i * .8, z = roadZ(x);
    const tangent = Math.cos(x * .065) * .2925;
    const normal = new THREE.Vector2(-tangent, 1).normalize();
    for (const side of [-1, 1]) positions.push(x + normal.x * 3.3 * side, -.025, z + normal.y * 3.3 * side);
    if (i < 250) { const k = i * 2; indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const roadGeometry = new THREE.BufferGeometry();
  roadGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); roadGeometry.setIndex(indices); roadGeometry.computeVertexNormals();
  const roadMaterial = new THREE.MeshStandardMaterial({color: 0x101925, roughness: .86, metalness: .04, envMapIntensity: .1, side: THREE.DoubleSide});
  const road = new THREE.Mesh(roadGeometry, roadMaterial); road.receiveShadow = true; scene.add(road);
  const dummy = new THREE.Object3D();
  const laneMaterial = new THREE.MeshStandardMaterial({color: 0xd8deeb, roughness: .7, emissive: 0x516681, emissiveIntensity: .25});
  const lanes = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, .014, .075), laneMaterial, 96);
  for (let i = 0; i < 96; i++) {
    const x = -95 + i * 2;
    dummy.position.set(x, -.008, roadZ(x)); dummy.rotation.set(0, -Math.atan(Math.cos(x * .065) * .2925), 0); dummy.updateMatrix(); lanes.setMatrixAt(i, dummy.matrix);
  }
  scene.add(lanes);
  for (const side of [-1, 1]) {
    const linePoints = [];
    for (let i = 0; i <= 200; i++) { const x = -100 + i; linePoints.push(new THREE.Vector3(x, -.005, roadZ(x) + side * 3.07)); }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(linePoints), new THREE.LineBasicMaterial({color: 0x8793a6, transparent: true, opacity: .8})));
  }
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(.09, .65, .09), new THREE.MeshStandardMaterial({color: 0xc1cad8, roughness: .5}), 64);
  for (let i = 0; i < 64; i++) { const x = -70 + Math.floor(i / 2) * 4.5, side = i % 2 ? 1 : -1; dummy.position.set(x, .25, roadZ(x) + side * 3.8); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); posts.setMatrixAt(i, dummy.matrix); }
  scene.add(posts);

  const treeMaterial = new THREE.MeshStandardMaterial({color: 0x172b3c, roughness: 1});
  const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(.75, 2.8, 8), treeMaterial, 110);
  for (let i = 0; i < 110; i++) {
    const x = Math.sin(i * 12.984) * 70, side = i % 2 ? 1 : -1;
    const z = roadZ(x) + side * (16 + Math.abs(Math.sin(i * 8.21)) * 22);
    const scale = .65 + Math.abs(Math.cos(i * 4.21)) * .65;
    dummy.position.set(x, terrainY(x, z) + scale * 1.55, z); dummy.rotation.set(0, i * 2, 0); dummy.scale.setScalar(scale); dummy.updateMatrix(); trees.setMatrixAt(i, dummy.matrix);
  }
  scene.add(trees); dummy.scale.setScalar(1);

  const car = createCar(); car.rotation.y = -roadAngle; car.position.z = -1.35; scene.add(car);
  const tailGlow = new THREE.PointLight(0xf2574e, 3, 4, 2); tailGlow.position.set(-2.35, .62, -1.35); scene.add(tailGlow);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(3.2, 30, 20), new THREE.MeshBasicMaterial({color: 0xdfbcae, fog: false})); sun.position.set(80, 2, -85); scene.add(sun);

  function createCar() {
    const group = new THREE.Group();
    const paint = new THREE.MeshPhysicalMaterial({color: 0x171d25, metalness: .82, roughness: .25, clearcoat: 1, clearcoatRoughness: .16, envMapIntensity: 1.1});
    const glass = new THREE.MeshPhysicalMaterial({color: 0x122733, metalness: .6, roughness: .12, clearcoat: 1, envMapIntensity: 1.4});
    const black = new THREE.MeshStandardMaterial({color: 0x0b1118, roughness: .55});
    const chrome = new THREE.MeshStandardMaterial({color: 0xb5c4d6, metalness: .94, roughness: .23});
    const rubber = new THREE.MeshStandardMaterial({color: 0x0a0d12, roughness: .92});
    function smoothBody(sections, material, cabin=false) {
      const sectionCurve=new THREE.CatmullRomCurve3(sections.map(p=>new THREE.Vector3(p[0],p[1],p[2])),false,'catmullrom',.4);
      const positions=[],indices=[],rows=85,columns=40;
      for(let i=0;i<=rows;i++){
        const section=sectionCurve.getPoint(i/rows),x=section.x,width=Math.max(.03,section.y),top=section.z;
        for(let j=0;j<=columns;j++){
          let y,z;
          if(cabin){const theta=j/columns*Math.PI;const t=Math.cos(theta);y=1.025+(top-1.025)*Math.pow(Math.max(0,1-t**4),.48);z=width*t;}
          else{const theta=j/columns*Math.PI*2;const sin=Math.sin(theta),cos=Math.cos(theta);y=(top+.4)/2+(top-.4)/2*Math.sign(sin)*Math.pow(Math.abs(sin),.65);z=width*Math.sign(cos)*Math.pow(Math.abs(cos),.7);}
          positions.push(x,y,z);
          if(i<rows&&j<columns){const k=i*(columns+1)+j;indices.push(k,k+columns+1,k+1,k+1,k+columns+1,k+columns+2);}
        }
      }
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();
      const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
    }
    paint.side=THREE.DoubleSide;glass.side=THREE.DoubleSide;
    smoothBody([[-2.28,.3,.67],[-2.2,.69,.89],[-1.8,.88,1.02],[-1.2,.92,1.065],[-.4,.91,1.09],[.45,.9,1.07],[1.2,.87,.99],[1.8,.79,.87],[2.18,.61,.74],[2.28,.25,.61]],paint);
    smoothBody([[-1.76,.66,1.035],[-1.42,.76,1.23],[-1.0,.78,1.43],[-.5,.76,1.53],[0,.73,1.53],[.45,.7,1.42],[.85,.65,1.21],[1.2,.55,1.04]],glass,true);
    // The panoramic glass roof remains continuous over the fastback cabin.
    for (const side of [-1,1]) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.9,.035,.035),chrome); trim.position.set(-.05,1.04,side*.82); group.add(trim);
      const pillarPoints=[1,.96,.9,.8,.68].map(t=>new THREE.Vector3(-.15,1.03+.5*Math.pow(Math.max(0,1-t**4),.48),side*.75*t));
      group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pillarPoints),14,.018,6,false),black));
      for (const x of [-.8,.72]) { const handle=new THREE.Mesh(new THREE.BoxGeometry(.22,.035,.025),chrome);handle.position.set(x,.94,side*.925);group.add(handle); }
      const mirror=new THREE.Mesh(new THREE.SphereGeometry(.15,18,12),paint); mirror.scale.set(1.4,.55,.9);mirror.position.set(.85,1.13,side*1.01);group.add(mirror);
      for (const x of [-1.45,1.45]) {
        const tyre = new THREE.Mesh(new THREE.CylinderGeometry(.43,.43,.25,40),rubber); tyre.rotation.x=Math.PI/2;tyre.position.set(x,.43,side*.925);tyre.castShadow=true;group.add(tyre);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(.315,.315,.263,36),black);rim.rotation.x=Math.PI/2;rim.position.copy(tyre.position);group.add(rim);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,.282,20),chrome);hub.rotation.x=Math.PI/2;hub.position.copy(tyre.position);group.add(hub);
        for(let n=0;n<10;n++){const angle=n*Math.PI/5;const spoke=new THREE.Mesh(new THREE.BoxGeometry(.045,.48,.025),chrome);spoke.rotation.z=angle;spoke.position.set(x,.43,side*1.065);group.add(spoke);}
      }
      const rear = new THREE.Mesh(new THREE.BoxGeometry(.03,.055,.39),new THREE.MeshBasicMaterial({color:0xff3349,toneMapped:false})); rear.position.set(-2.22,.79,side*.48);group.add(rear);
      const head = new THREE.Mesh(new THREE.BoxGeometry(.065,.04,.32),new THREE.MeshStandardMaterial({color:0xd6e6f8,emissive:0x839db8,emissiveIntensity:.8}));head.position.set(2.10,.76,side*.48);group.add(head);
      const seamPoints=[new THREE.Vector3(-.2,1,side*.926),new THREE.Vector3(-.23,.57,side*.926),new THREE.Vector3(.9,.53,side*.926)];group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(seamPoints),new THREE.LineBasicMaterial({color:0x080f17})));
    }
    const plate=new THREE.Mesh(new THREE.BoxGeometry(.025,.1,.32),new THREE.MeshStandardMaterial({color:0x40586d,roughness:.45}));plate.position.set(-2.30,.57,0);group.add(plate);
    const lower=new THREE.Mesh(new THREE.BoxGeometry(4.05,.12,1.62),black);lower.position.y=.36;group.add(lower);
    return group;
  }

  let lightMode = 'dusk', activeView = 'follow', frame, visible = true, lastFrame = 0, settlingUntil = performance.now() + 1800;
  const mouse = new THREE.Vector2();
  function drawSky(mode) {
    const fill = skyContext.createLinearGradient(0,0,0,256);
    if(mode==='dawn'){fill.addColorStop(0,'#344967');fill.addColorStop(.63,'#a1a3b7');fill.addColorStop(1,'#d8b8aa');}
    else{fill.addColorStop(0,'#0a1323');fill.addColorStop(.62,'#263957');fill.addColorStop(1,'#77748b');}
    skyContext.fillStyle=fill;skyContext.fillRect(0,0,4,256);sky.needsUpdate=true;
  }
  function setLight(mode) {
    lightMode=mode;drawSky(mode);
    hemisphere.intensity=mode==='dawn'?1.5:.9;key.intensity=mode==='dawn'?3.7:2.5;rim.intensity=mode==='dawn'?3.0:2.2;
    scene.fog.color.set(mode==='dawn'?0x7b879f:0x1a2941);sun.material.color.set(mode==='dawn'?0xffddbc:0xdfbcae);
    document.querySelectorAll('[data-light]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.light===mode)));
    host.dataset.light=mode;settlingUntil=performance.now()+1500;wake();
  }
  function setView(view) {
    activeView=view;
    const positions={follow:[-8.8,3.4,7.2],side:[-1.5,2.3,10.4],aerial:[-6.5,12,8.8]};
    targetCamera.set(...positions[view]);
    document.querySelectorAll('[data-camera]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.camera===view)));
    host.dataset.view=view;settlingUntil=performance.now()+1800;
    if(reduced.matches) camera.position.copy(targetCamera);
    wake();
  }
  function resize() {
    const width=host.clientWidth,height=host.clientHeight;
    renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();
    if(mobile())camera.fov=46;else camera.fov=38;camera.updateProjectionMatrix();
    settlingUntil=performance.now()+400;wake();
  }
  function render(time=performance.now()) {
    frame=undefined;
    if(!visible||document.hidden)return;
    if(time-lastFrame<30&&!reduced.matches){wake();return;}lastFrame=time;
    const desired=targetCamera.clone();if(!mobile()&&!reduced.matches){desired.x+=mouse.x*.28;desired.y+=mouse.y*.14;}
    camera.position.lerp(desired,reduced.matches?1:.075);
    currentLook.copy(target);camera.lookAt(currentLook);
    renderer.render(scene,camera);
    if(time<settlingUntil&&!reduced.matches)wake();
  }
  function wake(){if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(render);}
  host.addEventListener('pointermove',event=>{if(event.pointerType==='mouse'){const rect=host.getBoundingClientRect();mouse.set((event.clientX-rect.left)/rect.width-.5,.5-(event.clientY-rect.top)/rect.height);settlingUntil=performance.now()+400;wake();}});
  host.addEventListener('pointerleave',()=>{mouse.set(0,0);settlingUntil=performance.now()+500;wake();});
  document.querySelectorAll('[data-camera]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.camera)));
  document.querySelectorAll('[data-light]').forEach(b=>b.addEventListener('click',()=>setLight(b.dataset.light)));
  new ResizeObserver(resize).observe(host);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){settlingUntil=performance.now()+300;wake();}else if(frame){cancelAnimationFrame(frame);frame=undefined;}},{rootMargin:'100px'}).observe(host);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake();else if(frame){cancelAnimationFrame(frame);frame=undefined;}});
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();host.dataset.state='fallback';document.querySelectorAll('[data-camera], [data-light]').forEach(b=>b.disabled=true);if(frame)cancelAnimationFrame(frame);document.querySelector('#scene-status').textContent='三维画面暂不可用 · 请刷新恢复';});
  window.yearbookScene={
    setView,setLight,
    snapshot(){renderer.render(scene,camera);return canvas.toDataURL('image/png');},
    getState(){return{view:activeView,light:lightMode,visible,triangles:renderer.info.render.triangles,calls:renderer.info.render.calls,revision:THREE.REVISION};}
  };
  drawSky('dusk');resize();setView('follow');host.dataset.state='ready';
  document.querySelector('#scene-status').textContent='三维光影 · 切换机位探索';
  renderer.render(scene,camera);
  window.dispatchEvent(new CustomEvent('yearbook:scene-ready'));
}
