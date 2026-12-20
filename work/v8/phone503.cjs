const {chromium}=require('playwright-core'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 p.setDefaultTimeout(9000)
 const url=pathToFileURL(path.resolve('../../outputs/校园复原版/聚清漫游.html')).href
 const issues=[]
 p.on('pageerror',e=>issues.push(e.message))
 p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url())})
 await p.goto(url+'#p=3')
 await p.waitForSelector('#cover',{state:'hidden',timeout:40000})
 const tap=sel=>p.locator(sel).tap()
 const use=async re=>{
   await p.waitForSelector('#enter:visible')
   let text=await p.locator('#enter').innerText()
   console.log('Touch',text);assert.match(text,re)
   await tap('#enter')
 }
 const visit=async i=>{
   await tap('#views')
   await p.locator('#findView').fill(String(i))
   await p.locator('#visits button:visible').first().tap()
   await p.waitForTimeout(225)
 }
 const shot=async name=>p.screenshot({path:'real503/phone'+name+'.jpg',quality:93})
 await use(/开启一体机/)
 await p.waitForSelector('#desktop503[open]')
 await shot('Desktop')
 for(let i=0;i<3;i++){
   await p.locator('.app503').nth(i).tap()
   await p.waitForSelector('#home503:visible')
   await p.waitForFunction(()=>document.querySelector('#screen503').complete)
   await shot('App'+i);await tap('#home503')
 }
 await tap('#power503')
 await visit(183);await use(/拿取酸奶/)
 await visit(182);await use(/刷卡/)
 await p.waitForTimeout(400);await shot('Swipe')
 await visit(143)
 for(let i=0;i<6&&!/坐下/.test(await p.locator('#enter').innerText());i++)await tap('#cycle')
 await use(/坐下/)
 await use(/喝酸奶/)
 await p.waitForTimeout(550);await shot('Eat')
 await use(/起身/)
 assert.deepEqual(issues,[])
 console.log('Offline direct launch and horizontal touch PASS')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
