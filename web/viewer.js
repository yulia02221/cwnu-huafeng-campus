'use strict';
const localImages=embeddedPhotos();
'use strict';
const $=id=>document.getElementById(id),T=THREE,V=T.Vector3,D=META;
for(const k in D.palette)D.palette[k]='#'+D.palette[k];
const shots=[
// title, camera, target, walk, drive, forward direction, lens
['朝阳楼',[396,17,-543],[384,32,-631],[390,-586],[400,-492],.128,38],
['朝阳门',[424,14,-303],[389,26,-608],[419,-373],[412,-401],.128,31],
['毓秀湖',[262,67,-575],[284,13,-679],[315,-615],[269,-700],.02,47],
['西河体育场',[352,122,-670],[525,8,-838],[420,-764],[393,-773],-.8,47],
['图书馆',[179,20,-438],[217,24,-506],[190,-460],[186,-455],-.66,49],
['迎曦湖',[106,25,-300],[92,12,-425],[103,-304],[132,-309],0,47],
['西河片区',[33,314,-134],[342,20,-637],[201,-610],[204,-619],-.65,47],
['钟鼓楼',[194,76,-63],[148,57,-114],[161,-98],[235,-117],.74,32],
['西山体育中心',[284,116,302],[442,11,128],[369,146],[365,140],-1.52,45],
['西山片区',[-95,245,339],[201,20,-28],[268,103],[248,96],-1.99,51],
['华凤全景',[197,1250,178],[190,0,-275],[398,-524],[398,-474],.128,64],
['西山实训楼',[239,87,-30],[123,28,113],[145,55],[145,55],2.77,32]];
const path=[
[0,[425,65,-479],[401,37,-523],[378,29,-624],[387,30,-629],39],
[1,[424,17,-311],[422,15,-330],[410,17,-411],[404,20,-467],36],
[0,[394,16.4,-551],[391.4,16,-573],[384,29,-630],[385,31,-630],48],
[3,[340,95,-676],[447,129,-644],[508,8,-832],[513,10,-837],47],
[4,[162,53,-406],[186,38,-420],[221,23,-511],[224,21,-509],43],
[5,[33,45,-301],[80,36,-303],[117,10,-420],[140,16,-444],44],
[7,[209,81,-51],[185,72,-67],[148.7,56,-114],[148.7,56,-114],32],
[8,[310,137,314],[377,102,316],[437,19,119],[440,18,127],44],
[9,[33,210,312],[-65,305,373],[309,0,-56],[248,0,-139],49],
[11,[252,93,-31],[228,82,-24],[124,29,109],[123,28,114],32],
[10,[60,471,378],[20,774,657],[226,0,-338],[201,0,-335],54]];
for(const [i,...row] of embeddedJSON("cameras"))shots[i]=row;
path.splice(4,path.length-5,...[[4, [294.7, 26, -608.7], [297.7, 20, -594.8], [251.5, 25.4, -546.6], [251.5, 24.9, -546.6], 43], [5, [47, 15.2, -330], [59, 15.55, -341], [152, 16.3, -449], [162, 16.5, -449], 40], [12, [162, 34, -308], [165, 33, -256], [160, 12, -232], [178, 16, -184], 46], [13, [-104, 44, -258], [-84, 37, -240], [-51, 16, -229], [-51, 16, -219], 48], [7, [202, 82, -44], [181, 75, -58], [134, 55, -99], [134, 55, -99], 33], [15, [374, 72, -88], [362, 61, -115], [280, 23, -135], [280, 22, -131], 48], [17, [190, 105, 157], [221, 86, 155], [306, 18, 36], [320, 21, 45], 47], [8, [312, 98, 39], [280, 83, 92], [442, 17, 129], [443, 18, 129], 39], [14, [610, 123, 387], [548, 106, 428], [442, 19, 245], [433, 21, 248], 46], [16, [-136, 49, -39], [-115, 42, -1], [-25, 20, -23], [-28, 21, -32], 42], [11, [247, 85, -9], [208, 72, -21], [114, 29, 164], [116, 27, 153], 36], [9, [107, 275, 460], [216, 261, 439], [259, 4, 16], [244, 6, 21], 51]]);
let camera,scene,renderer,sun,hemi,sky,grid,car,now=0,mode='fly',idx=0,tod=0,playing=false,speed=0,pos=new V(),yaw=0,pitch=0,filmTime=0,previous=null,lastShadow=new V(1e4,0,0),pressed={},frozen=false,foliage=[],mat={},drag=null;
const vec=a=>new V(...a),clamp=T.MathUtils.clamp;
function stairLevel(z){
 const [x,n,s,l,w,f,b]=D.passage;
 const d=Math.min(z-n,s-z);
 return b-.15-(b-f)*clamp((d-clamp(d-8,0,2))/16,0,1)
}

// Local coordinates follow the building, not the oblique front beam grid.
// The campus controller adds 1.94 m above level(), including its 0.15 m
// road allowance. Match the treads to the same datum.
function tianLocal13(x,z){
 const t=D.tian13;
 if(!t)return null;
 const [x0,z0,c,s]=t.axes, u=(x-x0)*c+(z-z0)*s, v=(z-z0)*c-(x-x0)*s;
 if(u>=22.4&&u<=28.84&&v>=36.2&&v<=36.93)return [u,v];
 for(const [left,right,near,far] of t.flats)
  if(u>=left&&u<=right&&v>=near&&v<=far)return [u,v];
 for(const [left,right,near,far] of t.stairs)
  if(u>=left&&u<=right&&v>=near&&v<=far)return [u,v];
 return null
}
function tianFloor13(u,v,h){
 if(v>36.2)return h+(9.49-h)*(36.93-v)/.73;
 for(const [left,right,near,far,n,bottom,top] of D.tian13.stairs)
  if(u>=left&&u<=right&&v>=near&&v<=far){
   const k=Math.min(n,1+Math.floor((far-v)*n/(far-near)));
   return bottom+(top-bottom)*k/n-.15
  }
 for(const [left,right,near,far,y] of D.tian13.flats)
  if(u>=left&&u<=right&&v>=near&&v<=far)return y-.15;
 return h
}
function level(x,z,layer='auto'){
 let X=clamp((x+1000)/4,0,599.99),Z=clamp((z+1400)/4,0,549.99),i=Math.floor(X),j=Math.floor(Z),t=X-i,v=Z-j,k=j*601+i;
 let h=((1-t-v)*grid[k]+t*grid[k+1]+v*grid[k+601]+Math.min(t,v)*(grid[k]+grid[k+602]-grid[k+1]-grid[k+601]))/100;
 const lu6=(x-534.63902539)*(-.84483035)+(z-211.45115753)*.53503428,lv6=(x-534.63902539)*(-.53503428)-(z-211.45115753)*.84483035;
 if(lu6>8.65&&lu6<21.71&&lv6<0&&lv6>-9.07)h=D.liBase+.112;
 if(lu6>9.6&&lu6<22.92&&lv6< -3.9&&lv6> -8.11){
  const steps=lv6< -6.22?32:28;
  h=D.liBase+.11+4.67*(1.-clamp(Math.floor((lu6-12)*steps/9.08)/steps,0,1));
  if(lv6< -6.22&&lu6>=21.08&&lu6<22.77)h=D.liBase+.196;
 }
 if(lu6>9.6&&lu6<=12&&lv6< -.3&&lv6>=-3.91&&(layer==='li13'||(pos.y>D.liBase+2.6&&Math.hypot(x-pos.x,z-pos.z)<1.6)))h=D.liBase+4.78;
 if(lu6>12&&lu6<21.68&&lv6< -.3&&lv6> -3.15&&(layer==='li13'||(pos.y>D.liBase+2.6&&Math.hypot(x-pos.x,z-pos.z)<1.6)))h=D.liBase+4.78;
 const uu=-(x+394.6)*.30220027+(z-4.5)*.95324446,vv=-(x+394.6)*.95324446-(z-4.5)*.30220027;
 if(uu>=42&&uu<50&&vv>=-26.9&&vv<=30.99)h=15.98-(uu-42)*.2375;
 if(Math.abs(uu)<42 && vv>=-27 && vv<35.6){
   if(vv<31)h=15.98;
   else if(Math.abs(uu-24*Math.round(uu/24))<5.42)h=15.98-.153*(1+Math.floor((vv-31)/.383));
 }
 let u=(x-384.5)*.99169-(z+627.6)*.12864,b=(x-384.5)*.12864+(z+627.6)*.99169;
 if(Math.abs(u)<(b<46?24:9)&&b>0&&b<260)h=b<29?14.47-clamp((b-17)/.55,0,20)*.116:9.26+clamp((233-b)/169,0,1)*3;
 for(let [[a,b],[c,d],height] of D.bridges){
  let L=(c-a)**2+(d-b)**2,t=clamp(((x-a)*(c-a)+(z-b)*(d-b))/L,0,1);
  let r=Math.hypot(x-a-t*(c-a),z-b-t*(d-b));
  if(r<(height<15?6.22:5.25) && t>0 && t<1 && layer!=='road' && (layer==='deck'||pos.y>height-3.32||h>height-2.4))h=Math.max(h,height-.115+(r>(height<15?4.06:3.71)?.203:0))
 }
 const [tx,tn,ts,tl,tw,tf,tt]=D.passage;
 if(layer!=='road'&&Math.abs(x-tx)<tw&&z>=tn&&z<=ts&&
   (layer==='tunnel'||pos.y<tt-.15||Math.min(z-tn,ts-z)<tl+.3))return stairLevel(z);

 if(D.lab13&&x>416&&x<441&&z>10&&z<29){
  const [cx,cz,c,s,half,ls,rs,depth,run,n,lo,hi,b,top]=D.lab13;
  const u=(x-cx)*c+(z-cz)*s,v=-(x-cx)*s+(z-cz)*c;
  if(v>=-9.36&&v<depth&&u>=-half+ls*Math.max(v,0)&&u<=half+rs*Math.max(v,0)) h=b+top-.15;
  if(v>=depth&&v<depth+n*run&&u>=lo&&u<=hi){
   const steps=n-1-Math.floor((v-depth)/run);
   h=b+.152+steps*(top-.152)/n-.15;
  }
 }
 const mu=(x-265+z+144)*Math.SQRT1_2,mv=(265-x+z+144)*Math.SQRT1_2;
 if(mu>-10&&mu<11&&mv>-23&&mv<10){
   const st=D.museumStairs;
   for(const [v,w,lo,hi,y] of st.steps)if(mv>=v&&mv<w&&mu>=lo&&mu<=hi)h=Math.max(h,st.base+y-.15);
   if(mv>=st.steps[56][1]&&mu>=-6.52&&mu<=.72)h=st.base+8.97;
 }
 const a=.675-Math.PI,dx=x-248.66,dz=z+543.10;
 const lu=dx*Math.cos(a)+dz*Math.sin(a),lv=-dx*Math.sin(a)+dz*Math.cos(a);
 if(Math.abs(lu)<6.13&&lv>=4.44&&lv<17.42)h=16.667-clamp(Math.round((lv-4.95)/.452),0,27)*.142-.15;
 if(layer!=='road' && x>329&&x<361&&z>86&&z<123){
  const p=tianLocal13(x,z);
  if(p)h=tianFloor13(p[0],p[1],h)
 }
 return h
}
function inPoly(x,z,p){
 let inside=false;
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const a=p[i],b=p[j];
  if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside
 }
 return inside
}
const solid=[...D.blocks,...D.lakes,D.river].map(p=>[Math.min(...p.map(v=>v[0])),Math.max(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[1])),p]);
function canTravel(x,z){
 const n=Math.max(1,Math.ceil(Math.hypot(x-pos.x,z-pos.z)/.18));let last=level(pos.x,pos.z);
 for(let i=1;i<=n;i++){
  const X=pos.x+(x-pos.x)*i/n,Z=pos.z+(z-pos.z)*i/n,y=level(X,Z);
  if(blocked(X,Z)||sideImpact(X,Z)||Math.abs(y-last)>.49)return false;
  last=y;
 }
 return true
}
function sideImpact(x,z){
 if(mode==='drive'&&D.lab13&&x>416&&x<441&&z>10&&z<29){
  const [cx,cz,c,s,half,ls,rs,depth,run,n,lo,hi]=D.lab13;
  const u=(x-cx)*c+(z-cz)*s,v=-(x-cx)*s+(z-cz)*c;
  if(v>=-6.1&&v<depth+n*run+1.4&&u>=lo-.94&&u<=hi+.94)return true;
 }
 if(mode==='drive' && x>329&&x<361&&z>86&&z<123 && tianLocal13(x,z))return true;

 if(x>-465&&x<-264&&z>70&&z<90){
  for(const [ox,oz,end,doors] of [[-463.5,78.3,112,[14,56,98]],[-331,89.6,65,[32.5]]]){
   let u=(x-ox)*.996881+(z-oz)*.078918,v=(z-oz)*.996881-(x-ox)*.078918;
   if(u>-.42&&u<end+.42&&Math.abs(v+6.55)<.43&&!doors.some(a=>Math.abs(u-a)<3))return true;
  }
 }

 if(trafficStop11(x,z))return true;
 if(mode==='drive'&&Math.abs((x-548.5)*.995-(z-114.09)*.1)<2.6&&Math.abs((x-548.5)*.10+(z-114.09)*.995)<8)return true;
 const [tx,tn,ts,tl,tw,tf,tt]=D.passage;
 const delta=Math.abs(x-tx),progress=Math.min(z-tn,ts-z);
 if(progress>0 && (progress<tl+.45||pos.y<tt-.3) && delta>tw-.43&&delta<tw+.68)return true;
 if(mode==='drive'&&progress>=0&&progress<tl+.45&&delta<tw+1)return true;
 for(const [[a,b],[c,d],e] of D.bridges){
  const l=Math.hypot(c-a,d-b),u=((x-a)*(c-a)+(z-b)*(d-b))/l,v=Math.abs((z-b)*(c-a)-(x-a)*(d-b))/l;
  if(u>0&&u<l&&pos.y>e-2.7&&v>(e<15?5.78:4.84)&&v<(e<15?6.49:5.52))return true;
  if(pos.y<e-2.7&&v<5.1&&(Math.abs(u-2.3)<.87||Math.abs(u-l+2.3)<.87))return true;
  if(pos.y<e-2.7&&v<3.77&&Math.abs(z+242.82+.087*x)<.91)return true;
 }
 if(x>171&&x<190&&z> -439&&z< -420){
  for(let j=1;j<D.balcony6.length;j++){
   const [a,b]=D.balcony6[j-1],[c,d]=D.balcony6[j];
   const t=clamp(((x-a)*(c-a)+(z-b)*(d-b))/((c-a)**2+(d-b)**2),0,1);
   if(Math.hypot(x-a-t*(c-a),z-b-t*(d-b))<.34)return true
  }
 }
 const uLi=(x-534.63902539)*(-.84483035)+(z-211.45115753)*.53503428,vLi=(x-534.63902539)*(-.53503428)-(z-211.45115753)*.84483035;
 if(Math.abs(vLi+2.52)<.47&&[8.93,12.32,14.857,20.698].some(uu=>Math.abs(uu-uLi)<.47))return true;
 if(mode==='drive'&&uLi>8.15&&uLi<26&&vLi>-10.5&&vLi<0)return true;
 if(uLi>22.035&&uLi<22.85&&Math.abs(Math.abs(vLi+7.26)-.99)<.215)return true;
 if(uLi>8.2&&uLi<12.1&&vLi<0&&vLi> -4.05&&pos.y>D.liBase+2.6&&vLi>-0.71)return true;
 const u6=-(x+394.6)*.30220027+(z-4.5)*.95324446,v6=-(x+394.6)*.95324446-(z-4.5)*.30220027;
 if(Math.abs(u6)<42&&v6>31&&v6<35.63&&(mode==='drive'||Math.abs(u6-24*Math.round(u6/24))>5.16))return true;
 return false;
}
// Keep the three large water polygons out of the 32 m building grid.
// Candidate order and the narrow-phase polygon test are unchanged.
const buildingCells=new Map(),waterPolygons=solid.slice(D.blocks.length);
function collisionCell(x,z){return Math.floor(x/32)+Math.floor(z/32)*512}
function indexCollision(cells,x0,x1,z0,z1,row){
 for(let i=Math.floor(x0/32);i<=Math.floor(x1/32);i++)
  for(let j=Math.floor(z0/32);j<=Math.floor(z1/32);j++){
   const key=i+j*512;
   let cell=cells.get(key);
   if(!cell)cells.set(key,cell=[]);
   cell.push(row)
  }
}
for(let i=0;i<D.blocks.length;i++){
 const p=solid[i];indexCollision(buildingCells,p[0],p[1],p[2],p[3],p)
}
function hitsPolygon(rows,x,z){
 for(let i=0;i<rows.length;i++){
  const p=rows[i];
  if(x>=p[0]&&x<=p[1]&&z>=p[2]&&z<=p[3]&&inPoly(x,z,p[4]))return true
 }
 return false
}
function blocked(x,z){
 const rows=buildingCells.get(collisionCell(x,z));
 return !!(rows&&hitsPolygon(rows,x,z))||hitsPolygon(waterPolygons,x,z)
}
// The campus packet stores independent triangles. Match Three's float32
// rounding before normalization, including degenerate faces and signed zero.
function campusNormals(p){
 const n=new Float32Array(p.length);
 for(let i=0;i<p.length;i+=9){
  const ux=p[i+6]-p[i+3],uy=p[i+7]-p[i+4],uz=p[i+8]-p[i+5];
  const vx=p[i]-p[i+3],vy=p[i+1]-p[i+4],vz=p[i+2]-p[i+5];
  const x=Math.fround(uy*vz-uz*vy),y=Math.fround(uz*vx-ux*vz),z=Math.fround(ux*vy-uy*vx);
  const inv=1/(Math.sqrt(x*x+y*y+z*z)||1);
  n[i]=n[i+3]=n[i+6]=x*inv;
  n[i+1]=n[i+4]=n[i+7]=y*inv;
  n[i+2]=n[i+5]=n[i+8]=z*inv
 }
 return new T.BufferAttribute(n,3)
}
function noiseTexture(){
 let ar=new Uint8Array(512*512),seed=8437;
 for(let i=0;i<ar.length;i++){seed=(seed*16807)%2147483647;ar[i]=seed%255}
 let t=new T.DataTexture(ar,512,512,T.RedFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipMapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t
}

// Peripheral context never enters the campus tree or footprint inventory.
const groveRows=D.trees.concat(embeddedJSON("groves"));
let noise,baseHeight;const soilMap=soilOcclusion();
function surfaceHeight(grid){
 const a=new Uint8Array(grid.length*2);
 for(let i=0;i<grid.length;i++){let n=32768+grid[i];a[i*2]=n>>8;a[i*2+1]=n&255}
 const t=new T.DataTexture(a,601,551,T.RGFormat);
 t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t
}
const tiles={},skyTex={value:null},skyTurn={value:0},skyTint={value:new V()},clock={value:0};
localImages.lawnDetail=embeddedPhoto("lawnDetail");
localImages.plasterN=embeddedPhoto("plasterN");
localImages.lawnN=embeddedPhoto("lawnN");
async function loadImages(){
 const loader=new T.TextureLoader();
 await Promise.all(Object.entries(localImages).map(async ([k,url])=>{
  let tex=await loader.loadAsync(url);
  tex.wrapS=T.RepeatWrapping;
  if(!['day','evening','sunset','rainSky'].includes(k)){
   tex.wrapT=T.RepeatWrapping;
   const anisotropy=['road','concrete','pavers','bricks'].includes(k)?16:8;
   tex.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),compactGPU?2:anisotropy)
  }else tex.wrapT=T.ClampToEdgeWrapping;
  tiles[k]=tex
 }));
 prepareLeafMaps()
}
/* import atmosphere */
/* import film */
/* import stability */
/* import surfaces */
/* import landscape */
/* import streetcraft */
/* import grounds */
/* import kiosks */
/* import pedestrians */
/* import parking */
/* import cycles */
/* import interface */
/* import navigation */
/* import chassis */
/* import coachwork */
/* import studio */
/* import gamepad */
/* import visibility */
/* import pacing */
const skyUniforms={skyTex,skyTurn,skyTint};
const skyGLSL=`
uniform sampler2D skyTex;
uniform float skyTurn;
uniform vec3 skyTint;
vec3 clouds(vec3 ray){
 vec2 u=vec2(atan(ray.z,ray.x)*.159154943+skyTurn,max(.001,asin(clamp(ray.y,0.,1.))*.636619772));
 // Correct derivative across the atan branch cut without blurring the sky.
 #if __VERSION__ >= 300
 vec2 dx6=dFdx(u),dy6=dFdy(u);
 dx6.x-=floor(dx6.x+.5);dy6.x-=floor(dy6.x+.5);
 vec3 x=textureGrad(skyTex,u,dx6,dy6).rgb;
 #else
 vec3 x=texture2D(skyTex,u).rgb;
 #endif
 x*=x;
 return min(x/max(vec3(.01),1.-x),vec3(12.))*skyTint;
}
`;

const museumMap = new T.WebGLCubeRenderTarget(384,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
const museumEye = new T.CubeCamera(1.1,1800,museumMap);
// Bounds include all three packed glass materials, padded by at least 12 cm.
const museumBounds=new T.Box3(new V(257.9,12.3,-151),new V(306.6,32.8,-102.5));
const museumCenter=new V(282,23,-128),museumClip=new T.Frustum(),museumVP=new T.Matrix4();
const museumTexture={value:null},museumBlend={value:0};
let museumMood=-1,museumFace=0,museumReadyAt=0;
function updateMuseum(){
 const instant=shotInProgress||frozen;
 if(museumMood!==tod){
  museumMood=tod;museumFace=0;museumTexture.value=null;museumBlend.value=0
 }
 if(museumFace===6){
  museumBlend.value=instant?1:Math.max(museumBlend.value,clamp((clock.value-museumReadyAt)*6,0,1));
  return
 }
 if(camera.position.distanceToSquared(museumCenter)>240*240)return;
 camera.updateMatrixWorld();
 museumVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
 if(!museumClip.setFromProjectionMatrix(museumVP).intersectsBox(museumBounds))return;
 // Keep the unfinished cubemap unbound. Publish all six sides together.
 const surfaces=[mat.mglass,mat.mglass2,mat.mglass3].filter(m=>m?.visible);
 const auto=renderer.shadowMap.autoUpdate,prev=renderer.getRenderTarget();
 const scale=sky.scale.x,rain=rainVeil.visible;
 try{
  for(const m of surfaces)m.visible=false;
  renderer.shadowMap.autoUpdate=false;rainVeil.visible=false;secondaryPass(false);
  museumEye.position.set(302.5,21.6,-151.4);
  if(museumEye.coordinateSystem!==renderer.coordinateSystem){
   museumEye.coordinateSystem=renderer.coordinateSystem;museumEye.updateCoordinateSystem()
  }
  museumEye.updateMatrixWorld();
  // The 5.4 km sky dome must fit inside this camera's 1.8 km far plane.
  sky.scale.setScalar(.29);sky.position.copy(museumEye.position);
  const end=instant?6:museumFace+1;
  for(;museumFace<end;museumFace++){
   museumMap.texture.generateMipmaps=museumFace===5;
   renderer.setRenderTarget(museumMap,museumFace);renderer.render(scene,museumEye.children[museumFace])
  }
  if(museumFace===6){
   museumTexture.value=museumMap.texture;museumReadyAt=clock.value;museumBlend.value=instant?1:0
  }
 }finally{
  primaryPass();museumMap.texture.generateMipmaps=true;renderer.setRenderTarget(prev);
  for(const m of surfaces)m.visible=true;
  renderer.shadowMap.autoUpdate=auto;rainVeil.visible=rain;
  sky.scale.setScalar(scale);sky.position.copy(camera.position)
 }
}
function addMuseumShader(s){
 Object.assign(s.uniforms,{museumTexture,museumBlend});
 s.fragmentShader='uniform samplerCube museumTexture;uniform float museumBlend;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 dv=normalize(wp-cameraPosition);
   vec3 ns=normalize(cross(dFdx(wp),dFdy(wp)));
   vec3 dir=reflect(dv,ns);
   dir.y+=.13+.006*sin(wp.y*8.4+wp.x)+.004*cos(wp.z*2.);
   vec3 ext=textureCube(museumTexture,dir,1.15).rgb;
   if(museumBlend<1.)ext=mix(min(clouds(normalize(dir)),vec3(1.)),ext,museumBlend);
   float edge=1.-abs(dot(ns,dv));
   float tint=.93+.09*sin(floor(wp.y/1.63)*11.1+floor((wp.x+wp.z)*.44)*14.);
   outgoingLight=outgoingLight*.55+ext*vec3(.55,.93,.79)*(.48+.19*edge)*tint;
   #include <opaque_fragment>`);
}

const waterView=new T.PerspectiveCamera();
const surfaceBuffer=new T.WebGLRenderTarget(1408,792,{depthBuffer:true});
const bank6=new T.DataTexture(decodeB64(rawPixels("bank")),384,512,T.RedFormat);
 bank6.minFilter=bank6.magFilter=T.LinearFilter;bank6.needsUpdate=true;
 const lakeUniforms={bank6:{value:bank6},
 shoreMap:{value:surfaceBuffer.texture},
 shoreMatrix:{value:new T.Matrix4()},
 shoreWindow:{value:new T.Vector4(.003,.003,.997,.997)},
 shoreActive:{value:0}
};
// Reuse the secondary scene detail levels, but keep the full optical projection
// for texture lookup. Cropping the projection and viewport by matching amounts
// leaves a given world point on exactly the same texel as a full-size pass.
const mirrorVP=new T.Matrix4(),mirrorFrustum=new T.Frustum(),mirrorP=new V();
const mirrorRegion=new T.Box3(),mirrorClip=[];
function mirrorView(){
 camera.updateMatrixWorld();
 mirrorVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
 mirrorFrustum.setFromProjectionMatrix(mirrorVP);
}
function extendMirror(p,m){
 const a=m.elements,w=a[3]*p.x+a[7]*p.y+a[11]*p.z+a[15];
 if(w<.01){
  mirrorRegion.min.set(-1,-1,0);mirrorRegion.max.set(1,1,1);
  return
 }
 const x=(a[0]*p.x+a[4]*p.y+a[8]*p.z+a[12])/w;
 const y=(a[1]*p.x+a[5]*p.y+a[9]*p.z+a[13])/w;
 mirrorRegion.expandByPoint(mirrorP.set(x,y,w))
}
function drawMirror(target,cam,material,marginX,marginY,limits){
 const {min,max}=mirrorRegion,w=target.width,h=target.height;
 // Round outwards to whole tiles. Leave a guard band for parallax and filtering.
 let x=Math.max(0,16*Math.floor((.5+.5*min.x-marginX)*w/16));
 let y=Math.max(0,16*Math.floor((.5+.5*min.y-marginY)*h/16));
 let r=Math.min(w,16*Math.ceil((.5+.5*max.x+marginX)*w/16));
 let t=Math.min(h,16*Math.ceil((.5+.5*max.y+marginY)*h/16));
 // A grazing view can see a bay edge while its mirrored projection falls
 // entirely outside the texture. Never pass an empty viewport to WebGL.
 if(!(r>x&&t>y)){x=y=0;r=w;t=h}
 const dx=r-x,dy=t-y;
 target.viewport.set(x,y,dx,dy);target.scissor.copy(target.viewport);target.scissorTest=true;
 // Largest water blur tap is 0.00076 by 0.00257, plus bilinear filtering.
 if(limits)limits.set(x?(x+1)/w+.0008:.003,y?(y+1)/h+.0026:.003,
                      r<w?(r-1)/w-.0008:.997,t<h?(t-1)/h-.0026:.997);
 const e=cam.projectionMatrix.elements;
 e[0]*=w/dx;e[5]*=h/dy;e[8]=(e[8]*w+x+r-w)/dx;e[9]=(e[9]*h+y+t-h)/dy;
 cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
 const prev=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate,visible=material?.visible;
 const rain=rainVeil.visible,pointSize=pointsLamp.material.uniforms.height;
 const oldSize=pointSize.value;
 try{
  rainVeil.visible=false;if(material)material.visible=false;renderer.shadowMap.autoUpdate=false;
  pointSize.value=oldSize*dy/h;
  secondaryPass(false,cam===waterView);sky.position.copy(cam.position);
  renderer.setRenderTarget(target);renderer.render(scene,cam)
 }finally{
  primaryPass();pointSize.value=oldSize;rainVeil.visible=rain;if(material)material.visible=visible;
  renderer.setRenderTarget(prev);renderer.shadowMap.autoUpdate=auto;sky.position.copy(camera.position)
 }
}
// Preserve the original still-camera deadband for slow, straight walks.
// Allow extra reuse during a pan only when translation is sub-texel.
function reuseMirror(target,eye,rotation,fov,aspect,depth){
 if(shotInProgress||frozen||camera.aspect!==aspect||Math.abs(camera.fov-fov)>(quality===0?1.2:.38))return false;
 const movement=camera.position.distanceToSquared(eye);
 const cosine=Math.abs(rotation.dot(camera.quaternion)),lake=target===surfaceBuffer;
 const low=quality===0;
 const margin=clamp(depth*(low?.017:.004),low?.35:.10,low?2.4:.55);
 if(quality<2&&movement<margin*margin&&cosine>Math.cos(low?.014:.006))return true;
 if(fov===camera.fov&&movement<(lake?.045**2:.055**2)&&cosine>Math.cos(lake?.00045:.0005))return true;
 const a=camera.projectionMatrix.elements;
 const px=.5*Math.max(target.width*(1+Math.abs(a[0])),target.height*(1+Math.abs(a[5])));
 const dist=Math.min(.12,depth*.8/(px+1));
 return movement<=dist*dist&&cosine>.999997
}
const pondAreas=D.lakes.map((ring,i)=>{
 const y=i?12.01:11.91,points=ring.slice(0,-1).map(([x,z])=>new V(x,y,z));
 // Survey coordinates have centimetre precision. The mesh has millimetres.
 return {y,points,bounds:new T.Box3().setFromPoints(points).expandByScalar(.012),out:[],n:0}
});
// Six clipping planes, alternating between two reusable buffers. This rejects
// empty corners of the shoreline box even when looking across a concave bank.
function clipPond(pond){
 let src=pond.points,dst=mirrorClip,n=src.length;
 for(const plane of mirrorFrustum.planes){
  let prev=src[n-1],a=plane.distanceToPoint(prev)+.012,count=0;
  for(let i=0;i<n;i++){
   const p=src[i],b=plane.distanceToPoint(p)+.012;
   if((a<0)!==(b<0)){
    (dst[count]??=new V()).lerpVectors(prev,p,a/(a-b));count++
   }
   if(b>=0){(dst[count]??=new V()).copy(p);count++}
   prev=p;a=b
  }
  if(!count)return 0;
  src=dst;dst=dst===mirrorClip?pond.out:mirrorClip;n=count
 }
 return n
}
let lastLake=-1,lastLight=-1,lastEye=new V(),lastRotation=new T.Quaternion(),lastLens=-1,lastWaterAspect=0,lastWaterDepth=0;
function reflectShore(){
 if(!mat.lake)return;
 mirrorView();
 let i=-1;
 for(let j=0;j<pondAreas.length;j++){
  const p=pondAreas[j];
  p.n=mirrorFrustum.intersectsBox(p.bounds)?clipPond(p):0;
  if(i<0&&p.n&&camera.position.y>p.y+.24&&p.bounds.distanceToPoint(camera.position)<375)i=j
 }
 lakeUniforms.shoreActive.value=i<0?0:1;
 if(i<0)return;
 if(lakeCoverage.hidden()){lakeUniforms.shoreActive.value=0;return}
 const cam=waterView,y=pondAreas[i].y;
 if(lastLake===i&&lastLight===tod&&reuseMirror(surfaceBuffer,lastEye,lastRotation,lastLens,lastWaterAspect,lastWaterDepth))return;
 const dir=camera.getWorldDirection(new V());dir.y*=-1;
 cam.position.copy(camera.position);cam.position.y=2*y-cam.position.y;
 cam.up.set(0,1,0).applyQuaternion(camera.quaternion);cam.up.y*=-1;
 cam.lookAt(cam.position.clone().add(dir));cam.updateMatrixWorld();
 cam.projectionMatrix.copy(camera.projectionMatrix);
 cam.projectionMatrix.elements[0]*=.89;cam.projectionMatrix.elements[5]*=.89;
 const project=lakeUniforms.shoreMatrix.value;
 project.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
 mirrorRegion.makeEmpty();
 for(const p of pondAreas)for(let j=0;j<p.n;j++)extendMirror(p.out[j],project);
 // Oblique near plane discards the terrain below the surface.
 const plane=new T.Plane(new V(0,1,0),-y+.025).applyMatrix4(cam.matrixWorldInverse);
 const n=new T.Vector4(...plane.normal.toArray(),plane.constant),a=cam.projectionMatrix.elements;
 const farCorner=new T.Vector4((Math.sign(n.x)+a[8])/a[0],(Math.sign(n.y)+a[9])/a[5],-1,(1+a[10])/a[14]);
 const denom=n.dot(farCorner);
 if(denom<.00001){lakeUniforms.shoreActive.value=0;lastLake=-1;return}
 n.multiplyScalar(2/denom);
 a[2]=n.x;a[6]=n.y;a[10]=n.z+1;a[14]=n.w;
 const depth=mirrorRegion.min.z,bend=1+1.32*Math.exp(-depth*.055);
 drawMirror(surfaceBuffer,cam,mat.lake,.012+.022*bend,.012+.085*bend,lakeUniforms.shoreWindow.value);
 lastLake=i;lastLight=tod;lastEye.copy(camera.position);lastRotation.copy(camera.quaternion);
 lastLens=camera.fov;lastWaterAspect=camera.aspect;lastWaterDepth=depth
}
// Tileable slope field. rg and ba are two independent, band-limited gradients.
const waterSlope10=new T.DataTexture(decodeB64(rawPixels("water")),256,256,T.RGBAFormat);
waterSlope10.wrapS=waterSlope10.wrapT=T.RepeatWrapping;
waterSlope10.generateMipmaps=true;waterSlope10.minFilter=T.LinearMipmapLinearFilter;
waterSlope10.magFilter=T.LinearFilter;waterSlope10.anisotropy=4;waterSlope10.needsUpdate=true;
const day10={value:new V(.64,1,.72).normalize()},power10={value:1.};
function addWaterShader(s){
 Object.assign(s.uniforms,lakeUniforms,{slope10:{value:waterSlope10},sun10:day10,power10});
 s.fragmentShader='uniform sampler2D bank6,shoreMap,slope10;uniform vec3 sun10;uniform mat4 shoreMatrix;uniform float shoreActive,power10;uniform vec4 shoreWindow;\n'+s.fragmentShader;
 s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
 if(shoreActive>.5&&wp.y>10.){
  vec4 q=shoreMatrix*vec4(wp,1.);
  vec2 uv=q.xy/q.w*.5+.5;
  vec2 border=min(uv,1.-uv);
  float edge=smoothstep(.001,.033,min(border.x,border.y));
  vec3 E=normalize(cameraPosition-wp);
  float range=length(cameraPosition-wp);
  float t=clock*(1.+.62*weather.z);
  float depth10=texture2D(bank6,(wp.xz+vec2(12.,780.))/vec2(384.,512.)).r;
  float open10=smoothstep(.02,.92,depth10);
  vec2 r10=mat2(.891,.454,-.454,.891)*wp.xz;
  float shelter=texture2D(pattern,r10*.0019+vec2(.00021*t,-.00061*t)).r;
  float arc11=texture2D(pattern,vec2(r10.x*.00059-t*.000062,r10.y*.0021+.00035*t)).r;
  float pocket11=texture2D(pattern,r10*.00033+vec2(.00014,-.00024)*t).r;
  float windy=smoothstep(.18,.79,shelter*.35+arc11*.43+pocket11*.22);
  float damp=(.53+.47*open10)*(.45+.68*windy);
  vec2 a10=texture2D(slope10,r10/16.+vec2(.012,-.045)*t).rg-.5;
  vec2 b10=texture2D(slope10,r10/11.6+vec2(-.011,-.041)*t).ba-.5;
  vec2 c10=texture2D(slope10,r10/4.28+vec2(-.018,.057)*t+.024*a10).ba-.5;
  vec2 d10=texture2D(slope10,r10/2.61+vec2(.025,-.096)*t+.011*b10).rg-.5;
  vec2 grad10=(a10*vec2(.066,.096)+b10*vec2(.088,.152)+c10*vec2(.089,.139)+d10*.076)*damp;
  vec2 cap11=texture2D(slope10,r10/1.64+vec2(.023*t,-.151*t)).rg-.5;
  grad10+=cap11*.044*damp*(1.-smoothstep(8.,54.,range));
  grad10*=.57+.28*pocket11+.49*weather.z;
  vec2 heading12=mat2(.904,-.427,.427,.904)*r10;
  float train12=sin(dot(heading12,vec2(1.25,2.64))+.78*sin(heading12.x*.51)+t*2.28);
  float swell12=cos(heading12.y*5.3+.59*cos(heading12.x*.86)-t*3.19);
  float glint12=texture2D(slope10,heading12*vec2(.097,.29)+vec2(t*.013,-t*.058)).a-.5;
  vec2 wind12=vec2(.0049*train12+.0021*swell12,.008*train12+.011*swell12+.023*glint12);
  grad10+=wind12*damp*(1.-smoothstep(28.,134.,range));
  vec2 gustUV13=mat2(.968,-.25,.25,.968)*r10;
  float fetch13=texture2D(pattern,vec2(.000163,.00046)*gustUV13-t*vec2(.00034,.00004)).r;
  vec2 cap13=texture2D(slope10,vec2(.34,.177)*gustUV13+t*vec2(-.088,.018)).ra-.5;
  float fade13=1.-smoothstep(.31,1.16,length(fwidth(r10)));
  grad10=(grad10+cap13*vec2(.036,.049)*fade13*damp)*(.786+.642*fetch13);
  vec3 N=normalize(vec3(grad10.x,1.,grad10.y));
  float glancing=1.-clamp(dot(E,N),.001,1.);
  float fresnel=.0204+.9796*pow(glancing,5.);
  // Reflect the slope in camera coordinates. Suppress disocclusion along the viewport edge.
  vec2 slopeCam=(viewMatrix*vec4(grad10.x,0.,grad10.y,0.)).xy;
  vec2 bend=vec2(.068*slopeCam.x,.249*grad10.y+.11*slopeCam.y);
  bend*=edge*(1.+1.32*exp(-range*.055));
  vec2 coord=clamp(uv+bend,shoreWindow.xy,shoreWindow.zw);
  vec2 spread=vec2(.00043,.00146)*(.4+1.36*windy);
  // Integrate the reflection over the vertical slope footprint.
  // The mirror viewport includes only a small guard band.
  spread+=min(vec2(.00065,.0026),.16*fwidth(bend));
  vec2 upper=clamp(coord+spread,shoreWindow.xy,shoreWindow.zw);
  vec2 lower=clamp(coord-spread,shoreWindow.xy,shoreWindow.zw);
  vec3 reflection10=texture2D(shoreMap,coord).rgb*.5+.25*(texture2D(shoreMap,upper).rgb+texture2D(shoreMap,lower).rgb);
  float scatter=texture2D(pattern,wp.xz*.00061).r;
  vec3 volume=mix(vec3(.071,.104,.048),vec3(.028,.087,.071),open10);
  volume*=.71+.42*scatter+.151*shelter;
  vec3 silt11=mix(vec3(.106,.103,.047),vec3(.138,.127,.078),shelter);
  volume=mix(volume,silt11,.45*(1.-open10)*pocket11);
  float light10=clamp(dot(outgoingLight,vec3(.29,.49,.22)),.0,1.);
  volume*=.64+.66*light10;
  volume=mix(volume,vec3(.13,.149,.068)*(.57+scatter*.68),.63*(1.-open10));
  vec3 H=normalize(E+sun10);
  float spec=max(0.,dot(N,H));
  float flare=(pow(spec,1464.)*5.8+.096*pow(spec,73.))*power10;
  float ratio=clamp(.085+.91*fresnel+.13*glancing,.0,.96);
  vec3 mirror=reflection10*vec3(.89,.977,.87);
  float haze13=smoothstep(36.,126.,range);
  mirror=mix(mirror,vec3(.166,.232,.256),haze13*.052);
  volume*=mix(vec3(.98,1.,1.04),vec3(.88,.928,.91),fetch13);
  float patch12=texture2D(pattern,r10*vec2(.00071,.00039)).r;
  volume=mix(volume,vec3(.045,.099,.075),.49*open10*patch12);
  volume*=.842+.182*patch12;
  ratio=clamp(.072+.87*fresnel+.116*glancing,.04,.986);
  outgoingLight=mix(volume*power10,mirror*vec3(.87,.937,.887),ratio*edge);
  outgoingLight+=vec3(1.,.91,.72)*flare*min(.97,reflection10.r+.068);
  outgoingLight*=.49+.51*smoothstep(.0,.268,depth10);
  outgoingLight+=vec3(.067,.075,.049)*smoothstep(.49,.76,glint12+.21)*exp(-range*.066)*damp;
  outgoingLight*=mix(vec3(.84,.885,.826),vec3(1.,1.,1.),smoothstep(.025,.55,depth10));
 }
 #include <opaque_fragment>`);
}

// One cached survey of roof, canopy and ground heights. Pixel pitch 1 m.
const topMap=new T.WebGLRenderTarget(2048,2048,{depthBuffer:true});
function captureHeights(){
 // Both the rain and ground shaders read RG only. Keep 8 bits per channel.
 if(renderer.capabilities.isWebGL2){
  topMap.texture.format=T.RGFormat;
  topMap.depthTexture=new T.DepthTexture(topMap.width,topMap.height,T.UnsignedIntType)
 }
 const ortho=new T.OrthographicCamera(-1024,1024,1024,-1024,1,390);
 ortho.position.set(176,240,-304);ortho.up.set(0,0,-1);ortho.lookAt(176,0,-304);
 const pass=new T.ShaderMaterial({
  side:T.DoubleSide,
  vertexShader:`varying vec2 info;
  void main(){
   vec4 v=vec4(position,1.);
   float tree=0.;
   #ifdef USE_INSTANCING
    v=instanceMatrix*v;
    tree=1.;
   #endif
   v=modelMatrix*v;
   info=vec2((v.y+16.)/144.,tree);
   gl_Position=projectionMatrix*viewMatrix*v;
  }`,
  fragmentShader:`varying vec2 info;void main(){gl_FragColor=vec4(info,0.,1.);}`
 });
 const oldTarget=renderer.getRenderTarget(),shadow=renderer.shadowMap.enabled,prev=scene.overrideMaterial;
 try {
  renderer.shadowMap.enabled=false;scene.overrideMaterial=pass;
  renderer.setRenderTarget(topMap);renderer.render(scene,ortho);
  if(topMap.depthTexture){
   // Detach the one-time depth surface before leaving this framebuffer.
   const gl=renderer.getContext();
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,null,0);
   topMap.depthTexture.dispose();topMap.depthTexture=null;topMap.depthBuffer=false
  }
 }finally{
  renderer.setRenderTarget(oldTarget);renderer.shadowMap.enabled=shadow;
  scene.overrideMaterial=prev;pass.dispose();
 }
}
function topUniforms(s){
 s.uniforms.topMap={value:topMap.texture};
 s.fragmentShader=`uniform sampler2D topMap;
 vec2 topSample(vec2 p){
   #if __VERSION__ >= 300
   return textureLod(topMap,(vec2(848.,720.)+p*vec2(1.,-1.))/2048.,0.).rg
   #else
   return texture2D(topMap,(vec2(848.,720.)+p*vec2(1.,-1.))/2048.).rg
   #endif
   *vec2(144.,1.)-vec2(16.,0.);
 }
 `+s.fragmentShader
}
function groundHeights(s){
 topUniforms(s);
 s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  vec2 above=topSample(wp.xz);
  float under=smoothstep(.6,3.2,above.x-wp.y);
  float edgeX=topSample(wp.xz+vec2(1.5,0.)).x+topSample(wp.xz-vec2(1.5,0.)).x;
  float edgeZ=topSample(wp.xz+vec2(0.,1.5)).x+topSample(wp.xz-vec2(0.,1.5)).x;
  float side=smoothstep(1.2,8.,max(edgeX,edgeZ)-2.*wp.y);
  diffuseColor.rgb*=1.-(.30*under+.18*side)*(1.-above.y*.40);`)
}
/* import glazing */

// The three outer bays are coplanar. Render their actual surroundings once per camera update.
const gymCam7=new T.PerspectiveCamera(),gymRT7=new T.WebGLRenderTarget(896,504,{depthBuffer:true});
const gm7={gymImage7:{value:gymRT7.texture},gymMatrix7:{value:new T.Matrix4()},gymSide7:{value:0}};
let lastSide7=0,lastGymEye7=new V(),lastGymQuat7=new T.Quaternion(),lastGymLight7=-1,lastGymF7=-1;
// The wide sphere also covers empty air in front of and behind the facade.
// Fit three padded boxes to the outer glazing in model/05_sports_hall.py.
const mirrorBays7=[-1,1].map(side=>{
 const [x,z,h,a]=D.gym7,s=Math.sin(a),c=Math.cos(a);
 const size=new V(9.35*Math.abs(c)+.076*Math.abs(s)+.2,16.44,
                  9.35*Math.abs(s)+.076*Math.abs(c)+.2);
 return [-16.25,0,16.25].map(u=>new T.Box3().setFromCenterAndSize(
  new V(x+u*c-side*45.46*s,h+8.41,z+u*s+side*45.46*c),size));
});
let lastGymAspect=0,lastGymDepth=0;
const gymCorner=new V();
function gymPass7(){
 const [x,z,h,a]=D.gym7,eye=camera.position;
 const sx=-Math.sin(a),sz=Math.cos(a);
 const offset=(eye.x-x)*sx+(eye.z-z)*sz,side=Math.sign(offset);
 gm7.gymSide7.value=0;
 if(!mat.gymMirror||Math.abs(offset)<45.59||(eye.x-x)**2+(eye.z-z)**2>187**2||eye.y>89)return;
 // reflectShore has already updated the eye frustum in this frame.
 if(!mat.lake)mirrorView();
 const bays=mirrorBays7[side>0?1:0];
 if(!bays.some(box=>mirrorFrustum.intersectsBox(box))||gymCoverage.hidden())return;
 gm7.gymSide7.value=side;
 if(lastSide7===side&&lastGymLight7===tod&&reuseMirror(gymRT7,lastGymEye7,lastGymQuat7,lastGymF7,lastGymAspect,lastGymDepth))return;
 const n=new V(side*sx,0,side*sz),c=new V(x,h+8,z).addScaledVector(n,45.46);
 const cam=gymCam7,dir=camera.getWorldDirection(new V()).reflect(n);
 cam.position.copy(eye).addScaledVector(n,-2*(Math.abs(offset)-45.46));
 cam.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(n);
 cam.lookAt(cam.position.clone().add(dir));cam.updateMatrixWorld();cam.projectionMatrix.copy(camera.projectionMatrix);
 const project=gm7.gymMatrix7.value;
 project.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
 mirrorRegion.makeEmpty();
 for(const {min,max} of bays)for(let j=0;j<8;j++){
  gymCorner.set(j&1?max.x:min.x,j&2?max.y:min.y,j&4?max.z:min.z);
  extendMirror(gymCorner,project)
 }
 const plane=new T.Plane().setFromNormalAndCoplanarPoint(n,c.addScaledVector(n,.29)).applyMatrix4(cam.matrixWorldInverse);
 const q=new T.Vector4(...plane.normal.toArray(),plane.constant),e=cam.projectionMatrix.elements;
 const far=new T.Vector4((Math.sign(q.x)+e[8])/e[0],(Math.sign(q.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
 if(q.dot(far)<.00001){gm7.gymSide7.value=0;lastSide7=0;return}
 q.multiplyScalar(2/q.dot(far));e[2]=q.x;e[6]=q.y;e[10]=q.z+1;e[14]=q.w;
 // Pane jitter is at most 0.00535 UV in either axis.
 drawMirror(gymRT7,cam,mat.gymMirror,.015,.015);
 lastSide7=side;lastGymLight7=tod;lastGymEye7.copy(eye);lastGymQuat7.copy(camera.quaternion);
 lastGymF7=camera.fov;lastGymAspect=camera.aspect;lastGymDepth=mirrorRegion.min.z
}
function gymMaterial7(s,k){
 if(k==='gymMirror'){
  Object.assign(s.uniforms,gm7);
  s.fragmentShader='uniform sampler2D gymImage7; uniform mat4 gymMatrix7; uniform float gymSide7;\n'+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
  vec2 panel7=vec2(dot(wp.xz-vec2(447.643,131.763),vec2(.998896,-.046983))/1.169,(wp.y-9.)/1.49);
  vec2 jitter7=vec2(texture2D(pattern,(floor(panel7)+.5)/512.).r,0.)-.5;
  vec2 warp7=(fract(panel7)-.5)*.0017+jitter7*.009;
  vec4 q7=gymMatrix7*vec4(wp,1.);
  vec2 uv7=q7.xy/max(.001,q7.w)*.5+.5+warp7;
  float visible7=step(.1,(wp.z-131.76)*gymSide7)*step(.001,q7.w);
  vec2 e7=min(uv7,1.-uv7);
  float mix7=smoothstep(.0,.032,min(e7.x,e7.y))*visible7;
  vec3 mirror7=texture2D(gymImage7,uv7).rgb;
  vec3 tint7=vec3(.68,.94,.88)*(.98+.14*jitter7.r);
  outgoingLight=mix(outgoingLight*.66,mirror7*tint7*.75+outgoingLight*.19,mix7);
  #include <opaque_fragment>`);
 }
 if(['gymGreen','gymTile','gymYellow','gymSoil','gymSeam','gymLED'].includes(k)){
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  vec2 dir7=mat2(.998896,.046983,-.046983,.998896)*(wp.xz-vec2(447.643,131.763));
  vec2 cell7=${k==='gymLED'?'vec2(dir7.x,wp.y)*36.':k==='gymSoil'||k==='gymSeam'?'dir7*.51':'dir7*3.74'};
  vec2 aa7=max(vec2(.0001),fwidth(cell7)),ed7=abs(fract(cell7+.5)-.5);
  vec2 joint7=1.-smoothstep(vec2(.013),vec2(.013)+aa7,ed7);
  float dist7=1.-smoothstep(.03,.32,length(aa7));
  float rand7=texture2D(pattern,(floor(cell7+.5)+.5)/512.).r;
  float tone7=texture2D(pattern,wp.xz*.016).r;
  diffuseColor.rgb*=(.85+.16*rand7+.18*tone7)*(1.-.46*max(joint7.x,joint7.y)*dist7);
  diffuseColor.rgb*=.70+.3*smoothstep(44.,56.,abs(dir7.y));
  `);
 }
}


const crown11=new T.DataTexture(decodeB64(rawPixels("crown")),1024,1024,T.RedFormat);
crown11.minFilter=crown11.magFilter=T.LinearFilter;crown11.needsUpdate=true;
// Moving vehicles cannot leave silhouettes in the cached 18 m sun shadow.
// Use the pavement's world position so the contact shade follows ramps,
// markings and bridge decks without a second depth pass or a floating quad.
const hfCarPose={value:new T.Vector4(0,0,0,1)},hfCarSun={value:new T.Vector4(0,0,0,0)};
// Brake and reverse signals, followed by the pitch and roll of the wheel plane.
const hfSignal={value:new T.Vector4()};
let hfCarRoot;
function hfSyncCarShade(){
 const v=hfCarSun.value;
 if(!car||!car.visible){v.w=0;return}
 if(hfCarRoot!==car){
  hfCarRoot=car;
  car.traverse(o=>{if(o.isMesh)o.castShadow=false});
  const fallback=car.getObjectByName('Contact shade');
  if(fallback)fallback.visible=false;
  lastShadow.x=1e6;
 }
 const l=sky.material.uniforms.light.value,p=car.position;
 const a=car.rotation.y,s=Math.sin(a),c=Math.cos(a),y=Math.max(.34,l.y);
 hfCarPose.value.set(p.x,p.y,p.z,c);
 hfSignal.value.z=Math.tan(car.rotation.x);hfSignal.value.w=Math.tan(car.rotation.z);
 v.set(s,(l.x*c-l.z*s)/y,(l.x*s+l.z*c)/y,tod===2?.34:.84)
}
function hfRoadShade(shader){
 Object.assign(shader.uniforms,{hfCarPose,hfCarSun});
 shader.fragmentShader=`uniform vec4 hfCarPose,hfCarSun;
 float hfBox(vec2 p, vec2 size, float r) {
   vec2 d=abs(p)-size+r;
   return length(max(d,vec2(0.)))+min(max(d.x,d.y),0.)-r;
 }
 `+shader.fragmentShader.replace('#include <opaque_fragment>',`
 if(hfCarSun.w>0.0){
  vec3 hfD=wp-hfCarPose.xyz;
  if(dot(hfD.xz,hfD.xz)<56.25 && abs(hfD.y)<1.2){
   float cs=hfCarPose.w,sn=hfCarSun.x;
   vec2 q=mat2(cs,sn,-sn,cs)*hfD.xz,b=hfCarSun.yz;
   float fade=1.-smoothstep(.46,1.2,abs(hfD.y));
   float under=1.-smoothstep(-.4,.42,hfBox(q,vec2(.9,2.09),.31));
   vec2 wheel=(abs(q)-vec2(.81,1.38))*vec2(1.,.78);
   float tyreAO=1.-smoothstep(.075,.245,length(wheel));
   float shade=min(hfBox(q+b*.35,vec2(.91,2.12),.25),hfBox(q+b*.87,vec2(.91,2.14),.28));
   shade=min(shade,hfBox(q+b*1.41-vec2(0.,.16),vec2(.78,1.36),.28));
   float solarAttenuation=(1.-smoothstep(-.075,.185,shade))*hfCarSun.w*fade;
   outgoingLight=max(vec3(0.),outgoingLight-solarAttenuation*(reflectedLight.directDiffuse+reflectedLight.directSpecular));
   outgoingLight*=1.-fade*max(under*.60,tyreAO*.82);
  }
 }
 #include <opaque_fragment>`)
}

function material(k){
 if(mat[k])return mat[k];
 if(!D.palette[k])throw Error('未定义材质 '+k);const glass=roomGlass.has(k)||['dark','distant','lake','mglass','mglass2','mglass3','solar'].includes(k),land=['grass','hills','turf','lawn','m8Turf'].includes(k);
 let m=new T.MeshStandardMaterial({color:D.palette[k],side:T.DoubleSide,roughness:glass?.22:.79,metalness:glass?.14:.016});
 if(k==='glow')m.color.setHex(0xd7d9d0);
 if(k==='t13Light'){m.emissive.setHex(0xfffff7);m.emissiveIntensity=1.65}
 if(k==='t13Tile'){m.roughness=.46}
 if(k==='rail8'){m.metalness=.45;m.roughness=.24;m.color.setHex(0xb6b9b4)}
 if(['rail5','fhrim','steel','tnrail','tnmetal'].includes(k)){m.metalness=.32;m.roughness=.31}
 if(k==='yxLamp8'){m.emissive.set(0xffc571);m.emissiveIntensity=.28}
 if(k==='bridgepane'||k==='tnglass'){m.transparent=true;m.depthWrite=false;m.opacity=k==='tnglass'?.61:.38;m.roughness=.18;m.metalness=.11}
 if(glass||k==='glow'||k==='sun'){m.emissive.set(D.palette[k]);m.emissiveIntensity=.23}
 m.onBeforeCompile=s=>{

  s.uniforms.pattern={value:noise};s.uniforms.clock=clock;s.uniforms.crown11={value:crown11};
  Object.assign(s.uniforms,skyUniforms);
  let surface=land?'grass':['street','road','streettop','m8Walk'].includes(k)?'road':['s12Deck','s12Zinc','s12Rake','ct9Roof','d7Roof','d7Patch','roof','curb','pave','tjbRoof','tjbCoping','riser','stonebase'].includes(k)?'roof':['t13Tile','t13Stone','m8Clay','stone','tread','footpath','sidewalk','edging','gwalk','tnpave','tnsole','fhdeck'].includes(k)?'stone':['sc9Blue','sc9Moss','sc9White','sc9Graphite','s12Clay','v8Rust','v8Render','w10Sill','w10Screen','w10Deck','w10Tint','w10Cut','ct9Red','ct9Cream','t8Stone','t8Shade','t8Beam','t8Tile','d7Honey','d7Frost','d7Base','d7Azure','d7Pink','d7Mint','d7Cream','sand','rose','ivory','column','ecru','dorm','city','plaster','mint','clay','xbrick','xtile','xcream','liyuan','xhall','limewash','gstone','gash','gwall','gsock','lytile','lyslab','mltile','mlgranite','tjbPearl','tjbButter','tjbGrey','tjbLink'].includes(k)?'wall':null;
  if(surface){
    s.uniforms.tileMap={value:tiles[surface]};
    s.uniforms.soilMap={value:soilMap};s.uniforms.baseHeight={value:baseHeight}
   }
  const relief=land||surface==='wall';
  if(surface==='wall'&&k!=='city')m.userData.plaster=true;
  if(relief)s.uniforms.fineNormal={value:land?tiles.lawnN:tiles.plasterN};
  if(land){
   s.uniforms.soilMap={value:soilMap};
   s.uniforms.lawnDetail={value:tiles.lawnDetail}
  }
  let wind=k.startsWith('wi10')&&k!=='wi10wood'?`
    float b10=wp.y*0.68+wp.x*.29+wp.z*.32;
    float sway=1.-smoothstep(42.,157.,distance(wp,foliageEye));
    transformed.xz+=sway*(vec2(.043,.026)*sin(b10+clock*1.23)+.013*cos(wp.y*3.17+clock*2.8));` : ['flag','flag2','star'].includes(k)?`
    float u=max(0.,-dot(position.xz-vec2(384.5,-627.6),vec2(.99169,-.12864))-${k==='flag2'?'2.5':'0.'});
    transformed.z+=u*.11*sin(clock*4.8-u*2.5+position.y*.17);
    transformed.y+=u*.038*cos(clock*4.8-u*1.72);`:k==='foam'?`
    transformed.y+=max(0.,position.y-9.69)*.1*sin(clock*2.5+position.x*.9-position.z*.47);`:'';

  s.uniforms.foliageEye=foliageEye;
  s.vertexShader='uniform vec3 foliageEye;uniform float clock;varying vec3 wp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wp = position;'+wind);
  s.fragmentShader='uniform sampler2D crown11;\n'+(relief?'uniform sampler2D fineNormal;':'')+(land?'uniform sampler2D lawnDetail;':'')+(glass?skyGLSL:'')+(surface?'uniform sampler2D tileMap,soilMap,baseHeight;':'')+'uniform float clock;uniform sampler2D pattern;varying vec3 wp;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  vec2 uvp=wp.xz+wp.y*vec2(.31,.87);
  ${(!land&&!glass&&k!=='lake')?`
   vec2 face12=vec2(wp.x+.817*wp.z,wp.y);
   float wash12=texture2D(pattern,face12*vec2(.00941,.0012)).r;
   float grain12=texture2D(pattern,face12*.034).r;
   float rain13=texture2D(pattern,face12*vec2(.0164,.000481)).r;
   float run13=smoothstep(.55,.88,.64*rain13+.36*wash12);
   diffuseColor.rgb*=.935+.083*wash12+.047*grain12;
   diffuseColor.rgb*=1.-.094*run13;
  `:''}
  ${['t13Wall','t13Ceil','t13Tile','t13Stone','tjbPearl','tjbSill','t8Shade','tj12Mud','tj12Dust','tj12Frame','tj12Bone','t8Beam'].includes(k)?`
   vec2 d13=wp.xz-vec2(309.881004,104.373018);
   vec2 room13=vec2(dot(d13,vec2(.7731985,-.6341641)),dot(d13,vec2(.6341641,.7731985)));
   if(room13.x>22.39&&room13.x<33.19&&room13.y>11.5&&room13.y<18.14&&wp.y>17.72&&wp.y<21.28){
    float reach13=smoothstep(11.7,18.13,room13.y);
    float edge13=min(min(abs(room13.x-22.49),abs(room13.x-32.92)),abs(room13.y-11.77));
    float contact13=min(abs(wp.y-17.79),abs(wp.y-21.12));
    float grad13=smoothstep(.005,.63,edge13+contact13);
    vec2 fixtures13=(room13-vec2(24.36,13.08))/vec2(3.41,2.63);
    vec2 lamp13=(fract(fixtures13+.5)-.5)*vec2(3.41,2.63);
    float glow13=exp(-dot(lamp13,lamp13)*1.38)*(.33+.66*smoothstep(19.,21.,wp.y));
    diffuseColor.rgb*=vec3(.98,.992,1.)*(.812+.188*reach13+.24*glow13)*(.78+.22*grad13);
   }
  `:''}
  float tex=texture2D(pattern,uvp*.003).r+texture2D(pattern,uvp*.032).r*.55+texture2D(pattern,uvp*.137).r*.35;
  diffuseColor.rgb *= 1.+(tex-.95)*${land?'.59':'.19'};

  ${surface?`
   vec3 norm=abs(normalize(cross(dFdx(wp),dFdy(wp))));
   vec2 tileUV=norm.y>.56?wp.xz:(norm.x>norm.z?wp.zy:wp.xy);
   vec2 panelPos=tileUV;tileUV*=${land?'.034':surface==='roof'?'.16':surface==='wall'?'.536':'.24'};
   vec2 gridPos=(wp.xz+vec2(1002.,1402.))/vec2(2404.,2204.);
   #if __VERSION__ >= 300
    vec2 heightBytes=texture2D(baseHeight,gridPos).rg;
   #else
    vec2 heightBytes=texture2D(baseHeight,gridPos).ra;
   #endif
   float elevation=dot(heightBytes,vec2(652.8,2.55))-327.68;
   float clearance=abs(wp.y-elevation);
   float contact=texture2D(soilMap,(wp.xz+vec2(1000.,1400.))/2400.).r;
   diffuseColor.rgb*=1.-(1.-contact)*(1.-smoothstep(.35,3.9,clearance))*.81;
   float variation=smoothstep(.225,.745,texture2D(pattern,panelPos*.00035).r);
   vec2 secondary=tileUV*1.419+vec2(.41,.58);
   vec3 tone=mix(texture2D(tileMap,tileUV).rgb,texture2D(tileMap,secondary).rgb,variation);

   diffuseColor.rgb*=mix(vec3(1.),tone*1.52,${land?'.64':surface==='wall'?'.72':'.46'});
   ${land?`
    vec2 patchUV=mat2(.747,.665,-.665,.747)*wp.xz*.384;
    vec3 turfNoise=texture2D(lawnDetail,panelPos*.5).rgb;
    vec3 weeds=mix(turfNoise,texture2D(lawnDetail,patchUV).rgb,variation);
    float dry=texture2D(pattern,wp.xz*.000154).r;
    float soil7=texture2D(pattern,wp.xz*vec2(.0013,.0021)).r;
    float straw7=smoothstep(.56,.85,.40*dry+.35*soil7+.25*tex*.55);
    float rain7=smoothstep(.21,.88,.55*variation+.45*soil7);
    diffuseColor.rgb*=mix(vec3(.80,.80,.73),vec3(.92,.94,.86),rain7);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.172,.146,.061)*(.41+.71*contact),straw7*.66);
    diffuseColor.rgb*=.93+.18*smoothstep(.26,.76,contact);
    float grain7=texture2D(pattern,wp.xz*vec2(.087,.126)).r;
    diffuseColor.rgb*=.79+.42*grain7;
    float gust8=texture2D(pattern,wp.xz*vec2(.011,.007)).r;
    float ochre8=smoothstep(.51,.83,.63*gust8+.37*soil7);
    diffuseColor.rgb*=mix(vec3(.94,1.,.93),vec3(1.22,.94,.81),ochre8);
    diffuseColor.rgb*=.85+.25*rain7+.085*grain7;
    float tuft9=texture2D(pattern,wp.xz*vec2(.31,.23)+.21*gust8).r;
    float patch9=smoothstep(.45,.78,mix(tuft9,soil7,.6));
    diffuseColor.rgb*=mix(vec3(.9,.95,.89),vec3(1.26,1.08,.94),patch9);
    float lichen10=texture2D(pattern,wp.xz*.023+gust8*.002).r;
    float dry10=smoothstep(.46,.69,.36*dry+.24*lichen10+.25*gust8+.15*soil7);
    diffuseColor.rgb*=mix(vec3(.76,.85,.89),vec3(1.18,.94,.83),dry10);
    vec2 lawnVec11=mat2(.81,.586,-.586,.81)*wp.xz;
    float furrow11=.5+.5*sin(lawnVec11.x*1.664+.18*sin(lawnVec11.y*.49));
    float ochre11=smoothstep(.08,.92,texture2D(pattern,lawnVec11*.00049).r);
    float tufts11=texture2D(pattern,lawnVec11*.043).r;
    diffuseColor.rgb*=.84+.17*lichen10+.042*furrow11;
    diffuseColor.rgb*=mix(vec3(.816,.96,.877),vec3(1.13,1.,.993),ochre11);
    vec2 sodUV12=wp.xz+vec2(.229*sin(wp.z*1.33),.31*sin(wp.x*1.64));
    float track12=texture2D(pattern,sodUV12*.00246).r;
    float sod12=texture2D(pattern,sodUV12*.01682).r;
    float ground12=texture2D(pattern,sodUV12*.073).r;
    float wear12=smoothstep(.54,.791,.54*track12+.27*sod12+.19*ground12);
    vec2 turf13=mat2(.768,.64,-.64,.768)*sodUV12;
    float damp13=texture2D(pattern,turf13*.000672).r;
    float straw13=texture2D(pattern,turf13*vec2(.062,.017)+.003*sod12).r;
    diffuseColor.rgb*=mix(vec3(.83,.91,.976),vec3(1.07,1.01,.94),damp13);
    diffuseColor.rgb+=vec3(.033,.021,.006)*smoothstep(.61,.94,straw13)*wear12;
    diffuseColor.rgb*=.843+.152*tufts11+.146*ground12;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.47,1.029,.803),wear12*.8);
    diffuseColor.rgb*=mix(vec3(.84,.916,.98),vec3(1.05,.99,.924),sod12);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.91,.89,.77),smoothstep(.0,.65,1.-contact));
    diffuseColor.rgb*=mix(vec3(.56,.76,.79),vec3(1.15,.98,.90),dry);
    diffuseColor.rgb*=mix(vec3(.95),weeds*vec3(1.79,2.02,2.8),.64)*(.87+.23*variation);
   `:surface==='wall'?`
    float drip=texture2D(pattern,panelPos*vec2(.006,.00031)).r;
    float wear=texture2D(pattern,panelPos*.00082).r;
    diffuseColor.rgb*=.82+.18*drip+.16*wear;
    diffuseColor.rgb*=1.-(.12+.19*drip)*(1.-smoothstep(.09,1.25,clearance))*(1.-norm.y);
    vec2 f=panelPos*vec2(3.2,5.8);
    vec2 seam=jointCoverage(f,vec2(.048,.063));
    float joint=seam.x+seam.y-seam.x*seam.y;
    diffuseColor.rgb*=1.-.21*joint;
    float depth7=length(cameraPosition-wp);
    float boundary7=1.-smoothstep(.04,.45,fwidth(f.x)+fwidth(f.y));
    float ceramic7=tileTone(pattern,f);
    float pleat7=texture2D(pattern,panelPos*vec2(.024,.00037)).r;
    float damp7=1.-smoothstep(.14,2.+2.31*wear,clearance);
    float shadow7=(1.-norm.y)*(1.-smoothstep(110.,290.,depth7));
    float stripe7=smoothstep(.54,.87,.39*wear+.34*pleat7+.27*drip);
    diffuseColor.rgb*=1.+shadow7*((ceramic7-.5)*.115*boundary7-.13*stripe7-.14*damp7);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.84,.86,.78),damp7*stripe7*shadow7);
    diffuseColor.rgb*=1.-shadow7*.097*(1.-clamp(wear,.0,1.));
    vec2 streak8=panelPos*vec2(.053,.0032);
    float mottling10=texture2D(pattern,panelPos*.0043).r;
    float runner10=texture2D(pattern,vec2(panelPos.x*.03,panelPos.y*.00041)+.00017*mottling10).r;
    float damp10=smoothstep(.49,.77,.48*mottling10+.52*runner10);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.77,.78,.727),damp10*shadow7*(.5+damp7*.55));
    float wallGroup11=texture2D(pattern,(floor(vec2(panelPos.x*.022,wp.y*.047))+.5)/512.).r;
    float warm11=texture2D(pattern,(floor(panelPos*vec2(.092,.086))+.5)/512.).r;
    float stain11=texture2D(pattern,vec2(panelPos.x*.021,wp.y*.0014)).r;
    float mineral11=smoothstep(.53,.79,(stain11*.55+drip*.28+wallGroup11*.17))*shadow7;
    diffuseColor.rgb*=mix(vec3(.864,.899,.932),vec3(1.061,1.015,.948),.64*wallGroup11+.36*warm11);
    diffuseColor.rgb*=1.-.24*mineral11*(.37+.63*damp7);
    float seam9=texture2D(pattern,panelPos*vec2(.31,.081)).r;
    diffuseColor.rgb*=1.+.124*(seam9-.5)*shadow7;
    float porous8=texture2D(pattern,streak8).r;
    float lanes8=texture2D(pattern,panelPos*vec2(.15,.047)).r;
    float rainmark8=smoothstep(.51,.87,.53*porous8+.27*pleat7+.20*wear);
    diffuseColor.rgb*=1.+shadow7*(.08*(lanes8-.5)-.143*rainmark8*(.63+damp7));
   `:''}
  `:''}
  ${glass?`vec3 I=normalize(wp-cameraPosition);vec3 r=reflect(I,normalize(cross(dFdx(wp),dFdy(wp))));

  ${k==='lake'?`
   float h=texture2D(pattern,wp.xz*.003+clock*vec2(.0009,.0004)).r-.5;
   float j=texture2D(pattern,wp.xz*.016+clock*vec2(-.001,.001)).r-.5;
   r=normalize(r+vec3(h*.08,h*.11+j*.12,j*.08));`:''}
  ${roomGlass.has(k)?'':`
  float mask=smoothstep(-.045,.19,r.y);
  vec3 reflection=clouds(r);
  diffuseColor.rgb=mix(diffuseColor.rgb,min(reflection,vec3(1.18)),mask*${k==='lake'?'.224':k==='libpane'?'.063':'.154'});

  diffuseColor.rgb*=.68+.35*smoothstep(-.1,.04,r.y);`}`:''}
  `)
  if(relief)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec2 grain=texture2D(fineNormal,${land?'panelPos*.5':'tileUV'}).xy*2.-1.;
   ${land?`
   vec2 secondGrain=texture2D(fineNormal,patchUV).xy*2.-1.;
   grain=mix(grain,mat2(.747,-.665,.665,.747)*secondGrain,variation);`:`
   grain=mix(grain,texture2D(fineNormal,secondary).xy*2.-1.,variation)+vec2(.073);`}
   vec3 du=norm.y>.56?vec3(grain.x,0.,grain.y):norm.x>norm.z?vec3(0.,grain.y,grain.x):vec3(grain.x,grain.y,0.);
   normal=normalize(normal+(mat3(viewMatrix)*du)*${land?'.48':'.36'});
  `);
  if(['gwalk','sidewalk','footpath'].includes(k)){
    s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     vec2 flagstone=wp.xz*vec2(1.23,1.91);
     vec2 grout=jointCoverage(flagstone+.5,vec2(.012));
     float seam=grout.x+grout.y-grout.x*grout.y;
     float value=tileTone(pattern,flagstone+.5);
     diffuseColor.rgb*=(.95+.08*value)*(1.-.033*seam);
     if(wp.x>479.&&wp.x<550.&&wp.z>134.&&wp.z<219.&&wp.y<10.32){
       vec2 local11=mat2(.677,.736,-.736,.677)*(wp.xz-vec2(511.,194.));
       vec2 bricks11=local11*vec2(3.27,6.38);
       bricks11.x+=.5*mod(floor(bricks11.y),2.);
       vec2 edge11=abs(fract(bricks11)-.5);
       vec2 footprint11=fwidth(bricks11);
       vec2 gap11=smoothstep(vec2(.478)-footprint11*.64,vec2(.49)+footprint11*.32,edge11);
       float mix11=texture2D(pattern,(floor(bricks11)+.5)/512.).r;
       float bright11=abs(local11.y+.365);
       vec3 tint11=mix(vec3(.694,.461,.418),vec3(.84,.799,.74),smoothstep(.12,.94,mix11));
       if(bright11<.198&&abs(local11.x)<10.&&wp.x>504.)tint11=vec3(1.18,.829,.427)*(.94+.071*cos(local11.y*149.));
       diffuseColor.rgb*=mix(vec3(1.),tint11,.86)*(1.-.42*max(gap11.x,gap11.y)*(1.-smoothstep(.05,.59,length(footprint11))));
     }`);
   }
   if(k==='stone')s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    if(wp.x>170. && wp.x<214. && wp.z< -412. && wp.z> -451. && wp.y<12.43){
      vec2 local8=mat2(.789,-.614,.614,.789)*(wp.xz-vec2(185.,-430.));
      vec2 tc=local8*6.35;
      if(abs(local8.y)<.56&&abs(local8.x)<6.4){tc=local8*1.45;diffuseColor.rgb*=vec3(.76,.73,.71);}
      vec2 pad=abs(fract(tc)-.5);
      vec2 aa=max(fwidth(tc),vec2(.002));
      vec2 grout6=1.-smoothstep(vec2(.019),vec2(.019)+aa,pad);
      float d6=texture2D(pattern,(floor(tc)+.5)/512.).r;
      diffuseColor.rgb*=(.77+.42*d6)*(1.-.82*max(grout6.x,grout6.y)*(1.-smoothstep(.1,.6,length(aa))));
    }`);
   if(k==='street')s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    if(wp.z>173. && wp.z<353. && wp.x>267. && wp.x<522. && length(wp.xz-vec2(444.,132.))>77.){
        vec2 pt8=wp.xz-vec2(444.,132.);
        float dist8=length(pt8);
        vec2 lane8=vec2(dist8,atan(pt8.x,pt8.y)*132.);
        if(wp.x>445. && wp.x<467. && wp.z>214. && (wp.z<258.7 || wp.z>264.))lane8=vec2(wp.x-.065*wp.z,wp.z+.065*wp.x);
        vec2 t8=lane8/vec2(3.14,4.78);
        vec2 dd8=max(fwidth(t8),vec2(.00001));
        vec2 joints8=1.-smoothstep(vec2(.0012),vec2(.0012)+dd8,abs(fract(t8+.5)-.5));
        float tile8=texture2D(pattern,(floor(t8)+.5)/512.).r;
        float broad8=texture2D(pattern,wp.xz*.0049).r;
        float marks8=texture2D(pattern,lane8*vec2(.046,.0031)).r;
        float groove8=sin(lane8.y*238.)*(1.-smoothstep(.003,.019,fwidth(lane8.y)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.146,.145,.14),.38)*vec3(2.05,2.012,1.978)*(.748+.17*tile8+.178*broad8+.128*marks8+.044*groove8);
        float fleck11=texture2D(pattern,wp.xz*.221).r;
        float repair11=texture2D(pattern,wp.xz*.0011).r;
        float scuff11=texture2D(pattern,lane8*vec2(.0081,.0004)).r;
        diffuseColor.rgb*=.7+.235*repair11+.22*scuff11+.127*fleck11;
        float wear8=smoothstep(.22,.75,texture2D(pattern,wp.xz*.016).r);
        float road8=abs(129.6-dist8);
        float shoulder8=(1.-smoothstep(0.,.76,abs(road8-2.27)))*smoothstep(455.,464.,wp.x)*(1.-smoothstep(486.,496.,wp.x));
        diffuseColor.rgb*=1.-.33*max(joints8.x,joints8.y)*(1.-smoothstep(.008,.065,length(dd8)))-.27*wear8*shoulder8;
      }else if(wp.z>-190. && wp.z<315. && wp.x>50. && wp.x<571.){
      vec2 cut6=wp.xz;
      if (wp.x>354. && wp.z>45.) {
       vec2 radial=wp.xz-vec2(442.,132.);
       cut6=vec2(length(radial),atan(radial.y,radial.x)*82.);
      } else cut6=wp.z>.389*wp.x-38.?mat2(.932,-.362,.362,.932)*wp.xz:mat2(.63,-.777,.777,.63)*wp.xz;
      vec2 tiling=cut6/vec2(4.1,5.32);
      float grime7=texture2D(pattern,cut6*vec2(.002,.034)).r;
      float pavement7=sin(153.*cut6.x)*.03*(1.-smoothstep(.007,.03,fwidth(cut6.x)));
      float track7=smoothstep(.48,.68,grime7)*smoothstep(.11,.38,abs(fract(tiling.y)-.5));
      diffuseColor.rgb*=1.+pavement7-.12*track7;
      vec2 margin=abs(fract(tiling+.5)-.5);
      vec2 dd=max(fwidth(tiling),vec2(.00001));
      vec2 seams=1.-smoothstep(vec2(.0013),vec2(.0013)+dd,margin);
      float patch6=texture2D(pattern,(floor(tiling+.5)+.5)/512.).r;
      float wear6=texture2D(pattern,wp.xz*.0081).r;
      diffuseColor.rgb*=vec3(1.13,1.113,1.092)*(.82+.22*patch6+.18*wear6)*(1.-.21*max(seams.x,seams.y)*(1.-smoothstep(.01,.06,length(dd))));
    }`);
   if(['grass','street','footpath','gwalk','sidewalk','road','lawn','stone','stonebase','hills','pave','tread','edging','curb'].includes(k)){
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 grid11=(wp.xz+vec2(570.,625.))/1200.;
     float cc11=texture2D(crown11,grid11).r*step(.0,min(min(grid11.x,grid11.y),1.-max(grid11.x,grid11.y)));
     float hi11=texture2D(pattern,wp.xz*.012+.000071*sin(clock*1.14+wp.z)).r;
     float med11=texture2D(pattern,wp.xz*.0035).r;
     float branch11=texture2D(pattern,wp.xz*.037+sin(clock*.79+wp.z*.63)*.00015).r;
     float patch11=smoothstep(.2,.79,hi11*.39+med11*.42+branch11*.19);
     outgoingLight*=1.-cc11*(.215+.42*patch11);
     outgoingLight+=vec3(.003,.006,.008)*cc11;
     outgoingLight*=mix(vec3(1.),vec3(.87,.957,1.03),cc11);
     #include <opaque_fragment>`);
   }
   if(k.startsWith('gym'))gymMaterial7(s,k);if(k==='lake')addWaterShader(s);
 if(['tnwall','tnlight','tnmetal','tnsign','tnrail','tnpave','tnsole','tnglass'].includes(k)){
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    float local5=smoothstep(8.95,7.66,wp.y);
    float pools=pow(.5+.5*cos(6.283185*(wp.z+295.5)/4.8333),1.55);
    float ao5=1.-.46*exp(-abs(wp.y-4.12)*3.)-.36*smoothstep(3.28,3.92,abs(wp.x-352.));
    vec3 room=diffuseColor.rgb*(.33+.24*pools+.16*smoothstep(4.2,7.5,wp.y))*max(.38,ao5)*vec3(1.04,1.02,.97);
    outgoingLight=mix(outgoingLight,room+.07*outgoingLight,local5);
    ${k==='tnlight'?'outgoingLight=vec3(2.4,2.3,2.1);':''}
    #include <opaque_fragment>`.replace('smoothstep(8.95,7.66,wp.y)','(1.-smoothstep(7.66,8.95,wp.y))'));
 }
 if(k==='bronze')willowBark(s);
 if(k.startsWith('wi10')&&k!=='wi10wood'){
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    float scatter10=.42+.58*texture2D(pattern,wp.xz*.07+wp.y*.16).r;
    // Small reflective facets used to flare as they crossed a pixel.
    outgoingLight=outgoingLight*(.59+.31*scatter10)+diffuseColor.rgb*.24*scatter10;
    #include <opaque_fragment>`);
 }
 if(['hedge5','hedge6','mlLeaf','mlLeaf2','mlLeaf3'].includes(k)){
    s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     vec2 hedgeUV=wp.xz+wp.y*vec2(.73,.39);
     float twig7=texture2D(pattern,hedgeUV*vec2(.137,.164)).r;
     float branch7=texture2D(pattern,hedgeUV*.013).r;
     diffuseColor.rgb*=vec3(.91,.96,.93)*(.31+.62*twig7+.48*branch7);
     diffuseColor.rgb*=.81+.33*smoothstep(.0,.9,abs(normalize(cross(dFdx(wp),dFdy(wp))).y));`);
   }
   if(k.startsWith('mglass'))addMuseumShader(s);
  if(roomGlass.has(k))facadeGlass(s,k);
  if(['rail5','fhrim','steel','tnrail','tnmetal','rail8','bridgepane'].includes(k))polishedEdges(s,k==='bridgepane');
  if(surface&&surface!=='wall'&&surface!=='roof')groundHeights(s);
  if(land||surface==='road'||surface==='stone'||hfDrivingSurfaces.has(k)||k==='safetyline')hfRoadShade(s);
  surfacePass(s,k,surface,land,glass);
  skylineFinish(s,k);
  sportsFinish(s,k);
  receiveCampusShadow(s);
  if((land||hfDrivingSurfaces.has(k))&&renderer.capabilities.isWebGL2)walkingLight.receive(s);
 };
 programKey(m);mat[k]=m;return m
}
let seed=281;function rnd(){return(seed=seed*16807%2147483647)/2147483647}
/* import foliage */
// Detail layers for nearby stands. Parent matrices come from the original grove,
// including its thinning pass, so the new branches never plant additional trees.
const woody7=[],lastStand7=new V(1e6,1e6,1e6);
let meadow7,lastTwigQuality=-1;
function standDetail7(k,rows,wm){
 let state=729+17*k;
 function rand(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}
 const a=[],uv=[],n=[],anchors=[],wood=limbSurface(true);
 function tapered(x,y,r,t,s){wood.tube([x,y],[r,t],s)}
 function fan(P,ang,sz,tilt){
  const F=new V(Math.cos(ang),0,Math.sin(ang)),Q=new V(-F.z,0,F.x);
  const up=F.clone().multiplyScalar(Math.cos(tilt));up.y=Math.sin(tilt);
  const stem=P.clone().addScaledVector(up,-.045*sz);
  stem.y-=.045*sz*(.14-.13*.5);
  const N=F.clone().multiplyScalar(.64);N.y=.77;
  const sprig=k===1?3:Math.floor(rand()*3);
  for(const [u,v] of [[-1,0],[1,0],[0,.5],[1,0],[1,1],[0,.5],[1,1],[-1,1],[0,.5],[-1,1],[-1,0],[0,.5]]){
   const p=stem.clone().addScaledVector(up,v*sz).addScaledVector(Q,u*sz*.43);
   p.y+=sz*v*(.14-.127*u*u-.13*v);
   const lean13=N.clone().addScaledVector(Q,u*.45).addScaledVector(F,.39*(v-.42)).normalize();
   a.push(...p.toArray());sprigUV(uv,sprig,.5+.5*u,v);n.push(...lean13.toArray());anchors.push(P.x,P.y,P.z,0)
  }
 }
 const pine=k===1;
 for(let i=0;i<13;i++){
  const angle=i*2.4+rand()*1.35;
  const height=(pine?.245:.231)+i*.0435+.027*rand();
  const arm=new V(Math.cos(angle),0,Math.sin(angle));
  const pivot=new V(0,height,0);
  const knot=pivot.clone().addScaledVector(arm,.044+rand()*.029);knot.y+=.074;
  knot.y+=(rand()-.5)*.059;
  const tip=knot.clone().addScaledVector(arm,pine?.033:.050+rand()*.043);tip.y+=.039+rand()*.075;
  tip.addScaledVector(new V(-arm.z,0,arm.x),.082*(rand()-.5));
  wood.tube([pivot,knot,tip],[.0058,.0038,.0023],5);
  for(let j=0;j<3;j++){
   const theta=angle+(j-1)*.77+(rand()-.5)*.34;
   const shoot=new V(Math.cos(theta),0,Math.sin(theta));
   const base=j===1?knot:tip;
   const end=base.clone().addScaledVector(shoot,.048+rand()*.048);end.y+=.034+rand()*.057;
   tapered(base,end,.0035,.0011,4);
   for(let z=0;z<4;z++){
    const tip10=end.clone().addScaledVector(new V(Math.cos(theta+z*1.48),rand()-.27,Math.sin(theta+z*1.48)),.019+.066*rand());
    tapered(end,tip10,.00184,.00039,3);
    fan(tip10,theta+z*1.49,.056+rand()*.058,-.79+rand()*2.19)
   }
  }
 }
 for(let i=0;i<6;i++){
  const a=i*1.047+rand()*.5,root=.029+.019*rand();
  tapered(new V(0,.018+rand()*.007,0),new V(.86*root*Math.cos(a),-.004,.86*root*Math.sin(a)),.009,.0018,6)
 }
 const leaves=new T.BufferGeometry();
 leaves.setAttribute('shoot',new T.Float32BufferAttribute(anchors,4));
 leaves.setAttribute('position',new T.Float32BufferAttribute(a,3));
 leaves.setAttribute('normal',new T.Float32BufferAttribute(n,3));
 leaves.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const reach={value:54},paint=canopyPaint(k,reach),twigBark=wm.clone();
 twigBark.defines={...twigBark.defines,LOCAL_TWIG:1};
 twigBark.onBeforeCompile=s=>{enhanceBark(s,reach);receiveCampusShadow(s)};
 const twigs=new T.InstancedMesh(crownFans7(leaves),paint,220);
 const branches=new T.InstancedMesh(wood.geometry(),twigBark,220);
 for(const obj of [twigs,branches]){
  obj.receiveShadow=true;obj.castShadow=false;obj.frustumCulled=false;obj.count=0;obj.visible=false;
  obj.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(obj)
 }
 branches.instanceMatrix=twigs.instanceMatrix;
 branches.instanceColor=new T.InstancedBufferAttribute(new Float32Array(220*3),3).setUsage(T.DynamicDrawUsage);
 const cells=new Map();
 for(const q of rows){
  const key=Math.floor(q.x/54)*256+Math.floor(q.z/54);
  if(!cells.has(key))cells.set(key,[]);
  cells.get(key).push(q)
 }
 woody7.push({twigs,branches,reach,cells,near:[],assigned:[]})
}
function blades7(){
 const g=new T.BufferGeometry(),v=[],c=[],ix=[];
 for(let i=0;i<16;i++){
  const a=6.283*i*.38197,w=.0023+.0011*(i%4),l=.043+Math.abs(Math.sin(i*2.35))*.068;
  const x=Math.cos(a),z=Math.sin(a),r=.015+.097*(.5+.5*Math.sin(i*4.1));
  const slant13=.39+.21*Math.sin(i*1.72);
   const root=[x*r,-.004,z*r],tip=[x*(r+l*slant13),l*(.91+Math.cos(i*4.3)*.1),z*(r+l*slant13)],mid=[x*(r+l*.117),l*.61,z*(r+l*.117)];
  function side(p,k){return [p[0]+z*k,p[1],p[2]-x*k]}
  const A=side(root,w),B=side(root,-w),C=side(mid,-w*.72),F=side(mid,w*.72);
  const k=v.length/3;v.push(...A,...B,...C,...F,...tip);ix.push(k,k+1,k+2,k,k+2,k+3,k+3,k+2,k+4);
  const low=[.24,.28,.18],upper=[.81,.94,.69],peak=[1.16+(i%4)*.135,1.29,.87];
  c.push(...low,...low,...upper,...upper,...peak)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();
 const m=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,color:0x758147,emissive:0x192412,emissiveIntensity:.22});
 m.onBeforeCompile=s=>{
  receiveCampusShadow(s);s.uniforms.windTime7=clock;
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;');
  s.vertexShader='uniform float windTime7;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec3 field7=instanceMatrix[3].xyz;
   float t7=sin(windTime7*1.6+field7.x*.9+field7.z*1.72);
   float gust13=sin(dot(field7.xz,vec2(.47,.251))-windTime7*1.919+sin(.39*field7.z+.62*windTime7));
   transformed.x+=position.y*position.y*2.55*(.63*t7+.5*gust13+.19*sin(windTime7*2.5+field7.x*2.4));
   transformed.z+=position.y*position.y*1.46*(.74*gust13-.42*t7);
   transformed.y*=1.-smoothstep(6.,11.75,distance(field7.xz,cameraPosition.xz));`);
  s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
   objectNormal=normalize(vec3(position.x*4.,1.,position.z*4.));`)
 };
 meadow7=new T.Group();
 const capacity=bladeSteps7*bladeSteps7;
 for(let k=0;k<(2*bladeRadius7+1)**2;k++){
  const mesh=new T.InstancedMesh(g,m,capacity);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*capacity),3).setUsage(T.DynamicDrawUsage);
  mesh.receiveShadow=true;mesh.boundingSphere=new T.Sphere();mesh.count=0;
  meadow7.add(mesh)
 }
 scene.add(meadow7);indexBladeRoads7()
}
// Reuse a fixed ring of meadow cells centred on the camera. A full 12 m
// margin is always resident, beyond the shader's 11.75 m fade. Crossing a
// boundary regenerates one strip without moving any existing world roots.
const bladeRoads7=new Map(),bladeSide7=4,bladeSteps7=bladeSide7*5,bladeRadius7=3;
let bladeCellX7=Infinity,bladeCellZ7=Infinity;
function bladeRoadKey7(ix,iz){return (ix+256)*1024+iz}
const bladeShore7=new Map();
function indexBladeRoads7(){
 // A horizontal ray only needs the lake edges crossing the tile's z interval.
 const outline=D.lakes[0];
 for(let i=0,j=outline.length-1;i<outline.length;j=i++){
  const [a,b]=outline[i],[c,d]=outline[j];
  for(let k=Math.floor(Math.min(b,d)/bladeSide7);k<=Math.floor(Math.max(b,d)/bladeSide7);k++){
   if(!bladeShore7.has(k))bladeShore7.set(k,[]);
   bladeShore7.get(k).push({a,b,c,d})
  }
 }
 for(const [points,width] of D.roads){
  const r=.5*width+.12;
  for(let j=1;j<points.length;j++){
   const [a,b]=points[j-1],[c,d]=points[j],m=c-a,n=d-b;
   const left=Math.min(a,c)-r,top=Math.min(b,d)-r,right=Math.max(a,c)+r,bottom=Math.max(b,d)+r;
   const seg={a,b,m,n,len:Math.max(.0001,m*m+n*n),r2:r*r,left,top,right,bottom};
   for(let i=Math.floor(left/24);i<=Math.floor(right/24);i++)for(let k=Math.floor(top/24);k<=Math.floor(bottom/24);k++){
    const id=bladeRoadKey7(i,k);
    let bucket=bladeRoads7.get(id);
    if(!bucket)bladeRoads7.set(id,bucket=[]);
    bucket.push(seg)
   }
  }
 }
}
function fillBladeCell7(mesh,ix,iz){
 const x0=ix*bladeSide7,z0=iz*bladeSide7,attr=mesh.instanceMatrix.array,rgb=mesh.instanceColor.array;
 const roads=bladeRoads7.get(bladeRoadKey7(Math.floor(x0/24),Math.floor(z0/24)));
 const shore=x0+bladeSide7>-8&&x0<182?bladeShore7.get(iz):null;
 let total=0,minY=Infinity,maxY=-Infinity;
 for(let X=ix*bladeSteps7;X<(ix+1)*bladeSteps7;X++)points:for(let Z=iz*bladeSteps7;Z<(iz+1)*bladeSteps7;Z++){
  let seed=Math.imul(X,31245323)^Math.imul(Z,92837291);
  seed=Math.imul(seed^(seed>>>15),2246822507);seed^=seed>>>13;
  if((seed&7)<1)continue;
  const x=X*.2+(seed&255)*.00076,z=Z*.2+((seed>>>8)&255)*.00076;
  if(roads)for(let k=0;k<roads.length;k++){
   const q=roads[k];
   if(x<q.left||x>q.right||z<q.top||z>q.bottom)continue;
   const dx=x-q.a,dz=z-q.b,t=clamp((dx*q.m+dz*q.n)/q.len,0,1);
   if((dx-q.m*t)**2+(dz-q.n*t)**2<q.r2)continue points
  }
  if(shore){
   let wet=false;
   for(let k=0;k<shore.length;k++){
    const e=shore[k];
    if((e.b>z)!==(e.d>z)&&x<(e.c-e.a)*(z-e.b)/(e.d-e.b)+e.a)wet=!wet
   }
   if(wet)continue
  }
  const u=(x+1000)/4,v=(z+1400)/4,i=Math.floor(u),j=Math.floor(v),fx=u-i,fz=v-j,id=j*601+i;
  const h=((1-fx-fz)*grid[id]+fx*grid[id+1]+fz*grid[id+601]+Math.min(fx,fz)*(grid[id]+grid[id+602]-grid[id+1]-grid[id+601]))*.01;
  minY=Math.min(minY,h);maxY=Math.max(maxY,h);
  const mult=(.52+((seed>>>16)&255)*.002)*(.93+.13*Math.sin(x*1.71+z*.5));
  const k=total*16,jc=total*3,cos=Math.cos(seed*.00015),sin=Math.sin(seed*.00015);
  // InstancedMesh starts with identity transforms. All untouched terms stay fixed.
  attr[k]=attr[k+10]=cos;attr[k+2]=-sin;attr[k+8]=sin;
  attr[k+5]=mult*(.78+.65*Math.abs(Math.sin(x*.92+.3*Math.cos(1.3*z)+z*.55)));
  attr[k+12]=x;attr[k+13]=h-.003;attr[k+14]=z;
  const l=.62+.104*Math.sin(x*.42+z*.31)+.12*Math.cos(x*.785-z*.359)+.33*((seed>>>24)&255)*.00392;
  rgb[jc]=l*(.78+.29*((seed>>>13)&31)/31);rgb[jc+1]=l*.963;rgb[jc+2]=l*(.86+.26*((seed>>>19)&31)/31);
  total++
 }
 mesh.count=total;mesh.visible=total>0;
 if(!total)return;
 const r=bladeSide7*.5+.22,ry=(maxY-minY)*.5+.26;
 mesh.boundingSphere.center.set(x0+bladeSide7*.5,(maxY+minY)*.5,z0+bladeSide7*.5);
 mesh.boundingSphere.radius=Math.sqrt(2*r*r+ry*ry);
 for(const a of [mesh.instanceMatrix,mesh.instanceColor]){
  a.clearUpdateRanges();a.addUpdateRange(0,total*a.itemSize);a.needsUpdate=true
 }
}
function updateBlades7(){
 const p=camera.position;
 if(p.y-level(p.x,p.z)>=8||p.x<=-940||p.x>=1350||p.z<=-1350||p.z>=740){
  if(meadow7)meadow7.visible=false;
  return
 }
 if(!meadow7)blades7();
 meadow7.visible=true;
 const ix=Math.floor(p.x/bladeSide7),iz=Math.floor(p.z/bladeSide7);
 if(ix!==bladeCellX7||iz!==bladeCellZ7){
  const n=2*bladeRadius7+1;
  for(let i=ix-bladeRadius7;i<=ix+bladeRadius7;i++)for(let j=iz-bladeRadius7;j<=iz+bladeRadius7;j++){
   if(Math.abs(i-bladeCellX7)<=bladeRadius7&&Math.abs(j-bladeCellZ7)<=bladeRadius7)continue;
   fillBladeCell7(meadow7.children[((i%n+n)%n)*n+(j%n+n)%n],i,j)
  }
  bladeCellX7=ix;bladeCellZ7=iz
 }
 // Skip cells where every root is already beyond the grass shader's fade.
 for(const mesh of meadow7.children){
  if(!mesh.count)continue;
  const c=mesh.boundingSphere.center;
  const x=Math.max(0,Math.abs(p.x-c.x)-bladeSide7*.5),z=Math.max(0,Math.abs(p.z-c.z)-bladeSide7*.5);
  mesh.visible=x*x+z*z<11.77*11.77
 }
}
const branchMat7=new T.Matrix4(),branchTint7=new T.Color();
function updateNature7(){
 updateBlades7();
 const eye=camera.position,level=studioOpen||shotInProgress||frozen?2:quality;
 if(lastTwigQuality===level&&eye.distanceToSquared(lastStand7)<.01)return;
 lastStand7.copy(eye);lastTwigQuality=level;
 const cx=Math.floor(eye.x/54),cz=Math.floor(eye.z/54);
 for(const {twigs,branches,near,cells,assigned,reach} of woody7){
  near.length=0;
  for(let x=cx-1;x<=cx+1;x++)for(let z=cz-1;z<=cz+1;z++){
   const rows=cells.get(x*256+z);
   if(!rows)continue;
   for(const q of rows){
    const d=(q.x-eye.x)**2+(q.y-eye.y)**2+(q.z-eye.z)**2;
    if(d<54**2){q.dist=d;near.push(q)}
   }
  }
  // The next excluded distance is continuous even when two trees swap
  // rank. Fade to zero before that boundary, leaving room for eye motion
  // between updates. Only the small local pool ever needs sorting.
  const limit=level===0?16:220;
  if(near.length>limit)near.sort((a,b)=>a.dist-b.dist);
  reach.value=Math.max(.1,(near.length>limit?Math.sqrt(near[limit].dist):54)-.25);
  const n=Math.min(limit,near.length);
  let dirty=false;
  twigs.visible=branches.visible=n>0;twigs.count=branches.count=n;
  for(let j=0;j<n;j++){
   if(assigned[j]===near[j])continue;
   assigned[j]=near[j];dirty=true;
   const {source,stem,i}=near[j];
   source.getMatrixAt(i,branchMat7);source.getColorAt(i,branchTint7);
   twigs.setMatrixAt(j,branchMat7);twigs.setColorAt(j,branchTint7.multiplyScalar(.86));
   stem.getColorAt(i,branchTint7);branches.setColorAt(j,branchTint7)
  }
  if(dirty)for(const a of [twigs.instanceMatrix,twigs.instanceColor,branches.instanceColor]){
   a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true
  }
 }
}

function grove(){
 const tmp=new T.Object3D(),color=new T.Color();

 // Keep the recorded limewash on each trunk instead of overlaying a
 // second cylinder that can drift away from a tapered or tilted tree.
 const washed=new Set(D.washed.map(i=>D.trees[i]));
 for(const tree of D.trees){
  const [x,,z,h,kind]=tree;
  if(kind===0&&h>5&&z>-19&&z<125&&x>183&&x<382)washed.add(tree)
 }
 for(let k=0;k<5;k++){
  const list=groveRows.filter(t=>t[4]===k);
  if(!list.length)continue;
  const [geo,bark]=crownGeometry(k);
  const m=canopyPaint(k);
  const wm=new T.MeshLambertMaterial({side:T.DoubleSide});
  wm.onBeforeCompile=s=>{enhanceBark(s);receiveCampusShadow(s)};
  // Retain the original neighbourhood order of the seeded colours.
  const near7=[],stands=new Map();
  for(const tree of list){
   const id=Math.floor(tree[0]/320)+':'+Math.floor(tree[2]/320);
   if(!stands.has(id))stands.set(id,[]);
   stands.get(id).push(tree)
  }
  const batch=[];
  for(const items of stands.values())for(const t of items)batch.push([t,rnd(),rnd(),rnd(),rnd()]);
  {
   const a=new T.InstancedMesh(geo,m,batch.length),wood=new T.InstancedMesh(bark,wm,batch.length);
   batch.forEach(([tree,width,depth,brightness,tint],i)=>{
    const [x,y,z,h,kind,r]=tree;
    wood.setColorAt(i,color.setHex(washed.has(tree)?0xe1dfd3:0x67583e));
    const w=.77+width*.41;
    tmp.rotation.y=r;tmp.position.set(x,y-.075,z);tmp.scale.set(h*w*(.93+.16*Math.sin(x*.131+z*.1)),h*(.973+.032*Math.cos(x)),h*(.814+depth*.356));tmp.updateMatrix();
    a.setMatrixAt(i,tmp.matrix);wood.setMatrixAt(i,tmp.matrix);
    if(h>4.5&&x> -565&&x<940&&z> -1170&&z<551)near7.push({x,y:tmp.position.y+4,z,source:a,stem:wood,i,dist:0});
    const b=.566+brightness*.452,t=tint-.448+.186*Math.cos(x*.16+z*.21);
    const grove12=.5+.5*Math.sin(x*.081+.57*Math.sin(z*.19)+z*.047);
    a.setColorAt(i,color.setRGB(b*(.91+t*.396+grove12*.18),b*(.89+.087*grove12),b*(1.068-t*.275)));
   });
   registerStand(a,wood,k)
  }

  if(near7.length)standDetail7(k,near7,wm);foliage.push(m);
 }
}
function soilOcclusion(){
 const c=document.createElement('canvas');c.width=c.height=2048;
 const g=c.getContext('2d');
 g.fillStyle='white';g.fillRect(0,0,2048,2048);
 g.setTransform(2048/2400,0,0,-2048/2400,1000*2048/2400,1000*2048/2400);
 g.fillStyle='#858585';g.strokeStyle='#bcbcbc';g.lineWidth=3;
 for(const pg of D.blocks){
   g.beginPath();for(const [x,z]of pg)g.lineTo(x,z);g.closePath();
   for(const [w,col] of [[10,'#eeeeee'],[5,'#d7d7d7'],[2,'#b1b1b1']]){
    g.lineWidth=w;g.strokeStyle=col;g.stroke()
   }
   g.fill();
 }
 const stamp=document.createElement('canvas');stamp.width=stamp.height=48;
 const ctx=stamp.getContext('2d'),fade=ctx.createRadialGradient(24,24,0,24,24,24);
 fade.addColorStop(0,'rgba(0,0,0,.65)');fade.addColorStop(.25,'rgba(0,0,0,.39)');fade.addColorStop(1,'rgba(0,0,0,0)');
 ctx.fillStyle=fade;ctx.fillRect(0,0,48,48);
 for(const [x,y,z,h,k] of groveRows){let r=h*(k===1?.35:.49);g.drawImage(stamp,x-r,z-r,2*r,2*r);
   const root=Math.min(1.95,h*.19);g.drawImage(stamp,x-root,z-root,2*root,2*root)}
 const map=new T.CanvasTexture(c);return map
}

const [autos11,cycles11,walkers11]=embeddedJSON("layout");
let run11;
const trafficCells11=new Map();
for(const fleet of [autos11,cycles11]){
 const car=fleet===autos11;
 for(const [x,,z,t] of fleet){
  const row={x,z,c:Math.cos(t),s:Math.sin(t),halfLength:car?2.22:.86,halfWidth:car?.97:.32};
  indexCollision(trafficCells11,x-4,x+4,z-4,z+4,row)
 }
}
function trafficStop11(x,z){
 if(mode==='fly')return false;
 const rows=trafficCells11.get(collisionCell(x,z));
 if(!rows)return false;
 const ext=mode==='drive'?.78:.09;
 for(let k=0;k<rows.length;k++){
  const q=rows[k],i=x-q.x,j=z-q.z;
  if(Math.abs(i)>4||Math.abs(j)>4)continue;
  if(Math.abs(i*q.c+j*q.s)<q.halfLength+ext&&Math.abs(j*q.c-i*q.s)<q.halfWidth+ext)return true
 }
 return false
}
function street11(){
 const tau=Math.PI*2,Q=T.Quaternion,M=T.Matrix4,C=T.Color,Y=new V(0,1,0),Z=new V(0,0,1);
 const base=new M(),mx=new M(),a=new V(),b=new V(),c=new V(),tint=new C(),rot=new Q(),sc=new V();
 const matte=new T.MeshStandardMaterial({roughness:.78}),metal=new T.MeshStandardMaterial({roughness:.29,metalness:.26}),
 lacquer=new T.MeshStandardMaterial({roughness:.19,metalness:.19}),pane=new T.MeshStandardMaterial({roughness:.17,metalness:.22});
 roadsideFinish(lacquer,false);roadsideFinish(pane,true);
 metal.onBeforeCompile=s=>{Object.assign(s.uniforms,skyUniforms);polishedEdges(s,false);receiveCampusShadow(s)};
 let cv=document.createElement('canvas');cv.width=cv.height=96;
 let ctx=cv.getContext('2d'),gn=ctx.createRadialGradient(48,48,0,48,48,48);
 gn.addColorStop(0,'rgba(20,16,13,.77)');gn.addColorStop(.62,'rgba(16,11,9,.58)');gn.addColorStop(1,'rgba(12,11,9,0)');ctx.fillStyle=gn;ctx.fillRect(0,0,96,96);
 const dark=new T.MeshBasicMaterial({transparent:true,opacity:.66,depthWrite:false,side:T.DoubleSide,map:new T.CanvasTexture(cv),polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3});
 const shadow=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 const ball=new T.SphereGeometry(.5,10,8),block=new T.BoxGeometry(1,1,1),pipe=new T.CylinderGeometry(.5,.5,1,8),rim=new T.CylinderGeometry(.5,.5,1,24).rotateX(Math.PI*.5),
 tire=new T.TorusGeometry(.29,.055,8,24),wheel=new T.TorusGeometry(.31,.021,8,48),hub=new T.TorusGeometry(.278,.012,6,40);
 let bank=new Map(),moving=false;
 // Store the original instance transforms once. Distant cars still have their
 // shell, glazing, a contact shadow and a solid wheel at each corner. Reuse
 // the same buffers until a vehicle crosses a distance band.
 const fleet=[],batches=[];
 let parked,fineOnly=false;
 function park(x,y,z,cycle){
  fineOnly=false;
  parked={x,y,z,cycle,tier:-1};fleet.push(parked)
 }
 function rememberBatch(o,v){
  let current;
  const spans=[];
  for(let i=0;i<v.queue.length;i++){
   const [matrix,,owner,extra]=v.queue[i];
   const g=v.g,bodywork=g===body||g===canopy||g===top||g===shadow;
   // Leave one substantial cylinder at each corner in place of rim details.
   const wheel=g===rim&&matrix.getMaxScaleOnAxis()>.63;
   const silhouette=owner.cycle?!extra:bodywork||wheel;
   if(!current||current.owner!==owner||current.keep!==silhouette){
    current={owner,keep:silhouette,start:i,end:i};spans.push(current)
   }
   current.end=i+1
  }
  batches.push({o,spans,matrix:o.instanceMatrix.array.slice(),color:o.instanceColor.array.slice()})
 }
 function updateParking(){
  const p=camera.position;
  const scale=quality===0?.53:quality===2?1.21:.87;
  const zoom=Math.max(1,Math.abs(camera.projectionMatrix.elements[5])*.56);
  let dirty=false;
  for(const car of fleet){
   const d=Math.hypot(car.x-p.x,car.y-p.y,car.z-p.z)/zoom;
   const full=scale*(car.cycle?39:105),far=scale*(car.cycle?134:544);
   const tier=d<=full+(car.tier===0?8:0)?0:d<=far+(car.tier===1?10:0)?1:2;
   if(car.tier!==tier){car.tier=tier;dirty=true}
  }
  if(!dirty)return;
  for(const {o,spans,matrix,color} of batches){
   let n=0;
   for(const {owner,keep,start,end} of spans){
    if(owner.tier===2||owner.tier===1&&!keep)continue;
    for(let i=start*16,j=n*16;i<end*16;)o.instanceMatrix.array[j++]=matrix[i++];
    for(let i=start*3,j=n*3;i<end*3;)o.instanceColor.array[j++]=color[i++];
    n+=end-start
   }
   o.visible=n>0;o.count=n;
   if(n){markInstances(o.instanceMatrix,n);markInstances(o.instanceColor,n)}
  }
 }

 function item(g,mat,col,p,q,scale){
  // Each animated geometry has one material. Avoid a string per body part.
  const key=moving?g:g.id+':'+mat.id;
  let set=bank.get(key);if(!set){set={g,mat,n:0,queue:[]};bank.set(key,set)}
  mx.compose(p,q,scale).premultiply(base);
  if(!set.o)set.queue.push([mx.clone(),col,parked,fineOnly]);
  else{
   const i=set.n++;set.o.setMatrixAt(i,mx);
   if(set.colors[i]!==col){
    set.colors[i]=col;set.o.setColorAt(i,tint.setHex(col));set.dirty=true
   }
  }
 }
 function markInstances(attr,n){
  // If several updates precede a draw, preserve the longest pending prefix.
  const count=n*attr.itemSize,pending=attr.updateRanges[0];
  if(pending)pending.count=Math.max(pending.count,count);
  else attr.addUpdateRange(0,count);
  attr.needsUpdate=true
 }
 function seal(){
  for(let v of bank.values()){
   if(!v.o){
    const m=v.o=new T.InstancedMesh(v.g,v.mat,moving?Math.max(256,v.queue.length+4):v.queue.length);m.frustumCulled=false;
    if(moving){m.instanceMatrix.setUsage(T.DynamicDrawUsage);v.colors=new Uint32Array(m.count)}
    m.castShadow=!moving&&v.mat!==dark;m.receiveShadow=v.mat!==dark;
    if(moving&&v.mat!==dark)walkingLight.attach(m);
    v.queue.forEach(([mat,col],j)=>{
     m.setMatrixAt(j,mat);m.setColorAt(j,tint.setHex(col));if(moving)v.colors[j]=col
    });
    if(!moving)rememberBatch(m,v);
    m.count=v.queue.length;v.queue.length=0;scene.add(m)
   }else{
    v.o.count=v.n;v.o.visible=v.n>0;
    if(v.n)markInstances(v.o.instanceMatrix,v.n);
    if(v.dirty){markInstances(v.o.instanceColor,v.n);v.dirty=false}
    v.n=0
   }
  }
 }
 function piece(g,col,x,y,z,w,h,d,m=matte,r=0){
  // The contact plane has already rotated out of XY and now spans XZ.
  item(g,m,col,a.set(x,y,z),rot.setFromAxisAngle(Z,r),g===shadow?sc.set(w,d,h):sc.set(w,h,d))
 }
 function rod(col,A,B,w,m=matte,g=pipe){
  a.fromArray(A);b.fromArray(B);c.subVectors(b,a);
  const length=c.length();rot.setFromUnitVectors(Y,c.normalize());
  item(g,m,col,a.lerp(b,.5),rot,sc.set(w,length,w))
 }
 function at(x,y,z,t,slope,k=1){
  base.makeRotationY(-t).multiply(mx.makeRotationZ(Math.atan(slope))).scale(sc.set(k,k,k)).setPosition(x,y,z)
 }
 const {body,canopy,top}=saloonSections(),plates=fleetPlates();
 const rimBand=new T.TorusGeometry(.225,.008,6,32);
 const paints=[0xebece9,0xbcc1c7,0xffffff,0x252930,0x465462,0xf2f1ef,0x24252c,0x697b89,0x8d2825,0xd9ddd9];
 const black=0x1a1c20,silver=0xa0a5a6;
 for(const [x,y,z,t,m,k,wheelY]of autos11){
  park(x,y,z,false);at(x,y,z,t,m,.91+k*.082);
  const col=paints[Math.floor(k*paints.length)%paints.length];
  piece(shadow,0x555451,0,.014,0,6.26,3.16,1,dark);
  piece(block,0x18191b,0,.209,0,3.92,.098,1.572);
  piece(body,col,0,0,0,1,1,1,lacquer);
  piece(canopy,0x141d26,0,0,0,1,1,1,pane);
  piece(top,col,0,0,0,1,1,1,lacquer);
  piece(block,black,2.169,.436,0,.087,.231,1.035);
  piece(block,black,2.151,.255,0,.074,.097,1.487);
  piece(block,0x25282a,-2.126,.245,0,.133,.115,1.576);
  piece(block,0x171d20,-2.178,.498,0,.021,.194,.56);
  for(let j=0;j<5;j++)piece(block,0x49515a,2.217,.349+j*.043,0,.012,.013,1.02,metal);
  rod(silver,[2.19,.557,-.507],[2.19,.557,.507],.014,metal);
  rod(0x52151b,[-2.176,.709,-.69],[-2.176,.709,.69],.049);
  rod(0xde3429,[-2.195,.715,-.69],[-2.195,.715,.69],.013);
  rod(silver,[-2.189,.363,-.62],[-2.189,.363,.62],.011,metal);
  piece(plates.front,0xffffff,2.228,.457,0,1,.126,.443,plates.surface);
  piece(plates.rear,0xffffff,-2.194,.506,0,1,.126,.443,plates.surface);
  for(const s of [-1,1]){
   // Projector housing and two internal elements, rear lens and lower vent.
   piece(ball,black,2.133,.608,.57*s,.155,.107,.457);
   piece(ball,0x9cb2c4,2.167,.613,.561*s,.115,.075,.398,metal);
   for(const dist of [.484,.596])piece(ball,0xebf1f4,2.219,.611,dist*s,.028,.041,.068,metal);
   rod(0xd1dfe4,[2.22,.638,.437*s],[2.197,.642,.728*s],.015);
   piece(ball,black,2.151,.375,.637*s,.102,.154,.194);
   rod(silver,[2.195,.385,.599*s],[2.195,.385,.685*s],.012,metal);
   piece(ball,0x490c10,-2.146,.72,.586*s,.123,.123,.461);
   piece(ball,0xa51613,-2.165,.73,.588*s,.134,.092,.415,lacquer);
   rod(0xe43121,[-2.229,.731,.498*s],[-2.215,.74,.731*s],.026);
   rod(0x9d1611,[-2.197,.296,.502*s],[-2.197,.296,.719*s],.028);
   piece(ball,black,-2.198,.253,.549*s,.075,.078,.181);
   // Pillars follow the tilted side glazing. The shader seals the B post.
   rod(black,[.767,.94,.785*s],[.797,.995,.948*s],.049);
   piece(ball,black,.785,1.018,.949*s,.247,.094,.231);
   piece(ball,col,.812,1.049,.945*s,.22,.081,.222,lacquer);
   piece(ball,0xa4b2bb,.696,1.031,.948*s,.022,.078,.171,metal);
   piece(block,black,0,.244,.898*s,2.356,.069,.046);
   rod(silver,[-1.615,.946,.812*s],[1.252,.861,.792*s],.015,metal);
   rod(black,[-1.617,.958,.821*s],[1.256,.874,.803*s],.024);
   rod(col,[.435,1.383,.665*s],[1.289,.857,.804*s],.065,lacquer);
   rod(col,[-1.61,.942,.814*s],[-.891,1.391,.668*s],.091,lacquer);
   rod(black,[-.223,.923,.818*s],[-.188,1.427,.683*s],.061);
   rod(silver,[-.898,1.411,.661*s],[.407,1.407,.665*s],.013,metal);
   for(let u of [-1.019,-.065]){
    piece(ball,0x161919,u,.796,s*.92,.177,.046,.023);
    piece(ball,silver,u,.801,s*.933,.163,.026,.023,metal);
    rod(0x28292d,[u-.137,.863,.919*s],[u-.104,u<-.5?.649:.295,.916*s],.008)
   }
   rod(black,[.975,.822,.92*s],[.934,.288,.909*s],.008);
   for(const u of [-1.413,1.397]){
    const j=.859*s,gg=wheelY[(s===1?2:0)+(u>0?1:0)],y=gg+.346;
    piece(shadow,0x171719,u,gg+.015,j,.91,.564,1,dark);
    piece(shadow,0x222221,u,gg+.009,j,.56,.37,1,dark);
    piece(rim,0x101112,u,y,j-.045*s,.71,.708,.251);
    piece(block,black,u,gg+.13,j-.213*s,.522,.193,.29);
    piece(tire,0x181719,u,y,j+.061*s,1,1,.88);
    piece(rim,0x323539,u,y,j+.09*s,.441,.441,.035);
    piece(rimBand,0xb6bfca,u,y,j+.119*s,1,1,1,metal);
    piece(rim,0xadb9c3,u,y,j+.125*s,.113,.113,.019,metal);
    piece(rim,black,u,y,j+.139*s,.068,.068,.01);
    const spokes=k>.45?5:7;
    for(let d=0;d<spokes;d++){
     const a=2*Math.PI*d/spokes;
     for(let f of [-1,1]){
      piece(block,silver,u+.124*Math.cos(a+f*.119),y+.124*Math.sin(a+f*.119),j+.119*s,.191,.02,.017,metal,a+f*.188)
     }
    }
    for(let i=0;i<12;i++){
     const a=Math.PI*i/12,b=Math.PI*(i+1)/12;
     rod(0x242729,[u+.38*Math.cos(a),y+.38*Math.sin(a),.928*s],[u+.38*Math.cos(b),y+.38*Math.sin(b),.928*s],.032)
    }
   }
  }
 }
 const cycle=twoWheelers({piece,rod,ball,block,rim,wheel,hub,shadow,dark,metal,lacquer},()=>{fineOnly=true});
 for(const [x,y,z,t,m,k,wheelY]of cycles11){
  const motor=x<0&&k>.16,scale=.92+.075*k;
  const fit=cyclePose(x,y,z,t,m,scale,motor?cycle.scooterTyre:cycle.bikeTyre,wheelY);
  park(x,y,z,true);at(x,fit.height,z,t,fit.slope,scale);
  cycle.build(motor,k,fit)
 }
 fineOnly=false;
 seal();bank=new Map();moving=true;
 // Tapered clothing profiles. All instances are animated in local skeletal coordinates.
 function cloth12(profile,n=16,wr=.02){
  const v=[],ix=[];
  for(let [y,w,d,x=0]of profile){
   for(let i=0;i<n;i++){
    let th=i/n*tau,f=1+wr*(.7*Math.sin(th*5+y*2.35)+.54*Math.sin(th*7-y*8)+.26*Math.sin(th*3+y*21));
    v.push(x+Math.cos(th)*w*f,y,Math.sin(th)*d*f);
   }
  }
  for(let j=1;j<profile.length;j++)for(let i=0;i<n;i++){
   let a=(j-1)*n+i,b=(j-1)*n+(i+1)%n;ix.push(a,a+n,b,b,a+n,b+n)
  }
  // Separate cap vertices keep the rim normals on sleeves and trouser
  // cuffs smooth without exposing an open tube at the moving shoulders.
  for(const j of [0,profile.length-1]){
   const start=v.length/3;
   for(let i=0;i<n;i++){
    const a=3*(j*n+i);v.push(v[a],v[a+1],v[a+2])
   }
   for(let i=1;i<n-1;i++){
    if(j)ix.push(start,start+i+1,start+i);else ix.push(start,start+i,start+i+1)
   }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(ix);geo.computeVertexNormals();return geo
 }
 const trunk12=cloth12([[-.014,.028,.048],[-.011,.132,.167],[.017,.133,.17],[.029,.125,.17],
  [.054,.14,.178],[.069,.14,.174],[.084,.134,.177],[.12,.138,.169],[.181,.127,.165],
  [.234,.122,.167,.004],[.312,.137,.176,.014],[.379,.135,.188,.011],[.427,.116,.214],
  [.455,.094,.212],[.479,.084,.177],[.499,.083,.132,.003],[.512,.077,.094,.006],
  [.519,.077,.09,.008],[.531,.076,.083,.008],[.536,.064,.071,.008]],28,.037);
 const collar12=new T.TorusGeometry(.074,.0065,9,36).rotateX(Math.PI*.5);
 const denim12=cloth12([[-.546,.36,.35],[-.454,.433,.4],[-.19,.486,.477],[.078,.538,.505],[.354,.569,.54],[.51,.522,.454],[.55,.12,.21]],14,.037);
 const calf12=cloth12([[-.527,.32,.37],[-.48,.42,.424],[-.42,.376,.39],[-.358,.418,.43],[-.286,.355,.38],[-.04,.41,.432],[.26,.445,.457],[.445,.421,.493],[.535,.455,.429]],14,.052);
 const sleeve12=cloth12([[-.547,.397,.413],[-.303,.443,.453],[-.23,.42,.448],[.175,.53,.487],[.444,.533,.528],[.589,.46,.44],[.665,.324,.302],[.689,.106,.085]],18,.042);
 const cuff12=cloth12([[-.58,.12,.18],[-.511,.296,.353],[-.38,.338,.393],[-.15,.371,.428],
  [.181,.443,.472],[.291,.445,.466],[.423,.408,.434],[.523,.401,.417],[.626,.19,.214]],16,.018);
 const jaw12=cloth12([[-.117,.033,.042,.051],[-.105,.057,.066,.031],[-.066,.085,.081,.014],[-.028,.098,.088,.006],[.016,.097,.086,.002],[.063,.093,.082],[.099,.069,.062],[.111,.011,.014]],24,0);
 const fringe12=cloth12([[-.048,.074,.078,-.028],[-.014,.104,.096,-.011],[.025,.109,.098,-.011],[.064,.092,.081,-.019],[.099,.042,.04,-.017],[.106,.012,.011,-.016]],20,.035);
 const bag12=cloth12([[-.216,.018,.056],[-.204,.087,.136],[-.181,.094,.158],[-.028,.105,.154],[.131,.091,.137],[.184,.064,.116],[.204,.014,.083]],16,.019);
 const foot12=cloth12([[-.046,.113,.045],[-.027,.132,.052],[.005,.127,.049],[.023,.095,.048,-.023],[.062,.062,.045,-.05]],14,.025);


 const sk=[0xd29970,0xe4af8b,0xba8260,0xedbc99],cloth=[0xe6e2d7,0x3e495c,0xf3eae4,0x223449,0x2f383b,0x8f4336,0x648797,0xede6d3,0xcbaf91,0x455b46,0xb9cada],pants=[0x24303b,0x29282c,0x617993,0x434144,0xaca599,0x303c50];
 // rod() copies both endpoints immediately. Reuse joint storage across limbs.
 const detailed=walkingDetails();
 const joints=Array.from({length:7},()=>[0,0,0]);
 function joint(i,x,y,z){
  const p=joints[i];p[0]=x;p[1]=y;p[2]=z;return p
 }
 function person(k,pts,tm,prepare){
  let f=k*1494,j=Math.floor(f);
  const height=.919+.118*k, stride=.67*height,v=(1.03+.39*(f-j)),L=pts.length-1;
  let ds=(k*37+Math.max(0,tm)*v)%(L*2),rev=ds>L,dist=rev?2*L-ds:ds;
  let id=Math.min(L-1,Math.floor(dist)),w=dist-id;
  const from=pts[id],to=pts[id+1];
  a.fromArray(from).lerp(b.fromArray(to),w);
  const range=pos.distanceToSquared(a);
  if(!moving||tm===-1||range<(quality===0?75:quality===1?134:157)**2){
   // Include both representations in the initial shader compilation.
   // This keeps the first nearby pedestrian from stalling a driving turn.
   const close=prepare||tm>=0&&range<(quality===2?28:quality===1?19:9)**2;
   if(tm>=0)walkingLight.observe(camera.position.distanceToSquared(a));
   const yaw=Math.atan2(to[2]-from[2],to[0]-from[0])+(rev?Math.PI:0);
   const g=Math.PI*ds/stride,s=Math.sin(g),co=Math.cos(g);
   let sx=a.x,sy=a.y,sz=a.z,sw=.019*s;
   at(sx,sy+.008,sz,yaw,0,height);
   const face=sk[j%4],shirt=cloth[(j+2)%cloth.length],tr=pants[(j*5+1)%pants.length],hair=j%3?0x231c1a:0x3b2820;
   let waist=.868+.03*co*co+.003*Math.sin(4*g);
   const roll13=.015*Math.sin(g+.23);
   piece(shadow,0xc6c4ba,0,.009,0,.84,.45,1,dark);
   const girth=.878+.16*(j%7)/6;
   piece(ball,tr,0,waist+.027,sw,.259,.179,.311);
   piece(trunk12,shirt,.012,waist,sw,girth,1,girth,detailed.cotton,-.028-.039*co);
   if(!close)piece(pipe,face,.044,waist+.55,sw,.095,.139,.113);
   if(close)piece(collar12,shirt,.036,waist+.533,sw,1.08,.92,1.1,detailed.cotton,-.049);
   let hy=waist+.661+.004*co,hx=.063+.007*co+.013*Math.sin(.18*g+j);
   if(close){
    const pitch=-.024-.039*co,wide=.938+.115*k;
    const hairStyle=detailed.hairstyles[j%3===0?1:0];
    const x=hx-.021;
    piece(detailed.face,face,x,hy,sw,1,1,wide,detailed.skin,pitch);
    for(let side of [-1,1]){
     piece(detailed.eyes,0xffffff,x+.06474*Math.cos(pitch),hy+.00041+.06474*Math.sin(pitch),sw+side*.03077*wide,1,1,wide,detailed.eyeMat,pitch)
    }
    piece(hairStyle,hair,x,hy,sw,1,1,wide,detailed.hairMat,pitch);
    if(j%3===0){
     piece(ball,hair,x-.094,hy-.021,sw,.082,.096,.089);
     piece(ball,hair,x-.113,hy-.079,sw,.073,.188,.072,matte,-.13-.07*s)
    }
    if(j%5===0){
     piece(ball,tr,x+.091,hy+.068,sw,.162,.014,.154,matte,-.095);
     piece(ball,tr,x-.007,hy+.087,sw,.215,.115,.176)
    }
   }else{
   piece(jaw12,face,hx,hy,sw,1,1,1,matte,-.03-.072*co);
   for(let v=-1;v<=1;v+=2){
    piece(ball,face,hx-.012,hy-.018,sw+v*.085,.034,.054,.024);
    piece(ball,0x48332b,hx+.093,hy+.002,sw+v*.034,.011,.007,.015);
    piece(ball,hair,hx+.091,hy+.021,sw+v*.036,.009,.006,.033);
   }
   piece(ball,0x854739,hx+.095,hy-.066,sw,.01,.006,.039);
   piece(ball,face,hx+.102,hy-.025,sw,.035,.051,.029);
   piece(fringe12,hair,hx,hy+.057,sw,1,1,1.016,matte,.21);
   piece(ball,hair,hx-.059,hy+.001,sw,.112,.196,.183);
   if(j%3===0){
    piece(ball,hair,hx-.133,hy-.05,sw,.085,.23,.113,matte,-.26);
    piece(ball,hair,hx-.095,hy+.011,sw,.103,.105,.115)
   }
   if(j%5===0)piece(ball,tr,hx+.094,hy+.076,sw,.216,.028,.202);
   }
   if(j%4!==2){
    const bc=cloth[(j+5)%cloth.length];
    piece(bag12,bc,-.151,waist+.304,sw,.913,.963,.931,matte,-.048);
    piece(ball,bc,-.224,waist+.242,sw,.099,.203,.276);
    piece(block,0x554a42,-.263,waist+.318,sw,.019,.016,.197);
    piece(block,0xddd8c8,-.244,waist+.415,sw,.009,.038,.071);
    if(close)piece(detailed.straps,bc,.012,waist,sw,girth,1,girth,detailed.cotton,-.028-.039*co)
   }
   for(let sign=-1;sign<=1;sign+=2){
    const z=sign*.091,phase=g+(sign<0?Math.PI:0),step=Math.sin(phase),lifter=Math.max(0,Math.cos(phase)),fx=Math.cos(phase)<0?.335*(1.-2.*Math.acos(step)/Math.PI):step*.335;
    const foot=joint(0,fx,.083+.125*lifter*lifter,z),hip=joint(1,0,waist,z+sw);
    const dy=waist-foot[1],bent=Math.sqrt(Math.max(0,.433*.433-(dy*dy+fx*fx)*.25));
    const knee=joint(2,fx*.5+bent,(waist+foot[1])*.5+bent*fx/dy,z+sw*.37);
    if(close&&lifter<.81)piece(shadow,0x6b6b6b,fx+.043,.006,z,.41-lifter*.1,.178-lifter*.041,1,dark);
    rod(tr,knee,hip,.165*girth,detailed.cotton,denim12);rod(tr,foot,knee,.149*girth,detailed.cotton,calf12);
    piece(ball,tr,knee[0],knee[1],knee[2],.132,.142,.132);
    piece(pipe,j%4===1?0x293038:0xedeae2,foot[0],foot[1]+.043,z,.093,.091,.092);

    const upper=j%4===0?0x292d36:j%7===0?0xa1674b:j%3===0?0xbdbcb8:0xe9e6d9;
    if(close){
     piece(detailed.trainer,upper,fx+.046,foot[1]-.031,z,1,1,1,detailed.leather,-lifter*.29)
    }else{
     piece(foot12,upper,fx+.046,foot[1]-.031,z,1,1,1,matte,-lifter*.29);
     piece(ball,0x89877e,fx+.046,foot[1]-.069,z,.241,.022,.097,matte,-lifter*.29)
    }
    const arc13=Math.sin(phase-.143),fore13=Math.sin(phase-.31),bias13=.9+.17*Math.sin(j*7.63);
    const shoulder=joint(0,.028-arc13*.026,waist+.437+roll13*sign,sign*(.112+.065*girth)+sw);
     const elbow=joint(1,-.022-arc13*.125*bias13,waist+.17+roll13*sign,sign*.221+sw);
     const hand=joint(2,.064-fore13*.229*bias13,waist-.046+.072*fore13*fore13-.034*fore13,sign*.209+sw);
    rod(shirt,elbow,shoulder,.116,detailed.cotton,sleeve12);
    if(j%3!==0)piece(pipe,shirt,elbow[0],elbow[1]+.003,elbow[2],.104,.027,.107,matte,.35*arc13);
    if(close){
     const wave=Math.atan2(hand[0]-elbow[0],elbow[1]-hand[1]);
     const wrist=joint(6,hand[0]-.032*Math.sin(wave),hand[1]+.032*Math.cos(wave),hand[2]);
     rod(j%3?face:shirt,wrist,elbow,j%3?.084:.11,matte,cuff12);
     piece(sign<0?detailed.left:detailed.right,face,hand[0],hand[1],hand[2],.88,.86,.88,matte,wave);
     if(j%7===3&&sign===-1)piece(pipe,0x2e3231,wrist[0],wrist[1]+.013,wrist[2],.081,.021,.089,matte,wave);
    }else{
     rod(j%3?face:shirt,hand,elbow,j%3?.084:.11,matte,cuff12);
     piece(ball,face,hand[0],hand[1],hand[2],.073,.111,.081)
    }
    if(j%4!==2&&!close){
     const str=cloth[(j+5)%cloth.length];
     const top=joint(3,.058,waist+.495,sign*.152+sw),front=joint(4,.142,waist+.33,sign*.113+sw);
     rod(str,joint(5,-.121,waist+.436,sign*.128+sw),top,.036);
     rod(str,top,front,.034);
     rod(str,front,joint(5,.063,waist+.214,sign*.17+sw),.029);
     rod(str,joints[5],joint(6,-.107,waist+.18,sign*.142+sw),.024)
    }
    if(j%6===1&&sign===1){
     const x=hand[0],y=hand[1]-.215,z=hand[2]+.029;
     piece(block,0xb99b71,x,y,z,.219,.235,.095);
     if(close){
      piece(block,0x614733,x,y+.118,z,.201,.002,.08);
      piece(block,0x8c704a,x,y-.101,z,.219,.007,.096);
      for(const d of [-1,1]){
       rod(0x77563d,joint(3,x+.072*d,y+.114,z+.026),joint(4,x+.021*d,y+.159,z-.018),.006);
       rod(0x77563d,joint(3,x+.072*d,y+.114,z-.039),joint(4,x+.021*d,y+.159,z-.018),.006)
      }
     }
    }
   }
  }
 }
 run11=tm=>{
  updateParking();walkingLight.begin();
  for(let i=0;i<walkers11.length;i++){const p=walkers11[i];person(p[2],p[1],tm,tm<0&&i<4)}
  seal()
 };
 run11(-1)
}



function vehicle(){
 // One moving body in metres. The front axle is at -Z and the tyres touch Y=0.
 car=new T.Group();car.name='Campus crossover';
 const satin=0xeeeeee,pearl=0xf7f6f4,rubber=0x171d22,steel=0x47525b,alloy=0xb4bec4,pane=0x26333c;
 const coat=[],glass=[],trim=[],front=[],stop=[],backUp=[],wheel=[],caliper=[],tau=2*Math.PI;
 const sides=[-1,1],arcs=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
 // Index each ribbon separately: continuous reflections on formed panels,
 // hard edges at gaskets, lamp bezels and the folded shoulder of the doors.
 function ribbon(bank,rows,c,reverse=false){
  const points=rows.flat(),g=new T.BufferGeometry(),index=[],n=rows[0].length;
  for(let j=1;j<rows.length;j++)for(let i=1;i<n;i++){
   const a=(j-1)*n+i-1,b=a+n;
   if(reverse)index.push(a,a+1,b,b,a+1,b+1);else index.push(a,b,a+1,b,b+1,a+1)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));g.setIndex(index);g.computeVertexNormals();
  // Mirrored strips share a tangent plane on the hood and windscreen.
  if(bank===coat||bank===glass){
   const ns=g.attributes.normal;
   for(let i=0;i<points.length;i++){
    if(Math.abs(points[i][0])>.000001||Math.abs(ns.getX(i))>.42)continue;
    const y=ns.getY(i),z=ns.getZ(i),a=Math.hypot(y,z)||1;
    ns.setXYZ(i,0,y/a,z/a)
   }
  }
  bank.push([g,c])
 }
 function rod(bank,a,b,r,c){
  const p=new V(...a),q=new V(...b),d=q.clone().sub(p),m=p.lerp(q,.5);
  const g=new T.CylinderGeometry(r,r,d.length(),r>.015?12:r>.007?8:6).applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),d.normalize()));
  bank.push([g.translate(m.x,m.y,m.z),c])
 }
 function lens(bank,x,y,z,w,h,d,c){
  const radius=Math.max(w,h,d),n=radius>.13?28:radius>.041?18:radius>.016?12:8;
  bank.push([new T.SphereGeometry(1,n,n/2+1).scale(w,h,d).translate(x,y,z),c])
 }
 function panel(bank,points,c){
  ribbon(bank,[[points[0],points[1]],[points[3],points[2]]],c)
 }
 function batch(bank,name,roughness,metalness,reflection=0){
  const p=[],n=[],col=[],idx=[];
  for(const [g,c] of bank){
   const offset=p.length/3,color=new T.Color(c);
   for(const i of g.index.array)idx.push(offset+i);
   p.push(...g.attributes.position.array);n.push(...g.attributes.normal.array);
   for(let i=0;i<g.attributes.position.count;i++)col.push(color.r,color.g,color.b);
   g.dispose()
  }
  const g=new T.BufferGeometry();
  for(const [k,v] of [['position',p],['normal',n],['color',col]])g.setAttribute(k,new T.Float32BufferAttribute(v,3));
  g.setIndex(idx);
  const m=new T.MeshStandardMaterial({roughness,metalness,vertexColors:true,side:T.DoubleSide});
  if(reflection){
   m.customProgramCacheKey=()=>'drive-sky-'+reflection;
   m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,skyUniforms,{carSun:day10,carPower:power10});
    topUniforms(s);
    Object.assign(s.uniforms,{hfCarPose,bodyProbe:cabinProbe.map,priorProbe:cabinProbe.previous,probeBlend:cabinProbe.weight,probeFade:cabinProbe.fade,carWeather:weatherUniform});
    s.vertexShader='varying vec3 bodyLocal,bodyPanel,toCabin;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     bodyLocal=position;bodyPanel=normal;
     vec3 carEye=cameraPosition-modelMatrix[3].xyz;
     toCabin=position-vec3(dot(carEye,modelMatrix[0].xyz),dot(carEye,modelMatrix[1].xyz),dot(carEye,modelMatrix[2].xyz));`);
    s.fragmentShader=`uniform vec4 hfCarPose,carWeather; uniform samplerCube bodyProbe,priorProbe; uniform float probeBlend,probeFade,carPower;uniform vec3 carSun; varying vec3 bodyLocal,bodyPanel,toCabin;
    // Occupancy of one cushion along the transmitted cabin ray.
    float hfCushion(vec3 p,vec3 d,vec3 c,vec3 halfSize){
     vec3 o=(p-c)/halfSize,r=d/halfSize;
     float t=max(0.,-dot(o,r)/dot(r,r));
     vec3 x=o+t*r;
     vec3 sq=x*x;
     float dist=mix(dot(sq,vec3(1.)),max(max(sq.x,sq.y),sq.z),.49);
     return 1.-smoothstep(.78,1.14,dist);
    }
    `+skyGLSL+s.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 driveV=normalize(vViewPosition);
     vec3 driveR=inverseTransformDirection(reflect(-driveV,normal),viewMatrix);
     float driveF=1.-abs(dot(normal,driveV));
     // A faint meniscus distorts the reflected scene rather than its silhouette.
     vec3 bodyXYZ=bodyLocal;
     vec2 droplet=vec2(bodyXYZ.x*1.21+bodyXYZ.z,bodyXYZ.y*.83+bodyXYZ.x*.26-bodyXYZ.z*.17)*61.;
     vec2 tile=floor(droplet),offset=fract(droplet)-.5;
     vec3 rn=fract(vec3(tile.xyx)*vec3(.1031,.103,.0973));
     rn+=dot(rn,rn.yzx+33.33);rn=fract((rn.xxy+rn.yzz)*rn.zyx);
     offset+=(rn.xy-.5)*.49;
     float bead=(1.-smoothstep(.045,.2,length(offset)))*smoothstep(.61,.94,rn.z)*carWeather.x;
     bead*=1.-smoothstep(.28,1.15,max(fwidth(droplet.x),fwidth(droplet.y)));
     driveR=normalize(driveR+vec3(offset.x,offset.y,offset.x)*bead*1.35);
     vec3 driveSky=mix(vec3(.046,.071,.055),clouds(driveR),smoothstep(.03,.27,driveR.y));
     vec3 surf=cameraPosition+inverseTransformDirection(-driveV,viewMatrix)*length(vViewPosition);
     float hit=0.,leaves=0.;
     for(int j=1;j<=9;j++){
      float dist=float(j*j)*.81;
      vec3 q=surf+driveR*dist;
      vec2 h=topSample(q.xz);
      float solid=(1.-hit)*smoothstep(.0,1.85,h.x-q.y);
      hit+=solid;leaves+=solid*h.y;
     }
     driveSky=mix(driveSky,mix(vec3(.126,.134,.146),vec3(.036,.062,.026),leaves),hit*.86);
     driveSky*=mix(.54,1.,smoothstep(-.2,.08,driveR.y));
     vec3 localLight=textureCube(bodyProbe,driveR,.29).rgb;
     if(probeFade<1.)localLight=mix(textureCube(priorProbe,driveR,.29).rgb,localLight,probeFade);
     vec3 exterior=mix(driveSky*.68,localLight,probeBlend*.978);
     float roll=driveF*driveF;
     float glassPanel=step(.4,${reflection});
     vec3 cabin=mix(vec3(.011,.018,.024),vec3(.025,.038,.049),smoothstep(.96,1.57,bodyLocal.y));
     // Absorptive side glass has a darker rear quarter and a ceramic rim.
     // Compress the reflected daylight in linear space before tone mapping.
     float sideWin=smoothstep(.45,.71,abs(bodyPanel.x));
     float tailWin=(1.-sideWin)*step(1.31,bodyLocal.z);
     float storage=sideWin*smoothstep(.196,.279,bodyLocal.z);
     float angle=(.214+.388*roll+.117*max(0.,driveR.y))*(1.-.26*storage-.18*tailWin);
     // A neutral clear coat sits over the coloured metallic base. Keep the
     // lobe and the highlight in linear HDR until the final display transform.
     float clearF=.059+.83*pow(clamp(driveF,0.,1.),4.);
     float facingSun=clamp(dot(driveR,carSun),0.,1.);
     float sunSpot=carPower*smoothstep(.14,.56,dot(exterior,vec3(.2,.6,.2)))*
       (2.8*pow(facingSun,1590.)+.25*pow(facingSun,126.));
     float sheen=.106+.143*max(0.,driveR.y)+.089*carWeather.x;
     vec3 lacquer=exterior*(clearF+sheen)+vec3(1.,.89,.71)*sunSpot;
     vec3 coated=outgoingLight*(.91-.39*clearF)+lacquer;
     coated+=diffuseColor.rgb*exterior*(.26+.27*roll);
     vec3 reflected=exterior/(1.+.51*max(vec3(0.),exterior-.28));
     vec3 tint=cabin*(1.-.38*storage)+reflected*angle*vec3(.66,.86,.96)+outgoingLight*.106/(1.+outgoingLight*.97);
     if(glassPanel>.5){
      vec3 ray=normalize(toCabin);
      float shade=0.;
      for(int p=0;p<2;p++){
       float x=float(p)*.809-.4045;
       float nearHead=hfCushion(bodyLocal,ray,vec3(x,1.25,.043),vec3(.138,.104,.076));
       float nearSeat=hfCushion(bodyLocal,ray,vec3(x,.872,-.014),vec3(.248,.244,.132));
       float farHead=hfCushion(bodyLocal,ray,vec3(x,1.207,1.14),vec3(.149,.092,.082));
       float farSeat=hfCushion(bodyLocal,ray,vec3(x,.879,1.103),vec3(.358,.214,.127));
       shade=max(shade,max(max(nearHead,nearSeat),max(farHead,farSeat)));
      }
      float tr=(1.-driveF*driveF)*(1.-.37*storage-.23*tailWin);
      tint=mix(tint,tint*.84,shade*tr);
      tint+=vec3(.008,.011,.014)*(1.-shade)*tr*(1.-carWeather.y*.81);
     }
     float belt=.952+.032*bodyLocal.z;
     float dx=abs(bodyLocal.x);
     float rimZ=min(1.92-bodyLocal.z,bodyLocal.z-1.43);
     float ceramic=sideWin*(1.-smoothstep(.035,.046,bodyLocal.y-belt));
     ceramic+=tailWin*(1.-smoothstep(.034,.047,min(rimZ,.66+.166*(bodyLocal.z-1.43)-dx)));
     tint=mix(tint,vec3(.005,.009,.012)+reflected*.037,clamp(ceramic,0.,1.));
     // Thin heater traces disappear once the spacing approaches one pixel.
     float wire=(bodyLocal.y-1.121)*28.;
     float pxWire=max(.005,fwidth(wire));
     float trace=1.-smoothstep(.0,.026+pxWire,abs(fract(wire+.5)-.5));
     float strands=tailWin*trace*(1.-smoothstep(.23,.82,pxWire))*smoothstep(.049,.086,rimZ)*(1.-smoothstep(.589,.608,dx));
     tint=mix(tint,vec3(.072,.044,.024),strands*.32);
     outgoingLight=mix(coated,tint,glassPanel)+vec3(.048,.065,.077)*bead;
     outgoingLight*=mix(.32,1.,smoothstep(.13,1.04,surf.y-hfCarPose.y));
     #include <opaque_fragment>`);
   }
  }
  const o=new T.Mesh(g,m);o.name=name;o.receiveShadow=true;
  // Sun shadows in this scene are cached. A moving caster would leave a ghost.
  return o
 }
 const sections=[[-2.175,.68,.749],[-2.135,.785,.786],[-2.028,.862,.833],[-1.82,.895,.874],
  [-1.38,.91,.927],[-1.01,.904,.966],[-.35,.89,.985],[.63,.89,1.005],
  [1.38,.91,1.043],[1.86,.898,1.049],[2.035,.865,1.024],[2.14,.777,.98],[2.175,.67,.951]];
 function shape(z){
  const j=Math.max(1,sections.findIndex(s=>s[0]>=z)),a=sections[j-1],b=sections[j],u=(z-a[0])/(b[0]-a[0]);
  // Tangents in metres keep closely spaced end sections from pinching the
  // highlight at the fender. The original station dimensions are preserved.
  const prev=sections[Math.max(0,j-2)],next=sections[Math.min(sections.length-1,j+1)];
  const loft=i=>{
   const l=(b[i]-prev[i])/(b[0]-prev[0]),r=(next[i]-a[i])/(next[0]-a[0]);
   return a[i]+(b[i]-a[i])*u*u*(3-2*u)+(b[0]-a[0])*u*(1-u)*(l*(1-u)-r*u)
  };
  return [loft(1),loft(2)]
 }
 const zs=new Set([...sections.map(s=>s[0]),-.967,.967,-1.795,1.795]);
 for(let i=1;i<sections.length;i++)for(let j=1;j<5;j++)zs.add(T.MathUtils.lerp(sections[i-1][0],sections[i][0],j/5));
 for(const axle of [-1.38,1.38])for(const x of arcs(40,t=>.406*Math.cos(t*Math.PI)))zs.add(axle+x);
 const stations=[...zs].sort((a,b)=>a-b).filter((z,i,a)=>!i||z-a[i-1]>.00001);
 for(const s of sides){
  const outer=[],rocker=[];
  for(const z of stations){
   const [w,h]=shape(z),d=Math.abs(Math.abs(z)-1.38);
   const floor=d<=.40601?.35+Math.sqrt(Math.max(0,.406**2-d*d)):.245+.05*Math.max(0,Math.abs(z)-1.8);
   const shoulder=h-.115;
   const sculpt=.018*Math.max(0,1-Math.abs(z)*.95);
   outer.push([[0,h,z],[s*w*.34,h-.004,z],[s*w*.59,h-.012,z],[s*w*.76,h-.019,z],[s*w*.84,h-.026,z],
     [s*w*.91,h-.036,z],[s*w*.95,h-.048,z],[s*w*.982,h-.072,z],[s*w*.996,h-.093,z],
     [s*w,shoulder,z],[s*(w-.006),shoulder*.87+floor*.13,z],[s*(w-.012),shoulder*.7+floor*.3,z],
     [s*(w-.016-sculpt),shoulder*.37+floor*.63,z],[s*(w-.023-sculpt*.45),shoulder*.14+floor*.86,z],[s*(w-.026),floor,z]]);
   rocker.push([[s*(w-.021),floor+.018,z],[s*(w+.008),floor-.005,z],[s*(w+.007),floor-.055,z],[s*.625,floor-.085,z]])
  }
  ribbon(coat,outer,satin,s<0);ribbon(trim,rocker,rubber,s<0);
  // Deep wheel wells keep the tyre outline separate from the painted body.
  for(const axle of [-1.38,1.38]){
   ribbon(trim,arcs(40,t=>{
    const angle=Math.PI*t,z=axle+.406*Math.cos(angle),y=.35+.406*Math.sin(angle);
    return [[s*.632,y,z],[s*.632,.19,z]]
   }),rubber,s<0);
   // Separate the moulded wheel lip from the softer inner wheel liner.
   ribbon(trim,arcs(44,t=>{
    const q=Math.PI*t,cs=Math.cos(q),sn=Math.sin(q),z=axle+.406*cs,w=shape(z)[0];
    return [[s*(w-.008),.35+.424*sn,axle+.424*cs],[s*(w+.009),.35+.417*sn,axle+.417*cs],
     [s*(w+.014),.35+.399*sn,axle+.399*cs],[s*(w+.007),.35+.389*sn,axle+.389*cs]]
   }),0x292f32,s<0)
  }
  ribbon(trim,[-.977,-.91,.883,.974].map(z=>[[s*.869,.308,z],[s*.885,.256,z],[s*.888,.199,z],[s*.736,.169,z]]),rubber,s<0);
  rod(trim,[s*.892,.222,-.953],[s*.892,.222,.953],.012,alloy);
  for(const z of [.055,1.125]){
   const [w,h]=shape(z);lens(trim,s*(w-.005),h-.154,z,.018,.022,.096,steel);
   lens(coat,s*(w+.004),h-.149,z,.017,.014,.092,pearl)
  }
  // Follow the stamped door skin across its shoulder and around the wheel.
  function shutLine(path){
   const points=path.map(([z,y])=>{
    const [w,h]=shape(z),d=Math.abs(Math.abs(z)-1.38);
    const low=d<=.40601?.35+Math.sqrt(Math.max(0,.406**2-d*d)):.245;
    const top=h-.115,yy=y===null?h-.035:y;
    const t=clamp((top-yy)/Math.max(.003,top-low),0,1);
    const recess=.018*Math.max(0,1-Math.abs(z)*.95)*Math.max(0,1-Math.abs(t-.63)/.36);
    let edge=w-(t<.3?t*.04:.012+.02*(t-.3))-recess;
    if(yy>top)edge=w*(yy>h-.048?.95-.11*(yy-h+.048)/.022:1-.05*(yy-top)/.067);
    return [s*(edge+.0028),yy,z]
   });
   for(let j=1;j<points.length;j++)rod(trim,points[j-1],points[j],.0037,0x2c3034)
  }
  for(const [q,e] of [[-.872,-.908],[.237,.204],[1.308,.897]]){
   const h=shape(q)[1],line=[[q,null],[q,h-.048],[q,h-.115]];
   if(q<1)line.push([q-.007,.692],[(e+q)*.5,.491],[e,.286]);
   else line.push([1.273,.798],[1.163,.748],[1.041,.655],[.97,.53],[.93,.336],[e,.286]);
   shutLine(line)
  }
  // The shoulder catches a narrow continuous highlight under the side glass.
  ribbon(coat,[-1.06,-.78,-.35,.234,.63,1.19,1.38,1.85].map(z=>{
   const [w,h]=shape(z);
   return [[s*(w*.967),h-.063,z],[s*(w*.979),h-.071,z],[s*(w*.982),h-.081,z]]
  }),pearl,s<0)
 }
 for(const s of sides){
  const z=2.175*s,[w,h]=shape(z),d=h-.115;
  ribbon(coat,[[[-w+.026,.263,z],[0,.263,z],[w-.026,.263,z]],
   [[-w,d,z],[0,d,z],[w,d,z]],[[-w*.84,h-.026,z],[0,h,z],[w*.84,h-.026,z]]],satin,s>0);
  const zz=2.18*s;
  ribbon(trim,[[[-.61,.183,s*2.128],[0,.181,s*2.149],[.61,.183,s*2.128]],
    [[-.662,.249,zz],[0,.227,zz],[.662,.249,zz]],[[-.665,.406,zz],[0,.404,zz],[.665,.406,zz]]],rubber,s>0);
  rod(trim,[-.52,.242,2.189*s],[.52,.242,2.189*s],.018,alloy);
  panel(trim,[[-.244,.459,2.195*s],[.244,.459,2.195*s],[.244,.615,2.195*s],[-.244,.615,2.195*s]],rubber);
  panel(trim,[[-.225,.477,2.2*s],[.225,.477,2.2*s],[.225,.601,2.2*s],[-.225,.601,2.2*s]],0x245483);
  rod(trim,[-.215,.615,2.195*s],[.215,.615,2.195*s],.007,alloy)
 }
 // Sculpted glasshouse. Each row is longitudinal station, lower half-width,
 // lower height, roof half-width and roof height.
 const cabin=[[-1.17,.811,.918,.712,.997],[-1.071,.824,.92,.702,1.093],
  [-.534,.838,.945,.67,1.47],[-.402,.841,.947,.666,1.514],[-.19,.843,.952,.666,1.54],
  [.232,.843,.966,.664,1.55],[.864,.838,.99,.662,1.54],[1.23,.829,1.006,.664,1.515],
  [1.43,.812,1.012,.663,1.474],[1.76,.791,1.016,.708,1.237],[1.926,.77,1.008,.745,1.078]];
 for(const s of sides){
  for(const [from,to,bank,c] of [[0,3,glass,pane],[3,8,coat,pearl],[8,10,glass,pane]]){
   const strip=cabin.slice(from,to+1).map(([z,w,b,r,h])=>[[0,h+.034,z],[s*r*.79,h+.023,z],[s*r,h,z]]);
   ribbon(bank,strip,c,s<0)
  }
  ribbon(glass,cabin.map(([z,w,b,r,h])=>[[s*r,h,z],[s*(.35*w+.65*r+.009),.35*b+.65*h,z],[s*w,b,z]]),pane,s<0);
  for(let i=1;i<cabin.length;i++){
   const [z,w,b,r,h]=cabin[i],[l,a,k,u,v]=cabin[i-1];
   if(i>3&&i<=8)rod(trim,[s*u,v,l],[s*r,h,z],.018,rubber);
   rod(trim,[s*a,k,l],[s*w,b,z],.012,steel);
   rod(trim,[s*(a+.002),k+.011,l],[s*(w+.002),b+.011,z],.0047,alloy)
  }
  // A single curved panel runs from the roof edge onto each quarter panel.
  // The curved return joins the belt line instead of leaving a tube end.
  for(const frontPost of [true,false]){
   const ids=frontPost?[0,1,2,3]:[8,9,10];
   const rows=ids.map(i=>{
    const [z,w,b,r,h]=cabin[i];
    const width=frontPost?.038:.062;
    const depth=(i===0||i===10)?1:Math.min(.76,(frontPost?.058:.101)/(h-b));
    const sideAt=u=>r+(w-r)*u+.009*Math.min(u/.35,(1-u)/.65);
    return [[s*(r-width),h+.003,z],[s*(r-width*.65),h+.015,z],
     [s*(r-.006),h+.024,z],[s*(r+.012),h+.013,z],
     [s*(sideAt(.45*depth)+.019),h-(h-b)*.45*depth,z],
     [s*(sideAt(depth)+.012),h-(h-b)*depth,z],[s*sideAt(depth),h-(h-b)*depth-.004,z]]
   });
   ribbon(coat,rows,satin,s<0);
   for(let i=1;i<rows.length;i++){
    rod(trim,rows[i-1][0],rows[i][0],.006,0x11191c);
    rod(trim,rows[i-1][5],rows[i][5],.005,0x1b2427)
   }
  }
  for(const [z,w,b,r,h] of [cabin[5],cabin[7]]){
   rod(trim,[s*(w+.013),b,z+.016],[s*(r+.014),h,z-.051],.042,rubber)
  }
  for(const i of [3,4,5,6,7]){
   const [z,,,r,h]=cabin[i],[zz,,,rr,hh]=cabin[i+1];
   rod(trim,[s*(r-.047),h+.032,z],[s*(rr-.047),hh+.032,zz],.016,steel)
  }
  rod(trim,[s*.824,1.007,-.797],[s*.935,1.09,-.749],.024,rubber);
  lens(trim,s*.973,1.101,-.734,.121,.059,.09,rubber);
  lens(coat,s*.973,1.123,-.755,.122,.047,.082,satin);
  lens(glass,s*.974,1.101,-.669,.098,.039,.027,alloy);
  // Swept light guides follow the rounded corners rather than a flat fascia.
  for(const end of sides){
   const tail=end===1,y=tail?.827:.677,bank=tail?stop:front,lit=tail?0xef3624:0xf6fbff;
   const edge=[[.305,2.184,0],[.645,2.184,0],[.78,2.144,.016],[.866,2.042,.027],[.896,1.92,.036]];
   const band=(offset,depth,base)=>edge.map(([x,z,k])=>[[s*(x+offset),y+k+base,end*(z+offset)],[s*(x+offset),y+k+base+depth,end*(z+offset)]]);
   ribbon(trim,band(.004,.107,-.062),rubber,s===end);
   ribbon(bank,band(.009,.031,.001),lit,s===end);
   ribbon(bank,band(.01,.017,-.035).slice(1,4),lit,s===end)
  }
  rod(trim,[s*.44,.381,2.188],[s*.644,.381,2.188],.014,0xbd371d);
  rod(trim,[s*.394,.785,2.188],[s*.545,.785,2.188],.012,0x34404b);
  rod(backUp,[s*.399,.786,2.198],[s*.54,.786,2.198],.0095,0xb5c6d4);
  rod(trim,[s*.28,.655,-2.181],[s*.07,.655,-2.181],.018,rubber);
  rod(trim,[s*.611,.785,2.179],[s*.561,.426,2.179],.005,steel);
  panel(trim,[[.49*s,.458,-2.183],[.607*s,.418,-2.183],[.66*s,.613,-2.183],[.583*s,.613,-2.183]],rubber)
 }
 for(const s of sides){
  for(let i=0;i<4;i++){
   const x=s*(.175+i*.108);
   rod(trim,[x,.204,2.151],[x,.273,2.194],.011,steel)
  }
  rod(trim,[s*.334,.259,2.196],[s*.596,.263,2.188],.011,0x31373d);
  rod(trim,[s*.351,.287,2.194],[s*.609,.293,2.188],.006,steel);
  for(let i=0;i<3;i++){
   const q=s*(.409+i*.087);
   lens(front,q,.662,-2.207,.032,.017,.015,0xe6fbff);
   rod(trim,[q-.002,.804,2.198],[q+.021,.824,2.199],.005,0x94625e)
  }
  rod(trim,[s*.888,.248,-.946],[s*.888,.248,.946],.013,steel);
  for(let i=0;i<3;i++){
   const y=.486+i*.038;
   rod(trim,[s*(.515+i*.011),y,-2.188],[s*(.614+i*.009),y,-2.188],.006,steel)
  }
  const seam=[[-2.025,.48],[-1.821,.511],[-1.381,.57],[-1.17,.604]];
  const crease=seam.map(([z,w])=>[s*w,shape(z)[1]-.009,z]);
  for(let i=1;i<crease.length;i++)rod(coat,crease[i-1],crease[i],.011,satin);
  rod(trim,[s*.93,1.101,-.826],[s*1.044,1.108,-.806],.006,alloy)
 }
 // Twin parked blades and drive arms above the lower windscreen seal.
 ribbon(trim,[[[-.796,.909,-1.172],[0,.917,-1.172],[.796,.909,-1.172]],
  [[-.712,.997,-1.17],[0,1.031,-1.17],[.712,.997,-1.17]]],rubber);
 rod(trim,[-.617,1.066,-1.125],[-.23,1.064,-1.152],.008,rubber);
 rod(trim,[-.23,1.064,-1.152],[.079,1.06,-1.16],.008,rubber);
 rod(trim,[.114,1.084,-1.136],[.598,1.083,-1.12],.008,rubber);
 rod(trim,[-.297,1.067,-1.155],[-.073,1.042,-1.176],.009,0x263035);
 rod(trim,[-.073,1.042,-1.176],[-.052,1.006,-1.186],.01,rubber);
 rod(trim,[.327,1.084,-1.14],[.532,1.04,-1.162],.009,0x263035);
 rod(trim,[.532,1.04,-1.162],[.559,.997,-1.182],.01,rubber);
 // Tailgate, high-mounted stop light, rear wiper and floating roof spoiler.
 ribbon(coat,[[[-.77,1.008,1.926],[0,1.012,1.926],[.77,1.008,1.926]],
  [[-.745,1.078,1.926],[0,1.112,1.926],[.745,1.078,1.926]]],satin,true);
 // Parked blade, carrier and pivot bushing over the tailgate glass.
 rod(trim,[-.435,1.164,1.878],[-.055,1.157,1.904],.008,rubber);
 rod(trim,[-.055,1.157,1.904],[.189,1.151,1.909],.008,rubber);
 rod(trim,[-.29,1.161,1.898],[-.084,1.165,1.914],.009,0x293339);
 rod(trim,[-.084,1.165,1.914],[.136,1.155,1.925],.011,rubber);
 rod(trim,[.136,1.155,1.925],[.063,1.083,1.949],.012,rubber);
 lens(trim,.063,1.083,1.937,.031,.023,.018,0x22292d);
 lens(trim,.063,1.083,1.955,.008,.008,.003,steel);
 // Streamlined aerial between the rear ends of the luggage rails.
 lens(trim,0,1.561,1.105,.049,.014,.104,rubber);
 ribbon(coat,[[[-.038,1.562,1.201],[0,1.657,1.201],[.038,1.562,1.201]],
  [[-.045,1.561,1.135],[0,1.632,1.135],[.045,1.561,1.135]],
  [[-.009,1.575,1.003],[0,1.586,1.003],[.009,1.575,1.003]]],satin);
 panel(coat,[[-.038,1.561,1.202],[.038,1.561,1.202],[.005,1.657,1.202],[-.005,1.657,1.202]],satin);
 rod(trim,[-.688,1.48,1.466],[.688,1.48,1.466],.033,rubber);
 lens(coat,0,1.505,1.412,.727,.041,.132,satin);
 rod(stop,[-.254,1.493,1.541],[.254,1.493,1.541],.012,0xff231a);
 panel(trim,[[-.319,.765,2.186],[.319,.765,2.186],[.319,.872,2.186],[-.319,.872,2.186]],rubber);
 rod(stop,[-.315,.841,2.197],[.315,.841,2.197],.012,0xfd2d1f);
 panel(trim,[[-.52,.44,-2.181],[.52,.44,-2.181],[.28,.643,-2.181],[-.28,.643,-2.181]],rubber);
 panel(trim,[[-.32,.636,-2.187],[.32,.636,-2.187],[.32,.722,-2.187],[-.32,.722,-2.187]],rubber);
 for(const s of sides){
  ribbon(front,[[[s*.053,.687,-2.195],[s*.053,.692,-2.195]],
    [[s*.32,.682,-2.195],[s*.32,.703,-2.195]]],0xcadce9,s<0);
  rod(trim,[s*.025,.677,-2.197],[s*.301,.66,-2.198],.006,steel);
  for(let i=0;i<4;i++){
   const x=s*(.267+i*.046);
   rod(trim,[x,.459,-2.185],[x, .601-i*.03,-2.185],.005,0x292f32)
  }
 }
 for(let i=0;i<3;i++)rod(trim,[-.462+i*.057,.46+i*.055,-2.184],[.462-i*.057,.46+i*.055,-2.184],.007,steel);
 // Rounded tyre shoulder, stepped wheel barrel and ten split alloy spokes.
 const ring=(x,r,a)=>[x,r*Math.cos(a),r*Math.sin(a)];
 function turn(profile,c){
  ribbon(wheel,arcs(96,u=>profile.map(([x,r])=>ring(x,r,tau*u))),c)
 }
 const satinRim=0xc6d2dc,anthracite=0x39424d,graphite=0x2e3133;
 const tyreProfile=[[-.108,.217],[-.115,.292],[-.107,.329],[-.092,.346],[-.081,.35]];
 for(const x of [-.055,-.019,.019,.055]){
  tyreProfile.push([x-.006,.35],[x-.003,.343],[x+.003,.343],[x+.006,.35])
 }
 turn([...tyreProfile,[.081,.35],[.092,.346],[.107,.329],[.115,.292],[.108,.217]],0x272b2f);
 turn([[.108,.321],[.112,.318],[.112,.315],[.109,.312]],0x36383b);
 for(let i=0;i<72;i++){
  const a=tau*i/72;
  ribbon(wheel,[[ring(.077,.35,a),ring(.077,.35,a+.014)],
    [ring(.094,.345,a+.026),ring(.094,.345,a+.039)],
    [ring(.108,.326,a+.033),ring(.108,.326,a+.042)]],0x181c1f)
 }
 turn([[.113,.266],[.117,.273],[.117,.275],[.114,.277]],graphite);
 turn([[.112,.288],[.116,.293],[.116,.296],[.114,.296]],0x3b3c40);
 turn([[.108,.226],[.118,.218],[.118,.210],[.09,.193]],anthracite);
 turn([[.119,.216],[.12,.213],[.12,.207],[.119,.202]],satinRim);
 turn([[.088,.197],[.088,.036]],rubber);
 turn([[.092,.17],[.093,.162],[.093,.08],[.092,.07]],0x676b70);
 turn([[.094,.164],[.094,.161]],0x92999e);
 turn([[.108,.072],[.125,.056],[.125,.034]],anthracite);
 turn([[.126,.035],[.129,.027],[.128,.020]],satinRim);
 turn([[.129,.022],[.129,.0001]],0x202932);
 // The chamfer and recessed lip are separate faces in a single draw call.
 for(let i=0;i<5;i++){
  const t=tau*i/5;
  for(const side of sides){
   const blade=(x,r,a,b)=>[ring(x,r,t+a*side-b),ring(x,r,t+a*side+b)];
   ribbon(wheel,[blade(.122,.047,.1,.29),blade(.127,.111,.16,.146),blade(.121,.185,.31,.089),blade(.115,.21,.30,.107)],anthracite);
   ribbon(wheel,[blade(.124,.054,.11,.104),blade(.129,.112,.19,.062),blade(.124,.181,.328,.05),blade(.12,.208,.319,.078)],satinRim);
   const p=ring(.126,.047,t+.62);
   if(side>0)lens(wheel,...p,.006,.008,.008,0x9ea6ae)
  }
  for(let j=0;j<4;j++){
   const a=t+.314*j;
   const holes=[ring(.095,.131,a),ring(.095,.151,a+.066)];
   for(const p of holes)lens(wheel,...p,.002,.0034,.0034,0x212730)
  }
 }
 finishCoachwork({coat,trim,front,stop,wheel,caliper,ribbon,panel,lens,rod,arcs,ring});
 const tyre=batch(wheel,'Wheel',.39,.28),brake=batch(caliper,'Caliper',.36,.17),wheels=[];
 wheelFinish(tyre.material);
 for(const s of sides)for(const z of [-1.38,1.38]){
  const o=tyre.clone();o.scale.x=s;o.position.set(.81*s,.35,z);o.rotation.order='YXZ';
  o.add(brake.clone());wheels.push(o);car.add(o)
 }
 const rear=batch(stop,'Stop lights',.26,.11),drl=batch(front,'Running lights',.22,.09);
 const white=batch(backUp,'Reversing lights',.14,.36);
 white.material.emissive.setHex(0xe3f5ff);white.material.emissiveIntensity=3.8;
 rear.material.emissive.setHex(0xff1604);drl.material.emissive.setHex(0xc2e2ff);drl.material.emissiveIntensity=.54;
 car.add(batch(coat,'Pearl body',.196,.26,.33),batch(glass,'Glass',.161,.22,.49),
   batch(trim,'Trim',.58,.12),rear,drl,white);
 const shade=new T.Mesh(new T.PlaneGeometry(2.68,5.06),new T.ShaderMaterial({
  transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
  vertexShader:'varying vec2 q;void main(){q=(uv-.5)*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 q;void main(){gl_FragColor=vec4(.022,.023,.026,.58*(1.-smoothstep(.58,1.,length(q*q))));}'
 }));
 shade.rotation.x=-Math.PI/2;shade.position.y=.009;shade.name='Contact shade';car.add(shade);
 car.userData.hfWheels=wheels;
 car.userData.updateDrive=(metres,steer,braking)=>{
  for(const o of wheels){
   o.rotation.x=(o.rotation.x-metres/.35)%tau;
   o.children[0].rotation.x=-o.rotation.x;
   if(o.position.z<0)o.rotation.y=-.45*steer
  }
  rear.material.emissiveIntensity=braking?4.95:(tod===2?1.9:.39);
  white.visible=speed<-.045;
  hfSignal.value.x=braking?1:0;hfSignal.value.y=white.visible?1:0
 };
 car.userData.updateDrive(0,0,false);
 car.visible=false;scene.add(car)
}
function aim(p,t,fov){
 pos.copy(p);let v=t.clone().sub(p).normalize();yaw=Math.atan2(-v.x,-v.z);pitch=Math.asin(v.y);
 camera.fov=fov;camera.updateProjectionMatrix()
}
// Use the same limits for preview and motion. Compute pitch after moving the eye.
const navBounds={west:-1000,east:1400,north:-1400,south:800};
function aimView(eye,target,fov){
 const {west,east,north,south}=navBounds;
 eye.x=clamp(eye.x,west,east);eye.z=clamp(eye.z,north,south);
 pos.copy(eye);
 eye.y=clamp(eye.y,level(eye.x,eye.z)+1.25,1450);
 aim(eye,target,fov)
}
function info(n){
 const [x,,z]=shots[n][2];
 const xihe=inPoly(x,z,D.bounds[0])||(!inPoly(x,z,D.bounds[1])&&(n<7||[12,13,18,19,21,25,29].includes(n)));
 idx=n;$('dest').value=n;$('title').textContent=shots[n][0];$('chapter').textContent='机位 '+String(n).padStart(2,'0')+'   /   '+(n===10?'HUAFENG':xihe?'XIHE   西河片区':'XISHAN   西山片区')
}
function jump(n){feature=null;activeScene=-1;
 stability?.reset();
 stop();mode='fly';info(n);let [,p,t,,,a,f]=shots[n];aimView(vec(p),vec(t),f);updateMode();lastShadow.x=1e5
}
function updateMode(){
 if(!playing&&$('world').style.opacity)$('world').style.opacity='';
 car.visible=mode==='drive';
 for(let m of ['walk','fly','drive'])$(m).classList.toggle('on',m===mode&&!playing);
 syncHUD();
 $('note').textContent=playing?'自动运镜 · 按方向键接管镜头 · H 隐藏界面':mode==='drive'?'W / S 前进与倒车　 A / D 转向　 空格刹车　 C 镜头':mode==='walk'?'拖动环视　 WASD 行走　 Shift 快走　 H 隐藏界面':'拖动环视　 WASD 移动　 Q / E 升降　 Shift 加速　 H 隐藏界面'
}
function stop(){resetStride();lockHand();hideNotice();leaveJourney();if(trail)leaveRoute();playing=false;speed=0;updateMode()}
function setMode(m){
 if(scenes[activeScene]?.view)$('title').textContent=shots[idx][0];
 activeScene=-1;stop();mode=m;
 if(m!=='fly'){
  let sh=feature||shots[idx],[x,z]=sh[m==='walk'?3:4];pos.set(x,level(x,z,idx===28?'road':idx===30?'tunnel':'auto')+(m==='drive'?.15:1.94),z);pitch=.015;yaw=sh[5];camera.fov=64;camera.updateProjectionMatrix()
 }
 if(m==='drive'){driveZoom=cameraLift=0;resetChase()}
 updateMode()
}
function tour(t){
 const fromPreset=activeScene>=0;
 activeScene=-1;
 if(trail){followRoute(t);return}
 let v=t/6.0,i=Math.floor(v)%path.length,s=v%1,[n,p,q,a,b,f]=path[i];
 if(fromPreset||n!==idx||feature){feature=null;info(n)}
 // Keep cuts between distant sites. Ease only the ends of each six-second
 // shot and fade the canvas, leaving the controls and PNG exports unaffected.
 const edge=Math.min(s,1-s),ramp=.067,u=Math.min(1,edge/ramp);
 const eased=(u<1?ramp*u*u*u*(1-.5*u):edge-.5*ramp)/(1-ramp);
 s=s<.5?eased:1-eased;
 if(playing){
  const mix=clamp((edge*6-.035)/.245,0,1),opacity=mix<1?String(Math.round(1000*mix*mix*(3-2*mix))*.001):'';
  const style=$('world').style;
  if(style.opacity!==opacity)style.opacity=opacity
 }
 aim(vec(p).lerp(vec(q),s),vec(a).lerp(vec(b),s),f)
}
// Drive in metres and seconds. The model faces -Z. Keep the fly and walk
// controllers independent of the chase camera, including their zoom settings.
let cameraRig=0,cameraOrbit=0,cameraLift=0,driveZoom=0;
function narrowScreen(){return clamp((1.04-camera.aspect)*1.79,0,1)}
function desiredReach(){
 const n=narrowScreen();return (cameraRig===1?5.34+3.75*n:6.73+3.64*n)
}
function cameraElevation(){return (cameraRig===1?1.83:2.29)+narrowScreen()*1.32}
const chase={margin:0,steer:0,yaw:0,arm:7,height:0,behind:false,first:true};
// Navigation uses the existing DEM. Tyre contacts and kickstands also sample
// visible walkways and decks. Bins point into the existing vertex data.
const hfGroundBins=new Map(),hfGroundBuffers=[];
const hfDrivingSurfaces=new Set(('street road sidewalk footpath streettop m8Walk curb stone stonebase stripe tread edging fhdeck gwalk tnsole tnpave pave kPave12 s11paving ly12Pave track court s12Lane s12Lane2 s12Grass chalk turf gstripe').split(' '));
function hfIndexPaving(key,v){
 if(!hfDrivingSurfaces.has(key))return;
 const n=hfGroundBuffers.push(v)-1;
 for(let j=0;j<v.length;j+=9){
  const a=v[j],b=v[j+2],c=v[j+3],d=v[j+5],e=v[j+6],f=v[j+8];
  if(Math.abs((c-a)*(f-b)-(e-a)*(d-b))<1e-6)continue;
  const x0=Math.floor(Math.min(a,c,e)/12),x1=Math.floor(Math.max(a,c,e)/12);
  const z0=Math.floor(Math.min(b,d,f)/12),z1=Math.floor(Math.max(b,d,f)/12);
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
   const id=z*512+x;
   let bin=hfGroundBins.get(id);
   if(!bin)hfGroundBins.set(id,bin=[]);
   bin.push(n,j)
  }
 }
}
function hfWheelHeight(x,z,ref){
 const bin=hfGroundBins.get(Math.floor(z/12)*512+Math.floor(x/12));
 let y=-Infinity;
 if(bin)for(let i=0;i<bin.length;i+=2){
  const v=hfGroundBuffers[bin[i]],j=bin[i+1],a=v[j],b=v[j+2],dy=v[j+1];
  const u=v[j+3]-a,r=v[j+5]-b,t=v[j+6]-a,w=v[j+8]-b,det=u*w-t*r;
  const k=((x-a)*w-(z-b)*t)/det;
  if(k<-.00001||k>1.00001)continue;
  const m=((z-b)*u-(x-a)*r)/det;
  if(m<-.00001||k+m>1.00001)continue;
  const h=dy+(v[j+4]-dy)*k+(v[j+7]-dy)*m;
  // Never snap through a ceiling or pick a lower road under a bridge.
  if(h>y&&h>ref-.53&&h<ref+.42)y=h
 }
 return Number.isFinite(y)?y:ref
}
function hfFitWheels(x,z,s,c){
 const wheels=car.userData.hfWheels;
 if(!wheels||!hfGroundBuffers.length)return;
 let h=0,front=0,right=0;
 const ref=pos.y-.15;
 for(const w of wheels){
  const {x:u,z:v}=w.position;
  const px=x+u*c+v*s,pz=z+v*c-u*s;
  const ground=hfWheelHeight(px,pz,clamp(level(px,pz),ref-.4,ref+.4));
  w.userData.hfHeight=ground;
  h+=ground;front-=Math.sign(v)*ground;right+=Math.sign(u)*ground
 }
 h=h*.25-.004;
 const pitch=clamp(Math.atan(front/5.52),-.25,.25),bank=clamp(Math.atan(right/3.24),-.16,.16);
 car.position.y=h;car.rotation.set(pitch,yaw,bank,'YXZ');
 const cx=Math.cos(pitch),sx=Math.sin(pitch),cz=Math.cos(bank),sz=Math.sin(bank);
 for(const w of wheels){
  const p=w.position;
  p.y=clamp((w.userData.hfHeight+.346-h-p.x*sz*cx+p.z*sx)/(cx*cz),.267,.433)
 }
}


function resetChase(resetPhysics=true){
 if(resetPhysics){resetSuspension();chase.steer=0}
 chase.yaw=yaw;chase.arm=desiredReach();chase.height=pos.y+cameraElevation();chase.behind=false;chase.first=true;cameraOrbit=0
}
// Exact critically damped response to a linearly moving input. The camera
// rides on its own mount. Wheel contact and the collision datum stay raw.
function mountAxis(){return {value:0,from:0,velocity:0}}
const cameraMount={base:mountAxis(),incline:mountAxis(),bank:mountAxis(),
 pace:mountAxis(),edge:mountAxis(),boom:mountAxis()};
function dampMount(p,target,rate,dt,cut){
 if(cut||Math.abs(p.value-target)+Math.abs(p.velocity)<1e-9){p.from=p.value=target;p.velocity=0}
 else if(dt>0){
  const v=(target-p.from)/dt,a=p.value-p.from+2*v/rate,b=p.velocity-v+rate*a;
  const decay=Math.exp(-rate*dt);
  p.value=target-2*v/rate+(a+b*dt)*decay;
  p.velocity=v+(p.velocity-v-rate*b*dt)*decay;
  p.from=target
 }
 return p.value
}
function clearArm(x,z,s,c,reach,margin=0){
 // Only building footprints obstruct the boom. Water and the river do not.
 const full=reach,pad=.75,endX=x+s*(reach+pad),endZ=z+c*(reach+pad);
 const x0=Math.min(x,endX)-margin,x1=Math.max(x,endX)+margin,z0=Math.min(z,endZ)-margin,z1=Math.max(z,endZ)+margin;
 for(let i=0;i<D.blocks.length;i++){
  const [l,r,n,b,poly]=solid[i];
  if(l>x1||r<x0||n>z1||b<z0)continue;
  for(let j=0,k=poly.length-1;j<poly.length;k=j++){
   const [a,h]=poly[k],u=poly[j][0]-a,v=poly[j][1]-h,det=s*v-c*u;
   // Start retracting as a corner approaches the boom from the side.
   // Keep the precise ray test below as the hard stop, including at dt=0.
   if(margin){
    const along=(a-x)*s+(h-z)*c,side=Math.abs((a-x)*c-(h-z)*s);
    if(along> -margin&&along<reach+pad&&side<margin){
     const q=Math.min(1,(along<0?Math.hypot(side,along):side)/margin),near=Math.max(0,along-pad);
     reach=Math.min(reach,near+(full-near)*q*q*(3-2*q))
    }
   }
   if(Math.abs(det)<1e-8)continue;
   const t=((a-x)*v-(h-z)*u)/det,q=((a-x)*c-(h-z)*s)/det;
   if(q>=0&&q<=1&&t>=0&&t<reach+pad)reach=Math.max(0,t-pad)
  }
 }
 return reach
}
function driveFrame(dt,forward,turn,brake,analog=false){
 // Substep the bicycle arc and sweep every segment with the existing checks.
 // Ignore 0.1 ms timestamp rounding when counting 120 Hz steps. Keep the full dt.
 const count=Math.max(1,Math.ceil((dt-.0001)*120)),h=dt/count,yaw0=yaw,oldSpeed=speed;
 const traction=1-weatherUniform.value.x*.143;
 const retarding=analog&&forward*speed<0;
 const demand=Math.abs(forward);
 let distance=0,braking=!!brake;
 for(let i=0;i<count;i++){
  const opposite=retarding||forward*speed<0;
  const target=brake||opposite?0:forward*(forward>0?18:8);
  const response=analog?(.16+.84*demand):1;
  const rate=brake?11*traction:opposite?8.8*traction*response:!forward?1+.13*Math.abs(speed):(forward>0?6.2:4.1)*traction*response;
  const next=speed+clamp(target-speed,-rate*h,rate*h),ds=(speed+next)*.5*h;
  const midSpeed=(speed+next)*.5,prevSteer=chase.steer;
  const lock=Math.min(.47,Math.atan(2.76*8*traction/(1+midSpeed*midSpeed)));
  chase.steer+=(turn*lock-chase.steer)*(1-Math.exp(-11*h));
  braking=braking||opposite;
  if(!ds)continue;
  const angle=-ds*Math.tan((prevSteer+chase.steer)*.5)/2.76,mid=yaw+angle*.5;
  const x=pos.x-ds*Math.sin(mid),z=pos.z-ds*Math.cos(mid);
  if(x< -1000||x>1400||z< -1400||z>800||!canTravel(x,z)){speed=0;break}
  speed=next;distance+=ds;yaw+=angle;pos.x=x;pos.z=z
 }
 const {x,z}=pos,s=Math.sin(yaw),c=Math.cos(yaw);
 pos.y=level(x,z)+.15;
 // Wheelbase and track are 2.76 m and 1.62 m. Bound curb/bridge discontinuities.
 const front=level(x-1.38*s,z-1.38*c),rear=level(x+1.38*s,z+1.38*c);
 const slope=clamp(Math.atan2(front-rear,2.76),-.25,.25);
 const bank=clamp(Math.atan2(level(x+.81*c,z-.81*s)-level(x-.81*c,z+.81*s),1.62),-.16,.16);
 car.position.copy(pos);car.rotation.set(slope,yaw,bank,'YXZ');
 hfFitWheels(x,z,s,c);
 car.userData.updateDrive?.(distance,chase.steer/.47,braking||(dt>0&&Math.abs(oldSpeed)-Math.abs(speed)>4.5*dt));
 suspensionStep(dt,oldSpeed,distance);
 // Integrate a moving heading. Sampling only the end yaw shortens the lag at low fps.
 const follow=-Math.expm1(-8*dt);
 if(dt>0)chase.yaw+=(yaw0-chase.yaw)*follow+(yaw-yaw0)*(1-follow/(8*dt));
 const behind=!!(pressed.KeyB||hand.rear),cut=chase.first||behind!==chase.behind;
 chase.behind=behind;chase.first=false;
 const displayYaw=chase.yaw+(behind?Math.PI:cameraOrbit);
 const prevBase=cameraMount.base.value;
 const base=dampMount(cameraMount.base,pos.y,28,dt,cut);
 const incline=dampMount(cameraMount.incline,slope,14,dt,cut),cross=dampMount(cameraMount.bank,bank,14,dt,cut);
 const pace=dampMount(cameraMount.pace,Math.abs(speed),18,dt,cut);
 // A raised edge first reaches an axle. Start lifting the close camera
 // there, while keeping the original hard floors on the chassis and terrain.
 const edge=clamp((front+rear-2*(pos.y-.15)-.06)*1.24,0,.42);
 const floor=Math.max(pos.y,base+dampMount(cameraMount.edge,edge,32,dt,cut));
 const grade=incline*Math.cos(displayYaw-yaw)-cross*Math.sin(displayYaw-yaw);
 const u=Math.sin(displayYaw),v=Math.cos(displayYaw),lift=behind?0:cameraLift;
 if(cameraRig===2){
  const roof=clearArm(x,z,-s,-c,.61);
  camera.position.set(x-roof*s,Math.max(floor+1.62,base+1.77+incline*.6),z-roof*c);
  camera.lookAt(x-u*26,base+1.42+grade*26-lift*3.7,z-v*26)
 }else{
  // Only lateral motion needs a wider sweep. A static shot keeps its full reach.
  const lateral=Math.abs((camera.position.x-x)*v-(camera.position.z-z)*u);
  chase.margin=cut?0:Math.min(1.8,chase.margin*Math.exp(-1.6*dt)+1.8*lateral);
  const nominal=desiredReach(),limit=clearArm(x,z,u,v,nominal+pace*.032,chase.margin);
  // The collision limit always wins. Damping only slows the return.
  const boom=cameraMount.boom;
  chase.arm=dampMount(boom,limit,10,dt,cut);
  if(chase.arm>limit){chase.arm=boom.from=boom.value=limit;boom.velocity=0}
  const d=chase.arm,cx=x+d*u,cz=z+d*v,look=Math.max(.9,d*.6);
  const high=base+cameraElevation()+Math.max(0,nominal-d)*.34-3*grade+lift;
  chase.height+=base-prevBase;
  chase.height=cut?high:chase.height+(high-chase.height)*(-Math.expm1(-9*dt));
  camera.position.set(cx,Math.max(chase.height,floor+1.64,level(cx,cz)+1.18),cz);
  camera.lookAt(x-u*look,base+.69+grade*look,z-v*look)
 }
 const fov=clamp((cameraRig===1?54:cameraRig===2?64:57)+pace*.35+driveZoom+narrowScreen()*17.8,37,86);
 if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
 if(!drag&&!hand.looking&&Math.abs(speed)>.5){const slow=Math.exp(-dt*4.7);cameraOrbit*=slow;cameraLift*=slow}
}

// Keep the collision point on the actual floor. Only the eye floats over steps.
const stride={x:0,z:0,offset:0,lift:0,keys:null};
function resetStride(){
 stride.x=stride.z=stride.offset=stride.lift=0;stride.keys=pressed
}
function walkFrame(dt,forward,turn,pace){
 // All modal dialogs, loss of focus and touch/controller resets replace pressed.
 if(stride.keys!==pressed){stride.keys=pressed;stride.x=stride.z=0}
 const strength=pace/Math.max(1,Math.hypot(forward,turn));
 const vx=strength*(-forward*Math.sin(yaw)+turn*Math.cos(yaw));
 const vz=strength*(-forward*Math.cos(yaw)-turn*Math.sin(yaw));
 const tau=(forward||turn) ? .06 : .029,blend=-Math.expm1(-dt/tau);
 // Integrate the exponential response instead of using the frame-end speed.
 const dx=(vx-stride.x)*blend,dz=(vz-stride.z)*blend;
 const x=clamp(pos.x+vx*dt-dx*tau,navBounds.west,navBounds.east);
 const z=clamp(pos.z+vz*dt-dz*tau,navBounds.north,navBounds.south);
 stride.x+=dx;stride.z+=dz;
 if(!forward&&!turn&&Math.abs(stride.x)+Math.abs(stride.z)<.008)stride.x=stride.z=0;
 const before=pos.y;
 if(x!==pos.x||z!==pos.z){
  if(canTravel(x,z)){pos.x=x;pos.z=z}
  else stride.x=stride.z=0
 }
 pos.y=level(pos.x,pos.z)+1.94;
 // Critical damping with a linearly moving target. Evaluating the rise
 // over the whole frame avoids a frame-rate-dependent lead on slopes.
 const rise=pos.y-before,omega=17+2.8*Math.hypot(stride.x,stride.z);
 const u=omega*dt,fall=-Math.expm1(-u),k=1-fall,a=stride.lift+omega*stride.offset;
 stride.offset=clamp((stride.offset+a*dt)*k+rise*(u?k-2*fall/u:-1),-.32,.32);
 stride.lift=(stride.lift-omega*a*dt)*k+(dt?rise*(fall-u*k)/dt:0);
 camera.position.copy(pos);camera.position.y+=stride.offset
}
function frame(dt){
 // Camera, routes and shader animation advance on one visible-frame clock.
 clock.value+=dt;
 sampleHand(dt);
 let key=(...keys)=>keys.some(k=>!!pressed[k])?1:0,forward=key('KeyW','ArrowUp')-key('KeyS','ArrowDown'),turn=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),dy=key('KeyE')-key('KeyQ');
 if(Math.abs(pilot.y)>.105)forward=pilot.y;
 if(Math.abs(pilot.x)>.105)turn=pilot.x;
 if(playing&&(forward||turn||dy))stop();
 if(playing){filmTime+=dt;tour(filmTime)}
 if(mode==='drive'){
  const analog=!forward&&!!hand.pedal;
  driveFrame(dt,...laneControl(dt,forward||hand.pedal,turn||hand.turn,key('Space')||hand.brake),analog);
  render();return
 }
 const boost=key('ShiftLeft','ShiftRight')?3.7:1;
 if(mode==='walk')walkFrame(dt,forward,turn,2.3*boost);
 else{
  const move=boost*dt*26;
  pos.x=clamp(pos.x+move*(-forward*Math.sin(yaw)+turn*Math.cos(yaw)),navBounds.west,navBounds.east);
  pos.z=clamp(pos.z+move*(-forward*Math.cos(yaw)-turn*Math.sin(yaw)),navBounds.north,navBounds.south);
  const y=level(pos.x,pos.z,trail?.id===4?'road':trail?.id===5?'tunnel':'auto');
  pos.y=clamp(pos.y+dy*move,y+1.25,1450);
  camera.position.copy(pos)
 }
 camera.rotation.set(pitch,yaw,0,'YXZ');
 render()
}
// Static casters only. At a fixed sun angle, motion parallel to the light
// barely changes the required shadow footprint. Test the orthogonal drift.
const sunCenter=new V(),sunDelta=new V(),sunRight=new V(),sunUp=new V();
function updateSunCache(){
 const map=sun.shadow,cam=map.camera,d=sky.material.uniforms.light.value;
 const requested=clamp(pos.y*1.59,quality===2?71:65,997);
 const close=map.map&&lastShadow.distanceToSquared(pos)<(.46*cam.right)**2;
 // Preserve the texel pitch on ramps and during small altitude changes.
 const reuse=close&&Math.abs(requested-cam.right)<=cam.right*.115;
 const span=reuse?cam.right:requested;
 sunCenter.set(pos.x-Math.sin(yaw)*span*.49,10,pos.z-Math.cos(yaw)*span*.49);
 if(reuse){
  sunDelta.subVectors(sunCenter,sun.target.position);
  if(sunDelta.lengthSq()-sunDelta.dot(d)**2<((quality===2?.25:.285)*span)**2){
   // The light-space X axis is horizontal. On its Y axis, reserve room for
   // the chase camera when reversing uphill, including the longest arm.
   if(pos.y>200||Math.abs(sunDelta.subVectors(pos,sun.target.position).dot(sunUp))<span-15)return
  }
 }
 // The directional camera looks along -d with world Y up. Snap both image
 // axes, leaving depth and sunlight direction unchanged after recentering.
 sunRight.set(d.z,0,-d.x).normalize();
 sunUp.crossVectors(d,sunRight);
 const texel=2*span/map.mapSize.x;
 for(const axis of [sunRight,sunUp]){
  const v=axis.dot(sunCenter);
  sunCenter.addScaledVector(axis,Math.round(v/texel)*texel-v)
 }
 sun.target.position.copy(sunCenter);
 sun.position.copy(sunCenter).addScaledVector(d,1500);
 if(cam.right!==span){
  Object.assign(cam,{left:-span,right:span,top:span,bottom:-span,near:1,far:3200});
  cam.updateProjectionMatrix()
 }
 map.needsUpdate=true;lastShadow.copy(pos)
}
function render(){
 applyOptics();hfSyncCarShade();updateGuide();mistVisibility();
 updateNature7();
 // Offline reel and still-image tools supply their own wall clock.
 if(frozen)clock.value=performance.now()*.001;
 run11(clock.value);walkingLight.draw();sky.position.copy(camera.position);
 // Photography can change the active tree level without moving the eye.
 // Resolve it before deciding whether the previous sun map is reusable.
 if(typeof livingCampus==='function')livingCampus();
 updateSunCache();
 scene.fog.density=moods[tod][7]*(tod===3?.98:.78)/(1+pos.y*.0032);
 renderReflections();
 // Only the main pass may rebuild shadows. Reflection passes temporarily
 // hide objects or substitute simpler geometry.
 renderer.shadowMap.needsUpdate=sun.shadow.needsUpdate;
 if(stability&&!shotInProgress)stability.run();
 else if(filmFX)filmFX.draw();else renderer.render(scene,camera);
 if(typeof updateHUD==='function')updateHUD();
 if(!$('ui').classList.contains('gone')){map();updateBadge()}
}
const scale=.261;
function mapXY(x,z){return [220+(x-175)*scale,220+(z+304)*scale]}
// Only the heading and marker move. Repaint the static map when a route changes.
let mapBase, mapRoute, mapX, mapZ, mapYaw;
function drawMapBase(c){
 function trace(p){c.beginPath();for(let [x,z]of p)c.lineTo(...mapXY(x,z))}
 for(let p of D.bounds){trace(p);c.fillStyle='#346061';c.fill();c.lineWidth=2;c.strokeStyle='#efe6cc';c.stroke()}
 c.strokeStyle='#b4c3ad';c.lineWidth=1.7;for(let [p,w]of D.roads){c.strokeStyle=w<4?'#98b3a5':'#c3cbbd';c.lineWidth=w<4?.85:1.8;trace(p);c.stroke()}
 for(let p of D.blocks){trace(p);c.fillStyle='#d7e1d3';c.fill()}
 for(let p of [...D.lakes,D.river]){trace(p);c.fillStyle='#46afcc';c.fill()}
 if(trail||guide){trace((guide?.r||trail).points);c.lineWidth=guide?7:4;c.strokeStyle='#ffbc53';c.stroke()}
 c.fillStyle='white';c.font='bold 25px Arial';c.fillText('N',212,33);
}
function map(){
 const target=$('map');
 if(target.classList.contains('gone'))return;
 let l=0,t=0,r=440,b=440;
 if(!mapBase||mapRoute!==(guide||trail)){
  if(!mapBase){
   mapBase=document.createElement('canvas');mapBase.width=mapBase.height=440;
   mapBase.oncontextrestored=target.oncontextrestored=()=>{mapRoute=undefined}
  }
  const base=mapBase.getContext('2d');base.clearRect(0,0,440,440);drawMapBase(base);
  mapRoute=guide||trail
 }else{
  if(mapX===pos.x&&mapZ===pos.z&&mapYaw===yaw)return;
  // Restore only the previous marker. Its 22px tip plus the 4px stroke's miter fits within 30px.
  const [x,z]=mapXY(mapX,mapZ);
  l=Math.max(0,Math.floor(x)-30);r=Math.min(440,Math.ceil(x)+30);
  t=Math.max(0,Math.floor(z)-30);b=Math.min(440,Math.ceil(z)+30)
 }
 mapX=pos.x;mapZ=pos.z;mapYaw=yaw;
 const c=target.getContext('2d'),w=r-l,h=b-t;
 if(w>0&&h>0){c.clearRect(l,t,w,h);c.drawImage(mapBase,l,t,w,h,l,t,w,h)}
 let [x,z]=mapXY(pos.x,pos.z);c.save();c.translate(x,z);c.rotate(-yaw);c.fillStyle='#ff913e';c.strokeStyle='#ffffff';c.lineWidth=4;traceArrow(c);c.restore()
}
function traceArrow(c){c.beginPath();c.moveTo(0,-22);c.lineTo(15,16);c.lineTo(0,10);c.lineTo(-15,16);c.closePath();c.fill();c.stroke()}
const reviewRows=embeddedJSON("buildings");
function inspectStreet6(i){
 const item=D.roads[i]; if(!item)return;
 const [pts,w,label]=item;
 const arc=[0];
 for(let j=1;j<pts.length;j++)arc.push(arc[j-1]+Math.hypot(pts[j][0]-pts[j-1][0],pts[j][1]-pts[j-1][1]));
 const len=arc[arc.length-1];
 function along(t){
  let k=1;while(k<arc.length-1&&arc[k]<t*len)k++;
  const f=clamp((t*len-arc[k-1])/Math.max(.0001,arc[k]-arc[k-1]),0,1);
  return pts[k].map((v,a)=>v*f+pts[k-1][a]*(1-f))
 }
 let [x,z]=along(.5);
 for(let t of [.42,.57,.35,.71,.22,.85,.12,.92]){
  if(!blocked(x,z))break;
  [x,z]=along(t)
 }
 const [u,v]=along(.48),[a,b]=along(.52);
 const yaw6=Math.atan2(u-a,v-b);
 activeScene=-1;stability?.reset();
 stop();mode='fly';idx=label.includes('地下通道')?30:label==='西华路四段'?28:10;
 const height=level(x,z,idx===30?'tunnel':idx===28?'road':label.endsWith('桥')?'deck':'auto');
 const dist6=clamp(len*.38,57,240);
 const name=label||'未标名道路';
 feature=[name,null,null,[x,z],[x,z],yaw6,52];feature.street6=i;
 aimView(new V(x+Math.sin(yaw6+.32)*dist6*.57,height+dist6*.92,z+Math.cos(yaw6+.32)*dist6*.57),new V(x,height,z),51);
 $('dest').value='';$('title').textContent=name;
 $('chapter').textContent='R'+String(i+1).padStart(3,'0')+'　 /　'+Math.round(len)+' 米 · 中段定位';
 updateMode();lastShadow.x=1e5;
}


function focusFeature(i){
 const id=D.names[i][4], presets={'551178499':4,'1350866719':7,'228941785':8,'19323339':11,'19323481':15,'1349741928':16,'551178470':22,'1412377390':37,'1350180899':35}
 if(presets[id]!==undefined&&D.names[i].length>6){
  const k=presets[id];jump(k);feature=shots[k];$('dest').value='a'+i
  $('chapter').textContent=D.names[i][7]+'  /  OSM '+id;return
 }
 const selected=D.names[i];
 let [nm,x,z,n]=selected;setMode('fly');feature=null;
 n=n||4;
 let target=new V(x,level(x,z)+n*1.7,z);
 aim(new V(x+45,target.y+66,z+94),target,45);
 $('title').textContent=nm;$('chapter').textContent=(inPoly(x,z,D.bounds[0])?'西河片区':'西山片区')+'  /  地标定位';
 if(selected.length>6){
   const [,xx,zz,floors,key,span,label,region]=selected
   const dist=Math.min(415,Math.max(54,span*1.53,n*6.5))
   aim(new V(xx+dist*.32,target.y+dist*.92,zz+dist*.73),target,45)
   $('chapter').textContent=region+'  /  OSM '+key+'  /  '+(floors?floors+' 层（地图标注）':'层数待核')
   if(nm==='未命名轮廓')$('title').textContent=nm+' '+key
 }
 $('badge').textContent=nm;
 let nearest=null,distance=Infinity;
 for(let [line,w]of D.roads){
  if(w<5)continue;
  for(let j=1;j<line.length;j++){
   let [a,b]=line[j-1],[c,d]=line[j],L=(c-a)**2+(d-b)**2;
   let t=clamp(((x-a)*(c-a)+(z-b)*(d-b))/L,0,1),X=a+(c-a)*t,Z=b+(d-b)*t,dist=Math.hypot(x-X,z-Z);
   if(dist<distance&&!blocked(X,Z)){distance=dist;nearest=[X,Z]}
  }
 }
 // The closest point to the third canteen is on its stairs. Use the road for cars.
 const drive=id==='1412377390'?shots[presets[id]][4]:nearest;
 if(nearest)feature=[nm,null,null,nearest,drive,Math.atan2(nearest[0]-x,nearest[1]-z),45];
}
let feature=null;
let trail=null, routeSeek, routes=[];
function setupRoutes(){
 const group=document.createElement('optgroup');group.label='沿路漫游 · 可拖动进度';
 const lines=name=>D.roads.filter(r=>r[2]===name).map(r=>r[0].slice());
 const reverse=name=>lines(name)[0].reverse();
 const tx=lines('通贤路').sort((a,b)=>a[0][1]-b[0][1]);
 const data=[
  ['迎曦湖环线',5,lines('迎曦湖步道')[0]],
  ['通贤路 · 经通贤桥',12,[...tx[0].reverse(),...reverse('通贤桥'),...tx[1].reverse()]],
  ['彩虹大道 · 经飞虹桥',13,[...reverse('彩虹大道一段'),...reverse('飞虹桥'),...reverse('彩虹大道二段')]],
  ['五环大道环线',8,lines('五环大道')[0]],
  ['西华路四段 · 连穿两座天桥',28,[[-155,-220.07],[268,-259.76]]],
  ['朝阳门旁地下通道 · 推定',29,lines('朝阳门旁地下通道（推定）')[0]],
  ['田家炳 · 两条跨路连廊',38,[[314.06,-27],[244.58,26.07],[264.09,44.85],[311.48,89.31],[370.67,41.99]]],
  ['灯塔路 · 第三食堂台阶（推定）',41,[[-419.18,-53.65],[-426.43,-30.77],[-433.68,-7.89],[-432.19,-7.43],[-428.35,-6.21],[-425.1,-5.17],[-420.34,-3.66]]],
  ['李园 · 从临街步道上二楼',43,[...lines('李园扶梯前步道')[0],...D.liStairs[0],...D.liLanding13]],
 ['五环大道 · 纵穿三排公寓（部分推估）',48,D.roads.filter(r=>r[2].startsWith('公寓纵向通道')).flatMap(r=>r[0])]];
 routes=data.map(([name,shot,line],id)=>{
  const points=[],dist=[];let length=0;
  for(const p of line){
   if(points.length){
    const q=points[points.length-1],delta=Math.hypot(p[0]-q[0],p[1]-q[1]);
    if(delta<.01)continue;
    length+=delta
   }
   points.push(p);dist.push(length)
  }
  group.append(new Option(name,'r'+id));
  return {id,name,shot,points,dist,length,at:0}
 });
 $('dest').append(group);
 routeSeek=document.createElement('input');
 Object.assign(routeSeek,{type:'range',min:0,step:.1,hidden:true});
 routeSeek.setAttribute('aria-label','沿路漫游进度');
 routeSeek.style.cssText='pointer-events:auto;width:min(330px,55vw);accent-color:#ffd18c;cursor:pointer;margin:0 0 10px';
 $('title').after(routeSeek);
 routeSeek.oninput=()=>{if(trail)filmTime=routeSeek.value/routeSpeed};
 // Keyboard changes must not send the next arrow to the walking controls.
 routeSeek.onpointerup=()=>routeSeek.blur()
}
let routeSpeed=5.2;
function beginRoute(id){
 const r=routes[id];jump(r.shot);trail=r;routeSpeed=id===9?1.96:id===8?1.17:id===7?1.65:id===6?2.35:5.2;playing=true;
 routeSeek.hidden=false;routeSeek.max=r.length;routeSeek.value=0;
 $('dest').value='r'+id;$('chapter').textContent='沿路漫游　/　'+Math.round(r.length)+' 米';
 $('title').textContent=r.name;filmTime=0;updateMode();
 $('note').textContent='拖动进度条定位 · 按方向键或拖动画面接管步行';
 followRoute(0)
}
function leaveRoute(){
 trail=null;routeSeek.hidden=true;mode='walk';info(idx)
}
function routeSample(r,d,out=new V(),planar=false){
 const {points,dist,length}=r;
 d=clamp(d,0,length);
 let i=1;while(i<dist.length-1&&dist[i]<d)i++;
 const t=(d-dist[i-1])/(dist[i]-dist[i-1]);
 const x=points[i-1][0]*(1-t)+points[i][0]*t,z=points[i-1][1]*(1-t)+points[i][1]*t;
 return out.set(x,planar?0:level(x,z,r.id===8?'li13':r.id===4?'road':r.id===5?'tunnel':r.id===1||r.id===2?'deck':'auto')+1.94,z)
}
// Evaluate a cubic B-spline at the requested distance. Cache only the knots
// that are visited. Driving and the progress bar keep the original polyline.
const trailEye=new V(),trailAhead=new V(),trailBehind=new V();
function trailKnot(r,i){
 const {count,step,knots}=r.spline;
 if(knots[i])return knots[i];
 const t=i*step;
 if(i===0||i===count)return knots[i]=routeSample(r,t);
 // Extrapolate the end controls so starting and finishing positions stay exact.
 if(i<0||i>count){
  const edge=i<0?0:count;
  return knots[i]=trailKnot(r,edge).clone().multiplyScalar(2).sub(trailKnot(r,2*edge-i))
 }
 // Average a tread over the sampling interval before interpolation.
 const p=new V();
 for(let j=-3;j<=3;j+=2)p.add(routeSample(r,t+j*step/8));
 return knots[i]=p.multiplyScalar(.25)
}
function trailPoint(r,d,out){
 if(!r.spline){
  const count=Math.ceil(r.length/Math.min(1.26,.38*routeSpeed));
  r.spline={count,step:r.length/count,knots:[]}
 }
 const {count,step}=r.spline;
 const u=clamp(d/step,0,count),i=Math.min(count-1,Math.floor(u)),t=u-i,v=1-t;
 return out.set(0,0,0).addScaledVector(trailKnot(r,i-1),v*v*v/6)
  .addScaledVector(trailKnot(r,i),(4-6*t*t+3*t*t*t)/6)
  .addScaledVector(trailKnot(r,i+1),(4-6*v*v+3*v*v*v)/6)
  .addScaledVector(trailKnot(r,i+2),t*t*t/6)
}
function followRoute(t){
 const r=trail,d=r.at=clamp(t*routeSpeed,0,r.length);
 routeSeek.value=d;
 // A slightly longer sight line eases the hairpin by Yingxi Lake.
 const span=r.id===0?8:6,p=trailPoint(r,d,trailEye);
 const dir=trailPoint(r,d+2+span,trailAhead).sub(trailPoint(r,d+2-span,trailBehind));
 dir.y=clamp(dir.y,r.id===5?-4:-.8,r.id===8?5.7:r.id===5?4:.8)-.23;
 aim(p,dir.add(p),65);
 if(d>=r.length)stop()
}

function setup(){
 const canvas=$('world');
 function releaseInput(){
  lockHand();
  if(guide)guide.cruise=false;
  pressed={};speed=0;clearStick();
  if(drag&&canvas.hasPointerCapture(drag.pointerId))canvas.releasePointerCapture(drag.pointerId);
  drag=null
 }
 window.addEventListener('blur',releaseInput);
 document.addEventListener('visibilitychange',()=>{previous=null;if(document.hidden)releaseInput()});
 $('dest').addEventListener('focus',releaseInput);
 routeSeek.addEventListener('focus',releaseInput);
 for(let i=0;i<shots.length;i++)$('dest').add(new Option(shots[i][0],i));
 let more=document.createElement('optgroup');more.label='更多楼宇';
 D.names.forEach(([nm],i)=>{if(!['朝阳楼','体育中心','图书馆','钟鼓楼','实训楼'].includes(nm))more.append(new Option(nm,'a'+i))});$('dest').append(more);
 for(const region of ['西河','西山']){
   const catalog=document.createElement('optgroup');catalog.label=region+' · 按核对表序号定位'
   for(const row of reviewRows.filter(r=>r[7]===region)){
     const at=D.names.push(row)-1
     catalog.append(new Option(row[6]+' · '+row[4],'a'+at))
   }
   $('dest').append(catalog)
 }
 $('dest').onchange=e=>{let v=e.target.value;if(v.startsWith('r'))beginRoute(+v.slice(1));else if(v.startsWith('a'))focusFeature(+v.slice(1));else jump(+v);e.target.blur()};
 $('back').onclick=()=>guide?startJourney(guide.k):isSceneActive()?pickScene(activeScene):trail?beginRoute(trail.id):feature?.street6!==undefined?inspectStreet6(feature.street6):feature?focusFeature(+$('dest').value.slice(1)):jump(idx);$('time').onclick=()=>light((tod+1)%moods.length);
 $('help').onclick=()=>{releaseInput();$('about').showModal()};
 $('pic').onclick=()=>{render();let a=document.createElement('a');a.download=$('title').textContent+'.png';a.href=canvas.toDataURL();a.click()};
 $('film').onclick=()=>{
  releaseInput();if(trail){stop();return}
  playing=!playing;mode='fly';filmTime=0;
  if(playing)tour(0);
  updateMode()
 };
 for(let m of ['fly','walk','drive'])$(m).onclick=()=>{releaseInput();setMode(m)};
 canvas.onpointerdown=e=>{if(drag||e.button!==0)return;if(playing)stop();drag=e;canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{
  if(drag?.pointerId!==e.pointerId)return;
  if(mode==='drive'){
   cameraOrbit-=(e.clientX-drag.clientX)*.0058;
   cameraLift=clamp(cameraLift+(e.clientY-drag.clientY)*.012,-.74,4.3);drag=e;return
  }
  yaw-=(e.clientX-drag.clientX)*.0034;pitch=clamp(pitch-(e.clientY-drag.clientY)*.0034,-1.54,1.54);drag=e
 };
 canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>{if(drag?.pointerId===e.pointerId)drag=null};
 canvas.onwheel=e=>{
  if(mode==='drive'){driveZoom=clamp(driveZoom+e.deltaY*.024,-17,18);return}
  const fov=clamp(camera.fov+e.deltaY*.035,20,88);
  if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
 };
 let mapPointer=null;
 $('map').onpointerup=e=>{mapPointer={x:e.clientX,y:e.clientY,t:e.timeStamp}};
 $('map').onclick=e=>{
  releaseInput();
  const canvas=$('map'),r=canvas.getBoundingClientRect();
  const point=mapPointer&&Math.abs(e.timeStamp-mapPointer.t)<100?mapPointer:{x:e.clientX,y:e.clientY};
  const wx=r.width-2*canvas.clientLeft,wz=r.height-2*canvas.clientTop;
  const convert=(u,s)=>Math.abs(u)<.52?0:u*440/s/scale;
  const x=convert(point.x-r.left-r.width/2,wx)+175;
  const z=convert(point.y-r.top-r.height/2,wz)-304;
  mapPointer=null;
  setMode('fly');feature=null;pos.set(x,level(x,z)+109,z);pitch=-1.14;info(10)
 };
 const movement=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD']);
 window.onkeydown=e=>{
  if(e.repeat&&e.code!=='Space')return;
  if(document.hidden||document.querySelector('dialog[open]')||e.defaultPrevented||e.isComposing||e.keyCode===229||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.target.isContentEditable||['SELECT','TEXTAREA'].includes(e.target.tagName)||(e.target.tagName==='INPUT'&&e.code!=='Escape'))return;
  if(e.code==='Space'){
   if(e.target.tagName==='BUTTON'&&mode!=='drive')return;
   e.preventDefault()
  }
  if(e.repeat)return;
  // A quick tap may have ended by the next frame. Hand over now without holding the key longer.
  if(playing&&(movement.has(e.code)||e.code==='KeyQ'||e.code==='KeyE'))stop();
  if(guide?.cruise&&(movement.has(e.code)||e.code==='Space'))guide.cruise=false;
  if(e.code==='KeyH')toggleQuiet();
  if(e.code==='KeyM')$('map').classList.toggle('gone');
  if(e.code==='Escape'){if(mode==='drive')pos.copy(camera.position);setMode('fly');$('ui').classList.remove('gone');syncHUD()}
  pressed[e.code]=true
 };
 window.onkeyup=e=>pressed[e.code]=false
}
// The scene starts with a 16-bit grid, so its 32-bit vertex records are
// unaligned. Fill each final array directly and let old gzip blocks go.
function campusReader(pack){
 let cursor=0,block=new Uint8Array(0),offset=0;
 const input=new ReadableStream({pull(controller){
  if(cursor===pack.length){controller.close();return}
  const end=Math.min(cursor+524288,pack.length); // Whole base64 quartets.
  controller.enqueue(decodeB64(pack.slice(cursor,end)));cursor=end
 }});
 const reader=input.pipeThrough(new DecompressionStream('gzip')).getReader();
 const little=new Uint8Array(new Uint16Array([1]).buffer)[0]===1;
 async function fill(array){
  const dst=new Uint8Array(array.buffer);
  for(let pos=0;pos<dst.length;){
   if(offset===block.length){
    const {done,value}=await reader.read();
    if(done)throw Error('场景数据长度异常');
    block=value;offset=0
   }
   const count=Math.min(block.length-offset,dst.length-pos);
   dst.set(block.subarray(offset,offset+count),pos);pos+=count;offset+=count
  }
  if(!little){
   const size=array.BYTES_PER_ELEMENT;
   for(let i=0;i<dst.length;i+=size)dst.subarray(i,i+size).reverse()
  }
  return array
 }
 return {
  grid:()=>fill(new Int16Array(551*601)),
  async positions(n){
   const points=await fill(new Float32Array(n*3)),mm=new Int32Array(points.buffer);
   for(let i=0;i<points.length;i++)points[i]=mm[i]/1000;
   return points
  },
  async finish(){
   if(offset!==block.length||!(await reader.read()).done)throw Error('场景数据长度异常');
   reader.releaseLock();block=null
  }
 }
}
async function start(){
 const progress=async t=>{$('progress').textContent=t;await new Promise(r=>setTimeout(r,12))};
 await progress('展开地形与校园道路…');
 const data=campusReader(PACK);
 grid=await data.grid();baseHeight=surfaceHeight(grid);
 await progress('读取天空、路面与建筑材质…');
 // Photos and video copy the current frame synchronously after render().
 renderer=new T.WebGLRenderer({canvas:$('world'),antialias:false,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
 pickAdapter();renderer.autoClearStencil=false;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.99;
 scene=new T.Scene();scene.matrixAutoUpdate=false;scene.fog=new T.FogExp2(0xffe4be,.00097);
 camera=new T.PerspectiveCamera(46,1,.38,6800);window.onresize=deferViewResize;resizeView();
 window.addEventListener('blur',resumePace);window.addEventListener('focus',resumePace);
 document.addEventListener('visibilitychange',resumePace);
 hemi=new T.HemisphereLight(0xdeeefe,0xaea89a,1.8);scene.add(hemi);
 sun=new T.DirectionalLight();scene.add(sun,sun.target);sun.castShadow=true;
 setupCampusSun();
 sun.shadow.mapSize.set(3072,3072);sun.shadow.radius=2.05;sun.shadow.normalBias=.028;sun.shadow.bias=-.000012;sun.shadow.autoUpdate=false;
 noise=noiseTexture();
 if(!renderer.capabilities.isWebGL2){
  // Preserve the packed bytes before their first upload. WebGL 1
  // exposes single-channel masks as luminance, and the low height
  // byte as alpha instead of green. All filters stay unchanged.
  for(const mask of [noise,bank6,crown11])mask.format=T.LuminanceFormat;
  baseHeight.format=T.LuminanceAlphaFormat
 }
 await loadImages();makeLampField();
 await progress('建立西河与西山的三维场景…');
 for(let [k,n] of D.chunks){
  const ar=await data.positions(n);
  const surfaceData=k==='sidewalk'?cleanAbutments(ar):fitAvenue(k,ar);
  if(k==='wi10wood')addWillowFronds(surfaceData);
  addCampusSurface(k,surfaceData,(geom,v)=>geom.setAttribute('normal',campusNormals(v)))
 }
 await data.finish();sourceKeys.clear();
 await progress('种植林荫道，计算树冠和屋顶高度…');
 grove();treeRange(true);captureHeights();skyDome();vehicle();street11();
 if(typeof createLandscape==='function')createLandscape();
 setupRoutes();
 const requested=new URLSearchParams(location.search).get('quality');
 setQuality(/^[012]$/.test(requested)?Number(requested):compactGPU||innerWidth<690?0:1);light(1);jump(5);
 await progress('准备光照、玻璃和湖面倒影…');
 // Include the hidden vehicle and route markings, so switching to driving
 // does not link their paint, glass and lighting programs during a turn.
 chevrons=guideMesh();chevrons.visible=false;
 if(renderer.compileAsync){
  const old=renderer.getRenderTarget();
  try{
   if(filmFX)renderer.setRenderTarget(filmFX.target);
   const ready=renderer.compileAsync(scene,camera);
   for(const name of ['day','evening','sunset','rainSky'])renderer.initTexture(tiles[name]);
   await ready;
   if(!filmFX){
    // Direct rendering uses display colour transforms. Offscreen reflections
    // use linear output and need a separate program on the economy preset.
    renderer.setRenderTarget(surfaceBuffer);
    await renderer.compileAsync(scene,camera)
   }
  }finally{renderer.setRenderTarget(old)}
 }

 // Let the driver upload vehicle buffers before the first user gesture.
 // Render behind the loading screen with no elapsed simulation time.
 await progress('准备车辆与道路指引…');
 startJourney(0);frame(0);
 jump(5);camera.layers.disable(3);cabinProbe.mood=-1;
 await progress('进入华凤校区…');
 setup();
 if(typeof prepareHUD==='function')prepareHUD();
 light(1);jump(5);resizeView();
 function loop(t){
  if(!frozen&&!document.hidden){
   paceFrame(t);
   const dt=clamp((t-(previous??t))/1000,0,.08);
   previous=t;frame(dt)
  }else previous=null;
  requestAnimationFrame(loop)
 }
 window.moveToShot=jump;window.testMood=light;
 window.captureFrame=t=>{frozen=true;resizeView();setMode('fly');tour(t);frame(0);return renderer.domElement.toDataURL('image/jpeg',.96)};
 const locate=()=>{
  const still=/^#(car|view)-([0-9]+)-([0-4])$/.exec(location.hash);
  if(still&&shots[+still[2]]){
   light(+still[3]);jump(+still[2]);
   if(still[1]==='car'){cameraRig=0;setPaint(0);setMode('drive')}
   return
  }
  if(/^#drive-[0-3]$/.test(location.hash)){startJourney(+location.hash.slice(-1));return}
  if(/^#scene-[0-9]+$/.test(location.hash)){pickScene(+location.hash.slice(7));return}
  if(/^#road-[0-9]+$/.test(location.hash)){inspectStreet6(+location.hash.slice(6)-1);return}
  if(/^#route-[0-9]$/.test(location.hash)){beginRoute(+location.hash.slice(-1));return}
  if(/^#view-\d+$/.test(location.hash)){
    let k=Number(location.hash.slice(6));if(shots[k])jump(k);return
  }
  const at=D.names.findIndex(row=>row.length>6&&'#osm-'+row[4]===location.hash)
  if(at>=0){$('dest').value='a'+at;focusFeature(at)}
 }
 locate();window.addEventListener('hashchange',locate)
 frame(0);$('load').remove();window.ready=true;requestAnimationFrame(loop)
}
start().catch(err=>{console.error(err);$('progress').textContent='请使用开启硬件加速的新版 Chrome 或 Edge。'+err.message})
