// Every level starts with the same three-dimensional crown. Add side
// branches and individual shoots as the tree gets closer. Canvas bakes a
// handful of leaf clusters once, using the four original CC0 sprig scans.
// Texture coordinates in [2,3] address the cluster atlas in all passes.
function sprigUV(out,index,u,v,cluster=false){
 const margin=cluster?.006:.002;
 u=margin+u*(1-2*margin);v=margin+v*(1-2*margin);
 out.push((cluster?2:0)+((index&1)+u)*.5,((index<2?1:0)+v)*.5)
}
function prepareLeafMaps(){
 const source=tiles.sprigs,random=seeded(52187);
 const atlas=document.createElement('canvas'),side=512;
 atlas.width=atlas.height=side*2;
 const g=atlas.getContext('2d'),cell=source.image.width/2;
 g.imageSmoothingQuality='high';
 for(let k=0;k<4;k++){
  const pine=k===3;
  g.save();g.translate((k%2)*side,Math.floor(k/2)*side);
  g.beginPath();g.rect(5,5,side-10,side-10);g.clip();
  // Layers run from the sheltered interior to the sunlit ends. A few
  // gaps between sub-branches let the sky through even on the inner shell.
  for(let j=0;j<33;j++){
   const a=(j+k)*2.399963+random()*.31;
   const radius=Math.sqrt((j*13%33+.5)/33);
   const y=.50+.323*radius*Math.sin(a);
   const x=.5+.327*radius*Math.cos(a)*(pine?.26+1.04*y:1);
   const len=(.26+.135*random())*(pine?.88:1);
   const w=len*(.78+.29*random()),index=pine?3:Math.floor(3*random());
   g.save();g.translate(x*side,y*side);
   g.rotate(pine?(x-.5)*5.1+(random()-.5)*.61:a+1.27+random()*.62);
   g.drawImage(source.image,(index%2)*cell,Math.floor(index/2)*cell,cell,cell,
    -.5*w*side,-.5*len*side,w*side,len*side);
   g.restore();
   if(j===13||j===23){
    g.globalCompositeOperation='source-atop';g.fillStyle='rgba(9,25,23,.20)';
    g.fillRect(0,0,side,side);g.globalCompositeOperation='source-over'
   }
  }
  g.restore()
 }
 // Filter clustered leaves in linear light. Associate colour before
 // generating mip levels so a bright leaf next to a gap stays bright.
 const bytes=g.getImageData(0,0,side*2,side*2).data;
 const texels=new Uint8Array(bytes.length),lut=new Float32Array(256);
 for(let i=0;i<256;i++){
  const c=i/255;
  lut[i]=c<=.04045?c/12.92:((c+.055)/1.055)**2.4
 }
 for(let y=0;y<2*side;y++){
  const row=y*side*8,flipped=(2*side-y-1)*side*8;
  for(let x=0;x<side*8;x+=4){
   const i=row+x,j=flipped+x,a=bytes[i+3];
   for(let c=0;c<3;c++)texels[j+c]=Math.round(lut[bytes[i+c]]*a);
   texels[j+3]=a
  }
 }
 tiles.boughs=new T.DataTexture(texels,side*2,side*2);
 tiles.boughs.generateMipmaps=true;tiles.boughs.magFilter=T.LinearFilter;
 for(const map of [source,tiles.boughs]){
  map.colorSpace=T.NoColorSpace;map.premultiplyAlpha=map===source;
  map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
  map.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),compactGPU?2:4);
  map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true
 }
}
// Sweep one indexed ring through each joint. The same ring is used on
// both sides of an elbow. Bark follows the arc length around the bend.
function limbSurface(detail=false){
 const xyz=[],normals=[],grain=[],axisPoints=[],indices=[];
 function point(p,n,radial,t,centre){
  const id=xyz.length/3;
  xyz.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);
  grain.push(radial.x,radial.y,t);
  if(detail)axisPoints.push(centre.x,centre.y,centre.z);
  return id
 }
 function join(a,b){
  for(let i=0;i<a.length;i++){
   const j=(i+1)%a.length;
   indices.push(a[i],a[j],b[i],b[i],a[j],b[j])
  }
 }
 function cap(ring,n,centre){
  const start=xyz.length/3;
  for(const id of ring){
   const p=3*id;
   point(new V().fromArray(xyz,p),n,{x:grain[p],y:grain[p+1]},grain[p+2],centre)
  }
  for(let i=1;i<ring.length-1;i++)indices.push(start,start+i,start+i+1)
 }
 function tube(path,radii,sides){
  let ring,u,t=path[0].y;
  for(let j=0;j<path.length;j++){
   if(j)t+=path[j].distanceTo(path[j-1]);
   const lo=Math.max(j-1,0),hi=Math.min(j+1,path.length-1);
   const axis=path[hi].clone().sub(path[lo]);
   const slope=(radii[lo]-radii[hi])/axis.length();
   axis.normalize();
   // Transport the radial axis into the next section's tangent plane.
   if(!u)u=Math.abs(axis.z)<.9?new V(0,0,1):new V(1,0,0);
   u.addScaledVector(axis,-u.dot(axis)).normalize();
   const v=axis.clone().cross(u),next=[];
   for(let i=0;i<sides;i++){
    const a=i*2*Math.PI/sides,x=Math.cos(a),y=Math.sin(a);
    const radial=u.clone().multiplyScalar(x).addScaledVector(v,y);
    const p=path[j].clone().addScaledVector(radial,radii[j]);
    next.push(point(p,radial.addScaledVector(axis,slope).normalize(),{x,y},t,path[j]))
   }
   if(ring)join(ring,next);
   ring=next;
   // The other end starts inside its parent.
   if(j===path.length-1)cap(ring,axis,path[j])
  }
 }
 function geometry(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setAttribute('barkPath',new T.Float32BufferAttribute(grain,3));
  if(detail)g.setAttribute('twigAxis',new T.Float32BufferAttribute(axisPoints,3));
  g.setIndex(indices);g.computeBoundingSphere();return g
 }
 return {point,join,cap,tube,geometry}
}
function crownGeometry(kind){
 const pine=kind===1,shrub=kind===4,random=seeded(7397+kind*47);
 const p=[],uv=[],normal=[],tips=[],shoots=[];
 const pole=limbSurface(),wood=limbSurface();
 pole.tube([new V(0,-.07,0),new V(0,pine?.96:.78,0)],[.017,.005],7);
 const profile=[[-.065,.026],[.009,.0204],[.041,.0168],[.095,.0157],[.216,.0143],
  [.344,.0124],[.475,.0101],[.603,.0079],[.715,.0059],[pine?.96:.803,.0025]];
 let stemRing;
 for(const [j,[y,r]] of profile.entries()){
  const next=[];
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6,x=Math.cos(a),z=-Math.sin(a);
   const n=new V(x,j<3?.19:.02,z).normalize();
   const radius=r*(1.+(.048+.092*(j<3))*Math.cos(5*a+y*6.)+.035*Math.sin(3*a+y*41.));
   next.push(wood.point(new V(n.x*radius,y,n.z*radius),n,{x,y:z},y))
  }
  if(stemRing)wood.join(stemRing,next);
  stemRing=next
 }
 wood.cap(stemRing,new V(0,1,0));
 const arms=pine?18:15;
 for(let i=0;i<arms;i++){
  const t=i/(arms-1),theta=i*2.39996+kind+random()*.3;
  const base=new V(0,(pine?.22:shrub?.055:.207)+t*(pine?.62:.46)+random()*.031,0);
  const spread=pine?.19-.139*t:(.153+.053*Math.sin(t*Math.PI*1.19))*(.78+random()*.37);
  const axis=new V(Math.cos(theta),0,Math.sin(theta));
  const joint=base.clone().addScaledVector(axis,spread*.46);
  const cross=new V(-axis.z,0,axis.x);
  joint.addScaledVector(cross,(random()-.5)*.06);
  joint.y+=pine?.02:.044+random()*.076;
  const end=joint.clone().addScaledVector(axis,spread*.31);
  end.addScaledVector(cross,(random()-.5)*.069);
  end.y+=pine?.008:.023+.064*random();
  const elbow=base.clone().lerp(joint,.47).addScaledVector(cross,.023*(random()-.5));
  elbow.y-=random()*.016;
  const radius=pine?.005:.0085-.0039*t;
  wood.tube([base,elbow,joint,end],[radius,.78*radius,.00395,.0028],5);
  for(let j=0;j<4;j++){
   const angle=theta+(j-1.5)*.71+(random()-.5)*.52;
   const dir=new V(Math.cos(angle),0,Math.sin(angle));
   const start=j===1?joint:end;
   const root=start.clone().addScaledVector(dir,spread*(.12+.22*random()));
   root.y+=.012+random()*(pine?.025:.049);
   wood.tube([start,root],[.0027,.00095],3);
   const length=(pine?.188-.078*t:.175+.055*random())*(.85+random()*.32);
   const lift=pine?-.28+.78*random():.26+.94*random()+t*.29;
   tips.push({root,dir,length,lift})
  }
 }
 // A bowed patch with smooth normals contributes volume from both sides.
 // The point at the foot of a shoot is its collapse target at the LOD seam.
 const up=new V(0,1,0);
 function spray(root,dir,length,lift,width,roll,cell,layer,cluster){
  const axis=dir.clone().multiplyScalar(Math.cos(lift)).addScaledVector(up,Math.sin(lift));
  const across=new V(-dir.z,0,dir.x).applyAxisAngle(axis,roll);
  const outward=axis.clone().cross(across);
  const centre=pine?.55:shrub?.43:.62;
  const bend=cluster?.21:.16;
  for(const [x,y] of [[-1,0],[1,0],[0,.5],[1,0],[1,1],[0,.5],[1,1],[-1,1],[0,.5],[-1,1],[-1,0],[0,.5]]){
   const v=root.clone().addScaledVector(axis,length*(y-.045)).addScaledVector(across,width*x);
   v.addScaledVector(outward,bend*length*(1-x*x));
   if(!cluster){
    v.y-=y*y*length*.129;
    // The stem in a sprig scan starts at (0,.045). Its barycentric
    // weight on the bowed centre is .09. Anchor that exact point
    // without moving the upper contour or adding a vertex.
    if(!y){
     v.addScaledVector(outward,-bend*length*.09/.91);
     v.y+=.25*.129*length*.09/.91
    }
   }
   const n=new V(v.x,.073+(v.y-centre)*.97,v.z);
   n.addScaledVector(across,.058*x).addScaledVector(axis,.077*(y-.4)).normalize();
   p.push(...v.toArray());normal.push(...n.toArray());sprigUV(uv,cell,.5+.5*x,y,cluster);
   shoots.push(root.x,root.y,root.z,layer)
  }
 }
 const ring=(a)=>new V(Math.cos(a),0,Math.sin(a)),r=seeded(61217+kind*37);
 const cell=()=>pine?3:Math.floor(r()*3);
 // The three tilted meridians and three oblique lobes survive at every
 // distance. Keep the cap visible from above as well as across the lake.
 for(let i=0;i<3;i++){
  const a=i*2.0944+kind,dir=ring(a);
  const root=new V(0,shrub?.012:pine?.215:.31,0).addScaledVector(dir,-.051);
  spray(root,dir,pine?.82:.702+.047*r(),1.39+.079*r(),
   (pine?.302:.359)*(.92+.095*r()),(r()-.5)*.34,cell(),0,true)
 }
 for(let i=0;i<3;i++){
  const dir=ring(.94+2.0944*i+kind);
  const root=new V(0,(shrub?.17:pine?.32:.485)+i*.098,0).addScaledVector(dir,-.205);
  spray(root,dir,pine?.457:.574,.21+r()*.34,(pine?.229:.31)-i*.023,
   (r()-.5)*.78,cell(),0,true)
 }
 const ends=[0,0,0,p.length/3];
 // Fill distinct sectors from low limbs to the leader. Never trade the top
 // of the tree for fewer faces, or enlarge an isolated textured rectangle.
 for(let i=0;i<10;i++){
  const t=(i+.5)/10,dir=ring(2.39996*i+kind*.73+r()*.24);
  const root=new V(0,(shrub?.078:pine?.245:.342)+t*(pine?.56:.406),0);
  root.addScaledVector(dir,pine?.056:.102+.055*Math.sin(t*2.7));
  const len=pine?.30-.142*t:.265+.038*r();
  spray(root,dir,len,pine?.07+.36*t:.44+.78*t+r()*.27,len*(.61+.105*r()),
   (r()-.5)*1.96,cell(),3,true)
 }
 ends[2]=p.length/3;
 // Two complete sweeps of the branch skeleton in the middle distance.
 // Generate each remaining shoot only once. All levels use exact prefixes.
 for(let j=0;j<tips.length;j++){
  const arm=j%arms,index=4*arm+((Math.floor(j/arms)+arm*3)%4);
  const {root,dir,length,lift}=tips[index];
  spray(root,dir,length,lift,length*(pine?.48:.46+r()*.159),
   (r()-.5)*2.96,cell(),j<2*arms?2:1,false);
  if(j+1===2*arms)ends[1]=p.length/3
 }
 ends[0]=p.length/3;
 const geometry=(xyz,normals)=>new T.BufferGeometry()
  .setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  .setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 const trunkMesh=wood.geometry();
 trunkMesh.userData.pole=pole.geometry();
 const leaves=geometry(p,normal).setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  .setAttribute('shoot',new T.Float32BufferAttribute(shoots,4));
 leaves.userData.ends=ends;
 return [leaves,trunkMesh]
}
// Keep coordinates relative to the main eye in all mirror and shadow passes.
// Distance detail finishes retracting before the CPU swaps instance slots.
// The remaining ten metres cover hysteresis and the 3 m update deadband.
const foliageEye={value:new V()},foliageBands={value:new V()};
const plantUniforms=`
 uniform vec3 foliageEye;
 uniform vec3 foliageBands;
 uniform float clock;`;
const treeRangeGLSL=`
 float viewRange=length(instanceMatrix[3].xyz+vec3(0.,4.,0.)-foliageEye);`;
const treeBend=`
 float phase=dot(instanceMatrix[3].xz,vec2(.668,.0971));
 float edge=smoothstep(.048,.326,length(transformed.xz));
 float height=smoothstep(.12,.95,transformed.y);
 float wind=1.-smoothstep(39.,156.,viewRange);
 float wave=0.,breeze=0.;
 if(wind>0.){
  wave=wind*sin(1.48*clock+phase+transformed.x*6.+transformed.y);
  breeze=wind*sin(2.72*clock+phase+transformed.z*18.+transformed.x*9.);
 }
 float root=smoothstep(-.012,.23,transformed.y);
 vec3 rest=transformed;
 transformed.xz*=.98+.079*sin(phase*2.91)+.111*edge*sin(phase*.73+rest.y*13.+rest.z*5.);
 transformed.y+=edge*(.029*cos(phase*2.+rest.x*14.)+.03*sin(phase+rest.z*9.));
 transformed.x+=.065*height*sin(phase)+.009*height*wave+.0022*edge*breeze;
 transformed.z+=.059*height*cos(phase*1.61)+.005*height*wave;
 transformed.xz+=root*vec2(.012*sin(phase+rest.y*15.),.012*sin(phase*.84+rest.y*11.));`;
const shootGrowth=`
 if(uv.x>1.5&&shoot.w<.5&&viewRange<38.){
  // Up close the small, connected shoots replace the low interior
  // of the core. Keep the crown top and the distant silhouette fixed.
  float close=1.-smoothstep(9.,38.,viewRange);
  float lower=1.-smoothstep(.31,.79,transformed.y);
  float side=fract(uv.x*2.)-.5;
  float lobe=sin(dot(shoot.xyz,vec3(13.,23.,31.))+instanceMatrix[3].x*.76+instanceMatrix[3].z*.32);
  transformed.xz*=1.+close*(-.33+.29*lobe*side);
  transformed.y+=close*lower*(.125+.096*lobe*side);
 }
 if(shoot.w>.5){
  float stopAt=(shoot.w>2.5?foliageBands.z:shoot.w>1.5?foliageBands.y:foliageBands.x)-10.;
  transformed=mix(transformed,shoot.xyz,smoothstep(.70*stopAt,stopAt,viewRange));
 }`;
const leafSample=`
 bool isCluster=vMapUv.x>1.5;
 vec2 tc=vMapUv-vec2(isCluster?2.:0.,0.);
 // Limit the mip footprint to one tile, even for a patch seen edge-on.
 #if __VERSION__ >= 300
  vec2 dx=dFdx(tc),dy=dFdy(tc);
  dx*=min(1.,.074/max(length(dx),.00001));
  dy*=min(1.,.074/max(length(dy),.00001));
  vec4 leaf=isCluster?textureGrad(boughs,tc,dx,dy):textureGrad(map,tc,dx,dy);
 #else
  vec4 leaf=isCluster?texture2D(boughs,tc):texture2D(map,tc);
 #endif
 vec2 uvEdge=abs(fract(tc*2.)-.5);
 float cut=isCluster?.40:.43;
 float coverage=leaf.a*(1.-smoothstep(.468,.50,max(uvEdge.x,uvEdge.y)));
 diffuseColor.a=coverage;`;
function plantShader(s,leaves,twigLimit=null){
 Object.assign(s.uniforms,{foliageEye,foliageBands,clock});
 let attributes=leaves?'attribute vec4 shoot;\n':'',growth=leaves?shootGrowth:'';
 if(twigLimit){
  s.uniforms.twigLimit=twigLimit;
  attributes+='uniform float twigLimit;\n';
  if(!leaves)attributes+='attribute vec3 twigAxis;\n';
  // Fold the leaves towards the petiole and collapse each wood ring
  // onto its own centreline before the instance leaves the near pool.
  const anchor=leaves?'shoot.xyz':'twigAxis';
  growth='transformed=mix(transformed,'+anchor+',smoothstep(.68*twigLimit,twigLimit,viewRange));'
 }
 s.vertexShader=plantUniforms+'\n'+attributes+
  s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n'+treeRangeGLSL+growth+treeBend);
 if(leaves){
  s.uniforms.boughs={value:tiles.boughs};
  s.fragmentShader='uniform sampler2D boughs;\n'+s.fragmentShader.replace('#include <map_fragment>',leafSample)
 }
}
const treeDepthMaterials=[];
function treeDepth(leaves){
 const k=leaves?1:0;
 if(treeDepthMaterials[k])return treeDepthMaterials[k];
 const m=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide,
  map:leaves?tiles.sprigs:null,alphaTest:leaves?.43:0});
 m.onBeforeCompile=s=>{
  plantShader(s,leaves);
  if(leaves)s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>','if(coverage<cut)discard;')
 };
 return treeDepthMaterials[k]=m
}
// The direct-light term already contains local shadow visibility. Add
// transmission here so a backlit leaf in shade does not glow through wood.
const canopyLight=T.ShaderChunk.lights_lambert_pars_fragment.replace(
 'vec3 irradiance = dotNL * directLight.color;',`
 float back=max(0.,-dot(geometryNormal,directLight.direction));
 float through=max(0.,-dot(geometryViewDir,directLight.direction));
 vec3 transmitted=vec3(.95,1.,.63)*(.12+.44*through*through*through)*back;
 vec3 irradiance=(vec3(.139+.861*dotNL)+transmitted)*directLight.color;`);
function canopyPaint(kind,twigLimit=null){
 const m=new T.MeshLambertMaterial({map:tiles.sprigs,side:T.DoubleSide,alphaTest:.43,
  alphaToCoverage:true,blending:T.NoBlending});
 const sampled={value:false};
 if(twigLimit)m.defines={...m.defines,LOCAL_TWIG:1};
 const hues=[0xb7bfad,0x85a39b,0xc3bf94,0xffffff,0xffffff];
 m.color.setHex(hues[kind]);
 // Main MSAA targets can carry partial coverage without sorting the leaves.
 // Each single-sample mirror still needs an opaque cutout and depth write.
 m.onBeforeRender=r=>{sampled.value=(r.getRenderTarget()?.samples||0)>1};
 m.onBeforeCompile=s=>{
  receiveCampusShadow(s);plantShader(s,true,twigLimit);
  Object.assign(s.uniforms,{sampled,species:{value:kind}});
  s.vertexShader='varying vec2 growing;\n'+s.vertexShader.replace('#include <project_vertex>',
   'growing=vec2(height,edge);\n#include <project_vertex>');
  s.fragmentShader='varying vec2 growing;uniform bool sampled;uniform float species;\n'+s.fragmentShader
   .replace('#include <lights_lambert_pars_fragment>',canopyLight)
   .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal*=faceDirection;')
   .replace('#include <alphatest_fragment>',`
    #if __VERSION__ >= 300
     float width=clamp(.085+.52*fwidth(coverage),.125,.355);
     diffuseColor.a=sampled?smoothstep(cut-width,cut+width,coverage):step(cut,coverage);
    #else
     diffuseColor.a=step(cut,coverage);
    #endif
    if(diffuseColor.a<.015)discard;
    vec3 rgb=min(leaf.rgb/max(leaf.a,.02),vec3(1.));
    diffuseColor.rgb*=isCluster?rgb:rgb*rgb*(.73+.27*rgb);
    float value=dot(diffuseColor.rgb,vec3(.25,.65,.10));
    if(species>3.5)diffuseColor.rgb=value*vec3(1.72,.495,.66);
    else if(species>2.5)diffuseColor.rgb=value*vec3(1.54,.66,.21);
    else diffuseColor.rgb=mix(diffuseColor.rgb,vec3(value),.17);
    float openSky=clamp(.61*growing.x+.39*growing.y,0.,1.);
    diffuseColor.rgb*=mix(vec3(.51,.59,.64),vec3(1.26,1.19,1.08),openSky);
    diffuseColor.rgb*=isCluster?1.04:1.12;
   `)
 };
 return m
}

// Shoreline willows are modelled separately from the instanced groves.
// Keep the individually modelled leaves, and bridge their subpixel gaps
// with curved bundles of long, narrow, pendant leaves on the same limbs.
function willowTexture(){
 const canvas=document.createElement('canvas'),r=seeded(5147631);
 canvas.width=512;canvas.height=1024;
 const g=canvas.getContext('2d');
 for(let i=0;i<17;i++){
  const spread=(i*7%17-8)/8,phase=r()*6.28,fall=612+295*r()-73*Math.abs(spread);
  const green=67+Math.floor(53*r());
  let x=256+spread*25,y=12;
  for(let j=0;j<47;j++){
   const t=(j+1)/47,u=1-(1-t)**6;
   const a=256+spread*(25+175*u)+17*Math.sin(phase+t*6)*u,b=12+fall*t;
   g.strokeStyle='#535828';g.lineWidth=3.2-2.2*t;
   g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke();
   x=a;y=b;
   const side=(j%2?1:-1),d=37+r()*42,dx=side*(10+30*r()),w=4.7+5.1*r();
   const l=green+Math.floor(43*r());
   g.fillStyle='rgb('+Math.floor(l*.81)+','+l+','+Math.floor(l*.44)+')';
   g.beginPath();g.moveTo(x,y);
   g.quadraticCurveTo(x+.94*dx+w,y+d*.24,x+dx,y+d);
   g.quadraticCurveTo(x+.94*dx-w,y+d*.24,x,y);g.fill()
  }
 }
 const map=new T.CanvasTexture(canvas);
 map.premultiplyAlpha=true;map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
 return map
}
function addWillowFronds(wood){
 const pos=[],norm=[],uv=[],colour=[],index=[],r=seeded(12069);
 // 22_lake_garden.py emits the two crossed ribbons of each woody segment
 // as separate six-vertex faces. Find the 65 mm half-width outer limbs,
 // taking the end midpoint of their X ribbons, once per branch.
 for(let i=0;i+17<wood.length;i+=18){
  if(Math.abs(wood[i+15]-wood[i]-.13)>.0011)continue;
  const x=.5*(wood[i+3]+wood[i+6]),y=wood[i+4],z=wood[i+5];
  const heading=Math.atan2(z-wood[i+2],x-.5*(wood[i]+wood[i+15]));
  // Uneven fans of three. Derive handedness from the limb, preserving
  // the sequence of seeded colour and length variations across trees.
  const side=Math.sin(17*x+23*z)<0?-1:1;
  for(let j=0;j<3;j++){
   const angle=heading+side*[0,1.31,3.58][j]+(r()-.5)*.76;
   const a=Math.cos(angle),b=Math.sin(angle);
   const spread=.39+.32*r(),reach=.39+.65*r();
   const fall=Math.min(y-12.28,(2.05+2.37*r())*[1.12,.94,.84][j]);
   const tint=.79+.37*r(),sway=(r()-.5)*.75,start=pos.length/3;
   for(let row=0;row<=5;row++){
    const t=row/5,ease=1-(1-t)**6;
    for(let k=-1;k<=1;k++){
     const edge=(.34+.66*ease)*spread*k+sway*t*t+.115*Math.sin(5*t)*ease;
     const bend=reach*ease+.12*Math.sin(t*4.1)-.115*ease*k*k;
     pos.push(x+a*bend-b*edge,y+.245*ease-t**1.46*fall,z+b*bend+a*edge);
     const n=new V(a-b*k*.47,.72-t*.57,b+a*k*.47).normalize();
     norm.push(...n.toArray());uv.push(.5+.5*k,1-t);
     const l=tint*(1.12-.31*t)*(.88+.14*Math.cos(k*2.8+t*5));
     colour.push(.98*l,l,1.10*l);
     if(row&&k>-1){
      const n=start+row*3+k+1;
      index.push(n-4,n-1,n-3,n-1,n,n-3)
     }
    }
   }
  }
 }
 if(!pos.length)return;
 const g=new T.BufferGeometry(),map=willowTexture();
 for(const [key,values,channels] of [['position',pos,3],['normal',norm,3],['uv',uv,2],['color',colour,3]])
  g.setAttribute(key,new T.Float32BufferAttribute(values,channels));
 g.setIndex(index);g.computeBoundingSphere();g.boundingSphere.radius+=.09;
 const m=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,
  alphaTest:.31,alphaToCoverage:true,blending:T.NoBlending});
 const depth=new T.MeshDepthMaterial({map,side:T.DoubleSide,depthPacking:T.RGBADepthPacking,alphaTest:.31});
 const sampled={value:false};
 function sway(s){
  Object.assign(s.uniforms,{clock,foliageEye});
  s.vertexShader='uniform float clock;uniform vec3 foliageEye;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float wind=(1.-smoothstep(42.,157.,distance(position,foliageEye)))*(1.-uv.y);
   float wave=sin(clock*1.23+position.x*.29+position.z*.32+position.y*.68);
   transformed.xz+=vec2(.062,.037)*wave*wind;`)
 }
 m.onBeforeRender=r=>{sampled.value=(r.getRenderTarget()?.samples||0)>1};
 m.onBeforeCompile=s=>{
  sway(s);receiveCampusShadow(s);s.uniforms.sampled=sampled;
  s.fragmentShader='uniform bool sampled;\n'+s.fragmentShader
   .replace('#include <lights_lambert_pars_fragment>',canopyLight)
   .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;')
   .replace('#include <map_fragment>',`
    vec4 leaf=texture2D(map,vMapUv);
    vec3 rgb=min(leaf.rgb/max(.02,leaf.a),vec3(1.));
    diffuseColor.rgb*=rgb*rgb*(.73+.27*rgb);
    diffuseColor.a=sampled?smoothstep(.09,.53,leaf.a):step(alphaTest,leaf.a);`)
   .replace('#include <alphatest_fragment>','if(diffuseColor.a<.015)discard;')
 };
 depth.onBeforeCompile=sway;
 const o=new T.Mesh(g,m);o.name='Yingxi willow fronds';
 o.receiveShadow=o.castShadow=true;o.customDepthMaterial=depth;scene.add(o)
}
// The original trunks share a bronze material with metal objects. Mark
// only the existing 19 cm-radius disks at the recorded willow centres.
function markWillowTrunks(g){
 const p=g.attributes.position,data=new Float32Array(3*p.count);
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  if(y<10||y>21)continue;
  for(const [cx,cz] of D.willow10||[]){
   const dx=x-cx,dz=z-cz,r2=dx*dx+dz*dz;
   if(r2<.000002||Math.abs(r2-.19*.19)<.0004){
    data[3*i]=dx;data[3*i+1]=dz;data[3*i+2]=1;break
   }
  }
 }
 g.setAttribute('willowAxis',new T.BufferAttribute(data,3))
}
function willowBark(s){
 s.uniforms.willowMap={value:tiles.bark};
 s.vertexShader='attribute vec3 willowAxis;varying vec3 trunkAxis;\n'+s.vertexShader.replace('#include <begin_vertex>',
  '#include <begin_vertex>\ntrunkAxis=willowAxis;');
 s.fragmentShader='uniform sampler2D willowMap;varying vec3 trunkAxis;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  if(trunkAxis.z>.5){
   vec2 uv=vec2(atan(trunkAxis.y,trunkAxis.x+.000001)*.15915494+.5,wp.y*.56);
   vec3 c=texture2D(willowMap,uv).rgb;
   diffuseColor.rgb=mix(c*c*vec3(.60,.69,.72),vec3(.089,.072,.051),.27);
  }`)
}
