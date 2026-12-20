import * as T from 'three'
import {panel} from './rounded.js'
import {contact} from './classroom.js'
import {sideNotes} from './roomMedia.js'
import {roomPoint,rise,scale,yawDelta} from './plan.js'
import {classPlate} from './classPlates.js'
const plane=new T.PlaneGeometry(),tau=2*Math.PI,white='#f5f2da',edge='#c4bdaa',dark='#2b3239'
export const chalkMaterial='石牌 · 粉笔与板报'
const name=chalkMaterial,clock=new T.CircleGeometry(.5,40),leaf=new T.IcosahedronGeometry(1,0)

// Reusable chalk notes and paper details. Photo plates have their own atlas.
function atlas(w){
  if(w.materials[name])return
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=2048
  const c=canvas.getContext('2d')
  let seed=504
  const rnd=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
  function line(path,color='#eeefdf',size=2,fill=false){
    let p=new Path2D(path)
    c.strokeStyle=c.fillStyle=color;c.lineWidth=size
    if(fill)c.fill(p)
    c.stroke(p)
  }
  function txt(t,x,y,h,col=white,font='KaiTi,STKaiti,serif',width=1900){
    c.fillStyle=col;c.font=h+'px '+font;c.fillText(t,x,y,width)
  }
  function chalk(t,x,y,h,col='#f7f6e9'){
    for(const a of t){
      c.save();c.translate(x,y+6*rnd());c.rotate(.14*rnd()-.065);c.transform(1,0,-.08,1,0,0)
      txt(a,0,0,h*(.9+.14*rnd()),col);c.restore();x+=h*(a.charCodeAt(0)>256?1.05:.64)
    }
  }
  {
    c.save();c.beginPath();c.rect(0,0,2048,448);c.clip()
    let g=c.createLinearGradient(0,0,2048,220)
    g.addColorStop(0,'#25564f');g.addColorStop(.66,'#123e39');g.addColorStop(1,'#214c44')
    c.fillStyle=g;c.fillRect(0,0,2048,448)
    for(let j=0;j<880;j++){
      const x=rnd()*2048,y=rnd()*448
      line('M'+x+' '+y+'q-40 -27 14 -'+(40+rnd()*160),'rgba(255,255,240,.011)',rnd()*12)
    }
    for(let j=0;j<29;j++){
      let x=rnd()*2048,y=rnd()*448,a=rnd()*5,r=75+rnd()*130
      for(let i=0;i<20;i++){
        c.beginPath();c.arc(x,y,r+i*2,a,a+.38+rnd()*.4)
        c.lineWidth=1+rnd()*5;c.strokeStyle='rgba(250,245,224,.018)';c.stroke()
      }
    }
    // A film of dry chalk stays in the edges that an eraser misses.
    const fade=c.createLinearGradient(0,0,0,448)
    fade.addColorStop(0,'#010a0c54');fade.addColorStop(.055,'#09212400')
    fade.addColorStop(.89,'#d2e5df00');fade.addColorStop(.984,'#e2eae324');fade.addColorStop(1,'#0b160e64')
    c.fillStyle=fade;c.fillRect(0,0,2048,448)
    for(let j=0;j<120;j++){
      const x=6+j*17,h=3+2*Math.sin(j*4.17)
      c.fillStyle='#e8ece51c';c.fillRect(x,445-h,17,h)
    }
    {
      chalk('进 德 修 业',72,147,47);chalk('格 物 致 知',76,227,47)
      chalk('兴 复 汉 室',592,143,51);chalk('还 于 旧 都！',588,233,49)
      chalk('东 503 · 高三7班',1052,137,49);chalk('刘 备 等 你！',1071,218,51)
      chalk('— 高三 · 留言板',1232,307,30)
      chalk('班 长      手机管理员',1574,291,30);chalk('值日生    课代表',1590,354,29)
    }
    c.restore()
  }
  sideNotes(c,rnd)
  const pix=c.getImageData(0,0,2048,1792)
  for(let i=0;i<pix.data.length;i+=4){
    const d=(rnd()-.5)*(pix.data[i]>140?89:17)
    for(let j=0;j<3;j++)pix.data[i+j]+=d
  }
  c.putImageData(pix,0,0)
  c.translate(0,1792);c.fillStyle='#fffdf6';c.fillRect(0,0,2048,256)
  line('M19 107L80 81L32 136M80 81V16M80 81L138 113L193 81V28M193 81L244 113V175L193 207L138 175V113M145 118V171M194 198L237 171M194 90L237 117',dark,3)
  txt('OD',178,28,25,dark,'Arial')
  c.translate(256,0)
  txt('高考冲刺',7,142,44,'#057449','Microsoft YaHei',118);txt('倒计时(天)',7,202,42,'#057449','Microsoft YaHei',118)
  c.fillStyle='#066031';c.fillRect(0,232,408,24)
  txt('做为民族复兴而努力学习的时代新人',40,250,19,white)
  for(let i=0;i<3;i++){
    c.fillStyle='#ffefa2';c.fillRect(134+90*i,86,86,144)
    txt('114'[i],139+90*i,213,136,'#d11126','Arial')
  }
  c.translate(408,0)
  c.fillStyle='#fff19a';c.fillRect(0,0,256,256)
  for(let i=0;i<5;i++)txt(['To 未来的我','记得桥上的风，','盛开的木棉花。','明天也要加油呀','   ☆'][i],8,35+i*32,26,dark)
  c.translate(256,0)
  for(let i=0;i<19;i++)line('M9 '+(6+13*i)+'h167','#918680',1)
  for(let i=0;i<9;i++)line('M'+(9+21*i)+' 6v234','#918680',1)
  for(let i=0;i<125;i++)txt('ABCD'[i%4],12+i%8*21,16+13*Math.floor(i/8),11,dark)
  c.translate(190,0)
  for(let i=1;i<=12;i++)txt(String(i),118+98*Math.sin(i*tau/12),136-98*Math.cos(i*tau/12),23,dark,'Arial')
  c.translate(256,0)
  // Individual paper slips use fictional handwritten encouragement.
  for(let i=0;i<2;i++){
    c.fillStyle=i?'#ffe896':'#fff7ac';c.fillRect(0,0,256,256)
    const messages=i?['写给六月','我们一起，','在聚清园里','仰望星空！']:['路过的人：','今天也要','记得吃早餐。','万事顺意！']
    messages.forEach((m,j)=>txt(m,17,42+42*j,32,dark))
    c.translate(256,0)
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  w.materials[name]=new T.MeshPhongMaterial({name,map,vertexColors:true,shininess:9,specular:0x222626})
}

// A separate, full-UV plane for the working classroom display. It is not
// batched into the chalkboard atlas or instanced on any other floor.
export function mountClassScreen(model){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=576
  const c=canvas.getContext('2d'),{room,label}=classPlate(1,5,2)
  const back=c.createLinearGradient(0,0,810,576)
  back.addColorStop(0,'#203846');back.addColorStop(.6,'#101d2c');back.addColorStop(1,'#07101c')
  c.fillStyle=back;c.fillRect(0,0,1024,576)
  // Soft reflections from the banks of windows and suspended light bars.
  c.fillStyle='rgba(154,211,234,.043)'
  for(let i=0;i<4;i++)c.fillRect(28+i*73,87-i*9,68,291)
  c.fillStyle='rgba(215,244,251,.07)'
  for(let i=0;i<3;i++)c.fillRect(84+i*321,41,269,9)
  c.textAlign='center';c.textBaseline='middle'
  c.beginPath();c.arc(512,220,29,-1.04,Math.PI+1.04)
  c.moveTo(512,181);c.lineTo(512,219)
  c.lineWidth=5;c.lineCap='round';c.strokeStyle='#93b6c7';c.stroke()
  c.fillStyle='#c4dce5';c.font='500 39px "Microsoft YaHei", sans-serif'
  c.fillText(room+'   ·   '+label,512,318)
  c.fillStyle='#89a3b2';c.font='24px "Microsoft YaHei", sans-serif'
  c.fillText('一体机待机中',512,384)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  const name=room+' · 一体机屏幕',width=2.66*scale
  const screen=new T.Mesh(new T.PlaneGeometry(width,width*9/16),new T.MeshBasicMaterial({name,map}))
  const [x,z]=roomPoint(1,2,4.87-.303,-1.84)
  screen.name=name;screen.position.set(x,4.05*4+rise+1.89,z)
  screen.rotation.y=Math.PI-yawDelta(1,2)
  model.add(screen)
}

export function boards(w,Y,variation,signature=false,meeting=false,front=-1){
  atlas(w)
  function print(x,y,z,W,H,u,v,du,dv,rz=0,rx=0,geo=plane){
    w.add(geo,x,Y+y,z,W,H,1,'#ffffff',0,name,new T.Quaternion().setFromEuler(new T.Euler(rx,0,rz)),{x:(u+1)/2048,y:1-(v+dv-1)/2048,w:(du-2)/2048,h:(dv-2)/2048})
  }
  function box(x,y,z,W,H,D,col,mat='plain'){w.box(x,Y+y,z,W,H,D,col,0,mat)}
  function dot(x,y,z,r,col,n=10){w.beam(x,Y+y,z,x,Y+y,z+.013,r,col,n)}
  w.at(-4.87,-1.84,Math.PI/2,()=>{
    box(0,1.89,.063,5.56,1.74,.155,dark)
    for(let j=0;j<4;j++){
      let x=(j-1.5)*1.37,z=j===0||j===3?.17:.214
      box(x,1.89,z-.039,1.364,1.625,.076,edge,'paint')
      if(signature)print(x,1.89,z+.003,1.31,1.57,512*j,0,512,448)
      else if(j===1||j===2)box(x,1.89,z,1.31,1.57,.009,'#23504b','chalkboard')
      if(j===1||j===2)box((j-1.5)*.05,1.29,z+.024,.024,.17,.05,dark)
    }
    // Satin anodised channels, a polished sliding runner and a dark gasket.
    for(const h of [1.038,2.733])box(0,h,.167,5.61,.083,.15,'#adaeaa','paint')
    box(0,.992,.19,5.64,.03,.27,'#a6a393','paint')
    if(signature||meeting){
      for(const h of [1.038,2.733]){
        box(0,h+.027,.245,5.59,.013,.007,'#474537','rubber')
        box(0,h+.015,.245,5.59,.007,.011,'#ddd6bc','steel')
        for(const x of [-2.73,-1.62,1.62,2.73])dot(x,h-.014,.243,.009,'#575349')
      }
      for(const s of [-1,1]){
        const x=s*1.477
        box(x,1.556,.182,.041,.245,.021,'#252626','rubber')
        box(x,1.557,.196,.021,.201,.019,'#a5a69e','steel')
        box(2.76*s,1.89,.194,.026,1.627,.058,'#b5ad9c','steel')
      }
      for(const z of [.254,.302])box(0,1.012,z,5.62,.011,.007,'#b6b4a6','steel')
      box(0,1.016,.325,5.66,.045,.011,'#c5bfae','metal')
      for(let k=0;k<9;k++){
        const x=-2.29+.109*k,z=.274+.014*Math.sin(k)
        w.beam(x,Y+1.018,z,x+.05+.021*Math.sin(k+.27),Y+1.018,z+.02*Math.cos(k*1.53),.009,[white,'#ffad9a','#cef2ff'][k%3],8)
      }
      panel(w,1.843,Y+1.023,.274,.166,.029,.085,'#6b675d',.014,'fabric')
      panel(w,1.843,Y+1.044,.274,.171,.024,.091,'#384e53',.016,'paint')
    }
    if(signature){
      box(0,1.89,.25,2.79,1.566,.081,'#151b21','paint')
      for(const s of [-1,1]){
        box(0,1.89+s*.777,.291,2.79,.009,.006,'#454b4c','steel')
        box(s*1.389,1.89,.291,.009,1.55,.006,'#454b4c','steel')
      }
      box(0,1.89,.294,2.697,1.459,.013,'#060b12')
      box(0,2.712,.237,.138,.069,.083,dark)
      dot(0,2.712,.278,.023,'#131925')
      for(let i=0;i<6;i++)box(.875+i*.07,1.143,.294,.042,.014,.01,'#666e71')
      dot(1.326,1.143,.293,.011,'#e6a142')
    }else{
      box(0,1.89,.25,2.78,1.63,.07,dark)
      box(0,1.89,.29,2.66,1.5,.01,'#365975')
      if(meeting){
        for(let s of [-1,1])box(s*1.412,1.34,.196,.024,.174,.047,dark)
      }
    }
    box(0,3.11,.03,6.17,.057,.08,white)
    box(0,3.38,.041,.81,.55,.055,'#e03026')
    w.sign('★',-.264,Y+3.51,.078,.172,.17,'#ffda42')
    for(let i=0;i<4;i++)w.sign('★',-.183+.075*Math.sin(i*1.05),Y+3.51+.103*Math.cos(i*1.05),.078,.065,.065,'#ffda42')
    for(let s of [-1,1]){
      box(2.96*s,2.76,.127,.27,.4,.235,dark)
      dot(2.96*s,2.71,.25,.092,'#20242b');dot(2.96*s,2.87,.25,.035,'#545966')
    }
    w.beam(3.436,Y+2.539,0,3.436,Y+2.539,.088,.218,dark,40)
    print(3.436,2.539,.095,.412,.412,1110,1792,256,256,0,0,clock)
    for(let [dx,dy] of [[-.072,.102],[.138,.055]])w.beam(3.436,Y+2.539,.103,3.436+dx,Y+2.539+dy,.103,.008,dark)
    if(signature){
      box(3.313,1.866,.02,.922,.588,.04,edge)
      print(3.313,1.866,.05,.897,.56,256,1792,408,256)
    }else{
      box(3.31,1.72,.022,.91,1.07,.05,'#9bdabd')
      if(meeting){
        for(let i=0;i<3;i++)for(let j=0;j<4;j++)w.sign(['自觉兴华','自主成长','自我赋能'][i][j],3.64-.136*i,Y+2.046-.176*j,.065,.159,.181,'#21444e')
        for(let i=0;i<2;i++)print(3.08,1.96-i*.47,.057,.349,.416,920,1792,182,256)
      }else for(let i=0;i<3;i++)print(3.04+i*.27,1.8,.054,.24,.36,920,1792,182,256)
    }
    // Lectern with an inset worktop, slotted side covers and divided chalk tray.
    w.wall(0,Y+.48,1.05,1.34,.94,.67,'#666861')
    box(0,.085,1.05,1.45,.105,.73,dark,'rubber')
    box(0,.72,1.05,1.56,.54,.74,'#d8cfb7','paint')
    box(0,.608,1.433,1,.37,.025,'#45494a','paint')
    box(0,.891,1.44,1,.177,.03,'#c84a26','paint')
    if(signature||meeting){
      panel(w,0,Y+1.003,1.05,1.59,.055,.765,'#c6632f',.025,'oak')
      contact(w,0,Y,1.05,1.824,1.074,3)
      contact(w,-.34,Y+1.0445,1,.39,.485,3)
      contact(w,.51,Y+1.0445,.974,.293,.362,3)
      box(0,.974,1.05,1.566,.009,.75,'#704522','wood')
      box(0,1.036,1.05,1.35,.017,.565,'#ecd5a9','oak')
      box(0,1.037,.788,1.369,.023,.029,'#77665c','steel')
      box(0,.805,1.457,.994,.012,.016,'#b3b2a0','steel')
      for(let k=0;k<8;k++)box(-.427+.122*k,.931,1.456,.079,.013,.006,'#843820','rubber')
    }else{
      box(0,1.003,1.05,1.59,.055,.765,'#ba572e','oak')
      box(0,1.036,1.05,1.35,.017,.565,'#ecd5a9','oak')
    }
    for(let s of [-1,1]){
      for(let j=0;j<7;j++){
        if(signature||meeting)for(let k=0;k<6;k++)dot(s*(.554+.024*j),.648+k*.037,1.422,.0063,'#5b5c51',5)
        else box(s*(.556+.024*j),.743,1.429,.008,.24,.012,'#827e71')
      }
      if(signature||meeting){
        box(.788*s,.824,1.04,.021,.227,.572,'#555455','rubber')
        box(.804*s,.824,1.04,.017,.213,.549,'#f2eddd','paint')
        for(let j of [-1,1])w.beam(.81*s,Y+.859,1.04+j*.062,.86*s,Y+.859,1.04+j*.062,.011,edge,10,'steel')
        w.beam(.858*s,Y+.859,.97,.858*s,Y+.859,1.11,.014,'#a2a3a0',12,'steel')
        w.beam(.813*s,Y+.867,.836,.82*s,Y+.867,.836,.022,'#9c9d97',16,'steel')
        box(.821*s,.865,.836,.006,.021,.005,'#333331')
      }
      if(signature||meeting)panel(w,s*.722,Y+1.06,1.05,.115,.086,.764,'#da7137',.019,'oak')
      else box(s*.722,1.06,1.05,.115,.086,.764,'#cb6631','oak')
    }
    box(0,1.071,1.31,.99,.056,.13,'#bd5733','oak')
    box(-.34,1.069,1,.31,.045,.43,'#79a29b')
    box(-.34,1.097,1,.292,.022,.42,white)
    box(.51,1.051,.974,.24,.013,.316,'#b59671')
    for(let k=0;k<7;k++)w.beam(.43,Y+1.074,.87+.038*k,.555+.026*Math.sin(k),Y+1.074,.87+.038*k+.011*Math.sin(k),.016,[white,'#ff9c82','#83cdfa','#f2be52'][k%4])
  })
  w.at(4.87,-1.84+(front<0?.86:-.20),-Math.PI/2,()=>{
    w.sign('富强 民主 文明 和谐  自由 平等 公正 法治  爱国 敬业 诚信 友善',0,Y+3.1,.072,6.15,.376,'#bd1529')
    if(signature){
      print(-.69,3.046,.11,.771,.77,0,1792,256,256,-.084)
      box(-.83,2.606,.161,.45,.046,.265,'#828687')
      box(-.83,2.721,.209,.18,.2,.14,edge)
      dot(-.83,2.733,.281,.067,dark)
    }
    w.at(meeting?-3.02:2.083,0,0,()=>{
      box(0,1.81,.031,.97,1.075,.06,edge)
      box(0,1.81,.065,.941,1.043,.022,'#fffcf2')
      if(meeting){
        w.sign('青 年',-.047,Y+2.092,.106,.598,.232,'#136f4e')
        w.sign('向 远',.059,Y+1.852,.106,.598,.232,'#136f4e')
        for(let i=0;i<4;i++)dot(-.391+.069*i,2.265,.089,.021,['#d14336','#3373c0','#739c38','#d59536'][i])
      }else if(signature){
        const letters=['100011101111','100010001001','100011001001','111011101111']
        letters.forEach((s,j)=>[...s].forEach((v,i)=>{
          if(v==='1')print(-.418+i*.076,2.26-.076*j,.093,.076,.077,[664,1366,1622][(j+2*i)%3],1792,256,256,.05*Math.sin(i+j),-.27)
        }))
        const magnets=['100 010 111 111 110','100 101 100 100 101','100 111 111 111 110','100 101 001 100 101','111 101 111 111 101']
        magnets.forEach((s,j)=>[...s].forEach((v,i)=>{
          if(v==='1')dot(-.396+.044*i,1.935-.041*j,.106,.019,['#c03860','#105b49','#e69023','#5a3d95','#154288'][(i+j*2)%5])
        }))
      }
      for(let i=0;i<5;i++)print(-.344+i*.174,1.594,.083+.003*i,.187,.304,920,1792,182,256,.052*Math.sin(i))
    })
    if(signature){
      // A spare desk stays against the wall so the rear aisle remains clear.
      w.hit(-.755,Y+.4,.306,.836,.8,.536)
      for(let s of [-1,1]){
        box(-.755+s*.329,.313,.273,.044,.534,.05,'#ebe4d2')
        box(-.755+s*.329,.062,.303,.047,.041,.423,'#ddd8c6')
      }
      box(-.755,.694,.296,.814,.156,.448,'#dedac9')
      box(-.755,.698,.521,.747,.12,.006,'#7a6b61')
      box(-.727,.657,.534,.493,.031,.075,white)
      box(-.755,.791,.309,.845,.052,.511,'#e38b36')
      box(-.778,.826,.298,.423,.022,.282,'#415778')
      for(let s of [-1,1]){
        w.tilt(-.778+s*.102,Y+.851,.298,.209,.019,.274,'#fbf8ed',0,-s*.118)
        for(let k=0;k<11;k++)w.tilt(-.778+s*.102,Y+.863,.19+k*.021,.155,.003,.003,'#ada7a0',0,-s*.118)
      }
      w.beam(-.487,Y+.827,.184,-.404,Y+.827,.39,.007,'#5373ae',6)
    }
    if(!signature&&variation%2)return
    w.hit(.54,Y+.49,.296,1.25,.98,.49)
    for(let x of [-.05,1.13])for(let z of [.102,.492])box(x,.4,z,.026,.8,.026,white)
    for(let y of [.1,.433,.794])box(.54,y,.298,1.232,.031,.414,white)
    for(let i=0;i<5;i++){
      const x=i<3?.102+i*.237:.714+(i-3)*.236,y=Y+(i<3?.815:.454)
      w.cyl(x,y+.08,.299,.081,.064,.16,'#174c43')
      w.cyl(x,y+.09,.299,.08,.076,.048,'#c69462')
      w.cyl(x,y+.16,.299,.078,.075,.012,'#443a28')
      for(let k=0;k<10;k++){
        const a=k*tau/5+k*.25,d=k<5?.066:.032
        const rot=new T.Quaternion().setFromEuler(new T.Euler(.06,0,k<5?-1:-.48))
        w.add(leaf,x+d*Math.cos(a),y+.199+(k<5?0:.026)+.014*Math.sin(i+k),.299-d*Math.sin(a),.026,.075,.034,k%2?'#95b654':'#447432',a,'plain',rot)
      }
    }
    w.cyl(.913,Y+.893,.283,.065,.063,.156,white)
    w.cyl(.913,Y+.978,.283,.065,.065,.014,dark)
    w.cyl(.913,Y+.825,.283,.066,.066,.032,'#87ad41')
    box(1.001,.9,.28,.024,.1,.02,white)
    for(let s of [-1,1])box(.982,.9+.044*s,.28,.044,.016,.02,white)
    box(.237,.546,.286,.471,.194,.284,'#727e79')
    box(.248,.659,.282,.377,.042,.201,'#b7dadd')
  })
}
