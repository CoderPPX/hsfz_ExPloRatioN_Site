import {Shape,Vector2,ExtrudeGeometry} from 'three'
import {roomPoint,angle,rise,stepZ} from './plan.js'
import {leaderBoard,dispensers} from './amenities.js'
const F=4.05,pi=Math.PI
// Fill the former blind bay beside the lift all the way to the *actual*
// south gable of room 05. This footprint is shared with the floor selector.
export function courtEdge(s){
  const A=roomPoint(s,4,-s*5,-6), B=roomPoint(s,4,-s*5,2.27)
  return [A,B,[s*32.5,B[1]],[s*32.5,28],[s*35.72,28],[s*35.72,27.22],
    [s*36.6,27.22],[s*36.6,stepZ],[s*28.16,stepZ]]
}
function planters(w,s,A,P,y,fl){
  const L=Math.hypot(A[0]-P[0],A[1]-P[1])
  w.at((A[0]+P[0])/2,(A[1]+P[1])/2,-s*Math.atan2(P[1]-A[1],Math.abs(P[0]-A[0])),()=>{
    w.box(0,y-.14,0,L+.04,.36,.27,'#d8c0a4',0,'ceramic')
    if(fl===7){w.box(0,y+.29,0,L+.04,.68,.27,'#d8c0a4',0,'ceramic');return}
    w.wall(0,y+.455,0,L+.07,.921,.204,'#f1ece2',0,'ceramic')
    w.box(0,y+.935,0,L+.12,.055,.245,'#d8d8c8',0,'granite')
    w.at(-.41*s,0,0,()=>{
    const len=L-.92
    w.box(0,y+.46,.37,len-.04,.75,.56,'#efe1c4',0,'ceramic')
    w.box(0,y+.846,.37,len+.025,.082,.636,'#d8c0aa',0,'granite')
    w.box(0,y+.892,.37,len-.12,.015,.505,'#624a30')
    })
    for(let k=-2;k<=2;k++){
      const x=(L-.16)*k/4
      w.cyl(x,y+1.023,0,.021,.021,.201,'#bfc4b9',9,'metal')
      w.cyl(x,y+.967,0,.055,.055,.022,'#959e98',9,'metal')
    }
    w.beam(-L/2,y+1.134,0,L/2,y+1.134,0,.035,'#c8d1cb',12,'metal')
    for(let i=0;i<35;i++){
      const x=(L-1.12)*(i/34-.5)-.41*s,z=(.29+.145*Math.sin(i*8)),h=1.164+w.rand()*.19
      w.bush(x,h+y-.064,z,.18+w.rand()*.077,.18,.26,w.pick(['#639242','#89ae44','#477439','#447237']))
      if(i%2===1){
        w.bush(x,h+y+.079,z-.129,.093,.081,.105,w.pick(['#e96f83','#faf1bf','#ef968b','#efb14d']))
        for(let j=1;j<=4;j++)w.bush(x+.041*Math.cos(j*1.65),y+1.16-.129*j,z+.4,.099,.089,.09,j%2?'#548d39':'#79a450')
      }
    }
  })
}
export function southCourt(w,s){
  const path=courtEdge(s),[A,B]=path,P=path.at(-1)
  const g=new ExtrudeGeometry(new Shape(path.map(([x,z])=>new Vector2(x,-z))),{depth:.295,bevelEnabled:false}).rotateX(-pi/2)
  const boardX=(A[0]+B[0])/2,boardZ=(A[1]+B[1])/2
  for(let j=1;j<=6;j++){
    const y=j*F+rise,fl=j+1
    w.add(g,0,y-.295,0,1,1,1,'#b8d7d8',0,'floor')
    planters(w,s,A,P,y,fl)
    w.box(s*34.365,y-rise-.14,40.56,4.47,.28,1.12,'#a7c8ca',0,'floor')
    if(j===6)continue
    // Raised teaching floor. The low jamb on the left meets the bow of the car.
    w.box(33.48*s,y-.061,stepZ,6.06,.13,.043,'#487171',0,'granite')
    w.box(33.46*s,y+.006,stepZ-.035,6.08,.017,.08,'#f1d091',0,'granite')
    for(const r of [.114,.147]) w.box(33.46*s,y+.003,stepZ-r,6.08,.008,.015,'#577b7a')
    w.at(boardX,boardZ,s*angle,()=>{
      w.box(0,y+1.864,.085,7.873,3.77,.075,'#f5efe3',0,'mosaic')
      w.box(0,y+.092,.14,7.855,.178,.054,'#7b9895',0,'granite')
      w.at(0,.134,0,()=>leaderBoard(w,fl,s,y))
      for(const x of [-1.66,1.66]){
        w.box(x,y+3.526,.534,1.57,.079,.232,'#aaa89e')
        w.box(x,y+3.465,.534,1.43,.053,.183,'#fffdf1',0,'light')
      }
    })
    // Infill behind the three units joins the front of the stair tower.
    w.wall(36.66*s,y+1.805,29.325,.17,3.94,4.26,'#f2ede3',0,'mosaic')
    w.at(36.56*s,29.325,-s*pi/2,()=>{
      w.box(0,y+1.181,.008,4.19,2.362,.034,'#b1d8d8',0,'mosaic')
      w.box(0,y-.083,.38,4.215,.177,.76,'#849794',0,'granite')
      w.box(0,y+.018,.375,4.2,.046,.76,'#c5d4d0',0,'granite')
      w.at(0,.029,0,()=>dispensers(w,fl,s,y+.041))
      w.box(0,y+2.413,.047,4.18,.085,.07,'#fdfcf0')
    })
    for(let x of [31.27,34.62]){
      w.box(x*s,y+3.615,28.67,.24,.157,2.2,'#aaa99f')
      w.box(x*s,y+3.519,28.67,.194,.047,2.116,'#fffef6',0,'light')
    }
  }
}
