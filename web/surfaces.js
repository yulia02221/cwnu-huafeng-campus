// Metre-space road wear, wet reflections, directional lamp pools and glazing.
let lampField;
// The four radii and bay counts follow model/18_tower.py. The site model
// relocates the footprint to (134, -99) before constructing the eaves.
function skylineFinish(s,k){
 // Silhouette coverage falls below a pixel on the calligraphy. Compensate
 // the sunlit faces only, leaving the bronze relief and night lighting alone.
 if(k==='mottogold'){
  s.uniforms.mottoLight=weatherUniform;
  s.fragmentShader='uniform vec4 mottoLight;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   diffuseColor.rgb*=1.+.5*(1.-mottoLight.y)*smoothstep(60.,115.,distance(wp,cameraPosition));`)
 }
 if(k==='sun'||k==='gold'){
  s.uniforms.tileWeather=weatherUniform;
  s.fragmentShader='uniform vec4 tileWeather;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   vec2 localRoof=mat2(.97457,.22406,-.22406,.97457)*(wp.xz-vec2(134.,-99.));
   if(max(abs(localRoof.x),abs(localRoof.y))<7.4 && wp.y>48.67){
    vec2 along=abs(localRoof.x)>abs(localRoof.y)?localRoof.yx:localRoof;
    vec2 roof=wp.y<52.?vec2(7.16,30.):wp.y<57.?vec2(6.94,29.):wp.y<60.25?vec2(6.75,28.5):vec2(6.99,29.5);
    vec2 pan=vec2((1.+along.x/max(.17,abs(along.y)))*roof.y,(roof.x-abs(along.y))*3.17);
    vec2 footprint=max(vec2(.001),fwidth(pan));
    vec2 seam=1.-smoothstep(vec2(.016),vec2(.021)+footprint,abs(fract(pan+.5)-.5));
    seam*=1.-smoothstep(vec2(.12),vec2(.65),footprint);
    float ceramic=texture2D(pattern,(floor(pan)+.5)/512.).r;
    float shade=(.857+.258*ceramic)*(1.-.43*seam.y-.22*seam.x);
    diffuseColor.rgb*=vec3(.76,.555,.44)*shade;
    totalEmissiveRadiance*=.11*shade;
    roughnessFactor=.31+.18*ceramic-.155*tileWeather.x;
   }`)
 }
 if(k==='hills'){
  // Preserve a little reflected light from distant slopes in clear air.
  // Fade that contribution out in the rain and before the DEM boundary.
  s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',`
   vec3 ridgeLight=gl_FragColor.rgb;
   #include <fog_fragment>
   #ifdef USE_FOG
    vec2 away=abs(wp.xz-vec2(200.,-300.))/vec2(1200.,1100.);
    float reach=length(wp.xz-cameraPosition.xz);
    float ridge=smoothstep(1.,1.36,max(away.x,away.y))*smoothstep(920.,1710.,reach);
    float reveal=(1.-smoothstep(1550.,5400.,reach))*(1.-.86*weather.z);
    float canopy=texture2D(pattern,wp.xz*.00024).r;
    vec3 slope=ridgeLight*vec3(.65,.84,1.03)*(.62+.77*canopy);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,slope,.256*ridge*reveal);
   #endif`)
 }
}
function makeLampField(){
 const c=document.createElement('canvas');c.width=c.height=2048;
 const ctx=c.getContext('2d');ctx.fillStyle='black';ctx.fillRect(0,0,2048,2048);
 ctx.globalCompositeOperation='lighter';
 for(const [x,y,z] of D.lamps){
  const h=clamp(y-level(x,z),2.8,6.4);
  const u=848+x,v=1328-z,r=h*2.45;
  const g=ctx.createRadialGradient(u,v,0,u,v,r);
  g.addColorStop(0,'white');g.addColorStop(.25,'#adadad');g.addColorStop(.6,'#353535');g.addColorStop(1,'black');
  ctx.fillStyle=g;ctx.fillRect(u-r,v-r,r*2,r*2)
 }
 lampField=new T.CanvasTexture(c);lampField.flipY=false;
}
// Integral of periodic strips over the screen footprint, in tile units.
// A 1 cm joint should not turn into a fully dark pixel at grazing angles.
const masonryFilter=`
 vec2 stripArea(vec2 t,vec2 width){
  return floor(t)*width+min(fract(t),width);
 }
 vec2 jointCoverage(vec2 cell,vec2 width){
  vec2 span=max(fwidth(cell),vec2(.001));
  vec2 origin=fract(cell)+.5*width;
  vec2 mask=(stripArea(origin+.5*span,width)-stripArea(origin-.5*span,width))/span;
  return mix(clamp(mask,0.,1.),width,smoothstep(vec2(.69),vec2(1.3),span));
 }
 // Interpolate adjacent tile colours only across the edge crossing a pixel.
 // Mip selection uses continuous coordinates rather than a stepped floor().
 float tileTone(sampler2D tex,vec2 cell){
  vec2 span=clamp(fwidth(cell),.001,1.);
  vec2 d=fract(cell)-.5;
  vec2 centre=floor(cell)+.5+sign(d)*max(vec2(0.),(abs(d)-.5)/span+.5);
  #if __VERSION__ >= 300
   return textureGrad(tex,centre/512.,dFdx(cell)/512.,dFdy(cell)/512.).r;
  #else
   // WebGL 1 has no core textureGrad. Keep UVs continuous when the
   // projected tile is smaller than a pixel so implicit mip levels settle.
   float farTile=smoothstep(.4,1.,max(span.x,span.y));
   return texture2D(tex,mix(centre,cell,farTile)/512.).r;
  #endif
 }
`;
function surfacePass(s,k,surface,land,glass){
 const road=surface==='road',stones=['footpath','gwalk','sidewalk'].includes(k);
 const paint=['safetyline','stripe','gstripe','chalk'].includes(k);
 const paving=road||stones||paint||['stone','tread','pave','curb','edging','s12Lane','ly12Pave','kPave12','fhdeck'].includes(k);
 const stone=['stone','tread','pave','curb','edging','stonebase','ash','riser','fhdeck','t13Tile','t13Stone','kStep12','kBase12','ly12Pave','kPave12','sc9Stone','s11paving','s12Stair'].includes(k);
 const boulder=['tread','ash','stonebase','m8Rock','m8DarkRock'].includes(k);
 if(stone||stones||surface==='wall')s.fragmentShader=masonryFilter+s.fragmentShader;
 const facade=surface==='wall',pane=glass&&k!=='lake'&&k!=='solar';
 const hedge=['hedge5','hedge6','hedge','mlLeaf','mlLeaf2','mlLeaf3'].includes(k);
 if(!(paving||land||facade||pane||hedge||stone||boulder||k==='lake'))return;
 Object.assign(s.uniforms,{weather:weatherUniform,dayVector:day10});
 s.fragmentShader='uniform vec4 weather;uniform vec3 dayVector;\n'+s.fragmentShader;
 const inject=(tag,code)=>{const marker='#include <'+tag+'>';s.fragmentShader=s.fragmentShader.replace(marker,tag==='opaque_fragment'?code+'\n'+marker:marker+'\n'+code)};
 if(stone||boulder)stoneFinish(s,k,inject,stone,boulder);
 if(paint){
  Object.assign(s.uniforms,{tarMask:{value:tiles.road},paintRelief:{value:tiles.roadN}});
  s.fragmentShader='uniform sampler2D tarMask,paintRelief;\n'+s.fragmentShader;
  inject('roughnessmap_fragment',`
   vec2 paintUV=mat2(.992,.126,-.126,.992)*wp.xz*.333333;
   float chip=texture2D(tarMask,paintUV).g;
   float fleck=texture2D(pattern,wp.xz*.12).r;
   float paintWear=texture2D(pattern,wp.xz*.0041).r;
   float loss=1.-smoothstep(.17,.32,.72*chip+.16*fleck+.12*paintWear);
   diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.84,.88,.92)*(.69+.63*chip+.16*paintWear),vec3(.091,.082,.076),loss*.94);
   roughnessFactor=.52+.27*fleck;`);
  inject('normal_fragment_maps',`
   vec2 relief=texture2D(paintRelief,paintUV).xy-.5;
   normal=normalize(normal+mat3(viewMatrix)*vec3(relief.x,0.,relief.y)*.56);`)
 }
 if(road||stones){
  const bricks=k==='sidewalk'||k==='gwalk';
  s.uniforms.micro={value:road?tiles.roadN:bricks?tiles.bricksN:tiles.paversN};
  s.uniforms.photo={value:road?tiles.road:bricks?tiles.bricks:tiles.pavers};
  s.fragmentShader='uniform sampler2D micro,photo;\n'+s.fragmentShader;
  inject('roughnessmap_fragment',`
   vec2 worldTile=mat2(.992,.126,-.126,.992)*wp.xz*${road?'.333333':bricks?'.40':'.391'};
   vec3 albedo=texture2D(photo,worldTile).rgb;
   vec3 microData=texture2D(micro,worldTile).rgb;
   vec2 tangentNoise=microData.rg*2.-1.;
   float regionBlend=texture2D(pattern,wp.xz*.00064).r;
   ${road?`
    vec2 asphaltUV=mat2(-.6,-.8,.8,-.6)*worldTile*.81+vec2(.77,.48);
    vec3 altTex=texture2D(photo,asphaltUV).rgb;
    vec3 altN=texture2D(micro,asphaltUV).rgb;
    float regrain=smoothstep(.19,.78,regionBlend)*.84;
    tangentNoise=mix(tangentNoise,mat2(-.6,.8,-.8,-.6)*(altN.xy*2.-1.),regrain);
    albedo=mix(albedo,altTex,regrain);
    float tar=clamp(dot(albedo,vec3(.31,.56,.13))*2.84,.3,2.1);
    diffuseColor.rgb*=mix(1.,tar*tar, .72)*vec3(.81,.854,.917);
    diffuseColor.rgb*=.86+.23*smoothstep(.12,.83,regionBlend);
    // Paired wear bands follow the two bridge axes, not the view or the car.
    vec2 rel=wp.xz-(wp.x>50.?vec2(160.508,-233.381):vec2(-50.174,-216.751));
    vec2 bearing=wp.x>50.?vec2(-.12088,-.99267):vec2(-.09914,-.99507);
    vec2 deck=vec2(dot(rel,vec2(bearing.y,-bearing.x)),dot(rel,bearing));
    float inLane=(1.-smoothstep(4.7,6.,abs(deck.x)))*(1.-smoothstep(22.,35.,abs(deck.y-21.)));
    float rut=abs(abs(abs(deck.x)-1.92)-.79);
    float rubber=inLane*(1.-smoothstep(.06,.38,rut))*(.63+.37*texture2D(pattern,deck*vec2(.012,.00029)).r);
    diffuseColor.rgb*=1.-.175*rubber;
    microData.b=mix(microData.b,altN.b,regrain)-.12*rubber;
   `:`
    vec3 aggregate=pow(max(vec3(.01),albedo*${bricks?'vec3(2.14,2.26,2.46)':'vec3(1.61,1.65,2.045)'}),vec3(1.69));
    diffuseColor.rgb*=clamp(mix(vec3(1.),aggregate,.815),.22,1.68);
   `}
   float pore=smoothstep(.3,.68,microData.b);
   roughnessFactor=clamp(.39+.47*pore+.076*(regionBlend-.5),.42,.95);`);
  inject('normal_fragment_maps',`
   vec2 slope=mat2(.992,-.126,.126,.992)*tangentNoise;
   vec3 reliefVector=vec3(slope.x,0.,slope.y);
   normal=normalize(normal+mat3(viewMatrix)*reliefVector*${road?'.51':'.38'}*(1.-weather.x*.62));`)
 }
 if(land){
  inject('roughnessmap_fragment',`
   float meadowNoise=texture2D(pattern,wp.xz*.00039).r;
   vec3 grassBase=vec3(.121,.182,.057)*(.57+.66*meadowNoise);
   grassBase*=clamp(pow(weeds*vec3(1.63,1.87,2.68),vec3(2.07)),vec3(.21),vec3(1.98));
   grassBase*=.56+.44*contact;
   diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.717,.874,.908),grassBase,${k==='hills'?'.25':'.53'});
   diffuseColor.rgb*=1.-.24*weather.x;`);
  if(k==='hills')inject('roughnessmap_fragment',`
   // Vertical clipped shrubs share a material with the horizontal lawns.
   // Project the leaf shadow layer onto the actual face of the hedge.
   if(norm.y<.08){
    vec2 border=vec2(wp.x*.73+wp.z,wp.y);
    float speck=texture2D(pattern,border*.088).r;
    float bunch=texture2D(pattern,border*.009).r;
    vec3 hedge=vec3(.038,.072,.013)*(.33+speck*.66+bunch*.49);
    diffuseColor.rgb=hedge*(.28+.66*smoothstep(.09,1.1,clearance));
   }`)
 }
 if(facade){
  inject('roughnessmap_fragment',`
   float strata=texture2D(pattern,vec2(wp.x+.7*wp.z,wp.y*.09)*.0148).r;
   roughnessFactor=.21+.605*texture2D(fineNormal,tileUV).b+.112*strata-weather.x*.21;
   diffuseColor.rgb*=vec3(.975,.985,1.)*(1.-weather.x*(.105+.138*strata));`);
  if(k==='city')inject('opaque_fragment',`
   vec2 towers=vec2(wp.x+.83*wp.z,wp.y)/vec2(3.28,3.1);
   vec2 tb=abs(fract(towers)-.5);
   float windowBand=(1.-smoothstep(.27,.33,tb.x))*(1.-smoothstep(.249,.32,tb.y))*(1.-norm.y);
   outgoingLight*=1.-.635*windowBand;
   if(weather.y>0.){
    float toneCity=texture2D(pattern,(floor(towers)+.5)/512.).r;
    outgoingLight+=vec3(1.,.56,.26)*smoothstep(.65,.96,toneCity)*weather.y*windowBand;
   }`)
 }
 if(pane&&!roomGlass.has(k)){
  inject('opaque_fragment',`
   vec3 axis=normalize(cross(dFdx(wp),dFdy(wp)));
   float glazing=pow(clamp(1.-abs(dot(axis,I)),0.,1.),3.);
   vec2 wallCell=vec2(wp.x*.82+wp.z,wp.y)/vec2(3.46,3.32);
   float bay=texture2D(pattern,(floor(wallCell)+.5)/512.).r;
   vec2 fr=fract(wallCell-vec2(dot(I,vec3(axis.z,0.,-axis.x)),I.y)*.116);
   float warm=smoothstep(.385,.63,bay)*weather.y;
   vec3 lampTint=mix(vec3(1.,.54,.21),vec3(.97,.84,.65),smoothstep(.58,.97,bay));
   float mullion=.47+.53*smoothstep(.012,.075,min(fr.x,1.-fr.x));
   float blind=.6+.4*smoothstep(.18,.26,fr.y+.48*(bay-.5));
   vec3 inside=lampTint*(.49+bay*.44)*warm*blind*mullion;
   vec3 worldReflection=clouds(normalize(r+vec3(0.,.035*(bay-.5),0.)))*vec3(.50,.70,.81);
   outgoingLight=outgoingLight*mix(.63,.91,glazing)+worldReflection*(.07+.17*glazing)*smoothstep(-.12,.24,r.y)+inside;`)
 }
 if(hedge){
  inject('opaque_fragment',`
   vec3 hedgeN=normalize(cross(dFdx(wp),dFdy(wp)));
   vec2 ph=abs(hedgeN.y)>.61?wp.xz:vec2(wp.x+.937*wp.z,wp.y);
   float shade=texture2D(pattern,ph*.083).r;
   float bunch=texture2D(pattern,ph*.016).r;
   outgoingLight=outgoingLight*vec3(.85,1.04,.92)*(.69+.48*shade)+vec3(.012,.025,.005)*(.25+.64*bunch)*(.37+abs(hedgeN.y));`)
 }
 if(!paving&&!land)return;
 s.uniforms.poolMap={value:lampField};s.uniforms.hfSignal=hfSignal;
 s.fragmentShader='uniform sampler2D poolMap; uniform vec4 hfSignal;\n'+s.fragmentShader;
 inject('opaque_fragment',`
  float laneLight=0.;
  if(weather.y>0.){
   laneLight=texture2D(poolMap,(vec2(848.,1328.)+wp.xz*vec2(1.,-1.))/2048.).r;
   outgoingLight+=diffuseColor.rgb*vec3(1.96,1.12,.424)*laneLight*weather.y;
  }
  vec2 delta=wp.xz-hfCarPose.xz;
  if(hfCarSun.w>.001&&weather.y>.01&&dot(delta,delta)<625.){
   vec2 lx=mat2(hfCarPose.w,hfCarSun.x,-hfCarSun.x,hfCarPose.w)*delta;
   float heightError=abs(wp.y-hfCarPose.y+lx.y*hfSignal.z-lx.x*hfSignal.w);
   float deckMask=1.-smoothstep(.42,1.15+.052*abs(lx.y),heightError);
   float rangeFront=-lx.y-1.97;
   float lampSpread=1.-smoothstep(.32,1.16,abs(abs(lx.x)-.72)/max(.01,.38+rangeFront*.31));
   float falloff=smoothstep(0.,.89,rangeFront)*(1.-smoothstep(4.,22.,rangeFront));
   outgoingLight+=vec3(.872,.92,1.)*diffuseColor.rgb*lampSpread*falloff*weather.y*deckMask*1.49;
   float stopGlow=exp(-1.52*length(vec2(abs(lx.x)-.68,lx.y-2.5)));
   outgoingLight+=vec3(.132,.006,.004)*stopGlow*weather.y*deckMask*(1.+2.25*hfSignal.x);
   float reversePool=1.-smoothstep(.27,1.26,length(vec2((abs(lx.x)-.51)*.74,(lx.y-3.32)*.46)));
   outgoingLight+=vec3(.72,.83,1.)*diffuseColor.rgb*reversePool*weather.y*deckMask*hfSignal.y;
  }`);
 if(!paving)return;
 Object.assign(s.uniforms,wetUniforms);
 s.fragmentShader='uniform sampler2D roadMirror;uniform mat4 roadProject;uniform vec4 roadPlane,roadShift,roadTurn;uniform float roadFactor;\n'+s.fragmentShader;
 if(!glass)s.fragmentShader=skyGLSL+s.fragmentShader;
 const hmap=!!(surface&&surface!=='wall'&&surface!=='roof');
 if(!hmap)topUniforms(s);
 inject('roughnessmap_fragment',`
  float wetFloor=0.,waterNoise=.5,pool=0.;
  if(weather.x>0.){
   wetFloor=weather.x*smoothstep(.52,.95,abs(normalize(cross(dFdx(wp),dFdy(wp))).y));
   if(roadFactor>=0.)waterNoise=texture2D(pattern,wp.xz*.00147).r*.62+texture2D(pattern,wp.xz*.0073).r*.26+texture2D(pattern,wp.xz*.054).r*.12;
   pool=wetFloor*smoothstep(.459,.632,waterNoise);
   roughnessFactor=mix(roughnessFactor,.36-.253*pool,wetFloor*.99);
   diffuseColor.rgb*=1.-.33*wetFloor-.21*pool;
  }`);
 inject('opaque_fragment',`
  if(wetFloor>.01&&roadFactor>=0.){
   vec3 eye=normalize(wp-cameraPosition);
   vec3 roadNormal=inverseTransformDirection(normal,viewMatrix);
   vec3 rr=reflect(eye,mix(roadNormal,vec3(0.,1.,0.),.45+.44*pool));
   vec3 air=clouds(normalize(rr))*vec3(.82,.92,.97);
   vec3 reflected=air,realWorld=vec3(0.);
   float horizonBlend=0.;
   float grazing=1.-abs(eye.y);
   if(roadFactor>.5){
    // Reproject only the cached footprint. World-space deck and headlight
    // masks continue to use the current point, including on overpasses.
    vec3 mirrorPos=wp;
    float carDist2=dot(delta,delta);
    if(roadShift.w>.5&&carDist2<70.){
     vec3 rel=wp-hfCarPose.xyz,qv=roadTurn.xyz;
     vec3 warp=roadShift.xyz+2.*cross(qv,cross(qv,rel)+roadTurn.w*rel);
     mirrorPos+=warp*(1.-smoothstep(26.,70.,carDist2));
    }
    vec4 projected=roadProject*vec4(mirrorPos,1.);
    vec2 uv=projected.xy/max(projected.w,.0001)*.5+.5;
    vec2 border=min(uv,1.-uv);
    float separation=abs(dot(roadPlane,vec4(wp,1.)));
    float farPlane=smoothstep(21.,98.,length(cameraPosition-wp));
    float keep=step(.0001,projected.w)*(1.-smoothstep(.12,1.06,separation))*smoothstep(.001,.051,min(border.x,border.y));
    vec2 ripples=texture2D(pattern,wp.xz*.031+vec2(.00023,.00057)*clock).rg-.5;
    vec2 perturb=vec2(.0034,.017)*ripples*(.76+weather.z*.34);
    realWorld=texture2D(roadMirror,clamp(uv+perturb,.001,.999),.69+.81*(1.-pool)+.44*farPlane).rgb;
    horizonBlend=keep*(1.-.76*farPlane);
   }
   // topSample uses explicit LOD. Keep sky and ripple derivatives outside
   // this varying branch, and trace only the part the planar image misses.
   if(horizonBlend<1.){
    float canopy=0.,solidHit=0.;
    for(int j=1;j<=8;j++){
     float tx=float(j)*float(j)*.72;
     vec3 sp=wp+rr*tx;
     vec2 ht=topSample(sp.xz);
     float hit=(1.-solidHit)*smoothstep(.35,1.92,ht.x-sp.y);
     canopy+=hit*ht.y;solidHit+=hit;
     if(solidHit>=1.)break;
    }
    reflected=mix(air,mix(vec3(.09,.098,.103),vec3(.032,.08,.035),canopy),solidHit);
   }
   if(roadFactor>.5)reflected=mix(reflected*vec3(.63,.72,.74),realWorld*(.82+.15*pool),horizonBlend);
   float edge=pow(max(grazing,0.),4.);
   float mirror=(.036+.165*pool+.49*edge)*wetFloor;
   mirror*=mix(.48,1.,horizonBlend)*(.75+.25*waterNoise);
   mirror*=1.-.38*(1.-smoothstep(.0,4.,length(wp.xz-hfCarPose.xz)))*step(.001,hfCarSun.w);
   outgoingLight=mix(outgoingLight,reflected,clamp(mirror,0.,.75));
   outgoingLight+=vec3(.8,.58,.28)*laneLight*pool*weather.y*.28;
  }`)
}
// Use the same 2 m scan on treads, risers and exposed slab edges. Both the
// colour and the normal use the same projection, even on vertical faces.
function stoneFinish(s,k,inject,stone,boulder){
 if(stone){
  s.uniforms.grit={value:tiles.concrete};
  s.uniforms.gritN={value:tiles.concreteN};
  s.fragmentShader='uniform sampler2D grit,gritN;\n'+s.fragmentShader;
  inject('roughnessmap_fragment',`
   vec3 faceAxis=abs(normalize(cross(dFdx(wp),dFdy(wp))));
   vec2 slabUV=faceAxis.y>.6?wp.xz:faceAxis.x>faceAxis.z?wp.zy:wp.xy;
   vec2 localSlab=mat2(.991691,.128642,-.128642,.991691)*(wp.xz-vec2(384.5,-627.6));
   bool axial=abs(localSlab.x)<9.15&&localSlab.y>63.5&&localSlab.y<260.52&&faceAxis.y>.84;
   if(axial)slabUV=localSlab;
   vec2 scan=slabUV*.53;
   vec3 concreteSample=texture2D(grit,scan).rgb;
   vec3 grainData=texture2D(gritN,scan).rgb;
   float flecks=dot(concreteSample,vec3(.72,1.65,.31));
   float salt=texture2D(grit,mat2(-.84,.54,-.54,-.84)*scan*2.39).g;
   diffuseColor.rgb*=clamp(.94+.96*(flecks-1.)+.72*(salt-.365),.42,1.53);
   roughnessFactor=clamp(.34+.48*grainData.b+.64*(flecks-1.),.45,.96);
   ${k==='curb'?'if(axial)diffuseColor.rgb*=vec3(.53,.49,.43);':''}
   vec2 slabSlope=(grainData.rg-.5)*.93;
   ${['stone','tread','ly12Pave','kPave12','s11paving'].includes(k)?`
    // The avenue has physical curbs at 4 m intervals and 1 m slab courses.
    vec2 cell=axial?(slabUV+vec2(0.,.5)):slabUV*vec2(1.25,1.67);
    vec2 edge=fract(cell+.5)-.5;
    vec2 score=jointCoverage(cell,vec2(.011));
    float ash=tileTone(pattern,cell);
    float activeFace=faceAxis.y>.93?1.:0.;
    diffuseColor.rgb*=1.-activeFace*(.29*max(score.x,score.y)+.131*(ash-.5));
    slabSlope+=sign(edge)*score*activeFace*.095;
    float discolor=texture2D(pattern,slabUV*vec2(.009,.00055)).r;
    if(axial){
     float track=1.-smoothstep(.11,.59,abs(abs(slabUV.x)-.81));
     float dust=smoothstep(6.,9.,abs(slabUV.x));
     diffuseColor.rgb*=1.-(.12*track+.28*dust)*(.31+.83*discolor);
    }
   `:''}
  `);
  inject('normal_fragment_maps',`
   vec3 slabVector=faceAxis.y>.6?vec3(slabSlope.x,0.,slabSlope.y):
    faceAxis.x>faceAxis.z?vec3(0.,slabSlope.y,slabSlope.x):vec3(slabSlope,0.);
   normal=normalize(normal+mat3(viewMatrix)*slabVector*(1.-weather.x*.52));`)
 }
 if(boulder){
  Object.assign(s.uniforms,{rockAtlas:{value:tiles.outcrop},rockSlope:{value:tiles.outcropN}});
  s.fragmentShader='uniform sampler2D rockAtlas,rockSlope;\n'+s.fragmentShader;
  inject('normal_fragment_maps',`
   // Triplanar mapping keeps cracks continuous around the faceted lake rocks.
   ${k.startsWith('m8')?'':`if(wp.x>2.&&wp.x<182.&&wp.z> -477.&&wp.z< -309.&&wp.y<12.41&&wp.y>11.45)`}{
    vec3 coord=wp*.83;
    vec3 weight=abs(normalize(cross(dFdx(wp),dFdy(wp))));
    weight*=weight;weight/=max(.001,weight.x+weight.y+weight.z);
    vec3 tone=texture2D(rockAtlas,coord.zy).rgb*weight.x+texture2D(rockAtlas,coord.xz).rgb*weight.y+texture2D(rockAtlas,coord.xy).rgb*weight.z;
    vec2 sx=texture2D(rockSlope,coord.zy).rg-.5,sy=texture2D(rockSlope,coord.xz).rg-.5,sz=texture2D(rockSlope,coord.xy).rg-.5;
    vec3 slope=vec3(0.,sx.y,sx.x)*weight.x+vec3(sy.x,0.,sy.y)*weight.y+vec3(sz,0.)*weight.z;
    normal=normalize(normal+mat3(viewMatrix)*slope*1.58);
    float grains=texture2D(pattern,wp.xz*.022+wp.y*.015).r;
    float edgeWet=1.-smoothstep(11.92,12.09,wp.y+.054*(grains-.5));
    float stain=smoothstep(.37,.76,grains)*(1.-smoothstep(11.93,12.27,wp.y));
    diffuseColor.rgb*=pow(tone*vec3(1.29,1.54,1.92),vec3(2.64))*(.81-.44*edgeWet);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.54,.79,.48),stain);
    roughnessFactor=.87-.59*edgeWet-.18*weather.x;
   }`)
 }
}
function enhanceBark(s,twigLimit=null){
 s.uniforms.barkTex={value:tiles.bark};s.uniforms.barkMicro={value:tiles.barkN};
 plantShader(s,false,twigLimit);s.uniforms.moisture=weatherUniform;
 s.vertexShader='attribute vec3 barkPath;varying vec4 treeP;\n'+s.vertexShader.replace('#include <project_vertex>',`
  float treeHeight=length(instanceMatrix[1].xyz);
  treeP=vec4(barkPath.x,barkPath.z*treeHeight,barkPath.y,position.y*treeHeight);
  #include <project_vertex>`);
 s.fragmentShader='uniform sampler2D barkTex,barkMicro;varying vec4 treeP;uniform vec4 moisture;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec2 barkUV=vec2(atan(treeP.z,treeP.x+.000001)*.15915494+.5,treeP.y*.64);
   // Every ring wraps exactly once, including the coarse colour variation.
   vec2 grainScale=vec2(1.,.32);
   #if __VERSION__ >= 300
   vec2 across=dFdx(barkUV),along=dFdy(barkUV);
   across.x-=round(across.x);along.x-=round(along.x);
   vec3 barkAlbedo=textureGrad(barkTex,barkUV,across,along).rgb;
   vec3 barkN=textureGrad(barkMicro,barkUV,across,along).rgb;
   float flake=textureGrad(barkTex,barkUV*grainScale,across*grainScale,along*grainScale).g;
   #else
   vec3 barkAlbedo=texture2D(barkTex,barkUV).rgb;
   vec3 barkN=texture2D(barkMicro,barkUV).rgb;
   float flake=texture2D(barkTex,barkUV*grainScale).g;
   #endif
   vec3 trunk=pow(barkAlbedo,vec3(2.28))*vec3(.77,.827,.86);
   float grain=dot(barkAlbedo,vec3(.26,.56,.18));
   float root=smoothstep(.0,1.1,treeP.w);
   vec3 bark=mix(trunk,vec3(.082,.068,.052),.14)*(.80+.53*flake);
   bark*=mix(vec3(.56,.79,.42),vec3(1.),smoothstep(.17,1.55,treeP.w+.85*(flake-.5)));
   #ifdef USE_COLOR
    float chipped=smoothstep(.119,.258,grain*.51+flake*.33+.21*barkN.b);
    float paint=1.-smoothstep(1.18,1.202,treeP.w+.095*(flake-.5)+.023*(grain-.5));
    bark=mix(bark,diffuseColor.rgb*(.09+.78*grain+.11*barkN.b),paint*chipped*step(.45,diffuseColor.r));
   #endif
   diffuseColor.rgb=bark*(.39+.61*root)*(1.-.33*moisture.x);
   #if __VERSION__ >= 300
   // Derive the grain axes from the branch surface in view space.
   // A cap has no longitudinal extent and needs no normal perturbation.
   vec3 dpX=-dFdx(vViewPosition),dpY=-dFdy(vViewPosition);
   vec3 circum=dpX*along.y-dpY*across.y;
   vec3 axial=dpY*across.x-dpX*along.x;
   float handed=sign(across.x*along.y-along.x*across.y);
   circum*=inversesqrt(max(dot(circum,circum),1.e-14));
   axial*=inversesqrt(max(dot(axial,axial),1.e-14));
   normal=normalize(normal+.77*handed*(circum*(barkN.r-.5)+axial*(barkN.g-.5)));
   #else
   vec3 radial=inverseTransformDirection(normal,viewMatrix);
   vec3 tangent=normalize(vec3(-radial.z,.001,radial.x));
   vec3 slope=tangent*(barkN.r-.5)+cross(tangent,radial)*(barkN.g-.5);
   normal=normalize(normal+mat3(viewMatrix)*slope*.77);
   #endif`);
}


// The economy preset keeps metre-scaled photo textures and the original
// geometry. Use a diffuse terrain pass without the close-up relief layers.
const groundVariants=new Map(),groundMeshes=[];
function terrainVariant(k,base){
 if(groundVariants.has(k))return groundVariants.get(k);
 const m=new T.MeshLambertMaterial({color:base.color,side:T.DoubleSide});
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{ground:{value:tiles.grass},detail:{value:tiles.lawnDetail},soil:{value:soilMap},variation:{value:noise},weather:weatherUniform});
  s.vertexShader='varying vec3 groundPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n groundPos=position;');
  s.fragmentShader='varying vec3 groundPos;uniform sampler2D ground,detail,soil,variation;uniform vec4 weather;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 point=groundPos.xz;
   float wide=texture2D(variation,point*.00064).r;
   float wear=texture2D(variation,point*.0095).r;
   vec3 tint=texture2D(ground,point*.034).rgb;
   vec3 meadow=texture2D(detail,point*.5+groundPos.y*.149).rgb;
   float shade=texture2D(soil,(point+vec2(1000.,1400.))/2400.).r;
   vec3 field=mix(diffuseColor.rgb*vec3(.61,.84,.71),vec3(.117,.185,.051),.34);
   field*=mix(vec3(1.),tint*1.5,.54)*mix(vec3(1.),meadow*vec3(1.55,1.81,2.71),.83);
   field*=mix(vec3(.7,.86,.7),vec3(1.24,1.07,.87),wide)*(.74+.48*wear);
   diffuseColor.rgb=field*(.26+.74*shade)*(1.-.24*weather.x);`)
 };
 groundVariants.set(k,m);return m
}
function plasterVariant(k,base){
 if(groundVariants.has(k))return groundVariants.get(k);
 const m=new T.MeshLambertMaterial({color:base.color,side:T.DoubleSide});
 // Unlike the Standard material, Lambert does not request the extension
 // for the surface normal and antialiased mortar under WebGL 1.
 if(!renderer.capabilities.isWebGL2)m.extensions={derivatives:true};
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{stone:{value:tiles.wall},wear:{value:noise},weather:weatherUniform});
  s.vertexShader='varying vec3 wallPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wallPos=position;');
  s.fragmentShader=masonryFilter+'varying vec3 wallPos;uniform sampler2D stone,wear;uniform vec4 weather;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 face=abs(normalize(cross(dFdx(wallPos),dFdy(wallPos))));
   vec2 coord=face.y>.56?wallPos.xz:face.x>face.z?wallPos.zy:wallPos.xy;
   vec3 tile=texture2D(stone,coord*.536).rgb;
   float run=texture2D(wear,coord*vec2(.025,.00053)).r;
   vec2 uv=coord*vec2(3.2,5.8);
   vec2 cut=jointCoverage(uv,vec2(.048,.063));
   float joint=cut.x+cut.y-cut.x*cut.y;
   diffuseColor.rgb*=tile*1.46*(.847+.216*run)*(1.-.23*joint-.158*weather.x);`)
 };
 groundVariants.set(k,m);return m
}
function setGroundQuality(low){
 for(const {mesh,k,base,full,smooth} of groundMeshes){
  mesh.material=!low?base:base.userData.plaster?plasterVariant(k,base):terrainVariant(k,base);
  mesh.geometry=low&&smooth?smooth:full
 }
}
