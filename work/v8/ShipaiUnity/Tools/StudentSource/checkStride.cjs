const fs=require("fs"),assert=require('assert')
const path=__dirname+'/src/studentMotion.js'
const src=fs.readFileSync(path,'utf8').replace("import {joints} from './students.js'","const joints=22")
const es=require("esbuild").buildSync({stdin:{contents:src+';globalThis.clips=bakeClips()',resolveDir:__dirname},bundle:true,write:false,platform:"node",format:"iife"});new Function(es.outputFiles[0].text)()
const L=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
const dist=(l)=>[Math.min(...l),Math.max(...l)].map(v=>v.toFixed(4)).join(' .. ')
for(const {act,count,keys} of clips){
 const ext=[],hip=[],stride=act==='run'?2.43:1.3674,stance=act==='run'?.323:.61
 const minsole=[],heights=[],slide=[],hand=[],lip=[],pen=[],head=[],knee=[],shoes=[],arm=[],wd=[]
 assert(keys.every(Number.isFinite))
 for(let i=0;i<count*12;i++){
  const phase=i/(count*12),k=Math.floor(i/12),f=i/12-k
  const point=(j,x=0,y=0,z=0)=>{
   const value=t=>keys[264*k+t]*(1-f)+keys[264*((k+1)%count)+t]*f
   return [0,4,8].map(r=>{let n=12*j+r;return value(n)*x+value(n+1)*y+value(n+2)*z+value(n+3)})
  }
  const lo=point(11,0,-.09,-.077),hi=point(11,0,-.09,.186)
  minsole.push(Math.min(lo[1],hi[1]))
  if(phase<stance-.012){
    heights.push(minsole.at(-1))
    const angle=point(11)[1] // planted sole active edge
    const pivot=lo[1]<hi[1]?lo:hi,z=pivot===lo?-.077:.186
    slide.push(pivot[2]+phase*stride-(act==='run'?.291:.334)-z*Math.cos(act==='run'?.041:.073))
  }
  const hippos=point(0),thigh=point(7),kn=point(9),ankle=point(11)
  knee.push(Math.acos(Math.min(1,(L(thigh,ankle)**2-L(thigh,kn)**2-L(kn,ankle)**2)/(2*L(thigh,kn)*L(kn,ankle))))*180/Math.PI)
  shoes.push(ankle[2])
  arm.push(point(5,0,-.31,0)[2])
  ext.push(L(thigh,kn)/.436,L(kn,ankle)/.422)
  hip.push(hippos[1]);head.push(point(2,0,.226,0)[1])
  if(act==='eat'||act==='dine'){
   const mouth=point(2,0,.04,.097),tip=point(15,0,-.033,.14)
   lip.push(L(tip,mouth))
   hand.push(L(point(5,0,-.31,0),point(15,0,.016,0)))
  }
  if(act==='write')pen.push(L(point(5,0,-.31,0),point(14,.01,.049,-.031)))
  if(act==='walk'||act==='run'||act==='idle')wd.push(Math.abs(point(5,0,-.31,0)[0]-hippos[0]))
 }
 console.log(act,'hip',dist(hip),'height',dist(head),'extension',dist(ext),'knee',dist(knee))
 if(act==='walk'||act==='run'||act==='idle'){
  console.log('   soles',dist(minsole),'on ground',dist(heights),'slide',dist(slide),'hand side',dist(wd),'hand z',dist(arm))
  if(act!=='idle'){
   assert(Math.min(...minsole)>-.0001)
   assert(Math.max(...heights)<.001)
   assert(Math.max(...slide.map(Math.abs))<.001)
   const dot=arm.reduce((s,v,i)=>s+v*shoes[i],0)/Math.sqrt(arm.reduce((s,v)=>s+v*v,0)*shoes.reduce((s,v)=>s+v*v,0))
   console.log('   arm/ankle opposition',dot.toFixed(3))
   assert(dot<-.65)
  }
 }
 if(lip.length){console.log('   lip',dist(lip),'hand',dist(hand));assert(Math.min(...lip)<.005&&Math.max(...hand)<.002)}
 if(pen.length){console.log('   pen',dist(pen));assert(Math.max(...pen)<.002)}
}

