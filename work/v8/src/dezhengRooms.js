import * as T from 'three'
import {panel} from './rounded.js'

// Shipai, Dezheng. School photographs 300 and 7154 show two arrangements
// of 513. Use the training layout, keeping the west drape and inlaid floor.
// 5349, 6890 and 7204 show the two tiers of seating and table in 605.
// Room origin is centre of slab. The building supplies elevation and glazing.
export function meetingRoom(w,level) {
  const board=level===6, sides=[-1,1], half=Math.PI/2
  const plaster=board?'#faf6ef':'#f3e0c0', trim='#fff9ed', timber='#6a3d2e',
    walnut='#70402f', frame='#412c27', steel='#b8b8ae', black='#292628'
  const box=(x,y,z,a,b,c,color,mat='plain')=>w.box(x,y,z,a,b,c,color,0,mat)
  const wall=(x,y,z,a,b,c,color,mat='plain')=>w.wall(x,y,z,a,b,c,color,0,mat)
  const glow=(x,y,z,a,b,c,tint='#fffaee')=>box(x,y,z,a,b,c,tint,'light')
  const oval=(x,y,z,a,b,c,color,r)=>panel(w,x,y,z,a,b,c,color,r,'oak')
  const across=(n,dx,fn)=>{for(let i=0;i<n;i++)fn((i-(n-1)/2)*dx,i)}
  w.group(board?'德政楼 · 605 会议室':'德政楼 · 513 会议室')
  wall(0,-.015,0,18,.15,11.2,board?'#e0bda4':'#deb99d','granite')
  for(const s of sides)wall(s*8.93,1.81,0,.14,3.5,11.2,plaster)
  // Two open leaves inside the north wall, clear to the corridor at x=6.3.
  for(const [x,a] of [[-1.85,14.3],[8.15,1.7]]) {
    wall(x,1.81,-5.53,a,3.5,.14,plaster)
    box(x,.133,-5.445,a,.146,.038,frame)
    if(board)box(x,.59,-5.435,a,.79,.045,'#be7c61','oak')
  }
  wall(6.3,3.195,-5.53,2,.73,.14,plaster)
  box(6.3,2.785,-5.49,2.19,.115,.21,frame,'oak')
  box(6.3,2.59,-5.49,1.98,.31,.07,'#6c635a','glass')
  box(6.3,2.385,-5.49,2,.092,.19,frame)
  for(const s of sides){
    const x=6.3+s*1.035
    box(x,1.396,-5.5,.095,2.67,.2,frame,'oak')
    wall(x,1.2,-4.94,.086,2.28,.99,timber,'oak')
    for(const y of [.585,1.707])box(x-s*.053,y,-4.94,.03,.89,.76,'#825042','oak')
    box(x-s*.087,1.122,-4.57,.057,.247,.055,'#d2b988','brushed')
    box(x-s*.127,1.145,-4.624,.037,.036,.176,steel,'brushed')
    box(s*8.845,.135,0,.05,.15,10.94,frame)
    if(board)box(s*8.833,.59,0,.052,.79,10.94,'#be7c61','oak')
  }
  // Belt below and pelmet above the exterior windows. Do not put opaque
  // glass faces over the cut-outs. Keep a view out between the drapes.
  box(0,.485,5.515,17.72,.85,.12,plaster)
  box(0,.92,5.448,17.72,.04,.242,'#d7bda4','stone')
  box(0,3.21,5.51,17.72,.66,.14,plaster)
  box(0,3.08,5.29,17.72,.36,.276,plaster)
  function drape(width,n) {
    // Facing +Z, each shallow V is a pair of folds.
    const pitch=width/n, slope=Math.atan2(.062,pitch/2)
    across(n,pitch,x=>{
      for(const s of sides)
        w.box(x+s*pitch/4,1.64,0,Math.hypot(pitch/2,.062)+.009,3.08,.023,
          s>0?'#dfc09a':'#f0d8b4',s*slope)
    })
    box(0,.12,0,width,.05,.068,'#c1a080')
  }
  across(3,5.7,(x,i)=>{
    for(const s of sides){
      const width=board&&i!==2?2.15:.75
      w.at(x+s*(2.85-width/2),5.23,Math.PI,()=>drape(width,Math.round(width/.16)))
    }
    if(i!==2)box(x+2.85,1.69,5.165,.35,3.26,.46,plaster)
  })
  box(0,3.61,0,17.76,.1,11,trim)
  const screenZ=board?0:-2.19, screenX=board?-8.67:-8.28
  function screen() {
    box(screenX,2.03,screenZ,.105,2.236,3.91,black)
    glow(screenX+.059,2.03,screenZ,.018,2.147,3.8,'#ebf6fb')
    box(screenX,3.164,screenZ,.167,.133,4.02,'#dedbd0','brushed')
    box(screenX,.896,screenZ,.075,.046,3.96,black)
    // A generic title slide, with no event-specific date, names or portraits.
    box(screenX+.08,2.853,screenZ,.013,.036,3.49,'#368c85')
    box(screenX+.08,1.176,screenZ,.013,.047,3.49,'#6ea1a7')
    w.sign('华南师范大学附属中学',screenX+.09,2.13,screenZ,3.17,.384,'#164974','#ebf6fb',half)
    w.sign('石 牌 校 区',screenX+.09,1.717,screenZ,1.04,.161,'#337676','#ebf6fb',half)
    const x=board?-3.78:-3.04
    box(x,3.296,screenZ,.052,.46,.05,black)
    box(x,3.034,screenZ,.35,.143,.412,'#dbdbd4')
    w.beam(x-.16,3.035,screenZ+.092,x-.209,3.035,screenZ+.092,.051,black)
    glow(x-.213,3.035,screenZ+.092,.012,.052,.06,'#c4edf8')
    for(const s of sides){
      const x=board?-8.64:-4.75,z=s*(board?4.19:3.32)
      box(x,3.014,z,.245,.44,.263,black)
      box(x+.121,3.008,z,.021,.372,.224,'#393939')
      if(!board)box(x,3.355,z,.057,.314,.055,black)
    }
  }
  screen()
  function laptop(x,z,dir){
    box(x,.845,z,.242,.018,.35,'#505055','brushed')
    w.tilt(x+.131*dir,.95,z,.019,.221,.35,'#36383b',0,-.16*dir)
    w.tilt(x+.12*dir,.95,z,.008,.189,.319,'#435e70',0,-.16*dir)
  }
  function microphone(x,z,dz){
    box(x,.864,z,.191,.057,.124,black)
    w.beam(x,.89,z,x,1.144,z+.083*dz,.009,black,5)
    w.beam(x,1.144,z+.083*dz,x,1.202,z+.161*dz,.019,'#252525',6)
    box(x,.894,z+.035*dz,.034,.006,.016,'#e55636','light')
  }
  function climateControl(x,z){
    wall(x,1.005,z,.423,1.89,.644,'#f8f7f4')
    box(x+.206,1.604,z,.032,.477,.54,'#3f4140')
    across(6,.071,t=>box(x+.223,1.604+t,z,.038,.027,.556,trim))
    box(x+.217,1.254,z,.016,.089,.147,'#758085')
  }
  function boardroom(){
    // Long transverse strips and a recessed perimeter cove.
    box(0,3.483,0,17.7,.15,7.47,'#c5cdcf','brushed')
    across(11,1.55,x=>glow(x,3.393,0,.104,.037,7.48,'#ecf9ff'))
    for(const s of sides){
      box(0,3.344,4.6*s,17.7,.256,1.77,trim)
      glow(0,3.442,s*3.704,17.68,.046,.035,'#ffdea5')
      across(13,1.35,x=>w.cyl(x,3.202,s*4.249,.078,.078,.031,'#fff2da',8,'light'))
    }
    climateControl(-8.32,4.36)
    // Calligraphic works are on the wall opposite the windows.
    for(const x of [-4.43,1.35]){
      box(x,2.013,-5.395,3.87,1.44,.087,frame,'oak')
      box(x,2.013,-5.343,3.747,1.32,.024,'#dfc49a')
      box(x,2.013,-5.322,3.18,1.112,.022,'#fff2d9')
      const lines=x<0?['尊','师','爱','校']:['文','明','守','纪']
      across(4,.648,(u,i)=>w.sign(lines[i],x+u,2.024,-5.305,.621,.664,'#755445'))
      box(x-1.44,1.635,-5.303,.072,.122,.014,'#b2382a')
    }
    // Central paired pedestal and bevelled executive table. Keep surrounding
    // aisles and the cross route from the open north doors unobstructed.
    oval(0,.771,0,11.17,.082,2.82,walnut,1.21)
    oval(0,.816,0,11.21,.038,2.86,'#734337',1.23)
    oval(0,.87,0,8.49,.07,.51,'#542c22',.246)
    for(const s of sides){
      box(0,.4,.98*s,8.79,.682,.089,timber,'oak')
      box(s*4.395,.4,0,.083,.682,2.046,timber,'oak')
      w.cyl(4.86*s,.401,0,.29,.29,.682,walnut,12,'oak')
      oval(-1.26,.786,s*3.674,11.51,.092,.57,walnut,.218)
      box(-1.26,.413,s*3.437,11.39,.696,.073,timber,'oak')
      for(const u of [-1,1])box(-1.26+5.53*u,.412,s*3.677,.073,.698,.51,timber,'oak')
      w.hit(-1.26,.58,s*3.98,11.5,1.04,1.19)
    }
    w.hit(0,.567,0,10.1,1.014,4.39)
    w.hit(0,.56,0,12.78,1,1.91)
    function chair(x,z,a,leather){
      w.at(x,z,a,()=>{
        const col=leather?'#332e2a':'#653b2b'
        box(0,.522,0,.527,.09,.464,leather?'#484241':'#c69d79')
        for(const s of sides){
          box(s*.217,.281,.171,.052,.442,.052,col)
          w.tilt(s*.217,.541,-.213,.051,.951,.05,col,-.087)
        }
        box(0,1.014,-.255,.531,.074,.064,col)
        if(leather)w.tilt(0,.769,-.227,.409,.415,.066,'#3c3835',-.087)
        else for(const s of sides)w.tilt(s*.061,.759,-.228,.044,.456,.042,col,-.087)
      })
    }
    for(const s of sides){
      const a=s>0?Math.PI:0
      across(10,.935,(x,i)=>{
        chair(x,1.879*s,a,true)
        if(i%2===0)microphone(x+.187*s,.618*s,s)
        w.box(x,.84,s*1.142,.219,.01,.299,'#faf8ea',.072*s*(i%4))
        box(x+.155,.845,s*1.168,.013,.018,.141,'#1d3347')
        if((i+s)%3===0){
          w.cyl(x-.234,.9,.853*s,.041,.04,.13,'#fff9ef',8)
          w.cyl(x-.234,.967,.853*s,.037,.037,.006,'#916145',8)
        }
      })
      across(12,.91,x=>chair(x-1.26,s*4.289,a,false))
      chair(5.943*s,0,-s*half,false)
      chair(5.669*s,.73,s>0?-2.043:2.043,false)
      chair(5.669*s,-.73,s>0?-1.098:1.098,false)
    }
    laptop(-4.97,0,1)
  }
  function training(){
    // Cross-shaped coffers and the full-height drape behind the screen.
    w.at(-8.62,0,half,()=>drape(10.78,58))
    w.hit(-8.645,1.61,0,.398,3.1,10.78)
    box(-8.605,3.292,0,.382,.257,10.88,trim)
    for(const s of sides)box(0,3.339,s*5.074,17.76,.331,.792,trim)
    across(7,2.79,x=>box(x,3.35,0,.228,.296,9.49,trim))
    across(5,2.318,z=>box(0,3.339,z,16.82,.288,.22,trim))
    across(6,2.79,x=>across(4,2.318,z=>{
      box(x,3.445,z,2.583,.17,2.144,'#fff5dc')
      glow(x,3.352,z,2.33,.024,1.874)
    }))
    // Compass inlay. Adjacent triangles share edges at one elevation so
    // oblique views do not reveal stacked discs or flickering overlaps.
    const colors=['#f7e7cf','#375a51','#974b3d','#663129']
    const faces=colors.map(()=>[])
    const point=(i,r)=>[Math.cos(i*Math.PI/16)*r,0,Math.sin(i*Math.PI/16)*r]
    for(let i=0;i<32;i++){
      const tip=point(i,i%2?1.36:3.54),next=point(i+1,i%2?3.54:1.36)
      faces[(i>>1)%2].push(0,0,0,...next,...tip)
      let a=tip,b=next
      for(const [r,k] of [[3.63,2],[3.78,0],[3.87,3]]){
        const A=point(i,r),B=point(i+1,r)
        faces[k].push(...a,...b,...A,...b,...B,...A)
        a=A;b=B
      }
    }
    faces.forEach((positions,k)=>{
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
      geo.computeVertexNormals()
      w.add(geo,0,.066,0,1,1,1,colors[k],0,'granite')
      geo.dispose()
    })
    w.cyl(0,.072,0,.644,.644,.004,'#f7e7cf',24,'granite')
    // Storage wall, loose tables on steel feet, moulded shell chairs.
    for(const s of sides){
      for(let j=0;j<5;j++){
        const z=(.826+.883*j)*s
        wall(8.493,1.101,z,.633,2.082,.875,'#956c4b','oak')
        box(8.164,1.136,z,.041,.802,.833,'#503a30')
        for(const y of [.391,1.832])box(8.139,y,z,.056,.587,.829,'#b79273','oak')
      }
    }
    function desk(x,z,width){
      box(x,.8,z,.603,.07,width,'#835d48','oak')
      box(x-.254,.502,z,.04,.412,width-.09,'#a17a61','oak')
      for(const s of sides){
        box(x,.426,z+s*(width/2-.157),.062,.677,.058,black)
        box(x,.115,z+s*(width/2-.157),.562,.092,.068,black)
      }
    }
    function chair(x,z,a,tint){
      w.at(x,z,a,()=>{
        for(const s of sides){
          box(.222*s,.079,0,.028,.031,.481,steel,'brushed')
          box(.222*s,.308,.215,.03,.466,.03,steel,'brushed')
          w.tilt(.222*s,.54,-.208,.031,.937,.03,steel,-.069,0,'brushed')
        }
        box(0,.51,0,.497,.041,.47,tint)
        box(0,.542,.028,.454,.043,.374,'#4d3a32')
        w.tilt(0,.837,-.237,.494,.278,.046,tint,-.069)
        for(const s of sides)box(s*.176,.988,-.249,.14,.048,.045,tint)
        box(0,1.026,-.253,.494,.044,.045,tint)
      })
    }
    for(const s of sides){
      for(let i=0;i<5;i++){
        const x=-3.533+1.776*i,z=2.684*s
        w.hit(x+.374,.551,z,1.334,.977,3.441)
        for(const u of sides)desk(x,z+u*.863,1.707)
        across(4,.851,(t,j)=>{
          chair(x+.732,z+t,-half,['#b0ba42','#fffcf7','#d78837'][(i+j+(s+1))%3])
          if((i+j)%3===0)w.box(x,.84,z+t,.296,.01,.221,'#fff4db',.119*s)
        })
      }
    }
    desk(-6.454,screenZ,2.921)
    w.hit(-6.694,.542,screenZ,1.168,.964,2.921)
    chair(-7.091,screenZ,half,trim)
    laptop(-6.454,screenZ-.345,1)
    microphone(-6.408,screenZ+.327,-1)
    // The white school lectern remains to the left of the projection.
    wall(-6.53,.567,2.725,.462,1.014,.669,'#f5efe6')
    box(-6.53,1.144,2.725,.568,.158,.858,trim)
    for(const s of sides)w.beam(-6.434,1.221,2.725+s*.125,-6.641,1.425,2.725+s*.097,.013,black,6)
  }
  if(board)boardroom()
  else training()
}
