const {chromium}=require('playwright-core'),{pathToFileURL}=require('url')
process.chdir(__dirname)
async function test(fn){
 const cfg={headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--allow-file-access-from-files']}
 const b=await (process.env.CHROME_PATH?chromium.launch({...cfg,executablePath:process.env.CHROME_PATH}):chromium.launch({...cfg,channel:'chrome'}).catch(()=>chromium.launch({...cfg,channel:'msedge'})))
 try{
 const pg=await b.newPage({viewport:{width:1400,height:850}})
 const failures=[]
 pg.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID_OPERATION'))failures.push(m.text().slice(0,500))})
 pg.on('pageerror',m=>failures.push(m.stack))
 await pg.goto(pathToFileURL('../../../outputs/校园复原版/聚清漫游.html').href+'#test')
 const shot=async(name,act)=>{if(act)await pg.evaluate(act);await pg.waitForTimeout(600);await pg.screenshot({path:name+'.jpg',quality:89,timeout:40000})}
 if(failures.length)throw Error(failures[0])
 await fn(pg,shot)
 if(failures.length)throw Error(failures[0])
 }finally{await b.close()}
}
module.exports=test
if(require.main===module)test(async (pg,shot)=>{
 console.log(await pg.evaluate(()=>[document.getElementById('status').innerText,window.dev?.renderer.info.render,window.dev?.p]))
 await shot('initial')
 await shot('class',()=>dev.travel(3))
 await shot('walk',()=>{dev.pos(-38.1,.069,-23.36);dev.face(0,-.24);dev.mode(false)})
 await shot('gate',()=>{dev.travel(1);dev.face(0,-.12)})
 await shot('lib',()=>dev.travel(6))
 await pg.keyboard.press('m');await shot('map')
})
