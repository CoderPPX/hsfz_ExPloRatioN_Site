import * as T from 'three'

// A small feeding spot, seen from +Z. Dimensions below are millimetres.
// The fur markings are vertex colours, so the cats share the building batch.
export function campusCats(w){
  const floor=.069, tau=2*Math.PI, V=T.Vector3
  const cream='#fff5df',ink='#201f25',jet='#303039',ginger='#dc853f',stripe='#9d4725'
  const fur=[ginger,jet,cream]
  const tints=new Map()
  let frame=new T.Matrix4()
  function local(x,y,z,yaw,tilt,roll,draw){
    const parent=frame
    frame=parent.clone().multiply(new T.Matrix4().makeRotationFromEuler(
      new T.Euler(tilt,yaw,roll,'YXZ')).setPosition(x,y,z))
    draw()
    frame=parent
  }
  function emit(points,triangles,paint){
    const shape=new T.BufferGeometry()
    shape.setAttribute('position',new T.Float32BufferAttribute(points,3))
    shape.setIndex(triangles)
    shape.applyMatrix4(frame)
    shape.computeVertexNormals()
    const out=w.batch('plain').c, start=out.length
    w.add(shape,0,floor,0,.001,.001,.001,'#ffffff')
    for(let i=0;i<points.length;i+=3){
      const tone=typeof paint==='function'?paint(points[i],points[i+1],points[i+2],i/3):paint
      if(!tints.has(tone))tints.set(tone,new T.Color(tone))
      const c=tints.get(tone),y=shape.attributes.position.getY(i/3)
      const k=255*(.68+.32*Math.min(1,y/53))
      out[start+i]=Math.round(c.r*k)
      out[start+i+1]=Math.round(c.g*k)
      out[start+i+2]=Math.round(c.b*k)
    }
  }
  // Horizontal contours describe a section through the haunch, shoulder,
  // cheek or rim. The same topology works along a leg or a curved tail.
  function rings(n,count,point,paint){
    const p=[],t=[]
    for(let j=0;j<count;j++)for(let i=0;i<n;i++){
      const a=i*tau/n
      p.push(...point(j,Math.cos(a),Math.sin(a)))
      if(j){
        const u=j*n+i,v=j*n+(i+1)%n
        t.push(u-n,u,v,v,v-n,u-n)
      }
    }
    const last=(count-1)*n
    for(let i=1;i<n-1;i++)t.push(0,i,i+1,last,last+i+1,last+i)
    emit(p,t,paint)
  }
  function profile(rows,paint,n=12){
    rings(n,rows.length,(j,c,s)=>{
      const [y,z,dx,dz,x=0]=rows[j]
      return [x+c*dx,y,z+s*dz]
    },paint)
  }
  function oval(x,y,z,dx,dy,dz,color,n=8){
    profile([[-.99,.12],[-.64,.77],[0,1],[.64,.77],[.99,.12]].map(
      ([height,r])=>[y+height*dy,z,dx*r,dz*r,x]),color,n)
  }
  function cord(rows,paint,n=6){
    const pos=rows.map(([x,y,z])=>new V(x,y,z))
    let u=new V(1,0,0)
    const axes=pos.map((p,j)=>{
      const d=pos[Math.min(pos.length-1,j+1)].clone().sub(pos[Math.max(0,j-1)]).normalize()
      if(Math.abs(d.dot(u))>.95)u.set(0,1,0)
      const v=u.clone().cross(d).normalize()
      u=d.clone().cross(v).normalize()
      return [u,v]
    })
    rings(n,rows.length,(j,c,s)=>{
      const [x,y,z,r]=rows[j],[a,b]=axes[j]
      return [x+r*(a.x*c+b.x*s),y+r*(a.y*c+b.y*s),z+r*(a.z*c+b.z*s)]
    },paint)
  }
  function face(k){
    const cap=(x,y,z)=>{
      if(y< -24||z>34&&Math.abs(x)<(k===1?13:6)-y*.37)return cream
      if(k===2)return x>2?jet:y>12||x< -24?ginger:cream
      if(k===1)return jet
      if(y>18&&z>0&&Math.abs(x)<8||y>22&&Math.abs(Math.abs(x)-23)<6)return stripe
      return y<0?'#edaa62':ginger
    }
    profile([[-45,6,19,22],[-34,6,48,41],[-18,1,65,53],[1,0,67,58],
      [18,-2,62,56],[33,-4,57,49],[43,-6,42,37],[51,-9,18,19]],cap,20)
    for(const s of [-1,1]){
      const coat=k===2?(s<0?ginger:jet):fur[k]
      // Curved, cupped ears. The inset is bounded by a narrow fur edge.
      local(41*s,32,-7,s*.28,0,-s*.24,()=>{
        profile([[-10,0,26,20],[12,-2,24,14],[39,-6,12,8],[56,-9,3,2]],coat,8)
        profile([[7,12,14,3],[17,10,15,4],[42,1,4,2],[48,-2,1,1]],'#dc9386',6)
      })
      local(27*s,7,51,.4*s,0,.155*s,()=>{
        if(k===2){
          cord([[-13,1,1,1],[0,-3,3,2],[11,0,2,.6]],ink,5)
        }else{
          oval(0,0,0,13.3,10.6,4.7,'#15171c')
          oval(0,-.3,2,11.8,9.3,4.4,k?'#e7ba57':'#a6bb72')
          oval(0,0,5,4.1,9,2.3,'#101418',6)
          oval(-2,3.4,7,1.9,1.8,.9,'#ffffff',5)
        }
      })
      oval(12*s,-19,51,19,15,16,cream)
      for(let j=-1;j<=1;j++)cord([
        [s*20,-19+j*4,64,1],[s*49,-19+j*8,68,.72],[s*(79+5*j),-24+j*16,64,.28]
      ],'#eee0cf',4)
      cord([[0,-24,66,1.1],[s*5,-27,64,1],[s*13,-26,62,.6]],'#6b473e',4)
      if(!k)for(const y of [-11,-2])
        cord([[s*61,y+3,21,3.6],[s*53,y,34,2.7],[s*45,y-2,42,.5]],stripe,4)
    }
    profile([[-20,68,2,2],[-12,66,9,5],[-9,64,7,3]],'#b76863',6)
    cord([[0,-19,67,1],[0,-25,65,1]],'#67403a',4)
  }
  function paw(x,z){
    oval(x,15,z,24,15,32,cream)
    for(let i of [-1,1])cord([[x+i*7,17,z+31,.6],[x+i*7,24,z+23,.8]],'#bfa78e',4)
  }
  // Alert ginger tabby. The folded hind legs support a rising, forward-
  // leaning ribcage; its tail curves around the forepaws.
  local(-548,0,74,.36,0,0,()=>{
    profile([[6,-69,60,68],[46,-73,91,98],[96,-72,86,104],[142,-47,75,108],
      [187,-16,68,102],[234,13,63,82],[266,39,54,59],[305,66,42,48]],
      (x,y,z)=>z>52&&Math.abs(x)<43?cream:Math.abs(x)>48&&[46,142,234].includes(y)?stripe:ginger,16)
    for(const s of [-1,1]){
      oval(59*s,76,-51,51,74,78,(x,y,z)=>y>110&&z< -54?stripe:ginger,10)
      paw(s*78,24)
      profile([[11,93,17,20,s*30],[42,88,19,20,s*29],[70,83,20,20,s*29],
        [125,66,21,23,s*34],[175,44,25,32,s*39],[229,44,32,41,s*42],
        [258,29,16,28,s*36]],(x,y)=>y<58?cream:y===125?stripe:ginger,9)
      paw(s*30,108)
    }
    cord([[0,57,-140,20],[-65,43,-173,21],[-121,27,-130,23],[-144,22,-53,22],
      [-141,21,34,21],[-114,19,98,19],[-85,17,135,18],[-53,15,165,16],
      [-11,13,173,14],[22,12,165,11],[33,12,157,5]],
      (x,y,z,i)=>i>=72?cream:Math.floor(i/8)%2?stripe:ginger,8)
    local(0,319,81,-.18,-.28,.09,()=>face(0))
  })
  // Tuxedo, bending its neck over the kibble. Its weight is on the
  // extended forelegs and hocks; the white chin just meets the food.
  local(28,0,-87,-.71,0,0,()=>{
    rings(14,9,(j,c,s)=>{
      const [z,y,dx,dy]=[[-193,189,31,42],[-157,199,68,82],[-97,194,77,89],
        [-29,183,68,81],[37,173,65,82],[91,169,69,81],[131,162,58,67],
        [171,148,45,54],[213,137,41,43]][j]
      return [c*dx,y-s*dy,z]
    },(x,y,z)=>y<112||z>155&&y<136?cream:jet)
    for(const s of [-1,1]){
      const a=s*11
      profile([[13,-158+a,17,18,46*s],[70,-177+a,18,24,47*s],[113,-136+a,27,42,51*s],
        [151,-116+a,35,55,48*s],[196,-127+a,36,60,46*s],[233,-135+a,22,40,44*s]],
        (x,y)=>y<55?cream:jet,9)
      paw(46*s,-144+a)
      profile([[12,120+a,16,18,35*s],[57,114+a,17,18,39*s],[115,91+a,21,28,43*s],
        [179,94+a,26,36,43*s],[203,89+a,17,18,39*s]],(x,y)=>y<63?cream:jet,8)
      paw(35*s,133+a)
    }
    cord([[0,218,-170,20],[4,235,-213,22],[5,271,-239,20],[-3,324,-254,18],
      [-17,365,-265,16],[-45,398,-268,15],[-78,411,-264,14],[-108,406,-252,12],
      [-127,390,-240,10],[-133,382,-231,5]],(x)=>x< -96?cream:jet,8)
    local(0,129,235,0,.91,0,()=>face(1))
    local(0,0,266,0,0,0,()=>bowl(true))
  })
  // Calico stretching out by the water.
  local(705,0,-78,-.96,0,0,()=>{
    profile([[3,-39,65,150],[25,-48,89,198],[77,-50,92,201],[118,-58,80,174],
      [149,-67,59,143],[161,-81,29,87]],(x,y,z)=>{
      if(y<27)return cream
      if((x+46)**2+(z+151)**2<5500||x>49&&z>20)return jet
      return (x-52)**2+(z+98)**2<6500||x< -32&&z>10?ginger:cream
    },18)
    for(const s of [-1,1]){
      oval(46*s,33,137,28,30,84,cream)
      paw(46*s,212+12*s)
    }
    cord([[0,63,-228,20],[63,42,-240,20],[110,27,-204,19],[122,21,-144,21],
      [116,20,-92,20],[101,18,-39,18],[96,17,4,17],[103,15,40,14],[109,13,53,7]],
      (x,y,z)=>z< -110?jet:z< -39?ginger:cream,8)
    local(0,135,129,.66,-.14,-.06,()=>face(2))
  })
  function bowl(food){
    const glaze=food?'#53908c':'#4388a8'
    profile([[1,0,79,79],[6,0,88,88],[19,0,94,94],[44,0,99,99],[50,0,100,100],
      [55,0,96,96],[52,0,90,90],[40,0,86,86],[16,0,73,73],[12,0,57,57]],
      (x,y,z,i)=>i>=5*20?cream:y===19?'#f2be74':glaze,20)
    if(food){
      profile([[12,0,69,69],[36,0,83,83],[48,0,55,55]],'#85502c',16)
      for(let j=0;j<82;j++){
        const a=2.4*j,r=Math.sqrt(j)*8.55
        local(r*Math.cos(a),49-r*.16+2*Math.sin(j),r*Math.sin(a),a,0,j*.67,()=>{
          profile([[-4,0,4,5],[0,0,8,7],[5,0,5,4]],['#c08546','#7c4627','#a46233','#d8a359'][j%4],4)
        })
      }
    }else{
      profile([[16,0,71,71],[40,0,85,85]],'#79bfc7',20)
      cord([[-49,41,44,1],[-26,41,59,2],[-9,41,61,1]],'#ecffff',4)
      cord([[41,41,-51,1],[57,41,-32,2],[64,41,-14,1]],'#d7f5fc',4)
    }
  }
  local(202,0,189,0,0,0,()=>bowl(false))
  for(const [x,z] of [[-214,194],[-130,254],[-193,210],[-56,209],[-73,203],[-40,156]])
    profile([[1,z,6,5,x],[5,z,8,6,x],[9,z,5,4,x]],'#9a5a2b',5)
}
