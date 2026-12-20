// t increases southward from z=3. V increases inward from |x|=38.
// The four outer rooms keep clearance for their neighbour’s little balcony.
// its corridor facade runs in reverse, so both rows face south for lessons.
export const angle=34*Math.PI/180,scale=.95,pitch=11.57,edge=2.28
export const rise=.14, stepZ=30.52
export const outerAngle=30*Math.PI/180
export const bays=Array.from({length:5},(_,i)=>{
  const q=i===4?-1:1, start=i===4?10.49:-20.24+pitch*i, base=i===4?7.78:0
  const a=i===4?angle:outerAngle,C=Math.cos(a),S=Math.sin(a)
  return {q,start,base,C,S,a,length:10*scale*C,depth:10*scale*S,end:i===4?10.04:i===3?24.22-start:pitch}
})
export const aperture=[[2.85,2.26],[2.85,-.311],[5.95,-2.11],[8.48,2.26]]
export const along=({start,end,q},t)=>start+(q>0?t:end-t)
export const bayT=({start,end,q},t)=>q>0?t-start:end+start-t
export function coords(s,i,u,v){
  const b=bays[i],{C,S}=b,L=(5+s*u)*scale,H=(v-2.27)*scale
  return [along(b,C*L+S*H),b.base+b.q*(1.04-S*L+C*H)]
}
export function roomPoint(s,i,u,v){
  const [t,V]=coords(s,i,u,v)
  return [s*(38-V),t+3]
}
export const frontSign=(s,i)=>s*bays[i].q
export const yawDelta=(s,i)=>-s*bays[i].a-(i===4?Math.PI:0)
export const lessonYaw=(s,i=0)=>s*(Math.PI-bays[i].a)
export function withRoom(w,s,i,fn){
  const [t,V]=coords(s,i,0,0)
  w.at(s*t,V,-yawDelta(s,i),()=>w.planScale(scale,fn))
}
export function roomAt(x,z,inset=0){
  const V=38-Math.abs(x),t=z-3
  for(let i=0;i<5;i++){
    const b=bays[i],{C,S}=b,dt=bayT(b,t),dv=(V-b.base)*b.q-1.04
    const u=(C*dt-S*dv)/scale-5,v=(S*dt+C*dv)/scale+2.27
    if(Math.abs(u)<5.02-inset && v>=-6.04+inset && v<=2.3-inset)return i
  }
  return -1
}
// end=+1 is always the front, approached from the south.
export function approach(s,i,end){
  const b=bays[i],u=frontSign(s,i)*end*3.655
  const A=roomPoint(s,i,u,3.25), B=roomPoint(s,i,u,.45)
  const t=along(b,end*b.q===1?(i===3?9.12:9.45):1.74)
  return [[s*34.42,t+3],[s*(38-(b.q===1?2.74:5.05)),t+3],A,B]
}
export function inWell(x,z){
  const v=38-Math.abs(x),t=z-3
  for(const b of bays){
    const U=bayT(b,t),V=b.q*(v-b.base)
    if(U<2.85||U>8.48||V>2.26)continue
    if(V>-.311-(U-2.85)*1.799/3.10&&V> -2.11+(U-5.95)*4.37/2.53)return true
  }
  return false
}

// Both openings share the width measured BETWEEN the inside edges of the rear jambs.
// The chamfer connects two cuts of equal length, one on each neighbouring wall.
export const jamb=.112,jambIn=2.81,jambOut=4.50
export const doorWidth=jambOut-jambIn-jamb,halfDoor=doorWidth/2,cut=1.24
export const cornerOrigin=front=>[-front*(5-cut/2),-6+cut/2]
export function terrace(s,i){
  const front=frontSign(s,i),[x,z]=roomPoint(s,i,...cornerOrigin(front))
  const a=-s*Math.PI/2-yawDelta(s,i)+front*Math.PI/4,c=Math.cos(a),sn=Math.sin(a)
  return {s,i,x,z,a,c,sn,
    pt:(u,v)=>[x+scale*(u*c+v*sn),z+scale*(v*c-u*sn)],
    local:(X,Z)=>[((X-x)*c-(Z-z)*sn)/scale,((Z-z)*c+(X-x)*sn)/scale]}
}
export const terraces=[-1,1].flatMap(s=>bays.map((b,i)=>terrace(s,i)))
export function balconyAt(x,z){
  for(let t of terraces){
    const dx=x-t.x,dz=z-t.z
    if(dx*dx+dz*dz<(halfDoor*scale)**2&&dx*t.sn+dz*t.c<-.012)return t
  }
}

// One plan for the rendered slabs, the floor selector and the walked surface.
// Wing-local [t,V] maps to world [side*(38-V),3+t]. The north return
// meets the stair tower at |x|=43, then the chamfer of classroom 01.
export const northLanding=[
  [-25,edge],[bays[0].start,edge],coords(1,0,-5,2.27),coords(1,0,-5,-6+cut),[-25,-5]
]
export function approachSlab(i){
  const {length,end,depth}=bays[i]
  return [[0,edge],[0,1.04],[length,1.04-depth],[end,i>=3?1.04-depth:1.04],[end,edge]]
}
export const classroomSlab=r=>[[5*r,-6+cut],[(5-cut)*r,-6],[-r*5.05,-6],[-r*5.05,2.27],[5*r,2.27]]

// The bounding rectangle of the sawtooth facade includes several open-air
// wedges. Only accept actual slab footprints and the separate round balconies.
export const outerDecks=[northLanding]
for(let i=0;i<4;i++){
  const b=bays[i]
  outerDecks.push(approachSlab(i).map(([u,v])=>[along(b,u),v]),
    classroomSlab(-1).map(([u,v])=>coords(1,i,u,v)))
}
function onSlab(poly,t,V){
  let inside=false
  for(let j=0,k=poly.length-1;j<poly.length;k=j++){
    const a=poly[k],b=poly[j]
    if((a[1]>V)!==(b[1]>V)&&t<a[0]+(V-a[1])*(b[0]-a[0])/(b[1]-a[1]))inside=!inside
  }
  return inside
}
export function outerFloor(x,z){
  const t=z-3,V=38-Math.abs(x)
  if(V>=edge)return true
  if(t>=bays[3].start+bays[3].end&&V>=1.4)return true // dispenser landing
  for(const poly of outerDecks)if(onSlab(poly,t,V))return true
  // Include the threshold itself. balconyAt deliberately excludes this
  // narrow strip to keep the location label stable while crossing the door.
  for(const t of terraces){
    const dx=x-t.x,dz=z-t.z
    if(dx*dx+dz*dz<=(halfDoor*scale)**2&&dx*t.sn+dz*t.c<=.015)return true
  }
  return false
}
