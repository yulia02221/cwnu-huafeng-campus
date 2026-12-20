// Non-destructive lens controls. The web viewer and the exported PNG share
// the same three-dimensional scene, exposure, focus distance and framing.
let studioOpen=false,restoreHUD=false,savingPhoto=false,photoLongEdge=0;
function photoSize(){
 return longEdgeSize(photoLongEdge||(quality===2?3840:2560))
}
function applyOptics(){
 if(!studioOpen)return;
 const iris=filmFX?+$('iris').value:0;
 const value=+$('focusRange').value,ev=+$('ev').value*.1;
 const carAuto=!value&&mode==='drive'&&cameraRig!==2;
 const dist=value?Math.pow(2,(value-1)/10):carAuto?camera.position.distanceTo(car.position):0;
 optics.value.set(dist,iris*.01,carAuto?.31:.063);
 renderer.toneMappingExposure=moods[tod][11]*Math.pow(2,ev);
 const write=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s};
 write('focusValue',value?(dist<10?dist.toFixed(1):Math.round(dist))+' m':carAuto?'车辆':'自动');
 write('irisValue',filmFX?iris+'%':'需均衡画质');
 write('evValue',(ev>0?'+':'')+ev.toFixed(1)+' EV');
 write('sizeHint',photoSize().join(' × '));
 write('photoRes',(photoLongEdge||(quality===2?3840:2560))===3840?'4K':'2.5K')
}
function setStudio(enabled){
 if(enabled===studioOpen)return;
 lockHand();
 studioOpen=enabled;resumePace();resizeView();pressed={};speed=0;drag=null;clearStick();hideNotice();
 if(guide)guide.cruise=false;
 if(enabled){
  if(playing)stop();
  restoreHUD=$('ui').classList.contains('gone');
  $('ui').classList.add('gone');$('fps').hidden=$('unhide').hidden=true;
  for(const id of ['iris','focusRange'])$(id).disabled=!filmFX;
  $('ev').value=$('focusRange').value=0;
  $('iris').value=mode==='drive'&&cameraRig!==2?39:0;
  $('guides').hidden=true;$('gridBtn').setAttribute('aria-pressed','false');
  applyOptics()
 }else{
  optics.value.set(0,0,0);renderer.toneMappingExposure=moods[tod][11];
  $('ui').classList.toggle('gone',restoreHUD);
  syncHUD()
 }
 $('studio').hidden=!enabled;
 if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
}
function savePhoto(large){
 if(savingPhoto)return;
 if(resizeAt)resizeView();
 const [w,h]=large?photoSize():[fullWidth,fullHeight];
 const resize=renderWidth!==w||renderHeight!==h||renderer.domElement.width!==w||renderer.domElement.height!==h;
 const aspect=camera.aspect;
 const name=$('title').textContent.replace(/[\\/:*?"<>|]/g,'-')+' · '+moods[tod][0]+'.png';
 savingPhoto=shotInProgress=true;
 try{
  if(resize){
   camera.aspect=w/h;camera.updateProjectionMatrix();
   setFrameSize(w,h)
  }
  render();
  $('world').toBlob(blob=>{
   savingPhoto=false;
   if(!blob){announce('无法保存当前画面');return}
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),5500);
   announce('已生成 '+w+' × '+h+' 照片')
  },'image/png')
 }catch(err){
  savingPhoto=false;announce('保存失败，请降低画质后重试');console.warn(err)
 }finally{
  shotInProgress=false;resumePace();
  if(resize){camera.aspect=aspect;resizeView()}
  // Restore the stabilised preview even if the export matches its size.
  if(resize||savingPhoto)render()
 }
}
function setupStudio(){
 $('photoRes').onclick=()=>{
  photoLongEdge=(photoLongEdge||(quality===2?3840:2560))===3840?2560:3840;
  applyOptics()
 };
 $('studioBtn').onclick=()=>{$('settings').close();setStudio(true)};
 $('exitStudio').onclick=()=>setStudio(false);
 $('gridBtn').onclick=()=>{
  $('guides').hidden=!$('guides').hidden;
  $('gridBtn').setAttribute('aria-pressed',!$('guides').hidden)
 };
 $('saveStudio').onclick=()=>savePhoto(true);
 for(const id of ['ev','focusRange','iris'])$(id).oninput=applyOptics;
 addEventListener('keydown',e=>{
  if(!studioOpen&&e.code!=='KeyO')return;
  if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||document.querySelector('dialog[open]'))return;
  if(!studioOpen&&e.target.matches?.('input,textarea,select'))return;
  e.stopImmediatePropagation();
  if(e.repeat)return;
  if(e.code==='KeyO'||e.code==='Escape'){e.preventDefault();setStudio(!studioOpen)}
  else if(e.code==='KeyP'){e.preventDefault();savePhoto(true)}
 },true);
 window.addEventListener('hashchange',()=>setStudio(false))
}
