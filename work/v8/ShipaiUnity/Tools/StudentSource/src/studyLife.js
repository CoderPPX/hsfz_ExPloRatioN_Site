import {foodPoint,annexTables,tableUnits} from './diningPlan.js'
import {bays,frontSign,rise,roomPoint} from './plan.js'

const pi=Math.PI, half=pi/2, sides=[-1,1]
// Same horizontal transform as World.at. The gym also scales its floor plan,
// never the heights. These positions stay in JS campus coordinates until export.
function frame(x,z,a,k=1){
  const c=Math.cos(a)*k,s=Math.sin(a)*k
  return (u,v)=>[x+c*u+s*v,z-s*u+c*v]
}
const gym=frame(...frame(-84,-42,-.34)(-1.4,0),-.34,.79)
const track=frame(4,-140,-.69)
const facing=([x,z],[X,Z])=>Math.atan2(X-x,Z-z)

export function studyLife(){
  const seats=[],runners=[],courts=[],performers=[],views=[]
  const seat=([x,z],y,a,act)=>seats.push({x,y,z,a,act})
  // View yaw starts at -Z, whereas a seated character's forward is +Z.
  function view(name,ref,[x,z],y,[X,Z],pitch,zoom=1){
    views.push([name,ref,x,y,z,Math.atan2(X-x,z-Z),pitch,zoom])
  }
  // One stable arrangement per room, without advancing World.rand() or
  // changing the colour / clutter choices of any classroom on the next load.
  let state=8701
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  const index=n=>Math.floor(random()*n)

  for(const side of sides)for(let f=2;f<=6;f++)for(let group=0;group<bays.length;group++){
    // Keep student IDs, looks and the shared random sequence stable when
    // the two east fifth-floor classes exchange rooms.
    const i=side===1&&f===5&&(group===2||group===3)?5-group:group
    const p=(u,v)=>roomPoint(side,i,u,v),floor=(f-1)*4.05+rise
    // East 404 is the filmed after-school arrangement. Every chair is
    // inverted ON a desk. There are no upright seats in this variant.
    if(side===1&&f===4&&i===3)continue
    if(side===-1&&f>=5&&i===4){
      // West 505/605 have four study tables and round stools instead.
      for(const u of sides)for(const v of sides){
        const x=u*1.71,z=-1.84+v*1.62
        for(const s of sides)for(const k of sides){
          if(s===1&&k===u)continue
          const point=p(x+.64*k,z+.92*s),chat=u===v&&s<0
          seat(point,floor+.495,facing(point,p(x+(chat?0:.64*k),z)),chat?'chat':k===v?'read':'write')
        }
      }
      if(f===5)view('西 505 · 小组自习','圆凳与讨论桌',p(.08,1.64),floor,p(-1.28,-1.12),.185,1.13)
      continue
    }
    // Classroom.seat: chair centre 402 mm behind the desk before .95
    // plan scaling. Compute the heading from the actual transformed desk.
    const front=frontSign(side,i),chosen=new Set()
    function place(r,c,act,turn=0){
      const u=-front*(-2.50+.828*r),v=-4.73+.94*c+(c>=3?.81:0)
      const point=p(u-front*.402,v)
      seat(point,floor+.4985,facing(point,p(u,v+turn)),act)
      chosen.add(6*r+c)
    }
    const example=side>0&&f===5&&i===2
    const pair=example?2:1+index(5),col=example?1:[0,1,3,4][index(4)]
    place(pair,col,'chat',.32)
    place(pair,col+1,'chat',-.32)
    if(example){place(0,3,'write');place(1,1,'read');place(3,4,'write')}
    const count=9+index(4)
    while(chosen.size<count){
      const id=index(42)
      if(!chosen.has(id))place(Math.floor(id/6),id%6,chosen.size%2?'write':'read')
    }
    if(example)view('东 503 · 课间','同桌与自习',p(3.64,-4.31),floor,p(-.16,-2.12),.17,1.08)
  }

  // Reading tables under the library windows. The east wall faces the road, the new door faces south.
  const library=frame(-94,15,half)
  for(const wing of sides)for(let j=0;j<4;j++)for(const side of sides){
    const x=wing*9.32+.68*side,z=5.75-5*j,t=j%2?side:-side
    seat(library(x,z+t*1.02),2.93,-t*half,'read')
  }
  view('图书馆 · 窗边阅读','阅览区',library(-7.14,3.32),2.469,library(-9.25,5.31),.178,1.18)

  // Tiered classrooms in Gewu. The individual desktop is 305 mm above
  // the cushion. Row zero starts at the ground-floor entrance level.
  for(const wing of sides)for(let i=0;i<10;i++){
    const r=1+i,k=i%2===0?2+index(5):index(10)
    seat([wing*(39-3.498+1.025*r),-51+wing*.678*(k-4.5)],.912+.18*r,-wing*half,i%2?'read':'write')
  }

  // HFI iStudy and the two Homerooms have shared study benches.
  for(const [center,width,y] of [[133.25,16,.429],[106.775,11.55,4.05],[133.25,16,4.05]]){
    for(const bank of sides)for(let r=0;r<3;r++)for(const k of sides){
      const s=r===1?1:k*bank,z=30-4.726+2.469*r
      const x=center+width*(bank*.204+k*.303*.235)
      seat([x,z+(s>0?.9:-.88)],y+.494,s>0?pi:0,r===1?'chat':k>0?'read':'write')
    }
  }

  // canteen.js: 32 table units with 8 scooped stools each. Keep the ten
  // existing stainless trays and attach a new meal only at other places.
  const meals=new Set([3*8+2,6*8+3,7*8+5,10*8+6,12*8,14*8+2,16*8+5,20*8+7,24*8+1,28*8+6])
  const occupied=new Set(meals)
  for(const id of meals)occupied.add(id^1)
  while(occupied.size<56)occupied.add(index(256))
  let unit=0
  for(const [u,v] of tableUnits){
      for(const s of sides)for(const [i,dz] of [-1.071,-.359,.359,1.071].entries()){
        const id=8*unit+(s>0?4:0)+i
        if(occupied.has(id))seat(foodPoint(u+s*.634,v+dz),.5222,-(s+1)*half,meals.has(id)?'eat':'dine')
      }
      unit++
  }
  for(const [i,[u,v]] of annexTables.entries()){
    if(i%4===3)continue
    const side=i%2?-1:1,dz=i%2?.359:-.359
    seat(foodPoint(u+side*.634,v+dz),.5222,-(side+1)*half,'dine')
    if(i%3===0)seat(foodPoint(u-side*.634,v+dz),.5222,(side-1)*half,'chat')
  }
  view('食堂 · 午饭时间','大餐厅',foodPoint(-16.22,19.31),.069,foodPoint(-14.6,21.16),.265,1.09)

  // The fourth-floor audience uses the blue folding chairs. In concert
  // mode the floor markings here are NOT another playable basketball court.
  for(const side of sides)for(const bank of [4.77,12.86])for(let row=0;row<16;row++){
    const z=-12.7+row*1.77+(row>=8?2.73:0)
    const n=bank<8?(row<6?4:2):1,k0=index(9-n)
    for(let k=k0;k<k0+n;k++){
      const pos=gym(side*bank+(k-3.5)*.806,z)
      seat(pos,12.6715,pi-.34,'watch')
    }
  }
  // Soloist first, followed by a shallow curved choir clear of the proscenium,
  // monitors (z=-21.48) and backdrop lighting (z=-28.04).
  for(const [u,v] of [[0,-22.94],...Array.from({length:10},(_,i)=>{
    const x=(i-4.5)*1.28
    return [x,-25.73+.041*x*x]
  })]){
    const [x,z]=gym(u,v)
    performers.push({x,y:13.348,z,a:-.34-.03*u})
  }
  view('礼堂 · 校园合唱','中间过道望向舞台',gym(0,-5.8),12.15,gym(0,-24.8),-.082,1.35)
  view('礼堂 · 从侧台看观众','二层灯桥',gym(12.84,-23.13),18.25,gym(-1.4,-13.3),.409,1)

  // Both indoor hoops per court are scaled about the gym's shifted centre.
  // Only XZ are compressed, bar() supplies the absolute ring height.
  function hoop([x,z],y,a){courts.push({x,y,z,a})}
  for(const v of [-13.478,13.478])for(const s of sides)hoop(gym(s*12.433,v),3.119,-.34-s*half)
  for(const x of [-112,-80])for(const s of sides)hoop([x+s*12.36,102],3.115,-s*half)
  view('体育馆 · 篮下','一楼场边',gym(-6.75,-21.92),.069,gym(-9.13,-13.478),-.078,1.15)
  view('室外球场 · 投篮练习','边线旁',[-105,95.06],.069,[-102.18,102],-.066,1.22)

  // Counterclockwise laps, one point per metre along the straights and
  // 128 chords per half-circle. Omit a repeated endpoint at the seam.
  for(let lane=0;lane<6;lane++){
    const r=36.57+.91*(lane+.5),loop=[]
    function point(u,v){
      const [x,z]=track(u,v)
      loop.push([x,.069,z])
    }
    for(const s of [1,-1]){
      for(let j=0;j<84;j++)point(s*r,s*(42-j))
      for(let j=0;j<128;j++){
        const a=pi*j/128
        point(s*r*Math.cos(a),-s*(42+r*Math.sin(a)))
      }
    }
    runners.push(loop)
  }
  view('田径场 · 直道','从内场看弯道出口',track(33.4,30.85),.069,track(39.2,42),.056,1.27)
  return {seats,runners,courts,performers,views}
}
