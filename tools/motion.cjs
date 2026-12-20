// Offline frame-pacing benchmark. Uses the actual page loop; no readPixels,
// artificial timestep or extra draw inside the measured interval.
const {openViewer}=require('./browser.cjs'),path=require('path'),{pathToFileURL}=require('url'),fs=require('fs'),assert=require('assert/strict');
const [file='build/index.html',tag='motion',preset='default',cases='lake,pan,fly,walk,day,wet,ring,museum,rain',span='300',dim='2560x1600',scale=1]=process.argv.slice(2);
const allowed=new Set(['lake','pan','fly','walk','day','wet','blue','ring','museum','rain','sport','quiet','corner','distant','facade']);
assert(cases.split(',').every(c=>allowed.has(c)),'Unknown scene');
assert(['default','0','1','2','uhd'].includes(preset),'Expected default, 0, 1, 2 or uhd');
assert(/^[a-zA-Z0-9_-]+$/.test(tag),'Expected a filename stem');
assert(Number.isInteger(+span)&&+span>0&&+span<100000,'Expected a positive frame count');
const [width,height]=dim.split('x').map(Number);
assert([width,height].every(x=>Number.isInteger(x)&&x>0)&&+scale>0,'Invalid viewport');
const pick=(arr,p)=>arr.slice().sort((a,b)=>a-b)[Math.floor((arr.length-1)*p)],mean=arr=>arr.reduce((a,b)=>a+b,0)/arr.length;
const round=x=>Math.round(x*100)/100;
(async()=>{
 fs.mkdirSync('tests',{recursive:true});
 const report={tag,dim,scale:+scale,preset,span:+span,errors:[],requests:[],cases:[]};
 const browser=await openViewer({discrete:process.env.DGPU==='1'});
 try{
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:+scale});
  page.on('pageerror',e=>{report.errors.push(e.message.slice(0,450));console.error(e.message.slice(0,450))});
  page.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text().slice(0,530));console.error(m.text().slice(0,530))}});
  page.on('request',r=>{if(/^https?:/.test(r.url()))report.requests.push(r.url())});
  await page.context().setOffline(true);page.setDefaultTimeout(120000);
  const start=Date.now();
  await page.goto(pathToFileURL(path.resolve(file)).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.ready||document.querySelector('#progress')?.textContent.includes('Chrome'));
  if(!await page.evaluate(()=>window.ready))throw Error(await page.locator('#progress').textContent());
  report.startup=Date.now()-start;report.browser=browser.version();
  report.meta=await page.evaluate(q=>{
   if(q==='uhd'){
    setFixedUHD(true);
    if(!fixedUHD)throw Error('Live UHD exceeds the renderer limits')
   }else if(q!=='default'&&quality!==+q)setQuality(+q);
   const gl=renderer.getContext(),ex=gl.getExtension('WEBGL_debug_renderer_info');
   return {gpu:ex?gl.getParameter(ex.UNMASKED_RENDERER_WEBGL):'',quality,w:gl.drawingBufferWidth,h:gl.drawingBufferHeight,dpr:devicePixelRatio,canvas:gl.getContextAttributes()};
  },preset);
  console.log('Start',report.startup,report.meta.gpu,report.meta.w,report.meta.h,report.meta.quality);
  for(const c of cases.split(',')){
   const r=await page.evaluate(async({c,count,warm})=>{
    pressed={};
    if(c==='day'||c==='ring'||c==='wet'||c==='rain'||c==='blue'){
     light(({day:1,wet:4,rain:3,ring:1,blue:2})[c]);startJourney(c==='rain'?3:c==='ring'?2:0,true)
    }else{
     if(c==='facade')pickScene(12);
     else{light(1);jump(({fly:5,lake:5,walk:1,distant:6,museum:15,sport:8,corner:1,pan:5,quiet:5})[c]??5);}
     if(c==='walk'||c==='corner')setMode('walk');
     if(['walk','fly','museum','sport'].includes(c))pressed.KeyW=true;
     if(c==='corner')pressed.KeyD=true;
     if(c==='quiet'&&!$('ui').classList.contains('gone'))toggleQuiet()
    }
    if(c!=='quiet'&&$('ui').classList.contains('gone'))toggleQuiet();
    const gl=renderer.getContext(),t0=performance.now(),rec=[],f=frame;
    let phase=null;
    renderer.info.autoReset=false;
    frame=dt=>{
     const begin=performance.now();
     renderer.info.reset();
     if(c==='pan')yaw+=.43*dt;
     if(c==='facade')yaw+=.009*dt;
     f(dt);
     const end=performance.now();
     phase=[+dt.toFixed(6),+(end-begin).toFixed(3),renderer.info.render.calls,renderer.info.render.triangles,gl.drawingBufferWidth,+(pos.x).toFixed(4),+(pos.z).toFixed(4),+camera.position.y.toFixed(5),+speed.toFixed(4),+(camera.fov).toFixed(5),
      gl.drawingBufferHeight,renderWidth,renderHeight]
    };
    try{
     await new Promise((resolve,reject)=>{
      let limit;function restart(){clearTimeout(limit);limit=setTimeout(()=>reject(Error('No frames for 60 seconds')),60000)}
      restart();
      let oldT=null,lastBegin=0;
      function tick(t){
       const now=performance.now();
       if(phase&&oldT!==null)rec.push([+(t-oldT).toFixed(3),+(now-lastBegin).toFixed(3),...phase]);
       oldT=t;lastBegin=now;phase=null;
       if(rec.length%120===0)restart();
       if(rec.length>=warm+count){clearTimeout(limit);resolve();return}
       requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
     })
    }finally{frame=f;renderer.info.autoReset=true;pressed={};if(guide)guide.cruise=false}
    return {warm,rec,glError:gl.getError(),elapsed:performance.now()-t0,w:gl.drawingBufferWidth,h:gl.drawingBufferHeight,
     raster:[renderWidth,renderHeight]}
   },{c,count:+span,warm:+(process.env.WARM||50)});
   const rows=r.rec.slice(r.warm),col=k=>rows.map(x=>x[k]),times=col(0),ms=col(1);
   const m={name:c,fps:round(1000/mean(times)),p50:round(pick(times,.50)),p95:round(pick(times,.95)),p99:round(pick(times,.99)),max:round(Math.max(...times)),long:times.filter(a=>a>25).length,stalls:times.filter(a=>a>40).length,callback95:round(pick(ms,.95)),cpu95:round(pick(col(3),.95)),calls:Math.round(mean(col(4))),triM:round(mean(col(5))/1e6),buffer:[r.w,r.h],worstWarm:round(Math.max(0,...r.rec.slice(0,r.warm).map(r=>r[0]))),gl:r.glError};
   m.raster=r.raster;
   const range=k=>{let lo=Infinity,hi=0;for(const row of rows){lo=Math.min(lo,row[k]);hi=Math.max(hi,row[k])}return [lo,hi]};
   m.sceneRange={w:range(13),h:range(14)};
   m.displayRange={w:range(6),h:range(12)};
   console.log(JSON.stringify(m));
   report.cases.push({m,...r});
   fs.writeFileSync('tests/'+tag+'.json',JSON.stringify(report));
  }
  assert.deepEqual(report.errors,[]);assert.deepEqual(report.requests,[]);
  assert(report.cases.every(x=>x.glError===0));
  const failures=report.cases.map(x=>x.m).filter(m=>m.p95>17.5||m.long>Math.max(1,+span*.01)||m.max>50);
  if(failures.length){console.log('Outside smooth 60 Hz budget',failures.map(a=>a.name));if(process.env.REPORT_ONLY!=='1')process.exitCode=2}
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
