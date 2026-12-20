import {southCourt} from './southCourt.js'
import {C,D,L,car,gallery,inLift,liftGlass,shaft} from './panoramic.js'
// Southeast and southwest junctions. +Z is south. One lift per corner.
const F=4.05,pi=Math.PI,cream='#ffefc4'
const floor=j=>j===0?.069:j*F
const segments=['bc','abdeg','abcdg','bcfg','acdfg','acdefg']
const dialX=i=>1.47+(i%2?.084:-.084),dialY=i=>.974+Math.floor(i/2)*.139

// The passenger faces the doors. Both cars have controls on the right.
function controls(w,cab,s) {
  const base='#161b1e',silver='#d2d1c3',dark='#3a393c'
  w.at((C+1.90)*s,L,-s*pi/2,()=>{
    const disk=(x,y,z,r,color,mat='metal')=>w.beam(x,y,z,x,y,z+.012,r,color,20,mat)
    w.box(1.47,1.572,.015,.542,2.79,.038,silver,0,'brushed')
    w.box(1.47,2.322,.046,.424,.84,.024,base,0,'glass')
    w.box(1.47,2.534,.061,.384,.278,.009,dark,0,'light')
    w.sign('1050 kg   14 人',1.47,2.224,.063,.386,.055,silver,'#323432')
    w.sign('F',1.365,2.53,.068,.068,.089,'#efbf90')
    // Safety notices are represented by the colour bands and simplified line work.
    for(let [y,h,title,bg,fg] of [[1.78,.208,'乘梯须知','#efece3','#46545b'],[1.60,.131,'电梯维保','#eed454','#387046'],[1.47,.105,'安全提示','#fffacb','#197265']]){
      w.box(1.47,y,.044,.409,h,.014,bg)
      w.sign(title,1.47,y+h*.5-.024,.055,.408,.044,'#fcfbf4',fg)
      for(let t=0;t<Math.floor((h-.044)/.027);t++)
        w.box(1.46-(t%3)*.021,y+h*.5-.064-t*.027,.053,.34-(t%3)*.042,.005,.002,fg)
    }
    disk(1.47,1.343,.042,.044,'#fbd978','light')
    disk(1.47,1.343,.055,.037,base)
    w.sign('!',1.47,1.343,.071,.058,.064,'#ffe989')
    for(let i=0;i<8;i++){
      const x=dialX(i),y=i<6?dialY(i):.757
      disk(x,y,.035,.057,'#797f78')
      disk(x,y,.047,.051,silver)
      disk(x,y,.061,.042,dark)
      w.sign(i<6?String(i+1):i===6?'◀ ▶':'▶ ◀',x,y,.076,.077,.079,'#fff6e3')
    }
    // Independent batches let the indicator change without rebuilding the car mesh.
    w.group(cab+' · 选层灯')
    disk(dialX(0),dialY(0),.048,.054,'#5cffd7','light')
    w.group(cab+' · 数码屏')
    for(let [id,x,y] of [['a',0,1],['b',1,.5],['c',1,-.5],['d',0,-1],['e',-1,-.5],['f',-1,.5],['g',0,0]]){
      w.box(1.54+x*.048,2.536+y*.091,.071,x?.016:.087,x?.074:.016,.008,segments[0].includes(id)?'#ffefd8':'#463f40',0,'light')
    }
    w.group(cab)
  })
  // A miniature illustration of the campus on the adjacent reader.
  w.at((C+1.41)*s,L+1.976*s,s>0?pi:0,()=>{
    w.box(0,1.514,.035,.343,.636,.079,silver,0,'brushed')
    w.box(0,1.514,.079,.332,.621,.019,base)
    w.box(0,1.524,.09,.282,.454,.009,'#96c6ed',0,'light')
    for(let i of [-1,1]) w.box(.125*i,1.787,.091,.037,.036,.009,silver)
    w.box(0,1.324,.096,.282,.056,.005,'#87ac51',0,'light')
    w.box(0,1.419,.097,.269,.139,.005,'#a43d3d',0,'light')
    for(let j=0;j<3;j++){
      w.box(0,1.368+.043*j,.101,.256,.024,.003,'#34516c',0,'light')
      for(let i=-4;i<=4;i++)w.box(.026*i,1.368+.043*j,.104,.005,.024,.002,'#f4f2df',0,'light')
    }
    w.sign('校园卡',0,1.246,.091,.158,.053,'#dbdcd9')
  })
}

function indicator(model,cab,s) {
  const lamp=model.getObjectByName(cab+' · 选层灯')
  const digit=model.getObjectByName(cab+' · 数码屏')
  const car=model.getObjectByName(cab)
  car.add(lamp,digit)
  const col=digit.children[0].geometry.attributes.color
  let previous=-1
  return (shown,selected)=>{
    lamp.position.z=s*(dialX(selected)-dialX(0))
    lamp.position.y=dialY(selected)-dialY(0)
    if(shown===previous)return
    previous=shown
    const stride=col.count/7
    for(let i=0;i<col.count;i++){
      const lit=segments[shown].includes('abcdefg'[Math.floor(i/stride)])
      col.setXYZ(i,lit?1:.06,lit?.87:.049,lit?.69:.052)
    }
    col.needsUpdate=true
  }
}
export function connections(w){
  w.lifts=[]
  liftGlass(w)
  w.group('进德楼 · 连廊')
  // The second-floor east end and the entire fifth floor have interiors.
  for(const j of [2,3,5])w.hit(0,j*F+2,44,64.1,4,8.89)
  w.hit(-8,F+2,44,48,4,8.89)
  w.hit(0,14,37.5,53.06,20,.26)
  for(let j=1;j<=5;j++){
    let Y=j*F
    w.hit(0,Y-.12,38.4,53.2,.25,2.5)
    w.box(0,Y+.009,38.58,53.12,.025,1.92,'#87b5bd',0,'stone')
    for(let i of [-20,0,20]){
      w.box(i,Y+3.46,38.79,1.75,.08,.27,'#fff4ba',0,'light')
    }
  }
  for(const s of [-1,1]){
    const name=s>0?'东南':'西南',a=s*pi/2
    const lobby=name+' · 连接厅'
    w.group(lobby)
    gallery(w,s)
    southCourt(w,s)
    shaft(w,s,name)
    const doorSets=[]
    for(let j=0;j<=5;j++){
      const Y=floor(j),doors=[]
      w.group(lobby)
      for(let i of [-1,1]){
        w.wall((D+.02)*s,Y+1.92,L+1.63*i,.28,3.85,1.15,'#a9b6af',0,'metal')
        w.box((D+.19)*s,Y+1.4,L+1.084*i,.1,2.8,.072,'#e1c791',0,'metal')
        const label=name+'电梯 · '+(j+1)+'层门 '+i
        w.group(label)
        w.box(D*s,Y+1.39,L+.528*i,.086,2.78,1.053,'#99adb0',0,'metal')
        w.box((D+.05)*s,Y+1.39,L+.044*i,.024,2.76,.023,'#43565a')
        w.box((D+.05)*s,Y+1.39,L+.968*i,.018,2.78,.048,'#bac6bf')
        doors.push(label)
        w.group(lobby)
      }
      w.box((D-.03)*s,Y+.006,L,.39,.012,2.16,'#bcc4bb',0,'brushed')
      for(let r of [-.054,.046])w.box((D+r)*s,Y+.014,L,.014,.003,2.107,'#374342')
      w.hit((D-.06)*s,Y+1.4,L,.256,2.8,2.19)
      const block=w.obstacles.at(-1)
      doorSets.push({doors,block})
      w.box((D+.01)*s,Y+3.29,L,.28,1.04,2.42,'#bbc0b6',0,'metal')
      w.sign((j+1)+'F',(D+.16)*s,Y+3.13,L,.59,.35,cream,'#173c44',a)
      w.box((D+.18)*s,Y+1.37,L+1.55,.08,.718,.32,'#cbd1c8',0,'brushed')
      w.box((D+.23)*s,Y+1.37,L+1.55,.035,.652,.257,'#253337')
      for(let b of [-1,1]){
        if((j===0&&b<0)||(j===5&&b>0))continue
        const y=Y+1.37+(j===0||j===5?0:b*.136)
        w.beam((D+.247)*s,y,L+1.55,(D+.272)*s,y,L+1.55,.089,'#a8b3ac',16,'metal')
        w.beam((D+.272)*s,y,L+1.55,(D+.282)*s,y,L+1.55,.076,'#344043',16)
        w.sign(b>0?'▲':'▼',(D+.284)*s,y,L+1.55,.129,.124,'#ffdb96','transparent',a)
      }
      w.box(34.55*s,Y+3.61,L,.58,.105,2.96,'#ffefd6',0,'light')
    }
    const cab=name+'电梯 · 轿厢'
    const drive=car(w,s,cab)
    controls(w,cab,s)
    w.lifts.push({s,name,cab,doorSets,drive})
  }
}
export function liftSystem(w,model,p,onBoard,notify){
  model.traverse(o=>{if(o.material===w.materials.liftGlass)o.castShadow=o.receiveShadow=false})
  const states=w.lifts.map(({s,name,cab,doorSets,drive})=>({
    s,name,cabin:model.getObjectByName(cab),drive:drive(model),level:0,openness:0,display:indicator(model,cab,s),
    doors:doorSets.map(({block,doors})=>({block,els:doors.map(d=>model.getObjectByName(d))})),
    inner:[-1,1].map(i=>model.getObjectByName(cab+' · 内门 '+i))
  }))
  let boarded=null,ride=null
  function update(dt){
    const A=Math.abs(p.x),Z=Math.abs(p.z-L)
    for(const l of states){
      const inside=l.s*p.x>0&&inLift(A,p.z)
      const close=inside||(l.s*p.x>0&&A>=C+1.84&&A<36.4&&Z<2.35)
      const current=clampFloor(p.y)
      if(!ride&&close&&l.level!==current&&(inside||l.openness===0)){
        l.level=current
      }
      if(!ride&&inside&&boarded!==l){boarded=l;p.x=l.s*C;p.z=L;onBoard(l.name)}
      if(!ride&&boarded===l&&!inside&&(A>D+.33||!close))boarded=null
      const open=close&&!ride&&l.level===current
      l.openness=Math.max(0,Math.min(1,l.openness+(open?1:-1)*dt*2.35))
      if(!ride||ride.l!==l||l.openness>0)l.drive(floor(l.level)-.069,l.openness>.993)
      for(let j=0;j<6;j++){
        let d=l.doors[j],amount=j===l.level?l.openness:0
        d.block.disabled=amount>.993
        for(let k=0;k<2;k++)d.els[k].position.z=(k?1:-1)*amount*1.048
      }
    }
    if(ride&&ride.l.openness===0){
      const {l,start,end,duration}=ride
      ride.time+=dt
      const f=Math.min(1,ride.time/duration)
      p.y=floor(start)+(floor(end)-floor(start))*(.5-.5*Math.cos(Math.PI*f))
      l.drive(p.y-.069)
      if(f===1){l.level=end;ride=null;notify(l.name+'电梯 · 已到达 '+(end+1)+'F')}
    }
    for(const l of states){
      for(let k=0;k<2;k++){
        l.inner[k].position.z=(k?1:-1)*l.openness*1.048
        l.inner[k].position.y=l.cabin.position.y
      }
      l.display(clampFloor(l.cabin.position.y+.069),ride?.l===l?ride.end:l.level)
    }
  }
  function go(fl){
    if(ride||!boarded)return
    const l=boarded,end=fl-1
    if(end===l.level)return
    ride={l,start:l.level,end,duration:.63+.49*Math.abs(end-l.level),time:0}
    p.x=l.s*C;p.z=L
    notify(l.name+'电梯 · 前往 '+fl+'F')
  }
  return {update,go,get riding(){return !!ride},get onboard(){return boarded},get name(){return boarded?.name}}
}
const clampFloor=y=>Math.max(0,Math.min(5,Math.round(y/F)))
