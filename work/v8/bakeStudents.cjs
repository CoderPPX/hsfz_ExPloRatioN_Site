const fs=require('fs'),path=require('path'),{buildSync}=require('esbuild')
const source=buildSync({stdin:{contents:"import {student} from './src/students.js';import {bakeClips} from './src/studentMotion.js';import {schoolDay} from './src/studentWorld.js';globalThis.api={student,bakeClips,schoolDay}",resolveDir:__dirname},bundle:true,write:false,platform:'node'}).outputFiles[0].text.replace('__WEB_FINISHES__','{}')
new Function(source)()
const {student,bakeClips,schoolDay}=api
const outIdx=process.argv.indexOf('--out')
const target=(outIdx>=0&&process.argv[outIdx+1])?path.resolve(process.argv[outIdx+1]):path.join(__dirname,'ShipaiUnity/Assets/Resources')
fs.mkdirSync(target,{recursive:true})
const day=schoolDay()
const stats={}
for(const a of day.actors)stats[a.act]=(stats[a.act]||0)+1
console.log(day.actors.length,stats)
fs.writeFileSync(path.join(target,'SchoolDay.json'),JSON.stringify(day,(k,v)=>typeof v==='number'?+v.toFixed(7):v))
const all=[],i32=(...a)=>all.push(Buffer.from(new Int32Array(a).buffer)),floats=a=>{if(a.some(v=>!Number.isFinite(v)))throw Error('pose NaN');all.push(Buffer.from(new Float32Array(a).buffer))}
i32(24)
for(let i=0;i<24;i++){
 const {joint,p,ix,n,col,surface,blend,flow}=student(i%12,i<12)
 if(surface.length!==joint.length||flow.length!==p.length||blend.length!==joint.length*2||[...flow,...blend,...surface].some(x=>!(x>=0&&x<=255)))throw Error('influence channels')
 console.log('Mesh',i,joint.length,ix.length/3)
 if(joint.length>65535||p.length!==joint.length*3||p.length!==col.length||ix.some(v=>v>=joint.length)||joint.some(j=>j>=22))throw Error('model')
 i32(joint.length,ix.length);floats(p);floats(n);all.push(Buffer.from(col),Buffer.from(joint),Buffer.from(surface),Buffer.from(blend),Buffer.from(flow),Buffer.from(new Int32Array(ix).buffer))
}
const clips=bakeClips()
i32(clips.length)
for(const c of clips){
 all.push(Buffer.from([c.act.length]),Buffer.from(c.act))
 floats([c.duration]);i32(c.count);floats(c.keys)
}
const bytes=Buffer.concat(all)
fs.writeFileSync(path.join(target,'Students.bytes'),bytes)
console.log(bytes.length)
