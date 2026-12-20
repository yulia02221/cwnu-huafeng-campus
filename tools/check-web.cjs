// Product regression for the actual local release file. No external services.
const {openViewer}=require('./browser.cjs'),fs=require('fs'),{pathToFileURL}=require('url'),path=require('path'),assert=require('assert/strict');
(async()=>{
 const [src='build/index.html',tag='regression']=process.argv.slice(2);
 fs.mkdirSync('tests',{recursive:true});
 const browser=await openViewer();
 const errors=[],warnings=[],requests=[];
 let passes=0;
 const ok=(condition,what)=>{assert.ok(condition,what);console.log('OK',++passes,what)};
 try{
  const page=await browser.newPage({viewport:{width:1366,height:768},acceptDownloads:true});
  page.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)});
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,400))}if(m.type()==='warning')warnings.push(m.text().slice(0,208))});
  await page.context().setOffline(true);page.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url())});
  page.setDefaultTimeout(240000);
  const t0=Date.now();
  // The wet mirror and lens tests below exercise the balanced render path
  // even when a software or integrated adapter defaults to economy mode.
  await page.goto(pathToFileURL(path.resolve(src)).href+'?quality=1',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.ready||document.querySelector('#progress')?.textContent.includes('Chrome'));
  ok(await page.evaluate(()=>window.ready),'offline load '+(Date.now()-t0)+' ms');
  const evaluate=f=>page.evaluate(f),shot=async name=>{await evaluate(()=>frame(.016));await page.screenshot({path:'tests/'+tag+'_'+name+'.png'})};
  await evaluate(()=>{frozen=true});
  const meta=await evaluate(()=>[shots.length,routes.length,reviewRows.length,D.roads.length,renderer.info.programs.length,renderer.domElement.width,showStats,typeof window.testMood]);
  console.log(meta);ok(meta[0]>=117&&meta[1]===10&&meta[2]===115&&meta[3]===251&&meta[4]<125,'presets and program sharing');
  await shot('start');
  // On software GL a pending draw can block the frames Playwright needs
  // to verify clickability. Keep actionability checks and the page timeout.
  const software=await evaluate(()=>adapterLabel==='软件渲染');
  const click=sel=>page.locator(sel).click({timeout:sel==='#pic'||software?240000:30000});
  // Capture is synchronous up to toBlob. On software WebGL it can take
  // longer than a normal button press. Reject the pair together if either
  // action fails, so closing the browser does not hide the original error.
  const downloadWith=async action=>{
   const [file]=await Promise.all([page.waitForEvent('download'),action()]);
   return file
  };
  await page.keyboard.press('f');await shot('search');
  ok(await evaluate(()=>$('places').open&&$('query').value===''&&scenes.length===13&&$('results').querySelectorAll('img').length===scenes.length&&Array.from($('results').querySelectorAll('img')).every(o=>o.naturalWidth===576&&o.naturalHeight===324)),'keyboard search and thirteen embedded thumbnails');
  await page.locator('#query').fill('朝阳楼远眺');await page.locator('#query').press('Enter');
  ok(await evaluate(()=>activeScene===12&&isSceneActive()&&$('title').textContent==='朝阳楼远眺'&&camera.fov>=20),'distant facade bookmark');
  for(const id of ['walk','drive']){
   await evaluate(()=>pickScene(12));
   await page.keyboard.press('f');
   await page.locator('#query').fill('道路 001');await page.locator('#query').press('Enter');
   await click('#'+id);
   const road=await evaluate(()=>({name:D.roads[0][2]||'未标名道路',title:$('title').textContent,
    preset:activeScene,street:feature?.street6,mode}));
   ok(road.preset===-1&&road.street===0&&road.mode===id&&road.name===road.title,'road title after '+id);
   if(id==='drive'){
    const png=await downloadWith(()=>click('#pic'));
    ok(png.suggestedFilename().startsWith(road.name+' · '),'PNG uses the selected road');
    await png.delete()
   }
  }
  await evaluate(()=>pickScene(12));await click('#film');
  ok(await evaluate(()=>playing&&activeScene===-1&&idx===0&&$('title').textContent===shots[0][0]),'tour title on the first shot');
  await click('#film');await evaluate(()=>pickScene(12));
  await page.keyboard.press('f');
  await page.locator('#query').fill('通贤桥');await page.locator('#query').press('Enter');ok(await evaluate(()=>idx===12&&!$('places').open),'location search');
  await click('#drive');await shot('bridge');
  ok(await evaluate(()=>mode==='drive'&&car.visible&&car.userData.hfWheels.length===4),'four wheels active');
  await page.keyboard.press('v');ok(await evaluate(()=>paintIndex===1),'paint');
  await page.keyboard.press('c');ok(await evaluate(()=>cameraRig===1),'camera rig');
  await click('#time');await shot('weather');
  await click('#weatherOptions button:nth-child(5)');await shot('mirror');
  ok(await evaluate(()=>tod===4&&wetUniforms.roadFactor.value===1),'wet road pass');
  await page.keyboard.down('w');await evaluate(()=>{for(let j=0;j<55;j++)driveFrame(1/60,Number(!!pressed.KeyW),0,0)});await page.keyboard.up('w');
  ok(await evaluate(()=>speed>4&&car.userData.hfWheels.some(w=>Math.abs(w.rotation.x)>.04)),'acceleration, tyre spin');
  await page.keyboard.down('Space');await evaluate(()=>{for(let j=0;j<60;j++)driveFrame(1/60,0,0,Number(!!pressed.Space))});await page.keyboard.up('Space');
  ok(await evaluate(()=>speed===0),'braking');
  await click('#sound');ok(await evaluate(()=>audioEnabled&&audioGraph.a.state==='running'),'audio button');await click('#sound');
  await page.keyboard.press('Escape');ok(await evaluate(()=>mode==='fly'&&!car.visible),'escape drive');
  await click('#walk');ok(await evaluate(()=>mode==='walk'),'walk mode');
  await click('#film');ok(await evaluate(()=>playing),'start tour');
  await page.keyboard.down('ArrowUp');await evaluate(()=>frame(.016));await page.keyboard.up('ArrowUp');ok(await evaluate(()=>!playing),'tour takeover');
  await click('#find');await click('#tabs button:nth-child(4)');await click('#results button:nth-child(5)');ok(await evaluate(()=>trail?.id===0&&playing),'start walking route');
  await evaluate(()=>{routeSeek.value=10;routeSeek.dispatchEvent(new Event('input'));frame(.016)});
  ok(await evaluate(()=>trail.at>8),'route seek');
  await click('#film');await click('#back');
  await page.keyboard.press('h');ok(await evaluate(()=>$('ui').classList.contains('gone')&&!$('unhide').hidden),'hide UI');
  await click('#unhide');
  ok(await evaluate(()=>!$('ui').classList.contains('gone')&&$('unhide').hidden),'show UI');
  await click('#help');ok(await evaluate(()=>$('about').open),'help');await page.keyboard.press('Escape');
  await page.keyboard.press('m');ok(await evaluate(()=>$('map').classList.contains('gone')),'hide map');await page.keyboard.press('m');
  await click('#map');ok(await evaluate(()=>mode==='fly'&&Math.abs(pos.x-175)<4&&Math.abs(pos.z+304)<4),'click map center');
  await click('#prefs');await shot('settings');await click('#levels button:first-child');
  ok(await evaluate(()=>quality===0&&!filmFX),'economy mode');await click('#settings .close');await shot('low');
  await click('#prefs');await click('#levels button:last-child');await click('#settings .close');await shot('high');
  ok(await evaluate(()=>quality===2&&filmFX&&renderWidth>1366),'high mode');
  const photo=await downloadWith(()=>click('#pic'));
  const buf=fs.readFileSync(await photo.path());ok(buf.readUInt32BE(0)===0x89504e47&&buf.length>1e5,'photo export PNG '+buf.length+' bytes');
  await click('#find');await click('#tabs button:first-child');await click('#results button:first-child');await shot('preset');
  ok(await evaluate(()=>isSceneActive()&&tod===4&&mode==='drive'&&Math.abs(cameraOrbit+.68)<.01&&cabinProbe.weight.value===1),'one-click car composition, wet light and local probe');
  await page.keyboard.press('o');await shot('lens');
  ok(await evaluate(()=>studioOpen&&$('ui').classList.contains('gone')&&optics.value.x>3&&optics.value.y>.15),'optical studio, autofocus on car');
  await click('#gridBtn');await page.locator('#ev').focus();await page.keyboard.press('ArrowLeft');await shot('compose');
  ok(await evaluate(()=>!$('guides').hidden&&renderer.toneMappingExposure<moods[tod][11]),'thirds grid and EV change');
  const lensPhoto=await downloadWith(()=>page.keyboard.press('p'));
  const file='tests/'+tag+'_export.png';await lensPhoto.saveAs(file);const png=fs.readFileSync(file);
  ok(png.readUInt32BE(16)===3840&&png.readUInt32BE(20)===2160&&png.length>200000,'UHD photo '+png.readUInt32BE(16)+' x '+png.readUInt32BE(20));
  await click('#photoRes');
  ok(await evaluate(()=>photoSize()[0]===2560&&$('sizeHint').textContent.startsWith('2560')),'switch photo size');
  await click('#photoRes');
  await page.keyboard.press('Escape');await shot('afterPhoto');
  ok(await evaluate(()=>!studioOpen&&mode==='drive'&&renderer.toneMappingExposure===moods[tod][11]&&optics.value.y===0&&renderWidth===renderer.domElement.width&&renderWidth<2560&&$('studio').hidden),'exit studio and restore canvas, exposure and drive mode');
  await evaluate(()=>{setQuality(0);light(1);jump(1);$('showTouch').click()});
  for(let [w,h] of [[390,844],[844,390],[360,640],[1180,730]]){
   await page.setViewportSize({width:w,height:h});
   await evaluate(()=>{resizeView();setMode('drive')});await shot('small'+w);
   const clipped=await evaluate(()=>Array.from(document.querySelectorAll('#ui button,#map,#title,#stick')).filter(e=>{let r=e.getBoundingClientRect();return r.width>0&&(r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5)}).map(e=>e.id));
   ok(!clipped.length,w+'x'+h+' viewport, overflow '+JSON.stringify(clipped));
   if(w===390){
    const box=await page.locator('#stick').boundingBox(),x=box.x+.5*box.width,y=box.y+.5*box.height;
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+6,y-29);
    await evaluate(()=>{for(let j=0;j<25;j++)driveFrame(.04,pilot.y,pilot.x,false)});
    ok(await evaluate(()=>pilot.y>.78&&pilot.x>.1&&speed>4),'touch joystick acceleration and steering');
    await page.mouse.up();ok(await evaluate(()=>pilot.id===null&&!pilot.y),'release joystick');
    const r=await page.locator('#brake').boundingBox();await page.mouse.move(r.x+r.width/2,r.y+r.height/2);await page.mouse.down();
    await evaluate(()=>{for(let j=0;j<30;j++)driveFrame(.04,0,0,!!pressed.Space)});
    ok(await evaluate(()=>pressed.Space&&speed===0),'pointer brake on portrait layout');await page.mouse.up();
    await click('#prefs');await click('#studioBtn');await shot('lens390');await click('#exitStudio');
    ok(await evaluate(()=>!studioOpen&&!pressed.Space&&!$('settings').open),'mobile photography and release brake')
   }
  }
  const scan=await evaluate(()=>{
   const buggy=[];
   for(let i=0;i<scenes.length;i++){
    pickScene(i);if(!isSceneActive()||!pos.toArray().every(Number.isFinite)||tod!==scenes[i].light||!!scenes[i].drive!==(mode==='drive'))buggy.push('bookmark'+i)
   }
   for(let j=0;j<shots.length;j++){
    jump(j);
    if(!pos.toArray().every(Number.isFinite)||!Number.isFinite(yaw+pitch)||!$('title').textContent||idx!==j)buggy.push('view'+j);
    setMode('drive');driveFrame(.016,0,0,0);
    if(!camera.position.toArray().every(Number.isFinite)||car.userData.hfWheels.some(w=>!Number.isFinite(w.position.y)))buggy.push('car'+j);
   }
   for(let i=0;i<D.roads.length;i++){inspectStreet6(i);if(!pos.toArray().every(Number.isFinite)||!Number.isFinite(yaw+pitch))buggy.push('road'+i)}
   for(let i=0;i<D.names.length;i++){focusFeature(i);if(!pos.toArray().every(Number.isFinite)||!Number.isFinite(yaw+pitch))buggy.push('feature'+i)}
   for(let i=0;i<routes.length;i++){beginRoute(i);for(let j=0;j<=100;j++){const p=routeSample(routes[i],routes[i].length*j*.01);if(!p.toArray().every(Number.isFinite))buggy.push('route'+i)}stop()}
   return buggy
  });
  ok(!scan.length,'all presets, views, drive starts, buildings, roads & 101 points per trail '+JSON.stringify(scan.slice(0,6)));
  ok(await evaluate(()=>renderer.getContext().getError()===0),'WebGL context error state');
  ok(!requests.length,'no external requests');ok(!errors.length,'no JS or WebGL errors');
  console.log('warnings',warnings.slice(0,4));console.log('PASSED',passes)
 }finally{fs.writeFileSync('tests/'+tag+'-status.json',JSON.stringify({passes,warnings,errors,requests},null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
