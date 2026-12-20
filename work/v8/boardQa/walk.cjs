const {chromium}=require('playwright-core')
const path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const rooms=require('../schoolBoards/rooms.json'),uv=require('../schoolBoards/uv.json')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({offline:true,viewport:{width:1440,height:810}})
const url=pathToFileURL(path.resolve('../../outputs/校园复原版/聚清漫游.html')).href,errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,220));console.error(errors.at(-1))}})
p.setDefaultTimeout(60000)
await p.goto(url+'#test')
await p.waitForFunction(()=>window.dev&&document.getElementById('cover').hidden)
await p.evaluate(()=>dev.hide())
const result=await p.evaluate(({rooms,uv})=>{
 const shapes=[]
 dev.model.traverse(m=>{
 if(!m.isMesh||!m.material.map?.name?.startsWith('hsfz'))return
 const g=m.geometry,A=g.attributes
 for(let i=0;i<A.position.count;i+=4){
  const mid=new dev.T.Vector3(),normal=new dev.T.Vector3().fromBufferAttribute(A.normal,i)
  for(let j=0;j<4;j++)mid.add(new dev.T.Vector3().fromBufferAttribute(A.position,i+j))
  mid.multiplyScalar(.25)
  const u=A.uv.getX(i),v=A.uv.getY(i)
  const layer=m.material.map.name.startsWith('hsfzWall')?'rear':'front'
  const code=Object.keys(uv[layer]).find(key=>{const [pg,x,y,w,h]=uv[layer][key];return pg===m.material.map.name&&Math.abs(x-u)<1e-5&&Math.abs(y+h-v)<1e-5})
  if(!code)throw Error('UV '+u+' '+v)
  const fl=1+Math.floor(mid.y/4.05),side=Math.sign(mid.x)
  const candidates=dev.bays.map((b,i)=>{
   const [x,z]=dev.roomPoint(side,i,0,-1.84),pt=new dev.T.Vector3(x,(fl-1)*4.05+.14+1.84,z)
   return {d:mid.distanceTo(pt),i,facing:pt.sub(mid).normalize().dot(normal)}
  }).sort((a,b)=>a.d-b.d)
  const {i:bay,d,facing}=candidates[0],room=(side>0?'东':'西')+(fl*100+bay+1)
  if(d>5.65||facing<.93||rooms[room]?.[layer==='rear'?0:1]!==code)throw Error([room,code,d,facing])
  shapes.push([room,layer,code])
 }
 })
 return shapes
},{rooms,uv})
assert.equal(result.length,99);assert.equal(new Set(result.map(a=>a[0]+a[1])).size,99)
console.log('Verified geometry, UV, direction and room ID for',result.length,'panels')
for(const room of Object.keys(rooms)){
 const s=room[0]==='东'?1:-1,f=+room[1],i=room[3]-1
 for(const rear of [false,true]){
  const id=room+(rear?'后':'前'),capture=process.argv.slice(2).includes(id)
  await p.evaluate(async({s,f,i,rear,capture})=>{
    const {bays,roomPoint}=dev,front=s*bays[i].q
    dev.goRoom(s,i,f)
    const [x,z]=roomPoint(s,i,0,rear?(front<0?-1.96:-1.06):-1.84)
    dev.pos(x,(f-1)*4.05+.14,z)
    dev.face(s*(Math.PI-bays[i].a)+(rear?Math.PI:0),-.059)
    dev.lens(rear?1.48:1.29)
    const frame=()=>new Promise(r=>requestAnimationFrame(r))
    await frame();if(capture){await frame();await frame()}
  },{s,f,i,rear,capture})
  if(capture)await p.screenshot({path:'boardQa/'+id+'.jpg',quality:94})
 }
}
console.log('100 views',errors,'GL',await p.evaluate(()=>dev.renderer.getContext().getError()))
assert.deepEqual(errors,[])
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})