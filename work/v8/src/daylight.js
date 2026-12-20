import * as T from 'three'
import {sheet} from './surfaceLibrary.js'
import {reflectCampus} from './reflections.js'

// The old browser package included an empty placeholder. Web builds carry a
// quantized copy of the two-channel sky visibility / local irradiance bake.
function lightGrid(){
 const grid=(bytes,x,y,z)=>{
   const t=new T.Data3DTexture(bytes,x,y,z)
   t.format=T.RGFormat;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
   return t
 }
 const volume={value:grid(new Uint8Array([195,14]),1,1,1)}
 const blob='__LIGHT_VOLUME_DATA__'
 if(blob.length>100&&window.DecompressionStream){
   const raw=atob(blob),bytes=new Uint8Array(raw.length)
   for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i)
   const decoded=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
   new Response(decoded).arrayBuffer().then(data=>{
     if(data.byteLength!==440*52*300*2)throw Error('Wrong campus lighting grid size')
     const old=volume.value
     volume.value=grid(new Uint8Array(data),440,52,300);old.dispose()
   }).catch(error=>console.warn('Using diffuse fallback',error))
 }
 return volume
}

const uniforms=`
 uniform highp sampler3D dayVolume;
 uniform sampler2D erosion;
 uniform sampler2D microNormals;
 uniform float vNight,uRain,uDusk,uTime;
 uniform vec4 finishParams;
 varying vec3 fieldPos;
`

// Use the geometric normal to sample the light volume. Bumps move a specular
// highlight but shouldn't move the light probes or the shelter boundary.
const surfaceField=`
 vec3 nFace=inverseTransformDirection(normalize(vNormal),viewMatrix);
 vec3 probePos=((fieldPos+nFace*.34)*vec3(1.,1.,-1.)+vec3(120.,0.,111.))/vec3(308.,26.,210.);
 vec2 sampleField=texture(dayVolume,probePos).rg;
 float surround=min(probePos.x,min(1.-probePos.x,min(probePos.z,1.-probePos.z)));
 sampleField=mix(vec2(.96,0.),sampleField,smoothstep(0.,.026,surround));
 float openness=sampleField.r;
 vec3 V=normalize(cameraPosition-fieldPos);
 float nearDetail=1.-smoothstep(7.,29.,length(cameraPosition-fieldPos));
 vec3 shape=abs(nFace);
 vec2 planeUV=shape.y>.67?fieldPos.xz:vec2(shape.x>.67?fieldPos.z:fieldPos.x,fieldPos.y);
 float wet=0.,stain=0.;
 float gloss=finishParams.x;
`
const weathering=`
 // Two independent scales and orientation anchor weathering in the world.
 // Only upward exposed surfaces accumulate water. Vertical surfaces have
 // softer streaks and a slightly discoloured, splash-worn foot.
 vec3 aging=texture2D(erosion,planeUV*vec2(.159,.119)+.02).rgb;
 vec3 speck=texture2D(microNormals,planeUV*.74).rgb;
 float mask=aging.g-.465;
 float up=smoothstep(.56,.96,nFace.y);
 float splash=(1.-smoothstep(.05,.52,mod(fieldPos.y+.035,4.05)))*(1.-abs(nFace.y));
 float outside=smoothstep(.47,.8,openness);
 wet=uRain*outside*finishParams.z*up*clamp(.75-.94*mask,.24,1.);
 stain=finishParams.y*(mask*.48-.18*splash*(1.-mask));
 diffuseColor.rgb*=max(.43,1.+stain)*mix(1.,.57,wet);
 diffuseColor.rgb*=mix(vec3(1.),vec3(.99,.961,.91),max(0.,-stain));
 #ifdef STANDARD
   #ifdef USE_NORMALMAP
     vec3 packedSurface=texture2D(normalMap,vNormalMapUv).rgb;
     roughnessFactor*=packedSurface.b;
   #endif
   roughnessFactor+=.125*mask+.08*(speck.b-.78);
   roughnessFactor=mix(roughnessFactor,.112,wet);
   gloss=roughnessFactor=clamp(roughnessFactor,.086,.98);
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
 #ifdef CAMPUS_WATER
   vec2 r1=texture2D(erosion,fieldPos.xz*vec2(.33,1.1)+uTime*vec2(.018,.039)).rg;
   vec2 r2=texture2D(microNormals,fieldPos.zx*vec2(.16,.32)+uTime*vec2(-.032,.014)).rg;
   vec2 ripple=(r1-.5)*.085+(r2-.5)*.32;
   normal=normalize(normal+mat3(viewMatrix)*vec3(ripple.x,0.,ripple.y));
   diffuseColor.rgb*=vec3(.35,.61,.59);
 #endif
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
 float skyAccess=smoothstep(.04,.96,openness);
 float skyMix=.234+.79*skyAccess;
 vec3 indirect = reflectedLight.indirectDiffuse*skyMix;
 vec3 bounce=vec3(.97,.895,.775)*sampleField.g;
 bounce+=vec3(.089,.088,.084)*(1.-openness)*(.83+.43*nWorld.y)*(1.-.65*vNight);
 vec3 allLight=reflectedLight.directDiffuse*1.56+indirect+totalEmissiveRadiance;
 allLight+=diffuseColor.rgb*bounce*(1.-metalWeight);
 allLight+=reflectedLight.directSpecular+reflectedLight.indirectSpecular;
 #ifdef CAMPUS_LEAF
   float backlight=0.;
   #if NUM_DIR_LIGHTS > 0
     backlight=pow(max(0.,dot(normalize(-vViewPosition),directionalLights[0].direction)),2.);
   #endif
   allLight+=diffuseColor.rgb*(.115+vec3(.55,.54,.19)*backlight*openness)*(1.-.8*vNight);
 #else
   vec3 image=gloss>.74?vec3(.21,.23,.26)*skyMix*(1.-.82*vNight):campusReflection(fieldPos,R,gloss,openness);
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
     allLight=allLight*.53+image*glassReflect;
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
 // A soft shoulder keeps cream porcelain below clipping in the midday sun.
 vec3 excess=max(vec3(0.),allLight-.55);
 outgoingLight=min(vec3(.55),allLight)+excess/(1.+2.19*excess);
 #include <opaque_fragment>
`
export function daylight(model){
 const volume=lightGrid(),night={value:0},rain={value:0},dusk={value:0},time={value:0},reflection={value:1}
 const common={dayVolume:volume,vNight:night,uRain:rain,uDusk:dusk,uTime:time,
   erosion:{value:sheet('patina')},microNormals:{value:sheet('plasterNR')},
   campusProbes:{value:sheet('places')},reflectionGain:reflection}
 const materials=new Set()
 model.traverse(o=>{if(o.isMesh&&(o.material.isMeshStandardMaterial||o.material.isMeshPhongMaterial||o.material.isMeshLambertMaterial))materials.add(o.material)})
 for(const m of materials){
   const n=m.name
   const leaf=/^(hedge|canopy|leaf|bark)$/.test(n),glass=/[gG]lass|glazing|玻璃|透明篮板/.test(n)
   const masonry=/stone|plaster|tiles|reeds|mosaic|ceramic|granite|sanded|terrazz|grass|地砖|麻|jindeStone|track/.test(n)
   const metal=/metal|brushed|steel|镀金|保温台/.test(n)
   const exposure=/stone|granite|track|tiles|terrazz|floor|grass|runner|plaster|reeds|ceramic/.test(n)
   const fineStone=/granite|sanded|runner|track|terrazzo|stone|灰麻/.test(n)
   const params=new T.Vector4(glass?.116:metal?.27:masonry?.47:/木纹|地胶/.test(n)?.32:.81,
     leaf?0:n==='grass'?1.18:n==='stone'?.77:masonry?.54:n==='plain'?.23:.12,
     exposure?1:0,glass?.013:metal?.091:masonry?.21:n==='fabric'?.54:.112)
   const flags=(leaf?'#define CAMPUS_LEAF\n':'')+(glass?'#define CAMPUS_GLASS\n':'')+
    (/fabric|床单|silk/.test(n)?'#define CAMPUS_CLOTH\n':'')+(n==='brushed'?'#define CAMPUS_BRUSH\n':'')+(n==='water'?'#define CAMPUS_WATER\n':'')
   // Compose with existing shader hooks (notably the garden pennants).
   const prev=m.onBeforeCompile,oldKey=m.customProgramCacheKey()
   m.onBeforeCompile=function(program,renderer){
     prev.call(this,program,renderer)
     Object.assign(program.uniforms,common,{finishParams:{value:params}})
     if (fineStone)program.uniforms.microNormals={value:sheet('patinaNR')}
     program.vertexShader='varying vec3 fieldPos;\n'+program.vertexShader.replace('#include <project_vertex>',`
       #include <project_vertex>
       fieldPos=(modelMatrix*vec4(transformed,1.)).xyz;
     `)
     program.fragmentShader=flags+uniforms+(leaf?'':reflectCampus)+program.fragmentShader
       .replace('#include <normal_fragment_begin>',surfaceField+(leaf?'':weathering)+'\n#include <normal_fragment_begin>')
       .replace('#include <normal_fragment_maps>',leaf?'#include <normal_fragment_maps>':detail)
       .replace('#include <opaque_fragment>',radiance)
   }
   m.customProgramCacheKey=()=>'shipai-surface-3/'+flags+'/'+oldKey
 }
 const update=(v,r,d,t)=>{night.value=+v;rain.value=+r;dusk.value=+d;time.value=t}
 return Object.assign(update,{volume,reflection})
}