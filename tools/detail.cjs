// Verify the offline high-detail route and the PNGs produced by the studio.
// Add --gallery to save additional views to tests/uhd.
'use strict';
const {openViewer}=require('./browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const file=process.argv[2]||'build/index.html',gallery=process.argv.includes('--gallery');
async function run(){
 const browser=await openViewer(),errors=[],network=[];
 try{
  const p=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true});
  p.setDefaultTimeout(120000);await p.context().setOffline(true);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))});
  p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
  const uri=pathToFileURL(path.resolve(file)).href+'?quality=2#scene-0';
  await p.goto(uri,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.ready||$('progress')?.textContent.includes('Chrome'));
  assert(await p.evaluate(()=>window.ready),errors.join('\n')||'Page did not initialise');
  const detail=await p.evaluate(()=>{
   frozen=true;
   Object.defineProperty(performance,'now',{value:()=>4100});
   const names=['road','bark','wall','lawnDetail','concrete','bricks','outcrop'];
   const maps=[...names,...names.map(k=>({lawnDetail:'lawnN',wall:'plasterN'}[k]||k+'N')),'sprigs'];
   const lights=scene.children.filter(o=>o.name==='Dingxin lanterns');
   const panes=scene.children.filter(o=>o.geometry?.attributes.paneRect);
   const check=car.userData.hfWheels.every(o=>o.children[0].name==='Caliper'&&
    Math.abs(o.rotation.x+o.children[0].rotation.x)<.000001);
   return {mode,quality,activeScene,check,samples:filmFX?.stillSamples||1,
    resolution:maps.every(k=>tiles[k].image.width===2048&&tiles[k].image.height===2048),
    fittings:lights.reduce((n,m)=>n+m.count,0),panes:panes.length,
    valid:panes.every(o=>o.geometry.attributes.position.count===o.geometry.attributes.paneRect.count),
    treeLayers:stands7.every(s=>s.tiers.length===4&&s.tiers.every(t=>t.leaf.customDepthMaterial.map===tiles.sprigs)),
    glassBins:facadeBins.size,shadows:campusSun.visible,roster:[autos11.length,cycles11.length,walkers11.length]}
  });
  console.log('High detail',detail);
  assert.equal(detail.mode,'drive');assert.equal(detail.quality,2);assert.equal(detail.activeScene,0);
  assert(detail.resolution&&detail.check&&detail.valid&&detail.shadows&&detail.treeLayers);
  assert(detail.panes>0&&detail.glassBins>0&&detail.fittings>100);assert.deepEqual(detail.roster,[47,53,84]);
  await p.locator('#prefs').click();
  await p.locator('#uhdLive').check();
  const live=await p.evaluate(()=>{
   frame(.01);const gl=renderer.getContext();
   return [quality,gl.drawingBufferWidth,gl.drawingBufferHeight,$('autoRes').disabled,$('uhdSize').textContent,gl.getError()]
  });
  assert.deepEqual(live,[2,3840,2160,true,'3840 × 2160 · 暂停动态分辨率',0]);
  await p.screenshot({path:'tests/live-uhd.png'});
  await p.locator('#uhdLive').uncheck();
  assert(await p.evaluate(()=>!fixedUHD&&$('autoRes').checked&&!$('autoRes').disabled&&renderWidth===fullWidth&&renderWidth<3840));
  await p.locator('#settings .close').click();
  console.log('Live UHD and return to dynamic resolution OK');
  for(const [width,height,size] of [[1366,768,[3840,2160]],[1280,800,[3840,2400]],
    [720,1280,[2160,3840]],[1200,800,[3718,2478]],[900,900,[3035,3035]],[1280,720,[3840,2160]]]){
   await p.setViewportSize({width,height});
   const result=await p.evaluate(()=>{resizeView();return photoSize()});
   assert.deepEqual(result,size);
  }
  const out=path.resolve('tests/uhd');fs.mkdirSync(out,{recursive:true});
  const views=[['bridge',0,10]];
  if(gallery)views.push(['lake',2,0],['tower',4,0],['avenue',7,0],['shore',89,0],['trees',40,0],
   ['steps',106,0],['glass',64,0],['night',1,13],['rain',6,0],['bike',9,0],['scooter',10,0],['chaoyang',12,0]);
  for(const [name,id,iris] of views){
   const status=await p.evaluate(([id,iris])=>{
    if(studioOpen)setStudio(false);
    if(id<scenes.length)pickScene(id);else{light(1);jump(id)}
    frame(.01);setStudio(true);$('iris').value=iris;applyOptics();render();
    const rendererDraw=renderer.render.bind(renderer);
    const before={matrix:camera.projectionMatrix.toArray(),dims:[renderWidth,renderHeight]};
    const captures=[];
    renderer.render=(...args)=>{
     if(shotInProgress&&args[0]===scene&&args[1]===camera){
      captures.push([camera.projectionMatrix.elements[8],camera.projectionMatrix.elements[9],clock.value]);
     }
     return rendererDraw(...args)
    };
    window.endDetailProbe=()=>{
     renderer.render=rendererDraw;
     return {before,captures,after:{matrix:camera.projectionMatrix.toArray(),dims:[renderWidth,renderHeight]},
      gl:renderer.getContext().getError(),busy:shotInProgress||savingPhoto}
    };
    return $('sizeHint').textContent
   },[id,iris]);
   assert.equal(status,'3840 × 2160');
   const [download]=await Promise.all([p.waitForEvent('download'),p.keyboard.press('p')]);
   const dest=path.join(out,name+'.png');await download.saveAs(dest);await download.delete();
   const data=fs.readFileSync(dest);
   assert.equal(data.readUInt32BE(0),0x89504e47);assert(data.length>500000);
   assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20)],[3840,2160]);
   const probe=await p.evaluate(()=>window.endDetailProbe());
   assert.deepEqual(probe.after,probe.before);assert(!probe.busy);assert.equal(probe.gl,0);
   assert.equal(probe.captures.length,detail.samples);
   assert.equal(new Set(probe.captures.map(c=>c[0]+','+c[1])).size,detail.samples);
   assert.equal(new Set(probe.captures.map(c=>c[2])).size,1);
   console.log(name,'3840 x 2160 PNG',data.length,'bytes',detail.samples,'samples');
  }
  const checks=await p.evaluate(()=>{
   setStudio(false);setFixedUHD(true);setQuality(0);frame(.01);
   const lean=!fixedUHD&&!filmFX&&!campusSun.visible&&photoSize()[0]===2560;
   setQuality(1);jump(64);light(1);frame(.01);
   const facade=paneMirror.paneWeight.value>0&&!!paneMirror.paneImage.value;
   jump(80);frame(.01);
   const tea=scene.getObjectByName('Tea counter').visible;
   jump(72);frame(.01);
   const fruit=scene.getObjectByName('Market display').visible;
   jump(3);frame(.01);
   const goal=scene.children.some(o=>o.name==='Football netting'&&o.visible);
   jump(5);frame(.01);
   const culled=localObjects.every(({o})=>!o.visible);
   return {lean,facade,tea,fruit,goal,culled,error:renderer.getContext().getError()}
  });
  console.log('Visibility',checks);
  assert.deepEqual(checks,{lean:true,facade:true,tea:true,fruit:true,goal:true,culled:true,error:0});
  const contacts=await p.evaluate(()=>{
   // Test the actual transformed tyres, including those parked across a kerb.
   const wheels=scene.children.filter(o=>['Bicycle tyres','Scooter tyres'].includes(o.geometry?.name));
   const seen=new Map(),mat=new T.Matrix4(),v=new V();
   jump(45);
   for(const [id,[x,y,z]] of cycles11.entries()){
    if(seen.has(id))continue;
    aimView(new V(x+3,y+1.3,z+3),new V(x,y+.62,z),43);frame(.01);
    for(const o of wheels)for(let j=0;j<o.count;j++){
     o.getMatrixAt(j,mat);
     const c=new V().setFromMatrixPosition(mat);
     const i=cycles11.findIndex(([x,,z])=>Math.hypot(c.x-x,c.z-z)<.61);
     if(i<0)throw Error('Unmatched wheel');
     if(!seen.has(i))seen.set(i,new Map());
     const pair=seen.get(i),[cx,h,cz,t]=cycles11[i];
     const front=(c.x-cx)*Math.cos(t)+(c.z-cz)*Math.sin(t)>0;
     if(pair.has(front))continue;
     const a=o.geometry.attributes.position;
     let gap=Infinity;
     for(let k=0;k<a.count;k++){
      v.fromBufferAttribute(a,k).applyMatrix4(mat);
      if(v.y>c.y-.1)continue;
      const ground=hfWheelHeight(v.x,v.z,h);
      // No surface at this vertex if the query returns the supplied fallback.
      if(ground===h&&hfWheelHeight(v.x,v.z,h+.001)!==h)continue;
      gap=Math.min(gap,v.y-ground)
     }
     if(!Number.isFinite(gap))throw Error('No pavement for wheel '+i);
     pair.set(front,gap)
    }
   }
   const gaps=[...seen.values()].flatMap(pair=>[...pair.values()]);
   return {wheels:gaps.length,vehicles:seen.size,max:Math.max(...gaps.map(Math.abs)),gl:renderer.getContext().getError()}
  });
  console.log('Two-wheeler contacts',contacts);
  assert(contacts.wheels===106&&contacts.vehicles===53&&contacts.max<.004&&contacts.gl===0);
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
