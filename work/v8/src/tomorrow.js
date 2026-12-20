import * as T from 'three'

// 明日之星, after the front, reverse and continuation panel in 1_6, 1_5,
// and 1_7. Dimensions are estimates. +Z faces the title, X=0 stays open.
export function tomorrow(w){
  const pi=Math.PI,bronze='#454741',patina='#52564f',shadow='#242724',edge='#6d7167'
  const floor=.06, gold='#e9b454', stone='明日之星 · 芝麻灰'
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d'),pix=ctx.createImageData(512,512)
  let seed=4728
  const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<pix.data.length;i+=4){
    const v=116+113*r()+(r()<.127?-85:0)
    pix.data.set([v+4,v+1,v,255],i)
  }
  ctx.putImageData(pix,0,0)
  const tex=new T.CanvasTexture(canvas)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;tex.colorSpace=T.SRGBColorSpace
  w.materials[stone]=new T.MeshPhongMaterial({name:stone,map:tex,vertexColors:true,shininess:42,specular:0x42403c})
  w.scales[stone]=1.27
  function mesh(p,t,color,m='metal',rot=null,x=0,y=0,z=0){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setIndex(t);g.computeVertexNormals()
    w.add(g,x,y,z,1,1,1,color,0,m,rot)
  }
  function quad(a,b,c,d,color='#ffffff',m=stone){
    mesh([...a,...b,...c,...d],[0,1,2,2,3,0],color,m)
  }
  const bar=(a,b,r,c=bronze)=>w.beam(...a,...b,r,c,5,'metal')
  const angle=t=>Math.atan((1.68-1.32*t)/1.86)
  const zAt=t=>-.54+1.68*t-.66*t*t
  for(const s of [-1,1]){
    // Front, back, top and the recessed grooves along the cut page edges.
    const xAt=t=>s*(.55+1.86*t)
    const high=t=>s<0?3.35+.32*t:3.95+.49*t
    const point=(t,top,d=0)=>[xAt(t),top?high(t):floor,zAt(t)-d]
    const segments=22
    for(let j=0;j<segments;j++){
      const a=j/segments,b=(j+1)/segments,l=s<0?b:a,u=s<0?a:b
      quad(point(l,0),point(u,0),point(u,1),point(l,1))
      quad(point(u,0,.257),point(l,0,.257),point(l,1,.257),point(u,1,.257))
      quad(point(l,1),point(u,1),point(u,1,.257),point(l,1,.257),'#f2f2ef')
    }
    for(const t of [0,1]){
      const d=(t?1:-1)*s
      for(let j=0;j<3;j++){
        const a=j*.0857,b=a+.0857
        const p=d>0?a:b,q=d>0?b:a
        quad(point(t,0,p),point(t,0,q),point(t,1,q),point(t,1,p),'#eeeeec')
        if(j>0){
          w.box(xAt(t)+d*.005,(high(t)+floor)/2,zAt(t)-a,.018,high(t)-floor,.017,'#66635d')
          w.box(xAt(t)+d*.008,(high(t)+floor)/2,zAt(t)-a-.014,.017,high(t)-floor,.01,'#cbc8c1')
        }
      }
    }
    for(let i=0;i<8;i++){
      const t=(i+.5)/8
      w.hit(xAt(t),1.72,zAt(t)-.128,.242/Math.cos(angle(t)),3.34,.274,-s*angle(t))
    }
    if(s<0){
      const t=.713
      for(const [i,v] of [...'明日之星'].entries()){
        w.sign(v,xAt(t),3.113-i*.394,zAt(t)+.008,.383,.397,'#81541e','transparent',angle(t))
        w.sign(v,xAt(t),3.13-i*.394,zAt(t)+.013,.383,.397,gold,'transparent',angle(t))
      }
    }else{
      // Group the legible dated entries by event; do not guess the names.
      const history=[
        ['1998 年','国际数学','奥林匹克','中国代表队'],
        ['2000 年','俄罗斯数学','奥林匹克','二等奖'],
        ['2000 年','新加坡','亚洲物理','奥林匹克'],
        ['2000 年','国际物理','奥林匹克','中国代表队'],
        ['2004 年','俄罗斯数学','奥林匹克','一等奖'],
        ['2004 年','国际少年','贝尔物理论坛','特别贡献奖'],
        ['2005 年','世界少年','发明博览会','特别奖'],
        ['2005 年','亚洲物理','奥林匹克','金牌'],
        ['2007 年','国际青少年','科学博览会','特别奖'],
        ['2008 年','国际物理','奥林匹克','金牌']
      ]
      for(const [i,line] of history.entries())for(const [j,text] of line.entries()){
        const t=.841-j*.225
        w.sign(text,xAt(t),3.562-i*.143,zAt(t)-.28,.359,.068,'#393a32','transparent',pi-angle(t))
      }
    }
  }
  // An upward-facing low scroll. Only the inscriptions identifiable in
  // the photographs are typeset. Its location relative to the arch is inferred.
  w.at(-1.77,-1.563,pi,()=>{
    const z=x=>.112*x*x, height=1.145
    for(let j=0;j<20;j++){
      const a=-1.13+j*.113,b=a+.113
      const p=(x,h,d=0)=>[x,h,z(x)-.41*h+d]
      quad(p(a,floor),p(b,floor),p(b,.234),p(a,.234),'#996756')
      quad(p(a,.234),p(b,.234),p(b,height),p(a,height),'#b1b5b9')
      quad(p(a,height),p(b,height),p(b,height,-.228),p(a,height,-.228),'#bbbbbb')
      quad(p(b,floor,-.228),p(a,floor,-.228),p(a,height,-.228),p(b,height,-.228),'#948783')
      for(const y of [.275,.314,1.067,1.106]){
        bar(p(a,y,.005),p(b,y,.005),.004,gold)
        bar(p(a,y,.005),p(a,y+(y===.275||y===1.067?.025:-.025),.005),.004,gold)
      }
      if(j%4===1)w.hit(a+.113,.594,z(a+.113)-.365,.488,1.06,.592,-Math.atan(.224*a))
    }
    for(const s of [-1,1]){
      const x=s*1.13
      bar([x,.173,z(x)-.086],[x,1.178,z(x)-.48],.062,'#858580')
      for(const y of [.234,1.115])bar([x,y,z(x)-.41*y],[x,y+.026,z(x)-.41*y-.011],.073,'#505350')
      w.tilt(x,.589,z(x)-.37,.026,1.18,.24,'#838282',-.389,0,stone)
    }
    for(const [i,char] of [...'华南师范大学附属中学明日之星（续）'].entries()){
      const x=.978,y=1.029-i*.043
      w.sign(char,x,y,z(x)-.41*y+.017,.04,.04,gold)
    }
    for(let i=0;i<14;i++){
      const x=.833-i*.087
      for(let j=0;j<17+(i%3);j++){
        const y=1.018-j*.036
        w.tilt(x,y,z(x)-.41*y+.007,.017,.021,.004,j%4?'#bc9e62':'#d5bf80',-.389)
      }
    }
  })
  // A hand-shaped bronze section. y,z,half width,half depth define
  // progressively narrower contours of the collar, jaw and forehead.
  const cast=(x,y,z,rows,color,n=10,tilt=0)=>{
    const p=[],t=[]
    for(let j=0;j<rows.length;j++)for(let i=0;i<n;i++){
      const [h,c,dx,dz]=rows[j],a=i*2*pi/n,u=j*n+i,v=j*n+(i+1)%n
      p.push(dx*Math.cos(a),h,c+dz*Math.sin(a))
      if(j)t.push(u-n,u,v,u-n,v,v-n)
    }
    const last=(rows.length-1)*n
    for(let i=1;i<n-1;i++)t.push(0,i,i+1,last,last+i+1,last+i)
    mesh(p,t,color,'metal',new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),tilt),x,y,z)
  }
  cast(0,2.144,-.085,[[0,.076,.31,.151],[.055,.021,.625,.234],[.179,0,.952,.252],[.28,0,1.013,.241],[.36,-.014,.864,.167]],shadow,16)
  function student(x,y,z,yaw,tilt,bob){
    w.at(x,z,yaw,()=>{
      const h=y-2.355
      cast(0,2.31,0,[[0,0,.107,.099],[.081,0,.245,.164],[.16,0,.322,.155],
        [h-.25,0,.281,.157],[h-.146,0,.119,.111],[h-.053,0,.092,.102]],bronze)
      cast(0,y-.309,0,[[0,0,.147,.106],[.103,.01,.097,.095],[.222,0,.099,.106],[.306,0,.129,.121]],patina)
      for(const s of [-1,1]){
        const p=[0,y-.392,.172],q=[s*.109,y-.21,.088],u=[s*.218,y-.316,.128],v=[s*.136,y-.314,.151]
        if(s<0)quad(p,q,u,v,edge,'metal')
        else quad(p,v,u,q,edge,'metal')
        bar(q,v,.012,patina);bar(v,p,.009,patina)
      }
      // All facial features share the upward inclination of the head.
      const pt=(x,h,z)=>[x,y+h*Math.cos(tilt)-z*Math.sin(tilt),h*Math.sin(tilt)+z*Math.cos(tilt)]
      const lump=(x,h,z,rx,ry,rz,col)=>{
        const [u,v,a]=pt(x,h,z)
        cast(u,v,a,[[-ry,0,.35*rx,.35*rz],[0,0,rx,rz],[ry,0,.38*rx,.38*rz]],col,6,tilt)
      }
      cast(0,y,0,[[-.187,.078,.037,.039],[-.157,.041,.086,.092],[-.099,.023,.124,.121],
        [-.035,.009,.15,.142],[.016,.003,.145,.135],[.058,.001,.144,.152],
        [.143,-.011,.129,.125],[.191,-.032,.096,.081],[.211,-.029,.032,.032]],patina,16,tilt)
      lump(0,-.018,.149,.027,.063,.044,edge)
      lump(0,-.053,.157,.038,.015,.031,bronze)
      lump(0,-.097,.143,.047,.012,.016,shadow)
      lump(0,-.107,.142,.042,.009,.017,edge)
      for(const s of [-1,1]){
        lump(.145*s,-.034,-.015,.026,.048,.033,bronze)
        lump(.158*s,-.036,-.002,.011,.026,.019,shadow)
        lump(.061*s,.009,.132,.044,.016,.017,shadow)
        lump(.061*s,.006,.144,.025,.011,.009,patina)
        bar(pt(.021*s,.043,.154),pt(.071*s,.054,.14),.011,edge)
        bar(pt(.071*s,.054,.14),pt(.108*s,.041,.109),.009,bronze)
      }
      const [a,b,c]=pt(0,.105,-.049)
      cast(a,b,c,[[-.11,-.045,.118,.071],[-.015,0,.171,.153],[.046,.021,.18,.155],
        [.103,.042,.122,.107],[.125,.028,.043,.042]],shadow,14,tilt)
      if(bob){
        for(const s of [-1,1]){
          lump(.122*s,-.016,-.058,.066,.168,.141,bronze)
          for(let i=0;i<3;i++)bar(pt(s*(.148-.016*i),.098,.048),pt(s*(.134+.012*i),-.094,.062-.026*i),.012,patina)
        }
      }
      for(let i=-2;i<3;i++){
        bar(pt(-.115,.13+i*.019,.102),pt(.012,.167+i*.013,.126),.018,bronze)
        bar(pt(.012,.167+i*.013,.126),pt(.113,.11+i*.012,.071),.016,patina)
      }
    })
  }
  student(-.584,3.337,-.169,-1.17,-.69,true)
  student(-.242,2.951,.113,-.5,-.35,false)
  student(.209,3.059,.154,-.058,-.27,false)
  student(.635,2.823,-.032,.946,-.239,true)
  // Diamond-cut stainless steel stars. Alternating flat facets pick up
  // blue sky and warm paving even under the mobile ambient shader.
  function star(x,y,z,a){
    const p=[[0,.304],[.069,.062],[.222,0],[.068,-.067],[0,-.308],[-.068,-.067],[-.222,0],[-.069,.062]]
    const facet=['#fffefa','#93a4b3','#505e68','#a9b7c4','#415263','#88929a','#c1ced2','#f1f5fc']
    w.at(x,z,a,()=>{
      for(const s of [-1,1])for(let j=0;j<8;j++){
        const [u,v]=p[j],[r,t]=p[(j+1)%8]
        mesh([0,y,.091*s,u,y+v,0,r,y+t,0],s<0?[0,1,2]:[0,2,1],facet[j])
      }
    })
  }
  bar([.045,4.311,-.142],[-.028,4.4,-.14],.009,'#738082')
  for(const [x,y,z,a] of [[-.541,3.861,-.107,.09],[-.261,4.121,-.144,-.26],[.045,4.042,-.142,.174],[-.028,4.665,-.14,-.151]]){
    star(x,y,z,a)
    if(y<4.5)bar([x,y-.28,z],[x,2.512,z],.007,'#738082')
  }
}
