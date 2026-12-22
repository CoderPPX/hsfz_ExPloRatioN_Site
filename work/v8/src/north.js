import {rise} from './plan.js'
import {BufferGeometry, Float32BufferAttribute} from 'three'
import {roundWall} from './stairwell.js'

// A continuous porcelain shell, from the wall through the rolled rim into the bowl.
function porcelain(){
  const pos=[], uv=[], indices=[], n=20
  const rings=[
    [.227,.14,1.16,.011,.011],
    [.237,.14,1.155,.199,.377],
    [.232,.156,1.14,.233,.421],
    [.219,.176,1.12,.249,.435],
    [.198,.237,1.065,.246,.43],
    [.183,.254,1.05,.222,.396],
    [.167,.266,1.036,.131,.255],
    [.154,.294,1.018,.083,.114],
    [.115,.34,.976,.065,.078]]
  for(const [i,[r,b,t,near,far]] of rings.entries()){
    for(let k=0;k<n;k++){
      const corner=Math.floor(k/5), theta=corner*Math.PI/2+(k%5)*Math.PI/8
      const sz=corner<2?.046:Math.min(.124,r*.91), x=(corner===0||corner===3?1:-1)*(r-sz)+sz*Math.cos(theta)
      const y=(corner<2?t-sz:b+sz)+sz*Math.sin(theta)
      pos.push(x,y,near+(far-near)*(t-y)/(t-b));uv.push(.5+x,y)
      let a=i*n+k, d=i*n+(k+1)%n
      if(i)indices.push(a-n,d-n,d,d,a,a-n)
      if(i===rings.length-1)indices.push(a,d,n*rings.length)
    }
  }
  pos.push(0,.65,.06);uv.push(.5,.65)
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}
const china=porcelain()
function washroom(w,y,s){
  const rim='#ebeee5',steel='#b6b6ad',seal='#474842',charcoal='#393d39'
  w.box(29*s,y+.014,-26.5,6.51,.022,8.54,'#656856',0,'granite')
  // The two rooms mirror each other. Local +Z points from the tiled end wall into the room.
  w.at(25.785*s,-26.06,s*Math.PI/2,()=>{
    w.box(0,y+1.01,0,4.99,2.02,.042,'#067996',0,'tiles')
    w.box(0,y+2.88,0,4.99,1.72,.043,'#faf7ee',0,'tiles')
    w.box(0,y+.074,.03,4.99,.1,.03,'#364641')
    w.hit(0,y+.87,.318,2.95,1.73,.62)
    for(let u of [-1,0,1]){
      const x=u*.986
      w.box(x,y+.124,.18,.372,.201,.29,'#d7dbd3')
      w.cyl(x,y+.129,.173,.196,.188,.202,'#d7dbd3',14)
      w.add(china,x,y,0,1,1,1,rim,0,'metal')
      w.box(x,y+1.037,.168,.32,.069,.11,'#c1c9b8')
      w.box(x,y+1.02,.226,.048,.008,.008,'#707977')
      w.cyl(x,y+.267,.272,.039,.039,.014,'#566165',10)
      w.cyl(x,y+1.22,.119,.016,.02,.135,steel,8,'metal')
      w.beam(x,y+1.282,.119,x,y+1.282,.02,.017,steel,8,'metal')
      w.box(x,y+1.455,.036,.171,.168,.031,'#a5a9a2',0,'brushed')
      w.box(x,y+1.455,.056,.125,.12,.011,'#858a84',0,'metal')
      w.box(x,y+1.453,.065,.043,.016,.009,'#242726')
    }
    for(let u of [-.493,.493]){
      w.box(u,y+1.047,.328,.04,1.34,.6,'#acbbb7')
      w.box(u,y+1.047,.63,.045,1.35,.029,seal)
      for(let h of [.51,1.59]) w.box(u,y+h,.052,.088,.053,.061,steel,0,'metal')
    }
    w.box(.31,y+2.729,.115,.591,.439,.186,'#cecbbf')
    w.beam(.31,y+2.73,.203,.31,y+2.73,.226,.185,'#827e74',18)
    for(let i=-4;i<=4;i++) w.box(.31,y+2.73+i*.034,.232,2*Math.sqrt(.031-i*i*.00116),.014,.021,rim)
  })
  // Low curb, suspended door leaves, indicator locks and the louvred clerestory.
  w.hit(29.05*s,y+1.16,-29.632,6.52,2.32,2.314)
  w.box(29.05*s,y+.078,-29.64,6.5,.13,2.3,'#aca591',0,'stone')
  w.box(29.05*s,y+2.39,-28.475,6.49,.072,.076,seal)
  w.box(29.05*s,y+2.64,-30.72,6.34,.89,.05,'#f8edcb',0,'light')
  for(let i=0;i<8;i++) w.tilt(29.05*s,y+2.25+i*.112,-30.682,6.27,.033,.107,'#b99d89',-.37)
  for(let k=0;k<=5;k++){
    const x=25.834+k*1.282
    w.box(x*s,y+1.318,-29.58,.035,2.125,2.22,'#b5b8b0')
    w.box(x*s,y+1.31,-28.481,.24,2.093,.057,'#bfc2b7')
    w.cyl(x*s,y+.206,-28.485,.027,.031,.161,steel,8,'metal')
    w.cyl(x*s,y+.162,-28.485,.051,.066,.032,steel,8,'metal')
    if(k===5)break
    w.box((x+.643)*s,y+1.269,-28.477,1.032,2.017,.037,'#b8bbb5')
    for(const t of [.125,1.156])w.box((x+t)*s,y+1.273,-28.445,.018,2.014,.017,seal)
    const p=(x+.235)*s
    w.beam(p,y+1.17,-28.462,p,y+1.17,-28.382,.036,steel,10,'metal')
    w.beam(p,y+1.17,-28.393,p,y+1.17,-28.36,.05,seal,10)
    w.beam((x+.087)*s,y+1.17,-28.461,(x+.087)*s,y+1.17,-28.431,.042,'#476e5a',10)
  }
  w.box(29.027*s,y+3.19,-26.489,6.48,.244,8.45,'#eeede6')
  w.hit(29.027*s,y+3.19,-26.489,6.48,.244,8.45)
  w.box(29.01*s,y+3.041,-24.05,6.42,.09,3.05,charcoal)
  for(let i=0;i<3;i++){
    const x=(26.987+i*2.009)*s
    w.box(x,y+3.031,-26.81,.655,.084,.656,'#61615a')
    w.box(x,y+2.985,-26.81,.575,.025,.577,'#fff8e5',0,'light')
  }
  w.box(29.042*s,y+2.999,-28.941,6.407,.033,.21,'#fff4d7',0,'light')
}

// Top landing: the blue cabinet, two rows of numbered doors, the circular
// opening and ceiling conduit are based on 44_1. This placement is an estimate.
function lockerEnd(w,x,y) {
  w.at(x,-33.738,0,()=>{
    w.wall(0,y+.521,.265,3.814,1.036,.479,'#283743')
    w.box(0,y+1.049,.26,3.853,.042,.519,'#e6e7de')
    w.box(0,y+1.034,.52,3.869,.047,.019,'#202930')
    for(let i=0;i<9;i++)for(let j=0;j<2;j++){
      const u=.419*(i-4),h=y+.785-.488*j
      w.box(u,h,.509,.407,.476,.035,['#1c5498','#2758a6','#25579f'][(i+j)%3])
      w.box(u+.142,h,.538,.041,.139,.033,'#182636')
      w.box(u+.142,h+.032,.556,.021,.016,.006,'#969b9d',0,'metal')
      w.sign(''+(i*2+j+1),u-.135,h+.189,.533,.095,.071,'#162f47','#a8cedf')
    }
    for(const h of [3.255,3.369]){
      w.beam(-2.127,y+h,.134,2.127,y+h,.134,.039,'#7e8483',8,'metal')
    }
    for(const u of [-1.513,1.513])w.box(u,y+3.463,.134,.043,.506,.116,'#787773')
    w.box(0,y+3.568,1.405,.425,.473,2.849,'#f1efe5')
  })
}

// North ends of both wings.
export function north(w){
  const F=4.05,fog='#eeeae0',iron='#74979a'
  for(const s of [-1,1]){
    const name=s>0?'东北':'西北'
    w.group(name+' · 走廊与卫生间')
    w.wall(25.64*s,12.1,-26.48,.27,24.2,8.97,fog,0,'tiles')
    w.wall(29.12*s,12.1,-22.11,7,24.2,.23,fog,0,'tiles')
    w.wall(29.12*s,12.1,-30.89,7,24.2,.21,fog,0,'tiles')
    w.wall(32.44*s,14,-32.43,.19,20.56,3.15,fog,0,'tiles')
    // Both flights now meet the corridor. The former stair footprint behind
    // them ends here, so close the exposed corridor edge all the way to the roof.
    w.wall(36.66*s,12.15,-30.612,.18,24.3,6.796,fog,0,'ceramic')
    // Leave grade open from both the garden passage and the north approach.
    // Leave the second floor open to the covered walk in front of the
    // tiered halls. The circular end windows begin on the third floor.
    w.hit(34.5*s,16.26,-33.86,4.32,16.04,.23)
    w.box(34.5*s,3.58,-33.86,4.36,.79,.42,fog,0,'ceramic')
    w.box(34.5*s,3.177,-33.86,4.32,.082,.473,'#bb986e')
    for(let t of [-1,1]){
      const x=s*(34.48+1.96*t)
      w.cyl(x,1.677,-33.76,.23,.233,3.32,'#e9d5ae',16,'reeds')
      w.cyl(x,.204,-33.76,.25,.25,.321,'#938b7f',16,'granite')
      w.hit(x,1.677,-33.76,.446,3.32,.446)
    }
    w.box(31.08*s,24.46,-26.47,11.59,.54,9.38,'#d6bca3',0,'tiles')
    w.box(34.51*s,24.46,-32.46,4.64,.54,3.46,'#d6bca3',0,'tiles')
    for(let j=0;j<6;j++){
      const y=j===0?.069:j*F+rise
      w.box(31.1*s,y-.15,-26.5,11.06,.3,9.018,'#c7dddb',0,'floor')
      w.hit(31.1*s,y-.15,-26.5,11.06,.3,9.03)
      w.box(34.46*s,y-.15,-32.514,4.36,.3,3.01,'#99bfbe',0,'floor')
      w.hit(34.46*s,y-.15,-32.48,4.36,.3,3.08)
      if(j){
        w.box(34.513*s,y+.008,-27.88,4.173,.017,11.765,'#acced4',0,'runner')
        if(j===1){
          for(let t of [-1,1]){
            w.wall(s*(34.5+t*1.715),5.488,-33.86,.89,3.546,.228,fog,0,'ceramic')
            w.box(s*(34.5+t*1.27),5.711,-33.86,.059,3.04,.254,'#a89477',0,'brushed')
          }
          w.wall(34.5*s,7.75,-33.86,4.32,.98,.228,fog,0,'ceramic')
          w.box(34.5*s,4.197,-33.942,2.53,.014,.18,'#888579',0,'granite')
        }else roundWall(w,34.5*s,-33.86,y,y+F,4.32,y+2.105,1.07)
        if(j===5)lockerEnd(w,34.5*s,y)
        else if(j!==1)w.box(34.5*s,y+.095,-33.739,4.154,.18,.061,'#75827d',0,'granite')
      }else{
        w.box(34.49*s,y+.004,-28.019,4.222,.012,12.043,'#fffef9',0,'terrazzo')
        w.box(34.5*s,y+.011,-33.932,4.177,.011,.215,'#8d9188',0,'granite')
      }
      for(const [x,z,d] of [[32.523,-22.84,1.595],[32.523,-28.32,5.281],[36.565,-30.523,6.593]]){
        w.box(x*s,y+.616,z,.043,1.214,d,'#add4de',0,'ceramic')
        w.box(x*s,y+.095,z,.059,.165,d,'#75827d',0,'granite')
        w.box(x*s,y+1.24,z,.049,.04,d,'#719a9f')
      }
      w.wall(32.41*s,y+1.9,-22.84,.2,3.8,1.61,fog,0,'tiles')
      w.wall(32.41*s,y+1.9,-28.32,.2,3.8,5.28,fog,0,'tiles')
      w.box(32.41*s,y+3.17,-24.65,.23,1.26,2.16,fog)
      w.box(34.48*s,y+3.484,-22.33,4.192,.512,.271,'#e8e9df',0,'ceramic')
      for(const z of [-25.78,-30.884]){
        w.box(34.52*s,y+3.687,z,.403,.221,2.043,'#d8e5dd')
        w.box(34.52*s,y+3.562,z,.361,.04,1.97,'#fffadb',0,'light')
      }
      washroom(w,y,s)
      w.wall(29*s,y+.47,-22.85,5.22,.91,1.07,'#c3c7b6',0,'mosaic')
      for(let k of [-1,0,1]){
        let x=(29+k*1.63)*s
        w.box(x,y+1.91,-22.28,1.4,1.46,.061,iron)
        w.box(x,y+1.91,-22.31,1.32,1.34,.037,'#d8e4e2',0,'mirror')
        w.box(x,y+.96,-22.92,1.14,.11,.69,'#f8fbf2')
        w.box(x,y+1.02,-22.92,.99,.02,.53,'#a1b8ba')
        w.beam(x,y+1,-22.59,x,y+1.26,-22.59,.04,iron)
        w.beam(x,y+1.26,-22.59,x,y+1.26,-22.88,.04,iron)
      }
      if(j>0){
        for(let k of [-1,1]){
          w.box(25.47*s,y+2.247,-26.45+2.12*k,.15,1.612,4.11,'#693833')
          for(let m=-5;m<=5;m++)w.box(25.355*s,y+2.247+.143*m,-26.45+2.12*k,.126,.068,4.11,'#8d4438')
        }
        for(let k of [-1,0,1])w.box(25.31*s,y+2.03,-26.45+4.25*k,.22,4.052,.27,'#e5c7aa',0,'reeds')
      }
    }
  }
}
