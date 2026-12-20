import * as T from 'three'

const panel=new T.PlaneGeometry(),art='石牌 · 班级插画和饮水机面板'
const steel='#c4cacf',rim='#e6e5db',shadow='#3a454b',ink='#1f3039',brass='#d2ac70'
const tau=Math.PI*2

// One atlas for the whole school. The six imaginary classes are named after
// flowers and trees so that no students, scores or actual rankings appear.
function graphics(w){
  if(w.materials[art])return
  const el=document.createElement('canvas')
  el.width=2048;el.height=1024
  const c=el.getContext('2d')
  const rect=(x,y,b,h,color)=>{c.fillStyle=color;c.fillRect(x,y,b,h)}
  const gradient=(x,y,u,v,...colors)=>{
    const g=c.createLinearGradient(x,y,u,v)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    return g
  }
  function path(d,color,l=0){
    const p=new Path2D(d)
    if(l){c.strokeStyle=color;c.lineWidth=l;c.stroke(p)}
    else {c.fillStyle=color;c.fill(p)}
  }
  function oval(x,y,a,b,col,r=0){
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,a,b,r,0,tau);c.fill()
  }
  function text(t,x,y,h,color,font='Microsoft YaHei, sans-serif',width=1900){
    c.font='bold '+h+'px '+font;c.textAlign='center';c.textBaseline='middle'
    c.fillStyle=color;c.fillText(t,x,y,width)
  }
  function star(x,y,r,color){
    c.save();c.translate(x,y);c.scale(r,r)
    path('M0 -1 L.253 -.347 .954 -.31 .404 .132 .59 .81 0 .429 -.59 .81 -.404 .132 -.954 -.31 -.253 -.347Z',color)
    c.restore()
  }
  function sprig(x,y,s,k){
    c.save();c.translate(x,y);c.scale(s*k,k)
    path('M-5 3 Q-113 -30 -81 -138','#e8b758',3)
    for(let j=0;j<10;j++){
      const t=(j+.45)/10,X=-5*(1-t)**2-226*(1-t)*t-81*t*t,Y=3*(1-t)**2-60*t*(1-t)-138*t*t
      for(let a of [-1,1])oval(X+6*a,Y-3,4.5,13.8,a>0?'#f2c46d':'#fff0ac',1.28-1.41*t+.63*a)
    }
    c.restore()
  }
  // Screen-printed backdrop with sweeping track lanes, rays and a relief title.
  const gold=gradient(0,39,0,168,'#ffefab','#fffce4','#fdd17a','#f1b342')
  rect(0,0,1856,610,gradient(0,0,1856,574,'#8e1024','#cd1927','#ba1123','#d52431','#911028'))
  c.save();c.beginPath();c.rect(0,0,1856,610);c.clip()
  for(let j=0;j<30;j++){
    c.save();c.translate(928,453);c.rotate(j*tau/30)
    path('M0 0 L-68 -1070 59 -1070Z','#ffae6120');c.restore()
  }
  for(let s of [-1,1]){
    c.save();c.translate(s>0?0:1856,0);c.scale(s,1)
    path('M0 0 L0 298 Q93 196 675 75 Q128 110 0 0','#7d0a2169')
    path('M0 93 Q166 179 673 74 Q138 212 0 122Z','#ffd883')
    for(let j=0;j<9;j++){
      c.save();c.translate(0,j*10)
      path('M-15 338 Q189 121 653 84',j===0?'#f8913e':'#ee6f4166',j===0?5:1.7)
      c.restore()
    }
    sprig(657,174,1,.749)
    for(let j=0;j<4;j++)star(492-52*j,54+j*4,13-j*1.8,'#ffdb84')
    c.restore()
  }
  path('M0 478Q320 554 736 531T1856 423V610H0Z','#811528')
  for(let k=0;k<7;k++){
    c.save();c.translate(0,k*21)
    path('M-10 428C441 678 1013 379 1882 515',k===0?'#ffc459':'#f15145',k===0?11:2)
    c.restore()
  }
  for(let k=0;k<52;k++){
    const x=(k*307+77)%1830,y=12+(k*47)%585
    if(x<630||x>1226)star(x,y,2+k%6,'#fff4bfc2')
  }
  for(let [i,ch] of [...'领跑者榜'].entries()){
    const X=928+(i-1.5)*137
    for(let [dy,col] of [[7,'#720e1c'],[4,'#a34a20'],[0,gold]])
      text(ch,X,103+dy,138,col,'KaiTi, STKaiti, serif',149)
  }
  // Broad handles, rolled rim, foot and plinth of the cup on the left.
  c.save();c.translate(136,359)
  const gleam=gradient(-68,0,65,0,'#ce8320','#ffec9c','#fff9d1','#de8d23','#ffe49b')
  for(let s of [-1,1]){
    c.save();c.scale(s,1)
    path('M57 -58 H96 Q100 -2 36 9','#f4bb4a',11)
    path('M61 -61 H99 Q100 1 37 12','#fff4b3',3)
    sprig(-10,102,1,1.125)
    c.restore()
  }
  path('M-61 -82H61Q62 -2 8 19L11 48Q15 63 48 63V73H-48V63Q-15 63 -11 48L-8 19Q-62 -2 -61 -82Z',gleam)
  rect(-66,-85,132,10,'#ffe9a1');rect(-53,73,106,16,'#4a2326')
  rect(-38,77,76,6,'#fecf6a');star(0,-34,26,'#b06522');star(-2,-36,23,'#ffea81')
  c.restore()
  // A folded paper plane and a trail of gold dots on the right.
  c.save();c.translate(1731,361)
  path('M-90 -12 L87 -84 -14 14Z','#fff7cc')
  path('M-14 14 L-16 76 87 -84Z','#ce782d')
  path('M-6 29 L-16 76 28 38Z','#f5ae3d')
  path('M-6 29 L87 -84 56 61Z','#ffdd8b')
  c.setLineDash([8,9]);path('M-23 75 Q-92 144 1 147T47 91Q1 46 85 44','#ffe8a1',3);c.setLineDash([])
  c.restore()
  for(let j=0;j<6;j++){
    const x=353+230*j
    rect(x-105,218,210,304,'#81222c')
    rect(x-105,212,210,305,'#d69845')
    rect(x-102,215,204,298,'#fff5d8')
    rect(x-98,219,196,290,'#f6e8c5')
    for(let i=0;i<2;i++)rect(x-93,224+i*278,186,2,'#d39b55')
    c.save();c.translate(x,239)
    path('M-31 -43H31V12L0 31L-31 12Z',j<3?'#ba2632':'#873447')
    path('M-27 -43V9L0 26L27 9V-43','#ffdb83',1.5)
    text(String(j+1),0,-10,38,'#fff7dd','Georgia, serif')
    c.restore()
  }
  text('进 德 修 业    ·    格 物 致 知',928,566,28,'#ffda8c','KaiTi, STKaiti, serif')
  c.restore()
  // Each card is a distinct botanical drawing. Its rank is set by its slot.
  const names=['木棉班','白兰班','紫荆班','荷花班','桂花班','青榕班']
  const flower=['#dd4533','#fffcdb','#be54a5','#ef85a0','#ffa12b','#379678']
  const bg=['#f9d29c','#b7dbdc','#f5c5c5','#bae0d4','#f5dfa3','#cfe4aa']
  for(let n=0;n<6;n++){
    c.save();c.translate(104+208*n,742)
    rect(-100,-112,200,271,'#fff9e9')
    oval(0,-5,83,83,bg[n])
    c.save();c.beginPath();c.arc(0,-5,83,0,tau);c.clip()
    path('M-88 48Q-12 -9 95 7L94 89H-86Z','#84ac80')
    path('M-88 62Q34 53 99 17V85H-88Z','#4a896e')
    path('M-67 85Q-21 46 7 -28','#574839',5)
    for(let j=0;j<6;j++){
      const x=-38+9*j,y=54-12*j
      oval(x+(j%2?-16:21),y,27,9,j%2?'#376452':'#5c8751',j%2?.38:-.57)
    }
    for(let i=0;i<(n===4?5:n===5?3:1);i++){
      c.save();c.translate(i?40*Math.sin(i*1.77):10,i?-11+35*Math.cos(i*1.77):-17)
      if(n>=4)c.scale(.47,.47)
      if(n===5){
        path('M-18 34Q-59 -42 9 -65Q66 -1 -18 34',flower[n])
        path('M-18 34L9 -60 M-8 -2L-32 -23M-4 -11L28 -38','#c3dc85',3)
      }else{
        const petals=[5,10,5,8,4][n]
        for(let i=0;i<petals;i++){
          c.save();c.rotate(i*tau/petals)
          c.scale(n===1?.51:n===3?.67:1,1)
          path('M0 5C-18 -4 -40 -45 -6 -53Q0 -59 7 -53C36 -52 25 -15 0 5Z',flower[n])
          path('M1 1L-13 -42Q6 -29 1 1Z','#ffffff52')
          c.restore()
        }
        oval(0,0,13,13,'#a8442a')
        for(let j=0;j<12;j++)oval(10*Math.sin(j*tau/12),10*Math.cos(j*tau/12),3,3,'#ffd461')
      }
      c.restore()
    }
    c.restore()
    text(names[n],0,117,39,'#812c32','KaiTi, STKaiti, serif')
    c.restore()
  }
  // Faceplate, grille, drip tray and safety decal for all three machines.
  c.save();c.translate(1254,636)
  rect(0,0,784,143,gradient(0,0,784,0,'#153944','#204c5a','#133847'))
  rect(0,132,784,9,'#47b9c7')
  path('M59 19Q13 70 40 91A27 27 0 0 0 84 77Q88 58 59 19Z','#68d3dd')
  path('M45 69Q41 82 58 86','#f8fcf8',4)
  text('直饮水',171,57,39,'#f1faf8')
  text('节约用水',166,97,20,'#96d5de')
  rect(288,14,203,106,'#14252b')
  text('88',359,65,66,'#f4a261','Consolas, monospace')
  text('°C',424,51,28,'#e6b481','Arial')
  for(let i=0;i<3;i++){
    oval(550+88*i,44,9,9,i===1?'#9ac7d2':'#79f7ca')
    text(['电源','加热','净化'][i],550+88*i,85,21,'#cbe8e7')
  }
  c.restore()
  rect(1254,788,784,207,'#b8c3c9')
  for(let i=0;i<10;i++)for(let j=0;j<4;j++){
    rect(1271+191*j,799+19*i,170,9,'#35434a')
    rect(1271+191*j,808+19*i,170,3,'#eff6f6')
  }
  rect(4,917,846,98,'#4b5a60')
  for(let i=0;i<47;i++)rect(9+i*18,921,8,89,'#c8d1d3')
  rect(862,913,374,103,'#f8d676')
  path('M879 997L917 931L955 997Z','#482f25')
  text('!',917,977,36,'#f8d676','Arial')
  text('小心烫伤',1096,968,45,'#62361c')
  const map=new T.CanvasTexture(el)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  w.materials[art]=new T.MeshBasicMaterial({map,vertexColors:true,name:art})
}

function print(w,x,y,z,width,height,u,v,a,b){
  w.add(panel,x,y,z,width,height,1,'#ffffff',0,art,null,{x:u/2048,y:1-(v+b)/1024,w:a/2048,h:b/1024})
}

export function leaderBoard(w,floorNo,side,y=0){
  graphics(w)
  const Y=y+1.72
  // Recessed fixing plate, champagne frame, raised paper cards and cap light.
  w.box(0,Y,.04,5.747,1.978,.08,'#724330')
  w.box(0,Y,.084,5.782,2.033,.042,brass,0,'brushed')
  print(w,0,Y,.108,5.676,1.906,2,2,1851,605)
  for(let s of [-1,1]){
    w.box(s*2.866,Y,.091,.062,2.033,.102,'#d6b580',0,'brushed')
    w.box(0,Y+s*.989,.092,5.798,.068,.105,brass,0,'brushed')
    w.box(0,Y+s*.964,.143,5.703,.014,.012,'#fae5b3',0,'metal')
    for(let t of [-1,1])w.beam(2.859*s,Y+t*.987,.136,2.859*s,Y+t*.987,.149,.015,shadow,8,'metal')
  }
  w.box(0,Y+1.003,.088,5.798,.042,.16,'#98724c',0,'metal')
  w.box(0,Y+.978,.146,5.642,.011,.027,'#ffe4aa',0,'light')
  const mirrored=side<0||String(side).includes('西')
  const floor=Math.max(1,Math.round(Number(floorNo)||1))
  for(let j=0;j<6;j++){
    const slot=(floor*5+(mirrored?5-j:j)+6)%6
    const x=(j-2.5)*.705
    w.box(x,Y-.248,.12,.597,.697,.018,'#ce9a61')
    print(w,x,Y-.246,.132,.579,.683,7+208*slot,634,194,263)
    w.beam(x,Y+.086,.125,x,Y+.086,.145,.013,brass,7,'metal')
  }
}

export function dispensers(w,floorNo,side,y=0){
  graphics(w)
  const left=side<0||String(side).includes('西')
  const sign=left?-1:1
  const box=(x,h,z,a,b,d,col,mat='plain')=>w.box(x,y+h,z,a,b,d,col,0,mat)
  const tube=(x,h,z,X,H,Z,r,color)=>w.beam(x,y+h,z,X,y+H,Z,r,color,8,'metal')
  // Shared feed along the wall, a shut-off valve and a cable chase.
  tube(-2.044,.399,.079,2.044,.399,.079,.035,'#c4cbc9')
  tube(2.03*sign,.052,.079,2.03*sign,.416,.079,.032,'#a8b8bf')
  tube(2.03*sign,.259,.055,2.03*sign,.259,.194,.044,'#ba9761')
  box(2.03*sign,.259,.198,.149,.034,.038,'#d25938')
  box(0,1.279,.046,3.982,.057,.076,'#dfdcd2')
  for(let k=-1;k<=1;k++)w.at(k*1.365,0,0,()=>{
    // Three individual plinths, cabinets and separate blocking volumes.
    w.hit(0,y+.799,.374,1.279,1.598,.678)
    box(0,.08,.369,1.154,.148,.526,shadow)
    box(0,.449,.378,1.257,.673,.546,steel,'brushed')
    box(0,.452,.659,1.227,.635,.022,ink)
    for(let s of [-1,1]){
      box(.305*s,.449,.677,.602,.608,.022,'#d1d8da','brushed')
      box(.073*s,.672,.691,.104,.018,.029,shadow)
      box(.615*s,1.095,.322,.044,.703,.457,steel,'brushed')
      box(.619*s,1.079,.548,.048,.581,.028,'#237185','metal')
    }
    print(w,0,y+.295,.692,.934,.192,1257,791,777,200)
    box(0,1.058,.193,1.205,.609,.193,'#61757b','brushed')
    box(0,1.075,.297,1.159,.603,.022,'#869da4','metal')
    box(0,.806,.49,1.275,.078,.443,'#607780','metal')
    box(0,.849,.487,1.235,.017,.373,'#c6d4d4','brushed')
    // The small drain grille lies flat in the stainless drip tray.
    w.add(panel,0,y+.86,.494,1.13,.263,1,'#ffffff',0,art,
      new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2),
      {x:7/2048,y:12/1024,w:840/2048,h:92/1024})
    box(0,.844,.692,1.277,.047,.039,rim,'metal')
    box(0,1.476,.322,1.276,.256,.471,'#c4d0d1','brushed')
    box(0,1.592,.319,1.289,.036,.497,shadow,'metal')
    print(w,0,y+1.474,.562,1.225,.196,1257,639,777,137)
    print(w,-.321,y+.573,.693,.257,.069,866,916,365,97)
    for(let i=-1;i<=1;i++){
      const X=i*.365,hot=i===-1,accent=hot?'#de5444':i?'#318fb0':'#48a99b'
      // Contrasting bezel and actuator, bent spout and downward aerator.
      tube(X,1.213,.309,X,1.213,.358,.064,ink)
      tube(X,1.213,.354,X,1.213,.381,.052,accent)
      tube(X,1.213,.378,X,1.213,.403,.034,rim)
      tube(X,1.157,.372,X,1.157,.492,.022,steel)
      tube(X,1.171,.492,X,1.105,.492,.026,steel)
      tube(X,1.111,.492,X,1.085,.492,.03,ink)
      box(X,1.272,.363,.096,.017,.132,accent,'metal')
      w.sign(hot?'热水':i?'常温':'温水',X,y+1.367,.565,.144,.047,'#fcffff',hot?'#a83f32':'#145961')
    }
  })
}
