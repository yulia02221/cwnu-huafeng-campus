// Pick a conservative first frame for mobile and integrated adapters.
// Device information stays in the current tab. No strings are persisted.
let autoResolution=true,fixedUHD=false,compactGPU=false,adapterLabel='',frameLimit=4096;
function pickAdapter(){
 const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
 const name=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';
 frameLimit=Math.min(renderer.capabilities.maxTextureSize,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
  ...gl.getParameter(gl.MAX_VIEWPORT_DIMS));
 compactGPU=/(?:Intel.*(?:UHD|HD Graphics|Iris)|AMD Radeon\(TM\) Graphics|Adreno|Mali|PowerVR|SwiftShader|llvmpipe)/i.test(name);
 adapterLabel=/NVIDIA/i.test(name)?'NVIDIA':/Intel/i.test(name)?'Intel':/Radeon/i.test(name)?'Radeon':'';
 if(/SwiftShader|llvmpipe/i.test(name))adapterLabel='软件渲染'
}
function setAutoResolution(on){
 autoResolution=on;renderPace.reset();resizeView();syncHUD()
}
function setFixedUHD(on){
 fixedUHD=on&&frameLimit>=3840;
 if(fixedUHD&&quality!==2){setQuality(2);return}
 renderPace.reset();resizeView();syncHUD()
}
// Both live supersampling and PNG capture use the same long edge, aspect
// correction and allocation ceiling. The maximum covers 3840 x 2400.
function longEdgeSize(target){
 const ratio=Math.max(camera.aspect,1/camera.aspect);
 const aspect=Math.abs(ratio-16/9)<.002?16/9:ratio;
 const side=Math.min(frameLimit,Math.floor(Math.sqrt(9216000*aspect)),target);
 const short=Math.max(1,Math.min(Math.round(side/aspect),Math.floor(9216000/side)));
 return camera.aspect>=1?[side,short]:[short,side]
}
/* One rAF timestamp per rendered frame. No per-frame timers, arrays or GPU readbacks. */
function createRenderPace(){
 const steps=[1,.85,.72,.60,.50];
 let level=0,last=-1,warm=0,elapsed=0,count=0,worst=0,slow=0,clear=0,dragHold=0;
 let recover=0,learn=0,gap=false;
 let relief=false,heavy=0,stable=0,retryBelow=20;
 function empty(){elapsed=count=worst=0}
 function pause(ms=650){
  // Suspended time is never counted. Keep completed healthy windows
  // across short pauses so a route with frequent cuts can still recover.
  last=-1;warm=ms;slow=clear=dragHold=heavy=0;gap=false;empty()
 }
 function reset(){
  level=compactGPU&&quality===0?2:0;relief=false;retryBelow=20;
  stable=recover=learn=0;pause(1050)
 }
 function scene(){retryBelow=20;recover=learn=0;pause(380)}
 function tick(t,dragging=false){
  const dt=t-last,start=last<0;last=t;
  if(start||dt<=0)return false;
  // Ignore an isolated suspension. Keep adapting on devices that are consistently this slow.
  if(dt>300&&!gap){pause(450);last=t;gap=true;return false}
  gap=dt>300;
  if(warm>0){warm-=Math.min(dt,180);return false}
  const ms=Math.min(dt,90);
  if(dragging)stable=0;
  dragHold=dragging?1400:Math.max(0,dragHold-ms);
  elapsed+=ms;count++;worst=Math.max(worst,ms);
  if(elapsed<460||count<6)return false;
  // Limit the influence of a lone stall. A 90/144 Hz display can legitimately alternate long and short intervals.
  const span=elapsed,cost=(elapsed-Math.max(0,worst-25))/count;
  empty();
  slow=cost>17.4?slow+1:0;
  if(slow&&level<steps.length-1&&(slow>=2||cost>=21.5)){
   level=Math.min(steps.length-1,level+(cost>=36?2:1));
   recover=Infinity;learn=3;pause(410);return true
  }
  // Compact adapters can still miss 30 Hz at the normal floor. Require
  // three full windows at the lowest step. Keep this path reachable even
  // if an overloaded device never completes the normal learning period.
  if(compactGPU&&quality===0&&level===steps.length-1){
   if(relief){
    // A 60 Hz cap at 720p may immediately fall back to 30 Hz at 810p.
    // After one failed promotion, wait for a new scene or real headroom.
    stable=!dragHold&&cost<=retryBelow?stable+span:0;
    if(stable>=6000){
     // Even 90 or 120 Hz at the smaller size does not guarantee the
     // next buffer will fit. Learn from the last attempted promotion.
     retryBelow=Math.min(12.75,.83*cost);
     relief=false;stable=recover=learn=0;pause(450)
    }
    return false
   }
   heavy=cost>=32?heavy+1:0;
   if(heavy>=3){relief=true;stable=0;pause(410);return false}
  }
  // A steady 60 Hz cap is not evidence of spare GPU capacity. Learn the new cadence once.
  // Reopen promotion after a scene change or a genuine improvement, never while dragging.
  if(learn){if(!slow){learn--;recover=Math.min(recover,cost*.83)}return false}
  // A burst can end before the learning windows. If those windows are
  // already at the display limit (e.g. 144 Hz), a further 17% speedup
  // may be impossible. Accept sustained sub-10 ms frames as headroom.
  const faster=!recover||cost<recover;
  clear=level&&!dragHold&&cost<16.96&&(faster||cost<10)?clear+span:0;
  if(clear>=(!faster?10000:cost<12.75?6000:11200)){
   level--;recover=0;retryBelow=20;pause(450);return true
  }
  return false
 }
 reset();
 return {tick,pause,reset,scene,get scale(){return steps[level]},get relief(){return relief}}
}
const renderPace=createRenderPace(),paceDialogs=document.querySelectorAll('dialog');
let fullWidth=0,fullHeight=0,sizedFX=null,resizeAt=0,paceMode,paceShot,paceMood,pacePlay;
function setFrameSize(w,h,ratio=1){
 const width=Math.max(1,Math.floor(w*ratio)),height=Math.max(1,Math.floor(h*ratio));
 const changed=width!==renderWidth||height!==renderHeight;
 // Keep history on the display grid when the frame controller reduces the
 // geometric pass. PNGs, scripted frames and UHD always use their own size.
 const reconstruct=stability&&!shotInProgress&&!frozen&&autoResolution&&!fixedUHD;
 const dw=reconstruct?Math.max(width,Math.min(fullWidth,Math.round(w*devicePixelRatio))):width;
 const dh=reconstruct?Math.max(height,Math.min(fullHeight,Math.round(h*devicePixelRatio))):height;
 if(dw!==renderer.domElement.width||dh!==renderer.domElement.height){
  renderer.setDrawingBufferSize(dw,dh,1)
 }
 // Preserve the last live depth until history is refreshed. Commit the
 // size only after both resizes succeed so a failed draw can be retried.
 if(!shotInProgress)stability?.resize(width,height,dw,dh);
 if(changed||filmFX!==sizedFX){filmFX?.resize(width,height);sizedFX=filmFX}
 renderWidth=width;renderHeight=height;
}
let previewReduced=false;
function resizeView(){
 resizeAt=0;previewReduced=false;
 const w=Math.max(1,window.innerWidth),h=Math.max(1,window.innerHeight);
 camera.aspect=w/h;camera.updateProjectionMatrix();
 if(fixedUHD){
  [fullWidth,fullHeight]=longEdgeSize(3840);
  setFrameSize(fullWidth,fullHeight);
  if(hudActive)updateSizeLabel();
  return
 }
 // Work in physical pixels. A 16:10 panel can run at native 2560 × 1600
 // on Balanced. Fine permits 4K or spatial supersampling on smaller panels.
 const budget=[2304000,4096000,8294400][quality];
 const ratio=Math.min([1.5,1.5,2][quality],devicePixelRatio*(quality===2?1.34:1),
  Math.sqrt(budget/(w*h)),frameLimit/Math.max(w,h));
 fullWidth=Math.max(1,Math.floor(w*ratio));fullHeight=Math.max(1,Math.floor(h*ratio));
 // Keep thin railings and glazing readable when sustained load triggers scaling.
 // Use the unrounded screen size to avoid hunting by a pixel on wide
 // displays as the device scale changes around the short-edge limit.
 const short=Math.min(w,h),native=short*devicePixelRatio;
 // Bound the pixel short edge on 1080p and larger screens. Retain a
 // downshift on smaller panels rather than pinning them at native size.
 const relief=renderPace.relief&&stability&&quality===0;
 function liveScale(reduced){
  const target=Math.min([reduced?720:810,900,1080][quality],native*[.75,5/6,1][quality]);
  const minimum=Math.max(quality===2?900:720,target)/short*(1+Number.EPSILON);
  // Keep 1.5 * 0.60 from flooring an exact 810px edge to 809.
  const scaled=ratio*Math.max([reduced?.60:.64,.8,.82][quality],renderPace.scale);
  return Math.min(ratio,Math.max(minimum,scaled*(1+Number.EPSILON)))
 }
 setFrameSize(w,h,studioOpen||frozen||!autoResolution?ratio:liveScale(relief));
 // Compare the actual pixels with the normal floor on this display.
 // A capped phone can already be smaller than 720p without relief.
 if(relief){
  const normal=liveScale(false);
  previewReduced=renderWidth<Math.floor(w*normal)||renderHeight<Math.floor(h*normal)
 }
}
function deferViewResize(){resizeAt=performance.now()+160}
function resumePace(){renderPace.pause()}
function paceFrame(t){
 if(resizeAt){
  if(t<resizeAt)return;
  resizeView();renderPace.scene()
 }
 if(fixedUHD||!autoResolution||studioOpen||savingPhoto||shotInProgress)return;
 for(let i=0;i<paceDialogs.length;i++)if(paceDialogs[i].open){resumePace();return}
 if(mode!==paceMode||idx!==paceShot||tod!==paceMood||playing!==pacePlay){
  if(paceMode!==undefined)renderPace.scene();
  paceMode=mode;paceShot=idx;paceMood=tod;pacePlay=playing
 }
 const before=renderPace.relief;
 if(renderPace.tick(t,!!drag)||before!==renderPace.relief)resizeView()
}
