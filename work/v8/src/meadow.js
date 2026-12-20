import * as T from 'three'
import {alumni} from './alumni.js'
import {flight} from './flight.js'
import {tomorrow} from './tomorrow.js'
import {campusCats} from './campusCats.js'
import {tree,bench} from './grounds.js'
import {plantBed,crown} from './planting.js'
const P=Math.PI, tau=P*2
// Link the teaching block to the west entrance. Shared samples keep paving and edging continuous.
function walk(w,knots,width,y){
 const curve=new T.CatmullRomCurve3(knots.map(([x,z])=>new T.Vector3(x,y,z)))
 const n=Math.ceil(curve.getLength()/.67),points=curve.getSpacedPoints(n)
 const strip=(l,r,col,mat,pattern=false)=>{
   const g=new T.BufferGeometry(),verts=[],ind=[]
   for(let i=0;i<=n;i++){
     const {x,z}=points[i],t=curve.getTangentAt(i/n)
     for(const d of [l,r])verts.push(x-t.z*d,y,z+t.x*d)
     if(i>0&&(!pattern||(i%6)<2)){
       const j=2*i;ind.push(j-2,j-1,j,j,j-1,j+1)
     }
   }
   g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(ind);g.computeVertexNormals()
   w.add(g,0,pattern?.0014:0,0,1,1,1,col,0,mat)
 }
 const d=width/2
 strip(-d+.094,d-.094,'#e2c39f','stone');strip(-d+.094,d-.094,'#ce9486','stone',true)
 for(const s of [-1,1])strip(d*s-.095,d*s+.095,'#e4ded1','granite')
}
function letters(w){
 const red='#ca1327',edge='#b01a2a'
 const b=(x,y,dx,dy,c=red)=>w.box(x,y,0,dx,dy,.275,c)
 for(let x of [-.91,-.39,-.101,.68]) {
   b(x,.69,.168,1.041)
   for(const y of [.183,1.177])b(x,y,.285,.05)
 }
 b(-.65,.678,.539,.072);b(.106,1.15,.528,.105);b(.096,.692,.392,.078)
 b(-.91,1.727,.167,1.048)
 for(const y of [1.218,2.231])b(-.91,y,.297,.057)
 const heart=new T.Shape()
 heart.moveTo(0,-.49);heart.bezierCurveTo(-.146,-.375,-.72,.088,-.55,.377)
 heart.bezierCurveTo(-.444,.592,-.174,.581,0,.379)
 heart.bezierCurveTo(.206,.6,.49,.57,.56,.366)
 heart.bezierCurveTo(.68,.08,.18,-.356,0,-.49)
 w.add(new T.ExtrudeGeometry(heart,{steps:1,depth:.266,bevelSegments:2,bevelThickness:.017,bevelSize:.014,curveSegments:10}),-.096,1.737,-.138,1.21,1,1,red)
 b(-.102,.133,1.946,.056,edge);w.hit(-.095,1,0,1.9,2,.37)
}
function lantern(w,x,z){
 const blue='#407c95',cream='#fff0bf'
 w.at(x,z,0,()=>{
  w.hit(0,2,0,.38,4,.38)
  for(const [h,r,y] of [[.32,.254,.21],[.51,.18,.528],[4.71,.077,2.91],[.17,.133,4.385],[.88,.041,5.506]])
    w.cyl(0,y,0,r*.83,r,h,blue,12,'metal')
  w.ball(0,6,0,.15,.17,.15,cream,'light')
  for(let i=0;i<5;i++)w.at(0,0,i*tau/5,()=>{
    for(const [u,v,U,V] of [[0,4.46,.452,4.82],[.452,4.82,1.22,5.04],[0,5.82,.57,5.41],[.57,5.41,1.22,5.28],[.35,4.74,.61,5.41],[.49,5.52,1.09,5.02],[0,5.15,1.17,5.15]])
      w.beam(0,v,u,0,V,U,.021,blue,6)
    w.ball(0,5.143,1.261,.165,.105,.216,cream,'light')
    w.cyl(0,5.236,1.261,.1,.188,.067,'#847254')
  })
 })
}
export function meadow(w){
 const save=w.seed;w.seed=192408
 w.group('奥翔楼 · 校友园草坪')
 w.box(77.79,-.014,33,33.53,.102,31.96,'#87aa57',0,'grass')
 const hedge=(x,z,dx,dz,h=.274)=>{
  const L=Math.hypot(dx,dz),n=Math.ceil(L/.275)
  w.box(x+dx/2,.093,z+dz/2,L,.11,.34,'#d7d6cb',-Math.atan2(dz,dx),'granite')
  for(let i=0;i<n;i++)w.bush(x+dx*(i+.5)/n,.193,z+dz*(i+.5)/n,.276,h*(.75+.25*w.rand()),.259,w.pick(['#6d8e36','#587a44','#789843','#547842']))
 }
 walk(w,[[43,31.55],[55.9,31.76],[65,30.67],[72,29.66],[79,30.71],[88,30],[94.55,30]],3.44,.058)
 walk(w,[[64,30.55],[67.5,27.6],[71.9,26.9],[73.2,23.6],[72.4,16.7]],1.92,.048)
 walk(w,[[71.6,26.95],[78,25.1],[83,23.7],[88.2,25.38],[91,29.84]],1.89,.05)
 walk(w,[[64,31],[67,34],[71,38.4],[76.5,39.77],[83,38.4],[88.5,35.77],[89.8,31]],2.17,.0515)
 walk(w,[[77,30.3],[77.42,34.8],[76.4,39.95],[71.4,45],[70,49.65]],1.77,.045)
 walk(w,[[86.4,41],[88.55,44.36],[94,49.45]],2.14,.047)
 w.cyl(76.56,.04,39.64,2.33,2.33,.031,'#dcae94',32,'stone')
 w.cyl(85.65,.043,41,3.93,3.93,.031,'#d89e89',40,'stone')
 w.cyl(72.37,.046,34.95,2.61,2.61,.026,'#e7d2ae',32,'granite')
 w.box(91.376,.039,30,6.346,.049,6.93,'#aba59d',0,'stone')
 w.box(93.038,.052,25.088,3.03,.034,3.012,'#b7ad9b',0,'stone')
 w.box(91.42,.066,25.088,.21,.01,3.01,'#ded2b8',0,'granite')
 w.box(91.586,.054,35.788,5.866,.086,4.308,'#81aa4f',0,'grass')
 hedge(88.534,33.592,5.91,0);hedge(88.534,33.59,0,4.54);hedge(88.6,38.107,5.93,0)
 w.at(91.31,35.381,-P*.632,()=>letters(w))
 for(const [x,z,H] of [[65,19.67,3.65],[67.69,22.28,3.52],[87.83,18.9,3.8],[94.04,40.1,3.31],[79,45.66,4.31],[64.3,45.36,3.52]])
    tree(w,x,z,H,false,true)
 bench(w,83.22,22.11,.11);bench(w,68.34,38.51,-2.27);bench(w,73.38,45.21,-2.23)
 for(const [x,z] of [[65.4,28.37],[85.65,27.19],[78.88,41.19]])lantern(w,x,z)
 for(const [x,z,kind] of [[62,20,0],[64.9,26.88,1],[65.21,23,0],[67.25,25.55,2],[69.25,20.55,0],[77.45,19.39,2],[76.92,27.6,1],[82,19,0],[85.36,19.62,0],[90.67,21.36,2],[93.52,20.02,1],[62.82,33.62,0],[65.26,37.96,1],[65.22,34.56,0],[74.91,36.54,0],[79.02,33.54,2],[83.73,35.48,0],[87.46,33.33,1],[90.76,41.28,0],[93.63,44.95,2],[85,46.91,0],[79.74,42.64,1],[74.08,47.75,0],[68.28,42.77,2],[64.25,42.52,0]]){
   const r=.52+w.rand()*.31
   w.cyl(x,.45,z,.036,.091,.843,'#65493c',7)
   if(kind===1)for(let i=0;i<3;i++){
    w.rand()
    crown(w,x,.68+i*.63,z,r*(.92-.18*i),.683,i?'#548659':'#456645')
   }
   else for(let i=0;i<(kind?3:1);i++){
     const R=r*(1-.167*i),X=x+(i%2?.24:-.061)
     w.beam(x,.24,z,X,.72+i*.59,z,.038,'#69513e')
    for(let j=0;j<14;j++)w.rand()
    crown(w,X,.63+i*.59,z,R,kind?.336:R*.78,'#709556')
    crown(w,X,.52+i*.59,z,R*.84,kind?.246:R*.65,'#547849')
   }
 }
 for(const [x,z] of [[63,28],[65.4,35.9],[71.05,25.58],[69.85,26.1],[80.25,35.34],[81.22,36.3],[88.01,20.88],[76.97,43.67]]) {
   plantBed(w,x,.037,z,.57,.48,65)
   plantBed(w,x,.042,z,1.38,1.16,14,9)
   w.add(new T.DodecahedronGeometry(1),x,.19,z,.52,.37,.328,'#ac855e',w.rand()*P,'granite')
   for(let j=0;j<28*5;j++)w.rand()
 }
 for(const [x,z] of [[62.08,24.2],[66.55,41.27],[63.73,47.31],[77.41,22.21],[80.15,39.94],[89.87,24.03],[87.1,32.27],[89.42,47.09]]){
   w.box(x,.328,z,.126,.557,.126,'#464f51',0,'metal');w.box(x,.666,z,.131,.12,.131,'#ffedbf',0,'light');w.box(x,.74,z,.14,.03,.14,'#445256')
 }
 w.group('校友园 · 双人飞奔');w.at(72.37,34.95,-2.82,()=>flight(w))
 w.group('校友园 · 明日之星');w.at(85.65,41,-2.565,()=>tomorrow(w))
 w.group('校友园 · 校友塑像');w.at(72.94,23.61,-.171,()=>alumni(w))
 w.group('奥翔楼 · 花坛边的猫')
 w.at(93.956,25.082,-P/2,()=>{for(const [x,z,rx,rz] of [[-.551,.075,.153,.19],[.016,-.091,.147,.303],[.705,-.044,.171,.297],[-.145,.115,.109,.104],[.202,.189,.11,.106]]){
   for(let k=0;k<3;k++)w.add(new T.CylinderGeometry(1,1,1,18),x,.0696+k*.00057,z,rx*(1.17-k*.21),.00055,rz*(1.15-k*.21),["#a59988","#908777","#7a7164"][k],x>.4?.8:0)
  }
  campusCats(w);w.hit(.09,.304,0,1.69,.48,.624)})
 w.seed=save
}
