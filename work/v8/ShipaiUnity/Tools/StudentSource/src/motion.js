import {westHeight} from './westPlan.js'
import {inWell,rise,stepZ,outerFloor} from './plan.js'
import {scienceHeight} from './lab.js'
import {hfiHeight} from './hfi.js'
import {dormHeight} from './dorm.js'
import {gymHeight} from './auditorium.js'
import {stairHeight} from './stairwell.js'
import {bridgeY} from './grounds.js'
export function motion(w,p){
  const grid=new Map(),key=(i,j)=>i*1000+j, R=.277
  for(const b of w.obstacles){
    const u=b.movable?1.84:Math.abs(b.w*b.c)+Math.abs(b.d*b.s)+.45,v=b.movable?1.84:Math.abs(b.d*b.c)+Math.abs(b.w*b.s)+.45
    for(let i=Math.floor((b.x-u)/8);i<=Math.floor((b.x+u)/8);i++)for(let j=Math.floor((b.z-v)/8);j<=Math.floor((b.z+v)/8);j++){
      const k=key(i,j);if(!grid.has(k))grid.set(k,[])
      grid.get(k).push(b)
    }
  }
  const near=(x,z)=>grid.get(key(Math.floor(x/8),Math.floor(z/8)))||[]
  const height=(x,z,prev)=>{
    const west=westHeight(x,z,prev);if(west!=null)return west
    if(Math.abs(x)<1.67&&Math.abs(z)<11.92)return bridgeY(z)
    const dorm=dormHeight(x,z,prev);if(dorm!=null)return dorm
    const hi=hfiHeight(x,z,prev);if(hi!=null)return hi
    const gy=gymHeight(x,z,prev);if(gy!=null)return gy
    const sy=scienceHeight(x,z,prev);if(sy!=null)return sy
    const stairs=stairHeight(x,z,prev)
    if(stairs!=null)return stairs
    const a=Math.abs(x)
    if(prev>3.6){
      const level=4.05*Math.round(prev/4.05)
      if(a<32&&z>=37.32&&z<=48.6)return level
      if(a>=25.5&&a<=36.66&&z>=-34.03&&z<=-21.92)return level+rise
      if(z>-22.12&&z<stepZ&&(a>=32.39||a>18.6&&z>7.34)&&outerFloor(x,z))return level+rise
      if((a>=26.37&&a<=36.68&&z>=stepZ&&z<41.14)||(a>=36.52&&a<=42.35&&z>=36.56&&z<42.63)||(z>=37.32&&z<=39.84&&a<26.59))return level
    }
    return .069
  }
  function step(dx,dz){
    let x=p.x+dx,z=p.z+dz,y=height(x,z,p.y)
    for(let pass=0;pass<2;pass++){
      for(let b of near(x,z)){
        if(b.disabled||y+.18>=b.hi||y+1.73<=b.lo)continue
        let X=(x-b.x)*b.c-(z-b.z)*b.s,Z=(x-b.x)*b.s+(z-b.z)*b.c
        let a=b.w+R-Math.abs(X),d=b.d+R-Math.abs(Z)
        if(a<=0||d<=0)continue
        if(a<d){let k=(X<0?-1:1)*a;x+=k*b.c;z-=k*b.s}
        else {let k=(Z<0?-1:1)*d;x+=k*b.s;z+=k*b.c}
      }
    }
    y=height(x,z,p.y)
    if(y>3.3&&inWell(x,z))return
    if(Math.abs(p.y-y)<.36){p.x=x;p.z=z;p.y=y}
  }
  function limit(x,y,z,dir,dist){
    let min=dist
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let b of near(x+8*i,z+8*j)){
      if(b.disabled||!b.cam||b.hi<y-4||b.lo>y+5)continue
      let X=(x-b.x)*b.c-(z-b.z)*b.s,Z=(x-b.x)*b.s+(z-b.z)*b.c
      let ux=dir.x*b.c-dir.z*b.s||.000001,uz=dir.x*b.s+dir.z*b.c||.000001,uy=dir.y||.000001
      let x1=(-b.w-.137-X)/ux,x2=(b.w+.137-X)/ux,z1=(-b.d-.137-Z)/uz,z2=(b.d+.137-Z)/uz,y1=(b.lo-.15-y)/uy,y2=(b.hi+.15-y)/uy
      const a=Math.max(Math.min(x1,x2),Math.min(z1,z2),Math.min(y1,y2)),d=Math.min(Math.max(x1,x2),Math.max(z1,z2),Math.max(y1,y2))
      if(d>0&&a<d&&a<min)min=Math.max(0,a-.05)
    }
    if(dir.y<0)min=Math.min(min,(y-p.y-.21)/-dir.y)
    return min
  }
  return {step,limit,height}
}
