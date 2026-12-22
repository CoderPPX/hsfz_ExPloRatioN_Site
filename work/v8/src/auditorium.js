import * as T from 'three'

const F=12.15, deck=13.345, gallery=18.25, pi=Math.PI
const hall='体育馆 · 四楼礼堂', frame=new T.PlaneGeometry(), full={x:0,y:0,w:1,h:1}
const cos=Math.cos(.34),sin=Math.sin(.34)
const row=(n,d,fn)=>{for(let i=0;i<n;i++)fn((i-(n-1)*.5)*d,i)}
const sides=[-1,1]
// The theatre shares the gym's local axes. Heights are independent of the presentation.
export function gymHeight(x,z,prev) {
  if(Math.abs(x+84)>32||Math.abs(z+42)>41)return null
  const u=cos*(x+84)+sin*(z+42),v=cos*(z+42)-sin*(x+84)
  if(u>=14.83&&u<=18.25&&v<=4&&v>=-19.52){
    const d=4-v,i=Math.min(2,Math.floor(d/8.44))
    const y=.069+(F-.069)*(i+Math.min(1,(d-i*8.44)/6.64))/3
    if(Math.abs(prev-y)<.54)return y
  }
  if(prev<1&&Math.abs(v)<11.2&&u>=16.37&&u<21.785){
    if(u>21.155)return .465-(u-21.155)*(.465-.069)/.63
    if(u>18.35)return .465
    if(Math.abs(Math.abs(v)-6.86)<=2.02)return .069+.396*(u-16.37)/1.98
  }
  if(prev<10||Math.abs(u)>18.7||Math.abs(v)>34.8)return null
  const X=Math.abs((u+1.4)/.79),Z=v/.79
  if(X>18||Math.abs(Z)>34)return F
  if(Z>=-18.74)return F
  if(Z> -20.95)return X<2.75?F+(-18.74-Z)*(deck-F)/2.21:F
  if(X>=14.65&&Z>=-32.15&&Z< -25.75)return deck+(gallery-deck)*(Z+32.15)/6.4
  if(X>=11.42&&Z>=-25.75&&Z<=-22.36&&prev>17)return gallery
  return deck
}
function texture(width,height,draw) {
  const a=document.createElement('canvas');a.width=width;a.height=height
  draw(a.getContext('2d'))
  const map=new T.CanvasTexture(a);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return map
}
function art(c) {
  // An original picture-book lion in a moonlit forest.
  const oval=(x,y,w,h,col,a=0)=>{c.beginPath();c.ellipse(x,y,w,h,a,0,2*pi);c.fillStyle=col;c.fill()}
  const path=(d,col)=>{c.fillStyle=col;c.fill(new Path2D(d))}
  const grad=c.createLinearGradient(0,0,0,768);grad.addColorStop(0,'#0a6b77');grad.addColorStop(.64,'#43d8a4');grad.addColorStop(1,'#d6ec73')
  c.fillStyle=grad;c.fillRect(0,0,1536,768)
  oval(940,298,255,255,'#fbef9f')
  for(let i=0;i<22;i++){
    let x=64*i+6*i,y=135+80*Math.cos(i)
    oval(x,y,18,585,'#00605d4f',Math.sin(i)*.23)
    for(let j=0;j<7;j++)oval(x+50*Math.sin(i*j),y-31*j,103,47,j%2?'#145e5c':'#07806d',Math.cos(j*i))
  }
  for(let i=0;i<19;i++)oval(98*i,737+Math.sin(i)*66,189,110,'#219b72')
  oval(845,738,685,91,'#aed363')
  oval(780,702,433,27,'#608f51')
  c.strokeStyle='#a44823';c.lineWidth=15;c.lineCap='round'
  c.stroke(new Path2D('M610 517 Q304 640 312 388 Q323 292 258 281'))
  oval(257,278,47,19,'#72323a',.5)
  for (let x of [520,645,845,923]){
    oval(x,593,42,98,'#d87933',.08)
    oval(x+17,683,60,22,'#ffe2a2')
  }
  oval(705,505,247,124,'#ffab33',-.09)
  oval(547,510,88,108,'#ffad36')
  oval(860,372,219,234,'#622938')
  for(let i=0;i<19;i++){
    const t=i*2*pi/19
    oval(857+165*Math.cos(t),359+184*Math.sin(t),83,60,i%3?'#763136':'#903634',t+.48)
    oval(861+134*Math.cos(t),348+165*Math.sin(t),76,44,'#b34229',t+.38)
  }
  oval(970,344,151,141,'#ffa631')
  oval(880,227,50,52,'#ffcb53');oval(882,231,30,34,'#e67257')
  oval(1050,410,77,82,'#fff1c4',-.8)
  oval(1070,401,66,61,'#6b2035')
  oval(1094,442,55,25,'#ed5143',.55)
  oval(1090,362,87,46,'#fff1c4')
  oval(1143,330,43,25,'#3f2634',-.25)
  oval(1026,289,19,26,'#3f2634');oval(1033,280,7,7,'#fffde0')
  oval(1019,247,33,9,'#6d2936',-.36)
  path('M964 195 Q941 121 876 138 Q946 191 861 174 Q894 236 964 195','#8c3231')
  for(let i=0;i<5;i++)oval(1052+Math.sin(i*2)*20,360+Math.cos(i*2)*12,3,3,'#763b2b')
  for(const s of sides){
    c.save();if(s<0){c.translate(1536,0);c.scale(-1,1)}
    for(let i=0;i<13;i++){
      const x=19*i,y=360+i*33
      oval(x,y,58,149,i%2?'#10596a':'#0b7665',-.54)
      oval(x+7,y,5,122,'#36af7a',-.54)
    }
    for(let i=0;i<19;i++)oval(36*i,764-26*Math.cos(i*2),33,87,i%3?'#0a7566':'#289f64',Math.sin(i))
    c.restore()
  }
  c.font='bold 122px serif';c.fillStyle='#fff8bc'
  c.fillText('♫',1194,294);c.fillText('♪',1294,187)
  for(let i=0;i<145;i++)oval(748+725*Math.sin(i*3.35),382+355*Math.cos(i*1.852),2+i%3,2+i%3,'#fff8bd8f')
}
function school(c) {
  c.fillStyle='#7bcafa';c.fillRect(0,0,1536,768)
  for(let i=0;i<70;i++){
    c.fillStyle='#ecf7ffbd';c.beginPath();c.ellipse(i*25,98+32*Math.sin(i*.45),54,22,0,0,pi*2);c.fill()
  }
  for(let j=0;j<5;j++){
    let y=223+113*j
    c.fillStyle='#be6952';c.fillRect(0,y,1536,117)
    c.fillStyle='#3d546b';c.fillRect(0,y,1536,74)
    for(let i=0;i<38;i++){c.fillStyle='#aabec7';c.fillRect(41*i,y,2,74)}
    for(let i=0;i<5;i++){c.fillStyle='#d1dbda';c.fillRect(0,y+57+i*5,1536,4)}
    for(let i=0;i<10;i++){c.fillStyle='#e38b69';c.fillRect(169*i,y,17,113)}
  }
  c.fillStyle='#fffbf5';c.fillRect(0,190,1536,34)
  c.fillStyle='#b92725';c.font='bold 66px Microsoft YaHei';c.textAlign='center';c.fillText('教育要面向现代化   面向世界   面向未来',768,181)
  for(const x of [155,1381]){
    c.lineWidth=16;c.strokeStyle='#635144';c.beginPath();c.moveTo(x,768);c.lineTo(x+24,366);c.stroke()
    c.strokeStyle='#10614d';c.lineWidth=19
    for(let j=0;j<16;j++){c.beginPath();c.moveTo(x+24,366);c.quadraticCurveTo(x+98*Math.sin(j*2),236+106*Math.cos(j),x+163*Math.sin(j*2),340+145*Math.cos(j));c.stroke()}
  }
}
function wood(c){
  let seed=915
  const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
  for(let j=0;j<91;j++){
    let y=j*9
    for(let x=-90*rand();x<2048;){
      const d=45+90*rand()
      c.fillStyle='hsl('+(12+rand()*13)+' 59% '+(38+rand()*25)+'%)';c.fillRect(x,y,d+.5,9)
      for(let i=0;i<12;i++){c.fillStyle=rand()>.5?'#3c201834':'#ffe4bd30';c.fillRect(x+rand()*d,y+rand()*8,rand()*31,.8)}
      c.fillStyle='#411e284f';c.fillRect(x,y,d,.68);x+=d
    }
  }
  c.globalCompositeOperation='screen'
  for(const [x,y,r,hue] of [[625,542,253,'#975aff'],[1100,597,272,'#ff9c8e'],[808,617,217,'#ffcbd3'],[1367,491,272,'#7080ff'],[959,463,181,'#6984fa']]){
    const g=c.createRadialGradient(x,y,12,x,y,r);g.addColorStop(0,hue);g.addColorStop(1,'transparent')
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
  }
}
// This material keeps the exported GLB in performance mode, with no overlapping screens.
const shows=new WeakMap()
export function setGymShow(model,on=true){
  const group=model.getObjectByName(hall),state=shows.get(model)
  if(!group||!state)return
  state.display.map=on?state.art:state.school
  state.stage.color.set(on?'#ffffff':'#fae6c8')
  if(!state.fx){
    const fx=state.fx=new T.Group();group.add(fx);fx.position.set(-84-1.4*cos,F,-42-1.4*sin);fx.rotation.y=-.34;fx.scale.set(.79,1,.79)
    const mesh=new T.CylinderGeometry(.1,1.9,1,32,1,true)
    for(let i=0;i<8;i++){
      const a=new T.Vector3((i-3.5)*2.06,9.13,i%2?-26.95:-22.5)
      const b=new T.Vector3(a.x*.78,1.2,-24.61+Math.sin(i)*1.53)
      const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
        uniforms:{tint:{value:new T.Color([0x409bff,0xab79ff,0xff84c7,0x6296ff][i%4])}},
        vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'uniform vec3 tint;varying vec2 u;void main(){gl_FragColor=vec4(tint,.045+.34*pow(u.y,3.));}'})
      const beam=new T.Mesh(mesh,m);beam.position.lerpVectors(a,b,.5);beam.scale.y=a.distanceTo(b)
      beam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),a.sub(b).normalize());fx.add(beam)
    }
  }
  state.fx.visible=on
}
export function auditorium(w) {
  w.group(hall)
  const navy='#163257',orange='#ed9750',cream='#fbe2c0',steel='#818a9b',black='#101224',dark='#354055'
  const box=(x,y,z,a,h,d,col,m='plain')=>w.box(x,F+y,z,a,h,d,col,0,m)
  const wall=(x,y,z,a,h,d,col,m='plain')=>w.wall(x,F+y,z,a,h,d,col,0,m)
  const rod=(x,y,z,X,Y,Z,r,c,n=6)=>w.beam(x,F+y,z,X,F+Y,Z,r,c,n,'metal')
  const glow=(x,y,z,a,h,d,c)=>box(x,y,z,a,h,d,c,'light')
  const text=(t,x,y,z,width,h,c,bg='transparent',a=0)=>w.sign(t,x,F+y,z,width,h,c,bg,a)
  const display=(name,map)=>{
    const m=name==='舞台木纹'?new T.MeshStandardMaterial({name,map,vertexColors:true,roughness:.285,emissiveMap:map,emissive:0x8c7e76}):new T.MeshBasicMaterial({name,map,vertexColors:true})
    w.materials[name]=m
    return m
  }
  // A multi-purpose surface with two full basketball courts, six badminton courts.
  wall(0,-.157,0,36.8,.314,68,'#00a691','floor')
  const line=(x,z,a,d,col='#f3fcf0')=>box(x,.009,z,a,.014,d,col)
  const arc=(x,z,r,a=-pi,b=pi,col='#ffde92')=>{
    for(let i=0;i<40;i++){
      const delta=(b-a)/40,t=a+(i+.5)*delta
      w.box(x+r*Math.cos(t),F+.02,z+r*Math.sin(t),.062,.01,delta*r+.011,col,-t)
    }
  }
  for(const z of [-8.35,10.18]){
    const gold='#ffe19e'
    for(const s of sides){
      line(0,z+7.5*s,28,.095,gold);line(14*s,z,.095,15,gold)
      for(const k of sides)line(11.1*s,z+k*2.45,5.8,.07,gold)
      line(8.2*s,z,.07,4.9,gold)
      arc(8.2*s,z,1.8)
      arc(12.25*s,z,6.75,pi*(s>0?.5:-.5),pi*(s>0?1.5:.5))
    }
    arc(0,z,1.8);line(0,z,.08,15,gold)
  }
  for(const z of [-10.1,1.87,13.84])for(const x of [-8.65,8.65]){
    for(const s of sides){
      for(const k of [2.59,3.05])line(x,z+s*k,13.4,.054)
      for(const k of [6.7,5.94,1.98])line(x+s*k,z,.054,6.13)
      line(x+4.34*s,z,4.73,.054)
    }
    line(x,z,.055,6.13)
  }
  // Back wall, upper bank of spectator seats and its exit passage.
  wall(0,7.12,33.78,36.6,14.25,.26,orange)
  wall(0,2.13,27.5,36,4.26,.27,navy)
  // Solid padding below the rear stands. The public entries are in the side walls.
  for(let i=-15;i<=15;i++)box(i*1.14,1.27,27.276,1.12,2.53,.15,i%2?'#1c3964':'#214575')
  box(0,2.60,27.24,35.48,.086,.127,'#edc478')
  wall(0,4.18,28.67,35.81,.34,10.33,cream)
  for(const s of sides){
    // Two forward extensions of the tiered seating bridge the west doors.
    for(let j=0;j<2;j++){
      const z=24.44+j*.92
      box(s*14.75,4.29,z,5.9,.17,.94,'#bc9d7a')
      for(let i=0;i<7;i++){
        const x=s*(12.43+i*.765)
        box(x,4.595,z,.645,.278,.59,'#325d98')
        box(x,4.86,z+.29,.645,.45,.125,'#305689')
      }
    }
    for(let i=0;i<6;i++)rod(s*(11.86+i*1.15),4.29,23.91,s*(11.86+i*1.15),5.42,23.91,.04,steel)
    for(const y of [4.77,5.4])rod(11.86*s,y,23.91,17.62*s,y,23.91,.048,steel)
    // The stage wings return above the eastern doors. Their soffits are lit,
    // so the passage stays apparent from both entry corridors.
    box(s*15.12,4.205,-19.63,5.53,.37,5.68,'#e9bb7a','wood')
    box(s*15.12,4.08,-16.83,5.59,.42,.12,'#92492d','wood')
    for(let j=0;j<2;j++)glow(s*15.12,3.997,-18.38-2.06*j,2.64,.055,.185,'#ffedc1')
    glow(15.12*s,4.001,25.58,2.56,.047,.185,'#fff0cf')
  }
  for(let i=0;i<8;i++){
    const z=26.28+i*.92,y=4.37+i*.394
    box(0,y-.22,z,35,.44,.94,'#bc9d7a')
    row(4,8.45,x=>row(10,.724,(dx,k)=>{
      box(x+dx,y+.225,z,.645,.278,.59,(i+k)%7?'#325d98':'#3b6caa')
      box(x+dx,y+.49,z+.29,.645,.45,.125,'#305689')
    }))
  }
  for(const y of [4.41,5.06,5.51])rod(-17.5,y,25.72,17.5,y,25.72,.047,steel)
  row(28,1.25,x=>rod(x,4.25,25.72,x,5.52,25.72,.039,steel))
  text('培 养 为 民 族 复 兴 而 努 力 学 习 的 现 代 人',0,4.84,25.59,27.52,1.29,'#ffe4a1','#bd1834',pi)
  row(5,6.8,x=>{
    glow(x,9.45,33.56,4.99,3.43,.075,'#b2e5ea')
    for(let j=-2;j<=2;j++)box(x+j*1.21,9.44,33.47,.096,3.48,.157,'#f6e1bf')
    box(x,9.76,33.47,5,.09,.157,'#f6e1bf')
  })
  // Box-section roof trusses, secondary steel members, service runs and hanging lamps.
  wall(0,14.56,0,36.64,.35,68,'#222a3b')
  row(14,4.84,(z,j)=>{
    for(const y of [12.44,14.04])rod(-18,y,z,18,y,z,.102,steel)
    row(24,1.5,(x,i)=>{
      rod(x-.75,i%2?12.44:14.04,z,x+.75,i%2?14.04:12.44,z,.052,steel)
      if(!(i%2))rod(x-.75,14.04,z,x-.75,12.44,z+2.42,.047,'#59637c')
    })
    if(j<3)return
    row(6,5.41,x=>{
      rod(x,12.48,z,x,11.92,z,.026,dark)
      w.cyl(x,F+11.84,z,.132,.361,.21,dark,8)
      w.cyl(x,F+11.721,z,.35,.32,.036,'#fff3cd',8,'light')
    })
  })
  row(13,2.81,(x,j)=>{
    for(const y of [12.53,13.96])rod(x,y,-33,x,y,33,.066,j%4===0?'#b73529':steel)
    row(13,4.84,z=>rod(x,12.53,z-2.42,x,13.96,z+2.42,.044,steel))
  })
  // A single atlas for four original sports posters.
  const posters=texture(1024,384,c=>{
    for(let i=0;i<4;i++){
      c.save();c.translate(256*i,0)
      c.fillStyle=['#ffc69e','#b5dfec','#f0e2b6','#d2cbeb'][i];c.fillRect(0,0,256,384)
      c.strokeStyle='#ffffff87';c.lineWidth=5
      for(let k=0;k<10;k++){c.beginPath();c.moveTo(0,189+19*k);c.lineTo(256,36+21*k);c.stroke()}
      c.font='bold 35px Microsoft YaHei';c.fillStyle='#6d342b';c.textAlign='center'
      c.fillText(['勇于拼搏','团结互助','超越自我','强身健体'][i],128,62)
      c.translate(132,220);c.rotate(-.24+i*.5);c.strokeStyle='#303a62';c.lineWidth=6
      c.fillStyle=['#f48c38','#faf9f7','#a1ca4c','#fff1a1'][i]
      c.beginPath();c.arc(0,0,87,0,2*pi);c.fill();c.stroke()
      const seams=[
        'M-87 0H87 M0 -87V87 M-55 -67Q27 0 -55 67 M55 -67Q-27 0 55 67',
        'M0 -29L28 -9L18 24H-18L-28 -9Z M0 -29V-69 M28 -9L68 -22 M18 24L43 59 M-18 24L-43 59 M-28 -9L-68 -22 M-32 -81L0 -69L32 -81 M67 -54L68 -22L87 4 M74 46L43 59L32 80 M-74 46L-43 59L-32 80 M-67 -54L-68 -22L-87 4',
        'M-61 -61C-7 -13 -7 13 -61 61 M61 -61C7 -13 7 13 61 61',
        'M0 0Q0 -48 61 -61 M0 0Q-39 32 -78 -35 M0 0Q46 21 5 87 M-30 14Q-46 -28 27 -82 M-34 80Q8 2 -60 8 M8 -34Q52 -26 49 72'
      ]
      c.stroke(new Path2D(seams[i]))
      if(i===1){c.fillStyle='#303a62';c.fill(new Path2D('M0 -29L28 -9L18 24H-18L-28 -9Z'))}
      c.restore()
    }
  })
  display('球馆海报',posters)
  for(const s of sides) {
    // Two real entrances per side, leaving the west seating overhang and east stage flank open.
    wall(18.02*s,8.82,0,.29,11.05,68,orange)
    for(const [lo,hi] of [[-34,-20.25],[-16.85,23.75],[27.15,34]]){
      wall(18.02*s,1.645,(lo+hi)/2,.29,3.29,hi-lo,orange)
      wall(17.81*s,1.22,(lo+hi)/2,.18,2.44,hi-lo,navy)
      for(let t=lo+.34;t<hi;t+=1.11)box(17.706*s,1.22,t,.027,2.4,.026,'#39517a')
    }
    for(const z of [-18.55,25.45]){
      for(const k of sides){
        box(17.99*s,1.61,z+1.63*k,.48,3.22,.14,'#8a4031','wood')
        box(18.85*s,1.51,z+1.59*k,1.58,3.02,.105,'#ac5739','wood')
        box(18.96*s,1.91,z+1.59*k,.7,1.27,.119,'#283b4c','glass')
        rod(19.34*s,.94,z+1.47*k,19.34*s,1.55,z+1.47*k,.041,'#cea95c')
      }
      box(18.01*s,3.17,z,.52,.254,3.4,'#844635','wood')
    }
    row(8,6.2,(z,j)=>{
      z+=3.12
      box(17.55*s,7.42,z-3.05,.56,9.98,.51,'#ffbb68')
      box(17.78*s,10.93,z,.12,1.98,5.43,'#ecdbbc')
      for(let i=-2;i<=2;i++)box(17.66*s,10.93,z+i*1.065,.13,1.81,.994,'#364956','glass')
      box(17.48*s,6.98,z,.29,4.76,3.29,cream)
      w.add(frame,17.312*s,F+6.98,z,3.14,4.61,1,'#fff',-s*pi/2,'球馆海报',null,{x:j%4*.25+.001,y:0,w:.248,h:1})
    })
    // Stanchions fixed above the side aisles to preserve the walking routes.
    for(let z of [-8.35,10.18]){
      const hoop='#f8612c'
      for(const k of sides){
        rod(17.66*s,5.66,z+.92*k,12.79*s,3.32,z+.46*k,.065,cream)
        rod(17.66*s,3.21,z+.92*k,12.79*s,3.32,z+.46*k,.071,cream)
      }
      box(12.76*s,3.49,z,.12,1.11,1.87,'#fbe7cc')
      for(let t of [-1,1]){
        box(12.685*s,3.28,z+t*.31,.04,.45,.046,hoop)
        box(12.685*s,3.28+t*.206,z,.04,.042,.67,hoop)
      }
      const X=12.42*s
      for(let j=0;j<12;j++){
        let a=pi*j/6,b=a+pi/6
        rod(X+.229*Math.cos(a),3.05,z+.229*Math.sin(a),X+.229*Math.cos(b),3.05,z+.229*Math.sin(b),.024,hoop)
        rod(X+.229*Math.cos(a),3.05,z+.229*Math.sin(a),X+.147*Math.cos(b),2.67,z+.147*Math.sin(b),.012,'#fff')
      }
    }
  }
  // Temporary blue folding chairs in four banks with a clear central and cross aisle.
  for(const s of sides)for (const bank of [4.77,12.86])for(let j=0;j<16;j++){
    const z=-12.7+j*1.77+(j>=8?2.73:0),x=bank*s
    w.hit(x,F+.49,z,6.43,.98,.82,0,false)
    row(8,.806,(dx,k)=>{
      const c=(j+k)%3?'#1360ae':'#196ab9'
      box(x+dx,.473,z,.559,.097,.528,c)
      w.seat(x+dx,F+.5215,z,pi,'礼堂座')
      w.tilt(x+dx,F+.811,z+.27,.568,.349,.101,c,-.105)
      for(const t of sides){
        w.tilt(x+dx+.224*t,F+.363,z+.083,.036,.813,.035,steel,-.51)
        w.tilt(x+dx+.224*t,F+.23,z+.076,.036,.548,.035,steel,.612)
      }
    })
  }
  // Seven broad front steps. Keep a clear way between the footlights and the wings.
  const up=deck-F,top=gallery-F
  box(0,up/2,-27.375,35.8,up,12.85,'#9a583e','wood')
  for(const s of sides){
    w.hit(10.33*s,F+up/2,-21.01,15.16,up,.119)
    box(10.31*s,.59,-20.93,15.09,1.034,.046,'#ddaa64')
    glow(10.34*s,1.098,-20.893,15.07,.052,.031,'#ffb373')
    text('校园艺术节',7.9*s,.579,-20.899,4.34,.74,'#164d45','#ffd38d')
  }
  for(let i=0;i<7;i++){
    const y=up*(i+1)/7,z=-18.74-(i+.5)*2.21/7
    box(0,(y-.024)/2,z,5.5,y-.024,.316,'#733f33')
    box(0,y-.012,z,5.5,.024,.328,'#d58b53','wood')
    box(0,y-.012,z+.14,5.51,.028,.032,'#f3d99d')
  }
  const stage=display('舞台木纹',texture(2048,816,wood))
  w.add(frame,0,deck+.003,-27.375,35.8,12.85,1,'#fff',0,'舞台木纹',new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-pi/2),full)
  const led=display('舞台映像',texture(1536,768,art))
  shows.set(w.model,{art:led.map,school:texture(1536,768,school),display:led,stage})
  wall(0,6.48,-28.87,19.28,10.76,.4,black)
  w.add(frame,0,F+5.63,-28.642,16.62,8.31,1,'#fff',0,'舞台映像',null,full)
  for(const s of sides){
    box(9.69*s,2.52,-26.22,1.62,.61,.12,dark)
    // The stairs to both lighting galleries begin behind the masking curtain.
    const X=15.98*s
    for(let i=0;i<26;i++){
      const z=-32.15+(i+.5)*6.4/26,y=up+(i+1)*(top-up)/26
      box(X,y-.065,z,2.53,.13,.249,dark)
      box(X,y-.007,z-.117,2.54,.014,.027,'#fbc467')
      if(i%4===1)rod(14.73*s,y,z,14.73*s,y+.98,z,.042,steel)
    }
    rod(14.73*s,up+1.02,-32.15,14.73*s,top+1.02,-25.75,.059,steel)
    rod(14.73*s,up,-32.15,14.73*s,top,-25.75,.07,dark)
    w.hit(14.73*s,F+4.35,-28.95,.102,6.41,6.49,0,false)
    wall(14.47*s,top-.132,-24.055,6.04,.264,3.39,dark,'brushed')
    const rail=(a,b,c,d)=>{
      for(let h of [.085,.57,1.09])rod(a*s,top+h,b,c*s,top+h,d,.041,dark)
      const n=Math.ceil(Math.hypot(a-c,b-d)/1.44)
      for(let j=0;j<=n;j++){
        const x=(a+(c-a)*j/n)*s,z=b+(d-b)*j/n
        rod(x,top,z,x,top+1.09,z,.041,dark)
      }
      w.hit(s*(a+c)/2,F+top+.58,(b+d)/2,Math.abs(a-c)+.084,1.16,Math.abs(b-d)+.084,0,false)
    }
    rail(11.52,-25.66,11.52,-22.46)
    rail(11.52,-22.46,17.48,-22.46)
    rail(11.52,-25.66,14.73,-25.66)
    rail(17.37,-25.66,17.37,-22.46)
    // Theatre masking, blue and purple edge light on the velvet pleats.
    for(let j=0;j<3;j++){
      const z=[-22.45,-25.95,-28.15][j],x=[9.81,9.67,9.48][j]
      w.hit(x*s,F+5.7,z,1.72,9,.36)
      row(11,.154,(dx,k)=>{
        const col=j===0?['#671529','#b02141','#8d1831']:['#0b1126','#172c4c','#233f65']
        w.cyl((x+dx)*s,F+6.084,z+.077*(k%2),.125,.132,9.77,col[k%3],8)
        if(k%2)glow((x+dx)*s,6.07,z+.196,.035,9.72,.036,j===0?'#9e2656':'#224b80')
      })
    }
    box(s*11.18,10.43,-22.51,1.08,7.96,.68,cream)
    box(s*11.89,4.076,-22.61,1.29,5.73,.71,'#ecd8bf')
    w.hit(s*11.89,F+3.63,-22.61,1.29,4.86,.71)
    wall(14.94*s,3.55,-22.16,5.68,4.71,.214,'#1c2036')
    row(23,.237,(x,i)=>w.cyl(s*(14.94+x),F+3.556,-22.036,.145,.162,4.702,i%2?'#242a44':'#191b36',8))
    box(s*14.97,5.99,-22.09,5.91,.19,.51,dark)
    for(const z of [-25.61,-22.71]){
      rod(s*17.75,3.32,z,s*12.15,5.941,z,.111,dark)
      rod(s*17.75,6.01,z,s*12.15,5.941,z,.111,dark)
    }
    box(10.97*s,10.02,-21.45,.86,2.64,.89,black)
    for(let j=0;j<7;j++)box(10.97*s,8.97+j*.345,-20.985,.79,.313,.066,'#2c2d39')
    for(let k of sides)rod(10.97*s+k*.3,11.14,-21.45,10.97*s+k*.3,14.3,-21.45,.034,steel)
    for(const x of [4.25,5.31,8.2]){
      w.tilt(x*s,F+1.448,-21.48,.94,.48,.71,black,-.28)
      box(x*s,1.367,-21.103,.844,.208,.063,'#272c39')
      w.hit(x*s,F+1.425,-21.48,.94,.46,.75,0,false)
    }
  }
  // Folded valance and lighting bridges.
  box(0,13.31,-22.56,22.92,2.37,.73,cream)
  row(70,.302,(x,k)=>box(x,11.29,k%2?-22.45:-22.43,.34,2.56,.36,k%2?'#7f1830':'#971729'))
  box(0,11.03,-22.14,17.96,1.41,.27,black)
  text('华南师范大学附属中学   ·   校园艺术节',0,11.04,-21.969,16.79,1.11,'#ff472e','#220f1e')
  function spot(x,y,z,t,colour){
    const dx=Math.sin(t),dy=Math.cos(t)
    rod(x,y+.272,z,x,y,z,.119,black)
    rod(x-.203*dx,y+.203*dy,z,x+.219*dx,y-.219*dy,z,.21,black,10)
    w.beam(x+.219*dx,F+y-.219*dy,z,x+.246*dx,F+y-.246*dy,z,.181,colour,10,'light')
    rod(x-.228,y+.23,z,x-.228,y-.071,z,.028,steel)
    rod(x+.228,y+.23,z,x+.228,y-.071,z,.028,steel)
  }
  for(const z of [-22.5,-26.95,-17.29]){
    const y=z===-17.29?12.05:9.79
    rod(-11.61,y,z,11.61,y,z,.094,dark)
    row(4,6.02,x=>rod(x,y,z,x,14.16,z,.024,steel))
    row(16,1.372,(x,j)=>spot(x,y-.28,z,-.061*x,['#a1ddff','#fff7cb','#d6a1ff'][j%3]))
    if(z===-17.29)row(20,.794,x=>glow(x,y-.25,z+.212,.48,.36,.092,'#fff0b1'))
  }
  w.hit(0,F+1.51,-28.053,16.15,.65,.513,0,false)
  row(12,1.395,x=>{
    box(x,1.281,-28.04,.55,.169,.51,dark)
    spot(x,1.713,-28.04,pi+.079*x,'#8cc3ff')
  })
}


