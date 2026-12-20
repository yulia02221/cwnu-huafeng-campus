// Offline lake replay. Measure the same world rays across a turn. Keep
// the projected water below the ROI, and freeze wind/people for this pass.
// Run from the root with: node tools/foliage.cjs build/index.html 0 10
// Optional --restart, --pressure (1080p at sustained load) and --reference.
'use strict';
const {openViewer}=require('./browser.cjs');
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
function lakeReplay({qualityId,baseline,frames,restart,pressure,reference}){
 frozen=true;
 $('ui').classList.add('gone');
 if(quality!==qualityId)setQuality(qualityId);
 const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
 const report={gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),quality:qualityId,trees:groveRows.length};
 const requireState=(value,note)=>{if(!value)throw Error(note)};
 requireState(stands7.length===5&&report.trees===39911,'Vegetation inventory');
 if(!baseline){
  // Merge cap and wall vertices by position, then count boundary edges.
  // Only the rings deliberately buried in the parent or ground are open.
  function woodTopology(g,expected){
   const {position,barkPath,normal}=g.attributes;
   requireState(g.index&&barkPath?.count===position.count&&normal.count===position.count,'Unmatched limb attributes');
   const ids=new Map(),corners=[],edges=new Map();
   for(let i=0;i<position.count;i++){
    const xyz=new V().fromBufferAttribute(position,i);
    const n=new V().fromBufferAttribute(normal,i);
    const path=new V().fromBufferAttribute(barkPath,i);
    requireState(Number.isFinite(xyz.lengthSq()+path.lengthSq())&&Math.abs(n.length()-1)<.0001,'Invalid branch vertex');
    const key=xyz.toArray().join(',');
    if(!ids.has(key))ids.set(key,ids.size);
    corners.push(ids.get(key))
   }
   const count=g.index.count;
   for(let i=0;i<count;i+=3)for(let j=0;j<3;j++){
    const a=corners[g.index.getX(i+j)],b=corners[g.index.getX(i+(j+1)%3)];
    requireState(a!==b&&a!==undefined&&b!==undefined,'Invalid limb triangle');
    const edge=Math.min(a,b)*ids.size+Math.max(a,b);
    edges.set(edge,(edges.get(edge)||0)+1)
   }
   let open=0;
   for(const n of edges.values()){
    requireState(n<=2,'Non-manifold elbow');
    if(n===1)open++
   }
   requireState(open===expected,'Open branch or tip: '+open+' instead of '+expected);
   return {triangles:count/3,open}
  }
  function anchored(g){
   const {position,shoot,uv}=g.attributes;
   let count=0;
   for(let i=0;i<position.count;i+=5){
    if(uv.getX(i)>1.5)continue;
    const root=new V().fromBufferAttribute(shoot,i);
    const at=k=>new V().fromBufferAttribute(position,i+k);
    const stem=at(0).add(at(1)).multiplyScalar(.455).addScaledVector(at(4),.09);
    requireState(stem.distanceTo(root)<1e-6,'Floating leaf stem');count++
   }
   return count
  }
  report.joints=stands7.map(({tiers})=>{
   const kind=tiers[0].kind,arms=kind===1?18:15;
   const main=woodTopology(tiers[0].bark.geometry,12+arms*(5+4*3));
   const stems=anchored(tiers[0].leaf.geometry);
   requireState(stems===4*arms,'Missing shoot');
   return {...main,stems}
  });
  for(const {twigs,branches} of woody7){
   woodTopology(branches.geometry,13*(5+3*(4+4*3))+6*6);
   requireState(anchored(twigs.geometry)===156,'Missing near sprays')
  }
  report.geometry=stands7.map(({tiers})=>{
   const full=tiers[0].leaf.geometry;
   const counts=tiers.map(({leaf,bark,lod})=>{
    const g=leaf.geometry,{position,uv,normal,shoot}=g.attributes;
    const end=g.drawRange.count;
    requireState(g.index===full.index&&end>0&&end<=g.index.count&&end%12===0,'Incomplete crown');
    requireState(leaf.instanceMatrix===bark.instanceMatrix&&leaf.customDepthMaterial.map===tiles.sprigs,'Missing stem or shadow map');
    requireState(uv.count===position.count&&normal.count===position.count&&shoot.count===position.count,'Mismatched attributes');
    for(let i=0;i<end;i++){
     const n=g.index.getX(i);
     requireState(n<position.count&&shoot.getW(n)<=3,'Bad index or tier');
     requireState(uv===full.attributes.uv&&position===full.attributes.position,'Inconsistent crown');
     if(lod===3)requireState(uv.getX(n)>1.5&&shoot.getW(n)===0,'Outer layer in core');
    }
    return end/12
   });
   requireState(counts[3]>=6&&counts.slice(1).every((n,i)=>n<counts[i]),'Missing detail layers');
   return counts
  });
  requireState(tiles.boughs?.image.width>=1024&&tiles.sprigs.premultiplyAlpha,'Missing grouped atlas');
  requireState(tiles.boughs.isDataTexture&&tiles.boughs.generateMipmaps&&!tiles.boughs.premultiplyAlpha,'Invalid linear atlas');
  const willow=scene.getObjectByName('Yingxi willow fronds');
  const limbs=willow?.geometry.attributes.position.count/(18*3);
  requireState(limbs===D.willow10.length*10&&willow.customDepthMaterial.map===willow.material.map,'Unmatched willow limbs');
  const bark=scene.children.filter(o=>o.geometry?.attributes.willowAxis);
  let marked=0;
  for(const mesh of bark){
   const v=mesh.geometry.attributes.willowAxis;
   for(let i=0;i<v.count;i++)marked+=v.getZ(i)
  }
  requireState(marked>=D.willow10.length*17,'Missing willow trunks');
  report.willows={limbs,marked}
 }
 frozen=false;light(1);jump(5);tour(33);
 if(pressure){
  setAutoResolution(true);
  for(let i=0;i<240;i++)renderPace.tick(i*45)
 }
 resizeView();
 const W=innerWidth,H=innerHeight,canvas=document.createElement('canvas');
 canvas.width=W;canvas.height=H;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 const y0=yaw,step=2*Math.tan(camera.fov*Math.PI/360)/H;
 report.fov=camera.fov;
 const frameMs=[],averages=[];
 let drawingReference=false;
 function draw(x,measure=true){
  clock.value=4.1;yaw=y0+x*step;
  const begin=performance.now();frame(0);
  ctx.drawImage(renderer.domElement,0,0,W,H);
  const pixels=ctx.getImageData(0,0,W,H).data;
  if(measure)frameMs.push(performance.now()-begin);
  const size=report.dimensions;
  if(size&&!drawingReference){
   requireState(renderWidth===size[0]&&renderHeight===size[1]&&
    renderer.domElement.width===size[2]&&renderer.domElement.height===size[3]&&
    stability.target.samples===report.samples,'Frame size or sample count changed')
  }
  requireState(!gl.isContextLost()&&!gl.getError(),'WebGL error');
  return pixels
 }
 for(let i=0;i<3;i++)draw(0,false);
 report.dimensions=[renderWidth,renderHeight,renderer.domElement.width,renderer.domElement.height];
 report.samples=stability.target.samples;
 if(!baseline){
  report.submitted=woodLots.reduce((n,lot)=>n+(lot.main??lot.front),0);
  report.mirror=woodLots.reduce((n,lot)=>n+lot.front,0);
  requireState(woodLots.every(t=>t.leaf.count===t.total&&t.bark.count===t.total),'Incomplete pass restoration');
  requireState(report.submitted>0&&report.submitted<report.trees,'Unbounded or empty tree draw')
 }
 const view=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
 const inv=view.clone().invert(),map=new T.Matrix4();
 const box=[Math.floor(.34*W),Math.floor(.452*H),Math.floor(.699*W),Math.floor(.524*H)];
 report.roi=box;
 function aligned(src){
  const [left,top,right,bottom]=box;
  const out=new Float32Array((right-left)*(bottom-top));
  const m=map.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(inv).elements;
  const luma=i=>.2126*src[i]+.7152*src[i+1]+.0722*src[i+2];
  let j=0;
  for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
   const a=(x+.5)*2/W-1,b=1-(y+.5)*2/H;
   const w=m[3]*a+m[7]*b+m[15];
   const u=.5*W*(1+(m[0]*a+m[4]*b+m[12])/w)-.5;
   const v=.5*H*(1-(m[1]*a+m[5]*b+m[13])/w)-.5;
   const i=Math.floor(u),k=Math.floor(v),du=u-i,dv=v-k;
   requireState(w>0&&i>=0&&k>=0&&i+1<W&&k+1<H,'Ray left the viewport');
   const off=4*(k*W+i),next=off+4*W;
   out[j++]=(1-dv)*((1-du)*luma(off)+du*luma(off+4))+dv*((1-du)*luma(next)+du*luma(next+4))
  }
  return out
 }
 function sample(start,dx,count=frames){
  const average=reference?new Float64Array((box[2]-box[0])*(box[3]-box[1])):null;
  let first,prev,diff=0,strong=0,reversals=0,items=0,triplets=0,edges=0,nEdges=0,max=0,min=255;
  for(let i=0;i<count;i++){
   const pixels=aligned(draw(start+i*dx)),width=box[2]-box[0];
   for(let j=0;j<pixels.length;j++){
    const value=pixels[j];if(average)average[j]+=value/count;min=Math.min(value,min);max=Math.max(value,max);
    if(j%width){edges+=Math.abs(pixels[j-1]-value);nEdges++}
    if(!prev)continue;
    const delta=value-prev[j];
    items++;diff+=Math.abs(delta);if(Math.abs(delta)>24)strong++;
    if(!first)continue;
    triplets++;
    const earlier=prev[j]-first[j];
    if(earlier*delta<0&&Math.min(Math.abs(earlier),Math.abs(delta))>12)reversals++
   }
   first=prev;prev=pixels
  }
  const round=x=>+x.toFixed(4);
  requireState(min<110&&max>120&&edges/nEdges>1.1&&triplets>0,'Missing/flat lake view');
  const metrics={step:dx,frames:count,items,triplets,brightness:round(diff/items),strong:round(strong*10000/items),
   reversals:round(reversals*10000/triplets),edge:round(edges/nEdges)};
  if(average)averages.push({average,metrics});
  return metrics
 }
 report.slow=sample(0,.31);
 report.turn=sample((frames-1)*.31,13.4);
 report.reverse=sample((frames-1)*13.71,-13.4);
 // 56 px at this focal length is 2.88 degrees per frame. A shorter
 // sweep keeps all four corners of the same ROI inside the source.
 report.sprint=sample((frames-1)*.31,56,6);
 report.snap=sample((frames-1)*.31+5*56,-56,6);
 if(restart){
  // Compare the same first two frames with different times spent at
  // rest. The outward/return pan below uses a fresh, fixed stop.
  const again=n=>{
   stability.reset();
   for(let i=0;i<n;i++)draw(0,false);
   const first=draw(.18,false),a=aligned(first);
   const second=draw(.36,false),b=aligned(second);
   let moved=0;
   for(let y=box[1];y<box[3];y++)for(let x=box[0];x<box[2];x++){
    const i=4*(y*W+x);
    moved+=Math.abs(first[i+1]-second[i+1])>1
   }
   requireState(moved>100,'Repeated stale frame after restart');
   return [a,b]
  };
  const left=again(21),right=again(26);
  report.restart=left.map((a,i)=>{
   let sum=0,peak=0,changed=0;
   for(let j=0;j<a.length;j++){
    const d=Math.abs(a[j]-right[i][j]);sum+=d;peak=Math.max(peak,d);changed+=d>1
   }
   return {mean:+(sum/a.length).toFixed(5),peak:+peak.toFixed(3),changed}
  });
  if(!baseline)requireState(report.restart.every(t=>t.mean<.02&&t.changed<10),'Stop duration affected sampling');
  stability.reset();
  for(let i=0;i<19;i++)draw(0,false);
  report.creep=sample(0,.18,14);
  report.back=sample(13*.18,-.18,14)
 }
 if(reference){
  // Compare the aligned temporal mean against the same scene rendered
  // at twice the display width and height. A 2x bilinear reduction
  // averages four source pixels, independent of the motion filter.
  const w=box[2]-box[0];
  requireState(Math.max(W,H)*2<=frameLimit,'Insufficient reference resolution');
  drawingReference=true;setFrameSize(W*2,H*2);stability.reset();
  const ref=aligned(draw(0,false));
  report.reference=[renderWidth,renderHeight];
  requireState(renderWidth===2*W&&renderHeight===2*H,'Undersized reference');
  for(const {average,metrics} of averages){
   let err=0,dot=0,length=0,n=0;
   for(let i=w;i<ref.length;i++){
    if(i%w===0)continue;
    const x=ref[i]-ref[i-1],y=ref[i]-ref[i-w];
    const dx=average[i]-average[i-1],dy=average[i]-average[i-w];
    err+=(x-dx)**2+(y-dy)**2;n+=2;
    if(x*x+y*y>=400){dot+=dx*x+dy*y;length+=x*x+y*y}
   }
   requireState(length>0,'No reference edges');
   metrics.gradientError=+Math.sqrt(err/n).toFixed(4);
   metrics.edgeRatio=+(dot/length).toFixed(4)
  }
  resizeView()
 }
 frameMs.sort((a,b)=>a-b);
 report.drawAndReadMs={median:frameMs[Math.floor(frameMs.length*.5)],p95:frameMs[Math.ceil(frameMs.length*.95)-1]};
 report.final=[renderWidth,renderHeight,renderer.domElement.width,renderer.domElement.height];
 frozen=true;
 return report
}
async function main(){
 const [file='build/index.html',preset='0',duration='10']=process.argv.slice(2);
 assert(['0','1','2'].includes(preset)&&Number.isInteger(+duration)&&+duration>=4&&+duration<=18);
 const browser=await openViewer({discrete:process.env.DGPU!=='0'}),issues=[];
 try{
  const restart=process.argv.includes('--restart'),pressure=process.argv.includes('--pressure');
  const viewport=pressure?{width:1920,height:1080}:{width:1440,height:810};
  const p=await browser.newPage({viewport});
  p.setDefaultTimeout(600000);await p.context().setOffline(true);
  p.on('pageerror',e=>issues.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push('External request')});
  p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,1100))});
  await p.goto(pathToFileURL(file).href+'?quality='+preset+'#view-5-1',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.ready||document.getElementById('progress')?.textContent.includes('Chrome'));
  assert(await p.evaluate(()=>window.ready),issues.join('\n')||'Viewer failed');
  const baseline=process.argv.includes('--baseline'),reference=process.argv.includes('--reference');
  const result=await p.evaluate(lakeReplay,{qualityId:+preset,baseline,frames:+duration,restart,pressure,reference});
  console.log('YINGXI '+JSON.stringify(result));
  assert.deepEqual(issues,[]);assert.deepEqual(result.dimensions,result.final);
  assert.deepEqual(result.dimensions.slice(2),[viewport.width,viewport.height].map(n=>Math.floor(n*(+preset===2?1.34:1))));
  if(pressure&&!baseline&&+preset===0&&/SwiftShader/i.test(result.gpu))assert.deepEqual(result.dimensions.slice(0,2),[1280,720]);
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
