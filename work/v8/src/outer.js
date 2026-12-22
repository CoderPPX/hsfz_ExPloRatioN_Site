import {dezheng} from './dezheng.js'
import {meadow} from './meadow.js'
import {international} from './hfi.js'
import { auditorium } from './auditorium.js'
import { court } from './court.js'
import { sportsFoyer } from './sportsFoyer.js'
import {airVolley} from './airVolley.js'
import { diningX, diningZ } from './diningPlan.js'
import { canteen } from './canteen.js'
import { canteenFront } from './canteenFront.js'
import { residences } from './dorm.js'
// Shipai campus · outer buildings and sports grounds
// Dimensions are approximate. Geometry is generated locally from original primitives.
export function outer(w) {
  const PI = Math.PI, H = PI / 2, sides = [-1, 1];
  const W = '#f7f1df', porcelain = '#e6e5db', stone = '#b1b4ad',
    brick = '#af5138', rail = '#b2c8c6', shade = '#334c54', dark = '#25414c',
    ink = '#2d5170', glass = '#507785', jade = '#327f76', snow = '#fffef6';
  const b = (...a) => w.box(...a);
  const wall = (...a) => w.wall(...a);
  const pane = (x,y,z,sx,sy,sz,t=glass) => b(x,y,z,sx,sy,sz,t,0,'glass');
  const tile = (x,y,z,sx,sy,sz,t=porcelain) => b(x,y,z,sx,sy,sz,t,0,'tiles');
  const volume = (x,z,sx,h,sz,t) => wall(x,h/2,z,sx,h,sz,t,0,'tiles');
  const pave = (x,z,sx,sz) => b(x,.021,z,sx,.054,sz,'#d7d3c4',0,'stone');
  function across(num,spacing,fn) {
    for (let i=0;i<num;i++) fn((i-(num-1)*.5)*spacing,i);
  }
  function uprightText(text,x,y,z,sz,col,angle=0) {
    Array.from(text).forEach((ch,i)=>w.sign(ch,x,y-i*sz*1.15,z,sz,sz,col,'transparent',angle));
  }
  // Lines follow arcs in the x-z plane. Positive rotation brings local +z toward +x.
  function arc(cx,cz,y,r,a0,a1,n,width,color=snow) {
    const da=(a1-a0)/n;
    for(let j=0;j<n;j++) {
      const a=a0+da*(j+.5);
      b(cx+r*Math.sin(a),y,cz+r*Math.cos(a),2*r*Math.tan(da/2)+.018,.016,width,color,a);
    }
  }
  function strip(x,z,sx,sz,y=.086,c=snow) {b(x,y,z,sx,.012,sz,c);}
  function rectangle(x,z,sx,sz,th=.14,y=.086) {
    for(const s of sides) {strip(x+s*sx/2,z,th,sz,y);strip(x,z+s*sz/2,sx+th,th,y+.001);}
  }
  function flood(x,z,angle,height=17) {
    w.at(x,z,angle,()=>{
      wall(0,.64,0,.54,1.28,.54,stone);
      w.cyl(0,height/2,0,.12,.23,height,rail);
      b(0,height,0,2.96,1.76,.26,shade);
      for(const y of [-.4,.4]) across(4,.7,t=>b(t,height+y,.15,.59,.67,.15,'#fff6d0'));
      for(const s of sides) w.beam(0,height-2.5,0,1.2*s,height-.6,0,.055,rail);
    });
  }
  function goal(s) {
    const z=50*s, back=z+s*1.85;
    for (const k of sides) {
      wall(3.66*k,1.31,z,.12,2.46,.12,snow);
      w.beam(3.66*k,2.5,z,3.66*k,.08,back,.055,snow);
    }
    b(0,2.53,z,7.43,.12,.12,snow);
    b(0,.119,back,7.42,.073,.073,snow);
    w.hit(0,1.15,back-.37*s,7.37,2.15,.08);
    across(21,.333,x=>w.beam(x,2.49,z,x,.09,back,.014,W,4));
    for(let j=1;j<8;j++) b(0,.09+2.4*j/8,back-s*1.85*j/8,7.31,.022,.024,W);
  }
  function athletics(){
    w.group('田径运动场');
    w.at(4,-140,-.69,()=>{
      // Red running track, eight lanes, grass pitch and alternating mowing stripes
      // Use separate lane and grass surfaces so the overhead view stays stable.
      for (const s of sides) {
        w.cyl(0,.018,42*s,36.56,36.56,.053,'#869957',96,'grass');
        for(const [r,width,col] of [[40.23,7.42,'#bd584e'],[44.725,1.57,'#568981']]) {
          b(s*r,.021,0,width,.055,84,col,0,'track');
          for(let j=0;j<48;j++) {
            const a=(s<0?H:-H)+PI*(j+.5)/48;
            b(r*Math.sin(a),.021,42*s+r*Math.cos(a),
              (r+width/2)*2*Math.tan(PI/96)+.01,.055,width,col,a,'track');
          }
        }
      }
      b(0,.018,0,73.11, .053,84,'#829955',0,'grass');
      for (let lane=0;lane<=8;lane++) {
        const r=36.57+.91*lane;
        for(const s of sides){
          strip(s*r,0,.082,84,.069);
          arc(0,42*s,.069,r,s<0?H:-H,s<0?3*H:H,48,.087);
          if(lane<8) strip(s*(r+.455),s*(37-2.1*lane),.91,.16,.073);
        }
      }
      strip(40.15,40,7.44,.22,.073);
      strip(-40.15,-40,7.44,.22,.073);
      across(16,6.25,(z,i)=>b(0,.06,z,66,.015,6.25,i%2?'#90a85e':'#829c55',0,'grass'));
      rectangle(0,0,66,100);
      strip(0,0,66,.14);
      arc(0,0,.088,9.15,0,2*PI,48,.13);
      w.cyl(0,.087,0,.22,.22,.022,snow,16);
      for(const s of sides) {
        for (const [wid,len] of [[40.32,16.5],[18.32,5.5]]) {
          for(const k of sides) strip(wid*k/2,(50-len/2)*s,.15,len);
          strip(0,(50-len)*s,wid,.15);
        }
        const a=s>0?PI:0;
        arc(0,s*39,.088,9.15,a-.925,a+.925,16,.14);
        w.cyl(0,.087,s*39,.17,.17,.023,snow,16);
        goal(s);
        for (const k of sides) {
          w.cyl(k*33,.85,s*50,.026,.026,1.55,snow,6);
          b(k*33+.2,1.5,s*50,.4,.27,.025,'#ffb63b');
        }
      }
      for(const side of sides) {
        flood(-47,side*38,H);
        flood(57,side*40,-H);
      }
      // Separate red lettering panels along the track fence.
      wall(-46.2,.48,0,.21,.88,85,'#bb7c72',0,'mosaic')
      b(-46.2,2.58,0,.11,.094,85,'#95938a')
      across(20,4.36,z=>b(-46.2,1.84,z,.28,2.88,.3,'#cc9581'))
      across(216,.385,z=>b(-46.19,1.71,z,.038,1.81,.039,'#5b6771'))
      const slogan='每天锻炼一小时为祖国工作五十年'
      Array.from(slogan).forEach((c,i)=>{
        let z=((slogan.length-1)*.5-i)*4.73
        w.sign(c,-45.99,1.687,z,1.56,1.46,'#ad2436','#fffaf3',H)
      })
      // A training pair of white hurdles and a blue equipment store outside lanes.
      for(const z of [-27,-16,14,24]){
        const x=45.35
        for(const k of sides){
          b(x+k*.55,.12,z,.058,.063,.61,W)
          b(x+k*.55,.53,z,.05,.84,.053,ink)
        }
        b(x,.98,z,1.22,.11,.068,W)
        b(x,.985,z,.63,.105,.077,ink)
      }
      for(const x of [-8,-1.83]){
        wall(x,.764,62,5.86,1.39,2.16,'#355987',0,'brushed')
        b(x,1.49,62,6.05,.14,2.27,'#628bb5')
        across(22,.255,u=>b(x+u,.755,62,.062,1.3,2.22,'#4a749a'))
      }
      // Freestanding pennants beyond the start line, clear of the racing surface.
      for(const s of sides)for(let j=0;j<5;j++){
        const x=s*(11+2.18*j),z=55-j*.55
        w.cyl(x,.196,z,.26,.36,.29,'#928987',10)
        w.cyl(x,1.89,z,.027,.049,3.66,'#b09668',8)
        const col=['#1d71aa','#86416f','#3b8a96','#636eb5','#1d5084'][j]
        for(let m=0;m<6;m++){
          const h=.21*(m+.5),angle=Math.sin(m*.91)*.31
          b(x+h,3.22-h*.126,z+(.102*Math.cos(m*.91)),.232,.796,.026,col,angle)
        }
      }
      // Concrete terraces with a raised central press box and shallow ribbed canopy
      w.group('田径场看台');
      wall(51.9375,.69,0,9.675,1.38,83,'#e4dfd6',0,'tiles');
      for(let j=0;j<10;j++){
        let x=48.7+j*.85,y=1.55+j*.34;
        wall(x,(1.38+y)/2,0,.85,y-1.38,83,j%2?'#87aba1':'#97bfb2');
        for(const s of sides) {
          // Inlaid yellow H on the left bank seen from the infield.
          const pos=-26.5+2.81*s
          b(x-.166,y+.028,pos,.54,.072,1.42,'#ffbe28')
          b(x-.403,y-.132,pos,.066,.31,1.42,'#f4a923')
          if(j===4||j===5){
            b(x-.213,y+.028,-26.49,.53,.077,4.21,'#ffbe28')
            b(x-.408,y-.132,-26.49,.067,.31,4.21,'#f4a923')
          }
        }
        across(44,.646,(z,m)=>{
          if(m===9||m===34)return
          const n=(109*m+131*j+17*j*m)%7
          const orange=m<9||(m>25&&m<34)
          const c=orange?['#ca896c','#dc9a72','#9ea78e','#c08c7e','#ca997c','#98b098','#d59773'][n]
            :['#9dc3ad','#c3c9a0','#7daf94','#a4c79c','#bed2bc','#b7c794','#91b390'][n]
          b(x-.113,y+.064,z,.51,.117,.566,c)
          b(x+.114,y+.156,z,.081,.188,.56,c)
          b(x-.352,y+.123,z,.034,.043,.566,c)
        })
        for(const s of sides){
          b(x-.24,y+.006,15.89*s,.454,.16,1.17,'#bebeb7')
          b(x+.193,y+.104,15.89*s,.4,.237,1.17,'#d2cbb8')
        }
      }
      wall(57.37,2.55,0,1.19,5.1,83,'#c4c6c1');
      for(const s of sides) {
        for(let j=0;j<4;j++) {
          const z=s*(10.3*j+.024);
          w.beam(48.3,2.43,z,56.9,5.86,z,.055,rail);
          for(const x of [48.4,52.5,56.8]) w.cyl(x,2+(x-48.4)*.398,z,.045,.045,1.06,rail,6);
        }
      }
      for(let s of sides)w.beam(47.6,2.19,s*15.24,57.11,5.87,s*15.24,.068,W);
      b(47.3,2.14,0,.08,.08,83,rail);
      b(47.3,1.79,0,.052,.042,83,rail);
      across(22,3.9,z=>b(47.3,1.72,z,.062,.84,.063,rail));
      volume(59.3,0,4.5,8.6,29.3,porcelain);
      for(const s of sides){
        for(const z of [10.66,13.16])pane(56.94,7.04,z*s,.24,1.39,1.58,dark)
        pane(56.94,6.39,8.39*s,.16,2.62,.94,'#764843')
        b(56.73,7.14,9.69*s,.28,.78,.57,shade)
      }
      // School colours along the centre of the stand.
      w.at(56.925,0,-H,()=>{
        b(0,6.842,0,15.26,2.99,.136,'#f5e7a1')
        across(18,.164,(dy,k)=>b(0,6.842+dy,.074,15.24,.167,.016,
          ['#eecb57','#efcf6f','#f3d77e','#f6e2a5','#f3eab5','#f5eecd','#f4eed7','#ebece0','#c7e1dd'][k>>1]))
        w.sign('华 南 师 范 大 学 附 属 中 学',1.25,7.116,.099,11.66,1.34,'#623018')
        w.sign('The Affiliated High School of South China Normal University',1.25,6.172,.099,11.72,.625,'#463629')
        const c='#008974'
        for(let j=0;j<19;j++){
          const a=-.49+j*.171
          w.beam(-5.954+Math.cos(a)*.93,6.857-Math.sin(a)*.936,.134,
            -5.954+Math.cos(a+.175)*.93,6.857-Math.sin(a+.175)*.936,.134,.145,c,8)
        }
        for(let i=0;i<4;i++){
          const x=-6.99+i*.096,y=6.966+i*.325
          w.beam(x,y,.132,x+.708,y-.678,.132,.151,c,8)
          w.beam(x+.701,y-.67,.132,x+1.162,y-.895,.132,.113,c,8)
        }
        w.ball(-5.14,7.276,.123,.219,.219,.074,c)
        for(const s of sides) {
          b(8.27*s,6.9,.073,1.09,2.89,.146,'#563c34')
          pane(8.27*s,7.33,.166,.58,1.16,.127,dark)
          b(8.27*s,7.95,.164,1,.208,.113,'#b49153')
          b(8.27*s+.39,6.58,.194,.043,.27,.14,rail)
          for(let z of [9.74,11.57,14.064])b(z*s,7.073,.24,.073,1.45,.18,W)
          for(let z of [10.66,13.16])b(z*s,7.253,.244,1.67,.05,.123,W)
          b(9.468*s,7.677,.435,.38,.611,.459,'#222937')
        }
      })
      w.sign('华南师大附中   2025 年体育节之冬季长跑启动仪式',47.022,1.16,0,23.56,.89,'#ffe18e','#bd1924',-H)
      b(53,8.82,0,17,.37,32,porcelain);
      across(6,5.65,z=>{
        b(53,9.19,z,17,.47,.23,W);
        b(58,9.42,z,5,.1,3.2,'#556b79');
        w.beam(57.4,7.3,z,49.8,8.68,z,.16,porcelain);
      });
      b(44.54,8.98,0,.18,1.06,32.1,'#c05c53');
      across(5,7.42,z=>{
        b(44.65,9.61,z,.28,.22,.66,shade)
        b(44.49,9.61,z,.08,.16,.53,'#ffdca4',0,'light')
        b(51,8.55,z,.31,.15,.4,'#343737')
        b(51,8.45,z,.29,.045,.34,'#ffdc9c',0,'light')
      })
      b(57.28,5.95,0,.083,.065,82,rail)
      across(31,2.71,z=>b(57.27,5.52,z,.061,1.11,.056,rail))
      volume(56.7,-37.9,3.86,7.25,6.24,W)
      pane(54.66,6.39,-37.9,.27,.95,5.7,glass)
      b(56.65,7.33,-37.9,4.54,.19,6.83,W)
      for(const s of sides) {
        b(57.865,3,27*s,.27,3.3,21,porcelain);
        pane(57.99,2.6,s*27,.16,1.7,20);
        across(7,3,t=>b(58.11,2.6,27*s+t,.15,1.85,.16,W));
      }
      // Timing board and training goals tucked behind the track.
      wall(-43,5.45,60,.49,5.78,10.52,'#c1cad4')
      pane(-42.69,5.45,60,.151,5.25,10.04,'#192038')
      for(const s of sides)wall(-43,1.309,60+s*3.1,.264,2.62,.264,rail)
      for(let z of [-26,-17,-8]){
        for(let s of sides){
          const k=z+s*3.15
          w.beam(-44.56,.056,k,-44.56,2.292,k,.057,W)
          w.beam(-44.56,2.292,k,-45.88,.068,k,.048,W)
        }
        b(-44.56,2.292,z,.107,.108,6.4,W)
        b(-45.88,.11,z,.092,.088,6.4,W)
      }
      for(let z of [32,38,44]){
        for(let x of [34.04,35.34]) {
          w.cyl(x,.217,z,.024,.146,.348,'#ed642d',8)
          b(x,.091,z,.332,.074,.331,'#cb4e2b')
          w.cyl(x,.248,z,.072,.094,.056,W,8)
        }
      }
      // The public footbridge and podium are scenery beyond the campus boundary.
      w.group('天际线')
      w.at(-73,28,0,()=>{
        b(0,-.091,-18,29,.154,143,'#626d77')
        for(let i of [-1,1]){
          b(13.94*i,.015,-18,.217,.059,143,'#faefc8')
          b(16.52*i,.091,-18,4.78,.16,143,'#a4958e')
          across(16,9,z=>b(6.73*i,.015,z-18,.155,.06,4.26,'#fff8e8'))
        }
        b(0,5.84,0,38,.78,5.62,'#c5c2c5')
        b(0,5.48,0,38,.215,4.1,'#8b8c87')
        for(let s of sides){
          b(16.76*s,2.89,0,1.28,5.78,3.41,'#b5aca4')
          b(0,6.22,2.83*s,37.91,.316,.27,'#bad0d1')
          b(0,7.31,2.83*s,37.91,.093,.117,rail)
          across(42,.885,x=>b(x,6.76,2.83*s,.061,1.09,.076,W))
          // Two crossing suspension struts, a short flight at each end.
          w.beam(18.52*s,6.02,2.65*s,12.92*s,12.65,4.1*s,.42,porcelain)
          w.beam(12.92*s,12.65,4.1*s,-16.58*s,6.24,2.84*s,.316,porcelain)
          w.beam(12.92*s,12.65,4.1*s,-10.74*s,6.24,-2.84*s,.092,rail)
          for(let j=0;j<10;j++){
            const t=j*.087
            w.beam(s*(12.92-29.5*t),12.65-6.41*t,s*(4.1-1.26*t),
              s*(12.92-29.5*t),6.254,s*2.83,.035,rail)
          }
          for(let k of sides){
            w.beam(16.75*s,5.88,2.68*k,16.75*s,.24,21.39*k,.57,porcelain)
            for(let i=0;i<31;i++){
              const h=6.19-.19*i,z=(2.912+i*.613)*k
              b(16.75*s,h-.204,z,3.63,.408,.64,'#a09b90')
              for(let n of sides)b(16.75*s+n*1.74,h+.487,z,.066,1.08,.078,rail)
            }
            for(let n of sides)w.beam(16.75*s+n*1.74,7.18,2.774*k,16.75*s+n*1.74,1.304,21.59*k,.085,W)
          }
        }
      })
      // Curved pink commercial podium opposite the track.
      w.at(-111,-4,H,()=>{
        b(0,9,0,76,18,36,'#d48e91')
        b(0,3.75,18.42,76.72,7.51,1.21,'#845353')
        for(const y of [7.4,14.503,17.99])b(0,y,18.93,77,.396,1.341,'#e5dacc')
        across(13,5.72,(x,j)=>{
          pane(x,3.45,19.102,5.12,5.62,.25,'#4c5862')
          pane(x,11.151,18.432,4.36,5.282,.78,'#488185')
          pane(x,16.331,18.355,4.01,1.763,.683,'#506970')
          for(let y of [9.87,12.404])b(x,y,18.888,4.46,.103,.149,porcelain)
          if(j%3===1) {
            b(x,11.24,19.025,2.68,5.32,.256,['#9c3a3b','#226a94','#fff7d6'][Math.floor(j/3)%3])
            for(let i=0;i<6;i++)b(x,12.998-i*.576,19.168,1.991-(i%3)*.201,.248,.045,'#efd589')
          }
          b(x,4.59,19.413,4.6,2.6,.171,j%2?'#295e7d':'#e7e4d7')
        })
        w.sign('天 河 科 技 街',2.32,16.825,19.988,15.45,2.691,'#b62334','#f8f1ed')
        for(let i=0;i<29;i++)w.bush(i*2.66-37,18.89,17.34,1.944,1.23,1.82,'#486641')
        // Recessed glazing, rounded balcony stacks, roof coping and antennae.
        b(0,50,0,44,70,28,'#c88f91')
        b(0,84.8,0,45.41,.721,29.5,'#7e767b')
        b(0,86,0,27,2,22,'#908886')
        w.cyl(-4,90.21,3,.087,.21,8,'#697383',6)
        for(const s of sides){
          b(22.17*s,50.96,-1,4.5,67.41,20,'#b57e83')
          across(19,3.326,y=>pane(24.46*s,y+51,-1,.217,1.826,15.14,'#4d6475'))
          for(let x of [2.36,11.45,16.52]){
            w.cyl(x*s,51,13.65,2.67,2.67,66,'#d3a8a3',12)
            for(const d of [-1,0,1]){
              b(x*s+d*1.24,51,16.41-.327*Math.abs(d),.089,65.95,.12,'#d3c0b9')
            }
            across(20,3.231,(y,k)=>{
              w.cyl(x*s,51.31+y,13.65,2.753,2.753,1.47,Math.floor(k+x)%3?'#506375':'#73828c',12)
              pane((x+3.41)*s,51.31+y,14.18,1.187,1.82,.372,'#475261')
              b((x+3.42)*s,50.23+y,14.397,.88,.46,.44,'#dad7cd')
            })
          }
          for(let x of [5.212,8.465,19.54,21.23])b(x*s,51.41,14.69,.37,66.8,1.43,'#a16b73')
        }
      })
      for(const [x,z,h,d] of [[-121,69,39,24],[-125,104,57,27],[-115,145,50,31],[-121,-52,67,22],[170,-106,74,29]]){
        w.at(x,z,x<0?H:-H,()=>{
          b(0,h/2,0,d,h,19,x>0?'#dfc694':z===104?'#405061':z===145?'#e5e9ee':'#b8bbc2')
          b(0,h,0,d+.68,.677,19.5,stone)
          b(0,h+1.436,0,d*.53,3.05,15,'#979b9b')
          for(let y=3;y<h-1;y+=3.53){
            pane(0,y,9.63,d*.93,1.754,.336,z===104?'#316489':'#495e72')
            for(const s of sides) {
              pane((d*.5+.047)*s,y,0,.16,1.754,16.61,'#526472')
              if(x>0)b(d*.195*s,y-1,10.384,d*.241,1.388,1.818,'#cb8066')
            }
          }
          across(7,d*.147,u=>b(u,h/2,9.994,.701,h,.617,x>0?'#ead5ad':z===104?'#304e69':'#d1d3ce'))
        })
      }
      // Street canopy is kept clear of the span and of the line of sight to the sign.
      for(const [x,z] of [[-89,52],[-84,58],[-67,62],[-64,71],[-58,80],[-65,-31],[-66,-41],[79,-28],[77,-38],[81,-49],[78,-57]]){
        const height=9.7+2.19*Math.sin(z*.3)
        w.beam(x,0,z,x+.331,height,z,.309,'#645643')
        for(let i=0;i<7;i++){
          const dx=3.03*Math.cos(i*2.4),dz=3.66*Math.sin(i*2.4),y=height+1.95*Math.sin(i*1.7)
          w.beam(x,height*.554,z,x+dx,y,z+dz,.127,'#594c37')
          w.bush(x+dx,y,z+dz,3.21,4.04,3.67,['#436942','#607f43','#366249','#4f7648'][i%4])
        }
      }
      w.group('田径场看台')
    });
  }
  function hoop(s) {
    const x=s*14.88;
    wall(x,1.25,0,.36,2.36,.5,'#205879');
    w.beam(x,2.21,0,12.8*s,3.25,0,.114,rail);
    w.beam(x,2.21,0,12.8*s,3.8,0,.077,rail);
    pane(12.8*s,3.54,0,.091,1.18,1.82,'#96c4c3');
    for(const d of sides) {
      b(12.74*s,3.54,d*.87,.065,1.17,.069,W);
      b(12.74*s,3.54+d*.55,0,.067,.07,1.8,W);
      b(12.7*s,3.36,.29*d,.046,.46,.045,brick);
      b(12.7*s,3.36+.223*d,0,.04,.042,.6,brick);
    }
    b(12.65*s,3.12,0,.14,.05,.125,'#e9662f');
    arc(12.36*s,0,3.115,.226,0,2*PI,12,.052,'#e95529');
    for(let i=0;i<8;i++){
      const a=PI*i/4, ux=Math.sin(a), uz=Math.cos(a);
      w.beam(12.36*s+.22*ux,3.1,.22*uz,12.36*s+.15*ux,2.73,.15*uz,.011,W,4);
    }
  }
  function courts(){
    w.group('室外球场');
    b(-81,.035,102,94,.055,19,'#bd6853');
    for(const x of [-112,-80]){
      w.at(x,102,0,()=>{
        b(0,.066,0,28,.01,15,'#558e80');
        rectangle(0,0,28,15,.084);
        strip(0,0,.092,15);
        arc(0,0,.089,1.8,0,2*PI,24,.08);
        for(const s of sides) {
          b(s*11.1,.075,0,5.8,.006,4.9,'#cb7652');
          rectangle(s*11.1,0,5.8,4.9,.084,.091);
          arc(s*8.2,0,.09,1.8,0,2*PI,24,.08);
          arc(s*12.42,0,.09,6.75,s>0?PI:0,s>0?2*PI:PI,28,.083);
          for(const k of sides) strip(s*13.23,k*6.75,1.62,.083);
          hoop(s);
        }
      });
    }
    w.at(-49,102,0,()=>{
      b(0,.066,0,23.77,.01,10.97,'#748f73');
      rectangle(0,0,23.77,10.97,.088);
      rectangle(0,0,23.77,8.23,.088);
      strip(0,0,12.8,.09);
      for(const s of sides) {
        strip(s*6.4,0,.086,8.23);
        wall(0,.637,s*6,.122,1.21,.122,ink);
      }
      wall(0,1.1,0,.065,.087,12,W);
      for(let j=1;j<=6;j++) b(0,.18+j*.12,0,.023,.021,12,shade);
      across(48,.25,z=>b(0,.624,z,.021,.93,.017,shade));
    });
    // Light perimeter rail with wide, walkable openings from the north.
    for(const [x,len,z] of [[-81,93,111.3],[-122,11,92.7],[-96,26,92.7],[-64,26,92.7],[-40,11,92.7]]){
      for(const y of [.32,1.32,3.8]) b(x,y,z,len,.064,.059,'#295551');
      wall(x,.16,z,len,.27,.2,'#315c54');
      across(1+Math.round(len/3.6),len/Math.round(len/3.6),px=>b(x+px,1.95,z,.08,3.8,.079,'#315c54'));
    }
    for(const x of [-127.6,-64.5,-34.4]) {
      wall(x,.15,102,.21,.26,18.7,'#315c54');
      for(const y of [.32,1.32,3.8]) b(x,y,102,.063,.062,18.74,'#295551');
      across(6,3.71,z=>b(x,1.95,102+z,.08,3.8,.08,'#315c54'));
    }
    flood(-95,93.3,0,9);flood(-65,93.3,0,9);
  }
  // A strip of recessed curtain wall with slender muntins and separate sill.
  function frame(x,y,z,width,height,nx,ny,col=glass,mullion=W) {
    pane(x,y,z,width,height,.128,col);
    across(nx+1,width/nx,dx=>b(x+dx,y,z+.092,.084,height+.12,.089,mullion));
    across(ny+1,height/ny,dy=>b(x,y+dy,z+.094,width+.19,.093,.102,mullion));
  }
  function doors(x,z,width=6,medium=dark) {
    frame(x,1.59,z+.08,width,3.08,Math.max(4,Math.round(width/1.16)),1,medium,rail);
    b(x,2.55,z+.19,width,.089,.09,rail);
    for(const s of sides) b(x+s*.15,1.28,z+.2,.05,.56,.08,porcelain);
  }
  function cover(x,z,width,length,y=3.37,clr=W) {
    wall(x,y,z+length/2,width,.27,length,clr);
    b(x,y-.15,z+length-.05,width+.01,.11,.17,shade);
    for(const s of sides) wall(x+s*(width/2-.65),y/2,z+length-.56,.32,y,.32,porcelain);
  }
  function gym() {
    w.group('体育馆');
    w.at(-84,-42,-.34,()=>{
      pave(0,0,41,73);
      // Split the east facade at the two public doors. Above them the original
      // elevations are continuous, including the roof of the assembly hall.
      function piers(length,fn){
        fn(0,9.68)
        for(const s of sides)fn(s*(length/2+8.88)/2,length/2-8.88)
      }
      // Keep a clear passage through the northeast end to the running track.
      const ends=(s,fn)=>{
        if(s>0)fn(0,37.5)
        else{fn(-6.19,25.12);fn(14.27,8.96)}
      }
      for(const s of sides)ends(s,(x,d)=>volume(x,s*30.54,d,11.91,7.92,brick))
      wall(8.08,7.66,-30.54,3.46,8.50,7.92,brick,0,'tiles')
      volume(-18.55,0,.4,11.91,53.16,brick)
      piers(53.16,(z,d)=>volume(18.55,z,.4,11.91,d,brick))
      wall(18.55,7.57,0,.4,8.68,53.16,brick,0,'tiles')
      for (const s of sides) {
        wall(18.57*s,19.55,0,.36,15.3,69,brick,0,'tiles')
        wall(0,19.55,34.32*s,36.81,15.3,.36,brick,0,'tiles')
      }
      for(const s of sides)ends(s,(x,d)=>tile(x,1.06,s*30.63,d+.04,2.1,8.09,'#8c7870'))
      tile(-18.65,1.06,0,.5,2.1,53.18,'#8c7870')
      piers(53.18,(z,d)=>tile(18.65,1.06,z,.5,2.1,d+.04,'#8c7870'))
      b(0,27.25,0,38,.29,69.5,W);
      // Wide silver barrel roof with a regular standing seam rhythm
      for(let i=-6;i<=6;i++){
        const x=i*2.62, y=29.4-x*x*.0068;
        w.tilt(x,y,0,2.72,.36,65,'#d2d7d4',0,-x*.0136,'metal');
        if(i%2===0) b(x,y+.22,0,.085,.129,65.1,'#87999c');
      }
      for(const s of sides) {
        b(18*s,27.6,0,.36,.95,69,brick);
        w.at(18.75*s,0,s*H,()=>{
          const lower=(length,fn)=>s<0?fn(0,length):piers(length,fn)
          lower(53,(x,d)=>tile(x,1.94,.08,d,2.6,.31,porcelain))
          tile(0,9.05,.08,53,11.62,.31,porcelain)
          for(const y of [3.11,10.27,13.54]){
            const hh=y===3.11?4.32:y===10.27?3.68:.93;
            if(s>0&&y===3.11){
              piers(52.15,(x,d)=>pane(x,y,.3,d,hh,.19,'#843e2e'))
              pane(0,4.255,.3,52.15,2.03,.19,'#843e2e')
            }else pane(0,y,.3,52.15,hh,.19,y===3.11?'#843e2e':dark)
            across(32,1.61,x=>{
              if(s>0&&y===3.11&&Math.abs(Math.abs(x)-6.86)<2.08)b(x,4.255,.43,.093,2.03,.081,W)
              else b(x,y,.43,.093,hh,.081,W)
            })
          }
          frame(0,18.66,.14,53.5,7.58,31,3,'#648c93',porcelain);
          across(9,6.45,x=>{
            if(s>0&&Math.abs(x)===6.45)tile(x,9.06,.44,.91,11.64,.58,W)
            else tile(x,7.44,.44,.91,14.88,.58,W)
            b(x,22.85,.14,5.2,.37,.47,'#823b2c');
            for(const dy of [-.35,0,.35]) b(x,24.63+dy,.09,5.04,.19,.14,'#e8c9aa');
          });
          lower(53,(x,d)=>w.hit(x,6,.44,d,12,.48))
          for(const signSide of sides) {
            uprightText('体育馆',signSide*30.25,19.34,.116,2.32,W);
          }
          if(s>0) gymEntrance();
        });
        w.at(0,s*34.5,s>0?0:PI,()=>{
          tile(0,14.94,.09,26.6,23.75,.33,W);
          for(let j=0;j<6;j++) {
            let y=5.52+j*3.85;
            pane(0,y,.33,25.3,2.47,.16,dark);
            b(0,y-1.47,.34,25.3,.53,.14,brick);
            b(0,y+.83,.47,25.4,.09,.083,porcelain);
            b(0,y-.75,.47,25.4,.09,.083,porcelain);
            across(18,1.43,x=>b(x,y,.44,.09,2.47,.091,W));
          }
          across(7,4.28,x=>tile(x,14.9,.49,.81,23.7,.435,porcelain));
          for(const k of sides){
            frame(k*15.5,14.25,.21,4.23,21.7,3,12,k===s?'#557e89':'#5b817e');
            tile(k*17.89,13.8,.24,1.12,26,.65,brick);
          }
          doors(0,.11,12);
          if(s<0) {
            wall(0,.33,1.78,13,.61,2.98,stone);
            for (let i=0;i<3;i++) b(0,.13+.139*i,3.84-.31*i,11,.21,.33,porcelain);
            for(let i=-1;i<=1;i++) {
              const height=i===0?14.3:13.7;
              w.cyl(i*2,height/2+.5,2.42,.054,.11,height,rail,10,'metal');
              w.ball(i*2,height+.55,2.42,.104,.104,.104,'#f2c666');
            }
          }
        });
      }
      w.at(-1.4,0,0,()=>w.planScale(.79,()=>{
        court(w)
        auditorium(w)
      }))
      sportsFoyer(w)
    });
  }
  function gymEntrance(){
    // Pink granite grid, flush fountain nozzles and the three shallow front steps.
    b(0,.036,6.2,29,.057,11.6,'#d3c0af',0,'granite')
    across(13,2.26,x=>{
      b(x,.069,6.2,.153,.007,11.5,'#b48881')
      for(let j=0;j<5;j++) b(x,.075,2.0+2.26*j,.171,.008,.174,'#826566')
    })
    for(let j=0;j<5;j++)b(0,.068,2+2.26*j,28.6,.007,.153,'#b48881')
    for(const s of sides)for(let j=0;j<3;j++){
      const x=s*(5+1.15*j)
      w.cyl(x,.08,7.25,.176,.176,.02,'#85837e',16,'brushed')
      w.cyl(x,.091,7.25,.055,.055,.006,'#252a2e',12)
    }
    for(let j=0;j<3;j++){
      const d=2.68-j*.314, h=.155*(j+1)
      b(0,h/2,.35+d/2,22.4,h,d,j===2?'#aa8074':'#a9928e',0,'granite')
      b(0,h,.35+d,22.41,.035,.096,'#efd7bf')
    }
    tile(0,6.155,.73,20.5,5.83,.15,'#aa4f38')
    tile(0,1.845,.73,9.68,2.79,.15,'#aa4f38')
    w.hit(0,1.85,.938,9.68,2.8,.361)
    w.hit(0,5.81,.834,20.5,5.16,.4)
    for(const s of sides){
      // Keep the folded glass leaves to the sides of the walkable doorway.
      b(s*6.86,3.229,.327,4.08,.159,1.638,'#b8c6bf',0,'brushed')
      b(s*6.86,3.109,.413,1.626,.084,.16,'#ffefd6',0,'light')
      w.hit(s*6.86,3.22,.327,4.08,.219,1.638)
      tile(s*9.565,1.845,.73,1.37,2.79,.15,'#aa4f38')
      frame(s*6.86,5.61,.86,5.84,4.69,6,3,'#2e4142','#afb6b1')
      w.sign('体 育 馆',s*6.86,3.69,1.051,3.71,.697,'#f7ecd7','#224759')
      w.hit(s*10.4,2,.913,3.04,4,1.18)
      w.hit(s*3.46,2,1.27,1.04,4,.52)
      for(const t of [-1,1]){
        const jamb=s*6.86+t*2.015
        frame(s*6.86+t*2.465,1.853,.861,.89,2.762,1,1,'#2e4142','#afb6b1')
        b(jamb,1.85,1.056,.124,2.78,.157,'#d3d4c6')
        b(jamb,1.85,.242,.093,2.78,1.58,'#d3d4c6')
        b(jamb-t*.056,1.808,.257,.045,2.58,1.499,'#406467',0,'glass')
        for(const h of [.522,1.314,3.071])b(jamb-t*.093,h,.264,.047,.072,1.537,rail,0,'brushed')
        b(jamb-t*.132,1.632,-.343,.039,.681,.038,porcelain,0,'brushed')
        for(const h of [1.345,1.932])b(jamb-t*.119,h,-.343,.091,.042,.038,rail)
        w.hit(jamb,1.85,.242,.304,2.78,1.73)
      }
      for(const x of [3.46,10.33]){
        b(s*x,4.59,.97,.99,8.31,.49,'#e8e5d8',0,'mosaic')
        b(s*x,.93,1.2,1.04,1.01,.6,'#96827a',0,'granite')
        b(s*x,5.6,1.24,.13,3.87,.091,'#563f39')
        b(s*x,7.35,1.3,.56,.93,.15,'#564a49')
        w.cyl(s*x,7.19,1.556,.098,.062,.24,'#543632')
        w.ball(s*x,7.43,1.55,.217,.217,.217,'#fff1aa','light')
      }
      b(s*11.36,4.04,.94,.96,7.38,.66,brick,0,'tiles')
      b(s*11.36,1.23,1.14,1.1,1.58,.92,'#858387',0,'granite')
    }
    // Ceremonial posters use only text. No faces or signatures are embedded.
    b(0,4.15,.914,5.92,7.37,.22,'#ad2634')
    w.sign('华南师范大学附属中学',0,7.1,1.045,4.1,.46,'#ffe2a4')
    w.sign('家 · 国 · 天 下',0,5.39,1.045,5.16,.94,'#ffe8ac')
    w.sign('十八岁成人典礼',0,4.55,1.045,3.41,.48,'#ffe4a2')
    w.sign('2024 年 10 月',0,2.83,1.045,2.18,.31,'#f8d4a2')
    for(let k=0;k<4;k++){
      b(-3.46,2.44+k*.46,1.29,.83,.395,.075,k===2?'#e8af54':'#c9c4ad',0,'brushed')
    }
    b(0,8.48,2.6,23.9,.45,4.65,'#a94432')
    b(0,8.22,2.6,23.83,.13,4.62,W)
    across(13,1.78,x=>b(x,8.13,3.15,1.16,.056,.26,'#ffefd4',0,'light'))
    b(0,8.96,4.815,5.41,1.29,.255,'#8a3327')
    w.sign('体  育  馆',0,8.97,4.964,5.06,1.24,'#ffecc6','#8a3327')
    // Sloping timber fins above the side entrance and inset memorial plaques.
    for(let k=0;k<20;k++){
      const x=12.04+k*.42,h=4.46-k*.14
      b(x,8.52-h/2,1.02,.12,h,.2,'#5c3527',0,'wood')
    }
    for(let i=0;i<3;i++)b(15.99,2.22+i*.24,.84,7.03,.083,.11,'#99877c',0,'brushed')
  }
  function dorm(index) {
    if(index===1)residences(w)
    w.group('自华园 · 林荫道')
    if (index < 3) {
      const pathZ = index===1 ? -17.5 : 14;
      b(140,.014,pathZ,84,.036,6,'#e0d6ce',0,'stone');
      for(const s of sides) {
        for(const offset of [1.22,2.6]) b(140,.034,pathZ+s*offset,84,.008,.115,'#b47868');
        // Pairs of covered noticeboards frame the path into the garden.
        const z0=pathZ+s*2.74;
        wall(103,1.48,z0,6.55,1.39,.12,shade);
        pane(103,2.61,z0,6.93,.12,1.25,'#668f88');
        across(5,1.29,x=>{
          b(103+x,1.49,z0-.069*s,1.17,1.22,.052,'#e8e4da');
          b(103+x,1.92,z0-.11*s,1.04,.16,.055,ink);
          b(103+x-.27,1.34,z0-.11*s,.455,.71,.056,'#a2c4c4');
          b(103+x+.27,1.34,z0-.11*s,.45,.71,.056,'#cbd4c8');
        });
        across(3,3.1,x=>b(103+x,1.3,z0,.093,2.58,.17,shade));
      }
      across(13,6.55,x=>b(140+x,.034,pathZ,.14,.011,5.3,'#b47868'));
    }
  }
  function dining() {
    w.group('师生食堂');
    w.at(diningX,diningZ,-H,()=>{
      pave(0,-11,46,54)
      // Keep the service wing behind the restaurant, clear of the south court.
      volume(0,-26.2,42,12.58,25.4,'#e2d9bd')
      wall(0,7.78,0,42,8.04,27,'#e9e0cb',0,'tiles')
      canteen(w);canteenFront(w)
      b(0,11.97,0,43,.37,27.48,W)
      b(0,12.82,-26.4,43,.47,25.52,W)
      for(const [x,z,width,angle,base] of [[0,-38.9,41.3,PI,0],[21,-26.2,24.8,H,0],[-21,-26.2,24.8,-H,0],[21,0,26,H,1],[-21,0,26,-H,1]]){
        w.at(x,z,angle,()=>{
          for(let j=base;j<3;j++){
            const y=1.98+j*3.9
            pane(0,y,.069,width,2.65,.146,j===0?dark:'#748986')
            b(0,y+.78,.179,width,.09,.088,rail)
            tile(0,y+1.53,.36,width+.65,.47,1.06,W)
            across(Math.round(width/1.58),1.56,u=>b(u,y,.149,.115,3.1,.108,porcelain))
          }
          const m=Math.round(width/5.7)
          across(m+1,width/m,u=>tile(u,5.86+1.95*base,.37,.51,11.71-3.9*base,.86,W))
        })
      }
      for(const k of sides){
        b(11*k,13.68,-26,9.76,1.4,5.28,stone)
        across(3,3,x=>w.cyl(x+11*k,14.47,-26,1.07,1.12,.39,shade))
      }
    })
  }
  function pool() {
    w.group('华附游泳馆');
    w.at(156,67,0,()=>{
      pave(0,0,83,37);
      volume(0,0,80,13,34,W);
      b(0,13.08,0,81,.54,35,porcelain);
      across(9,3.87,z=>b(0,13.44,z,79,.26,.17,rail));
      for(const s of sides) {
        w.at(0,s*17,s>0?0:PI,()=>{
          frame(0,7.3,.14,77,9.9,46,5,'#43879b','#92b6b7');
          across(9,9.69,u=>w.cyl(u,6.53,.39,.44,.44,12.7,porcelain,12,'tiles'));
          wall(0,1.27,.51,77.4,2.49,.69,'#48684b');
          doors(-28,.87,10);
          cover(-28,.34,13,2.7,3.79);
          tile(-16,7.55,.77,6.8,15.1,1.26,W);
          pane(-19.44,8.2,.97,.94,15.71,.62,'#329398');
          b(-16,17.31,.8,7.37,.42,2.73,W);
          for(const u of [-18.98,-13.02]) b(u,16.06,.9,.49,2.61,.48,rail);
          for(const h of [15.6,16.2,16.8])b(-16,h,1.24,6.34,.1,.099,rail);
          uprightText('华附游泳馆',-16,13.56,1.456,1.54,ink);
        });
        w.at(s*40,0,s*H,()=>{
          frame(0,7.21,.12,32,9.16,15,5,'#428498',rail);
          across(5,7.63,t=>b(t,6.5,.48,.58,12.74,.56,W));
          if(s<0) w.sign('华附游泳馆',0,5.63,.94,11,1.88,W,ink);
        });
      }
    });
  }
  function staff() {
    w.group('教工宿舍');
    for(const z of [-205,-177]) {
      w.at(113,z,0,()=>{
        volume(0,0,60,19.86,13,porcelain);
        b(0,19.96,0,60.45,.45,13.69,W);
        for(const s of sides){
          w.at(0,6.5*s,s>0?0:PI,()=>{
            for(let j=0;j<6;j++) {
              pane(0,1.85+j*3.26,.047,58.7,1.94,.17,'#587378');
              tile(0,.72+j*3.26,.36,59.2,.53,.89,j===0?'#ae7057':W);
            }
            across(19,3.25,x=>tile(x,9.8,.28,.66,19.6,.61,porcelain));
            for(const k of sides) {
              tile(k*13,9.84,.6,4.2,19.6,.83,'#c68872');
              pane(k*13,10.46,1.02,1.4,16.62,.17);
            }
          });
        }
      });
    }
    w.at(125,-123,0,()=>{
      volume(0,0,40,63,18,'#e8d6bc');
      volume(0,0,19,65,36,porcelain);
      for(const s of sides){
        w.at(0,0,s>0?0:PI,()=>{
          for(let j=0;j<20;j++) {
            const y=1.8+j*3.14;
            pane(0,y,9.03,38,1.82,.12,'#586f77');
            pane(0,y,18.06,17.26,1.78,.16,'#4c737e');
            b(0,y-1.05,18.29,18.69,.56,.71,'#daa98a');
            pane(20.03,y,0,.17,1.91,16.25,glass);
            pane(9.56,y,0,.16,1.91,34.8,glass);
          }
          across(11,3.7,x=>b(x,31.36,9.21,.92,62.72,.47,W));
          across(6,3.39,x=>b(x,31.36,18.29,.74,62.71,.64,W));
          across(5,3.98,z=>b(20.15,31.36,z,.45,62.71,.84,W));
          across(10,3.79,z=>b(9.72,31.36,z,.45,62.71,.69,W));
        });
      }
      b(0,63.34,0,40.7,.69,18.54,W);
      b(0,65.23,0,19.39,.52,36.67,W);
      tile(0,66.8,0,12,2.85,15,stone);
    });
  }
  athletics();
  courts();
  gym();
  const before=w.seed
  dezheng(w)
  w.seed=before
  for(let j=0;j<120;j++)w.rand()
  dorm(1);dorm(2);
  international(w);
  meadow(w);
  dining();
  airVolley(w);
  pool();
  staff();
}

