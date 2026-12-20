import {narrow} from './studentLanes.js'
import {studyLife} from './studyLife.js'
import {dormLife} from './dorm.js'
import {campusPaths} from './campusPaths.js'
import {lengths} from './studentMotion.js'
import {rise,roomPoint} from './plan.js'

export function schoolDay(){
 let seed=246813
 const R=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
 const rand=n=>Math.floor(R()*n)
 const {seats,runners,courts,performers}=studyLife(),dorm=dormLife()
 const actors=[],nodes=[],index=new Map(),paths=campusPaths().concat(dorm.paths)
 function node([x,y,z]){
   const key=[x,y,z].map(v=>Math.round(v*1000)).join('/')
   if(!index.has(key)){index.set(key,nodes.length);nodes.push({x,y,z,links:[]})}
   return index.get(key)
 }
 function link(a,b){if(a!==b&&!nodes[a].links.includes(b))nodes[a].links.push(b)}
 function person({x,y,z,a=0,act},look,scale=1){
   const i={x,y,z,a,act,look,scale,speed:0,from:-1,to:-1,home:-1,phase:R(),rate:.87+R()*.24}
   if(!lengths[act])throw Error('No animation '+act)
   actors.push(i);return i
 }
 const pupil=(formal=false)=>(rand(2)*6)+(formal?5:rand(5))
 for(const s of seats)person(s,pupil(s.act==='watch'&&R()<.24))
 for(const b of dorm.beds)person({...b,act:'sleep'},(b.female?6+rand(2):rand(2)*2))
 for(const [i,p] of performers.entries()){
   const a=person({...p,act:i?'sing':'lead'},5+(i%2)*6,.957+R()*.068)
   a.rate=1;a.phase=i%2?.51:.02
 }
 // 3.75 m shooting stations, one live ball per basket. Rebounder and shooter
 // use the same clock, even if only one of them is visible.
 for(const [i,p] of courts.entries()){
   const dir=p.a+Math.PI,phase=.217+i*.239,rate=1
   function court(u,v,a,act){
     const x=p.x+u*Math.cos(dir)+(v-3.75)*Math.sin(dir)
     const z=p.z-u*Math.sin(dir)+(v-3.75)*Math.cos(dir)
     const f=person({x,z,y:.069,a:dir+a,act},rand(2)*6+rand(2))
     if(act!=='guard')Object.assign(f,{phase:phase%1,rate})
   }
   court(0,0,0,'shoot');court(-.71,3.78,1.91,'pass');court(1.11,1.33,-2.51,'guard')
 }
 const edges=[]
 for(const path of paths)for(let i=1;i<path.length;i++){
   const a=node(path[i-1]),b=node(path[i])
   if(a===b||nodes[a].links.includes(b))continue
   link(a,b);link(b,a)
   const A=nodes[a],B=nodes[b],len=Math.hypot(A.x-B.x,A.y-B.y,A.z-B.z)
   edges.push({a,b,len})
 }
 function place(a,b,t,run=false,v=0){
   const A=nodes[a],B=nodes[b],x=A.x+(B.x-A.x)*t,y=A.y+(B.y-A.y)*t,z=A.z+(B.z-A.z)*t
   const look=run?rand(2)*6+rand(2):pupil(R()<.086)
   const f=person({x,y,z,a:Math.atan2(B.x-A.x,B.z-A.z),act:run?'run':'walk'},look,(look>=6?.909:.964)+R()*.086)
   f.from=a;f.to=b;f.speed=run?v:1.06+R()*.49;f.rate=f.speed/f.scale/(run?3.24:1.29)
   return f
 }
 // Distributed arrivals: reserve some walkers for each long public passage.
 // Others select new destinations across floors at the next junction.
 let residual=.17
 for(const {a,b,len} of edges){
   const n=nodes[a],courtyard=Math.abs(n.x)<26.5&&Math.abs(n.z)<28&&n.y<2
   const density=courtyard?5.3:Math.abs(nodes[b].y-n.y)>.8?19:n.y<1?11.3:13.8
   const count=Math.floor(residual+len/density)
   residual+=len/density-count
   for(let i=0;i<count;i++){
     let f=(i+.27+.46*R())/count
     const w=R()<.5?place(a,b,f):place(b,a,1-f)
     if(len>8&&i===0&&(n.y>2||courtyard||R()<.3))w.home=a
   }
 }
 const walkers=actors.filter(a=>a.act==='walk')
 for(const [lane,path] of runners.entries()){
   const ids=path.map(node)
   ids.forEach((id,i)=>link(id,ids[(i+1)%ids.length]))
   for(let i=0;i<10;i++){
     const start=(i*42+405+lane*2+rand(3))%ids.length
     place(ids[start],ids[(start+1)%ids.length],R(),true,2.96+.139*lane)
   }
 }
 nodes.forEach((n,i)=>{n.offset=n.links.map(j=>narrow[i*4096+j]??.26)})
 // East 404 has its chairs upside down on the desks. The students on
 // cleaning duty are already on their feet in the clear centre aisle.
 for(const [u,look] of [[-2.04,8],[.29,2],[1.92,6]]){
   const [x,z]=roomPoint(1,3,u,-1.975),[X,Z]=roomPoint(1,3,0,-1.26)
   person({x,y:3*4.05+rise+.014,z,a:Math.atan2(X-x,Z-z),act:'idle'},look)
 }
 return {nodes,actors,walkerCount:walkers.length}
}

