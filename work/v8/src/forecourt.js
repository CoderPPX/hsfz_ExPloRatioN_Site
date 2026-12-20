// Observations from open day and the first-semester album. Local +Z points toward the front gate.
import {kapoks} from './kapok.js'
const {sin,cos,PI}=Math
export function forecourt(w){
  kapoks(w)
  const stone='#754c43',warm='#ffda81',cream='#efe2cf',rail='#5c6a6c'
  w.group('进德楼 · 门廊及云纹水景')
  w.box(0,3.65,52.31,13.4,.55,3.91,stone,0,'granite')
  w.box(0,3.344,52.32,13.23,.08,3.65,'#e7decc',0,'tiles')
  w.box(0,3.94,52.31,13.46,.07,3.94,'#46332f')
  w.box(0,3.9,54.345,3.51,1.035,.189,'#37211e',0,'wood')
  w.sign('进 德 楼',0,3.923,54.445,3.16,.925,warm)
  for(let s of [-1,1]){
    w.cyl(s*3.46,1.697,52.49,.398,.45,3.32,'#532d28',28,'granite')
    w.cyl(s*3.46,.153,52.49,.47,.5,.205,'#4f3930',24)
    w.box(2.16*s,3.295,53.3,.94,.036,.34,'#fff4cb',0,'light')
    for(let i=0;i<4;i++){
      let x=s*(4.134+i*.713)
      w.wall(x,1.66,51.15,.706,3.19,.077,i%2?'#66898e':'#476167',0,'glass')
      w.box(x-.33,1.66,51.21,.044,3.19,.082,rail)
      w.box(x,2.51,51.21,.71,.047,.082,rail)
    }
    // Stepped planters. Stacked foliage follows the trimmed silhouette of the trees beside the canopy.
    for(let i=0;i<2;i++){
      const x=s*(5.18+2.99*i),z=52.16+i*2.48
      w.wall(x,.389,z,2.08,.651,1.46,'#a4947f',0,'granite')
      w.box(x,.721,z,2.19,.09,1.55,'#e8dbc3',0,'stone')
      w.box(x,.774,z,2.01,.04,1.36,'#3c4330')
      if(i===0){
        w.beam(x,.78,z,x+.13,2.27,z,.095,'#543326')
        for(let j=0;j<4;j++)w.ball(x+sin(j*3.91)*.24,1.21+j*.39,z,.99-.118*j,.368,.671-.06*j,['#254e33','#497833','#365d30','#598444'][j])
      }else for(let j=0;j<11;j++){
        let a=x+.82*cos(j*2.4),b=z+.45*sin(j*2.4)
        w.ball(a,.935,b,.32,.209,.296,'#698739')
        w.ball(a,1.088,b,.098,.081,.09,j%2?'#ff929d':'#d24546')
      }
    }
  }
  w.box(0,.050,58.79,20,.016,14.71,'#948c83',0,'stone')
  for(let k=-16;k<=16;k++)w.box(k*.604,.062,58.79,.052,.006,14.72,'#f6f0e5')
  w.at(0,60.55,0,()=>{
    w.box(0,.105,0,6.41,.13,6.52,'#312f2d',0,'granite')
    w.box(0,.176,0,6.23,.042,6.36,'#293f3f',0,'water')
    for(let i=-3;i<=3;i++){
      w.box(0,.198,i*.88,6.23,.004,.012,'#9c9a84')
      w.box(i*.88,.197,0,.012,.004,6.36,'#9c9a84')
    }
    w.cyl(0,.319,0,2.65,2.38,.28,'#9f8e80',72,'granite')
    w.cyl(0,.514,0,2.426,2.656,.187,'#aa998d',72,'granite')
    w.cyl(0,.63,0,2.39,2.426,.063,'#65554d',72,'water')
    w.cyl(0,.666,0,.65,.68,.027,'#473e3b',42,'metal')
    for(let i=0;i<21;i++)w.at(0,0,i*2*PI/21,()=>{
      let t=sin(i*3.65)*.038,col=['#f0d8c4','#d0c0b6','#ddd6cc','#c5afa5'][i%4]
      w.ball(0,.421+t,2.641,.258,.14,.112,col,'granite')
      for(let s of [-1,1])w.ball(.206*s,.382+t,2.599,.196,.088,.104,col,'granite')
      w.ball(0,.42+t,2.742,.072,.059,.031,'#938273')
      w.ball(0,.431+t,2.764,.042,.035,.028,cream)
      w.beam(.18,.319+t,2.681,.491,.379,2.64,.031,col,7)
    })
    w.hit(0,.341,0,6.32,.62,6.46)
  })
  w.group('聚清园 · 锦鲤')
  // Low relief fish just under the visual surface of the water, with alternating scale patches.
  for(let s of [-1,1])for(let j=0;j<13;j++){
    const x=s*(5.55+1.51*sin(2.394*j)),z=2.96*cos(1.736*j)
    w.at(x,z,s*j*1.62+.76,()=>{
      const col=j%3?'#e87b32':'#dcd2b0',spot=j%3?'#f9c88e':'#dc5c27'
      w.ball(0,.091,0,.066,.021,.204,col)
      for(let a of [-1,1]){
        w.at(a*.027,-.206,-a*.58,()=>w.ball(0,.093,0,.026,.009,.081,spot))
        w.ball(a*.07,.095,.054,.044,.008,.048,spot)
        w.ball(a*.036,.105,.132,.009,.008,.009,'#271d21')
      }
      w.ball(0,.107,.059,.052,.011,.069,spot)
      w.ball(.011,.106,-.058,.033,.008,.052,spot)
    })
  }

  w.group('进德楼 · 前坪信息屏')
  w.wall(-5.36,1.14,58.36,.58,2.18,.58,'#828789',0,'metal')
  w.box(-5.36,2.61,58.36,3.91,2.41,.29,'#969995',0,'brushed')
  w.box(-5.36,2.61,58.522,3.73,2.26,.07,'#b71a28',0,'light')
  w.sign('华南师范大学附属中学',-5.36,2.943,58.57,3.46,.42,'#fff4d4')
  w.sign('进德修业   格物致知',-5.36,2.405,58.57,2.97,.357,'#fff2cd')
  for(let j=0;j<24;j++)w.box(-5.36,1.54+j*.092,58.558,3.67,.008,.006,'#8e1726')
  w.hit(-5.36,2.61,58.36,3.94,2.48,.34)
  w.group('东校道 · 林下展廊')
  // Approximate placement for the tree-lined walkway shown in the school diary.
  const topics=['木棉 · 春','紫荆 · 花','白兰 · 夏','荷塘 · 影','榕荫 · 秋','红叶 · 冬']
  for(let side of [-1,1])for(let j=0;j<6;j++)w.at(56+4.1*side,-17+j*5,-side*PI/2,()=>{
    w.box(0,.152,0,4.87,.26,.71,'#b4afa7',0,'tiles')
    w.box(0,.338,0,4.77,.236,.566,'#64854a')
    w.hit(0,1,0,4.8,2,.71)
    w.box(0,1.456,0,4.75,1.58,.09,'#f3ecd6',0,'tiles')
    w.box(0,2.271,0,4.81,.081,.18,rail,0,'metal')
    w.box(0,2.218,.088,4.74,.044,.06,'#fff9e1',0,'light')
    for(let x of [-2.365,2.365])w.box(x,1.28,0,.063,2.26,.119,rail,0,'metal')
    const color=['#c2533e','#a1577c','#878a4e','#296f60','#525f39','#ae573d'][j]
    w.sign(topics[j],-1.54,1.69,.059,1.17,.408,color)
    w.sign('石牌 · 校园植物志',-1.54,1.228,.06,1.31,.209,rail)
    for(let k=0;k<4;k++){
      let x=-.359+k*.705
      w.box(x,1.5,.057,.657,1.07,.018,k%2?'#c1d3be':'#93b0a6')
      w.beam(x-.22,1.02,.091,x+.09,1.91,.091,.021,'#416540',6)
      for(let m=0;m<6;m++)w.ball(x+.057+.123*cos(m*PI/3),1.713+.134*sin(m*PI/3),.087,.091,.103,.022,color)
      w.ball(x+.06,1.715,.101,.086,.089,.027,'#f6cd69')
      w.ball(x-.133,1.31,.092,.138,.083,.03,'#50814a')
    }
  })
}
