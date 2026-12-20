import {frontSign,rise,roomAt,roomPoint,scale} from './plan.js'

const clamp=(x,l,h)=>Math.min(h,Math.max(l,x))
function ease(t){
  t=clamp(t,0,1)
  return t*t*(3-2*t)
}
// Ease in/out during the first/last .28 s of a two-second walk.
function pass(t){
  t=clamp(t,0,2)
  return (t<.28?t*t/.56:t>1.72?1.72-(2-t)**2/.56:t-.14)/1.72
}

// Plan travel in the room's rotated frame. Slide out beside the chair
// first; only pupils beside a continuous aisle can then walk along it.
export function classroomReaction(actors){
  let group=[],time=0
  function release(){
    for(const a of group){
      const g=a.gathering
      a.x=g.x;a.y=g.y;a.z=g.z;a.a=a.face;a.gathering=null
    }
    group=[]
  }
  function gather(s,i,fl,player){
    release()
    time=0
    const duty=s===1&&i===3&&fl===4,tables=s===-1&&i===4&&fl>=5
    const ground=(fl-1)*4.05+rise+(duty?.014:0)
    const [X,Z]=roomPoint(s,i,0,0),[U,V]=roomPoint(s,i,1,0)
    const u=p=>((p.x-X)*(U-X)+(p.z-Z)*(V-Z))/(scale*scale)
    const v=p=>((p.x-X)*(Z-V)+(p.z-Z)*(U-X))/(scale*scale)
    if(!player){
      const [x,z]=roomPoint(s,i,0,1.8)
      player={x,y:ground,z}
    }
    const distance=a=>Math.hypot(a.x-player.x,a.z-player.z)
    group=actors.filter(a=>!a.partner && (duty?a.act==='idle':['read','chat','write'].includes(a.act))
      && Math.abs(a.y-ground-(duty?0:.4985))<.025 && Math.sign(a.x)===s && roomAt(a.x,a.z)===i)
      .sort((a,b)=>distance(a)-distance(b))
    const lanes=new Map()
    for(const [n,a] of group.entries()){
      const x=u(a),z=v(a)
      let X1=x,Z1=z,aisle
      if(duty)aisle='centre'
      else if(tables){
        // West 505/605: paired stools, four tables and lengthwise aisles.
        X1=Math.sign(x)*(Math.abs(x)<1.71?.35:3.24)
        aisle=X1
      }else if(z>.5){
        Z1=1.59;aisle='door'
      }else if(z>-3&&z< -1 && (z< -2||!group.some(b=>Math.abs(x-u(b))<.1&&Math.abs(v(b)+2.85)<.1))){
        Z1=-1.975;aisle='centre'
      }else Z1+=.47
      const [sx,sz]=roomPoint(s,i,X1,Z1)
      const g=a.gathering={x:a.x,z:a.z,y:a.y,ground,sx,sz,dx:0,dz:0,player,
        along:0,length:0,direction:0,delay:.05*n+.09*a.phase,speaker:n===0,waves:n===0||n===3||n===6,duty}
      if(aisle){
        if(!lanes.has(aisle))lanes.set(aisle,[])
        lanes.get(aisle).push({g,start:tables?Z1:X1})
      }
    }
    for(const [name,lane] of lanes){
      const target=tables?v(player):u(player)
      // Maintain queue order even when entering through the rear door.
      for(const sign of [-1,1]){
        const corner=sign*(sign===frontSign(s,i)?3.075:3.61)
        const round=name==='centre'&&target*sign>2.84&&v(player)>-.8
        let stop=round?corner:target-sign*1.03
        for(const {g,start} of lane.filter(p=>(target-p.start)*sign>=0).sort((a,b)=>sign*(b.start-a.start))){
          // The first person in the central aisle can round the end of
          // the desk bank. The front gap is narrower due to the lectern.
          const end=start+sign*clamp(sign*(stop-start),0,round?2.94:2.34)
          g.along=Math.abs(end-start)
          const offset=round&&Math.abs(end-corner)<.01?clamp(v(player)+.78,0,2.94-g.along):0
          const [x,z]=roomPoint(s,i,tables?0:sign,tables?sign:0)
          g.dx=x-X;g.dz=z-Z;g.direction=sign
          g.length=g.along+offset
          stop=end-sign*.9
        }
      }
    }
    return group[0]
  }
  function update(dt){
    if(!group.length)return
    time+=dt
    if(time>=8.2)return release()
    const go=pass(time-1.47)-pass(time-4.74)
    for(const a of group){
      const g=a.gathering,t=Math.min(time-g.delay,7.59+g.delay-time)
      const stand=g.duty?1:ease((t-.04)/.67),exit=ease((t-.13)/.71)
      const d=go*g.length,along=Math.min(g.along,d),bend=(d-along)*g.direction
      const x=g.x+exit*(g.sx-g.x)+along*g.dx-bend*g.dz
      const z=g.z+exit*(g.sz-g.z)+along*g.dz+bend*g.dx
      const distance=Math.hypot(x-a.x,z-a.z)
      g.walk=go>0?clamp(distance/Math.max(.001,dt)/1.1,0,1):0
      g.stride=((g.stride||0)+distance/1.3674)%1
      g.stand=stand
      g.watch=ease((t+.09)/.39)*(1-ease((time-4.62)/.45))
      g.wave=g.waves?clamp((time-1.2-g.delay)/2.73,0,1):0
      const looking=Math.atan2(g.player.x-x,g.player.z-z)
      const walking=Math.atan2(x-a.x,z-a.z)
      const facing=g.walk>.25?walking:looking
      const turn=(t>.43?facing:a.face)-a.a
      a.a+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*8)
      a.x=x;a.z=z;a.y=g.y+stand*(g.ground-g.y)
    }
  }
  return {gather,update}
}

// Blend only the per-instance bone buffer. The shared seated clip and
// occupied-seat reservations remain intact for the return to study.
export function gatherPose(a,bones,clips){
  const g=a.gathering
  function mix(clip,phase,weight,first=0,last=bones.length){
    if(weight<=0)return
    const at=phase*clip.count,k=Math.floor(at),f=at-k,n=bones.length
    const src=clip.keys,i0=k*n,i1=((k+1)%clip.count)*n
    for(let j=first;j<last;j++){
      const value=src[i0+j]+(src[i1+j]-src[i0+j])*f
      bones[j]+=(value-bones[j])*weight
    }
  }
  mix(clips.idle,a.phase,g.stand)
  mix(clips.walk,g.stride,g.walk)
  if(g.wave>0&&g.wave<1){
    // Overlay just one arm so the feet keep their stride through the wave.
    const weight=ease(Math.min(g.wave,1-g.wave)*12)
    for(const joint of [3,5])mix(clips.hello,g.wave,weight,joint*12,joint*12+12)
  }
  // Put the notebook and pen down before turning; collapsed prop joints
  // must not interpolate through the student's legs on the way to idle.
  if(g.stand>0)bones.fill(0,13*12,15*12)
}
