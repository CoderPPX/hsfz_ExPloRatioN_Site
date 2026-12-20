import * as T from 'three'
import {preparePlanting} from './planting.js'
import {stemProfile} from './plantSurfaces.js'
const {sin,cos,PI}=Math
const up=new T.Vector3(0,1,0)
function patch(vertices,indices){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}
// A cup with five curved lobes, a dark throat and a raised crown of stamens.
function corolla(){
  const v=[],ix=[]
  for(let i=0;i<5;i++){
    const a=2*PI*i/5
    for(const [r,h,off] of [[.08,.02,0],[.59,.18,-.54],[.59,.18,.54],[.96,.57,-.29],[.96,.57,.29],[.69,.34,0]])
      v.push(r*cos(a+off),h,r*sin(a+off))
    for(const f of [0,2,5,0,5,1,1,5,3,3,5,4,4,5,2])ix.push(f+6*i)
  }
  return patch(v,ix)
}
const red=corolla(), heart=new T.CylinderGeometry(.14,.25,.44,5,1,true)
const tip=new T.ConeGeometry(.17,.17,5,1,true)
const bud=new T.IcosahedronGeometry(1,0)
const blades=(()=>{
  const v=[],ix=[]
  for(let i=-2;i<=2;i++){
    const a=i*.68
    for(const [r,h,off] of [[0,0,0],[.49,.15,-.24],[.49,.12,.24],[i===0?1:.85,-.08,0]])
      v.push(r*cos(a+off),h,r*sin(a+off))
    for(const f of [0,2,1,1,2,3])ix.push(f+4*(i+2))
  }
  return patch(v,ix)
})()
const bark=['#655348','#725e50','#645345','#55443c'], flowers=['#ec3921','#f34a24','#ec3421','#ff6924','#c6251a','#fe501b']
const greens=['#678a3b','#6b8e42','#9ab743','#739a37','#537934']
function stem(w,A,B,r,t,c,n=6){
  const diff=new T.Vector3().subVectors(B,A)
  const profile=stemProfile(r,t,n,r>.4&&A.y<.1)
  const length=diff.length(),rough=r>.036
  const grain=rough?{x:0,y:A.y*.63,w:Math.max(.37,Math.round(2*PI*r)),h:length*.63}:null
  w.add(profile,(A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2,r,length*1.034,r,
    rough?new T.Color(c).multiplyScalar(1.34):c,0,rough?'bark':'plain',
    new T.Quaternion().setFromUnitVectors(up,diff.normalize()),grain)
}
export function kapoks(w){
  preparePlanting(w)
  w.group('进德楼 · 南窗外的木棉')
  let seed=152806
  const R=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const pick=a=>a[Math.floor(R()*a.length)]
  const off=(p,r,a,h)=>new T.Vector3(p.x+r*cos(a),p.y+h,p.z+r*sin(a))
  function blossom(p,r){
    const rot=new T.Quaternion().setFromUnitVectors(up,new T.Vector3(R()-.5,.23+R()*.48,R()-.68).normalize())
    const a=R()*6.28
    for(const [g,h,c] of [[red,0,pick(flowers)],[heart,.22,'#892c18'],[tip,.5,'#ffbd4f']]){
      const t=new T.Vector3(0,h*r,0).applyQuaternion(rot).applyAxisAngle(up,a).add(p)
      w.add(g,t.x,t.y,t.z,r,r,r,c,a,'leaf',rot)
    }
  }
  function sprig(p,theta){
    let u=off(p,.35+R()*.36,theta,.21+R()*.42)
    stem(w,p,u,.031,.012,pick(bark),5)
    const a=theta+R()*.86-.43
    for(let j=0;j<3;j++){
      const t=j===0?u:off(u,.19+R()*.19,a+j*2.4,R()*.32-.13)
      if(j)stem(w,u,t,.016,.009,'#73513c',4)
      const sz=.132+R()*.063
      if(j===2&&R()<.37)w.add(bud,t.x,t.y+.051,t.z,.077,.117,.077,'#c33716',0,'leaf')
      else blossom(t,sz)
    }
    if(R()<.8)for(let k=0;k<3;k++){
      const s=.38+R()*.27
      w.add(blades,p.x,p.y,p.z,s,s,s,pick(greens),a+k*2.03,'leaf',new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),R()*.8-.5))
    }
  }
  function tree(x,z,H,angle){
    // Irregular whorls follow the tall trunk. Lower forks cross the second-storey
    // windows, while the crown reaches the fifth. Keep the porch axis clear.
    const base=new T.Vector3(x,.05,z)
    w.hit(x,1.98,z,.81,3.96,.81)
    w.cyl(x,.074,z,1.04,1.04,.076,'#948e79',16,'stone')
    w.cyl(x,.117,z,.918,.918,.02,'#584735',16)
    for(let i=0;i<7;i++)stem(w,off(base,.79,i*.9,.075),off(base,.27,i*.9,.93+R()*.69),.116,.155,pick(bark),5)
    for(let i=0;i<17;i++){
      const a=R()*6.28,r=1.07+R()*1.07
      if(Math.abs(x)<12&&r>1.46)continue
      w.add(red,x+r*cos(a),.075,z+r*sin(a),.105,.034,.111,pick(flowers),R()*6,'leaf')
    }
    const ys=[0,3.62,6.3,8.8,11.15,H-5.85,H-3.67,H-2.25]
    let prev=base
    for(let i=1;i<ys.length;i++){
      const y=ys[i],start=off(base,.33*sin(i*.95),angle+.35*i,y)
      stem(w,prev,start,.43-.046*(i-1),.43-.046*i,pick(bark),10)
      prev=start
      for(let j=0;j<4;j++){
        const a=angle+j*PI/2+i*2.27+.49*R()
        const mid=off(start,1.11+R()*.5,a,.29+R()*.54)
        stem(w,start,mid,.169-i*.011,.095-i*.006,pick(bark),7)
        const end=off(mid,(1.01+R()*.77)*(i===7?.71:1),a+.43*R()-.21,.32+R()*.59)
        stem(w,mid,end,.107-i*.007,.056,pick(bark))
        for(let k=-1;k<=1;k++){
          const b=a+.81*k+R()*.2
          const joint=off(k<0?mid:end,.7+R()*.55,b,.38+R()*.68)
          stem(w,k<0?mid:end,joint,.063,.025,pick(bark))
          sprig(joint,b+.63)
          sprig(joint,b-.61)
        }
      }
    }
  }
  for(const [x,z,h,a] of [[-28.65,56.64,20.92,.2],[-18.42,56.36,19.73,1.6],[-9.64,57.35,20.64,1.04],[9.67,57.01,19.82,2.89],[18.43,56.59,21.04,.55],[28.88,56.67,19.65,1.71]])tree(x,z,h,a)
}

