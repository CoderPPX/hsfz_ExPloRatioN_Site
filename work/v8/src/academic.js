import {panel} from './rounded.js'
import {lecture} from './lecture.js'
import {fitBalconies,doorBlank,installDoors} from './terrace.js'
import {schoolDoorBlank,installSchoolDoors} from './schoolDoors.js'
import {jamb,jambIn,jambOut,cut} from './plan.js'
import {vestibule} from './jinde.js'
import {jindeRooms} from './jindeRooms.js'
import {bays,withRoom} from './plan.js'
import {rise} from './plan.js'
import {wingFloors} from './lightwells.js'
import {forecourt} from './forecourt.js'
import {SphereGeometry} from 'three'
import {offices} from './office.js'
import {laboratory} from './lab.js'
import {arcade,balcony,bell,corners,windowsill} from './wing.js'
import {boards,mountClassScreen,chalkMaterial} from './boards.js'
import {roomMedia} from './roomMedia.js'
import {classroom,supplies,afterSchool} from './classroom.js'
import {north} from './north.js'
import {stairwell} from './stairwell.js'
import {connections} from './junction.js'
const pi=Math.PI, sin=Math.sin,cos=Math.cos
const cream='#faf5e7',tile='#ecece5',tan='#d6ae8d',grid='#385366',door='#bf6933',ink='#25505b',F=4.05
const gl=['#425d70','#43667a','#51758a','#426682','#678b9e','#3b556b']
function panes(w,x,y,z,width,h,n,open=false){
  let s=width/n, grid=open?'#53382d':'#385366'
  for(let i=0;i<=n;i++){
    let X=x-width*.5+i*s
    w.box(X,y,z,.065,h,.11,grid)
    if(i<n&&!open)w.box(X+.5*s,y,z-.014,s-.04,h,.055,w.pick(gl),0,'glass')
  }
  for(const t of [-h/2,h*.24,h/2])w.box(x,y+t,z,width+.1,.07,.14,grid)
}
function shade(w,x,y,z,a,d){
  w.box(x,y+.009,z,a,.018,d,'#8a8f88')
}
function seat(w,x,y,z,book,id,mode){
  const metal='#e1daca', top=w.pick(['#e49439','#ef9e36','#e7882c','#f2ad50'])
  // A laminated slab above the pressed steel tray. Keep the writing and
  // sitting surfaces at exactly the original heights for the student rig.
  panel(w,x,y+.7675,z,.49,.042,.77,top,.031)
  w.box(x,y+.739,z,.464,.015,.733,'#864322',0,'wood')
  w.box(x,y+.631,z,.465,.201,.708,'#e6e4d7',0,'paint')
  w.box(x+.237,y+.626,z,.011,.149,.654,'#493d34')
  w.box(x+.246,y+.587,z,.019,.044,.516,'#e6d7b9')
  w.box(x+.243,y+.618,z,.014,.012,.527,'#66778d')
  w.hit(x+.161,y+.46,z,.816,.9,.76)
  for(const s of [-1,1]){
    w.box(x,y+.27,z+.297*s,.05,.55,.046,metal,0,'paint')
    w.box(x,y+.038,z+.297*s,.43,.05,.05,metal,0,'paint')
    w.box(x+.402,y+.23,z+.16*s,.046,.45,.042,metal,0,'paint')
    w.box(x+.402,y+.035,z+.16*s,.36,.05,.05,metal,0,'paint')
    w.box(x+.54,y+.58,z+.16*s,.04,.55,.035,metal,0,'paint')
  }
  panel(w,x+.402,y+.47,z,.366,.057,.414,top,.036)
  w.seat(x+.402,y+.4985,z,-pi/2,'课椅')
  panel(w,x+.54,y+.784,z,.226,.064,.445,w.rand()<.26&&!mode?'#36669d':top,.032,'oak',true)
  supplies(w,x,y,z,id,mode)
  if(book&&!mode){
    w.box(x-.03,y+.815,z,.316,.045,.23,w.pick(['#218684','#657ec0','#ff8350','#faf5e7']),.12)
    w.box(x-.03,y+.845,z,.3,.022,.213,'#fff4d7',.12)
    w.box(x+.145,y+.8,z,.017,.017,.2,'#397084',-.36)
  }
}
// A room has two separate entrances, a front blackboard and a rear bulletin board.
function room(w,x,title,variation,front){
  w.at(x,0,0,()=>{
    const Y=F+rise,L=4.99
    const mode=title==='东503'?1:title==='东505'?2:title==='东404'?3:0
    classroom(w,Y,mode,variation,front)
    for(const s of [-1,1]){
      const gap=s===-front?cut:0,z=-1.8+gap/2
      w.wall(s*L,Y+1.94,z,.14,3.88,8.4-gap,cream,0,'mosaic')
      w.box(s*4.90,Y+.62,z,.046,1.24,8.22-gap,'#f4f7f2',0,'mosaic')
      w.box(s*4.86,Y+.085,z,.055,.17,8.23-gap,ink)
    }
    fitBalconies(w,Y,front)
    const sx=2.27
    w.wall(0,Y+.51,sx,5.58,1.02,.17,'#f2f4ee',0,'tiles')
    w.hit(0,Y+1.75,sx,5.58,3.5,.17)
    panes(w,0,Y+1.93,sx,5.57,1.85,7,true); w.box(0,Y+1.116,sx,5.55,.149,.05,'#b8d2da')
    w.box(0,Y+3.36,sx,10,1,.18,variation%2?'#9cd9ce':'#f5d5a3')
    w.box(0,Y+1.014,sx,5.65,.06,.28,tan)
    for(let s of [-1,1]){
      w.wall(s*4.77,Y+1.48,sx,.46,2.96,.23,cream)
      for(let b of [jambIn,jambOut])w.box(s*b,Y+1.39,sx,jamb,2.78,.3,door,0,'wood')
      w.box(s*3.655,Y+2.77,sx,1.8,.14,.29,door,0,'wood')
    }
    windowsill(w,Y,variation,mode)
    // Reverse only the row coordinate. Turn each furnishing as a complete
    // object so lettering, loose papers, normals and collision boxes agree.
    const turn=front>0?pi:0
    w.at(0,front>0?-3.68:0,turn,()=>boards(w,Y,variation,mode===1,mode===2,front))
    if(mode===3)afterSchool(w,Y,front)
    else if(title==='学室'){
      for(let i of [-1,1])for(let j of [-1,1]){
        w.wall(i*1.71,Y+.39,-1.84+j*1.62,2.35,.78,1.17,'#dba96c',0,'wood')
        w.box(i*1.71,Y+.812,-1.84+j*1.62,2.4,.06,1.22,'#efc389',0,'oak')
        for(let k of [-1,1])for(let t of [-1,1]){
          w.cyl(i*1.71+k*.64,Y+.225,-1.84+j*1.62+t*.92,.13,.15,.45,grid)
          w.cyl(i*1.71+k*.64,Y+.46,-1.84+j*1.62+t*.92,.23,.23,.07,'#5a9795')
          w.seat(i*1.71+k*.64,Y+.495,-1.84+j*1.62+t*.92,t>0?pi:0,'课椅')
        }
      }
    }else for(let i=0;i<7;i++)for(let j=0;j<6;j++){
      const row=-2.50+.828*i,column=-4.73+j*.94+(j>=3?.81:0)
      w.at(-front*row,column,turn,()=>seat(w,0,Y,0,w.rand()<.54,6*i+j+variation,mode))
    }
  })
}
function wing(w,side){
  const title=side>0?'致知楼':'修业楼'
  w.group(title+' · 教室与架空层')
  w.at(side*38,3,-side*pi/2,()=>{

    const main=title+' · 教室与架空层'
    arcade(w,side)
    // Geometry is shared between floors. Door numbers are independent of the room kits.
    const kit=(kind,ks,floors)=>{
      const name=title+' · '+kind,first=w.obstacles.length,firstSeat=w.seats.length
      w.group(name)
      for(let k of ks){
        // The inner fifth bay runs in the opposite direction. Positive world Z is south.
        const i=k+2,front=side*bays[i].q
        const variation=kind==='东503'?4:i+(side>0?0:1)
        withRoom(w,side,i,()=>room(w,0,kind,variation,front))
      }
      w.repeatFurniture(first,firstSeat,floors.map(j=>(j-1)*F))
      w.copies.push({name,floors,title})
    }
    kit('课室',side>0?[-2,-1]:[-2,-1,0,1],[1,2,3,4,5])
    if(side>0){
      kit('东侧三室',[0],[1,2,3,5])
      kit('东侧四室',[1],[1,2,4,5])
      kit('东503',[0],[4])
      kit('东404',[1],[3])
    }
    kit('端部课室',[2],side<0?[1,2,3]:[1,2,3,5])
    if(side>0)kit('东505',[2],[4])
    if(side<0)kit('学室',[2],[4,5])
    roomMedia(w,side,title,F,chalkMaterial)
    w.group(main)

    wingFloors(w,side)
    for(let j=1;j<=5;j++)balcony(w,F*j+rise,j,side)
    corners(w,side)
  })
}

function facade(w,n,floors,depth,tone){
  const width=n*4
  for(let j=1;j<=floors;j++){
    let y=j*F
    if(j===1)w.box(-8,y+2,0,48,4.06,depth-4.4,cream,0,'tiles')
    else if(j!==4)w.box(0,y+2,0,width,4.06,depth-4.4,cream,0,'tiles')
    w.box(0,y-.12,0,width+.22,.27,depth+1,tile,0,'tiles')
    for(let s of [0,pi])w.at(0,0,s,()=>{
      let z=depth/2
      for(let i=-n/2;i<n/2;i++){
        let x=(i+.5)*4
        if(j!==4&&(j!==1||(s===0?x:-x)<16))panes(w,x,y+2,z-2.13,3.66,2.35,3)
        w.box(x-1.89,y+2,z-.13,.35,4.09,.45,s===0?'#d99069':tone,0,'tiles')
      }
      const railWidth=n===16&&s===pi?53:width
      w.box(0,y+.49,z,railWidth,1.05,.17,tile,0,'tiles')
      w.box(0,y+1.07,z,railWidth,.073,.22,'#8c857c')
        w.box(0,y+1.259,z,railWidth,.047,.072,'#74554e',0,'metal')
        for(let j=-25;j<=25;j+=2)w.box(j,y+1.167,z,.046,.21,.044,'#7e8683',0,'metal')
        if(s===0)for(let k=-3;k<=3;k++)for(let t=0;t<6;t++)w.box(k*8,y+.086+t*.171,z+.12,7.96,.077,.098,'#b0b9b9',0,'metal')
      w.box(0,y+3.58,z-.21,width,.42,.41,tone)
      w.box(0,y+3.35,z-1,width,.08,1.99,'#baa58e')
    })
  }
  w.box(0,(floors+1)*F+.22,0,width+1.36,.58,depth+1.8,tone,0,'tiles')
  w.box(0,(floors+1)*F+.58,0,width+1.48,.14,depth+1.91,cream)
}
function jinde(w){
  w.group('进德楼')
  w.at(0,44,0,()=>{
    facade(w,16,5,13,'#dec3a6')
    vestibule(w)
    jindeRooms(w)
    w.group('进德楼')
    w.box(0,25.7,0,15,2.9,6,tile,0,'tiles')
    for(let i=-12;i<=12;i++)w.box(i*2,26,6.1,.065,3.06,.068,'#61616a')
    w.sign('教育要面向现代化   面向世界   面向未来',0,26.47,6.23,51,3.25,'#bd2927')
    w.sign('以 完 整 的 现 代 教 育 塑 造 高 素 质 的 现 代 人',0,12.61,-6.71,38,1.13,'#cea052','transparent',pi)
  })
}
function gewu(w){
  w.group('格物楼 · 钟面与天文台')
  w.at(0,-51,0,()=>{
    w.at(0,0,0,()=>{
      let y=4*F
      w.cyl(0,y+4.79,0,4,4,1.24,'#b4c2c8',40,'metal')
      w.add(new SphereGeometry(3.58,48,15,0,2*pi,0,pi/2),0,y+5.49,0,1,1,1,'#c4d1d9',0,'metal')
      for(let i=0;i<24;i++)for(let j=0;j<7;j++){
        let a=i*pi/12,t=j*pi/14,b=(j+1)*pi/14,r=3.59
        w.beam(r*sin(a)*cos(t),y+5.49+r*sin(t),r*cos(a)*cos(t),r*sin(a)*cos(b),y+5.49+r*sin(b),r*cos(a)*cos(b),.036,grid,5)
      }
      w.cyl(0,y+5.43,0,3.9,3.9,.23,grid,36)
      // The clock and entrance are built with the open galleries in lab.js.
    })
    for(let s of [-1,1])w.at(s*39,0,-s*pi/2,()=>{
      lecture(w,s)
      // The removed façade used 14 random pane tints. Keep desk, plant
      // and NPC variations in the rest of the campus stable.
      for(let k=0;k<14;k++)w.rand()
    })
  })
}
export function academic(w){
  w.copies=[];jinde(w);forecourt(w);gewu(w);wing(w,1);wing(w,-1);connections(w);stairwell(w);north(w);bell(w);offices(w);laboratory(w)
  doorBlank(w)
  schoolDoorBlank(w)
  w.expand=model=>{
    installDoors(w,model)
    installSchoolDoors(w,model)
    mountClassScreen(model)
    for(let {name,floors,title,ground} of w.copies){
      let source=model.children.find(el=>el.name===name)
      model.remove(source)
      for(let j of floors){
        let group=source.clone();group.position.y=(j-1)*F+(ground&&j===1?.069:0)
        group.name=name+' · '+(ground?j:j+1)+'F';group.userData.row=j;model.add(group)
      }
    }
  }
}

