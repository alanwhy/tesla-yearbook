import * as T from './vendor/three/three.module.js';

const {smoothstep:smooth,lerp,seededRandom:random}=T.MathUtils;
const TAU=Math.PI*2;
const color=value=>new T.Color(value);
const palette=(...hex)=>hex.map(color);
function tint(out,colors,t){
  const i=Math.min(colors.length-2,Math.floor(t));
  return out.copy(colors[i]).lerp(colors[i+1],t-i);
}
function paint(size,draw){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  draw(canvas.getContext('2d'),size);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

// The HDR remains the reflection source. A skydome gives the same clouds a
// continuous daylight gradient, amber sunset and finally a clear night sky.
function atmosphere(scene,hdr){
  const uniforms={
    clouds:{value:hdr}, horizon:{value:color(0xffffff)},zenith:{value:color(0xffffff)},
    dusk:{value:0},night:{value:0},heading:{value:0}
  };
  const sky=new T.Mesh(new T.SphereGeometry(241,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D clouds;
      uniform vec3 horizon,zenith;
      uniform float dusk,night,heading;
      varying vec3 ray;
      float hash(vec2 p){return fract(sin(dot(p,vec2(13.63,75.22)))*27461.72);}
      void main(){
        vec3 dir=normalize(ray);
        float y=max(0.,dir.y);
        float az=atan(dir.x,-dir.z);
        vec2 uv=vec2(fract(az/6.2831853+.41),.52+asin(y)*.48);
        float cloud=smoothstep(.35,3.6,texture2D(clouds,uv).g);
        vec3 base=mix(horizon,zenith,smoothstep(.01,.235,y));
        base=mix(base,mix(vec3(1.65,1.65,1.6),vec3(1.7,.52,.22),dusk),cloud*.28*(1.-night));
        float a=az+heading-.16;
        float radius=length(vec2(a,y-mix(.138,.10,dusk)));
        float disk=1.-smoothstep(.018,.019,radius);
        base+=(vec3(1.,.52,.16)*exp(-radius*15.)*1.6+disk*vec3(7.,5.,2.))*dusk*(1.-night);
        vec2 grid=vec2(az,y)*98.;
        float star=hash(floor(grid));
        float starlight=smoothstep(.975,1.,star)*(1.-smoothstep(.016,.12,length(fract(grid)-.5)));
        base+=night*(vec3(starlight)+vec3(.35,.56,1.)*exp(-radius*27.)*.28+vec3(1.4,1.63,1.9)*disk);
        gl_FragColor=vec4(base,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled=false;
  sky.renderOrder=-100;
  scene.add(sky);
  return uniforms;
}

// Window grids and roof details are scaled to the individual tower profiles.
function skyline(instances,period){
  const blocks=[], roofs=[];
  const material=new T.MeshBasicMaterial({transparent:true});
  const facade=paint(512,(c,s)=>{
    const glass=c.createLinearGradient(0,0,0,s);
    glass.addColorStop(0,'#d2e9fb');glass.addColorStop(.46,'#8fb5cd');glass.addColorStop(1,'#385574');
    c.fillStyle=glass;c.fillRect(0,0,s,s);
    for(let i=0;i<20;i++){
      for(let j=0;j<30;j++){
        const x=i*s/20,y=j*s/30;
        c.fillStyle=random()>.48?'rgba(28,51,74,.17)':'rgba(255,255,246,.13)';
        c.fillRect(x,y,25,16);
        if(random()<.12){c.fillStyle='#f2f5f888';c.fillRect(x,y,25,6+random()*8);}
        c.fillStyle='#284360b0';c.fillRect(x,y+15,26,2.4);
        c.fillStyle=i%5===0?'#e0ecf4':'#e0ebf475';c.fillRect(x,y,i%5===0?3:1,18);
      }
    }
  });
  material.map=facade;
  const tones=palette(0x6395bc,0xe7cdb4,0xfaffff,0x447499,0xc4c6c8);
  for(let row=0;row<3;row++){
    for(let i=0;i<22;i++){
      const x=i*period/22+random()*4,z=-43-row*26-random()*7;
      const w=5+random()*5,h=4+random()*11+row*3,depth=5+random()*4;
      const shade=tones[Math.floor(random()*tones.length)];
      for(const offset of [-2*period,-period,0,period]){
        blocks.push([x+offset,h/2,z,w,h,depth,shade]);
        roofs.push([x+offset,h+.17,z,w+.05,.34,depth+.05]);
        roofs.push([x+offset,h+.65,z,w*.55,.92,depth*.6]);
        if(i%4===0)roofs.push([x+offset,h+1.96,z,.09,3,.09]);
      }
    }
  }
  const place=parts=>(i,o)=>{
    const [x,y,z,w,h,d]=parts[i];
    o.position.set(x,y,z);o.scale.set(w,h,d);
  };
  const towers=instances(new T.BoxGeometry(),material,blocks.length,place(blocks));
  blocks.forEach((b,i)=>towers.setColorAt(i,b[6]));
  const rooftop=instances(new T.BoxGeometry(),new T.MeshStandardMaterial({transparent:true,color:0x83919e}),roofs.length,place(roofs));
  const pole=new T.MeshStandardMaterial({color:0x627a85,metalness:.52,roughness:.44,transparent:true});
  const poles=instances(new T.CylinderGeometry(.037,.062,6,8),pole,20,(i,o)=>o.position.set(i*24-240,2.9,-3.95));
  const lights=instances(new T.BoxGeometry(.24,.105,1.58),pole,20,(i,o)=>o.position.set(i*24-240,5.93,-3.22));
  const glass=instances(new T.BoxGeometry(.19,.044,1.2),new T.MeshBasicMaterial({transparent:true}),20,(i,o)=>o.position.set(i*24-240,5.87,-3.13));
  return (city,night)=>{
    for(const obj of [towers,rooftop]){
      obj.position.z=-34*(1-city);
      obj.visible=city>0;
      obj.material.opacity=city;
      obj.material.color.setScalar(1-.86*night);
    }
    for(const obj of [poles,lights,glass]){
      obj.visible=city>0;obj.material.opacity=city;
    }
  };
}

// A canvas tree has hundreds of individually shaded leaf groups. Using two
// slightly different crowns keeps the near rows varied without extra assets.
function crownMap(seed){
  random(seed);
  return paint(512,(c,s)=>{
    function branch(x,y,angle,len,level){
      const ex=x+Math.cos(angle)*len,ey=y+Math.sin(angle)*len;
      c.strokeStyle='#504137';c.lineCap='round';c.lineWidth=level*2.2;
      c.beginPath();c.moveTo(x,y);c.lineTo(ex,ey);c.stroke();
      if(level>1)for(const sign of [-1,1])branch(ex,ey,angle+sign*(.21+random()*.47),len*.72,level-1);
    }
    branch(s/2,s,-1.55,117,6);
    const masses=[];
    for(let k=0;k<128;k++){
      const a=random()*TAU,r=Math.sqrt(random());
      masses.push([256+Math.cos(a)*177*r,193+Math.sin(a)*143*r,24+random()*35]);
    }
    masses.sort((a,b)=>b[1]-a[1]);
    for(const [x,y,r] of masses){
      const light=105+(350-y)*.35+random()*26;
      for(let j=0;j<195;j++){
        const angle=random()*TAU,spread=Math.sqrt(random())*r;
        const value=Math.round(light-30*Math.sin(angle)+random()*48);
        c.fillStyle='rgb('+value+','+value+','+value+')';
        c.beginPath();c.ellipse(x+spread*Math.cos(angle),y+spread*Math.sin(angle)*.72,2+random()*5,2+random()*4,angle,0,TAU);c.fill();
      }
    }
  });
}

function groves(instances,period,elevation){
  const groups=[];
  for(let k=0;k<2;k++){
    const map=crownMap(404+k);
    const positions=Array.from({length:38},(_,i)=>[i*period/38+random()*3,random(),random()]);
    const trees=instances(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
      map,side:T.DoubleSide,alphaTest:.12,transparent:true
    }),positions.length*2,(i,o)=>{
      const [x,d,size]=positions[i%positions.length];
      const z=-8.4-d*13.5,along=x-(i<positions.length?period:0);
      const height=2.6+size*2.75;
      o.position.set(along,elevation(along,z)+height*.5-.09,z);
      o.scale.set(height*(.88+d*.24),height,1);
    });
    const seasons=k===0?palette(0xffafc4,0x78b143,0xf29124,0x995434):palette(0xffdce1,0x3a874e,0xd93d15,0xa44b26);
    const shade=paint(64,(c,s)=>{
      const g=c.createRadialGradient(32,32,0,32,32,32);
      g.addColorStop(0,'#15202b');g.addColorStop(1,'#15202b00');
      c.fillStyle=g;c.fillRect(0,0,s,s);
    });
    const shadow=instances(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
      map:shade,transparent:true,depthWrite:false
    }),positions.length*2,(i,o)=>{
      const [x,d,size]=positions[i%positions.length];
      const along=x-(i<positions.length?period:0),z=-8.4-d*13.5;
      o.position.set(along-.5,elevation(along,z)+.025,z-.4);
      o.rotation.x=-Math.PI/2;
      o.scale.set(4+size*2,3+size*2,1);
    });
    groups.push({trees,seasons,positions,shadow});
  }
  const m=new T.Matrix4(),o=new T.Object3D();
  let lastYaw=Infinity;
  return (season,p,night,yaw)=>{
    const presence=1-smooth(p,1.13,1.71)+smooth(p,3.46,3.99)-smooth(p,5.1,6.1);
    for(const {trees,seasons,positions,shadow} of groups){
      shadow.visible=presence>.005;shadow.material.opacity=.31*presence;
      trees.visible=presence>.005;
      trees.material.opacity=presence;
      tint(trees.material.color,seasons,season).multiplyScalar(1.22-night*.96);
      if(!trees.visible||Math.abs(lastYaw-yaw)<.004)continue;
      for(let i=0;i<trees.count;i++){
        trees.getMatrixAt(i,m);
        m.decompose(o.position,o.quaternion,o.scale);
        o.rotation.y=yaw+(positions[i%positions.length][1]-.5)*.48;
        o.updateMatrix();trees.setMatrixAt(i,o.matrix);
      }
      trees.instanceMatrix.needsUpdate=true;
    }
    lastYaw=yaw;
  };
}

function lakeside(instances,highway,elevation,period){
  const waterMap=paint(512,(c,s)=>{
    c.fillStyle='#349db7';c.fillRect(0,0,s,s);
    for(let j=0;j<4600;j++){
      c.fillStyle=random()>.81?'#a8ecffee':'#14578770';
      c.fillRect(random()*s,random()*s,random()*68,random()*3);
    }
  });
  waterMap.wrapS=waterMap.wrapT=T.RepeatWrapping;waterMap.repeat.set(24,1);
  const surface=new T.PlaneGeometry(period*2,26,192,1);
  const edges=surface.attributes.position;
  for(let i=0;i<edges.count;i++){
    const x=edges.getX(i)/period*TAU;
    if(edges.getY(i)>0)edges.setY(i,12+1.74*Math.sin(4*x)+.64*Math.cos(11*x));
  }
  const water=new T.Mesh(surface,new T.MeshStandardMaterial({
    map:waterMap,roughness:.78,metalness:.09,envMapIntensity:.18,transparent:true
  }));
  water.rotation.x=-Math.PI/2;water.position.set(0,.19,-18.7);highway.add(water);
  // Small boats on the sheltered side of the lake, below the wind farm.
  const boats=[];
  for(let i=0;i<5;i++){
    const along=i*period/5+random()*12;
    const z=-20-random()*8,size=.56+random()*.43;
    for(const offset of [-period,0])boats.push([along+offset,z,size]);
  }
  const boatParts=[];
  function sailPart(geo,tone,height){
    const mat=new T.MeshBasicMaterial({color:tone,transparent:true,side:T.DoubleSide});
    const mesh=instances(geo,mat,boats.length,(i,o)=>{
      const [x,z,size]=boats[i];
      o.position.set(x,.19+height*size,z);
      o.scale.setScalar(size);
    });
    boatParts.push(mesh);
  }
  const main=new T.Shape();
  main.moveTo(-.08,.35);main.lineTo(-.08,2.92);main.lineTo(-1.23,.43);
  const jib=new T.Shape();
  jib.moveTo(.05,.44);jib.lineTo(.05,2.55);jib.lineTo(1.03,.56);
  sailPart(new T.BoxGeometry(2.74,.22,.59),0x314c60,.09);
  sailPart(new T.CylinderGeometry(.016,.024,3.1,5),0x465362,1.55);
  sailPart(new T.ShapeGeometry(main),0xfff9ef,0);
  sailPart(new T.ShapeGeometry(jib),0xe7643a,0);
  const masts=[],rotors=[];
  for(let i=0;i<10;i++){
    const z=-57-random()*9,height=5.7+random()*2.65;
    for(const offset of [-2*period,-period,0,period]){
      const x=i*period/10+offset;
      const y=elevation(x,z)+height-.28;
      masts.push([x,y-height/2,z,height]);
      for(let j=0;j<3;j++)rotors.push([x,y,z+.27,height,i+j*TAU/3]);
    }
  }
  const white=new T.MeshStandardMaterial({color:0xffffff,transparent:true,roughness:.54,side:T.DoubleSide});
  const shafts=instances(new T.CylinderGeometry(.1,.24,1,8),white,masts.length,(i,o)=>{
    const [x,y,z,h]=masts[i];o.position.set(x,y,z);o.scale.y=h;
  });
  const hubs=instances(new T.SphereGeometry(.28,10,8),white,masts.length,(i,o)=>{
    const [x,y,z,h]=masts[i];o.position.set(x,y+h/2,z+.17);o.scale.z=1.72;
  });
  const blade=new T.Shape();
  blade.moveTo(-.006,0);blade.lineTo(-.021,.11);blade.lineTo(.004,.49);blade.lineTo(.012,.12);blade.lineTo(.007,0);
  const blades=instances(new T.ShapeGeometry(blade),white,rotors.length,()=>{});
  blades.frustumCulled=false;
  const rotor=new T.Object3D();
  return (p,distance)=>{
    const strength=smooth(p,1.59,2)*(1-smooth(p,3.08,3.59));
    const sails=smooth(p,1.81,2)*(1-smooth(p,2.32,2.97));
    for(const part of boatParts){
      part.visible=sails>.002;
      part.material.opacity=sails;
      part.position.x=.23*Math.sin(distance*.26);
    }
    for(const obj of [water,blades,shafts,hubs])obj.visible=strength>.002;
    water.material.opacity=strength;
    waterMap.offset.y=distance*.002;
    white.opacity=strength;
    if(!blades.visible)return;
    rotors.forEach(([x,y,z,h,a],i)=>{
      rotor.position.set(x,y,z);
      rotor.scale.setScalar(h);rotor.rotation.z=a+distance*.096;
      rotor.updateMatrix();blades.setMatrixAt(i,rotor.matrix);
    });
    blades.instanceMatrix.needsUpdate=true;
  };
}

function cottages(instances,elevation,period){
  const cabins=[];
  for(let i=0;i<10;i++){
    const z=-13-random()*14;
    for(const offset of [-period,0]){
      const x=i*period/10+offset;
      cabins.push([x,elevation(x,z),z]);
    }
  }
  const parts=[];
  function batch(geo,mat,fn,count=1){
    parts.push(instances(geo,mat,cabins.length*count,(i,o)=>{
      o.position.set(...cabins[Math.floor(i/count)]);
      fn(o,i%count);
    }));
  }
  const timber=new T.MeshStandardMaterial({color:0x6c432d,transparent:true});
  const snow=new T.MeshStandardMaterial({color:0xd6ebff,transparent:true});
  const panes=new T.MeshBasicMaterial({color:0xffaa48,transparent:true});
  batch(new T.BoxGeometry(4.6,2.7,3.2),timber,o=>o.position.y+=.82);
  batch(new T.BoxGeometry(.52,1.7,.46),timber,o=>{o.position.y+=2.69;o.position.x+=1.32;});
  batch(new T.BoxGeometry(5.15,.23,2.47),snow,(o,j)=>{
    o.position.y+=2.56;o.position.z+=j?1:-1;o.rotation.x=j?.54:-.54;
  },2);
  const gable=new T.CylinderGeometry(1.8,1.8,4.55,3);
  gable.rotateY(Math.PI/2);gable.rotateZ(Math.PI/2);
  batch(gable,timber,o=>o.position.y+=1.41);
  batch(new T.BoxGeometry(.35,.69,.06),panes,(o,j)=>{
    o.position.x+=Math.floor(j/2)*2.4-1.4+(j%2)*.41;o.position.y+=1.18;o.position.z+=1.61;
  },4);
  batch(new T.BoxGeometry(.05,.75,.69),panes,(o,j)=>{
    o.position.x+=j?2.31:-2.31;o.position.y+=1.13;
  },2);
  return p=>{
    const a=smooth(p,5.15,6.09);
    for(const obj of parts){obj.visible=a>.002;obj.material.opacity=a;}
  };
}

function weather(scene){
  const geometry=new T.BufferGeometry();
  const coords=[];
  for(let i=0;i<1850;i++)coords.push(random()*34,random()*11,random()*20);
  geometry.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  const uniforms={travel:{value:0},snow:{value:0},leaves:{value:0},spring:{value:0},scale:{value:1}};
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      uniform float travel,snow,leaves,spring,scale;
      varying vec4 shade;
      void main(){
        float seed=fract(position.y*21.);
        float alpha=snow+step(seed,.19)*(leaves+spring);
        float d=travel*(.87+.19*seed);
        vec3 pos=vec3(mod(position.x-d,34.)-17.,mod(position.y-d*.13,11.),position.z-16.);
        pos.x+=.44*sin(position.y+d*.37);
        pos.z+=.36*cos(position.x+d*.22);
        vec4 mv=modelViewMatrix*vec4(pos,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(scale*(1.+seed*2.)*(1.+leaves*.9)/(-mv.z),1.,8.);
        shade=vec4(mix(vec3(.86,.94,1.),mix(vec3(1.,.3,.025),vec3(1.,.67,.77),spring),leaves+spring),alpha*.83*smoothstep(0.,.6,pos.y)*smoothstep(1.,4.,-mv.z));
      }`,
    fragmentShader:`
      varying vec4 shade;
      void main(){
        gl_FragColor=vec4(shade.rgb,shade.a*(1.-smoothstep(.19,.49,distance(gl_PointCoord,vec2(.5)))));
        #include <colorspace_fragment>
      }`
  });
  const points=new T.Points(geometry,material);
  points.frustumCulled=false;points.renderOrder=5;
  scene.add(points);
  return (p,distance)=>{
    uniforms.scale.value=innerWidth/104;
    uniforms.travel.value=distance;
    uniforms.snow.value=smooth(p,5.31,6.26);
    uniforms.spring.value=1-smooth(p,.55,1.62);
    uniforms.leaves.value=smooth(p,3.67,4.36)*(1-smooth(p,4.98,5.5));
  };
}

function headlights(scene){
  const glow=paint(128,(c,s)=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'white');g.addColorStop(.08,'#edf8ffde');
    g.addColorStop(.24,'#c1e7ff55');g.addColorStop(1,'#b6ceff00');
    c.fillStyle=g;c.fillRect(0,0,s,s);
  });
  const beam=paint(256,(c,s)=>{
    for(let x=0;x<s;x++){
      const t=x/s,radius=24+98*t;
      const g=c.createLinearGradient(0,128-radius,0,128+radius);
      g.addColorStop(0,'#c7e4ff00');g.addColorStop(.5,'#c7e4ff');g.addColorStop(1,'#c7e4ff00');
      c.globalAlpha=Math.sin(Math.PI*Math.sqrt(t))*(1-t);c.fillStyle=g;c.fillRect(x,0,1,s);
    }
  });
  const additive={transparent:true,depthWrite:false,blending:T.AdditiveBlending};
  const lenses=[];
  const pool=new T.MeshBasicMaterial({...additive,map:beam});
  for(const side of [-1,1]){
    const lens=new T.Sprite(new T.SpriteMaterial({...additive,map:glow}));
    lens.position.set(2.08,.645,side*.63);lens.scale.set(.94,.41,1);scene.add(lens);
    const rear=new T.Sprite(new T.SpriteMaterial({...additive,map:glow,color:0xff3414}));
    rear.position.set(-2.16,.852,side*.682);rear.scale.set(.77,.29,1);scene.add(rear);
    lenses.push({lens,rear,side});
    const spill=new T.Mesh(new T.PlaneGeometry(8,3.3),pool);
    spill.position.set(6.22,.017,side*.79);spill.rotation.x=-Math.PI/2;scene.add(spill);
  }
  return (amount,yaw)=>{
    for(const {lens,rear,side} of lenses){
      lens.material.opacity=amount*(side<0?smooth(yaw,.94,1.38):smooth(yaw,-.1,.5)*1.9);
      rear.material.opacity=amount*(side<0?smooth(-yaw,.96,1.45):smooth(-yaw,-.2,.52)*1.9);
    }
    pool.opacity=amount*.43;
  };
}

const horizons=palette(0xb5e4ff,0x88dcf8,0xff7920,0x203b66);
const skies=palette(0x3c98ed,0x047bc2,0x823e5c,0x02091e);
const sunlight=palette(0xffebcf,0xfff9ed,0xffac53,0x8bafff);
const edge=palette(0xffebdc,0xc4eeff,0xff7438,0x72aeff);
const fog=palette(0xb1c6d4,0x92c6d7,0xc77c53,0x162b4a);
const meadows=palette(0x7a9748,0x5a9237,0xaf762b,0xe4f1fe);
const needles=palette(0x43724d,0x305d42,0x633f1f,0x3c5670);
const grasses=palette(0xbdcd63,0x8ebd46,0xf4a637,0x8aaccf);
const chapters=['春 · 城市初晴','春 · 樱花大道','夏 · 湖畔','夏 · 风车山丘','秋 · 山间暮色','秋 · 夕照林道','冬 · 初雪','冬 · 星夜'];
const caption=document.querySelector('#scenery');

export function createLandscape({scene,hdr,highway,period,instances,elevation,ground,tuft,forest,
                                 key,rim,fill,roofFill,lampMaterials,renderer}){
  random(424);
  const sky=atmosphere(scene,hdr);
  const buildings=skyline(instances,period);
  const leaves=groves(instances,period,elevation);
  const lake=lakeside(instances,highway,elevation,period);
  const village=cottages(instances,elevation,period);
  const particles=weather(scene);
  const lamps=headlights(scene);
  let label='',last=-1,previousLight=-1,previousMode='';
  function update(p,light,yaw,distance,mode){
    const city=1-smooth(p,.45,1.95);
    const season=smooth(p,.94,2.07)+smooth(p,3.05,4.28)+smooth(p,5.12,6.19);
    const night=smooth(light,2,3);
    const dusk=smooth(light,1.12,2)*(1-night);
    if(last!==p||previousLight!==light||mode!==previousMode){
      const chapter=chapters[Math.round(p)];
      const name=mode==='auto'?chapter:chapter[0]+' · '+({dawn:'晨光',dusk:'暮色',night:'夜晚'})[mode];
      if(name!==label){
        label=name;
        caption.textContent=name;
        document.querySelector('#drive-scene').setAttribute('aria-label','银灰色 Model 3 行驶中，'+name);
      }
      tint(sky.horizon.value,horizons,light);
      tint(sky.zenith.value,skies,light);
      sky.night.value=night;sky.dusk.value=dusk;
      tint(scene.fog.color,fog,light);
      scene.fog.density=.0105-.002*city+.005*night;
      scene.environmentIntensity=.76-.08*dusk-.55*night;
      tint(key.color,sunlight,light);
      tint(rim.color,edge,light);
      key.intensity=2.65-.36*dusk-1.97*night;
      rim.intensity=1.32+1.68*dusk-.26*night;
      fill.intensity=.69-.15*dusk-.44*night;
      roofFill.intensity=.52-.29*night;
      renderer.toneMappingExposure=.99-.08*dusk-.19*night;
      const lampPower=smooth(light,1.74,2.89);
      lampMaterials.forEach(m=>m.emissiveIntensity=.1+lampPower*1.55);

      tint(ground.color,meadows,season);
      tint(tuft.color,grasses,season).multiplyScalar(1-.55*night);
      tint(forest.color,needles,season).multiplyScalar(1-.54*night);
      buildings(city,night);
      village(p);
      last=p;previousLight=light;previousMode=mode;
    }
    lamps(smooth(light,1.74,2.89),yaw);
    sky.heading.value=yaw;
    leaves(season,p,night,yaw);
    lake(p,distance);
    particles(p,distance);
  }
  return {update,getLabel:()=>label};
}
export function timeForChapter(p){
  return smooth(p,0,2.14)+smooth(p,2.95,4.15)+smooth(p,4.95,6.91);
}
