const fs=require('fs'),{buildSync}=require('esbuild')
const src=buildSync({stdin:{contents:"import {schoolDay} from './src/studentWorld.js';import {motion} from './src/motion.js';import {inWell} from './src/plan.js';globalThis.api={schoolDay,motion,inWell}",resolveDir:__dirname},bundle:true,write:false,platform:'node'})
new Function(src.outputFiles[0].text)()
const {motion,schoolDay,inWell}=api,{nodes}=schoolDay(),{blocks}=require('./ShipaiUnity/Assets/Campus/CampusData.json')
const probe={},solver=motion({obstacles:blocks},probe)
let limited={},stats={}
for(let [i,a] of nodes.entries())for(let j of a.links){
 if(nodes[j].links.length===1&&nodes[j].links[0]!==i)continue
 const b=nodes[j],dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,len=Math.hypot(dx,dy,dz),L=Math.hypot(dx,dz),n=Math.ceil(len/.068)
 const fits=w=>{
   for(let k=1;k<n;k++){
     const t=k/n,s=w*Math.min(1,t*len*1.4,(1-t)*len*1.4)
     const x=a.x+t*dx-dz*s/L,y=a.y+t*dy,z=a.z+t*dz+dx*s/L
     Object.assign(probe,{x,y,z})
     if(Math.abs(solver.height(x,z,y)-y)>.105||y>3.3&&inWell(x,z))return false
     solver.step(0,0)
     if(Math.hypot(x-probe.x,z-probe.z)>.0001)return false
   }
   return true
 }
 let width=0
 for(let w of [.26,.2,.12,.055])if(fits(w)){width=w;break}
 if(width!==.26) limited[i*4096+j]=width
 stats[width]=(stats[width]||0)+1
}
console.log(stats)
fs.writeFileSync(__dirname+'/src/studentLanes.js','// Measured right-hand lane offsets for narrow doors, stairs and corridors.\nexport const narrow='+JSON.stringify(limited)+'\n')
