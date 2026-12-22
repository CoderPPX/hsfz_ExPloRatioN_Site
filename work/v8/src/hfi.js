// 石牌 · 奥翔楼. West entrance (101,30) faces the garden and SE lift.
// The three public floors use a common, open return stair.
export function hfiHeight(x,z,prev) {
 const u=x-119,v=z-30
 if(x<101 && x>=94.55 && Math.abs(v)<3.5)
   return .069+.12*Math.min(3,Math.floor((x-94.55)/.38))
 if(u < -18 || u>57.3 || v< -7.3 || v>7.15)return null
 const level=i=>i?4.05*i:.429
 if(u<.5 && u>=-6.45 && v< -2 && v> -6.85){
   let q=Math.min(.5,(.5-u)/9.8)
   if(v< -4.425)q=1-q
   const j=Math.max(0,Math.min(1,Math.round(prev/4.05-q)))
   if(prev>7.95 && v>=-4.425 && u>-.2)return 8.1
   return level(j)+(level(j+1)-level(j))*q
 }
 return level(Math.min(2,Math.max(0,Math.round(prev/4.05))))
}
export function international(w){
 const pi=Math.PI,H=pi/2,sides=[-1,1]
 const white='#f0eee4',ink='#253745',grey='#b1b7b9',gold='#e9cb83',timber='#bd804b',sea='#2a7375',oak='#dda668',dark='#233c43',jade='#99c5bd'
 const b=(x,y,z,d,h,t,c,m='plain')=>w.box(x,y,z,d,h,t,c,0,m)
 const wall=(x,y,z,d,h,t,c,m='tiles')=>w.wall(x,y,z,d,h,t,c,0,m)
 const pipe=(a,k,r=.033,c=grey)=>w.beam(...a,...k,r,c,9,'brushed')
 const sign=(s,x,y,z,d,h,c=white,g='transparent',a=0)=>w.sign(s,x,y,z,d,h,c,g,a)
 const glow=(x,y,z,d=2.4)=>b(x,y,z,d,.065,.205,'#fff8d9','light')
 function fan(x,y,z,r,h){
   b(x,y-h/2,z,r*2,h,.104,dark,'glass')
   for(let i=0;i<22;i++){
    const a=(i+.5)*pi/22
    b(x+r*.5*Math.cos(a),y,z,.055+r*Math.sin(a)*pi/22,r*Math.sin(a)*2,.098,'#34585e','glass')
    if(i%5===0)pipe([x,y,z+.08],[x+r*Math.cos(a),y+r*Math.sin(a),z+.08],.04,white)
    pipe([x+r*Math.cos(a-pi/44),y+r*Math.sin(a-pi/44),z+.07],[x+r*Math.cos(a+pi/44),y+r*Math.sin(a+pi/44),z+.07],.06,white)
   }
   b(x,y,z+.09,2*r,.075,.06,white)
   b(x,y-h/2,z+.09,.08,h,.07,white)
 }
 w.at(119,30,0,()=>{
   w.group('奥翔楼 · HFI 西门')
   b(19.5,.013,0,75,.09,24,'#c2b4a5','stone')
   // Local +Z points west from here; local +X is south. The stair edge
   // positions are the same contacts as hfiHeight, including its level apron.
   w.at(-18,0,-H,()=>{
     const rose='#b17c6e', seam='#724e42', rim='#564843', glassFrame='#314041'
     b(0,.014,3.225,14.32,.105,6.45,'#96928c','stone')
     for(let k=0;k<3;k++){
       const run=6.45-.38*(k+1),top=.189+.12*k
       b(0,top-.06,run/2,6.99,.12,run,'#999794','granite')
       b(0,top-.013,run-.023,6.99,.022,.052,'#c2bfb3','granite')
       b(0,top-.095,run+.002,6.98,.023,.005,'#65625f')
       for(const offset of [.067,.095,.123])b(0,top+.001,run-offset,6.982,.003,.008,'#686664')
       for(let j=-2;j<=2;j++)b(j*1.364,top-.061,run+.004,.005,.116,.007,'#69696a')
       sign('小心台阶',2.01,top-.059,run+.008,.384,.078,'#28312b','#dfc16d')
     }
     for(let j=-2;j<=2;j++)b(j*1.364,.43,2.538,.005,.002,5.069,'#747470')
     for(let i=1;i<8;i++)b(0,.43,.626*i,6.953,.002,.006,'#747470')
     for(const s of sides){
       // Low clipped hedges keep the sightline through the canopy open.
       b(s*5.196,.122,3.162,3.349,.119,5.726,'#a2a4a0','granite')
       w.hit(s*5.196,.342,3.162,3.349,.56,5.726)
       b(s*5.196,.186,3.162,3.14,.05,5.54,'#759052','grass')
       for(let j=0;j<21;j++)w.bush(s*(4.14+j%3*1.04),.328,.908+Math.floor(j/3)*.747,.584,.263,.533,j%2?'#728d30':'#849e37')
       for(let j=0;j<10;j++)w.bush(s*3.925,.432,.897+.522*j,.39,.268,.414,j%2?'#70902f':'#a4b837')
       wall(s*5.112,2.013,0,3.802,4.026,.176,white)
       b(s*5.082,2.234,.113,3.638,3.472,.09,'#223d3d','glass')
       for(const q of [-1,0,1])b(s*5.082+q*.939,2.234,.172,.038,3.482,.041,glassFrame)
       b(s*5.082,2.712,.166,3.638,.193,.032,'#738684','metal')
       wall(s*2.94,1.998,.12,.64,3.996,.78,'#303d3c','granite')
       b(s*1.95,1.805,.168,1.37,2.746,.057,'#698d8b','jindeGlass')
       for(const x of [1.27,2.617])b(x*s,1.807,.231,.053,2.758,.058,'#525c59','metal')
       b(s*1.396,1.59,.294,.028,1.259,.036,'#c3b791','brushed')
       for(const y of [1.029,2.148])b(s*1.396,y,.243,.033,.037,.123,grey,'metal')
       w.hit(1.951*s,1.824,.17,1.396,2.769,.152)
       // Panelled rose-brown columns stand on the existing planted strips.
       b(s*3.867,2.213,5.161,.391,4.063,.458,rose,'metal')
       b(s*3.867,.272,5.161,.434,.209,.489,rim,'granite')
       b(s*3.867,2.213,5.394,.012,4.021,.011,seam)
       for(let j=1;j<=3;j++)b(s*3.867,.197+1.006*j,5.161,.399,.014,.469,seam)
       b(s*3.867,3.769,5.453,.149,.238,.107,'#262829')
       b(s*3.145,4.099,2.835,1.401,.212,4.716,'#deded6')
       b(s*2.408,4.039,2.715,.065,.058,3.97,'#ffebba','light')
       b(s*2.956,2.252,.529,.441,.253,.049,s>0?'#b79151':'#232944','metal')
       sign(s>0?'国际部':'HFI',s*2.956,2.255,.558,.354,.132,s>0?rim:white)
     }
     // Skylight in a deep coffer, carried by a dark cross grid.
     b(-5.383,4.112,2.682,3.144,.249,5.037,'#d2d1c6')
     b(0,4.076,.402,7.723,.207,.791,'#d9d6ca')
     b(0,4.084,4.998,7.723,.218,.664,'#d9d6ca')
     b(0,4.317,2.74,4.944,.039,3.973,'#8fb2be','jindeGlass')
     for(let j=0;j<=3;j++)b(-2.435+j*1.624,4.189,2.728,.067,.229,3.998,glassFrame,'metal')
     for(let j=0;j<=5;j++)b(0,4.244,.761+j*.787,4.939,.12,.061,glassFrame,'metal')
     b(-1.362,4.414,5.367,11.134,.527,.315,'#bb9581','metal')
     for(let i=1;i<11;i++)b(-6.929+1.012*i,4.408,5.528,.012,.495,.012,seam)
     for(const y of [4.146,4.687])b(-1.362,y,5.378,11.221,.073,.422,rim,'metal')
     // Solid gold HFI monogram, slightly proud of the canopy edge.
     for(const x of [-.321,-.094,.001,.28])b(x,4.418,5.583,.052,.327,.092,gold,'metal')
     b(-.203,4.418,5.583,.204,.047,.089,gold,'metal')
     b(.101,4.558,5.583,.192,.047,.089,gold,'metal')
     b(.094,4.418,5.583,.176,.047,.089,gold,'metal')
     // Wine-coloured name plaque over the original clear door width.
     b(0,3.529,.016,5.336,.984,.874,'#ddd9c9','granite')
     b(0,3.055,.478,5.352,.149,.112,'#e8e7df')
     b(0,3.563,.501,2.591,.776,.107,'#3a1517','oak')
     for(let i=0;i<3;i++)sign('奥翔楼'[i],(i-1)*.682,3.56,.566,.731,.766,'#e9b454')
     b(-5.08,3.37,.217,3.638,1.289,.111,'#262d2d')
     sign('H F I',-4.34,3.372,.287,1.342,.587,gold)
     b(.367,4.728,.576,5.791,1.242,.353,'#514d48','granite')
     b(.367,5.649,.569,5.79,.67,.267,'#a49e8e','metal')
     for(let i=0;i<10;i++)b(.367,5.35+i*.066,.721,5.798,.034,.064,'#d6cbb8','metal')
     for(let i=0;i<5;i++)b(-2.51+i*1.436,5.641,.747,.034,.661,.043,white)
     // The vertical glazed volume and arch crown now face the approach.
     wall(0,9.173,0,14.122,10.246,.181,white)
     for(let i=0;i<4;i++)for(let j=1;j<=5;j++){
       const x=(i-1.5)*3.442,y=4.05*j+1.85
       b(x,y,.177,3.401,3.78,.169,['#56a69a','#58aa9f','#6eb8ad','#65b6af'][(i+3*j)%4],'glass')
       for(const k of [-1,0,1])b(x+k*.766,y,.274,.022,3.78,.028,sea)
       for(const k of [-1,1])b(x,y+.545*k,.279,3.391,.021,.034,sea)
       b(x+1.714,y,.313,.376,4.077,.236,white,'tiles')
       if(!i)b(-6.883,y,.313,.376,4.077,.236,white,'tiles')
       b(x,y-1.843,.306,3.446,.45,.205,white,'tiles')
       if((i+j)%4===1)b(x-.383,y-.989,.283,.764,.838,.055,'#38625c','glass')
     }
     b(-1.724,22.133,.618,10.728,5.816,1.019,white,'ceramic')
     for(const x of [-5.166,-1.724,1.718])fan(x,21.596,1.181,1.06,.674)
     // Two jade fan-shaped motifs above the three high arched windows.
     for(const x of [-3.445,-.003])for(let i=-6;i<=6;i++){
       const u=i*.113,h=.764-.096*Math.abs(i)-.0035*i*i
       b(x+u,23.075+.093*Math.abs(i)+h/2,1.143,.116,h,.054,jade,'glass')
     }
   })
   // Blue-green curtain wall split into four bays.
   for(let i=0;i<4;i++)for(let j=1;j<=5;j++){
     const x=-15.27+i*5.39,y=4.05*j+1.85
     b(x,y,7.09,5.31,3.78,.167,['#318980','#468e88','#428f8b','#568f88'][(i+3*j)%4],'glass')
     for(let k=-1;k<=1;k++)b(x+k*1.32,y,7.185,.026,3.78,.018,sea)
     b(x,y-.13,7.19,5.37,.026,.02,sea)
     b(x+2.64,y,7.24,.41,4.12,.21,white,'tiles')
     b(x,y-1.85,7.24,5.4,.45,.21,white,'tiles')
     if((i+j)%3===0)b(x+.65,y-1.26,7.211,1.27,.75,.051,'#93b9a7')
   }
   b(-8.89,13.96,6.906,18.1,19.96,.082,'#395d64')
   b(-7.25,18.94,0,21.5,10.47,13.8,white,'tiles')
   b(-7.25,24.19,.2,22.04,.52,14.63,white,'tiles')
   // The old south doorway is now a continuous glazed gallery wall.
   b(-7.218,4.038,7.27,21.56,.271,.662,white)
   b(-7.218,3.419,7.114,21.56,.948,.288,'#343f48')
   b(-7.218,1.739,7.086,21.56,2.351,.112,'#355657','glass')
   b(-7.218,.272,7.083,21.56,.586,.21,white,'tiles')
   for(let i=0;i<=10;i++)b(-17.95+2.145*i,1.748,7.199,.068,2.497,.141,ink)
   for(let i=0;i<5;i++){
     const x=8.92+10.7*i
     b(x,7.49,7.08,10.71,14.97,.27,white,'tiles')
     fan(x,9.646,7.284,4.474,.168)
     b(x,1.97,7.251,9.61,2.995,.12,'#456259','glass')
     for(let j=0;j<=6;j++)b(x+(j-3)*1.55,3.07,7.368,.088,5.97,.1,grey)
     for(let j=0;j<14;j++)b(x,3.56+j*.188,7.39,9.61,.066,.24,'#9c9583','metal')
     b(x,6.04,7.34,10.71,.193,.51,white)
   }
   b(30.5,14.704,0,53.68,.511,14.86,white,'tiles')
   wall(19.5,6.92,-7.035,75,14.04,.16,white)
   wall(57,6.96,0,.177,14.33,14.17,white)
   for(let i=0;i<3;i++)b(57.14,2.29+i*4.05,0,.122,2.016,10.44,'#407d81','glass')
   for(let i=0;i<12;i++)for(let j=0;j<3;j++){
     b(-14.89+6.24*i,2.265+j*4.05,-7.164,5.69,1.91,.111,'#456a70','glass')
     b(-14.89+6.24*i,2.265+j*4.05,-7.247,.09,1.91,.066,grey)
   }
   for(let i=0;i<3;i++)floor(i,i?i*4.05:.429,i===2?14.16:4.05*(i+1))
   for(let i=0;i<2;i++)stairs(i?4.05:.429,4.05*(i+1))
 })
 function floor(j,y,top){
   w.group('奥翔楼 · '+['毕业墙与 iStudy','国际部课室','讲学厅与办公室'][j])
   const h=(j<2?top-.216:top)-y
   function plate(x1,x2,z1,z2){b((x1+x2)/2,y-.108,(z1+z2)/2,x2-x1,.216,z2-z1,'#e2dcce','floor')}
   plate(-18,57,-2,7);plate(-18,-6.45,-7,-2);plate(.5,57,-7,-2)
   if(!j)plate(-6.45,.5,-7,-2)
   if(j===2)b(19.5,14.18,0,75,.26,14.11,white)
   wall(19.5,y+h/2,6.95,75,h,.145,white)
   if(!j){
     // The west office recedes to make a 4.7 m deep vestibule. Its end
     // wall carries the directory, and the route turns into the south hall.
     b(-13.417,y+1.764,-.133,.091,2.347,4.563,'#255354','oak')
     sign('H F I',-13.469,y+2.321,-.133,2.45,.752,gold,'transparent',-H)
     sign('华南师范大学附属中学国际部',-13.469,y+1.711,-.133,3.936,.331,white,'transparent',-H)
     for(let z of [-5.44,-2.87,0,2.767,5.35])glow(-15.656,top-.217,z)
     for(let d of [-1,1]){
       b(-16.72,y+.006,d*.777,2.56,.009,.06,sea)
       b(-15.441+d*.777,y+.006,2.515,.061,.009,5.042,sea)
     }
     b(-8.013,y+.006,5.034,14.93,.009,.068,sea)
     for(let d of [-1,1]){
       b(-15.61,y+1.691,d*6.823,3.729,1.947,.069,'#467677','glass')
       for(let q of [-1,0,1])b(-15.61+q*1.247,y+1.691,d*6.757,.049,1.981,.055,grey)
     }
   }
   for(let s of sides){
    wall(-2.96,y+h/2,s<0?-6.93:-1.958,6.93,h,.14,white)
    wall(-6.466,y+h/2,-4.45,.148,h,4.99,white)
    if(s<0){
      b(-3,y+1.73,-1.827,6.52,2.662,.074,ink)
      sign(j?'H F I    /    '+(j+1)+' F':'CLASS OF 2025',-3,y+2.694,-1.78,4.95,.469,gold)
      if(!j)for(let r=0;r<4;r++)for(let k=0;k<14;k++){
        let x=-5.74+.42*k,Y=y+.8+r*.416
        b(x,Y,-1.759,.299,.349,.027,'#efdfb7')
        b(x,Y,-1.733,.26,.26,.021,[sea,grey,'#9b5943'][(k+2*r)%3])
        w.cyl(x,Y,-1.713,.041,.053,.154,white,6)
      }
      if(j)sign('HUA FU INTERNATIONAL',-3,y+1.55,-1.77,5.28,.467,white)
    }
   }
   if(j===2)wall(.452,y+.56,-3.21,.104,1.12,2.4,ink)
   wall(4.35,y+h/2,-1.873,3.7,h,.162,white)
   // preserve clear stair access on the right of the graduation wall
   for(let k=-2;k<9;k++)for(const v of [1.68,5.336])glow(k*6,top-.216,v)
   for(let i=0;i<3;i++)b(i*1.91-2,y+.003,2.29,.085,.005,5.51,sea)
   for(let k=-1;k<=2;k++){
     b(k*8,y+1.6,6.68,5.25,2.36,.071,'#467677','glass')
     for(let l=-1;l<=1;l++)b(k*8+l*1.69,y+1.61,6.591,.049,2.39,.052,grey)
   }

   for(let k=0;k<3;k++){
     const a=k===0?(j?-18:-13.3):k===1?6.25:22.25, d=k===0?-6.45-a:k===1?16:34.75
     if(k===2){wall(a+d/2,y+h*.5,-1.95,d,h,9.89,'#e8dece');continue}
     const e=a+d,m=(a+e)/2,door=k?a+1.31:e-1.31
     for(let x of [a,e])wall(x,y+h/2,-2,.13,h,10,white)
     for(let [l,r] of [[a,door-.923],[door+.923,e]]){
       wall((l+r)/2,y+h/2,2.96,r-l,h,.17,white)
       if(r-l>3){
        b((l+r)/2,y+1.694,3.06,r-l-.57,1.388,.073,'#567a82','glass')
        b((l+r)/2,y+1.694,3.11,.056,1.44,.035,grey)
       }
     }
     wall(door,y+2.642,2.96,1.85,.401,.193,white)
     const name=k?['iStudy','Homeroom','讲 学 厅'][j]:['中心办公室','Homeroom','教师办公室'][j]
     for(let q=-1;q<=1;q++)for(const z of [-4.2,.4])glow(m+Math.min(3.1,d*.27)*q,top-.25,z)
     if(k===1&&j===2){
       b(m,y+2.501,-6.825,14.16,4.85,.214,'#693632','oak')
       b(m,y+2.523,-6.639,8.24,3.847,.1,ink)
       b(m,y+2.55,-6.565,7.89,3.598,.058,'#cbe4df','light')
       sign('HFI',m,y+2.94,-6.501,3.199,1.81,sea)
       sign('HUA FU INTERNATIONAL',m,y+1.703,-6.498,5.309,.411,ink)
       for(let side of sides)for(let t=0;t<16;t++)b(m+side*(4.62+t*.172),y+2.438,-6.513+.116*(t%2),.192,4.796,.218,t%2?'#8a353b':'#a04947')
       w.hit(m,y+.506,-6.42,14.72,1.02,.745)
       for(let r=0;r<6;r++)for(let s of sides){
         w.hit(m+s*3.397,y+.539,-3.49+.94*r,5.32,1.076,.668)
         for(let i=0;i<8;i++)seat(m+s*(.979+.686*i),y,-3.49+.94*r,'#384f64')
       }
       wall(m-5.134,y+.53,-5.52,.8,1.06,.54,timber,'oak')
       b(m-5.134,y+1.11,-5.52,.91,.105,.587,ink)
     }else{
       const office=!k&&j!==1
       b(m,y+1.846,-6.825,d*.698,1.975,.16,office?sea:'#f6f3df')
       if(office)sign(name,m,y+1.91,-6.705,4.196,.636,gold)
       for(let s of sides)for(let r=0;r<3;r++){
         const X=m+s*d*.204,Z=-4.726+r*2.469,W=d*.303
         wall(X,y+.718,Z,W,.098,1.144,oak,'oak')
         w.hit(X,y+.488,Z,W,.976,2.084)
         for(let t of sides)b(X+t*(W/2-.177),y+.338,Z,.103,.68,1.036,ink)
         b(X,y+.984,Z,W,.459,.06,office?'#91b6ba':'#c7d3d1')
         for(let t of sides){
           const x=X+t*W*.235
           seat(x,y,Z+.9,office?'#333d46':sea)
           b(x,y+.798,Z+.275,.43,.057,.281,'#f9ebcd')
           if(office){
             b(x,y+1.129,Z+.147,.665,.416,.064,ink)
             b(x,y+1.127,Z+.184,.594,.343,.015,'#77b7c6')
           }else seat(x,y,Z-.88,'#344753',-1)
         }
       }
     }
   }
 }
 function seat(x,y,z,c,s=1){
   b(x,y+.443,z,.552,.102,.482,c)
   w.seat(x,y+.494,z,s>0?pi:0,'课椅')
   b(x,y+.718,z+.215*s,.546,.56,.098,c)
   b(x,y+.202,z,.084,.407,.111,ink)
   b(x,y+.045,z,.446,.07,.297,ink)
 }
 function stairs(y,top){
   w.group('奥翔楼 · 折返梯')
   let R=(top-y)/2
   for(let i=0;i<2;i++){
     const z=i?-5.635:-3.222
     for(let j=0;j<13;j++){
       const x=.5-4.9*(j+.5)/13,h=y+(i?2*R-(j+.5)*R/13:(j+.5)*R/13)
       b(x,h-.078,z,.385,.159,2.389,'#c2b6a0','granite')
       b(x+.169,h+.005,z,.022,.011,2.295,white)
     }
     pipe([.5,(i?top:y)+.94,-4.431],[-4.4,y+R+.94,-4.431],.046,ink)
     for(let j=0;j<9;j++){
       const x=.5-4.9*j/8,h=y+(i?2*R-j*R/8:j*R/8)
       pipe([x,h,-4.431],[x,h+.94,-4.431])
       w.hit(x,h+.514,-4.431,.62,1.11,.089,0,false)
     }
   }
   b(-5.42,y+R-.092,-4.42,2.053,.186,4.85,'#d5caba','granite')
 }
}

