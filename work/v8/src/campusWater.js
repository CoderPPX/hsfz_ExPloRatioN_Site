import * as T from 'three'
import {rise} from './plan.js'

// The south landing uses a mirrored quarter turn (southCourt.js).
// Coordinates here match the aerator and drip grille in amenities.js.
export function campusWater(scene,p,toast){
  const taps=[]
  for(const s of [-1,1])for(let floor=1;floor<=5;floor++){
    const y=floor*4.05+rise
    for(let cabinet=-1;cabinet<=1;cabinet++)for(let i=-1;i<=1;i++){
      const point=new T.Vector3(s*(36.56-.029-.492),y+.041+1.085,29.325+s*(1.365*cabinet+.365*i))
      const kind=['热水','温水','常温'][i+1]
      taps.push({point,s,y,kind,text:'接水 · '+kind})
    }
  }

  // All ninety outlets share one cup and one set of effects. The local
  // origin is the tray under the active outlet, +X points into the aisle.
  const rig=new T.Group(),cup=new T.Group()
  rig.name='饮水机 · 接水';rig.visible=false;scene.add(rig);rig.add(cup)
  function mesh(parent,geo,color,opacity=1,order=0){
    const mat=new T.MeshPhongMaterial({
      color,shininess:104,specular:0xcde9ee,
      transparent:opacity<1,opacity,depthWrite:opacity===1,side:T.DoubleSide
    })
    const o=new T.Mesh(geo,mat)
    o.renderOrder=order;parent.add(o)
    return o
  }
  function ring(parent,r,y,t,color,opacity=1){
    const o=mesh(parent,new T.TorusGeometry(r,t,6,32),color,opacity,4)
    o.rotation.x=Math.PI/2;o.position.y=y
    return o
  }
  const shell=[[0,0],[.041,0],[.046,.003],[.047,.01],[.047,.166],
    [.046,.17],[.0445,.17],[.044,.166],[.044,.012],[.042,.008],[0,.008]]
  mesh(cup,new T.LatheGeometry(shell.map(([x,y])=>new T.Vector2(x,y)),32),0xc9edf3,.26,3)
  ring(cup,.0455,.169,.0018,0xe6f8fb,.87)
  ring(cup,.045,.008,.0023,0xd1e7e5,.87)
  // A silicone heel and a narrow pair of enamel rings catch the light.
  mesh(cup,new T.CylinderGeometry(.0477,.046,.012,32),0x126966).position.y=.008
  ring(cup,.047,.128,.0017,0x237a7b)
  ring(cup,.047,.134,.00085,0xc5e0cf)
  for(let j=0;j<5;j++){
    const mark=mesh(cup,new T.BoxGeometry(.001,.0016,j%2?.009:.016),0xe2f5f3,.94,4)
    mark.position.set(.047,.044+.016*j,0)
  }
  const liquid=mesh(cup,new T.CylinderGeometry(.0438,.0438,1,32),0x64cce3,.65,1)
  const meniscus=ring(cup,.042,.014,.0014,0xb6f2ff,.78)
  const ripple=ring(cup,.039,.014,.0015,0xedffff,.8)
  const jet=mesh(rig,new T.CylinderGeometry(.0052,.0039,1,10),0xa6ecff,.82,2)
  const thread=mesh(rig,new T.CylinderGeometry(.0014,.0007,1,6),0xe5ffff,.94,3)
  thread.position.x=.003
  const drops=[]
  for(let j=0;j<5;j++){
    const drop=mesh(rig,new T.SphereGeometry(.0018,6,5),0xb5efff,.91,4)
    drop.scale.y=1.45;drops.push(drop)
  }

  let active=null,elapsed=0
  const distance2=t=>(p.x-t.point.x)**2+(p.z-t.point.z)**2
  const inFront=t=>Math.abs(p.y-t.y)<.31&&t.s*(p.x-t.point.x)<-.22
  function nearby(){
    if(active&&inFront(active)&&distance2(active)<2.1**2)return active
    let best=1.75**2,nearest=null
    for(const tap of taps){
      if(!inFront(tap))continue
      const d=distance2(tap)
      if(d<best){best=d;nearest=tap}
    }
    return nearest
  }
  function clear(){
    if(active)active.text='接水 · '+active.kind
    active=null;elapsed=0;rig.visible=false
  }
  function use(tap=nearby()){
    if(active){clear();return}
    if(!tap||tap!==nearby())return
    active=tap;active.text='收起水杯'
    rig.position.copy(tap.point);rig.position.y-=.224
    rig.rotation.y=tap.s>0?Math.PI:0
    rig.visible=true;tick(0)
  }
  const clamp=t=>Math.max(0,Math.min(1,t))
  const smooth=t=>(t=clamp(t),t*t*(3-2*t))
  function tick(dt){
    if(!active)return
    if(!inFront(active)||distance2(active)>=2.1**2){clear();return}
    elapsed+=dt
    if(elapsed>=2.94){
      clear();toast('水接好了，已收好水杯');return
    }
    const move=1-smooth(elapsed/.29)+smooth((elapsed-2.59)/.35)
    cup.position.set(.33*move,.034*move,0)
    cup.scale.setScalar(1-smooth((move-.7)/.3))
    const flow=elapsed-.29,fill=clamp((flow-.18)/1.97)
    const level=.015+.128*fill
    liquid.visible=meniscus.visible=fill>0
    liquid.scale.y=.128*fill
    liquid.position.y=.015+.064*fill
    meniscus.position.y=level
    // The stream reaches the bottom first, then shortens as the surface rises.
    const bottom=Math.max(level,.224-6.5*Math.max(0,flow)**2)
    const top=.224-6.5*Math.max(0,flow-2.035)**2
    const pouring=top>bottom
    jet.visible=thread.visible=pouring
    if(pouring){
      const r=1+.064*Math.sin(45*flow)
      jet.scale.set(r,top-bottom,r);thread.scale.y=top-bottom
      jet.position.y=thread.position.y=(bottom+top)/2
    }
    ripple.visible=fill>0&&fill<1
    const wave=(flow*3.2)%1
    ripple.position.y=level+.001
    ripple.scale.setScalar(.12+.88*wave)
    ripple.material.opacity=.84*(1-wave)
    for(let i=0;i<drops.length;i++){
      const o=drops[i]
      o.visible=pouring&&fill>0
      if(o.visible){
        const t=(flow*5+i*.21)%1,a=i*2.4+flow
        o.position.set(.03*t*Math.cos(a),level+.075*t*(1-t),.03*t*Math.sin(a))
      }
    }
  }
  return {nearby,use,tick,clear}
}
