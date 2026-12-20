import * as T from 'three'

// Club-day stall, in the western arcade of Xiuye. The exact bay, board
// positions and text of both signs are interpretive. No photos are embedded.
const name='社团日 · 棋艺社',art='棋艺社 · 棋盘与海报'
const pi=Math.PI,H=pi/2,ivory='#fffae9',ink='#22232a',wood='#db943c',legs='#ece7d7'
const plane=new T.PlaneGeometry(),up=new T.Quaternion().setFromEuler(new T.Euler(-H,0,0))
const top=.834,files='車馬象士將砲卒俥傌相仕帥炮兵'
const lathe=(shape,n=12)=>new T.LatheGeometry(shape.map(p=>new T.Vector2(...p)),n)
const stone=lathe([[0,0],[.008,.001],[.012,.004],[.012,.006],[.008,.009],[0,.01]],8)
const bowl=lathe([[0,0],[.046,0],[.064,.021],[.072,.066],[.066,.083],[.059,.083],[.056,.058],[0,.058]],16)

// A single canvas holds the hand-painted recruitment sign, the writing on
// the folding board, the three game boards and the engraved wooden pieces.
function atlas(w){
  const bitmap=document.createElement('canvas')
  bitmap.width=1536;bitmap.height=1024
  const c=bitmap.getContext('2d')
  const fill=(x,y,a,b,col)=>{c.fillStyle=col;c.fillRect(x,y,a,b)}
  const disk=(x,y,r,col)=>{c.beginPath();c.arc(x,y,r,0,pi*2);c.fillStyle=col;c.fill()}
  const line=(x,y,u,v,col='#392c27',r=2)=>{
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=r;c.strokeStyle=col;c.stroke()
  }
  const write=(text,x,y,size,col='#25383a',font='KaiTi,STKaiti,serif')=>{
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=col;c.font='bold '+size+'px '+font;c.fillText(text,x,y)
  }
  const tint=c.createLinearGradient(0,0,0,992)
  tint.addColorStop(0,'#d2e7e1');tint.addColorStop(1,'#95c6c0')
  fill(0,0,808,1000,tint)
  // Delicate plum flowers, lotus and a circular ink wash.
  for(let i=0;i<95;i++){
    const t=i*.071
    disk(620+69*Math.cos(t),252+69*Math.sin(t),6+5*Math.sin(t+.9),'#51757263')
  }
  for(let i=0;i<4;i++){
    const x=27+i*37,y=-9+i*39
    line(x,y,x+124,y+43,'#5c5648',7-i)
    line(x+78,y+27,x+116,y+96,'#5c5648',4-i*.68)
    for(let j=0;j<6;j++){
      const u=x+93+39*Math.sin(i*4+j*2.1),v=y+57+47*Math.cos(j*3+i)
      for(let k=0;k<5;k++)disk(u+8*Math.cos(k*1.257),v+8*Math.sin(k*1.257),8,k%2?'#f5d8ce':'#fffaf4')
      disk(u,v,4,'#c7747c')
    }
  }
  write('弈  趣  校  园',500,85,58)
  write('社  团  开  放  日',496,148,25)
  ;[...'棋艺社'].forEach((s,i)=>write(s,621,250+145*i,122,'#192827'))
  ;[...'华南师范大学附属中学'].forEach((s,i)=>write(s,748,219+39*i,31))
  fill(28,314,492,117,'#f5dfb0')
  write('棋逢对手，落子有声',274,352,40)
  write('国际象棋  ·  中国象棋  ·  围棋',274,403,27)
  fill(162,484,357,181,'#f6efdf')
  write('残局挑战',338,526,41)
  write('挑一局试试，看谁先破局。',338,579,25)
  write('也欢迎带上同学来对弈！',338,618,25)
  for(let j=0;j<4;j++){
    const x=62+j*49,y=584+j*62+77*Math.sin(1.7*j)
    line(x,y,x-21,1000,'#477f65',4)
    for(let i=-3;i<=3;i++){
      c.beginPath();c.ellipse(x+11*i,y+4*Math.abs(i),13,39,i*.33,0,pi*2)
      c.fillStyle=['#d9768d','#f198b4','#ffd5d5','#fff1ed'][3-Math.abs(i)];c.fill()
    }
  }
  for(let [x,y,t] of [[389,839,'帥'],[500,789,'將']]){
    disk(x,y,61,'#91582b');disk(x,y-5,57,'#e8b970')
    write(t,x,y-3,80,t==='帥'?'#ab3521':'#3c2a22')
  }
  write('♚',660,805,245,ink,'Arial,serif')
  write('修 业 楼    ·    架 空 层',505,948,32)
  // A-frame sign.
  fill(824,0,332,475,'#a9d5d6')
  write('摆 盘 等 你',990,68,43)
  line(853,109,1121,109,'#326b70',3)
  write('路过，下一局？',990,156,35)
  write('执黑还是执白',990,212,34)
  write('由你先选！',990,267,34)
  for(let j=0;j<4;j++)for(let i=0;i<4;i++)fill(934+28*i,309+28*j,28,28,(i+j)%2?'#336268':'#fffdf4')
  for(let [x,y,color] of [[953,374,ink],[992,391,ivory],[1032,341,ink]])disk(x,y,13,color)
  // Engraved disks, separated from their outlines by a small blank inset.
  for(let i=0;i<14;i++){
    const x=1196+77*(i%4),y=44+77*(i>>2),color=i>=7?'#b2281e':'#342720'
    disk(x,y,36,'#e8b578');disk(x,y,32,color);disk(x,y,30,'#e8b578');write(files[i],x,y+1,46,color)
  }
  for(let i=0;i<8;i++)for(let j=0;j<8;j++)fill(1176+24*i,320+24*j,24,24,(i+j)%2?'#242c30':'#f8f5e6')
  // Go and xiangqi.
  fill(817,525,351,351,'#e9bf79')
  for(let i=0;i<19;i++){
    const n=27+16.5*i
    line(817+n,552,817+n,849,'#503921',1.6);line(844,525+n,1141,525+n,'#503921',1.6)
  }
  for(let i of [3,9,15])for(let j of [3,9,15])disk(844+16.5*i,552+16.5*j,4,ink)
  fill(1175,523,356,485,'#f3cf89')
  for(let i=0;i<10;i++)line(1209,568+44*i,1497,568+44*i)
  for(let i=0;i<9;i++){
    let x=1209+36*i
    line(x,568,x,744);line(x,788,x,964)
    if(i===0||i===8)line(x,744,x,788)
  }
  for(let y of [568,876])for(let s of [-1,1])line(1353+s*36,y,1353-s*36,y+88)
  write('楚 河',1280,767,30);write('漢 界',1425,767,30)
  const map=new T.CanvasTexture(bitmap);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  w.materials[art]=new T.MeshBasicMaterial({name:art,map,vertexColors:true,alphaTest:.24})
}
function print(w,x,y,z,a,b,u,v,width,height,flat=true){
  w.add(plane,x,y,z,a,b,1,'#ffffff',0,art,flat?up:null,{x:u/1536,y:1-(v+height)/1024,w:width/1536,h:height/1024})
}
function go(w,variant){
  w.box(0,top+.008,0,.476,.016,.476,'#b67d42')
  print(w,0,top+.017,0,.472,.472,817,525,351,351)
  for(let i=0;i<19;i++)for(let j=0;j<19;j++){
    const n=Math.abs(Math.floor(12483*Math.sin(i*35.68+j*47.26+variant*12.52)))%73
    const d=Math.min(i,18-i,j,18-j)
    if(n>(d===0?4:d<5?(variant?28:17):8))continue
    w.add(stone,(i-9)*.02219,top+.017,(j-9)*.02219,.884,1,.884,(n+i+j)%2?ivory:ink)
  }
  for(let s of [-1,1]){
    const x=.303*s,z=.123*s
    w.add(bowl,x,top,z,1,1,1,'#936029')
    for(let i=0;i<18;i++){
      const a=i*2.4,r=.0114*Math.sqrt(i)
      w.add(stone,x+r*Math.sin(a),top+.073-i*.00071,z+r*Math.cos(a),.9,1,.9,s>0?ivory:ink)
    }
  }
}
function xiangqi(w,variant){
  w.box(0,top+.009,0,.483,.018,.538,'#946231')
  print(w,0,top+.019,0,.479,.534,1175,523,356,485)
  const back=[0,1,2,3,4,3,2,1,0]
  for(let s of [-1,1]){
    const piece=(k,f,r)=>{
      let x=(f-4)*.04844,z=(4.5-r)*s*.04844,i=k+(s>0?7:0)
      w.cyl(x,top+.026,z,.0215,.0215,.014,'#c38a4c',14)
      print(w,x,top+.034,z,.044,.044,1159+77*(i%4),7+77*(i>>2),74,74)
    }
    for(let i=0;i<9;i++){
      if(variant&&[1,2,3,5,6].includes(i))continue
      if(i===1&&s===1)piece(1,2,2)
      else piece(back[i],i,0)
    }
    for(let f of [0,2,4,6,8])if(!variant||f===6||(f===4&&s>0))piece(6,f,f===4?4:3)
    piece(5,variant?3:1,variant?4:2)
    piece(5,variant?5:7,2)
    if(variant)piece(1,s>0?2:6,3)
  }
}

const shape=Array.from({length:6},(_,k)=>{
  const h=[.036,.044,.044,.055,.061,.065][k]
  const crown=k===1?[[.014,h-.011],[.014,h]]:[[.008,h-.01],[.012,h-.008],[.012,h-.005],[.007,h-.003]]
  return lathe([[0,0],[.015,0],[.015,.005],[.012,.008],[.012,.011],[.007,.016],[.005,h-.014],...crown,[0,h]],10)
})
function international(w,variant){
  w.box(0,top+.012,0,.44,.024,.44,'#18232a')
  print(w,0,top+.025,0,.411,.411,1176,320,192,192)
  const row=[1,2,3,4,5,3,2,1]
  for(let s of [-1,1])for(let i=0;i<8;i++){
    const col=s>0?ivory:'#17191d'
    for(let k of [0,row[i]]){
      if(variant&&((k===0&&[1,2,6].includes(i))||(k>0&&[1,3,5,6].includes(i))))continue
      let f=i,r=k===0?(i===4?3:i===3&&s===1?2:1):0
      if(k===2&&i===6){r=2;f=5}
      const x=(f-3.5)*.051375,z=s*(3.5-r)*.051375,y=top+.025
      w.add(shape[k],x,y,z,1,1,1,col)
      if(k===0||k===3||k===4)w.cyl(x,y+[.037,0,0,.055,.062][k],z,.007,.011,.014,col,9)
      if(k===1)for(let t of [-1,1])w.box(x+.009*t,y+.046,z,.006,.008,.019,col)
      if(k===2){
        w.tilt(x,y+.05,z,.014,.028,.018,col,-s*.36)
        w.box(x,y+.057,z-s*.009,.015,.013,.026,col)
      }
      if(k===5){
        w.box(x,y+.071,z,.005,.023,.005,col)
        w.box(x,y+.076,z,.017,.005,.005,col)
      }
    }
  }
}

function booth(w){
  // The long orange surface is six adjoining school desks.
  const games=[go,go,xiangqi,xiangqi,international,international]
  for(let i=0;i<6;i++){
    const x=(i-2.5)*.695
    w.at(x,0,0,()=>{
      w.box(0,top-.026,0,.693,.052,.561,i%2?wood:'#e8a64a',0,'oak')
      w.box(0,.701,0,.643,.156,.512,legs)
      w.box(0,.698,-.258,.598,.122,.018,'#81634e')
      w.box(0,.49,.126,.556,.253,.032,'#e5e0d4')
      for(let s of [-1,1]){
        w.box(s*.284,.356,0,.047,.552,.063,legs)
        w.box(s*.284,.111,0,.051,.055,.448,legs)
        for(let t of [-1,1])w.box(s*.284,.095,t*.198,.061,.07,.083,ink)
        // Low blue plastic stools under each side of the table.
        const z=s*(.532+.043*Math.sin(i*7+s))
        w.cyl(0,.48,z,.164,.176,.044,'#286cb6',12)
        for(let a of [-1,1])for(let b of [-1,1])
          w.beam(a*.134,.062,z+b*.134,a*.086,.47,z+b*.086,.026,'#235c98',6)
        w.hit(0,.29,z,.317,.454,.317,0,false)
      }
      games[i](w,i%2)
    })
  }
  w.hit(0,.482,0,4.178,.852,.569)
  // The thin wire holding the poster is tensioned between the arcade columns.
  for(let s of [-1,1]){
    w.beam(0,2.872,-1.692,2.49*s,2.935,-1.692,.006,'#433b31',7)
    w.cyl(s*2.5,2.936,-1.77,.362,.362,.016,'#433b31',20)
  }
  w.at(-.566,-1.692,0,()=>{
    w.box(0,1.944,0,1.602,1.80,.031,'#b39068')
    print(w,0,1.972,.018,1.482,1.706,2,2,804,993,false)
    for(let s of [-1,1]){
      w.beam(.719*s,2.8,.021,.719*s,2.914,0,.01,'#635440')
      w.beam(.719*s,2.812,.023,.719*s,2.812,.036,.016,'#3d3d34')
    }
  })
  w.wall(0,.202,-1.832,4.36,.286,.243,'#bebab3')
  w.beam(-2.45,.812,-1.77,2.45,.812,-1.77,.027,'#b0babb',12,'metal')
  w.hit(0,1.258,-1.766,4.353,2.40,.157)
  for(let j=0;j<41;j++){
    const x=(j-20)*.108
    w.add(newLeaf,x,.531+.031*Math.cos(j*7),-1.985,.213,.253,.236,['#507936','#496432','#789139','#3c672c'][j%4],j*1.78,'leaf')
  }
  // Free-standing turquoise A-board facing the nearest cross aisle.
  w.at(-2.579,.326,.276,()=>{
    w.wall(0,.771,0,.661,.929,.035,ink)
    print(w,0,.771,.021,.617,.883,825,1,330,473,false)
    for(let t of [-1,1]){
      const x=.351*t
      for(let s of [-1,1]){
        w.beam(x,.082,.23*s,x,1.18,0,.014,ink)
        if(t>0)w.beam(x,.082,.23*s,-x,.082,.23*s,.014,ink)
        w.beam(.301*t,.36+.826*(s+1)/2,.022,.301*t,.36+.826*(s+1)/2,.026,.007,ivory)
      }
    }
    w.hit(0,.209,0,.726,.302,.454)
  })
}
const newLeaf=new T.IcosahedronGeometry(1,0)
export function chess(w){
  const start=w.obstacles.length,previous=w.name
  atlas(w);w.group(name)
  w.at(-41.03,-14.5,H,()=>booth(w))
  w.group(previous)
  const colliders=w.obstacles.slice(start),root=w.model
  for(const b of colliders)b.disabled=true
  // Called after w.finish(). Motion's spatial grid holds these same records,
  // so the camera and player stay in sync without rebuilding the scene.
  return (enabled,p)=>{
    const group=root.getObjectByName(name)
    if(group)group.visible=!!enabled
    for(const b of colliders)b.disabled=!enabled
    if(enabled&&p&&p.y<2.5&&colliders.some(b=>{
      const x=p.x-b.x,z=p.z-b.z
      return Math.abs(x*b.c-z*b.s)<b.w+.283&&Math.abs(x*b.s+z*b.c)<b.d+.283
    }))p.x=-39.665
    return !!enabled
  }
}
