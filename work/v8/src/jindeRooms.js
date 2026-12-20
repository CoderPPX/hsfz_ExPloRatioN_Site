// Local Z increases toward the forecourt, entered at Z=-4.25 from the garden gallery.
// Each 16 m interior replaces four facade bays. Table and seat bounds are consolidated.
const P=Math.PI, white='#fbf8ef', steel='#b6c3c3', ink='#274050', oak='#dbb882', trim='#467a78', slate='#414a50'
const files=['#356895','#8b3437','#91b7bf','#36725f','#f4e0ac','#36475e']
function suite(w,Y,C,office,mechanics){
  const title=office?(C>0?'东侧':'西侧')+'教师办公室':'物理实验室'
  w.group('进德楼 · '+(Y<6?'2':'5')+'F · '+title+(office?'':mechanics?' · 力学':' · 电学'))
  const b=(x,y,z,W,H,D,c,m='plain',a=0)=>w.box(x,Y+y,z,W,H,D,c,a,m)
  const h=(x,y,z,W,H,D,a=0)=>w.hit(x,Y+y,z,W,H,D,a)
  const t=(x,y,z,r,H,c,n=10)=>w.cyl(x,y+Y,z,r,r,H,c,n)
  const label=(s,x,y,z,W,H,c=white,bg='transparent',a=0)=>w.sign(s,x,Y+y,z,W,H,c,bg,a)
  const rod=(x,y,z,X,U,Z,r,c)=>w.beam(x,Y+y,z,X,Y+U,Z,r,c,6)
  const clear=(x,y,z,W,H,c)=>b(x,y,z,W,H,.018,c,'jindeGlass')
  // A recessed strip of terrazzo, ceramic dado, continuous suspended ceiling.
  b(0,.025,0,15.96,.02,8.56,office?'#e9e0d2':'#c8d8d6','terrazzo')
  h(0,-.1,0,16,.24,8.62)
  b(0,3.645,0,16,.162,8.55,'#f2f2ea')
  for(let i=-7;i<=7;i++)b(i,3.561,0,.012,.008,8.46,'#c9cdcd')
  for(let i=-4;i<=4;i++)b(0,3.56,i,15.9,.008,.012,'#c9cdcd')
  for(const x of [-6,-3,0,3,6])for(const z of [-2.8,0,2.8]){
    b(x,3.533,z,1.34,.064,.43,steel)
    b(x,3.499,z,1.265,.011,.369,'#fff9e4','light')
  }
  for(const s of [-1,1]){
    if(s<0||C===24){
      b(s*7.931,1.94,0,.138,3.875,8.63,white,'tiles')
      h(s*7.931,1.94,0,.158,3.875,8.63)
    }
    b(s*7.842,.106,0,.045,.17,8.38,slate)
    for(const x of [s*5.94]){
      b(x,3.54,-1.42,.92,.068,.92,'#aeb5b2')
      b(x,3.5,-1.42,.771,.052,.771,'#757f80')
      b(x,3.461,-1.42,.674,.031,.674,white)
    }
  }
  // Four bays of south glazing line up with the orange external columns.
  h(0,1.91,4.233,16,3.8,.18)
  for(const s of [-1,1]){
    let z=s>0?4.237:-4.246
    b(0,3.434,z,15.91,.838,.176,white,'tiles')
    if(s>0)b(0,.447,z,15.96,.871,.18,'#efece2','tiles')
    else {
      for(let [x,W] of [[0,9.65],[-7.185,1.63],[7.185,1.63]]){
        b(x,1.83,z,W,3.62,.165,'#f2f1e7','tiles')
        h(x,1.83,z,W,3.64,.165)
        b(x,.109,z+.097,W,.171,.032,slate)
      }
    }
  }
  for(const x of [-6,-2,2,6]){
    clear(x,1.943,4.263,3.71,2.142,'#90bdd2')
    b(x,.882,4.22,3.88,.082,.354,'#ddd5c7','granite')
    for(const i of [-1.5,-.5,.5,1.5])b(x+i*1.214,1.918,4.247,.062,2.22,.123,ink)
    for(const y of [.945,2.542,3.016])b(x,y,4.237,3.73,.062,.141,ink)
    for(const d of [-1,1]){
      b(x+d*1.944,1.919,4.234,.163,2.231,.18,white,'tiles')
      // Pleated curtains drawn to alternating widths.
      for(let j=0;j<4;j++)b(x+d*(1.781-.094*j),1.93,4.019+.038*(j%2),.118,2.57,.096,j%2?'#a1b8cb':'#879eb3')
    }
    b(x,3.208,4.037,3.917,.138,.23,'#dee2df')
  }
  // Two open doors. Leaves are folded against the inner short ends of the partition.
  for(const s of [-1,1]){
    let x=s*5.6
    b(x,2.952,-4.246,1.562,.113,.19,ink)
    clear(x,2.771,-4.263,1.496,.468,'#83b9c8')
    for(const y of [2.516,3.028])b(x,y,-4.246,1.601,.088,.206,ink)
    for(const d of [-1,1])b(x+d*.74,1.511,-4.246,.093,3.006,.213,ink)
    b(x,.024,-4.24,1.421,.017,.312,steel,'brushed')
    const q=x+s*.697
    b(q,.537,-3.536,.08,1.027,1.368,'#915c39','oak')
    for(const z of [-4.176,-2.902])b(q,1.711,z,.08,1.491,.099,'#945e3c','oak')
    b(q,2.412,-3.533,.08,.102,1.367,'#865436')
    b(q,1.698,-3.531,.016,1.321,1.193,'#aacdd7','jindeGlass')
    rod(q-.109,1,-3.029,q+.109,1,-3.029,.033,steel)
    h(q,1.24,-3.536,.09,2.48,1.361)
  }
  function plant(x,z){
    w.cyl(x,Y+.256,z,.229,.17,.456,'#91614a')
    t(x,.487,z,.217,.03,'#534439')
    for(let j=0;j<8;j++){
      const a=2.4*j,X=x+.201*Math.sin(a),Z=z+.193*Math.cos(a),y=.814+.088*j
      rod(x,.47,z,X,y,Z,.012,'#6a7850')
      w.bush(X,y+Y,Z,.218,.109,.163,j%2?'#497947':'#70905a')
    }
  }
  if(office){
    // The low central partition runs parallel to the short walls. The western
    // three chairs face Zhizhi, while the eastern three face Xiuye.
    for(const g of [-1,0,1])w.at(g*4.55,0,P/2,()=>{
     for(const c of [-1,0,1]){
      const X=c*1.108
      b(X,.768,0,1.102,.064,1.526,oak,'oak')
      b(X,.733,0,1.099,.014,1.521,'#977656')
      b(X+.535,.935,0,.028,.396,1.452,steel)
      if(c===-1)b(X-.535,.935,0,.028,.396,1.452,steel)
      b(X,1.039,0,1.084,.488,.047,['#72999c','#809faa','#72999c'][g+1])
      b(X,1.296,0,1.107,.031,.06,steel)
      h(X,.665,0,1.108,1.27,1.53)
      for(const d of [-1,1])w.at(X,0,d===1?0:P,()=>{
        const variation=(g*7+c*3+d+Math.round(Y)+18)%6
        b(-.352,.427,.376,.324,.691,.676,'#d8d8d2')
        for(const v of [.239,.47,.651]){
          b(-.352,v,.719,.316,.165,.025,white)
          b(-.352,v+.038,.743,.111,.026,.029,steel)
        }
        b(.48,.413,.375,.059,.708,.721,'#e0e0dc')
        // Desk display, keyboard, books and file rack.
        b(-.027,.816,.232,.242,.026,.197,slate)
        b(-.024,.961,.195,.052,.292,.052,slate)
        b(-.024,1.103,.249,.534,.335,.037,'#263237')
        b(-.024,1.107,.271,.503,.298,.014,variation<3?'#376285':'#182635','glass')
        if(variation<3){
          b(-.012,1.106,.281,.307,.228,.006,'#d7e0e5')
          b(-.012,1.206,.286,.306,.026,.006,'#5a97b9')
          for(let i=0;i<4;i++)b(-.038,1.153-.033*i,.286,.196,.009,.007,'#829da4')
        }
        b(.026,.818,.59,.389,.027,.149,slate)
        b(.32,.814,.592,.067,.025,.101,slate)
        for(let i=0;i<3;i++){
          const H=.233+((variation+i)%3)*.042
          b(.305+.078*i,.804+H/2,.202,.071,H,.241,files[(variation+i)%6])
          b(.305+.078*i,.931,.326,.054,.138,.009,white)
        }
        for(let i=0;i<2+variation%3;i++){
          b(-.356+.005*d*i,.816+i*.032,.509,.248,.031,.287,files[5-i],'plain',.076*i)
          b(-.356+.005*d*i,.819+i*.032,.51,.233,.022,.291,white,'plain',.076*i)
        }
        t(-.389,.893,.169,.055,.18,files[variation],8)
        t(-.389,.982,.169,.058,.023,steel,8)
        // Rolling mesh chair with arched frame and five-spoke base.
        w.at(0,1.177,0,()=>{
          h(0,.535,.025,.606,1,.607)
          t(0,.293,0,.051,.392,ink)
          for(let i=0;i<5;i++)w.at(0,0,2*P*i/5,()=>{
            rod(0,.173,0,0,.094,.269,.026,slate)
            t(0,.081,.269,.042,.083,ink,6)
          })
          b(0,.487,0,.526,.113,.491,slate)
          b(0,.772,.249,.496,.543,.069,ink)
          b(0,.814,.251,.442,.384,.092,variation===2?'#903d48':'#435d69')
          for(let side of [-1,1]){
            b(side*.288,.574,.029,.035,.227,.038,slate)
            b(side*.288,.696,.055,.051,.042,.309,slate)
          }
        })
      })
     }
    })
    for(const s of [-1,1]){
      plant(s*7.167,3.291)
      h(s*7.167,.436,3.291,.427,.732,.427)
      // East cabinets now line the north partition alongside the printer.
      for(let j=-1;j<=1;j++)w.at(s<0?-7.556:-2.45+1.14*j,s<0?j*1.14:-3.835,s<0?P/2:0,()=>{
        b(0,1.102,0,1.119,2.118,.52,'#d4d6d4')
        h(0,1.102,0,1.119,2.118,.52)
        for(const d of [-1,1]){
          b(d*.268,.484,.262,.517,.779,.036,'#f3f2e9')
          b(d*.268,1.462,.273,.507,1.089,.025,'#50707c','glass')
          b(d*.052,.655,.303,.029,.185,.028,ink)
          for(const y of [1.26,1.625])b(d*.268,y,.299,.51,.023,.029,steel)
        }
      })
    }
    // Shift the entire teaching and notice board, including its feet and bounds,
    // against the short wall on the Zhizhi side. All four south bays stay clear.
    w.at(4,0,P/2,()=>{
      b(0,1.746,3.545,4.19,1.574,.117,steel,'metal')
      b(.761,1.746,3.478,2.592,1.476,.036,'#1d423b')
      b(-1.334,1.746,3.478,1.451,1.476,.036,'#687f81')
      b(.761,1.024,3.405,2.634,.034,.182,steel,'metal')
      h(0,1.283,3.539,4.2,2.525,.498)
      for(const s of [-1,1]){
        const x=s*1.789
        b(x,.537,3.54,.067,.924,.067,slate,'metal')
        b(x,.131,3.54,.068,.054,.56,slate,'metal')
        for(const z of [3.308,3.772])t(x,.08,z,.044,.087,ink,6)
        rod(x,.616,3.541,x-s*.328,.991,3.541,.018,steel)
      }
      label('本 周 工 作',.762,2.275,3.45,1.178,.238,'#f7dea1','transparent',P)
      b(.763,2.115,3.451,2.251,.009,.011,'#e6ebdc')
      for(let i=0;i<3;i++){
        const y=1.925-.306*i
        label(['周 一','周 三','周 五'][i],1.481,y,3.45,.45,.177,'#c2ded6','transparent',P)
        label(['集 体 备 课','公 开 课 研 讨','教 学 反 思'][i],.507,y,3.45,1.156,.177,'#edf0e1','transparent',P)
      }
      for(let i=0;i<3;i++)b(.622+i*.15,1.052,3.381,.098,.016,.017,[white,'#efb2ab','#e2cd89'][i])
      b(1.648,1.069,3.388,.143,.051,.075,'#c1a069')
      label('教 研 通 知',-1.335,2.265,3.45,.981,.189,white,'transparent',P)
      for(let i=0;i<6;i++){
        const x=-.905-i%3*.427,y=i<3?1.887:1.381
        b(x,y,3.453,.352,.436,.017,i%3===1?'#e6edcd':white)
        b(x,y+.127,3.441,.202,.03,.008,trim)
        for(let j=0;j<4;j++)b(x,y+.044-j*.051,3.441,.256-.022*(j%2),.012,.008,'#839393')
        b(x,y+.205,3.436,.036,.036,.022,i%2?'#bd4940':'#4c7aa5')
      }
    })
    b(2.221,.44,-3.674,1.933,.814,.824,oak,'oak')
    h(2.221,.634,-3.674,1.933,1.21,.824)
    b(2.392,1.079,-3.674,.969,.461,.67,white)
    b(2.392,1.099,-3.329,.738,.141,.044,ink)
    b(2.392,1.031,-3.247,.681,.021,.211,white)
    b(2.392,1.34,-3.674,1.01,.075,.699,slate)
  }else{
    // The teaching end is the short wall towards Xiuye. Local +Z faces east.
    const resin='#164f44',edge='#123e36',panel='#d5dfdb',chalk='#f2f0d7'
    w.at(-3.684,0,P/2,()=>{
      b(0,1.923,-4.098,7.35,1.817,.132,steel,'metal')
      b(0,1.923,-4.023,7.235,1.731,.032,'#1a423c')
      for(const y of [1.073,2.78])b(0,y,-3.966,7.34,.059,.167,steel,'metal')
      for(const s of [-1,1]){
        b(s*1.46,1.923,-3.985,.052,1.698,.076,steel,'metal')
        b(s*1.543,1.923,-3.992,.044,.319,.046,'#152928')
        b(s*3.677,2.589,-4.049,.319,.497,.213,'#282c2b')
        b(s*3.677,2.58,-3.934,.264,.443,.021,'#3a3f41')
        b(s*1.833,3.106,-3.686,3.659,.084,.16,white)
        b(s*1.833,3.061,-3.686,3.54,.016,.089,'#fffceb','light')
        for(const x of [ .396,3.26 ])b(s*x,3.328,-3.686,.019,.444,.022,steel)
      }
      b(-2.852,1.132,-3.936,.206,.059,.094,'#836046')
      for(let j=0;j<3;j++)b(2.191+.127*j,1.114,-3.938,.092,.019,.019,[chalk,'#ec9d8d','#fade93'][j])
      label(mechanics?'T² = 4π² L / g':'U = I R',-2.532,2.238,-3.999,1.686,.272,chalk)
      label(mechanics?'g = 4π² L / T²':'P = U I',-2.532,1.702,-3.999,1.64,.248,'#ffe08a')
      label(mechanics?'测量周期':'伏安法',2.526,2.235,-3.999,1.113,.252,chalk)
      label(mechanics?'T = t / n':'R = U / I',2.526,1.692,-3.999,1.276,.265,'#c7e6ea')
      // Interactive display with a different lesson graphic in each room.
      b(0,1.928,-3.97,2.838,1.646,.101,'#172024','metal')
      b(0,1.937,-3.91,2.733,1.526,.024,'#193d51','light')
      b(0,2.55,-3.894,2.73,.292,.008,'#266572','light')
      label('物理实验',-.913,2.552,-3.884,.719,.167)
      label(mechanics?'力学':'电学',1.08,2.552,-3.884,.334,.154)
      label(mechanics?'单摆实验':'测量电阻',-.618,1.966,-3.888,1.239,.281,'#fff4c6')
      label(mechanics?'摆长与周期':'电压与电流',-.622,1.635,-3.888,1.065,.178,'#b6e0dd')
      b(1.274,1.137,-3.914,.044,.016,.015,'#75d997','light')
      const line=(x,y,X,V,col='#d5eee8')=>rod(x,y,-3.882,X,V,-3.882,.011,col)
      if(mechanics){
        line(.378,2.265,1.033,2.265)
        for(const s of [-1,0,1]){
          line(.704,2.264,.704+s*.375,s?1.596:1.494,s?'#77b1b7':chalk)
          rod(.704+s*.375,s?1.596:1.494,-3.893,.704+s*.375,s?1.596:1.494,-3.866,.068,s?'#75b8c2':'#ffbe56')
        }
      }else{
        line(.276,1.492,.276,2.18)
        line(.276,1.492,1.169,1.492)
        line(.276,1.492,1.084,2.092,'#ffbe56')
        for(let j=1;j<5;j++)rod(.276+.166*j,1.492+.123*j,-3.893,.276+.166*j,1.492+.123*j,-3.864,.03,'#ffbe56')
        label('U',.241,2.269,-3.882,.112,.117)
        label('I',1.167,1.373,-3.882,.078,.117)
      }
      b(0,.465,-2.862,3.778,.855,.671,panel)
      b(0,.924,-2.862,3.924,.085,.761,resin)
      h(0,.499,-2.862,3.924,.938,.761)
      b(0,.51,-2.511,3.391,.524,.062,trim)
      label('物  理  实  验  室',0,.511,-2.471,1.854,.223)
      b(-1.23,.986,-2.876,.517,.045,.287,ink)
      b(-1.23,1.083,-2.834,.084,.186,.074,ink)
      b(-1.23,1.238,-2.834,.576,.351,.041,'#242c30')
      b(.895,.983,-2.826,.456,.03,.336,white,'plain',.135)
      b(.842,1.009,-2.847,.015,.015,.206,ink,'plain',-.342)
    })
    // Glass cabinets at the rear, leaving both doorways and teaching wall clear.
    for(let i=-1;i<=1;i++)w.at(7.453,i*1.978,-P/2,()=>{
        b(0,1.286,-.197,1.962,2.503,.073,'#74878e')
        b(0,.436,.077,1.946,.774,.539,'#cedeeb')
        h(0,1.286,.081,1.962,2.503,.615)
        for(const side of [-1,1])b(.955*side,1.695,.071,.047,1.683,.595,steel)
        for(let k=0;k<4;k++){
          const y=.815+.563*k
          b(0,y,.071,1.959,.033,.595,steel)
          if(k<3)for(let j=0;j<4;j++){
            const u=-.678+j*.444
            if((i+k+j)%2){
              t(u,y+.184,.103,.107,.339,'#42595b')
              t(u,y+.195,.103,.122,.221,'#ad6444')
            }else{
              b(u,y+.153,.121,.297,.271,.294,files[(i+k)%6])
              b(u,y+.178,.273,.19,.073,.012,'#f1e7cf')
            }
          }
        }
        clear(0,1.654,.389,1.92,1.634,'#a6d0e0')
        b(0,1.654,.397,.042,1.666,.043,steel)
    })
    // The room spans 8.4 m across the two benches. A 1.4 m aisle on Z=0
    // connects the rear cabinets to the lectern between three rows of eight.
    const place=.66, length=4*place, bank=2.02
    for(let r=0;r<3;r++)for(const side of [-1,1])w.at(-3.05+r*3.2,side*bank,P/2,()=>{
      b(0,.816,0,length,.079,.76,resin,'resin')
      b(0,.767,0,length-.039,.022,.728,edge,'rubber')
      b(0,.537,-.269,length-.172,.423,.091,panel)
      b(0,.68,.292,length-.201,.141,.07,panel)
      h(0,.451,0,length,.833,.76)
      for(const x of [-1.217,0,1.217]){
        b(x,.411,0,.11,.757,.703,'#b6c6c6')
        b(x,.092,0,.129,.104,.715,'#718b90')
        b(x,.405,.359,.078,.505,.017,steel,'metal')
      }
      for(const s of [-1,1]){
        for(const x of [place*.5*s,place*1.5*s]){
          t(x,.282,.66,.044,.39,steel)
          w.cyl(x,Y+.075,.66,.162,.198,.071,ink,10)
          t(x,.454,.66,.164,.049,'#1e464d')
          t(x,.502,.66,.208,.065,r===1?'#407ca2':'#2a75a3',14)
          w.seat(x,Y+.5345,.66,P,'实验凳')
          h(x,.278,.66,.392,.483,.392)
          b(x,.665,.336,.181,.025,.024,steel,'metal')
        }
      }
      for(const pair of [-1,1])w.at(place*pair,0,0,()=>equipment(r,pair))
    })
    function equipment(r,pair){
      // Each pair has a 1.32 m station. Scale X positions and apparatus width
      // together so that all instruments stay on the resin worktop.
      const scale=place/1.124
      const b=(x,y,z,W,H,D,c,m="plain",a=0)=>w.box(x*scale,Y+y,z,W*scale,H,D,c,a,m)
      const t=(x,y,z,rad,H,c,n=10)=>w.cyl(x*scale,y+Y,z,rad*.82,rad*.82,H,c,n)
      const rod=(x,y,z,X,U,Z,r,c)=>w.beam(x*scale,Y+y,z,X*scale,Y+U,Z,r*.84,c,6)
      const label=(str,x,y,z,W,H,c)=>w.sign(str,x*scale,Y+y,z,W*.85,H,c)
      b(0,.969,-.261,.741,.224,.191,'#d6dedb')
      b(-.187,.978,-.159,.231,.115,.017,ink)
      b(-.187,.978,-.148,.177,.071,.009,'#3b8284','light')
      for(let j=0;j<4;j++)rod(.041+j*.079,.981,-.17,.041+j*.079,.981,-.131,.026,j%2?ink:'#db6040')
      b(-.587,.862,.156,.321,.011,.351,white,'plain',.105*pair)
      b(-.826,.867,.183,.017,.019,.222,ink,'plain',-.165*pair)
      if(mechanics){
        b(.454,.899,.066,.243,.071,.374,ink)
        t(.453,1.273,.033,.014,.734,steel,6)
        rod(.102,1.554,.032,.524,1.554,.032,.014,steel)
        const drop=1.158+.076*pair-.031*r
        rod(.154,1.551,.032,.154,drop,.032,.006,'#ebd9a4')
        t(.154,drop-.021,.032,.048,.079,'#e7aa48')
        if(r!==1){
          // Optical rail and three sliding carriers.
          b(-.73,.889,-.174,.66,.065,.12,'#b9c4c4')
          for(let j=0;j<3;j++){
            let X=-1.01+j*.271
            b(X,.935,-.174,.067,.038,.134,ink)
            t(X,1.023,-.174,.014,.191,ink)
            if(j===1)rod(X-.025,1.173,-.174,X+.025,1.173,-.174,.083,'#729dc4')
            else b(X,1.179,-.174,.021,.19,.165,j?white:ink)
          }
        }
      }else{
        b(.524,.892,.051,.823,.06,.442,'#ebe1bd')
        for(const x of [.295,.756]){
          b(x,1.071,.019,.284,.307,.187,'#262e30')
          b(x,1.111,.116,.243,.168,.012,'#f0ece0')
          rod(x,1.049,.126,x-.073,1.149,.126,.005,ink)
          label(x<.5?'A':'V',x+.045,1.149,.128,.051,.051,ink)
          for(const s of [-1,1])t(x+s*.076,.942,.193,.021,.047,s>0?'#bd4840':ink)
        }
        t(-.766,.969,-.169,.117,.218,'#b26a3c',12)
        t(-.766,1.097,-.169,.079,.046,ink)
        rod(.219,.96,.197,-.045,.87,.229,.011,ink)
        rod(-.045,.87,.229,.037,.988,-.168,.011,ink)
        rod(.83,.96,.197,.939,.88,.256,.011,'#ce342a')
        rod(.939,.88,.256,.977,.87,-.211,.011,'#ce342a')
      }
    }
  }
}
export function jindeRooms(w){
  w.at(24,0,0,()=>suite(w,4.05,24,true))
  for(const x of [-24,-8,8,24])w.at(x,0,0,()=>suite(w,16.2,x,Math.abs(x)>16,x<0))
}
