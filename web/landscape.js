// All additions live in world space. A fixed seed stabilises small features
// across launches and gives the same placement in every weather preset.
function seeded(n){
 return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
}
const avenue=(u,v)=>[384.5+u*.99169+v*.12864,-627.6-u*.12864+v*.99169];
// Match the 1 m horizontal slab segments and the longer metal inlays
// to the continuous road grade, without changing the steps at either end.
function fitAvenue(k,vertices){
 const joint=k==='curb';
 if(!joint&&k!=='stone'&&k!=='tread')return vertices;
 const c=Math.cos(.129),s=Math.sin(.129);
 for(let i=0;i<vertices.length;i+=3){
  const x=vertices[i]-384.5,z=vertices[i+2]+627.6;
  if(x< -5||x>43||z<61||z>262)continue;
  const u=Math.abs(x*c-z*s),v=x*s+z*c;
  if(v<63.4||v>260.6)continue;
  const height=9.26+3*clamp((233-v)/169,0,1),rise=vertices[i+1]-height;
  if(joint){
   const edge=Math.abs(u-4*Math.round(u/4));
   if(u>8.04||Math.abs(edge-.0275)>.002||Math.abs(v-Math.round(v))>.002||Math.abs(rise)>.06)continue;
   vertices[i+1]=height+(rise>-.018?.002:-.04)
  }else if(Math.abs(u-9)<.002&&Math.abs(rise)<.011)vertices[i+1]=height
 }
 return vertices
}
// Terrain-draped verges can extend straight up the two abutments. Only
// reject steep sidewalk faces inside the embankment, never the deck or lane.
let omittedVergeTriangles=0;
function cleanAbutments(vertices){
 let end=0;
 for(let i=0;i<vertices.length;i+=9){
  const x=(vertices[i]+vertices[i+3]+vertices[i+6])/3,z=(vertices[i+2]+vertices[i+5]+vertices[i+8])/3;
  let omit=false;
  if(x> -86&&x<192&&z> -299&&z< -194){
   const y=(vertices[i+1]+vertices[i+4]+vertices[i+7])/3;
   for(const [[a,b],[c,d],height] of D.bridges){
    const dx=c-a,dz=d-b,len=Math.hypot(dx,dz);
    const along=((x-a)*dx+(z-b)*dz)/len,side=Math.abs((x-a)*dz-(z-b)*dx)/len;
    const u=Math.min(along,len-along);
    if(side>18||u<2.9||u>9.2||y>=height-.49)continue;
    const p=vertices[i+3]-vertices[i],q=vertices[i+4]-vertices[i+1],r=vertices[i+5]-vertices[i+2];
    const s=vertices[i+6]-vertices[i],t=vertices[i+7]-vertices[i+1],v=vertices[i+8]-vertices[i+2];
    const nx=q*v-r*t,ny=r*s-p*v,nz=p*t-q*s;
    if(nx*nx+nz*nz>.24*ny*ny){omit=true;break}
   }
  }
  if(omit){omittedVergeTriangles++;continue}
  if(i!==end)vertices.copyWithin(end,i,i+9);
  end+=9
 }
 return vertices.subarray(0,end)
}
let rainVeil,pointsLamp,fieldDetails=[],blueHour,drizzle;
const vehicleTints=[0xc93718,0x096571,0xc4cdd0,0x2b3550,0x8f2031];
let paintIndex=0;
function setPaint(i){
 stability?.reset();
 wetHistory.mood=-1;
 paintIndex=(i+vehicleTints.length)%vehicleTints.length;
 const body=car.getObjectByName('Pearl body');
 if(body)body.material.color.setHex(vehicleTints[paintIndex]);
 if($('paint'))$('paint').style.setProperty('--paint','#'+vehicleTints[paintIndex].toString(16).padStart(6,'0'))
}
function makeOptics(){
 const points=[],seeds=[],rng=seeded(531);
 for(let i=0;i<5200;i++){
  const x=rng()*44,y=rng()*20,z=rng()*44,f=rng();
  points.push(x,y,z,x,y,z);seeds.push(f,0,f,1)
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('state',new T.Float32BufferAttribute(seeds,2));
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,
 uniforms:{tm:clock,top:{value:topMap.texture}},
 vertexShader:`attribute vec2 state;uniform float tm;uniform sampler2D top;varying float intensity;
 void main(){
  float n=state.x;
  vec3 center=cameraPosition;
  vec3 drift=vec3(1.78+sin(tm*.6)*.35,-12.-n*5.,.76);
  vec3 q=mod(position+drift*tm-center+vec3(22.,10.,22.),vec3(44.,20.,44.))-vec3(22.,10.,22.);
  vec3 w=q+center+drift*state.y*(.010+.013*n);
  vec2 mask=texture2D(top,(vec2(848.,720.)+w.xz*vec2(1.,-1.))/2048.).rg;
  float roof=mask.x*144.-16.;
  intensity=(.18+.82*state.y)*(.06+.21*n)*smoothstep(1.,4.,length(q))*(1.-smoothstep(13.,22.,length(q)));
  intensity*=smoothstep(roof-.32,roof+.04,w.y+mask.y*3.);
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }`,
 fragmentShader:`varying float intensity;void main(){
  gl_FragColor=vec4(.53,.72,.79,intensity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 rainVeil=new T.LineSegments(g,m);rainVeil.frustumCulled=false;rainVeil.renderOrder=9;rainVeil.visible=false;scene.add(rainVeil);
 const lamp=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(D.lamps.flat(),3));
 pointsLamp=new T.Points(lamp,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{weather:weatherUniform,height:{value:720}},
  vertexShader:`uniform float height;varying float amount;
   void main(){
    vec4 view=modelViewMatrix*vec4(position,1.);
    amount=1.-smoothstep(110.,525.,-view.z);
    view.z+=min(.45,-view.z*.09);
    gl_Position=projectionMatrix*view;
    gl_PointSize=clamp(height*projectionMatrix[1][1]*1.66/max(.2,-view.z),2.,178.);
   }`,
  fragmentShader:`uniform vec4 weather;varying float amount;
   void main(){
    vec2 o=gl_PointCoord-.5;
    float t=length(o)*2.;
    float f=exp(-t*5.8)*.75+.067*exp(-t*t*4.);
    float glint=.147*exp(-abs(o.y)*87.-abs(o.x)*9.);
    gl_FragColor=vec4(1.,.60,.26,(f+glint)*amount*weather.y*1.27*(1.-smoothstep(.58,1.,t)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`}));
 pointsLamp.renderOrder=8;scene.add(pointsLamp)
}
function clusterGeometry(rng,flowers=false){
 const p=[],n=[],c=[],ix=[];
 const leafCount=flowers?32:55;
 for(let i=0;i<leafCount;i++){
  const a=2.39996*i,r=.44*Math.sqrt(rng()),v=Math.sqrt(.26-r*r);
  const x=r*Math.cos(a),z=r*Math.sin(a),y=.17+v*.41+.071*rng(),yaw=rng()*6.283;
  const long=new V(Math.cos(yaw),.68*rng()-.15,Math.sin(yaw)).normalize();
  const side=new V(-Math.sin(yaw),0,Math.cos(yaw));
  const normal=new V().crossVectors(side,long).normalize().lerp(new V(x,.6,z).normalize(),.45).normalize();
  const len=.09+.126*rng(),w=len*(.27+.09*rng()),o=new V(x,y,z);
  const stem=o.clone().addScaledVector(long,-.42*len);
  const tip=o.clone().addScaledVector(long,.68*len);tip.y-=.024;
  const k=p.length/3,lum=(.55+.67*rng())*(.37+1.62*y);
  const green=new T.Color().setRGB(lum*.081,lum*.171,lum*.032);
  for(let [u,l] of [[stem,.39],[o.clone().addScaledVector(side,-w),.86],[o.clone().add(new V(0,.026,0)),1],[o.clone().addScaledVector(side,w),.96],[tip,1.19]]){
    p.push(u.x,u.y,u.z);n.push(normal.x,normal.y,normal.z);c.push(green.r*l,green.g*l,green.b*l)
  }
  ix.push(k,k+1,k+2,k+1,k+4,k+2,k+2,k+4,k+3,k+3,k,k+2);
  if(flowers&&i%3===1){
   const petal=new T.Color(i%2===0?0xffb9b5:0xffecce);
   const b=o.clone().add(new V(0,.108*rng()+.056,0));
   for(let j=0;j<5;j++){
    const a=1.2566*j+yaw,v=new V(Math.cos(a),.34+.41*rng(),Math.sin(a)).multiplyScalar(.062);
    const t=new V(-Math.sin(a),0,Math.cos(a)).multiplyScalar(.026),idx=p.length/3;
    for(const [v1,u]of [[b,.55],[b.clone().addScaledVector(v,.61).add(t),.96],[b.clone().add(v),1.22],[b.clone().addScaledVector(v,.61).sub(t),.98]]){
     p.push(...v1.toArray());n.push(...normal.toArray());c.push(petal.r*u,petal.g*u,petal.b*u)
    }
    ix.push(idx,idx+1,idx+2,idx,idx+2,idx+3)
   }
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setIndex(ix);return g
}
function addBeds(){
 const rng=seeded(813),leaf=clusterGeometry(rng),petal=clusterGeometry(rng,true);
 const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 m.onBeforeCompile=s=>{
  receiveCampusShadow(s);
  s.uniforms.wind=clock;s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`
  #include <begin_vertex>
  transformed.x+=.012*position.y*sin(wind*1.95+position.x*15.+instanceMatrix[3].z*.56);`);
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;')
 };
 const groups=new Map();
 function plant(x,y,z,w,h,flower=false,rot=0){
  const key=[Math.floor(x/55),Math.floor(z/55),Number(flower)].join('/');
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push({x,y,z,w,h,flower,rot});
 }
 // Top, shoulders and sides of the continuous beds on Dingxin Avenue.
 for(const sg of [-1,1]){
  for(let v=103.8;v<250.7;v+=.425){
   for(let u of [11.19,11.65,12.17]){
    const [x,z]=avenue(sg*(u+rng()*.13-.065),v+rng()*.256);
    const h=level(x,z,'road');
    plant(x,h+.85+rng()*.088,z,.68+rng()*.25,.65+rng()*.35,rng()<.087,6.28*rng());
    if(u<11.5){
     for(let row=0;row<3;row++){
      const [fx,fz]=avenue(sg*(11.04+.11*rng()),v+rng()*.33);
      plant(fx,h+.135+row*.318+rng()*.085,fz,.51+rng()*.22,.695,false,sg*1.17)
     }
    }
   }
  }
  for(let v=38;v<66;v+=.5){
   const [x,z]=avenue(sg*(v<46?24.84:17.3),v);
   plant(x,level(x,z)+.09,z,.84,.93,true)
  }
 }
 // Actual hedge face positions from the embedded mesh, thinned in world cells.
 const occupied=new Set();
 scene.traverse(o=>{
  if(!o.isMesh||![mat.hedge5,mat.hedge6,mat.mlLeaf,mat.mlLeaf2,mat.mlLeaf3,mat.s12Hedge].includes(o.material))return;
  const a=o.geometry.attributes.position;
  for(let i=0;i<a.count;i+=3){
   const x=(a.getX(i)+a.getX(i+1)+a.getX(i+2))/3,z=(a.getZ(i)+a.getZ(i+1)+a.getZ(i+2))/3,y=Math.max(a.getY(i),a.getY(i+1),a.getY(i+2));
   const key=(Math.floor(x*1.82)+4096)*8192+Math.floor(z*1.82);
   if(occupied.has(key)||y-level(x,z)<.17)continue;
   occupied.add(key);plant(x,y-.135,z,.69+rng()*.46,.55+rng()*.39,rng()<.052)
  }
 });
 // Low, discontinuous vines root in the sloping banks, clear of both decks.
 const ivy=seeded(406);
 for(const [[ax,az],[bx,bz],deck] of D.bridges){
  const d=Math.hypot(bx-ax,bz-az),dx=(bx-ax)/d,dz=(bz-az)/d;
  const road=level((ax+bx)*.5,(az+bz)*.5,'road');
  for(const end of [0,1])for(let i=0;i<690;i++){
   const v=ivy()*36-18,s=3.7+ivy()*3.65,u=end?d-s:s;
   const x=ax+dx*u-dz*v,z=az+dz*u+dx*v;
   const h=level(x,z,'road');
   if(h<road+.51||h>deck-.8)continue;
   const slope=Math.abs(level(x+.52*dx,z+.52*dz,'road')-level(x-.52*dx,z-.52*dz,'road'));
   if(slope<.39||Math.sin(v*.82+u*.65)+ivy()*1.5<.13)continue;
   plant(x,h-.12,z,.48+ivy()*.48,.59+ivy()*.77)
  }
 }
 // Keep the outside contour of every leaf, including flowers. Only its
 // centre crease disappears under a pixel. Distant meshes share attributes.
 function simpleBed(full){
  const coarse=new T.BufferGeometry(),ix=[],a=full.index.array;
  for(const name in full.attributes)coarse.setAttribute(name,full.attributes[name]);
  for(let i=0;i<a.length;){
   if(a[i+2]===a[i+5]){
    const k=a[i];ix.push(k,k+1,k+4,k,k+4,k+3);i+=12
   }else{for(let j=0;j<6;j++)ix.push(a[i++])}
  }
  coarse.setIndex(ix);return coarse
 }
 const plain=simpleBed(leaf),bloom=simpleBed(petal),t=new T.Object3D();
 for(const section of groups.values()){
  const batches=new Map();
  for(const q of section){
   q.angle=q.rot?0:rng()*6.28;
   const g=.7+rng()*.4;
   q.tint=q.flower?new T.Color(1,.85+rng()*.16,.72):new T.Color(g*(.8+rng()*.32),g,g*(.76+rng()*.46));
   const key=section.length>=425?Math.floor(q.x/18)*256+Math.floor(q.z/18):0;
   if(!batches.has(key))batches.set(key,[]);
   batches.get(key).push(q)
  }
  for(const arr of batches.values()){
   const full=arr[0].flower?petal:leaf,obj=new T.InstancedMesh(full,m,arr.length);
   arr.forEach(({x,y,z,w,h,rot,angle,tint},i)=>{
    t.position.set(x,y,z);t.rotation.set(0,angle,rot);t.scale.set(w,h,w);t.updateMatrix();
    obj.setMatrixAt(i,t.matrix);obj.setColorAt(i,tint)
   });
   obj.computeBoundingSphere();obj.receiveShadow=true;scene.add(obj);fieldDetails.push(obj);
   obj.userData.full=full;obj.userData.plain=arr[0].flower?bloom:plain
  }
 }
}
function addLeafLitter(){
 const rng=seeded(2076),p=[],c=[];
 for(const side of [-1,1]){
  for(let j=0;j<1808;j++){
   const v=68+rng()*180,ed=9-Math.pow(rng(),3)*5.68;
   const [x,z]=avenue(side*ed,v);
   const y=9+clamp((233-v)/169,0,1)*3+.268;
   const l=.039+rng()*.065,w=l*.46,a=rng()*6.28;
   const s=Math.sin(a),o=Math.cos(a);
   const k=new T.Color([0x958048,0xc88c37,0x83582a,0xa59241,0x718439][j%5]);
   for(const [r,u,b,q]of [[-l,0,0,.74],[0,w,0,.9],[0,0,.014,1.16],[0,w,0,.9],[l,0,.005,1.02],[0,0,.014,1.16],[l,0,.005,1.02],[0,-w,0,.95],[-l,0,0,.74]]){
    p.push(x+o*r-s*u,y+b,z+s*r+o*u);c.push(k.r*q,k.g*q,k.b*q)
   }
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();
 const o=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));o.receiveShadow=true;scene.add(o)
}
function vehicleDetails(){
 const cv=document.createElement('canvas');cv.width=1024;cv.height=288;
 const c=cv.getContext('2d');c.scale(2,2);c.fillStyle='#15528d';c.fillRect(0,0,512,144);c.strokeStyle='#d9edff';c.lineWidth=5;c.strokeRect(7,7,498,130);
 c.fillStyle='#eef6ff';c.font='bold 86px "Microsoft YaHei",sans-serif';c.textAlign='center';c.fillText('华 凤 · 1946',256,102,467);
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
 const plate=new T.Mesh(new T.PlaneGeometry(.451,.126),new T.MeshStandardMaterial({map:tex,roughness:.32,emissiveMap:tex,emissive:0x888888}));
 plate.position.set(0,.539,2.204);car.add(plate);
 const front=plate.clone();front.position.z=-2.204;front.rotation.y=Math.PI;car.add(front);
 const windowMap=document.createElement('canvas');windowMap.width=512;windowMap.height=96;
 const w=windowMap.getContext('2d');w.font='bold 74px Bahnschrift,Arial';w.textAlign='center';w.fillStyle='#e5e7e3';w.fillText('H  U  A  F  E  N  G',256,75,490);
 const label=new T.Mesh(new T.PlaneGeometry(.49,.092),new T.MeshStandardMaterial({map:new T.CanvasTexture(windowMap),metalness:.34,roughness:.18,alphaTest:.45}));
 label.position.set(0,.726,2.184);car.add(label);
 setPaint(0);installSuspension()
}
function createLandscape(){
 makeOptics();addBeds();addLeafLitter();streetFixtures();goalNets();vehicleDetails();
 teaCounter();produceDisplay()
}
function updateWeather(){
 if(!rainVeil)return;
 rainVeil.visible=tod===3;pointsLamp.visible=tod!==1;
 const lamp=car?.getObjectByName('Running lights');
 if(lamp)lamp.material.emissiveIntensity=tod===2?4.2:tod===3?2.55:.61
}
function livingCampus(){treeRange();localVisibility();
 pointsLamp.material.uniforms.height.value=renderHeight;
 const reach=quality===2?92:quality===1?64:17;
 const crease=quality===2?42:quality===1?24:8;
 for(const o of fieldDetails){
  const d=o.boundingSphere.center.distanceToSquared(camera.position),r=o.boundingSphere.radius;
  o.visible=d<(r+reach)**2;
  if(!o.visible)continue;
  const {full,plain}=o.userData;
  if(d>(r+crease+2)**2)o.geometry=plain;
  else if(d<(r+crease-2)**2)o.geometry=full
 }
 if(rainVeil.visible)rainVeil.geometry.setDrawRange(0,[3100,7800,10400][quality]);
}

// Level of detail only changes the index range. All coarser crowns point
// at the same vertex, normal, UV and growth buffers as the complete tree.
const woodLots=[],standGeometry=new Map();
function standMesh7(src,step,pick,order){
 const g=new T.BufferGeometry(),index=[];
 const count=src.attributes.position.count/step;
 for(const name in src.attributes){
  const a=src.attributes[name],size=a.itemSize,data=new Float32Array(count*pick.length*size);
  let n=0;
  for(let i=0;i<a.count;i+=step)for(const j of pick)for(let k=0;k<size;k++)
   data[n++]=a.array[(i+j)*size+k];
  g.setAttribute(name,new T.BufferAttribute(data,size))
 }
 for(let i=0;i<count;i++)for(const j of order)index.push(i*pick.length+j);
 g.setIndex(index);g.computeBoundingSphere();return g
}
function crownFans7(src){
 const g=standMesh7(src,12,[0,1,4,7,2],[0,1,4,1,2,4,2,3,4,3,0,4]);
 if(!g.attributes.shoot)g.setAttribute('shoot',new T.BufferAttribute(new Float32Array(g.attributes.position.count*4),4));
 return g
}
function registerStand(leaf,bark,kind){
 if(!standGeometry.has(kind)){
  const src=leaf.geometry,b=bark.geometry;
  const pole=b.userData.pole;
  // Below a pixel, cross two tapered silhouettes instead of processing
  // fourteen nearly coincident triangles per trunk.
  const hollow=new T.BufferGeometry(),stems=[];
  for(const [x,z] of [[.017,0],[0,.017]])stems.push(-x,-.065,-z,x,-.065,z,0,kind===1?.94:.79,0);
  hollow.setAttribute('position',new T.Float32BufferAttribute(stems,3));hollow.computeVertexNormals();
  const lines=[];
  for(let i=0;i<stems.length;i+=3)lines.push(stems[i],stems[i+2],stems[i+1]);
  hollow.setAttribute('barkPath',new T.Float32BufferAttribute(lines,3));
  const full=crownFans7(src);
  const levels=src.userData.ends.map((count,i)=>{
   const g=i?new T.BufferGeometry():full;
   if(i){
    for(const name in full.attributes)g.setAttribute(name,full.attributes[name]);
    g.setIndex(full.index);g.boundingSphere=full.boundingSphere
   }
   g.setDrawRange(0,count);
   return [g,[b,pole,hollow,hollow][i]]
  });
  standGeometry.set(kind,levels)
 }
 // Batch by species and detail, rather than by an entire neighbourhood.
 // Each tree occupies one slot. A level change swaps at most two instances.
 const n=leaf.count,tiers=[];
 for(const [crown,stem] of standGeometry.get(kind)){
  const a=new T.InstancedMesh(crown,leaf.material,n),b=new T.InstancedMesh(stem,bark.material,n);
  a.customDepthMaterial=treeDepth(true);b.customDepthMaterial=treeDepth(false);
  a.instanceMatrix.setUsage(T.DynamicDrawUsage);
  b.instanceMatrix=a.instanceMatrix;
  a.instanceColor=new T.InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
  b.instanceColor=new T.InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
  for(const o of [a,b]){
   o.castShadow=o.receiveShadow=true;o.frustumCulled=o.matrixAutoUpdate=o.visible=false;
   o.boundingSphere=new T.Sphere(new V(),5000);o.count=0;scene.add(o)
  }
  const lot={leaf:a,bark:b,kind,lod:tiers.length,distance:Infinity,order:new Uint32Array(n),min:n,max:0};
  lot.total=lot.front=lot.main=0;
  for(const o of [a,b]){
   o.onBeforeRender=(r,s,cam)=>{
    o.count=s.overrideMaterial?lot.total:cam===camera?lot.main:cam===waterView?lot.front:lot.total
   };
   o.onAfterRender=o.onBeforeShadow=()=>{o.count=lot.total}
  }
  woodLots.push(lot);tiers.push(lot)
 }
 stands7.push({leaf,bark,tiers,seen:new Uint8Array(n),levels:new Uint8Array(n).fill(4),slots:new Uint32Array(n)})
}
const stands7=[],standPoint7=new V(1e6,1e6,1e6);
const standBands7=[[30,123,302],[62,281,694],[90,423,1012]];
const standForward7=new V(),standAxis7=new V();
const standRotation7=new T.Quaternion(),standRight7=new V(),standUp7=new V();
let standQuality7=-1,standHalf7=0,standTrim7=false,standLensX7=0,standLensY7=0;
function changeTree7(src,lot,slot,id){
 const a=lot.leaf,orig=src.leaf;
 lot.order[slot]=id;src.slots[id]=slot;
 for(let i=slot*16,j=id*16;i<slot*16+16;)a.instanceMatrix.array[i++]=orig.instanceMatrix.array[j++];
 for(let i=slot*3,j=id*3;i<slot*3+3;i++,j++){
  a.instanceColor.array[i]=orig.instanceColor.array[j];
  lot.bark.instanceColor.array[i]=src.bark.instanceColor.array[j]
 }
 lot.min=Math.min(slot,lot.min);lot.max=Math.max(slot+1,lot.max)
}
// Two partitions of the same buffer. The lake keeps the wider
// horizontal cone. Shadows and other mirrors see the complete lot.
function splitStand(src,lot,end,threshold){
 const {order}=lot,seen=src.seen;
 let i=0;
 while(i<end){
  if(seen[order[i]]>=threshold){i++;continue}
  while(end>i&&seen[order[end-1]]<threshold)end--;
  if(i===end)break;
  const id=order[i];
  changeTree7(src,lot,i++,order[--end]);changeTree7(src,lot,end,id)
 }
 return i
}
function treeRange(bake=false){
 // A failed renderer callback must not leave a shortened draw count.
 for(const lot of woodLots)lot.leaf.count=lot.bark.count=lot.total;
 const capture=studioOpen||shotInProgress||frozen;
 const level=capture?2:quality,p=camera.position;
 const trim=!bake&&level===0,changed=standQuality7!==level||trim!==standTrim7;
 const bands=standBands7[level];
 foliageEye.value.copy(p);foliageBands.value.fromArray(bands);
 if(changed&&!bake&&standQuality7>=0){
  lastShadow.x=1e5;lastLake=lastGymLight7=-1;
  if(campusSun.visible)campusSun.shadow.needsUpdate=true
 }
 // Keep all nearby blockers, including trees outside the main view that
 // may appear in a mirror. Farther out, include a margin for fast pans.
 const tanY=Math.tan(camera.fov*Math.PI/360)/camera.zoom,tanX=tanY*camera.aspect;
 const lensX=Math.atan(tanX),lensY=Math.atan(tanY),half=Math.atan(Math.hypot(tanX,tanY));
 camera.getWorldDirection(standForward7);
 if(!bake&&!changed&&standPoint7.distanceToSquared(p)<9&&
    Math.abs(standLensX7-lensX)<.04&&Math.abs(standLensY7-lensY)<.04&&Math.abs(standHalf7-half)<.04&&
    Math.abs(standRotation7.dot(camera.quaternion))>Math.cos(.059))return;
 // Reserve .118 radians for rotation (including roll), .04 for the
 // lens and a little more for projection jitter at the screen edges.
 standRotation7.copy(camera.quaternion);standLensX7=lensX;standLensY7=lensY;
 standRight7.set(1,0,0).applyQuaternion(standRotation7);
 standUp7.set(0,1,0).applyQuaternion(standRotation7);
 const ax=Math.min(Math.PI/2,lensX+.165),ay=Math.min(Math.PI/2,lensY+.165);
 const sx=Math.sin(ax),cx=Math.cos(ax),sy=Math.sin(ay),cy=Math.cos(ay);
 // Project the padded view cone onto the horizontal plane. The reflected
 // view keeps the same azimuth but has a wider lens and reversed pitch.
 const wide=Math.atan(Math.tan(half)/.89)+.205;
 const projected=1-standForward7.y**2-Math.sin(wide)**2;
 const limit=wide>=Math.PI/2||projected<=0?-1:Math.sqrt(projected);
 const cutoff=Math.cos(Math.min(Math.PI,half+.258));
 standAxis7.copy(standForward7);standHalf7=half;
 standQuality7=bake?-1:level;standTrim7=trim;standPoint7.copy(p);
 // The sun cache follows altitude and can survive an in-place tilt.
 // Retain off-axis casters as its square footprint and offset grow.
 const keepRadius=Math.max(147,3.8*p.y);
 const keep2=keepRadius*keepRadius;
 const a=bands[0]**2,b=bands[1]**2,c=bands[2]**2;
 for(const src of stands7){
  const {leaf,levels,tiers,slots}=src,matrices=leaf.instanceMatrix.array;
  for(const lot of tiers)lot.distance=Infinity;
  for(let i=0,j=12;i<leaf.count;i++,j+=16){
   const x=matrices[j]-p.x,y=matrices[j+1]+4-p.y,z=matrices[j+2]-p.z;
   const d=x*x+y*y+z*z;
   const from=levels[i];
   let to=bake?1:d>c?3:d>b?2:d>a?1:0;
   const along=x*standAxis7.x+z*standAxis7.z;
   const radius=1.5*Math.abs(matrices[j-7])+4;
   let passes=0;
   if(bake)passes=2;
   else if(limit<0||along+radius>=limit*Math.sqrt(x*x+z*z)){
    // Whole-crown bound in world units, plus the cached 3 m of travel.
    const h=Math.abs(matrices[j-7]),dy=y+.55*h-4,pad=1.6*h+3.5;
    const depth=along+dy*standAxis7.y;
    const right=x*standRight7.x+dy*standRight7.y+z*standRight7.z;
    const up=x*standUp7.x+dy*standUp7.y+z*standUp7.z;
    passes=Math.abs(right)*cx<=depth*sx+pad&&Math.abs(up)*cy<=depth*sy+pad?2:1
   }
   src.seen[i]=passes;
   if(trim&&d>keep2&&along+y*standAxis7.y<Math.sqrt(d)*cutoff)to=4;
   if(to!==from){
    if(!changed&&to<4&&from<4&&Math.abs(to-from)===1&&Math.abs(Math.sqrt(d)-bands[Math.min(to,from)])<6)to=from;
    else{
     if(from<4){
      const last=tiers[from],slot=slots[i],tail=--last.leaf.count;
      if(slot!==tail)changeTree7(src,last,slot,last.order[tail])
     }
     if(to<4)changeTree7(src,tiers[to],tiers[to].leaf.count++,i);
     levels[i]=to
    }
   }
   if(to<4&&d<tiers[to].distance)tiers[to].distance=d
  }
  for(const lot of tiers){
   const {leaf:a,bark:b}=lot;
   lot.total=a.count;
   lot.front=splitStand(src,lot,lot.total,1);
   lot.main=splitStand(src,lot,lot.front,2);
   lot.distance=Math.sqrt(lot.distance);
   b.count=a.count;a.visible=b.visible=a.count>0;
   if(lot.min<lot.max){
    for(const attr of [a.instanceMatrix,a.instanceColor,b.instanceColor]){
     const old=attr.updateRanges[0],begin=lot.min*attr.itemSize,end=lot.max*attr.itemSize;
     if(old){
      const finish=Math.max(end,old.start+old.count);
      old.start=Math.min(begin,old.start);old.count=finish-old.start
     }else attr.addUpdateRange(begin,end-begin);
     attr.needsUpdate=true
    }
    lot.min=leaf.count;lot.max=0
   }
  }
 }
}

// Projected pavement mirror. On sloping roads the plane is fitted to the
// decks under the camera; high camera angles fall back to a height-field ray.
const wetEye=new T.PerspectiveCamera();
const wetTarget=new T.WebGLRenderTarget(800,450,{depthBuffer:true,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
const wetUniforms={roadMirror:{value:null},roadProject:{value:new T.Matrix4()},roadPlane:{value:new T.Vector4()},
 roadShift:{value:new T.Vector4(0,0,0,0)},roadTurn:{value:new T.Quaternion()},roadFactor:{value:0}};
const wetHistory={t:-1,position:new V(),rotation:new T.Quaternion(),mood:-1,lens:0,aspect:0,
 car:false,signal:0,vehicle:new V(),orientation:new T.Quaternion(),mode:'',rig:0};
const wetDirection=new V(),wetPoint=new V(),wetNormal=new V(),wetPlane=new T.Plane(),wetN=new T.Vector4(),wetCorner=new T.Vector4();
function wetPavement(){
 const u=wetUniforms,last=wetHistory,shift=u.roadShift.value;
 u.roadFactor.value=0;shift.set(0,0,0,0);
 if(weatherUniform.value.x<=0||quality===0||camera.position.y-level(camera.position.x,camera.position.z)>14){last.mood=-1;return}
 const eye=camera.position,now=clock.value,lens=camera.fov;
 const signal=car.visible?hfSignal.value.x+2*hfSignal.value.y:0;
 if(!shotInProgress&&last.mood===tod&&last.mode===mode&&last.aspect===camera.aspect&&last.car===car.visible&&last.rig===cameraRig&&last.signal===signal){
  const move=eye.distanceToSquared(last.position),angle=camera.quaternion.angleTo(last.rotation);
  const drive=car.visible,travel=drive?car.position.distanceToSquared(last.vehicle):0;
  const turn=drive?car.quaternion.angleTo(last.orientation):0,zoom=Math.abs(lens-last.lens);
  const steady=Math.max(move,travel)<.00018&&angle<.0007&&turn<.0007&&zoom<.015;
  // Reuse only on the same grade and deck. Bound pose error even at low fps.
  const a=drive?last.vehicle:last.position,b=drive?car.position:eye,p=u.roadPlane.value;
  const lift=Math.abs((a.x-b.x)*p.x+(a.y-b.y)*p.y+(a.z-b.z)*p.z);
  const slow=quality===1,age=now-last.t;
  if(steady||(age>=0&&age<(slow?.078:.046)&&zoom<1.15&&lift<.055&&
    Math.max(move,travel)<(slow?1.5:.72)&&angle<(slow?.052:.032)&&turn<(slow?.041:.029))){
   if(drive){
    // Map this pose to the captured one. A light about .86 m above the
    // pavement also has parallax if the chase arm swings or rises.
    const turn=u.roadTurn.value.copy(car.quaternion).invert().premultiply(last.orientation);
    const norm=wetNormal.set(p.x,p.y,p.z),height=norm.dot(eye)+p.w;
    const mirrored=wetDirection.copy(eye).addScaledVector(norm,-2*height).sub(b).applyQuaternion(turn).add(a);
    const parallax=.86/(.86+Math.max(.27,height)),cached=wetEye.position;
    shift.set(a.x-b.x+(cached.x-mirrored.x)*parallax,a.y-b.y+(cached.y-mirrored.y)*parallax,
      a.z-b.z+(cached.z-mirrored.z)*parallax,1)
   }
   u.roadFactor.value=1;return
  }
 }
 last.mood=-1;
 const dir=camera.getWorldDirection(wetDirection);
 const x=mode==='drive'?pos.x:eye.x+dir.x*2,z=mode==='drive'?pos.z:eye.z+dir.z*2;
 const layer=trail?.id===4?'road':trail?.id===5?'tunnel':trail?.id===1||trail?.id===2?'deck':'auto';
 const y=hfWheelHeight(x,z,level(x,z,layer));
 const planePoint=wetPoint.set(x,y-.035,z);
 const h=(xx,zz)=>hfWheelHeight(xx,zz,clamp(level(xx,zz,layer),y-.32,y+.32));
 const gx=clamp((h(x+1.8,z)-h(x-1.8,z))/3.6,-.155,.155);
 const gz=clamp((h(x,z+1.8)-h(x,z-1.8))/3.6,-.155,.155);
 const norm=wetNormal.set(-gx,1,-gz).normalize();
 const plane=wetPlane.setFromNormalAndCoplanarPoint(norm,planePoint);
 const dist=plane.distanceToPoint(eye);if(dist<.27)return;
 const cam=wetEye;
 cam.position.copy(eye).addScaledVector(norm,-2*dist);
 cam.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(norm);
 cam.lookAt(dir.reflect(norm).add(cam.position));cam.updateMatrixWorld();
 cam.projectionMatrix.copy(camera.projectionMatrix);
 const a=cam.projectionMatrix.elements;a[0]*=.92;a[5]*=.92;
 u.roadProject.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
 u.roadPlane.value.set(norm.x,norm.y,norm.z,plane.constant);
 plane.constant-=.096;plane.applyMatrix4(cam.matrixWorldInverse);
 const n=wetN.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
 const corner=wetCorner.set((Math.sign(n.x)+a[8])/a[0],(Math.sign(n.y)+a[9])/a[5],-1,(1+a[10])/a[14]);
 // No reflected ray reaches the plane when the lens points entirely up.
 const span=n.dot(corner);if(!(span>1e-5))return;
 n.multiplyScalar(2/span);
 a[2]=n.x;a[6]=n.y;a[10]=n.z+1;a[14]=n.w;
 cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
 const prev=renderer.getRenderTarget(),shadow=renderer.shadowMap.autoUpdate,rain=rainVeil.visible;
 // Avoid a read/write loop even on fragments that do not use the mirror.
 u.roadMirror.value=null;u.roadFactor.value=-1;
 try{
  rainVeil.visible=false;renderer.shadowMap.autoUpdate=false;sky.position.copy(cam.position);
  renderer.setRenderTarget(wetTarget);secondaryPass(false);renderer.render(scene,cam)
 }finally{
  primaryPass();
  renderer.setRenderTarget(prev);renderer.shadowMap.autoUpdate=shadow;sky.position.copy(eye);
  rainVeil.visible=rain;u.roadMirror.value=wetTarget.texture;u.roadFactor.value=0
 }
 last.position.copy(eye);last.rotation.copy(camera.quaternion);last.lens=lens;last.mood=tod;last.t=now;
 last.aspect=camera.aspect;last.mode=mode;last.rig=cameraRig;last.car=car.visible;last.signal=signal;
 if(car.visible){last.vehicle.copy(car.position);last.orientation.copy(car.quaternion)}
 u.roadFactor.value=1
}

// Build a complete cube offscreen, one face per frame at most. Keep the last
// two completed cubes available during the short paint/glass transition.
const cabinProbe={map:{value:null},previous:{value:null},weight:{value:0},fade:{value:1},
 front:null,back:null,history:null,eye:null,position:new V(),last:new V(),mood:-1,face:0,wait:0,stamp:0};
// Give the main view, shadow atlas and planar mirrors priority. New views,
// photos and high quality still populate the car probe before the mirrors.
let mirrorWork=false;
function renderReflections(){
 paneMirror.paneWeight.value=0;
 const c=cabinProbe,road=wetUniforms.roadFactor;
 const later=quality>0&&!shotInProgress&&!frozen&&car.visible&&cameraRig!==2&&
  c.map.value&&c.mood===tod&&car.position.distanceToSquared(c.last)<=256;
 mirrorWork=sun.shadow.needsUpdate;
 road.value=-1;
 if(!later)refreshCoachwork();
 updateMuseum();reflectShore();gymPass7();wetPavement();
 if(later){
  const factor=road.value;
  // A car cubemap must never project the chase camera's road reflection.
  try{road.value=-1;refreshCoachwork(mirrorWork)}
  finally{road.value=factor}
 }
 reflectFacade()
}
function refreshCoachwork(busy=false){
 const c=cabinProbe;
 if(!car.visible||quality===0||cameraRig===2){c.weight.value=0;return}
 if(!c.eye){
  const buffer=()=>new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  c.front=buffer();c.back=buffer();c.history=buffer();c.eye=new T.CubeCamera(.36,335,c.back);
  // CubeCamera.update() normally orients the six children on first use.
  c.eye.coordinateSystem=renderer.coordinateSystem;c.eye.updateCoordinateSystem()
 }
 // Compare consecutive positions. At low frame rates a normal drive can
 // travel more than 16 m during one balanced-quality cube refresh.
 if(c.mood!==tod||car.position.distanceToSquared(c.last)>256){
  c.mood=tod;c.face=c.wait=0;c.map.value=c.previous.value=null;c.weight.value=0;c.fade.value=1
 }
 c.last.copy(car.position);
 const photo=shotInProgress||frozen,moved=car.position.distanceToSquared(c.position);
 if(c.map.value){
  c.weight.value=photo?1:Math.min(1,c.weight.value+.25);
  c.fade.value=photo?1:Math.min(1,c.fade.value+.25);
  if(!c.face&&moved<(photo?.0001:quality===2?2.5:8.6))return;
  if(!photo){
   const age=clock.value-c.stamp;
   // Skip at most one additional frame. A continuously visible lake
   // cannot starve the cubemap, even when the display cadence is low.
   if(c.wait>0&&age<.09||busy&&c.wait===0&&age<.065){c.wait--;return}
  }
 }
 const old=renderer.getRenderTarget(),rain=rainVeil.visible,glow=pointsLamp.visible;
 const skyScale=sky.scale.x,oldShadow=renderer.shadowMap.autoUpdate;
 try{
  car.visible=rainVeil.visible=pointsLamp.visible=false;
  renderer.shadowMap.autoUpdate=false;secondaryPass(true);
  sky.scale.setScalar(.060);
  if(!c.face||photo){
   c.face=0;c.position.copy(car.position);
   c.eye.position.copy(c.position);c.eye.position.y+=1.18;
   c.eye.updateMatrixWorld();c.eye.renderTarget=c.back
  }
  sky.position.copy(c.eye.position);
  // Only explicit still-image export completes all faces synchronously.
  do{
   c.back.texture.generateMipmaps=c.face===5;
   renderer.setRenderTarget(c.back,c.face);
   renderer.render(scene,c.eye.children[c.face]);c.face++
  }while(photo&&c.face<6);
  c.wait=quality===2?0:2;c.stamp=clock.value;
  if(c.face===6){
   c.face=0;
   c.previous.value=c.map.value;c.map.value=c.back.texture;
   c.fade.value=photo||!c.previous.value?1:.25;
   c.weight.value=photo||c.previous.value?1:.25;
   const free=c.history;c.history=c.front;c.front=c.back;c.back=free
  }
 }finally{
  primaryPass();renderer.shadowMap.autoUpdate=oldShadow;renderer.setRenderTarget(old);car.visible=true;rainVeil.visible=rain;pointsLamp.visible=glow;
  sky.scale.setScalar(skyScale);sky.position.copy(camera.position)
 }
}

// The reflections use sub-resolution buffers. Exclude grass blades and
// twig clusters below a pixel, and keep a coarser version of each tree.
const hiddenInReflection=[],simplifiedStands=[];
function secondaryPass(cube,shore=false){
 if(!cube)mirrorWork=true;
 const skip=o=>{if(o?.visible){o.visible=false;hiddenInReflection.push(o)}};
 if(meadow7)skip(meadow7);
 for(const {twigs,branches} of woody7){skip(twigs);skip(branches)}
 for(const o of fieldDetails)skip(o);
 for(const lot of woodLots){
  const far=cube?305:quality===0?380:quality===1?565:815;
  if(lot.distance>far){skip(lot.leaf);skip(lot.bark);continue}
  // Use fixed levels per batch in planar reflections. Crossing a distance
  // threshold with one tree must never change an entire reflected bank.
  const exact=shotInProgress||studioOpen||frozen;
  const tier=shore?(exact?0:quality===0?2:1):
   cube||quality===0?(lot.lod>1?3:1):lot.lod>=2?3:lot.lod===1?2:exact?0:1;
  if(quality<2&&lot.distance>285)skip(lot.bark);
  if(tier<=lot.lod)continue;
  const p=standGeometry.get(lot.kind)[tier];simplifiedStands.push(lot);
  lot.leaf.geometry=p[0];lot.bark.geometry=p[1]
 }
}
function primaryPass(){
 for(const lot of simplifiedStands){
  const p=standGeometry.get(lot.kind)[lot.lod];
  lot.leaf.geometry=p[0];lot.bark.geometry=p[1]
 }
 simplifiedStands.length=0;
 for(const o of hiddenInReflection)o.visible=true;
 hiddenInReflection.length=0
}
