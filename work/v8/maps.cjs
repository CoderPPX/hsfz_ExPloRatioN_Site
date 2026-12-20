// Re-export the original in-game plans without the player or dynamic markers.
const path = require('node:path')
const fs = require('node:fs')
const { chromium } = require('playwright-core')
const { build } = require('esbuild')
const src = path.resolve(__dirname, './src')
const out = path.resolve(__dirname, './ShipaiUnity/Assets/Resources/Hud')
fs.mkdirSync(out,{recursive:true})
async function run() {
  const bundle = await build({
    stdin:{contents:`
        import { drawMap, sites } from './map.js'
        import { diagram } from './diagram.js'
        import { roomPoint } from './plan.js'
        window.art={drawMap,diagram,sites,roomPoint}`, resolveDir:src},
    plugins:[{name:'staticMap',setup(ctx) {
      ctx.onLoad({filter:/[\\/](map|diagram)\.js$/},({path:file}) => {
        let code=fs.readFileSync(file,'utf8').replaceAll('\r','')
        if(file.endsWith('map.js')) {
          code = code.replace('sites.forEach(([name','[].forEach(([name')
          code = code.replace('if(big){','if(big && !p.mini){')
                     .replace('if(big)label(s>0?', 'if(big && !p.mini)label(s>0?')
        } else {
          code=code.slice(0,code.indexOf('  dot(36,ly'))+'  g.restore()\n}'
        }
        return {contents:code,loader:'js'}
      })
    }}], bundle:true,platform:'browser',format:'iife',write:false,treeShaking:true
  })
  const browser = await chromium.launch({channel:'chrome'}).catch(()=>chromium.launch({channel:'msedge'}))
  try {
    const page=await browser.newPage()
    await page.addScriptTag({content:bundle.outputFiles[0].text})
    const result=await page.evaluate(()=>{
      const {diagram,drawMap,sites,roomPoint}=art, images={}
      const render=(name,w,h,fn)=>{
        const c=document.createElement('canvas'); c.width=w; c.height=h
        fn(c,c.getContext('2d')); images[name]=c.toDataURL('image/png').split(',')[1]
      }
      for(let fl=1;fl<=6;fl++)render('floor'+fl,1300,890,c=>diagram(c,fl,null,0))
      render('atlas',1280,1130,c=>drawMap(c,{x:999,z:999},0,new Set(),true))
      render('mini',1536,1356,c=>drawMap(c,{x:999,z:999,mini:true},0,new Set(),true))
      for(const [name,fill] of [['pointer','#0d4d73'],['marker','#d85432']])render(name,96,96,(_,g)=>{
        g.fillStyle=fill;g.strokeStyle='#fff';g.lineWidth=7;g.lineJoin='round'
        const p=new Path2D('M48 7L78 83L48 70L18 83Z')
        g.fill(p);g.stroke(p)
      })
      render('crest',176,176,(_,g)=>{
        g.scale(4.4,4.4);g.fillStyle=g.strokeStyle='#ffe497';g.lineWidth=1.52;g.lineCap='round'
        g.beginPath();g.arc(20,12,5,0,Math.PI*2);g.fill()
        g.stroke(new Path2D('M4 24Q20 9 36 24M4 27Q20 13 36 27M7 22V18M33 22V18M12 19v-4M28 19v-4M3 30h9m4 0h17m-23 4h13m4 0h3'))
      })
      for(const [name,shape] of Object.entries({
        layer:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
        full:'M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6',
        sunny:'M16 12a4 4 0 1 0 -8 0a4 4 0 1 0 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
        dusk:'M2 18h20M5 21h14M6 15a6 6 0 0112 0M12 3v4M3 8l2 2m16-2l-2 2',
        rain:'M4 14a4 4 0 0 1 0-8A6 6 0 0 1 16 6a4 4 0 0 1 0 8H4Zm2 3-1 3m6-3-1 3m6-3-1 3',
        pin:'M12 22S4 14 4 10a8 8 0 1 1 16 0c0 4-8 12-8 12zM15 10a3 3 0 1 0 -6 0a3 3 0 1 0 6 0',
        cross:'M6 6l12 12M6 18L18 6',
        find:'M17 10a7 7 0 1 0 -14 0a7 7 0 1 0 14 0M15 15l6 6'
      })) render(name,96,96,(_,g)=>{
        g.scale(4,4);g.strokeStyle='#fff';g.lineWidth=1.9;g.lineCap='round';g.lineJoin='round';g.stroke(new Path2D(shape))
      })
      return {images,sites:sites.map(s=>s.slice(6)),rooms:[0,1,2,3,4].map(i=>roomPoint(1,i,0,-1.865))}
    })
    for(const [key,b64] of Object.entries(result.images))
      fs.writeFileSync(path.join(out,key+(key==='mini'?'.bytes':'.png')),Buffer.from(b64,'base64'))
    console.log(result.sites,result.rooms)
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exit(1)})
