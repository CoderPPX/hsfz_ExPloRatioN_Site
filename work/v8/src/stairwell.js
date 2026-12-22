import {rise as stepHeight} from './plan.js'
import {Shape, Path, ShapeGeometry, CylinderGeometry, RingGeometry, ExtrudeGeometry, MeshPhongMaterial, DoubleSide, BufferGeometry, Float32BufferAttribute} from 'three'

// Each first flight goes OUTWARD: east on the east wing, west on the west wing.
// u runs from the classroom end towards the end of its wing. v points outward
// along the flight, measured from the first riser. Shared by the mesh and motion.
const F=4.05, top=5, pi=Math.PI
const south={side:1,z:31.43,start:37.8,entry:36.6,end:43.5}
const north={side:-1,z:-22.03,start:37.1,entry:36.6,end:43}
const width=5.2, C=width/2, run=3.85, first=1.37, back=width-first
const skew=34*pi/180, cs=Math.cos(skew),sn=Math.sin(skew), lowerRun=4.4
const levels=w=>{const floor=j=>j===0?.069:j*F+(w===north?stepHeight:0);return {floor,mid:j=>(floor(j)+floor(j+1))*.5}}
const nearest=(n,last)=>Math.max(0,Math.min(last,Math.round(n)))
export function stairHeight(x,z,prev) {
  const wing=z>0?south:north, X=Math.abs(x), u=wing.side*(z-wing.z)
  const {floor,mid}=levels(wing)
  if(wing===north&&prev<mid(0)+.29){
    // The north first flight alone leaves the tower at an angle and reaches
    // out into the arcade. Use its own coordinates, even outside the footprint.
    const dv=X-north.start-run,du=u-first
    const along=cs*dv+sn*du,across=cs*du-sn*dv
    if(Math.abs(across)<1.165&&along>=-lowerRun&&along<=0)
      return mid(0)+(mid(0)-floor(0))*along/lowerRun
    if(u<C&&u>=0&&X<=north.end&&dv>=-.76&&along>=0)return mid(0)
    if(u<C||X<north.start)return null
  }
  if(X<wing.entry || X>wing.end || u<0 || u>width)return null
  const v=X-wing.start
  if(v<=0)return floor(nearest(prev/F,top))
  if(v>=run)return mid(nearest(prev/F-.5,top-1))
  const t=v/(2*run), progress=u<C?t:1-t
  const j=nearest(prev/F-progress,top-1)
  return floor(j)+(floor(j+1)-floor(j))*progress
}

const cream='#f0eee3', tile='#e2e6df', jade='#17635e', navy='#254b60'
const sky='#a1d5e6', steel='#b6c3c7', brass='#d49f58', paint='#fff6da'

// Smooth open reveal. Its location is inferred. The square-tiled inner finish,
// narrow rim and silver tube follow the circular opening seen from the lockers.
export function roundWall(w,x,z,lo,hi,width,cy,r,inside=1) {
  const outer=new Shape(),a=width/2
  outer.moveTo(-a,lo-cy);outer.lineTo(a,lo-cy)
  outer.lineTo(a,hi-cy);outer.lineTo(-a,hi-cy);outer.closePath()
  const hole=new Path()
  hole.absarc(0,0,r,0,2*pi,true)
  outer.holes.push(hole)
  const panel=new ShapeGeometry(outer,24)
  panel.deleteAttribute('uv') // Project the tile joints in world coordinates.
  const rim=new RingGeometry(r-.016,r+.042,48)
  for(const side of [-1,1]){
    const inner=side===inside, rot=side<0?pi:0
    w.add(panel,x,cy,z+.104*side,1,1,1,inner?'#985242':cream,rot,inner?'mosaic':'ceramic')
    w.add(rim,x,cy,z+.108*side,1,1,1,'#50423a',rot,'metal')
  }
  const liner=new CylinderGeometry(r-.015,r-.015,.218,48,1,true)
  liner.rotateX(pi/2)
  liner.index.array.reverse()
  liner.computeVertexNormals()
  w.add(liner,x,cy,z,1,1,1,'#785e51',0,'metal')
  const y=cy-r+.28,back=z+inside*.211
  w.beam(x-r-.075,y,back,x+r+.075,y,back,.037,steel,12,'metal')
  for(const t of [-1,1]){
    const u=x+t*(r+.058)
    w.beam(u,y,z+.085*inside,u,y,back,.032,steel,8,'metal')
    w.beam(u,y,z+.091*inside,u,y,z+.121*inside,.075,steel,12,'metal')
  }
}

export function stairwell(w) {
  w.materials.stairGlass=new MeshPhongMaterial({name:'stairGlass',vertexColors:true,transparent:true,opacity:.48,side:DoubleSide,depthWrite:false,shininess:71,specular:0xb8d7d9})
  for(const side of [-1,1])for(const wing of [north,south]){
    const name=side>0?'致知楼':'修业楼'
    w.group(name+(wing===north?' · 北楼梯':' · 南楼梯'))
    w.at(side*wing.start,wing.z,side*pi/2,()=>tower(w,wing,side))
  }
}

function tower(w,wing,s) {
  const {floor,mid}=levels(wing)
  const g=-s*wing.side, southEnd=wing===south
  const inner=wing.entry-wing.start, outer=wing.end-wing.start, roof=floor(top+1)
  const turn=(run+outer)/2, depth=outer-inner, centre=(inner+outer)/2
  const box=(u,y,v,a,h,b,col,mat='plain')=>w.box(g*u,y,v,a,h,b,col,0,mat)
  const hit=(u,y,v,a,h,b,cam=true)=>w.hit(g*u,y,v,a,h,b,0,cam)
  const rod=(u,y,v,U,Y,V,r,col=steel)=>w.beam(g*u,y,v,g*U,Y,V,r,col,8,'metal')
  const sign=(txt,u,y,v,a,h,fg,bg,angle=0)=>w.sign(txt,g*u,y,v,a,h,fg,bg,angle)
  const slope=(u,y,a,h,len,angle,col,mat='plain')=>w.tilt(g*u,y,run/2,a,h,len,col,angle,0,mat)

  // Both lanes open to the corridor. The south flight faces the lifts directly.
  hit(C,roof/2,outer-.104,width,roof,.208)
  hit(C,roof/2,run/2,.222,roof,run,false)
  const foot=southEnd?0:3.78
  hit(.095,(roof+foot)/2,centre,.19,roof-foot,depth)
  hit(width-.095,roof/2,centre,.19,roof,depth)
  box(.095,(roof+foot)/2,centre,.19,roof-foot,depth,cream,'ceramic')
  box(width-.095,roof/2,(inner+run)/2,.19,roof,run-inner,cream,'ceramic')
  if(!southEnd)lowerNorth(w,s)
  box(C,roof-.094,centre,width-.34,.187,depth,cream,'tiles')
  hit(C,roof-.094,centre,width,.187,depth)
  box(C,roof+.151,centre,width,.302,depth,'#c6a17a','tiles')
  box(C,roof+.345,centre,width,.096,depth,cream)

  function slab(y,v,d) {
    box(C,y-.13,v,width-.34,.26,d,'#e4ebe5','floor')
    hit(C,y-.13,v,width,.26,d)
    box(C,y+.004,v,width-.12,.01,d-.01,'#b2d3d8','runner')
  }
  function light(y,v){
    for(const t of [-.69,.69])box(C+t,y+.091,v,.044,.163,.234,steel)
    box(C,y,v,1.898,.088,.352,'#878e8c')
    for(const t of [-.077,.077])box(C,y-.053,v+t,1.782,.041,.118,'#fff6d9','light')
  }
  function join(y,v){
    for(const h of [.315,.523,.735,.991])rod(C-.169,y+h,v,C+.169,y+h,v,h>.91?.041:.016)
  }
  function flight(u,y0,y1){
    const delta=y1-y0,len=Math.hypot(run,delta),angle=-Math.atan2(delta,run)
    const dir=u<C?1:-1, side=dir>0?.198:width-.198, at=t=>y0+t*delta
    const cheek=C-dir*.078, centreRail=C-dir*.169, edge=side+dir*.148
    const steps=13, tread=run/steps, span=2.233
    slope(u,at(.5)-.209,span,.244,len,angle,'#e7ebe3')
    slope(cheek,at(.5)-.116,.088,.381,len-.052,angle,'#e0e2db')
    slope(cheek,at(.5)+.103,.092,.038,len-.07,angle,'#878f8a','granite')
    slope(side,at(.5)+.515,.03,1.156,len-.275,angle,'#badee2','ceramic')
    slope(side,at(.5)+.063,.042,.226,len-.108,angle,'#81918d','granite')
    for(let i=0;i<steps;i++){
      const t=(i+.5)/steps, v=run*t, y=at(t)
      box(u,y-.1325,v,span,.181,tread,'#b5b4aa','granite')
      box(u,y-.021,v,span+.015,.042,tread+.012,'#eee9db','granite')
      box(u,y+.003,v-dir*(tread/2-.04),span-.064,.006,.044,i===0||i===steps-1?brass:'#777d7b')
      hit(u,y-.258,v,span,.127,tread)
    }
    for(const x of [centreRail,edge])rod(x,y0+.991,0,x,y1+.991,run,.042,'#d6dbd9')
    for(const h of [.315,.523,.735])rod(centreRail,y0+h,0,centreRail,y1+h,run,.016)
    for(let i=0;i<=6;i++){
      const t=i/6,v=t*run,y=at(t)
      rod(centreRail,y-.085,v,centreRail,y+.991,v,.027)
      if(i%2===0){
        const f=.066+.868*t, z=f*run, h=at(f)
        rod(edge,h+.988,z,side,h+.855,z,.023)
        rod(side,h+.855,z,side+dir*.039,h+.855,z,.055)
      }
    }
  }

  function endWindow(lo,hi,y) {
    // Keep the southern window beyond the office's outer wall.
    const begin=southEnd?42.2-wing.start:run
    if(southEnd)box(width-.095,(lo+hi)/2,(run+begin)/2,.19,hi-lo,begin-run,cream,'ceramic')
    const d=outer-begin, centre=(outer+begin)/2
    for(const [a,b] of [[lo,y+1.184],[y+3.131,hi]]){
      box(width-.095,(a+b)/2,centre,.19,b-a,d,cream,'ceramic')
    }
    for(const v of [begin+.054,centre,outer-.227])box(width-.098,y+2.155,v,.166,2.025,.087,navy)
    for(const h of [1.175,2.687,3.126])box(width-.095,y+h,centre,.18,.093,d,navy)
    box(width-.103,y+1.117,centre,.271,.067,d,'#a9aaa3','granite')
  }

  for(let j=0;j<=top;j++){
    const y=floor(j),fl=(j+1)+'F', next=j===top?roof:floor(j+1)
    slab(y,inner/2,-inner)
    box(C,y+.012,-.079,width-.352,.009,.073,jade)
    for(const u of [.201,width-.201]){
      box(u,y+.627,inner/2,.034,1.251,-inner,sky,'ceramic')
      box(u,y+.09,inner/2,.046,.168,-inner,'#687875','granite')
    }
    if(southEnd){
      light(next-.422,inner*.485)
      box(C,y+3.493,inner+.169,width,.637,.221,cream,'ceramic')
      box(C,y+3.468,inner+.039,.616,.381,.048,jade)
      sign(fl,C,y+3.468,inner+.006,.588,.353,paint,jade,pi)
    }else if(j){
      box(C,y+3.506,inner+.112,width,.524,.209,cream,'ceramic')
      box(C,y+3.45,inner+.005,.616,.381,.039,jade)
      sign(fl,C,y+3.45,inner-.02,.588,.353,paint,jade,pi)
    }
    if((j===0&&southEnd)||j===top){
      const x=j===0?back:first
      box(x,y+.446,0,2.313,.892,.18,tile,'ceramic')
      box(x,y+.918,0,2.317,.055,.21,'#b9b5ab','granite')
      rod(x-1.135,y+1.113,0,x+1.135,y+1.113,0,.036)
      for(const d of [-1.049,0,1.049])rod(x+d,y+.938,0,x+d,y+1.113,0,.023)
      hit(x,y+.55,0,2.364,1.1,.189,false)
    }else if(j)join(y,0)

    if(j===top)continue
    const h=mid(j),lo=j?h:0,hi=j===top-1?roof:mid(j+1)
    if(j||southEnd)flight(first,y,h)
    flight(back,next,h)
    if(j||southEnd){
      join(h,run)
      slab(h,turn,outer-run)
      box(C,h+.012,run+.089,width-.354,.009,.083,jade)
    }
    const ceiling=j===top-1?roof-.19:hi-.26
    light(ceiling-.14,turn-.061)
    for(let d of [0,.102])rod(.171,ceiling-.104,outer-.351-d,width-.171,ceiling-.104,outer-.351-d,.026,'#7b8385')
    for(let u of [1.21,width-1.21])box(u,ceiling-.08,outer-.409,.039,.16,.26,'#7b8385')
    endWindow(lo,hi,h)
    roundWall(w,g*C,outer-.105,lo,hi,width,h+2.099,1.069,-1)
  }
}

// Local frame shared with tower(). The rotated bottom run ends in a splayed
// half-landing, not a rectangular landing overlapping the last few treads.
function lowerNorth(w,s){
  const {floor,mid}=levels(north)
  const h=mid(0),rise=h-floor(0), end=north.end-north.start
  const outline=[[0,run+first*sn/cs],[first+1.17*cs,run-1.17*sn],[C,run],[width,run],[width,end],[0,end]]
  const shape=new Shape()
  for(const [i,[u,v]] of outline.entries())shape[i?'lineTo':'moveTo'](s*u,-v)
  shape.closePath()
  const slab=new ExtrudeGeometry(shape,{depth:.267,bevelEnabled:false})
  slab.rotateX(-pi/2)
  w.add(slab,0,h-.262,0,1,1,1,'#b7d6d7',0,'runner')
  w.hit(s*(C+back)/2,h-.13,(run+end)/2,back-C+.16,.26,end-run)
  w.hit(s*C,h-.13,end-.484,width,.26,.968)
  // On the corridor side the first-floor stair inlet is around the corner.
  w.wall(s*C,1.884,-.411,width,3.768,.177,cream,0,'ceramic')
  w.box(s*C,.651,-.514,width,1.177,.036,'#acd3dc',0,'ceramic')
  w.box(s*C,.156,-.535,width,.172,.047,'#76827c',0,'granite')
  w.wall(s*.076,1.888,5.158,.177,3.78,1.487,cream,0,'ceramic')
  w.wall(s*.266,1.886,4.541,.503,3.77,.152,'#d6dfdc',0,'ceramic')
  w.box(s*.102,3.574,2.028,.212,.413,4.88,cream,0,'ceramic')
  // Close the slim triangle between the two centre stringers and join their rails.
  const u=first+1.17*cs,v=run-1.17*sn
  for(const y of [.315,.523,.735,.991]){
    const r=y>.9?.042:.017
    w.beam(s*(first+1.077*cs),h+y,run-1.077*sn,s*(C+.169),h+y,run,r,steel,8,'metal')
  }
  w.wall(s*(u+C+.09)/2,h-.095,(v+run)/2,.1,.295,Math.hypot(C-u+.09,run-v),cream,s*Math.atan2(C-u+.09,run-v),'granite')
  w.at(s*first,run,s*skew,()=>{
    const z=-lowerRun/2,count=14,step=lowerRun/count
    const under=Math.hypot(lowerRun,rise),angle=-Math.atan2(rise,lowerRun)
    const height=v=>h+v*rise/lowerRun
    w.wall(s*1.192,1.873,z,.156,3.746,lowerRun+.086,'#eceee8',0,'ceramic')
    w.hit(-s*1.113,1.584,z,.079,3.168,lowerRun,0,false)
    w.tilt(0,h-rise/2-.17,z,2.205,.234,under,'#d1d7d3',angle)
    w.tilt(s*1.102,h-rise/2+.061,z,.059,.233,under-.077,'#868f8c',angle,0,'granite')
    // The stepped cheek is clad in the same narrow tiles as the arcade wall.
    for(let i=0;i<count;i++){
      const v=-lowerRun+(i+.5)*step,y=height(v)
      w.box(0,y-.142,v,2.222,.2,step,'#c3bdb1',0,'granite')
      w.box(0,y-.021,v,2.238,.042,step+.007,'#eeeadd',0,'granite')
      w.box(0,y+.002,v-step/2+.041,2.165,.006,.036,'#858177')
      w.box(-s*1.038,(y-.041)/2,v,.143,y-.041,step,'#e0e5df',0,'ceramic')
      w.hit(0,y-.233,v,2.204,.134,step)
    }
    // Pale aqua glass held off the tilework by pairs of clamps.
    const panel=new BufferGeometry(),dz=lowerRun/10-.015, dy=dz*rise/lowerRun
    panel.setAttribute('position',new Float32BufferAttribute([0,-dy,-dz,0,dy,dz,0,.763+dy,dz,0,.763-dy,-dz],3))
    panel.setIndex([0,1,2,2,3,0]);panel.computeVertexNormals()
    for(let i=0;i<5;i++){
      const v=-lowerRun+(i+.5)*lowerRun/5
      w.add(panel,-s*1.063,height(v)+.105,v,1,1,1,'#87cedb',0,'stairGlass')
    }
    for(const edge of [-1,1]){
      const x=s*edge*1.077
      w.beam(x,floor(0)+.991,-lowerRun,x,h+.991,0,.043,'#c5d0d4',12,'metal')
      for(let i=0;i<=5;i++){
        const v=-lowerRun+i*lowerRun/5,y=height(v)
        if(edge<0){
          w.beam(x,y-.094,v,x,y+.991,v,.026,steel,10,'metal')
          for(const l of [.288,.662])w.box(x,y+l,v,.059,.043,.126,steel,0,'metal')
        }else w.beam(x,y+.991,v,s*1.148,y+.87,v,.023,steel,8,'metal')
      }
    }
    // A low vent, print notices and a green poster on the tiled side.
    w.at(-s*1.118,-1.313,-s*pi/2,()=>{
      w.box(0,.29,.001,.5,.265,.019,'#858a83')
      for(let i=-3;i<=3;i++)w.box(0,.29+.032*i,.016,.469,.014,.014,'#535854')
      w.box(0,.846,.003,.428,.527,.014,'#fcfcf3')
      w.box(0,.881,.012,.37,.379,.01,'#469865')
      w.beam(0,.911,.018,0,.911,.029,.122,'#dce6b7',12)
      for(let k of [-1,1])w.box(k*.039,.862,.033,.043,.159,.009,'#4f964c')
      w.box(-s*.417,.825,.006,.181,.247,.016,'#d75945')
    })
  })
  // The monitor and freestanding unit face the arcade alongside the stair.
  w.at(-s*.015,5.061,-s*pi/2,()=>{
    w.cyl(.708*s,1.896,0,.284,.287,3.737,'#e2cfab',22,'reeds')
    w.cyl(.708*s,.221,0,.294,.297,.328,'#a1947e',22,'granite')
    w.hit(.708*s,1.891,0,.552,3.782,.552)
    w.wall(0,1.026,.375,.674,1.926,.604,'#f0f0e9')
    w.box(0,1.429,.691,.588,.887,.045,'#3b4346')
    w.box(0,1.777,.722,.507,.116,.025,'#798b8e')
    w.box(0,1.057,.764,.595,.055,.225,steel,0,'metal')
    w.box(0,.578,.698,.494,.753,.027,'#dbdcce')
    for(let i=-2;i<=2;i++)for(let j=-3;j<=3;j++)w.box(i*.079,.638+j*.066,.719,.045,.041,.01,'#687674')
    for(const t of [-1,1]){
      w.box(.128*t,1.618,.733,.066,.083,.052,t>0?'#5296b7':'#ba5045')
      w.beam(.128*t,1.514,.746,.128*t,1.514,.828,.023,steel,8,'metal')
    }
    w.box(0,2.985,.079,.258,.237,.143,'#5f6361')
    w.tilt(0,2.97,.169,1.032,.668,.096,'#212629',.149)
    w.tilt(0,2.958,.224,.943,.596,.019,'#303939',.149,0,'glass')
    w.box(.387,2.677,.195,.026,.013,.019,'#66caa6',0,'light')
  })
}
