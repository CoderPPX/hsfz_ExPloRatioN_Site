import * as T from 'three'
const pi=Math.PI,H=pi/2,iron='#394046', ivory='#f9f6ec', slate='#757975', trim='#adb3af',dark='#303439'
const plane=new T.PlaneGeometry(1,1),uv={x:0,y:0,w:1,h:1}
export function westCourt(w,marker) {
  const b=(...a)=>w.box(...a), stone=(x,y,z,dx,h,d,c='#c7c5b9')=>b(x,y,z,dx,h,d,c,0,'granite')
  const shrub=(x,y,z,r)=>{
    w.bush(x,y+r*.71,z,r,.89*r,r,'#426232')
    for(let j=0;j<14;j++){
      const a=j*2.4,k=r*Math.sqrt((j+.5)/14)
      w.bush(x+k*.72*Math.cos(a),y+.61*r+.56*r*Math.sqrt(1-k*k/r/r),z+k*.72*Math.sin(a),.38*r,.44*r,.36*r,
        ['#638448','#395f35','#537947','#4f7837'][j%4])
    }
  }
  w.group('图书馆 · 西校道大台阶')
  // Climb to the west through a single wide stair, with granite cheeks.
  b(-61.58,.03,33.3,12,.061,11.5,'#cac7c0',0,'stone')
  b(-93.5,1.054,33.5,39,2.13,11.09,slate,0,'granite')
  b(-93.5,2.172,33.5,39,.103,11.13,'#cbc7bd',0,'stone')
  for(let z of [29.24,37.38])stone(-93.32,2.222,z,38.62,.012,.136,'#85827d')
  for(let i=0;i<15;i++){
    const x=-67.5-6.5*i/15,h=.144*(i+1)+.052
    stone((x-74)/2,h*.5,33.3,x+74,h,9,'#cccac3')
    stone(x-.03,h-.004,33.3,.097,.022,9.03,'#e5e1d8')
    stone(x-.136,h-.002,33.3,.028,.012,8.98,'#999791')
  }
  for(const z of [28.7,37.9]){
    w.tilt(-70.75,1.195,z,6.93,.27,.52,'#e1dcd2',0,-.321,'granite')
    w.hit(-70.75,1.47,z,6.62,3.5,.32)
    for(let i=0;i<12;i++){
      const h=2.16-(i+.25)*.18
      stone(-74+(i+.5)*6.5/12,h/2,z,6.53/12,h,.27,slate)
    }
    for(let i=0;i<4;i++)shrub(-73.42+1.67*i,2.02-.534*i,z+(z<30?-.78:.78),.565+.12*(i%2))
  }
  // The canopy changes from glazing at the foot to a recessed downlit soffit.
  for(const x of [-67.06,-61.52])for(const z of [28.76,37.84]){
    w.wall(x,2.3,z,.247,4.55,.247,iron,0,'brushed')
    stone(x,.125,z,.415,.252,.415,slate)
  }
  for(const z of [28.76,37.84]){
    b(-64.29,4.57,z,6.04,.275,.246,iron)
    w.tilt(-70.7,5.533,z,7.46,.313,.311,iron,0,-.28,'brushed')
  }
  for(let i=0;i<6;i++) b(-67.09+1.125*i,4.54,33.3,.142,.175,9.1,iron)
  for(let i=-2;i<=2;i++) b(-64.26,4.55,33.3+i*1.511,5.74,.141,.11,iron)
  b(-64.27,4.674,33.3,5.81,.062,9.08,'#a5bfc1',0,'glass')
  for(let i=0;i<7;i++)b(-67.18-i*1.114,4.57+.317*i,33.3,.146,.197,9.09,iron)
  w.tilt(-70.7,5.615,33.3,7.31,.09,9,'#bcd3ce',0,-.28,'glass')
  b(-93.4,6.557,33.51,39.02,.386,11.21,iron,0,'brushed')
  b(-93.49,6.345,33.51,38.45,.107,10.84,ivory,0,'tiles')
  for(let i=0;i<15;i++)for(let j=-1;j<=1;j++){
    const x=-75.55-2.51*i
    if((x+84.2)**2+(2.79*j)**2<4.6)continue
    w.cyl(x,6.288,33.5+j*2.79,.137,.137,.029,dark)
    w.cyl(x,6.262,33.5+j*2.79,.106,.106,.028,'#fff8cd',16,'light')
  }
  for(const [x,z] of [[-74.45,38.35],[-101.75,38.6],[-102,28.35],[-112.4,38.3],[-112.4,28.36]]) {
    w.wall(x,4.285,z,.38,4.27,.38,iron,0,'brushed')
    stone(x,2.345,z,.457,.257,.457)
  }
  // Recess over the shared landing
  w.cyl(-84.2,6.281,33.5,2.075,2.075,.083,iron,48)
  w.cyl(-84.2,6.237,33.5,1.934,1.934,.032,'#e1d7bc',48,'light')
  w.cyl(-84.2,6.212,33.5,1.81,1.81,.052,'#b69977',48)
  for(let j=-10;j<=10;j++)b(-84.2+j*.165,6.158,33.5,.082,.08,2*Math.sqrt(3.18-(j*.165)**2),'#64422d',0,'oak')
  w.wall(-112.84,2.64,33.5,.31,.88,11, '#afa89a',0,'stone')
  w.beam(-112.84,3.31,28,-112.84,3.31,39,.054,iron)
  for(let j=0;j<6;j++)w.cyl(-112.84,3.15,28+j*2.18,.035,.035,.33,iron)
  // Library entrance. The low pair of steps here is distinct from the shared flight.
  for(let j=0;j<2;j++)stone(-85.75,2.278+j*.118,28.4-j*.198,9,.122,.811-j*.399)
  b(-84.2,2.234,29.61,3.11,.016,1.306,'#a3392c',0,'runner')
  for(const [t,z,u] of [['遇 见 好 书',29.342,2.27],['阅读 · 交流 · 成长',29.912,2.17]]){
    const g=new T.PlaneGeometry(u,.4);g.rotateX(-H)
    const c=document.createElement('canvas');c.width=512;c.height=96
    const ctx=c.getContext('2d');ctx.fillStyle='#af3d31';ctx.fillRect(0,0,512,96);ctx.font='bold 68px KaiTi';ctx.textAlign='center';ctx.fillStyle='#ffe4a1';ctx.fillText(t,256,72,482)
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
    w.materials[t]=new T.MeshBasicMaterial({name:t,map,vertexColors:true})
    w.add(g,-84.2,2.245,z,1,1,1,'#ffffff',0,t,null,uv)
  }
  // Recording booth in the left reveal
  w.at(-89.04,29.02,0,()=>{
    w.wall(0,3.58,0,1.6,2.68,1.54,'#755541',0,'oak')
    b(0,3.61,.784,1.49,2.58,.035,dark)
    b(0,3.56,.815,1.32,2.18,.046,'#644a32',0,'glass')
    b(0,4.406,.843,1.24,.058,.028,'#fff5c8',0,'light')
    b(0,3.826,.865,.695,.433,.046,'#193c55',0,'glass')
    b(.5,3.26,.88,.044,.79,.07,'#d4cdbf')
    w.sign('朗读亭',0,4.755,.825,.75,.197,'#fff2d9')
    b(0,3.26,.85,1.3,.098,.051,'#c09e68')
  })
  eastLawn()
  function eastLawn(){
    w.group('图书馆 · 题名石与知无涯')
    w.at(-74.25,27.33,H-.48,()=>w.elevate(2.11,marker))
    w.wall(-74.48,1.33,14.7,1.04,2.64,25.6,'#a6a292',0,'granite')
    w.wall(-74.48,1.05,27.77,1.15,2.19,1.99,'#a6a292',0,'granite')
    w.tilt(-70.3,1.251,14.54,7.916,.152,25.1,'#7f9b4b',0,-.318,'grass')
    w.hit(-70.22,1.23,14.92,7.665,2.82,26.6)
    for(let i=0;i<19;i++){
      const y=(19-i)*.126
      b(-73.76+i*.394,y*.5,14.54,.396,y,25.11,'#768c47',0,'grass')
    }
    b(-64.13,.022,14.44,5.68,.05,26.91,'#8ba654',0,'grass')
    for(let i=0;i<61;i++){
      const z=2.29+.391*i
      w.bush(-74.38,2.77,z,.721,.38+.15*w.rand(),.57,i%2?'#62833a':'#46632f')
      if(i%3===0)w.bush(-73.78,2.752,z,.157,.111,.155,'#e18da5')
      w.bush(-61.09,.264,z,.49,.403,.578,i%3?'#9a424a':'#b04848')
    }
    // Trimmed letter beds follow the fall of the lawn.
    const c=document.createElement('canvas');c.width=c.height=48
    const ctx=c.getContext('2d');ctx.font='bold 44px KaiTi';ctx.textAlign='center'
    for(let j=0;j<4;j++){
      ctx.clearRect(0,0,48,48);ctx.fillText('立志成才'[j],24,39)
      const data=ctx.getImageData(0,0,48,48).data
      for(let iy=0;iy<48;iy++)for(let ix=0;ix<48;ix++)if(data[(iy*48+ix)*4+3]>116){
        const x=(iy-24)*.104
        w.bush(-70.72+x,1.49-x*.329,23.4-j*5.48-(ix-24)*.105,.116,.115,.113,iy%3?'#604731':'#6f4830')
      }
    }
    for(let i=0;i<4;i++){
      const z=4.05+5.34*i
      w.wall(-62.09,.49,z,.631,.151,2.28,'#c6c0b3',0,'granite')
      for(const s of [-1,1])stone(-62.09,.219,z+.786*s,.49,.43,.259,slate)
    }
    // 知无涯, silver ring and dark core on a square plinth.
    w.at(-64.5,26.12,0,()=>{
      stone(0,.08,.53,2.53,.162,3.095)
      w.wall(0,.609,0,.684,.945,.596,'#764d3a',0,'granite')
      w.sign('知无涯',0,.916,.302,.443,.136,'#f5deaa')
      w.add(new T.TorusGeometry(.395,.103,16,44),0,1.542,0,1,1,1,'#e1ebee',0,'brushed')
      w.add(new T.TorusGeometry(.286,.033,10,40),0,1.542,.016,1,1,1,'#ba9271',0,'metal')
      w.beam(0,1.542,-.03,0,1.542,.012,.256,'#283541',40,'metal')
      for(const s of [-1,1]){
        stone(s*1.55,.19,0,.61,.39,3.73,slate)
        for(let i=0;i<8;i++)w.bush(s*1.55,.47,1.59-.45*i,.31,.192,.327,i%3?'#60823c':'#e16752')
      }
    })
  }
}

