import * as T from 'three'

const pi=Math.PI, H=pi/2, ink='#30383e',alu='#929d9c',frost='#faf8ef',sky='#648aa4',mitre='#adb0a8'
const sides=[-1,1],uv={x:0,y:0,w:1,h:1},sheet=new T.PlaneGeometry(1,1)
// Low-contrast glass with a baked horizon on the outside only. 
// The stack, lamps and readers stay visible through the lower panes.
function glazing(w){
  const cv=document.createElement('canvas');cv.width=1024;cv.height=384
  const c=cv.getContext('2d'),g=c.createLinearGradient(0,0,0,384)
  ;['#6290bc','#c1e1f6','#def1f3','#7095a1','#28475c'].forEach((s,i)=>g.addColorStop(i/4,s))
  c.fillStyle=g;c.fillRect(0,0,1024,384)
  c.fillStyle='#8daabd';c.fillRect(32,40,718,310)
  c.fillStyle='#647e90';c.fillRect(745,43,90,304)
  for(let i=0;i<5;i++){
    const y=60+i*59
    c.fillStyle='#243e51';c.fillRect(36,y,630,35)
    for(let j=0;j<6;j++){
      const x=42+112*j
      c.fillStyle='#7894a0';c.fillRect(x,y,11,39)
      c.fillStyle='#a2bbc7';c.fillRect(x-10,y+23,64,27)
      c.fillStyle='#536c7e';c.fillRect(x-10,y+50,64,5)
    }
    c.fillStyle='#273f55';c.beginPath();c.ellipse(703,y+13,12,15,0,0,2*pi);c.fill()
  }
  for(let i=0;i<120;i++){
    c.fillStyle=i%3?'#284d50':'#426765'
    c.beginPath();c.arc(i*8.7,353+18*Math.sin(i*.105),28+15*Math.sin(i*7),0,7);c.fill()
  }
  const texture=new T.CanvasTexture(cv);texture.colorSpace=T.SRGBColorSpace
  w.materials['westGlass']=new T.MeshBasicMaterial({name:'West curtain • exterior',vertexColors:true,map:texture,transparent:true,opacity:.36,depthWrite:false})
  w.materials['clearDoor']=new T.MeshBasicMaterial({name:'West curtain • clear',vertexColors:true,transparent:true,opacity:.13,depthWrite:false,side:T.DoubleSide})
}
export function portal(w,x,z,rot,width,top,trim=ink){
  const b=(...a)=>w.box(...a)
  w.at(x,z,rot,()=>{
    const h=top-.13
    b(0,h+.1,0,width+.21,.23,.23,trim,0,'brushed')
    for(const s of sides){
      w.wall(s*(width*.5+.04),h/2,0,.115,h,.21,trim,0,'brushed')
      b(s*width*.335,h+.03,.119,.104,.032,.008,'#fffcd8',0,'light')
      const d=width*.23
      w.at(s*width*.385,0,0,()=>{
        w.add(sheet,0,h*.5,0,d,h,1,'#c9e9fc',0,'clearDoor');w.hit(0,h*.5,0,d,h,.1)
        for(const y of [.115,h-.055,1.28])b(0,y,0,d,.098,.06,alu,0,'brushed')
        w.sign('华南师大附中',0,1.28,.034,d*.83,.09,frost)
      })
      w.at(s*width*.268,0,-s*H,()=>{
        const l=width*.258
        w.add(sheet,s*l*.5,h*.5,0,l,h,1,'#bbdbe2',0,'clearDoor')
        w.hit(s*l*.5,h*.5,0,l,h,.068)
        for(const y of [.12,h-.04])b(s*l/2,y,0,l,.095,.083,alu,0,'brushed')
        for(const t of sides){
          b(s*l*.86,1.32,t*.092,.038,.98,.038,trim,0,'brushed')
          for(const y of [.93,1.71])b(s*l*.86,y,0,.034,.04,.19,alu,0,'brushed')
        }
        b(s*l,h/2,0,.019,h,.024,alu)
      })
    }
  })
}
export function librarySkin(w){
  glazing(w)
  const b=(...a)=>w.box(...a)
  w.group('图书馆 · 南门与幕墙')
  b(-94,1.192,15,38,2.407,26,'#8d8d82',0,'granite')
  w.elevate(2.4,()=>{
    b(-94,4.39,15,38.12,.36,26.1,frost)
    w.wall(-112.8,2.14,15,.28,4.22,26,frost)
    // The glass apron wraps the corner. Upper white bays are recessed.
    b(-94,6.39,15,37.78,3.78,25.82,'#325371',0,'glass')
    b(-94,8.36,15,38.34,.25,26.24,ink,0,'brushed')
    for(const [x,z,l,r,n] of [[-75,15,26,H,16],[-94,2,38,pi,21],[-113,15,26,-H,16],[-99.7,28,26.6,0,15],[-78.55,28,7.1,0,4]])
      w.at(x,z,r,()=>{
        w.hit(0,3.9,0,l,8,.18)
        const dx=l/n
        for(let i=0;i<=n;i++){
          const u=dx*i-l/2
          b(u,4.2,0,.098,8.39,.187,ink,0,'brushed')
          if(i===n)continue
          const a=u+dx*.5
          w.add(sheet,a,4.2,.05,dx-.06,8.31,1,i%3?'#dfecff':'#ccdeeb',0,'westGlass',null,{x:i/n,y:0,w:1/n,h:1})
          if(i%4===1||i%5===3){
            for(let y of (i%4===1?[2.11,6.18]:[6.18])){
              w.tilt(a,y,.325,dx-.02,1.47,.076,ink,-.292)
              w.tilt(a,y+.011,.367,dx-.102,1.38,.02,y>4?'#93b7d3':'#6c90ab',-.292,0,'glass')
              for(const s of sides)w.beam(a+s*(dx/2-.104),y-.49,.08,a+s*(dx/2-.104),y-.54,.492,.021,alu)
            }
          }
        }
        for(const y of [1.415,2.827,4.29,5.49,6.88,8.29])b(0,y,.049,l,.042,.077,ink)
        b(0,.205,0,l,.39,.23,ink)
        b(0,4.32,0,l,.285,.184,ink)
      })
    b(-84.2,5.86,28,4.62,5.08,.165,'#243a50',0,'glass')
    w.hit(-84.2,5.86,28,4.6,5,.17)
    portal(w,-84.2,28,0,4.4,3.27)
    b(-84.2,3.31,28.125,.47,.135,.055,ink)
    b(-84.2,3.28,28.159,.228,.018,.023,'#65cb97',0,'light')
    b(-81.25,1.92,28.11,1.08,1.35,.03,'#315462',0,'glass')
    w.sign('欢迎光临',-81.25,2.305,28.138,.84,.21,frost)
    w.sign('WELCOME',-81.25,2.1,28.138,.74,.115,frost)
    for(let i=0;i<5;i++)b(-81.25,1.87-.103*i,28.14,i%2?.42:.72,.014,.018,mitre)
    // Clerestory, exterior sunshades and roof
    b(-97,12.2,13.8,31.96,7.6,22.57,'#edece6',0,'tiles')
    for(const [x,z,d,a,n] of [[-97,25.11,32,0,7],[-97,2.47,32,pi,7],[-81,13.8,22.61,H,5],[-113,13.8,22.61,-H,5]]){
      w.at(x,z,a,()=>{
        for(const y of [10.12,13.99]){
          b(0,y,.029,d-.55,2.16,.115,'#1f333e',0,'glass')
          for(let i=0;i<n;i++){
            const u=(i+.5-n/2)*d/n
            for(let j=-1;j<=1;j++)b(u+j*1.12,y,.108,.074,2.15,.102,ink)
            b(u-d/n*.5+.12,y,.15,.31,2.35,.315,frost,0,'tiles')
          }
          b(0,y+1.07,.42,d,.187,.95,'#984833')
          b(0,y+.28,.386,d,.166,.814,'#a45a44')
          b(0,y-1.17,.162,d,.177,.42,frost)
        }
      })
    }
    b(-97,16.18,13.8,32.35,.36,22.98,frost,0,'tiles')
    b(-97,16.39,13.8,31.82,.12,22.43,'#9b9f9a')
    b(-101,17.19,10,13.9,1.57,8.8,'#ebe7dc',0,'tiles')
    b(-101,18.02,10,14.25,.17,9.15,'#878b88')
  })
}

