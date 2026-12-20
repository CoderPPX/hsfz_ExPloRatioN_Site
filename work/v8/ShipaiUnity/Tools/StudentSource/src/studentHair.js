// Hair coordinates: a=0 at the forehead. t=0 at the whorl, 1 along the
// hairline and (for loose ends) t>1. Tangents are in the head's local frame.
import {scalp} from './studentFace.js'
const {sin,cos,min,max,abs,PI,exp,hypot}=Math,TAU=2*PI
const add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>{let d=hypot(...a)||1;return a.map(v=>v/d)}
const smooth=(a,b,x)=>{const f=max(0,min(1,(x-a)/(b-a)));return f*f*(3-2*f)}
const bell=(x,w)=>exp(-((x/w)**2))
const mix=(a,b,s)=>a+(b-a)*s
const az=a=>Math.atan2(sin(a),cos(a))
// parting, depth at the crown, length of fringe, side volume, comb bias
const looks=[
 [-.05,.008,.034,.004, .015], // short, textured
 [-.59,.014,.021,.006, .35], // side part
 [ .12,.005,.002,.002,-.04], // crew
 [ .36,.019,.041,.010,.14], // layered
 [-.4, .013,.009,.004, .31], // swept up
 [ .64,.012,.034,.006,-.71], // tapered
 [-.22,.011,.043,.008, .025],// chin-length bob
 [ .41,.008,.008,.005,-.04], // low pony
 [-.05,.008,.008,.005, .02], // bun
 [-.42,.009,.029,.006, .13], // high pony
 [ .35,.016,.038,.009,-.23], // crop
 [ .07,.011,.018,.009,-.07]  // longer bob
]
export function buildHair(ctx){
 const {model,detail,material,tint,point,ix,joint,hairFlow,pattern}=ctx
 const [part,depth,fringe,volume,comb]=looks[model]
 const bob=model===6||model===11, crop=model===2, up=model===4
 const bound=model===7||model===8||model===9
 const root=[0x211e1d,0x2a2320,0x1e1d1d,0x241e1c,0x1f1e20,0x211d1b,0x262222,0x231f1f,0x1f1d1d,0x231d1b,0x2c2420,0x211d1f][model]
 let state=7821+701*model
 const random=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const noise=()=>2*random()-1
 material('hair')
 function put(p,tone,d){
   if(hairFlow)hairFlow[joint.length]=d
   point(2,tint(root,tone),...p)
 }
 function quad(q,stride){ix.push(q,q+stride,q+1,q+1,q+stride,q+stride+1)}
 function hairline(a){
   const x=abs(az(a)),e=smooth(.39,1.44,x),arc=smooth(1.71,2.51,x)
   return .166-.051*e-(bound?.056:.064)*arc+.004*bell(x-.57,.18)
    -.004*bell(az(a-part),.22)+.004*sin(3*a+model)*arc+.00165*sin(7*a+model)+.00094*sin(13*a-model)
 }
 function sweep(a,t){
   const forward=.5+.5*cos(a)
   return a+(1-t)*(.11+forward*(.57*comb-.35*sin(a-part)))+.024*sin(5*a+3*t)*sin(PI*t)
 }
 function cap(a,t){
   const theta=sweep(a,t),x=abs(az(theta)),front=smooth(1.51,.38,x)
   const edge=bob?mix(hairline(a),.112,smooth(.78,1.38,abs(az(a)))):hairline(a)
   const y=.22-(.22-edge)*t*t*(2.42-1.42*t)
   const v=scalp(model,y,PI*.5-theta)
   const stripe=sin(a*19+.7*sin(a*7)+3*t)+.53*cos(a*31+model-4*t)
   const valley=bell(az(a-part),.088)*front*smooth(.01,.37,t)
   const thick=depth*(.91-.31*valley+.062*stripe*t)
   const tuft=up?.007*front*sin(t*PI):0
   const edgeFade=smooth(1.02,.65,t)
   const radius=(.0018+volume*(bob?1:edgeFade)+(.001+.6*volume)*front+.00074*stripe+smooth(1.5,2.4,x)*(.002+.0035*(!detail)))*smooth(0,.47,t)
   const lift=thick*(1.-.84*t*t)+tuft+.0027*stripe*t*(1-t)
   v[0]+=sin(theta)*radius+part*.019*(1-t)**2-comb*.032*front*sin(t*PI)
   v[1]+=lift
   v[2]+=cos(theta)*radius-.019*(1-t)**2
   return v
 }
 const dir=(a,t)=>unit(add(cap(a,min(1,t+.006)),cap(a,max(0,t-.006)),-1))
 const radial=([x,y,z])=>unit([x,max(0,y-.114)*.96,z+.007])
 function extended(a,t){
   if(t<=1)return cap(a,t)
   const u=t-1,P=cap(a,1)
   let x=abs(az(a))
   if(bob&&x>1.004){
    const f=smooth(1.004,1.45,x),v=min(1,u)
    const end=(model===11?-.064:-.008)-.013*cos(a)+.003*sin(9*a+.48)
    const y=mix(P[1],end,v)
    const side=.016*sin(PI*v)-.004*v*v
    return [P[0]+side*sin(a)+.004*sin(2*v+a)*v,y,P[2]+side*cos(a)+(.01+.015*f)*v**2]
   }
   return [P[0],P[1]-.037*u,P[2]+.004*u]
 }
 // A closed underlayer keeps the hairline opaque at grazing angles.
 const seg=detail?56:24,rows=detail?14:8,start=joint.length
 for(let j=0;j<=rows+1;j++)for(let i=0;i<seg;i++){
   const a=i*TAU/seg,t=max(.006,min(j/rows,1)),v=cap(a,t),n=radial(v),inset=j>rows
   const curtain=bob&&inset&&abs(az(a))>1.03
   put(curtain?extended(a,1.15):add(v,n,inset?-.014:0),inset?.66:.75+.14*sin(21*a+t*3),dir(a,t))
   if(j<=rows){
    const q=start+j*seg+i,r=q+(i===seg-1?1-seg:1)
    ix.push(q,q+seg,r,r,q+seg,r+seg)
   }
   if(!j&&i>1)ix.push(start,start+i-1,start+i)
 }
 // Each blade is a curved, tapered fan. Edge strands are fine two-vertex
 // ribbons. The larger clumps have a raised ridge for more natural highlights.
 function blade(fn,r,N,shade,fine=false,normal=radial){
   const m=fine?2:3,offset=joint.length
   let p=fn(0),last=p
   for(let j=0;j<=N;j++){
    const u=j/N,next=j<N?fn((j+1)/N):p
    let axis=unit(add(next,last,-1)),n=normal(p,u)
    const side=unit(cross(n,axis))
    n=unit(cross(axis,side))
    const w=r*(.62+.44*sin(PI*u))*(1-(detail?.977:.68)*smooth(.61,1,u))
    for(let h=0;h<m;h++){
     const k=2*h/(m-1)-1
     const v=add(add(p,side,k*w),n,(1-abs(k))*.215*w)
     // A blade's U follows its width, V follows the actual curl. Keep
     // strand breakup on the lock as the head and ponytail turn.
     pattern[joint.length]=[(offset%177)*.004+k*r*12,u,.1,0]
     put(v,shade*(.86+.28*(1-abs(k))+.035*k)*(.92+.08*sin(PI*u)),axis)
     if(h<m-1&&j<N)quad(offset+j*m+h,m)
    }
    last=p;p=next
   }
 }
 const count=detail?74:22
 for(let i=0;i<count;i++){
   const a=(i+.19*noise())/count*TAU
   const f=abs(az(a))
   const ramp=bob?smooth(.98,1.18,f):0
   const rootT=.055+.21*random(),endT=1+(.58+.37*random())*ramp+.013*noise()
   const drift=noise()*(crop?.038:.087),wave=(.2+random())*.021
   const na=noise()
   function path(u){
    const t=mix(rootT,endT,u)
    let ang=a+drift*sin(PI*u)+wave*sin(TAU*u)
    if(bound)ang+=sin(a)*.26*sin(PI*u)
    const v=extended(ang,t)
    const h=-.0038*(1-smooth(.03,.36,u))+.0015*sin(PI*u)+ramp*.001+.0004*na
    return add(v,radial(v),h)
   }
   const half=(detail?.0058:.014)*(1+noise()*.31)*(crop?.74:1)
   blade(path,half,detail?12:5,.96+.16*noise())
 }
 // Sub-locks above the cap diverge towards the temples. Their tips never
 // share a contour; scattered flyaways break the silhouette in side views.
 if(detail)for(let i=0;i<123;i++){
   const a=TAU*(i+.34*noise())/123,side=abs(az(a))
   const r=.04+.24*random(),e=bob&&side>1.115?1.19+.87*random():.71+.285*random()
   const arc=.047*noise(),rise=(crop?.0009:.0018)*(.7+random()*1.94)
   blade(u=>{
     const v=extended(a+arc*sin(u*PI),mix(r,e,u))
     return add(v,radial(v),rise*sin(PI*u)-.0003)
   },.00042+.00114*random(),9,1.29+.33*noise(),true)
 }

 if(bob){
   const n=detail?38:15,m=detail?7:4,j0=joint.length
   for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const a=mix(1.017,TAU-1.017,i/n),t=0.968+.942*j/m
    const v=extended(a,t)
    put(add(v,radial(v),.0015),.83+.1*sin(9*a),unit(add(extended(a,t+.01),v,-1)))
    if(i<n&&j<m)quad(j0+j*(n+1)+i,n+1)
   }
   for(const s of [-1,1])for(let i=0;i<(detail?13:3);i++){
    const a=s*(1.02+random()*.42)
    const w=.041*noise(),b=.81+.235*random()
    blade(u=>extended(a-.058*sin(u*PI)+w*u,.68+u*(b+.32)),.004+random()*.004,detail?11:5,1.07+.31*noise())
   }
 }
 // Fringes grow from the part toward either temple. Taper each group at a
 // different height. The shorter inner wisps follow the underlying forehead.
 function bang(a,fine){
   const v=az(a-part),x=abs(az(a)),s=Math.sign(v)
   const side=smooth(.68,1.13,x),parted=model===3||model===11||model===1||model===5||bound
   const lift=parted?.5*bell(v,.28):0
   const reach=min(.048,fringe*(1-lift)*(.73+.43*random())*(1-.38*side))
   const curve=(.72+.42*random())*(comb-.10*sin(a)+(parted?.265:.113)*s)
   const seed=noise(),start=.23+.28*random()
   const len=1+reach/.124
   const height=(crop?.0011:up?.010:.0035)+.001*seed
   const fly=fine?.0024*random():0
   const width=fine?.00025+random()*.00063:(detail?.0053:.012)*(.63+.79*random())
   const path=u=>{
     const t=mix(start,len,u)
     const theta=a-curve*(1-u)+.05*seed*sin(PI*u)
     let b=cap(theta,min(1,t)),m=smooth(.72,1.1,t)
     if(t>1){
       b[1]=max(.118-.014*smooth(.65,1.2,x),b[1]-(t-1)*.124)
       const low=scalp(model,b[1],PI*.5-theta)
       b[0]=mix(b[0],low[0]+.005*sin(theta),.5)
       b[2]=max(b[2],low[2]+.004)
     }
     return add(b,radial(b),-.003*(1-smooth(0,.22,u))+height*sin(PI*u)+(.0018+fly)*m)
   }
   blade(path,width,detail?11:5,(fine?1.36:1.02)+noise()*.44,fine)
 }
 const bangs=detail?36:11
 for(let i=0;i<bangs;i++)bang(1.23*(2*(i+.5+.32*noise())/bangs-1),false)
 if(detail)for(let i=0;i<82;i++)bang(1.186*noise(),true)
 for(const s of [-1,1]){
   const n=detail?10:2
   for(let i=0;i<n;i++){
    const t=i/n,thin=i>=4
    const a=s*(1.184+.184*t),h=(bob?.048:crop?.097:bound?.086:up?.094:.085)+.009*noise()
    const w=(.003+.0013*random())*(thin?.31:1)
    blade(u=>{
      const v=cap(a,.74+.26*min(1,u*2))
      v[1]=mix(v[1],h,smooth(.34,1,u))
      v[0]+=s*.004*sin(PI*u)
      v[2]+=.002*sin(PI*u)+.001*t*u-.006*u*u
      return v
    },w,detail?9:4,.92+.25*noise(),thin)
   }
 }
 if(detail&&!bob){
   // Fine taper at the nape fills the transition behind both ears.
   for(let i=0;i<28;i++){
    const a=mix(1.83,TAU-1.83,(i+.43*noise())/28)
    const h=.004+.009*random(),sway=.029*noise()
    blade(u=>{
      const v=cap(a+sway*u,.79+.21*min(1,u*1.67))
      v[1]-=h*smooth(.54,1,u)
      v[2]+=.003*smooth(.61,1,u)
      return add(v,radial(v),.0012*sin(PI*u))
    },.001+.002*random(),7,.93+.33*noise(),true)
   }
 }
 if(bound){
   const bun=model===8,high=model===9
   if(!bun)material('ponytail')
   const j=joint.length,N=detail?19:10,M=detail?10:6
   const Y=bun?.205:high?.156:.085,Z=bun?-.082:-.105
   const curve=(a,u)=>{
     if(bun){
       const b=PI*(u-.48)
       return [.048*cos(a)*cos(b),Y+.049*sin(b),Z+.048*sin(a)*cos(b)+.023*sin(b)]
     }
     const r=.005+.016*sin(PI*u)**.62+.018*(1-u)
     const y=Y+.012-.213*u-.015*high*u
     return [r*cos(a)+.016*sin(PI*1.8*u)*u,y,Z-.026*sin(PI*u)-.041*u+r*sin(a)]
   }
   for(let k=0;k<=M;k++)for(let i=0;i<N;i++){
     const u=k/M,a=i*TAU/N
     const p=curve(a,u),d=unit(add(curve(a,min(u+.006,1)),curve(a,max(0,u-.006)),-1))
     put(p,.86+.19*cos(7*a+2*u),d)
     const q=j+k*N+i,r=q+(i===N-1?1-N:1)
     if(k<M){
       if(bun)ix.push(q,q+N,r,r,q+N,r+N)
       else ix.push(q,r,q+N,r,r+N,q+N)
     }
     if(i>1&&(k===M||!k))ix.push(q-i,q,q-1)
   }
   if(!bun){
     const j0=joint.length
     for(let k=0;k<3;k++)for(let i=0;i<N;i++){
       const a=TAU*i/N,u=.055+.033*k
       const p=curve(a,u)
       put(add(p,[cos(a),0,sin(a)],.006),.55+.25*k,[sin(a),0,-cos(a)])
       const q=j0+k*N+i,r=q+(i===N-1?1-N:1)
       if(k<2)ix.push(q,r,q+N,r,r+N,q+N)
     }
   }
   if(detail)for(let i=0;i<23;i++){
     const a=i*TAU/23,w=.13*noise(),length=.82+.18*random()
     const at=u=>a+u*(bun?2.35:.31)+w*sin(4*u)
     blade(u=>{
       const f=at(u),v=curve(f,u*length)
       return add(v,[cos(f),0,sin(f)],.002+.005*sin(PI*u))
     },.006+.003*noise(),9,.95+.21*noise(),false,(v,u)=>[cos(at(u)),0,sin(at(u))])
   }
 }
 material('plain')
}

