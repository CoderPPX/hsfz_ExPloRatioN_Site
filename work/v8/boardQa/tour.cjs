const {chromium}=require('playwright-core'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
;(async()=>{const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({offline:true,viewport:{width:1250,height:960}}),errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
p.setDefaultTimeout(42000)
await p.goto(pathToFileURL(path.resolve('../../outputs/校园复原版/聚清漫游·教室图册.html')).href)
await p.waitForFunction(()=>[...document.querySelectorAll('canvas')].every(c=>c.width>=640))
await p.screenshot({path:'boardQa/gallery.jpg',quality:92})
for(const [width,height] of [[390,830],[880,406],[1366,768]]){
 await p.setViewportSize({width,height})
 const results=await p.evaluate(async()=>{
  const codes=[],links=[],errors=[]
  for(let i=0;i<50;i++){
   q('next').click()
   await Promise.all(Object.values(cache).map(im=>im.decode()))
   await new Promise(r=>requestAnimationFrame(r))
   const cv=q('rear')
   codes.push(cv.toDataURL('image/jpeg',.12))
   links.push(q('go').href)
   if(document.body.scrollWidth>innerWidth)errors.push(name)
   for(const t of ['rear','front'])if(q(t).getContext('2d').getImageData(10,10,1,1).data[3]<240)errors.push(name+' blank')
  }
  return [new Set(codes).size,new Set(links).size,errors]
 })
 console.log(width,results);assert.deepEqual(results,[50,50,[]])
 if(width===390)await p.screenshot({path:'boardQa/phone.jpg',quality:90})
}
await p.locator('#wings button').first().click()
await p.locator('#levels button').first().click()
await p.locator('#rooms button').nth(2).click()
await p.locator('#go').click()
await p.waitForFunction(()=>document.getElementById('cover').hidden)
await p.waitForTimeout(550)
console.log(p.url().split('#').pop(),(await p.locator('body').innerText()).slice(0,110),errors)
await p.screenshot({path:'boardQa/portal.jpg',quality:90})
assert.deepEqual(errors,[])
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})