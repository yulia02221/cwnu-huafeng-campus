// End-to-end drives. Observe the normal browser loop without stepping it.
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict'),{openViewer}=require('./browser.cjs');
const [file='build/index.html',routes='0,1,2,3',weather='4,1,2,3']=process.argv.slice(2);
const order=routes.split(',').map(Number),moods=weather.split(',').map(Number);
assert(order.every(i=>Number.isInteger(i)&&i>=0&&i<=3));
assert(moods.every(i=>Number.isInteger(i)&&i>=0&&i<=4));
async function run(){
 const browser=await openViewer({discrete:process.env.DGPU!=='0'});
 const results=[],errors=[],requests=[];
 try{
  fs.mkdirSync('tests',{recursive:true});
  const p=await browser.newPage({viewport:{width:2560,height:1600}});
  p.setDefaultTimeout(120000);
  await p.context().setOffline(true);
  p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,550))});
  await p.goto(pathToFileURL(path.resolve(file)).href,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.ready||document.querySelector('#progress')?.textContent.includes('Chrome'));
  assert(await p.evaluate(()=>window.ready),errors[0]||'Load failed');
  for(let i=0;i<order.length;i++){
   const report=await p.evaluate(async([k,weather])=>{
    light(weather);startJourney(k,true);
    const dt=[],buffers=[],start=performance.now(),canvas=renderer.domElement;
    let worst=0,offset=0,prior=-1,peakAt=0;
    const limit=guide.r.length/5+60;
    await new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>reject(Error('Drive timed out')),limit*1000);
     function tick(t){
      if(!guide||!guide.cruise&&!guide.done){clearTimeout(timer);reject(Error('Unexpected cruise handoff'));return}
      if(prior>=0){
       const ms=t-prior;dt.push(ms);
       if(ms>worst){worst=ms;peakAt=guide.at}
      }
      prior=t;offset=Math.max(offset,guide.offset);
      const b=buffers[buffers.length-1];
      if(!b||b[1]!==renderWidth||b[2]!==renderHeight||b[3]!==canvas.width||b[4]!==canvas.height)
       buffers.push([dt.length,renderWidth,renderHeight,canvas.width,canvas.height]);
      if(guide.done){clearTimeout(timer);resolve();return}
      requestAnimationFrame(tick)
     }
     requestAnimationFrame(tick)
    });
    const wallSeconds=(performance.now()-start)/1000;
    const seconds=dt.reduce((total,t)=>total+t,0)/1000,sorted=dt.sort((a,b)=>a-b);
    const round=n=>Math.round(n*100)/100,p=x=>round(sorted[Math.floor((sorted.length-1)*x)]);
    return {k,name:journeys[k][0],weather,adapter:adapterLabel,quality,frames:dt.length,seconds:round(seconds),wallSeconds:round(wallSeconds),
     length:round(guide.r.length),at:round(guide.at),speed,offset:round(offset),buffers,
     fps:round(dt.length/seconds),p50:p(.5),p95:p(.95),p99:p(.99),max:round(worst),peakAt:round(peakAt),
     over25:dt.filter(v=>v>25).length,over50:dt.filter(v=>v>50).length,gl:renderer.getContext().getError()}
   },[order[i],moods[i%moods.length]]);
   console.log(JSON.stringify(report));results.push(report);
   fs.writeFileSync('tests/touring.json',JSON.stringify({results,errors,requests},null,2)+'\n');
   assert(report.at>report.length-4&&report.speed===0&&report.offset<4.5&&report.gl===0);
   assert.deepEqual(errors,[]);assert.deepEqual(requests,[])
  }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
