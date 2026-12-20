const {chromium}=require('playwright-core')
const path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const url=pathToFileURL(path.resolve('../../outputs/校园复原版/聚清漫游.html')).href
const p=await b.newPage({offline:true,viewport:{width:1440,height:810}})
p.setDefaultTimeout(60000)
await p.goto(url+'#test')
await p.waitForFunction(()=>window.dev&&document.getElementById('cover').hidden)
await p.evaluate(()=>{dev.travel(14);dev.hide()})
const f=async(n=4)=>p.evaluate(n=>new Promise(r=>{let loop=()=>--n?requestAnimationFrame(loop):r();requestAnimationFrame(loop)}),n)
const shot=async name=>{await f();await p.screenshot({path:'examQa/'+name+'.jpg',quality:93})}
for(const [name,x,z,yaw,tilt,zoom] of [
  ['left',38.61,39.15,.35,.32,1],['right',38.38,39.48,2.46,.27,1],['wide',37.07,38.88,1.69,.24,.78],
  ['inside',38.13,38.78,1.94,.4,.86],['layout',37.88,38.86,1.695,.247,.724],['tableTop',38.38,38.92,1.60,.56,2.38]
]){
 await p.evaluate(([x,z,a,b,k])=>{dev.face(a,b);dev.pos(x,16.2,z);dev.lens(k)},[x,z,yaw,tilt,zoom])
 await shot(name)
}
await p.evaluate(()=>{dev.portal();dev.mode(false);dev.pos(5,.069,19);dev.face(0,.18)})
await p.mouse.wheel(0,-500);await f()
await shot('bag')
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})