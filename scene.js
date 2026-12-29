import * as THREE from './vendor/three/three.module.js';
import {GLTFLoader} from './vendor/three/addons/loaders/GLTFLoader.js';
import {HDRLoader} from './vendor/three/addons/loaders/HDRLoader.js';
import {MeshoptDecoder} from './vendor/three/addons/libs/meshopt_decoder.module.js';

const host=document.querySelector('#drive-scene');
const canvas=document.querySelector('#drive-canvas');
const status=document.querySelector('#scene-status');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const mobile=()=>innerWidth<760;
let renderer;

function fallback(error){
  host.dataset.state='fallback';
  status.textContent='Model 3 静态光影 · 刷新可重试三维画面';
  document.querySelectorAll('[data-camera],[data-light]').forEach(b=>b.disabled=true);
  console.warn('Model 3 scene unavailable',error.message);
}

try{
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,mobile()?1.25:1.6));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.95;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  initialize().catch(fallback);
}catch(error){fallback(error);}

async function initialize(){
  status.textContent='正在载入真实 Model 3 模型…';
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [gltf,hdr]=await Promise.all([
    loader.loadAsync('models/model-3/model.glb',event=>{if(event.total)status.textContent=`Model 3 模型载入 ${Math.round(event.loaded/event.total*100)}%`;}),
    new HDRLoader().loadAsync('environment/kloppenheim_06_puresky_1k.hdr')
  ]);
  const scene=new THREE.Scene();
  hdr.mapping=THREE.EquirectangularReflectionMapping;
  scene.background=hdr;
  scene.backgroundBlurriness=.025;
  scene.backgroundIntensity=.12;
  scene.backgroundRotation.y=1.75;
  const pmrem=new THREE.PMREMGenerator(renderer);
  scene.environment=pmrem.fromEquirectangular(hdr).texture;
  scene.environmentIntensity=.48;
  scene.environmentRotation.y=1.75;
  pmrem.dispose();
  scene.fog=new THREE.FogExp2(0x203449,.016);

  const camera=new THREE.PerspectiveCamera(38,1,.1,280);
  const lookAt=new THREE.Vector3(0,.68,-1.72);
  const desiredCamera=new THREE.Vector3(6.7,2.2,5.6);
  camera.position.copy(desiredCamera);
  const key=new THREE.DirectionalLight(0xf9e2c7,1.85);
  key.position.set(1.5,8,6);key.castShadow=true;
  key.shadow.mapSize.set(mobile()?1024:2048,mobile()?1024:2048);
  Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.5,far:25});
  key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.015;key.shadow.bias=-.00008;key.shadow.radius=3;
  scene.add(key);
  const fill=new THREE.HemisphereLight(0xaec9e4,0x26302f,.35);scene.add(fill);
  const rim=new THREE.DirectionalLight(0xa7c8ef,1.8);rim.position.set(-5,3.2,-7);scene.add(rim);
  // The HDR is the reflection source; a broad directional fill keeps trim readable.
  const roofFill=new THREE.DirectionalLight(0xdae8ff,.55);roofFill.position.set(-1,5,-2);scene.add(roofFill);

  const roadZ=x=>Math.sin(x*.047)*5.1;
  const roadAngle=Math.atan2(roadZ(.1)-roadZ(-.1),.2);
  function terrainY(x,z){
    const distance=Math.max(0,Math.abs(z-roadZ(x))-4.7);
    const blend=THREE.MathUtils.smoothstep(distance,2,32);
    const waves=Math.sin(x*.038+z*.032)*2.8+Math.cos(z*.079-x*.022)*1.9+Math.sin(x*.16+z*.13)*.7+Math.cos(x*.31-z*.21)*.18;
    return -.13+blend*(3.2+waves+distance*.05);
  }
  const terrainGeometry=new THREE.PlaneGeometry(230,200,130,110);terrainGeometry.rotateX(-Math.PI/2);
  const vertex=terrainGeometry.attributes.position,colors=[];
  const dark=new THREE.Color(0x17242a),light=new THREE.Color(0x374941);
  for(let i=0;i<vertex.count;i++){
    const x=vertex.getX(i),z=vertex.getZ(i),height=terrainY(x,z);vertex.setY(i,height);
    const shade=THREE.MathUtils.clamp(.25+height*.035+Math.sin(x*.27+z*.2)*.075,0,1);
    const color=dark.clone().lerp(light,shade);colors.push(color.r,color.g,color.b);
  }
  terrainGeometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));terrainGeometry.computeVertexNormals();
  const terrain=new THREE.Mesh(terrainGeometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,envMapIntensity:.16}));terrain.receiveShadow=true;scene.add(terrain);

  const grain=asphaltTexture();
  const roadMaterial=new THREE.MeshStandardMaterial({color:0x424a52,map:grain,roughness:.86,metalness:.03,bumpMap:grain,bumpScale:.022,envMapIntensity:.15});
  const road=ribbon(0,7.1,roadMaterial,.005);road.receiveShadow=true;scene.add(road);
  const paintMaterial=new THREE.MeshStandardMaterial({color:0xc6c7bd,roughness:.92,metalness:0,envMapIntensity:.16});
  scene.add(ribbon(-3.3,.075,paintMaterial,.014),ribbon(3.3,.075,paintMaterial,.014));
  const dummy=new THREE.Object3D();
  const lanes=new THREE.InstancedMesh(new THREE.BoxGeometry(2.8,.008,.095),paintMaterial,38);
  for(let i=0;i<38;i++){
    const x=-110+i*6;
    dummy.position.set(x,.015,roadZ(x));dummy.rotation.set(0,-Math.atan(Math.cos(x*.047)*.2397),0);dummy.updateMatrix();lanes.setMatrixAt(i,dummy.matrix);
  }
  scene.add(lanes);
  function ribbon(offset,width,material,y){
    const position=[],uv=[],index=[];
    for(let i=0;i<=260;i++){
      const x=-115+i*230/260,z=roadZ(x),normal=new THREE.Vector2(-Math.cos(x*.047)*.2397,1).normalize();
      for(const side of [-1,1]){const shift=offset+width/2*side;position.push(x+normal.x*shift,y,z+normal.y*shift);uv.push(x*.35,(side+1)/2);}
      if(i<260){const k=i*2;index.push(k,k+1,k+2,k+1,k+3,k+2);}
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(index);geometry.computeVertexNormals();return new THREE.Mesh(geometry,material);
  }
  function asphaltTexture(){
    const image=document.createElement('canvas');image.width=image.height=256;
    const ctx=image.getContext('2d'),pixels=ctx.createImageData(256,256);let seed=38271;
    for(let i=0;i<pixels.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;const n=104+(seed>>>24)*.3;pixels.data[i]=n;pixels.data[i+1]=n+3;pixels.data[i+2]=n+5;pixels.data[i+3]=255;}
    ctx.putImageData(pixels,0,0);
    const texture=new THREE.CanvasTexture(image);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(1,3);texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return texture;
  }
  // Thin metal barriers and natural verges replace the oversized roadside props.
  const barrierMaterial=new THREE.MeshStandardMaterial({color:0x697983,metalness:.62,roughness:.44,envMapIntensity:.6});
  const posts=new THREE.InstancedMesh(new THREE.BoxGeometry(.055,.62,.07),barrierMaterial,60);
  for(let i=0;i<60;i++){
    const x=-100+Math.floor(i/2)*7,side=i%2?1:-1;dummy.position.set(x,.28,roadZ(x)+side*4.0);dummy.rotation.set(0,0,0);dummy.updateMatrix();posts.setMatrixAt(i,dummy.matrix);
  }
  scene.add(posts);
  for(const side of [-1,1]){
    const points=[];for(let i=0;i<=160;i++){const x=-110+i*220/160;points.push(new THREE.Vector3(x,.61,roadZ(x)+side*4.0));}
    const rail=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),180,.045,5,false),barrierMaterial);scene.add(rail);
  }
  const grassImage=document.createElement('canvas');grassImage.width=64;grassImage.height=128;
  const grassContext=grassImage.getContext('2d');grassContext.strokeStyle='#ffffff';grassContext.lineCap='round';
  for(let i=0;i<11;i++){grassContext.lineWidth=1.2;grassContext.beginPath();grassContext.moveTo(32+(i-5)*2,127);grassContext.quadraticCurveTo(18+i*3,75,8+i*5,28+Math.abs(i-5)*10);grassContext.stroke();}
  const grassMap=new THREE.CanvasTexture(grassImage);
  const grassMaterial=new THREE.MeshStandardMaterial({color:0x5a6556,map:grassMap,alphaTest:.35,side:THREE.DoubleSide,roughness:1,envMapIntensity:.1});
  const grass=new THREE.InstancedMesh(new THREE.PlaneGeometry(.6,.45),grassMaterial,480);
  for(let i=0;i<480;i++){
    const x=Math.sin(i*43.125)*78,side=i%2?1:-1,z=roadZ(x)+side*(4.7+Math.abs(Math.cos(i*9.257))*14);
    const scale=.5+Math.abs(Math.sin(i*17.27))*.8;
    dummy.position.set(x,terrainY(x,z)+scale*.2,z);dummy.rotation.set(0,i*2.39,0);dummy.scale.setScalar(scale);dummy.updateMatrix();grass.setMatrixAt(i,dummy.matrix);
  }
  // Fine vegetation stays low and subordinate to the vehicle silhouette.
  grass.material.opacity=.55;grass.material.transparent=true;scene.add(grass);dummy.scale.setScalar(1);

  const car=gltf.scene;car.name='Tesla_2018_Model_3_Ameer_Studio';
  const materialCache=new Map(),lampMaterials=[];
  car.traverse(object=>{
    if(!object.isMesh)return;
    object.material=(Array.isArray(object.material)?object.material:[object.material]).map(original=>{
      if(materialCache.has(original))return materialCache.get(original);
      const name=original.name.toLowerCase();let material=original.clone();
      if(name.startsWith('primary')){
        material=new THREE.MeshPhysicalMaterial({name:original.name,color:0x04070a,metalness:.2,roughness:.22,clearcoat:1,clearcoatRoughness:.12,normalMap:original.normalMap,aoMap:original.aoMap,aoMapIntensity:.6,envMapIntensity:1.1});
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
  car.rotation.y=-roadAngle;car.position.set(0,.025,-1.72);scene.add(car);
  const modelBounds=new THREE.Box3().setFromObject(car),modelSize=modelBounds.getSize(new THREE.Vector3());
  const shadowImage=document.createElement('canvas');shadowImage.width=shadowImage.height=128;
  const shadowContext=shadowImage.getContext('2d'),gradient=shadowContext.createRadialGradient(64,64,12,64,64,64);gradient.addColorStop(0,'rgba(0,0,0,.65)');gradient.addColorStop(.6,'rgba(0,0,0,.4)');gradient.addColorStop(1,'rgba(0,0,0,0)');shadowContext.fillStyle=gradient;shadowContext.fillRect(0,0,128,128);
  const contact=new THREE.Mesh(new THREE.PlaneGeometry(5.3,2.5),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowImage),transparent:true,depthWrite:false,opacity:.62}));contact.rotation.x=-Math.PI/2;contact.rotation.z=roadAngle;contact.position.set(0,.017,-1.72);scene.add(contact);

  let activeView='follow',lightMode='dusk',visible=true,frame,lastFrame=0,settlingUntil=performance.now()+1900;
  const pointer=new THREE.Vector2();
  function setLight(mode){
    lightMode=mode;const dawn=mode==='dawn';
    scene.backgroundIntensity=dawn?.65:.12;scene.environmentIntensity=dawn?.85:.48;
    scene.fog.color.set(dawn?0x808b91:0x203449);scene.fog.density=dawn?.010:.016;
    key.color.set(dawn?0xffe0bc:0xf1dec7);key.intensity=dawn?3.1:1.85;
    fill.intensity=dawn?.65:.35;rim.intensity=dawn?1.25:1.8;renderer.toneMappingExposure=dawn?1.05:.95;
    lampMaterials.forEach(material=>material.emissiveIntensity=dawn?.12:.65);
    document.querySelectorAll('[data-light]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.light===mode)));
    host.dataset.light=mode;settlingUntil=performance.now()+1300;wake();
  }
  function setView(view){
    activeView=view;
    const positions={follow:[6.7,2.2,5.6],side:[.2,1.95,8.8],rear:[-7.1,2.35,5.2],aerial:[5.8,10,7.2]};
    if(!positions[view])return;
    desiredCamera.set(...positions[view]);
    document.querySelectorAll('[data-camera]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.camera===view)));
    host.dataset.view=view;settlingUntil=performance.now()+1900;
    if(reduced.matches)camera.position.copy(desiredCamera);wake();
  }
  function resize(){
    renderer.setSize(host.clientWidth,host.clientHeight,false);
    camera.aspect=host.clientWidth/host.clientHeight;camera.fov=mobile()?44:38;camera.updateProjectionMatrix();settlingUntil=performance.now()+500;wake();
  }
  function render(time=performance.now()){
    frame=undefined;if(!visible||document.hidden)return;
    if(time-lastFrame<30&&!reduced.matches){wake();return;}lastFrame=time;
    const next=desiredCamera.clone();if(!mobile()&&!reduced.matches){next.x+=pointer.x*.18;next.y+=pointer.y*.1;}
    camera.position.lerp(next,reduced.matches?1:.085);camera.lookAt(lookAt);renderer.render(scene,camera);
    if(time<settlingUntil&&!reduced.matches)wake();
  }
  function wake(){if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(render);}
  host.addEventListener('pointermove',event=>{if(event.pointerType==='mouse'){const rect=host.getBoundingClientRect();pointer.set((event.clientX-rect.left)/rect.width-.5,.5-(event.clientY-rect.top)/rect.height);settlingUntil=performance.now()+400;wake();}});
  host.addEventListener('pointerleave',()=>{pointer.set(0,0);settlingUntil=performance.now()+500;wake();});
  document.querySelectorAll('[data-camera]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.camera)));
  document.querySelectorAll('[data-light]').forEach(b=>b.addEventListener('click',()=>setLight(b.dataset.light)));
  new ResizeObserver(resize).observe(host);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){settlingUntil=performance.now()+350;wake();}else if(frame){cancelAnimationFrame(frame);frame=undefined;}},{rootMargin:'100px'}).observe(host);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake();else if(frame){cancelAnimationFrame(frame);frame=undefined;}});
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();if(frame)cancelAnimationFrame(frame);fallback(new Error('WebGL context lost'));});
  window.yearbookScene={setView,setLight,snapshot(){camera.position.copy(desiredCamera);camera.lookAt(lookAt);renderer.render(scene,camera);return canvas.toDataURL('image/png');},getState(){return{view:activeView,light:lightMode,visible,triangles:renderer.info.render.triangles,calls:renderer.info.render.calls,revision:THREE.REVISION,model:'Tesla 2018 Model 3',author:'Ameer Studio',source:'models/model-3/model.glb',modelDimensions:modelSize.toArray(),environment:'Kloppenheim 06 Pure Sky HDR'};}};
  resize();setView('follow');setLight('dusk');camera.lookAt(lookAt);renderer.render(scene,camera);host.dataset.state='ready';
  status.textContent='Model 3 · 真实车型网格与 HDR 光影';
  window.dispatchEvent(new CustomEvent('yearbook:scene-ready'));
}
