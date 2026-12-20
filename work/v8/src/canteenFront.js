// Local coordinates shared with canteen.js. The photo fixes the sightlines
// along the approach; dimensions behind the facade are estimates.
export function canteenFront(w) {
  const H=Math.PI/2, cream='#f6edcd', pink='#ebc6be', black='#25282b', metal='#a6a7a4'
  const box=(x,y,z,d,h,t,c,m)=>w.box(x,y,z,d,h,t,c,0,m)
  const pipe=(x,y,z,u,v,t,r=.026,c=metal)=>w.beam(x,y,z,u,v,t,r,c,7,'metal')
  const sides=[-1,1]

  // The approach ends at the much lighter tiled portico. The continuous
  // slab behind its columns meets the ground-floor opening at z=13.5.
  box(0,.026,31,10.5,.072,24.28,'#797672','granite')
  box(2.25,.054,16.25,16.54,.03,5.5,'#e3d2b7','stone')
  box(-.6,.072,17.27,1.73,.009,2.94,'#c3938f','runner')
  box(-4,6.025,16.16,21.2,4.53,5.32,cream)
  w.hit(-4,5.97,16.16,21.2,4.64,5.32)
  box(-4,3.72,16.27,21.39,.15,5.54,'#e6dfcf')
  box(-4,3.745,19.064,21.45,.125,.081,'#77858d','metal')
  for(const z of [14.3,16.25,18.23])box(-4,3.49,z,21.2,.317,.325,'#efe5d7')
  for(const x of [-4.5,4.5]){
    box(x,3.47,16.04,.381,.36,5.04,'#ebe3d6')
    w.cyl(x,1.76,18.25,.366,.366,3.416,'#e0cec0',24,'reeds')
    w.cyl(x,.117,18.25,.38,.38,.121,'#8b8176',24,'granite')
    w.cyl(x,3.336,18.25,.426,.426,.164,'#e0cec0',24,'reeds')
    w.hit(x,1.75,18.25,.69,3.45,.69)
  }
  for(const z of [15.25,17.26]){
    for(const x of [0,5.48]){
      box(x,3.58,z,.195,.131,1.37,'#d6d7cc')
      box(x,3.51,z,.155,.023,1.29,'#fffbe4','light')
    }
  }
  // Paired red scrolls face slightly towards the centre of the walkway.
  for(const s of sides)w.at(4.5*s,18.25,-.34*s,()=>{
    const words=s<0?'个个争做节约好榜样':'人人争当文明服务员'
    box(0,1.723,.378,.423,2.77,.023,'#bc2117')
    for(const y of [.35,3.102])box(0,y,.384,.474,.035,.038,'#94704b','metal')
    Array.from(words).forEach((c,i)=>w.sign(c,0,2.901-i*(2.36/(words.length-1)),.394,.248,.239,'#ffce67'))
  })
  // Pane rhythm, continuous pink reveal, narrow dark top lights.
  function windows(x,y,z,n){
    const width=n*.929
    box(x,y,z,width+.54,2.74,.099,pink)
    box(x,y,z+.058,width+.096,2.271,.055,black)
    for(let i=0;i<n;i++){
      const u=x+(i-(n-1)*.5)*.929
      box(u,y-.298,z+.087,.869,1.566,.023,['#415263','#334657','#38495a'][i%3],'glass')
      box(u,y+.818,z+.087,.869,.526,.023,'#25303a','glass')
      box(u-.463,y,z+.105,.048,2.235,.041,'#29282b','metal')
    }
    box(x,y+.524,z+.118,width,.066,.036,black)
    box(x,y-1.115,z+.107,width+.09,.047,.056,black)
  }
  box(0,7.778,13.54,41.974,8.04,.08,cream)
  windows(-2.67,6.716,18.839,16)
  windows(-12.41,6.716,18.839,3)
  for(const x of [-17.815,9.82,16.83])windows(x,6.716,13.595,6)
  for(const x of [-15,-5,5,15])windows(x,10.015,13.595,9)
  box(-4,8.225,16.81,22.32,.215,6.56,'#d7d6d1')
  box(-4,8.284,20.085,22.39,.132,.107,'#a49fa0','metal')
  for(let x=-13;x<=6;x+=3)w.cyl(x,8.11,19.503,.119,.119,.021,'#fffce3',10,'light')
  // Closely spaced layers give the dark characters a return and cast edge
  // in both the browser and the baked Unity atlas without another material.
  Array.from('师生食堂').forEach((c,j)=>{
    const x=(j-1.5)*.868
    for(let k=0;k<5;k++){
      w.sign(c,x+(4-k)*.007,4.598-(4-k)*.007,18.839+k*.017,.917,.859,
        k===4?'#633b3d':'#361f22')
    }
  })

  // Only the metal flight visible over the side roof is modelled.
  for(let i=0;i<14;i++){
    box(6.66+i*.277,7.584-i*.202,17.17,.286,.053,1.139,'#66696b','metal')
  }
  for(const z of [16.575,17.765]){
    w.tilt(8.456,6.172,z,4.695,.146,.071,'#696e70',0,-.63,'metal')
    pipe(6.6,8.498,z,10.346,5.766,z,.032)
    for(let i=0;i<4;i++){
      const x=6.69+i*1.184,y=7.456-i*.863
      pipe(x,y,z,x,y+1.004,z)
    }
  }
  box(11.08,4.75,17.176,1.512,.148,1.337,'#787a79','metal')
  for(let z of [16.64,17.68]){
    w.wall(11.57,2.361,z,.159,4.664,.149,metal,0,'metal')
    pipe(10.422,4.699,z,11.57,3.401,z,.051)
  }

  // A separate black shopfront with blinds abuts the right-hand flower bed.
  box(8.172,.111,22.206,7.352,.137,8.334,'#c7b49b','stone')
  w.hit(8.172,.11,22.206,7.352,.18,8.334)
  box(4.523,.102,22.204,.093,.165,8.356,'#beb9b1','granite')
  w.wall(8.64,1.786,21.82,6.36,3.255,6.322,black)
  for(const [x,z,yaw] of [[5.455,21.819,-H],[8.64,24.985,0],[11.823,21.819,H]]){
    w.at(x,z,yaw,()=>{
      for(let j=-2;j<=2;j++){
        const u=j*1.221
        box(u,1.453,.018,1.157,2.392,.036,'#9ca3a1','glass')
        box(u,3,.018,1.157,.57,.036,'#737f7d','glass')
      }
      for(let j=0;j<34;j++){
        const y=.296+j*.089
        box(0,y,.04,6.028,.016,.01,'#757876')
      }
      for(let j=-3;j<3;j++)box(j*1.221+.611,1.764,.052,.078,3.189,.071,black)
      box(0,2.682,.064,6.157,.084,.084,black)
      if(yaw===-H){
        for(const u of [-.68,-.539])box(u,1.287,.151,.032,.414,.047,black)
        box(-.611,1.316,.081,2.444,.07,.061,black)
      }
    })
  }
  box(8.264,3.399,21.687,8.354,.263,7.479,'#272831')
  box(8.264,3.384,21.687,8.402,.138,7.527,'#797e89','metal')
  box(8.264,3.263,21.687,8.282,.039,7.364,'#bba488','oak')
  w.at(5.374,24.913,-.67,()=>{
    box(0,1.79,0,.448,3.105,.273,black)
    box(0,1.873,.157,.303,1.223,.046,'#eee4c9')
    '名师工作室'.split('').forEach((c,j)=>w.sign(c,0,2.29-j*.209,.19,.203,.202,'#755445'))
    pipe(0,2.766,.119,0,2.766,.164,.165,'#ece8d6')
    w.sign('华',0,2.765,.173,.247,.247,'#3b7269')
  })

  // Folded shallow barrel canopy above the green display on the left.
  w.at(-5.46,21.77,H,()=>{
    for(let k=-4;k<=4;k++){
      const a=k*.116
      w.tilt(0,.794+2.032*Math.cos(a),2.032*Math.sin(a),5.87,.035,.241,'#b5caca',-a,0,'glass')
      for(let x of [-2.84,0,2.84])w.tilt(x,.741+2.032*Math.cos(a),2.032*Math.sin(a),
        .073,.084,.246,metal,-a,0,'metal')
    }
    for(const s of sides)box(0,2.55,s*1.016,5.89,.085,.061,metal,'metal')
    w.wall(0,1.411,0,5.77,1.644,.113,'#407965')
    for(let x of [-2.84,0,2.84]){
      box(x,1.357,0,.093,2.678,.192,metal,'metal')
      for(const s of sides)pipe(x,2.369,0,x,2.707,.554*s,.029)
    }
    for(const y of [.62,2.2])box(0,y,0,5.84,.089,.173,metal,'metal')
    for(const s of sides){
      const u=1.41*s
      w.sign(s===1?'光 盘 行 动':'均 衡 膳 食',u,1.922,.064,2.34,.306,'#ffebae')
      for(let j=-1;j<=1;j++){
        const X=u+.85*j
        box(X,1.237,.067,.785,.897,.021,s===1?'#ede4c9':'#e7ecda')
        box(X,1.576,.086,.801,.101,.019,['#ae6a4c','#4b927b','#d39c46'][j+1])
        pipe(X,1.33,.1,X,1.33,.132,.151,['#8caa57','#e6b349','#b75846'][j+1])
        for(let k=0;k<4;k++)box(X,1.071-k*.058,.087,.788-(k%3)*.065,.019,.017,'#879c88')
      }
    }
  })
  pipe(-4.879,.133,19.51,-4.879,4.371,19.51,.065)
  pipe(-4.879,3.957,19.51,-3.052,4.503,19.51,.045)
  pipe(-4.879,3.611,19.51,-4.345,4.113,19.51,.033)
  box(-2.919,4.491,19.51,.736,.117,.267,'#7e8284','metal')
  box(-2.921,4.426,19.51,.659,.025,.227,'#fffbdc','light')
  pipe(-6.2,.968,18.865,-3.72,.968,18.865,.039)
  w.hit(-4.96,.534,18.865,2.48,.949,.08)
  for(let i=0;i<=10;i++)pipe(-6.2+i*.248,.07,18.865,-6.2+i*.248,.965,18.865,i%5===0?.035:.015)
  // Isolate planting variation from the rest of the campus generator.
  const seed=w.seed
  function planter(x,z,width,depth,h,colors,n){
    w.wall(x,.153,z,width,.19,depth,'#bdb6a6',0,'granite')
    box(x,.259,z,width-.126,.039,depth-.126,'#514638')
    for(let i=0;i<n;i++){
      const u=x+(w.rand()-.5)*(width-.48),v=z+(w.rand()-.5)*(depth-.48)
      w.bush(u,.295+h*.34,v,.281+w.rand()*.184,h*(.553+w.rand()*.227),.418,colors[i%colors.length])
      w.bush(u+.072,.287+h*.87,v-.085,.231,h*.285,.246,colors[(i+2)%colors.length])
    }
  }
  planter(-5.204,21.8,1.994,5.59,.441,['#667e2e','#8b9843','#a6ad47','#b78540','#506124'],46)
  planter(8.119,25.956,7.112,1.144,.78,['#537034','#7b4635','#829442','#b0613d','#9d963f'],37)
  planter(5.097,19.277,1.001,1.024,.431,['#62853a','#9eb253','#4f6b2c'],7)
  w.seed=seed
}

