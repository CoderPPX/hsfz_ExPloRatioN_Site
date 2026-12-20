import * as T from 'three'

// Two fixed bronze memorials. Local +Z is the inscription side. The red
// granite pedestal has a broad square foot; only the black one sits in a bed.
const ta=Math.PI*2, {sin,cos,abs,pow,exp}=Math
const ellipse=new T.SphereGeometry(1,8,5), leaf=new T.IcosahedronGeometry(1,0)
const dark='#423935', copper='#916d52', glint='#a98767', patina='#685748'
const square=(v,k)=>Math.sign(v)*pow(abs(v),k)

// Closed horizontal sections. The optional sculpt callback works on local
// vertices so that both the Three and the Unity export see the same relief.
function form(rows,n,sculpt){
  const p=[],tri=[]
  rows.forEach(([y,r,d,z=0],j)=>{
    for(let i=0;i<n;i++){
      const a=ta*i/n,k=j*n+i,l=j*n+(i+1)%n
      p.push(...sculpt(r*sin(a),y,d*cos(a)+z,a,j))
      if(j)tri.push(k-n,l-n,k,k,l-n,l)
    }
  })
  const m=n*(rows.length-1)
  for(let i=1;i<n-1;i++)tri.push(0,i+1,i,m,m+i,m+i+1)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setIndex(tri);g.computeVertexNormals()
  return g
}

function bronze(w,Y,doctor){
  const bronze=doctor?'#82634e':'#847160'
  const cast=(g,c=bronze)=>w.add(g,0,Y,0,1,1,1,c,0,'metal')
  const oval=(x,y,z,a,b,d,c=bronze)=>w.add(ellipse,x,Y+y,z,a,b,d,c,0,'metal')
  const line=(points,r,c,n=points.length-1,closed=false)=>{
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed)
    cast(new T.TubeGeometry(path,n,r,5,closed),c)
  }
  const fold=(pts,c)=>{
    const t=[]
    for(let i=1;i+1<pts.length;i++)t.push(0,i,i+1)
    if(new T.Vector3(...pts[1]).sub(new T.Vector3(...pts[0]))
        .cross(new T.Vector3(...pts[2]).sub(new T.Vector3(...pts[0]))).z<0)t.reverse()
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3))
    g.setIndex(t);g.computeVertexNormals();cast(g,c)
  }
  const width=doctor?1:1.12
  cast(form([[0,.38,.217],[.09,.426,.23],[.254,.464,.219],[.333,.455,.187],
             [.4,.32,.166],[.433,.21,.157],[.47,.15,.143],[.625,.148,.139]],
    16,(x,y,z,a,j)=>{
      const shoulder=doctor?1:[.68,.66,.81,1,.98,1,1,1][j]
      const edge=doctor||j>4?0:.013*sin(a*10+j*2)
      return [x*width*shoulder,y+(j?edge:0),z+edge]
    }))
  for(const s of [-1,1]){
    fold([[0,.072,.238],[.276*s,.273,.198],[.205*s,.291,.201],
          [.288*s,.353,.168],[.157*s,.456,.128]],glint)
    fold([[0,.318,.213],[.101*s,.258,.221],[.15*s,.464,.13]],copper)
    line([[.147*s,.449,.133],[.109*s,.336,.204],[.02*s,.116,.239]],.006,patina,5)
  }
  if(!doctor){
    fold([[-.055,.32,.216],[.055,.32,.216],[.034,.256,.228],[0,.238,.232],[-.034,.256,.228]],dark)
    fold([[0,.081,.246],[.058,.12,.241],[.026,.249,.228],[-.026,.249,.228],[-.058,.12,.241]],patina)
  }else{
    // Earpieces and curved tubing over the coat, with bell at the lapel.
    line([[-.267,.069,.198],[-.319,.248,.166],[-.264,.387,.121],[-.21,.448,-.021],
          [0,.476,-.159],[.211,.447,-.035],[.263,.39,.108],[.284,.264,.183]],.013,dark,18)
    line([[-.268,.069,.197],[-.329,.223,.176],[-.299,.263,.174],[-.214,.278,.211]],.007,glint,6)
    line([[-.26,.069,.201],[-.23,.186,.223],[-.181,.209,.227]],.007,glint,4)
    oval(.284,.261,.189,.053,.053,.021,dark)
    oval(.284,.261,.207,.038,.038,.017,glint)
  }
  // Jaw, cheekbones, nasal bridge and eye sockets in one continuous casting.
  const skull=[[.493,.077,.1,.089],[.519,.13,.157,.052],[.579,.177,.184,.021],
    [.647,.2,.199,.01],[.703,.213,.211,.003],[.763,.218,.216,.005],
    [.806,.215,.217,.003],[.851,.218,.228,.001],[.921,.21,.218,-.005],
    [.992,.187,.187,-.024],[1.049,.125,.142,-.024],[1.08,.048,.072,-.026]]
  const relief=(x,y,z)=>{
    const g=(u,v)=>exp(-u*u-v*v)
    return z+.049*g(x/.049,(y-.754)/.101)-.022*g((abs(x)-.092)/.067,(y-.806)/.032)
       +.021*g((abs(x)-.125)/.064,(y-.724)/.064)+.012*g(x/.087,(y-.599)/.082)
  }
  cast(form(skull,24,(x,y,z,a)=>[x*(doctor?1:.962),y,cos(a)>0?relief(x,y,z):z]))
  oval(0,.719,.243,.045,.03,.036)
  for(const s of [-1,1]){
    oval(.039*s,.711,.221,.033,.022,.026)
    oval(.206*s,.718,-.01,.036,.081,.048)
    oval(.231*s,.724,.002,.013,.049,.03,patina)
    line([[s*.047,.807,.207],[s*.085,.815,.199],[s*.131,.804,.172]],.0065,dark,5)
    line([[s*.042,.85,.229],[s*.093,.866,.211],[s*.157,.847,.158]],.01,patina,6)
    line([[s*.034,.798,.217],[s*.087,.799,.195],[s*.13,.796,.178]],.006,glint,4)
    if(doctor){
      const rim=[]
      for(let j=0;j<12;j++){
        const a=ta*j/12,x=.098+.086*square(cos(a),.68)
        rim.push([s*x,.809+.051*square(sin(a),.68),.263-.252*x])
      }
      line(rim,.0065,dark,14,true)
      line([[s*.184,.823,.217],[s*.212,.818,.112],[s*.217,.794,-.019]],.0066,dark,4)
    }
  }
  if(doctor)line([[-.019,.829,.256],[0,.837,.266],[.019,.829,.256]],.006,dark,4)
  const smile=doctor?.625:.649
  line([[-.105,smile,.194],[-.049,.624,.22],[0,.619,.225],[.049,.624,.22],[.105,smile,.194]],.0067,dark,8)
  line([[-.076,.605,.21],[0,.602,.224],[.076,.605,.21]],.0087,glint,6)
  // Swept crown with a high forehead and lower hairline behind both ears.
  const hair=doctor?'#5b4b40':'#71665b'
  cast(form([[0,.228,.224],[.337,.224,.223],[.67,.184,.202],[.89,.112,.139],[1,.033,.05]],
    20,(x,u,z,a)=>{
      const edge=.777+.208*cos(a)+.018*sin(3*a)
      return [x-.04*u,edge+(1.105-edge)*u+.009*sin(6*a)*u,z*(1-.133*(1-u)*cos(a)**2)-.007]
    }),hair)
  for(let i=-2;i<=2;i++){
    const x=.044*i
    line([[x,.998-.058*abs(i)/2,.188-.016*abs(i)],[x-.026,1.072,.112],
          [x-.021,1.1-.013*abs(i),.025],[x+.018,1.059,-.106]],.014,patina,6)
  }
}

function circularBed(w){
  w.cyl(0,.216,0,1.692,1.692,.312,'#a45342',36,'granite')
  w.cyl(0,.386,0,1.74,1.74,.046,'#c67b60',36,'granite')
  w.cyl(0,.416,0,1.556,1.556,.032,'#60483d',36)
  // Four narrow rectangles make a closer fit than a square collider.
  for(let i=0;i<4;i++)w.hit(0,.245,0,3.176,.39,1.315,i*Math.PI/4)
  for(let j=0;j<25;j++){
    const a=ta*j/25
    w.add(leaf,1.159*sin(a),.526,1.159*cos(a),.342,.218+.026*sin(a*7),.421,
        ['#643946','#814345','#733841'][j%3],a,'leaf')
    if(j%3===0)w.add(leaf,1.193*sin(a),.699,1.193*cos(a),.11,.089,.145,'#ac5576',a,'leaf')
  }
}

export function alumni(w){
  const stone=(y,x,h,z,c)=>w.box(0,y,0,x,h,z,c,0,'granite')
  w.at(-3,0,0,()=>{
    stone(.193,2.06,.266,1.483,'#874f46')
    stone(.332,2.084,.027,1.5,'#ab7163')
    stone(.399,1.241,.119,.943,'#89504c')
    stone(.471,1.268,.03,.963,'#ae786c')
    stone(1.349,.822,1.728,.713,'#844949')
    stone(2.248,.842,.077,.733,'#f1dfc8')
    w.hit(0,.209,0,2.086,.298,1.505)
    w.hit(0,1.294,0,1.245,2.47,.954)
    w.sign('“共和国勋章”获得者',0,1.971,.361,.748,.093,'#ffdc91')
    w.sign('中国工程院院士',0,1.868,.361,.622,.091,'#ffdc91')
    Array.from('钟南山').forEach((c,i)=>w.sign(c,0,1.564-.222*i,.361,.21,.22,'#ffce67'))
    bronze(w,2.286,true)
  })
  w.at(3,0,0,()=>{
    circularBed(w)
    stone(1.302,.99,1.747,.854,'#292831')
    stone(2.178,1.004,.027,.867,'#413e41')
    w.hit(0,1.349,0,1.01,1.927,.858)
    w.sign('人民教育家',0,1.836,.433,.703,.132,'#f5dfb1')
    Array.from('王屏山').forEach((c,i)=>w.sign(c,(i-1)*.2,1.602,.433,.194,.197,'#ffce67'))
    w.sign('1926.8 — 2006.2',0,1.317,.433,.651,.101,'#f4deb8')
    bronze(w,2.19,false)
  })
}

