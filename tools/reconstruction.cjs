// Exercise the interactive path during a resolution transition and an occlusion.
// A short-lived foreground card gives a repeatable test for ghosting at rest.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{openViewer}=require('./browser.cjs');
const [source='build/index.html',qualityList='0,1',tag='reconstruction']=process.argv.slice(2);
assert(/^[a-z0-9_-]+$/i.test(tag));
async function replay(preset){
 setQuality(preset);setAutoResolution(true);frozen=false;
 jump(0);light(1);$('ui').classList.add('gone');
 const a=.135;
 aimView(new V(388.5+164*Math.sin(a),35,-627.6+164*Math.cos(a)),
  new V(393.5+12*Math.sin(a),20,-627.6+12*Math.cos(a)),37);
 const advance=(n=1)=>{for(let j=0;j<n;j++){clock.value=4.1;frame(0)}};
 const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
 ctx.canvas.width=336;ctx.canvas.height=164;
 function take(){
  ctx.drawImage(renderer.domElement,-722,-314,1920,1080);
  return ctx.getImageData(0,0,336,164).data
 }
 function difference(x,y){
  let total=0,dark=0,peak=0;
  for(let i=0;i<x.length;i+=4){
   const d=(Math.abs(x[i]-y[i])+Math.abs(x[i+1]-y[i+1])+Math.abs(x[i+2]-y[i+2]))/3;
   total+=d;peak=Math.max(peak,d);dark+=d>24;
  }
  const n=x.length/4;
  return {mean:+(total/n).toFixed(3),large:+(100*dark/n).toFixed(3),peak:Math.round(peak)}
 }
 // Look for the card's chroma above the brightest nearby background
 // sample. A one-pixel fringe is almost invisible in a frame-wide mean.
 function spill(bg,actual,strict=false){
  const w=ctx.canvas.width,h=ctx.canvas.height;
  // Yellow details on the flag can also lift G relative to the average
  // of R and B as the camera pans. Use actual green dominance then.
  const green=strict?(a,i)=>Math.max(0,a[i+1]-Math.max(a[i],a[i+2])):
   (a,i)=>a[i+1]-.5*(a[i]+a[i+2]);
  let high=0,strong=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const k=(y*w+x)*4,g=green(actual,k);
   if(g<=green(bg,k))continue;
   let limit=-255;
   for(let j=Math.max(0,y-2);j<=Math.min(h-1,y+2);j++)
    for(let i=Math.max(0,x-2);i<=Math.min(w-1,x+2);i++)
     limit=Math.max(limit,green(bg,(j*w+i)*4));
   high=Math.max(high,g-limit);strong+=g-limit>28
  }
  return {high,strong}
 }
 advance(13);
 const native=take(),lens=camera.projectionMatrix.clone();
 for(let i=0;i<240;i++)renderPace.tick(i*42);
 // Fine can remain supersampled even under load. Explicitly inject a
 // reduced source for this reconstruction test, keeping the display grid.
 function coarseView(){
  resizeView();
  if(renderWidth>=1920)setFrameSize(1920,1080,.8)
 }
 coarseView();advance();const transition=difference(native,take());
 advance(20);
 const image=take(),composite=renderer.domElement;
 const displayed=[composite.width,composite.height],input=[renderWidth,renderHeight];
 advance(4);const drift=difference(image,take());
 // An unrelated object crosses the centre of the screen after accumulation.
 const card=new T.Mesh(new T.PlaneGeometry(.57,.24),new T.MeshBasicMaterial({color:0x00ff17}));
 card.position.set(-.11,.14,-3).applyMatrix4(camera.matrixWorld);
 card.quaternion.copy(camera.quaternion);scene.add(card);
 advance();const enter=difference(image,take());
 card.visible=false;advance();const leave=difference(image,take());
 // Repeat while the camera is settling. No colour from a vanished object
 // should survive in the final cached background.
 stability.reset();card.visible=true;advance(6);card.visible=false;advance(20);
 const afterPass=take(),trail=difference(image,afterPass),trailSpill=spill(image,afterPass);
 // The foreground may also leave on the boundary between the last sample
 // and the unjittered reference. Check this exact timing independently.
 stability.reset();card.visible=true;advance(17);card.visible=false;advance(3);
 const exposed=take(),boundary=difference(image,exposed),edgeSpill=spill(image,exposed);
 stability.reset();card.visible=true;advance(18);card.visible=false;advance(3);
 const late=difference(image,take());
 // Re-enter motion after a foreground object has already left the locked
 // view. Compare the first and fourth pan frames with a clean run. Cover
 // a change of raster on the same display grid as well as a normal pan.
 const origin=yaw,step=2*Math.tan(camera.fov*Math.PI/360)/1080;
 const basePose=camera.matrixWorld.clone();
 function restart(distance,resize,wait){
  yaw=origin;stability.reset();coarseView();
  card.visible=distance>0;
  if(card.visible){
   card.position.set(-.11,.14,-3).multiplyScalar(distance/3).applyMatrix4(basePose);
   card.scale.setScalar(distance/3)
  }
  advance(22);
  const settled=take();
  let green=0;
  for(let i=0;i<settled.length;i+=4){
   if(settled[i+1]-Math.max(settled[i],settled[i+2])>60)green++
  }
  if(distance?green<1000:green>100||difference(image,settled).mean>1)throw Error('Invalid occlusion control');
  card.visible=false;advance(wait);
  if(resize)setFrameSize(1920,1080);
  const frames=[];
  for(let i=1;i<=4;i++){
   yaw=origin+step*i*.25;advance();
   if(i===1||i===4)frames.push(take())
  }
  if(difference(frames[0],frames[1]).mean<.4||
    frames.some(p=>difference(image,p).mean>32))throw Error('Blank, stale or unrelated restart frame');
  return frames
 }
 const restarts=[];
 for(const resized of [false,true]){
  const controls=new Map();
  for(const [distance,wait] of resized?[[3,4]]:[[3,4],[111,4],[3,0]]){
   if(!controls.has(wait))controls.set(wait,restart(0,resized,wait));
   const clean=controls.get(wait),run=restart(distance,resized,wait);
   const frames=run.map((v,i)=>({...difference(clean[i],v),green:spill(clean[i],v,true).strong}));
   restarts.push({distance,resized,wait,frames})
  }
 }
 yaw=origin;stability.reset();coarseView();advance();
 scene.remove(card);card.geometry.dispose();card.material.dispose();
 // The still pipeline shares its depth buffer with the film pass. Start a
 // small pan immediately after an off-size export, before a preview frame.
 let afterPhoto=null;
 if(filmFX){
  advance(21);shotInProgress=true;
  try{setFrameSize(1152,648);render()}finally{shotInProgress=false;coarseView()}
  yaw=origin+step*.25;advance();
  const first=take();stability.reset();advance();
  afterPhoto=difference(first,take());
  yaw=origin;stability.reset();advance()
 }
 const restored=camera.projectionMatrix.equals(lens);
 // Inspect cut frames at display resolution, including the corners. A
 // small centre crop alone cannot detect a stale silhouette at the edges.
 const full=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
 full.canvas.width=1920;full.canvas.height=1080;
 function view(){
  full.drawImage(renderer.domElement,0,0,1920,1080);
  return full.getImageData(0,0,1920,1080).data
 }
 function compareView(x,y){
  const tiles=new Float64Array(16*9);
  for(let j=0,k=0;j<1080;j++)for(let i=0;i<1920;i++,k+=4){
   tiles[Math.floor(j/120)*16+Math.floor(i/120)]+=Math.abs(x[k]-y[k])+
    Math.abs(x[k+1]-y[k+1])+Math.abs(x[k+2]-y[k+2])
  }
  return {...difference(x,y),worstTile:+(Math.max(...tiles)/(120*120*3)).toFixed(3)}
 }
 // A fixed scene must not flash when sampling stops. This also covers
 // the four frames in which the chroma correction reaches full weight.
 stability.reset();advance(17);
 let prev=view(),lock={mean:0,large:0,worstTile:0};
 for(let i=0;i<4;i++){
  advance();const now=view(),d=compareView(prev,now);
  for(const k of Object.keys(lock))lock[k]=Math.max(lock[k],d[k]);
  prev=now
 }
 const old=prev;
 // Advance the simulation independently of the camera. The flag must
 // keep moving after lock, without changing the fixed row of windows.
 function patches(){
  full.drawImage(renderer.domElement,0,0,1920,1080);
  return [full.getImageData(749,373,146,88).data,full.getImageData(618,290,157,83).data]
 }
 const [flag,windows]=patches();frame(.24);
 const [wave,facade]=patches(),wind=difference(flag,wave),stillWall=difference(windows,facade);
 light(2);advance();const night=view();stability.reset();advance();
 const cut=compareView(night,view()),weather=difference(night,old);
 light(1);advance(20);yaw+=.54;advance();const turn=view();stability.reset();advance();
 const fast=compareView(turn,view());
 const gl=renderer.getContext();frozen=true;
 return {preset,input,displayed,transition,drift,enter,leave,trail,boundary,trailSpill,edgeSpill,late,lock,wind,stillWall,restarts,afterPhoto,cut,fast,weather,restored,gl:gl.getError()}
}
// A neutral two-tone object at 100 m can stay within the local colour
// range of stripes at 200 m. Isolate both planes in a separate layer.
// Compare the first four frames to a run that never contained the object,
// including the signed residual on the bright and dark halves. At rest
// also invert the paint on a car silhouette. Once it leaves, a difference
// between those two sequences can only be due to the hidden foreground.
function checkOcclusionLayers(){
 frozen=false;setQuality(0);setAutoResolution(true);jump(5);tour(33);
 resizeView();clock.value=4.1;frame(0);
 const basis=camera.matrixWorld.clone(),base=camera.quaternion.clone(),up=new V(0,1,0);
 const canvas=document.createElement('canvas'),W=innerWidth,H=innerHeight;
 canvas.width=272;canvas.height=126;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 const pitchPerPixel=2*Math.tan(camera.fov*Math.PI/360)/H;
 const mask=camera.layers.mask;
 camera.layers.set(30);
 function sheet(z,card){
  const w=pitchPerPixel*z*W,h=pitchPerPixel*z*H;
  const pattern=card?'mix(.12,.61,step(.5,invert?1.-t.y:t.y))':
   'mix(.018,.865,step(.5,fract(t.x*2880./(3.+2.*clamp(floor(t.y*22.-9.),0.,4.)))))';
  const mask=card?'if(bounded&&t.y>.58&&abs(t.x-.5)>.40-.43*(t.y-.58))discard;':'';
  const m=new T.ShaderMaterial({
   uniforms:{bounded:{value:false},invert:{value:false}},
   vertexShader:'varying vec2 t;void main(){t=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 t;uniform bool invert,bounded;void main(){'+mask+
    'float q='+pattern+';gl_FragColor=vec4(vec3(q),1.);}'
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(2*w,2*h),m);
  mesh.position.set(0,0,-z).applyMatrix4(basis);mesh.quaternion.copy(base);mesh.layers.set(30);
  scene.add(mesh);return mesh
 }
 const bg=sheet(200,false),car=sheet(100,true),g=renderer.getContext();
 function render(x){
  camera.quaternion.copy(base).premultiply(new T.Quaternion().setFromAxisAngle(up,x*pitchPerPixel));
  stability.run();
  ctx.drawImage(renderer.domElement,W/2-136,H/2-63,272,126,0,0,272,126);
  if(g.getError()||g.isContextLost())throw Error('GL during occluder test');
  return ctx.getImageData(0,0,272,126).data
 }
 function sequence(pan,block,invert=false){
  stability.reset();
  car.visible=block;
  car.scale.set(pan?1:.06,pan?1:.035,1);
  car.material.uniforms.bounded.value=!pan;
  car.material.uniforms.invert.value=invert;
  let before;
  for(let i=0;i<5;i++)before=render(0);
  car.visible=false;
  // After five occluded frames, native locks on the fifth exposed
  // frame and the 720p -> 810p reconstruction locks on the thirteenth.
  const frames=[];
  for(let i=1;i<=(pan?4:19);i++){
   const data=render(i*pan);
   frames.push({i,data})
  }
  return {before,frames}
 }
 try{
  const output={};
  for(const key of [.31,13.4,56,'native',0]){
   const pan=key==='native'?0:key;
   if(!pan){
    const up=key===0;
    setFrameSize(W,H,up?8/9:1);
    if(renderWidth!==(up?1280:1440)||renderHeight!==(up?720:810)||
       renderer.domElement.width!==1440||renderer.domElement.height!==810)throw Error('Wrong occlusion grid')
   }
   const clean=sequence(pan,false),test=sequence(pan,true);
   const other=pan?null:sequence(pan,true,true);
   // Hold the same paint mask through both lock boundaries. A whole
   // frame mean alone dilutes a narrow trail around a bumper or roof.
   const body=[];
   if(other){
    for(let i=0;i<test.before.length;i+=4)if(Math.abs(test.before[i]-other.before[i])>48)body.push(i);
    if(body.length<6000||body.length>10500)throw Error('Missing or unbounded stationary occluder')
   }
   output[key]=test.frames.map(({i:frame,data:a},n)=>{
    let diff=0,strong=0,hi=0,lo=255,gain=0,pair=0;
    for(let i=0;i<a.length;i+=4){
     const v=clean.frames[n].data[i];hi=Math.max(hi,v);lo=Math.min(lo,v);
     if(other)pair+=Math.abs(a[i]-other.frames[n].data[i]);
     const x=a[i]-v;
     diff+=Math.abs(x);strong+=Math.abs(x)>32;
     gain+=x*(i<a.length/2?-1:1)
    }
    if(hi-lo<64)throw Error('Missing striped background');
    const N=a.length/4,stats={frame,mean:+(diff/N).toFixed(2),large:+(strong/N*100).toFixed(2),bias:+(gain/N).toFixed(2)};
    if(other){
     const b=other.frames[n].data,c=clean.frames[n].data;
     let paint=0,one=0,two=0,first=0,second=0;
     for(const i of body){
      const d=Math.abs(a[i]-c[i]),e=Math.abs(b[i]-c[i]);
      paint+=Math.abs(a[i]-b[i]);one+=d;two+=e;first+=d>32;second+=e>32
     }
     stats.paint=+(pair/N).toFixed(3);
     stats.bodyPaint=paint/body.length;
     stats.background=Math.max(one,two)/body.length;
     stats.fraction=Math.max(first,second)/body.length
    }
    return stats
   })
  }
  return output
 }finally{
  for(const m of [car,bg]){scene.remove(m);m.geometry.dispose();m.material.dispose()}
  camera.layers.mask=mask;camera.quaternion.copy(base);stability.reset();frozen=true
 }
}

async function run(){
 const browser=await openViewer({discrete:process.env.DGPU!=='0'}),errors=[],requests=[],report=[];
 try{
  const p=await browser.newPage({viewport:{width:1920,height:1080}});
  await p.context().setOffline(true);p.setDefaultTimeout(120000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
  p.on('console',m=>{if(m.type()==='error'||/shader error/i.test(m.text()))errors.push(m.text().slice(0,480))});
  await p.goto(pathToFileURL(path.resolve(source)).href,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.ready||$('progress')?.textContent.includes('Chrome'));
  assert(await p.evaluate(()=>window.ready),errors[0]||'Offline startup failed');
  for(const q of qualityList.split(',')){
   assert(/^[012]$/.test(q));const r=await p.evaluate(replay,+q);
   console.log(JSON.stringify(r));report.push(r)
  }
  if(qualityList.split(',').includes('0')){
   await p.setViewportSize({width:1440,height:810});
   const layers=await p.evaluate(checkOcclusionLayers);
   console.log('LAYERS '+JSON.stringify(layers));
   for(const key of ['native',0]){
    assert.deepEqual(layers[key].map(f=>f.frame),Array.from({length:19},(_,i)=>i+1));
    for(const f of layers[key]){
     const locked=f.frame>=(key==='native'?5:13);
     assert(f.paint<1&&Math.abs(f.bias)<2&&f.bodyPaint<2,'Parked camera retained a departing car');
     // The revealed stripes start with fewer samples than the clean
     // background. Check both paint runs, especially after lock.
     assert(f.background<(locked?16:34)&&f.fraction<(locked?.25:.35),'Stationary background did not recover')
    }
   }
   for(const pan of Object.values(layers))for(const frame of pan){
    assert(frame.mean<50&&Math.abs(frame.bias)<12,'Distant surface remained after uncovering')
   }
  }
  fs.mkdirSync('tests',{recursive:true});
  fs.writeFileSync(path.join('tests',tag+'.json'),JSON.stringify(report,null,2)+'\n');
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  for(const r of report){
   assert.deepEqual(r.displayed,[1920,1080]);
   assert(r.input[0]<r.displayed[0]&&r.restored&&r.gl===0);
   assert(r.transition.mean<9&&r.drift.mean===0);
   assert(r.enter.mean>30&&r.weather.mean>8);
   assert(r.leave.mean<1&&r.trail.mean<3&&r.trail.large<1,'Foreground object left a ghost');
   assert(r.boundary.mean<6&&r.boundary.large<5,'Last-frame occlusion baked into background');
   assert(r.late.mean<6&&r.late.large<5,'First live update missed a moving subject');
   assert(!r.edgeSpill.strong&&!r.trailSpill.strong,'Colour from a departed object survived');
   assert(r.lock.mean<.65&&r.lock.large<.18&&r.lock.worstTile<2,'Exposure jump while locking');
   assert(r.wind.mean>.2&&r.stillWall.mean<.15&&r.stillWall.large<.04,'Live flag or static windows lost');
   for(const row of r.restarts)for(const frame of row.frames){
    assert(frame.mean<7&&frame.large<9&&frame.green<8,'Old foreground returned on the next pan')
   }
   if(r.afterPhoto)assert(r.afterPhoto.mean<.2,'Stale depth after a photo');
   assert(r.cut.mean<.2&&r.fast.mean<.2&&Math.max(r.cut.worstTile,r.fast.worstTile)<1,'Old view leaked across a cut')
  }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})

