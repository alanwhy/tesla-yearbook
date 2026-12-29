import {createLandscape,timeForChapter} from './landscape.js?v=5';
import * as THREE from './vendor/three/three.module.js';
import {GLTFLoader} from './vendor/three/addons/loaders/GLTFLoader.js';
import {HDRLoader} from './vendor/three/addons/loaders/HDRLoader.js';
import {MeshoptDecoder} from './vendor/three/addons/libs/meshopt_decoder.module.js';

const host=document.querySelector('#drive-scene');
const canvas=document.querySelector('#drive-canvas');
const motion=document.querySelector('#motion');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const reportProgress=(progress,label)=>window.dispatchEvent(new CustomEvent('drive:progress',{detail:{progress,label}}));
const TAU=2*Math.PI, period=240;
let renderer;

try{
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,2400/innerWidth));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  // The sun and car stay together, only the road moves under their shadow.
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  initialize().catch(fallback);
}catch(error){fallback(error);}

function fallback(error){
  console.warn('Model 3 scene unavailable',error.message);
  window.dispatchEvent(new Event('drive:fallback'));
}

function buildHighway(scene){
  const highway=new THREE.Group();
  scene.add(highway);
  const dummy=new THREE.Object3D();
  function instances(geometry,material,count,place){
    const mesh=new THREE.InstancedMesh(geometry,material,count);
    for(let i=0;i<count;i++){
      dummy.rotation.set(0,0,0);
      dummy.scale.setScalar(1);
      place(i,dummy);
      dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
    }
    highway.add(mesh);
    return mesh;
  }
  function strip(z,width,y,material){
    const geometry=new THREE.PlaneGeometry(2*period,width);
    geometry.rotateX(-Math.PI/2);
    const mesh=new THREE.Mesh(geometry,material);
    mesh.position.set(0,y,z);
    highway.add(mesh);
    return mesh;
  }
  function asphaltTexture(){
    const image=document.createElement('canvas');image.width=image.height=256;
    const ctx=image.getContext('2d'),pixels=ctx.createImageData(256,256);let seed=38271;
    for(let i=0;i<pixels.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;const n=104+(seed>>>24)*.3;pixels.data[i]=n;pixels.data[i+1]=n+3;pixels.data[i+2]=n+5;pixels.data[i+3]=255;}
    ctx.putImageData(pixels,0,0);
    const texture=new THREE.CanvasTexture(image);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(1,3);texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return texture;
  }
  const grain=asphaltTexture();
  grain.repeat.set(120,2);
  const road=strip(1.78,8.5,0,new THREE.MeshStandardMaterial({color:0x535961,map:grain,roughness:.84,metalness:.03,bumpMap:grain,bumpScale:.018,envMapIntensity:.27}));
  road.receiveShadow=true;
  const paint=new THREE.MeshStandardMaterial({color:0xd1cfc3,roughness:.88,envMapIntensity:.14});
  for(const z of [-1.88,5.44])strip(z,.105,.009,paint);
  instances(new THREE.BoxGeometry(3,.01,.124),paint,60,(i,o)=>o.position.set(i*8-240,.009,1.78));
  const steel=new THREE.MeshStandardMaterial({color:0x808791,metalness:.62,roughness:.4,envMapIntensity:.85});
  for(const y of [.45,.58]){
    const rail=new THREE.Mesh(new THREE.BoxGeometry(480,.14,.07),steel);
    rail.rotation.x=y>.5?.28:-.28;
    rail.position.set(0,y,-3.3);
    highway.add(rail);
  }
  instances(new THREE.BoxGeometry(.08,.75,.095),steel,120,(i,o)=>o.position.set(i*4-240,.27,-3.38));
  instances(new THREE.BoxGeometry(.12,.08,.04),new THREE.MeshBasicMaterial({color:0xffb669}),40,(i,o)=>o.position.set(i*12-240,.55,-3.246));

  // All harmonics repeat over 240 m, including the verge and silhouettes.
  const ground=new THREE.PlaneGeometry(480,176,320,96);
  ground.rotateX(-Math.PI/2);
  ground.translate(0,0,-80);
  const v=ground.attributes.position, colors=[];
  const grass=new THREE.Color(0xffffff), rock=new THREE.Color(0xb2c2d2);
  function elevation(x,z){
    const t=x*TAU/period;
    const hills=1.6*Math.cos(2*t+z*.07)+1.3*Math.sin(4*t+z*.12)+.57*Math.cos(8*t-z*.25)+.22*Math.sin(20*t+z*.33)+.08*Math.sin(48*t+z*.4);
    const d=Math.max(0,-z-4);
    return -.072+THREE.MathUtils.smoothstep(d,15,47)*(1.41+hills*.71+d*(.048+.026*Math.sin(t*3+z*.02)));
  }
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),z=v.getZ(i);
    v.setY(i,elevation(x,z));
    const c=grass.clone().lerp(rock,THREE.MathUtils.smoothstep(-z,6,38));
    c.multiplyScalar(.94+.14*Math.sin(x*TAU/period*41+z*7)*Math.cos(x*TAU/period*11-z*3.8));
    colors.push(c.r,c.g,c.b);
  }
  ground.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  ground.computeVertexNormals();
  const groundTexture=grain.clone();
  groundTexture.colorSpace=THREE.NoColorSpace;groundTexture.repeat.set(126,46);
  const earth=new THREE.MeshStandardMaterial({map:groundTexture,vertexColors:true,roughness:1,envMapIntensity:.18});
  highway.add(new THREE.Mesh(ground,earth));
  // Seeded details repeat on both halves of the moving scenery.
  const random=THREE.MathUtils.seededRandom;
  random(708);
  const stalks=[],tints=[];
  for(let j=0;j<46;j++){
    const x=random()-.5,z=(random()-.5)*.42,h=.08+random()*.28;
    const lean=(random()-.35)*.21;
    stalks.push(x-.009,0,z,x+.009,0,z,x+lean,h,z+.03);
    const shade=.36+random()*.6;
    tints.push(.11,.13,.1,.13,.14,.12,shade,shade*.87,shade*.61);
  }
  const tuft=new THREE.BufferGeometry();
  tuft.setAttribute('position',new THREE.Float32BufferAttribute(stalks,3));
  tuft.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
  const verge=Array.from({length:750},()=>[random()*period,random(),random()]);
  const vergeMesh=instances(tuft,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}),verge.length*2,(i,o)=>{
    const [along,depth,scale]=verge[i%verge.length];
    const x=along-(i<verge.length?period:0),z=-3.18-depth*3.4;
    o.position.set(x,elevation(x,z)-.02,z);
    o.scale.setScalar(.5+scale);
    o.rotation.y=depth*5;
  });

  const tree=document.createElement('canvas');
  tree.width=192;tree.height=384;
  const pen=tree.getContext('2d');
  pen.fillStyle=pen.strokeStyle='#fff';
  pen.fillRect(94,10,5,374);
  for(let i=0;i<210;i++){
    const y=10+i*1.55;
    const r=(i%2?1:-1)*(y*.255+4)*(.2+.8*random());
    pen.lineWidth=1+i*.018;
    pen.beginPath();pen.moveTo(96,y);pen.lineTo(96+r,y+Math.abs(r)*.42);pen.stroke();
    for(let n=0;n<14;n++){
      const x=r*random();
      pen.beginPath();pen.moveTo(96+x,y+Math.abs(x)*.42);
      pen.lineTo(96+x*1.11,y+Math.abs(x)*.42+random()*25-15);pen.stroke();
    }
  }
  const trees=Array.from({length:1270},()=>[random()*period,random(),random()]);
  const canopy=pen.createLinearGradient(0,120,0,366);
  canopy.addColorStop(0,'#ffffff');canopy.addColorStop(1,'#889592');
  pen.globalCompositeOperation='source-in';
  pen.fillStyle=canopy;pen.fillRect(0,0,192,384);
  const forest=instances(new THREE.PlaneGeometry(1,2),new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(tree),side:THREE.DoubleSide,alphaTest:.38
  }),trees.length*2,(i,o)=>{
    const [along,depth,scale]=trees[i%trees.length];
    const x=along-(i<trees.length?period:0);
    const z=-32-depth*34;
    const size=(.84+scale*.66)*(.94+.37*Math.sin(5*TAU*x/period)+.4*Math.cos(11*TAU*x/period));
    o.position.set(x,elevation(x,z)+size*.86-.16,z);
    o.rotation.y=(depth-.5)*.96;
    o.scale.setScalar(size);
  });
  trees.forEach(([,d,s],i)=>{
    const color=new THREE.Color(0x8895a1).lerp(new THREE.Color(0xf1fee1),d*.5+s*.35);
    forest.setColorAt(i,color);forest.setColorAt(i+trees.length,color);
  });
  // Crossed branches preserve the silhouettes from both tracking angles.
  const cross=forest.clone();
  for(let i=0;i<cross.count;i++){
    forest.getMatrixAt(i,dummy.matrix);
    dummy.matrix.decompose(dummy.position,dummy.quaternion,dummy.scale);
    dummy.rotateY(Math.PI/2);
    dummy.updateMatrix();
    cross.setMatrixAt(i,dummy.matrix);
  }
  highway.add(cross);
  return {highway,period,instances,elevation,ground:earth,tuft:vergeMesh.material,forest:forest.material};
}

async function initialize(){
  if(host.dataset.state==='fallback')return;
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const files=[0,0];
  function progress(id,fraction){
    files[id]=fraction;
    const step=files[0]*55+files[1]*18;
    reportProgress(8+step,step<55?'银灰色车身就位中':'把天空映上车窗');
  }
  const [gltf,hdr]=await Promise.all([
    loader.loadAsync('models/model-3/model.glb?v=4',e=>progress(0,e.total?e.loaded/e.total*.94:0)).then(v=>{progress(0,1);return v;}),
    new HDRLoader().loadAsync('environment/kloppenheim_06_puresky_1k.hdr',e=>progress(1,e.total?e.loaded/e.total*.94:0)).then(v=>{progress(1,1);return v;})
  ]);
  if(host.dataset.state==='fallback')return;
  const scene=new THREE.Scene();
  hdr.mapping=THREE.EquirectangularReflectionMapping;
  const pmrem=new THREE.PMREMGenerator(renderer);
  scene.environment=pmrem.fromEquirectangular(hdr).texture;
  scene.environmentRotation.y=1.75;
  pmrem.dispose();
  scene.fog=new THREE.FogExp2(0x62778d,.013);
  const camera=new THREE.PerspectiveCamera(38,1,.1,270);
  const lookAt=new THREE.Vector3(0,.69,0);
  const key=new THREE.DirectionalLight(0xf9e2c7,1.85);
  key.position.set(1.5,8,6);key.castShadow=true;
  key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.5,far:25});
  key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.015;key.shadow.bias=-.00008;key.shadow.radius=3;
  scene.add(key);
  const fill=new THREE.HemisphereLight(0xaec9e4,0x26302f,.35);scene.add(fill);
  const rim=new THREE.DirectionalLight(0xa7c8ef,1.8);rim.position.set(-5,3.2,-7);scene.add(rim);
  // The HDR is the reflection source; a broad directional fill keeps trim readable.
  const roofFill=new THREE.DirectionalLight(0xdae8ff,.55);roofFill.position.set(-1,5,-2);scene.add(roofFill);
  const road=buildHighway(scene);
  const {highway}=road;
  const car=gltf.scene;car.name='Tesla_2018_Model_3_Ameer_Studio';
  const materialCache=new Map(),lampMaterials=[];
  car.traverse(object=>{
    if(!object.isMesh)return;
    object.material=(Array.isArray(object.material)?object.material:[object.material]).map(original=>{
      if(materialCache.has(original))return materialCache.get(original);
      const name=original.name.toLowerCase();let material=original.clone();
      if(name.startsWith('primary')){
        material=new THREE.MeshPhysicalMaterial({name:original.name,color:0x898d91,metalness:.76,roughness:.28,clearcoat:.61,clearcoatRoughness:.17,normalMap:original.normalMap,aoMap:original.aoMap,aoMapIntensity:.6,envMapIntensity:1.1});
      }else if(name.startsWith('glass')){
        material=new THREE.MeshPhysicalMaterial({name:original.name,color:0x31485b,map:original.map,metalness:.04,roughness:.09,clearcoat:1,clearcoatRoughness:.06,transparent:true,opacity:.86,depthWrite:false,side:THREE.FrontSide,envMapIntensity:1.05});
      }else if(name.includes('front_light')||name.includes('rear_light')||name.includes('breaklight')){
        material.roughness=.25;material.metalness=.05;material.emissive=new THREE.Color(0xffffff);material.emissiveMap=original.map;material.emissiveIntensity=.65;lampMaterials.push(material);
      }else if(name.includes('indicator')){
        material.emissiveIntensity=0;material.roughness=.35;
      }else if(name.includes('platnomor')){
        material.map=null;material.color.set(0x182b38);material.roughness=.48;
      }else if(name.includes('leather')||name==='putih.0'){
        material.color.set(0x363c43);material.roughness=.84;material.emissiveIntensity=0;
      }else if(name.includes('lcd')){
        material.emissiveIntensity=.12;
      }else if(name.includes('wheels.6')){
        material.roughness=.86;material.metalness=0;
      }else if(name.includes('hub')||name.includes('wheels.0')){
        material.roughness=.38;material.metalness=.6;material.envMapIntensity=.8;
      }
      material.name=original.name;materialCache.set(original,material);return material;
    });
    if(object.material.length===1)object.material=object.material[0];
    object.castShadow=!([object.material].flat().some(m=>m.transparent));object.receiveShadow=true;
  });
  // The paired tires share a Z axis. Derive its position from the tire mesh,
  // after GLTFLoader has applied the quantized attribute transforms.
  const axles=['Front','Rear'].map(prefix=>{
    const parts=car.children.filter(obj=>obj.name.startsWith(prefix+'_'));
    const tire=parts.find(obj=>obj.material.name==='wheels.3');
    if(!tire)throw new Error('Missing wheel assembly: '+prefix);
    const bounds=new THREE.Box3().setFromObject(tire,true);
    const pivot=new THREE.Group();
    bounds.getCenter(pivot.position);
    car.add(pivot);
    for(const part of parts)pivot.attach(part);
    return {pivot,radius:(bounds.max.y-bounds.min.y)/2};
  });
  car.position.y=.001;
  scene.add(car);
  const modelSize=new THREE.Box3().setFromObject(car).getSize(new THREE.Vector3());
  const shadowImage=document.createElement('canvas');shadowImage.width=shadowImage.height=128;
  const shadowContext=shadowImage.getContext('2d'),gradient=shadowContext.createRadialGradient(64,64,12,64,64,64);gradient.addColorStop(0,'rgba(0,0,0,.65)');gradient.addColorStop(.6,'rgba(0,0,0,.4)');gradient.addColorStop(1,'rgba(0,0,0,0)');shadowContext.fillStyle=gradient;shadowContext.fillRect(0,0,128,128);
  const contact=new THREE.Mesh(new THREE.PlaneGeometry(5.3,2.5),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowImage),transparent:true,depthWrite:false,opacity:.62}));contact.rotation.x=-Math.PI/2;contact.position.set(0,.012,0);scene.add(contact);
  const landscape=createLandscape({scene,hdr,...road,key,rim,fill,roofFill,lampMaterials,renderer});
  // Yaw, elevation and distance in car space. Orbit around the car instead
  // of interpolating a straight line through the passenger compartment.
  const views={follow:[.84,.16,8.9],side:[.04,.12,9.6],rear:[-.91,.18,8.8],aerial:[.63,.94,10.8]};
  const shots=[[.81,.108,8.9],[.4,.085,9.25],[.07,.117,9.6],[-.58,.129,9.15],[-.99,.132,9.6],[-.28,.125,9.85],[.55,.109,9.21],[.94,.078,8.55]];
  let activeView='auto',lightMode='auto',frame,previous=0,distance=0,paused=reduced.matches;
  let ready=false,dirty=true;
  let chapter=window.driveChapter||0,clock=timeForChapter(chapter);
  const presets={dawn:0,dusk:2,night:3};
  const orbit=[...shots[0]];
  const target=[...orbit];
  function setView(view){
    if(view!=='auto'&&!views[view])return;
    activeView=view;
    document.querySelectorAll('[data-camera]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.camera===view)));
    host.dataset.view=view;
    wake();
  }
  function setLight(mode){
    if(mode!=='auto'&&!Object.hasOwn(presets,mode))return;
    lightMode=mode;
    document.querySelectorAll('[data-light]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.light===mode)));
    host.dataset.light=mode;
    wake();
  }
  function setPaused(value){
    paused=value;
    motion.setAttribute('aria-pressed',String(paused));
    motion.querySelector('span').textContent=paused?'继续行驶':'暂停行驶';
    previous=0;
    wake();
  }
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,2400/host.clientWidth));
    renderer.setSize(host.clientWidth,host.clientHeight,false);
    wake();
  }
  function pose([yaw,pitch,radius],center=false){
    const w=host.clientWidth,h=host.clientHeight;
    const planar=radius*Math.cos(pitch);
    camera.position.set(planar*Math.sin(yaw),.69+radius*Math.sin(pitch),planar*Math.cos(yaw));
    camera.lookAt(lookAt);
    camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.max(center?.31:.235,(center?.68:.555)*h/w)));
    camera.setViewOffset(w,h,center?0:-w*.198,center?0:-h*.037,w,h);
    camera.updateProjectionMatrix();
  }
  function draw(time){
    frame=undefined;
    if(document.hidden||host.dataset.state!=='ready')return;
    const dt=previous?Math.min(.09,(time-previous)/1000):0;
    previous=time;
    const destination=THREE.MathUtils.clamp(window.driveChapter||0,0,shots.length-1);
    const ease=(a,b)=>reduced.matches||Math.abs(a-b)<.0001?b:THREE.MathUtils.damp(a,b,6.5,dt);
    chapter=ease(chapter,destination);
    const timeTarget=presets[lightMode]??timeForChapter(chapter);
    clock=ease(clock,timeTarget);
    const p=chapter;
    const i=Math.min(shots.length-2,Math.floor(p));
    const blend=THREE.MathUtils.smoothstep(p-i,.03,.97);
    let moving=chapter!==destination||clock!==timeTarget;
    for(let k=0;k<3;k++){
      target[k]=activeView==='auto'?THREE.MathUtils.lerp(shots[i][k],shots[i+1][k],blend):views[activeView][k];
      const delta=target[k]-orbit[k];
      if(reduced.matches||Math.abs(delta)<.0001)orbit[k]=target[k];
      else {orbit[k]+=delta*(1-Math.exp(-dt*8));moving=true;}
    }
    if(!paused){
      distance+=dt*8.2;
      highway.position.x=period/2-((distance+period/2)%period);
      for(const axle of axles)axle.pivot.rotation.z=-(distance/axle.radius)%TAU;
    }
    if(dirty||moving||!paused){
      landscape.update(chapter,clock,orbit[0],distance,lightMode);
      pose(orbit);
      renderer.render(scene,camera);
      dirty=moving;
    }
    if(!paused||moving)schedule();
  }
  function schedule(){
    if(ready&&!frame&&!document.hidden&&host.dataset.state==='ready')frame=requestAnimationFrame(draw);
  }
  function wake(){dirty=true;schedule();}
  function snapshot(center=true){
    pose(orbit,center);
    renderer.render(scene,camera);
    const png=canvas.toDataURL('image/png');
    pose(orbit);
    renderer.render(scene,camera);
    return png;
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;fallback(new Error('WebGL context lost'));});
  resize();setLight('auto');setView('auto');setPaused(paused);
  reportProgress(88,'调整后视镜，点亮车灯');
  pose(orbit);
  landscape.update(chapter,clock,orbit[0],distance,lightMode);
  await renderer.compileAsync(scene,camera);
  if(host.dataset.state==='fallback')return;
  reportProgress(96,'公路已铺好');
  renderer.render(scene,camera);
  await new Promise(requestAnimationFrame);
  if(host.dataset.state==='fallback')return;
  renderer.render(scene,camera);
  host.dataset.state='ready';
  ready=true;
  document.querySelectorAll('[data-camera]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.camera)));
  document.querySelectorAll('[data-light]').forEach(b=>b.addEventListener('click',()=>setLight(b.dataset.light)));
  motion.addEventListener('click',()=>setPaused(!paused));
  new ResizeObserver(resize).observe(host);
  reduced.addEventListener('change',()=>setPaused(reduced.matches));
  window.addEventListener('drive:scroll',wake);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){cancelAnimationFrame(frame);frame=undefined;}
    else {previous=0;wake();}
  });
  window.yearbookScene={
    setView,setLight,setPaused,snapshot,
    getState(){return {scenery:landscape.getLabel(),chapter,clock,view:activeView,light:lightMode,paused,distance,orbit:[...orbit],
      axles:axles.map(a=>({angle:a.pivot.rotation.z,radius:a.radius})),triangles:renderer.info.render.triangles,
      calls:renderer.info.render.calls,revision:THREE.REVISION,model:'Tesla 2018 Model 3',author:'Ameer Studio',
      source:'models/model-3/model.glb',modelDimensions:modelSize.toArray(),environment:'Kloppenheim 06 Pure Sky HDR'};}
  };
  window.dispatchEvent(new Event('yearbook:scene-ready'));
  wake();
}
