// Exhaustive verification of indexed geometry, foliage, quality and photo paths.
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict'),{openViewer}=require('./browser.cjs');

async function checkGeometry(){
 frozen=true;
 const stream=campusReader(PACK);
 await stream.grid();
 const counts={positions:0,stored:0,bytesBefore:0,bytesAfter:0,meshes:0};
 const groups=new Map(Object.keys(mat).map(k=>[mat[k],[]]));
 const originals=new Map(groundMeshes.map(({mesh,base})=>[mesh,base]));
 const detail=new Map();
 counts.sharedTerrain=0;
 for(const {mesh,smooth,full} of groundMeshes){
  if(!smooth)continue;
  detail.set(mesh,full);
  const a=full.attributes.position.array,b=smooth.attributes.position.array,c=full.index?.array;
  const indices=smooth.index.array;
  if(indices.length!==(c?c.length:a.length/3))throw Error('Terrain length');
  for(let i=0;i<indices.length;i++){
   const j=(c?c[i]:i)*3,h=indices[i]*3;
   if(a[j]!==b[h]||a[j+1]!==b[h+1]||a[j+2]!==b[h+2])throw Error('Terrain position');
  }
  counts.sharedTerrain+=indices.length
 }
 for(const o of scene.children)if(o.isMesh&&o.matrixAutoUpdate===false){
  const group=groups.get(originals.get(o)||o.material);
  if(group)group.push(detail.get(o)||o.geometry)
 }
 const omitted=omittedVergeTriangles;
 for(const [k,n] of D.chunks){
  const ar=await stream.positions(n),src=k==='sidewalk'?cleanAbutments(ar):fitAvenue(k,ar);
  const packed=src.length>=36000&&!campusFixedOrder.has(k)?campusSpatialSort(k,src,campusFineParts[k])[0]:src;
  const normals=campusNormals(packed).array,list=groups.get(mat[k]);
  let start=0;
  while(start<packed.length){
   const g=list.shift();
   if(!g)throw Error('Missing spatial group for '+k);
   const p=g.attributes.position.array,q=g.attributes.normal.array,idx=g.index?.array;
   const length=idx?.length??p.length/3;
   for(let i=0;i<length;i++){
    const j=(idx?idx[i]:i)*3;
    for(let a=0;a<3;a++,start++){
     if(!Object.is(p[j+a],packed[start])||!Object.is(q[j+a],normals[start]))throw Error('Index mismatch '+k+' at '+start)
    }
   }
   counts.meshes++;counts.positions+=length;counts.stored+=p.length/3;
   counts.bytesBefore+=length*24;
   counts.bytesAfter+=p.byteLength+q.byteLength+(idx?.byteLength??0)
  }
 }
 await stream.finish();
 omittedVergeTriangles=omitted;
 for(const group of groups.values())if(group.length)throw Error('Unexpected surface groups');
 if(counts.bytesAfter>=counts.bytesBefore)throw Error('No vertex savings');
 return counts
}

function checkTrees(){
 // Frozen export intentionally selects photographic detail. Test live
 // residency in a synchronous task, with no animation callback in between.
 const wasFrozen=frozen;frozen=false;
 try{return checkLive()}finally{frozen=wasFrozen}
 function checkLive(){
  const N=groveRows.length;
  let views=0,verified=0,hidden=0,skipped=0,main=0,lake=0;
  const sphere=new T.Sphere();
  for(const q of [0,1,2]){
   setQuality(q);
   for(let j=0;j<shots.length;j++){
    jump(j);camera.position.copy(pos);camera.rotation.set(pitch,yaw,0,'YXZ');
    camera.updateMatrixWorld();treeRange();
    const vp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const fr=new T.Frustum().setFromProjectionMatrix(vp),center=new V();
    let total=0;
    for(const {levels,slots,leaf,bark,tiers} of stands7){
     const xyz=leaf.instanceMatrix.array,color=leaf.instanceColor.array;
     let present=0;
     for(let i=0;i<leaf.count;i++){
      total++;
      const level=levels[i];
      if(level===4){
       center.set(xyz[16*i+12],xyz[16*i+13]+4,xyz[16*i+14]);
       if(q!==0||fr.containsPoint(center))throw Error('Visible tree was removed at view '+j);
       hidden++;continue
      }
      const lot=tiers[level],index=slots[i],o=lot.leaf;
      if(index>=o.count||lot.order[index]!==i||o.count!==lot.bark.count||lot.bark.instanceMatrix!==o.instanceMatrix)throw Error('Tree slot mismatch');
      if(lot.main>lot.front||lot.front>lot.total)throw Error('Invalid pass counts');
      main+=index<lot.main;lake+=index<lot.front;
      if(index>=lot.main){
       center.set(xyz[16*i+12],xyz[16*i+13]+.55*xyz[16*i+5],xyz[16*i+14]);
       if(fr.containsPoint(center))throw Error('View rejected a crown at '+q+'/'+j);
       if(index<lot.front){
        sphere.set(center,1.5*xyz[16*i+5]);
        if(fr.intersectsSphere(sphere))throw Error('Side plane clipped a tree at '+q+'/'+j)
       }
       skipped++
      }
      for(let k=0;k<16;k++)if(xyz[16*i+k]!==o.instanceMatrix.array[16*index+k])throw Error('Tree transform mismatch');
      for(let k=0;k<3;k++)if(color[3*i+k]!==o.instanceColor.array[3*index+k])throw Error('Foliage colour mismatch');
      for(let k=0;k<3;k++)if(bark.instanceColor.array[3*i+k]!==lot.bark.instanceColor.array[3*index+k])throw Error('Bark colour mismatch');
      verified++;present++
     }
     if(present!==tiers.reduce((s,l)=>s+l.leaf.count,0))throw Error('Duplicate tree')
    }
    if(total!==N)throw Error('Tree catalogue changed');
    views++
   }
  }
  if(!hidden||!skipped)throw Error('Never exercised interactive tree culling');
  if(main>=lake||main===0)throw Error('Main and mirror partitions were not exercised');
  return {views,trees:N,verified,hidden,skipped,main,lake}
 }
}

// The sun can reuse its previous shadow map while the eye tilts in
// place. The low preset must keep the trees below the original horizon.
function aerialRange(){
 const paused=frozen,ratio=camera.aspect;
 let checked=0,nearby=0,guarded=0;
 try{
  frozen=false;setQuality(0);jump(5);
  const origin=pos.clone();origin.y=250;
  const vp=new T.Matrix4(),fr=new T.Frustum(),ball=new T.Sphere();
  for(const aspect of [16/9,9/19,21/9]){
   for(const [pitch,angle,roll,dx] of [[0,0,0,0],[-1.42,0,0,0],[-1.42,.08,.025,2.95]]){
    camera.position.copy(origin);camera.position.x+=dx;
    camera.rotation.set(pitch,angle,roll,'YXZ');camera.aspect=aspect;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();treeRange();
    fr.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const {levels,slots,leaf,tiers} of stands7){
     const a=leaf.instanceMatrix.array;
     for(let i=0,j=0;i<levels.length;i++,j+=16){
      ball.center.set(a[j+12],a[j+13]+.55*a[j+5],a[j+14]);
      ball.radius=1.45*a[j+5];
      if(ball.center.distanceToSquared(origin)<750**2){
       if(levels[i]===4)throw Error('Missing high-altitude shadow caster');
       nearby++
      }
      if(levels[i]===4||slots[i]>=tiers[levels[i]].main){
       if(fr.intersectsSphere(ball))throw Error('Visible tree missed while tilting');
       guarded++
      }
     }
    }
    checked++
   }
  }
  if(!nearby||!guarded)throw Error('Aerial culling was not exercised');
  return {checked,nearby,guarded}
 }finally{
  camera.aspect=ratio;camera.updateProjectionMatrix();frozen=paused
 }
}

// Cross the near-detail budget and both sides of the first LOD band.
// The camera and animation clocks stay under the test's control.
function walkStand(){
 const paused=frozen;
 frozen=false;
 try{
  setQuality(0);jump(48);
  const eye=pos.clone(),dir=new V().subVectors(vec(shots[48][2]),eye);
  dir.y=0;dir.normalize();
  let previous,transitions=0,swaps=0,fadeSamples=0,peak=0,steps=0;
  let last;
  for(const sign of [1,-1])for(let i=0;i<=240;i++){
   const p=camera.position.copy(eye).addScaledVector(dir,sign*(-12+.1*i));
   camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateMatrixWorld();
   treeRange();updateNature7();steps++;
   const current=new Map();
   for(const {twigs,branches,near,assigned,reach} of woody7){
    const n=twigs.count;
    if(n>16||branches.count!==n||twigs.instanceMatrix!==branches.instanceMatrix)throw Error('Twig budget or alignment');
    for(let j=0;j<near.length;j++){
     const q=near[j],d=Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z);
     if(j>=n){
      if(d<reach.value)throw Error('Visible twig outside the pool');
      continue
     }
     if(assigned[j]!==q)throw Error('Stale twig slot');
     const t=Math.min(1,Math.max(0,(d/reach.value-.68)/.32));
     const weight=1-t*t*(3-2*t);
     if(weight>0&&weight<1)fadeSamples++;
     current.set(q,weight)
    }
   }
   if(previous){
    for(const [q,w] of current)if(!previous.has(q)){swaps++;peak=Math.max(peak,w)}
    for(const [q,w] of previous)if(!current.has(q)){swaps++;peak=Math.max(peak,w)}
   }
   previous=current;
   const live=stands7.map(s=>s.tiers[0].total);
   if(last)for(let i=0;i<live.length;i++)transitions+=Math.abs(live[i]-last[i]);
   last=live
  }
  if(!transitions||!swaps||!fadeSamples||peak>.001)throw Error('Abrupt or untested tree handoff '+JSON.stringify({transitions,swaps,peak}));
  return {steps,transitions,swaps,fadeSamples,peak}
 }finally{frozen=paused}
}

async function main(){
 const file=process.argv[2]||'build/index.html',errors=[],requests=[];
 const browser=await openViewer({discrete:process.env.DGPU!=='0'});
 try{
  const page=await browser.newPage({viewport:{width:1216,height:760},acceptDownloads:true});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,500))});
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
  page.setDefaultTimeout(240000);
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(path.resolve(file)).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.ready||document.querySelector('#progress')?.textContent.includes('Chrome'));
  assert(await page.evaluate(()=>window.ready),errors.join('\n')||'Offline startup failed');
  const report={geometry:await page.evaluate(checkGeometry)};
  console.log('Geometry',report.geometry);
  report.vegetation=await page.evaluate(checkTrees);
  console.log('Vegetation',report.vegetation);
  report.aerial=await page.evaluate(aerialRange);
  console.log('AERIAL '+JSON.stringify(report.aerial));
  report.walk=await page.evaluate(walkStand);
  console.log('HANDOFF '+JSON.stringify(report.walk));
  // Feed a slow cadence into the actual scaler, then keep automatic draws
  // paused while verifying photo resolution and the restored canvas.
  report.sizes=await page.evaluate(()=>{
   jump(5);setQuality(1);setAutoResolution(true);
   const original=[fullWidth,fullHeight];
   for(let i=0;i<230;i++)renderPace.tick(i*41);
   frozen=false;resizeView();frame(0);
   const reduced=[renderWidth,renderHeight];
   return {original,reduced}
  });
  assert(report.sizes.reduced[0]<report.sizes.original[0]);
  async function photo(large){
   const [file]=await Promise.all([page.waitForEvent('download'),page.evaluate(v=>savePhoto(v),large)]);
   const bytes=fs.readFileSync(await file.path());
   assert.equal(bytes.readUInt32BE(0),0x89504e47);
   assert(bytes.length>50000);
   await page.waitForFunction(()=>!savingPhoto);
   return [bytes.readUInt32BE(16),bytes.readUInt32BE(20)]
  }
  report.photo=await photo(false);
  assert.deepEqual(report.photo,report.sizes.original);
  assert.deepEqual(await page.evaluate(()=>[renderWidth,renderHeight]),report.sizes.reduced);
  await page.evaluate(()=>setStudio(true));
  report.studio=await photo(true);
  assert.deepEqual(report.studio,[2560,1600]);
  await page.evaluate(()=>{setStudio(false);$('autoRes').click()});
  assert.deepEqual(await page.evaluate(()=>[renderWidth,renderHeight,autoResolution]),[...report.sizes.original,false]);
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>renderWidth===390&&renderHeight===844);
  assert(await page.evaluate(()=>{
   setQuality(0);setAutoResolution(true);
   for(let i=0;i<200;i++)renderPace.tick(i*46);
   resizeView();
   return renderWidth>=Math.min(fullWidth,360)-1&&renderer.getContext().getError()===0
  }));
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  fs.mkdirSync('tests',{recursive:true});
  fs.writeFileSync('tests/residency.json',JSON.stringify(report,null,2)+'\n');
  console.log('Restored canvas, photos, mobile floor and offline WebGL OK',report.sizes,report.photo,report.studio)
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
