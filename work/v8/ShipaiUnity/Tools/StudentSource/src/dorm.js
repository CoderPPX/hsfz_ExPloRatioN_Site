import * as T from 'three'

// The sample dorm sets the bay dimensions. The storeys, stairs and arrangement
// of beds in the other rooms are estimates. Local +Z faces the garden path.
const pi=Math.PI,H=pi/2, cream='#f5f1df', trim='#e5dec9', wood='#945235', dark='#663620'
const steel='#c8c7b8', frame='#724739', navy='#223661', ink='#212830'
const quilt='宿舍 · 星月床单', floor='宿舍 · 釉面地砖'
const tube=(w,x,y,z,u,v,t,r=.015,col=steel)=>w.beam(x,y,z,u,v,t,r,col,8,'metal')
const soft=new T.SphereGeometry(1,12,8)
const pitch=4.49, rise=3.3, ground=.069, run=3.96, start=1.86, end=start-run
const halls=[{z:-33,s:1,name:'北楼'},{z:-2,s:-1,name:'南楼'}]
const lane=1.023
const foot=j=>ground+rise*j
const world=(hall,u,y,v)=>[140+hall.s*u,y,hall.z+hall.s*v]
const sleeping=[[-1,-1.843,0],[-1,.487,0],[1,-1.843,0],[-1,.487,1]]

// The actual floor is determined by the half-flight, not the horizontal
// position alone. Across the rear landing both lanes have identical heights.
export function dormHeight(x,z,prev){
  if(x<97.96||x>182.04)return null
  const north=z< -17.5, u=north?x-140:140-x,v=north?z+33:-2-z
  if(v< -5.87||v>6.84)return null
  const j=(prev-ground)/rise
  if(Math.abs(u)<2.2 && v<start){
    const q=Math.min(.5,(start-v)/(2*run))
    const progress=u<0?q:1-q
    const k=Math.max(0,Math.min(5,Math.round(j-progress)))
    return foot(k+progress)
  }
  return foot(Math.min(6,Math.max(0,Math.round(j))))
}

// Pure data, independent of geometry creation or time of day. Occupied
// bunks are clear of the folded bedding; all distances are in metres.
export function dormLife(){
  const beds=[],paths=[]
  for(const hall of halls){
    for(let j=0;j<7;j++)for(let i=-8;i<=8;i++)if(i){
      const [side,v,upper]=sleeping[(i<0?i+8:i-1)%4]
      const [x,y,z]=world(hall,i*pitch+side*1.532,rise*j+.499+1.205*upper,v)
      beds.push({x,y,z,a:hall.s===1?0:pi,female:hall.s<0})
    }
    for(const first of [2,6]){
      const route=[],point=(u,j,v)=>route.push(world(hall,u,foot(j),v))
      // The full gallery paths below already connect every bedroom to this landing.
      point(lane,first,5.64)
      for(let j=first;j>0;j--){
        point(lane,j,start);point(lane,j-.5,end);point(lane,j-.5,end-.91)
        point(-lane,j-.5,end-.91);point(-lane,j-.5,end);point(-lane,j-1,start)
        point(-lane,j-1,5.64)
        if(j>1){point(0,j-1,5.64);point(lane,j-1,5.64)}
      }
      point(0,0,5.64);point(0,0,10.2);point(0,0,15.5)
      paths.push(route)
    }
  }
  // Every corridor shares the exact junction coordinates from the stair
  // routes above. Keep the first four path indices stable for callers.
  for(const hall of halls)for(let j=0;j<7;j++){
    const nodes=[-39.44,...Array.from({length:8},(_,i)=>(i-8)*pitch),-lane,0,lane,
      ...Array.from({length:8},(_,i)=>(i+1)*pitch),39.44]
    paths.push(nodes.map(u=>world(hall,u,foot(j),5.64)))
  }
  const views=[
    ['自华园 · 南楼寝室','三层书桌与床铺',130.77,foot(2),-2.87,1.425,.551,1.04],
    ['自华园 · 北楼长廊','七层折返梯外',139.22,foot(6),-27.57,-1.508,.083,1.13]
  ]
  return {beds,paths,views}
}

function textures(w){
  let seed=7405
  const rand=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
  function material(name,scale,paint,gloss){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=512
    const c=canvas.getContext('2d')
    paint(c)
    const map=new T.CanvasTexture(canvas)
    map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
    const props={name,map,vertexColors:true}
    w.materials[name]=gloss?new T.MeshPhongMaterial({...props,specular:0x69625c,shininess:46}):new T.MeshLambertMaterial(props)
    w.scales[name]=scale
  }
  material(quilt,1.24,c=>{
    c.fillStyle='#234072';c.fillRect(0,0,512,512)
    for(let i=0;i<460;i++){
      c.fillStyle=i%2?'#adc2dc':'#b4a266';c.fillRect(512*rand(),512*rand(),1.6,1.6)
    }
    for(let i=0;i<28;i++){
      c.save();c.translate(30+i%5*101+45*rand(),30+Math.floor(i/5)*84+29*rand());c.rotate(rand()*pi)
      c.beginPath()
      for(let j=0;j<10;j++){
        const r=j%2?6:17
        c.lineTo(Math.cos(j*pi/5)*r,Math.sin(j*pi/5)*r)
      }
      c.closePath();c.fillStyle=i%2?'#eed477':'#9bc5e0';c.strokeStyle=c.fillStyle;c.lineWidth=2
      if(i%3)c.fill();else c.stroke()
      c.restore()
    }
    for(const [x,y] of [[181,199],[339,74],[419,364],[86,405]]){
      c.fillStyle='#f0d483';c.beginPath();c.arc(x,y,24,-.5,4.21);c.fill()
      c.fillStyle='#234072';c.beginPath();c.arc(x+8,y-7,21,0,2*pi);c.fill()
    }
  })
  material(floor,1.8,c=>{
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      c.fillStyle='hsl(30 37% '+(73+rand()*6)+'%)'
      c.fillRect(128*i,128*j,128,128)
    }
    const a=c.getImageData(0,0,512,512)
    for(let i=0;i<a.data.length;i+=4){
      const r=(rand()-.5)*11
      for(let j=0;j<3;j++)a.data[i+j]+=r
    }
    c.putImageData(a,0,0)
    c.strokeStyle='#766558';c.lineWidth=1.6
    for(let i=0;i<4;i++)for(let j=0;j<4;j++)c.strokeRect(128*i,128*j,128,128)
  },true)
}

// The short ends have solid walnut panels, inset trim, and curved rails.
function headboard(w,y,s){
  const z=s*.998
  w.box(0,y+.191,z,.423,.39,.055,wood,0,'oak')
  for(let k of [-1,1]){
    w.box(k*.196,y+.191,z,.032,.366,.078,'#b97446',0,'oak')
    w.box(0,y+.191+k*.169,z,.39,.034,.072,'#b97543',0,'oak')
    for(let t=0;t<3;t++){
      const h=y+.061+t*.111
      for(let j=0;j<4;j++)w.tilt(k*(.236+.064*j),h+.016*Math.sin((j+.5)*pi/4),z,.075,.051,.045,wood,0,k*(1.5-j)*.111,'oak')
    }
  }
  // A small landscape motif replaces the original bed labels.
  w.add(soft,0,y+.187,z+s*.032,.092,.051,.006,'#f5e4af')
  w.add(soft,0,y+.171,z+s*.037,.085,.029,.004,'#538354')
  for(let k of [-1,0,1])w.add(soft,k*.029,y+.189,z+s*.041,.017,.026,.003,'#295137')
}
function bunk(w,side,towel=false){
  const f=-side
  w.hit(0,1.03,0,1.012,1.961,2.066)
  for(let s of [-1,1]){
    for(let t of [-1,1])w.box(t*.472,1.067,s*.993,.082,2.017,.085,wood,0,'oak')
    // Chrome mosquito-net supports turn over the bed ends.
    for(let t of [-1,1]){
      tube(w,t*.449,1.969,s*.99,t*.449,2.617,s*.99,.012)
      tube(w,t*.449,2.617,s*.99,t*.402,2.663,s*.99,.012)
    }
    tube(w,-.402,2.663,s*.99,.402,2.663,s*.99,.012)
  }
  for(const y of [.322,1.527]){
    w.box(0,y,0,.974,.135,2.034,dark,0,'oak')
    w.box(0,y+.079,0,.971,.036,1.936,'#e5ddd4')
    w.box(0,y+.132,0,.967,.09,1.937,'#ffffff',0,quilt)
    w.box(f*.486,y+.093,0,.018,.153,1.922,'#ffffff',0,quilt)
    w.add(soft,0,y+.226,-.689,.318,.069,.198,'#eef1e4')
    if(y>1||!towel){
      w.box(0,y+.206,.54,.804,.072,.494,'#547a9e')
      w.box(0,y+.259,.531,.812,.066,.479,'#9caac4')
    }
    for(let t of [-1,1])headboard(w,y+.055,t)
  }
  w.box(f*.478,1.86,-.319,.048,.151,1.283,wood,0,'oak')
  w.box(f*.478,1.991,-.319,.044,.039,1.283,'#b8764a',0,'oak')
  w.box(f*.479,1.827,.321,.054,.424,.061,wood,0,'oak')
  for(let s of [-1,1]){
    w.box(f*.521,1.116,.598+s*.177,.056,1.249,.049,'#b97948',0,'oak')
    for(let y of [.583,1.582])tube(w,f*.546,y,.598+s*.177,f*.557,y,.598+s*.177,.009)
  }
  for(let k=0;k<5;k++)w.box(f*.517,.546+.248*k,.598,.061,.046,.36,wood,0,'oak')
  if(towel){
    w.box(f*.478,2.022,-.349,.142,.022,.422,'#a1b9d6')
    for(let k=0;k<9;k++)
      w.box(f*(.535+.015*Math.cos(2.18*k)),1.8,-.53+k*.046,.031,.442+.018*Math.sin(k),.054,k%2?'#9eb9db':'#aabeda')
  }
}
function lockers(w){
  // Faces run parallel to the aisle and look into it.
  const front='#92bdca'
  w.wall(0,1.006,0,2.657,1.746,.519,'#5a8696')
  w.box(0,1.909,0,2.679,.053,.552,front)
  w.box(0,.156,0,2.672,.058,.552,front)
  for(let s of [-1,1])for(let t of [-1,1])w.box(s*1.283,.1,t*.207,.046,.081,.063,'#43616e')
  for(let k=0;k<6;k++){
    const x=(k-2.5)*.441
    w.box(x,1.026,.267,.428,1.69,.026,k%2?front:'#99c1ce')
    w.box(x-.216,1.026,.264,.006,1.697,.008,'#476c80')
    w.box(x+.141,1.01,.289,.037,.084,.019,'#547078')
    tube(w,x+.141,1.027,.29,x+.141,1.027,.317,.023)
    w.box(x+.143,1.016,.317,.007,.025,.006,ink)
    w.box(x,1.774,.289,.085,.046,.009,'#5e838d')
    w.box(x,1.774,.295,.066,.038,.006,k%2?'#fbe4a0':'#f5edd9')
    for(let i=0;i<3;i++){
      w.box(x,.272+i*.024,.284,.114,.011,.012,'#648796')
      w.box(x,.279+i*.024,.296,.116,.006,.017,'#b6d1de')
    }
  }
}
function curtain(w,x){
  tube(w,x-.651,2.53,-3.025,x+.651,2.53,-3.025,.013)
  const n=48,g=new T.PlaneGeometry(1,1,n,5),p=g.attributes.position
  for(let k=0;k<=5;k++)for(let i=0;i<=n;i++){
    const t=i/n*2*pi
    p.setXYZ(k*(n+1)+i,(i/n-.5)*(1.144+.019*k),2.511-.313*k+.013*Math.cos(8*t),.036*Math.sin(8*t+k*.09)+.017*Math.sin(3*t))
  }
  g.computeVertexNormals()
  const colors=w.batch('plain').c,start=colors.length
  w.add(g,x,0,-3.001,1,1,1,'#91abc0')
  // The window is in permanent shade. Add soft contact darkening in each fold.
  for(let i=0;i<p.count;i++){
    const depth=.728+.241*Math.sin(16*pi*(i%(n+1))/n)
    for(let k=start+i*3;k<start+i*3+3;k++)colors[k]=Math.round(colors[k]*depth)
  }
  for(let k=-5;k<=5;k++)w.box(x+k*.111,2.516,-3,.013,.046,.049,'#53768a')
}
function door(w,rear){
  const z=rear?-3.155:4.55
  const dir=rear?1:-1,finish=rear?'#965740':'#7e462e'
  for(let s of [-1,1]){
    w.wall(s*1.43,1.587,z,1.552,3.086,.142,cream,0,'mosaic')
    w.box(s*.668,1.171,z,.074,2.222,.192,frame,0,'oak')
    w.box(s*1.406,.117,z+dir*.077,1.431,.128,.034,trim)
  }
  w.box(0,2.277,z,1.392,.101,.196,frame)
  w.wall(0,2.716,z,1.388,.808,.148,cream)
  w.box(0,2.549,z+dir*.081,1.268,.416,.039,'#a1aba7')
  for(let i=-5;i<=5;i++)w.tilt(i*.105,2.548,z+dir*.114,.024,.393,.026,frame,0,-.39)
  w.box(0,2.793,z+dir*.078,1.369,.062,.114,frame)
  w.box(0,.067,z,1.294,.017,.177,'#847664')
  // One door against each jamb. Their open leaves still limit the follow camera.
  w.at(rear?.637:-.633,z+(rear?.045:-.045),rear?-.154:pi+.071,()=>{
    w.wall(0,1.134,.615,.057,2.099,1.202,finish,0,'oak')
    for(let s of [-1,1]){
      w.box(s*.032,1.111,.591,.026,1.643,.926,dark)
      w.box(s*.047,1.111,.591,.018,1.579,.857,finish,0,'oak')
      w.box(s*.044,1.071,1.114,.017,.193,.051,'#848788',0,'metal')
      tube(w,s*.053,1.108,1.114,s*.117,1.108,1.114,.017)
      tube(w,s*.117,1.108,1.114,s*.117,1.108,.986,.013)
    }
  })
  if(!rear){
    for(let s of [-1,1]){
      w.box(s*1.436,1.569,z+.086,1.459,3.077,.031,'#ad5f43',0,'tiles')
      w.box(s*1.436,1.868,z+.107,1.197,1.336,.08,'#334451')
      for(let i of [-1,1])w.box(1.436*s+i*.278,1.864,z+.157,.504,1.23,.026,'#83a8b8',0,'glass')
    }
    w.box(0,2.559,z+.153,1.784,.489,.159,'#285459')
    w.sign('宿 舍 样 间',0,2.562,z+.239,1.577,.39,'#fffae4','#285459')
    w.box(0,2.914,z+.701,2.26,.101,1.32,cream)
    w.box(0,2.848,z+.76,1.241,.035,.087,'#fff5d0',0,'light')
    return
  }
  for(let s of [-1,1])curtain(w,1.414*s)
  w.box(0,2.77,z+.279,1.165,.339,.292,'#f8f7ed')
  w.box(0,2.671,z+.436,1.052,.082,.027,'#40423e')
  w.box(0,2.682,z+.45,1.039,.012,.021,cream)
  w.box(.433,2.779,z+.44,.029,.011,.009,'#55cd9f',0,'light')
  w.box(.83,2.728,z+.136,.129,.139,.121,'#5d90af')
  tube(w,.562,2.703,z+.217,.797,2.716,z+.137,.021)
}

function balcony(w){
  w.wall(0,.569,-5.704,4.409,1.054,.149,'#f4e7da',0,'mosaic')
  w.box(0,1.115,-5.694,4.446,.074,.221,cream)
  w.hit(0,2.007,-5.705,4.411,1.854,.112)
  for(let s of [-1,1])w.wall(s*2.123,1.602,-4.504,.161,3.084,2.413,cream,0,'mosaic')
  for(let k=-3;k<=3;k++)tube(w,k*.656,1.133,-5.671,k*.656,1.401,-5.671,.021)
  tube(w,-2.106,1.403,-5.671,2.106,1.403,-5.671,.034)
  // Shallow washbasin with a drain and two taps.
  w.wall(-1.774,.492,-4.687,.533,.877,1.363,'#e1dfcf',0,'mosaic')
  w.box(-1.762,.936,-4.687,.636,.079,1.437,cream)
  w.box(-1.754,.977,-4.687,.437,.013,1.26,'#9cb3bc')
  for(let s of [-1,1]){
    w.box(-1.766+s*.27,1.012,-4.687,.09,.105,1.429,cream)
    w.box(-1.76,1.009,-4.687+s*.674,.578,.119,.076,cream)
    tube(w,-2.086,1.347,-4.69+s*.358,-1.802,1.347,-4.69+s*.358,.018)
    tube(w,-1.802,1.347,-4.69+s*.358,-1.802,1.278,-4.69+s*.358,.019)
    w.box(-1.933,1.388,-4.69+s*.358,.103,.026,.063,'#648d97')
  }
  w.cyl(-1.763,.989,-4.69,.031,.031,.012,'#353d45')
  w.cyl(1.753,.266,-5.093,.17,.136,.389,'#b6cad6')
  w.cyl(1.753,.461,-5.093,.145,.145,.018,'#5a7783')
}
function ceilingFittings(w){
  for(let s of [-1,1]){
    w.box(s*2.022,3.023,.692,.137,.084,7.727,trim)
    w.box(s*.06,2.955,.493,.057,.063,1.308,'#fffee8',0,'light')
    for(let z of [-1.932,2.96]){
      w.box(s*.37,3.005,z,.753,.083,.242,trim)
      w.box(s*.37,2.945,z,.738,.045,.181,'#fffee7',0,'light')
    }
  }
  w.box(0,3.013,.495,.232,.089,1.36,'#bdbfb6')
  for(let z of [-.848,1.852]){
    w.cyl(0,2.976,z,.073,.062,.179,cream)
    w.cyl(0,2.887,z,.127,.099,.102,'#6b998c')
    for(let k=0;k<3;k++){
      const a=k*2*pi/3
      w.box(.178*Math.cos(a),2.823,z-.178*Math.sin(a),.241,.015,.106,'#78bba8',a)
    }
    for(let k=0;k<24;k++){
      const a=k*pi/12,b=(k+1)*pi/12
      for(let r of [.139,.249,.323]){
        const y=2.714+r*.219
        tube(w,r*Math.cos(a),y,z+r*Math.sin(a),r*Math.cos(b),y,z+r*Math.sin(b),.0055,cream)
      }
      tube(w,0,2.714,z,.323*Math.cos(a),2.787,z+.323*Math.sin(a),.0035,cream)
      if(!(k%3))tube(w,.323*Math.cos(a),2.787,z+.323*Math.sin(a),0,2.925,z,.005,cream)
    }
    w.cyl(0,2.728,z,.064,.067,.048,cream)
  }
}
function dormSample(w,inside){
  const shell=w.name
  w.box(0,.056,-.579,4.42,.025,10.282,'#ffffff',0,floor)
  w.box(0,3.087,-.524,4.412,.057,10.488,'#faf7ed')
  for(let s of [-1,1]){
    w.box(s*2.142,1.613,.677,.133,3.076,7.71,cream,0,'mosaic')
    w.box(s*2.076,.123,.672,.035,.126,7.704,'#bdad94')
  }
  w.group(inside)
  for(const s of [-1,1])w.at(s*1.532,-1.843,0,()=>bunk(w,s))
  w.at(-1.532,.487,0,()=>bunk(w,-1,true))
  w.at(1.792,.823,-H,()=>lockers(w))
  ceilingFittings(w)
  w.group(shell)
  door(w,false);door(w,true)
  balcony(w)
}

// Small desks at the entry keep the central path through to the basin free.
function writingArea(w,slot){
  const box=(x,y,z,W,H,D,c,a=0,m)=>w.box(x,y,z,W,H,D,c,a,m??(
    c===steel?'metal':c===wood||c==='#9b603e'?'wood':
    ['#cf9360','#ae7350','#d9985c'].includes(c)?'oak':'plain'))
  for(const s of [-1,1]){
    const z=s<0?2.19:3.05,x=s*1.758
    w.hit(s*1.531,.494,z,1.074,.944,1.187)
    box(x,.788,z,.626,.057,1.178,'#cf9360')
    box(x,.667,z,.58,.181,1.143,wood)
    for(const d of [-1,1]){
      box(x,.336,z+d*.506,.544,.562,.064,'#ae7350')
      box(s*1.459,.69,z+d*.274,.027,.127,.507,'#d9985c')
      box(s*1.435,.711,z+d*.274,.026,.022,.138,steel)
      box(s*1.238,.268,z+d*.154,.352,.389,.042,wood)
    }
    box(s*1.238,.47,z,.411,.058,.412,'#9b603e')
    for(let j=0;j<3;j++)
      box(x,.835+j*.035,z+.323,.308,.032,.207,['#376b76','#c8d5b2','#f1ebce'][(j+slot)%3],.104*j)
    box(x,.819,z-.128,.301,.008,.418,cream,.083*s)
    box(x,.826,z-.118,.283,.007,.009,'#957257',.083*s)
    box(x+.039,.836,z-.27,.148,.014,.017,navy,.218*s)
  }
}
const pillow=new T.SphereGeometry(1,12,8)
// A low-poly companion to the original photograph bay. No unculled grilles
// or unseen individual fittings in the repeated banks of rooms.
function standardBay(w,slot,inside){
  const shell=w.name
  const b=(x,y,z,W,H,D,c,a=0,m)=>w.box(x,y,z,W,H,D,c,a,m??(
    c===steel?'metal':c===wood||c===dark||c===frame?'wood':
    c==='#b97948'||c==='#aa6b48'?'oak':c===cream?'plaster':'plain'))
  const [sleepSide,sleepZ,sleepTop]=sleeping[slot]
  const blanket=['#9aacc7','#85aeb1','#bf967d','#86a4cd'][slot]
  b(0,.056,-.579,4.486,.025,10.282,'#ffffff',0,floor)
  b(0,3.153,-.59,4.486,.19,10.321,cream)
  for(const s of [-1,1]){
    b(s*2.157,1.573,.68,.153,3.042,7.72,cream)
    b(s*2.071,.142,.674,.038,.146,7.714,'#bb9e83')
    b(s*2.14,1.572,-4.45,.187,3.05,2.582,cream)
    w.hit(s*2.14,1.572,-4.45,.187,3.05,2.582)
    for(const z of [4.55,-3.155]){
      const front=z>0
      b(s*1.447,1.582,z,1.583,3.079,.143,cream)
      w.hit(s*1.447,1.582,z,1.583,3.079,.143)
      b(s*.664,1.177,z,.069,2.224,.181,frame)
      if(front){
        b(s*1.448,1.589,4.638,1.569,3.074,.039,'#b76848')
        b(s*1.448,1.883,4.669,1.173,1.312,.055,ink)
        for(const a of [-1,1])b(s*1.448+a*.267,1.883,4.704,.481,1.2,.019,'#68909f')
      }else{
        b(s*1.407,1.725,-3.237,1.127,1.458,.043,'#437486')
        for(let k=-3;k<=3;k++)b(s*1.414+k*.16,1.72,-3.023+.038*(k%2),.163,1.6,.051,k%2?'#a5bdd4':'#8ea5b9')
        b(s*1.414,2.529,-3.023,1.219,.035,.052,steel)
      }
    }
    const z=s>0?4.55:-3.155
    b(0,2.665,z,1.345,.832,.146,cream)
    b(0,2.238,z,1.38,.082,.188,frame)
    b(0,2.511,z-.081*s,1.277,.421,.04,'#61767c')
    b(0,2.507,z-.103*s,1.292,.036,.046,frame)
    w.at(-s*.629,z-s*.654,-.059,()=>{
      w.wall(0,1.129,0,.069,2.119,1.21,'#894833')
      b(.041*s,1.149,0,.018,1.738,.949,'#a8603e')
      b(s*.116,1.104,-.476*s,.182,.044,.047,steel)
    })
    w.group(inside)
    const a=s>0?-1.33:1.676
    b(0,3.01,a,.233,.083,1.64,steel)
    b(0,2.963,a,.193,.023,1.572,'#fffee7',0,'light')
    w.cyl(0,2.863,a-.271,.066,.108,.237,'#779f94',7)
    for(let k=0;k<3;k++){
      const t=2*pi*k/3
      b(.184*Math.cos(t),2.758,a-.271-.184*Math.sin(t),.261,.022,.118,'#76b9aa',t)
    }
    w.group(shell)
  }
  b(0,2.766,-2.862,1.174,.334,.312,'#f9f7ed')
  b(0,2.684,-2.692,1.095,.073,.033,'#475553')
  b(0,2.711,4.694,1.6,.493,.146,'#365b5e')
  b(0,2.712,4.777,1.237,.064,.025,'#e2e6d2')
  w.group(inside)
  // Three timber bunk beds with chrome canopy rails and two 0.967 x 1.937 m mattresses each.
  for(const [side,z] of [[-1,-1.843],[1,-1.843],[-1,.487]]){
    w.at(side*1.532,z,0,()=>{
      w.hit(0,1.038,0,1.025,1.974,2.066)
      for(const s of [-1,1]){
        for(const k of [-1,1]){
          b(.468*k,1.069,.994*s,.08,2.017,.083,wood)
          b(.453*k,2.348,.994*s,.028,.637,.028,steel)
        }
        b(0,2.666,.994*s,.936,.028,.028,steel)
      }
      for(const upper of [0,1]){
        const y=.322+1.205*upper
        b(0,y,0,.99,.141,2.036,dark)
        b(0,y+.125,0,.967,.104,1.937,'#ffffff',0,quilt)
        w.add(pillow,0,y+.226,-.689,.318,.069,.198,'#eef1e4',0,'fabric')
        // Fasteners and the binding below the mattress.
        b(-side*.487,y+.098,0,.019,.021,1.927,'#8b99b2',0,'fabric')
        for(const end of [-1,1])
          w.beam(-side*.506,y-.01,end*.992,-side*.517,y-.01,end*.992,.014,'#c1b9ac',8,'steel')
        if(sleepSide!==side||sleepZ!==z||sleepTop!==upper){
          b(0,y+.234,.546,.804,.114,.494,blanket,0,'fabric')
          b(0,y+.266,.306,.754,.035,.064,'#eee0c8',0,'fabric')
        }
        for(const s of [-1,1]){
          b(0,y+.184,s*.999,.918,.186,.054,wood)
          b(0,y+.327,s*.999,.485,.186,.05,'#aa6b48')
        }
      }
      b(-side*.482,1.901,-.319,.05,.148,1.298,wood)
      b(-side*.483,1.832,.305,.055,.435,.071,wood)
      for(const s of [-1,1])b(-side*.513,1.106,.598+s*.182,.061,1.229,.058,'#b97948')
      for(let j=0;j<5;j++)b(-side*.513,.546+.248*j,.598,.063,.048,.351,wood)
    })
  }
  w.wall(1.792,1.015,.823,.532,1.803,2.677,'#548699')
  for(let k=0;k<6;k++){
    const z=.823+(k-2.5)*.441
    b(1.513,1.026,z,.038,1.688,.424,k%2?'#96c2d1':'#89b7c5',0,'paint')
    b(1.487,1.012,z+.103,.036,.089,.043,'#425866',0,'metal')
    b(1.486,1.766,z,.029,.062,.097,'#eee5c2')
    b(1.486,.349,z,.019,.053,.127,'#6593a7')
  }
  w.group(shell)
  w.wall(0,.572,-5.704,4.484,1.05,.154,'#f3e5da')
  w.hit(0,1.991,-5.704,4.488,1.829,.114)
  b(0,1.407,-5.671,4.482,.063,.066,steel)
  for(const x of [-1.945,0,1.945])b(x,1.241,-5.671,.041,.31,.045,steel)
  w.group(inside)
  w.wall(-1.776,.498,-4.685,.534,.887,1.383,'#dad6c8')
  b(-1.769,.939,-4.685,.603,.101,1.442,cream)
  b(-1.764,.992,-4.685,.437,.012,1.26,'#9cb3bc')
  for(const s of [-1,1])b(-1.91,1.208,-4.675+s*.378,.324,.044,.052,steel)
  w.cyl(1.751,.261,-5.09,.176,.131,.382,'#87a5bc',8)
  w.group(shell)
}

// One shared return stair per building. The central guard ends before the
// rear landing so both players and the residents can turn on the flat.
function stairCore(w){
  const box=(...a)=>w.box(...a)
  const span=pitch-.133
  w.wall(0,11.61,-5.692,pitch,23.27,.164,cream,0,'tiles')
  for(const s of [-1,1])w.wall(s*2.19,11.6,-.56,.116,23.29,10.27,cream,0,'tiles')
  w.hit(0,11.52,(start+end)/2,.096,23.22,run)
  for(let j=0;j<7;j++){
    const y=foot(j),top=y+rise
    const d=6.79-start
    box(0,y-.108,start+d*.5,pitch,.216,d,'#d5d0c4',0,'stone')
    w.hit(0,y-.113,start+d*.5,pitch,.205,d)
    for(const s of [-1,1]){
      box(s*2.107,y+.198,3.231,.047,.359,2.613,'#8a9da1')
      w.at(2.087*s,3.345,-s*H,()=>{
        box(0,y+1.702,.013,.835,.887,.038,navy)
        w.sign((j+1)+' F',0,y+1.719,.04,.651,.419,'#eff4f1')
      })
    }
    const glass=y+1.69
    box(0,glass,-5.795,3.757,1.941,.09,'#4a7987',0,'glass')
    box(0,glass,-5.595,3.776,1.986,.055,'#92b7be',0,'glass')
    for(const f of [-1,1]){
      for(let k=-1;k<=1;k++)box(k*1.063,glass,-5.704+.151*f,.052,2.008,.051,trim)
      box(0,glass+.411,-5.704+.148*f,3.777,.058,.049,trim)
    }
    box(0,y+2.88,3.17,1.426,.067,.235,'#fffdea',0,'light')
    if(j===6)continue
    const mid=y+rise/2
    box(0,mid-.107,(end-5.661)/2,span,.214,5.661+end,'#d2c7b2',0,'stone')
    w.hit(0,mid-.114,(end-5.661)/2,span,.193,5.661+end)
    box(0,mid+1.204,-5.487,1.517,.057,.207,'#fffde2',0,'light')
    for(const side of [-1,1]){
      const hi=t=>side<0?y+t*(rise*.5):top-t*(rise*.5)
      for(let k=0;k<11;k++){
        const v=start-run*(k+.5)/11,h=hi((k+.5)/11)
        box(side*1.073,h-.106,v,2.1,.213,run/11+.002,'#c1b9aa',0,'granite')
        box(side*1.073,h+.003,v-side*.136,2.085,.007,.037,trim)
      }
      for(const u of [side*.061,side*2.023])
        tube(w,u,hi(0)+.952,start,u,mid+.952,end,.04,'#6b4331')
      for(let k=0;k<=8;k++){
        const v=start-run*k/8,y0=hi(k/8)
        box(side*.061,y0+.441,v,.035,1.008,.035,steel)
        if(k%4===0)box(side*2.076,y0+.902,v,.151,.063,.043,steel)
      }
    }
  }
  for(const s of [-1,1]){
    const x=s*1.063,y=foot(s<0?6:0)
    w.wall(x,y+.501,start+.045,2.032,1.002,.115,cream,0,'tiles')
    box(x,y+1.052,start+.043,2.079,.071,.162,wood)
  }
  box(0,23.002,-.648,pitch,.157,10.26,cream)
}

function shell(w,hall){
  w.group('自华园 · '+hall.name)
  w.at(140,hall.z,hall.s>0?0:pi,()=>{
    const box=(...a)=>w.box(...a)
    const W=83.3
    box(0,.015,0,85.9,.059,15.5,'#dfd7ca',0,'stone')
    stairCore(w)
    for(const s of [-1,1]){
      // Utility cores at the two closed ends of the gallery.
      w.wall(s*39.907,11.604,-.602,3.468,23.276,10.352,cream,0,'tiles')
      w.wall(s*41.569,11.7,.439,.736,23.457,12.601,cream,0,'tiles')
      box(s*41.957,11.3,0,.162,18.45,1.8,'#c17756')
      w.sign('自华园',s*42.066,10,0,6.8,1.65,cream,ink,s*H)
      for(let i=0;i<=8;i++){
        const x=s*(i+.5)*pitch
        box(x,11.57,-.516,.094,23.12,10.182,cream,0,'tiles')
        box(x,11.57,4.636,.141,23.12,.256,'#e8dbc8')
        box(x,11.55,-5.699,.235,23.05,.244,cream,0,'tiles')
        if(i%2===0){
          w.wall(x,11.557,6.537,.294,23.114,.38,cream,0,'tiles')
          box(x,11.558,6.727,.162,23.094,.037,'#b46e51')
        }
      }
    }
    for(let j=0;j<7;j++){
      const y=foot(j)
      for(const s of [-1,1]){
        box(s*39.816,y+1.757,4.613,2.326,1.568,.109,'#425766')
        for(let i=0;i<10;i++)box(s*39.816,y+1.079+i*.15,4.687,2.326,.079,.156,'#9f765b')
        const a=(W+pitch)/4,d=(W-pitch)/2
        box(s*a,y-.094,5.686,d,.188,2.231,'#ede1cc',0,'stone')
        w.hit(s*a,y-.106,5.686,d,.189,2.231)
      }
      for(let i=-8;i<=8;i++)if(i){
        const x=i*pitch
        box(x,y+3.181,-.519,pitch-.018,.223,10.238,'#dedad1')
        if(j>0)box(x,y-.116,-.535,pitch-.027,.214,10.189,cream)
        box(x,y+2.965,5.51,1.47,.059,.181,'#fff3cb',0,'light')
      }
      if(j>0){
        w.wall(0,y+.514,6.638,W,1.058,.194,cream,0,'tiles')
        box(0,y+1.087,6.643,W,.091,.252,'#a59180')
        box(0,y-.122,6.704,W,.18,.171,'#ae674b')
      }
      box(0,y-.068,-5.687,W,.235,.47,cream,0,'tiles')
    }
    w.sign('学 会 做 人',hall.s*25,7.13,6.802,10,.836,ink,'transparent')
    w.sign('LEARNING TO BE',hall.s*25,3.889,6.802,10,.823,ink,'transparent')
    for(const y of [3.91,7.17])box(hall.s*25,y,6.779,10.217,.947,.027,cream)
    box(0,23.174,.422,83.93,.395,13.165,cream)
    for(let k=-1;k<=1;k++){
      const z=k*3.75+.42
      w.tilt(0,24.068,z,77,.135,3.49,'#43586b',.3,0,'metal')
      for(let i=-8;i<=8;i++)w.tilt(i*4.78,24.16,z,.075,.046,3.49,steel,.3)
      for(const s of [-1,1])box(0,23.659,z-1.19*s,76.416,s>0?1.229:.514,.146,'#5b696b')
    }
  })
}

// Three.js and Unity both share the meshes of a four-room bank. Colliders,
// unlike render meshes, are stored in absolute world coordinates.
export function residences(w){
  const previous=w.name,expand=w.expand
  textures(w)
  const bank=(rich)=>{
    const name='自华园 · '+(rich?'首层样间组':'四间标准宿舍')
    const inside=name+' · 内饰'
    const begin=w.obstacles.length
    w.group(name)
    for(let k=0;k<4;k++)w.at((k-1.5)*pitch,0,0,()=>{
      if(rich&&k===1)dormSample(w,inside)
      else standardBay(w,k,inside)
      w.group(inside)
      writingArea(w,k)
      w.group(name)
      w.hit(0,-.052,-.58,pitch,.219,10.275)
      for(const s of [-1,1])w.hit(s*2.145,1.602,.685,.143,3.111,7.738)
    })
    return {name,inside,blocks:w.obstacles.splice(begin)}
  }
  const normal=bank(false),hero=bank(true),banks=[]
  for(const hall of halls){
    shell(w,hall)
    const s=hall.s
    for(let j=0;j<7;j++)for(const q of [-6.5,-2.5,2.5,6.5]){
      const source=s===1&&j===0&&q===-6.5?hero:normal
      const x=140+s*q*pitch,y=rise*j,z=hall.z
      const name='自华园 · '+hall.name+' · '+(j+1)+'F · '+(q*s<0?'西':'东')+(Math.abs(q)>4?'端':'区')
      banks.push({source,x,y,z,s,name})
      for(const b of source.blocks)w.obstacles.push({...b,
        x:x+s*b.x,z:z+s*b.z,lo:y+b.lo,hi:y+b.hi,c:s*b.c,s:s*b.s})
    }
  }
  w.expand=model=>{
    if(expand)expand(model)
    for(const source of [normal,hero]){
      source.mesh=model.getObjectByName(source.name)
      source.furniture=model.getObjectByName(source.inside)
      model.remove(source.mesh,source.furniture)
    }
    for(const {source,x,y,z,s,name} of banks){
      const row=source.mesh.clone()
      row.position.set(x,y,z);row.rotation.y=s<0?pi:0;row.name=name
      const fittings=source.furniture.clone()
      fittings.position.copy(row.position)
      fittings.rotation.copy(row.rotation)
      fittings.name=name+' · 内饰'
      model.add(row,fittings)
    }
  }
  w.group(previous)
}

