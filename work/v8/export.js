import {classPlate} from './src/classPlates.js'
import {sheet,texturesReady} from './src/surfaceLibrary.js'
import {World} from './src/world.js'
import {grounds} from './src/grounds.js'
import {academic} from './src/academic.js'
import {library} from './src/library.js'
import {outer} from './src/outer.js'
import {chess} from './src/chess.js'
import {setGymShow} from './src/auditorium.js'
import {makeAvatar} from './src/avatar.js'
import {sites} from './src/map.js'
import {views} from './src/views.js'
import {roomPoint,frontSign,lessonYaw,bays} from './src/plan.js'
window.stage=async()=>{
 await document.fonts.ready
 const w=new World()
 grounds(w);academic(w);library(w);outer(w)
 const chessStart=w.obstacles.length,setChess=chess(w),chessEnd=w.obstacles.length
 const model=w.finish();w.expand(model)
 setChess(false)
 const avatar=makeAvatar();model.add(avatar.root)
 const list=[],mats=[],geo=[],objects=[],textures=[],relief=[]
 function add(arr,o){if(!o)return -1;const i=arr.indexOf(o);if(i>=0)return i;arr.push(o);return arr.length-1}
 setGymShow(model,true)
 model.traverse(o=>{
  if(!o.name&&o.isGroup&&o.children[0]?.material?.isShaderMaterial)o.name='礼堂 · 光束'
  if(o.material?.isShaderMaterial)o.material.name='舞台追光'
  if(o.isMesh&&!o.material.name)o.material.name='人物 · 校服'
  add(objects,o)
  list.push({name:o.name||'细节',parent:objects.indexOf(o.parent),mesh:add(geo,o.geometry),material:add(mats,o.material),
   p:o.position.toArray(),q:o.quaternion.toArray(),s:o.scale.toArray(),cast:o.castShadow})
 })
 const record=mats.map((m,i)=>({name:m.name,texture:add(textures,m.map),
   normal:add(relief,m.normalMap),gain:m.normalScale?.x??1,roughness:m.roughness??-1,metal:m.metalness??0,
   cut:m.alphaTest,unlit:!!m.isMeshBasicMaterial,trans:m.transparent,alpha:m.opacity,double:m.side===2,color:(m.color||m.uniforms.tint.value).toArray(),offset:m.map?.offset.toArray(),repeat:m.map?.repeat.toArray()}))
 setGymShow(model,false)
 let alt=-1,screen=-1
 for(let [i,m] of mats.entries())if(m.map!==textures[record[i].texture]&&m.map){screen=i;alt=add(textures,m.map)}
 setGymShow(model,true)
 const ob=w.obstacles
 const lifts=w.lifts.map(l=>{
   const fn=l.drive(model)
   fn(.12345,true)
   const inner=ob.findIndex(b=>b.lo===.12345),roof=ob.findIndex(b=>Math.abs(b.lo-3.19045)<.000001)
   fn(0,false)
   return {s:l.s,name:l.name,cab:l.cab,inner,roof,blocks:l.doorSets.map(d=>ob.indexOf(d.block))}
 })
 const balconies=w.balconies.map(d=>({x:d.x,z:d.z,y:d.Y,a:d.a,s:d.s,i:d.i,name:d.group.name,left:ob.indexOf(d.box[0]),right:ob.indexOf(d.box[1])}))
 const rooms=[-1,1].flatMap(s=>bays.map((b,i)=>{
  const [x,z]=roomPoint(s,i,-frontSign(s,i)*3.68,-1.95),[cx,cz]=roomPoint(s,i,0,-1.865)
  const [ux,uz]=roomPoint(s,i,1,-1.865)
  return {x,z,cx,cz,classes:[2,3,4,5,6].map(f=>classPlate(s,f,i).label),ux:(ux-cx)/.95,uz:(uz-cz)/.95,yaw:lessonYaw(s,i),s,i,start:b.start,end:b.end,baseV:b.base,q:b.q}
 }))
 const nodes=views.map(([name,ref,x,y,z,yaw,pitch=.012,lens=1,weather=0,flag])=>({name,ref,x,y,z,yaw,pitch,lens,weather,flag:flag===undefined?-1:+flag}))
 const places=sites.map(([name,ref,x,z,yaw,fl,u,v])=>({name,ref,x,z,yaw,fl,u,v}))
 const gameplay={blocks:ob,schoolDoors:w.schoolDoors,seats:w.seats,balconies,rooms,lifts,chessStart,chessEnd,views:nodes,sites:places}
 const chunks=[],meshes=[]
 for(const [j,g] of geo.entries()){
  const {position:p,normal:n,color:c,uv}=g.attributes,pix=new Uint8Array(p.count*4)
  if(c)for(let i=0;i<p.count;i++){pix[i*4]=Math.round(255*c.getX(i));pix[i*4+1]=Math.round(255*c.getY(i));pix[i*4+2]=Math.round(255*c.getZ(i));pix[i*4+3]=255}
  else pix.fill(255)
  const indices=g.index?new Uint32Array(g.index.array):Uint32Array.from({length:p.count},(_,i)=>i)
  const pos=p.array.slice(),normal=n.array.slice()
  for(let i=2;i<pos.length;i+=3){pos[i]=-pos[i];normal[i]=-normal[i]}
  for(let i=0;i<indices.length;i+=3){let k=indices[i];indices[i]=indices[i+2];indices[i+2]=k}
  chunks.push(pos,normal,pix,uv?.array||new Float32Array(p.count*2),indices)
  meshes.push({name:list.find(l=>l.mesh===j).name,n:p.count,k:indices.length})
 }
 // Load the same local image sheets as the standalone browser. Three's data
 // textures carry tangent-space XY and roughness in *linear* RGB.
 const shared=['patina','patinaNR','places'].map(name=>sheet(name))
 for(let i=0;!texturesReady;i++){
   if(i>1500)throw Error('Timed out loading the campus texture sheets')
   await new Promise(resolve=>setTimeout(resolve,20))
 }
 async function saveTexture(t,file){
  const img=t.image
  if(!img?.width||!img.height)throw Error('Failed to load '+file+' '+t.name)
  let canvas=img
  if(!img.toDataURL){
    canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height
    const ctx=canvas.getContext('2d')
    if(t.isDataTexture){
      const pixels=new ImageData(new Uint8ClampedArray(img.data.buffer,img.data.byteOffset,img.data.byteLength),img.width,img.height)
      ctx.putImageData(pixels,0,0)
    }else ctx.drawImage(img,0,0)
  }
  await window.save(file+'.png',canvas.toDataURL('image/png').split(',')[1])
 }
 for(const [j,t] of textures.entries())await saveTexture(t,'T'+j)
 for(const [j,t] of relief.entries())await saveTexture(t,'NR'+j)
 for(const t of shared)await saveTexture(t,t.name)
 const bin=new Blob(chunks),a=document.createElement('a')
 a.href=URL.createObjectURL(bin);a.download='world.bin';document.body.appendChild(a);a.click()
 return {gameplay,list,record,meshes,alt,screen,bytes:bin.size}
}
