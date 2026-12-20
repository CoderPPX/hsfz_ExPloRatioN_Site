import * as T from 'three'

// The video establishes the appearance of the indoor courts. Their placement
// on the entrance level and the arrangement of the two bays are estimates.
const F=.069,PI=Math.PI,H=PI/2, sides=[-1,1]
const C=Math.cos(.34),S=Math.sin(.34)
const row=(n,d,fn)=>{for(let j=0;j<n;j++)fn((j-(n-1)/2)*d,j)}
// Shared foyer ramps and hall are handled by gymHeight.
export function courtHeight(){return null}

// A seamless painted sports surface. All dimensions in the drawing are metres.
function courtPaint(){
  const cv=document.createElement('canvas')
  cv.width=1920;cv.height=1080
  const g=cv.getContext('2d')
  g.translate(960,540);g.scale(60,60)
  const line=(x,y,X,Y)=>{g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()}
  const arc=(x,y,r,a=0,b=PI*2)=>{g.beginPath();g.arc(x,y,r,a,b);g.stroke()}
  const green=g.createLinearGradient(0,-9,0,9)
  green.addColorStop(0,'#168767');green.addColorStop(.42,'#23a67b');green.addColorStop(1,'#118d66')
  g.fillStyle=green;g.fillRect(-16,-9,32,18)
  g.strokeStyle='#ed9d3c';g.lineWidth=.86;g.strokeRect(-14.43,-7.93,28.86,15.86)
  g.lineWidth=.064;g.strokeStyle='#fffced';g.strokeRect(-14,-7.5,28,15)
  g.fillStyle='#e87938'
  for(const s of sides){
    g.save();g.scale(s,1)
    g.fillRect(8.2,-2.45,5.8,4.9);g.strokeRect(8.2,-2.45,5.8,4.9)
    for(const t of sides) {
      line(10.65,t*7.5,10.65,t*7.81)
      for(const d of [9.26,10.19,10.91,11.52,12.34])line(d,t*2.45,d,t*2.63)
      line(12.49,t*1.269,12.85,t*1.269)
      line(11.604,t*6.7,14,t*6.7)
    }
    arc(8.2,0,1.8,H,PI+H)
    g.setLineDash([.25,.225]);arc(8.2,0,1.8,-H,H);g.setLineDash([])
    arc(12.425,0,6.75,H+.122,PI+H-.122)
    arc(12.425,0,1.269,H,PI+H)
    g.restore()
  }
  g.fillStyle='#f2ad32';g.beginPath();g.arc(0,0,1.8,0,PI*2);g.fill()
  line(0,-7.94,0,7.94);arc(0,0,1.8)
  // Fine seams in the resilient floor and broad, soft reflections from the clerestory.
  g.globalCompositeOperation='screen'
  for(let i=-5;i<=5;i++){
    g.fillStyle='#cfcdb40b';g.fillRect(-16,1.7*i,.001+32,.016)
    for(const t of sides){
      const light=g.createRadialGradient(i*2.94,7.3*t,.1,i*2.94,7.3*t,4.25)
      light.addColorStop(0,'#aeead922');light.addColorStop(1,'#aeead900')
      g.fillStyle=light;g.fillRect(-16,-9,32,18)
    }
  }
  let seed=382
  const p=g.getImageData(0,0,cv.width,cv.height)
  for(let i=0;i<p.data.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const d=(seed>>>28)-7.5
    for(let j=0;j<3;j++)p.data[i+j]+=d
  }
  g.putImageData(p,0,0)
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return new T.MeshPhongMaterial({name:'篮球场地胶',map,shininess:18,specular:0x385148,
    emissive:0x102219,vertexColors:true})
}

export function court(w){
  w.group('体育馆 · 入口层篮球馆')
  w.materials.courtPaint=courtPaint()
  w.materials.courtGlass=new T.MeshPhongMaterial({name:'透明篮板',color:0x9be5e7,transparent:true,
    opacity:.28,depthWrite:false,vertexColors:true,shininess:81,specular:0xffffff})
  const navy='#133d83',ink='#163056',warm='#ffcd29',white='#f6f4e8',steel='#81959c',cream='#e8ebda'
  const b=(x,y,z,sx,sy,sz,c,m='plain')=>w.box(x,y,z,sx,sy,sz,c,0,m)
  const surface=(x,y,z,sx,sy,sz,c,m='plain')=>w.wall(x,y,z,sx,sy,sz,c,0,m)
  const bar=(x,y,z,X,Y,Z,r,c,n=6)=>w.beam(x,y,z,X,Y,Z,r,c,n,'metal')
  const lit=(x,y,z,sx,sy,sz,c)=>b(x,y,z,sx,sy,sz,c,'light')
  const flat=new T.PlaneGeometry(),floorRot=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-H)
  // Inner doors stand across the foyer from the two outer portals.
  for(const side of sides){
    const z=side*8.0
    for(let dz of sides){
      const t=z+dz*1.971
      surface(18.092,1.681,t,.592,3.052,.135,cream)
      b(17.244,1.544,t,1.63,2.938,.094,'#245b78')
      b(17.244,1.907,t,1.18,1.432,.113,'#b9e2e4','glass')
      for(let h of [.33,1.14,2.66])b(17.244,h,t,1.6,.055,.14,steel,'brushed')
    }
    b(18.143,3.38,z,.54,.32,4.16,cream)
  }
  // End walls, blue pads, clerestory glass and acoustic lining.
  surface(0,10.89,0,36.695,2.093,53.16,'#778993')
  b(0,.055,0,36.68,.028,53.152,'#278267')
  for(const s of sides){
    for(let [left,right] of s<0?[[-18.385,9.75],[14.25,18.385]]:[[-18.385,18.385]]){
      const center=(left+right)*.5,wid=right-left
      surface(center,4.96,s*26.516,wid,9.91,.126,cream)
      b(center,1.065,s*26.341,wid,2,.226,navy)
      b(center,2.147,s*26.328,wid,.126,.235,'#cba34e')
    }
    if(s<0){
      surface(12,6.58,-26.516,4.53,6.64,.23,cream)
      b(12,3.28,-26.35,4.62,.18,.43,'#215a68')
      for(const k of sides){
        surface(12+2.15*k,1.67,-26.287,.15,3.24,.35,'#215a68')
        surface(12+2.05*k,1.62,-25.29,.09,3.04,1.88,'#237067')
        b(12+2.05*k,1.9,-25.29,.125,1.66,1.52,'#b5c8cb','glass')
        bar(12+1.92*k,.92,-24.65,12+1.92*k,1.52,-24.65,.052,white)
      }
    }
    for(let i=-8;i<=8;i++)if(s>0||i<5||i>6)b(i*2.08,4.607,s*26.432,.033,4.895,.117,'#bbc9bc')
    for(const x of [-12,-6,0,6,12])row(4,1.365,u=>{
      const z=s*26.305
      lit(x+u,7.704,z,1.322,1.816,.131,'#b0d6df')
      lit(x+u,7.079,z-.07*s,1.32,.565,.043,'#84aebf')
      b(x+u,7.363,z-.11*s,1.306,.051,.058,steel)
    })
    for(const y of [6.769,8.621])b(0,y,s*26.208,29.963,.11,.222,white)
    for(const x of [-16.17,16.17]){
      b(x,4.935,s*26.13,1.29,2.48,.5,'#cad8d5')
      row(13,.137,d=>b(x,4.931+d,s*25.832,1.124,.059,.099,'#62818c'))
    }
    for(let j=-4;j<=4;j++){
      const z=j*5.856
      b(18.25*s,6.513,z,.188,6.552,5.86,cream)
      b(18.12*s,4.84,z,.131,.085,5.9,'#e0cb8b')
      b(18.12*s,6.56,z,.281,.224,5.941,white)
      b(18.12*s,8.657,z,.227,.196,5.941,white)
      row(5,1.12,(u,k)=>{
        lit(18.138*s,7.67,z+u,.164,1.88,1.058,(j+k)%3?'#b8d8e0':'#b1d0df')
        lit(18.048*s,7.032,z+u,.025,.592,1.055,'#8cb6c0')
        b(18.015*s,7.351,z+u,.044,.057,1.098,steel)
      })
    }
    function lowerWall(z,d){
      b(18.25*s,2.605,z,.191,1.354,d,cream)
      surface(18.193*s,1.052,z,.284,2.01,d,navy)
      b(18.087*s,2.087,z,.244,.105,d,'#d9bf69')
      row(Math.round(d/1.02),1.003,dz=>b(18.042*s,1.05,z+dz,.031,1.993,.017,'#274c87'))
    }
    if(s<0)lowerWall(0,52.994)
    else {lowerWall(0,11.96);for(let t of sides)lowerWall(18.303*t,16.566)}
  }
  // Pale coffered ceiling with channels, recessed panels and double fluorescent tubes.
  row(15,2.565,(x,i)=>{
    b(x,9.583,0,.274,.571,53.03,'#d8decc')
    b(x,9.301,0,.31,.066,53.03,white)
    if(i===14)return
    row(20,2.619,(z,j)=>{
      const X=x+1.2825
      b(X,9.792,z,2.107,.138,2.201,'#91a4ad')
      if((i+1)%2||j%2===1)return
      b(X,9.613,z,1.635,.204,.494,'#bfc8c0')
      for(let t of sides)lit(X,9.49,z+.124*t,1.49,.085,.132,'#fffde3')
    })
  })
  row(21,2.619,z=>{
    b(0,9.6,z,36.565,.456,.256,'#e0e2d1')
    b(0,9.352,z,36.565,.104,.298,'#f5f3e5')
  })
  for(let z of [-23.57,-15.713,-7.859,0,7.859,15.713,23.57]){
    b(0,9.202,z,36.47,.328,.432,'#e5e4d6')
    b(0,8.978,z,36.47,.114,.433,white)
  }
  function column(x,z){
    w.hit(x,4.52,z,1.10,8.993,1.10)
    w.cyl(x,4.675,z,.46,.46,9.1,warm,22)
    w.cyl(x,1.077,z,.556,.556,2.031,navy,22)
    w.cyl(x,1.061,z,.569,.569,.047,'#24519a',22)
    w.cyl(x,.142,z,.571,.571,.158,ink,22)
    w.cyl(x,2.062,z,.552,.576,.084,'#254d89',22)
    w.cyl(x,8.828,z,.76,.481,.499,'#ecbc2d',16)
    b(x,9.058,z,1.64,.239,1.58,white)
  }
  for(let x of [-11.537,-3.847,3.847,11.537])column(x,0)
  for(let s of sides){
    for(let z of [-23.57,-18.33,-10.48,-2.619,2.619,10.48,18.33,23.57])column(s*17.25,z)
    b(17.25*s,9.056,0,.648,.464,52.926,'#f4f1da')
  }
  function hoop(){
    // Weighted blue plinth, adjustable pivot plates and a white cantilevered frame.
    // The backboard is separate clear glass. The rim and the net are actual meshes.
    surface(16.183,.498,0,2.167,.862,1.493,navy)
    b(16.189,.132,0,2.194,.134,1.522,ink)
    b(16.189,.921,0,2.185,.118,1.52,'#154fa3')
    surface(15.288,1.101,0,.473,2.084,1.22,navy)
    b(15.026,1.087,0,.101,2.019,1.199,'#134b9c')
    b(14.968,1.127,0,.026,.056,1.172,'#215ab0')
    for(const t of sides){
      const z=t*.334
      bar(15.398,1.008,z,15.15,2.522,z,.102,white)
      bar(16.891,.984,z,15.15,2.522,z,.09,white)
      bar(16.471,1.032,z,16.187,2.601,z,.065,white)
      bar(15.38,2.108,z,12.875,3.189,z,.079,white)
      bar(16.51,2.584,z,12.879,3.446,z,.092,white)
      bar(15.94,2.712,z,15.178,2.197,z,.041,steel)
      bar(13.09,3.415,z,12.89,3.831,t*.74,.037,white)
      bar(13.096,3.12,z,12.893,3.053,t*.75,.043,white)
      bar(16.913,1.05,z,16.913,.922,z,.104,steel)
      bar(15.171,2.528,z,15.171,2.528,z*1.2,.133,'#afb4ae')
    }
    for(let x of [15.171,16.281])bar(x,2.519,-.361,x,2.519,.361,.067,white)
    b(12.826,3.48,0,.042,1.071,1.793,'#ffffff','courtGlass')
    for(const s of sides){
      b(12.825,3.48,s*.903,.095,1.102,.057,white)
      b(12.825,3.48+s*.548,0,.094,.06,1.842,s>0?white:navy)
      b(12.791,3.336,s*.298,.024,.468,.048,white)
      b(12.791,3.336+s*.214,0,.024,.047,.628,white)
    }
    b(12.74,3.118,0,.146,.129,.146,'#cc451c')
    const point=(a,h,r)=>[12.433+r*Math.cos(a),h,r*Math.sin(a)]
    for(let i=0;i<16;i++){
      const a=i*PI/8,q=a+PI/8
      bar(...point(a,3.119,.23),...point(q,3.119,.23),.022,'#fc4c20')
      for(const t of sides){
        bar(...point(a,3.096,.223),...point(a+t*PI/8,2.91,.159),.011,white,4)
        bar(...point(a,2.91,.159),...point(a+t*PI/8,2.691,.145),.009,white,4)
      }
      bar(...point(a,2.691,.145),...point(q,2.691,.145),.009,white,4)
    }
  }
  function bench(x,y,z,d){
    w.hit(x,y+.237,z,d,.458,.483,0,false)
    // The inner benches face outwards, the side terraces face inwards.
    const n=Math.floor(d/.85),a=(Math.abs(z)<10)===(z>0)?0:PI
    row(n,d/n,dx=>w.seat(x+dx,y+.465,z,a,'长椅'))
    for(let i=-1;i<=1;i++)b(x,y+.432,z+.144*i,d,.066,.133,i===0?'#e4aa60':'#d79a51','oak')
    for(let dx of [-.41*d,0,.41*d]){
      for(let dz of [-.166,.166])b(x+dx,y+.234,z+dz,.054,.414,.049,'#35516b','metal')
      b(x+dx,y+.373,z,.079,.057,.423,ink)
      b(x+dx,y+.047,z,.063,.041,.477,ink)
    }
    b(x,y+.219,z,d*.844,.04,.036,steel)
  }
  for(const s of sides){
    for(const t of sides){
      bench(7.686*t,F,1.115*s,5.97)
      bench(1.997*t,F,1.115*s,2.232)
    }
    const z=s*13.478
    w.add(flat,0,F+.005,z,32,18,1,'#ffffff',0,'courtPaint',floorRot,{x:0,y:0,w:1,h:1})
    w.at(0,z,0,hoop)
    w.at(0,z,PI,hoop)
    // Simple slatted benches on the two short terraces along the outer sidelines.
    for(let j=0;j<3;j++){
      const d=(23.057+1.091*j)*s,h=.254*j
      if(j>0)surface(s<0?-3.09:0,F+h*.5,d,s<0?25.29:31.47,h,1.086,'#a5b5ad')
      row(6,5.192,x=>{if(s>0||x<9)bench(x,F+h,d,4.785)})
    }
    // Window-mounted extraction fans, protective grilles and small service ducts.
    for(let x of [-12,0,12]){
      w.at(x,s*26.053,s>0?PI:0,()=>{
        b(0,7.632,.068,1.547,1.546,.208,'#b6c7c7','metal')
        w.beam(0,7.632,.16,0,7.632,.209,.699,'#384d54',20)
        for(let j=0;j<4;j++){
          const a=j*H+.389
          w.tilt(.307*Math.cos(a),7.632+.307*Math.sin(a),.238,.615,.205,.051,'#8d9da0',0,a+.271)
        }
        w.beam(0,7.632,.239,0,7.632,.299,.134,'#d6ddd8',12)
        row(11,.126,u=>b(u,7.632,.314,.018,1.406,.024,'#a7b4b1'))
        row(4,.394,u=>b(0,7.632+u,.322,1.438,.024,.023,'#9aa9a8'))
      })
    }
    for(let x of [-9,9]){
      b(x,5.071,s*26.201,6.83,.368,.279,'#9bacb3')
      for(let t of sides)lit(x,5.071+t*.088,s*26.031,6.683,.088,.075,'#fffce9')
    }
  }
}
