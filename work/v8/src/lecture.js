import * as T from 'three'
import {entry,rear,loft,pitch,upperPitch,riser,stairStart,stairEnd,stairEdge} from './lecturePlan.js'

// Corridor, windows and the upper gallery: school galleries 6449 and 7204.
// The photos also show the lectern and teacher's table on opposite sides
// in the two halls (4829, 4830, 7159). Distances and row counts are estimates.
const pi=Math.PI, both=[-1,1], white='#faf6ee', cream='#ede2cc', nickel='#bcbdb7',
      frame='#3a3834', steel='#868d8d', wood='#6b301e', iron='#2c2d31', gold='#ffdc87'
const plane=new T.PlaneGeometry(1,1)
function slide(w,east){
  // Paint two independent slides to avoid reproducing portraits or name lists.
  const el=document.createElement('canvas')
  el.width=1024;el.height=640
  const c=el.getContext('2d'), g=c.createLinearGradient(0,25,960,680)
  g.addColorStop(0,east?'#5f726d':'#f5fbff')
  g.addColorStop(1,east?'#293d50':'#d7e7fa')
  c.fillStyle=g;c.fillRect(0,0,1024,640)
  for(let i=0;i<32;i++){
    c.beginPath();c.moveTo(0,546+i*2)
    c.bezierCurveTo(326,202+i*15,553,914-i*18,1024,429+i*5)
    c.strokeStyle=east?'rgba(223,242,233,.34)':'rgba(37,114,186,.41)'
    c.lineWidth=1.2;c.stroke()
  }
  c.textAlign='center'
  c.font='bold 75px "Microsoft YaHei",sans-serif';c.fillStyle=east?'#ffe888':'#265e97'
  c.fillText(east?'不止于胜负':'廿载拾光   岁月如歌',512,275)
  c.font='34px "Microsoft YaHei",sans-serif';c.fillStyle=east?'#f1fbfe':'#467bae'
  c.fillText(east?'一名华附足球特长生的成长启示':'华附 2006 届高中毕业二十周年返校活动',512,355)
  c.font='26px KaiTi,serif';c.fillText('华南师范大学附属中学',512,88)
  const key=east?'EastScreen':'WestScreen'
  const map=new T.CanvasTexture(el)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  w.materials[key]=new T.MeshBasicMaterial({name:key,vertexColors:true,map})
  w.add(plane,0,3.693,9.684,5.88,3.675,1,'#ffffff',pi,key,null,{x:0,y:0,w:1,h:1})
}

export function lecture(w,s){
  const east=s>0, name=(east?'东':'西')+'阶梯教室'
  w.group('格物楼 · '+name)
  const b=(u,y,v,du,h,dv,col,mat='plain')=>w.box(u,y,v,du,h,dv,col,0,mat)
  const hit=(...p)=>w.hit(...p)
  const strip=(u,y,v,du,h,dv,col=nickel)=>b(u,y,v,du,h,dv,col,'brushed')
  const light=(u,y,v,r=.098)=>w.cyl(u,y,v,r,r,.044,'#fffae9',10,'light')
  const rod=(x,y,z,X,Y,Z,r=.033,color=nickel)=>w.beam(x,y,z,X,Y,Z,r,color,8,'metal')

  // Metal barrel roof running north-south. The blue end profiles and ribs
  // are visible above the two separate rain hoods from the garden and field.
  function shell(){
    b(0,entry*.5,0,20,entry,21,'#b16f58','granite')
    b(0,8.719,0,20.37,.368,21.14,'#ddd5c4','tiles')
    const h=v=>11.71-2.82*(v/10.5)**2
    for(let i=0;i<24;i++){
      const a=i*.875-10.5,d=a+.875,y=(h(a)+h(d))/2
      const length=Math.hypot(.875,h(a)-h(d)),rot=Math.atan2(h(a)-h(d),.875)
      w.tilt(0,y,a+.4375,20.6,.144,length+.031,'#9ca8ad',rot,0,'metal')
      strip(0,h(a)+.073,a,20.58,.073,.054,'#76878c')
      for(const t of both)w.tilt(t*10.28,y,a+.4375,.165,.293,length+.037,'#2780bb',rot)
    }
    for(const t of both){
      for(let j=0;j<21;j++){
        const span=Math.sqrt((21-j)/21)*20.95
        strip(10.098*t,8.957+.131*j,0,.123,.144,span,'#c4cdd2')
        b(10.17*t,8.943+.131*j,0,.025,.019,span-.08,'#778990')
      }
      strip(10.19*t,10.04,0,.101,1.45,1.58)
      b(10.26*t,10.04,0,.042,1.233,1.38,'#41525a','glass')
      strip(10.3*t,10.041,0,.061,.049,1.37)
      strip(10.3*t,10.041,.179,.061,1.247,.056)
      b(0,(entry+8.54)*.5,10.39*t,19.98,8.54-entry,.22,white,'ceramic')
      hit(0,4.27,10.39*t,19.98,8.54,.22)
    }
  }
  // Full-height pleats. Each fold is a matched pair of faces instead of
  // a stack of boxes. Keep the curtain open over the central panes.
  function drape(t,start,end,bottom,top){
    const n=Math.ceil((end-start)*12),pts=[],inds=[]
    for(let j=0;j<=n;j++){
      const z=start+(end-start)*j/n,x=t*(9.597+(j%2?.071:-.07))
      pts.push(x,bottom,z,x,top,z)
      const a=j*2
      if(j)inds.push(a-2,a,a-1,a-1,a,a+1)
    }
    if(t<0)inds.reverse()
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
    g.setIndex(inds)
    const creases=g.toNonIndexed()
    creases.computeVertexNormals()
    w.add(creases,0,0,0,1,1,1,east?'#f3dab4':'#e9ceb1')
  }
  function side(t){
    // Build a real opening into each wall instead of backing the glazing
    // with an opaque slab. The two doors share the same unobstructed axis.
    const wall=(a,d,l,h)=>{
      const b0=Math.max(l,entry)
      b(t*9.89,(b0+h)*.5,(a+d)*.5,.22,h-b0,d-a,cream,'ceramic')
      b(t*9.762,(b0+h)*.5,(a+d)*.5,.042,h-b0,d-a,'#ecdac5')
    }
    const pane=(a,d,l,h,n,m)=>{
      b(t*9.897,(l+h)/2,(a+d)/2,.018,h-l,d-a,'#8bb7c8','glazing')
      for(let i=0;i<=n;i++)strip(t*9.894,(l+h)/2,a+(d-a)*i/n,.144,h-l+.064,.066,frame)
      for(let i=0;i<=m;i++)strip(t*9.894,l+(h-l)*i/m,(a+d)/2,.148,.076,d-a,frame)
      b(t*9.881,l-.065,(a+d)/2,.356,.098,d-a,'#d4bda7','granite')
    }
    hit(t*9.89,4.32,-3.1075,.22,8.64,14.785)
    hit(t*9.89,4.32,8.6075,.22,8.64,3.785)
    hit(t*9.89,5.738,5.5,.22,5.624,2.43)
    wall(-10.38,-7.84,0,8.57)
    wall(-7.84,-4.43,0,3.08);pane(-7.84,-4.43,3.08,4.58,3,1)
    wall(-7.84,-4.43,4.58,6.05);pane(-7.84,-4.43,6.05,8.01,3,2)
    wall(-7.84,-4.43,8.01,8.57)
    for(const [a,d,y] of [[-3.97,-.36,2.54],[.19,3.837,1.43]]){
      wall(a,d,0,y);pane(a,d,y,8.01,3,4);wall(a,d,8.01,8.57)
      drape(t,a-.27,a+.53,y-.11,8.11)
      drape(t,d-.5,d+.22,y-.11,8.11)
    }
    for(const [a,d] of [[-4.43,-3.97],[-.36,.19],[3.837,4.285],[6.715,10.38]]){
      wall(a,d,0,8.57)
      if(a<5)b(9.64*t,4.37,(a+d)/2,.196,8.13,d-a,'#e7d2b7')
    }
    wall(4.285,6.715,2.917,4.4);pane(4.285,6.715,4.4,8.01,2,3)
    wall(4.285,6.715,8.01,8.57)
    drape(t,4.235,6.79,4.31,8.1)
    drape(t,-7.944,-4.365,5.8,8.1)
    b(t*9.501,8.221,-.75,.48,.326,15.81,white)
    for(const v of [-4.2,-.08,6.97]){
      b(t*9.223,7.384,v,.514,.933,.531,iron)
      for(let k=-3;k<=3;k++)b(t*8.96,7.378+.099*k,v,.017,.029,.448,'#4c4c4b')
      strip(t*9.564,7.648,v,.329,.176,.13,iron)
    }
    // Push bars, aluminium kick plates and three stone treads. The rear
    // leaves open to the outside to keep both side aisles unobstructed.
    const south=t===s
    for(let i=0;i<3;i++){
      const h=.12*(i+1)+.069,d=11.6-i*.4
      b(t*(d-.2),h/2,5.5,.4,h,3.6,'#bbb4a8','granite')
      b(t*(d-.042),h+.002,5.5,.051,.006,3.595,'#e9e0cd')
    }
    b(t*10.2,entry/2,5.5,.4,entry,3.6,'#cbbeaf','granite')
    for(const k of both){
      const v=5.5+k*1.124,u=t*(south && k>0 ? 9.25 : 10.546)
      b(t*9.887,1.68,v+k*.051,.329,2.56,.099,wood,'oak')
      b(u,1.675,v,1.138,2.463,.077,'#984830','wood')
      hit(u,1.675,v,1.138,2.463,.084)
      for(let j of both){
        b(u,1.66,v+j*.041,.97,2.211,.014,'#aa563b','wood')
        strip(u,1.463,v+j*.122,.856,.062,.047,'#d5cfc0')
        for(let dx of [-.415,.415])strip(u+dx,1.458,v+j*.071,.066,.136,.114)
        strip(u,entry+.115,v+j*.054,1.076,.151,.012,'#ad9a7e')
      }
    }
    b(t*9.865,2.952,5.5,.36,.134,2.56,wood,'oak')
    b(t*9.527,3.197,5.5,.418,.37,2.166,'#e6dfce')
    for(let i=0;i<8;i++)b(t*9.308,3.098+.026*i,5.5,.03,.015,1.79,'#615d52')
    b(t*9.44,3.19,4.092,.224,.182,.474,'#194833')
    b(t*9.325,3.19,4.092,.021,.074,.208,'#64ec93','light')
    b(10.22*t,3.264,5.5,.18,.567,3.1,'#304647')
    w.sign(name,10.321*t,3.26,5.5,2.396,.378,'#fadd96','transparent',t*pi/2)
    // Shallow green standing-seam canopy and its two triangular brackets.
    if(south)return
    for(let k=0;k<7;k++){
      const a=(k+.5)*.131
      w.tilt(t*(10+2.14*Math.sin(a)),1.893+2.14*Math.cos(a),5.5,.295,.074,4.46,'#609989',0,-t*a,'metal')
    }
    for(const k of both)rod(t*10,2.69,5.5+k*1.92,t*11.46,3.393,5.5+k*1.92,.04,steel)
  }
  function southArcade(){
    // 5050_04 shows the green barrel roof and the connection across the
    // square. Support columns stay off the walkway below. Along here +u*s
    // means south, while v always runs towards the labs.
    const deck='#d9d4c8',roof='#429888',rim='#658f86'
    b(11.05*s,3.867,1.685,2.1,.366,24.07,deck,'ceramic')
    b(11.05*s,4.049,1.685,2.025,.014,24.06,'#bccac4','floor')
    hit(11.05*s,3.867,1.685,2.1,.366,24.07)
    b(9.5*s,3.867,12.55,1,.366,2.34,deck,'ceramic')
    hit(9.5*s,3.867,12.55,1,.366,2.34)
    const slope=Math.atan2(.14,4.9)
    w.tilt(14.55*s,3.937,4.5,4.903,.366,2.54,deck,0,s*slope,'ceramic')
    hit(14.55*s,3.937,4.5,4.9,.366,2.54)
    w.tilt(14.55*s,4.12,4.5,4.901,.013,2.433,'#bccac4',0,s*slope,'floor')
    // Slender uprights, paired polished rails and a toe strip follow each
    // exposed deck edge, with full-width openings at both junctions.
    function rail(x,v,X,V,h=4.05,H=h){
      const n=Math.ceil(Math.hypot(X-x,V-v)/.37)
      for(const dy of [.167,.36,1.073])rod(s*x,h+dy,v,s*X,H+dy,V,dy>1?.041:.023)
      for(let i=0;i<=n;i++){
        const u=s*(x+(X-x)*i/n),y=h+(H-h)*i/n,z=v+(V-v)*i/n
        strip(u,y+.537,z,.028,1.072,.028)
        if(i%5===0)strip(u,y+1.094,z,.046,2.188,.046)
      }
      hit(s*(x+X)/2,(h+H)/2+.553,(v+V)/2,Math.abs(X-x)+.071,1.11,Math.abs(V-v)+.071)
    }
    rail(12.03,-10.3,12.03,3.23)
    rail(12.03,5.77,12.03,13.66)
    rail(9,13.66,12.03,13.66)
    rail(9,11.41,10,11.41)
    rail(10,11.41,10,10.36)
    rail(10,-10.3,12.03,-10.3)
    for(const v of [3.23,5.77])rail(12.03,v,17.05,v,4.05,4.19)

    for(let j=0;j<10;j++){
      const a=(j+.5)*pi/10
      const u=s*(11.05-1.083*Math.cos(a)),y=6.256+1.083*Math.sin(a)
      w.tilt(u,y,1.685,.353,.052,24.07,roof,0,s*(pi/2-a),'stairGlass')
      for(let k=-6;k<=6;k++)
        w.tilt(u,y,1.685+k*2,.354,.073,.043,nickel,0,s*(pi/2-a),'metal')
      for(const [start,end,v,r] of [[12.075,17.05,4.5,1.27],[8.84,10,12.55,1.17]]){
        const span=end-start,depth=v-r*Math.cos(a),eave=6.25+r*Math.sin(a)
        w.tilt(s*(start+end)/2,eave,depth,span,.055,r*.322,roof,a-pi/2,0,'stairGlass')
        for(let k=0;k<=3;k++)
          w.tilt(s*(start+span*k/3),eave,depth,.046,.073,r*.326,nickel,a-pi/2,0,'metal')
      }
    }
    for(const u of [9.97,12.132])strip(u*s,6.248,1.685,.071,.098,24.071,rim)
    for(const v of [3.23,5.77])strip(14.576*s,6.25,v,4.94,.096,.067,rim)
    for(const v of [-9.42,-3.01,2.615,9.597]){
      w.cyl(s*11.037,1.869,v,.222,.239,3.68,'#dcceb8',16,'reeds')
      hit(s*11.037,1.869,v,.442,3.68,.442)
      w.cyl(s*11.037,.214,v,.258,.26,.324,'#867f72',14,'granite')
    }
    for(const v of [-7.2,-2.5,1.4,5.5,8.25])light(11.32*s,3.667,v,.145)
  }

  function stage(){
    b(0,.509,8.386,14.3,.16,3.772,'#99452b','wood')
    b(0,.666,8.609,13.42,.154,3.338,'#9f4320','wood')
    for(let i=0;i<20;i++){
      const v=7.0225+.166*i
      for(let k=-3;k<=3;k++)b(k*1.91,.737,v,1.909,.024,.1655,
        ['#ba6237','#ae4c28','#9f4320','#bd6533','#b45431'][(i*7+k+6)%5],'wood')
    }
    for(const [v,y,width] of [[6.529,.589,14.3],[6.965,.749,13.43]]){
      strip(0,y,v,width,.01,.056,'#e3c095')
      b(0,y-.077,v-.032,width,.123,.009,'#93401e','wood')
    }
    // Cork-coloured absorbers, stainless skirting and pull-down projection.
    b(0,4.528,10.206,19.568,8.034,.123,'#745243')
    for(let i=-6;i<=6;i++)for(let j=0;j<5;j++){
      b(i*1.5,1.349+j*1.205,10.093,1.488,1.195,.111,
        (i+j)%3?'#db9e75':'#df9f7b','granite')
    }
    strip(0,.814,10.034,16.58,.118,.067)
    b(0,3.72,9.792,6.081,4.16,.086,'#c1baad')
    b(0,5.853,9.736,6.46,.145,.236,white)
    b(0,1.646,9.728,6.357,.069,.081,'#34312d')
    for(const t of both){
      for(let i=0;i<7;i++)b(t*3.043,1.968+i*.574,9.749,.05,.091,.054,nickel)
      // Chamfered speaker enclosures at the front corners.
      w.at(8.405*t,8.979,t*pi/4,()=>{
        b(0,3.245,.059,3.845,5.66,.118,'#dcaa86','granite')
        hit(0,3.245,.059,3.845,5.66,.118)
        b(0,3.927,-.044,2.064,1.453,.132,'#353538','glass')
        b(0,2.598,-.031,2.048,.859,.086,'#23282a')
        for(const k of both){
          b(.51*k,1.431,-.068,.981,1.223,.124,'#925630','oak')
          for(let i=0;i<16;i++)b(.51*k,.927+.066*i,-.149,.886,.038,.063,'#c3884c','oak')
        }
      })
    }
    slide(w,east)
    const lacquer='#582b1e',mark='#faf0c4'
    // The lectern is on the right when looking at the east projection,
    // on the left at west. Keep the writing desk and two red chairs opposite.
    const x=-4.64*s
    b(x,.829,8,.866,.16,.593,lacquer,'wood')
    b(x,1.281,8,.568,.762,.376,'#583423','wood')
    b(x,1.725,8,.714,.15,.527,lacquer,'wood')
    b(x,1.876,8,.985,.175,.631,'#44251e','wood')
    for(const t of both)b(x,1.723+t*.053,8,.722,.016,.539,'#c5ae93')
    w.sign('华南师范大学附属中学',x,1.89,7.676,.827,.098,gold,'transparent',pi)
    rod(x,1.271,7.801,x,1.271,7.77,.136,'#2a8266')
    rod(x,1.271,7.77,x,1.271,7.762,.117,mark)
    w.sign('华附',x,1.271,7.754,.189,.091,'#147462','transparent',pi)
    rod(x+.238,1.96,7.883,x+.18,2.273,7.98,.009,iron)
    rod(x+.18,2.273,7.98,x+.113,2.286,8.144,.011,iron)
    rod(x+.113,2.286,8.144,x+.098,2.29,8.207,.024,iron)
    hit(x,1.325,8,.902,1.174,.618)
    if(!east){
      rod(5.78,.749,9.33,5.78,3.567,9.33,.02,'#dfb56f')
      w.cyl(5.78,.8,9.33,.125,.211,.106,'#9d7741')
      for(let i=0;i<8;i++)w.tilt(5.901-.067*i,2.529-.088*i,9.315+.038*Math.sin(2*i),
        .094,1.755,.037,i%2?'#e0deda':white,0,-.153)
      w.sign('华附',5.626,2.24,9.185,.277,.132,'#267965','transparent',pi)
    }
    const d=4.741*s
    b(d,1.163,8.051,2.44,.724,.691,lacquer,'wood')
    b(d,1.538,8.051,2.527,.097,.774,'#4a231b','wood')
    b(d,1.149,7.699,2.212,.481,.026,'#66381e','wood')
    b(d,.806,8.049,2.499,.105,.737,lacquer,'wood')
    hit(d,1.157,8.048,2.467,.82,.731)
    for(const t of both){
      const u=d+.632*t
      b(u,1.177,8.861,.485,.102,.494,'#9c3027')
      b(u,1.434,9.084,.473,.46,.091,'#b83531')
      for(const k of both){
        rod(u+k*.204,.749,9.124,u+k*.204,1.629,9.08,.018)
        rod(u+k*.204,.749,8.618,u+k*.204,1.174,8.699,.018)
      }
      hit(u,1.198,8.857,.487,.904,.523)
      w.cyl(u+.307,1.653,7.953,.038,.049,.135,white,10)
      rod(u-.22,1.586,7.894,u-.225,1.803,8.137,.009,iron)
      rod(u-.225,1.803,8.137,u-.22,1.824,8.221,.022,iron)
    }
    b(d,1.604,8.126,.406,.021,.271,iron)
    w.tilt(d,1.722,7.953,.405,.241,.019,iron,-.25)
    b(d-.446,1.599,7.961,.249,.021,.176,white)
  }

  function rows(upper){
    const count=upper?3:11, spacing=upper?upperPitch:pitch
    const start=upper?-4.65:4, base=upper?loft:entry
    const honey=east?'#eeba64':'#f4bc57',edge='#c9c7b9'
    for(let i=0;i<count;i++){
      const f=start-i*spacing,y=base+i*riser,v=f-spacing/2
      if(i)b(0,(base+y)/2,v,upper?16.52:19.52,y-base,spacing,'#a36049','granite')
      b(0,y+.002,f-.018,upper?16.5:19.52,.008,.038,'#c39978')
      // 6+10+6 seats below. Leave the two side landings clear upstairs.
      for(const t of [-1,0,1]){
        const x=t*(upper?6.155:6.48),n=t?(upper?5:6):10,width=n*.678
        hit(x,y+.487,v,width-.12,.967,spacing*.592)
        b(x,y+.391,v-.074,width-.134,.081,.107,steel)
        for(let k=0;k<n;k++){
          const u=x+(k-(n-1)*.5)*.678
          w.tilt(u,y+.729,v-.231,.655,.505,.062,edge,-.08)
          w.tilt(u,y+.724,v-.231,.569,.413,.069,honey,-.08,0,'oak')
          b(u,y+.443,v+.069,.604,.081,.468,honey,'oak')
          w.seat(u,y+.4835,v+.01,0,'阶梯座')
          b(u,y+.892,v-.283,.047,.047,.011,'#493c2e')
        }
        for(let k=0;k<=n;k++){
          const u=x+(k-n/2)*.678
          b(u,y+.322,v-.087,.057,.642,.088,edge)
          b(u,y+.039,v-.057,.078,.067,.376,steel)
          b(u,y+.629,v,.072,.062,.449,edge)
        }
        const desk=v+spacing*.428
        if(i===0 && !upper){
          b(x,y+.396,desk+.075,width-.053,.768,.409,'#dfa054','oak')
          b(x,y+.783,desk+.067,width-.022,.059,.487,'#f1b455','oak')
          hit(x,y+.408,desk+.055,width-.123,.789,.46)
        }else b(x,y+.769,desk-.036,width-.069,.04,.237,'#d4a865','oak')
      }
      for(const t of both)b(t*3.887,y+.008,f-.076,.519,.007,.072,'#e3ae40')
    }
    const f=start-count*spacing,end=upper?stairEdge:-10.28
    b(0,base+count*riser/2,(f+end)/2,upper?16.52:19.52,count*riser,f-end,'#ae6e53','granite')
  }
  function gallery(){
    b(0,4.964,-5.815,19.55,.29,5.33,'#e9dfce','floor')
    hit(0,4.964,-5.815,19.55,.29,5.33)
    b(0,4.793,-5.815,19.55,.049,5.33,cream)
    // Real opening over the two stairs. The back rail is at the inside
    // edge of the slot, and the two turning landings remain at loft level.
    for(const t of both){
      const n=16,d=(stairEnd-stairStart)/n,h=(loft-rear)/n
      for(let j=0;j<n;j++){
        const x=t*(stairStart+d*(j+.5)),top=rear+h*(j+1)
        b(x,(top+rear)/2,-9.38,d,top-rear,1.798,'#ab6a53','granite')
        strip(x-d*.422*t,top+.001,-9.38,.041,.007,1.796,'#d6b084')
        b(x,top-.052,-8.506,d,.132,.073,cream)
      }
      b(t*(stairEnd+9.775)/2,(loft+rear)/2,-9.38,9.775-stairEnd,loft-rear,1.8,'#af7658','granite')
      for(const v of [-10.099,-8.596]){
        rod(4.03*t,3.357,v,8.36*t,6.061,v)
        for(const k of [0,.25,.5,.75,1]){
          const u=t*(4.05+k*4.28),y=rear+2.7*k
          rod(u,y,v,u,y+.946,v,.021)
        }
      }
      hit(t*6.19,3.821,-8.506,4.28,3.28,.082)
      // Guard the lateral drop where the upper tiers meet the landing.
      hit(t*8.26,5.6,-7.407,.068,1.363,2.15)
      rod(t*8.26,6.604,-8.48,t*8.26,6.36,-6.335)
      for(const v of [-8.46,-7.405,-6.35])rod(t*8.26,loft,v,t*8.26,6.478-(v+7.405)*.113,v,.028)
    }
    b(0,4.278,-10.201,19.41,8.42,.117,'#e9c9a5','oak')
    for(let k=-8;k<=8;k++)b(1.141*k,5.358,-10.125,.018,6.233,.037,'#b78e68')
    for(const t of both){
      const u=t*3.071
      b(u,3.54,-10.062,1.307,2.284,.119,wood,'oak')
      b(u,3.521,-9.993,1.138,2.152,.021,'#8d4c32','oak')
      strip(u+t*.458,3.395,-9.916,.188,.044,.068)
      b(u,4.719,-9.988,.477,.183,.13,'#194135')
      b(u,4.725,-9.91,.316,.064,.022,'#58e897','light')
      b(t*2.267,6.56,-9.896,.528,3.73,.462,'#efdbbb')
    }
    hit(0,5.963,-8.481,16.52,1.647,.072)
    b(0,5.759,-8.477,16.52,1.367,.093,'#efd4ae','oak')
    strip(0,6.48,-8.477,16.52,.061,.108)
    for(let j=-5;j<=5;j++){
      const u=1.555*j
      rod(u,6.48,-8.477,u,6.717,-8.477,.024)
      for(const v of [-3.634,-6.679])light(u,4.747,v,.083)
    }
    rod(-8.26,6.726,-8.477,8.26,6.726,-8.477)
    // The white gallery edge has twelve separate panels. Silver posts
    // support the glass balustrade and the twin centre cameras.
    for(let j=0;j<12;j++){
      const u=(j-5.5)*1.608
      b(u,5.149,-3.134,1.598,.986,.139,white)
      b(u,5.766,-3.146,1.594,.694,.019,'#a1d7e3','glazing')
    }
    for(let j=-6;j<=6;j++)strip(j*1.608,5.844,-3.178,.044,.604,.059)
    rod(-9.689,6.15,-3.154,9.689,6.15,-3.154,.047)
    for(const t of both){
      b(.127*t,4.792,-3.013,.137,.193,.188,iron)
      rod(.127*t,4.8,-2.924,.127*t,4.8,-2.87,.055,'#516274')
    }
    hit(0,5.386,-3.134,19.43,1.544,.154)
  }

  function ceiling(){
    // Travelling from the rear towards the stage the folded acoustic
    // ceiling drops to a lower soffit directly above the projector screen.
    b(0,8.433,-1.88,19.606,.167,16.897,'#d4cbbd')
    for(let j=0;j<5;j++){
      const v=-8.56+j*3.294
      b(0,8.13,v,19.6,.275,2.987,white)
      for(let i=-7;i<=7;i++){
        const u=i*1.283
        light(u,7.972,v,.097)
        if(i%3===1 || i%3===-1)light(u,7.972,v+.918,.08)
      }
      for(const i of [-6.41,-2.53,2.53,6.41]){
        b(i,7.982,v-.803,.632,.044,.459,steel)
        for(let k=-2;k<=2;k++)b(i,7.954,v-.803+k*.079,.534,.026,.043,cream)
      }
      b(0,8.198,v+1.627,19.14,.045,.165,'#fff5d9','light')
      w.tilt(0,8.118,v+1.489,19.54,.284,.094,'#f2ebde',.495)
      w.tilt(0,8.118,v-1.489,19.54,.284,.094,'#f2ebde',-.495)
    }
    b(0,6.958,8.444,19.56,2.097,3.696,'#f4eadd')
    b(0,6.483,6.522,10.669,.975,.197,iron)
    b(0,6.483,6.402,10.532,.869,.056,'#393634')
    for(let j=-5;j<=5;j++){
      const u=1.589*j
      b(u,5.89,8.396,.723,.047,.459,'#938978')
      b(u,5.856,8.396,.626,.036,.373,j%2?'#fff1d5':cream,j%2?'light':'plain')
    }
    strip(0,7.577,5.962,19.015,.084,.076,iron)
    for(const t of both)strip(t*8.27,7.761,5.962,.045,.483,.05,iron)
    for(let i=-9;i<=9;i++){
      const u=i*.923
      b(u,7.388,5.962,.068,.392,.06,iron)
      w.tilt(u,7.179,5.962,.294,.346,.429,iron,.692)
      rod(u,7.044,6.117,u,6.989,6.192,.105,'#f7d394')
    }
    rod(0,8.15,.6,0,6.534,.6,.051)
    b(0,6.472,.6,.712,.251,.497,white)
    rod(.173,6.462,.839,.173,6.462,.902,.105,iron)
    rod(.173,6.462,.902,.173,6.462,.918,.055,'#96d3f2')
    for(let i=-2;i<=2;i++)b(-.158,6.463+i*.031,.848,.272,.015,.014,'#675f55')
  }

  shell()
  for(const t of both)side(t)
  southArcade()
  stage()
  rows(false)
  gallery()
  rows(true)
  ceiling()
}

