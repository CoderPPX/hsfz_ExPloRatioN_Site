import * as T from 'three'
import {coffee,jujingRoom} from './jujingRooms.js'
import {meetingRoom} from './dezhengRooms.js'
import {portal} from './westLibrary.js'
import {tree} from './grounds.js'

const pi=Math.PI,H=pi/2, sides=[-1,1]
const snow='#f6f2e9',cream='#eee8d9',ochre='#ae5f45',umber='#50282c',granite='#aba59c',
      metal='#b3bbaa',sash='#363c40',ink='#253541',blue='#405e6e',bronze='#cb995c'
// Office wings around JuJing. Plan proportions adapted to the playable campus.
// The interior passage and stairs are inferred, including the room positions.
export function dezheng(w){
  const b=(...a)=>w.box(...a),wall=(...a)=>w.wall(...a)
  const tile=(x,y,z,u,h,d,c=snow)=>b(x,y,z,u,h,d,c,0,'mosaic')
  const stone=(x,y,z,u,h,d,c=granite)=>b(x,y,z,u,h,d,c,0,'granite')
  const pane=(x,y,z,u,h,d,c=blue)=>b(x,y,z,u,h,d,c,0,'glass')
  const lamp=(x,y,z,u,d)=>b(x,y,z,u,.038,d,'#fff4cd',0,'light')
  const level=i=>2.16+3.8*i
  function slab(pts,h,y,col,mat='plain'){
    const shape=new T.Shape(pts.map(([x,z])=>new T.Vector2(x,-z)))
    const g=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false})
    g.rotateX(-H)
    w.add(g,0,y,0,1,1,1,col,0,mat)
  }
  function hedge(x,z,dx,dz,k=8){
    wall(x,.255,z,dx,.403,dz,'#c2bdb0',0,'granite')
    stone(x,.465,z,dx+.09,.114,dz+.09,'#e4deca')
    for(let i=0;i<k;i++){
      const px=x+(i-(k-1)*.5)*(dx>dz?(dx-.32)/k:0),pz=z+(i-(k-1)*.5)*(dz>dx?(dz-.32)/k:0)
      w.bush(px,.641,pz,.549,.374,.485,i%3?'#516c34':'#769544')
      w.bush(px+.058,.833,pz+.212,.236,.145,.176,i%3?'#e3b095':'#dc7284')
    }
  }
  function planter(x,z,r=1){
    w.hit(x,.397,z,.71*r,.78,.71*r)
    w.cyl(x,.38*r,z,.43*r,.31*r,.652*r,'#55666a',16,'granite')
    w.cyl(x,.69*r,z,.466*r,.466*r,.105*r,'#8a9280',16)
    for(let i=0;i<13;i++){
      const a=i*2.394,u=Math.sin(a)*r,v=Math.cos(a)*r,h=(1.3+.36*Math.cos(i*5))*r
      w.beam(x,.679*r,z,x+u*.29,h,z+v*.29,.014,'#44552c',5)
      w.bush(x+u*.28,h,z+v*.28,.212*r,.366*r,.243*r,i%2?'#416442':'#779146')
    }
  }
  function gardens(){
    w.group('聚菁园 · 内院')
    slab([[-113,39],[-84,39],[-84,57],[-89,62],[-104,62],[-104,49],[-113,49]],2.154,.001,'#beb59e','stone')
    w.elevate(2.16,()=>{
      slab([[-113,39],[-84,39],[-84,57],[-89,62],[-104,62],[-104,49],[-113,49]],.066,-.004,'#c6bfb5','stone')
      wall(-112.84,.547,44,.27,1.06,10.11,granite,0,'granite')
      for(let i=0;i<5;i++)tree(w,-116.15,29.38+i*4.45,3.35,i===3,false)
      hedge(-111.91,44,.87,8.42,12)
      wall(-112.22,1.207,33.51,.168,2.403,9.11,'#864838',0,'tiles')
      for(let i=0;i<4;i++){
        const z=30.39+2.095*i
        b(-112.12,1.362,z,.09,1.378,1.783,'#552d29',0,'oak')
        b(-112.057,1.362,z,.047,1.227,1.623,'#dfd2b7')
        for(let j=0;j<7;j++)b(-112.012,1.732-.112*j,z,.018,.018,1.02+.209*Math.cos(j*2),'#816c57')
      }
      w.at(-109.13,44.12,H,()=>coffee(w))
      // open entry, low beds framing a clear cross path
      for(const x of [-103.5,-87.64]) {
        hedge(x,39.89,5.66,.884,10)
        w.cyl(x,.74,40.3,.539,.422,1.367,'#a57d5e',16,'granite')
      }
      for(const x of [-99,-89])for(const z of [45.38,54.76]){
        stone(x,.116,z,6.83,.12,6.69,'#8c887c')
        b(x,.19,z,6.61,.088,6.48,'#779748',0,'grass')
        const cx=x+(x< -94?-1.37:1.34),cz=z+(z<50?-1.28:1.26)
        tree(w,cx,cz,3.2,z<50&&x< -94,true)
        w.cyl(cx,.283,cz,1.19,1.301,.24,'#7a7151',18,'granite')
        for(let j=0;j<19;j++){
          const a=2*pi*j/19
          w.bush(cx+.994*Math.cos(a),.466,cz+.994*Math.sin(a),.415,.462,.358,j%3?'#597238':'#73963f')
        }
        for(let j=-4;j<=4;j++){
          const dx=x+j*.673,dz=z+(z>50?2.73:-2.73)
          w.bush(dx,.436,dz,.574,.415,.512,j%2?'#8c4450':'#762f36')
        }
        // Stone benches along either side of the entrance path
        const px=x+(x> -94?-2.94:2.94)
        wall(px,.549,z,.664,.106,2.65,'#d6caba',0,'granite')
        for(const dz of [-.85,0,.85])w.seat(px,.602,z+dz,x> -94?-pi/2:pi/2,'长椅')
        for(const s of sides)stone(px,.326,z+s*.932,.553,.421,.25,'#88877d')
        for(const s of sides)stone(x+s*3.324,.193,z,.144,.158,6.75,'#ccc7b9')
      }
      for(const s of sides){
        b(-94+s*1.36,.069,50,.132,.012,21.88,'#847f70',0,'granite')
        b(-94,.07,50+s*1.16,18.76,.011,.124,'#847f70',0,'granite')
      }
      for(const [r,y,c] of [[2.09,.081,'#827971'],[1.994,.087,'#e8d5b6'],[1.693,.092,'#afa48e'],[1.639,.097,'#d5d0c4']])
        w.cyl(-94,y,50,r,r,.016,c,56,'granite')
      for(let j=0;j<12;j++)w.at(-94,50,j*pi/6,()=>b(0,.108,1.13,.088,.014,.847,'#a07d5d'))
      for(const x of [-101.4,-86.6])for(const z of [41.66,58.78]){
        w.cyl(x,1.286,z,.041,.072,2.49,ink)
        w.cyl(x,2.604,z,.216,.166,.37,'#fff5ce',8,'light')
        w.cyl(x,2.84,z,.066,.281,.12,ink,8)
      }
    })
  }
  // Each window band is built between tiled piers. Some first-floor and
  // meeting-room bays remain clear to see out from the actual rooms.
  function band(x,z,a,len,n,i,clear=false){
    w.at(x,z,a,()=>{
      const dx=len/n
      tile(0,.47,0,len,.94,.288)
      tile(0,3.34,0,len,.92,.288)
      b(0,.86,.167,len,.138,.122,ochre)
      if(clear)w.add(new T.PlaneGeometry(len,1.95),0,1.906,.012,1,1,1,'#b6d7e5',0,'clearDoor')
      else pane(0,1.916,0,len,2.08,.128,['#364451','#415561','#344656'][i%3])
      w.hit(0,1.8,0,len,3.64,.34)
      for(let j=0;j<n;j++){
        const u=(j+.5)*dx-len/2
        tile(u-dx*.5+.145,1.94,.045,.303,2.186,.365)
        for(let k=0;k<4;k++)b(u-(k-2)*dx*.25,1.88,.085,.058,2,.076,sash)
        if(!clear&&(i*3+j)%7===2){
          b(u,.57,.404,.936,.58,.524,'#d8d9cb')
          b(u+.167,.587,.682,.422,.419,.047,'#737e7c')
          for(let t=0;t<5;t++)b(u+.167,.405+t*.089,.714,.427,.019,.034,metal)
        }
      }
      b(0,2.374,.086,len,.069,.076,sash)
      b(0,.946,.086,len,.064,.087,sash)
      tile(0,3.755,.076,len+.063,.164,.33)
    })
  }
  function envelope(){
    const base=[[-124,49],[-104,49],[-104,62],[-89,62],[-84,57],[-84,39],[-74,39],[-74,60],[-91,77],[-124,77]]
    slab(base,2.16,0,'#a39888','granite')
    w.group('德政楼 · 办公翼')
    for(let i=0;i<6;i++)w.elevate(level(i),()=>{
      band(-107.5,77,0,33,9,i,i===0||i>=3)
      band(-124,63,-H,28,7,i)
      band(-114,49,pi,20,5,i)
      band(-104,55.5,H,13,3,i)
      band(-96.5,62,pi,15,4,i,i===0)
      band(-86.5,59.5,-3*pi/4,Math.sqrt(50),2,i,i===0)
      band(-74,49.5,H,21,5,i,i===0)
      if(i){
        band(-79,39,pi,10,3,i)
        band(-84,48,-H,18,4,i)
        if(i===1)slab([[-101.95,62],[-89,62],[-84,57],[-84,39],[-74,39],[-74,60],[-91,77],[-101.95,77]],.262,-.19,snow)
        b(-114,1.862,53,19.63,3.753,7.81,'#cecbc1')
      }else{
        band(-84,43.25,-H,8.5,2,i,true)
        band(-84,54.75,-H,4.5,1,i,true)
        wall(-84,2.94,50,.27,1.65,5.06,snow,0,'tiles')
        b(-84,2.898,50,.51,.126,5.087,sash)
        for(const s of sides)wall(-84,1.45,50+2.34*s,.44,2.92,.34,snow,0,'tiles')
        tile(-74.04,1.92,39.145,.4,3.94,.51)
        tile(-83.96,1.92,39.145,.4,3.94,.51)
        w.wall(-76.98,1.91,39,1.0,3.8,.28,snow,0,'tiles')
        for(const s of sides)wall(-79+s*3.757,1.88,39,2.53,3.76,.353,cream,0,'tiles')
        b(-79,3.416,39,5.18,.897,.282,umber)
        portal(w,-79,39,pi,4.68,2.956,umber)
        b(-79,3.422,38.793,2.577,.668,.159,'#391f24',0,'oak')
        for(let j=0;j<3;j++)w.sign('德政樓'[j],-78.27-.73*j,3.41,38.692,.651,.638,'#f9d172','transparent',pi)
      }
    })
    slab(base,.34,24.914,snow,'tiles')
    b(-111.8,25.866,62.66,9.23,1.24,8.034,cream,0,'mosaic')
    b(-111.8,26.541,62.66,9.54,.168,8.3,granite,0,'granite')
  }
  function passage(){
    w.group('德政楼 · 北门厅')
    w.elevate(2.16,()=>{
      const lobby=[[-101.985,62],[-89,62],[-84,57],[-84,39],[-74,39],[-74,60],[-91,77],[-101.985,77]]
      slab(lobby,.064,-.004,'#d6c9b5','granite')
      for(const x of [-81.66,-76.36]){
        stone(x,.067,48,.112,.009,17,'#76564b')
        for(const z of [41,45,49,53,57])lamp(x,3.707,z,1.129,.526)
      }
      for(const z of [43.477,52.913,56.891])stone(-79,.068,z,9.736,.012,.096,'#886855')
      for(const x of [-82.25,-75.75])planter(x,40.72)
      // The calligraphy panel is visible through the gate when looking out of the library.
      wall(-84.14,1.958,39,4.78,3.82,.365,'#efeadc',0,'tiles')
      b(-84.3,1.9,38.776,3.26,2.447,.126,'#a68866',0,'oak')
      b(-84.3,1.9,38.681,3.14,2.31,.076,'#fff7e8')
      w.sign('書',-84.33,1.94,38.622,1.76,1.792,'#755445','transparent',pi)
      for(let j=0;j<4;j++)w.sign('阅读成长'[j],-85.43,2.469-.32*j,38.628,.312,.343,'#985136','transparent',pi)
      for(const x of [-83.19,-85.3])b(x,3.255,38.603,.316,.117,.252,sash)
      for(const s of sides){
        const x=s>0?-88.89:-98.97
        planter(x,38.753,1.14)
      }
      // Reception desk, timber slat wall, greenery and waiting benches.
      wall(-76.37,.634,46,1.055,1.133,4.3,'#754d34',0,'oak')
      stone(-76.397,1.231,46,1.273,.132,4.598,'#e2d1b6')
      for(let j=0;j<21;j++)b(-76.91,.611,44.06+.193*j,.072,.994,.087,'#a57a56',0,'oak')
      for(const z of [45.1,46.9]){
        b(-76.33,1.61,z,.09,.477,.781,sash)
        b(-76.33,1.374,z,.094,.181,.088,sash)
      }
      for(let i=0;i<17;i++)b(-74.326,1.83,43.61+i*.294,.132,3.61,.115,'#9c6e4a',0,'oak')
      for(const z of [51.4,55.33])w.at(-75.28,z,-H,bench)
      for(const x of [-95.8,-99.47])w.at(x,67.22,pi,bench)
      for(const x of [-81.88,-88.1,-93.7,-99.94])for(const z of [60.5,64.34,68.33,72.23])
        if((x+z)<-15&&x+z> -27)lamp(x,3.707,z,1.32,.67)
      for(const [x,z] of [[-76.34,58.85],[-92.52,73.86],[-100.35,68.43]]){
        w.cyl(x,1.916,z,.444,.444,3.748,cream,20,'mosaic')
        w.hit(x,1.916,z,.819,3.748,.819)
      }
      planter(-89.74,62.93)
      planter(-90.354,71.45)
      planter(-77.3,58.32)
      // The carved low screen faces the ceremonial doors.
      w.at(-84.76,64.82,pi/4,()=>{
        wall(0,.53,0,3.88,.93,.52,'#573128',0,'wood')
        stone(0,1.029,0,4.016,.145,.72,'#794234')
        b(0,.614,.271,3.67,.564,.071,'#987652',0,'brushed')
        for(let j=0;j<13;j++)b(j*.246-1.47,.588,.314,.134,.21+.17*Math.sin(j*2.42),.058,'#715139')
      })
    })
  }
  function bench(){
    wall(0,.477,0,2.715,.239,.776,'#674338',0,'wood')
    for(const s of sides)b(s*1.167,.298,0,.123,.492,.697,umber)
    b(0,.914,-.362,2.705,.732,.149,'#764738',0,'oak')
    for(const x of [-.866,0,.866])b(x,.634,0,.815,.119,.629,'#a59773')
    for(const x of [-.866,0,.866])w.seat(x,.6935,0,0,'长椅')
  }
  gardens();envelope();passage();westWing();front()

  function westWing(){
    for(let i=0;i<=5;i++)w.elevate(level(i),()=>{
      w.group('德政楼 · 西翼与折梯')
      const floor=(x,z,a,d)=>stone(x,-.056,z,a,.23,d,'#d6c7af')
      floor(-112.94,64.104,21.95,3.318)
      floor(-119.95,59.65,8.1,5.6)
      floor(-106.81,59.65,9.58,5.6)
      floor(-122.4,71.35,3.2,11.23)
      floor(-102.36,71.35,.852,11.219)
      if(!i)floor(-113.75,59.65,4.3,5.6)
      if(i===5)stone(-113.75,3.715,59.65,4.3,.221,5.6,snow)
      for(const x of [-121.47,-117.46,-113.46,-109.46,-105.46])lamp(x,3.568,64.12,1.593,.427)
      if(i)wall(-101.98,1.878,69.42,.16,3.718,14.89,cream,0,'tiles')
      wall(-114,1.87,57,19.86,3.738,.155,snow,0,'tiles')
      for(const x of [-119.93,-107.82]){
        const dx=x< -112?7.89:7.54
        wall(x,1.874,62.386,dx,3.748,.154,cream,0,'tiles')
        b(x,1.255,62.524,1.09,2.4,.116,umber,0,'oak')
        pane(x,1.742,62.598,.617,.785,.044)
        b(x+.399,1.006,62.63,.16,.073,.104,metal,0,'brushed')
      }
      if(i<3){
        floor(-111.8,71.35,18,11.235)
        wall(-112.94,1.874,65.841,21.934,3.748,.181,'#e5dcca',0,'tiles')
        for(const x of [-119.52,-113.54,-105.47]){
          b(x,1.297,65.705,1.261,2.5,.13,umber,0,'oak')
          b(x,1.29,65.625,1.088,2.368,.045,'#8b5739',0,'oak')
          pane(x,1.769,65.59,.828,.89,.032)
          b(x+.426,1.054,65.559,.156,.088,.096,metal,0,'brushed')
        }
      }else{
        wall(-122.4,1.822,65.86,3.2,3.686,.192,cream)
        wall(-102.33,1.822,65.86,.846,3.686,.192,cream)
        b(-105.5,2.877,65.71,1.019,.33,.095,ink)
        w.sign(i===5?'605':i===4?'513':'408',-105.5,2.877,65.649,.683,.278,snow,'transparent',pi)
      }
      for(const x of [-115.9,-111.6])wall(x,1.842,59.717,.133,3.714,5.552,cream,0,'tiles')
      if(i===5)wall(-112.663,.59,62.422,2.11,1.139,.126,snow,0,'mosaic')
      if(i===0)wall(-114.838,.569,62.422,2.11,1.098,.139,snow,0,'mosaic')
      // Internal switchback. Opening in every slab from the 2nd floor up.
      if(i<5){
        stone(-113.75,1.842,57.975,4.29,.233,1.953,'#c3bcb0')
        for(const t of [-1,1]){
          const x=-113.75+t*1.075
          for(let j=0;j<10;j++){
            const z=58.95+t*(9.5-j)*.35+(t<0?3.5:0)
            // Heights rise towards the landing in the eastern flight.
            const top=t===1?.06+.19*(j+1):1.96+.19*(j+1)
            stone(x,top-.128,z,2.093,.256,.351,'#bbb7a9')
            stone(x,top-.011,z+.145*t,2.103,.029,.071,'#ebe5d9')
            if(j%2===0){
              for(const k of [-.979,.979])w.cyl(x+k,top+.43,z,.021,.021,.85,metal,7,'metal')
            }
          }
          w.tilt(x,1.76-t*.95,60.7,2.086,.216,3.987,snow,t*.497)
          for(const k of [-.979,.979])w.beam(x+k,2.857,58.95,x+k,2.857-t*1.9,62.45,.048,umber,10,'wood')
        }
        wall(-113.75,1.895,60.7,.098,3.781,3.515,snow,0,'mosaic')
        b(-113.75,2.812,57.12,.695,.703,.119,'#45756c')
        w.sign((i+2)+'F',-113.75,2.812,57.194,.6,.488,snow)
        lamp(-113.75,3.624,57.739,1.21,.39)
      }
      if(i===3)w.at(-111.8,71.35,0,()=>jujingRoom(w,4))
      if(i>=4)w.at(-111.8,71.35,0,()=>meetingRoom(w,i+1))
    })
  }
  function front(){
    w.group('德政楼 · 弧形正门')
    w.at(-82.5,68.5,pi/4,()=>{
      for(let j=0;j<15;j++){
        const u=8.7-.36*j,h=.056+.144*(j+1)
        stone(0,h/2,u-.19,11.49,h,.388,'#b3b1ae')
        stone(0,h-.012,u-.029,11.5,.045,.091,'#e4ded6')
      }
      stone(0,1.108,1.658,11.5,2.216,3.333,'#c6c2ba')
      for(const s of sides){
        for(let k=0;k<5;k++){
          const z=1.475+1.569*k,h=3.08-.48*k,x=s*6.493
          wall(x,h/2,z,1.936,h,1.604,'#926864',0,'granite')
          stone(x,h+.065,z,2.018,.145,1.642,'#ba8f82')
          w.bush(x,h+.615,z,1.012,.742,.994,'#3b682f')
          for(let j=0;j<16;j++) {
            const a=j*2.396
            w.bush(x+.748*Math.cos(a),h+.671+.387*Math.sin(a*5),z+.688*Math.sin(a),
              .426,.37,.392,j%3?'#55803a':'#3f7131')
          }
        }
        wall(s*9.921,5.044,0,4.317,10.07,.53,snow,0,'mosaic')
        wall(s*6.915,5.036,0,2.286,10.079,.627,snow,0,'mosaic')
        for(let j=0;j<2;j++) {
          pane(9.907*s,4.06+j*3.79,.318,3.13,2.036,.163,'#466171')
          b(9.907*s,4.06+j*3.79,.422,.083,2.09,.091,sash)
          b(9.907*s,4.513+j*3.79,.405,3.19,.083,.091,sash)
        }
      }
      w.elevate(2.16,()=>{
        // Photo 4. Glazed drum with a shallow bow, flanking cream columns,
        // timber jambs, calligraphy and a translucent cantilever.
        const rad=19.25,span=12.58
        for(let j=0;j<22;j++){
          const a=((j+.5)/22-.5)*span/rad,x=rad*Math.sin(a)
          w.at(x,rad*Math.cos(a)-rad+1.061,a,()=>{
            const glass=j%4?'#354e54':'#476266'
            pane(0,5.367,0,.587,1.981,.13,glass)
            b(0,3.931,.056,.598,1.217,.363,'#f7f1df',0,'mosaic')
            b(0,3.928,.249,.596,.253,.04,'#623d3f')
            b(0,6.392,.133,.595,.228,.366,umber)
            if(j%3===1)b(.272,5.401,.091,.036,1.74,.046,metal)
            if(Math.abs(x)>2.033)wall(0,1.699,0,.603,3.406,.135,glass,0,'glass')
          })
        }
        portal(w,0,1.004,0,3.995,3.358,umber)
        for(const s of sides){
          w.cyl(3.302*s,1.726,.994,.401,.414,3.392,'#f0eadc',32,'mosaic')
          w.hit(3.302*s,1.708,.994,.79,3.4,.796)
          b(2.11*s,1.737,1.036,.249,3.482,.289,umber,0,'wood')
          planter(4.921*s,1.394,.971)
        }
        b(0,3.32,1.051,4.438,.252,.311,umber,0,'wood')
        b(0,3.961,1.481,3.31,1.032,.206,'#341d20',0,'wood')
        for(let i=0;i<3;i++)w.sign('德政樓'[i],(i-1)*1.026,3.978,1.599,.988,1.004,'#f9d172')
        b(0,6.563,1.958,15.04,.141,4.618,'#95bebc',0,'glass')
        for(let j=-5;j<=5;j++)b(j*1.478,6.432,2.019,.214,.333,4.58,'#839193',0,'brushed')
        b(0,6.491,4.283,15.149,.44,.234,snow)
        for(let j=-2;j<=2;j++)w.beam(j*3.043,6.722,4.163,j*3.043,8.655,.437,.061,metal,10,'metal')
        wall(0,14.746,0,24.102,14.28,.47,snow,0,'mosaic')
        tile(0,7.193,0,15.59,1.566,.546)
        for(let y of [9.4,13.2,17,20.8]){
          pane(0,y,.304,14.051,3.821,.126,'#336285')
          for(let j=-4;j<=4;j++)b(j*1.713,y,.419,.084,3.83,.082,sash)
          for(const t of [-1,1]){
            pane(t*9.76,y,.302,3.66,2.114,.121,'#445868')
            b(t*9.76,y,.408,.122,2.198,.063,sash)
          }
          b(0,y+.721,.418,14.1,.093,.128,sash)
          b(0,y-1.901,.403,14.1,.092,.124,sash)
        }
        for(const s of sides) {
          tile(s*7.401,14.593,.416,1.419,15.681,.741)
          b(s*7.386,14.53,.811,.626,14.714,.075,ochre)
        }
        tile(0,22.61,.256,24.127,1.33,.929)
      })
    })
  }
}

