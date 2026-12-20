const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const rooms=require('./rooms.json'),uv=require('./uv.json'),sources=require('./sources.json')
const themes={1870:'2024 · 五四青年节',4429:'2025 · 五四青年节',4730:'2024 · 科技文化节',4480:'2023 · 五四青年节',5186:'2023 · 中秋国庆',4509:'2021 · 五四青年节',4537:'2017 · 国庆',4840:'2018 · 国庆',4867:'2016 · 国庆',4880:'2015 · 国庆'}
const raw=(f,enc)=>fs.readFileSync(path.resolve(__dirname,f),enc)
const output=path.resolve(__dirname,'../../../outputs/校园复原版/聚清漫游·教室图册.html')
async function build(){
 const {classPlate}=await import(pathToFileURL(path.resolve(__dirname,'../src/classPlates.js')))
 const all={},images={}
 let matches=0
 const byNumber=new Set()
 for(let f=2;f<=6;f++){
  const display=new Set()
  for(const s of [1,-1])for(let i=0;i<5;i++){
   const {room,label}=classPlate(s,f,i),[id,key]=rooms[room],a=sources[id],b=sources[key],rear=uv.rear[id],front=uv.front[key]
   assert.ok(rear&&a&&(key==='interactive'||(front&&b)))
   if(label&&label===a.label)matches++
   if(label&&label.slice(2)===a.label?.slice(2))byNumber.add(room)
   display.add(key)
   for(const t of [rear,front])if(t&&!images[t[0]])images[t[0]]='data:image/webp;base64,'+raw('../webSurfaces/'+t[0]+'.webp','base64')
   const subject=b?.title||'东503 · 一体机开机彩蛋'
   const caption=themes[id.split('-')[0]]||'二模涂鸦与军棋证明'
   const credit=b?.source.includes('/6589.html')?'知识城校区教学开放日':b?.source.includes('/2436.html')?'华附初中部线上课堂':b?.source.includes('/2437.html')?'华附线上课堂':key==='meeting'?'班会实拍':!b?'在讲台附近按 E 或轻触「开启一体机」':'华附公开教学资料'
   all[room]={label,caption,artist:a.label||'班级实拍',wallURL:a.url?a.source:null,rear,subject,credit,front,screenURL:b?.url?b.source:null}
  }
  assert.equal(display.size,10)
 }
 images.power='data:image/jpeg;base64,'+raw('../boardQa/东503前.jpg','base64')
 const data=JSON.stringify({all,images})
 fs.writeFileSync(output,raw('gallery.html','utf8').replace('/*DATA*/{}',()=>data))
 console.log({matches,sameNumber:byNumber.size,rooms:Object.keys(all).length,output})
}
build().catch(e=>{console.error(e);process.exitCode=1})