// Replay a slow pan in front of Chaoyang Building. Measure luminance changes
// in the displayed image, including the browser's final canvas resampling.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{openViewer}=require('./browser.cjs');
const [source='build/index.html',presets='0,1,2,uhd',tag='distance']=process.argv.slice(2);
assert(/^[a-z0-9_-]+$/i.test(tag));
const dir=path.resolve('tests',tag);
const width=1280,height=720;
async function run(){
 const browser=await openViewer({discrete:process.env.DGPU!=='0'}),errors=[],remote=[],failed=[];
 fs.mkdirSync(dir,{recursive:true});
 try{
  const p=await browser.newPage({viewport:{width,height}});
  await p.context().setOffline(true);p.setDefaultTimeout(120000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))});
  p.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url())});
  await p.goto(pathToFileURL(path.resolve(source)).href,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.ready||$('progress')?.textContent.includes('Chrome'));
  assert(await p.evaluate(()=>window.ready),errors[0]||'Viewer failed to load');
  const results=[];
  for(const preset of presets.split(',')){
   assert(['0','1','2','uhd'].includes(preset));
   const result=await p.evaluate(({preset,width,height})=>{
    // Hold the simulation clock still, while preserving the normal real-time
    // path for visibility, shadow reuse, lens settings and antialiasing.
    const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    ctx.canvas.width=width;ctx.canvas.height=height;
    $('ui').classList.add('gone');frozen=false;
    setFixedUHD(false);setQuality(preset==='uhd'?2:+preset);setAutoResolution(false);
    if(preset==='uhd')setFixedUHD(true);
    jump(0);light(1);
    const a=.135;
    aimView(new V(388.5+164*Math.sin(a),35,-627.6+164*Math.cos(a)),
     new V(393.5+12*Math.sin(a),20,-627.6+12*Math.cos(a)),37);
    const base=yaw,step=2*Math.tan(camera.fov*Math.PI/360)/height;
    const tick=x=>{yaw=base+x*step;clock.value=4.1;frame(0)};
    function take(){
     ctx.drawImage(renderer.domElement,0,0,width,height);
     const rgba=ctx.getImageData(0,0,width,height).data;
     const luma=new Uint8Array(width*height);
     for(let i=0;i<luma.length;i++)luma[i]=(54*rgba[i*4]+183*rgba[i*4+1]+19*rgba[i*4+2])>>8;
     return luma
    }
    for(let i=0;i<20;i++)tick(0);
    const still=take(),image=ctx.canvas.toDataURL('image/png').split(',')[1];
    for(let i=0;i<5;i++)tick(0);
    const frames=[take()];
    for(let i=1;i<=16;i++){tick(.25*i);frames.push(take())}
    const end=ctx.canvas.toDataURL('image/png').split(',')[1];
    function band(x0,y0,x1,y1){
     let n=0,big=0,flip=0,rough=0,edges=0,drift=0,movingEdges=0;
     const pixels=(x1-x0)*(y1-y0);
     for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const j=y*width+x;
      drift+=Math.abs(frames[0][j]-still[j]);
      // Keep two-pixel detail to rule out reducing flicker by blurring away
      // the window frames, eaves, railings and anti-slip strips.
      edges+=Math.abs(still[j-1]-still[j+1])+Math.abs(still[j-width]-still[j+width]);
      const pan=frames[12];
      movingEdges+=Math.abs(pan[j-1]-pan[j+1])+Math.abs(pan[j-width]-pan[j+width]);
      for(let i=1;i<frames.length-1;i++){
       const a=frames[i][j]-frames[i-1][j],b=frames[i+1][j]-frames[i][j];
       big+=Math.abs(a)>40;flip+=a*b<0&&Math.min(Math.abs(a),Math.abs(b))>18;
       rough+=Math.abs(b-a);n++
      }
     }
     const round=v=>Math.round(v*1000)/1000;
     return {jumps:round(1e4*big/n),reversals:round(1e4*flip/n),curvature:round(rough/n),
      edges:round(edges/pixels),movingEdges:round(movingEdges/pixels),idle:round(drift/pixels)}
    }
    const gl=renderer.getContext();
    const data={building:band(320,94,940,343),steps:band(340,378,847,467),ground:band(274,478,888,676)};
    frozen=true;
    return {preset,data,image,end,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],gl:gl.getError()}
   },{preset,width,height});
   for(const key of ['image','end']){
    fs.writeFileSync(path.join(dir,preset+'-'+key+'.png'),Buffer.from(result[key],'base64'));
    delete result[key]
   }
   results.push(result);console.log(JSON.stringify(result));
   const {building,steps,ground}=result.data;
   if(building.jumps>18||building.reversals>7.5||steps.jumps>45||steps.curvature>3||
      ground.jumps>8||ground.curvature>1.7||building.edges<17||building.movingEdges<16||
      steps.edges<18||Math.max(building.idle,steps.idle,ground.idle)>.02||result.gl!==0)failed.push(preset);
   if(preset==='uhd')assert.deepEqual(result.buffer,[3840,2160]);
  }
  fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(results,null,2)+'\n');
  assert.deepEqual(remote,[]);assert.deepEqual(errors,[]);
  assert.equal(failed.length,0,'Unstable or missing detail on '+failed.join(', '));
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
