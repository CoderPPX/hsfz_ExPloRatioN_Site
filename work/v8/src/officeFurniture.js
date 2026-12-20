import {panel} from './rounded.js'

const H=Math.PI/2,ink='#283139',slate='#42515a',steel='#c2cacf',cream='#f4f2e8',paper='#fffdf5'
const folders=['#387d96','#eece94','#a3b3cd','#ad5354','#718b76','#d7bb97']

// Room coordinates as seen from the doorway. X increases to the right,
// negative Z goes into the room. The walls and swinging leaf live in office.js.
export function eastFurnishings(w,table,desk){
  const b=(x,y,z,W,h,d,c,m='plain')=>w.box(x,y,z,W,h,d,c,0,m)
  const bar=(x,y,z,X,Y,Z,r,c=steel,m='metal')=>w.beam(x,y,z,X,Y,Z,r,c,8,m)

  // Looking in from the entrance, the long white edge runs left to right.
  // This frame rotates the seats, collisions and small items with the table.
  w.at(.74,-3.34,H,()=>{
    panel(w,0,table-.031,0,1.44,.062,2.22,'#fffefb',.117,'paint')
    panel(w,0,table-.074,0,1.414,.026,2.193,'#e3e7e8',.107,'paint')
    w.hit(0,table/2,0,1.44,table,2.22)
    for(const z of [-.736,.736]){
      b(0,.388,z,.829,.648,.086,'#fbfbf8','paint')
      b(0,.052,z,.926,.068,.153,'#ccd3d6','paint')
      for(const k of [-1,1])b(k*.399,.393,z,.063,.644,.105,'#eff2f3','paint')
    }
    b(0,.558,0,.106,.22,1.425,'#edf1f2','paint')
    panel(w,0,table+.001,0,.159,.017,.82,'#c2cace',.031,'paint')
    panel(w,0,table+.004,0,.133,.02,.778,'#e2e7ea',.02,'paint')
    for(const k of [-1,1])b(0,table+.014,k*.258,.101,.003,.023,'#87929a')
    for(const side of [-1,1])for(let i=-1;i<=1;i++){
      w.at(side,i*.697,-side*H,()=>chair(w,false))
    }
    // The near left corner belongs to the removable stack of weekly tests.
    w.elevate(table,()=>{
      w.at(.411,.642,-.14,()=>files(w,3,1))
      w.at(-.394,.524,.14,()=>files(w,2,4))
      w.at(.394,-.631,-.06,()=>{
        panel(w,0,.013,0,.257,.026,.334,'#344e60',.021,'fabric')
        b(.078,.028,0,.013,.006,.326,'#b67c50')
        bar(-.053,.036,-.093,-.087,.036,.078,.008,ink)
      })
      stationery(w,.044,-.764)
      w.cyl(-.379,.087,-.068,.044,.043,.174,'#76a09d',16,'paint')
      w.cyl(-.379,.183,-.068,.046,.046,.018,steel,16,'metal')
    })
  })
  // Two rows of three worktops. Each unit is built facing the central aisle.
  const left=-1.67,right=3.162
  for(const side of [-1,1])for(let i=0;i<3;i++){
    w.at(side<0?left:right,-1.194-i*1.642,-side*H,()=>{
      panel(w,0,desk-.025,0,1.638,.05,.692,'#f4f3ee',.027,'paint')
      b(0,desk-.059,0,1.612,.018,.663,'#a5b1b5')
      w.hit(0,desk/2,0,1.638,desk,.692)
      b(0,.471,-.276,1.569,.452,.039,'#becdce')
      for(const end of [-1,1])b(end*.759,.385,0,.041,.734,.611,'#b3c1c4','paint')
      for(const end of side<0?[-1]:[-1,1]){
        const x=end*.507
        b(x,.392,.002,.44,.682,.59,'#96a5a8')
        for(let j=0;j<3;j++){
          b(x,.18+j*.221,.301,.424,.21,.041,'#d1dfe2','paint')
          b(x,.224+j*.221,.327,.136,.022,.017,slate)
          b(x,.224+j*.221,.339,.139,.017,.022,steel,'brushed')
        }
      }
      w.elevate(desk,()=>{
        if(side<0){
          if(i<2){
            w.at(.071,-.042,0,()=>computer(w,i===1))
            if(i===0)stationery(w,-.476,-.113)
            else trophy(w,.585,-.156)
            w.at(-.534,.128,.12,()=>files(w,2+i,i))
          }else{
            // Leave the centre of this unit clear for the 5F console.
            w.at(-.644,.023,.05,()=>files(w,4,1))
          }
        }else{
          if(i===1)printer(w)
          else w.at(-.326,-.117,0,()=>binders(w,7,i))
          w.at(.505,.124,.063,()=>files(w,6-i,i+1))
          w.at(i===1?-.544:.118,i===1?.074:-.026,-.087,()=>files(w,3+i,i))
        }
      })
    })
  }
  w.at(-1.013,-1.184,-H,()=>chair(w,true))
  // Dark window grille behind the computers, a hanging vine and a pinboard.
  b(-1.316,1.728,-5.379,1.267,1.924,.079,ink)
  b(-1.316,1.728,-5.333,1.186,1.83,.019,'#263a44','glass')
  for(let d of [-1,1])for(let k=-8;k<=8;k++){
    const intercept=k*.196,lo=Math.max(-.591,-.909-intercept)
    const hi=Math.min(.591,.909-intercept)
    if(lo<hi)bar(-1.316+d*lo,1.728+intercept+lo,-5.317,-1.316+d*hi,1.728+intercept+hi,-5.317,.006,'#59666b')
  }
  b(-.422,2.726,-5.274,.271,.197,.232,'#ac7653','paint')
  b(-.422,2.819,-5.275,.299,.031,.247,'#d89263')
  bar(-.422,2.821,-5.141,-.438,1.932,-5.118,.007,'#49743a')
  for(let j=0;j<14;j++)w.bush(-.433+Math.cos(j*1.23)*.063,1.941+j*.071,-5.113,.082,.097,.064,j%3?'#3c773e':'#7b9e46')
  w.at(1.576,-5.368,0,()=>pinboard(w))
  for(const side of [-1,1])b(side<0?-2.024:3.512,.088,-2.838,.031,.138,5.14,'#76888d')
  b(.733,.088,-5.405,5.514,.138,.029,'#76888d')
}

// All seats look along local +Z, matching the player seating convention.
function chair(w,swivel){
  const color=swivel?'#b93243':'#305261'
  const bar=(x,y,z,X,Y,Z,r,c=ink)=>w.beam(x,y,z,X,Y,Z,r,c,8,'paint')
  panel(w,0,.45,0,.468,.074,.435,color,.072,'fabric')
  panel(w,0,.404,0,.46,.027,.423,ink,.056,'paint')
  w.at(0,-.21,H,()=>{
    panel(w,0,.768,0,.393,.057,.47,ink,.072,'paint',true)
    panel(w,0,.768,0,.32,.077,.402,color,.064,'fabric',true)
  })
  for(const d of [-1,1]){
    bar(d*.191,.393,-.142,d*.191,.728,-.215,.017)
    if(!swivel){
      bar(d*.191,.409,-.15,d*.208,.035,-.191,.019)
      bar(d*.191,.409,.15,d*.208,.035,.188,.019)
      bar(d*.208,.036,-.191,d*.208,.036,.188,.018)
    }
  }
  if(swivel){
    bar(0,.108,0,0,.406,0,.04)
    for(let j=0;j<5;j++)w.at(0,0,j*Math.PI*.4,()=>{
      bar(0,.152,0,0,.082,.238,.024)
      bar(-.023,.058,.238,.023,.058,.238,.04,slate)
    })
  }
  w.hit(0,.49,0,swivel?.54:.477,.95,.474,0,false)
  w.seat(0,.487,0,0,swivel?'办公椅':'会议椅')
}

function files(w,count,style){
  for(let i=0;i<count;i++){
    const c=folders[(i+style)%folders.length]
    const d=.31+(i%2)*.018
    w.at(.011*Math.sin(i*2),.008*Math.cos(i),.054*Math.sin(i*4),()=>{
      w.box(0,.019+i*.038,0,.235,.038,d,c)
      w.box(.004,.019+i*.038,.003,.232,.03,d,paper)
      w.box(.034,.019+i*.038,d*.5+.005,.054,.018,.01,c)
    })
  }
}

function binders(w,n,style){
  w.box(0,.012,0,n*.069+.045,.024,.275,slate)
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*.069,h=.299+i%3*.018
    w.box(x,.024+h/2,0,.064,h,.248,folders[(i+style)%folders.length],0,'paint')
    w.box(x,.024+h/2,.126,.041,.151,.006,cream)
    w.box(x,.231,.13,.031,.014,.004,slate)
    w.beam(x,.066,.123,x,.066,.13,.012,ink,8)
  }
}

function stationery(w,x,z){
  w.cyl(x,.057,z,.048,.042,.114,'#42656b',12,'paint')
  w.cyl(x,.115,z,.042,.042,.004,ink,12)
  for(let j=-2;j<=2;j++)w.beam(x,.045,z,x+j*.025,.181+.019*Math.cos(j*3),z+.031*Math.sin(j),.006,[ink,'#ae3835',cream,'#315278',ink][j+2],8)
}

function computer(w,on){
  panel(w,0,.012,-.127,.254,.024,.187,slate,.033,'paint')
  w.box(0,.124,-.14,.061,.218,.047,ink)
  w.box(0,.321,-.105,.579,.359,.044,ink)
  w.box(0,.327,-.08,.551,.314,.011,on?'#295170':'#202931',0,'glass')
  w.box(.233,.156,-.081,.019,.005,.006,on?'#8effbe':'#ff9d60',0,'light')
  if(on){
    w.box(-.016,.334,-.071,.38,.256,.009,'#dbe9ee',0,'light')
    w.box(-.016,.45,-.065,.38,.024,.006,'#4c8f99')
    for(let j=0;j<6;j++)w.box(-.083,.415-j*.032,-.064,.201-.013*(j%3),.007,.005,'#7c8e9a')
    for(let j=0;j<4;j++)w.box(.048+j*.031,.258+j*.015,-.064,.019,.059+j*.03,.005,j===3?'#d08551':'#59939d')
  }
  panel(w,0,.013,.204,.428,.026,.147,ink,.012,'rubber')
  for(let j=0;j<5;j++)w.box(0,.029,.152+j*.026,.403,.008,.02,slate)
  w.ball(.312,.021,.205,.036,.024,.057,ink,'paint')
  w.beam(.311,.027,.187,.311,.045,.184,.006,steel,8)
}

function trophy(w,x,z){
  const gold='#f9cc61'
  panel(w,x,.027,z,.176,.054,.15,ink,.012,'paint')
  w.box(x,.027,z+.076,.106,.03,.006,gold,0,'metal')
  w.cyl(x,.091,z,.031,.067,.079,gold,16,'metal')
  w.cyl(x,.166,z,.024,.024,.094,gold,16,'metal')
  w.cyl(x,.264,z,.089,.028,.112,gold,16,'metal')
  w.ball(x,.363,z,.089,.089,.089,'#ffe38d','metal')
}

function printer(w){
  // A recessed output bay, feed tray, scanner lid and side controls.
  const block=(y,z,W,h,d,c)=>w.box(0,y,z,W,h,d,c,0,'paint')
  block(.025,0,.522,.05,.463,slate)
  block(.133,0,.593,.182,.538,'#dee3e4')
  for(const y of [.087,.174]){
    block(y,.272,.521,.079,.016,'#f2f5f6')
    block(y+.016,.281,.19,.021,.004,slate)
  }
  block(.307,-.069,.558,.174,.353,ink)
  for(const d of [-1,1])w.box(d*.265,.302,.176,.052,.175,.178,cream,0,'paint')
  block(.229,.18,.446,.02,.317,slate)
  block(.249,.195,.215,.021,.298,paper)
  block(.407,0,.616,.072,.57,'#eff2f3')
  block(.446,-.012,.584,.013,.519,slate)
  panel(w,0,.483,-.018,.595,.064,.512,cream,.028,'paint')
  block(.55,-.065,.459,.077,.236,'#cbd4d9')
  block(.581,-.059,.427,.031,.242,slate)
  w.box(.139,.416,.297,.251,.083,.03,ink)
  w.box(.087,.416,.314,.117,.056,.005,'#81bac5',0,'light')
  for(let j=0;j<3;j++)w.beam(.169+j*.036,.416,.309,.169+j*.036,.416,.322,.011,j===2?'#61ca98':steel,10)
}

function pinboard(w){
  w.box(0,1.83,0,2.79,1.253,.066,steel,0,'metal')
  w.box(0,1.83,.037,2.727,1.196,.026,'#376566',0,'fabric')
  w.sign('年 级 工 作 安 排',0,2.267,.058,1.042,.145,cream)
  const days=['周一','周二','周三','周四','周五']
  for(let j=0;j<5;j++){
    const x=(j-2)*.509
    w.sign(days[j],x,2.083,.057,.203,.097,cream)
    for(let k=0;k<2;k++){
      const y=1.846-k*.331
      w.box(x,y,.057,.397,.273,.011,(j+k)%3?paper:'#d4e3e7')
      for(let i=0;i<4;i++)w.box(x-.02,y+.064-i*.042,.064,.255-.019*((i+j)%3),.009,.005,'#93a1aa')
      w.beam(x,y+.122,.059,x,y+.122,.081,.021,j%2?'#b54844':'#efbc52',10,'paint')
    }
  }
}

// Dedicated fifth-floor PA. Origin sits on the worktop below the centre
// of the interaction target. Front faces +Z, towards the viewer in the aisle.
export function broadcastConsole(w){
  const b=(x,y,z,W,h,d,c,m='paint')=>w.box(x,y,z,W,h,d,c,0,m)
  const knob=(x,y,z,r,c)=>w.beam(x,y,z,x,y,z+.024,r,c,14,'paint')
  panel(w,0,.116,-.081,.537,.212,.307,slate,.022,'paint')
  b(0,.117,.076,.515,.178,.016,ink)
  w.sign('年 级 广 播',0,.172,.089,.188,.052,'#fff7cc')
  b(-.129,.103,.087,.172,.065,.009,'#101b21')
  for(let j=0;j<10;j++)for(let k=0;k<2;k++){
    b(-.196+j*.015,.09+k*.023,.093,.01,.012,.004,j<4?'#79e6a7':j<8?'#86764d':'#773d3c',j<4?'light':'paint')
  }
  for(let j=0;j<3;j++){
    const x=.019+j*.062
    knob(x,.101,.084,.022,steel)
    b(x,.112,.11,.003,.014,.004,ink)
  }
  knob(.217,.102,.084,.027,'#d55245')
  b(.215,.166,.089,.018,.009,.006,'#7bf4b2','light')
  // A near-field speaker, tweeter and bass cone in a veneered enclosure.
  panel(w,.391,.199,-.076,.206,.392,.259,'#926341',.021,'wood')
  b(.391,.198,.057,.185,.354,.015,ink)
  for(const [y,r] of [[.144,.078],[.297,.039]]){
    knob(.391,y,.054,r,slate)
    knob(.391,y,.061,r*.82,'#172029')
    knob(.391,y,.069,r*.34,'#414850')
  }
  // Table microphone with curved adjustable neck, windscreen and live ring.
  panel(w,-.295,.03,.167,.181,.06,.171,ink,.035,'paint')
  b(-.295,.064,.207,.076,.016,.039,'#c7463c')
  w.cyl(-.295,.091,.137,.024,.037,.069,steel,14,'metal')
  const path=[[.117,.137],[.301,.137],[.384,.16],[.436,.203],[.464,.241]]
  for(let j=1;j<path.length;j++){
    const [y,z]=path[j-1],[Y,Z]=path[j]
    w.beam(-.295,y,z,-.295,Y,Z,.012,ink,10,'metal')
  }
  w.beam(-.295,.459,.234,-.295,.48,.264,.021,'#ff7560',14,'light')
  w.ball(-.295,.496,.289,.035,.037,.054,ink,'fabric')
  w.beam(-.295,.024,.09,-.223,.014,.004,.006,ink,8)
}
