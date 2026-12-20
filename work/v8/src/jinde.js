import * as T from 'three'

// The origin is the centre of 进德楼. +Z faces the school gate.
const pi=Math.PI,cream='#f4ead6',limestone='#d9bfa1',wine='#592727',bronze='#644233'
const dark='#353332',alloy='#c6c4b3',gold='#ffce67',white='#fffaee'
const pane=new T.PlaneGeometry()
const behind='#293a42',shaft=new T.CylinderGeometry(.404,.415,3.502,40,1,true)

// Cylindrical UVs keep the reflected window strips and the fine aggregate
// aligned through all three sections of each polished stone column.
function columnFinish(){
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=256
  const c=canvas.getContext('2d'),g=c.createLinearGradient(0,0,256,0)
  for(const [t,color] of [[0,'#602f29'],[.035,'#774136'],[.049,'#99645a'],[.067,'#763f38'],[.101,'#6a352e'],[.15,'#512321'],[.193,'#753d37'],[.206,'#9b695d'],[.222,'#69352d'],[.289,'#522321'],[.367,'#6e3731'],[.385,'#9e7264'],[.415,'#884c41'],[.444,'#6a352f'],[.549,'#542623'],[.574,'#75443b'],[.602,'#80534c'],[.624,'#693632'],[.723,'#4e2322'],[.77,'#713b34'],[.792,'#986154'],[.813,'#6c3830'],[.863,'#4f2523'],[1,'#602f29']])g.addColorStop(t,color)
  c.fillStyle=g;c.fillRect(0,0,256,256)
  const pixels=c.getImageData(0,0,256,256)
  let seed=565
  for(let i=0;i<pixels.data.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const k=((seed>>>16)/65535-.5)*19
    for(let j=0;j<3;j++)pixels.data[i+j]+=k
  }
  c.putImageData(pixels,0,0)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return new T.MeshPhongMaterial({name:'jindeStone',map,vertexColors:true,shininess:72,specular:0xb09779})
}

export function vestibule(w){
  w.materials.jindeStone=columnFinish()
  w.materials.jindeGlass=new T.MeshPhongMaterial({
    name:'jindeGlass',vertexColors:true,transparent:true,opacity:.125,side:T.DoubleSide,
    depthWrite:false,shininess:79,specular:0x929b9d
  })
  w.materials.jindeGlass.forceSinglePass=true
  w.group('进德楼 · 首层穿堂')
  paving(w)
  ceiling(w)
  for(const s of [-1,1]){
    // The two rows align with the freestanding porch in forecourt.js.
    w.hit(s*3.46,1.7,8.49,.829,3.32,.829)
    for(const z of [-3.22,1.183,5.59])column(w,s*3.46,z)
    // Interior face of the fixed glass returns modelled in forecourt.js.
    for(let k=0;k<5;k++)w.box(s*(3.797+k*.713),1.665,7.092,.069,3.221,.101,dark,0,'metal')
    for(let y of [.154,2.51,3.207])w.box(5.224*s,y,7.097,2.918,.087,.123,dark,0,'metal')
    // Solid wings. No opening or passable glass faces the forecourt.
    w.wall(19.39*s,1.929,1.567,25.22,3.818,9.797,limestone,0,'granite')
    w.at(6.78*s,1.567,-s*pi/2,()=>stoneWall(w,s))
    w.wall(s*6.847,1.708,6.799,.354,3.371,.785,bronze,0,'granite')
    w.box(s*6.87,1.72,7.216,.414,3.389,.107,wine,0,'glass')
    w.box(s*6.87,3.52,6.742,.605,.48,1.032,wine,0,'granite')
    w.box(s*6.96,.183,6.745,.655,.268,1.064,'#493834',0,'granite')
    w.box(s*6.87,1.795,7.273,.027,3.066,.012,'#b89967',0,'metal')
    w.at(19.39*s,6.467,0,()=>southWindows(w))
    w.at(32*s,1.57,s*pi/2,()=>endWindows(w))
  }
  // Deep brown fascia and a narrow reveal above the projecting canopy.
  w.box(0,3.636,6.524,14.14,.551,.619,wine,0,'granite')
  w.box(0,3.381,6.483,13.425,.08,.196,'#3a201d')
  w.box(0,3.986,7.054,14.154,.157,.142,'#64332b',0,'glass')
  w.box(0,4.065,7.131,14.163,.026,.028,'#cda165',0,'metal')
  w.group('进德楼 · 首层北走廊')
  for(const s of [-1,1])wing(w,s)
  w.group('进德楼')
}

function paving(w){
  // Marble slabs in the central hall run right up to the porch.
  w.box(0,.044,1.799,13.581,.058,16.909,'#ede3d2',0,'runner')
  w.box(0,.043,-4.926,64.22,.052,3.329,'#e9dfcf',0,'runner')
  for(let i=-5;i<=5;i++)w.box(i*1.177,.074,1.799,.009,.003,16.895,'#ad9b85')
  for(let i=-5;i<=8;i++)w.box(0,.074,i*1.18,13.53,.003,.009,'#ad9b85')
  for(let s of [-1,1]){
    for(let [x,width,color] of [[2.927,.058,bronze],[3.031,.026,'#b99660'],[3.464,.806,'#b49e87'],[3.915,.04,bronze],[6.404,.113,bronze],[6.23,.032,'#aa8452']]){
      const inner=x>6
      w.box(s*x,.078,inner?1.543:3.392,width,.005,inner?9.645:13.295,color,0,'granite')
    }
    for(let k=0;k<22;k++)w.box(s*(6.856+k*1.16),.071,-4.916,.011,.004,3.258,'#a99d88')
    for(let i=0;i<=2;i++)w.box(s*19.39,.071,-6.131+i*1.177,25.21,.004,.011,'#a99d88')
    for(let z of [-6.149,-3.698])w.box(s*19.39,.073,z,25.201,.006,.079,bronze,0,'granite')
  }
  for(let z of [-6.503,6.48,10.096])w.box(0,.081,z,13.404,.008,.133,bronze,0,'granite')
}

function column(w,x,z){
  w.hit(x,1.84,z,.843,3.609,.843)
  w.add(shaft,x,1.877,z,1,1,1,'#ffffff',0,'jindeStone',null,{x:0,y:0,w:1,h:1})
  for(let [y,r,h,color,mat] of [[.155,.478,.157,'#382727','granite'],[.282,.455,.11,'#562923','granite'],[.354,.432,.033,'#b68966','metal'],[3.303,.426,.034,'#b59068','metal'],[3.394,.456,.148,wine,'glass']])
    w.cyl(x,y,z,r,r,h,color,36,mat)
  for(let y of [1.278,2.333])w.cyl(x,y,z,.416,.416,.012,'#411f20',36)
  w.box(x,3.523,z,.953,.173,.935,cream,0,'granite')
}

function ceiling(w){
  w.box(0,3.703,-.041,13.732,.107,13.216,'#543a2f')
  w.hit(0,3.619,-.024,13.703,.248,13.176)
  // Linear timber louvres sit above white transverse beams. The dark slots
  // between the louvres remain visible in both directions of travel.
  for(let k=-46;k<=46;k++)
    w.box(k*.145,3.597,-.005,.093,.134,12.988,['#bb8554','#c49260','#b88052','#c18b59'][(k+46)%4],0,'oak')
  for(let j=-2;j<=2;j++){
    const z=j*3.233
    w.box(0,3.593,z,13.746,.357,.295,cream)
    w.box(0,3.418,z,13.682,.031,.318,'#fff9f0')
    if(j===2)continue
    for(let x of [-5.13,-1.727,1.727,5.13]){
      w.box(x,3.535,z+1.617,.219,.119,1.888,'#e3dacf')
      w.box(x,3.467,z+1.617,.154,.03,1.802,white,0,'light')
    }
  }
  for(let s of [-1,1]){
    w.box(3.46*s,3.555,-.04,.473,.266,13.147,cream)
    w.box(6.609*s,3.56,.033,.335,.373,13.142,cream)
    for(let k=-3;k<=3;k++){
      w.cyl(s*6.115,3.504,k*1.29+1.63,.119,.119,.054,alloy,16,'metal')
      w.cyl(s*6.115,3.469,k*1.29+1.63,.091,.091,.018,'#ffecc8',16,'light')
    }
  }
}

function stoneWall(w,s){
  // A tiled limestone finish over both solid walls. Local +Z faces the hall.
  w.box(0,1.845,.014,9.794,3.479,.041,'#e5d0b8',0,'granite')
  for(let i=-4;i<=4;i++)w.box(i*1.047,1.853,.036,.012,3.369,.009,'#a48f77')
  for(let y of [.816,1.514,2.212,2.91])w.box(0,y,.038,9.778,.012,.008,'#a99078')
  w.box(0,.218,.07,9.79,.293,.107,'#594438',0,'granite')
  w.box(0,.374,.063,9.791,.026,.097,'#b6916a',0,'brushed')
  w.box(0,3.306,.099,9.8,.223,.18,bronze,0,'oak')
  w.box(0,3.193,.111,9.796,.016,.134,'#fff3c0',0,'light')
  if(s<0){
    const centre=-2.214
    for(const [k,ch] of [...'追求卓越'].entries()){
      const x=centre+(k-1.5)*1.081
      w.sign(ch,x+.018,1.904,.069,1.104,1.202,'#92612a')
      w.sign(ch,x,1.934,.081,1.104,1.202,'#e9b454')
    }
    w.box(centre,1.12,.046,4.225,.021,.02,'#b88241',0,'metal')
    w.at(2.218,0,0,()=>screen(w))
  }else{
    w.at(-2.235,0,0,()=>showcase(w,0))
    w.at(2.235,0,0,()=>showcase(w,1))
  }
}

function screen(w){
  w.box(0,1.808,.114,3.962,2.291,.142,'#272422',0,'metal')
  w.box(0,1.81,.193,3.802,2.127,.021,'#8d1821',0,'light')
  for(let y of [1.034,2.62])w.box(0,y,.209,3.538,.019,.007,'#d19f57',0,'light')
  w.sign('华南师范大学附属中学',0,2.304,.219,3.531,.392,'#ffe9a6')
  w.sign('进德修业    格物致知',0,1.733,.219,3.409,.436,'#fffbe8')
  w.sign('石 牌 校 区',0,1.311,.219,1.649,.203,'#ffd786')
  for(let i=0;i<38;i++)w.box(0,.778+i*.055,.214,3.792,.008,.006,'#701c24')
  w.box(0,.698,.189,.104,.015,.02,'#87d687',0,'light')
  w.hit(0,1.807,.092,3.969,2.301,.214)
}

function showcase(w,id){
  // Bulletin cases contain original miniature campus illustrations.
  w.box(0,1.797,.112,4.18,2.135,.147,bronze,0,'oak')
  w.box(0,1.796,.19,4.07,2.026,.042,'#f4ebd9')
  const accent=id?'#376360':'#98433a'
  w.box(0,2.508,.216,4.028,.424,.016,accent)
  w.sign(id?'校园风物   ·   聚清园':'校园文化   ·   石牌',0,2.518,.232,3.897,.335,'#fff9e0')
  for(let i=-1;i<=1;i++){
    const x=i*1.312
    w.box(x,1.581,.223,1.242,1.291,.024,'#fffcf1')
    w.box(x,1.834,.24,1.122,.633,.012,id?'#9dc9ce':'#bfd2dd')
    w.box(x,1.561,.248,1.129,.133,.009,id?'#69938a':'#758957')
    const r=(i+1)*.128
    w.box(x,1.779,.255,.849,.306+r,.011,'#e7d7b9')
    for(let j=0;j<3;j++)w.box(x,1.669+r*.5+j*.088,.266,.854,.046,.013,'#496074')
    for(let j=-2;j<=2;j++)w.box(x+.157*j,1.772+r*.5,.272,.024,.289,.009,cream)
    for(let t of [-1,1]){
      w.ball(x+t*.441,1.689,.269,.108,.122+.018*t,.024,id?'#497c60':'#718b45')
      w.ball(x+t*.307,1.63,.279,.099,.085,.016,'#94a05a')
    }
    w.sign((id?['白兰','荷塘','木棉']:['格物楼','进德楼','图书馆'])[i+1],x,1.36,.251,1.123,.178,accent)
    for(let k=0;k<4;k++)w.box(x-k*.018,1.242-.058*k,.246,1.051-k*.039,.012,.009,'#989886')
  }
  w.add(pane,0,1.781,.303,4.074,2.016,1,'#c7eaef',0,'jindeGlass')
  for(let x of [-2.05,-.656,.656,2.05])w.box(x,1.793,.281,.032,2.077,.071,alloy,0,'brushed')
  for(let y of [.756,2.826])w.box(0,y,.259,4.142,.051,.142,alloy,0,'brushed')
  w.hit(0,1.796,.158,4.173,2.12,.325)
}

function band(w,width,panes,height=2.166,y=1.978){
  const p=width/panes
  w.box(0,y,.032,width,height,.084,behind)
  for(let j=0;j<panes;j++){
    const x=(j+.5)*p-width/2
    w.box(x,y,.094,p-.032,height-.032,.053,['#344850','#3b525a','#43575b','#364b51'][j%4],0,'glass')
    w.box(x,y+height*.347,.125,p-.029,height*.265,.012,'#577076',0,'glass')
    w.box(x-p/2,y,.096,.048,height,.132,dark,0,'metal')
  }
  w.box(width/2,y,.096,.048,height,.132,dark,0,'metal')
  for(let r of [-.5,.216,.5])w.box(0,y+height*r,.099,width+.075,.056,.145,dark,0,'metal')
  w.box(0,y-height*.5-.056,.111,width+.136,.086,.218,'#84614f',0,'granite')
}

function southWindows(w){
  w.box(0,.322,.006,25.203,.584,.116,'#8c6957',0,'granite')
  w.box(0,3.517,.022,25.213,.701,.114,'#d7ba95',0,'granite')
  w.box(0,3.79,.123,25.22,.061,.179,'#885243')
  for(let k=-2;k<=2;k++)w.at(k*5.039,0,0,()=>band(w,4.52,4,2.351,1.863))
  for(let k=-3;k<3;k++){
    const x=(k+.5)*5.039
    w.box(x,1.898,.109,.419,3.696,.298,'#aa523d',0,'ceramic')
    w.box(x,.362,.116,.504,.592,.339,'#7a4439',0,'granite')
  }
}

function endWindows(w){
  w.box(0,.281,.066,9.777,.444,.144,bronze,0,'granite')
  for(let k of [-1,1])w.at(2.437*k,0,0,()=>band(w,4.318,4))
}

function wing(w,s){
  // The continuous path at Z = -5.40 leads into both lift lobbies.
  // Its north side has three fully open bays separated by glazed bays.
  const step=5.032
  w.box(19.39*s,3.731,-4.961,25.21,.176,3.468,cream,0,'ceramic')
  w.box(19.39*s,3.494,-6.506,25.21,.469,.333,limestone,0,'granite')
  w.box(19.39*s,3.277,-6.682,25.21,.053,.054,bronze)
  w.box(19.39*s,.187,-3.389,25.25,.216,.133,bronze,0,'granite')
  w.box(19.39*s,3.423,-3.435,25.183,.338,.279,cream)
  w.box(19.39*s,3.244,-3.539,25.183,.028,.087,bronze)
  // Set each column back from the garden path and clear of the centreline.
  for(let i=0;i<=5;i++){
    const x=s*(6.81+step*i)
    w.wall(x,1.878,-6.386,.355,3.739,.418,cream,0,'ceramic')
    w.box(x,.529,-6.386,.413,.946,.456,'#ad8f6e',0,'granite')
    w.box(x,.141,-6.386,.432,.161,.483,bronze,0,'granite')
    w.box(x,3.483,-4.868,.338,.37,3.211,cream)
    w.box(x,1.823,-3.391,.379,3.487,.274,cream,0,'ceramic')
    w.box(x,.183,-3.424,.398,.221,.275,'#674f42',0,'granite')
  }
  for(let i=0;i<5;i++){
    const x=s*(6.81+step*(i+.5))
    w.at(x,-3.335,pi,()=>band(w,4.273,4,1.908,1.978))
    if(i%2){
      const span=step-.306
      w.wall(x,.468,-6.447,span,.881,.184,'#eae0ce',0,'ceramic')
      w.box(x,.944,-6.432,span,.087,.293,'#986f5b',0,'granite')
      w.hit(x,2.093,-6.447,span,2.373,.104)
      w.add(pane,x,2.117,-6.447,span,2.269,1,'#8cbcc6',0,'jindeGlass')
      for(let k=-2;k<=2;k++)w.box(x+k*span/4,2.109,-6.447,.042,2.298,.115,dark,0,'metal')
      for(let y of [1,2.677,3.241])w.box(x,y,-6.447,span,.056,.144,dark,0,'metal')
    }else{
      w.box(x,.07,-6.485,step-.379,.019,.33,'#907564',0,'granite')
      w.box(x,.051,-7.016,step-.384,.036,.775,'#d9c4a5',0,'stone')
    }
    for(let t of [-1,1]){
      w.box(x+t*1.132,3.558,-4.865,1.604,.127,.289,alloy)
      for(let u of [-1,1])w.box(x+t*1.132,3.482,-4.865+u*.059,1.457,.037,.061,white,0,'light')
    }
  }
}
