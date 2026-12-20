import {cut} from './plan.js'
import {panel} from './rounded.js'
import * as T from 'three'

const pi=Math.PI, sin=Math.sin, cos=Math.cos, TAU=2*pi
const plane=new T.PlaneGeometry(), unit=new T.BoxGeometry()
const mat='教室 · 印刷与织物', ivory='#f5f0df', graphite='#292d31', grey='#999d9d', paper='#fffef1'
const luminous='教室 · 灯片与投影'
const covers=['#246b82','#345e92','#33816c','#b44439','#c38e38','#514368','#539890']
const cache=new Map()
function cached(key,fn){if(!cache.has(key))cache.set(key,fn());return cache.get(key)}

// These are thin, upward-facing decals like the painted floor markings.
// Baking the four falloffs once keeps them in one non-shadow-casting batch.
const contactKey='label:课室贴地阴影',up=new T.Quaternion().setFromEuler(new T.Euler(-pi/2,0,0))
export function contact(w,x,y,z,width,depth,style=0,a=0){
  if(!w.materials[contactKey]){
    const data=new Uint8Array(256*256*4)
    for(let j=0;j<256;j++)for(let i=0;i<256;i++){
      const k=4*(256*j+i),u=Math.abs(((i%128)+.5)/64-1),v=Math.abs(((j%128)+.5)/64-1)
      const mode=(i>>7)+2*(j>>7)
      const edge=mode===2?Math.hypot(u,v):Math.pow(u**6+v**6,1/6)
      const t=Math.min(1,Math.max(0,(1-edge)/[1,.49,.65,.31][mode]))
      data[k]=data[k+1]=data[k+2]=255
      data[k+3]=Math.round([50,82,88,99][mode]*t*t*(3-2*t))
    }
    const map=new T.DataTexture(data,256,256)
    map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
    map.generateMipmaps=true;map.needsUpdate=true
    w.materials[contactKey]=new T.MeshBasicMaterial({name:'课室贴地阴影',map,color:0x251e20,transparent:true,depthWrite:false})
  }
  w.add(plane,x,y+.0008,z,width,depth,1,'white',a,contactKey,up,{x:(style%2)*.5+.004,y:(style>>1)*.5+.004,w:.492,h:.492})
}

// The room atlas is reused by every floor. Small repeated details like fan wire
// and fluorescent reflectors stay crisp without thousands of separate tubes.
function prepare(w){
  if(w.materials[mat])return
  let seed=235
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const canvas=document.createElement('canvas');canvas.width=canvas.height=2048
  const c=canvas.getContext('2d')
  const rect=(x,y,W,H,col)=>{c.fillStyle=col;c.fillRect(x,y,W,H)}
  const text=(s,x,y,size,col,font='KaiTi,serif',limit=1900)=>{
    c.fillStyle=col;c.font=size+'px '+font;c.fillText(s,x,y,limit)
  }
  function shape(d,fill,stroke,l=2){
    const p=new Path2D(d)
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=l;c.stroke(p)}
  }
  // Worksheet, class calendar, and the small rules poster around the column.
  for(let i=0;i<3;i++){
    c.save();c.translate(1028+340*i,548)
    rect(0,0,335,520,'#fffef0')
    text(['数学练习  ·  函数','语文  ·  随堂练习','中学生守则'][i],39,49,30,'#27333a')
    for(let j=0;j<20;j++){
      if(i===0&&j>=7&&j<=13)continue
      if(i===2&&j%2===1)continue
      text(String(j+1)+'.',12,j*21+83,13,'#263445')
      for(let k=0;k<18+rand()*10;k++)rect(34+k*10,j*21+75,5+rand()*4,6+rand()*2,rand()>.6?'#85847c':'#686560')
    }
    if(i===0){shape('M60 278H276M164 211V351M68 340Q184 76 255 340',null,'#525754',2);text('y = f (x)',209,238,15,'#454953')}
    if(i===2)rect(0,499,335,21,'#007259')
    c.restore()
  }
  // The grille has a transparent centre so its blades stay visible at an angle.
  c.save();c.translate(194,1334);c.strokeStyle='#cfc8ae';c.lineWidth=3
  for(let i=0;i<54;i++){
    c.rotate(TAU/54);c.beginPath();c.moveTo(29,0);c.lineTo(181,0);c.stroke()
  }
  for(let i=0;i<8;i++){
    c.beginPath();c.arc(0,0,34+21*i,0,TAU);c.stroke()
  }
  c.restore()
  for(let i=0;i<36;i++){
    const x=403+i*45
    rect(x,1136,45,110,'#fffada')
    for(let k=0;k<12;k++)rect(x+k,1136,1,110,'rgba(32,37,43,'+(.76-k*.061)+')')
    rect(x,1136,45,12,'#797e77');rect(x,1234,45,12,'#797e77')
    rect(x+13,1187,32,7,'#ffffff')
  }
  for(let i=0;i<1024;i++){
    const wave=TAU*i/1024
    const b=143+32*cos(8*wave)+12*sin(16*wave)+14*sin(3*wave)+7*sin(24*wave)
    rect(i+410,1255,1,270,'rgb('+b+','+(b+19)+','+(b+40)+')')
  }
  for(let i=0;i<270;i+=2)rect(410,1255+i,1024,1,'rgba(50,69,90,.081)')
  for(let y of [1258,1261,1517,1521]){
    rect(410,y,1024,1,'#14244364')
    rect(410,y+1,1024,1,'#ffffffe0')
  }
  c.clearRect(1440,1255,600,268)
  c.save();c.translate(38,0)
  for(let i=0;i<17;i++){
    const a='HUA SHI FU ZHONG'[i]
    if(a)text(a,1454+i*35,1384+56*((i-7.5)/7.5)**2,46,'#fffffa','Georgia,serif')
  }
  c.restore()
  // The spare strip in this atlas fits all book covers, pressed vents,
  // the cup wrap, and a paper-edge texture, even at a desk's eye distance.
  for(let i=0;i<covers.length;i++){
    c.save();c.translate(568+210*i,1540)
    c.beginPath();c.rect(0,0,206,290);c.clip()
    rect(0,0,206,290,covers[i])
    for(let j=0;j<16;j++){
      const h=190+10*sin(j*.4+i)+j*5
      shape('M0 '+h+'q54 -56 102 -14t115 -12',null,'#fffce646',j%4===0?3:1)
    }
    rect(8,0,3,290,'#150e0c53');rect(12,0,1,290,'#fffffc78')
    rect(22,18,156,3,'#faf9f1cb')
    text('普通高中课程',25,42,13,'#fffbea')
    text(['物理','数学','英语','语文','历史','化学','生物学'][i],23,94,44,'#fffbea')
    text('必修  ·  第'+(i%2?'二':'一')+'册',25,122,16,'#fffbea')
    rect(123,257,70,23,'#eee9d9')
    for(let j=0;j<4;j++)rect(128+j*16,261,12,14,'#d3caba')
    c.restore()
  }
  rect(0,1540,558,218,'#dddaca')
  for(let y of [1543,1551,1745,1751]){
    rect(0,y,558,3,'#b6b09f');rect(0,y+3,558,2,'#f7f6ed')
  }
  for(let i=0;i<5;i++)for(let j=0;j<13;j++){
    const x=54+37.5*j,y=1578+35*i
    c.fillStyle='#fff8e8';c.beginPath();c.arc(x,y+2,6,0,TAU);c.fill()
    c.fillStyle='#918d80';c.beginPath();c.arc(x,y,5.5,0,TAU);c.fill()
    c.fillStyle='#474339';c.beginPath();c.arc(x,y,3.5,0,TAU);c.fill()
  }
  rect(0,1764,558,120,'#c62a2d')
  for(let x of [0,279]){
    text('饮用天然水',x+34,1826,36,'#fffdf5')
    text('净含量  550 mL',x+55,1855,16,'#fffdf5')
    for(let j=0;j<13;j++)rect(x+231+3*j,1788,rand()*2+1,77,'#fffdeb')
  }
  for(let j=0;j<4;j++){
    const y=1895+j*36
    rect(0,y,1024,32,j%2?'#f8f2e3':'#f6f2eb')
    for(let x=0;x<1024;x+=84)for(let k=0;k<10;k++)rect(x,y+3+rand()*25,84+rand()*106,.8,'#8f846974')
  }
  c.save();c.translate(1105,1882)
  shape('M20 43Q90 154 194 79Q175 140 104 133Q49 128 20 43Z','#321d16')
  shape('M33 24L114 87L87 90L35 61ZM63 19L137 74L111 76L66 49Z','#321d16')
  shape('M104 28Q134 53 191 38Q181 57 148 59L146 82L136 83Q132 58 104 28Z','#321d16')
  text('华南师范大学附属中学',212,108,66,'#331e18')
  c.restore()
  rect(593,1843,222,138,'#c9c8bf')
  rect(601,1850,206,36,'#213b56')
  text('固定资产标签',622,1876,22,'#f4f4f0')
  for(let j=0;j<40;j++)rect(612+j*4.6,1896,1+rand()*2.8,41,'#27272a')
  text('教学设备    课桌椅',625,1965,17,'#30383c')
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  w.materials[mat]=new T.MeshPhongMaterial({name:mat,vertexColors:true,map,alphaTest:.27,side:T.DoubleSide,shininess:6,specular:0x19191b})
  w.materials[luminous]=new T.MeshBasicMaterial({name:luminous,vertexColors:true,map,side:T.DoubleSide})
}

function patch(w,x,y,z,W,H,X,Y,dX,dY,rx=0,yaw=0,geo=plane,col='#ffffff',material=mat){
  w.add(geo,x,y,z,W,H,1,col,yaw,material,rx?new T.Quaternion().setFromEuler(new T.Euler(rx,0,0)):null, {x:(X+1)/2048,y:1-(Y+dY-1)/2048,w:(dX-2)/2048,h:(dY-2)/2048})
}
// The folds converge at the knot. The lower hem hangs independently of it.
function curtain(w,Y,x,width,open,detailed,short=false){
  const geo=cached(['drape',open,detailed,short].join(':'),()=>{
    const rows=open?[[3.55,1,0],[2.9,.925,.05],[2.08,.57,.115],[1.75,.26,.14],[1.68,.234,.14],[1.56,.316,.11],[short?1.35:.49,short?.5:.74,-.05]]:
      [[3.55,1,0],[2.82,1.02,0],[1.67,1.01,.022],[.6,1.05,.023]]
    const n=detailed?48:24,g=new T.PlaneGeometry(1,1,n,rows.length-1)
    const p=g.attributes.position
    rows.forEach(([h,scale,off],j)=>{
      for(let i=0;i<=n;i++){
        const u=i/n,a=TAU*u,idx=j*(n+1)+i
        const d=.046*scale*cos(8*a)+.013*sin(3*a+j*.17)
        p.setXYZ(idx,(u-.5)*scale+off,h+(j===rows.length-1?.023*sin(8*a):0),d)
      }
    })
    g.computeVertexNormals()
    return g
  })
  patch(w,x,Y,-5.405,width,1,410,1255,1024,270,0,0,geo,open?'#f2f7ff':'#e5ecfb')
  if(open){
    const band=cached('cinch',()=>new T.CylinderGeometry(.141,.139,.072,12))
    w.add(band,x+.14*width,Y+1.711,-5.401,width,1,.48,'#afc0d8',0,'fabric')
    if(detailed){
      const tie=cached('tie',()=>{
        const g=new T.PlaneGeometry(1,1,6,6),p=g.attributes.position
        for(let i=0;i<p.count;i++){
          const u=p.getX(i),v=.5-p.getY(i)
          p.setXYZ(i,u*(.62+.38*v)+.21*v*v,-v+.028*sin(u*7)*v,.021*cos(u*13)+.046*sin(v*3.65)+.017*sin(u*5+v))
        }
        g.computeVertexNormals()
        return g
      })
      const X=x+.14*width
      for(const i of [-1,1])patch(w,X+.041*i,Y+1.695,-5.335,.109,i>0?.242:.17,438,1275,151,238,0,i*.38,tie)
      w.add(cached('knot',()=>new T.SphereGeometry(1,10,7)),X,Y+1.678,-5.308,.063,.049,.053,'#b8c8d9',0,'fabric')
    }
  }
}

function corner(w,x,y,which){
  const n=8,r=.468
  const geo=cached('corner'+which,()=>{
    const xyz=[],idx=[]
    for(let i=0;i<=n;i++){
      const t=pi*.5*i/n
      xyz.push(which*r*cos(t),r*sin(t),0)
      if(i)idx.push(n+1,which>0?i:i-1,which>0?i-1:i)
    }
    xyz.push(which*r,r,0)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(idx);g.computeVertexNormals();return g
  })
  w.add(geo,x,y,-5.723,1,1,1,ivory)
  // The dark curved reveal sits just inside the skim-coat.
  for(let i=0;i<n;i++){
    const t=(i+.5)*pi*.5/n
    w.tilt(x+which*r*cos(t),y+r*sin(t),-5.769,.061,.103,.139,'#332d28',0,which*t)
  }
}

function windows(w,Y,mode,v,front){
  const dark=mode===3?'#26282a':'#382c27',metal='#c9cace',detail=mode>0
  // End the masonry at the diagonal balcony jamb. The projecting sill,
  // guard bar and shelves stop sooner to clear the inward-opening door.
  const wallLength=10-cut,offset=front*cut/2
  w.wall(offset,Y+.49,-6,wallLength,.98,.14,'#f2ebd8',0,'mosaic')
  w.box(offset,Y+3.458,-5.882,wallLength,.886,.376,'#faf8e9',0,'plaster')
  w.box(front*(4.91-3.12)/2,Y+.988,-5.787,4.91+3.12,.085,.417,'#d8c3a8',0,'granite')
  w.box(-front*3.44,Y+.988,-5.98,.64,.085,.18,'#d8c3a8',0,'granite')
  w.cyl(0,Y+1.872,-5.781,.275,.275,3.74,'#fffdf1',detail?18:10,'mosaic')
  if(detail)patch(w,0,Y+2.031,-5.496,.424,.717,1708,548,335,520)
  for(let side of [-1,1]){
    const rear=side===-front,x=side*(rear?1.87:2.49),r=.468
    const W=rear?4.376-cut:4.376,panes=rear?3:4
    for(let s of [-1,1]){
      corner(w,x+s*(W/2-r),Y+3.015-r,s)
      w.box(x+s*W/2,Y+1.764,-5.765,.079,1.61,.158,dark,0,'paint')
    }
    for(let i=1;i<panes;i++){
      const X=x+(i/panes-.5)*W
      w.box(X,Y+2.018,-5.815,.055,2.033,.073,dark,0,'paint')
      if(detail){
        w.box(X,Y+1.744,-5.749,.047,1.294,.064,dark,0,'paint')
        w.box(X-.022,Y+1.744,-5.71,.007,1.294,.016,'#836e56',0,'paint')
      }
    }
    w.box(x,Y+3.015,-5.765,W-2*r+.016,.062,.151,dark,0,'paint')
    w.box(x,Y+2.444,-5.761,W,.095,.149,dark,0,'paint')
    w.box(x,Y+1.056,-5.751,W,.082,.115,dark,0,'paint')
    if(detail){
      w.add(plane,x,Y+1.744,-5.792,W-.06,1.295,1,'#a3c4cf',0,'glazing')
      w.box(x,Y+2.385,-5.687,W,.021,.021,'#856048',0,'paint')
      for(const off of [-.026,.026])w.box(x,Y+1.105,-5.744+off,W,.023,.011,'#877c6f',0,'steel')
    }
    w.box(side*(rear?4.815-cut:4.815),Y+2.03,-5.789,.252,2.144,.16,ivory)
    const bar=side*(rear?1.708:2.49),half=rear?1.388:2.17
    w.beam(bar-half,Y+1.245,-5.514,bar+half,Y+1.245,-5.514,.035,metal,detail?14:8,'steel')
    if(detail)for(let s of [-1,1]){
      const post=bar+s*(half-.043)
      w.beam(post,Y+1.244,-5.782,post,Y+1.244,-5.49,.024,metal,8,'steel')
      w.beam(post,Y+1.244,-5.705,post,Y+1.244,-5.687,.048,metal,12,'steel')
      const X=x+(rear?side*W/6:0)+s*.033
      w.box(X,Y+1.65,-5.719,.031,.179,.044,'#83735f',0,'paint')
      for(let e of [-1,1])w.beam(X,Y+1.65+e*.066,-5.709,X,Y+1.65+e*.066,-5.674,.009,metal,8,'steel')
      w.beam(X,Y+1.576,-5.673,X,Y+1.724,-5.673,.011,metal,8,'steel')
    }
    if(detail){
      // Built-in cubbies beneath each sill, with piles of paper on the ledges.
      const shelves=rear?1:2,width=(2*shelves+1)*.838+.002
      w.box(bar,Y+.461,-5.72,width,.909,.351,'#b68b58',0,'oak')
      w.box(bar,Y+.475,-5.538,width-.106,.754,.016,'#604538')
      for(let j=-shelves;j<=shelves;j++){
        const X=bar+j*.838
        w.box(X-.422,Y+.471,-5.493,.044,.802,.102,'#d4af7f')
        for(let k=0;k<3;k++){
          w.box(X-.203+k*.121,Y+.324,-5.467,.091,.433-.046*k,.123,['#496f7b','#ccbec0','#bdb58c'][(j+k+2)%3])
        }
        if(j%2===0)for(let k=0;k<3;k++)
          w.box(X+.103,Y+.142+.064*k,-5.466,.351,.056,.138,k%2?'#f7f0db':'#c9c1ae',.03*k)
      }
      for(let j of [0,1])for(let k=0;k<3+j;k++){
        const X=bar+(.626+1.372*(j-1))*side
        w.box(X,Y+1.049+.04*k,-5.692,.29,.037,.226,k%2?ivory:'#9aa994',.107*sin(k+j*2))
      }
    }
  }
  if(detail){
    const x=mode===1?3.796:-front*1.87,y=Y+2.738
    w.box(x,y,-5.67,.455,.46,.102,ivory)
    w.beam(x,y,-5.62,x,y,-5.61,.197,'#575756',18)
    if(mode===3){
      for(let i=0;i<4;i++){
        const a=i*pi/2+.37
        w.tilt(x+cos(a)*.11,y+sin(a)*.11,-5.606,.166,.088,.005,'#b0bec1',0,a+.24)
      }
      for(let s of [-1,1])for(let t of [-1,1])w.ball(x+s*.194,y+t*.194,-5.61,.01,.01,.01,grey)
    }
    patch(w,x,y,-5.602,.412,.412,0,1140,388,388)
    w.beam(x,y,-5.604,x,y,-5.58,.051,ivory)
  }
  w.beam(-front*3.105,Y+3.562,-5.433,front*4.77,Y+3.562,-5.433,.023,metal,6,'metal')
  curtain(w,Y,-front*2.7,.76,true,detail,true)
  curtain(w,Y,-.838,.864,true,detail,true)
  curtain(w,Y,.838,.865,true,detail,true)
  if(front<0)curtain(w,Y,-3.72,.97,true,detail,mode===2)
  else curtain(w,Y,mode===1?2.312:3.56,mode===1?1.933:1.144,mode>=2||mode===0&&v%3!==0,detail,true)
}

function fan(w,x,Y,z,dir,detail){
  const tilt=-.237,rot=new T.Quaternion().setFromEuler(new T.Euler(tilt,0,0))
  const rim=cached('fan',()=>new T.CylinderGeometry(.327,.327,.082,detail?24:16,1,true))
  w.at(x,z,dir,()=>{
    w.cyl(0,Y+3.625,0,.091,.076,.232,'#e1dcc9',8)
    w.cyl(0,Y+3.5,0,.119,.092,.128,'#c8c1ac',8)
    w.add(rim,0,Y+3.39,.037,1,1,1,'#d9d4c6',0,'plain',rot)
    for(let i=0;i<3;i++){
      const a=i*TAU/3+.23
      const q=rot.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),a))
      w.add(unit,.164*cos(a),Y+3.391-.038*sin(a),.037-.158*sin(a),.268,.02,.097,'#cdc5a8',0,'plain',q)
    }
    patch(w,0,Y+3.339,.051,.704,.704,0,1140,388,388,pi/2+tilt)
    w.cyl(0,Y+3.348,.046,.081,.062,.067,ivory,8)
    if(detail){
      for(let i of [-1,1])w.beam(i*.086,Y+3.55,0,i*.246,Y+3.426,.022,.007,'#a3a493',5)
      w.cyl(0,Y+3.306,.046,.039,.036,.013,'#9b957f',8)
    }
  })
}
function fixture(w,x,y,z,length,side,detail){
  w.at(x,z,side?pi/2:0,()=>{
    w.box(0,y,0,length,.105,.231,ivory)
    patch(w,0,y-.054,0,length-.023,.203,403,1136,1620,110,pi/2,0,plane,'#ffffff',luminous)
    for(const offset of [-.054,.054])w.box(0,y-.06,offset,length-.096,.009,.055,'#fff9e6',0,'light')
    for(const s of [-1,1]){
      w.box(s*length*.368,y+.22,0,.009,.413,.009,grey)
      if(detail)w.box(0,y-.043,s*.114,length,.041,.012,'#c0baac')
    }
  })
}

export function classroom(w,Y,mode,v,front){
  prepare(w)
  const detailed=mode>0
  windows(w,Y,mode,v,front)
  w.box(0,Y+3.567,-1.764,.322,.371,8.28,'#f6f3ea',0,'plaster')
  for(let s of [-1,1]){
    for(let z of [-4.39,-1.4,.638])fixture(w,s*2.314,Y+3.291,z,4.17,false,detailed)
    for(let z of [-3.136,-.626])fan(w,s*2.47,Y,z,s>0?.25:.25+pi,detailed)
    const z=-1.8+s*2.127
    w.box(-front*4.371,Y+3.528,z,.705,.346,1.965,'#dddcd1')
    w.box(-front*4.006,Y+3.553,z,.036,.162,1.827,'#434243')
    w.box(-front*4.348,Y+3.338,z,.568,.038,1.82,'#9d9b90')
    if(detailed)for(let j=-9;j<=9;j++)w.box(-front*3.982,Y+3.54,z+.093*j,.028,.16,.014,ivory)
  }
  for(let j=-1;j<=1;j++)fixture(w,front*4.132,Y+3.019,-1.8+1.738*j,1.697,true,detailed)
}

// The filmed room number is unknown. Only the east 404 kit receives the
// after-school arrangement; all other floors continue sharing the seated kit.
export function afterSchool(w,Y,front){
  const enamel='#f4f4ec',rubber='#222428',edge='#9c582c',base=Y+.014
  const woods=['#ee9338','#f6a13b','#ed862c','#ee9632']
  const box=(x,y,z,a,b,c,col,mat='plain')=>w.box(x,base+y,z,a,b,c,col,0,mat)
  const rod=(x,y,z,X,h,Z,r,color=enamel)=>w.beam(x,base+y,z,X,base+h,Z,r,color,7)
  // The thin floor finish follows the same clipped corner as the room.
  const back=-front
  const floor=cached('afterSchoolFloor'+back,()=>{
    const outline=new T.Shape()
    outline.moveTo(-back*4.861,-2.1865)
    outline.lineTo(back*4.861,-2.1865)
    outline.lineTo(back*4.861,4.899)
    outline.lineTo(back*3.9275,5.8325)
    outline.lineTo(-back*4.861,5.8325)
    outline.closePath()
    return new T.ExtrudeGeometry(outline,{depth:.014,bevelEnabled:false}).rotateX(-pi/2)
  })
  w.add(floor,0,Y,0,1,1,1,'#8bcac2',0,'runner')
  function desk(i,stacked){
    const wood=woods[i%4]
    contact(w,0,base,0,.84,1.07)
    panel(w,0,base+.757,0,.514,.061,.766,wood,.027)
    box(0,.722,0,.497,.012,.747,edge)
    // Recessed book shelf and two enamel T supports.
    box(-.214,.609,0,.036,.198,.707,'#d0d4cb')
    box(.003,.521,0,.441,.031,.706,'#dfe3da')
    box(.005,.549,0,.391,.013,.651,'#8b8075')
    if(i%3===1)box(.051,.565,0,.346,.024,.409,'#f7f1d8')
    for(let s of [-1,1]){
      box(.006,.614,s*.344,.468,.179,.023,enamel)
      box(0,.277,s*.293,.067,.471,.049,'#dadfd8')
      box(0,.414,s*.293,.077,.243,.056,enamel)
      box(0,.04,s*.293,.433,.045,.049,enamel)
      for(let t of [-1,1]){
        box(t*.193,.032,s*.293,.064,.061,.052,rubber,'rubber')
        contact(w,t*.193,base,s*.293,.113,.097,1)
      }
    }
    box(-.056,.372,0,.026,.174,.601,'#e1e1d4')
    w.hit(stacked?.035:0,base+(stacked?.638:.39),0,stacked?.602:.511,stacked?1.276:.78,.761)
    if(!stacked)return
    // Seat face rests on the desktop. Its back hangs over the open side,
    // clear of the shelf. The four splayed legs terminate in black ferrules.
    w.at(.115,.039*sin(i*3.711),.074*sin(i*7.34),()=>{
      panel(w,0,base+.805,0,.366,.035,.411,wood,.031)
      box(0,.826,0,.354,.009,.395,edge)
      box(0,.842,0,.274,.024,.282,'#cdd4d1')
      panel(w,.218,base+.529,0,.179,.034,.413,wood,.023,'oak',true)
      for(let s of [-1,1]){
        box(0,.856,s*.148,.324,.032,.034,enamel)
        rod(.162,.856,s*.148,.204,.762,s*.157,.017)
        rod(.204,.762,s*.157,.242,.469,s*.157,.017)
        for(let h of [.481,.575])rod(.233,h,s*.152,.247,h,s*.152,.009,grey)
        for(let t of [-1,1]){
          const u=.137*t,v=.147*s,a=.179*t,b=.171*s
          rod(u,.851,v,a,1.249,b,.0177)
          rod(a-.003*t,1.219,b-.002*s,a+.002*t,1.277,b+.001*s,.021,rubber)
        }
        rod(.153*s,1.011,-.156,.153*s,1.011,.156,.012)
      }
      rod(-.153,1.011,0,.153,1.011,0,.011)
    })
  }
  for(let i=0;i<7;i++)for(let j=0;j<6;j++){
    w.at(-front*(-2.50+i*.828),-4.73+j*.94+(j>=3?.81:0),front>0?pi:0,()=>desk(i*6+j,true))
  }
  // Spare desks against the back board, set to either side of the plant stand.
  const spares=front>0?[-3.465,-1.175,-.37]:[-3.465,-2.66,-.37]
  for(let z of spares)w.at(back*4.514,z,front>0?0:pi,()=>desk(1,false))
  // Keep the cleaning kit beside the last spare desk, away from the balcony.
  for(let k=0;k<3;k++)w.box(back*4.484,base+.797+.017*k,spares[2]+.009,.236,.019,.322,k===1?'#488a88':'#85b6b2',.074*k)
  w.cyl(back*4.534,base+.183,.311,.198,.145,.354,'#337e9c',16)
  w.cyl(back*4.534,base+.361,.311,.213,.208,.026,'#5ba8bb',16)
  w.cyl(back*4.534,base+.375,.311,.181,.181,.007,'#20516a',16)
  rod(back*4.534,.364,.311,back*4.72,1.554,.533,.017,grey)
  rod(back*4.708,1.483,.520,back*4.735,1.663,.553,.024,'#20516a')
  w.hit(back*4.534,base+.187,.311,.391,.372,.391)
}

function coat(w,x,y,z,id){
  const g=cached('coat',()=>{
    const widths=[.197,.221,.231,.224,.234,.219,.152],heights=[.314,.36,.531,.649,.788,.883,.929]
    const p=[],idx=[],n=16
    for(let j=0;j<heights.length;j++)for(let i=0;i<n;i++){
      const a=i*TAU/n,k=j*n+i,l=j*n+(i+1)%n
      const shape=t=>Math.sign(t)*Math.pow(Math.abs(t),.52)
      const slack=1-j/6,fold=slack*(.019*sin(6*a+.37*j)+.012*sin(5*a-.56*j))
      p.push((.074+fold)*shape(cos(a))+.022*slack,
        heights[j]+.021*cos(4*a+.21*j)*slack-.011*sin(a*3),widths[j]*shape(sin(a)))
      if(j<6)idx.push(k,k+n,l,l,k+n,l+n)
    }
    for(let i=1;i<n-1;i++)idx.push(n*6,n*6+i+1,n*6+i)
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(idx);geo.computeVertexNormals()
    return geo
  })
  const blue=id%2?'#124d9e':'#134893'
  w.add(g,x+.69,y,z,1,1,1,blue,0,'fabric')
  patch(w,x+.778,y+.828,z,.338,.105,1440,1255,600,268,0,pi/2)
  // Fold the sleeve over the seat's upper corner, then let it taper
  // towards the cuff. The blue, white and green bands follow the same cut.
  for(let s of [-1,1]){
    const curve=[[.898,.183,.027],[.85,.216,.069],[.801,.239,.071],[.742,.249,.067],[.686,.251,.066],
      [.628,.254,.058],[.602,.252,.065],[.532,.246,.056],[.444,.225,.049],[.403,.22,.042]]
    for(const [first,last,colour] of [[0,2,blue],[2,3,paper],[3,4,'#28825c'],[4,9,blue]]){
      const sleeve=cached('sleeve'+s+'/'+first,()=>{
        const p=[],idx=[],n=8
        for(let j=first;j<=last;j++)for(let i=0;i<n;i++){
          const [h,u,r]=curve[j],a=i*TAU/n,k=(j-first)*n+i,l=(j-first)*n+(i+1)%n
          const radius=r*(1+.112*cos(3*a-.72*j))
          p.push(.67+.061*sin(.18*j)+radius*cos(a),h+.015*sin(a+.55*j),s*u+.84*radius*sin(a))
          if(j<last)idx.push(k,l,k+n,l,l+n,k+n)
        }
        const geo=new T.BufferGeometry()
        geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(idx);geo.computeVertexNormals()
        return geo
      })
      w.add(sleeve,x,y,z,1,1,1,colour,0,'fabric')
    }
  }
}

function bag(w,x,y,z){
  const c='#1d2e46'
  panel(w,x+.786,y+.585,z,.422,.159,.327,c,.073,'fabric',true)
  panel(w,x+.877,y+.518,z,.184,.066,.31,'#304462',.04,'fabric',true)
  w.box(x+.913,y+.56,z,.009,.012,.282,'#132031',0,'rubber')
  w.box(x+.917,y+.538,z+.092,.013,.037,.017,'#d09f48',0,'steel')
  for(let s of [-1,1])w.beam(x+.756,y+.773,z+s*.122,x+.68,y+.915,z+s*.066,.018,c,5,'fabric')
  w.box(x+.681,y+.914,z,.027,.032,.157,c)
  w.box(x+.869,y+.71,z,.01,.05,.067,'#ce9b61')
}

function flask(w,x,y,z,id){
  // Separate rolled rim, satin shell and cap. Vary thermos and water-bottle
  // profiles without placing transparent geometry in every row of desks.
  const red=id%4===2
  contact(w,x,y,z,.132,.132,2)
  const colour=red?'#c2d6d9':['#86bec3','#243239','#b5cf9f','#476577','#dfb496'][id%5]
  const body=cached('flask'+red,()=>{
    const profile=red?[[.03,0],[.042,.004],[.045,.01],[.045,.035],[.042,.04],[.045,.046],[.045,.154],[.042,.16],[.045,.166],[.044,.178],[.038,.19],[.021,.207],[.018,.214],[.018,.226]]:
      [[.035,0],[.044,.006],[.045,.012],[.045,.188],[.043,.197],[.043,.204]]
    return new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),16)
  })
  w.add(body,x,y,z,1,1,1,colour,0,'paint')
  if(red){
    const label=cached('water label',()=>new T.CylinderGeometry(.046,.046,.057,16,1,true))
    patch(w,x,y+.098,z,1,1,0,1764,558,120,0,id*.79,label)
    w.cyl(x,y+.217,z,.022,.023,.009,'#e5ddc7',16,'paint')
    w.cyl(x,y+.235,z,.021,.021,.027,'#b12227',16,'rubber')
  }else{
    w.cyl(x,y+.203,z,.044,.045,.013,'#c5c5c4',16,'metal')
    w.cyl(x,y+.229,z,.042,.044,.042,id%5===1?'#303437':ivory,16,'paint')
    w.cyl(x,y+.251,z,.034,.04,.004,colour,16,'paint')
  }
}

export function supplies(w,x,y,z,id,mode){
  const c=covers[id%7],side=id%2?-1:1
  if(mode){
    const rivet=cached('rivet',()=>new T.CircleGeometry(.009,8))
    contact(w,x+.13,y,z,1.26,1.104)
    for(let s of [-1,1]){
      contact(w,x,y,z+.297*s,.573,.139,1)
      contact(w,x+.402,y,z+.16*s,.485,.141,1)
      for(let t of [-1,1]){
        w.box(x+t*.186,y+.036,z+.297*s,.074,.069,.057,graphite,0,'rubber')
        w.box(x+.402+t*.155,y+.035,z+.16*s,.063,.068,.05,graphite,0,'rubber')
        w.add(rivet,x+.574,y+.784+.064*t,z+.16*s,1,1,1,'#bdbbb1',pi/2,'steel')
      }
      w.box(x,y+.431,z+.297*s,.065,.216,.061,'#e5e1d8',0,'paint')
      w.box(x+.538,y+.415,z+.173*s,.031,.371,.032,'#cccbbf',0,'paint')
      w.box(x+.224,y+.748,z+s*.289,.044,.022,.071,'#704529',0,'wood')
      patch(w,x+.15,y+.62,z+s*.356,.088,.052,593,1843,222,138,0,s>0?0:pi)
    }
    // Stamp the vent pattern into one sheet rather than placing cuboids
    // for individual holes. This leaves room for real hardware elsewhere.
    w.box(x-.193,y+.363,z,.027,.271,.614,'#d5d1bd',0,'paint')
    patch(w,x-.208,y+.37,z,.6,.234,0,1540,558,218,0,-pi/2)
    w.box(x+.539,y+.354,z,.026,.173,.299,'#e5e0d2',0,'paint')
    patch(w,x+.574,y+.78,z,.276,.049,1105,1882,905,153,0,pi/2)
    if(id%5===1||id%7===0)coat(w,x-.169,y,z,id)
    else if(id%5===3)bag(w,x-.213,y,z)
    if(id%4===1){
      w.box(x,y+.364,z+.38*side,.39,.518,.114,'#202735',0,'fabric')
      for(let i=0;i<4;i++){
        w.box(x-.02,y+.531-.062*i,z+.438*side,.312,.036,.021,i===1?c:ivory)
      }
    }
    if(id%8===3)return
    // A5 stacks at either rear corner leave the middle clear for the
    // animated notebook and the forearms of the student writing at it.
    const count=id%5===0?5:id%3
    let H=y+.789
    for(let k=0;k<count;k++){
      const a=.095*sin(id*3.2+k*2),book=(id+k)%7,t=.016+.004*(book%4)
      w.at(x-.091,z-.29*side,a,()=>{
        if(!k)contact(w,0,y+.7885,0,.292,.222,1)
        w.box(0,H+t*.5,0,.214,t,.15,paper)
        w.box(0,H+t+.002,0,.22,.004,.156,covers[book])
        w.box(0,H+t*.5,-.076,.22,t,.006,covers[book])
        if(k===count-1)patch(w,0,H+t+.0046,0,.156,.22,568+book*210,1540,206,290,-pi/2,pi/2)
        for(const s of [-1,1])patch(w,.108*s,H+t*.5,0,.15,t,0,1895+(book%4)*36,1024,32,0,s*pi/2)
      })
      H+=t+.004
    }
    if(id%4!==0){
      w.at(x+.016,z+.071*side,pi/2+.14*sin(id),()=>{
        w.box(0,y+.792,0,.274,.007,.375,'#e9e8d3',-.082)
        patch(w,0,y+.799,0,.255,.371,1028+(id%2)*340,548,335,520,-pi/2)
        if(id%3){
          w.beam(.036,y+.805,.191,.112,y+.805,.049,.006,c,7,'paint')
          w.beam(.036,y+.805,.191,.031,y+.805,.201,.004,'#b7bdbe',7,'steel')
          w.beam(.095,y+.805,.081,.115,y+.805,.044,.007,graphite,7,'rubber')
        }
      })
    }
    if(id%3!==1)flask(w,x-.126,y+.789,z+.283*side,id)
  }else{
    if(id%6===2){
      w.cyl(x-.074,y+.904,z-.293,.042,.043,.224,'#49888e',6)
      w.cyl(x-.074,y+1.027,z-.293,.043,.043,.044,ivory,6)
    }
    if(id%3===0)patch(w,x+.023,y+.792,z+.222,.227,.316,1028,548,335,520,-pi/2,pi/2)
  }
}
