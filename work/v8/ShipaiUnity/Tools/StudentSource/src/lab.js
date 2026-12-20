import * as T from 'three'
import {panel} from './rounded.js'
import {lectureHeight} from './lecturePlan.js'
const pi=Math.PI,F=4.05,tile='#f7f5ee',trim='#d5be9d',metal='#bcc6c5',glass='#456274',rail='#617a7c'
const floor=j=>j?j*F:.069
const X0=1.65,X1=6.36,X2=9.4,Z0=-7.55,Z1=-4.2,Z2=.82,Z3=6
const edgeZ=8.77,entryX=7.86,labX=12.36
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const progress=t=>t<.475?t/.95:t<.525?.5:(t-.05)/.95
// The first run splits away from the centre at the back of the entrance hall.
// Both quarter-landings lead into a second flight towards the front doors.
export function scienceHeight(x,z,prev){
  const a=Math.abs(x),v=z+51
  const hall=lectureHeight(a,z,prev)
  if(hall!=null)return hall
  if(prev<1&&v>5.48&&v<8.96&&a<5.82){
    if(v>=6.03||a<=1.31)return .069+.303*Math.min(1,(v-5.48)/.92,(8.96-v)/1.02)
  }
  if(prev>3.6&&v>Z3&&v<edgeZ+.185&&a<28.1)
    return floor(clamp(Math.round(prev/F),1,4))
  if(v<Z0-.09||v>Z3+.09||a>28.12)return null
  let phase=null
  if(a>=X0&&a<=X2&&v<=Z1)phase=.5*clamp((a-X0)/(X1-X0),0,1)
  else if(a>=X1&&a<=X2&&v<=Z2)phase=.5+.5*(v-Z1)/(Z2-Z1)
  if(phase===null)return floor(clamp(Math.round(prev/F),0,4))
  const j=clamp(Math.round(prev/F-phase),0,3)
  return floor(j)+(floor(j+1)-floor(j))*phase
}
function stairs(w,s,j){
  const y=floor(j),h=floor(j+1)-y,mid=y+h*.5
  const slope=(u,v,r,length,width,entry)=>{
    w.at(u,v,r,()=>{
      const segments=13,dl=length/segments
      const height=t=>entry+t*h*.5
      for(let k=0;k<segments;k++){
        let t=(k+.5)/segments,z=t*length
        w.box(0,height(t)-.117,z,width,.234,dl+.004,'#c8c3b6',0,'granite')
        w.box(0,height(t)+.002,z-dl*.5+.028,width-.027,.011,.051,'#706354')
        w.hit(0,height(t)-.206,z,width,.112,dl)
        if(!j){
          // Closed stair stringers rise with the stone treads. Their sides
          // are visible from the otherwise open ground-floor lobby.
          const rise=height(t)-y
          w.box(0,y+rise*.5-.018,z,width-.034,rise,dl+.002,'#e9e7dd')
          if(rise>.252)w.hit(0,y+(rise-.205)*.5,z,width-.034,rise-.205,dl)
          w.box(0,height(t)-.038,z-dl*.5,width+.011,.055,.019,'#796958')
        }
      }
      w.tilt(0,entry+h*.25-.235,length*.5,width,.212,Math.hypot(length,h*.5),'#e6e6d9',-Math.atan2(h*.5,length))
      for(let side of [-1,1]){
        const x=side*(width*.5-.061)
        for(let dy of [.29,.554,.985])w.beam(x,height(0)+dy,0,x,height(1)+dy,length,dy>.9?.048:.018,dy>.9?'#82513d':rail,8,'metal')
        for(let i=0;i<=(j?8:16);i++){
          const t=i/(j?8:16)
          w.beam(x,height(t)-.026,t*length,x,height(t)+.987,t*length,.026,j?metal:'#455755',8,'metal')
        }
        if(!j)w.beam(x,height(0)-.058,0,x,height(1)-.058,length,.064,'#735345',8)
      }
    })
  }
  slope(s*X0,(Z0+Z1)*.5,s*pi/2,X1-X0,Z1-Z0,y)
  slope(s*(X1+X2)*.5,Z1,0,Z2-Z1,X2-X1,mid)
  w.box(s*(X1+X2)*.5,mid-.133,(Z0+Z1)*.5,X2-X1,.265,Z1-Z0,'#d5d4c7',0,'stone')
  if(!j){
    w.wall(s*(X1+X2)*.5,(y+mid)*.5-.081,(Z0+Z1)*.5,X2-X1-.03,mid-y-.133,Z1-Z0,'#ecede6')
    w.hit(s*(X0+X1)*.5,y+.883,Z1-.061,X1-X0,1.761,.069)
    w.hit(s*X1,mid+.695,(Z1+Z2)*.5,.073,2.384,Z2-Z1)
    w.hit(s*X2,mid+.695,(Z0+Z2)*.5,.073,2.384,Z2-Z0)
  }
  w.hit(s*(X1+X2)*.5,mid-.133,(Z0+Z1)*.5,X2-X1,.265,Z1-Z0)
  for(let i=0;i<3;i++){
    let dy=[.29,.554,.985][i]
    w.beam(s*(X2-.061),mid+dy,Z0+.061,s*(X2-.061),mid+dy,Z1,i===2?.047:.021,i===2?'#86553e':rail,8,'metal')
  }
  for(let k=0;k<6;k++){
    const z=Z0+.083+k*.64
    w.beam(s*(X2-.061),mid,z,s*(X2-.061),mid+.985,z,.024,metal,8,'metal')
  }
}
function windowStrip(w,x,z,Y,width,height=2.25,clear=false){
  let n=Math.max(2,Math.round(width/1.175)),t=width/n
  for(let j=0;j<=n;j++){
    w.box(x-width*.5+j*t,Y+2.058,z,.066,height,.157,'#362d27')
    if(j<n)w.box(x-width*.5+(j+.5)*t,Y+2.058,z-.014,t-.043,height-.03,.031,clear?'#9fd3ed':glass,0,clear?'glazing':'glass')
  }
  for(let y of [2.056-height*.5,2.056+height*.5,2.73])w.box(x,Y+y,z,width,.077,.165,'#322d2e')
}
function shell(w,Y,j){
  let wide=28
  function floorPanel(l,r,u,v){
    let x=(l+r)*.5,z=(u+v)*.5
    w.box(x,Y-.145,z,r-l,.29,v-u,j===0?'#efe9df':'#e3e3d9',0,'stone')
    w.hit(x,Y-.145,z,r-l,.29,v-u)
  }
  if(!j)floorPanel(-wide,wide,Z0,Z3)
  else{
    floorPanel(-wide,wide,Z2,Z3)
    floorPanel(-X1,X1,Z1,Z2)
    floorPanel(-X0,X0,Z0,Z1)
    for(let s of [-1,1])floorPanel(s===1?X2:-wide,s===1?wide:-X2,Z0,Z2)
  }
  w.wall(0,Y+1.906,Z0,21.08,3.81,.238,tile,0,'ceramic')
  w.box(0,Y+.61,Z0+.134,21.08,1.21,.059,'#c5d6d1',0,'mosaic')
  w.box(0,Y+.091,Z0+.171,21.08,.173,.051,'#4f5b56')
  if(j===4)w.wall(0,Y+1.899,Z1+.012,2*X1,3.79,.237,tile,0,'mosaic')
  for(let s of [-1,1]){
    w.wall(s*(wide-.066),Y+1.91,-.78,.186,3.821,13.55,tile,0,'ceramic')
    if(j<4)stairs(w,s,j)
    if(j){
      for(let i=0;i<=11;i++)w.beam(s*X1,Y,Z1+i*(Z2-Z1)/11,s*X1,Y+.99,Z1+i*(Z2-Z1)/11,.022,rail,6)
      for(let k of [.352,.653,.99])w.beam(s*X1,Y+k,Z1,s*X1,Y+k,Z2,k>.9?.044:.021,k>.9?'#935e41':metal,8)
      for(let i=0;i<=11;i++)w.beam(s*(X0+i*(X1-X0)/11),Y,Z1,s*(X0+i*(X1-X0)/11),Y+.99,Z1,.021,rail,6)
      for(let k of [.352,.653,.99])w.beam(s*X0,Y+k,Z1,s*X1,Y+k,Z1,k>.9?.044:.021,k>.9?'#935e41':metal,8)
    }
    // Each lab has its own full-height party wall with no lateral shortcut.
    for(let px of [10.54,19.24]){
      w.wall(s*px,Y+1.923,-.775,.167,3.846,13.55,tile,0,'mosaic')
      w.box(s*px,Y+.097,-.775,.208,.194,13.49,'#4d6868')
    }
    // Continuous exterior reveal, divided at the room boundary but clear
    // on both faces. Only the hit proxy spans the glazed opening.
    for(let [a,b] of [[10.54,19.24],[19.24,28]]){
      const c=s*(a+b)*.5,span=b-a
      w.box(c,Y+.458,Z0,span,.916,.23,tile,0,'ceramic')
      w.box(c,Y+3.507,Z0,span,.711,.23,tile,0,'ceramic')
      w.box(c,Y+.913,Z0,span,.066,.49,'#c3a893',0,'granite')
      w.box(c,Y+.11,Z0+.121,span,.19,.03,'#466766')
      w.hit(c,Y+1.91,Z0,span,3.82,.239)
      for(let d of [-1,1])w.box(c+d*(span/2-.15),Y+2.037,Z0,.316,2.27,.273,tile,0,'ceramic')
      windowStrip(w,c,Z0,Y,span-.595,2.25,true)
      w.box(c,Y+3.36,Z0-.129,span,.123,.081,'#a0715d')
      w.box(c,Y+3.472,Z0+.18,span,.143,.174,'#dce6df')
      w.beam(c-span/2+.22,Y+1.251,Z0+.206,c+span/2-.22,Y+1.251,Z0+.206,.029,metal,9,'metal')
    }
    if(j===4)w.wall(s*X0,Y+1.89,(Z0+Z1)/2,.147,3.78,Z1-Z0,tile)
    // Each opening interrupts both the dark window strip and its collision wall.
    const windows=(l,r)=>{
      const dx=(l+r)*.5*s,d=r-l
      w.wall(dx,Y+.474,5.914,d,.944,.159,tile,0,'ceramic')
      w.wall(dx,Y+3.481,5.914,d,.671,.16,tile,0,'ceramic')
      w.hit(dx,Y+2.05,5.914,d,2.286,.166)
      windowStrip(w,dx,5.937,Y,d,2.235,true)
      w.box(dx,Y+.931,6.04,d,.077,.194,'#ad8c78',0,'granite')
      w.box(dx,Y+.079,6.028,d,.159,.074,'#77675f')
    }
    if(!j)windows(3.69,labX-1.042)
    else{
      windows(0,entryX-1.042)
      galleryDoor(w,s*entryX,Y,j,false)
      windows(entryX+1.042,labX-1.042)
    }
    for(let [door,bound] of [[labX,21.06-1.042],[21.06,wide]]){
      galleryDoor(w,s*door,Y,j,true)
      windows(door+1.042,bound)
    }
    for(let x of [10.581,16.391,19.24,24.225,27.846])w.box(x*s,Y+2,5.884,.379,3.993,.488,tile,0,'mosaic')
    for(let x of [3.26,8.946])w.box(x*s,Y+3.556,3.648,1.78,.083,.379,'#fffff1',0,'light')
    if(j<4)w.box(7.43*s,(Y+floor(j+1))/2+3.57,-5.89,1.36,.098,.48,'#fffdf2',0,'light')
    if(j<4)w.box(4.13*s,Y+3.58,-2.41,2.031,.092,.38,'#fffceb',0,'light')
  }
  w.box(0,Y+3.88,5.989,2*wide+.721,.421,.701,trim,0,'ceramic')
}
function curtain(w,x,y,z){
  for(let i=-4;i<=4;i++){
    const dx=i*.095
    w.beam(x+dx,y+3.262,z,x+dx*.26,y+1.638,z+.017,.061,i%2?'#76a7cb':'#9ac7e9',7)
    w.beam(x+dx*.26,y+1.641,z+.017,x+dx*.64,y+.978,z,.057,i%2?'#76a7cb':'#9ac7e9',7)
  }
  w.cyl(x,y+1.647,z,.172,.169,.063,'#ddeaf3')
}
// Field reference: 2017 school open lesson, hsfz.net.cn/list_51/2530.html.
// Reuse the digital microscope silhouette on the teacher's and students' desks.
function microscope(w,x,y,z,a){
  w.at(x,z,a,()=>{
    const shell='#f0f1ec',dark='#232a35'
    w.box(0,y+.022,0,.203,.044,.307,shell)
    w.box(0,y+.149,-.093,.088,.25,.072,shell)
    w.beam(0,y+.229,-.097,0,y+.356,.019,.053,shell,7)
    w.box(0,y+.158,.047,.207,.023,.15,dark)
    w.cyl(0,y+.296,.048,.044,.024,.117,dark,8)
    w.beam(-.061,y+.121,-.08,.061,y+.121,-.08,.046,'#266ca9',8)
    w.box(0,y+.377,.041,.115,.074,.114,shell)
    w.box(0,y+.45,.036,.188,.119,.079,dark)
    w.box(0,y+.454,.079,.16,.092,.012,'#495c74')
    w.beam(0,y+.36,.075,0,y+.403,.154,.023,dark,7)
  })
}
function bench(w,x,y,z,k,bio){
  const m=bio?'#e3e7e5':'#bccacb',top=bio?'#206b5f':'#215253'
  w.wall(x,y+.451,z,1.368,.872,3.444,m,0,'paint')
  panel(w,x,y+.881,z,1.477,.085,3.619,top,.029,'resin')
  w.box(x,y+.837,z,1.444,.018,3.58,'#102527',0,'rubber')
  for(const s of [-1,1]){
    // Zinc kickplate, folded return, door reveal and end panel seam.
    w.box(x,y+.111,z+s*1.725,1.364,.171,.024,'#69818a',0,'brushed')
    w.box(x,y+.196,z+s*1.728,1.364,.012,.026,'#475952')
    w.box(x,y+.466,z+s*1.729,1.287,.503,.018,'#a7b8b9',0,'paint')
    for(const a of [-1,1])w.box(x+a*.604,y+.671,z+s*1.744,.026,.027,.012,'#768887',0,'metal')
    w.box(x,y+.765,z+s*1.73,.288,.145,.019,'#70847f',0,'rubber')
  }
  for(let s of [-1,1]){
    w.box(x+s*.699,y+.827,z,.038,.094,3.489,ink)
    w.box(x+s*.699,y+.115,z,.036,.216,3.468,'#758f96')
    for(let i of [-1,1]){
      w.box(x+s*.689,y+.523,z+.837*i,.035,.559,1.637,'#d7e1df')
      w.box(x+s*.708,y+.718,z+.837*i,.032,.045,.287,metal,0,'metal')
      let p=x+s*1.074,r=z+i*.942
      w.cyl(p,y+.256,r,.044,.061,.422,ink,8,'metal')
      w.cyl(p,y+.063,r,.175,.221,.071,ink,16,'rubber')
      w.cyl(p,y+.11,r,.074,.143,.036,'#839494',16,'metal')
      w.cyl(p,y+.397,r,.062,.059,.032,'#a1acb2',12,'steel')
      w.cyl(p,y+.457,r,.219,.169,.034,ink,16,'rubber')
      w.cyl(p,y+.488,r,.216,.209,.081,k%3?'#2887c5':'#5ca7d8',24,'resin')
      w.seat(p,y+.5285,r,-s*pi/2,'实验凳')
      w.hit(p,y+.257,r,.365,.488,.365,0,false)
      if(bio){
        microscope(w,x+s*.39,y+.924,r,s*pi/2)
        w.box(x+s*.403,y+.932,r-.361,.284,.017,.217,'#f6f4ed',s*.088)
      }
    }
    w.box(x,y+.724,z+1.749*s,.227,.119,.035,'#edeada')
    for(let m=-1;m<=1;m++)w.box(x+.054*m,y+.715,z+1.771*s,.013,.028,.013,ink)
  }
  if(bio)return
  w.box(x,y+.941,z,1.067,.058,.591,'#102b2a')
  w.box(x,y+.977,z,1.033,.019,.544,'#3c6663')
  // Recessed lip with drain and inset basin. The worktop stops below the rim.
  w.box(x,y+.99,z,.93,.014,.456,'#102226',0,'resin')
  w.cyl(x,y+1.001,z,.054,.054,.007,'#859091',16,'steel')
  w.cyl(x,y+1.006,z,.031,.031,.005,'#253435',12,'rubber')
  for(const side of [-1,1]){
    w.box(x,y+1.005,z+side*.251,1.028,.062,.044,'#284340',0,'resin')
    w.box(x+side*.487,y+1.005,z,.051,.062,.462,'#284340',0,'resin')
  }
  for(let s of [-1,1]){
    let a=x+s*.584
    w.cyl(a,y+1.116,z,.026,.035,.419,'#d5dfde',12,'steel')
    w.cyl(a,y+.936,z,.064,.066,.024,'#c8d1ce',16,'steel')
    w.cyl(a,y+1.304,z,.038,.04,.061,'#9faeaa',12,'steel')
    w.cyl(a-s*.255,y+1.229,z,.025,.024,.031,'#515e60',12,'metal')
    w.beam(a,y+1.302,z,a-s*.255,y+1.302,z,.023,'#d5dfde',8,'metal')
    w.cyl(a-s*.255,y+1.268,z,.023,.021,.075,metal,8,'metal')
    w.box(a,y+1.352,z,.039,.04,.164,s>0?'#2b748c':'#698c68')
  }
  if(k%2){
    w.box(x+.277,y+.943,z+.956,.316,.039,.36,'#f7f0e8',.171)
    w.box(x-.161,y+.934,z+1.232,.224,.022,.036,'#262d3b',.269)
    w.cyl(x-.436,y+1.098,z+.87,.072,.077,.357,'#397f94',12)
    w.cyl(x-.436,y+1.29,z+.87,.067,.068,.037,'#f1f2ec')
  }
}
const ink='#2b3736'


function cabinets(w,x,y,z,n){
  w.wall(x,y+.426,z,n*.899,.82,.61,'#b4bdc2')
  w.box(x,y+.866,z,n*.903,.084,.667,'#386262')
  for(let i=0;i<n;i++){
    let a=x+(i+.5-n/2)*.9
    w.box(a,y+.429,z-.312,.865,.768,.04,'#dce5e3')
    w.box(a,y+.735,z-.342,.125,.036,.036,ink)
  }
}
function blackboard(w,x,y,z,r,bio){
  w.at(x,z,r,()=>{
    w.box(0,y+1.738,0,5.29,1.61,.128,metal,0,'metal')
    w.box(0,y+1.738,.075,5.18,1.484,.078,'#214545')
    w.box(0,y+.938,.096,5.3,.054,.179,metal)
    w.sign(bio?'生 物 实 验 室':'化 学 实 验 室',0,y+2.961,.085,2.376,.451,'#265e58','#ffffff')
    if(bio){
      w.box(0,y+1.742,.15,2.55,1.516,.096,'#232d32')
      w.box(0,y+1.742,.203,2.456,1.394,.015,'#224a6c',0,'light')
      w.sign('生物学',-.753,y+2.177,.219,.704,.214,'#daedf8')
      w.sign('减数分裂',0,y+1.766,.219,1.495,.35,'#fff5c9')
      microscope(w,-.844,y+.991,1.34,pi)
      w.box(0,y+1.011,1.344,.416,.039,.271,ink)
      w.tilt(0,y+1.149,1.216,.408,.26,.023,ink,-.17)
    }else w.sign('实验记录     /     观察  ·  描述  ·  分析',-.625,y+2.07,.124,3.52,.349,'#d1e3db')
    w.wall(0,y+.461,1.354,3.17,.922,.746,'#bcc6c1')
    w.box(0,y+.95,1.354,3.201,.081,.836,'#215253')
    w.box(.842,y+1.014,1.368,.469,.036,.276,'#f3ead7',.083)
  })
}
function fan(w,x,y,z){
  w.beam(x,y+2.922,z,x,y+2.922,z+.235,.078,ink,10)
  for(let i=0;i<20;i++){
    const a=i*pi/10,b=(i+1)*pi/10,u=r=>x+.328*Math.sin(r),v=r=>y+2.922+.328*Math.cos(r)
    w.beam(u(a),v(a),z+.31,u(b),v(b),z+.31,.018,ink,5)
    if(i%2===0)w.beam(u(a),v(a),z+.31,x,y+2.922,z+.422,.009,rail,5)
    if(i%5===0)w.beam(x,y+2.922,z+.28,u(a),v(a),z+.28,.067,rail,7)
  }
}
// Cabinets below the north window with silhouettes visible from the track.
// The clear band is kept free between clusters of glassware and clamps.
function instruments(w,x,z,k){
  const steel='#aabbbd'
  const stem=(a,y,b,h,r,col)=>w.cyl(x+a,y,z+b,r,r,h,col,9,'metal')
  w.box(x, .956,z, .65,.062,.28,'#41555d')
  stem(-.24,1.46,0,.98,.022,steel)
  for(let h of [1.42,1.81]){
    w.beam(x-.28,h,z,x+.104,h,z,.022,steel,8,'metal')
    w.box(x-.252,h,z,.074,.078,.078,'#263f49')
    w.cyl(x+.086,h,z,.054,.054,.042,'#276b77',9)
  }
  w.cyl(x+.086,1.61,z,.047,.047,.911,'#b6e6f8',9,'glazing')
  stem(.086,1.156,0,.117,.021,steel)
  w.box(x+.087,1.214,z,.178,.049,.041,'#346e86')
  for(let i=0;i<4;i++){
    let u=.48+i*.25,h=i%2?.235:.345
    const col=['#256b76','#995626','#326b95','#ab6b37'][(k+i)%4]
    stem(u,.936+h/2,-.023,h,.089,col)
    w.cyl(x+u,.963+h,z-.023,.047,.089,.064,col,9)
    stem(u,1.026+h,-.023,.077,.046,'#edece7')
    w.box(x+u, .958+h/2,z-.112,.106,.102,.01,'#fbf4e5')
  }
}
function wingLab(w,s,Y,bio){
  for(let [i,x0] of [10.54,19.24].entries()){
    const c=x0+4.33
    w.box(s*c,Y+.007,-.77,8.475,.014,13.227,'#83b4ac',0,'runner')
    for(let [k,dx] of [2.553,6.155].entries()){
      for(let zz of [-3.765,.738])bench(w,s*(x0+dx),Y,zz,k+i,bio)
      for(let zz of [-4.466,-.49,3.674]){
        const x=s*(x0+dx)
        w.box(x,Y+3.56,zz,2.26,.105,.36,'#bcc6c5')
        for(let t of [-1,1])w.box(x,Y+3.485,zz+t*.081,2.165,.054,.079,'#fffcee',0,'light')
      }
    }
    for(let x of [-3.26,0,3.26])curtain(w,(c+x)*s,Y,-7.238)
    w.at(c*s,-6.95,pi,()=>cabinets(w,0,Y,0,8))
    if(bio){
      for(let dx of [-1.84,-1.49,1.49,1.84])microscope(w,c*s+dx,Y+.908,-6.954,0)
    }else for(let k=0;k<2;k++)instruments(w,c*s-2.41+k*3.39,-6.954,k+i)
    blackboard(w,s*(c+.95),Y,5.659,pi,bio)
    fan(w,(c+3.522)*s,Y,-7.237)
    w.box((x0+7.722)*s,Y+1.552,5.652,.75,1.169,.082,'#f9f3dd')
    w.sign('实验须知',(x0+7.722)*s,Y+1.991,5.596,.679,.178,'#20616c','transparent',pi)
    for(let k=0;k<6;k++)w.box((x0+7.722)*s,Y+1.753-.115*k,5.599,.575-.046*(k%2),.033,.013,'#93afa9')
  }
}
export function laboratory(w){
  w.group('格物楼 · 中厅与双向折梯')
  w.at(0,-51,0,()=>{
    for(let j=0;j<5;j++)shell(w,floor(j),j)
    w.group('格物楼 · 南外廊')
    for(let j=1;j<=4;j++)gallery(w,j)
    entrance(w)
    w.group('格物楼 · 中厅与双向折梯')
    for(let s of [-1,1]){
      w.hit(s*(X0+X1)/2,8,Z1,X1-X0,16,.099,0,false)
      w.hit(s*X1,8,(Z1+Z2)/2,.121,16,Z2-Z1,0,false)
      w.hit(s*X2,8,(Z0+Z2)/2,.121,16,Z2-Z0,0,false)
    }
    w.box(0,20.24,-.774,56.653,.526,14.35,trim,0,'ceramic')
  })
  for(const [bio,floors] of [[false,[1,2,3,4]],[true,[5]]]){
    const name=bio?'格物楼 · 生物实验室':'格物楼 · 化学实验室',first=w.obstacles.length,firstSeat=w.seats.length
    w.group(name)
    w.at(0,-51,0,()=>{for(let s of [-1,1])wingLab(w,s,0,bio)})
    w.repeatFurniture(first,firstSeat,floors.map(f=>floor(f-1)))
    w.copies.push({name,floors,title:'格物楼',ground:true})
  }
}

// South-facing doors lead directly to the two landings. The wider chemistry
// rooms also have their own door, beside the window-side cupboards.
function galleryDoor(w,x,Y,j,lab){
  const wood='#693b2d',dark='#452d26'
  for(let s of [-1,1]){
    w.wall(x+s*1.01,Y+1.602,5.941,.092,3.207,.248,wood)
    w.box(x+s*.978,Y+1.333,6.071,.067,2.653,.055,'#b67c52')
    w.box(x+s*.476,Y+2.931,5.939,.906,.465,.055,'#a9d5da',0,'glazing')
    // The doors fold back inside, leaving the corridor itself completely clear.
    const dx=x+s*.945
    w.wall(dx,Y+1.287,5.43,.078,2.56,.931,wood)
    w.box(dx-s*.046,Y+1.812,5.425,.028,.966,.706,'#6f898c',0,'glass')
    w.box(dx-s*.057,Y+.554,5.428,.026,.708,.738,'#774437',0,'oak')
    w.box(dx-s*.075,Y+1.022,5.122,.043,.173,.092,metal,0,'brushed')
    w.box(dx-s*.113,Y+1.079,5.206,.039,.042,.242,'#e1bb6f',0,'metal')
  }
  w.hit(x,Y+2.879,5.923,2.091,.634,.156)
  w.wall(x,Y+3.507,5.923,2.091,.646,.166,tile,0,'ceramic')
  w.box(x,Y+2.603,5.931,2.127,.111,.24,dark)
  w.box(x,Y+2.934,5.944,.087,.54,.234,dark)
  w.box(x,Y+3.189,5.932,2.126,.111,.234,dark)
  w.box(x,Y+.008,5.93,1.804,.016,.222,'#a18872',0,'granite')
  const plaque=lab?1.858:.64
  w.box(x,Y+3.432,6.041,plaque,.42,.074,'#c5aa74',0,'brushed')
  w.sign(lab?(j===4?'生 物 实 验 室':'化 学 实 验 室'):(j+1)+'F',x,Y+3.432,6.085,plaque-.051,.373,'#fff7df','#235459')
}
function gallery(w,j){
  const Y=j*F,wide=28,roof=Y+F
  const c='#f1e8d7',cap='#8c4934',stripe='#934b35'
  const centers=[2.98,8.904,13.323,16.388,22.225,27.816]
  // A single slab across the full façade including both wings.
  w.wall(0,Y-.162,7.49,2*wide+.264,.324,3.006,'#d8d5c6',0,'stone')
  w.box(0,Y+.006,7.355,2*wide-.186,.012,2.627,'#e2ded1',0,'terrazzo')
  w.box(0,Y-.182,8.988,2*wide+.347,.374,.165,'#f3f0e7',0,'ceramic')
  w.box(0,Y-.312,9.077,2*wide+.321,.078,.045,'#c7a88c')
  // On 2F, the last bays turn towards the covered walk at both ends.
  const railEnd=j===1?25.28:wide
  w.wall(0,Y+.403,edgeZ,2*railEnd,.806,.171,tile,0,'ceramic')
  w.box(0,Y+.812,edgeZ,2*railEnd+.069,.071,.247,cap,0,'granite')
  w.box(0,Y+.064,edgeZ-.092,2*railEnd,.125,.071,'#997f72')
  w.beam(-railEnd,Y+1.056,edgeZ,railEnd,Y+1.056,edgeZ,.037,metal,10,'metal')
  const bars=Math.ceil(2*railEnd/1.459)
  for(let i=0;i<=bars;i++){
    const x=railEnd*(2*i/bars-1)
    w.beam(x,Y+.818,edgeZ,x,Y+1.055,edgeZ,.024,rail,6,'metal')
  }
  for(let s of [-1,1]){
    const x=s*(wide-.064)
    w.wall(x,Y+.403,7.35,.176,.806,2.87,tile,0,'ceramic')
    w.box(x,Y+.812,7.35,.241,.071,2.914,cap,0,'granite')
    w.beam(x,Y+1.054,5.994,x,Y+1.054,edgeZ,.033,metal,8,'metal')
    for(let z of [6.188,7.488])w.beam(x,Y+.819,z,x,Y+1.053,z,.024,metal,6,'metal')
    for(let u of centers){
      const dx=s*u
      w.wall(dx,Y+1.915,8.664,.324,3.835,.376,c,0,'mosaic')
      w.box(dx,Y+3.477,7.529,.329,.464,2.776,'#f3ecdf')
      w.box(dx,Y+3.267,7.517,.359,.085,2.766,'#d8c6ad')
      w.box(dx,Y+.177,8.649,.35,.341,.417,'#bca694',0,'granite')
      w.box(dx,Y+3.247,8.629,.433,.317,.478,c,0,'ceramic')
    }
    // Continuous covered passage along both sides of the entrance canopy.
    if(j===1)for(let u of [8.904,13.323,16.388,22.225,27.816]){
      w.wall(s*u,1.943,8.662,.362,3.886,.401,c,0,'ceramic')
      w.box(s*u,.438,8.656,.397,.857,.451,'#ab7d69',0,'granite')
      w.box(s*u,3.53,7.509,.342,.402,2.726,c)
    }
  }
  // Framed lattice under the overhang. The return above the stairs remains open.
  w.box(0,roof-.521,8.724,2*wide+.242,.411,.388,'#f2e8d6',0,'ceramic')
  w.box(0,roof-.716,8.926,2*wide+.282,.063,.054,stripe)
  w.box(0,roof-.363,7.423,wide*2,.074,2.288,'#897f71')
  for(let k=0;k<7;k++)w.box(0,roof-.482,6.39+.33*k,wide*2,.164,.092,'#eee4d0')
  const nx=Math.round(wide*2/.451)
  for(let k=0;k<=nx;k++)w.box(-wide+2*wide*k/nx,roof-.494,7.395,.079,.147,2.289,'#ebdfc9')
  for(let x of ([-25.01,-19.29,-14.957,-10.97,-5.97,0,5.97,10.97,14.957,19.29,25.01])){
    w.box(x,roof-.601,7.431,1.524,.089,.365,'#b9bbad')
    for(let s of [-1,1])w.box(x,roof-.653,7.431+.084*s,1.405,.048,.094,'#fff5cf',0,'light')
  }
  if(j===4){
    w.box(0,roof-.117,7.51,56.261,.42,3.097,trim,0,'ceramic')
    w.box(0,roof+.088,7.503,56.282,.083,3.215,'#eee9d9')
  }
  if(j!==3)return
  // A square dark face with white dot indices and independent coloured hands.
  const y=Y+1.727,Z=9.113
  w.wall(0,y,8.901,3.511,3.469,.266,'#4c372f')
  w.box(0,y,9.04,3.377,3.377,.116,'#302e31')
  for(let i=0;i<60;i++){
    const a=i*pi/30,r=i%5===0?.077:.024,x=1.436*Math.sin(a),v=y+1.436*Math.cos(a)
    w.beam(x,v,Z-.019,x,v,Z+.006,r,'#fff8e8',10,'light')
  }
  for(const [a,r,depth,radius,color] of [[9.67/12, .828,.038,.065,'#4994ff'],[40/60,1.19,.112,.045,'#41e09a'],[16/60,1.334,.167,.024,'#fd3432']]){
    const u=Math.sin(a*2*pi),v=Math.cos(a*2*pi)
    w.beam(-.157*u,y-.157*v,Z+depth,r*u,y+r*v,Z+depth,radius,color,8,'light')
  }
  w.ball(0,y,Z+.207,.115,.115,.048,'#eed290','metal')
  ;[...'严谨求实'].forEach((ch,i)=>{
    const x=[-8.02,-4.401,4.401,8.02][i]
    w.sign(ch,x,Y+.416,8.877,.886,.844,'#ae702d')
    w.sign(ch,x-.013,Y+.434,8.891,.882,.846,'#edb455')
  })
}
function entrance(w){
  w.group('格物楼 · 门头与雨棚')
  const brown='#592f2d',pink='#c88770',rose='#a36e5d',gold='#ffce67',stone='#dad4c8',dark='#414942'
  const box=(x,y,z,l,h,d,c,m)=>w.box(x,y,z,l,h,d,c,0,m)
  const sill=(x,y,z,l,h,d)=>box(x,y,z,l,h,d,metal,'brushed')
  // The paving is level across the square. Three shallow steps lead to the
  // glass entrance, then a short slope meets the original lobby floor.
  box(0,.044,11.831,12.44,.046,5.86,'#d7d2c8','stone')
  for(let i=0;i<3;i++){
    const d=2.56-.34*i,h=.17+i*.101
    box(0,(h+.069)*.5,6.4+d*.5,11.64,h-.069,d,stone,'granite')
    box(0,h-.003,6.4+d-.032,11.647,.016,.063,'#eeeadd')
    box(0,h-.022,6.4+d+.004,11.641,.022,.008,'#a69685')
  }
  w.tilt(0,.156,5.961,2.63,.127,.97,stone,-Math.atan2(.303,.92),0,'granite')
  // Flush stone portal, fixed sidelights and the two open aluminium doors.
  box(0,3.362,6.033,7.47,.409,.388,rose,'granite')
  for(let s of [-1,1]){
    for(const x of [1.506,3.54]){
      w.wall(s*x,1.887,6.046,.368,3.149,.408,rose,0,'granite')
      box(x*s,1.88,6.268,.336,3.136,.031,'#ac7261','granite')
    }
    const x=2.528*s
    w.hit(x,1.811,5.957,1.789,3.488,.239)
    box(x,1.749,5.957,1.667,2.856,.051,'#81a7ae','glazing')
    for(const u of [-1,1])sill(x+u*.806,1.766,5.999,.071,2.814,.117)
    for(const y of [.393,1.446,2.558,3.151])sill(x,y,6.031,1.7,.075,.094)
    box(x,1.48,6.091,1.643,.028,.039,'#378f79')
    const p=s*1.107
    w.wall(p,1.539,6.027,.392,2.207,.068,'#638a89',0,'glass')
    for(let u of [-1,1])sill(p+u*.21,1.528,6.049,.064,2.33,.103)
    for(let y of [.475,2.5])sill(p,y,6.047,.417,.194,.116)
    box(p,1.458,6.093,.426,.056,.04,'#1e795d')
    for(const h of [.65,1.944])box(.898*s,h,6.089,.035,.126,.062,'#e6e5cf')
    // Door leaves are hinged inward along the sides of the central passage.
    w.hit(.942*s,1.397,5.584,.156,2.466,.929)
    box(.94*s,1.494,5.585,.073,2.325,.873,'#61948c','glazing')
    for(let z of [5.166,6.024])sill(.94*s,1.494,z,.124,2.351,.071)
    for(let y of [.471,2.591])sill(.94*s,y,5.56,.107,.126,.909)
    box(.94*s,1.403,5.603,.117,.062,.888,'#227b5f')
    sill(.849*s,1.411,5.297,.034,.646,.038)
    for(let h of [1.119,1.703])sill(.899*s,h,5.294,.097,.043,.043)
    // Dark metal window grilles and rainwater downpipes beside the portal.
    for(let t=0;t<1;t++){
      const X=s*(6.572+5.7*t)
      for(let i=-12;i<=12;i++)box(X+i*.215,2.124,6.128,.022,2.226,.037,'#423c32')
      for(const y of [1.135,1.619,2.717,3.155])box(X,y,6.128,5.252,.026,.039,dark)
      for(let i=0;i<10;i++){
        const u=i*pi/10,v=(i+1)*pi/10
        w.beam(X+.443*Math.cos(u),2.719+.381*Math.sin(u),6.149,X+.443*Math.cos(v),2.719+.381*Math.sin(v),6.149,.014,dark,5)
      }
    }
    w.cyl(4.078*s,1.859,6.185,.048,.048,3.273,'#ded8bd',8)
    for(let h of [.543,1.83,3.087])w.cyl(4.078*s,h,6.185,.068,.068,.037,metal,8)
    // Flank planting follows the existing palm beds, kept out of the main path.
    w.wall(s*6.176,.277,8.168,.746,.427,3.19,'#9d9384',0,'granite')
    for(let j=0;j<12;j++){
      w.bush(6.176*s,.55+.044*Math.sin(j),6.741+j*.258,.386,.314,.314,j%2?'#55742c':'#628338')
      w.bush(s*(6.18+.123*Math.sin(2*j)),.819,6.813+j*.239,.139,.082,.111,j%2?'#ec8e30':'#f8d74d')
    }
    for(let i=0;i<3;i++){
      const X=s*(5.125-.061*i),Z=8.757-.342*i,Y=.17+.101*i
      w.cyl(X,Y+.066,Z,.161,.111,.132,'#ad6430',9)
      w.bush(X,Y+.181,Z,.207,.137,.184,'#4d7c2a')
      for(let k=0;k<5;k++)w.bush(X+.112*Math.sin(k*2.51),Y+.256+.027*Math.sin(k),Z+.101*Math.cos(k*2.51),.088,.078,.083,k%2?'#ffbf20':'#ffdd31')
      w.hit(X,Y+.133,Z,.304,.263,.291,0,false)
    }
  }
  w.wall(0,2.918,6.015,2.764,.677,.129,'#456262',0,'glass')
  sill(0,2.585,6.077,2.743,.076,.134)
  // Fine warm stone joints and two recessed circular lights on the soffit.
  box(0,3.748,7.935,11.89,.471,4.088,pink,'granite')
  box(0,3.496,7.941,11.897,.046,4.098,'#f6ebd8')
  for(let i=-11;i<=11;i++)box(i*.523,3.754,9.984,.012,.469,.015,'#906451')
  for(let s of [-1,1])for(let i=0;i<7;i++)box(5.948*s,3.751,6.317+i*.527,.014,.47,.013,'#926452')
  for(let x of [-1.866,1.866]){
    w.cyl(x,3.461,8.76,.389,.379,.066,'#b7a481',32)
    w.cyl(x,3.416,8.76,.342,.322,.052,'#fff1c6',32,'light')
  }
  box(0,3.989,10.057,2.989,.926,.148,brown,'oak')
  for(let y of [3.55,4.422])box(0,y,10.142,2.988,.021,.021,'#b1967d')
  ;[...'格物楼'].forEach((ch,i)=>w.sign(ch,(i-1)*.881,4.002,10.172,.821,.855,gold))
  box(1.349,3.693,10.142,.157,.163,.018,'#d3aa82')
  for(let i=0;i<3;i++)box(1.309+i*.044,3.702,10.154,.025,.101,.012,brown)
  for(let x of [-2.319,0,2.319])sill(x,3.365,6.533,.037,.337,.056)
  w.wall(0,2.997,6.551,5.258,.516,.232,'#332826')
  w.sign('华南师范大学附属中学    ·    格物楼',0,2.996,6.678,5.155,.469,'#ff3426','#161010')
  for(let i=-5;i<=5;i++)box(0,2.996+i*.038,6.684,5.163,.009,.008,'#331c1f')
}
