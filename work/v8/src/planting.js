import * as T from 'three'
import {leaflet,barkMaps,stemProfile} from './plantSurfaces.js'
import {sheet,hasSheet} from './surfaceLibrary.js'
export {hedgeTexture} from './plantSurfaces.js'

// The individual leaflets, veins and stemlets are packed on one alpha-tested
// atlas so each planting area can be drawn as a single mesh. All the samples
// below are independent of the campus layout's random stream.
const {cos,sin,PI}=Math,turn=2*PI
const rng=s=>()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296)
const uv=Array.from({length:13},(_,i)=>({x:(i%4)/4,y:1-(1+(i>>2))/4,w:i===12?1:.25,h:.25}))
export {uv as canopyUV,folded,spray}
const axis=new T.Vector3(0,1,0),forward=new T.Vector3(0,0,1)
const plane=new T.PlaneGeometry()
const folded=new T.PlaneGeometry(1,1,2,1)
for(let i of [1,4])folded.attributes.position.setZ(i,i===1?.17:.06)
folded.attributes.position.setZ(2,-.11)
folded.attributes.position.setZ(3,-.099)
folded.computeVertexNormals()
const spray=new T.PlaneGeometry(1,1,2,2)
for(let i=0;i<9;i++){
 const v=spray.attributes.position,x=v.getX(i),y=v.getY(i)
 v.setXYZ(i,x*(1+.18*y),y+.17*x,.17-.54*x*x-.45*y*y-.3*x*y)
}
spray.computeVertexNormals()
export function preparePlanting(w){
 if(w.materials.canopy)return
 if(hasSheet('canopy')&&hasSheet('canopyNR')){
  w.materials.canopy=new T.MeshStandardMaterial({
   map:sheet('canopy'),
   normalMap:sheet('canopyNR'),
   normalScale:new T.Vector2(.85,.85),
   roughness:.92,
   metalness:0,
   name:'canopy',
   alphaTest:.36,
   vertexColors:true,
   side:T.DoubleSide
  })
  const wood=barkMaps()
  w.materials.bark=new T.MeshStandardMaterial({map:wood.map,normalMap:wood.normalMap,
   normalScale:new T.Vector2(1.15,1.15),roughness:.94,metalness:0,name:'bark',vertexColors:true})
  return
 }
 const rand=rng(73415),canvas=document.createElement('canvas')
 canvas.width=canvas.height=1024
 const c=canvas.getContext('2d')
 function curve(x,y,u,v,X,Y,size,ink){
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(u,v,X,Y)
  c.lineWidth=size;c.strokeStyle=ink;c.stroke()
 }
 function blade(x,y,t,r,k,hue,sat,l){
  c.save();c.translate(x,y);c.rotate(t)
  const color=v=>'hsl('+hue+','+sat+'%,'+v+'%)'
  for(const s of [-1,1]){
   c.beginPath();c.moveTo(0,0)
   c.quadraticCurveTo(r*.42,s*r*k,r,0)
   c.quadraticCurveTo(.37*r,r*.058,0,0)
   c.fillStyle=color(l+s*4);c.fill()
  }
  if(r>12)curve(0,0,.38*r,.058*r,r,0,.72,color(l+13))
  c.restore()
 }
 function blossom(x,y,a,r,shade){
  c.save();c.translate(x,y);c.rotate(a)
  for(let k=0;k<5;k++){
   c.rotate(1.257)
   c.beginPath();c.moveTo(0,0)
   const h=r*(.78+.24*rand())
   c.bezierCurveTo(-.55*r,.53*h,-.39*r,h,.11*r,.96*h)
   c.quadraticCurveTo(.64*r,.87*h,0,0)
   const hue=shade?30:348,sat=shade?12:64
   const grad=c.createLinearGradient(0,0,0,h)
   const light=shade?78:62
   grad.addColorStop(0,'hsl('+hue+','+sat+'%,'+(light-28)+'%)')
   grad.addColorStop(1,'hsl('+hue+','+sat+'%,'+(light+26*rand())+'%)')
   c.fillStyle=grad;c.fill()
  }
  c.fillStyle='#ffdda1'
  for(let i=0;i<4;i++){
    c.beginPath();c.arc(.15*r*cos(i*1.57),.15*r*sin(i*1.57),.08*r,0,turn);c.fill()
  }
  c.restore()
 }
 for(let i=0;i<12;i++){
  c.save();c.translate((i%4)*256,(i>>2)*256)
  c.beginPath();c.rect(5,5,246,246);c.clip()
  if(i<8||i===10){
   // Connected twiglets, interrupted by open pockets of sky. Fewer but
   // longer leaflets at the edge retain the silhouette across mip levels.
   const pink=i===5||i===6,shade=i===7,petals=i===10
   const n=shade?19:petals?11:i===4?12:20
   for(let j=0;j<n;j++){
    const a=j*2.399+i*1.2,rad=(shade?81:86)*Math.sqrt(rand())
    const X=128+cos(a)*rad,Y=128+sin(a)*rad
    const p=118+rand()*23,u=X*.8+p*.2,v=Y*.87+38+rand()*18
    if(!petals)curve(p,141+rand()*44,u,v,X,Y,1.2+rand()*.81,'#796c46')
    const sunny=155+35*j/n+39*(1-Y/255)+17*rand()
    for(let b=0;b<5;b++){
     const t=a+(b-2)*1.15+.5*rand(),d=11+rand()*14
     const x=X+cos(t)*d,y=Y+sin(t)*d
     if(petals||pink&&rand()<.39){
      blossom(x,y,t,(petals?18:5)+rand()*6,petals)
     }else{
      curve(X,Y,x,y,x,y,1.11,'#716644')
      for(let m=0;m<6;m++){
       const f=t+((m%2)*2-1)*(.42+.65*rand())*(m===5?.31:1),len=8+rand()*13
       const s=(m+.49)/6,cx=X+(x-X)*s,cy=Y+(y-Y)*s
       const L=sunny-43+79*rand()
       if(pink)blade(cx,cy,f,len,.47+rand()*.24,84+rand()*17,26+rand()*23,L*.234)
       else leaflet(c,cx,cy,f,len,.42+rand()*.26,L,shade?rand()*9-2:10*rand()+2)
      }
     }
    }
   }
  }else if(i===8){
   for(let j=0;j<57;j++){
    const x=43+rand()*166,y=246-rand()*15
    const X=x+(rand()-.5)*138,Y=19+rand()*173
    const t=54+rand()*31
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x,(y+Y)/2,X,Y)
    c.quadraticCurveTo(x+4+rand()*5,(y+Y)/2,x+3+rand()*5,y)
    c.fillStyle='hsl('+(69+rand()*24)+',42%,'+t+'%)';c.fill()
   }
  }else if(i===9)blade(22,128,0,211,.43,46,15,79)
  else {
   for(let b=0;b<23;b++){
    const x=38+rand()*179,y=51+rand()*169
    for(let j=-3;j<=3;j++)blade(x,y,j*.82,23+rand()*19,.54,75,33,38+rand()*33)
    if(b%4===0)blossom(x,y,b*2.4,9+rand()*9,true)
   }
  }
  c.restore()
 }
 c.save();c.translate(0,768)
 for(let j=0;j<111;j++){
  const t=j/111,r=100*Math.pow(sin(t*PI),.75)+4
  for(const s of [-1,1]){
   const x=t*846+4,X=Math.min(1009,x+78+rand()*86),Y=128+s*r*(.7+.3*rand())
   c.beginPath();c.moveTo(x,128);c.quadraticCurveTo(x+37,Y,X,Y)
   c.quadraticCurveTo(x+39,Y+17*s,x+14,128)
   c.fillStyle='hsl('+(71+rand()*21)+',34%,'+(49+rand()*34)+'%)';c.fill()
  }
 }
 curve(5,128,374,127,994,128,5,'#aab55a');c.restore()
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 w.materials.canopy=new T.MeshLambertMaterial({map,name:'canopy',alphaTest:.36,vertexColors:true,side:T.DoubleSide})
 const wood=barkMaps()
 w.materials.bark=new T.MeshStandardMaterial({map:wood.map,normalMap:wood.normalMap,
  normalScale:new T.Vector2(1.15,1.15),roughness:.94,metalness:0,name:'bark',vertexColors:true})
}
function limb(w,p,q,r,t,n=6){
 const profile=stemProfile(r,t,n,p.y<0&&n>=10)
 const len=p.distanceTo(q),rot=new T.Quaternion().setFromUnitVectors(axis,q.clone().sub(p).normalize())
 w.add(profile,(p.x+q.x)/2,(p.y+q.y)/2,(p.z+q.z)/2,r,len*1.055,r,
   '#8d7d6d',0,'bark',rot,{x:p.x*.38,y:p.y*.58,w:Math.max(.39,Math.round(turn*r)),h:len*.58})
}
const green=['#7aa364','#6e9f55','#a1bc6a','#5f8d66','#9db85d','#688e54']
export function broadleaf(w,x,z,H,R,pink,full){
 preparePlanting(w)
 const far=w.name==='天际线'||w.name==='校界'
 if(w.useInstancedTrees&&!far){
  const f=w.frame
  let wx=f.x+f.c*x+f.s*z,wz=f.z-f.s*x+f.c*z
  if(w.plan){const {x:px0,z:pz0,k:pk}=w.plan;wx=px0+(wx-px0)*pk;wz=pz0+(wz-pz0)*pk}
  const wy=w.levelY||0
  ;(w.treeSpecs??=[]).push({x:wx,y:wy,z:wz,H,R,pink:Boolean(pink),full:Boolean(full),yaw:f.a,
   seed:938331^Math.round(1000*wx)^Math.round(9371*wz)})
  return
 }
 const rand=rng(938331^Math.round(1000*x)^Math.round(9371*z))
 const dx=(rand()-.5)*R*.21,dz=(rand()-.5)*R*.19
 const base=new T.Vector3(x,-.035,z),top=new T.Vector3(x+dx,H,z+dz)
 const fork=base.clone().lerp(top,.47)
 const point=(p,a,r,h)=>new T.Vector3(p.x+cos(a)*r,p.y+h,p.z+sin(a)*r)
 const palette=green[Math.floor(rand()*green.length)]
 limb(w,base,fork,R*.086,R*.061,full?10:6)
 limb(w,fork,top,R*.062,R*.032,full?8:5)
 if(full){
  for(let i=0;i<7;i++){
   const t=turn*i/7
   limb(w,point(base,t,R*.162,.053),point(base,t,R*.061,R*(.12+.21*rand())),R*.035,R*.014,5)
  }
 }
 function tuft(p,r,a){
  const n=far?5:full?7:6
  const nc={x:top.x,y:top.y+R*.18,z:top.z,r:R*1.35,blend:.82,ao:.66}
  for(let i=0;i<n;i++){
   const f=i*2.4+a,sz=r*(.92+.39*rand())
   const b=point(p,f,r*(.12+rand()*.19),r*((i/n-.58)*.49+rand()*.18))
   const rot=new T.Quaternion().setFromEuler(new T.Euler(-.11-rand()*1.45,0,rand()-.5))
   const g=pink&&rand()>.42
   const light=(.72+rand()*.47)*(.73+i*.089)
   const col=new T.Color(g?'#ede9d8':palette).multiplyScalar(Math.min(g?1.14:1.31,light))
   w.add(far?plane:full&&i%2?spray:folded,b.x,b.y,b.z,sz,sz*(.74+rand()*.28),sz,col,f,
     'canopy',rot,uv[g?5+Math.floor(rand()*2):Math.floor(rand()*5)],nc)
  }
 }
 const N=far?6:full?10:8,spin=turn*rand()
 for(let i=0;i<N;i++){
   const a=i*2.4+spin,b=i/N
   const start=fork.clone().lerp(top,b*.97)
   const reach=R*(.58+rand()*.28)*(1-.23*b)
   const end=point(top,a,reach,R*(.075+.81*b+rand()*.2))
   const mid=point(start,a+.87*rand()-.435,reach*.61,(end.y-start.y)*.45)
   if(far){
    limb(w,start,end,.044*R,.012*R,5)
    tuft(end,1.37*R,a)
   }else{
    limb(w,start,mid,.041*R,.025*R)
    limb(w,mid,end,.026*R,.009*R,5)
    for(let j=-1;j<=1;j++){
      let p=end
      if(j){
       p=point(mid,a+j*(1.01+.45*rand()),.43*R,(end.y-mid.y)*(.41+rand()*.61))
       limb(w,mid,p,.018*R,.005*R,4)
      }
      tuft(p,R*(.67+.3*rand()),a+j)
    }
   }
 }
 tuft(top,.91*R,spin)
}

export function palmLeaves(w,frond,x,y,z,l,a,tilt){
 preparePlanting(w)
 if(!frond.attributes.uv){
   const uv=[]
   for(let i=0;i<18;i++)for(let j=0;j<3;j++)uv.push(i/17,j*.5)
   frond.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 }
 w.add(frond,x,y,z,l[0],l[1],l[0],'#8dad65',a,'canopy',
   new T.Quaternion().setFromAxisAngle(forward,tilt),uv[12])
}

export function plantBed(w,x,y,z,rx,rz,n,kind=8){
 preparePlanting(w)
 const r=rng(196733^Math.round(x*1e4)^Math.round(z*137))
 for(let i=0;i<n;i++){
  const X=x+rx*(2*r()-1),Z=z+rz*(2*r()-1),a=turn*r()
  if(kind===9){
   w.add(plane,X,y+r()*.004,Z,.112+r()*.108,.14,.17,
     ['#af6a2b','#c47837','#d39e44','#d59a51','#959039'][i%5],a,'canopy',
     new T.Quaternion().setFromEuler(new T.Euler(-PI*.5,0,0)),uv[9])
  }else{
   const h=(kind===8?.063:.36)*(.67+.66*r())
   const nc={x:X,y:y-.12,z:Z,r:.45,blend:.68,ao:.86}
   for(let j=0;j<2;j++)
    w.add(plane,X,y+h*.333,Z,h*(1.43+r()),h,h,kind===8?'#97a868':'#fff0ad',a+j*1.63,'canopy',
     new T.Quaternion().setFromEuler(new T.Euler(-.12-.67*r(),0,.34*r()-.17)),uv[kind],nc)
  }
 }
}
export function crown(w,x,y,z,r,h,col){
 preparePlanting(w)
 const trim=h<.12,n=trim?5:11
 const spin=sin(184*x+632*z)*3
 const nc={x,y:y+h*.22,z,r:Math.max(r,h)*1.25,blend:.78,ao:.68}
 for(let i=0;i<n;i++){
  const a=i*2.4+spin,b=(i+.43)/n
  const reach=(trim?1.54:.76)-.36*b
  const tint=new T.Color(col)
  tint.multiplyScalar(Math.min(1/Math.max(tint.r,tint.g,tint.b),trim?.45+.23*b:.82+.49*b))
  w.add(trim?plane:folded,x+cos(a)*reach*r,y+(-.28+1.14*b)*h,z+sin(a)*reach*r,
    r*(trim?1.97:1.57),h*(trim?3.25:1.62),r,tint,PI/2-a,'canopy',
    new T.Quaternion().setFromEuler(new T.Euler(-.08-1.43*b+.31*sin(a*37),0,.4*sin(a))),uv[7],nc)
 }
}

// Keep w.bush's original dimensions and one layout-random draw. Smaller
// shrubs share the tree atlas, including hanging boxwood below the balconies.
const markerStone=new T.IcosahedronGeometry(1,0)
export function shrub(w,x,y,z,rx,ry,rz,col,angle){
 // The inscribed garden stone shares the old bush primitive.
 if(col==='#bd8560')return w.add(markerStone,x,y,z,rx,ry,rz,col,angle,'granite')
 preparePlanting(w)
 const size=Math.max(rx,ry,rz)
 const tint=new T.Color(col),sway=sin(angle*47+x*11+z*5)
 const bloom=tint.r>.62&&size<.33
 const n=size>.85?11:size>.28?7:size>.12?5:4
 const cap=1/Math.max(tint.r,tint.g,tint.b)
 const nc={x,y:y+ry*.15,z,r:Math.max(rx,ry,rz)*1.2,blend:.76,ao:.70}
 for(let i=0;i<n;i++){
   const t=(i+.3)/n,a=angle+2.4*i,reach=.59-.42*t
   const u=x+cos(a)*reach*rx,v=y+ry*(t-.43),s=z+sin(a)*reach*rz
   const light=.74+t*.56+.1*cos(a*3.11)
   const color=tint.clone().multiplyScalar(Math.min(cap,light))
   const rot=new T.Quaternion().setFromEuler(new T.Euler(-.02-1.47*t,0,.41*sin(a+sway)))
   const leaf=size>.85?(i%5):7
   w.add(size>.28?folded:plane,u,v,s,Math.max(.035,rx)*1.55,ry*1.6,rz*1.61,
     color,PI/2-a,'canopy',rot,uv[bloom?10:leaf],nc)
 }
}
