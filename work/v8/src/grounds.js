import * as T from 'three'
import {broadleaf,palmLeaves,plantBed,crown,hedgeTexture} from './planting.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const pi=Math.PI,sin=Math.sin,cos=Math.cos,P='#e4daca',D='#5c5f63',B='#68483c',C='#fbf0d9'
const leaves=['#598c43','#518747','#83a747','#79a347','#5e9b5c','#347e57'],warm=['#ef9197','#f57774','#fbd3b4','#f488aa','#dd656f']
const frond=(()=>{
  let v=[],ids=[]
  for(let i=0;i<18;i++){
    let t=i/17,l=sin(t*pi)**.65*.16
    for(let j of [-1,0,1])v.push(t,2.55*t-3.1*t*t-Math.abs(j)*l*1.06,l*j)
    if(i>0){let j=i*3;ids.push(j-3,j-2,j,j,j-2,j+1,j-2,j-1,j+1,j+1,j-1,j+2)}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ids);g.computeVertexNormals()
  return g
})()
function palm(w,x,z,H=9){
  w.add(new T.CylinderGeometry(.5,1,1,12),x,H*.45,z,.28,H*.9,.28,'#b9a18b',0,'bark',null,{x:0,y:0,w:1.55,h:H*.67})
  w.hit(x,H*.42,z,.39,H*.84,.39)
  for(let j=1;j<H*3.35;j++){
    const y=.24*j,r=.285-y*.14/(H*.9)
    w.cyl(x,y,z,r,r+.007,.031,j%4===0?'#8d7f6b':'#9d8970',10)
  }
  w.cyl(x,H*.925,z,.19,.15,H*.16,'#7c914a')
  for(let k=0;k<8;k++)w.cyl(x,H*.87-k*.29,z,.17+.006*k,.176+.006*k,.065,'#624c42',9)
  for(let k=0;k<16;k++){
    const a=k*2.4,L=(k<10?2.9:2.12)+w.rand()*.94
    w.rand() // original palm colour sample
    palmLeaves(w,frond,x,H+(k<10?0:.4),z,[L,L*(k<10?.72:1.44)],a,k<10?-.17+w.rand()*.25:.37)
  }
}
export function tree(w,x,z,R=4,pink=false,full=true){
  let H=R*(1.1+w.rand()*.52)
  w.hit(x,2,z,R*.125,4,R*.125)
  // Keep the seed used by subsequent layout choices, including collision boxes.
  for(let j=0;j<(full?225:25);j++)w.rand()
  broadleaf(w,x,z,H,R,pink,full)
}
function bed(w,x,z,dx,dz,col,h=.52){
  w.box(x,h*.5,z,dx,h,dz,col,0,'grass')
  let n=Math.ceil(dx*dz*1.42)
  for(let j=0;j<n;j++)w.bush(x+(w.rand()-.5)*(dx-.18),h,z+(w.rand()-.5)*(dz-.18),.23,w.rand()*.15+.05,.23,col)
  plantBed(w,x,h,z,dx*.48,dz*.39,Math.ceil(dx*4.5),11)
}
export function bench(w,x,z,ang){
  w.at(x,z,ang,()=>{
    for(let k=-2;k<3;k++)w.box(0,.52,k*.126,2.66,.084,.109,'#b06b43',0,'wood')
    for(const dx of [-.855,0,.855])w.seat(dx,.562,0,0,'长椅')
    for(let k=0;k<3;k++)w.box(0,.74+k*.139,-.28,2.66,.11,.065,'#b5754b',0,'wood')
    for(let s of [-1,1]){
      w.box(s,.24,0,.11,.49,.47,'#304547')
      w.box(s,.78,-.31,.064,.72,.054,'#304547')
    }
    w.hit(0,.52,0,2.64,1.04,.64)
  })
}
function pole(w,x,z){
  w.cyl(x,2.72,z,.067,.127,5.44,'#3e5361')
  w.cyl(x,.36,z,.18,.25,.72,'#536660')
  w.cyl(x,5.56,z,.32,.23,.34,'#ffefc3',8,'light')
  w.cyl(x,5.81,z,.12,.43,.16,'#435866')
  w.hit(x,2,z,.27,4,.27)
}
export function bridgeY(z){return .06+Math.max(0,1-(z/10.9)**2)*.99+Math.min(.42,Math.max(0,11.92-Math.abs(z))*.42)}

// A separate random sequence keeps all the campus trees in their original positions.
function grainSurface(w,key,stone){
  let seed=2287
  const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const el=document.createElement('canvas'),n=el.width=el.height=256
  const c=el.getContext('2d')
  c.fillStyle=stone?'#ece9e0':'#afafa8'
  c.fillRect(0,0,n,n)
  for(let i=0;i<(stone?12500:10100);i++){
    const x=r()*n,y=r()*n,d=stone?.66+r()*2.1:2+r()*3
    c.fillStyle=stone?(r()<.61?'#483c325b':'#ffffffb9'):(r()<.44?'#4237378c':'#ffffffbe')
    c.beginPath();c.moveTo(x,y);c.lineTo(x+d,y-d*.68);c.lineTo(x+d*.73,y+d*.76);c.lineTo(x-d*.39,y+d*.32);c.fill()
  }
  const tex=new T.CanvasTexture(el)
  tex.colorSpace=T.SRGBColorSpace; tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4
  w.materials[key]=new T.MeshPhongMaterial({name:key,map:tex,vertexColors:true,shininess:stone?21:4,specular:stone?0x3e3a35:0x10100b})
  if(!stone)w.scales[key]=1.33
}
const orb=new T.SphereGeometry(1,28,18)
export const breeze={value:0}
function pennants(w){
  w.group('毕业季 · 彩旗')
  const mat=w.materials.silk=new T.MeshLambertMaterial({name:'silk',side:T.DoubleSide,vertexColors:true})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.breeze=breeze
    shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float f=position.x*2.8+position.z*3.45+position.y*1.2-breeze*3.7;
      transformed.xz+=vec2(.117,.082)*uv.x*sin(f);
      transformed.y+=.037*uv.x*cos(f*1.32);
    `)
  }
  const colors=['#f93535','#ffdc27','#56cba7','#f65b92','#8dca68','#ff822e','#3882d4','#ffe24d','#52cdda']
  const cloth=[]
  for(let k=0;k<5;k++){
    const p=[],uv=[],ix=[]
    for(let i=0;i<=10;i++)for(let j=0;j<=4;j++){
      const u=i/10,v=j/4,t=u*6.9+v*.98+k*2.17
      p.push(u*(.723+.064*sin(k)),-v*1.26-.206*u+.142*sin(t)*u,.154*(sin(t)-sin(v*.98+k*2.17)))
      uv.push(u,v)
      const a=i*5+j
      if(i*j)ix.push(a-6,a-1,a,a-6,a,a-5)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(ix);g.computeVertexNormals();cloth.push(g)
  }
  function flag(x,y,z,i){
    const length=3.09+.291*sin(i*2.734),ang=.76+sin(i*1.432)*1.06
    const dx=.371*cos(2.36*i)-.12,dz=.315*sin(2.546*i)
    const C=colors[(5*i+3)%colors.length]
    w.cyl(x,y+.061,z,.13,.17,.12,'#584938',10)
    w.beam(x,y+.061,z,x+dx,y+length,z+dz,.021,'#b6ac93',7,'metal')
    w.cyl(x+dx,y+length,z+dz,.013,.038,.068,'#ebc079',7,'metal')
    const up=new T.Vector3(0,1,0)
    const along=new T.Vector3(dx,length-.061,dz).normalize().applyAxisAngle(up,-ang)
    const rotation=new T.Quaternion().setFromUnitVectors(up,along)
    w.add(cloth[i%5],x+dx,y+length-.045,z+dz,1,1,1,C,ang,'silk',rotation,{x:0,y:0,w:1,h:1})
  }
  for(let i=0;i<28;i++){
    const a=(i+.5)*pi/14
    if(Math.abs(sin(a))<.16)continue
    flag(11.17*sin(a),.105,11.17*cos(a),i)
  }
  for(let i=0;i<11;i++){
    const z=(i-5)*2
    flag(-1.785,bridgeY(z)+.475,z,28+i)
  }
}

function garden(w){
  w.group('聚清园 · 荷塘与状元桥')
  grainSurface(w,'sanded',true)
  hedgeTexture(w)
  // New ornament uses its own stream. Existing planting beds still consume
  // the same number of samples, keeping the rest of the campus unchanged.
  let seed=130047
  const sample=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
  const turn=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-pi/2)
  function raised(points,y,d,col,mat='hedge',bevel=.024){
    const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)))
    const g=new T.ExtrudeGeometry(shape,{depth:d,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1})
    w.add(g,0,y,0,1,1,1,col,0,mat,turn)
  }
  // Two dark stone inlays curl around one another on the east and west paths.
  function flourish(s){
    const strips=[
      [[15.09,0],[18.52,0],[18.93,-.17],[19.29,-1.19],[19.71,-1.49],[20.18,-1.26],
        [20.52,-.26],[20.96,.12],[21.325,-.098],[21.4,-.824],[21.72,-1.27],
        [22.16,-1.38],[22.5,-1.13],[22.75,-.31],[23.17,0],[32.43,0]],
      [[19.224,1.326],[19.3,.823],[19.57,.306],[19.911,.281],[20.329,1.168],
        [20.844,1.495],[21.274,1.386],[21.601,.718],[21.95,.532],[22.228,.803],[22.299,1.392]]
    ]
    for(const knots of strips){
      const curve=new T.CatmullRomCurve3(knots.map(([x,z])=>new T.Vector3(s*x,.063,s*z)))
      const v=[],t=[]
      for(let i=0;i<=160;i++){
        const p=curve.getPoint(i/160),u=curve.getTangent(i/160),r=.06
        v.push(p.x-r*u.z,p.y,p.z+r*u.x,p.x+r*u.z,p.y,p.z-r*u.x)
        if(i>0){const j=2*i;t.push(j-2,j,j-1,j-1,j,j+1)}
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(t);g.computeVertexNormals()
      w.add(g,0,0,0,1,1,1,'#292725',0,'granite')
    }
  }
  const pad=(()=>{
    // A shallow, slightly rippled bowl with a narrow radial notch.
    const v=[0,0,0],t=[]
    for(let j=0;j<=14;j++){
      const a=.132+j*(2*pi-.264)/14,r=.953+.047*sin(3*a)
      v.push(r*cos(a),.057+.033*sin(5*a),r*sin(a))
      if(j)t.push(0,j+1,j)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(t);g.computeVertexNormals()
    return g
  })()
  function lilies(){
    const greens=['#69864b','#71974d','#516c32','#8ca351','#47763b']
    for(let i=0;i<32;i++){
      const a=i*pi/16,r=12.62+.837*sample(),x=r*cos(a),z=r*sin(a)
      if(Math.abs(x)<3.72||Math.abs(z)<3.72)continue
      // Leave the plinths of the stone spheres clear.
      const free=(x,z)=>Math.hypot(x,z)>11.91&&Math.hypot(x,z)<14.234
        &&Math.hypot(x-13.29*cos((Math.floor(a*6/pi)+.5)*pi/6),
          z-13.29*sin((Math.floor(a*6/pi)+.5)*pi/6))>1
      for(let j=0;j<9;j++){
        const p=2.4*j+.053,r=.252*Math.sqrt(j)
        const X=x+cos(p)*r,Z=z+sin(p)*r,d=.12+.117*sample()
        if(free(X,Z))w.add(pad,X,.095+.008*sample(),Z,d,d,d,greens[(i+j)%5],j*1.287)
      }
    }
  }
  function parterre(sx,sz){
    // Interlocking trapezoids taper toward the angled arcade, with shallow
    // clipped corners. Their walkable edges remain on the former paths.
    const profile=(a,b,start,end,cut)=>{
      const span=(x)=>end-cut*(x-a)/(b-a)
      return {a,b,start,span,points:[[a,start],[b-.24,start],[b,start+.26],
        [b,span(b)],[a+.36,span(a+.36)],[a,end-.63]].map(([x,z])=>[sx*x,sz*z])}
    }
    const curb=profile(19.095,23.434,3.777,19.715,4.966)
    const ground=profile(19.218,23.29,3.918,19.469,4.941)
    const lime=profile(19.699,22.883,4.696,17.991,3.86)
    const core=profile(20.328,22.301,6.044,16.159,2.819)
    raised(curb.points,.051,.222,'#857f79','stone',.012)
    raised(ground.points,.264,.244,'#819b50')
    raised(lime.points,.505,.224,'#bcce29')
    raised(core.points,.72,.191,'#652734')
    function clipping(p,y,n,c,spread){
      for(let j=0;j<n;j++){
        const x=p.a+.116+(p.b-p.a-.232)*w.rand()
        const z=p.start+.184+(p.span(x)-p.start-.438)*w.rand(),t=w.rand()
        w.bush(x*sx,y+.039*t,z*sz,.131,.046+.036*t,spread,c[j%c.length])
      }
    }
    // Plant count is based on the original rectangular hedge runs.
    const n=(a,b)=>Math.ceil(a*b*1.42)
    clipping(ground,.501,2*(n(.672,14.92)+n(3.497,.765)),['#7c9756','#95aa59'],.169)
    clipping(lime,.708,n(4,15.433),['#afbf30','#b2c627','#c9d84c'],.162)
    clipping(core,.909,n(2.816,12.708),['#662a39','#823f44','#753440'],.191)
    for(const x of [19.495,23.055])plantBed(w,sx*x,.519,sz*(4+ground.span(x))*.5,.164,(ground.span(x)-4.7)*.5,200)
    const tuft=new T.IcosahedronGeometry(1,0)
    for(let i=0;i<108;i++){
      const x=core.a+.185+(core.b-core.a-.303)*sample(),z=core.start+.166+(core.span(x)-core.start-.53)*sample()
      const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),sample()*.961-.48)
      w.add(tuft,sx*x,.993,sz*z,.079,.119+.116*sample(),.098,['#4c1929','#672534','#773442'][i%3],sample()*pi,'leaf',q)
    }
    for(let x of [19.416,23.131]){
      w.box(sx*x,.568,sz*4.11,.111,.556,.111,'#6d7979',0,'metal')
      w.box(sx*x,.826,sz*4.11,.115,.112,.115,'#e8e8d7',0,'light')
    }
    w.hit(sx*21.34,.39,sz*11.75,3.3,.78,12.6,0,false)
  }
  function boulder(x,z,carved){
    if(carved){
      // Porous grey limestone with a curled crest and two pierced cavities.
      const shape=new T.Shape()
      shape.moveTo(-.81,.014)
      shape.bezierCurveTo(-.92,.39,-.28,.414,-.133,.163)
      shape.bezierCurveTo(.212,.606,-.61,1.061,-.244,1.277)
      shape.bezierCurveTo(-.135,1.349,-.207,1.555,.112,1.677)
      shape.bezierCurveTo(.044,1.421,.381,1.304,.505,1.314)
      shape.bezierCurveTo(.579,1.093,.456,.932,.318,1.065)
      shape.bezierCurveTo(.089,1.11,.087,.829,.341,.801)
      shape.bezierCurveTo(.701,.714,.669,.321,1.076,.532)
      shape.bezierCurveTo(1.048,.168,.505,.254,.594,.019)
      shape.closePath()
      for(const [u,v,a,b] of [[.065,1.254,.114,.087],[.162,.554,.121,.16]]){
        const hole=new T.Path();hole.absellipse(u,v,a,b,0,2*pi,true,.47);shape.holes.push(hole)
      }
      const rock=new T.ExtrudeGeometry(shape,{depth:.341,curveSegments:5,bevelSegments:2,bevelSize:.053,bevelThickness:.08})
      w.add(rock,x,.493,z-.14,1,1,1,'#a8a499',-.28,'granite')
    }else{
      const rock=new T.IcosahedronGeometry(1,1),p=rock.attributes.position
      for(let i=0;i<p.count;i++){
        const a=p.getX(i),b=p.getY(i),c=p.getZ(i)
        p.setXYZ(i,a+.091*sin(c*6+b*3),b*(.941+.133*sin(a*11+c*4))+.232*a,c+.079*sin(a*4-b*7))
      }
      rock.computeVertexNormals()
      w.add(rock,x,.568,z,.89,.595,.63,'#ad8168',.569,'granite')
    }
  }
  w.box(0,.009,0,102,.062,113,'#aea69d',0,'stone')
  w.box(0,.045,0,5.8,.026,73,'#95908a',0,'stone')
  w.box(0,.043,0,68,.024,5.8,'#95908a',0,'stone')
  for(const side of [-1,1]){
      flourish(side)
    w.box(2.875*side,.059,0,.077,.004,73,'#534f49')
    w.box(0,.057,2.875*side,66,.004,.077,'#534f49')
    for(let j=0;j<34;j++){
      w.box(0,.059,side*(15.5+.624*j),5.72,.003,.016,'#69645d')
      w.box(side*(15.5+.624*j),.056,0,.016,.003,5.68,'#69645d')
    }
  }
    w.cyl(0,.052,0,15.32,15.32,.023,P,112)
  w.cyl(0,.064,0,15.06,15.06,.017,'#8b8177',112,'stone')
  w.cyl(0,.074,0,14.52,14.52,.011,'#354a40',112,'water')
  // Thin granite edging, a dark damp return and separated joints at the pool.
  for(const rad of [8.055,14.548])for(let j=0;j<144;j++){
    const a=2*pi*j/144
    w.at(0,0,a,()=>{
      const len=2*rad*Math.tan(pi/144)
      w.box(0,.093,rad,len,.038,.079,'#554c41',0,'granite')
      w.box(0,.115,rad,len-.008,.022,.094,'#b9b3a6',0,'granite')
    })
  }
  w.cyl(0,.084,0,8.12,8.12,.015,'#31453c',96,'water')
    lilies()
    for(let i=0;i<125;i++){
    const a=w.rand()*pi*2,r=i<95?3+4.7*w.rand():11.76+2.04*w.rand()
    let x=r*cos(a),z=r*sin(a),s=.09+w.rand()*.155
    if(Math.abs(x)<1.95||Math.abs(z)<2.7&&r>10)continue
      if(Math.abs(z)<3.32&&Math.abs(x)>3.48&&r<8)z=(z<0?-1:1)*(3.616+.697*sample())
      if(r<8&&Math.hypot(x,z)>7.682)x*=.845
      w.add(pad,x,.105,z,s,s,s,w.pick(['#497640','#70a04b','#67883c','#9faa4d']),a*6)
    if(i%7===0)for(let j=0;j<6;j++)w.bush(x+.108*cos(j*1.05),.24,z+.108*sin(j*1.05),.102,.118,.093,w.pick(['#ff9e9b','#ffdddb','#ffffdd']))
  }
  for(let i=0;i<96;i++){
    const a=i*pi/48
    w.at(0,0,a,()=>{
      for(let j=0;j<3;j++){
        const r=8.43+j*.97
        let h=.093+.058*j
        w.box(0,h/2+.04,r,2*r*Math.tan(pi/96)-.009,h,1.01,w.pick(['#c3bcb0','#b7afa2','#cbc3b8']),0,'stone')
        w.box(0,h+.042,r-.47,2*(r-.47)*Math.tan(pi/96),.012,.062,'#f0e3d1')
      }
      w.box(0,.08,11.18,.73,.072,.73,'#c8bdb1',0,'stone')
      if(Math.abs(cos(a))>.976||Math.abs(sin(a))>.976)w.box(0,.067,12.83,.975,.053,3.66,'#897e71',0,'stone')
      if(Math.abs(sin(a))>.168)w.hit(0,.35,11.59,.84,.7,.44,0,false)
    })
  }
  for(let i=0;i<12;i++){
    let a=(i+.5)*pi/6,x=13.29*sin(a),z=13.29*cos(a)
    w.cyl(x,.108,z,.485,.505,.068,'#343d36',36,'granite')
    w.cyl(x,.146,z,.369,.48,.048,'#70675b',36,'granite')
    w.add(orb,x,.934,z,.84,.84,.84,w.pick(['#dcc6ac','#d5c2ae','#dfcab1']),a,'sanded',null,{x:0,y:0,w:2,h:1})
    w.hit(x,.926,z,1.54,1.72,1.54,0,false)
  }
  for(let j=0;j<44;j++){
    const z=-10.9+(j+.5)*21.8/44,y=bridgeY(z),a=Math.atan(1.98*z/(10.9**2))
    w.tilt(0,y-.191,z,3.81,.375,.524,'#9e9285',a,0,'stone')
    w.tilt(0,y-.422,z,3.87,.103,.531,'#766c5e',a,0,'granite')
    w.tilt(0,y-.53,z,3.894,.112,.515,'#b8aa99',a,0,'granite')
    for(let s of [-1,1]){
      w.tilt(1.78*s,y+.021,z,.368,.772,.501,'#cbbbaa',a,0,'stone')
      w.tilt(1.78*s,y+.414,z,.434,.049,.512,'#7b7264',a)
      w.tilt(1.78*s,y+.465,z,.429,.058,.499,'#f0dfcb',a,0,'granite')
      w.tilt(1.78*s,y-.315,z,.456,.096,.527,'#d9c8b4',a,0,'granite')
      w.tilt(1.505*s,y+.005,z,.104,.012,.5,'#b9a58f',a,0,'granite')
    }
  }
  for(let s of [-1,1]){
    for(let j=0;j<3;j++){
      const z=s*(11.75-j*.34),y=.07+.14*(j+1)
      w.box(0,.07+.07*(j+1),z,3.71,.14*(j+1),.35,'#a9a39b',0,'granite')
      for(let i=0;i<4;i++){
        const x=(i-1.5)*.929
        w.box(x,y+.002,z,.924,.024,.353,i%2?'#c7bfac':'#c2bcac',0,'granite')
        w.box(x,y-.012,z+s*.171,.924,.018,.027,'#696255',0,'granite')
        for(let v=0;v<3;v++)w.box(x,y+.015,z+s*(.097+.019*v),.924,.002,.008,'#635d50',0,'rubber')
      }
    }
    w.hit(s*1.8,1.04,0,.34,2.08,21.85,0,false)
    for(let t of [-1,1]){
      w.box(1.79*t,.74,10.88*s,.51,.94,.51,P,0,'granite')
      w.box(1.79*t,1.158,10.88*s,.53,.043,.53,'#938a80',0,'granite')
      w.box(1.79*t,1.193,10.88*s,.558,.042,.558,'#e9dec7',0,'granite')
      w.box(1.79*t,.476,10.88*s,.588,.084,.588,'#b3a489',0,'granite')
      w.ball(1.79*t,1.39,10.88*s,.21,.21,.21,P,'granite')
    }
  }
  for(let sx of [-1,1])for(let sz of [-1,1]){
    let x=sx*9.96,z=sz*(sz<0?25.08:26.77),depth=sz<0?9.18:12.38
    w.box(x,.127,z,13.3,.19,depth,P)
    w.box(x,.22,z,12.97,.14,depth-.3,'#708e39',0,'grass')
    plantBed(w,x,.29,z,6.28,depth/2-.3,450)
    for(let k=0;k<2;k++){
      let X=x+(k?2.56:-2.56),Z=z+(k?1:-1)*(sz<0?1.52:2)
      const stones=sx===1&&sz===1
      w.cyl(X,.337,Z,2.14,2.14,.17,'#66802c',26,'hedge')
      w.cyl(X,.426,Z,1.84,1.84,.18,stones?'#738f3c':k?'#8a403e':'#b7aa39',24,'hedge')
      if(stones)boulder(X,Z,k===1)
      for(let i=0;i<30;i++){
        let r=w.rand()*1.6
        const c=r<1?w.pick(stones?['#475e22','#728735','#698229','#667f37']:['#ff9350','#db5548','#ffcf4f','#ffed77']):stones?'#708936':'#accc53'
        if(stones)r=1.159+r*.471
        w.bush(X+r*cos(i*2.4),.49,Z+r*sin(i*2.4),.25,stones?.19:.29,.26,c)
        if(!stones)crown(w,X+r*cos(i*2.4),.596,Z+r*sin(i*2.4),.247,.191,c)
      }
    }
    for(let [tx,tz,s] of [[6,16.1,5.25],[13.43,16.1,5.25],[16.46,8.64,4.41]]){
      tx*=sx;tz*=sz
      w.box(tx,.154,tz,s,.249,s,'#897f73',0,'stone')
      w.box(tx,.268,tz,s-.132,.078,s-.132,'#889247',0,'grass')
      plantBed(w,tx,.307,tz,s*.469,s*.469,250)
      const trimmed=new RoundedBoxGeometry(s*.302,.326,s*.302,1,.065)
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if((Math.abs(i)+Math.abs(j))%2===0){
        let A=tx+i*s*.316,B=tz+j*s*.316
        const light=i===0,olive=Math.abs(tx)>11&&Math.abs(tz)>14
        const diamond=light&&Math.abs(tz)<10
        const width=s*(diamond?.252:.287)
        w.box(A,.334,B,width,.113,width,'#50452f',diamond?pi/4:0)
        w.add(trimmed,A,light?.556:.493,B,diamond?.89:1,light?1.077:.94,diamond?.89:1,light?'#b8c536':olive?'#728035':'#713242',diamond?pi/4:0,'hedge')
        for(let t=-3;t<=3;t++)for(let e of [-1,1]){
          const u=e*width*.38,v=t*width*.118
          const col=light?'#c4d75c':olive?'#95aa60':'#9d475e'
          for(const [m,n] of [[u,v],[v,u]])crown(w,A+(diamond?(m+n)*.707:m),light?.71:.627,B+(diamond?(m-n)*.707:n),.135,.054,col)
        }
      }
      w.hit(tx,.335,tz,s-.07,.6,s-.07,0,false)
    }
    parterre(sx,sz)
    tree(w,19.68*sx,sz*27.86,3.18,sx===sz)
    plantBed(w,sx*19.73,.045,sz*27.73,2.49,3.59,43,9)
    bench(w,sx*18.45,sz*23.02,-sx*pi/2)
    for(let k of [5.72,16.71]){
      w.cyl(k*sx,.44,sz*20,.091,.11,.8,ink)
      w.cyl(k*sx,.81,sz*20,.093,.093,.14,C,8,'light')
    }
  }
  for(let s of [-1,1]){
    for(let x of [10,15.4,21.1])palm(w,x*s,-40.69,9+w.rand()*2.1)
    tree(w,21.9*s,-29.65,3.26)
    bench(w,s*9,-30.29,pi)
    w.box(15*s,.152,-40.98,17,.18,1.98,'#84a64a',0,'grass')
    bed(w,15*s,-40.48,16.8,.66,'#829f34',.56)
  }
  // Continuous transverse paving, unobstructed between the arcade and the stair landings.
  w.box(0,.043,-36.42,114,.038,9.94,'#c7bfb1',0,'stone')
  w.box(0,.034,-62.04,109,.017,3.124,'#c7bfb2',0,'stone')
  for(let sign of [-1,1]){
    w.box(sign*14.4,.048,-31.02,24,.022,1.62,'#c7bfb1',0,'stone')
    for(let z of [-39.62,-39.4,-32.76,-32.54]){
      w.box(sign*16.95,.064,z,27.5,.003,.085,'#987364',0,'granite')
      w.box(sign*44.21,.064,z,15.55,.003,.085,'#987364',0,'granite')
    }
    for(let x of [3.14,30.67,36.32,52.03])w.box(sign*x,.064,-36.05,.091,.003,7.29,'#987364',0,'granite')
    w.box(sign*33.5,.057,-40.64,5.42,.011,3.06,'#bdb0a2',0,'granite')
  }
  w.bush(5.85,.99,29.8,2.48,1.26,1.1,'#bd8560')
  w.sign('聚 清 园',5.83,1.17,30.73,3.1,.99,'#153f37')
  w.hit(5.85,.73,29.8,3.52,1.56,1.71)
  pennants(w)
}
const ink='#324845'

export const boundary=[[-203,143],[-109,-83],[0,-225],[152,-228],[192,-95],[205,92],[72,92],[-6,126],[-160,155]]
export const plazaStone={x:-6.1,z:93.35,plinthX:-6.95,plinthZ:89.24}
function square(w){
  const {x,z,plinthX:px,plinthZ:pz}=plazaStone
  const gold='#ffdc78',rose='#bd8464',dark='#3e2c29',cream='#fff9df'
  w.group('进德广场 · 题名墙')
  // The inscribed face looks back into the campus. A clear strip runs to the gate.
  w.wall(x,1.375,z,6.22,2.68,.452,rose,0,'granite')
  w.box(x,.189,z,6.43,.285,.622,dark,0,'granite')
  w.box(x,1.441,z,2.32,2.823,.663,'#30282a',0,'granite')
  w.sign('进德广场',x,1.407,z-.337,2.145,.61,gold,'transparent',pi)
  w.sign('进德修业  格物致知',x,1.383,z+.341,2.165,.364,gold)
  for(let side of [-1,1]){
    w.box(x+1.176*side,1.403,z-.234,.018,2.602,.038,'#e8b684',0,'brushed')
    w.box(x+2.13*side,2.72,z,1.94,.041,.472,'#e3c3a3',0,'granite')
    // Golden leaf strokes above the name.
    for(let j=0;j<10;j++){
      const point=u=>[x+side*(u*.264),2.026+.362*u-.093*sin(pi*u),z-.373]
      w.beam(...point(j/10),...point((j+1)/10),.039-j*.0017,gold,7,'light')
    }
  }
  w.tilt(x+.021,2.331,z-.365,.072,.29,.044,gold,0,.47,'light')
  w.box(x,.22,z-.637,6.94,.35,.626,'#8d4c35',0,'granite')
  w.box(x,.398,z-.637,7,.071,.658,'#a46347',0,'granite')
  w.hit(x,.353,z-.668,6.99,.68,.659)
  for(let j=-16;j<=16;j++){
    const p=x+j*.198,a=j*2.4
    w.bush(p,.502,z-.674,.239,.171+.08*cos(a),.259,['#536139','#486436','#617d37'][(j+18)%3])
    for(let i=0;i<2;i++)w.bush(p+.096*cos(a+i),.605+.09*cos(a),z-.71+.151*sin(a+i*2),.062,.059,.054,
      ['#c55556','#fdc5ac','#ffe696'][(j+i+18)%3])
  }
  for(let t of [-3.23,-1.245,1.245,3.23]){
    w.box(x+t,.204,z-1.01,.108,.263,.12,'#5c4a3d')
    w.box(x+t,.34,z-1.01,.101,.041,.128,cream,0,'light')
  }
  w.hit(px,.213,pz,4.88,.39,3.37)
  w.box(px,.105,pz,4.71,.107,3.18,'#262421')
  w.box(px,.138,pz,4.793,.091,3.256,cream,0,'light')
  w.box(px,.276,pz,4.902,.214,3.398,'#4d3531',0,'granite')
  w.box(px,.388,pz,4.93,.057,3.415,'#77524b',0,'granite')
  w.box(px,.424,pz,4.76,.027,3.282,'#392f2e',0,'granite')
  for(let i of [-1,1]){
    w.box(px+2.273*i,.444,pz,.051,.012,3.26,cream,0,'light')
    w.box(px,.442,pz+1.548*i,4.52,.009,.029,'#d4af87',0,'brushed')
  }
  w.box(px,.495,pz+.48,3.25,.126,.314,'#5a332e',0,'granite')
  for(let n=-2;n<=2;n++){
    w.cyl(2*n,6.071,101.037,.096,.089,.127,'#563832',10)
    w.cyl(2*n,6.001,101.037,.088,.088,.023,'#fff9eb',10,'light')
  }
}
function gate(w){
  w.group('校门与进德广场')
  w.box(0,.004,78,31,.049,87,'#857e78',0,'stone')
  for(let i=-7;i<=7;i++)w.box(i*2,.032,83,.091,.017,65,'#ded2bf')
  for(let i=-7;i<=7;i++)w.box(0,.034,85+i*4,29,.017,.115,'#d4c7ae')
  w.box(-5.86,.046,85.66,13.88,.015,21.72,'#726961',0,'stone')
  for(let i=-9;i<=9;i++){
    const x=-5.84+i*.67
    w.box(x,.055,80.38,.087,.008,10.59,'#d7c9b8',0,'granite')
    w.box(x,.055,86.31,.087,.008,.91,'#c7b69e',0,'granite')
    if(i%3===0)w.box(x,.055,91.5,.079,.008,9.44,'#b6a891',0,'granite')
  }
  for(let i=-1;i<=1;i++)w.box(-5.86,.054,91.49+i*4,13.74,.005,.061,'#c5b39c')
  for(let s of [-1,1]){
      for(let k=0;k<4;k++){
        const x=s*(1.7+k*1.16)
        w.wall(x,.55,102,.258,1.011,1.927,'#d4d5d2',0,'brushed')
        w.box(x,1.072,102,.26,.079,1.939,'#282b30')
        w.box(x,1.112,102,.135,.019,1.823,'#f7c442')
        w.box(x,1.134,102.716,.208,.068,.331,'#1f3134')
        w.box(x,1.172,102.718,.109,.015,.173,'#4ac09e',0,'light')
        if(k<3)w.box(x+.153*s,.678,101.754,.045,.616,.821,'#8bb8bf',0,'glass')
      }
      for(let z of [94,96.5,100,104.3]){
        let x=s*3.52
        w.box(x,.102,z,.46,.095,.46,'#223247')
        for(let i=0;i<5;i++)w.cyl(x,.208+i*.135,z,.161-i*.03,.191-i*.03,.139,i%2?'#f9f8e9':'#175ba5')
      }
    w.wall(10*s,3.51,102,7.4,7.05,2.5,'#673838',0,'granite')
    w.box(10*s,.36,102,7.58,.72,2.66,'#472e2e')
    w.cyl(5.91*s,3.36,102,.36,.36,6.72,'#6a4333',16,'metal')
    w.hit(5.91*s,3.36,102,.72,6.7,.72)
    for(let k=1;k<4;k++)w.cyl(5.91*s,1.61*k,102,.38,.38,.085,C,16)
    for(let j=0;j<6;j++)palm(w,(12.8+w.rand()*2.5)*s,55.4+j*7.62,10+w.rand()*4)
    for(let i=0;i<5;i++)tree(w,s*(20.6+3*w.rand()),60+i*7.64,i===0?2.43:4.1,i===2||i===3)
    for(let k of [65,78,94])pole(w,10.86*s,k)
    for(let k of [65,81])bench(w,9.36*s,k,-s*pi/2)
    for(let j=0;j<4;j++){
      let X=(8.3+1.4*j)*s
      w.cyl(X,.39,104,.47,.28,.77,'#bd7957')
      w.bush(X,.84,104,.55,.46,.58,'#598639')
      for(let k=0;k<8;k++)w.bush(X+w.rand()-.5,1.11,103.73+w.rand()*.5,.146,.18,.16,w.pick(warm))
    }
    palm(w,16.3*s,109,10.6)
    w.wall(s*22.4,1.16,103,16.8,2.32,.4,'#eee3d3',0,'tiles')
    for(let i=0;i<=4;i++)w.box((14+i*4.2)*s,1.26,103,.54,2.52,.66,C)
    for(let j=0;j<3;j++)w.box(-10.01,5.36-j*.58,103.29,4.68,.06,.05,'#d0a183')
  }
  w.box(0,6.58,102,27.45,.96,2.6,'#673838',0,'granite')
  w.box(0,7.14,102,27.56,.17,2.76,P)
  for(let k=-10;k<=10;k++)w.box(k,7.851,102.33,.039,1.34,.045,'#805c48')
  w.box(0,7.42,102.31,20.75,.042,.07,'#513e37')
  w.sign('教育要面向现代化    面向世界    面向未来',0,7.99,102.396,20.92,1.43,'#b2242c')
  w.sign('华 南 师 范 大 学',9.96,5.23,103.32,6.36,1.06,'#f7d486')
  w.sign('附 属 中 学',9.96,3.98,103.32,5.1,1.21,'#ffda8c')
  w.sign('THE AFFILIATED HIGH SCHOOL OF',9.96,2.76,103.32,6,.55,'#f7d486')
  w.sign('SOUTH CHINA NORMAL UNIVERSITY',9.96,2.18,103.32,6,.5,'#f7d486')
  w.at(6.93,72,0,()=>{
    w.wall(0,.64,0,4.9,1.22,2.1,'#834936',0,'tiles')
    for(let i=-2;i<=2;i++){
      w.beam(i*.55,1.18,0,i*.55,5-Math.abs(i)*.38,0,.092,'#b2b8ba',12,'metal')
      for(let k=0;k<16;k++)w.beam(1.47*sin(k*pi/8),5.35+1.47*cos(k*pi/8),i*.26,1.47*sin((k+1)*pi/8),5.35+1.47*cos((k+1)*pi/8),i*.26,.071,'#cccace',8,'metal')
    }
    w.sign('进 德 修 业    格 物 致 知',0,.76,1.12,4.32,.54,'#ffd477')
  })
  square(w)
}
export function grounds(w){
  w.group('场地')
  w.box(0,-.23,-35,441,.4,423,'#83a653',0,'grass')
  for(let [x,z,a,d] of [[0,-34,124,8],[0,87,190,8],[-56,25,10,132],[56,25,10,132],[-85,14,55,8],[111,13,114,8],[81,-20,51,9],[78,53,42,8],[0,-61,110,5],[-87,-41,58,84],[-95,56,67,49],[-90,16,46,31],[123,-77,99,52],[142,57,115,47],[135,-5,117,90],[121,-166,67,122]]){
    w.box(x,-.026+(w.rand()*.008),z,a,.076,d,'#c5bdac',0,'stone')
  }
  w.box(70,-.019,-126,9,.062,201,'#bebeb3',-.15,'stone')
  for(let s of [-1,1]){
    for(let i=0;i<9;i++){
      const z=-29+i*14
      if(Math.abs(z-14)>4&&!(s<0&&i===0))tree(w,s*62.74,s<0&&i===4?25.25:z,3.66,i===4||i===7)
      if(i>0&&i<8)plantBed(w,59.86*s,.022,s<0&&i===4?23.7:z,1.09,4.5,27,9)
      pole(w,51.36*s,z)
    }
    for(let j=0;j<7;j++){
      tree(w,s*(29.41+j*4.26),61,(j===0?1.71:3.4)+w.rand()*1.2,j===3)
      tree(w,s*(25.62+j*3.79),78.5,3.4+w.rand(),false,false)
    }
    for(let j=0;j<3;j++)palm(w,s*52,11+j*9,7.5)
  }
  for(let z of [-22.9,8.22,40.23])for(let i=0;i<8;i++)tree(w,104+10*i,z,3.3,i%3===0,false)
  // Removed non-existent trees along the East/West Lecture Hall line beside the running track;
  // advance layout RNG (10 trees * 26 draws each) to keep downstream placement deterministic.
  for(let j=0;j<260;j++)w.rand()
  for(let t of [-58,-44,-7,1,21,36,68])tree(w,80,t,4.23,t===-44)
  for(let i=0;i<8;i++)tree(w,-125,25-9*i,4.8,false,false)
  for(let i=0;i<7;i++)tree(w,-89+i*13,118,3.2,false,false)
  w.group('校界')
  boundary.forEach(([x,z],i)=>{
    let [X,Z]=boundary[(i+1)%boundary.length],len=Math.hypot(X-x,Z-z)
    w.wall((x+X)/2,1.18,(z+Z)/2,len+.4,2.36,.52,'#d6cbb5',Math.atan2(z-Z,X-x),'tiles')
    for(let j=0;j<len;j+=11)if(i!==1||j<=57||j>=109)tree(w,x+(X-x)*j/len,z+(Z-z)*j/len,4+w.rand()*2,false,false)
  })
  gate(w);garden(w)
  w.group('天际线')
  // Distant neighbourhood, visible only in the game.
  w.box(0,-.86,0,2100,.65,2100,'#91a77e')
  const street=(x,z,ang,len,width,median=true)=>w.at(x,z,ang,()=>{
    w.box(0,-.214,0,len,.21,width+7,'#c1bba8')
    w.box(0,-.036,0,len,.04,width,'#70777a')
    w.box(0,-.012,0,len,.016,median?1.28:.2,median?'#829960':'#f3d29a')
    for(let s of [-1,1]){
      for(let j=-len/2+3;j<len/2;j+=8)w.box(j,-.009,s*width*.254,4,.012,.16,'#d7dfdf')
      w.box(0,-.01,s*(width/2-.31),len,.012,.19,'#fff5dc')
    }
  })
  street(0,144,.188,760,21);street(-180,33,1.143,695,16)
  street(213,-49,pi/2,618,12,false);street(0,-259,0,724,18)
  for(let i=-6;i<=6;i++)w.box(i*.86,.001,144,.43,.017,21.5,'#ebe9e2',.188)
  for(let i=0;i<40;i++){
    let x=-188+i*9.45
    tree(w,x,172-.19*x,4.1,false,false)
    tree(w,202,-200+8.3*i,4.52,false,false)
  }
  for(let i=0;i<25;i++)tree(w,-144-i*3,4+i*7,4,false,false)
  for(let i=0;i<24;i++){
    let a=i*2.39996,r=225+42*w.rand(),x=r*sin(a),z=r*cos(a)-30
    if((Math.abs(x)<196&&z>-245&&z<156)||(x>0&&z<157&&z>-240))continue
    let h=7+w.rand()*14
    w.box(x,h*.5-.45,z,32,h,31,'#c8c6b8',a)
    w.box(x,h-.25,z,33,.58,32,'#878e89',a)
  }
  for(let i=0;i<66;i++){
    let a=i*2.4,r=261+137*w.rand(),h=24+w.rand()**1.6*93,width=14+w.rand()*21
    w.at(r*sin(a),r*cos(a)-27,a,()=>{
      w.box(0,h*.5,0,width,h,22,w.pick(['#b6b6b7','#c3b5a8','#b4c2ce','#bdbfc2']))
      w.box(0,h+1,0,width*.77,3,15,'#92a7ae')
      for(let k=3;k<h;k+=4.35)w.box(0,k,-11.18,width*.96,2.31,.28,'#65839b')
      for(let j=-1;j<=1;j++)w.box(j*width*.34,h*.5,-11.42,width*.067,h,.68,'#e6d7c6')
    })
  }
}

