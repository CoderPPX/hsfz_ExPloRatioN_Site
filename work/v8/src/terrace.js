import * as T from 'three'
import {terraces,cornerOrigin,halfDoor as R,cut,rise,scale} from './plan.js'
const tau=2*Math.PI, bronze='#392d28',dark='#261f1c',steel='#b0b9b4',tile='#f4efdb',F=4.05
// The circular rim has a separate inside skin. Its UVs follow arc length,
// so the narrow cream tiles remain vertical as the wall bends.
const segments=36
function arc(r){return Array.from({length:segments+1},(_,i)=>{
  const a=Math.PI*(i/segments-.5)
  return [Math.sin(a)*r,Math.cos(a)*r]
})}
function band(ro,ri,depth){
  const outside=arc(ro),inside=ri?arc(ri).reverse():[]
  return new T.ExtrudeGeometry(new T.Shape([...outside,...inside].map(([x,z])=>new T.Vector2(x,z))),{depth,bevelEnabled:false}).rotateX(-Math.PI/2)
}
function sleeve(r,reverse){
  const pos=[],idx=[],uv=[]
  for(let [i,[x,z]] of arc(r).entries()){
    for(const y of [0,1]){pos.push(x,y,-z);uv.push(r*i/(2*segments),y)}
    let k=2*i
    if(i)idx.push(k-2,k-1,k,k,k-1,k+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(reverse?idx.reverse():idx);g.computeVertexNormals();g.userData.arcLength=true;return g
}
const base=band(R,0,.205),mat=band(R-.083,0,.015),outer=sleeve(R,false),inner=sleeve(R-.084,true)
const top=band(R+.006,R-.095,.049),shadow=band(R-.006,R-.082,.035)
const rail=new T.TorusGeometry(R-.041,.029,9,segments,Math.PI).rotateX(-Math.PI/2)
// The window above the two leaves is an open semicircular reveal.
const spandrel=new T.Shape()
spandrel.moveTo(-.927,0);spandrel.lineTo(-R,0)
spandrel.absarc(0,0,R,Math.PI,0,true)
spandrel.lineTo(.927,0);spandrel.lineTo(.927,1.52);spandrel.lineTo(-.927,1.52);spandrel.closePath()
const bridge=new T.ExtrudeGeometry(spandrel,{depth:.175,bevelEnabled:false})
const bezel=new T.TorusGeometry(R-.028,.041,9,32,Math.PI)
const fanlight=new T.CircleGeometry(R-.025,32,0,Math.PI)
export function fitBalconies(w,Y,f){
  const center=cornerOrigin(f)
  w.at(...center,f*Math.PI/4,()=>{
    w.add(base,0,Y-.206,0,1,1,1,'#dac4a5',0,'granite')
    w.add(base,0,Y-.309,0,.894,.55,.894,'#e3dccd',0,'ceramic')
    w.add(mat,0,Y-.003,0,1,1,1,'#c4d1ce',0,'floor')
    w.add(outer,0,Y-.159,0,1,1.033,1,tile,0,'ceramic')
    w.add(inner,0,Y,0,1,.874,1,tile,0,'ceramic')
    w.add(top,0,Y+.871,0,1,1,1,'#e3ddcf',0,'granite')
    w.add(shadow,0,Y-.198,0,1,1,1,'#82654b')
    w.add(rail,0,Y+1.105,0,1,1,1,steel,0,'metal')
    for(let i=-2;i<=2;i++){
      const a=i*.76,x=(R-.041)*Math.sin(a),z=-(R-.041)*Math.cos(a)
      w.cyl(x,Y+1.008,z,.017,.017,.189,steel,10,'metal')
      w.cyl(x,Y+.93,z,.037,.041,.023,'#788180',12,'metal')
    }
    // Tangent boxes overlap slightly at both ends. They also limit the chase camera.
    for(let n=0;n<16;n++){
      const a=(n+.5)*Math.PI/16-Math.PI/2
      w.hit((R-.042)*Math.sin(a),Y+.55,-(R-.042)*Math.cos(a),.174,1.14,.086,-a)
    }
    const span=cut*Math.SQRT2,trim=(span-2*R)/2
    for(let t of [-1,1]){
      w.wall(t*(R+trim/2),Y+1.501,0,trim,3.002,.161,bronze)
      w.box(t*(R+trim/2),Y+1.501,.083,trim+.017,3.003,.029,'#594334')
      for(let h of [.247,1.16,2.072])w.cyl(t*(R-.006),Y+h,.054,.018,.018,.112,steel,8,'metal')
    }
    w.box(0,Y+.014,0,2*R,.03,.181,'#a9a49a',0,'metal')
    for(let z of [-.034,.015,.062])w.box(0,Y+.032,z,2*R,.006,.009,dark)
    w.box(0,Y+2.37,0,span,.09,.173,bronze)
    w.add(bridge,0,Y+2.388,-.087,1,1,1,'#f6f2e8',0,'mosaic')
    w.add(bezel,0,Y+2.392,0,1,1,1,bronze)
    w.add(fanlight,0,Y+2.392,0,1,1,1,'#93beca',0,'glazing')
    w.box(0,Y+2.782,0,.037,.756,.077,bronze)
  })
}
// One shared mesh for every operable glazed half-leaf. The pivot is at the stile.
const blank='小阳台 · 门扇原件',hinge=R-.022,leaf=hinge-.008
export function doorBlank(w){
  w.group(blank)
  for(const x of [.014,leaf-.034])w.box(x,1.181,0,.067,2.277,.059,bronze)
  for(const [y,h] of [[.105,.119],[.91,.126],[2.279,.086]])w.box(leaf/2,y,0,leaf,h,.057,bronze)
  w.box(leaf/2,.51,0,leaf-.075,.712,.036,'#5d493d')
  w.box(leaf/2,1.609,0,leaf-.083,1.26,.012,'#a1c6d1',0,'glazing')
  for(const s of [-1,1]){
    w.box(leaf/2,.507,s*.021,leaf-.161,.581,.013,'#47372f')
    w.box(leaf/2,1.01,s*.025,leaf-.093,.024,.013,'#836f5a')
    w.box(leaf-.038,1.041,s*.035,.044,.192,.021,'#8e8980',0,'metal')
    w.beam(leaf-.038,1.067,s*.042,leaf-.038,1.067,s*.102,.021,steel,9,'metal')
    w.beam(leaf-.038,1.067,s*.102,leaf-.167,1.067,s*.102,.018,steel,9,'metal')
    w.ball(leaf-.04,.994,s*.051,.012,.012,.008,dark)
  }
}
const openAngle=1.933
function pose(d){
  const a=openAngle*d.phase*d.phase*(3-2*d.phase)
  for(let [k,o] of d.leaves.entries()){
    const sign=k?1:-1
    o.rotation.y=(k?Math.PI:0)+sign*a
    const b=d.box[k],u=sign*(hinge-leaf/2*Math.cos(a)),v=.043+leaf/2*Math.sin(a)
    ;[b.x,b.z]=d.pt(u,v)
    b.c=Math.cos(d.a+sign*a);b.s=Math.sin(d.a+sign*a)
  }
}
export function installDoors(w,model){
  const template=model.getObjectByName(blank)
  model.remove(template)
  w.balconies=[]
  for(const t of terraces)for(let fl=2;fl<=6;fl++){
    const name=(t.s>0?'东 ':'西 ')+(fl*100+t.i+1)+' · 小阳台',Y=F*(fl-1)+rise,g=new T.Group()
    g.name=name+' · 斜角门';g.position.set(t.x,Y,t.z);g.rotation.y=t.a;g.scale.set(scale,1,scale);model.add(g)
    const d={...t,Y,fl,group:g,box:[],leaves:[],phase:1,goal:1}
    for(let sign of [-1,1]){
      const o=template.clone()
      o.name=name+(sign>0?' · 右扇':' · 左扇')
      o.position.set(hinge*sign,0,.043);g.add(o);d.leaves.push(o)
      const h={x:t.x,z:t.z,lo:Y+.04,hi:Y+2.32,w:scale*leaf/2,d:.034,c:1,s:0,cam:true,movable:true}
      w.obstacles.push(h);d.box.push(h)
    }
    pose(d);w.balconies.push(d)
  }
}
function touching(d,p){
  if(Math.abs(d.Y-p.y)>1.7)return false
  for(let b of d.box){
    const x=p.x-b.x,z=p.z-b.z
    if(Math.abs(x*b.c-z*b.s)<b.w+.277&&Math.abs(x*b.s+z*b.c)<b.d+.277)return true
  }
  return false
}
export function doorSystem(w,p,renderer){
  let moving=new Set()
  function nearby(){
    return w.balconies.find(d=>Math.abs(d.Y-p.y)<.25&&Math.hypot(p.x-d.x,p.z-d.z)<2.23)
  }
  function toggle(d=nearby()){
    if(!d)return
    d.goal=1-d.goal;moving.add(d)
  }
  function update(dt){
    for(let d of moving){
      const before=d.phase
      d.phase+=Math.sign(d.goal-before)*Math.min(Math.abs(d.goal-before),dt*1.5)
      pose(d)
      if(touching(d,p)){
        d.phase=before;pose(d);d.goal=1-d.goal
        if(d.goal===d.phase)moving.delete(d)
      }else if(d.phase===d.goal)moving.delete(d)
      renderer.shadowMap.needsUpdate=true
    }
  }
  return {nearby,toggle,update}
}
