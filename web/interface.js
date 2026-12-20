// UI state is read from the scene controllers, including hash navigation.
const icon=n=>'<svg aria-hidden="true"><use href="#i-'+n+'"/></svg>';
const weatherIcons=['horizon','sun','moon','rain','horizon'];
let hudActive=false,toastTimer=0,lastHUDMode='',showStats=false,statStart=0,statCount=0;
const rigNames=['跟车视角','低位跟车','车顶视角'];
let pilot={id:null,x:0,y:0};
function announce(s){
 const t=$('toast');t.textContent=s;t.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('on'),1730)
}
function updateSizeLabel(){
 $('uhdSize').textContent=fixedUHD?fullWidth+' × '+fullHeight+' · 暂停动态分辨率':'自动切至精细档，建议使用独立显卡'
}
function qualityDescription(level,stable,film){
 const detail=['适合核显和手机。保留远处树冠。','最高约 410 万像素。','随负载调整，最高 4K。增强树冠、阴影和湖面倒影。摄影默认导出 4K。'][level];
 const light=level?(film?'开启环境光遮蔽和柔光。':'当前使用基础光照。'):'';
 return detail+light+(stable?'远景防闪已开启。':'远景防闪未启用，需要 WebGL 2。')
}
function syncHUD(){
 if(!hudActive)return;
 $('time').innerHTML=icon(weatherIcons[tod])+moods[tod][0];
 $('time').title='光线与天气（T 切换）';
 [...$('weatherOptions').children].forEach((el,i)=>{el.classList.toggle('on',i===tod);el.setAttribute('aria-pressed',i===tod)});
 [...$('levels').children].forEach((el,i)=>{el.classList.toggle('on',i===quality);el.setAttribute('aria-pressed',i===quality)});
 $('spec').textContent=qualityDescription(quality,!!stability,!!filmFX);
 $('film').innerHTML=icon(playing?'stop':'film')+(playing?'结束巡游':'电影巡游');
 $('film').classList.toggle('active',playing);
 $('film').setAttribute('aria-pressed',playing);
 for(let m of ['drive','walk','fly'])$(m).setAttribute('aria-pressed',m===mode&&!playing);
 document.body.classList.toggle('driving',mode==='drive');
 document.body.classList.toggle('walking',mode==='walk'||!!trail);
 $('showMap').checked=!$('map').classList.contains('gone');
 $('showTouch').checked=document.body.classList.contains('touch');
 $('uhdChoice').hidden=frameLimit<3840;$('uhdLive').checked=fixedUHD;updateSizeLabel();
 $('autoRes').checked=autoResolution&&!fixedUHD;$('autoRes').disabled=fixedUHD;
 $('showFps').checked=showStats;
 $('unhide').hidden=studioOpen||!$('ui').classList.contains('gone');
 $('fps').hidden=studioOpen||!showStats||!$('unhide').hidden;
 lastHUDMode=mode+playing;
}
function hudText(id,s){
 const el=$(id);if(el.textContent!==s)el.textContent=s
}
let meterFill,badgeX,badgeY,badgeZ,badgeAltitude;
function updateBadge(){
 if(trail)return hudText('badge',Math.round(trail.at)+' / '+Math.round(trail.length)+' m');
 if(mode==='drive')return hudText('badge',Math.round(Math.abs(speed)*3.6)+' km/h');
 const {x,y,z}=pos;
 if(x!==badgeX||y!==badgeY||z!==badgeZ){
  badgeX=x;badgeY=y;badgeZ=z;
  badgeAltitude='离地 '+Math.max(0,Math.round(y-level(x,z)))+' m'
 }
 hudText('badge',badgeAltitude)
}
function updateHUD(){
 if(!hudActive)return;
 if(lastHUDMode!==mode+playing)syncHUD();
 if(mode==='drive'&&!$('ui').classList.contains('gone')){
  const v=Math.abs(speed)*3.6,fill=Math.round(v/64.8*100);
  hudText('speed',String(Math.round(v)));hudText('shift',speed<-.045?'R':'D');
  if(fill!==meterFill){
   meterFill=fill;$('meter').firstElementChild.style.setProperty('--offset',(fill-100)+'%')
  }
 }
 if(showStats){
  const now=performance.now();statCount++;
  if(now-statStart>750){
   const canvas=renderer.domElement;
   const output=canvas.width===renderWidth&&canvas.height===renderHeight?'':' → '+canvas.width+' × '+canvas.height;
   const reduced=autoResolution&&stability&&renderPace.relief&&quality===0&&
    !studioOpen&&!frozen&&!shotInProgress&&previewReduced;
   const note=reduced?' · 临时降档':'';
   const device=adapterLabel&&innerWidth>=480?' · '+adapterLabel:'';
   $('fps').textContent=Math.round(statCount*1000/(now-statStart))+' FPS'+note+' · '+renderWidth+' × '+renderHeight+output+device;
   statStart=now;statCount=0
  }
 }
 soundFrame()
}
function toggleQuiet(){ $('ui').classList.toggle('gone');syncHUD() }
function changeRig(){cameraRig=(cameraRig+1)%3;cameraLift=driveZoom=0;resetChase(false);announce(rigNames[cameraRig])}
function toggleFull(){
 try{
  const p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
  p?.catch(()=>announce('此窗口无法进入全屏'))
 }catch(e){announce('此窗口无法进入全屏')}
}
function clearStick(){
 pilot={id:null,x:0,y:0};$('stick').firstElementChild.style.transform='none'
}
function hideNotice(){clearTimeout(toastTimer);$('toast').classList.remove('on')}
function panel(name){
 lockHand();
 hideNotice();
 if(guide)guide.cruise=false;
 pressed={};speed=0;drag=null;clearStick();
 const box=$(name);if(box.open)return;
 box.showModal();
 if(name==='places'){
  $('query').value='';filterHits();$('query').focus()
 }else syncHUD()
}
let section=0,items=[];
const sections=['精选','机位','楼宇','路线','道路'];
// Camera, weather and paint bookmarks. Vehicles are positioned with the
// same travel checks and fixed-size steps used by the interactive controls.
const scenes=[
 {title:'雨霁通贤桥',shot:12,light:4,drive:[-.68,1,0,-.23,48,-10]},
 {title:'鼎新大道的暮色',shot:1,light:2,drive:[.49,1,1,-.24,48,-6]},
 {title:'湖畔晴光',shot:5,light:1},
 {title:'西华路斜阳',shot:28,light:0,drive:[.63,1,2,-.20,24,-8]},
 {title:'钟鼓楼远眺',shot:7,light:0},
 {title:'灯火初上',shot:15,light:2},
 {title:'湖边听雨',shot:21,light:3},
 {title:'林荫晨光',shot:1,light:1,drive:[-.38,0,1,-.4,24,-8]},
 {title:'理科楼窗影',shot:64,light:1},
 {title:'体育馆旁的单车',shot:45,light:1,close:{cycle:12,angle:1.34}},
 {title:'灯塔路电动车',shot:93,light:1,close:{cycle:46,angle:.7}},
 {title:'五环大道停车区',shot:85,light:1,close:{car:0,angle:.79}},
 {title:'朝阳楼远眺',shot:0,light:1,view:[[389.891,29.5,-508.302],[399.927,15.8,-617.501],20]}
];
let activeScene=-1;
function pickScene(n){
 const spec=scenes[n];if(!spec)return;
 pressed={};drag=null;clearStick();
 light(spec.light);jump(spec.shot);
 if(spec.view){
  const [eye,target,angle]=spec.view;
  aimView(vec(eye),vec(target),angle+36*narrowScreen());
  $('title').textContent=spec.title
 }
 if(spec.close){
  // Anchor to the parked object, so edits to data/layout.json carry over.
  const q=spec.close,auto=q.car!==undefined;
  const [x,y,z,t]=auto?autos11[q.car]:cycles11[q.cycle];
  const angle=t+q.angle,d=auto?5:2.35;
  const eye=new V(x+d*Math.cos(angle),y+(auto?1.26:1.13),z+d*Math.sin(angle));
  aimView(eye,new V(x,y+(auto?.72:.562),z),(auto?45:42)+40*narrowScreen());
  $('title').textContent=spec.title
 }
 if(spec.drive){
  const [orbit,rig,paint,lift,steps,zoom]=spec.drive;
  cameraRig=rig;setMode('drive');setPaint(paint);
  for(let i=0;i<steps;i++)driveFrame(.04,1,0,false);
  speed=0;resetChase();cameraOrbit=orbit;cameraLift=lift;
  chase.height+=lift;driveZoom=zoom*(1-narrowScreen()*.68);
  driveFrame(0,0,0,false)
 }
 activeScene=n;syncHUD()
}
function isSceneActive(){
 const s=scenes[activeScene];
 return s&&idx===s.shot&&!playing&&!feature&&!trail&&mode===(s.drive?'drive':'fly')
}
const sceneThumbnails=[
 embeddedPhoto("shot0"),embeddedPhoto("shot1"),embeddedPhoto("shot2"),embeddedPhoto("shot3"),
 embeddedPhoto("shot4"),embeddedPhoto("shot5"),embeddedPhoto("shot6"),embeddedPhoto("shot7"),
 embeddedPhoto("shot8"),embeddedPhoto("shot9"),embeddedPhoto("shot10"),embeddedPhoto("shot11"),
 embeddedPhoto("shot12")
];
const bestViews=[1,0,5,12,21,7,8,4,3,13,15,9,6,10];
function prepareSearch(){
 const dest=$('dest');
 items=bestViews.map((k,i)=>({name:shots[k][0],v:String(k),group:0,sub:['沿鼎新大道驶向朝阳楼','校训与广场','迎曦湖畔远眺','跨越西华路','湖滨近景','树冠上方的钟鼓楼','体育馆全景','图书馆正面','体育看台与跑道','彩虹大道','博物馆与宏博广场','西山航拍','西河航拍','校区总览'][i]}));
 items.unshift(...scenes.map(({title,shot,light,drive},i)=>({
  name:title,v:'c'+i,group:0,sub:[drive?'驾车':'观景',moods[light][0],shots[shot][0]].join(' · ')
 })));
 journeys.forEach(([name,id,region],i)=>items.push({name:'自驾 · '+name,group:3,v:'j'+i,sub:region+' · '+Math.round(routes[id].length)+' 米'}));
 for(let opt of dest.options){
  const v=opt.value;
  let name=opt.textContent,group=1,sub='机位 '+String(v).padStart(2,'0');
  if(v.startsWith('a')){
   group=2;
   const row=D.names[+v.slice(1)];name=row[0];sub=(row[7]?row[7]+'片区 · ':'')+(row[3]?row[3]+' 层 · ':'')+'OSM '+row[4]
  }else if(v.startsWith('r')){
   group=3;sub='沿路漫游 · '+Math.round(routes[+v.slice(1)].length)+' 米'
  }
  items.push({name,v,group,sub})
 }
 const ids=new Set();
 items=items.reverse().filter(it=>{
  if(it.group!==2)return true;
  const k=it.sub.split('OSM ')[1];if(ids.has(k))return false;ids.add(k);return true
 }).reverse();
 D.roads.forEach(([line,w,name],i)=>items.push({name:name||'未标名道路',v:'s'+i,group:4,sub:'道路 '+String(i+1).padStart(3,'0')+' · 宽约 '+w+' 米'}));
 sections.forEach((label,i)=>{
  const btn=document.createElement('button');btn.textContent=label;
  btn.onclick=()=>{section=i;$('query').value='';filterHits()};$('tabs').append(btn)
 });
 $('query').oninput=filterHits;
 $('query').onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'){$('results').querySelector('button')?.click();e.preventDefault()}}
}
function goPlace(v){
 $('places').close();
 if(v.startsWith('j'))startJourney(+v.slice(1));
 else if(v.startsWith('c'))pickScene(+v.slice(1));
 else if(v.startsWith('s'))inspectStreet6(+v.slice(1));
 else{$('dest').value=v;$('dest').dispatchEvent(new Event('change'))}
 syncHUD()
}
function filterHits(){
 const q=$('query').value.trim().toLowerCase().replaceAll(/\s+/g,'');
 const hits=items.filter(it=>q?(it.group!==0||it.v[0]==='c')&&(it.name+it.sub).replaceAll(/\s+/g,'').toLowerCase().includes(q):it.group===section);
 if(q)hits.sort((a,b)=>Number(a.group===0)-Number(b.group===0));
 [...$('tabs').children].forEach((b,i)=>{b.classList.toggle('on',!q&&section===i);b.setAttribute('aria-pressed',!q&&section===i)});
 const list=$('results');list.replaceChildren();list.scrollTop=0;
 for(const it of hits){
  let btn=document.createElement('button');btn.innerHTML=icon(['pin','lens','pin','walk','map'][it.group])+'<span></span>'+icon('arrow');
  let t=btn.querySelector('span');t.textContent=it.name;const desc=document.createElement('small');desc.textContent=it.sub;t.append(desc);
  const preset=it.v[0]==='c';
  if(it.v[0]==='j'){btn.firstChild.outerHTML=icon('drive');btn.classList.add('roadTrip')}
  if(preset){
   const n=+it.v.slice(1);btn.classList.add('bookmark');
   const thumbnail=sceneThumbnails[n];
   if(thumbnail){const img=document.createElement('img');img.alt='';img.src=thumbnail;btn.firstChild.replaceWith(img)}
  }
  btn.classList.toggle('on',it.v[0]==='j'?guide?.k===+it.v.slice(1):preset?isSceneActive()&&activeScene===+it.v.slice(1):(!isSceneActive()||section!==0)&&it.v===$('dest').value);
  btn.onclick=()=>goPlace(it.v);list.append(btn)
 }
 if(!hits.length){const el=document.createElement('p');el.textContent='没有找到匹配的地点。试试「图书馆」或「通贤桥」。';list.append(el)}
}
function setupTouch(){
 const stick=$('stick'),knob=stick.firstElementChild;
 let queued=false;
 function paint(){
  queued=false;
  if(pilot.id===null)return;
  const m=pilot.radius;
  knob.style.transform='translate('+pilot.x*m+'px,'+(-pilot.y*m)+'px)'
 }
 const control=e=>{
  if(pilot.id!==e.pointerId)return;
  // This fixed control moves only when the viewport changes. Read its bounds once per gesture.
  const r=pilot.bounds??=stick.getBoundingClientRect();
  if(!r.width||!r.height){clearStick();return}
  const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const m=r.width*.33,scale=Math.max(m,Math.hypot(x,y));
  const dx=x/scale,dy=-y/scale;
  if(dx===pilot.x&&dy===pilot.y&&pilot.radius===m)return;
  pilot.x=dx;pilot.y=dy;pilot.radius=m;
  // Only the knob's paint is batched. Physics always sees the latest coordinates.
  if(!queued){queued=true;requestAnimationFrame(paint)}
 };
 stick.onpointerdown=e=>{if(pilot.id!==null)return;pilot.id=e.pointerId;stick.setPointerCapture(e.pointerId);control(e)};
 stick.onpointermove=control;
 stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=e=>{if(e.pointerId===pilot.id)clearStick()};
 for(const [id,k] of [['ascend','KeyE'],['descend','KeyQ'],['brake','Space'],['peek','KeyB']]){
  const b=$(id);
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);pressed[k]=true};
  b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>pressed[k]=false
 }
 const moved=()=>{pilot.bounds=null};
 window.addEventListener('resize',moved);
 window.visualViewport?.addEventListener('resize',moved);
 window.visualViewport?.addEventListener('scroll',moved);
 document.body.classList.toggle('touch',matchMedia('(pointer:coarse)').matches);
 $('showTouch').onchange=e=>{clearStick();pressed={};document.body.classList.toggle('touch',e.target.checked)}
}

function prepareHUD(){
 prepareSearch();setupTouch();setupStudio();initHand();
 const descriptions=['低角度暖光，长阴影','蓝天、积云与清晰的日影','暮色、窗灯与路灯','薄雾、小雨与湿润路面','云隙暖光照亮积水'];
 moods.forEach(([name],i)=>{
  const b=document.createElement('button');
  b.innerHTML=icon(weatherIcons[i])+'<span>'+name+'<small>'+descriptions[i]+'</small></span>'+icon('arrow');
  b.onclick=()=>{light(i);$('weather').close()};$('weatherOptions').append(b)
 });
 qualityNames.forEach((label,i)=>{
  const b=document.createElement('button');b.textContent=label;b.onclick=()=>{if(i!==quality)setQuality(i)};$('levels').append(b)
 });
 for(let el of document.querySelectorAll('dialog')){
  const close=el.querySelector('.close');close.innerHTML=icon('close');close.onclick=()=>el.close();
  el.addEventListener('click',e=>{const b=el.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)el.close()});
  el.onclose=()=>{pressed={};if(document.activeElement instanceof HTMLButtonElement)document.activeElement.blur()}
 }
 $('find').onclick=()=>panel('places');$('prefs').onclick=()=>panel('settings');$('time').onclick=()=>panel('weather');$('help').onclick=()=>panel('about');
 $('pic').onclick=()=>savePhoto(false);
 $('rig').onclick=changeRig;$('paint').onclick=()=>setPaint(paintIndex+1);
 $('navigator').onclick=()=>{section=3;panel('places')};
 $('cruise').onclick=setCruise;
 $('showMap').onchange=e=>$('map').classList.toggle('gone',!e.target.checked);
 $('autoRes').onchange=e=>setAutoResolution(e.target.checked);
 $('uhdLive').onchange=e=>setFixedUHD(e.target.checked);
 $('showFps').onchange=e=>{showStats=e.target.checked;statCount=0;statStart=performance.now();syncHUD()};
 $('touchGuide').onclick=()=>{$('settings').close();panel('about')};
 $('fullscreen').onclick=()=>{$('settings').close();toggleFull()};
 $('quiet').onclick=$('unhide').onclick=toggleQuiet;
 $('enableAudio').onchange=$('sound').onclick=()=>setAudio(!audioEnabled);
 window.addEventListener('keydown',e=>{
  if(e.repeat||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.target.matches?.('input,select,textarea')||document.querySelector('dialog[open]'))return;
  switch(e.code){
   case 'KeyF':e.preventDefault();panel('places');break;
   case 'KeyG':setCruise();break;
   case 'KeyN':e.preventDefault();section=3;panel('places');break;
   case 'KeyT':light((tod+1)%moods.length);break;
   case 'KeyC':if(mode==='drive')changeRig();break;
   case 'KeyV':if(mode==='drive')setPaint(paintIndex+1);break;
   case 'KeyP':$('pic').click();break;
   case 'KeyR':$('back').click();break;
   case 'Slash':panel('about');break;
   case 'Escape':case 'KeyM':case 'KeyH':syncHUD();break
  }
 });
 new MutationObserver(()=>$('station').classList.toggle('long',$('title').textContent.length>=10)).observe($('title'),{childList:true});
 hudActive=true;syncHUD()
}
// Opt-in synthesized sound. No microphone, network or media permissions.
let audioEnabled=false,audioGraph=null;
function audioEngine(){
 const a=new AudioContext(),master=a.createGain();master.gain.value=0;master.connect(a.destination);
 const b=a.createBuffer(1,a.sampleRate*5,a.sampleRate),out=b.getChannelData(0),ran=seeded(1813);
 for(let i=0;i<out.length;i++)out[i]=ran()*2-1;
 function band(freq,q,kind='bandpass'){
  const s=a.createBufferSource();s.buffer=b;s.loop=true;
  const f=a.createBiquadFilter();f.type=kind;f.frequency.value=freq;f.Q.value=q;
  const gain=a.createGain();gain.gain.value=0;s.connect(f);f.connect(gain);gain.connect(master);s.start(0,ran()*4);
  return {f,gain:gain.gain}
 }
 const breeze=band(622,.72),spray=band(3300,.7),road=band(328,.9),leaves=band(1850,.97);
 const engine=[1,2.028,3.02,4,6.01].map((ratio,i)=>{
  const osc=a.createOscillator(),g=a.createGain();osc.type='sine';g.gain.value=0;
  osc.connect(g);g.connect(master);osc.start();
  return {osc,ratio,g:g.gain,weight:[.082,.044,.028,.015,.007][i]}
 });
 return {a,master,breeze,spray,road,leaves,engine}
}
async function setAudio(enable){
 try{
  if(enable){
   if(!audioGraph)audioGraph=audioEngine();
   await audioGraph.a.resume()
  }
  audioEnabled=enable;
  if(audioGraph){const {a,master}=audioGraph;master.gain.setTargetAtTime(enable?.54:0,a.currentTime,.084);if(!enable)setTimeout(()=>{if(!audioEnabled)a.suspend()},440)}
 }catch{audioEnabled=false;announce('当前环境不支持浏览器音效')}
 $('sound').innerHTML=icon(audioEnabled?'sound':'off');$('sound').title=audioEnabled?'关闭声音':'开启声音';
 $('enableAudio').checked=audioEnabled
}
let lastMix=-1;
function soundFrame(){
 if(!audioEnabled||!audioGraph)return;
 const {a,master,breeze,spray,road,leaves,engine}=audioGraph,t=a.currentTime;
 if(t-lastMix<.046)return;lastMix=t;
 const drive=mode==='drive',v=drive?Math.abs(speed):0,load=pressed.KeyW||pressed.ArrowUp?1:Math.max(0,pilot.y,hand.pedal,guide?.cruise&&speed>0?.4:0);
 const mod=(p,x)=>p.setTargetAtTime(x,t,.09);
 mod(breeze.gain,.029+.008*Math.sin(t*1.4)+(mode==='fly'?Math.min(.055,pos.y*.0002):0));
 mod(breeze.f.frequency,423+69*Math.sin(.71*t)+v*24);
 mod(leaves.gain,.010+.004*Math.sin(t*.9));mod(spray.gain,tod===3?.115:tod===4?.011:0);
 mod(road.gain,v*.0059*(1+weatherUniform.value.x*.45));mod(road.f.frequency,260+v*21);
 const rpm=33+v*3.77+load*7+.36*Math.sin(12*t);
 for(let {osc,g,ratio,weight} of engine){mod(osc.frequency,rpm*ratio);mod(g,drive?weight*(.37+load*.43+.02*v):0)}
}
document.addEventListener('visibilitychange',()=>{if(!audioEnabled)return;if(document.hidden)audioGraph.a.suspend();else audioGraph.a.resume().catch(()=>setAudio(false))})
