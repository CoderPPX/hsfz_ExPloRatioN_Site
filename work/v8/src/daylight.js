import * as T from 'three'
import {sheet} from './surfaceLibrary.js'
import {reflectCampus} from './reflections.js'

// Dual/triple RGBA8 3D GI volumes baked offline by Blender Cycles OptiX:
//   dayVolume  (skyGI.rgba.gz)  : RGB = sqrt(skyGI / 2), A = 1-bounce sky openness
//   lampVolume (lampGI.rgba.gz) : RGB = sqrt(tonemap(lampGI)), A = vertical upBias
//   dirVolume  (dirGI.rgba.gz)  : RGB = bentDir * 0.5 + 0.5, A = directional anisotropy
function loadVolume(blob,fallbackRGBA){
 const grid=(bytes,x,y,z)=>{
   const t=new T.Data3DTexture(bytes,x,y,z)
   t.format=T.RGBAFormat;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
   return t
 }
 const volume={value:grid(new Uint8Array(fallbackRGBA),1,1,1)}
 if(blob.length>100&&window.DecompressionStream){
   const raw=atob(blob),bytes=new Uint8Array(raw.length)
   for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i)
   const decoded=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
   new Response(decoded).arrayBuffer().then(data=>{
     if(data.byteLength!==220*26*150*4)throw Error('Wrong campus GI grid size')
     const old=volume.value
     volume.value=grid(new Uint8Array(data),220,26,150);old.dispose()
   }).catch(error=>console.warn('Using diffuse fallback',error))
 }
 return volume
}

const uniforms=`
 uniform highp sampler3D dayVolume,lampVolume,dirVolume;
 uniform sampler2D erosion;
 uniform sampler2D microNormals;
 uniform sampler2D uWaterReflectTex;
 uniform mat4 uWaterReflectMat;
 uniform float uWaterReflectOn,uMirrorReflectOn,uInReflectPass;
 uniform float vNight,uRain,uDusk,uTime;
 uniform vec4 finishParams,uTone,uGiA,uGiB;
 varying vec3 fieldPos;
 #ifdef CAMPUS_GRASS_BLADE
   varying float vBladeH;
 #endif
`

// Use the geometric normal + slight view bias to sample the GI volumes.
const surfaceField=`
 vec3 nFace=inverseTransformDirection(normalize(vNormal),viewMatrix);
 vec3 V=normalize(cameraPosition-fieldPos);
 vec3 probePos=((fieldPos+nFace*.24+V*.08)*vec3(1.,1.,-1.)+vec3(120.,0.,111.))/vec3(308.,26.,210.);
 vec3 lampPos=((fieldPos+nFace*uGiB.y)*vec3(1.,1.,-1.)+vec3(120.,0.,111.))/vec3(308.,26.,210.);
 vec4 skyTex=texture(dayVolume,probePos);
 vec4 lampTex=texture(lampVolume,lampPos);
 vec4 dirTex=texture(dirVolume,probePos);
 float surround=min(probePos.x,min(1.-probePos.x,min(probePos.z,1.-probePos.z)));
 float edgeFade=smoothstep(0.,.026,surround);
 skyTex=mix(vec4(.68,.73,.78,.96),skyTex,edgeFade);
 lampTex=mix(vec4(0.,0.,0.,.5),lampTex,edgeFade);
 dirTex=mix(vec4(.5,1.,.5,.35),dirTex,edgeFade);
 float openness=skyTex.a;
 float nearDetail=1.-smoothstep(7.,29.,length(cameraPosition-fieldPos));
 vec3 shape=abs(nFace);
 vec2 planeUV=shape.y>.67?fieldPos.xz:vec2(shape.x>.67?fieldPos.z:fieldPos.x,fieldPos.y);
 float wet=0.,stain=0.,puddle=0.;
 float gloss=finishParams.x;
`
const antiTileMap=`
 #ifdef USE_MAP
   vec4 sampledDiffuseColor=texture2D(map,vMapUv);
   vec2 atUv=(mat2(.7986,-.6018,.6018,.7986)*vMapUv)*.41+vec2(.37,.61);
   vec4 sampledAlt=texture2D(map,atUv);
   float atMask=texture2D(erosion,fieldPos.xz*.045+fieldPos.xy*.025).g;
   sampledDiffuseColor=mix(sampledDiffuseColor,sampledAlt,smoothstep(.30,.72,atMask)*.52);
   #ifdef DECODE_VIDEO_TEXTURE
     sampledDiffuseColor=sRGBTransferEOTF(sampledDiffuseColor);
   #endif
   diffuseColor*=sampledDiffuseColor;
 #endif
`
const weathering=`
 // Two independent scales and orientation anchor weathering in the world.
 // Only upward exposed surfaces accumulate water. Vertical surfaces have
 // softer streaks, rain drip marks and an organic splash-worn base.
 vec3 aging=texture2D(erosion,planeUV*vec2(.159,.119)+.02).rgb;
 vec3 macro=texture2D(erosion,planeUV*vec2(.037,.031)+.17).rgb;
 vec3 speck=texture2D(microNormals,planeUV*.74).rgb;
 float mask=aging.g-.465;
 float macroShift=(macro.r-.5)*.11*clamp(finishParams.y,0.,1.);
 diffuseColor.rgb*=vec3(1.+macroShift*1.12,1.+macroShift*.94,1.-macroShift*.48);
 float up=smoothstep(.56,.96,nFace.y);
 float groundBand=(1.-smoothstep(.04,.58,fieldPos.y))*(1.-abs(nFace.y));
 float splash=(1.-smoothstep(.04,.50,mod(fieldPos.y+.035,4.05)))*(1.-abs(nFace.y))*clamp(.55+aging.r*.9,0.,1.25);
 float outside=smoothstep(.47,.8,openness);
 float streakNoise=texture2D(erosion,planeUV*vec2(.42,.055)+vec2(.13,0.)).r;
 float ledgeMask=smoothstep(.55,.98,fract((fieldPos.y+.08)/4.05));
 float dripStreak=outside*(1.-abs(nFace.y))*clamp(finishParams.y,0.,1.)*ledgeMask*smoothstep(.52,.84,streakNoise)*.16;
 wet=uRain*outside*finishParams.z*up*clamp(.75-.94*mask,.24,1.);
 stain=finishParams.y*(mask*.44-(.19*splash+.12*groundBand*(1.-mask)+dripStreak)*(1.-mask*.5));
 diffuseColor.rgb*=max(.42,1.+stain)*mix(1.,.55,wet);
 diffuseColor.rgb*=mix(vec3(1.),vec3(.98,.955,.90),max(0.,-stain));
 diffuseColor.rgb*=mix(vec3(1.),vec3(.93,.96,.90),clamp(groundBand*finishParams.y*(.35+.55*aging.g),0.,1.)*.45);
 float localLum=dot(diffuseColor.rgb,vec3(.299,.587,.114));
 float lowSpot=smoothstep(.58,.24,localLum)*.45+smoothstep(.56,.34,macro.b)*.65;
 puddle=uRain*outside*finishParams.z*up*smoothstep(.42,.74,lowSpot);
 diffuseColor.rgb*=mix(1.,.74,puddle);
 #ifdef STANDARD
   #ifdef USE_NORMALMAP
     vec3 packedSurface=texture2D(normalMap,vNormalMapUv).rgb;
     float microR=clamp(.5+(packedSurface.b-.5)*1.28,.12,1.15);
     roughnessFactor*=microR;
   #endif
   roughnessFactor+=.125*mask+.09*(speck.b-.76);
   roughnessFactor=mix(roughnessFactor,.12,wet);
   roughnessFactor=mix(roughnessFactor,.045,puddle);
   gloss=roughnessFactor=clamp(roughnessFactor,.045,.98);
 #endif
`
// Screen derivatives in the shader use the exact tangent frame of the merged
// surface, so mirrored rooms and rounded ceramic pillars share the same maps.
const detail=`
 #if defined(USE_NORMALMAP) && defined(STANDARD)
   vec2 slopes=(packedSurface.rg*2.-1.)*normalScale;
   float nz=sqrt(max(.08,1.-dot(slopes,slopes)));
   normal=normalize(tbn*vec3(slopes,nz));
 #else
   #include <normal_fragment_maps>
 #endif
 vec2 micro=(speck.rg-.5)*nearDetail*finishParams.w;
 vec3 crossGrain=vec3(micro.x,micro.y,-micro.x);
 if(shape.y>.67)crossGrain=vec3(micro.x,0.,micro.y);
 normal=normalize(normal+mat3(viewMatrix)*crossGrain);
 #ifdef CAMPUS_BRUSH
   // Hairline abrasion is strongest across the direction of brushing.
   float line=texture2D(erosion,planeUV*vec2(2.36,.047)).r-.5;
   normal=normalize(normal+mat3(viewMatrix)*vec3(line*.055,line*.007,.052*line));
 #endif
 normal=normalize(mix(normal,normalize(vNormal),puddle*.88));
 #ifdef CAMPUS_WATER
   float wDist=smoothstep(48.,6.,length(cameraPosition-fieldPos));
   vec2 r1=texture2D(erosion,fieldPos.xz*vec2(.31,.92)+uTime*vec2(.021,.037)).rg;
   vec2 r2=texture2D(microNormals,fieldPos.zx*vec2(.19,.34)+uTime*vec2(-.029,.017)).rg;
   vec2 r3=texture2D(microNormals,fieldPos.xz*vec2(.63,.57)+uTime*vec2(.014,-.041)).rg;
   vec2 ripple=((r1-.5)*.085+(r2-.5)*.22+(r3-.5)*.11)*(.35+.65*wDist);
   normal=normalize(normal+mat3(viewMatrix)*vec3(ripple.x,0.,ripple.y));
 #endif
 #ifdef STANDARD
   vec3 nDx=dFdx(normal);
   vec3 nDy=dFdy(normal);
   float nVar=.28*(dot(nDx,nDx)+dot(nDy,nDy));
   gloss=roughnessFactor=clamp(sqrt(roughnessFactor*roughnessFactor+min(nVar,.18)),.045,.98);
 #endif
`

const leafReliefDetail=`
 #if defined(USE_NORMALMAP) && defined(STANDARD)
   vec3 packedLeafRelief=texture2D(normalMap,vNormalMapUv).rgb;
   roughnessFactor=clamp(roughnessFactor*packedLeafRelief.b,.28,.98);
   vec2 reliefSlopes=(packedLeafRelief.rg*2.-1.)*normalScale;
   float reliefNz=sqrt(max(.08,1.-dot(reliefSlopes,reliefSlopes)));
   normal=normalize(tbn*vec3(reliefSlopes,reliefNz));
 #else
   #include <normal_fragment_maps>
 #endif
`
const canopyDetail=`
 #if defined(USE_NORMALMAP) && defined(STANDARD)
   vec3 packedLeaf=texture2D(normalMap,vNormalMapUv).rgb;
   roughnessFactor=clamp(roughnessFactor*packedLeaf.b,.26,.96);
   vec2 leafSlopes=(packedLeaf.rg*2.-1.)*normalScale;
   normal=normalize(normalize(vNormal)+(tbn[0]*leafSlopes.x+tbn[1]*leafSlopes.y)*.6);
 #else
   #include <normal_fragment_maps>
 #endif
`
const canopyAlphaTest=`
 diffuseColor.a*=1.+.45*smoothstep(14.,78.,length(cameraPosition-fieldPos));
 #include <alphatest_fragment>
`
const radiance=`
 vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
 float facing=clamp(abs(dot(nWorld,V)),0.,1.);
 vec3 R=reflect(-V,nWorld);
 float edge=pow(1.-facing,5.);
 float metalWeight=0.;
 #ifdef STANDARD
   metalWeight=metalnessFactor;
 #endif
 vec3 bentDir=normalize(dirTex.rgb*2.-1.+vec3(0.,1e-4,0.));
 float dirMod=mix(1.,uGiB.w+(1.26-uGiB.w)*(dot(nWorld,bentDir)*.5+.5),dirTex.a*uGiB.z);
 vec3 skyGI=(skyTex.rgb*skyTex.rgb)*2.0*dirMod;
 skyGI*=mix(vec3(1.),vec3(1.18,.82,.64),uDusk);
 skyGI*=mix(1.,uGiA.w,uRain)*mix(1.,uGiA.z,vNight);
 vec3 lampGI=(lampTex.rgb*lampTex.rgb)*uGiB.x*mix(.65,1.15,vNight)*(1.-.85*smoothstep(.55,.92,openness));
 vec3 indirect=diffuseColor.rgb*(skyGI*uGiA.x+vec3(uGiA.y,uGiA.y*1.06,uGiA.y*1.16)*mix(1.,.42,vNight))*(1.-metalWeight)+reflectedLight.indirectDiffuse*.38*(.42+.58*openness);
 vec3 allLight=reflectedLight.directDiffuse*1.56+indirect+totalEmissiveRadiance;
 allLight+=diffuseColor.rgb*lampGI*(1.-metalWeight);
 allLight+=reflectedLight.directSpecular+reflectedLight.indirectSpecular;
 #ifdef CAMPUS_LEAF
   float backlight=0.;
   #if NUM_DIR_LIGHTS > 0
     backlight=pow(max(0.,dot(normalize(-vViewPosition),directionalLights[0].direction)),3.);
   #endif
   float leafDay=(1.-.82*vNight)*(1.-.45*uRain);
   vec3 wrapFill=vec3(.14,.17,.08)*(.35+.65*openness);
   vec3 sssGlow=vec3(.72,.78,.24)*backlight*openness;
   allLight+=diffuseColor.rgb*(wrapFill+sssGlow)*leafDay;
 #else
   vec3 image=mix(vec3(.22,.22,.21),vec3(.46,.65,.86),smoothstep(-.1,.65,R.y))*(.25+.75*openness)*(1.-.82*vNight);
   #if defined(CAMPUS_GLASS) || defined(CAMPUS_WATER) || defined(CAMPUS_MIRROR)
     if(uInReflectPass<.5)image=campusReflection(fieldPos,R,gloss,openness);
   #else
     if(uInReflectPass<.5&&(gloss<.42||metalWeight>.1||wet>.05||puddle>.06))image=campusReflection(fieldPos,R,gloss,openness);
   #endif
   vec3 baseF=mix(vec3(.039),diffuseColor.rgb,metalWeight);
   vec3 fresnel=baseF+(max(vec3(1.-gloss),baseF)-baseF)*edge;
   float response=1.-gloss*.9;
   vec3 specEnv=image*fresnel*response;
   #ifdef CAMPUS_CLOTH
     vec2 weave=planeUV*vec2(410.,335.);
     float clarity=1.-smoothstep(.24,.62,max(fwidth(weave.x),fwidth(weave.y)));
     allLight*=1.+clarity*.069*cos(weave.x*6.28)*sin(weave.y*6.28);
     allLight+=.091*diffuseColor.rgb*edge;
   #endif
   #ifdef CAMPUS_GLASS
     // Low opacity windows retain visibility through the cabin and classrooms.
     float glassReflect=.27+.67*edge;
     vec3 baseGlassLight=allLight*.53+image*glassReflect;
     // Procedural 3D Interior Mapping for opaque vertical exterior windows.
     float isExtWin=(1.-uInReflectPass)
       *step(.99,opacity)
       *(1.-smoothstep(.25,.42,abs(nFace.y)))
       *smoothstep(.32,.52,openness)
       *smoothstep(.55,.95,fieldPos.y);
     if(isExtWin>.01){
       vec3 rUp=vec3(0.,1.,0.);
       vec3 rIn=-normalize(vec3(nFace.x,0.,nFace.z));
       vec3 rRight=normalize(cross(rUp,nFace));
       vec3 rSize=vec3(3.6,4.05,4.2);
       vec3 fp=vec3(dot(fieldPos,rRight),fieldPos.y,dot(fieldPos,rIn));
       vec3 roomId=floor(vec3(fp.x/rSize.x,fp.y/rSize.y,fp.z/rSize.z));
       vec2 uvW=fract(vec2(fp.x/rSize.x,fp.y/rSize.y));
       vec3 rd=vec3(dot(-V,rRight),dot(-V,rUp),dot(-V,rIn));
       vec3 ro=vec3(uvW.x,uvW.y,0.);
       vec3 rdNorm=vec3(rd.x/rSize.x,rd.y/rSize.y,max(rd.z,.02)/rSize.z);
       vec3 tWall=vec3(
         rdNorm.x>0.?(1.-ro.x)/rdNorm.x:rdNorm.x<0.?-ro.x/rdNorm.x:1e4,
         rdNorm.y>0.?(1.-ro.y)/rdNorm.y:rdNorm.y<0.?-ro.y/rdNorm.y:1e4,
         (1.-ro.z)/rdNorm.z
       );
       float tHit=min(min(tWall.x,tWall.y),tWall.z);
       vec3 hit=clamp(ro+rdNorm*tHit,0.,1.);
       float h1=fract(sin(dot(roomId,vec3(127.1,311.7,74.7)))*43758.5453);
       float h2=fract(sin(dot(roomId,vec3(269.5,183.3,246.1)))*43758.5453);
       float h3=fract(sin(dot(roomId,vec3(113.5,271.9,124.6)))*43758.5453);
       vec3 wallCol=mix(vec3(.78,.76,.70),vec3(.68,.75,.74),h1);
       vec3 ceilCol=vec3(.88,.87,.84);
       vec3 floorCol=mix(vec3(.34,.32,.28),vec3(.24,.28,.30),h2);
       vec3 roomCol=wallCol;
       float emissiveLamp=0.;
       if(tWall.y<tWall.x&&tWall.y<tWall.z){
         if(rdNorm.y>0.){
           roomCol=ceilCol;
           float stripX=smoothstep(.12,.06,abs(fract(hit.x*2.)-.5));
           float stripZ=smoothstep(.14,.08,abs(hit.z-.42))+smoothstep(.14,.08,abs(hit.z-.78));
           emissiveLamp=clamp(stripX*stripZ,0.,1.);
         }else{
           roomCol=floorCol*(.88+.24*step(.5,fract(hit.x*4.))*step(.5,fract(hit.z*4.)));
         }
       }else{
         roomCol=mix(wallCol*.64,wallCol,smoothstep(.26,.28,hit.y));
         if(tWall.z<=tWall.x&&tWall.z<=tWall.y){
           float panel=smoothstep(.22,.24,hit.x)*smoothstep(.78,.76,hit.x)*smoothstep(.35,.38,hit.y)*smoothstep(.72,.69,hit.y);
           vec3 panelCol=h2>.55?vec3(.13,.22,.18):vec3(.36,.28,.22);
           roomCol=mix(roomCol,panelCol,panel*.78);
         }
       }
       float depthFade=exp(-hit.z*1.15);
       float cornerAO=clamp(.72+.28*min(min(hit.x,1.-hit.x),min(hit.y,1.-hit.y))*4.,.72,1.);
       float nightAmt=clamp(max(vNight,uDusk*.68),0.,1.);
       float isLit=step(.42,h3);
       vec3 lampTint=h2>.45?vec3(1.12,.94,.72):vec3(.88,.96,1.12);
       vec3 dayRoom=roomCol*(.34+.66*depthFade)*(.75+.25*openness);
       vec3 nightRoom=mix(roomCol*vec3(.04,.06,.11),roomCol*lampTint*(.55+.45*emissiveLamp*2.2),isLit);
       nightRoom+=lampTint*emissiveLamp*isLit*1.1;
       vec3 interior=mix(dayRoom,nightRoom,nightAmt)*cornerAO;
       float hasBlind=step(.60,h1);
       float blindDrop=.16+.34*h2;
       float blindMask=hasBlind*smoothstep(1.-blindDrop-.02,1.-blindDrop+.02,uvW.y);
       vec3 blindCol=mix(vec3(.72,.70,.64),vec3(.24,.30,.36),nightAmt*(1.-isLit));
       interior=mix(interior,blindCol*(.68+.32*isLit*nightAmt),blindMask);
       vec3 winTint=mix(vec3(1.),clamp(diffuseColor.rgb*1.65,.35,1.),.52);
       float glassF=.08+.88*edge;
       vec3 extWinLight=mix(interior*winTint,image,glassF);
       baseGlassLight=mix(baseGlassLight,extWinLight,isExtWin);
     }
     allLight=baseGlassLight;
     if(opacity<.99){
       diffuseColor.a=min(.76,opacity+.36*edge);
       allLight+=image*.55;
     }
   #else
     allLight+=specEnv*(1.04+.61*wet);
     #ifdef CAMPUS_BRUSH
       allLight+=.105*diffuseColor.rgb*(1.-.77*vNight);
     #endif
   #endif
   #ifdef CAMPUS_WATER
     float rim=smoothstep(12.,14.52,length(fieldPos.xz));
     allLight=mix(allLight*.37,image*vec3(.48,.65,.59),.175+.43*edge);
     allLight*=1.-.32*rim;
     allLight*=.72+.28*smoothstep(1.81,2.4,abs(fieldPos.x));
   #endif
 #endif
 // ACES Filmic / Reinhard blend + live contrast & saturation tuning.
 vec3 x=allLight*uTone.x;
 vec3 aces=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
 vec3 tm=mix(aces,allLight/(1.+allLight),uTone.y);
 tm=clamp((tm-.5)*uTone.z+.5,0.,1.);
 float lum=dot(tm,vec3(.2126,.7152,.0722));
 outgoingLight=clamp(mix(vec3(lum),tm,uTone.w),0.,1.);
 #ifdef CAMPUS_WATER
   float wr=length(fieldPos.xz);
   float waterNoV=clamp(dot(nWorld,V),0.,1.);
   float waterF=.02+.98*pow(1.-waterNoV,5.);
   // Concentric pond depth profile (shallow near stone edges r≈8.05 and r≈14.55)
   float innerD=smoothstep(8.15,4.2,wr);
   float outerD=smoothstep(8.0,9.5,wr)*smoothstep(14.6,12.2,wr);
   float wDepth=max(innerD*.95,outerD*.72)+.18;
   vec3 beer=exp(-wDepth*vec3(1.15,.48,.36));
   vec3 deepCol=vec3(.028,.072,.078)*(.3+.7*openness)*(1.-.68*vNight);
   vec3 bedCol=vec3(.21,.22,.16)*(.35+.65*openness)*(1.-.72*vNight);
   vec3 waterBody=mix(deepCol,bedCol,beer);
   // Crisp solar glitter along wave crests on clear days
   float sunSpec=pow(max(0.,dot(R,normalize(vec3(.54,.74,.52)))),220.)*(1.-uRain)*(1.-vNight)*openness;
   waterBody+=vec3(1.,.94,.82)*sunSpec*.95;
   // Tone-map body only (planar reflection target is already tone-mapped!)
   vec3 bx=waterBody*uTone.x;
   vec3 bAces=clamp((bx*(2.51*bx+.03))/(bx*(2.43*bx+.59)+.14),0.,1.);
   vec3 bTM=mix(bAces,waterBody/(1.+waterBody),uTone.y);
   vec3 fx=image*uTone.x;
   vec3 fAces=clamp((fx*(2.51*fx+.03))/(fx*(2.43*fx+.59)+.14),0.,1.);
   vec3 waterRefl=mix(fAces,image/(1.+image),uTone.y);
   // Sample half-res planar reflection when active and within the pond footprint
   float pondMask=uWaterReflectOn*(1.-smoothstep(14.55,15.35,wr));
   if(pondMask>.001){
     vec4 rClip=uWaterReflectMat*vec4(fieldPos,1.);
     vec2 rUV=rClip.xy/max(rClip.w,1e-4)*.5+.5;
     rUV+=nWorld.xz*(.042+.028*(1.-waterNoV));
     float vFade=smoothstep(0.,.06,rUV.x)*smoothstep(1.,.94,rUV.x)*smoothstep(0.,.06,rUV.y)*smoothstep(1.,.94,rUV.y);
     vec3 planar=texture2D(uWaterReflectTex,clamp(rUV,.002,.998)).rgb;
     waterRefl=mix(waterRefl,planar,pondMask*vFade);
   }
   waterRefl*=mix(vec3(.86,.93,.92),vec3(1.),.35+.65*waterF);
   outgoingLight=mix(bTM,waterRefl,clamp(waterF*1.12+.06,.06,.96));
 #endif
 #ifdef CAMPUS_MIRROR
   vec3 mRefl=image/(1.+image);
   if(uMirrorReflectOn>.5){
     vec4 mClip=uWaterReflectMat*vec4(fieldPos,1.);
     vec2 mUV=mClip.xy/max(mClip.w,1e-4)*.5+.5;
     mRefl=texture2D(uWaterReflectTex,clamp(mUV,.002,.998)).rgb;
   }
   outgoingLight=mRefl*vec3(.92,.96,.95)+vec3(.01,.014,.014)*(1.-edge);
 #endif
 #include <opaque_fragment>
`
export function daylight(model){
 const volume=loadVolume('__SKY_GI_DATA__',[175,185,195,245])
 const lampVolume=loadVolume('__LAMP_GI_DATA__',[0,0,0,128])
 const dirVolume=loadVolume('__DIR_GI_DATA__',[128,255,128,100])
 const fallbackWaterTex=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1)
 fallbackWaterTex.needsUpdate=true
 const waterTex={value:fallbackWaterTex},waterMat={value:new T.Matrix4()},waterOn={value:0},mirrorOn={value:0},inReflectPass={value:0}
 const night={value:0},rain={value:0},dusk={value:0},time={value:0},reflection={value:1}
 const tone={value:new T.Vector4(1.2,.76,1.02,.92)}
 const giA={value:new T.Vector4(.3,.104,.19,.52)}
 const giB={value:new T.Vector4(1.45,1.14,.68,.58)}
 const common={dayVolume:volume,lampVolume,dirVolume,vNight:night,uRain:rain,uDusk:dusk,uTime:time,
   uWaterReflectTex:waterTex,uWaterReflectMat:waterMat,uWaterReflectOn:waterOn,uMirrorReflectOn:mirrorOn,uInReflectPass:inReflectPass,
   uTone:tone,uGiA:giA,uGiB:giB,
   erosion:{value:sheet('patina')},microNormals:{value:sheet('plasterNR')},
   campusProbes:{value:sheet('places')},reflectionGain:reflection}
 const materials=new Set()
 model.traverse(o=>{if(o.isMesh&&(o.material.isMeshStandardMaterial||o.material.isMeshPhongMaterial||o.material.isMeshLambertMaterial))materials.add(o.material)})
 for(const m of materials){
   const n=m.name
   const grassBlade=n==='grassBlades'
   const leaf=/^(hedge|canopy|leaf|bark|grassBlades)$/.test(n),glass=/[gG]lass|glazing|玻璃|透明篮板/.test(n)
   const canopy=n==='canopy',leafRelief=n==='bark'||n==='hedge',wind=n==='canopy'||n==='leaf'||grassBlade
   const masonry=/stone|plaster|tiles|reeds|mosaic|ceramic|granite|sanded|terrazz|grass|地砖|麻|jindeStone|track/.test(n)
   const metal=/metal|brushed|steel|镀金|保温台/.test(n)
   const exposure=/stone|granite|track|tiles|terrazz|floor|grass|runner|plaster|reeds|ceramic/.test(n)
   const fineStone=/granite|sanded|runner|track|terrazzo|stone|灰麻/.test(n)
   const antiTile=/stone|granite|grass|track|terrazz|sanded|jindeStone|runner|plaster/.test(n)&&!leaf
   const params=new T.Vector4(glass?.116:metal?.27:masonry?.47:/木纹|地胶/.test(n)?.32:.81,
     leaf?0:n==='grass'?1.18:n==='stone'?.77:masonry?.54:n==='plain'?.23:.12,
     exposure?1:0,glass?.013:metal?.091:masonry?.21:n==='fabric'?.54:.112)
   const flags=(leaf?'#define CAMPUS_LEAF\n':'')+(canopy?'#define CAMPUS_CANOPY\n':'')+(leafRelief?'#define CAMPUS_LEAF_RELIEF\n':'')+(grassBlade?'#define CAMPUS_GRASS_BLADE\n':'')+(wind?'#define CAMPUS_WIND\n':'')+(glass?'#define CAMPUS_GLASS\n':'')+(antiTile?'#define CAMPUS_ANTITILE\n':'')+
    (/fabric|床单|silk/.test(n)?'#define CAMPUS_CLOTH\n':'')+(n==='brushed'?'#define CAMPUS_BRUSH\n':'')+(n==='water'?'#define CAMPUS_WATER\n':'')+(n==='mirror'?'#define CAMPUS_MIRROR\n':'')
   // Compose with existing shader hooks (notably the garden pennants).
   const prev=m.onBeforeCompile,oldKey=m.customProgramCacheKey()
   m.onBeforeCompile=function(program,renderer){
     prev.call(this,program,renderer)
     Object.assign(program.uniforms,common,{finishParams:{value:params}})
     if (fineStone)program.uniforms.microNormals={value:sheet('patinaNR')}
     let vs=(wind?'uniform float uTime,uRain;\n':'')+(grassBlade?'#define CAMPUS_GRASS_BLADE\nvarying float vBladeH;\n':'')+'varying vec3 fieldPos;\n'+program.vertexShader
     if(wind){
       vs=vs.replace('#include <begin_vertex>',grassBlade?`
         #include <begin_vertex>
         vec4 instOrigin=vec4(0.,0.,0.,1.);
         #ifdef USE_INSTANCING
           instOrigin=instanceMatrix*instOrigin;
         #endif
         vec3 instRoot=(modelMatrix*instOrigin).xyz;
         float gFade=1.-smoothstep(22.,38.,length(cameraPosition-instRoot));
         transformed*=gFade;
         float gWave=sin(uTime*1.55+instRoot.x*.24+instRoot.z*.19)*.65
                    +sin(uTime*3.1+instRoot.x*.72-instRoot.z*.64)*.35;
         float gBend=uv.y*uv.y*gFade*(.045+.04*uRain);
         transformed.x+=gWave*gBend;
         transformed.z+=(gWave*.65+.25)*gBend;
         vBladeH=uv.y;
       `:`
         #include <begin_vertex>
         vec4 wLocal=vec4(transformed,1.);
         #ifdef USE_INSTANCING
           wLocal=instanceMatrix*wLocal;
         #endif
         vec3 wBase=(modelMatrix*wLocal).xyz;
         float wMask=smoothstep(.18,2.4,wBase.y);
         float wGust=1.+uRain*.85;
         float wPhase=wBase.x*.43+wBase.z*.37+wBase.y*.29;
         transformed.x+=(sin(uTime*1.15+wPhase)*.032+sin(uTime*2.8+wPhase*2.1)*.012)*wMask*wGust;
         transformed.z+=(cos(uTime*.92+wPhase*1.3)*.024+sin(uTime*2.3+wPhase*1.7)*.009)*wMask*wGust;
       `)
     }
     program.vertexShader=vs.replace('#include <project_vertex>',`
       #include <project_vertex>
       vec4 fieldLocal=vec4(transformed,1.);
       #ifdef USE_INSTANCING
         fieldLocal=instanceMatrix*fieldLocal;
       #endif
       fieldPos=(modelMatrix*fieldLocal).xyz;
     `)
     const grassTint=grassBlade?'diffuseColor.rgb*=mix(vec3(.58,.64,.48),vec3(1.06,1.10,.88),vBladeH);\n':''
     let fs=flags+uniforms+(leaf?'':reflectCampus)+program.fragmentShader
       .replace('#include <normal_fragment_begin>',grassTint+surfaceField+(leaf?'':weathering)+'\n#include <normal_fragment_begin>')
       .replace('#include <normal_fragment_maps>',canopy?canopyDetail:leafRelief?leafReliefDetail:leaf?'#include <normal_fragment_maps>':detail)
     if(antiTile)fs=fs.replace('#include <map_fragment>',antiTileMap)
     if(canopy)fs=fs.replace('#include <alphatest_fragment>',canopyAlphaTest)
     program.fragmentShader=fs.replace('#include <opaque_fragment>',radiance)
   }
   m.customProgramCacheKey=()=>'shipai-surface-6/'+flags+'/'+oldKey
 }
 const update=(v,r,d,t)=>{night.value=+v;rain.value=+r;dusk.value=+d;time.value=t}
 const setWaterReflection=ref=>{
   common.uWaterReflectTex=ref.texture
   waterTex.value=ref.texture.value
   Object.defineProperty(waterTex,'value',{get:()=>ref.texture.value,set:()=>{}})
   waterMat.value=ref.matrix.value
   common.uWaterReflectOn=ref.active
   common.uMirrorReflectOn=ref.mirrorActive
   common.uInReflectPass=ref.inReflectPass
   waterOn.value=ref.active.value
   mirrorOn.value=ref.mirrorActive.value
   inReflectPass.value=ref.inReflectPass.value
   Object.defineProperty(waterOn,'value',{get:()=>ref.active.value,set:()=>{}})
   Object.defineProperty(mirrorOn,'value',{get:()=>ref.mirrorActive.value,set:()=>{}})
   Object.defineProperty(inReflectPass,'value',{get:()=>ref.inReflectPass.value,set:()=>{}})
 }
 return Object.assign(update,{volume,lampVolume,dirVolume,night,rain,reflection,uTone:tone,uGiA:giA,uGiB:giB,setWaterReflection})
}