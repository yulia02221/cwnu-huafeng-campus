// Reconstruct thin geometry in display space. Only the final view is jittered.
// Offscreen mirrors, the sun and the map keep the unmodified camera.
let stability=null;
function createStability(film){
 const gl=renderer.getContext(),lean=!film,desktop=!compactGPU;
 const cover=lean&&!desktop&&quality===0?getCampusDepthFill():null;
 const sceneTarget=film?.target||new T.WebGLRenderTarget(1,1,{
  type:gl.getExtension('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
  depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
 });
 if(lean&&desktop){
  const fmt=sceneTarget.texture.type===T.HalfFloatType?gl.RGBA16F:gl.RGBA8;
  const counts=gl.getInternalformatParameter(gl.RENDERBUFFER,fmt,gl.SAMPLES);
  sceneTarget.samples=Math.max(0,...Array.from(counts||[]).filter(n=>n<=4))
 }
 function buffer(){return new T.WebGLRenderTarget(1,1,{depthBuffer:false})}
 const current=lean?sceneTarget:buffer();
 let history=buffer(),next=buffer();
 const sc=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const tri=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
 const quad=new T.Mesh(tri,null);quad.frustumCulled=false;sc.add(quad);
 const vertexShader=`varying vec2 coord;void main(){
   coord=.5+.5*position.xy;gl_Position=vec4(position.xy,0.,1.);
 }`;
 const px={value:new T.Vector2()},raster={value:new T.Vector2()},shift={value:new T.Vector2()};
 const transform={value:new T.Matrix4()},previous=new T.Matrix4(),vp=new T.Matrix4();
 const u={
  now:{value:current.texture},dep:{value:sceneTarget.depthTexture},prior:{value:null},
  state:{value:new T.Vector4()},mapping:transform,px,raster,shift,baseline:{value:0},up:{value:false},exposure:{value:1}
 };
 function pass(uniforms,fragmentShader){
  return new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,depthWrite:false,depthTest:false,toneMapped:false})
 }
 const view=`
  uniform sampler2D now;
  uniform float exposure;
  vec3 viewColor(vec3 c){
   ${lean?`
    c=max(vec3(.0),c)*exposure;
    c=(c*(2.21*c+.117))/(c*(2.12*c+.657)+.191);
    c=mix(c,vec3(dot(c,vec3(.213,.715,.072))),.068);
    c=sqrt(clamp(c+vec3(.003,.005,.006),0.,1.));`:''}
   return c;
  }
  vec3 fetchView(vec2 uv){return viewColor(texture2D(now,uv).rgb);}
 `;
 const depthCode=`
  float code(float z){return clamp(.076*log2(1.+z),0.,1.);}
  float viewDistance(float depth){
   return state.x/(1.-depth*(1.-state.x/state.y));
  }`;
 const resolve=pass(u,`
  varying vec2 coord;
  uniform highp sampler2D dep;
  uniform sampler2D prior;
  uniform vec2 px,raster,shift;
  uniform bool up;
  uniform vec2 spatial[16];
  uniform mat4 mapping;
  uniform float baseline;
  uniform vec4 state;
  ${view}
  // Five bilinear taps approximate a separable cubic reconstruction without
  // the small corner lobes. A slightly stronger cubic on compact adapters
  // keeps the window frames defined without a separate sharpening pass.
  vec4 reproject(vec2 q,out float front,out float back){
   front=1.;back=1.;
   vec4 result=vec4(0.);
   if(state.w>0.)result=texture2D(prior,coord);
   else{
    vec2 p=q/px-.5,base=floor(p),f=p-base;
    vec2 b=${desktop?'.5':'.644'}*f*(1.-f);
    vec2 a=-b*(1.-f),d=-b*f;
    vec2 mc=1.-a-d;
    // The four corner taps are omitted. Set the first moment of the
    // five remaining taps to the exact projected texel centre on both
    // axes, including the negative lobes and the final normalization.
    vec2 mid=f*(1.-b.x*b.y)+(a-2.*d)*(1.+b.yx);
    vec2 uv=(base+.5+mid/mc)*px;
    vec4 t=texture2D(prior,uv);
    vec3 sum=t.rgb*mc.x*mc.y;
    vec2 neg=(base-.5)*px,pos=(base+2.5)*px;
    vec4 l=texture2D(prior,vec2(neg.x,uv.y)),r=texture2D(prior,vec2(pos.x,uv.y));
    vec4 btm=texture2D(prior,vec2(uv.x,neg.y)),top=texture2D(prior,vec2(uv.x,pos.y));
    sum+=(l.rgb*a.x+r.rgb*d.x)*mc.y;
    sum+=(btm.rgb*a.y+top.rgb*d.y)*mc.x;
    front=min(t.a,min(min(l.a,r.a),min(btm.a,top.a)));
    back=max(t.a,max(max(l.a,r.a),max(btm.a,top.a)));
    result=vec4(sum/(1.-b.x*b.y),t.a);
   }
   return result;
  }
  ${depthCode}
  // Distance from an output pixel to the nearest sample in the coarse
  // raster. The tent is narrower than a bilinear upsample, but overlaps
  // across successive subpixel phases.
  float kernel(vec2 offset){
   vec2 d=fract(offset)-.5;
   float k=max(0.,1.-2.4*dot(d,d));
   return k*k+.012;
  }
  void main(){
   vec2 p=coord/raster-shift;
   vec2 uv=up&&state.z>0.?(floor(p)+.5)*raster:coord;
   float depth=texture2D(dep,uv).r;
   float z=viewDistance(depth);
   vec3 raw=texture2D(now,uv).rgb;
   vec3 c=viewColor(raw);
   float metadata=code(z);
   // Once per stop, pack the disocclusion mask alongside the live reference.
   // Cover the outline of a departing object, including the surrounding
   // source pixels that could contribute to the reconstructed silhouette.
   if(state.z==0.&&state.w>0.){
    vec4 centre=texture2D(prior,coord);
    float exposed=smoothstep(.033,.103,abs(centre.a-metadata));
    if(up){
     vec3 gain=centre.rgb-c;
     float colour=max(gain.x,max(gain.y,gain.z))-min(gain.x,min(gain.y,gain.z));
     if(colour>.018){
      vec2 dx=vec2(raster.x,0.)*1.41,dy=vec2(0.,raster.y)*1.41;
      float closest=min(min(texture2D(prior,coord-dx).a,texture2D(prior,coord+dx).a),
                        min(texture2D(prior,coord-dy).a,texture2D(prior,coord+dy).a));
      float edge=smoothstep(.04,.105,metadata-min(centre.a,closest));
      exposed=max(exposed,edge*smoothstep(.018,.083,colour));
     }
    }
    gl_FragColor=vec4(c,exposed);return;
   }
   // Clear depth is the rotating sky. Reproject the world direction
   // (homogeneous w = 0), not a finite point on the camera's far plane.
   bool sky=depth==1.;
   float ndc=sky?1.+2.*state.x/(state.y-state.x):depth*2.-1.;
   vec4 old=mapping*vec4(coord*2.-1.,ndc,1.);
   vec2 q=old.xy/max(old.w,.0001)*.5+.5;
   vec2 border=min(q,1.-q);
   bool inDepth=sky||state.w>0.||abs(old.z)<=old.w;
   if(state.z>0.&&inDepth&&old.w>0.&&min(border.x,border.y)>0.){
    float front,back;
    vec4 stored=reproject(q,front,back);
    vec3 l=texture2D(now,uv-vec2(raster.x,0.)).rgb,r=texture2D(now,uv+vec2(raster.x,0.)).rgb;
    vec3 b=texture2D(now,uv-vec2(0.,raster.y)).rgb,t=texture2D(now,uv+vec2(0.,raster.y)).rgb;
    vec3 lo=viewColor(min(raw,min(min(l,r),min(b,t))));
    vec3 hi=viewColor(max(raw,max(max(l,r),max(b,t))));
    vec3 span=hi-lo;
    float v=length((q-coord)/px);
    float range=max(span.r,max(span.g,span.b));
    float change=max(abs(c.r-stored.r),max(abs(c.g-stored.g),abs(c.b-stored.b)));
    float expected=sky?code(state.y):code(z*old.w);
    float miss=abs(stored.a-expected);
    float disocclusion=smoothstep(.006,.031,miss);
    float nearField=1.-smoothstep(9.,38.,z);
    float travel=smoothstep(.65,15.,v);
    // Bound the previous colour by the new local neighbourhood. New surfaces
    // and the close chase camera respond faster than a stable distant facade.
    float expand=up?(.09+.18*range)*(1.-.92*max(travel,nearField)):
     ${desktop?'.012+.045*range':'(.082+.17*range)*(1.-.89*max(travel,nearField))'};
    // During a turn, a pixel on a distant leaf can alternate between
    // canopy and sky, even when the same world ray stays visible. Trust
    // history only inside the current colour envelope, far from nearby
    // silhouettes. Baseline measures translation in focal-length pixels.
    vec3 gap=stored.rgb-clamp(stored.rgb,lo,hi);
    vec3 excess=abs(gap);
    float beyond=max(excess.x,max(excess.y,excess.z));
    float tint=max(gap.x,max(gap.y,gap.z))-min(gap.x,min(gap.y,gap.z));
    float overlap=smoothstep(.06,.56,v)*smoothstep(.30,.43,min(expected,front));
    overlap*=1.-smoothstep(.16,1.7,baseline/max(z,1.));
    // A newly-visible object normally changes chroma. Refuse saturated
    // trails sooner than a small change in luma across a fine silhouette.
    overlap*=1.-max(smoothstep(.049,.184,tint),smoothstep(.103,.28,beyond));
    disocclusion*=1.-.989*overlap;
    expand+=.048*travel*overlap;
    vec3 oldColor=clamp(stored.rgb,lo-expand,hi+expand);
    float moving=travel*(.12+.26*nearField-.055*overlap)+nearField*.17;
    float reject=${desktop?
     'disocclusion*(.31+.6*travel)+.21*smoothstep(.16,.53,change)':
     'disocclusion*(.08+.85*travel)+.025*smoothstep(.16,.53,change)'};
    float keep=state.z*(1.-clamp(moving+reject,0.,1.));
    vec3 filtered=c;
    if(state.w>0.){
     // A stationary camera needs a running mean, including the samples
     // that miss a thin mullion. Still reject objects crossing the view.
     oldColor=stored.rgb;
     keep=state.z;
     if(up){
      // Positions are deterministic, so recover the previous weight sum
      // without consuming the depth channel or allocating another buffer.
      float before=.7;
      for(int i=0;i<15;i++){
       if(float(i+1)>=state.w)break;
       before+=kernel(coord/raster-spatial[i]);
      }
      keep=min(.95,before/(before+kernel(p)));
     }
     // Reject a depth change when the stored colour also left the local
     // range. This retains fine rails but clears passing foreground objects.
     vec3 diff=stored.rgb-clamp(stored.rgb,lo,hi);
     vec3 outside=abs(diff);
     float invalid=smoothstep(.016,.061,miss)*smoothstep(.014,.102,max(outside.x,max(outside.y,outside.z)));
     // Thin silhouettes can change colour without occupying the depth
     // sample. Reject a colour cast outside the entire local neighbourhood.
     float colour=max(diff.r,max(diff.g,diff.b))-min(diff.r,min(diff.g,diff.b));
     invalid=max(invalid,smoothstep(.064,.158,colour));
     // Two neutral surfaces can share a colour range. A departing
     // object leaves support along both axes in the previous depth
     // image and exposes a deeper neighbourhood in the current one.
     // Test only candidates so a static window or leaf can keep its mean.
     if(expected-stored.a>.032&&stored.a<.68){
      vec2 dx=vec2(raster.x,0.),dy=vec2(0.,raster.y);
      float x=min(abs(texture2D(prior,coord-dx).a-stored.a),abs(texture2D(prior,coord+dx).a-stored.a));
      float y=min(abs(texture2D(prior,coord-dy).a-stored.a),abs(texture2D(prior,coord+dy).a-stored.a));
      float nearest=min(min(texture2D(dep,uv-dx).r,texture2D(dep,uv+dx).r),
                        min(texture2D(dep,uv-dy).r,texture2D(dep,uv+dy).r));
      float revealed=min(expected,code(viewDistance(nearest)))-stored.a;
      float solid=1.-smoothstep(.006,.026,max(x,y));
      invalid=max(invalid,solid*smoothstep(.032,.063,revealed)*(1.-smoothstep(.56,.68,stored.a)));
     }
     keep*=1.-invalid;
     if(up&&invalid>.0)c=mix(c,fetchView(coord-shift*raster),invalid);
    }else if(up){
     float confidence=kernel(p);
     keep=mix(keep,min(.994,keep+.122),1.-confidence);
     keep*=1.-.65*travel*disocclusion;
     // Keep the closest subpixel samples sharp on a fast pan without
     // magnifying low-confidence taps at a branch or window edge.
     float centre=mix(.89+.11*confidence,.2+.55*confidence,travel);
     filtered=fetchView(coord-shift*raster);
     c=mix(filtered,c,centre);
    }
    if(state.w==0.){
     // During a slow rotation the sky and a distant leaf can alternate
     // in a single sample. Only accumulate matching distant colours.
     float detailed=smoothstep(.405,.46,min(expected,front))*
      smoothstep(.035,.20,v)*(1.-smoothstep(.6,1.8,v))*
      (1.-smoothstep(.03,.20,baseline))*smoothstep(.065,.25,range)*
      (1.-smoothstep(.015,.07,beyond));
     keep+=detailed*max(0.,.968-keep);
     // A quick turn also needs the same depth and colour guards.
     // Do not compensate a translating camera here.
     float stable=travel*overlap*smoothstep(.405,.48,min(expected,front))*
      (1.-smoothstep(.03,.30,baseline))*(1.-smoothstep(.045,.115,beyond));
     keep+=stable*max(0.,.945-keep);
     // The closest of five samples catches a departing foreground
     // object even when the central depth missed its silhouette.
     float gone=(1.-smoothstep(.32,.47,front))*smoothstep(.036,.11,expected-front);
     // If all five samples belonged to one closer surface, a passing
     // object has exposed a background. Mixed-depth leaf edges can still
     // reuse their history. Depth is logarithmic in camera-space metres.
     float solid=1.-smoothstep(.006,.026,back-front);
     float uncovered=solid*smoothstep(.032,.079,expected-back)*
      (1.-smoothstep(.56,.68,back));
     gone=max(gone,uncovered);
     keep*=1.-gone;
     if(up&&gone>.0)c=mix(c,filtered,gone);
    }
    c=mix(c,oldColor,keep);
   }
   gl_FragColor=vec4(c,metadata);
  }
 `);
 const screen=pass({tex:{value:null},px,foot:{value:new T.Vector2()},
  cache:{value:false},compactMotion:{value:false}},`
  varying vec2 coord;
  uniform sampler2D tex;
  uniform bool cache,compactMotion;
  uniform vec2 px,foot;
  vec3 sampleAt(vec2 uv){return texture2D(tex,uv).rgb;}
  void main(){
   vec4 center=texture2D(tex,coord);
   vec3 c=center.rgb;
   float ratio=max(foot.x,foot.y);
   if(ratio>1.08){
    // An odd integer reduction (e.g. 3840 -> 1280) otherwise selects just
    // one central texel. Integrate the footprint before browser compositing.
    vec2 d=px*max(vec2(0.),1.-1./foot);
    d+=px*.24*max(foot-3.,vec2(0.));
    vec2 e=vec2(d.x,-d.y);
    vec3 box=(sampleAt(coord-d)+sampleAt(coord+d)+sampleAt(coord-e)+sampleAt(coord+e))*.25;
    c=mix(c,box,smoothstep(1.08,1.73,ratio));
   }else{
    vec2 a=vec2(px.x,0.),b=vec2(0.,px.y);
    vec3 mean=(sampleAt(coord-a)+sampleAt(coord+a)+sampleAt(coord-b)+sampleAt(coord+b))*.25;
    // Counteract repeated resampling of thin lines during a pan. Bound
    // the correction so a white mullion does not grow a bright outline.
    float limit=compactMotion?.039:.029;
    // Recover moderate contrast during motion. Leave smooth gradients
    // alone and cap correction on black/white edges and thin highlights.
    vec3 detail=c-mean;
    float strength=dot(abs(detail),vec3(.25,.6,.15));
    float gain=compactMotion?mix(.41,.81,smoothstep(.005,.063,strength)):.24;
    c+=clamp(detail*gain,vec3(-limit),vec3(limit));
   }
   c=clamp(c,0.,1.);
   if(cache){gl_FragColor=vec4(c,center.a);return;}
   gl_FragColor=vec4(c*c,1.);
   #include <colorspace_fragment>
  }
 `);
 // The stationary path only needs one live colour comparison per pixel.
 // Use the cached subpixel correction on still surfaces and follow changes
 // in the current image for flags, fountains, rain and moving subjects.
 const steady=pass({ease:{value:0},up:u.up,tex:{value:null},reference:{value:null},
  updateHistory:{value:false},dep:u.dep,state:u.state,now:u.now,exposure:u.exposure},`
  varying vec2 coord;
  uniform sampler2D tex,reference;
  uniform highp sampler2D dep;
  uniform bool updateHistory;
  uniform vec4 state;
  ${depthCode}
  uniform float ease;
  uniform bool up;
  ${view}
  void main(){
   vec4 result=texture2D(tex,coord);
   vec4 base=texture2D(reference,coord);
   vec3 current=fetchView(coord);
   vec3 delta=current-base.rgb;
   float change=max(abs(delta.x),max(abs(delta.y),abs(delta.z)));
   // A subject can leave between the last sample and the reference itself.
   // In that case even a perfectly still live frame needs the new surface.
   float uncovered=base.a;
   vec3 gain=result.rgb-base.rgb;
   float colour=max(gain.x,max(gain.y,gain.z))-min(gain.x,min(gain.y,gain.z));
   // Only a source pixel covering several output pixels needs the
   // extra colour test. On a native grid it can undo antialiasing on
   // static brickwork and cause a flash when the first pan starts.
   // Reveal the live colour immediately on real disocclusions. Ease in
   // modest chroma differences so that a just-resolved window frame does
   // not flash back to its unfiltered brick/sky sample on a single frame.
   float fringe=up?max(smoothstep(.258,.407,colour),ease*.64*smoothstep(.065,.174,colour)):0.;
   // Only sample the wider footprint on moving and freshly exposed
   // surfaces. Window mullions and other fixed edges keep their detail.
   float moving=max(smoothstep(.008,.075,change),uncovered);
   if(updateHistory&&moving<=.01)discard;
   float live=max(moving,fringe);
   if(moving>.01){
    vec2 d=.38/vec2(textureSize(now,0)),e=vec2(-d.x,d.y);
    vec3 box=(fetchView(coord+d)+fetchView(coord-d)+fetchView(coord+e)+fetchView(coord-e))*.25;
    current=mix(current,box,.6*moving);
   }
   if(updateHistory){
    gl_FragColor=vec4(current,code(viewDistance(texture2D(dep,coord).r)));return;
   }
   vec3 c=clamp(mix(result.rgb+delta,current,live),0.,1.);
   gl_FragColor=vec4(c*c,1.);
   #include <colorspace_fragment>
  }
 `);
 // The first eight samples cover all eight strata on both axes. A second
 // rotated set fills gaps only when reconstructing a larger display grid.
 const samples=[[1,-3],[-1,3],[5,1],[-5,-1],[-3,-7],[3,7],[-7,5],[7,-5],
  [3,-1],[-3,1],[1,5],[-1,-5],[7,3],[-7,-3],[5,-7],[-5,7]];
 u.spatial={value:new Float32Array(samples.flat().map(v=>v/16))};
 const eye=new V(),angle=new T.Quaternion(),lastOptics=new V(),axis=new V();
 let valid=false,still=0,phase=0,weather=-1,lastMode='',lastFov=0,photo=false;
 function draw(material,target){
  quad.material=material;renderer.setRenderTarget(target);renderer.render(sc,cam)
 }
 function swap(){const old=history;history=next;next=old}
 // While locked, history holds the original reconstruction. Before the
 // next camera motion or raster change, update only pixels that moved.
 // The last live image and the reference are still available, so this
 // needs no extra target and never samples the texture being written.
 function refreshHistory(){
  const clear=renderer.autoClear,target=renderer.getRenderTarget();
  valid=false;
  try{
   renderer.autoClear=false;
   steady.uniforms.updateHistory.value=true;
   steady.uniforms.tex.value=next.texture;
   draw(steady,history);
   valid=true
  }finally{
   steady.uniforms.updateHistory.value=false;
   steady.uniforms.tex.value=history.texture;
   renderer.autoClear=clear;renderer.setRenderTarget(target)
  }
 }
 function accumulated(){return u.up.value?samples.length:8}
 function hasLiveDepth(){return !film||film.hasPreviewDepth}
 function resize(w,h,dw,dh){
  if(w===current.width&&h===current.height&&dw===history.width&&dh===history.height)return;
  if(dw!==history.width||dh!==history.height)valid=false;
  else if(valid&&still>accumulated()){
   if(hasLiveDepth())refreshHistory();else valid=false
  }
  // Keep the previous high resolution image during adaptive raster changes.
  // The reference image belongs to the old size and must be sampled anew.
  still=0;
  current.setSize(w,h);history.setSize(dw,dh);next.setSize(dw,dh);
  u.up.value=w!==dw||h!==dh;
  raster.value.set(1/w,1/h);px.value.set(1/dw,1/dh)
 }
 function run(){
  const lens=camera.projectionMatrix,e=lens.elements;
  const x=e[8],y=e[9],w=current.width,h=current.height;
  camera.updateMatrixWorld();
  vp.multiplyMatrices(lens,camera.matrixWorldInverse);
  const moved=eye.distanceToSquared(camera.position),turn=Math.abs(angle.dot(camera.quaternion));
  const count=accumulated(),same=vp.equals(previous);
  // Preserve a stationary preview after export. If the camera already
  // moved, start fresh instead of reading the photo's depth buffer.
  const reset=!valid||(!same&&still>count&&!hasLiveDepth())||
   weather!==tod||lastMode!==mode||photo!==studioOpen||moved>36||turn<.985||
   Math.abs(camera.fov-lastFov)>4||u.exposure.value!==renderer.toneMappingExposure||!lastOptics.equals(optics.value);
  const stationary=!reset&&same;
  if(!reset&&!stationary&&still>count)refreshHistory();
  still=stationary?still+1:0;
  if(reset||still===1)phase=0;
  const locked=still>count;
  const motion=u.up.value?(desktop?.023:.053):(desktop?.017:.042);
  // Scale jitter smoothly for subpixel pans. A full jump between
  // opposite sample locations can exceed the camera's own displacement.
  // Only the optical axis moves the centre ray. A yaw near a vertical
  // view is mostly roll, even though the quaternion angle can be large.
  const a=camera.matrixWorld.elements;
  const rate=.5*h*lens.elements[5]*Math.hypot(a[8]-axis.x,a[9]-axis.y,a[10]-axis.z);
  const fade=Math.min(1.,rate/1.6);
  const moving=desktop||moved>1e-7?motion:motion*(.4+.6*fade*fade*(3.-2.*fade));
  const amount=reset||locked?0:stationary?1/16:moving;
  // Waiting on the cached frame must not change the next jitter pair.
  const offset=samples[locked?0:phase++%count];
  shift.value.set(offset[0]*amount,offset[1]*amount);
  const feedback=u.up.value?.90:desktop?.844:.895;
  const keep=reset||locked?0:stationary?still/(still+1):feedback;
  u.state.value.set(camera.near,camera.far,keep,still);
  u.baseline.value=.5*h*lens.elements[5]*Math.sqrt(moved);
  u.exposure.value=renderer.toneMappingExposure;
  transform.value.copy(vp).invert().premultiply(previous);
  u.prior.value=valid?history.texture:current.texture;
  const scale=devicePixelRatio||1;
  screen.uniforms.foot.value.set(history.width/(scale*Math.max(1,innerWidth)),history.height/(scale*Math.max(1,innerHeight)));
  // A failed transition into the stationary pass must never publish an
  // incomplete pair of textures. A later draw will start a fresh cycle.
  valid=false;
  try{
   e[8]=x+2*shift.value.x/w;e[9]=y+2*shift.value.y/h;
   camera.projectionMatrixInverse.copy(lens).invert();
   if(film)film.draw(current);
   else{
    renderer.setRenderTarget(sceneTarget);
    if(cover)cover.visible=!studioOpen&&!frozen;
    try{renderer.render(scene,camera)}finally{if(cover)cover.visible=false}
   }
   if(locked){
    if(still===count+1){
     // Store the filtered image once. Reuse the other ping-pong buffer
     // as the unjittered reference. Never sample an active render target.
     screen.uniforms.tex.value=history.texture;
     screen.uniforms.cache.value=true;
     draw(screen,next);
     swap();u.prior.value=history.texture;
     draw(resolve,next);
     steady.uniforms.tex.value=history.texture;
     steady.uniforms.reference.value=next.texture
    }
    steady.uniforms.ease.value=Math.min(1,(still-count)/4);
    draw(steady,null)
   }else{
    draw(resolve,next);swap();
    screen.uniforms.tex.value=history.texture;
    screen.uniforms.cache.value=false;
    screen.uniforms.compactMotion.value=!desktop&&!stationary;
    draw(screen,null)
   }
  }finally{
   e[8]=x;e[9]=y;camera.projectionMatrixInverse.copy(lens).invert();
   renderer.setRenderTarget(null)
  }
  lastMode=mode;weather=tod;photo=studioOpen;valid=true;lastFov=camera.fov;
  lastOptics.copy(optics.value);
  previous.copy(vp);eye.copy(camera.position);angle.copy(camera.quaternion);
  axis.setFromMatrixColumn(camera.matrixWorld,2)
 }
 return {target:sceneTarget,resize,run,reset(){valid=false},dispose(){
  for(const r of [current,history,next,resolve,screen,steady,tri])r.dispose()
 }}
}
