// The campus is static in world coordinates. Sort whole triangles once so
// every pass can trim off-screen spans without rewriting GPU buffers.
const campusFixedOrder=new Set(['bridgepane','tnglass','flag','flag2','star',
 'hedge5','hedge6','mlLeaf','mlLeaf2','mlLeaf3','s12Hedge']);
// Only thin trim on this list can be omitted. Several materials also occur
// on solid walls and roofs, so classify each triangle by two size limits.
// Values are [maximum altitude to longest edge, longest edge, cutoff in m].
const campusFineParts={
 ivory:[.125,1.44,217],tjbSill:[.096,2.2,212],stonebase:[.12,.71,231],
 glow:[.127,.34,289],w10Cut:[.102,2.68,197],stone:[.073,1.22,208],
 frame:[.103,4.5,198],steel:[.114,4.5,213],lead:[.095,3.6,186],
 jamb:[.16,3.6,242],AC:[.56,1.12,462],ash:[.096,3.8,204],
 rcCoffee:[.08,3,195],rcMetal:[.115,3,207],tj12Frame:[.091,3.6,204],
 wi10wood:[.042,1.6,187],ly12Sill:[.085,3.1,188]
};
// Sparse decorative layers. Retain the two other willow leaf colours.
const campusFineLayers={
 d7Mortar:99,foam:175,sed10:193,sed10b:140,sed10c:166,
 wi10a:198,wi10d:263,w10Crown:231,w10Flower:262,metalbar11:183,rail8:195
};
// The economy renderer only shortens the reach of decorative layers.
// Leave structural walls, terrain and the road surface continuous.
const economyReach={
 AC:145,frame:218,jamb:238,edging:187,curb:163,steel:239,lead:260,
 hedge5:183,hedge6:183,wi10b:294,wi10c:311,wi10wood:317,glow:284,
 stripe:208,chalk:190,d7Mortar:92,s12Wire:118,tjbSill:170,
 w11Seal:127,w11Notice:168,ly12Sill:173,tj12Frame:192,metalbar11:123
};
function campusIsFine(v,i,spec){
 const x=v[i+3]-v[i],y=v[i+4]-v[i+1],z=v[i+5]-v[i+2];
 const a=v[i+6]-v[i],b=v[i+7]-v[i+1],c=v[i+8]-v[i+2];
 const length2=Math.max(x*x+y*y+z*z,a*a+b*b+c*c,(x-a)**2+(y-b)**2+(z-c)**2);
 if(length2>spec[1]*spec[1])return false;
 const u=y*c-z*b,w=z*a-x*c,h=x*b-y*a;
 return u*u+w*w+h*h<=spec[0]*spec[0]*length2
}
// One 8-bit Hilbert curve for local faces. Adjacent cells always share
// an edge, including at the large quadrant boundaries around the origin.
const campusCellOrder=(()=>{
 const lookup=new Uint16Array(65536);
 for(let index=0;index<65536;index++){
  let x=0,z=0,bits=index;
  for(let size=1;size<256;size<<=1,bits>>=2){
   const a=(bits>>1)&1,b=(bits^a)&1;
   if(!b){
    const tmp=x;
    x=a?size-1-z:z;z=a?size-1-tmp:tmp
   }
   x+=a*size;z+=b*size
  }
  lookup[x+(z<<8)]=index
 }
 return lookup
})();
const campusBins=new Uint32Array(131072);
function campusSpatialSort(k,v,spec){
 const bins=campusBins.subarray(0,spec?131072:65536);
 bins.fill(0);
 const code=spec?new Uint32Array(v.length/9):new Uint16Array(v.length/9);
 const scale=k==='hills'?1/192:1/48; // 64 m hill cells, 16 m elsewhere
 for(let t=0,i=0;i<v.length;t++,i+=9){
  const x=Math.floor((v[i]+v[i+3]+v[i+6])*scale)+128;
  const z=Math.floor((v[i+2]+v[i+5]+v[i+8])*scale)+128;
  let key=campusCellOrder[(x&255)|((z&255)<<8)];
  if(spec&&campusIsFine(v,i,spec))key+=65536;
  code[t]=key;bins[key]+=9
 }
 for(let n=0,i=0;i<bins.length;i++){
  const length=bins[i];bins[i]=n;n+=length
 }
 const out=new Float32Array(v.length),boundary=spec?bins[65536]:v.length;
 for(let t=0,i=0;i<v.length;t++,i+=9){
  const key=code[t],j=bins[key];bins[key]=j+9;
  for(let q=0;q<9;q++)out[j+q]=v[i+q]
 }
 return [out,boundary]
}
const campusClip=new T.Frustum(),campusView=new T.Matrix4(),
 campusLens=new T.Matrix4(),campusVP=new T.Matrix4();
function campusFrustum(cam){
 if(!campusView.equals(cam.matrixWorldInverse)||!campusLens.equals(cam.projectionMatrix)){
  campusView.copy(cam.matrixWorldInverse);campusLens.copy(cam.projectionMatrix);
  campusClip.setFromProjectionMatrix(campusVP.multiplyMatrices(campusLens,campusView))
 }
 return campusClip
}
const campusEye=new T.Vector3();
function campusTrim(o,k,v,step,reach,lean){
 const geom=o.geometry,n=v.length/3,boxes=[];
 // The shader bends willow leaves and fountain jets slightly.
 const margin=k==='foam'?.25:k.startsWith('wi10')?.08:.03;
 const all=new T.Box3();
 for(let i=0;i<n;i+=step){
  const box=new T.Box3().setFromArray(v.subarray(3*i,3*(i+step)));
  all.union(box);boxes.push(box.expandByScalar(margin))
 }
 // Reuse block bounds for the coarse test, then fit the exact point radius.
 const c=all.getCenter(new T.Vector3());
 let r2=0;
 for(let i=0;i<v.length;i+=3){
  const x=v[i]-c.x,y=v[i+1]-c.y,z=v[i+2]-c.z;
  r2=Math.max(r2,x*x+y*y+z*z)
 }
 geom.boundingSphere=new T.Sphere(c,Math.sqrt(r2)+margin);
 function select(cam){
  const fast=quality===0&&!studioOpen&&!shotInProgress&&!frozen;
  const cap=fast&&economyReach[k]?Math.min(reach||Infinity,economyReach[k]):reach;
  const limited=cap>0&&!cam.isOrthographicCamera&&lean(cam);
  const factor=cam===camera?Math.max(1,Math.abs(cam.projectionMatrix.elements[5])*.5):
   cam===wetEye?.54:cam===waterView||cam===gymCam7?.76:.31;
  // Shorten the range of thin trim only when it falls below a pixel.
  // Main-pass stills and the shadow camera retain the default cutoffs.
  const interactive=limited&&cam===camera&&!frozen&&!shotInProgress&&!studioOpen;
  // A resolution change under load must never toggle entire rows of trim.
  const detail=interactive?clamp(fullHeight/880,.54,1):1;
  const distance=limited?cap*factor*detail:0;
  if(limited)campusEye.setFromMatrixPosition(cam.matrixWorld);
  const clip=campusFrustum(cam);
  let first=0,end=boxes.length;
  while(first<end&&(!clip.intersectsBox(boxes[first])||limited&&boxes[first].distanceToPoint(campusEye)>distance))first++;
  while(end>first&&(!clip.intersectsBox(boxes[end-1])||limited&&boxes[end-1].distanceToPoint(campusEye)>distance))end--;
  if(end===first)o.geometry.setDrawRange(0,0);
  else o.geometry.setDrawRange(first*step,Math.min(n,end*step)-first*step)
 }
 // The map bake sees every face. Shadow passes and reflections have
 // their own projections and must never inherit the last camera range.
 o.onBeforeRender=(renderer,world,cam)=>{
  if(world.overrideMaterial)o.geometry.setDrawRange(0,n);
  else select(cam)
 };
 o.onBeforeShadow=(renderer,obj,viewCam,shadowCam)=>select(shadowCam)
}
function campusLean(cam){
 return quality===0||cam!==camera&&!shotInProgress&&!studioOpen&&!frozen
}
// On integrated graphics, reject pixels hidden by large opaque buildings
// before shading the campus. Keep the original vertices and draw order.
// The small positive depth bias leaves ties to the real colour pass.
const campusBlockers=[];
let campusDepthFill=null;
function collectBlockers(v){
 const a=new V(),b=new V(),c=new V();
 for(let i=0;i<v.length;i+=9){
  a.fromArray(v,i);b.fromArray(v,i+3).sub(a);c.fromArray(v,i+6).sub(a);
  if(b.cross(c).lengthSq()<64)continue; // area under 4 m²
  for(let j=0;j<9;j++)campusBlockers.push(v[i+j])
 }
}
function getCampusDepthFill(){
 if(!campusDepthFill&&campusBlockers.length){
  const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(campusBlockers,3));
  campusBlockers.length=0;
  const m=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false,polygonOffset:true,polygonOffsetUnits:4});
  const o=new T.Mesh(g,m);
  o.renderOrder=-1;o.visible=false;o.matrixAutoUpdate=false;o.frustumCulled=false;
  scene.add(o);campusDepthFill=o
 }
 return campusDepthFill
}
function addCampusSurface(k,values,makeNormals,lean=campusLean){
 const split=values.length>=36000&&!campusFixedOrder.has(k);
 const spec=campusFineParts[k];
 const [v,boundary]=split?campusSpatialSort(k,values,spec):[values,values.length];
 hfIndexPaving(k,v);
 const m=material(k);
 if(boundary>0)build(boundary<v.length?v.subarray(0,boundary):v,campusFineLayers[k]||0);
 if(boundary<v.length)build(v.subarray(boundary),spec[2]);
 function build(data,reach){
  if(compactGPU&&renderer.capabilities.isWebGL2&&!reach&&!economyReach[k]&&
   !m.transparent&&m.depthWrite&&(m.userData.plaster||k==='city'||k==='roof'))collectBlockers(data);
  // Smaller spans on integrated GPUs save vertex work at the cost of
  // more submissions. Preserve the larger batches on discrete GPUs.
  const step=compactGPU?384:768,capacity=compactGPU?33000:64000;
  const groups=split?Math.ceil(data.length/(3*capacity)):1;
  const slots=Math.ceil(data.length/(3*step));
  for(let g=0;g<groups;g++){
   const start=Math.floor(g*slots/groups)*step*3;
   const end=Math.floor((g+1)*slots/groups)*step*3;
   const v=groups===1?data:data.subarray(start,end);
   const geom=new T.BufferGeometry();
   geom.setAttribute('position',new T.BufferAttribute(v,3));
   if(makeNormals)makeNormals(geom,v);else geom.computeVertexNormals();
   const o=new T.Mesh(geom,m);
   o.castShadow=!['bridgepane','tnglass','grass','hills','stripe','chalk','road','glass','lake','skyglass'].includes(k);
   o.receiveShadow=true;o.matrixAutoUpdate=false;
   if(split||v.length>=36000||economyReach[k])campusTrim(o,k,v,step,reach,lean);
   if(k==='lake')lakeCoverage.bind(o);
   if(k==='gymMirror')gymCoverage.bind(o);
   // Share terrain positions across faces on integrated GPUs. Only normals
   // change. Triangle order, heights, footprint and clipping spans are exact.
   if(m.userData.plaster||['grass','hills','lawn','turf','m8Turf'].includes(k)){
    let smooth=null;
    if(compactGPU&&(k==='grass'||k==='hills')&&split&&v.length>=7200){
     smooth=new T.BufferGeometry().setAttribute('position',geom.attributes.position).setAttribute('normal',geom.attributes.normal);
     shareSurfaceVertices(smooth,true);
     if(smooth.index)smooth.boundingSphere=geom.boundingSphere;
     else smooth=null
    }
    groundMeshes.push({mesh:o,k,base:m,full:geom,smooth})
   }
   // Coplanar neighbouring windows can share a position but not local UVs.
   if(roomGlass.has(k))panelCoordinates(geom);
   else shareSurfaceVertices(geom);
   if(k==='bronze')markWillowTrunks(geom);
   scene.add(o)
  }
 }
}

// Reuse only bit-identical vertices in a spatial block. Compare the flat
// normal too, so hard corners and both sides of every triangle survive.
// drawRange still addresses the original sequence of triangle corners.
function shareSurfaceVertices(g,smooth=false){
 const {position,normal}=g.attributes,n=position.count;
 if(n<96||n>65534)return;
 const word=a=>new Uint32Array(a.array.buffer,a.array.byteOffset,n*3);
 const p=word(position),q=word(normal);
 const size=1<<Math.ceil(Math.log2(2*n)),mask=size-1;
 const slots=new Uint16Array(size),ids=new Uint16Array(n),source=new Uint16Array(n);
 let used=0;
 for(let i=0,j=0;i<n;i++,j+=3){
  const a=p[j],b=p[j+1],c=p[j+2],u=q[j],v=q[j+1],w=q[j+2];
  let h=Math.imul(a,73856093)^Math.imul(b,19349663)^Math.imul(c,83492791)^(smooth?0:u^v^w);
  h=(h^(h>>>16))&mask;
  for(;;){
   const hit=slots[h];
   if(!hit){source[used]=i;ids[i]=used;slots[h]=++used;break}
   const at=source[hit-1]*3;
   if(a===p[at]&&b===p[at+1]&&c===p[at+2]&&(smooth||u===q[at]&&v===q[at+1]&&w===q[at+2])){
    ids[i]=hit-1;break
   }
   h=(h+1)&mask
  }
 }
 if(used*12>n*10)return;
 for(const a of smooth?[position]:[position,normal]){
  const dest=new Float32Array(used*3),src=a.array;
  for(let i=0,j=0;i<used;i++){
   const k=3*source[i];dest[j++]=src[k];dest[j++]=src[k+1];dest[j++]=src[k+2]
  }
  g.setAttribute(a===position?'position':'normal',new T.BufferAttribute(dest,3))
 }
 g.setIndex(new T.BufferAttribute(ids,1))
 if(smooth){g.deleteAttribute('normal');g.computeVertexNormals()}
}

// A visible shoreline polygon can still be hidden behind a hill or building.
// Query its normal opaque draw once, after terrain and buildings. Never wait
// for a result. On sharp camera changes and for stills, render the mirror.
function mirrorCoverage(){
 let query=null,waiting=false,recording=false,misses=0,modeAt='',lens=0,aspect=0;
 const eye=new V(),orientation=new T.Quaternion();
 const eligible=()=>renderer.capabilities.isWebGL2&&mode!=='fly'&&!studioOpen&&!frozen&&!shotInProgress;
 function bind(mesh){
  mesh.renderOrder=1;
  mesh.onBeforeRender=(r,s,cam)=>{
   if(cam!==camera||waiting||s.overrideMaterial||!eligible())return;
   const gl=r.getContext();
   if(!query)query=gl.createQuery();
   if(!query)return;
   eye.copy(camera.position);orientation.copy(camera.quaternion);
   lens=camera.fov;aspect=camera.aspect;modeAt=mode;
   gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE,query);recording=true
  };
  mesh.onAfterRender=r=>{
   if(!recording)return;
   const gl=r.getContext();
   gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
   recording=false;waiting=true
  }
 }
 function hidden(){
  const valid=eligible()&&modeAt===mode&&camera.aspect===aspect&&Math.abs(camera.fov-lens)<1.5&&
   camera.position.distanceToSquared(eye)<4&&Math.abs(orientation.dot(camera.quaternion))>.9994;
  if(!valid)misses=0;
  if(waiting){
   const gl=renderer.getContext();
   if(gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){
    waiting=false;
    misses=valid&&!gl.getQueryParameter(query,gl.QUERY_RESULT)?misses+1:0
   }
  }
  return valid&&misses>=2
 }
 return {bind,hidden}
}
const lakeCoverage=mirrorCoverage(),gymCoverage=mirrorCoverage();
