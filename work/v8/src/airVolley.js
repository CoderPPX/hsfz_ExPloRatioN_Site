import * as T from 'three'

// Two adjacent gas volleyball courts on the west side of the canteen.
// Court dimensions are in metres. The fence, finishes and furniture are estimates.
const both=[-1,1], pi=Math.PI, F=.069
const green='#15735d', mesh='#2b6b58', iron='#274340', zinc='#b4c1be'
const tape='#fffdf0', black='#22302f', blue='#175898'

// Thin double-sided strips rather than transparent panels. A full-length wire
// costs four triangles and has no overdraw in the open parts of the mesh.
function wires(w,color,width,draw) {
  const p=[],n=[],idx=[]
  draw((x,y,X,Y,z=0)=>{
    const r=width*.5/Math.hypot(X-x,Y-y),dx=(y-Y)*r,dy=(X-x)*r
    for(const side of both){
      const i=p.length/3
      p.push(x-dx,y-dy,z,X-dx,Y-dy,z,X+dx,Y+dy,z,x+dx,y+dy,z)
      for(let j=0;j<4;j++)n.push(0,0,side)
      if(side===1)idx.push(i,i+1,i+2,i,i+2,i+3)
      else idx.push(i,i+2,i+1,i,i+3,i+2)
    }
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  g.setIndex(idx)
  w.add(g,0,0,0,1,1,1,color)
}

function chainLink(w,length,lo,hi){
  // Clip both families of diagonal strands exactly at the frame.
  const spacing=.136,slope=1.18,span=(hi-lo)/slope
  wires(w,mesh,.0065,wire=>{
    for(let x=-span+.009;x<length-.003;x+=spacing){
      const a=Math.max(x,0),b=Math.min(x+span,length)
      if(b-a<.003)continue
      const y=slope*(a-x),Y=slope*(b-x)
      wire(a,lo+y,b,lo+Y,.003)
      wire(a,hi-y,b,hi-Y,-.003)
    }
  })
}

function enclosure(w){
  const lo=.179,hi=3.84
  const bar=(x,y,z,a,b,d,c=green)=>w.box(x,y,z,a,b,d,c,0,'metal')
  function run(x,z,angle,length,bays,last=true){
    w.at(x,z,angle,()=>{
      chainLink(w,length,lo,hi)
      w.hit(length/2,1.953,0,length,3.8,.118)
      for(let y of [lo,1.96,hi])bar(length/2,y,0,length,.052,.055)
      bar(length/2,.109,0,length,.079,.141,'#526e65')
      for(let j=0;j<=(last?bays:bays-1);j++){
        const u=j*length/bays
        bar(u,1.978,0,.102,3.85,.102)
        bar(u,3.914,0,.121,.034,.121,iron)
        bar(u,.135,0,.183,.123,.183,iron)
      }
    })
  }
  run(63,-97,0,18,6)
  run(63,-72,0,18,6)
  run(63,-97,-pi/2,25,8,false)
  run(81,-97,-pi/2,14,5)
  run(81,-80,-pi/2,8,3,false)

  // The two leaves are folded back towards the shop. There is no threshold
  // across the 2.89 m opening. The horizontal cap spans the opening overhead.
  bar(81,hi,-81.5,.088,.09,3.06)
  for(const s of both){
    w.at(81.096,-81.5+s*1.5,-s*(pi/2-.137),()=>{
      chainLink(w,1.428,.199,2.31)
      for(let y of [.199,1.093,2.31])bar(.714,y,0,1.47,.059,.059)
      for(let u of [0,1.428])bar(u,1.258,0,.059,2.17,.059)
      w.beam(.04,.221,0,1.40,2.28,0,.017,green,6,'metal')
      for(let y of [.41,1.95])bar(-.03,y,0,.116,.186,.104,zinc)
      bar(1.302,1.09,0,.226,.117,.08,zinc)
      w.hit(.714,1.23,0,1.48,2.2,.087)
    })
  }
}

function playingSurface(w,z){
  // The 50 mm sidelines and end lines belong to the 12 by 6 m rectangle.
  // Keep all intersections coplanar but disjoint, including the attack lines.
  const paint=(x,d,length,depth)=>w.box(x,.068,z+d,length,.006,depth,tape)
  w.box(72,.056,z,12,.015,6,'#61b6db',0,'runner')
  paint(72,0,.05,5.9)
  for(const s of both){
    paint(72,2.975*s,12,.05)
    paint(72+5.975*s,0,.05,5.9)
    paint(72+1.975*s,0,.05,5.9)
    for(const t of both){
      for(let j=0;j<3;j++)paint(72+1.975*s,t*(3.275+j*.35),.05,.15)
      paint(72+6.275*s,t*2.975,.15,.05)
    }
  }
}

function net(w,z,height) {
  w.at(72,z,-pi/2,()=>{
    const top=F+height,base=top-.8
    const strap=(x,y,width,h,c)=>w.box(x,y,0,width,h,.024,c)
    wires(w,black,.006,wire=>{
      for(let j=1;j<88;j++)wire(-3.5+j*7/88,base,-3.5+j*7/88,top,.002)
      for(let j=1;j<10;j++)wire(-3.5,base+j*.08,3.5,base+j*.08,-.002)
    })
    strap(0,top-.025,7,.05,tape)
    strap(0,base+.014,7,.028,tape)
    w.hit(0,(base+top)*.5,0,7.87,.8,.054)
    for(const s of both){
      const u=s*3.93
      strap(s*3.49,(base+top)*.5,.02,.748,black)
      strap(s*3,(base+top)*.5,.05,.782,tape)
      for(let j=0;j<16;j++)w.cyl(s*3.038,base+.05+j*.1,.018*s,.011,.011,.10,j%2?tape:'#ed372d',6)
      for(const h of [top-.018,base+.016])w.beam(s*3.5,h,0,u,h,0,.008,black,5)
      w.cyl(u,(top+F)/2+.055,0,.042,.042,height+.11,zinc,10,'metal')
      w.cyl(u,F+.733,0,.092,.092,1.434,blue,10)
      w.cyl(u,F+1.34,0,.094,.094,.062,tape,10)
      w.cyl(u,F+.05,0,.155,.155,.098,iron,10,'metal')
      w.cyl(u,top+.12,0,.047,.047,.024,iron,10)
      w.hit(u,top/2,0,.22,top,.22)
      if(s>0){
        w.box(u+.038,top-.46,0,.12,.195,.109,zinc,0,'metal')
        w.beam(u+.086,top-.45,0,u+.219,top-.58,0,.018,iron,6)
        w.beam(u+.219,top-.58,0,u+.219,top-.58,.103,.022,iron,6)
      }
    }
  })
}

// Curved alternating fabric strips, with a slight twist at the ends.
function ball(w,x,y,z,angle){
  const tilt=new T.Quaternion().setFromEuler(new T.Euler(.46,angle,.67))
  for(let band=0;band<6;band++){
    const p=[],idx=[],n=12,m=5
    for(let j=0;j<=n;j++){
      const phi=pi*j/n,r=Math.sin(phi)
      for(let i=0;i<=m;i++){
        const a=pi/3*(band+i/m)+.67*Math.cos(phi)
        p.push(r*Math.sin(a),Math.cos(phi),r*Math.cos(a))
        const k=j*(m+1)+i
        if(i&&j){
          if(j>1)idx.push(k-m-2,k-1,k-m-1)
          if(j<n)idx.push(k-1,k,k-m-1)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(p,3))
    g.setIndex(idx)
    w.add(g,x,y,z,.122,.122,.122,band%2?'#ffdb39':blue,0,'plain',tilt)
  }
}
function bench(w,x,z,s){
  w.at(x,z,s*pi/2,()=>{
    for(let j=-1;j<=1;j++)w.box(0,.516,j*.147,2.54,.057,.136,'#bc7c40',0,'oak')
    for(let y of [.785,.962])w.tilt(0,y,-.224-.12*(y-.67),2.54,.147,.061,'#c88f51',-.12,0,'oak')
    for(let t of [-.93,.93]){
      w.box(t,.456,0,.065,.07,.471,iron,0,'metal')
      w.box(t,.28,0,.08,.4,.094,iron,0,'metal')
      w.box(t,.092,0,.153,.051,.386,iron,0,'metal')
      w.tilt(t,.751,-.189,.048,.556,.046,iron,-.12,0,'metal')
    }
    w.hit(0,.54,0,2.57,1,.54)
    for(const dx of [-.82,0])w.seat(dx,.5445,0,0,'长椅')
    ball(w,.675,.668,-.082,x/2)
  })
}
function sportsLight(w,x,z,s){
  w.at(x,z,s*pi/2,()=>{
    w.cyl(0,3.66,0,.059,.136,7.24,'#8a9a99',8,'metal')
    w.cyl(0,.175,0,.193,.193,.218,iron,8,'metal')
    w.hit(0,3.65,0,.32,7.3,.32)
    w.box(0,7.24,0,1.502,.096,.094,iron,0,'metal')
    for(const t of both){
      w.beam(0,6.834,0,t*.57,7.24,0,.03,iron,6,'metal')
      w.tilt(t*.42,7.34,.073,.69,.532,.101,iron,.64,0,'metal')
      w.tilt(t*.42,7.299,.127,.61,.448,.037,zinc,.64,0,'metal')
      w.tilt(t*.42,7.281,.151,.556,.391,.021,'#fff4d9',.64,0,'light')
    }
  })
}

export function airVolley(w){
  const parent=w.name,seed=w.seed
  w.group('气排球场')
  w.box(72,.018,-84.5,18.12,.074,25.12,'#2a938f',0,'runner')
  enclosure(w)
  for(const z of [-90.5,-78.5]){
    playingSurface(w,z)
    net(w,z,z===-90.5?2.1:1.9)
  }
  for(const t of both){
    const x=72-8.669*t
    for(const z of [-95.33,-73.67])sportsLight(w,x,z,t)
  }
  bench(w,63.589,-78.4,1)
  bench(w,80.411,-90.5,-1)
  w.seed=seed;w.group(parent)
}
