const fs=require('fs'),path=require('path'),{chromium}=require('playwright-core')
process.chdir(__dirname)
const root='./ShipaiUnity/Assets/Campus'
fs.mkdirSync(root+'/Textures',{recursive:true})
;(async()=>{
const maps={}
for(const file of fs.readdirSync('webSurfaces').filter(f=>f.endsWith('.webp')))
 maps[path.basename(file,'.webp')]=fs.readFileSync('webSurfaces/'+file).toString('base64')
const script=require('esbuild').buildSync({entryPoints:['export.js'],bundle:true,write:false}).outputFiles[0].text
 .replace('__WEB_FINISHES__',()=>JSON.stringify(JSON.stringify(maps)).slice(1,-1))
const b=await chromium.launch({channel:'chrome',headless:true})
try{
 const pg=await b.newPage({acceptDownloads:true})
 pg.on('console',m=>console.log(m.text().slice(0,130)))
 await pg.exposeFunction('save',(n,base)=>{
   const file=root+'/Textures/'+n,bytes=Buffer.from(base,'base64')
   if(!fs.existsSync(file)||!bytes.equals(fs.readFileSync(file)))fs.writeFileSync(file,bytes)
 })
 await pg.addScriptTag({content:script})
 const [dl,{gameplay,...data}]=await Promise.all([pg.waitForEvent('download',{timeout:120000}),pg.evaluate(()=>stage())])
 await dl.saveAs(path.resolve('world.bin'))
 if(fs.statSync('world.bin').size!==data.bytes)throw Error('size mismatch')
 console.log(gameplay.lifts,gameplay.blocks.length,data.bytes,data.list.length,data.meshes.length,data.screen,data.alt)
 console.log(data.record.map(m=>[m.name,m.texture,m.alpha,m.trans]))
 fs.writeFileSync(root+'/CampusData.json',JSON.stringify(gameplay,(k,v)=>typeof v==='number'?+v.toFixed(7):v))
 fs.writeFileSync('world.json',JSON.stringify(data))
}finally{await b.close()}
})()
