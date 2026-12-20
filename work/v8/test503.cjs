const {chromium}=require('playwright-core'),{pathToFileURL}=require('url'),path=require('path'),assert=require('assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await browser.newPage({viewport:{width:1024,height:540},hasTouch:true})
 let errors=[]
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 await p.goto(pathToFileURL(path.resolve('../../outputs/校园复原版/聚清漫游.html')).href+'#test')
 await p.waitForFunction(()=>window.dev)
 await p.evaluate(()=>dev.visit(2))
 await p.waitForTimeout(450)
 console.log(await p.evaluate(()=>[dev.computer.nearby(),dev.interaction.current?.type,dev.computer.page,dev.p.toArray()]))
 await p.keyboard.press('e')
 await p.waitForSelector('#desktop503[open]',{timeout:4000})
 async function check(i){
  await p.waitForFunction(num=>dev.computer.page===num&&document.getElementById('screen503').complete&&document.getElementById('screen503').naturalWidth>700,i,{timeout:4000})
  await p.screenshot({path:'real503/desktop'+i+'.jpg'})
  console.log('Image',i,'verified')
 }
 await check(0)
 for(let i=0;i<3;i++){
   await p.locator('.app503').nth(i).tap()
   await check(i+1)
   await p.locator('#home503').tap()
   assert.equal(await p.evaluate(()=>dev.computer.page),0)
 }
 await p.locator('#power503').tap()
 assert.equal(await p.evaluate(()=>dev.computer.page),-1)
 await p.evaluate(()=>dev.visit(140))
 assert.equal(await p.evaluate(()=>dev.computer.nearby()),false)
 if(process.argv[2]==='shop')await require('./testShop.cjs')(p)
 assert.deepEqual(errors,[])
 console.log('PASS')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
