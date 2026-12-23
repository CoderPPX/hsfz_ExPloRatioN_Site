import * as T from 'three'
import {shrub} from './planting.js'
import {finishes} from './finishes.js'
const PI=Math.PI, sin=Math.sin,cos=Math.cos
const unit=new T.BoxGeometry(), sphere=new T.SphereGeometry(1,18,12)
const c=new T.Color(),v=new T.Vector3(),m=new T.Matrix4(),q=new T.Quaternion(),yaxis=new T.Vector3(0,1,0)
const cache=new Map()
function cylGeom(n,k=1){
  const key=n+':'+k
  if(!cache.has(key))cache.set(key,new T.CylinderGeometry(k,1,1,n))
  return cache.get(key)
}
function tex(can,rep=true) {
  const t=new T.CanvasTexture(can);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  if(rep)t.wrapT=t.wrapS=T.RepeatWrapping
  return t
}
export class World {
  constructor(){
    this.model=new T.Group();this.model.name='聚清漫游 · 石牌校园'
    this.frame={x:0,z:0,a:0,s:0,c:1}
    this.rand=()=> (this.seed=Math.imul(1664525,this.seed)+1013904223>>>0)/4294967296
    this.pick=ls=>ls[Math.floor(this.rand()*ls.length)]
    this.parts={};this.obstacles=[];this.seats=[];this.materials={};this.labs=[];this.slopes=[]
    // Layout stream after the legacy canvas passes. Keep it independent of image resolution.
    this.seed=879034757
    for(const name of ['light','leaf','water','mirror']){
      const opts={vertexColors:true,name}
      this.materials[name]=name==='light'?new T.MeshBasicMaterial(opts):name==='leaf'?
        new T.MeshLambertMaterial({...opts,side:T.DoubleSide}):name==='mirror'?
        new T.MeshStandardMaterial({...opts,roughness:.04,metalness:.95}):new T.MeshStandardMaterial({...opts,roughness:.135})
    }
    this.scales=finishes(this.materials);this.group('场地')
    this.labels=new Map();this.newAtlas()
  }
  enableLv2(){
    this.lv2Enabled=true
    this.lv2Prims=[]
    this.lv2PrimMap=new Map()
    this.lv2Batches={}
  }
  registerLv2Prim(geo){
    let id=this.lv2PrimMap.get(geo)
    if(id!==undefined)return id
    const pos=geo.attributes.position,norm=geo.attributes.normal,uv=geo.attributes.uv
    const idx=geo.index?Array.from(geo.index.array):Array.from({length:pos.count},(_,i)=>i)
    const verts=new Float32Array(pos.count*8)
    for(let i=0;i<pos.count;i++){
      verts[i*8]=pos.getX(i);verts[i*8+1]=pos.getY(i);verts[i*8+2]=pos.getZ(i)
      verts[i*8+3]=norm?norm.getX(i):0;verts[i*8+4]=norm?norm.getY(i):1;verts[i*8+5]=norm?norm.getZ(i):0
      verts[i*8+6]=uv?uv.getX(i):0;verts[i*8+7]=uv?uv.getY(i):0
    }
    id=this.lv2Prims.length
    this.lv2Prims.push({verts,indices:new Uint32Array(idx),vertexCount:pos.count,indexCount:idx.length})
    this.lv2PrimMap.set(geo,id)
    return id
  }
  newAtlas(){
    this.page=(this.page||0)+1
    const can=document.createElement('canvas');can.width=can.height=2048
    this.ctx=can.getContext('2d');this.cursor={x:0,y:0}
    this.materials['label'+this.page]=new T.MeshBasicMaterial({name:'标牌'+this.page,map:tex(can,false),alphaTest:.34,vertexColors:true})
  }
  group(name){this.name=name;this.now=this.parts[name]??={}}
  elevate(dy,fn){
    const base=this.levelY||0
    this.levelY=base+dy
    try { fn() } finally { this.levelY=base }
  }
  at(x,z,a,fn){
    const f=this.frame;this.frame={x:f.x+f.c*x+f.s*z,z:f.z-f.s*x+f.c*z,a:f.a+a,s:sin(f.a+a),c:cos(f.a+a)}
    fn();this.frame=f
  }
  // Scale the plan about a room origin, leaving storey height untouched.
  planScale(k,fn){
    const old=this.plan
    this.plan={...this.frame,k}
    try {fn()} finally {this.plan=old}
  }
  batch(mat){return this.now[mat]??={p:[],n:[],c:[],u:[],i:[]}}
  add(geo,x,y,z,w,h,d,color,a=0,mat='plain',rot=null,uv=null,normalCenter=null){
    const f=this.frame,b=this.batch(mat); c.set(color)
    const px=f.x+f.c*x+f.s*z,pz=f.z-f.s*x+f.c*z
    q.setFromAxisAngle(yaxis,f.a+a);if(rot)q.multiply(rot)
    m.compose(v.set(px,y+(this.levelY||0),pz),q,new T.Vector3(w,h,d))
    if(this.plan){const {x,z,k}=this.plan;m.premultiply(new T.Matrix4().makeScale(k,1,k).setPosition(x*(1-k),0,z*(1-k)))}
    let ncx=0,ncy=0,ncz=0
    if(normalCenter){
      ncx=f.x+f.c*normalCenter.x+f.s*normalCenter.z
      ncy=normalCenter.y+(this.levelY||0)
      ncz=f.z-f.s*normalCenter.x+f.c*normalCenter.z
      if(this.plan){const {x:px0,z:pz0,k:pk}=this.plan;ncx=px0+(ncx-px0)*pk;ncz=pz0+(ncz-pz0)*pk}
    }
    const nm=new T.Matrix3().getNormalMatrix(m),e=geo.attributes,n0=b.p.length/3
    const repeat=this.scales[mat]||0
    const upright=['ceramic','tiles','mosaic','reeds','brushed','plaster'].includes(mat)
    const grain=mat==='oak'||mat==='wood'
    const angle=f.a+a,ss=sin(angle),cc=cos(angle)
    if(this.lv2Enabled){
      const primId=this.registerLv2Prim(geo)
      const gMap=this.lv2Batches[this.name]??={}
      const list=gMap[mat]??=[]
      const hasUv=!!uv
      const tall=h>Math.max(w,d)
      const isAlongZ=geo===unit?d>w:(geo.userData.alongZ??true)
      const hasRot=!!rot
      const isCyl=!upright&&mat!=='hedge'?false:(geo.type==='CylinderGeometry'&&!!e.uv)
      const isArc=!!geo.userData.arcLength&&!!e.uv
      const isHedgeBox=mat==='hedge'&&!!geo.parameters?.width&&geo!==unit&&!!e.uv
      const isUprightWall=upright&&geo===unit
      let uvMode=0
      let cylRun=0
      let ux=0,uy=0,uw=0,uh=0
      if(repeat){
        if(grain)uvMode=3
        else if(isArc)uvMode=4
        else if(isCyl){
          uvMode=5
          const strips=mat==='mosaic'?16:mat==='ceramic'?24:mat==='reeds'?22:1
          cylRun=Math.max(1,Math.round(Math.PI*Math.sqrt(2*(w*w+d*d))*strips/repeat))/strips
        }else if(isHedgeBox){
          uvMode=6
          ux=geo.parameters.width;uy=geo.parameters.height;uw=geo.parameters.depth
        }else if(isUprightWall)uvMode=7
        else uvMode=2
      }else if(hasUv){
        uvMode=1;ux=uv.x;uy=uv.y;uw=uv.w;uh=uv.h
      }
      let fl=0
      if(hasUv)fl|=1
      if(geo===unit)fl|=2
      if(mat==='leaf')fl|=4
      if(isAlongZ)fl|=8
      if(hasRot)fl|=16
      if(normalCenter)fl|=32
      if(tall)fl|=64
      if(isCyl)fl|=128
      if(isHedgeBox)fl|=256
      if(isArc)fl|=512
      if(upright)fl|=1024
      const aoByte=normalCenter?Math.max(0,Math.min(255,Math.round(normalCenter.ao*255))):255
      const r8=Math.max(0,Math.min(255,Math.round(c.r*255)))
      const g8=Math.max(0,Math.min(255,Math.round(c.g*255)))
      const b8=Math.max(0,Math.min(255,Math.round(c.b*255)))
      list.push({
        m:m.elements.slice(),
        nm:nm.elements.slice(),
        uv:[ux,uy,uw,uh],
        nc:normalCenter?[ncx,ncy,ncz,normalCenter.r]:[0,0,0,1],
        e0:[px,y+(this.levelY||0),pz,repeat],
        e1:[ss,cc,w,normalCenter?normalCenter.blend:cylRun],
        col:(r8)|(g8<<8)|(b8<<16)|(255<<24),
        flags:(fl|(uvMode<<16)|(aoByte<<24))>>>0,
        primId,h,d
      })
    }
    for(let i=0;i<e.position.count;i++){
      v.fromBufferAttribute(e.position,i).applyMatrix4(m)
      b.p.push(v.x,v.y,v.z)
      const p=v.x,py=v.y,t=v.z
      v.fromBufferAttribute(e.normal,i).applyMatrix3(nm).normalize()
      let ao=1
      if(normalCenter){
        const ox=p-ncx,oy=py-ncy+0.18*normalCenter.r,oz=t-ncz
        const olen=Math.hypot(ox,oy,oz)
        if(olen>1e-5){
          const blend=normalCenter.blend
          v.set(v.x*(1-blend)+(ox/olen)*blend,v.y*(1-blend)+(oy/olen)*blend,v.z*(1-blend)+(oz/olen)*blend).normalize()
        }
        const dist=Math.hypot(p-ncx,py-ncy,t-ncz)
        ao=normalCenter.ao+(1-normalCenter.ao)*Math.min(1,dist/Math.max(0.05,normalCenter.r))
      }
      b.n.push(v.x,v.y,v.z)
      const k=(uv?1:mat==='leaf'?(.85+.14*e.position.getY(i)):geo===unit&&h>1.2&&v.y<.4?(e.position.getY(i)<0?.84:1):1)*ao
      b.c.push(Math.round(255*c.r*k),Math.round(255*c.g*k),Math.round(255*c.b*k))
      if(repeat){
        const top=Math.abs(v.y)>.7
        const dx=top?p:Math.abs(v.x)>.7?t:p,dy=top?t:py
        if(grain){
          // Preserve direction across the top and edge of a rotated board.
          const xo=(p-px)*cc-(t-pz)*ss,zo=(p-px)*ss+(t-pz)*cc
          const tall=h>Math.max(w,d),long=geo===unit?d>w:(geo.userData.alongZ??true)
          const across=tall?(w>d?xo:zo):rot&&geo!==unit?py-y-(this.levelY||0):long?xo:zo
          const along=tall?py:long?zo:xo
          b.u.push((across+.31*px+.41*pz+(top||rot||tall?0:(py-y-(this.levelY||0))))/repeat,(along+.52*pz+.09*px)/repeat)
        }else if(!top&&geo.userData.arcLength&&e.uv){
          b.u.push(e.uv.getX(i)*2*Math.PI*w/repeat,py/repeat)
        }else if(!top&&geo.type==='CylinderGeometry'&&e.uv&&(upright||mat==='hedge')){
          // Close the return with an integer number of strips, including on elliptical bays.
          const strips=mat==='mosaic'?16:mat==='ceramic'?24:mat==='reeds'?22:1
          const run=Math.max(1,Math.round(Math.PI*Math.sqrt(2*(w*w+d*d))*strips/repeat))
          b.u.push(e.uv.getX(i)*run/strips,py/repeat)
        }else if(mat==='hedge'&&geo.parameters?.width&&geo!==unit&&e.uv){
          b.u.push(e.uv.getX(i)*geo.parameters.width/repeat,e.uv.getY(i)*(top?geo.parameters.depth:geo.parameters.height)/repeat)
        }else if(!top&&upright&&geo===unit){
          // Arc length on an angled wall. Use a common origin for all coplanar pieces.
          b.u.push((v.z*p-v.x*t)/repeat,py/repeat)
        }else b.u.push(dx/repeat,dy/repeat)
      }
      else if(uv)b.u.push(uv.x+uv.w*e.uv.getX(i),uv.y+uv.h*e.uv.getY(i))
    }
    if(geo.index){const arr=geo.index.array;for(let i=0;i<arr.length;i++)b.i.push(n0+arr[i])}
    else for(let i=0;i<e.position.count;i++)b.i.push(n0+i)
  }
  box(x,y,z,w,h,d,col,a=0,mat='plain'){
    if(mat==='grass'&&w<200&&d<200&&w>=1.2&&d>=1.2){
      const topY=y+(this.levelY||0)+h*.5
      if(topY<1.2){
        const f=this.frame
        let cx=f.x+f.c*x+f.s*z,cz=f.z-f.s*x+f.c*z
        let dx=w,dz=d
        if(this.plan){const {x:px0,z:pz0,k:pk}=this.plan;cx=px0+(cx-px0)*pk;cz=pz0+(cz-pz0)*pk;dx*=pk;dz*=pk}
        ;(this.grassBeds??=[]).push({cx,cz,dx,dz,angle:f.a+a,topY,col,isTurf:(dx>40||dz>40)})
      }
    }
    this.add(unit,x,y,z,w,h,d,col,a,mat)
  }
  // Local +Z is the sitter's forward. The camera instead measures yaw from -Z.
  seat(x,y,z,a,kind){
    const f=this.frame,p=this.plan,heading=f.a+a
    let X=f.x+f.c*x+f.s*z,Z=f.z-f.s*x+f.c*z
    if(p){X=p.x+(X-p.x)*p.k;Z=p.z+(Z-p.z)*p.k}
    this.seats.push({x:X,y:y+(this.levelY||0),z:Z,yaw:Math.atan2(sin(heading),-cos(heading)),kind})
  }
  // Instanced rooms reuse one mesh. Duplicate the seats and collisions in the
  // same pass so all floors (including nonstandard rooms) use the same offset.
  repeatFurniture(firstHit,firstSeat,offsets){
    const hits=this.obstacles.splice(firstHit),seats=this.seats.splice(firstSeat)
    for(const dy of offsets){
      for(const h of hits)this.obstacles.push({...h,lo:h.lo+dy,hi:h.hi+dy})
      for(const seat of seats)this.seats.push({...seat,y:seat.y+dy})
    }
  }
  hit(x,y,z,w,h,d,a=0,cam=true){
    const f=this.frame
    y+=this.levelY||0;this.obstacles.push({x:f.x+f.c*x+f.s*z,z:f.z-f.s*x+f.c*z,lo:y-h/2,hi:y+h/2,w:w/2,d:d/2,c:cos(f.a+a),s:sin(f.a+a),cam})
    if(this.plan){const {x,z,k}=this.plan,b=this.obstacles.at(-1); b.x=x+(b.x-x)*k;b.z=z+(b.z-z)*k;b.w*=k;b.d*=k}
  }
  wall(x,y,z,w,h,d,col,a=0,mat='plain'){this.box(x,y,z,w,h,d,col,a,mat);this.hit(x,y,z,w,h,d,a)}
  cyl(x,y,z,rt,rb,h,col,n=12,mat='plain'){this.add(cylGeom(n,rt/rb),x,y,z,rb,h,rb,col,0,mat)}
  ball(x,y,z,rx,ry,rz,col,mat='plain'){this.add(sphere,x,y,z,rx,ry,rz,col,0,mat)}
  bush(x,y,z,rx,ry,rz,col){shrub(this,x,y,z,rx,ry,rz,col,this.rand()*6)}
  beam(x,y,z,X,Y,Z,r,col,n=8,mat='plain'){
    let vec=new T.Vector3(X-x,Y-y,Z-z),len=vec.length()
    if(len>1e-5)this.add(cylGeom(n),(X+x)/2,(Y+y)/2,(Z+z)/2,r,len,r,col,0,mat,new T.Quaternion().setFromUnitVectors(yaxis,vec.normalize()))
  }
  tilt(x,y,z,w,h,d,col,rx=0,rz=0,mat='plain'){
    this.add(unit,x,y,z,w,h,d,col,0,mat,new T.Quaternion().setFromEuler(new T.Euler(rx,0,rz)))
  }
  sign(str,x,y,z,w,h,fg='#ffffff',bg='transparent',a=0){
    const key=[str,w/h,fg,bg].join('/');let uv=this.labels.get(key)
    if(!uv){
      let W=Math.min(2044,Math.ceil(88*w/h)),H=88
      if(this.cursor.x+W+4>2048){this.cursor.x=0;this.cursor.y+=92}
      if(this.cursor.y+H+4>2048)this.newAtlas()
      let X=this.cursor.x+2,Y=this.cursor.y+2,c=this.ctx;this.cursor.x+=W+4
      c.fillStyle=bg;c.fillRect(X,Y,W,H)
      c.textAlign='center';c.textBaseline='middle';c.fillStyle=fg
      c.font='bold '+Math.floor(Math.min(68,W/Math.max(1,str.length*.84)))+'px "Microsoft YaHei",sans-serif'
      if(bg==='transparent'){c.shadowColor='rgba(26,22,14,.68)';c.shadowOffsetY=2;c.shadowBlur=3}
      if(str.length===1&&['#ffce67','#755445','#e9b454','#ac2421','#f9d172'].includes(fg))c.font='bold 72px KaiTi,STKaiti,serif'
      c.fillText(str,X+W/2,Y+H*.53,W*.95)
      uv={x:X/2048,y:1-(Y+H)/2048,w:W/2048,h:H/2048,mat:'label'+this.page};this.labels.set(key,uv)
    }
    this.add(plane,x,y,z,w,h,1,'#ffffff',a,uv.mat,null,uv)
  }
  finish(){
    for(const [name,mats] of Object.entries(this.parts)){
      let g=new T.Group();g.name=name;this.model.add(g)
      for(const [mat,b] of Object.entries(mats)){
        const geo=new T.BufferGeometry()
        geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3))
        geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3))
        geo.setAttribute('color',new T.Uint8BufferAttribute(b.c,3,true))
        if(b.u.length)geo.setAttribute('uv',new T.Float32BufferAttribute(b.u,2))
        geo.setIndex(b.i)
        if(this.lv2Enabled)geo.userData.lv2Key={group:name,mat}
        const o=new T.Mesh(geo,this.materials[mat]);o.name=name+' · '+mat
        o.castShadow=!mat.startsWith('label')&&!['light','water','grass','terrazzo','runner','micro'].includes(mat)&&name!=='天际线'
        o.receiveShadow=name!=='天际线';g.add(o);delete mats[mat]
      }
    }
    this.parts={};return this.model
  }
}
const plane=new T.PlaneGeometry()
