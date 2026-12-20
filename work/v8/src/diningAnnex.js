import {campusStore} from './campusStore.js'
import {annexTables,doorBays} from './diningPlan.js'
import {newsScreen} from './canteenNews.js'
import * as T from 'three'

const H=Math.PI/2,ivory='#fbf6eb',cream='#f3e5ce',pink='#efcbb5',trim='#413931',steel='#b8c1c3'
const glazing='食堂 · 透明玻璃',tile='食堂 · 灰麻地砖',pane=new T.PlaneGeometry()
const tools=w=>({
  b:(x,y,z,d,h,t,c,m='plain')=>w.box(x,y,z,d,h,t,c,0,m),
  wall:(x,y,z,d,h,t,c=cream,m='tiles')=>w.wall(x,y,z,d,h,t,c,0,m),
  pipe:(a,b,c,x,y,z,r=.022,col=steel)=>w.beam(a,b,c,x,y,z,r,col,8,'metal')
})
// Aluminium doors stand open. Posts and handles stay outside the walking line.
export function openDoor(w,width=2.1){
  const {b,wall,pipe}=tools(w)
  wall(0,3.15,0,width,1.16,.212,ivory)
  b(0,2.589,0,width,.097,.226,trim)
  b(0,.076,0,width,.019,.292,'#a3998d','granite')
  for(let s of [-1,1]){
    const x=s*(width*.5-.09),a=width*.5-.108
    wall(x,1.31,0,.099,2.55,.227,trim,'metal')
    const u=x-s*.099
    wall(u,1.3,a*.5,.055,2.46,a,'#82a0a4',glazing)
    for(let z of [.045,a-.034])b(u,1.3,z,.092,2.46,.071,steel,'metal')
    for(let y of [.143,1.042,2.493])b(u,y,a*.5,.094,.111,a,steel,'metal')
    for(let y of [.882,1.249])pipe(u,y,a-.15,u-s*.118,y,a-.15)
    pipe(u-s*.118,.882,a-.15,u-s*.118,1.249,a-.15)
  }
}
function sinkRow(w){
  const {b,wall,pipe}=tools(w)
  w.at(-6.13,28.33,H,()=>{
    wall(0,.406,.34,6.81,.682,.625,'#d7d2bc')
    b(0,.544,.38,6.767,.156,.6,'#747e7c','granite')
    b(0,.625,.38,6.58,.016,.538,'#515f67','metal')
    for(let z of [.055,.713])b(0,.751,z,6.81,.308,.082,steel,'brushed')
    for(let x of [-3.359,3.359])b(x,.761,.38,.085,.281,.705,steel,'metal')
    b(0,.904,.712,6.83,.045,.104,'#d7deda','metal')
    b(0,1.23,.061,6.842,.774,.088,'#ebece4','ceramic')
    pipe(-3.42,1.097,.159,3.42,1.097,.159,.032)
    for(let j=-4;j<=4;j++){
      const x=j*.728
      w.cyl(x,.64,.38,.064,.064,.011,'#2c3234',10)
      pipe(x,1.095,.172,x,1.17,.194,.033)
      pipe(x,1.17,.194,x,1.17,.439,.029)
      pipe(x,1.17,.439,x,1.113,.439,.033)
      pipe(x,1.174,.203,x+.071,1.24,.214,.014)
      if(j%3===0){
        b(x,1.695,.148,.202,.323,.136,ivory)
        b(x,1.677,.224,.134,.157,.034,'#439385')
        b(x,1.51,.148,.128,.063,.079,'#505861')
      }
    }
    for(let x of [-2.31,0,2.31]){
      b(x,2.074,.018,2.225,.62,.077,'#dfe5d1')
      w.sign(x<0?'节 约 用 水':x>0?'饭 前 洗 手':'七 步 洗 手 法',x,2.259,.065,1.04,.136,'#1d7065')
      for(let k=-3;k<=3;k++){
        pipe(x+.288*k,1.998,.059,x+.288*k,1.998,.08,.106,'#79b5ad')
        w.sign('内外夹弓大立腕'[k+3],x+.288*k,1.995,.092,.131,.136,ivory)
      }
    }
    b(0,.069,1,6.92,.012,.183,'#686962','metal')
    for(let i=-55;i<=55;i++)b(.062*i,.078,1,.032,.011,.167,steel,'metal')
    b(0,2.659,.581,7.018,.073,1.483,'#91b0ad',glazing)
    for(let x of [-3.436,0,3.436]){
      pipe(x,2.601,0,x,2.601,1.264,.037)
      pipe(x,2.319,0,x,2.601,.828)
    }
    b(0,2.601,1.264,7.08,.059,.056,steel,'metal')
  })
}
function notices(w){
  const {b}=tools(w)
  b(0,1.893,0,5.884,1.872,.116,pink,'tiles')
  for(let i=-2;i<=2;i++){
    const x=i*1.127
    if(i===2){
      for(let y of [1.55,2.31]){
        b(x,y,.071,.917,.623,.072,'#72462e','oak')
        b(x,y,.111,.861,.559,.028,'#ecc67f','brushed')
        w.sign(y<2?'食品安全管理':'文明餐厅',x,y,.136,.709,.116,'#744621')
      }
      continue
    }
    b(x,1.935,.069,1.079,1.5,.051,'#c6e5ec')
    w.sign(['食品安全公示栏','一周食谱','营养与健康','文明就餐'][i+2],x,2.574,.101,1.05,.167,'#f8fffe','#12618e')
    for(const k of [-1,1])for(const j of [-1,1]){
      const X=x+j*.25,Y=1.862+k*.295
      b(X,Y,.103,.456,.546,.012,ivory)
      b(X,Y+.167,.117,.313,.045,.011,k===1?'#297ea6':'#a74436')
      for(let t=0;t<6;t++)b(X,Y+.097-t*.05,.117,.363-t%3*.044,.014,.009,'#778389')
    }
  }
}
function recycling(w){
  const {b,pipe,wall}=tools(w)
  w.at(-20.27,22.15,H,()=>{
    for(let [i,x] of [-2.56,-1.29,0,1.29,2.56].entries()){
      const c=['#237364','#236d5a','#316e65','#285177','#606565'][i]
      wall(x,.574,0,1.06,.99,.751,c,'plain')
      b(x,1.067,0,1.157,.096,.845,steel,'brushed')
      b(x,1.12,0,.932,.023,.614,'#252e2e')
      for(const s of [-1,1]){
        b(x+.512*s,1.132,0,.059,.068,.833,steel,'metal')
        w.at(x+s*.412,-.316,H,()=>pipe(0,.146,0,0,.146,.092,.104,'#323639'))
      }
      b(x,1.12,.378,1.033,.057,.062,steel,'metal')
      b(x,1.344,-.414,1.14,.521,.073,c)
      w.sign(['剩饭剩菜','剩饭剩菜','剩菜汤水','餐具回收','其他垃圾'][i],x,1.381,-.366,1.012,.186,ivory)
      w.sign(i<3?'厨余垃圾':i===3?'回收':'其他垃圾',x,.658,.385,.727,.193,ivory)
    }
    wall(-4.16,.553,0,1.63,1,.806,steel,'brushed')
    for(let i=0;i<5;i++)b(-4.16,1.096+.048*i,0,1.023,.033,.611,ivory)
  })
}
function interior(w,cx,cz,width,depth,kit){
  const {b}=tools(w)
  b(cx,.05,cz,width,.038,depth,'#eeeae7',tile)
  b(cx,3.713,cz,width,.146,depth,'#524537')
  b(cx,3.83,cz,width+.4,.166,depth+.23,'#eee7da')
  const n=Math.floor(width/.176)
  for(let i=0;i<n;i++)b(cx+width*((i+.5)/n-.5),3.587,cz,.087,.133,depth,i%4?'#d3c0a5':'#c6b292','oak')
  for(let i=-1;i<=1;i++)for(let j=0;j<Math.round(depth/3.6);j++){
    const x=cx+i*width*.306,z=cz-depth/2+(j+.5)*depth/Math.round(depth/3.6)
    if(i===0&&j%2===0)kit.suspended(w,x,z)
    else{
      b(x,3.46,z,.202,.113,1.754,'#cccdce')
      b(x,3.395,z,.172,.029,1.711,'#fffbee','light')
    }
  }
}
function sideHall(w,kit){
  const {wall,b,pipe}=tools(w)
  interior(w,-16.325,22.76,20.07,18.52,kit)
  wall(-6.3,1.902,22.72,.237,3.682,18.59,pink)
  wall(-16.325,1.892,31.943,20.04,3.664,.214,ivory)
  for(let z of [13.5,31.825])for(let u of [-21.61,-11.01])newsScreen(w,u,z,z<20?0:Math.PI)
  for(const a of [0,Math.PI])w.at(-16.32,a===0?13.56:31.785,a,()=>{
    b(0,.658,0,19.865,1.191,.064,'#ebdebd','ceramic')
    b(0,1.301,.026,19.865,.081,.042,'#cbbe9e')
    for(let u of [-8,0,8])kit.fan(w,u,.051,0)
  })
  for(let v of [17.2,21.3,24.65,29.2])kit.fan(w,-6.419,v,-H)
  for(let v of doorBays)w.at(-26.35,v,-H,()=>openDoor(w,2.08))
  let start=13.5
  for(const v of [...doorBays,33.04]){
    const end=v-1.04
    if(end>start)wall(-26.35,1.884,(start+end)/2,.223,3.67,end-start,pink)
    start=v+1.04
  }
  w.at(-26.467,22.72,-H,()=>notices(w))
  w.at(-26.22,22.72,H,()=>notices(w))

  w.at(-10,0,0,()=>{
  // Open edge of the return corridor. Beams carry a light corrugated roof.
  b(-18.716,.044,22.745,4.732,.05,18.51,'#e5d9c9','stone')
  b(-18.744,3.728,22.8,5.186,.108,18.9,'#f8f8ed','metal')
  for(let i=0;i<28;i++)b(-21.252+i*.182,3.658,22.75,.043,.061,18.71,'#ddd9ca','metal')
  for(let z of [13.535,18.93,24.35,29.72,32.04]){
    b(-18.739,3.502,z,5.252,.221,.104,'#79898a','metal')
    wall(-20.862,1.797,z,.114,3.474,.124,'#abb4b4','metal')
    b(-20.86,.204,z,.29,.289,.229,'#ad9b8c','granite')
    pipe(-20.862,2.86,z,-20.026,3.425,z,.052)
  }
  for(let z of [16.22,21.67,27.11,30.88]){
    b(-17.041,3.556,z,.17,.077,1.51,'#fffce4','light')
    if(z<30)kit.ceilingFan(w,-18.652,z)
  }
  recycling(w)
  // A small square dining room at the far end has two clear cross-aisles.
  interior(w,-17,36,8,8,kit)
  wall(-20.21,1.884,32,1.58,3.67,.218)
  wall(-15.41,1.884,32,4.82,3.67,.213)
  w.at(-18.62,32,Math.PI,()=>openDoor(w,1.6))
  w.at(-20.89,36,H,()=>kit.windowBay(w,7.88))
  w.at(-16.97,39.89,Math.PI,()=>kit.windowBay(w,7.74))
  for(let v of [33.385,38.615])wall(-13.079,1.884,v,.212,3.67,2.77,ivory)
  w.at(-13.079,36,H,()=>openDoor(w,2.46))
  w.at(-13.203,33.675,-H,()=>kit.fan(w,0,0,0))
  })
  // Lawn and low edging stop short of the covered walkway.
  b(-32.91,.036,26.427,3.54,.055,27.57,'#83a44d','grass')
  b(-31.115,.069,26.435,.105,.086,27.601,'#b5a78a','granite')
  for(let [x,z] of [[-33,17],[-33.4,24.4],[-33,30],[-33,37.1],[30.27,13.5],[30.27,-11.21],[1.68,42.5]]){
    w.cyl(x,2.31,z,.102,.191,4.54,'#685643',9)
    w.hit(x,2,z,.33,4,.33)
    for(let j=0;j<11;j++){
      const u=x+Math.sin(j*2.4)*1.53,v=z+Math.cos(j*2.4)*1.52,h=4.25+w.rand()*1.95
      pipe(x,2.36,z,u,h,v,.062,'#615748')
      w.bush(u,h,v,1.73,1.58,1.68,['#427347','#699048','#3d6840','#89a555'][j%4])
    }
    w.bush(x,6.22,z,2.05,1.63,2.11,'#779844')
  }
}
function terrace(w,x,z,width,depth){
  const {b}=tools(w)
  b(x,.039,z,width,.06,depth,'#c9bda8','stone')
  for(let s of [-1,1]){
    b(x+s*(width/2-.26),.071,z,.097,.009,depth,'#966258','granite')
    b(x,.071,z+s*(depth/2-.27),width,.009,.09,'#966258','granite')
  }
}
export function diningAnnex(w,kit){
  const parent=w.name,seed=w.seed,{b,pipe}=tools(w)
  w.group('师生食堂 · 大餐厅与回收走廊')
  sideHall(w,kit)
  w.group('师生食堂 · 盥洗与小卖部')
  sinkRow(w);campusStore(w)
  w.group('师生食堂 · 露天就餐')
  terrace(w,-12.7,38.86,20.48,13.71)
  terrace(w,26,-.042,9.97,27.002)
  b(26,.054,12.446,9.98,.035,1.983,'#d8c9b6','granite')
  for(let v of [-10.82,-6.88,-2.84,1.32,5.44,9.55]){
    b(30.75,.238,v,.533,.41,3.93,'#b59b7e','granite')
    for(let k=0;k<10;k++)w.bush(30.75,.552+w.rand()*.155,v-1.741+k*.387,.306,.311,.361,k%3?'#628142':'#9a704f')
  }
  // Umbrellas shade individual tables; the two courts remain open to the sky.
  for(const [i,[u,v]] of annexTables.entries()){
    kit.station(w,u,v)
    if(i%4===1)kit.tray(w,u+.192,v+.367,H,true)
    if(i===4||i===6||i>=7&&(i%5===2||i%5===4)){
      pipe(u,.867,v,u,2.711,v,.031,'#a7a19b')
      w.cyl(u,2.532,v,.135,1.465,.529,i%2?'#608c84':'#c17b50',10)
      w.cyl(u,2.249,v,1.466,1.472,.066,ivory,10)
      for(let j=0;j<10;j++)pipe(u,2.031,v,u+1.421*Math.cos(.62832*j),2.221,v+1.421*Math.sin(.62832*j),.014)
      w.cyl(u,2.821,v,.057,.081,.087,ivory,10)
    }
  }
  w.group(parent);w.seed=seed
}
