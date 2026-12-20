import {bays,frontSign,halfDoor,jambIn,jambOut,rise,roomPoint,scale,yawDelta} from './plan.js'

// Shared mesh, local origin on the outer jamb. Both entrances open into
// the classroom, leaving the narrow bridges outside the class unobstructed.
const blank='教室 · 门扇原件',half=halfDoor-.009,length=2*half
export function schoolDoorBlank(w){
  w.group(blank)
  const wood='#bb673a',trim='#84492f',steel='#c3c8c6'
  const timber=(x,y,z,width,height,depth,tone=wood)=>w.box(x,y,z,width,height,depth,tone,0,'wood')
  timber(half,.691,0,length,1.332,.078)
  timber(half,2.484,0,length,.402,.078)
  for(const x of [.14,length-.14])timber(x,1.82,0,.28,.926,.078)
  w.box(half,1.82,0,length-.56,.926,.012,'#9ebccc',0,'glazing')
  for(const side of [-1,1]){
    for(const x of [.28,length-.28])timber(x,1.82,side*.041,.04,.966,.018,trim)
    for(const y of [1.357,2.283])timber(half,y,side*.041,length-.56,.04,.018,trim)
    timber(half,.685,side*.041,length-.32,.804,.009,trim)
    timber(half,.685,side*.048,length-.36,.764,.009,'#ae5d36')
    w.box(half,.12,side*.041,length-.045,.15,.008,'#958e80',0,'metal')
    const x=length-.098
    w.box(x,1,side*.05,.074,.204,.02,steel,0,'metal')
    w.beam(x,1.044,side*.057,x,1.044,side*.117,.024,steel,10,'metal')
    w.beam(x,1.044,side*.117,x-.159,1.044,side*.117,.019,steel,10,'metal')
    w.ball(x,.962,side*.063,.018,.018,.006,'#645d50','metal')
  }
  for(const y of [.29,1.33,2.45])w.cyl(0,y,0,.023,.023,.153,steel,8,'metal')
}

const swing=phase=>phase*phase*(3-2*phase)*Math.PI/2
function pose(d,leaf,b,phase){
  const angle=d.a+(d.side>0?Math.PI:0)-d.side*swing(phase)
  leaf.rotation.y=angle
  b.c=Math.cos(angle);b.s=Math.sin(angle)
  b.x=leaf.position.x+b.w*b.c
  b.z=leaf.position.z-b.w*b.s
}
export function installSchoolDoors(w,model){
  const template=model.getObjectByName(blank)
  model.remove(template)
  w.schoolDoors=[]
  for(const s of [-1,1])for(const i of bays.keys())for(let fl=2;fl<=6;fl++)for(const side of [-1,1]){
    const front=side===frontSign(s,i),y=(fl-1)*4.05+rise
    const name=(s>0?'东 ':'西 ')+(fl*100+i+1)+(front?' · 前门':' · 后门')
    const u=side*(jambOut+jambIn)/2,[x,z]=roomPoint(s,i,u,2.27)
    const [hx,hz]=roomPoint(s,i,u+side*half,2.27),leaf=template.clone()
    leaf.name=name;leaf.position.set(hx,y,hz);leaf.scale.set(scale,1,scale);model.add(leaf)
    const d={name,x,y,z,a:-s*Math.PI/2-yawDelta(s,i),side,front,block:w.obstacles.length}
    const b={lo:y+.025,hi:y+2.685,w:scale*half,d:.045,cam:true,movable:true}
    pose(d,leaf,b,1)
    w.obstacles.push(b);w.schoolDoors.push(d)
  }
}

// Test only the arc the leaf still has to sweep. A player can follow
// behind a door they just pushed open without freezing it mid-swing.
function obstructed(d,p,goal){
  if(Math.abs(p.y-d.y)>1.7)return false
  const x=p.x-d.x,z=p.z-d.z,c=Math.cos(d.a),s=Math.sin(d.a)
  const u=scale*half-d.side*(x*c-z*s),v=-x*s-z*c
  const nearest=Math.atan2(Math.max(0,v),Math.max(0,u)),turn=swing(d.phase)
  const angle=goal?Math.max(turn,nearest):Math.min(turn,nearest)
  const C=Math.cos(angle),S=Math.sin(angle)
  const at=Math.min(scale*length,Math.max(0,u*C+v*S))
  // Match the .277 m player radius + .045 m leaf depth. Someone already
  // touching the closed leaf from the bridge can still push it open.
  return (u-at*C)**2+(v-at*S)**2<.32199**2
}
export function schoolDoorSystem(w,model,p,renderer,actors=[]){
  const leaves=new Map(model.children.map(g=>[g.name,g]))
  const walkers=actors.filter(a=>a.act==='walk')
  const doors=w.schoolDoors
  for(const d of doors)d.phase=d.goal=1
  function nearby(){
    let closest=null,best=2.23**2
    for(const d of doors){
      if(Math.abs(p.y-d.y)>=.25)continue
      const r=(p.x-d.x)**2+(p.z-d.z)**2
      if(r<best){closest=d;best=r}
    }
    return closest
  }
  function toggle(d=nearby()){
    if(!d||obstructed(d,p,1-d.goal))return false
    d.goal=1-d.goal
    return true
  }
  function walkerNear(d){
    for(const a of walkers){
      if(Math.abs(a.y-d.y)>1.9||Math.abs(a.x-d.x)>1.93||Math.abs(a.z-d.z)>1.93)continue
      const side=a.side||0,face=a.face||0
      if((a.x-d.x-side*Math.cos(face))**2+(a.z-d.z+side*Math.sin(face))**2<1.65**2)return true
    }
    return false
  }
  let check=0
  function update(dt){
    check-=dt
    for(const d of doors){
      // NPC routes use the two door bridges. Reopen only the door a
      // walker is approaching, never an entire room or another floor.
      if(d.goal===0&&check<=0&&walkerNear(d))d.goal=1
      if(d.phase===d.goal||obstructed(d,p,d.goal))continue
      d.phase+=Math.sign(d.goal-d.phase)*Math.min(Math.abs(d.goal-d.phase),dt*1.5)
      pose(d,leaves.get(d.name),w.obstacles[d.block],d.phase)
      renderer.shadowMap.needsUpdate=true
    }
    if(check<=0)check=.1
  }
  return {nearby,toggle,update}
}
