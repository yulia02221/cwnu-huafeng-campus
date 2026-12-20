// Linear HDR, screen-space contact shading, multi-scale optical bloom,
// a soft highlight shoulder and a final single display conversion.
const qualityNames=['流畅','均衡','精细'];
const optics={value:new T.Vector3(0,0,0)};
let quality=1,filmFX=null,renderWidth=0,renderHeight=0;
function setQuality(n){
 quality=clamp(n,0,2);
 if(quality!==2)fixedUHD=false;
 renderPace.reset();
 const high=quality===2,low=quality===0;
 document.body.classList.toggle('economy',low);
 setGroundQuality(low);lastStand7.x=1e6;
 setCampusShadowSize();
 if(stability){stability.dispose();stability=null}
 if(filmFX){filmFX.dispose();filmFX=null}
 const view=renderer.getContext(),max=renderer.capabilities.maxTextureSize;
 const size=Math.min(max,high?4096:low?1536:3072);
 sun.shadow.normalBias=low?.061:high?.022:.03;
 sun.shadow.bias=low?-.000025:-.000012;
 if(size!==sun.shadow.mapSize.x){
  sun.shadow.mapSize.set(size,size);sun.shadow.map?.dispose();sun.shadow.map=null
 }
 wetTarget.setSize(high?1088:704,high?612:396);wetHistory.mood=-1;lastShadow.x=1e6;lastLake=-1;lastGymLight7=-1;
 surfaceBuffer.setSize(high?1728:low?640:1152,high?972:low?360:648);
 gymRT7.setSize(high?1024:low?448:768,high?576:low?252:432);
 if(!low&&renderer.capabilities.isWebGL2&&view.getExtension('EXT_color_buffer_float'))filmFX=createFilm(high);
 if(renderer.capabilities.isWebGL2)stability=createStability(filmFX);
 resizeView();
 if(typeof syncHUD==='function')syncHUD()
}
function createFilm(high){
 const sc=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const tri=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
 const fs=new T.Mesh(tri,null);fs.frustumCulled=false;sc.add(fs);
 const gl=renderer.getContext();
 const rt=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 const counts=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES);
 rt.samples=Array.from(counts||[]).filter(v=>v<=4).sort((a,b)=>b-a)[0]||0;
 rt.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
 const buf=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 const near=buf(),far=buf(),wide=buf();
 const canSample=high&&!compactGPU&&!!gl.getExtension('EXT_float_blend');
 const offsets=[[-.375,-.125],[.125,-.375],[.375,.125],[-.125,.375]];
 const vert=`varying vec2 uv0;void main(){uv0=.5+.5*position.xy;gl_Position=vec4(position.xy,0.,1.);}`;
 // These depth queries are identical over the whole fullscreen triangle.
 const combineVert=`
 uniform highp sampler2D dep;
 uniform vec4 lens;uniform vec3 optics,sunUV;
 varying vec2 uv0;
 flat out float sunVisibility;
 flat out float focusDepth;
 void main(){
  uv0=.5+.5*position.xy;gl_Position=vec4(position.xy,0.,1.);
  sunVisibility=0.;
  if(sunUV.z>.5){
   for(int j=-2;j<=2;j++){
    vec2 dv=vec2(float(j)*.0022,float(j*j)*.0011);
    sunVisibility+=step(.99988,textureLod(dep,sunUV.xy+dv,0.).r);
   }
  }
  focusDepth=optics.x;
  if(optics.y>.001&&optics.x<=0.){
   float d=textureLod(dep,vec2(.5),0.).r;
   focusDepth=lens.x/(1.-d*(1.-lens.x/lens.y));
  }
 }`;
 function shader(uniforms,frag,vertexShader=vert){return new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:'varying vec2 uv0;\n'+frag,depthTest:false,depthWrite:false,toneMapped:false})}
 const blur=shader({img:{value:null},stepUV:{value:new T.Vector2()},knee:{value:0}},`
 uniform sampler2D img;uniform vec2 stepUV;uniform float knee;
 vec3 tap(vec2 offset){
  vec3 c=clamp(texture2D(img,uv0+stepUV*offset).rgb,0.,7.);
  float l=dot(c,vec3(.2126,.7152,.0722));
  return c*mix(1.,smoothstep(.62,2.05,l),knee);
 }
 void main(){
  vec3 c=4.*tap(vec2(0.));
  c+=tap(vec2(1.,1.))+tap(vec2(-1.,1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,-1.));
  c+=tap(vec2(1.5,0.))+tap(vec2(-1.5,0.))+tap(vec2(0.,1.5))+tap(vec2(0.,-1.5));
  gl_FragColor=vec4(c/12.,1.);
 }`);
 const combine=shader({optics,fullFilm:{value:false},tap:{value:0},tapWeight:{value:1},hdr:{value:rt.texture},dep:{value:rt.depthTexture},bNear:{value:near.texture},bWide:{value:wide.texture},px:{value:new T.Vector2()},lens:{value:new T.Vector4()},weather:weatherUniform,exposure:{value:1},sunUV:{value:new T.Vector3()}},`
 uniform sampler2D hdr,bNear,bWide;
 uniform highp sampler2D dep;
 flat in float sunVisibility;
 flat in float focusDepth;
 uniform vec2 px;uniform vec4 lens,weather;uniform float exposure;uniform vec3 sunUV;
 uniform vec3 optics;uniform bool fullFilm,forHistory;uniform float tap,tapWeight;
 const vec3 luma=vec3(.2126,.7152,.0722);
 float depthAt(vec2 p){
  float d=textureLod(dep,p,0.).r;
  return lens.x/(1.-d*(1.-lens.x/lens.y));
 }
 vec3 viewP(vec2 uv){return vec3((uv*2.-1.)*lens.zw,1.)*depthAt(uv);}
 float interleave(vec2 p){return fract(52.982*.99998*fract(dot(p,vec2(.06711056,.00583715))));}
 float obscurance(vec2 uv,float seed,vec3 o){
  // Evaluate derivatives before divergent exits. For noticeable depth
  // changes choose the shallower tangent on either side as in photo mode.
  vec3 dx=dFdx(o),dy=dFdy(o);
  if(o.z>415.)return 1.;
  float limit=.0001+.14*o.z*px.y*lens.w;
  if(fullFilm||abs(dx.z)>limit){
   vec3 l=o-viewP(uv-vec2(px.x,0)),r=viewP(uv+vec2(px.x,0))-o;
   dx=abs(l.z)<abs(r.z)?l:r;
  }
  if(fullFilm||abs(dy.z)>limit){
   vec3 d=o-viewP(uv-vec2(0,px.y)),u=viewP(uv+vec2(0,px.y))-o;
   dy=abs(u.z)<abs(d.z)?u:d;
  }
  vec3 n=normalize(cross(dy,dx));
  float radius=min(3.7,.63+o.z*.023),sum=0.;
  float size=clamp(radius/(2.*px.y*o.z*lens.w),3.,49.);
  float a=6.283185*seed;
  vec2 v=vec2(cos(a),sin(a));
  const int samples=${high?16:9};
  for(int i=0;i<samples;i++){
   float f=(float(i)+.65)/float(samples);
   vec2 offset=round(v*(1.+size*f*f))*px;
   vec3 dif=viewP(uv+offset)-o;
   float len2=dot(dif,dif)+.00002;
   float att=max(0.,1.-len2/(radius*radius));
   sum+=max(0.,dot(dif,n)*inversesqrt(len2)-.105)*att;
   v=mat2(-.73737,.67549,-.67549,-.73737)*v;
  }
  return 1.-min(.51,sum*(1.75/float(samples)))*(1.-smoothstep(120.,415.,o.z));
 }
 vec3 defocus(vec3 base,float seed,float z){
  if(optics.y<=.001)return base;
  float focusAt=focusDepth,zone=max(.18,focusAt*optics.z);
  float delta=max(0.,abs(z-focusAt)-zone);
  float radius=min(1.,delta/max(.4,z))*optics.y*.016;
  if(radius<px.y*.47)return base;
  vec2 dir=vec2(cos(seed*6.283185),sin(seed*6.283185));
  vec3 acc=base;float sum=1.;
  for(int i=0;i<36;i++){
   vec2 q=uv0+dir*vec2(px.x/px.y,1.)*radius*sqrt((float(i)+.5)/36.);
   // A sharp nearer subject must not bleed into a distant highlight.
   float w=1.;
   if(z>focusAt)w=smoothstep(focusAt+zone*.35,focusAt+zone,depthAt(q));
   vec3 color=textureLod(hdr,q,0.).rgb;
   w*=1.+min(1.55,dot(color,luma)*.4);
   acc+=color*w;sum+=w;
   dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  }
  return mix(base,acc/sum,smoothstep(px.y*.47,px.y*1.46,radius));
 }
 vec3 roll(vec3 x){
  x=max(vec3(.0),x);
  vec3 a=x*(2.21*x+.117);
  vec3 b=x*(2.12*x+.657)+.191;
  return a/b;
 }
 vec3 lightShaft(vec2 uv){
  if(sunVisibility<.5)return vec3(0.);
  vec2 v=sunUV.xy-uv;
  float r=length(v*vec2(lens.z/lens.w,1.));
  if(r>.72)return vec3(0.);
  float glow=.18*exp(-r*6.)+.75*exp(-r*38.);
  float streak=.044*exp(-abs(v.y)*149.-abs(v.x)*5.);
  return vec3(1.,.658,.318)*(glow+streak)*sunVisibility*.2;
 }
 void main(){
  float seed=interleave(gl_FragCoord.xy+vec2(19.,31.)*tap);
  const float aa=${high?'.052':'.117'};
  vec3 c;
  if(fullFilm){
   vec3 base=texture2D(hdr,uv0).rgb;
   vec3 adj=(texture2D(hdr,uv0+vec2(px.x,0)).rgb+texture2D(hdr,uv0-vec2(px.x,0)).rgb+texture2D(hdr,uv0+vec2(0,px.y)).rgb+texture2D(hdr,uv0-vec2(0,px.y)).rgb)*.25;
   // Limit local contrast to small differences. This keeps the rim of a
   // bright sky or a headlight free of sharpening halos.
   vec3 bound=base*.28+.014;
   c=base+clamp(base-adj,-bound,bound)*${high?'.19':'.08'};
  }else{
   // Two bilinear samples preserve the centre weight. At most 0.37%
   // of the kernel shifts from the four cardinal taps to the diagonal.
   vec2 shift=px*(1.-sqrt(1.-aa));
   c=.5*(texture2D(hdr,uv0+shift).rgb+texture2D(hdr,uv0-shift).rgb);
  }
  vec3 point=viewP(uv0);
  float contact=obscurance(uv0,seed,point);
  c=defocus(c,seed,point.z);
  c*=vec3(contact,contact*.994+.006,.935*contact+.065);
  vec3 bloom=texture2D(bNear,uv0).rgb*.34+texture2D(bWide,uv0).rgb*.66;
  c+=bloom*(.076+.215*weather.y)+lightShaft(uv0);
  vec2 v=uv0-.5;
  c*=exposure*(1.03-.387*dot(v,v));
  c=roll(c);
  float y=dot(c,luma);
  vec3 low=vec3(.009,.012,.014)*pow(max(1.-y,0.),3.);
  c=mix(vec3(y),c,.953-.072*weather.z)+low;
  c=mix(c,vec3(y),smoothstep(.65,1.,y)*.31);
  c=(c-.18)*1.017+.18;
  if(forHistory){gl_FragColor=vec4(sqrt(clamp(c,0.,1.)),1.);return;}
  gl_FragColor=vec4(clamp(c,0.,1.)*tapWeight,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(seed-.5)*.0035*tapWeight;
 }`,combineVert);
 combine.uniforms.forHistory={value:false};
 const present=shader({still:{value:null}},`
  uniform sampler2D still;
  void main(){
   gl_FragColor=vec4(texture2D(still,uv0).rgb,1.);
   #include <colorspace_fragment>
  }`);
 function draw(m,target){fs.material=m;renderer.setRenderTarget(target);renderer.render(sc,cam)}
 function blurTo(src,dst,f){
  blur.uniforms.img.value=src.texture;blur.uniforms.knee.value=src===rt?1:0;
  blur.uniforms.stepUV.value.set(f/src.width,f/src.height);draw(blur,dst)
 }
 const viewSun=new V();
 function sample(target,i){
  renderer.setRenderTarget(rt);renderer.render(scene,camera);
  blurTo(rt,near,1.35);blurTo(near,far,1.62);blurTo(far,wide,1.84);
  const u=combine.uniforms,t=Math.tan(camera.fov*Math.PI/360);
  u.fullFilm.value=studioOpen||shotInProgress;
  u.tap.value=i;u.tapWeight.value=target&&!u.forHistory.value?1/offsets.length:1;
  u.lens.value.set(camera.near,camera.far,t*camera.aspect,t);u.exposure.value=renderer.toneMappingExposure;
  viewSun.copy(day10.value).multiplyScalar(3900).add(camera.position).project(camera);
  u.sunUV.value.set(.5+.5*viewSun.x,.5+.5*viewSun.y,(tod!==2&&tod!==3&&viewSun.z<1&&Math.abs(viewSun.x)<1&&Math.abs(viewSun.y)<1)?1:0);
  renderer.autoClear=!i;
  draw(combine,target);
  renderer.autoClear=true
 }
 return {
  target:rt,stillSamples:canSample?offsets.length:1,
  // Capturing a photograph overwrites the depth that belonged to the
  // live preview. A resized target has no samples until the next draw.
  get hasPreviewDepth(){return combine.uniforms.forHistory.value},
  resize(w,h){
   combine.uniforms.forHistory.value=false;
   rt.setSize(w,h);near.setSize(Math.ceil(w/3),Math.ceil(h/3));far.setSize(Math.ceil(w/8),Math.ceil(h/8));wide.setSize(Math.ceil(w/16),Math.ceil(h/16));
   combine.uniforms.px.value.set(1/w,1/h);
  },
  draw(output=null){
   combine.uniforms.forHistory.value=!!output;
   if(!shotInProgress||!canSample){
    const target=renderer.getRenderTarget(),clear=renderer.autoClear;
    try{sample(output,0)}
    catch(error){renderer.autoClear=clear;renderer.setRenderTarget(target);throw error}
    return
   }
   // Subpixel offsets change only the projection. Animation, light caches,
   // steering and mirror probes stay at the same instant for the whole PNG.
   const still=buf(),p=camera.projectionMatrix,e=p.elements,target=renderer.getRenderTarget();
   const x=e[8],y=e[9],clear=renderer.autoClear;
   try{
    still.setSize(rt.width,rt.height);
    combine.blending=T.AdditiveBlending;
    for(let i=0;i<offsets.length;i++){
     e[8]=x+offsets[i][0]*2/rt.width;e[9]=y+offsets[i][1]*2/rt.height;
     camera.projectionMatrixInverse.copy(p).invert();
     sample(still,i)
    }
    present.uniforms.still.value=still.texture;
    draw(present,null)
   }finally{
    e[8]=x;e[9]=y;camera.projectionMatrixInverse.copy(p).invert();
    combine.blending=T.NormalBlending;renderer.autoClear=clear;
    present.uniforms.still.value=null;renderer.setRenderTarget(target);still.dispose()
   }
  },
  dispose(){for(let r of [near,far,wide,rt,blur,combine,present,tri])r.dispose()}
 }
}
