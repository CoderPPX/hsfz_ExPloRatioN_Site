import {librarySkin} from './westLibrary.js'
import {westCourt} from './westCourt.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {displays} from './displays.js'
// 华附石牌图书馆。书墙、阅览席、电脑台、厅堂陈设取材自校园图集和访校视频。
// 房间相互位置、楼层分配、藏书文字和数量为游戏布局。
export function library(w) {
  const pi=Math.PI, wing=[-1,1]
  const ink='#263443', steel='#435362', plaster='#faf4e8', wood='#875435',
        oak='#dfb47a', walnut='#583627', brass='#ebbc75', warm='#fff4da',
        colors=['#63849a','#c86545','#f3ddac','#dadacb','#538582','#8a535a',
          '#ddb155','#424d6b','#f8f2e2','#718573','#d9986d']
  const box=(x,y,z,W,H,D,c,a=0,m)=>w.box(x,y,z,W,H,D,c,a,m??(
    c===wood||c===walnut?'wood':c===oak?'oak':c===steel?'metal':c===plaster?'plaster':'plain'))
  const hit=(...a)=>w.hit(...a)
  const label=(str,x,y,z,width,h)=>w.sign(str,x,y,z,width,h,warm,ink)


  const initial=w.seed
  librarySkin(w)
  westCourt(w,marker)
  w.group('图书馆')
  w.elevate(2.4,()=>w.at(-94,15,pi/2,()=>{
    box(0,.017,0,26,.086,38,'#e7d5b9',0,'floor')
    box(0,.063,0,3.85,.005,37.55,'#cdb898',0,'tiles')
    for(const s of wing)box(s*1.94,.066,0,.038,.008,37.55,brass)
    // Worktables by the windows, freestanding low stacks and a wide central aisle.
    // 2019 改造后的馆内实景见 https://mp.weixin.qq.com/s/IZVDTYJTCQCATKKZRvRn9Q
    // 将阅览、借阅和电子阅览区合并在同一可游玩楼层，馆内通道按游戏尺度留宽。
    const names=['文 学','历 史','艺 术','数 学','自 然','技 术']
    for(const s of wing) {
      for(let i=0;i<4;i++) {
        const z=5.75-i*5
        table(s*9.32,z)
        if(i<3) stack(s*4.47,z,4,5,names[i+(s===1?3:0)])
      }
      if(s<0){
        stack(s*7.42,-18.21,7.62,8,'')
        lounge(s*7.42,-14.19)
        ring(s*7.42,-13.85,.63)
      }else w.at(7.42,-15.2,-pi/2,readingCorner)
      for(const z of [s<0?7.42:8,-7]) {
        w.wall(s*6.88,2.12,z,.34,4.18,.36,steel)
        box(s*6.88,2.12,z+.19,.22,4.1,.025,oak)
      }
      for(const z of [s<0?6.54:15,-.5,-16.9]) plant(s*11.89,z)
      // The lighting runs across the stacks on slim, suspended black rails.
      box(s*4.43,4.162,-2.34,5.16,.064,18.98,'#c3d2af')
      for(let j=0;j<11;j++) {
        const z=6.44-j*1.74
        for(const side of wing)box(s*4.43+side*1.87,3.92,z,.013,.475,.013,steel)
        box(s*4.43,3.664,z,4.92,.097,.145,'#21252a')
        box(s*4.43,3.612,z,4.87,.012,.112,'#fffef4',0,'light')
      }
    }
    entryGallery()
    readingLounge(-6.43,13.65)
    w.at(-12.05,14.06,pi/2,computers)
    // Keep the existing two self-service positions and the route to the display cabinet.
    ring(6.1,11.53,.65)
    ring(7.24,11.94,.34)
    box(6.43,.16,11.24,4.96,.18,1.08,steel)
    box(6.43,.637,11.24,5.15,.886,1.21,'#f7f7ef')
    box(6.43,1.1,11.24,5.33,.13,1.35,'#d9ba8a',0,'oak')
    for(const s of wing) {
      box(6.43+s*2.03,.69,11.854,.146,.46,.03,ink)
      box(6.43+s*2.03,.792,11.871,.091,.019,.015,'#74e6c4',0,'light')
    }
    for(const x of [5.2,7.66]){
      box(x,1.22,11.18,.44,.1,.26,ink)
      box(x,1.37,11.18,.09,.32,.07,steel)
      box(x,1.59,11.18,.84,.54,.09,ink)
      box(x,1.59,11.234,.77,.47,.03,'#7fbbcc',0,'glass')
      label('自助借阅',x,1.64,11.255,.68,.19)
      box(x,1.46,11.254,.26,.03,.012,warm)
      box(x,1.19,11.62,.54,.048,.18,steel)
      box(x+.38,1.19,11.62,.095,.052,.14,ink)
    }
    hit(6.43,.6,11.24,5.33,1.2,1.35)
    w.at(6.43,14.47,pi,journals)
    sceneWindow()

  }))
  displays(w)
  // Preserve the pre-renovation RNG stream for everything outside this district.
  w.seed=initial
  for(let i=0;i<4733;i++)w.rand()
  function entryGallery(){
    // From the south entrance, the unobstructed central lane follows z=9.8 to x=0.
    const pearl='#f8f4ea',bronze='#a2834e',coal='#332b29'
    box(-6.35,.074,9.8,12.89,.009,4.67,'#c6b6a1',0,'floor')
    for(const s of wing) {
      const z=9.8+s*1.36
      box(-6.23,4.164,z,12.46,.082,.172,'#292629')
      for(let i=0;i<8;i++) {
        const x=-11.99+i*1.53
        box(x,4.117,z,.49,.017,.084,'#fff8dc',0,'light')
        w.cyl(x,4.166,9.8+s*2.01,.079,.08,.08,warm,12,'light')
      }
      for(const dz of [.722,1.897]){
        const Z=9.8+s*dz,X=-9.61
        hit(X,.731,Z,1.86,1.34,.155)
        box(X,.558,Z,1.068,.953,.133,'#829099',0,'metal')
        box(X,.568,Z,1.083,.779,.138,'#56666a',0,'metal')
        box(X,1.038,Z,1.11,.047,.156,ink)
        for(const t of wing) {
          const x=X+.534*t
          w.cyl(x,.534,Z,.08,.08,.912,'#d4d6cf',12,'metal')
          w.cyl(x,1.005,Z,.08,.08,.033,'#49ffc8',12,'light')
          w.cyl(x,1.044,Z,.08,.08,.043,ink,12)
          box(x,1.117,Z,.053,.152,.057,steel)
          box(x,1.298,Z,.096,.317,.214,'#1e2635')
          box(x+.05*t,1.304,Z,.009,.257,.174,'#9cbfda',0,'light')
          box(x+.056*t,1.368,Z,.006,.074,.112,'#245989')
          box(x+.056*t,1.22,Z,.006,.013,.128,'#297786')
          // Folded open glass wings, shown edge-on, with a slim stainless rim.
          box(x+.206*t,.656,Z,.411,.032,.041,'#b8dddf',0,'metal')
          box(x+.404*t,.485,Z,.023,.352,.034,'#a3c8ce',0,'metal')
          box(x+.206*t,.311,Z,.411,.029,.041,'#b8dddf',0,'metal')
        }
      }
    }
    // Inscribed brass strips at the help desk, staggered as on the reading hall wall.
    w.wall(-6.58,2.118,7.394,6.22,4.165,.109,'#827972')
    box(-6.58,3.969,7.517,6.22,.046,.171,'#ffe293',0,'light')
    const texts=['讀書破萬卷','下筆如有神','書山有路勤為徑','學海無涯苦作舟','開卷有益','敏而好學','不恥下問','知之者不如好之者','好之者不如樂之者','知']
    texts.forEach((line,i)=>{
      const x=-9.363+.617*i,h=2.15+.154*((i*7)%5)
      box(x,3.927-h/2,7.538,.61,h,.086,i%2?'#c9ae76':'#dabf83',0,'metal')
      for(const s of wing)box(x,3.927-h/2+s*(h/2-.084),7.59,.607,.046,.022,bronze)
      for(let j=0;j<line.length;j++){
        const d=line.length===1?.466:.221
        w.sign(line[j],x,3.51-d*j,7.589,d,d,'#755445')
      }
    })
    const x=-5.09
    hit(x,.628,8.211,2.738,1.159,1.129)
    box(x,.542,8.189,2.71,.876,1.054,'#512f22',0,'oak')
    box(x,.989,8.189,2.736,.048,1.084,'#543627',0,'oak')
    box(x-.21,.749,8.733,2.007,.899,.121,pearl)
    box(x-.21,1.207,8.651,2.032,.046,.311,pearl)
    box(x,.157,8.722,2.483,.031,.033,'#9177ff',0,'light')
    box(x+.281,1.056,8.14,.148,.091,.128,steel)
    box(x+.281,1.262,8.14,.544,.334,.053,ink)
    box(x+.281,1.261,8.171,.067,.067,.01,'#b6bfc4')
    // Circular borrowed view on axis, beyond the junction with the main aisle.
    w.at(2.115,9.8,-pi/2,()=>{
      const radius=1.026,cy=2.213
      const wall=new T.Shape()
      wall.moveTo(-2.28,.06);wall.lineTo(2.28,.06);wall.lineTo(2.28,4.21)
      wall.lineTo(-2.28,4.21);wall.closePath()
      const hole=new T.Path()
      hole.absarc(0,cy,radius,0,2*pi,true);wall.holes.push(hole)
      w.add(new T.ExtrudeGeometry(wall,{depth:.156,curveSegments:24,bevelEnabled:false}),
            0,0,0,1,1,1,pearl)
      hit(0,2.131,.041,4.56,4.17,.281)
      box(0,4.078,.208,4.51,.056,.118,'#ffe4ae',0,'light')
      box(0,2.122,-.514,4.54,4.13,.084,'#ebe8df')
      for(let i=-8;i<=8;i++)box(.136*i,cy,-.407,.051,2.107,.057,'#b7885c',0,'oak')
      for(const s of wing)box(2.204*s,2.124,-.263,.142,4.128,.487,pearl)
      hit(0,2.1,-.278,4.553,4.14,.566)
      box(0,.973,.429,2.872,.098,.541,'#301e19',0,'oak')
      box(0,.914,.429,2.727,.069,.49,coal)
      for(const s of wing)for(const t of wing){
        box(s*1.185,.5,.433+t*.178,.072,.855,.069,coal)
        box(s*1.185,.821,.433+t*.178,.218,.132,.071,coal)
      }
      hit(0,.532,.434,2.87,.961,.54)
      w.cyl(0,1.13,.44,.174,.125,.215,'#5e897e',20)
      w.cyl(0,1.264,.44,.084,.174,.069,'#7c9b90',20)
      w.cyl(0,1.308,.44,.092,.084,.035,'#45675c',20)
      const branches=[[-.24,1.24],[.024,1.69],[-.194,2.128],[.127,2.526],[.056,3.024]]
      for(let i=1;i<branches.length;i++){
        const [a,b]=branches[i-1],[u,v]=branches[i]
        w.beam(a,b,-.195,u,v,-.195,.094-.013*i,walnut)
        for(const s of wing){
          const dx=s*(.725-.105*i),dy=.101*s
          w.beam(u,v,-.195,u+dx,v+dy,-.195,.028,walnut)
          w.bush(u+dx,v+dy,-.194,.71*Math.abs(dx),.164,.161,s===1?'#467551':'#315f4a')
        }
      }
    })
  }
  function stock(){
    return Array.from({length:3+Math.floor(w.rand()*6)},()=>({
      h:.25+w.rand()*.106,d:.5+w.rand()*.098,col:w.pick(colors)
    }))
  }
  function stack(x,z,width,rows,name) {
    const bays=Math.round(width),height=.17+rows*.4
    hit(x,height/2,z,width,height,.72)
    box(x,.12,z,width,.15,.7,walnut)
    for(let j=0;j<=bays;j++)
      box(x-width/2+width*j/bays,height/2+.06,z,.058,height,.7,walnut)
    for(let r=0;r<=rows;r++) {
      const y=.19+r*.4
      box(x,y,z,width,.045,.69,wood)
      if(r<rows) for(let j=0;j<bays;j++) {
        const left=x-width/2+width*j/bays+.045
        const volumes=stock()
        for(let i=0;i<volumes.length;i++) {
          const {h,d,col}=volumes[i],px=left+.043+i*.093
          box(px,y+.023+h/2,z,.087,h,d,col)
          if((i+j)%3===0) box(px,y+.09,z,.088,.052,d+.006,warm)
        }
      }
    }
    if(name) {
      box(x,height+.2,z,1.4,.31,.19,ink)
      label(name,x,height+.2,z+.1,1.3,.285)
    }
  }
  function rounded(x,y,z,W,H,D,r,col,rx=0){
    const g=new RoundedBoxGeometry(W,H,D,1,r)
    const rot=rx?new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),rx):null
    w.add(g,x,y,z,1,1,1,col,0,'plain',rot)
  }
  function blind(x,z,span,drop){
    box(x,3.427,z,span,.112,.135,'#37393a')
    box(x,3.396-drop/2,z,span-.081,drop,.021,'#fffefd',0,'light')
    box(x,3.397-drop,z,span-.06,.028,.042,'#c7cacc')
    box(x+span*.5-.021,2.442,z+.024,.008,1.837,.01,'#92968d')
    box(x+span*.5-.021,1.533,z+.024,.019,.086,.014,'#d1d2d2')
  }
  function readingCorner(){
    const white='#fffef5', charcoal='#242528', shell='#fffdf5'
    const books=Array.from({length:64},stock)
    box(.329,.064,.042,7.552,.01,10.73,'#e5e2da',0,'runner')
    box(.329,4.165,0,7.552,.068,10.73,'#bedfd0')
    for(let i=0;i<=4;i++)box(-3.386+1.856*i,4.04,0,.162,.205,10.65,white)
    for(let i=0;i<=6;i++)box(.329,4.035,-5.281+1.766*i,7.55,.211,.142,white)
    for(let i=-1;i<2;i++){
      const z=.32+2.933*i
      for(const s of wing){
        box(-.863+s*.754,3.524,z,.014,1.202,.013,charcoal)
        box(-.863+s*.754,4.067,z,.089,.135,.119,charcoal)
      }
      box(-.863,2.935,z,1.988,.137,.186,charcoal)
      box(-.863,2.899,z,1.943,.094,.194,'#fffef9',0,'light')
      box(-.863,2.851,z,1.974,.014,.196,charcoal)
      box(-.863,2.84,z,1.931,.016,.156,'#fffef9',0,'light')
    }
    for(let j=0;j<4;j++)blind(-2.85+1.9*j,-5.294,1.87,[1.42,1.62,1.572,1.22][j])
    // Back wall facing east. The local x direction of the shelves runs north.
    w.at(-3.425,.025,pi/2,()=>archives(books))
    rounded(1.375,1.162,.792,1.06,.095,5.754,.038,white)
    for(const s of wing){
      box(1.375,.609,.792+s*2.748,.987,1.058,.103,white)
      box(1.375,.106,.792+s*2.748,.951,.075,.076,'#b5b7b2')
      box(1.375,1.123,.792+s*1.728,.844,.185,.027,white)
      for(let j=-2;j<=2;j++){
        const z=.774+j*1.121
        w.at(1.375+.876*s,z,s*pi/2+.073*Math.sin(j*8+s),stool)
      }
    }
    hit(1.375,.655,.792,2.388,1.214,5.745)
    for(let j=-1;j<=1;j++){
      box(1.36,1.212,.812+1.88*j,.134,.013,.248,'#c6c6bd')
      for(const s of wing)box(1.36,1.223,.812+1.88*j+s*.047,.065,.011,.071,'#8e8e8d')
    }
    // Low upholstered sofa at the far end of the counter.
    w.at(1.75,-4.337,0,()=>{
      const slate='#859fad',blue='#adcad7'
      rounded(0,.305,0,3.563,.278,.899,.075,slate)
      rounded(0,.687,-.404,3.6,.85,.214,.089,slate,-.07)
      for(const s of wing){
        for(const u of wing)w.cyl(s*1.498,.136,u*.291,.052,.039,.137,wood,8)
        rounded(s*1.714,.527,0,.201,.647,1.012,.076,slate)
      }
      for(let i=-1;i<2;i++){
        rounded(i*1.067,.509,.066,1.062,.241,.815,.075,blue)
        w.seat(i*1.067,.6295,.159,0,'阅览座')
        rounded(i*1.067,.823,-.191,1.06,.626,.228,.087,blue,-.124)
      }
      hit(0,.611,0,3.655,1.158,1.066)
    })
    function stool(){
      const honey='#e1b561'
      for(let i=0;i<4;i++){
        const a=pi*(i+.5)/2,u=Math.sin(a),v=Math.cos(a)
        w.beam(u*.306,.09,v*.306,u*.185,.79,v*.185,.021,honey,7)
        w.cyl(u*.306,.084,v*.306,.021,.022,.024,charcoal,7)
        w.beam(u*.26,.332,v*.26,v*.26,.332,-u*.26,.013,'#9d8f78',6,'metal')
      }
      w.cyl(0,.788,0,.236,.198,.092,shell,16)
      w.cyl(0,.832,0,.247,.236,.056,shell,16)
      w.cyl(0,.87,0,.202,.211,.043,'#ee8d30',16)
      // Curving bucket back, with the sides tapering to the seat rim.
      const v=[],t=[]
      for(let i=0;i<13;i++){
        const a=(i-6)*.297,h=.895+.237*Math.cos(a*.876)**2
        for(const [r,y] of [[.236,.798],[.266,h],[.237,h+.004],[.214,.855]]){
          v.push(Math.sin(a)*r,y,Math.cos(a)*r)
        }
        if(i)for(let j=0;j<3;j++){
          const k=(i-1)*4+j;t.push(k,k+4,k+1,k+1,k+4,k+5)
        }
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(t);g.computeVertexNormals()
      w.add(g,0,0,0,1,1,1,shell)
    }
  }
  function archives(books){
    const pine='#bd8b63',trim='#d6a97f',back='#935e3b',ma='图书馆 · 旧藏'
    const atlas=document.createElement('canvas');atlas.width=atlas.height=1024
    const c=atlas.getContext('2d')
    c.textAlign='center';c.textBaseline='middle'
    const titles=['岭南文献','中国通史','山水画谱','唐诗选读','岭南诗钞','古籍提要','地理志','科学年鉴']
    const bindings=['#8b452e','#394d50','#b18f62','#663d35','#606864','#694636','#665549','#dfc793','#d4b786','#ede0c8','#dad4bb','#b08d63']
    for(let i=0;i<32;i++){
      const x=i%16*64,y=i<16?0:384
      c.save();c.translate(x,y)
      const paper=i%12>6
      c.fillStyle=bindings[i%12];c.fillRect(0,0,64,384)
      const grad=c.createLinearGradient(0,0,64,0)
      for(const [k,v] of [[0,'#0009'],[.15,'#fff2'],[.39,'#fff1'],[.87,'#0001'],[1,'#0008']])grad.addColorStop(k,v)
      c.fillStyle=grad;c.fillRect(0,0,64,384)
      c.fillStyle=paper?'#674634':'#f7d49a'
      c.font='bold 29px KaiTi,serif'
      Array.from(titles[i%8]).forEach((u,k)=>c.fillText(u,32,65+k*33))
      for(const yy of [17,22,248,357,363])c.fillRect(3,yy,58,2)
      c.font='17px Georgia';c.fillText(String(1920+i*3),32,223)
      c.fillStyle=i%3?'#fbf1d7':'#d3dedb';c.fillRect(1,277,62,48)
      c.fillStyle='#594339';c.font='15px Georgia';c.fillText('G '+(62+i),32,291)
      c.fillText('· '+(i%9+1)+' ·',32,312);c.restore()
    }
    for(let i=0;i<4;i++){
      c.save();c.translate(256*i,768)
      c.fillStyle=['#eddbb1','#dcd8bc','#b7c7c7','#eed2ad'][i];c.fillRect(0,0,256,256)
      c.strokeStyle='#6b5337';c.lineWidth=2;c.strokeRect(15,13,226,230)
      c.fillStyle='#543c29';c.font='bold 33px KaiTi,serif';c.fillText(titles[i],128,51)
      c.fillStyle='#b25033';c.beginPath();c.arc(157,121,22,0,2*pi);c.fill()
      for(let j=0;j<4;j++){
        c.fillStyle=['#9baca5','#719293','#597678','#374d4c'][j]
        c.beginPath();c.moveTo(18,224)
        for(let x=18;x<240;x+=2)c.lineTo(x,133+19*j+18*Math.sin(.035*x+3+j*2)+7*Math.cos(.084*x+j))
        c.lineTo(238,224);c.fill()
      }
      c.restore()
    }
    const map=new T.CanvasTexture(atlas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
    w.materials[ma]=new T.MeshLambertMaterial({name:ma,map,vertexColors:true})
    const sheet=new T.PlaneGeometry()
    const cover=(x,y,z,width,h,u,v,du,dv)=>w.add(sheet,x,y,z,width,h,1,'#ffffff',0,ma,null,
      {x:(u+1)/1024,y:1-(v+dv-1)/1024,w:(du-2)/1024,h:(dv-2)/1024})
    const width=10.144,bay=width/8
    hit(0,2.1,.301,width,4.19,.602)
    box(0,2.089,.057,width,4.062,.083,back,0,'oak')
    box(0,.138,.286,width,.138,.474,wood)
    for(let j=0;j<8;j++){
      const x=(j-3.5)*bay
      for(const s of wing){
        box(x+s*bay/4,.381,.506,bay*.49,.354,.076,pine,0,'oak')
        box(x+s*.083,.409,.556,.061,.025,.021,brass)
      }
      for(let row=0;row<7;row++){
        const y=.607+.492*row,idx=row*8+j,vol=books[idx],group=books[idx+8]
        const code=(j*7+row*3)%19
        if(code===0||code===14)continue
        if(code===1||code===2){
          for(const s of wing){
            const X=x+.284*s,k=(idx+(s===1?1:0))%4
            box(X,y+.181,.357,.283,.362,.057,bindings[k])
            cover(X,y+.181,.389,.274,.353,k*256,768,256,256)
            box(X,y+.021,.397,.295,.042,.033,brass)
          }
        }else if(code===3||code===5){
          const X=x-.174
          for(const [r,z,color] of [[.197,.302,'#fffaf1'],[.185,.316,'#395276'],[.173,.33,'#f8f2da'],[.135,.344,'#466a88'],[.131,.357,'#fff9e1']])
            w.beam(X,y+.207,z,X,y+.207,z+.015,r,color,32)
          for(let i=0;i<8;i++){
            const a=i*pi/4
            w.beam(X+.073*Math.sin(a),y+.207+.073*Math.cos(a),.372,X,y+.207,.376,.009,'#436b8d',5)
          }
          box(X,y+.025,.308,.233,.047,.232,walnut)
          box(x+.254,y+.161,.353,.209,.322,.061,'#665138')
          w.sign(['書','學','讀','篆'][idx%4],x+.254,y+.179,.387,.177,.209,'#fff4d9','#332f2c')
          box(x+.254,y+.016,.355,.26,.032,.126,wood)
        }else{
          const family=(j*11+row*7)%12,h=.035+vol[0].h
          const n=vol.length+group.length+2,span=1.119/n
          let left=x-.568
          for(let k=0;k<n;k++){
            const b=vol[k%vol.length],w0=span*(.98+(b.d-.55)*1.47)
            const h0=h+((k%6===0?1:.3)*(b.h-.29))
            const d=.337+(b.d-.55)*.535,style=(family+12*(k%2)+(k===n-1?1:0))%32
            box(left+w0/2,y+h0/2,.161+d/2,w0-.003,h0,d,bindings[style%12])
            cover(left+w0/2,y+h0/2,.162+d,w0-.002,h0,64*(style%16),384*(style>>4),64,384)
            left+=w0
          }
        }
      }
    }
    for(let i=0;i<=8;i++)box((i-4)*bay,2.143,.315,.064,3.926,.478,pine,0,'oak')
    for(let r=0;r<=7;r++){
      box(0,.585+.492*r,.321,width+.064,.043,.454,pine,0,'oak')
      box(0,.585+.492*r,.552,width+.064,.04,.011,trim,0,'oak')
    }
    box(0,4.101,.3,width+.064,.105,.529,pine,0,'oak')
  }
  function marker(){
    // Curved weathered sandstone silhouette, with an inset vertical title.
    const rgba=['#957154','#b68861','#bc9b79','#98765c','#cbb598']

    let seed=163
    const r=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
    const leaf=new T.IcosahedronGeometry(1,0)
    const tuft=(x,y,z,s,col)=>w.add(leaf,x,y,z,s,.83*s,s,col,r()*pi,'leaf')
    w.hit(0,1.12,0,1.53,2.28,1.15)
    w.at(0,0,0,()=>{
      const v=[],outline=[[-1.16,-.62],[-.62,-1],[.36,-1],[1,-.42],[.955,.526],[.644,.95],[-.62,.95],[-1.068,.42]]
      const layers=[
        [.162,1.081,.813,-.056],[.718,1.18,.739,.072],[1.21,.933,.664,.018],
        [2.173,.923,.634,.058],[2.845,.86,.577,-.028],[3.394,.724,.49,-.043],[3.571,.293,.282,-.269]
      ]
      const g=new T.BufferGeometry(),facets=[[],[],[],[],[]]
      for(const [y,W,D,shift] of layers)for(let j=0;j<8;j++){
        const [X,Z]=outline[j]
        v.push(X*W+shift,y+.145*(r()-.49),Z*D)
      }
      for(let j=0;j<layers.length-1;j++)for(let i=0;i<8;i++){
        let a=j*8+i,b=j*8+(i+1)%8
        facets[(i+j)%4].push(a,a+8,b,b,a+8,b+8)
      }
      for(let i=1;i<7;i++)facets[4].push(48,49+i,48+i)
      g.setAttribute('position',new T.Float32BufferAttribute(v,3))
      facets.forEach((ids,i)=>{
        g.setIndex(ids)
        const mesh=g.toNonIndexed();mesh.computeVertexNormals()
        w.add(mesh,0,0,0,1,1,1,rgba[i],0,'granite')
      })
      for(let i=0;i<3;i++)w.sign('圖書館'[i],0,2.923-.77*i,.58+.061*i,.717,.72,'#ac2421')
      for(let k=0;k<68;k++){
        const x=(r()-.5)*3.45,z=1.025+r()*.431
        tuft(x,.314,z,.176+r()*.066,k%2?'#436734':'#669b53')
        tuft(x,.439,z,.095+r()*.048,k%3?'#eb7f9a':'#ffced1')
      }
    })
  }
  function deskPlant(x,y,z){
    w.cyl(x,y+.096,z,.12,.083,.19,'#a74131',10)
    w.cyl(x,y+.191,z,.103,.103,.009,'#48281d',10)
    for(let i=0;i<8;i++){
      const a=i*2.4,dx=Math.sin(a)*.17,dz=Math.cos(a)*.146,h=.261+.043*(i%4)
      w.beam(x,y+.149,z,x+dx,y+h,z+dz,.009,'#345034',5)
      w.bush(x+dx,y+h,z+dz,.119,.104,.082,['#397143','#678646','#57752d'][i%3])
    }
  }
  function journals(){
    // Low, inclined two-tier periodical rack with space between it and the trophy case.
    const width=4.23
    hit(0,.568,0,width,1.029,.508)
    box(0,.568,-.214,width,1.014,.069,wood,0,'oak')
    for(const i of [-1,0,1])box(i*2.088,.568,0,.063,1.014,.483,oak,0,'oak')
    box(0,1.072,0,width,.063,.513,oak,0,'oak')
    for(let row=0;row<2;row++){
      const y=.165+row*.434
      box(0,y,0,width,.072,.489,oak,0,'oak')
      box(0,y+.067,.217,width,.079,.037,steel,0,'metal')
      for(let i=0;i<12;i++){
        const x=.333*(i-5.5)+(i<6?-.045:.045)
        w.tilt(x,y+.222,.048,.311,.374,.035,'#fffaec',-.312)
        w.tilt(x,y+.304,.046,.271,.053,.019,colors[(i+row)%colors.length],-.312)
        w.tilt(x,y+.169,.091,.202,.146,.018,colors[(2*i+row+3)%colors.length],-.312)
      }
    }
    for(const x of [-1.464,0,1.464])deskPlant(x,1.105,0)
  }
  function readingLounge(x,z){
    const dark='#272329',pearl='#faf9f0'
    w.at(x,z,0,()=>{
      // Red and grey shell armchairs, radial steel feet, pedestal table.
      w.cyl(0,.114,0,.319,.351,.044,'#8d9391',24,'metal')
      w.cyl(0,.449,0,.043,.055,.659,steel,12,'metal')
      w.cyl(0,.806,0,.568,.549,.063,pearl,40)
      hit(0,.595,0,2.886,1.052,2.946)
      for(let i=0;i<4;i++){
        const a=pi*.5*i+.342,shade=i===2?'#91847d':'#b72938'
        w.at(1.045*Math.sin(a),1.045*Math.cos(a),a,()=>{
          for(const s of wing)for(const t of wing)
            w.beam(.314*s,.077,.27*t,.208*s,.474,.134*t,.014,dark,6,'metal')
          rounded(0,.499,0,.636,.141,.56,.067,shade)
          w.seat(0,.5695,0,pi,'阅览座')
          rounded(0,.79,.256,.652,.625,.136,.065,shade,.216)
          for(const s of wing)rounded(s*.316,.601,.011,.094,.246,.53,.042,shade,.27)
        })
      }
      // A suspended white ceiling island. Slats follow the outline beneath the rim.
      box(0,4.169,.318,6.878,.063,6.511,'#c4d2ab')
      for(const s of wing)for(const t of wing)
        box(1.369*s,4.024,1.348*t,.021,.303,.021,steel)
      w.cyl(0,3.827,0,2.566,2.555,.208,pearl,56)
      w.cyl(0,3.721,0,2.314,2.314,.019,'#815637',56)
      for(let i=-19;i<=19;i++){
        const u=.119*i,span=Math.sqrt(2.29**2-u*u)
        box(0,3.687,u,2*span,.053,.071,'#ce996b',0,'oak')
      }
      for(let i=0;i<3;i++){
        const a=pi*2*i/3+.52
        ring(1.125*Math.sin(a),1.125*Math.cos(a),.511,3.351-.053*i,3.715)
      }
      // Step-height open timber bookcases between the chairs and the hall.
      const bay=.628,Z=-1.952
      for(let j=0;j<7;j++){
        const X=bay*(j-3),n=j>=2&&j<=4?4:3,Y=.156+n*.362
        hit(X,Y/2+.063,Z,bay,Y,.367)
        for(let r=0;r<=n;r++){
          const y=.155+r*.362
          box(X,y,Z,bay,.045,.373,walnut,0,'oak')
          if(r===n)continue
          const k=j*5+r
          if(k%4===3||k===5)continue
          if(k===2||k===30){
            box(X,y+.174,Z,.57,.291,.297,wood,0,'oak')
            w.sign('开卷有益',X,y+.167,Z-.151,.502,.105,'#e9d0a6','transparent',pi)
          }else{
            for(let b=0;b<5+(k%2);b++){
              const h=.215+.024*((b+j)%4),px=X-.218+b*.073
              box(px,y+.022+h/2,Z,.069,h,.255,colors[(b+2*k)%colors.length])
              box(px,y+.074,Z,.069,.027,.26,'#e3dccc')
            }
          }
        }
        if(j%3===0)deskPlant(X,Y+.023,Z)
      }
      box(0,.104,Z,4.442,.089,.344,walnut,0,'oak')
      for(let j=0;j<=7;j++){
        const h=j>=2&&j<=5?1.503:1.141
        box((j-3.5)*bay,.12+h/2,Z,.048,h,.368,walnut,0,'oak')
      }
    })
  }
  function computers(){
    // Narrow the run at the door end only, preserving the other workstation coordinates.
    w.at(-1.251,0,0,computerRow)
  }
  function computerRow(){
    const n=4,step=1.251,l=step*n
    const black='#252831',cyan='#2276a6',birch='#dfbb88'
    for(let j=0;j<3;j++)blind(j*1.9-2.739,-.641,1.864,1.472+.16*Math.sin(j))
    box(0,.801,.049,l,.06,.811,'#fffef5')
    hit(0,.657,.496,l,1.267,1.955)
    for(let j=0;j<=n;j++)for(const s of wing)
      box(-l*.5+j*step,.423,.056+s*.327,.051,.714,.052,black)
    for(let j=0;j<n;j++){
      const x=(j-(n-1)/2)*step
      box(x,1.196,-.317,step-.018,.738,.052,birch,0,'oak')
      box(x-.592,1.014,.055,.046,.414,.779,birch,0,'oak')
      w.beam(x-.431,1.394,-.293,x-.431,1.394,-.271,.105,cyan,24)
      w.sign(String(43+j),x-.431,1.394,-.267,.15,.101,'#fffef5')
      box(x,.855,-.046,.283,.039,.173,black)
      box(x,.982,-.056,.078,.256,.051,black)
      box(x,1.231,-.024,.593,.361,.051,black)
      box(x,1.245,.006,.559,.309,.014,'#172236',0,'glass')
      box(x+.237,1.071,.007,.012,.008,.006,'#86e9da',0,'light')
      box(x+.448,1.032,-.083,.151,.395,.338,black)
      box(x+.448,1.157,.09,.118,.034,.022,steel)
      box(x+.411,1.083,.094,.013,.013,.017,'#b2f5e1',0,'light')
      box(x,.844,.271,.454,.024,.161,black)
      for(let i=-2;i<=2;i++)box(x,.861,.264+i*.029,.428,.013,.021,'#43454a')
      w.ball(x+.326,.855,.286,.038,.023,.048,black)
      const z=.972
      for(let i=0;i<5;i++){
        const a=pi*.4*i,X=x+.269*Math.sin(a),Z=z+.269*Math.cos(a)
        w.beam(x,.239,z,X,.161,Z,.027,black,6)
        w.cyl(X,.117,Z,.038,.038,.078,black,7)
      }
      w.cyl(x,.348,z,.032,.041,.317,steel,8,'metal')
      rounded(x,.559,z,.516,.104,.488,.048,'#246eab')
      w.seat(x,.611,z,pi,'阅览座')
      for(const s of wing){
        w.beam(x+.218*s,.51,z+.174,x+s*.242,1.163,z+.295,.025,black,7)
        box(x+s*.251,.692,z,.033,.225,.044,black)
        box(x+s*.251,.802,z,.053,.043,.29,black)
      }
      for(let k=0;k<=16;k++){
        box(x,.68+.028*k,z+.207+.005*k,.461,.021,.022,cyan)
        w.beam(x+.027*(k-8),.67,z+.205,x+.027*(k-8),1.142,z+.295,.008,cyan,4)
      }
      box(x,1.149,z+.291,.485,.038,.045,black)
    }
  }
  function table(x,z) {
    box(x,.82,z,2.73,.096,1.32,oak)
    hit(x,.48,z,2.87,.96,2.65)
    for(const s of wing) {
      for(const t of wing) box(x+s*1.18,.43,z+t*.53,.085,.76,.085,wood)
      for(const t of wing) {
        const cx=x+s*.68,cz=z+t*1.02
        box(cx,.49,cz,.59,.08,.54,oak)
        w.seat(cx,.53,cz,t>0?pi:0,'阅览座')
        box(cx,.83,cz+t*.265,.57,.235,.07,oak)
        for(const d of wing) {
          box(cx+d*.239,.48,cz+t*.245,.048,.84,.048,wood)
          box(cx+d*.239,.27,cz-t*.212,.048,.43,.048,wood)
        }
      }
      const a=w.rand()*.4-.2
      box(x+s*.59,.881,z+.18*s,.39,.034,.29,w.pick(colors),a)
      box(x+s*.59,.903,z+.18*s,.37,.019,.28,warm,a)
    }
    ring(x,z,.54)
  }
  function ring(x,z,r,y=3.34+r*.35,ceiling=4.19) {
    for(const s of wing)box(x+s*r,(ceiling+y)/2,z,.011,ceiling-y,.011,ink)
    const rim=new T.LatheGeometry([
      [r-.064,.029],[r+.064,.029],[r+.064,-.049],[r-.064,-.049],[r-.064,.029]
    ].reverse().map(([u,h])=>new T.Vector2(u,h)),36)
    w.add(rim,x,y,z,1,1,1,'#362925',0,'metal')
    const diffuser=new T.RingGeometry(r-.057,r+.057,36)
    diffuser.rotateX(pi/2)
    w.add(diffuser,x,y-.051,z,1,1,1,'#fff9eb',0,'light')
  }
  function lounge(x,z) {
    box(x,.078,z,4.4,.025,3.13,'#788e8b')
    box(x,.24,z-.91,3.7,.32,.97,walnut)
    box(x,.47,z-.91,3.6,.24,.96,warm)
    w.seat(x,.59,z-.764,0,'阅览座')
    box(x,.76,z-1.35,3.7,.68,.17,walnut)
    for(const a of [-1,0,1]) box(x+a*1.18,.82,z-1.17,.99,.61,.21,'#efdfba')
    for(const s of wing) {
      box(x+s*1.77,.66,z-.91,.15,.46,.96,walnut)
      w.tilt(x+s*1.18,.82,z-.898,.56,.55,.27,s===1?'#99bac9':'#c2cb75',-.12,s*.18)
      box(x+s*.95,.25,z+.32,.09,.36,.64,walnut)
      box(x+s*.76,.26,z+1.19,.55,.35,.54,walnut)
      box(x+s*.76,.46,z+1.19,.57,.13,.56,'#ed9256')
      w.seat(x+s*.76,.525,z+1.19,pi,'阅览座')
    }
    box(x,.45,z+.32,2.23,.092,.81,wood)
    box(x-.56,.516,z+.32,.45,.047,.28,warm,.33)
    hit(x,.56,z-.91,3.7,1.11,1)
    hit(x,.36,z+.79,2.24,.72,1.37)
  }
  function plant(x,z) {
    w.cyl(x,.39,z,.38,.25,.66,plaster,10)
    w.cyl(x,.73,z,.31,.31,.045,walnut)
    hit(x,.68,z,.73,1.36,.73)
    for(let i=0;i<9;i++) {
      const a=i*2.4,tx=x+.33*Math.sin(a),tz=z+.33*Math.cos(a),h=1+w.rand()*.73
      w.beam(x,.65,z,tx,h,tz,.022,'#406338',5)
      w.bush(tx,h,tz,.25,.32,.29,w.pick(['#729c58','#629053','#467557']))
    }
  }
  function sceneWindow() {
    // A circular frame, layered foliage and a bonsai on a narrow console.
    w.beam(0,2.22,-18.66,0,2.22,-18.49,1.48,walnut,48)
    w.beam(0,2.22,-18.52,0,2.22,-18.45,1.4,'#d4ebec',48,'light')
    w.beam(0,2.22,-18.42,0,2.22,-18.365,1.37,'#c9e1df',48)
    w.beam(-.56,2.66,-18.37,-.56,2.66,-18.32,.28,'#f9c481',20)
    box(0,.82,-17.95,3.76,.12,.67,walnut)
    for(const s of wing) box(1.55*s,.427,-17.95,.12,.74,.61,walnut)
    w.cyl(0,1.01,-17.97,.48,.35,.27,'#508680')
    w.beam(0,1.13,-17.97,.23,1.72,-17.97,.089,walnut)
    w.beam(.23,1.72,-17.97,-.1,2.4,-17.97,.066,walnut)
    for(let i=0;i<8;i++){
      const x=(i%2?1:-1)*(.72-i*.082), y=1.61+i*.14
      w.beam(.2-i*.03,y-.22,-17.97,x,y,-17.97,.04,walnut)
      w.bush(x,y,-17.97,.5,.19,.32,i%3?'#3f7257':'#6a934d')
    }
    hit(0,1.28,-17.95,3.76,2.54,.7)
  }
}
