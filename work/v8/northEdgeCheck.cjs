const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url'),path=require('node:path'),assert=require('node:assert/strict')
const old=process.argv.includes('--baseline')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const pg=await browser.newPage({viewport:{width:1120,height:616}})
 pg.setDefaultTimeout(150000)
 const errors=[]
 pg.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await pg.goto(pathToFileURL(path.resolve(old?'beforeNorthEdge.html':'../../outputs/校园复原版/聚清漫游.html')).href+'#test')
 await pg.waitForFunction(()=>window.dev)
 const r=await pg.evaluate(old=>{
   const {p,mv,visit,face,mode,pos}=dev
   dev.showFloor(5);dev.lens(1);dev.weather(2)
   const run=(s,k,z)=>{
     p.set(s*34.42,4.05*k+.14,z)
     for(let i=0;i<205;i++)mv.step(s*.079,0)
     return p.toArray().map(n=>+n.toFixed(3))
   }
   let samples=[]
   for(const s of [-1,1])for(let k=1;k<=5;k++)samples.push(run(s,k,-21.5))
   const end=run(1,4,-21.5)
   if(old){pos(...end);mode(false);face(-Math.PI/2,.08)}
   else {pos(40.5,16.34,-21.3);mode(true);face(Math.PI/2,.157)}
   return samples
 },old)
 console.log(r)
 await pg.waitForTimeout(900)
 await pg.screenshot({path:old?'north-before.jpg':'north-after.jpg',quality:94})
 if(!old)for(const pt of r)assert.ok(Math.abs(pt[0])<=43&&Math.abs(pt[0])>41.5)
 if(!old){
   await pg.evaluate(()=>{dev.pos(39.5,16.34,-21.5);dev.mode(false);dev.face(Math.PI/2,.1)})
   await pg.keyboard.down("Shift");await pg.keyboard.down("w")
   await pg.waitForFunction(()=>dev.p.x>42.3,undefined,{timeout:18000})
   await pg.waitForTimeout(1100)
   await pg.keyboard.up("w");await pg.keyboard.up("Shift")
   const end=await pg.evaluate(()=>dev.p.toArray())
   console.log("Rain, third person sprint",end)
   assert.ok(end[0]>42.3&&end[0]<42.82&&Math.abs(end[1]-16.34)<.01)
   await pg.screenshot({path:'north-sprint.jpg',quality:94})
   await pg.keyboard.down("s");await pg.waitForFunction(()=>dev.p.x<41.2,undefined,{timeout:18000});await pg.keyboard.up("s")
   for(const name of ['routes','balcony-check']){
     const script=require('fs').readFileSync('../v7/work/'+name+'.cjs','utf8').split('pg.evaluate(()=>{')[1].split("where=['bridge']")[0].split('return {checks,errors}')[0].replace('portal();','doors.toggle(d);')
     const result=await pg.evaluate('(()=>{'+script+';return {checks,errors}})()')
     console.log(name,JSON.stringify(result).slice(0,1600))
     if(result.errors.length)process.exitCode=1
   }
   const hits=await pg.evaluate(()=>{
     const {p,mv}=dev
     let escapes=0,attempts=0
     for(const side of [-1,1])for(let j=1;j<=5;j++){
       let y=j*4.05+.14
       if(mv.height(side*46,-21.5,y)>1)throw Error('Air treated as floor')
       for(let k=-8;k<=8;k++)for(const z of [-21.62,-21.46,-21.19,-20.94]){
         p.set(41.2*side,y,z)
         for(let m=0;m<84;m++){
           mv.step(side*.082,Math.sin(m*.24)*.025+k*.006)
           if(Math.abs(p.x)>42.82||Math.abs(p.y-y)>.02){escapes++;break}
         }
         attempts++
       }
     }
     return {escapes,attempts}
   })
   console.log(hits)
   assert.equal(hits.escapes,0)
 }
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
