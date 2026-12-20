// Head sections in millimetres: elevation, half-breadth, facial and occipital extent.
// The ear canal is near Z=0. Angles and dimensions at the public boundary are in radians and metres.
const {PI,exp,sin,cos,abs,sqrt,max,min,pow}=Math
const bands=[
 [-6,7,68,51],[-4,17,75,42],[0,26,79,31],[8,37,83,10],[17,48,85,-7],
 [27,56,86.5,-25],[40,64,88,-64],[51,68,88.6,-79],[62,71,88.75,-88],
 [77,75.5,88.7,-96],[89,76.6,88.45,-99],[103,76.7,88.23,-101],[119,77,89,-102],
 [136,78,89,-101],[151,77,86,-97],[166,74,81,-91],[180,68,71,-84],
 [193,58,60,-72],[204,46,46,-57],[213,31,30,-39],[219,13,8,-20],[220,0,-6,-6]
]
const mix=(a,b,t)=>a+t*(b-a),sat=t=>min(1,max(0,t))
const bell=(x,c,r)=>exp(-(((x-c)/r)**2))
const widthScale=[1.007,.970,1.020,.991,.979,1.022,.986,.944,.961,.985,.939,.969]
const angular=[.056,-.033,.082,-.043,.027,.014,-.011,-.066,.013,-.039,-.042,-.006]
function section(model,y) {
 let i=1
 while(i<bands.length-1&&y>bands[i][0])i++
 const A=bands[i-1], B=bands[i], P=bands[max(i-2,0)], Q=bands[min(i+1,bands.length-1)]
 const d=B[0]-A[0],t=sat((y-A[0])/d)
 const col=j=>mix(A[j],B[j],t*t*(3-2*t))+d*t*(1-t)*((1-t)*(B[j]-P[j])/(B[0]-P[0])-t*(Q[j]-A[j])/(Q[0]-A[0]))
 const jaw=bell(y,29,32), chin=bell(y,6,19)
 const chinWidth=[.081,-.054,.052,-.079,.016,-.036,-.068,-.112,-.040,-.075,-.031,-.089][model]
 const w=col(1)*widthScale[model]*(1+angular[model]*jaw+chinWidth*chin)
 return [w,col(2)+(model>=6?-1:0)+1.62*cos(1.1*model)*bell(y,11,25),col(3),2.09+.42*bell(y,88,58)]
}
function outline(row,ang){
 const [w,f,b,h]=row,x=cos(ang),v=sin(ang)
 const seam=(b+f)*.5
 return [x*w,v>0?seam+.5*(f-b)*pow(max(0,1-pow(abs(x),h)),1/h):seam+.5*(f-b)*v]
}
export function scalp(model,y,angle){
 const [x,z]=outline(section(model,y*1000),angle)
 return [.001*x,y,.001*z]
}

const blend=(a,b,t)=>{
 let r=0
 for(let i=0;i<=16;i+=8)r+=Math.round(mix((a>>i)&255,(b>>i)&255,sat(t)))<<i
 return r
}

export function buildFace(ctx){
 const {model,female,k,skin,hair,detail,point,joint,ix,tint,material}=ctx
 const m=model,eX=[30.3,32.45,33.9,30.1,33.2,31.6,33.2,29.3,30.1,32.2,31.7,30.9][m]
 const eSize=[14.9,14.1,15.7,13.9,15.2,15.5,15.3,13.6,14.8,15.5,14.4,15.2][m]
 const eOpen=[.89,1.03,.802,.81,.993,.914,.97,1.08,1.052,.852,.956,1.03][m]
 const lipY=[41.1,42.8,40.2,39.2,43.1,40.8,43.2,40.7,42.5,43.9,39.9,42][m]
 const lipW=[24.4,20.8,25.9,21.6,22.5,25.1,22,19.4,22.6,24.1,21.3,20.8][m]
 const mood=[1.1,3.4,1.82,.36,.7,2.96,3.0,1.82,1.15,3.46,.75,2.6][m]
 const bridge=[.91,.87,1.015,.936,1.036,.908,.86,.8,.891,.91,.854,.86][m]
 const arch=[1.56,.41,2.37,2.85,.48,.963,2.67,1.69,.41,2.12,-.17,1.12][m]
 const nasalMid=[.3,-1.1,1.7,-1.8,2.4,.3,2.35,.2,1.65,.87,-.72,2.06][m]
 const nasalWidth=[1.12,.94,1.108,.926,.975,1.029,1.003,.856,.953,.963,.958,.902][m]
 const lipFull=[.97,.9,.94,1.14,.854,1.017,1.059,1.04,.91,.972,1.12,.995][m]
 const cheekPad=[1.6,2.4,1.92,1.41,1.8,2.08,2.45,1.87,2.51,1.93,2.28,2.2][m]
 const suture=x=>lipY+mood*(x/lipW)**2+.37*cos(x*.38)+.66*sin(x*.084)*cos(m+1.3)
 // The full mid-face is continuous, including nasal bridge, cartilage, inner eye
 // corners and vermilion rolls. Accessories use this same field to avoid floating.
 function depth(x,y,row=section(m,y)){
  const signedX=x
  x=abs(x)
  const [w,f,b,h]=row
  let z=.5*(f+b)+.5*(f-b)*pow(max(0,1-pow(x/max(w,.01),h)),1/h)
  const brows=bell(x,26,22)*bell(y,118+.115*(x-eX),9.3)
  const socket=bell(x,eX,16.2)*bell(y,104+.114*(x-eX),10.5)
  const cheek=bell(x,37,20)*bell(y,74+.365*(x-eX),24)
  z+=cheekPad*cheek+(female?2.01:2.65)*brows-4.94*socket
  z-=.51*bell(x,53,16)*bell(y,52,24)+.84*bell(x,15.5+.46*(65-y),4.1)*bell(y,54,12)
  const u=x/nasalWidth,v=y-nasalMid
  const root=(female?6.86:8.15)*bell(v,87,24)*bell(u,0,max(5,10+.105*(v-80)))
  const tip=11.58*bell(v,72,8.49)*bell(u,0,9.75)
  const septum=4.65*bell(v,65,5.5)*bell(u,0,3.23)
  const wing=(female?6:6.76)*bell(v,68,6.2)*bell(u,10.94,5.8)
  z+=(root+tip+septum)*bridge+wing-1.7*bell(v,64,2.6)*bell(u,8,3.8)
  const dv=y-suture(signedX)
  const orb=bell(x,0,lipW*.83)
  z+=orb*(2.9*bell(y,43,17)+2.25*bell(dv,3,4.2)+2.66*bell(dv,-3.6,3.6)-1.56*bell(dv,-11.08,4.82))
  z+=.78*bell(x,4,2.5)*bell(y,54,7)-1.6*bell(x,lipW,4.7)*bell(y,lipY,4.2)
  return z
 }
 // Parameter patches use the x/y tangent convention on the positive half-face.
 const chinLift=[3.7,1.64,5.38,-1.58,2.29,.42,6.32,2.13,7.92,4.27,1.63,5.98][m]
 // A subtle lateral shift at the nose, chin and lip corners breaks bilateral symmetry.
 const put=(j,c,x,y,z)=>{
   const t=sat((z+1)/66)*sat((130-y)*.02)
   const dx=(1.53*cos(m)*bell(y,14,24)+.79*sin(2*m+.8)*bell(y,68,23))*t
   const dy=x*.021*sin(m*5.23+.8)*t
   point(j,c,.001*(x+dx),.001*(j===19?y-104:y+dy+chinLift*sat(1-y/68)**2),.001*z)
 }
 function grid(n,v,side,emit){
  let first=joint.length
  for(let r=0;r<=v;r++)for(let i=0;i<=n;i++){
   emit(i/n,r/v)
   if(i&&r){
    const a=first+(r-1)*(n+1)+i-1,b=a+n+1
    if(side>0)ix.push(a,a+1,b,b,a+1,b+1)
    else ix.push(a,b,a+1,b,b+1,a+1)
   }
  }
 }
 // A single tube with shared cross-sections gives frames, eyelids and ear
 // cartilage smooth normals even at grazing angles.
 function strand(j,count,rays,at,side=1){
  let first=joint.length
  const data=[]
  for(let i=0;i<=count;i++)data.push(at(i/count))
  for(let i=0;i<=count;i++){
   const [x,y,z,r,c]=data[i],a=data[max(i-1,0)],b=data[min(i+1,count)]
   let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
   let f=1/max(.00001,Math.hypot(dx,dy,dz))
   dx*=f;dy*=f;dz*=f
   const u=Math.hypot(dx,dy),nx=u<1e-4?1:-dy/u,ny=u<1e-4?0:dx/u
   for(let k=0;k<rays;k++){
    const ang=k*2*PI/rays,p=r*cos(ang),q=r*sin(ang)
    put(j,c,side*(x+nx*p-dz*ny*q),y+ny*p+dz*nx*q,z+u*q)
    if(i){
     const h=first+(i-1)*rays,a=h+k,b=h+(k+1)%rays
     if(side>0)ix.push(a,b,a+rays,b,b+rays,a+rays)
     else ix.push(a,a+rays,b,b,a+rays,b+rays)
    }
   }
  }
 }
 function complexion(x,y){
  const u=abs(x)
  const lids=bell(u,eX,18)*bell(y,105+.155*(u-eX),11.4)
  const lowFringe=m===0||m===3||m===5||m===6||m===11
  const hairShadow=bell(y,(lowFringe?157:169)-20*(u/78)**3,lowFringe?24:16)
  const shade=.992-.119*(u/78)**3-.138*bell(y,0,11)-.197*hairShadow-.15*lids
    -.074*bell(y,90,11)*bell(u,9,4)-.048*bell(y,lipY+4,7)*bell(u,lipW,4)
    -.038*bell(y,99,3.7)*bell(u,eX+1,12)
  const flush=bell(u,38,22)*bell(y,76+.4*(u-eX),23)+.72*bell(u,0,15)*bell(y,70+nasalMid,9)
  const fold=.045*bell(u,15.5+(65-y)*.49,3.39)*bell(y,55,13.2)+.041*bell(u,eX,16)*bell(y,92+(u-eX)*.12,3.31)
  const under=fold+.152*bell(y,63+nasalMid,3.4)*bell(u,8,7.5)+.057*bell(y,lipY-11,5)*bell(u,0,16)
  return tint(skin,shade+.024*flush-under,shade-.032*flush-under-.035*lids,shade-.028*flush-under-.013*lids)
 }
 material('skin')
 const levels=detail?[-6,-4,-1,3,7,11,15,20,24,27,30,32,34,36,38,40,42,44,46,48,50,53,56,59,61,63,65,67,69,71,73,75,78,81,85,89,92,95,98,100,102,104,106,108,110,112,115,118,121,124,128,132,137,145,154,164,174,184,194,204,212,218,219.95]:
 [-5,4,15,28,36,42,49,60,64,69,74,82,91,99,104,110,119,129,145,164,184,203,217]
 const front=detail?72:20,rear=detail?20:8,n=front+rear
 const first=joint.length
 for(let r=0;r<levels.length;r++){
  const y=levels[r],row=section(m,y)
  for(let i=0;i<n;i++){
   const t=i*2/front-1
   const a=i<front?(1+(.51*t+.49*t**3))*PI/2:PI+PI*(i-front)/rear
   const [x,z]=outline(row,a)
   put(2,i<front?complexion(x,y):tint(skin,.875),x,y,i<front?depth(x,y,row):z)
   const l=first+r*n,u=l+i,v=l+(i+1)%n
   if(r)ix.push(u-n,u,v-n,v-n,u,v)
   if(i>0&&i<n-1){
    if(!r)ix.push(l,u,v)
    if(r===levels.length-1)ix.push(l,v,u)
   }
  }
 }
 // The lip line curves into the corner instead of being a single straight cut.
 material('lip')
 function mouth(s){
  const lo=blend(female?0xc97c70:0xb77366,skin,female?.125:.265)
  const n=detail?22:10
  grid(n,detail?6:2,1,(t,v)=>{
   const h=2*t-1,x=h*lipW,d=1-h*h
   const roll=s>0?4.8+.98*bell(abs(h),.26,.15)-.9*bell(h,0,.17):6.35
   const y=suture(x)+s*v*roll*d*lipFull
   let c=blend(tint(lo,s>0?.87:1.015),skin,.46*v**3+.22*h*h)
   c=blend(c,0x693631,.47*bell(v,0,.15))
   put(2,c,x,y,depth(x,y)+.33+.72*d*sin(v*PI))
  })
 }
 // Flip the winding for the lower roll.
 mouth(1)
 let begin=ix.length
 mouth(-1)
 for(let i=begin;i<ix.length;i+=3){let a=ix[i];ix[i]=ix[i+1];ix[i+1]=a}
 strand(2,detail?22:8,detail?4:3,t=>{
  const x=(2*t-1)*lipW,y=suture(x)
  return [x,y,depth(x,y)+.56,.17+.48*sin(PI*t),0x653732]
 })
 for(const s of [-1,1]){
  material('skin')
  // Recess under the nasal lobes and a raised, rolled rim on the ear.
  strand(2,detail?10:3,detail?5:3,t=>{
   const x=(4.4+7.25*t)*nasalWidth,y=64.1+nasalMid+1.32*sin(t*PI)+.2*t
   return [x,y,depth(x,y)+.2,.18+1.015*sin(t*PI),blend(0x593326,skin,.46*(2*t-1)**2)]
  },s)
  const earX=77*widthScale[m]
  const earTone=tint(skin,.973,.868,.85)
  const ear=(a,r)=>[earX-1+(8+2.1*sin(a))*r*cos(a)+1.4*r*sin(a),85+26*r*sin(a),2.5-5.1*r*sin(a)-10.4*r*cos(a)]
  const segments=detail?22:8
  grid(segments,detail?6:2,-s,(t,v)=>{
    let r=v*.97+.03
    const a=2*PI*t,[x,y,z]=ear(a,r),h=2+4.7*bell(v,.77,.26)
    put(2,tint(earTone,.73+v*.26),s*(x+.82*h),y,z+.72*h)
  })
  grid(segments,detail?3:1,s,(t,v)=>{
    const [x,y,z]=ear(2*PI*t,v*.99+.01)
    put(2,tint(earTone,.92),s*(x-7+10*v**3),y,z-8+11*v**3)
  })
  if(detail){
   for(const l of [1,.56])strand(2,22,6,t=>{
    const [x,y,z]=ear(-1.6+t*4.36,l)
    return [x+4.28,y,z+3.52,.95+1.53*l*sin(t*PI),earTone]
   },s)
  }
  const center=eX+s*.41*sin(m),half=eSize+s*.28*cos(m)
  const inner=t=>-.25+arch*(t-.5)+.33*s*cos(3*m)
  const aperture=(t,h)=>{
   const q=max(0,sin(t*PI)),a=h>0?(5.38-.47*t):(-3.84+.27*t)
   return 104+inner(t)+a*eOpen*q**(.71+.13*sin(m*1.3))*(1+.044*s*sin(m*3.1+.3))
  }
  const sclera=(x,y)=>{
   const h=(x-center)/half
   return depth(x,104)+.96+3.92*(1-h*h)-.049*(y-104)**2
  }
  const segmentsEye=detail?20:8
  material('eye')
  grid(segmentsEye,detail?5:2,s,(t,v)=>{
   const x=center+(2*t-1)*half,y=mix(aperture(t,-1),aperture(t,1),v)
   const c=blend(0xcfc5b9,0xb78477,.66*bell(t,0,.147)+.28*bell(t,1,.19))
   put(19,tint(c,.96-.22*v**3),s*x,y,sclera(x,y))
  })
  // The iris is clipped to the actual eyelid shape and follows the blink joint.
  material('iris')
  const irisX=center-.77+s*.48*cos(m),rad=5.9+.21*sin(m*.81)
  grid(detail?18:6,detail?10:2,s,(u,v)=>{
   const x=irisX+(2*u-1)*rad,t=.5+(x-center)/(2*half),y0=104.7
   const dy=rad*sqrt(max(0,1-(u*2-1)**2))
   const y=mix(max(y0-dy,aperture(t,-1)),min(y0+dy,aperture(t,1)),v)
   const radius=Math.hypot(x-irisX,y-y0)/rad
   const iris=blend(0x281a17,0x6e4830,sat((106-y)*.146))
   let c=blend(0x15151a,iris,sat((radius-.43)*9)*sat((1-radius)*6))
   if(!detail)c=0x30221e
   put(19,c,s*x,y,sclera(x,y)+.41+.52*(1-radius*radius))
  })
  if(detail){
   const x=irisX-s*1.9,y=106.1
   grid(6,1,s,(u,v)=>{
    const dx=(u-.5)*1.78,dy=(v*2-1)*sqrt(max(0,.79-dx**2))
    put(19,0xeee7dc,s*(x+dx),y+dy,sclera(x+dx,y+dy)+1.13)
   })
  }
  for(const h of [1,-1]){
   material('skin')
   if(detail)grid(segmentsEye,4,s*h,(t,v)=>{
    const x=center+(2*t-1)*half,y=aperture(t,h),edge=sclera(x,y)
    const yy=y+v*h*4.17
    const z=mix(edge+.52,depth(x,yy)+.05,v)+.51*sin(v*PI)
    put(19,tint(skin,.85+.147*v),s*x,yy,z)
   })
   material(h>0?'hair':'skin')
   strand(19,segmentsEye,detail?4:3,t=>{
    const x=center+(2*t-1)*half,y=aperture(t,h)
    return [x,y,sclera(x,y)+.74,h>0?.39+.57*sin(t*PI):.27+.18*sin(t*PI),h>0?0x392521:0x9b6757]
   },s)
  }
  material('skin')
  if(detail)strand(2,18,4,t=>{
    const x=center+(2*t-1)*half,y=aperture(t,1)+2.96+1.34*sin(t*PI)
    return [x,y,depth(x,y)+.23,.079+.308*sin(t*PI),tint(skin,.77,.66,.60)]
  },s)
  material('hair')
  const brow=blend(tint(hair,1.69,1.53,1.39),skin,.045+.04*cos(3.42*m))
  const browRoot=[117.8,119.7,116.9,117.04,119.66,118.3,120.8,117.6,120.33,118.6,121.24,119.1][m]
  const peak=[.64,.61,.76,.63,.69,.78,.71,.72,.65,.64,.7,.74][m]
  const slope=[.2,-2.11,3.5,3.1,-1.91,2.3,1.24,.91,-.567,1.92,-1.22,.63][m]
  const browY=t=>browRoot+(.92-.42*t)*s*sin(m*2.51+.75)
     +(3.19+1.93*cos(m*1.57))*sin(t*2.82)+slope*t+(1.24+sin(m*.55))*bell(t,peak,.185)
  grid(detail?21:6,detail?4:1,s,(t,v)=>{
    const x=eX-17+t*(39.4+1.54*sin(m)),y=browY(t)+(v-.5)*(female?4.71:5.72)*(1+.183*cos(m*3.6))*(.66+.38*sin(PI*t)-.65*t**4)
    const c=blend(brow,skin,.132+.54*abs(2*v-1)**2+.42*bell(t,0,.12))
    put(2,c,s*x,y,depth(x,y)+.63-.35*v**2)
  })
  if(detail)for(let i=0;i<17;i++){
    strand(2,2,3,t=>{
      const q=.021+.054*i+t*(.036+.058*i/16),x=eX-17+(39.4+1.54*sin(m))*q,y=browY(q)+(2*t-1)*2.39*(1-q*q)
      return [x,y,depth(x,y)+.72,.23-.2*t,tint(brow,1+.28*sin(i*3))]
    },s)
  }
  if([1,3,8,10].includes(model)){
   material('frame')
   const frames=model===8?0x7c6250:model===1?0x505158:0x282931
   const round=model===1||model===8
   const shape=q=>Math.sign(q)*pow(abs(q),round?.91:.62)
   const thick=round?1.03:1.39
   strand(2,detail?38:12,detail?5:3,t=>{
    const x=34+26.75*shape(cos(2*PI*t)),y=103+(round?20.6:17.8)*shape(sin(2*PI*t))
    return [x,y,101-.0028*x*x,thick,frames]
   },s)
   strand(2,detail?10:2,detail?5:3,t=>[7.45*t,108-2.25*t*t,101.4,t?thick:1.07,frames],s)
   strand(2,detail?14:3,detail?5:3,t=>[60.4+(earX+3-60.4)*(1-(1-t)**3.6),107.6+2.4*sin(t*PI)-9*t**7,90.46-106*t,1.44+.49*t,frames],s)
  }
 }
 material('plain')
}
