// Exercise the real HUD on the three renderer paths. Run with a browser
// that supports WebGL 2, EXT_color_buffer_float and WebGL 1.
'use strict';
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {openViewer}=require('./browser.cjs');
async function check(browser,backend){
 const page=await browser.newPage({viewport:{width:800,height:450}}),errors=[];
 try{
  page.setDefaultTimeout(240000);
  await page.context().setOffline(true);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,480))});
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await page.addInitScript(kind=>{
   // Let Three.js negotiate the context instead of changing its capability flags.
   if(kind==='webgl1'){
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(name,...args){
     return name==='webgl2'?null:get.call(this,name,...args)
    }
   }
   if(kind==='webgl2-ldr'){
    const proto=WebGL2RenderingContext.prototype,get=proto.getExtension;
    proto.getExtension=function(name){
     return name==='EXT_color_buffer_float'?null:get.call(this,name)
    }
   }
  },backend);
  await page.goto(pathToFileURL(process.argv[2]||'build/index.html').href+'?quality=1#view-5-1',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.ready||document.getElementById('progress')?.textContent.includes('Chrome'));
  assert(await page.evaluate(()=>window.ready),errors.join('\n')||'Viewer failed');
  const rows=await page.evaluate(()=>{
   frozen=true;
   const gl=renderer.getContext(),gl2=renderer.capabilities.isWebGL2;
   const first=gl.getError();
   if(first!==gl.NO_ERROR)throw Error('Startup GL error '+first);
   if([bank6,crown11,noise].some(tex=>tex.format!==(gl2?T.RedFormat:T.LuminanceFormat))||
      baseHeight.format!==(gl2?T.RGFormat:T.LuminanceAlphaFormat))throw Error('Unsupported texture format');
   return [1,0,2,1].map((level,i)=>{
    if(i)setQuality(level);
    frame(0);
    const error=gl.getError();
    if(gl.isContextLost()||error!==gl.NO_ERROR)throw Error('Level '+level+', GL error '+error);
    return {level,gl2,stable:!!stability,hdr:!!filmFX,text:$('spec').textContent}
   })
  });
  console.log('QUALITY',backend,JSON.stringify(rows));
  for(const {level,gl2,stable,hdr,text} of rows){
   assert.equal(gl2,backend!=='webgl1');
   assert.equal(stable,gl2);
   assert.equal(hdr,backend==='webgl2'&&level!==0);
   assert.equal(text.includes('远景防闪已开启'),stable);
   assert.equal(text.includes('远景防闪未启用，需要 WebGL 2'),!stable);
   assert.equal(text.includes('基础光照'),!hdr&&level!==0);
   assert.equal(text.includes('环境光遮蔽'),hdr)
  }
  // Simulate the compact controller on a real 1080p canvas. Do not
  // change GL capabilities. The WebGL 1 path cannot reconstruct.
  await page.setViewportSize({width:1920,height:1080});
  const stages=await page.evaluate(()=>{
   const saved=compactGPU;
   try{
    compactGPU=true;frozen=false;showStats=true;setQuality(0);setAutoResolution(true);
    let time=0;
    function run(ms,n){
     for(let i=0;i<n;i++)paceFrame(time+=ms);
     statStart=performance.now()-1000;updateHUD();
     return [renderWidth,renderHeight,renderer.domElement.width,renderer.domElement.height,
      $('fps').textContent.includes('临时降档')]
    }
    const regular=run(25,240),slow=run(45,150),recovered=run(16,600);
    setAutoResolution(false);const fixed=run(45,130);
    setQuality(1);setAutoResolution(true);const balanced=run(45,180);
    if(renderer.getContext().getError())throw Error('Frame controller GL error');
    return {regular,slow,recovered,fixed,balanced}
   }finally{frozen=true;compactGPU=saved}
  });
  console.log('PRESSURE',backend,JSON.stringify(stages));
  const native=backend!=='webgl1';
  const regular=[1440,810,...(native?[1920,1080]:[1440,810]),false];
  assert.deepEqual(stages.regular,regular);
  assert.deepEqual(stages.slow,native?[1280,720,1920,1080,true]:regular);
  assert.deepEqual(stages.recovered,regular);
  assert.deepEqual(stages.fixed,[1920,1080,1920,1080,false]);
  assert.deepEqual(stages.balanced,[1600,900,...(native?[1920,1080]:[1600,900]),false]);
  assert.deepEqual(errors,[])
 }catch(e){console.error(backend,errors.slice(0,3));throw e}
 finally{await page.close()}
}
async function checkPhone(browser){
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3}),errors=[];
 try{
  await page.context().setOffline(true);page.setDefaultTimeout(240000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,480))});
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await page.goto(pathToFileURL(process.argv[2]||'build/index.html').href+'?quality=0#view-5-1',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.ready||document.getElementById('progress')?.textContent.includes('Chrome'));
  assert(await page.evaluate(()=>window.ready),errors.join('\n')||'Phone viewer failed');
  for(const [width,height] of [[390,844],[844,390],[900,900]]){
   await page.setViewportSize({width,height});
   const rows=await page.evaluate(()=>{
    frozen=false;compactGPU=true;showStats=true;setQuality(0);setAutoResolution(true);syncHUD();
    let time=0;
    const measure=(ms,n)=>{
     for(let i=0;i<n;i++)paceFrame(time+=ms);
     statStart=performance.now()-1000;updateHUD();
     return [renderWidth,renderHeight,renderPace.relief,$('fps').textContent.includes('临时降档')]
    };
    const normal=measure(25,240),over=measure(45,150),back=measure(16,600);
    if(renderer.getContext().getError()||!stability||devicePixelRatio!==3)throw Error('Invalid mobile setup');
    frozen=true;return [normal,over,back]
   });
   console.log('PHONE',width,height,JSON.stringify(rows));
   const [normal,over,back]=rows;
   assert.deepEqual(back,normal);
   assert.deepEqual(normal.slice(2),[false,false]);
   assert.deepEqual(over.slice(2),[true,width===height]);
   if(width===height)assert.deepEqual([normal[0],over[0]],[864,810]);
   else{
    assert.deepEqual(normal.slice(0,2),[width*1.5,height*1.5]);
    assert.deepEqual(over.slice(0,2),normal.slice(0,2))
   }
  }
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
(async()=>{
 const browser=await openViewer();
 try{
  for(const mode of ['webgl1','webgl2-ldr','webgl2'])await check(browser,mode);
  await checkPhone(browser)
 }
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
