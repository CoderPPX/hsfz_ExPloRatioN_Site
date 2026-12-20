// Build static UV atlases from school photographs, preserving the photographed lettering.
// This script is only for refreshing the atlases. The offline web build uses the compiled sheets.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
process.chdir(__dirname)
const rooms=require('./schoolBoards/rooms.json'),lessons=require('./schoolBoards/lessons.json')
const margins=require('./schoolBoards/frames.json'),archive=require('./boardQa/archive.json')
const online=require('./boardQa/teacher.json')
const refs={},index={rear:{},front:{}}
function src(file){return 'data:image/jpeg;base64,'+fs.readFileSync(file).toString('base64')}
function getLesson(k){
 if(k==='class505')return {file:'boardQa/784877b1.jpg',source:'用户提供的班会照片'}
 if(k.startsWith('2437_')){
  const file='boardQa/teacher-'+k.replace('_','-')+'.jpg'
  return {file,source:'https://www.hsfz.net.cn/list_51/2437.html',url:online.find(it=>it.file===file).url}
 }
 const page=require('./pbrQa/researchB/'+k.split('_')[0]+'.json')
 return {file:'pbrQa/researchB/'+k+'.jpg',source:page.url,url:page.list.find(r=>r.key===k).url}
}
// Four corner coordinates are in source photo pixels, clockwise from top left.
// Map the photographed plane onto the front screen. No AI redrawing or text replacement.
async function compile({tileW,tileH,cols,items}){
 const atlas=document.createElement('canvas'),pad=8
 const W=tileW+pad*2,H=tileH+pad*2
 atlas.width=cols*W;atlas.height=Math.ceil(items.length/cols)*H
 const out=atlas.getContext('2d'),uv=[]
 const source=document.createElement('canvas'),ctx=source.getContext('2d',{willReadFrequently:true})
 for(let i=0;i<items.length;i++){
   const x=i%cols*W+pad,y=Math.floor(i/cols)*H+pad
   const item=items[i]
   uv.push([x/atlas.width,1-(y+tileH)/atlas.height,tileW/atlas.width,tileH/atlas.height])
   for(const part of item.parts){
     const img=new Image();img.src=part.img;await img.decode()
     const iw=img.width,ih=img.height
     let [tx,ty,tw,th]=part.dest||[0,0,tileW,tileH]
     const [l,t,r,b]=part.edges||[6,6,6,6]
     let q=part.area||[l,t,iw-l-r,ih-t-b]
     if(tileW===896)uv[i][4]=item.parts.length>1?3.30:+(q[2]/q[3]).toFixed(4)
     if(typeof q[0]==='number'){
       const [a,b,w,h]=q;q=[[a,b],[a+w-1,b],[a+w-1,b+h-1],[a,b+h-1]]
     }
     const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=q
     if(q.some(([u,v])=>u<0||v<0||u>=iw||v>=ih))throw Error('outside photo '+item.id+' '+iw+'x'+ih+' '+JSON.stringify(q))
     if(part.bg){
       out.fillStyle=part.bg;out.fillRect(x+tx,y+ty,tw,th)
       const ratio=((x1-x0)+(x2-x3))/((y2-y1)+(y3-y0))
       if(ratio>tw/th){let hh=Math.round(tw/ratio);ty+=Math.floor((th-hh)/2);th=hh}
       else{let ww=Math.round(th*ratio);tx+=Math.floor((tw-ww)/2);tw=ww}
     }
     const a=x1-x2,bx=x3-x2,c=x0-x1+x2-x3,d=y1-y2,e=y3-y2,f=y0-y1+y2-y3
     const g=(c*e-bx*f)/(a*e-bx*d),h=(a*f-c*d)/(a*e-bx*d)
     const A=x1-x0+g*x1,B=x3-x0+h*x3,C=y1-y0+g*y1,D=y3-y0+h*y3
     // Only the pixels inside the selected chalkboard / display enter the WebGL texture.
     const ox=Math.floor(Math.min(x0,x1,x2,x3)),oy=Math.floor(Math.min(y0,y1,y2,y3))
     const sw=Math.ceil(Math.max(x0,x1,x2,x3))-ox+1,sh=Math.ceil(Math.max(y0,y1,y2,y3))-oy+1
     source.width=sw;source.height=sh;ctx.drawImage(img,-ox,-oy)
     const buf=ctx.getImageData(0,0,sw,sh).data,tile=out.createImageData(tw,th),dst=tile.data
     const sub=sw>tw*1.45||sh>th*1.45?3:1
     for(let j=0;j<th;j++)for(let k=0;k<tw;k++){
       let red=0,green=0,blue=0
       for(let sy=0;sy<sub;sy++)for(let sx=0;sx<sub;sx++){
         const u=(k+(sx+.5)/sub)/tw,v=(j+(sy+.5)/sub)/th,t=1/(g*u+h*v+1)
         const U=(A*u+B*v+x0)*t-ox,V=(C*u+D*v+y0)*t-oy
         const m=Math.floor(U),n=Math.floor(V),fu=U-m,fv=V-n
         const p=4*(n*sw+m),q=p+sw*4
         const h0=(1-fv)*(1-fu),h1=(1-fv)*fu,h2=fv*(1-fu),h3=fv*fu
         red+=buf[p]*h0+buf[p+4]*h1+buf[q]*h2+buf[q+4]*h3
         green+=buf[p+1]*h0+buf[p+5]*h1+buf[q+1]*h2+buf[q+5]*h3
         blue+=buf[p+2]*h0+buf[p+6]*h1+buf[q+2]*h2+buf[q+6]*h3
       }
       const z=4*(j*tw+k)
       dst[z]=red/(sub*sub);dst[z+1]=green/(sub*sub);dst[z+2]=blue/(sub*sub);dst[z+3]=255
     }
     out.putImageData(tile,x+tx,y+ty)
   }
   // Extrude edge colours for mipmaps between neighbouring rooms.
   for(const s of [0,1]){
     out.drawImage(atlas,x+s*(tileW-1),y,1,tileH,x+(s?tileW:-pad),y,pad,tileH)
     out.drawImage(atlas,x-pad,y+s*(tileH-1),W,1,x-pad,y+(s?tileH:-pad),W,pad)
   }
 }
 return {uv,bytes:atlas.toDataURL('image/webp',.923).split(',')[1]}
}
async function build(){
 const b=await chromium.launch({channel:'chrome'})
 try{
 const pg=await b.newPage()
 async function bake(name,layer,cols,tileW,tileH,items){
   const result=await pg.evaluate(compile,{tileW,tileH,cols,items})
   const file='webSurfaces/'+name+'.webp'
   fs.writeFileSync(file,Buffer.from(result.bytes,'base64'))
   items.forEach((r,i)=>{index[layer][r.id]=[name,...result.uv[i]]})
   console.log(name,items.length,fs.statSync(file).size)
 }
 for(let floor=2;floor<=6;floor++){
   const items=[]
   for(const side of ['西','东'])for(let i=1;i<=5;i++){
    const room=side+(floor*100+i)
    const [id,key]=rooms[room]
    assert(key==='interactive'?room==='东503':lessons[key])
    if(id==='class503'){
      refs[id]={source:'用户提供的东503粉笔字及二模涂鸦照片'}
      items.push({id,parts:[
       {img:src('boardQa/c9b1a82a.jpg'),area:[[404,314],[1070,327],[1051,1016],[402,1053]],dest:[0,0,240,256]},
       {img:src('boardQa/e9183096.jpg'),area:[[13,385],[1297,378],[1297,850],[13,854]],dest:[240,0,656,256]}]})
    }else{
      const {file,url,label,source}=archive[id]
      refs[id]={url,label,source:source.replace('/index.php/','/')}
      items.push({id,parts:[{img:src(file),edges:margins[id]}]})
    }
   }
   assert.equal(new Set(items.map(t=>t.id)).size,10)
   await bake('hsfzWall'+floor,'rear',2,896,256,items)
 }
 assert.equal(Object.keys(index.rear).length,50)
 const slides=[]
 for(const [id,[k,title,area,bg]] of Object.entries(lessons)){
   const {file,...link}=getLesson(k);refs[id]={...link,title}
   slides.push({id,parts:[{img:src(file),area,bg}]})
 }
 await bake('hsfzClasses','front',4,640,360,slides)
 fs.writeFileSync('schoolBoards/sources.json',JSON.stringify(refs,null,2)+'\n')
 fs.writeFileSync('schoolBoards/uv.json',JSON.stringify(index,null,1)+'\n')
 }finally{await b.close()}
}
build().catch(e=>{console.error(e);process.exitCode=1})