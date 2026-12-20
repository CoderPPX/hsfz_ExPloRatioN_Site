// Metre-space bind mesh. Both renderers use the same secondary influences,
// material classes and strand tangents.
import {buildFace} from './studentFace.js'
import {buildHair} from './studentHair.js'
import {buildUniform} from './studentUniform.js'
import * as T from 'three'
const {sin,cos,PI,sqrt}=Math,tau=2*PI
export const uniforms=['夏季短袖短裤','夏季短袖长裤','秋季长袖','蓝白绿运动外套','冬季棉服','礼服']
export const joints=22
export function student(model,detail=true){
 const female=model>=6,k=model%6,short=k===0,jacket=k===3||k===4,coat=k===4,formal=k===5
 const white=0xf3f4f1,blue=0x1452b2,deep=0x1b397c,green=0x137958,navy=0x202945,ink=0x202331
 const coatCol=coat?0x154895:blue,shirt=jacket?coatCol:white,pants=formal?navy:0x1c469b
 const skin=[0xe6ac88,0xf1c3a6,0xdca487,0xe9b496,0xd29a7d,0xeaba9b][(model+(female?2:0))%6]
 const hair=[0x22232d,0x302722,0x20212a,0x382b2a,0x21232c,0x292431][(k+female)%6]
 const p=[],ix=[],joint=[],col=[],surface=[],hairFlow=[],normalOverride=[],pattern=[]
 const kinds={plain:0,skin:1,lip:2,eye:3,iris:4,hair:5,frame:6,cloth:7,rib:8,shoe:9,print:10,nylon:11,ponytail:12}
 let kind=0
 function material(type){if(!(type in kinds))throw Error(type);kind=kinds[type]}
 function point(j,c,x,y,z){
   surface.push(kind);p.push(x,y,z);joint.push(j);col.push(c>>16,c>>8&255,c&255)
 }
 function tint(c,r,g=r,b=g){
   const m=(v,a)=>Math.min(255,Math.round((v&255)*a))
   return m(c>>16,r)*65536+m(c>>8,g)*256+m(c,b)
 }
 // A ring is y, half-width, half-depth, lateral and forward offsets.
 function loft(j,c,rings,n=9,shape=1,rot=null,finish=null){
  const first=joint.length,pow=t=>Math.sign(t)*Math.pow(Math.abs(t),shape)
  for(const [y,w,d=w,x=0,z=0] of rings)for(let i=0;i<n;i++){
    const a=tau*(i+.5)/n,v=new T.Vector3(w*pow(cos(a)),y,d*pow(sin(a)))
    if(rot)v.applyQuaternion(rot)
    const tone=finish?finish(v,a,i,c):c
    point(j,tone,x+v.x,v.y,z+v.z)
  }
  for(let i=0;i<n;i++){
   const s=first+i,t=first+(i+1)%n
   for(let r=0;r<rings.length-1;r++){const a=s+n*r,b=t+n*r;ix.push(a,a+n,b,b,a+n,b+n)}
   if(i&&i+1<n){let l=(rings.length-1)*n;ix.push(first,s,t,first+l,t+l,s+l)}
  }
 }
 function oval(j,c,x,y,z,w,h,d,n=8){
   loft(j,c,[[-.92,.38],[0,1],[.92,.38]].map(([f,r])=>[y+h*f,w*r,d*r,x,z]),n)
 }
 function box(j,c,x,y,z,w,h,d){
   const a=w*.70710678,b=d*.70710678
   loft(j,c,[[y-h/2,a,b,x,z],[y+h/2,a,b,x,z]],4)
 }
 function line(j,c,A,B,r,t=r,n=5){
   const first=joint.length,axis=new T.Vector3(...B).sub(new T.Vector3(...A)),L=axis.length()
   loft(j,c,[[0,r],[L,t]],n,1,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()))
   for(let i=first;i<joint.length;i++)for(let q=0;q<3;q++)p[i*3+q]+=A[q]
 }
 function patch(j,c,...points){
   let a=joint.length
   for(const v of points)point(j,c,...v)
   for(let i=2;i<points.length;i++)ix.push(a,a+i-1,a+i)
 }
 const ctx={model,female,k,skin,hair,ink,white,green,deep,blue,navy,pants,shirt,coat,formal,short,jacket,p,ix,joint,col,loft,point,oval,line,patch,box,tint,detail,material,hairFlow,normalOverride,pattern}
 buildUniform(ctx)
 material('skin')
 buildFace(ctx)
 material('hair')
 buildHair(ctx)
 material('plain')
 // Props are collapsed at their joints outside the applicable activity.
 for(const s of [-1,1]){
   box(13,0x286586,s*.069,-.009,0,.138,.015,.192)
   box(13,0xfff7d9,s*.068,.003,0,.132,.011,.181)
   for(let j=0;j<6;j++){
     const x=s*.068,z=-.065+j*.022
     patch(13,0x9caaaf,[x-.047,.009,z],[x-.047,.009,z+.003],[x+.047,.009,z+.003],[x+.047,.009,z])
   }
 }
 line(14,ink,[0,0,0],[.029,.126,-.049],.006)
 for(const s of [-1,1])line(15,0x714126,[s*.009,-.033,.139],[s*.014,.025,-.089],.004)
 oval(15,0xf2d28a,0,-.033,.14,.021,.019,.021,5)
 box(16,0xbfcaca,0,0,0,.353,.024,.219)
 for(let i=-1;i<=1;i++)oval(16,[0x419149,0xfff6de,0xdb6d26][i+1],i*.107,.027,0,.055,.048,.071)
 loft(17,0xec7423,[-.99,-.88,-.54,0,.54,.88,.99].map(q=>[.121*q,.121*sqrt(1-q*q)]),12)
 for(let k=0;k<2;k++)for(let i=0;i<18;i++){
  const pt=(t,s)=>k?[.122*cos(t*PI/9),.122*sin(t*PI/9),s*.003]:[.122*cos(t*PI/9),s*.003,.122*sin(t*PI/9)]
  patch(17,0x562f1f,pt(i,-1),pt(i+1,-1),pt(i+1,1),pt(i,1))
 }
 line(18,ink,[0,-.103,.021],[0,.065,-.042],.018,.022)
 oval(18,0x434849,0,.081,-.052,.034,.048,.036)
 loft(21,0x345689,[[.003,.381,.644],[.098,.384,.639],[.218,.341,.621],[.264,.242,.586]],12,.41)
 box(21,0x83a7c7,0,.259,-.493,.455,.02,.039)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals()

 const n=Array.from(g.attributes.normal.array),flow=[],blend=[]
 const sat=x=>Math.min(1,Math.max(0,x))
 function smooth(x){x=sat(x);return x*x*(3-2*x)}
 for(let i=0;i<joint.length;i++){
   const a=3*i,j=joint[i],x=p[a],y=p[a+1],z=p[a+2]
   let j2=j,w=0
   const sign=j%2===0?1:-1
   if(j===3||j===4){
     if(y>-.12){j2=1;w=smooth((y+.105)*6.75)*(.77-.30*sat(.5+sign*x*6))}
     else {j2=j+2;w=smooth((-y-.228)/.15)}
   }else if(j===7||j===8){
     if(y>-.117){j2=0;w=.87*smooth((y+.117)/.12)}
     else {j2=j+2;w=smooth((-y-.351)/.17)}
   }else if(j===20&&y>-.198){j2=0;w=.99*smooth((y+.198)/.182)}else if(j===1&&y<.106){j2=0;w=.79*smooth((.106-y)/.126)}
   if(w>.999){p[a+1]+=(j===3||j===4)?.303:.436;joint[i]=j2;w=0}
   blend.push(j2,Math.round(w*255))
   if(normalOverride[i])n.splice(a,3,...normalOverride[i])
   const dir=hairFlow[i]||[0,-1,0]
   for(const t of dir)flow.push(Math.round(127*Math.max(-1,Math.min(1,t)))+128)
 }
 return {p,ix,joint,col,n,flow,surface,blend,pattern}
}
