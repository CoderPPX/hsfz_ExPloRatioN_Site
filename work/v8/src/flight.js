import {BoxGeometry, BufferGeometry, Float32BufferAttribute, SphereGeometry, Vector3} from 'three'

// Silver runners on a globe, modelled from the south lawn photograph.
// Local +Z is the direction of travel. Dimensions are estimates in metres.
const tau=Math.PI*2
function mesh(points,faces){
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(points,3))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}

// Elliptical cross sections follow the changing pitch of each limb.
function casting(w,sections,colour,n=7){
  const points=[],faces=[]
  const centres=sections.map(r=>new Vector3(...r.slice(0,3)))
  sections.forEach(([x,y,z,width,depth=width],i)=>{
    const t=centres[Math.min(i+1,centres.length-1)].clone().sub(centres[Math.max(i-1,0)]).normalize()
    const b=new Vector3(0,-t.z,t.y).normalize()
    const a=t.clone().cross(b)
    for(let j=0;j<n;j++){
      const angle=tau*j/n
      const p=centres[i].clone().addScaledVector(a,width*Math.cos(angle)).addScaledVector(b,depth*Math.sin(angle))
      points.push(p.x,p.y,p.z)
      const u=i*n+j,v=i*n+(j+1)%n
      if(i)faces.push(u-n,u,v,v,v-n,u-n)
    }
  })
  const end=(centres.length-1)*n
  for(let j=1;j<n-1;j++)faces.push(0,j,j+1,end,end+j+1,end+j)
  const g=mesh(points,faces)
  // Reflected sky and dark ground in the polished metal, also visible in Unity.
  const batch=w.batch('metal'),start=batch.c.length
  w.add(g,0,0,0,1,1,1,colour,0,'metal')
  for(let i=0;i<points.length/3;i++){
    const y=g.attributes.normal.getY(i)
    const f=.39+.51*Math.min(1,Math.abs(y+.16)*1.8)+.12*y
    for(let j=0;j<3;j++)batch.c[start+3*i+j]=Math.round(batch.c[start+3*i+j]*f)
  }
}

function runner(w,s){
  const k=s<0?1.39:1.28,z0=s<0?-.79:-.38,x0=.42*s
  const y0=deck(z0)+.795*Math.sqrt(1-(.238/1.105)**2-((z0+.27)/1.215)**2)-.038
  const silver='#e2e7eb',shade='#afbfc8'
  const cast=(rings,colour=silver,n=7)=>casting(w,rings.map(([x,y,z,a,b=a])=>
    [x0+x*s*k,y0+y*k,z0+z*k,a*k,b*k]),colour,n)

  // The back toe meets the dome. The other leg is caught in full stride.
  cast([[-.13,0,0,.035],[-.13,.034,-.014,.055,.045],[-.13,.147,-.112,.043,.065],[-.13,.222,-.137,.027,.033]],shade)
  cast([[-.13,.118,-.069,.04],[-.13,.19,-.048,.043],[-.127,.367,.046,.071],[-.114,.531,.179,.063],
    [-.109,.591,.208,.068],[-.097,.731,.305,.101],[-.084,.893,.425,.117],[-.07,.923,.462,.086]],silver,8)
  const drop=s<0?.048:-.058
  cast([[.079,.912,.419,.087],[.101,.949,.546,.113],[.124,.965+drop,.762,.093],
    [.119,.96+drop,.906,.072],[.109,.867+drop,.991,.066],[.091,.744+drop,1.05,.069],
    [.084,.541+drop,1.194,.039],[.09,.505+drop,1.222,.038]],silver,8)
  cast([[.08,.564+drop,1.147,.038],[.088,.518+drop,1.189,.049,.065],
    [.09,.457+drop,1.312,.058,.041],[.09,.451+drop,1.4,.038,.025]],shade)
  cast([[0,.828,.392,.114,.083],[0,.901,.438,.176,.132],[0,1.011,.494,.143,.099],
    [0,1.083,.531,.137,.107],[0,1.234,.604,.193,.135],[0,1.328,.671,.199,.112],
    [0,1.388,.692,.086,.066]],silver,10)
  cast([[0,1.316,.66,.079],[0,1.40,.728,.075],[0,1.463,.779,.065]],shade)
  cast([[0,1.391,.831,.04,.051],[0,1.431,.812,.079,.091],[0,1.508,.796,.092,.125],
    [0,1.589,.785,.093,.111],[0,1.639,.784,.036,.058]],silver,10)
  cast([[0,1.479,.775,.012],[0,1.497,.921,.021,.016],[0,1.531,.905,.01]],silver,5)
  cast([[0,1.469,.70,.059,.042],[0,1.568,.763,.103,.132],[0,1.628,.786,.076,.092],[0,1.649,.793,.035,.042]],shade,9)
  // Arm swing is opposite to the stride, staggered across the pair.
  cast([[.15,1.332,.68,.055],[.195,1.332,.613,.081],[.236,1.275,.49,.066],
    [.251,1.181,.37,.052],[.257,1.111,.304,.059],[.264,.981,.193,.034],
    [.268,.922,.147,.048],[.269,.866,.126,.029]])
  const reach=s<0?.038:-.055
  cast([[-.148,1.31,.651,.057],[-.193,1.261,.724,.082],[-.206,1.143,.819,.065],
    [-.204,1.085,.904,.049],[-.193,1.134+reach,.983,.055],[-.145,1.268+reach,1.096,.033],
    [-.14,1.326+reach,1.128,.052],[-.14,1.382+reach,1.14,.023]])
}

const deck=z=>.656-.193*z
export function flight(w){
  w.hit(0,.798,0,2.49,1.476,3.81)
  w.box(0,.132,0,2.49,.144,3.81,'#622f30',0,'granite')
  const wedge=new BoxGeometry(2.405,1,3.74)
  const p=wedge.attributes.position
  for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)<0?.198:deck(p.getZ(i))-.043)
  wedge.computeVertexNormals()
  w.add(wedge,0,0,0,1,1,1,'#924b40',0,'granite')
  w.tilt(0,.627,0,2.44,.058,3.846,'#b76351',Math.atan(.193),0,'granite')
  const dome=new SphereGeometry(1,22,9,0,tau,0,Math.PI/2+.023)
  const pos=dome.attributes.position
  for(let i=0;i<pos.count;i++){
    const z=pos.getZ(i)*1.215-.27
    pos.setXYZ(i,pos.getX(i)*1.105,deck(z)+pos.getY(i)*.795,z)
  }
  dome.computeVertexNormals()
  w.add(dome,0,0,0,1,1,1,'#cfb770',0,'metal')
  // Two cobalt orbits cross above a brass globe and end on the sloping cap.
  for(const a of [-.81,.81]){
    const ring=[]
    for(let j=0;j<=20;j++){
      const u=Math.PI*j/20,z=1.247*Math.cos(u)*Math.cos(a)-.27
      ring.push([1.247*Math.cos(u)*Math.sin(a),deck(z)+.878*Math.sin(u),z,.039])
    }
    casting(w,ring,'#326ec1',6)
  }
  runner(w,-1)
  runner(w,1)
}
