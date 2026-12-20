import * as T from 'three'

// A common five-pane bow for both the moving cabin and the fixed enclosure.
// The straight back edge meets the landing in local -Z. +Z looks into the garden.
export const C=28.35, L=32.8, D=C+2.14
const pi=Math.PI, F=4.05, offset=.18, inner=2.03, outer=2.27
const cuts=[-90,-71,-24,24,71,90].map(deg=>deg*pi/180)
const steel='#425353',edge='#273337',bright='#bac9c5',ivory='#f1f1eb'
const pane=new T.PlaneGeometry()

function slab(points){
  const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)))
  return new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false}).rotateX(-pi/2)
}
const tray=slab([[-1,-1],...cuts.map(t=>[Math.sin(t),Math.cos(t)]),[1,-1]])
function bow(w,r,fn){
  for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i],half=(b-a)/2
    w.at(0,offset,(a+b)/2,()=>fn(r*Math.cos(half),2*r*Math.sin(half),i))
  }
}
export function inLift(x,z){
  // Same half-planes as the five walls. Only the inside of a cabin boards.
  if(x>C+1.87||x<C-offset-inner||Math.abs(z-L)>inner)return false
  for(let i=1;i<cuts.length;i++){
    let m=(cuts[i-1]+cuts[i])/2
    if((C-x-offset)*Math.cos(m)+(z-L)*Math.sin(m)>inner*Math.cos(cuts[i]-m))return false
  }
  return true
}
export function liftGlass(w){
  // Single optical surface per sheet, with no opaque reverse side or blue backing.
  const mat=w.materials.liftGlass=new T.MeshPhongMaterial({
    name:'liftGlass',vertexColors:true,transparent:true,opacity:.078,side:T.DoubleSide,
    depthWrite:false,shininess:98,specular:0x9cbdbb
  })
  mat.forceSinglePass=true
}
export function shaft(w,s,name){
  w.group(name+'电梯 · 弧形玻璃井道')
  w.at(s*C,L,-s*pi/2,()=>{
    const h=29.055
    bow(w,outer,(z,b,i)=>{
      w.add(pane,0,h/2,z,b,h,1,['','#8ab7ab','#77a9a8','#85b8af','#7baba6','#84b2aa'][i],0,'liftGlass')
      w.hit(0,h/2,z,b+.035,h,.09)
      for(let n=0;n<15;n++){
        const y=.067+n*F/2
        w.box(0,y,z,b+.035,n%2?.065:.095,.099,steel,0,'metal')
        if(!(n%2))w.box(0,y+.076,z+.012,b,.017,.064,'#91aca7',0,'metal')
      }
      w.box(0,.196,z-.021,b,.29,.145,edge,0,'metal')
      w.box(0,h-.1,z,b+.063,.197,.159,'#6f847e',0,'metal')
    })
    for(let t of cuts){
      w.at(0,offset,t,()=>{
        w.box(0,h/2,outer,.106,h,.117,steel,0,'metal')
        w.box(0,h/2,outer+.064,.057,h,.017,'#748b83',0,'metal')
      })
    }
    for(let i of [-1,1]){
      // The landing returns stop at the tangent to the glass, leaving the bow clear.
      w.wall(2.268*i,12.16,-1, .142,24.32,2.41,ivory,0,'ceramic')
      w.box(2.157*i,12.18,-1,.079,24.36,2.387,'#46565b')
      w.box(2.126*i,14.23,-.596,.079,28.46,.119,bright,0,'metal')
      w.box(2.142*i,h*.5,-.051,.091,h,.143,edge,0,'metal')
      w.box(2.26*i,26.66,-.996,.137,4.732,2.365,steel,0,'liftGlass')
      for(let z of [-2.151,-.966]){
        w.box(2.25*i,26.675,z,.138,4.76,.112,steel,0,'metal')
        w.box(2.25*i,26.675,z+.066,.144,4.76,.022,bright,0,'metal')
      }
      for(let y of [24.408,26.412,28.41,28.959]){
        w.box(i*2.243,y,-.992,.148,.11,2.406,steel,0,'metal')
      }
      // Guide bands and fixed vertical risers sit clear of the moving shell.
      for(let z of [-1.64,-1.56,-1.48])w.cyl(i*2.116,14.09,z,.02,.02,28.18,bright,7,'metal')
    }
    // Exposed crown, headframe and sheaves, visible above the gallery roof.
    w.add(pane,0,26.65,-2.142,4.51,4.72,1,'#88b4b2',0,'liftGlass')
    for(let y of [24.405,26.41,28.405,28.948])w.box(0,y,-2.145,4.51,.116,.141,steel,0,'metal')
    for(let x of [-.74,.74]){
      w.box(x,26.658,-2.15,.089,4.744,.135,steel,0,'metal')
      w.box(x,28.275,-.1,.174,.232,4.271,steel,0,'metal')
    }
    for(let z of [-1.54,.17])w.box(0,28.119,z,4.536,.202,.18,steel,0,'metal')
    w.box(0,28.296,-.627,1.291,.25,1.201,edge,0,'metal')
    for(let i of [-1,1]){
      w.beam(.36*i,28.575,-.627,.56*i,28.575,-.627,.265,steel,18,'metal')
      w.beam(.56*i,28.575,-.627,.601*i,28.575,-.627,.201,bright,18,'metal')
    }
    w.add(tray,0,28.999,offset,outer,.033,outer,'#8caeae',0,'liftGlass')
  })
}
export function car(w,s,cab){
  const ropes=cab+' · 曳引绳',top=28.57,shoe=3.496
  w.group(ropes)
  w.at(s*C,L,-s*pi/2,()=>{
    for(let i of [-1,1])for(let k of [-1,0,1]){
      w.cyl(i*(.462+k*.049),(top+shoe)/2,-.379,.014,.014,top-shoe,'#596260',7,'metal')
    }
  })
  w.group(cab)
  w.at(s*C,L,-s*pi/2,()=>{
    const deck=(r,y,h,d,c,m='brushed')=>w.add(tray,0,y,offset,r,h,d,c,0,m)
    deck(inner,-.099,.166,2.259,'#859590')
    deck(2.004,.067,.005,2.228,'#554f47','plain')
    deck(1.827,.072,.004,2.13,'#ddd9cc','granite')
    deck(inner,3.12,.209,2.26,'#bbb998')
    deck(inner+.014,3.303,.122,2.244,'#455254','metal')
    w.box(0,3.415,-.379,3.98,.164,.224,'#576c6a',0,'metal')
    for(let i of [-1,1])w.box(.462*i,3.511,-.379,.268,.082,.147,bright,0,'metal')
    w.box(0,3.112,-.219,2.55,.054,2.295,'#54544e')
    w.box(0,3.093,-.219,2.38,.054,2.14,'#fff5e2',0,'light')
    bow(w,inner,(z,b)=>{
      w.add(pane,0,1.603,z,b,2.96,1,'#97bfb7',0,'liftGlass')
      w.hit(0,12.12,z,b+.036,24.36,.085)
      for(let [y,h] of [[.178,.228],[3.03,.207]]){
        w.box(0,y,z,b+.027,h,.083,'#c5c9bd',0,'brushed')
        w.box(0,y,z+.045,b+.027,h*.517,.038,'#72827f',0,'metal')
      }
      for(let y of [.291,2.92])w.box(0,y,z,b,.019,.09,edge)
    })
    // End the grab bars at the jambs of the two wide observation panes.
    bow(w,inner-.16,(z,b,i)=>{
      if(i===2||i===4)return
      w.beam(-b*.5,.928,z,b*.5,.928,z,.033,'#d3d1c0',12,'metal')
      for(let side of [-1,1]){
        const x=side*b*.5
        w.beam(x,.928,z,x,.928,z+.157,.031,'#b3b6a9',10,'metal')
        w.ball(x,.928,z,.033,.033,.033,'#c6cebc','metal')
        w.beam(x,.928,z+.136,x,.928,z+.153,.061,'#8b928c',12,'metal')
      }
    })
    for(let t of cuts)w.at(0,offset,t,()=>{
      w.box(0,1.606,inner,.04,2.951,.048,edge,0,'metal')
      w.box(0,1.603,inner-.027,.027,2.952,.017,bright,0,'metal')
    })
    for(let i of [-1,1]){
      w.box(i*2.036,1.6,-.942,.1,3.13,2.245,'#c9c4b5',0,'brushed')
      w.hit(i*2.036,12.12,-.942,.101,24.36,2.255)
      w.box(i*1.971,.153,-.924,.038,.162,2.187,'#575852',0,'metal')
      for(let z of [-1.35,-.583]){
        w.box(i*1.982,1.6,z,.012,3.12,.007,'#656255')
        w.beam(i*1.87,.928,z,i*1.99,.928,z,.025,'#b6b093',8,'metal')
      }
      w.beam(i*1.87,.928,.189,i*1.87,.928,-1.901,.035,'#d6cdb2',12,'metal')
      w.box(i*1.51,1.56,-1.96,.949,3.12,.12,'#b9b3a6',0,'brushed')
      w.hit(i*1.51,12.12,-1.96,.949,24.36,.12)
      w.box(i*1.06,1.56,-1.874,.068,3.12,.055,'#888781',0,'brushed')
      for(let k of [-1,1])w.cyl(i*1.52,3.12,-.29+k*1.182,.099,.099,.04,'#fff8d5',12,'light')
    }
  })
  for(let i of [-1,1]){
    w.group(cab+' · 内门 '+i)
    w.box((C+2.005)*s,1.56,L+.526*i,.068,3.12,1.05,'#c4c2b2',0,'brushed')
    w.box((C+1.96)*s,1.56,L+.028*i,.027,3.12,.024,'#485960')
  }
  w.group(cab)
  // XZ stays in the same collision cells as the roof and door travel vertically.
  w.hit(s*C,3.226,L,3.97,.318,4.05)
  const ceiling=w.obstacles.at(-1)
  w.hit(s*(C+2.005),1.56,L,.07,3.12,2.1)
  const innerDoor=w.obstacles.at(-1)
  return model=>{
    const cables=model.getObjectByName(ropes),cabin=model.getObjectByName(cab)
    return (height,open=false)=>{
      cabin.position.y=height
      ceiling.lo=height+3.067
      ceiling.hi=height+3.385
      innerDoor.disabled=open
      innerDoor.lo=height
      innerDoor.hi=height+3.12
      cables.scale.y=1-height/(top-shoe)
      cables.position.y=top*(1-cables.scale.y)
    }
  }
}

// Open the floors right through the roof, leaving two short splayed returns.
// Their diagonal edges keep the sightline from both cars to the bridge clear.
export function gallery(w,s){
  w.wall(34.4*s,12,41.03,4.45,24,.24,'#e5d6ba',0,'tiles')
  w.wall(32.18*s,12,40.43,.245,24,1.27,'#e5d6ba',0,'tiles')
  const len=Math.hypot(1.68,2.49),angle=Math.atan2(2.49,1.68)
  for(let n of [1]){
    const z=L+n*4.765,wedge=slab([[0,0],[1.68*s,0],[1.68*s,-2.49*n]])
    w.at(27.31*s,L+n*3.52,s*n*angle,()=>{
      w.hit(0,14,0,len,20.7,.235)
      w.box(0,3.645,0,len+.22,.81,.527,'#dec3a0',0,'ceramic')
      w.box(0,24.82,0,len+.19,1.26,.496,'#decdb6',0,'ceramic')
      for(let i of [-1,1])w.box(i*(len/2-.064),14,0,.194,20.636,.274,ivory,0,'ceramic')
      for(let j=1;j<=5;j++){
        const Y=j*F
        w.box(0,Y+.371,0,len,1.371,.226,ivory,0,'ceramic')
        w.box(0,Y+1.086,0,len,.059,.263,'#bbc3bf')
        w.box(0,Y+3.602,0,len,1.01,.223,ivory,0,'ceramic')
        {
          w.box(0,Y+1.233,0,len,.05,.07,'#757269',0,'metal')
          for(let k of [-1,0,1])w.box(k*.88,Y+1.159,0,.034,.146,.034,'#757269',0,'metal')
        }
      }
    })
    for(let j=1;j<=6;j++){
      const Y=F*j
      w.add(wedge,26.47*s,Y-.301,z,1,.299,1,'#b2cbc7',0,'floor')
      if(j===6)w.add(wedge,26.47*s,Y-.005,z,1,.66,1,'#e0c8b1')
    }
  }
  for(let j=1;j<=6;j++){
    const Y=j*F
    for(let [x,z,dx,dz] of [[33.55,35.26,6.1,9.48],[29.325,36.33,2.35,2.49]]){
      w.box(x*s,Y-.142,z,dx,.284,dz,'#a7c8ca',0,'floor')
      w.hit(x*s,Y-.142,z,dx,.284,dz)
      if(j===6)w.box(x*s,Y+.329,z,dx,.658,dz,'#e0c8b1',0,'ceramic')
    }
    if(j===6)continue
    w.box(33.55*s,Y+.011,L,6.088,.021,4.604,'#9fc9cc',0,'runner')
  }
  // Ground-floor approach: terrazzo, stainless threshold and pilasters.
  w.box(33.55*s,.041,34,6.10,.031,11.949,'#f7f5ef',0,'terrazzo')
  for(let i of [-1,1]){
    w.box(33.55*s,.058,L+i*2.268,6.10,.003,.055,'#566160',0,'granite')
    w.box(30.47*s,1.907,L+i*2.214,.394,3.814,.32,'#917363',0,'granite')
    w.hit(30.47*s,1.907,L+i*2.214,.394,3.814,.32)
    w.box(30.47*s,.281,L+i*2.214,.449,.439,.373,'#474341',0,'granite')
  }
}
