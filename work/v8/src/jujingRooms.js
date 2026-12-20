import {panel} from './rounded.js'

export function coffee(w){jujingRoom(w,1)}

// Dezheng 408 and the separate student-run garden kiosk (school photos
// 2835 and 4805). The kiosk's folding frontage faces local +Z.
export function jujingRoom(w,level){
  const coffee=level===1,cream='#fff1d9',brown='#72432b',honey='#bf8150',ink='#372d2c',gold='#d39c56'
  const b=(x,y,z,a,h,d,c,m='plain')=>w.box(x,y,z,a,h,d,c,0,m)
  const wall=(x,y,z,a,h,d,c,m='plain')=>w.wall(x,y,z,a,h,d,c,0,m)
  const light=(x,y,z,a,h,d)=>b(x,y,z,a,h,d,'#fff2cc','light')
  const sides=[-1,1]
  w.group(coffee?'聚菁园 · 聚菁咖啡屋':'德政楼 · 408 贵宾会面室')
  if(coffee){
    wall(0,0,0,8,.12,4,'#d6bea0','floor')
    wall(0,1.5,-1.913,8,3,.17,cream)
    b(0,2.98,0,8,.37,4,'#ea724a')
    b(0,2.783,.12,7.65,.07,3.81,cream)
    b(-.134,2.697,2.038,7.672,.31,.289,honey,'oak')
    for(const s of sides){
      wall(3.901*s,1.454,0,.198,2.82,4,'#e4764b')
      wall(3.692*s,1.337,1.976,.539,2.674,.33,honey,'oak')
      for(let j=-1;j<=1;j++)light(j*2.28,2.74,s*.832,.65,.044,.326)
      for(let i=0;i<5;i++){
        const x=s*(3.39-.107*i)
        wall(x,1.29,1.566,.071,2.46,.902,ink)
        b(x,1.28,2.027,.041,2.27,.024,'#809199','glass')
      }
    }
    wall(-.388,.518,.883,5.082,.916,.773,'#b57246','oak')
    b(-.388,1.01,.883,5.22,.076,.869,cream,'stone')
    wall(.21,.494,-1.493,6.78,.865,.62,brown,'oak')
    b(.21,.949,-1.493,6.78,.06,.675,cream)
    b(0,1.932,-1.789,2.75,.654,.085,'#654439','oak')
    w.sign('聚菁咖啡屋',0,1.93,-1.737,2.095,.418,cream)
    b(-2.064,1.409,.864,.917,.709,.571,ink)
    b(-2.064,1.518,1.112,.956,.407,.152,'#adb3ac','brushed')
    for(const s of sides){
      b(2.7*s,1.629,-1.63,1.7,.07,.373,honey,'oak')
      for(let j=-2;j<=2;j++)w.cyl(2.7*s+j*.269,1.771,-1.64,.083,.082,.211,j%2?cream:ink,9)
    }
    for(let i=0;i<3;i++){
      const y=1.13+i*.194,r=.234-i*.044
      w.cyl(.47,y,.954,r,r,.026,gold,16,'brushed')
      for(let j=0;j<5;j++){
        const x=.47+.655*r*Math.sin(1.257*j),z=.954+.655*r*Math.cos(1.257*j)
        w.cyl(x,y+.044,z,.053,.038,.064,'#8d4729',8)
        w.cyl(x,y+.09,z,.018,.051,.037,cream,8)
      }
    }
    w.cyl(.47,1.34,.954,.012,.012,.584,gold,8)
    for(const s of sides){
      const x=s*2.26
      w.cyl(x,.787,3.691,.568,.56,.064,honey,20,'oak')
      w.cyl(x,.404,3.691,.067,.098,.709,ink,8)
      w.hit(x,.455,3.691,2.302,.91,1.03)
      for(const k of sides)w.at(x+k*.898,3.691,-k*Math.PI/2,()=>{
        for(const t of sides){
          b(t*.23,.509,-.21,.028,.938,.028,ink)
          b(t*.23,.278,.21,.028,.49,.028,ink)
        }
        for(let i=0;i<4;i++)b(0,.51,.113*i-.17,.492,.048,.098,honey,'oak')
        for(let i=0;i<3;i++)b(0,.932-i*.109,-.212,.492,.093,.04,honey,'oak')
      })
    }
    return
  }
  wall(0,-.015,0,18,.15,11.2,'#d4b79e','floor')
  b(0,.069,0,15.46,.018,8.32,'#a82732','runner')
  wall(-1.85,1.81,-5.52,14.3,3.5,.16,cream)
  wall(8.15,1.81,-5.52,1.7,3.5,.16,cream)
  wall(6.3,2.966,-5.52,2,1.19,.16,cream)
  b(6.3,2.372,-5.49,2.223,.149,.209,brown,'oak')
  b(0,.49,5.51,17.8,.86,.17,cream)
  b(0,3.218,5.51,17.8,.68,.17,cream)
  b(0,3.537,0,17.9,.062,11,cream)
  for(const s of sides){
    wall(s*8.92,1.81,0,.16,3.5,11.2,cream)
    wall(6.3+s*1.043,1.216,-5.004,.092,2.312,1,brown,'oak')
    b(6.3+s*.971,1.133,-4.645,.064,.168,.058,gold,'brushed')
    b(0,3.364,4.293*s,17.68,.328,2.327,cream)
    light(0,3.433,3.119*s,17.61,.071,.031)
    for(let i=-3;i<=3;i++){
      const x=i*2.367
      w.cyl(x,3.191,s*3.725,.096,.096,.023,'#fff2db',10,'light')
      if(i<2||s>0){
        b(x,1.601,5.339*s,.453,3.09,.191,honey,'oak')
        for(const k of sides){
          w.beam(x,2.12,s*5.181,x+k*.176,2.23,s*5.029,.019,gold,6,'brushed')
          w.cyl(x+k*.176,2.333,s*5.029,.081,.142,.19,'#fff4d3',10,'light')
          for(let j=0;j<4;j++)b(x+k*(.291+j*.116),1.655,s*(5.279+.068*(j%2)),.127,3.055,.182,j%2?'#c6a783':'#dfc9ac')
        }
      }
    }
    for(let i=-3;i<=3;i++){
      if(s===-1&&i===3)continue // leave the open door and approach clear
      const x=i*1.871,z=s*3.346
      w.hit(x,.619,z,1.394,1.1,1.028)
      panel(w,x,.359,z,1.341,.441,.981,'#ae6d42',.16,'plain')
      panel(w,x,.544,z-s*.12,1.048,.195,.791,'#d59861',.119,'plain')
      panel(w,x,.836,z+s*.345,1.197,.813,.278,'#cc8e59',.132,'plain')
      for(const k of sides)panel(w,x+.568*k,.635,z,.238,.416,.979,'#c78752',.104,'plain')
      if(i<3){
        wall(x+.937,.35,z,.498,.539,.787,brown,'oak')
        b(x+.937,.643,z,.507,.051,.794,ink,'oak')
        w.cyl(x+.937,.738,z,.058,.053,.142,cream,9)
      }
    }
  }
  for(let i=-5;i<=5;i++)for(let j=-1;j<=1;j++)
    b(i*1.27,3.457,j*1.18,1.243,.145,1.155,'#c99162','oak')
  b(-8.734,1.854,0,.115,1.954,4.417,brown,'oak')
  b(-8.658,1.854,0,.057,1.807,4.267,'#f7e4c3')
  // Stylised ink landscape inside the long frame.
  for(let i=0;i<21;i++){
    const z=(i-10)*.19,h=.736+.256*Math.sin(i*.62)+.188*Math.cos(i*1.18)
    w.tilt(-8.612,1.267+h*.5,z,.032,h,.284,'#9dada1',-.161)
    w.tilt(-8.593,1.206+h*.289,z,.03,h*.51,.33,'#57716c',.313)
  }
  wall(-8.013,.477,0,.777,.813,3.633,brown,'oak')
  b(-8.013,.903,0,.814,.048,3.697,ink,'oak')
}
