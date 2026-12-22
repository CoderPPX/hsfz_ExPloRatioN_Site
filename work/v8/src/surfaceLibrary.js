import * as T from 'three'

// One shared texture per finish, even in repeated classrooms. No runtime requests.
// CC0 material scans (Poly Haven) are credited in webSurfaces/SOURCES.md.
const assets=JSON.parse('__WEB_FINISHES__')
const textures=new Map()
export let texturesReady=false
const loader=new T.TextureLoader(new T.LoadingManager(()=>{texturesReady=true}))
export function hasSheet(name){return Boolean(assets[name])}
export function sheet(name){
 if(textures.has(name))return textures.get(name)
 if(!assets[name])throw Error('Missing embedded material '+name)
 const tex=loader.load('data:image/webp;base64,'+assets[name])
 tex.name=name;tex.flipY=name!=='places'
 tex.wrapS=tex.wrapT=(name==='places'||name==='canopy'||name==='canopyNR')?T.ClampToEdgeWrapping:T.RepeatWrapping
 tex.colorSpace=name.endsWith('NR')?T.NoColorSpace:T.SRGBColorSpace
 tex.anisotropy=name==='places'?1:4
 textures.set(name,tex)
 return tex
}
export function finish(name,map,roughness,metalness=0,normalMap=null,gain=1){
 const m=new T.MeshStandardMaterial({name,vertexColors:true,map,roughness,metalness,normalMap})
 m.normalScale.setScalar(gain)
 return m
}
export function install(materials,scales){
 // name, repeat metres, roughness multiplier, RMS micro normal weight
 for(const [name,scale,rough,gain] of [
   ['oak',1.83,1,.42],['wood',1.34,1,.51],['plaster',2.56,1,.46],
   ['stone',3.75,1,.71],['track',1.91,1,.8],['grass',5.37,1,.77]
 ]){
   scales[name]=scale
   materials[name]=finish(name,sheet(name),rough,0,sheet(name+'NR'),gain)
 }
 // Bare alloy, enamel, powder coat and painted steel have distinct dielectric responses.
 for(const [name,rough,metal] of [
   ['plain',.69,0],['paint',.34,0],['steel',.255,1],['metal',.386,.9],
   ['resin',.265,0],['rubber',.85,0],['fabric',.95,0],['chalkboard',.74,0],['glass',.115,0]
 ])materials[name]=finish(name,null,rough,metal)
}

// Tangent normal XY + independent perceptual roughness in a single linear texture.
// The grout profile is geometric, not a copy of the tile's pigmentation.
export function relief(name,size,heights,finishValues){
 const pixels=new Uint8Array(size*size*4)
 for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i++){
   const gradX=(heights[x?i-1:i+size-1]-heights[x<size-1?i+1:i-size+1])*.5
   const gradY=(heights[y<size-1?i+size:x]-heights[y?i-size:i+size*(size-1)])*.5
   const scale=127/Math.sqrt(1+gradX*gradX+gradY*gradY)
   pixels[4*i]=Math.round(127.5+gradX*scale)
   pixels[4*i+1]=Math.round(127.5+gradY*scale)
   pixels[4*i+2]=Math.round(255*T.MathUtils.clamp(finishValues[i],.15,.97))
   pixels[4*i+3]=255
 }
 const tex=new T.DataTexture(pixels,size,size)
 tex.name=name+'NR';tex.flipY=true
 tex.anisotropy=4;tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}