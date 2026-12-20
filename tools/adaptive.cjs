// Exercise the actual controller with synthetic display intervals, without a browser.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const js=fs.readFileSync(path.resolve(__dirname,'../web/pacing.js'),'utf8');
const controller=js.slice(js.indexOf('function createRenderPace('),js.indexOf('const renderPace='));
const make=new Function('compactGPU','quality',controller+'\nreturn createRenderPace()');
const pace=()=>make(false,1);
const rates=[60,90,120,144,180,240];
function run(hz,seconds,load,opt={}){
 let t=0,n=0,i=0,changing=false,last=0,shifts=[],tail=[],scale=1;
 const p=pace(),period=1000/hz;
 for(;t<seconds*1e3;i++){
  const extra=changing?(opt.hitch??115):0;
  const base=load(t/1e3,p.scale,i),ms=opt.real?base:Math.ceil(base/period-1e-7)*period;
  const dt=ms+extra;
  t+=dt;
  if(t>seconds*750)tail.push(dt);
  if(opt.pause?.(t/1e3,i))p.pause();
  if(opt.change?.(last/1e3,t/1e3))p.scene();
  changing=!opt.hold?.(t/1e3,i)&&p.tick(t,!!opt.drag?.(t/1e3,i));
  if(changing){
   assert.notEqual(scale,p.scale);
   shifts.push([+(t/1e3).toFixed(2),p.scale]);
   scale=p.scale
  }else assert.equal(scale,p.scale);
  last=t
 }
 const avg=tail.length?1e3*tail.length/tail.reduce((a,b)=>a+b):0;
 return {hz,seconds,avg:+avg.toFixed(1),scale,shifts}
}
for(const hz of rates){
 const healthy=run(hz,100,(_,s,i)=>i%53?4:131);
 assert.deepEqual(healthy.shifts,[]);
 const sixty=run(hz,90,(_,s,i)=>((Math.ceil((i+1)*hz/60)-Math.ceil(i*hz/60))+.00000001)*1000/hz,{real:true});
 assert.deepEqual(sixty.shifts,[]);
 const fixed=run(hz,120,(_,s)=>5+22*s*s);

 assert.ok(fixed.avg>=59.8);
 assert.ok(fixed.shifts.length<=4);
 assert.ok(fixed.shifts.every(([t])=>t<30));
 const cpu=run(hz,90,()=>19);
 assert.equal(cpu.scale,.5);
 assert.equal(cpu.shifts.length,4);
 const drag=run(hz,35,(t,s)=>t<4?4:4+27*s*s,{drag:t=>t>4});
 assert.ok(drag.avg>=59.8);
 assert.ok(drag.shifts.every(([t])=>t<11));
 const short=run(hz,9,t=>t>=3&&t<3.18?31:4,{drag:t=>t>=3&&t<3.18});
 assert.deepEqual(short.shifts,[]);
 const wake=run(hz,24,t=>t<.88?145:t>=4&&t<12?51:t<13&&t>12?12:4,{pause:t=>t>=4&&t<12,hold:t=>t>=4&&t<12});
 assert.deepEqual(wake.shifts,[]);
 const shift=run(hz,150,(t,s)=>t<30?4+25*s*s:5,{change:(a,b)=>a<30&&b>=30});

 assert.equal(shift.scale,1);
 const floor=run(hz,60,()=>95);
 assert.equal(floor.scale,.50);assert.ok(floor.shifts.length<=3);
}
for(const dt of [16.67,16.95,17.2,19,22,33,55,300,600]){
 const p=pace(),times=[];
 for(let t=0;t<60000;t+=dt)if(p.tick(t))times.push(Math.round(t));
 if(dt<=17.2)assert.deepEqual(times,[]);
 else assert.equal(p.scale,.5);

}
const p=pace();
for(let i=0;i<1000;i++)p.tick(i*35,true);
assert.equal(p.scale,.5);
p.pause();assert.equal(p.scale,.5);
p.reset();assert.equal(p.scale,1);

// End a short bout of load on the exact downshift. Learning windows
// then observe only the display limit, even without a scene transition.
for(const hz of [120,144,180,240]){
 let relaxed=false,at=0;
 const recovered=run(hz,50,(t,s)=>{
  if(!relaxed&&s<1){relaxed=true;at=t}
  return relaxed?4:41
 });
 assert.equal(recovered.scale,1);
 assert.ok(recovered.shifts[1][0]-at>9);
 const capped=run(hz,90,(t,s)=>s<1?16.65:23,{real:true});
 assert.equal(capped.shifts.length,1);
 const drag=run(hz,35,(t,s)=>s<1?4:29,{drag:()=>true});
 assert.equal(drag.shifts.length,1);
}
assert.equal(make(true,0).scale,.72);
assert.equal(make(true,1).scale,1);
assert.equal(make(false,0).scale,1);
// Exercise the extra floor independently of the ordinary scale steps.
function device(compact=true,q=0){
 const control=make(compact,q);
 let time=0;
 control.tick(time);
 function frames(ms,n,drag=false){
  for(let i=0;i<n;i++)control.tick(time+=ms,drag);
  return control.relief
 }
 return {control,frames}
}
for(const [compact,q] of [[false,0],[true,1],[true,2]]){
 assert.equal(device(compact,q).frames(45,240),false)
}
{
 const {control,frames}=device();
 assert.equal(frames(25,240),false);
 assert.equal(control.scale,.5);
 assert.equal(frames(45,21),false);
 control.pause();
 assert.equal(frames(45,35),false);
 assert.equal(frames(45,42),true);
 control.pause();
 assert.equal(frames(16,600,true),true);
 assert.equal(frames(16,330),true);
 assert.equal(frames(16,190),false);
 assert.equal(frames(45,200),true);
 assert.equal(frames(16,1200),true);
 control.scene();
 assert.equal(frames(16,620),false);
 assert.equal(frames(45,120),true);
 control.reset();
 assert.equal(control.relief,false);assert.equal(control.scale,.72)
}
{
 const {control,frames}=device();
 assert.equal(frames(600,1),false);
 assert.equal(frames(16,300),false);
 assert.equal(frames(1000/30,360),true);
 assert.equal(frames(10,3600),false);assert.equal(control.scale,1)
}
// A higher refresh rate can mask a sharp cost increase at the next size.
// Count the initial drop, a probe and at most one return to the lower floor.
for(const hz of [60,90,120,144,240]){
 const {control,frames}=device();
 let changes=0,seconds=0;
 while(seconds<65){
  const before=control.relief,ms=1000/(before?hz:30);
  if(before!==frames(ms,1))changes++;
  seconds+=ms/1000
 }
 assert.equal(changes,3);assert.equal(control.relief,true)
}
for(const pause of ['scene','pause']){
 const {control,frames}=device();
 assert.equal(frames(1000/30,150),true);
 for(let i=0;i<3;i++){control[pause]();frames(1000/60,300)}
 assert.equal(control.relief,false)
}
console.log('Cadence OK: 60–240 Hz, overload, suspension, dragging, recovery and compact floor hysteresis.');
