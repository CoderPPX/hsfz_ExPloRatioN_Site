import * as T from 'three'
import {joints} from './students.js'
const P=Math.PI,{sin,cos,sqrt,abs,max,min}=Math
const V=(...a)=>new T.Vector3(...a),mat=(x=0,y=0,z=0,rx=0,ry=0,rz=0)=>new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z)
const step=v=>{v=min(1,max(0,v));return v*v*(3-2*v)}
const blend=(a,b,t)=>a.clone().lerp(b,step(t))
const zero=V(0,-1,0)
function aim(a,b,l){
 const dir=b.clone().sub(a),d=dir.length()
 return new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(zero,dir.normalize())).scale(V(1,d/l,1)).setPosition(a)
}
// Two-link solver with unequal segment lengths and an explicit bend plane.
function ik(a,b,pole,upper,lower){
 const d=b.clone().sub(a),dist=d.length(),n=d.normalize()
 const bend=pole.addScaledVector(n,-n.dot(pole)).normalize()
 const along=(dist*dist+upper*upper-lower*lower)/max(.0001,2*dist)
 return a.clone().addScaledVector(n,along).addScaledVector(bend,sqrt(max(.000035,upper*upper-along*along)))
}
// Knots store phase, value and first derivative. The stride distances agree
// with the navigation clock at nominal height (1.29 m/s and 3.24 m/s).
function curve(t,knots){
 let i=0
 while(i<knots.length-2&&t>knots[i+1][0])i++
 const [a,y,v]=knots[i],[b,z,w]=knots[i+1],q=(t-a)/(b-a)
 return y+(z-y)*q*q*(3-2*q)+(b-a)*q*(1-q)*(v*(1-q)-w*q)
}
const stroll={
 stride:1.3674,stance:.61,forward:.334,
 pitch:[[0,-.228,.91],[.111,0,0],[.367,0,0],[.48,.152,2.44],[.61,.764,4.9],
        [.653,.87,0],[.735,.48,-5.43],[.832,.016,-1.98],[.961,-.246,0],[1,-.228,.91]],
 lift:[[.61,0,0],[.69,.054,0],[.774,.032,-.31],[.838,.019,0],[.925,.047,0],[1,0,0]],
 swing:[[.679,-.376,.9],[.794,-.028,4.6],[.88,.263,2.32],[.947,.353,0]],
 pelvis:[[0,.895,-.21],[.064,.887,0],[.236,.934,0],[.368,.928,-.133],[.5,.895,-.21]]
}
const jog={
 stride:2.43,stance:.323,forward:.291,
 pitch:[[0,-.089,.94],[.068,0,0],[.139,0,0],[.232,.242,4.78],[.323,.945,7.37],
        [.444,1.326,0],[.65,.782,-4.82],[.778,.215,-3.46],[.924,-.134,0],[1,-.089,.94]],
 lift:[[.323,0,0],[.38,.093,2.22],[.494,.292,0],[.641,.178,-1.13],[.785,.12,-.083],[.906,.089,-.81],[1,0,0]],
 swing:[[.46,-.532,0],[.638,-.246,3.07],[.772,.146,2.56],[.922,.354,0]],
 pelvis:[[0,.917,-.93],[.135,.831,0],[.248,.877,.739],[.323,.932,.6],[.406,.962,0],[.5,.917,-.93]]
}
function shoe(g,phase,s){
 const angle=curve(phase,g.pitch),pitch=angle<0?-.077:.186,off=phase>g.stance
 // Roll the complete outsole around its rear edge and then its tip. Neither
 // contact edge slides while planted. The ankle itself is free to travel.
 const roll=(a,pivot)=>pivot*(1-cos(a))+.09*sin(a)
 const contact=(t,a,pivot,velocity)=>[t,g.forward-g.stride*t+roll(a,pivot),
   -g.stride+velocity*(pivot*sin(a)+.09*cos(a))]
 if(!g.travel){
   const a=g.pitch[0],b=g.pitch.find(p=>p[0]===g.stance)
   g.travel=[contact(g.stance,b[1],.186,b[2]),...g.swing,contact(0,a[1],-.077,a[2])]
   g.travel[g.travel.length-1][0]=1
 }
 const rz=roll(angle,pitch),yaw=s*(g===jog?.041:.073)
 const z=off?curve(phase,g.travel):g.forward-g.stride*phase+rz
 const y=.09*cos(angle)+pitch*sin(angle)+(off?curve(phase,g.lift):0)
 const pass=off?sin(P*(phase-g.stance)/(1-g.stance)):0
 const x=s*((g===jog?.038:.066)+.024*pass*pass)
 return mat(x+sin(yaw)*rz,y,z+(cos(yaw)-1)*rz,angle,yaw)
}
function stride(g,time){
 const running=g===jog,t=time*2*P,step=time%.5
 const feet=[shoe(g,time,-1),shoe(g,(time+.5)%1,1)]
 const x=-(running?.015:.027)*sin(t+.02)
 const twist=(running?.128:.084)*cos(t+.08),roll=-(running?.034:.049)*sin(t-.13)
 let y=curve(step,g.pelvis)
 const pelvis=mat(x,y,0,.016,twist,roll)
 // Slightly bend both knees even near full extension. Lower the pelvis
 // before the IK solve if a rolling shoe would otherwise stretch a shin.
 for(let i=0;i<2;i++){
   const a=V(i?.091:-.091,0,0).applyMatrix4(pelvis),f=feet[i].elements
   const limit=f[13]+sqrt(max(0,.856**2-(a.x-f[12])**2-(a.z-f[14])**2))-(a.y-pelvis.elements[13])
   y=.5*(y+limit-sqrt((y-limit)**2+.000021))
 }
 pelvis.elements[13]=y
 return {pelvis,feet,x,y}
}
export const lengths={walk:1.06,idle:4.2,run:.75,read:5.8,write:4.4,chat:3.4,eat:3.6,dine:3.6,watch:5.1,sleep:4.9,sing:3.2,lead:3.2,shoot:4.8,pass:4.8,guard:3.6,hello:2.73}
function pose(act,time){
 const t=time*P*2,b=sin(t),c=cos(t),breath=sin(2*t),sprint=act==='run',walk=act==='walk'||sprint
 const read=act==='read',write=act==='write',chat=act==='chat',eat=act==='eat'||act==='dine',watch=act==='watch',sleep=act==='sleep'
 const sit=read||write||chat||eat||watch,shoot=act==='shoot',pass=act==='pass',guard=act==='guard',sing=act==='sing'||act==='lead'
 const elapsed=time*4.8,armUp=step((elapsed-1.32)/.56)-step((elapsed-2.24)/.55)
 const jump=.235*max(0,1-((elapsed-1.95)/.218)**2),crouch=.125*max(0,1-((elapsed-1.55)/.23)**2)
 const gait=walk?stride(sprint?jog:stroll,time):null,idle=act==='idle'||act==='hello'
 const hip=walk?gait.y:sit?.084:shoot?.89+jump-crouch:guard?.774+.025*c:.941+.002*breath
 const x=guard?.42*b:walk?gait.x:sing?.025*b:idle?.017*b:0
 const out=Array(joints),at=(m,x,y,z)=>V(x,y,z).applyMatrix4(m)
 out[0]=walk?gait.pelvis:sleep?mat(0,.121,.102,-P/2):mat(x,hip,0)
 const spin=chat?.19*c:walk?-(sprint?.155:.085)*cos(t-.143):sing?.052*b:idle?.028*c:0
 const tilt=(read?.18:write?.32:chat?.095:eat?.14:watch?-.045:sprint?.188:walk?.048:shoot?.136*(1-armUp):guard?.228:0)+.009*breath
 const lean=walk?.02*sin(t-.4):sing?-.035*b:idle?-.013*b:0
 out[1]=walk?mat(x,hip,0,tilt,spin,lean):out[0].clone().multiply(mat(0,0,0,tilt,spin,lean))
 const gaze=(write?.45:read?.307:eat?.25:watch?-.028:shoot?-.284:0)+(walk?.014*sin(2*t+.7):.023*sin(3*t))
 const look=sleep?.39:chat?.42+.2*b:walk?-.82*spin+.015*c:eat?.024*b:.09*b
 out[2]=out[1].clone().multiply(mat(0,.524,.012,gaze+(walk?.05:idle?.057:.01)-(walk?.74:.33)*tilt,look,-.7*lean))
 // Walk cycles are shorter than a blink interval. Moving actors use the
 // character clock in the renderer rather than blinking at every heel strike.
 const blink=walk?1:sleep?.055:1-.96*Math.pow(max(0,c),130)
 out[19]=out[2].clone().multiply(mat(0,.104,0)).scale(V(1,blink,1))
 out[20]=out[0].clone().multiply(mat(0,0,0,sit?-1.52:0))
 if(sleep)out[21]=mat(0,.011+.006*b,.196)
 if(read)out[13]=mat(0,.377+.012*c,.394,-.993+.09*b)
 if(write){
   out[13]=mat(.011,.321,.403,0,.083)
   out[14]=mat(-.079+.031*sin(t*6),.332,.406+.026*b,0,-.64)
 }
 if(act==='dine')out[16]=mat(0,.345,.42)
 const bite=step((time-.16)/.29)-step((time-.61)/.27)
 if(eat){
   const mouth=at(out[2],0,.04,.097)
   const tip=V(-.045,.396,.423).lerp(mouth,bite)
   tip.y+=.035*sin(P*bite)
   out[15]=mat(0,0,0,.54-.88*bite,.85+1.29*bite)
   out[15].setPosition(tip.sub(at(out[15],0,-.033,.14)))
 }
 if(act==='lead')out[18]=mat(-.044,.55+.014*b,.229)
 // Ball starts at the right hand, bounces twice, leaves the fingers,
 // passes through the hoop, and returns from the rebounder's hands.
 let ball
 if(shoot){
   const a=V(-.29,1.01,.35),u=V(-.083,2.063,.421),ring=V(0,3.05,3.75)
   const rebound=V(-.42,1.12,3.69)
   if(elapsed<1.32)ball=V(-.29,.122+.888*(1-(2*((elapsed+.33)%.66)/.66-1)**2),.35)
   else if(elapsed<1.9)ball=blend(a,u,(elapsed-1.32)/.58)
   else if(elapsed<2.94){
     const dt=elapsed-1.9
     ball=u.clone().lerp(ring,dt/1.04);ball.y+=4.905*dt*(1.04-dt)
   }else if(elapsed<3.405){
     const dt=elapsed-2.94
     ball=V(0,3.05-4.07*dt-4.905*dt*dt,3.75+.31*dt)
   }else if(elapsed<3.83){
     const dt=elapsed-3.405
     ball=V(-.42*dt/.425,.122+4.43*dt-4.905*dt*dt,3.894-.48*dt)
   }else if(elapsed<4.04)ball=rebound
   else{
     const dt=elapsed-4.04
     ball=rebound.clone().lerp(a,dt/.76);ball.y+=4.905*dt*(.76-dt)
   }
   out[17]=mat(ball.x,ball.y,ball.z,time*P*12,0,.3)
 }
 for(const s of [-1,1]){
   const i=s===1?1:0,L=7+i,S=9+i,B=11+i,A=3+i,F=5+i
   const base=at(out[0],s*.091,0,0)
   if(sleep){
     out[L]=out[0].clone().multiply(mat(s*.092,0,0,-.053))
     out[S]=out[L].clone().multiply(mat(0,-.436,0,.104))
     out[B]=out[S].clone().multiply(mat(0,-.422,0,-.32))
   }else{
     let foot=V(s*(guard?.234:.105),.09,.043*s)
     if(walk){
       out[B]=gait.feet[i];foot.setFromMatrixPosition(out[B])
     }else if(sit)foot=V(s*.117,-.38,.414+.053*s)
     else if(shoot)foot.y+=jump
     else if(guard)foot.x+=.37*b+.044*sin(t*2)
     const knee=ik(base,foot,V(s*.063,0,1),.436,.422)
     out[L]=aim(base,knee,.436);out[S]=aim(knee,foot,.422)
     if(!walk)out[B]=mat(foot.x,foot.y,foot.z,0,s*.08)
   }
   const shoulder=at(out[1],s*.181,.427,0)
   if(walk||idle&&(act!=='hello'||i)){
     const swing=idle?.024*s*sin(t+.36):-s*(sprint?.572:.313)*cos(t-.19)
     const elbow=sprint?-1.464-.132*s*cos(t-.59):walk?-.331-.108*s*cos(t-.64):-.196+.022*breath
     const spread=s*(idle?.138:sprint?.233:.152+.019*s*sin(t-.04))
     out[A]=out[1].clone().multiply(mat(s*.181,.427,0,(sprint?.412:idle?.047:.097)+swing,-.063*s,spread))
     out[F]=out[A].clone().multiply(mat(0,-.303,0,elbow,sprint?-.106*s:-.091*s,(sprint?-.017:-.108)*s))
     continue
   }
   let target=V(s*.192,.37,.323)
   if(act==='hello'){
     const raise=step(min(time,1-time)*4.7)
     target=V(-.26,.777,.103).lerp(V(-.342+.074*sin(4*t),1.574+.02*b,.32),raise)
     target.z+=.163*sin(P*raise)
   }
   if(read)target=at(out[13],s*.133,.018,-.015)
   if(write)target=i?V(.154,.36,.382):at(out[14],.01,.049,-.031)
   if(chat)target=V(s*.189,.374+(i?.146*(1+b):.015*c),.344+.037*cos(3*t))
   if(watch)target=V(s*.103,.19,.314)
   if(sleep)target=V(s*.164,.135,.12)
   if(eat)target=i?V(.149,.399,.416):at(out[15],0,.016,0)
   if(sing)target=act==='lead'&&!i?at(out[18],0,0,0):V(s*(.243+.055*c),.843+.102*(1+b),.181+.119*sin(t+.3*s))
   if(guard)target=V(x+s*.528,1.344+.249*sin(2*t+s),.244)
   if(shoot){
    target=V(s*.24,1.013+.034*b,.28)
    if(elapsed<1.32&&!i)target=V(-.29,.856+.225*(ball.y-.122),.348)
    if(armUp>0)target.lerp(V(s*.121,hip+.904,.31),armUp)
   }
   if(pass)target=V(s*.158,.999+.129*step((elapsed-3.29)/.33),.29)
   const wrist=target.sub(shoulder).clampLength(.146,.612).add(shoulder)
   const elbow=ik(shoulder,wrist,V(.38*s,-1,-.51),.303,.31)
   out[A]=aim(shoulder,elbow,.303);out[F]=aim(elbow,wrist,.31)
 }
 if(walk){
   // The skirt swings about the waist along the two femurs' bisector.
   // Read both pitch angles in pelvic space so the waist still follows
   // yaw and lateral tilt, including at the end of the animation cycle.
   const inv=out[0].clone().invert()
   const pitch=leg=>{
     const e=inv.clone().multiply(leg).elements
     return Math.atan2(e[6],e[5])
   }
   out[20].multiply(mat(0,0,0,(pitch(out[7])+pitch(out[8]))*.5))
 }
 const pack=new Float32Array(12*joints)
 for(let i=0;i<joints;i++)if(out[i]){
   const e=out[i].elements
   for(let r=0;r<3;r++)for(let j=0;j<4;j++)pack[i*12+r*4+j]=e[j*4+r]
 }
 return pack
}
export function bakeClips(){
 return Object.entries(lengths).map(([act,duration])=>{
   const count=act==='shoot'?144:act==='walk'||act==='run'?84:act==='idle'?92:60
   const keys=new Float32Array(joints*12*count)
   for(let i=0;i<count;i++)keys.set(pose(act,i/count),i*joints*12)
   return {act,count,duration,keys}
 })
}

