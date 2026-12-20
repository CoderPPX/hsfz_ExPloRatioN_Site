import {Shape, Path, ExtrudeGeometry, Vector2} from 'three'
import {cut,along,rise,bays,aperture,edge,withRoom,coords,northLanding,approachSlab,classroomSlab} from './plan.js'
import {lockers} from './wing.js'
import {mountClassPlates} from './classPlates.js'
const F=4.05,pi=Math.PI,ivory='#f0efe8',cerulean='#82bdde',steel='#b7c4be'
const vs=ps=>ps.map(([x,z])=>new Vector2(x,-z))
function slab(w,outline,Y,hole,col='#b9ced0',thickness=.30,mat='floor'){
  const shape=new Shape(vs(outline))
  if(hole)shape.holes.push(new Path(vs(hole)))
  const geo=new ExtrudeGeometry(shape,{bevelEnabled:false,depth:thickness}).rotateX(-pi/2)
  w.add(geo,0,Y-thickness,0,1,1,1,col,0,mat)
}
function line(w,a,b,fn){
  const [x,z]=a,[u,v]=b
  w.at((x+u)/2,(z+v)/2,-Math.atan2(v-z,u-x),()=>fn(Math.hypot(u-x,v-z)))
}
function rail(w,a,b,Y,colour,counter=false){
  line(w,a,b,len=>{
    w.hit(0,Y+.61,0,len+.032,1.27,.16)
    if(counter)return
    w.box(0,Y+.48,0,len+.063,.96,.139,colour,0,'mosaic')
    w.box(0,Y-.158,0,len+.082,.32,.153,'#b1b6ae',0,'ceramic')
    w.box(0,Y+.984,0,len+.07,.055,.181,'#ece7db')
    const n=Math.ceil(len/1.45)
    for(let i=0;i<=n;i++){
      w.cyl(len*(i/n-.5),Y+1.111,0,.024,.024,.234,steel,8,'metal')
      w.cyl(len*(i/n-.5),Y+1.021,0,.045,.051,.035,steel,8,'metal')
    }
    w.beam(-len/2-.034,Y+1.23,0,len/2+.034,Y+1.23,0,.038,steel,10,'metal')
  })
}
function display(w,a,b,Y,reverse){
  line(w,a,b,len=>{
    w.at(0,0,reverse?pi:0,()=>{
      w.box(0,Y+1.84,0,len,3.72,.17,'#f9eeda',0,'mosaic')
      w.hit(0,Y+1.84,0,len,3.72,.17)
      w.box(0,Y+1.965,.096,len-.045,1.95,.043,'#f5c659',0,'mosaic')
      const wid=Math.min(2.52,len*.87)
      w.box(0,Y+1.97,.124,wid,1.27,.018,'#f7eecc')
      w.box(0,Y+1.97,.14,wid-.05,1.22,.013,'#245767')
      w.sign('家  ·  国  ·  天  下',0,Y+2.41,.155,wid*.76,.222,'#fff2df')
      for(let n=0;n<7;n++){
        const x=(n-3)*wid*.124
        w.box(x,Y+1.868,.158,wid*.114,.749,.017,n%3?'#e7d7a3':'#8ec1bd')
        w.box(x,Y+1.997,.175,wid*.099,.351,.02,n%2?'#6087a1':'#8baa83')
        for(let h=0;h<3;h++)w.box(x,Y+1.76-.071*h,.179,wid*.08,.022,.008,'#828d80')
      }
    })
  })
}
function perimeter(w,s,i,j){
  const {start,base,q,end,length,depth}=bays[i],Y=F*j+rise
  const to=([x,z])=>[s*along(bays[i],x),base+q*z]
  const B=[length,1.04-depth],terminal=i>=3
  const outline=approachSlab(i).map(to)
  const hole=aperture.map(to)
  // A real through-cut, aligned from the second floor to the sixth.
  slab(w,outline,Y,hole)
  for(let k=0;k<4;k++)rail(w,hole[k],hole[(k+1)%4],Y,j%2?'#8acecf':'#9fc3df',k===3)
  // Lockers on the public side of the void, with the rear wall under the rail.
  w.at(s*along(bays[i],5.665),base+q*(2.26-2.36),q===1?0:pi,()=>lockers(w,Y,s>0&&i===2&&j===4?1:0))
  const turn=s*q
  if(!terminal){
    const A=to([end,1.04]),D=to(B)
    display(w,D,A,Y,turn<0)
  }else{
    const D=to(B),E=to([end,B[1]]),R=to([end,edge])
    line(w,D,E,l=>w.wall(0,Y+1.89,0,l+.04,3.87,.18,ivory,0,'ceramic'))
    line(w,E,R,l=>{
      w.box(0,Y+.48,0,l,.96,.16,'#b6d8ea',0,'mosaic')
      w.box(0,Y+3.396,0,l,.85,.16,ivory)
      w.box(0,Y+1.96,0,l,2.04,.049,'#89b8c1',0,'glazing')
      w.hit(0,Y+1.875,0,l,3.75,.16)
      for(let z of [1,2.53,2.99])w.box(0,Y+z,0,l,.058,.108,'#413834')
      for(let r=0;r<=6;r++)w.box(l*(r/6-.5),Y+2,0,.065,2.08,.124,'#493e34')
    })
  }
  // Above the two individual door approaches only.
  for(let [u,v] of [[1.39,1.64],[8.83,.44]]){
    const [x,z]=to([u,v]);w.box(x,Y+3.63,z,.57,.138,.59,'#a3aba3')
    w.box(x,Y+3.546,z,.49,.04,.507,'#fff5da',0,'light')
  }
  if(j===5)slab(w,outline,24.3+rise,null,'#e6e1d6')
}
// The diagonal north wall of 05 terminates the classroom gallery. The outer
// side of this return links the last round window to the garden windows.
function corner(w,s){
  const [A,B]=[coords(s,4,5*s,2.27),coords(s,4,5*s,-6+cut)]
  const a=[s*A[0],A[1]],b=[s*B[0],B[1]],p=[s*10.567,13.253]
  const back=bays[4].start
  const outline=[[s*4.4,5.5],p,b,a,[s*back,a[1]],[s*back,5.5]]
  for(let j=1;j<=6;j++){
    const Y=j*F+rise
    slab(w,outline,Y,null,j===6?'#d3c4ae':'#b4d6d2')
    line(w,p,b,l=>{
      if(j===6){w.box(0,Y+.51,0,l+.14,1.46,.28,'#dec8ad');return}
      w.wall(0,Y+1.8,0,l+.09,4.10,.215,ivory,0,'ceramic')
      w.box(0,Y+2.14,.128*s,l-.4,1.7,.05,'#394a52',0,'glass')
      for(let k=-3;k<=3;k++)w.box(k*(l-.32)/6,Y+2.14,.164*s,.059,1.79,.074,'#544441')
      for(let v of [1.29,2.51,2.98])w.box(0,Y+v,.164*s,l-.27,.063,.055,'#544441')
    })
    if(j===6)continue
    w.box(s*8.7,Y+3.59,7.14,1.39,.11,.28,'#fff9e5',0,'light')
    w.wall(s*back,Y+1.88,6.12,.16,3.84,1.254,ivory,0,'ceramic')
    w.box(s*back,Y+1.26,6.12,.21,2.49,1.23,'#a3d6de')
    w.box(s*back,Y+3.63,3.92,.235,.24,3.28,ivory)
  }
  for(const [u,v] of [[11.23,12.9],[17.05,18.10],[23.95,13.18]]){
    w.cyl(s*u,1.978,v,.344,.344,3.955,'#e5c79c',20,'reeds')
    w.cyl(s*u,.22,v,.356,.367,.39,'#8c867e',20,'reeds')
    w.hit(s*u,1.88,v,.7,3.76,.7)
  }
}
export function wingFloors(w,s){
  for(let j=1;j<=5;j++){
    const y=j*F+rise
    w.box(0,y-.15,3.89,50,.3,3.22,'#cedfda',0,'floor')
    w.hit(0,y-.15,3.89,50,.3,3.22)
    w.box(0,y+.012,3.821,50,.023,3.04,'#b9d5d0',0,'runner')
    for(let t of [-24,-18,-12,-6,0,6,12,18,24]){
      w.box(t,y+3.59,3.88,.193,.34,3.174,ivory)
      w.box(t+.48,y+3.675,3.86,.548,.081,.548,'#fbfbec',0,'light')
      for(let q of [-1,1])w.box(t+1.5,y+3.634,3.89,3.39,.199,.135,ivory,q*.739)
    }
    for(let i=0;i<5;i++){
      perimeter(w,s,i,j)
      withRoom(w,s,i,()=>{
        const r=-s*bays[i].q
        const plan=classroomSlab(r)
        slab(w,plan,y,null,'#e9e4d8',.31)

        w.hit(0,y-.15,-1.875,10,.30,8.25)
        if(j===5){
          slab(w,plan,24.30+rise,null,'#e4e0d3',.30,'ceramic')
          w.box(-r*cut/2,24.812+rise,-6.06,10.25-cut,1.21,.25,'#ddc4a4',0,'ceramic')
          for(let u of [-1,1]){
            const c=u===r?cut:0
            w.box(u*4.99,24.812+rise,-1.89+c/2,.23,1.21,8.52-c,'#e3ccb0',0,'ceramic')
          }
          w.box(r*(5-cut/2),24.812+rise,-6+cut/2,cut*Math.SQRT2,1.21,.23,'#e3ccb0',-r*pi/4,'ceramic')
        }
        mountClassPlates(w,y,s,j+1,i)
      })
    }
    const cap=northLanding.map(([t,v])=>[s*t,v])
    slab(w,cap,y)
    // Close the exposed slab edge, stopping at the rear classroom jamb.
    rail(w,cap[3],cap[4],y,cerulean)
    const center=(cap[0][1]+cap[4][1])/2,span=cap[0][1]-cap[4][1]
    w.wall(-24.94*s,y+1.88,center,.129,3.775,span,ivory,0,'mosaic')
    w.box(-24.835*s,y+1.318,center,.071,2.642,span,cerulean)
    if(j===5){
      slab(w,cap,24.3)
      w.box(0,24.15+rise,3.888,50,.30,3.226,'#eeeae2',0,'tiles')
    }
  }
  corner(w,s)
}
