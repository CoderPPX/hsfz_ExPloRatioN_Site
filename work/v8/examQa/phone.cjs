const {chromium}=require('playwright-core')
const path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const url=pathToFileURL(path.resolve('../../outputs/校园复原版/聚清漫游.html')).href
 const errors=[],p=await b.newPage({offline:true,viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 p.setDefaultTimeout(60000)
 await p.goto(url+'#test')
 await p.waitForFunction(()=>window.dev&&document.getElementById('cover').hidden)
 const tap=sel=>p.locator(sel).tap(),wait=ms=>p.waitForTimeout(ms)
 async function shot(name){await wait(400);await p.screenshot({path:'examQa/phone-'+name+'.jpg',quality:91})}
 const ui=()=>p.evaluate(()=>[dev.interaction.current?.text,!carrySheet.hidden,!notice.hidden,!classRemark.hidden,dev.students.actors.filter(a=>a.gathering).length])
 // The west office and the four other floors of the east office have no trigger.
 for(const s of [-1,1])for(const y of [4.05,8.1,12.15,16.2,20.25])if(y!==16.2||s<0){
  const targets=await p.evaluate(({s,y})=>[[38.28,38.9],[41.25,38.04]].map(([x,z])=>{
    dev.pos(x*s,y,z);return dev.interaction.current?.type}),{s,y})
  assert(!targets.includes('office'))
 }
 await p.evaluate(()=>location.hash='#office=E5')
 await p.waitForFunction(()=>dev.interaction.current?.text==='拾取数学周练卷')
 await tap('#enter')
 await tap('#carrySheet')
 await p.waitForFunction(()=>paperReader.open&&paperScan.complete)
 await tap('#paperReader .dismiss')
 // Walk along the desks to the PA using the live movement collision solver.
 const end=await p.evaluate(()=>{
   for(const [x,z] of [[38.42,38.84],[38.42,37.96],[41.25,37.96]]){
     let n=0
     while(Math.hypot(x-dev.p.x,z-dev.p.z)>.05&&n++<90){
       const k=.062/Math.hypot(x-dev.p.x,z-dev.p.z)
       dev.mv.step((x-dev.p.x)*k,(z-dev.p.z)*k)
     }
   }
   dev.face(0,.56);return dev.p.toArray()
 })
 console.log('reached mic',end)
 await p.waitForFunction(()=>dev.interaction.current?.text==='使用年级广播')
 await tap('#enter')
 const msg='下午四点半，操场见！\n<高三> & <b>广播站</b>'
 await p.locator('#radioText').fill(msg)
 await shot('radio')
 await tap('#sendRadio')
 await tap('#enter')
 assert.equal(await p.locator('#radioText').inputValue(),msg)
 await p.locator('#radioText').fill('取消后不应替换旧消息')
 await tap('#radioPanel .dismiss')
 await p.evaluate(()=>{dev.travel(9);dev.travel(13);dev.travel(22);dev.travel(21);dev.travel(16)})
 assert.deepEqual((await ui()).slice(1),[true,false,false,0])
 // Stand on the short bridge of W305, then walk through its open front door.
 await p.evaluate(()=>{
   dev.mode(true)
   const [x,z]=dev.roomPoint(-1,4,3.655,3.12)
   const [X,Z]=dev.roomPoint(-1,4,3.655,1.62)
   dev.face(Math.atan2(X-x,z-Z),.06)
   dev.pos(x,8.24,z)
 })
 assert.deepEqual((await ui()).slice(1),[true,false,false,0])
 const through=await p.evaluate(()=>{
   const d=dev,[X,Z]=d.roomPoint(-1,4,3.655,1.62)
   const dx=(X-d.p.x)/25,dz=(Z-d.p.z)/25
   for(let i=0;i<25;i++)d.mv.step(dx,dz)
   return {end:d.p.toArray(),diff:Math.hypot(X-d.p.x,Z-d.p.z)}
 })
 console.log('door',through);assert(through.diff<.1)
 await p.waitForFunction(()=>!classRemark.hidden)
 assert((await ui())[4]>0)
 assert.equal((await ui())[2],false)
 await shot('low')
 await p.evaluate(()=>dev.goRoom(1,0,2))
 assert.equal((await ui())[2],false)
 await p.evaluate(()=>dev.goRoom(-1,4,6))
 await shot('high')
 assert.equal((await ui())[2],true)
 assert.equal(await p.locator('#noticeText').textContent(),msg)
 assert.equal(await p.locator('#noticeText *').count(),0)
 await tap('#closeNotice')
 await p.evaluate(()=>dev.goRoom(1,1,4))
 assert.equal((await ui())[2],false)
 // Rearming the radio works independently of the paper.
 await p.evaluate(()=>{dev.face(0,.55);dev.pos(41.25,16.2,38.04)})
 await tap('#enter')
 await p.locator('#radioText').fill('第一版')
 await tap('#sendRadio');await tap('#enter')
 await p.locator('#radioText').fill('第二版')
 await tap('#sendRadio')
 await p.evaluate(()=>dev.goRoom(1,3,4))
 assert.equal(await p.locator('#noticeText').textContent(),'第二版')
 assert.deepEqual(errors,[])
 console.log('PASS')
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})