// Tailored in metres, front +Z. Sleeves and trousers cross the flexion
// points continuously. The same bind positions are used by both renderers.
const {cos,sin,PI,abs,max,min,pow,sqrt}=Math
const tau=PI*2,sat=t=>min(1,max(0,t)),curve=(u,w)=>Math.exp(-(u*u)/(w*w))
export function buildUniform(c){
 const {model,female,k,skin,ink,white,green,deep,blue,navy,pants,shirt,coat,formal,short,jacket,p,ix,joint,col,loft,point,oval,line,patch,box,tint,detail,material}=c
 const H=detail,rolled=k===0||k===1||formal,skirt=formal&&female
 const count=H?32:14,armN=H?18:9,legN=H?20:10
 const f=(female?.942:1)*[1,.973,1.04,.995,.99,.987][k],v=(coat?1.14:jacket?1.055:1)
 const width=v*f,D=(female?.097:.104)*v*sqrt(f)
 const {pattern}=c
 function stroke(b,color,points,r=.0013,n=5){
   for(let i=1;i<points.length;i++)line(b,color,points[i-1],points[i],r,r,n)
 }
 function fabric(seed,amount,area){
   return (v,a,i,color)=>{
     const y=v.y,pl=area===2?curve(y+.30,.072)+curve(y+.519,.07):
       area===1?curve(y+.436,.082)+curve(y+.758,.096)+.5*curve(y+.14,.094):
       1.05*curve(y-.061,.086)+.42*curve(y-.38,.06)
     const seam=cos(a),r=sin(a),r2=sin(5*a+seed)
     const vertical=sin(7*a+4*y+seed)*.54+.28*sin(11*a-7*y-seed)+.18*cos(16*a+seed)
     const diagonal=sin(y*95+3.8*seam+1.1*sin(4*a+y*18+seed)+seed)+.36*sin(151*y-4*r+2*seed)
     // Flatten the front and back pattern pieces separately around the
     // side seam. Sample the unbent limb, before it is split across joints.
     const radius=area===2?.057:area===1?.071:.147
     const side=radius*Math.asin(seam)
     const hem=area===2?y+(rolled?.187:.516):area===1?y+(short?.329:.815):y+.021
     pattern[joint.length]=[side+.009*seed,y+.009*seed,min(1,.31+pl*.68),hem]
     const u=vertical*(.63+.37*r2)+diagonal*pl*.79
     const gain=1+amount*u
     v.x*=gain;v.z*=gain
     v.y+=.003*sin(4*a+seed+y*35)+.0014*sin(8*a+y*25)
     const ambient=area===2?-.06*max(0,-seam*Math.sign(seed)):area===0?-.11*abs(seam)**5:-.14*max(0,-seam*Math.sign(seed))
     return tint(color,min(1.025,.947+ambient+.078*u-.058*pl))
   }
 }
 material('cloth')
 if(formal&&!skirt){
   material('nylon')
   loft(0,navy,[[-.097,.08,.062],[-.074,.131,.075],[-.044,.154,.089],[-.019,.16,.098],[.02,.166,.109],[.053,.165,.11]],H?26:12,.826)
   loft(0,ink,[[.025,.172,.115],[.05,.17,.113]],H?26:12,.826)
   box(0,0x707078,0,.038,.116,.039,.025,.008)
 }
 material(jacket?'nylon':'cloth')
 loft(0,pants,[[-.115,.046,.032],[-.097,.096,.05],[-.074,.128,.067],[-.059,.135,.078],[-.039,.154,.085],[.009,.145,.083],[.04,.132,.075]],H?24:12,.87)
 const rings=[[-.064,.181,1.13],[-.057,.18,1.15],[-.027,.179,1.124],[.005,.179,1.116],[.038,.176,1.056],[.051,.177,1.02],[.068,.166,.986],[.082,.17,.99],[.098,.165,.969],[.113,.167,1],[.128,.159,.954],[.16,.157,.956],[.204,.157,.966],[.244,.167,1.02],[.278,.171,1.063],[.313,.175,1.075],[.355,.174,1.025],[.38,.175,.992],[.406,.184,.936],[.426,.184,.884],[.443,.162,.793],[.463,.126,.693],[.478,.078,.612],[.484,.054,.528]]
 const torso=joint.length,bodyFabric=fabric(.91+model,.031,0)
 const rows=rings.filter((r,i)=>H||i%2===0||i>=17)
 loft(1,shirt,rows.map(([y,w,d])=>{
   const under=sat((.12-y)*13)
   if(formal)return [y<.052?.017+(y-.002)*.52:y,min(w*width,.149+.045*(1-under)),min(D*d,.09+.032*(1-under)),0,y<.065?0:-.006]
   const tail=sat((.084-y)/.116)
   return [y<0?y*.61:y,max(w*width,y<.081?.164+.022*tail:0),max(D*d,y<.081?.1+.026*tail:0),0,y<.065?0:-.006]
 }),count,.913,null,(v,a,i,color)=>{
   const y=v.y,sh=sin(a),side=abs(cos(a))
   if(!formal){
     // Leave room for the hip seam on both sides when advancing a leg.
     v.z*=1+.29*side**2*sat((.09-y)/.113)
     v.x*=1+.041*sat((.09-y)/.113)*sh*sh
   }
   v.z+=.008*curve(y-.328,.084)*max(0,sh)
   if(coat&&y>.055&&y<.387){const puff=.0045*sin(88*y+1.2*cos(a));v.x+=puff*cos(a);v.z+=puff*sh}
   v.y-=curve(y-.437,.047)*.016*side;v.x*=1+.036*curve(y-.401,.054)-.045*curve(y-.432,.017);v.y+=.007*curve(y+.04,.071)*sin(3*a+model)
   return tint(bodyFabric(v,a,i,color),.997-.072*curve(y-.46,.039)-.068*curve(y-.009,.043))
 })
 // Sample the piecewise seam of the shirt so printing, plackets and
 // embroidery follow the breathing torso on both the front and back.
 function at(x,y,d=.002,sign=1){
   let prev
   for(let r=0;r<rows.length;r++){
     const a=torso+count*r+(sign===1?0:count/2)
     let j=a
     while(j<a+count/2-2&&sign*(p[3*j+3]-x)>0)j++
     const i=j*3,t=sat((x-p[i])/(p[i+3]-p[i]))
     const Y=p[i+1]+(p[i+4]-p[i+1])*t,Z=p[i+2]+(p[i+5]-p[i+2])*t
     if(prev&&(y<=Y||r===rows.length-1))return [x,y,prev[1]+sat((y-prev[0])/(Y-prev[0]))*(Z-prev[1])+sign*d]
     prev=[Y,Z]
   }
 }
 material('skin')
 loft(1,tint(skin,.965,.934,.883),[[.422,.076,.058],[.456,.068,.055],[.485,.053,.05,0,.001],[.514,.046,.048,0,.004],[.551,.046,.049,0,.007],[.582,.044,.047,0,.01]],H?24:12,.984,null,(v,a,i,c)=>tint(c,.895+.058*cos(2*a)-.145*curve(v.y-.531,.023)+.032*sin(6*a+v.y*23)))
 material('rib')
 const trim=jacket?0x124690:formal?0xe2e6e9:0x197652
 // Turned collar with a real V opening and rolled seam.
 const edge=jacket?0x184e9d:white
 const segments=H?32:14
 const first=joint.length
 for(let i=0;i<=segments;i++){
  const a=.21+(tau-.42)*i/segments,t=max(0,cos(a))**4
  for(const [u,r] of [[0,1],[.72,.85],[.96,.77],[1,.72]]){
   const y=.449+.044*u-.029*t
   const width=.083*r,z=.078*r
   point(1,u===1?trim:edge,width*sin(a),y,(z+.022*t)*cos(a))
  }
  if(i)for(let j=0;j<3;j++){
    let m=first+4*i+j
    ix.push(m-4,m,m-3,m-3,m,m+1)
  }
 }
 const collarFront=jacket?.397:.395
 for(const s of [-1,1]){
   const pts=[[.004*s,.43,.102],[s*.052,collarFront,.102],[s*.093,.44,.074],[s*.066,.467,.037],[s*.041,.484,.05],[s*.014,.464,.078]]
   const piv=[s*.047,.439,.09]
   const a=joint.length
   point(1,edge,...piv)
   for(const pt of pts)point(1,edge,...pt)
   for(let j=0;j<6;j++){
    const m=a+1+j,b=a+1+(j+1)%6
    if(s===1)ix.push(a,m,b);else ix.push(a,b,m)
   }
   stroke(1,trim,[pts[0],pts[1],pts[2],pts[3]],jacket?.00185:.0024,H?6:4)
   if(H){
     stroke(1,tint(white,.89),[[s*.012,.433,.104],[s*.051,collarFront+.005,.105],[s*.086,.443,.077]],.00072)

   }
 }
 material('cloth')
 if(jacket){
   material('rib')
   loft(1,deep,[[-.045,max(.18*width,.184),.124*v],[-.041,max(.185*width,.189),.129*v],[-.02,max(.191*width,.193),.13*v]],H?24:12,.91)
   const ylist=rows.filter(r=>r[0]<.438).map(r=>r[0]<0?r[0]*.61:r[0])
   stroke(1,tint(blue,.68),ylist.map(y=>at(0,y,.004)),.0066)
   if(H)stroke(1,0x8295a7,ylist.map(y=>at(0,y,.009)),.0015,4)
   material('frame')
   const zip=at(.001,.402,.011)
   box(1,0x9ba3ae,...zip,.009,.029,.006)
   box(1,0x405265,zip[0],zip[1]-.005,zip[2]+.003,.005,.009,.002)
   material('cloth')
   for(const s of [-1,1])stroke(1,tint(shirt,.69),[0,1,2,3,4,5].map(i=>at((.082+i*.012)*s,.04+i*.017,.003)),.0041)
   if(coat)for(let i=0;i<3;i++)loft(1,0x163b7a,[[.062+i*.07,.176*width,D+.002],[.065+i*.07,.176*width,D+.002]],16,.934)
   material('print')
   if(H){
    const chars={H:'55755',U:'55557',A:'25755',S:'74217',I:'72227',F:'74644',Z:'71247',O:'75557',N:'57555',G:'74557'}
    let t=-.132
    for(const ch of 'HUA SHI FU ZHONG'){
     if(ch===' '){t+=.01;continue}
     for(let i=0;i<5;i++)for(let b=0;b<3;b++)if(+chars[ch][i]&(4>>b)){
       const x=-(t+.0046*b),y=.284-.0052*i-.026*(x/.142)**2,u=x-.00455,l=y-.00515
       patch(1,white,at(x,y,.004,-1),at(u,y,.004,-1),at(u,l,.004,-1),at(x,l,.004,-1))
     }
     t+=.018
    }
   }
 }else{
  const levels=[.308,.339,.381,.403,.432]
  for(let i=1;i<levels.length;i++){
   const y=levels[i-1],h=levels[i]
   patch(1,0xe5e9e7,at(-.013,y),at(.013,y),at(.013,h),at(-.013,h))
  }
  for(let i=0;i<3;i++){
   let a=at(0,.412-i*.042,.004)
   oval(1,0xa6afb2,...a,.005,.005,.0025,H?9:5)
   if(H)oval(1,0xf8faf8,a[0],a[1],a[2]+.001,.004,.004,.0025,7)
  }
 }
 material('print')
 const badgeY=jacket?.315:.322
 const crest=(x,y,d)=>at(-.085+x,badgeY+y,d)
 if(formal){
   const shape=[[-.022,.025],[0,.03],[.022,.025],[.021,-.007],[.012,-.018],[0,-.025],[-.012,-.018],[-.021,-.007],[-.022,.025]]
   for(let j=1;j<shape.length;j++)patch(1,navy,crest(0,0,.004),crest(...shape[j-1],.004),crest(...shape[j],.004))
   stroke(1,0xd5ae58,shape.map(a=>crest(...a,.006)),.0016,4)
 }
 const crestInk=formal?0xecc86e:jacket?0xf1f3fb:green
 for(let i=0;i<3;i++)stroke(1,crestInk,[[-.008-i*.004,.021-i*.006],[-.004-i*.004,.011-i*.006],[.007-i*.003,.004-i*.006]].map(a=>crest(...a,.007)),.00255,5)
 stroke(1,crestInk,[[.008,.01],[.014,.001],[.011,-.008],[.003,-.011],[-.005,-.009]].map(a=>crest(...a,.006)),.00245,5)
 if(H)for(let i=0;i<2;i++)for(const [a,b,d,e] of [[-6,2,5,2],[0,4,0,-4],[-4,-1,4,-1],[-4,3,-4,-4],[4,3,4,-4]]){
  const x=i*.016-.008
  line(1,crestInk,crest(x+a*.001,-.018+b*.001,.005),crest(x+d*.001,-.018+e*.001,.005),.00072,.00072,4)
 }
 if(formal){
  material('nylon')
  if(female){
    for(const s of [-1,1]){
      line(1,navy,[0,.438,.098],[.051*s,.441,.095],.009,.027,10)
      line(1,navy,[0,.429,.098],[.033*s,.36,.107],.012,.009)
      line(1,0x99a7c7,[.041*s,.419,.119],[.04*s,.46,.117],.0019)
    }
    oval(1,navy,0,.434,.114,.015,.013,.013)
  }else{
    loft(1,navy,[[.063,.002,.004,0,.115],[.093,.027,.007,0,.119],[.31,.018,.006,0,.118],[.407,.013,.006,0,.104],[.442,.021,.011,0,.099]],10,.53)
    for(let i=0;i<9;i++){
      const x=.022-.0012*i, y=.114+i*.033
      stroke(1,0xb2c1dc,[-1,0,1].map(t=>[x*t,y+.008*(1+t),.1269-.0016*abs(t)-.013*sat((y+.008*(1+t)-.31)/.097)]),.00113)
    }
  }
 }

 for(const s of [-1,1]){
  const i=(s+1)/2,A=3+i,L=7+i,S=9+i,B=11+i,F=5+i
  const arm=f**.64,loose=arm*(coat?1.041:.935),cloth=fabric(s*(model+1),.046,2)
  const upper=[[-.165,.057],[-.144,.062],[-.117,.064],[-.078,.065],[-.054,.066],[-.033,.065],[-.014,.06],[-.005,.055],[.005,.048],[.013,.034],[.02,.016]]
  const lower=rolled?[[-.202,.056],[-.195,.059],[-.182,.06]]:[[-.555,.035],[-.535,.046],[-.508,.046],[-.491,.05],[-.474,.043],[-.45,.052],[-.402,.051],[-.376,.055],[-.342,.052],[-.328,.048],[-.31,.051],[-.284,.053],[-.264,.05],[-.241,.057],[-.203,.058]]
  const cut=rows=>rows.filter((row,index)=>H||index%2===0||index===rows.length-1||[-.144,-.117,-.078,-.054,-.31,-.342].includes(row[0]))
  const tel=cut(lower.concat(upper))
  material(jacket?'nylon':'cloth')
  const aa=joint.length
  loft(A,shirt,tel.map(([y,r])=>[y,r*loose,1.09*r*loose,-s*(.007+.034*sat((y+.075)*12)**1.63),0]),armN,.976,null,(v,a,i,c)=>{
    v.y-=s*v.x*.46*sat((v.y+.097)*11)
    const h=v.y
    const tone=cloth(v,a,i,c)
    // Relax the shoulder cap into the sloping yoke instead of a ball joint.
    return tint(tone,.983-.057*curve(h+.084,.03))
  })
  if(jacket){
   // Duplicate boundary vertices so the woven panels have crisp colour breaks.
   const first=ix.length-(2*(tel.length-1)*armN+2*(armN-2))*3
   const duplicates=new Map()
   for(let j=first;j<ix.length;j+=3){
    const y=(tel[Math.floor((ix[j]-aa)/armN)][0]+tel[Math.floor((ix[j+1]-aa)/armN)][0]+tel[Math.floor((ix[j+2]-aa)/armN)][0])/3
    if(y<-.165||y>-.054)continue
    const color=y<-.117?green:white
    for(let q=j;q<j+3;q++){
      const old=ix[q],key=color*1e5+old
      if(!duplicates.has(key)){
        duplicates.set(key,joint.length)
        pattern[joint.length]=pattern[old]
        const b=old*3
        point(A,tint(color,min(1,col[b+2]/(shirt&255))),p[b],p[b+1],p[b+2])
      }
      ix[q]=duplicates.get(key)
    }
   }
  }
  material('rib')
  if(rolled){
   const color=formal?0xcfd5db:green
   loft(A,color,[[-.204,.058*loose,.064*loose],[-.198,.06*loose,.066*loose],[-.193,.061*loose,.067*loose]],armN)
   loft(A,white,[[-.199,.061*loose,.067*loose],[-.196,.062*loose,.068*loose]],armN)
   material('skin')
   const section=[[-.566,.022,.028],[-.549,.023,.03],[-.526,.022,.028],[-.491,.024,.031],[-.446,.031,.036],[-.4,.037,.042],[-.362,.038,.041],[-.332,.034,.039],[-.314,.032,.037],[-.301,.031,.035],[-.286,.032,.034],[-.255,.035,.039],[-.213,.039,.043],[-.16,.044,.05]]
   loft(A,skin,cut(section).map(([y,w,d])=>[y,w*arm,d*arm,0,-.003]),armN,1,null,(v,a,i,c)=>tint(c,.951+.032*sin(a)-.068*curve(v.y+.301,.017)-.132*curve(v.y+.19,.026)))
  }else{
   loft(A,jacket?deep:green,[[-.563,.034,.037],[-.559,.037,.04],[-.535,.04,.043],[-.529,.041,.044]],armN)
   material('skin')
   loft(A,skin,[[-.576,.024,.029],[-.546,.025,.03]],armN)
  }
  material('skin')
  const flesh=tint(skin,.985,.95,.937)
  loft(F,flesh,[[-.339,.012,.03,-s*.009,0],[-.327,.018,.038,-s*.006,0],[-.309,.019,.04,-s*.002,.002],[-.286,.021,.035,0,.001],[-.267,.02,.03,0,0],[-.246,.021,.027]],H?14:7,.85)
  if(H){
   for(let a=0;a<4;a++){
    let z=-.0275+a*.018,y=-.331+[.007,.001,0,.002][a],l=[.047,.059,.064,.058][a],r=[.0077,.0084,.0088,.0088][a]
    const seg=[[1,.5,.031],[.965,.85,.027],[.75,.93,.018],[.65,1,.015],[.51,.89,.011],[.323,1.05,.008],[0,1.14,.006],[-.24,1.26,.006]]
    loft(F,flesh,seg.map(([a,b,u])=>[y-a*l,r*b,r*1.04*b,-s*u,z+.001*a]),8,.93,null,(v,b,j,c)=>tint(c,.971+.05*cos(6*v.y*PI/l)))
    oval(F,tint(skin,1.05,1.02,1.02),-s*.0186,y-.86*l,z,.002,.0059,.0057,7)
   }
   for(const [z,y] of [[.027,-.281],[.039,-.298],[.045,-.314]]){
    const x=(.009+(y+.28)*.8)*s
    line(F,flesh,[x,y,z],[x-.014*s,y-.019,z+.007],.012,.0106,9)
   }
  }else{
   loft(F,flesh,[[-.381,.008,.026,-s*.023],[-.371,.012,.034,-s*.017],[-.326,.016,.035,-s*.006]],7)
   line(F,flesh,[0,-.277,.024],[-s*.026,-.334,.043],.014,.009)
  }
  const leg=pow(f,.31)*(female?.973:1)
  const pantsF=fabric(s*(model+2.31),.045,1)
  material('nylon')
  const thigh=[[-.319,.064,.071],[-.265,.066,.073],[-.21,.07,.081],[-.147,.075,.09],[-.093,.08,.089],[-.054,.081,.087],[-.016,.079,.08],[.023,.067,.073],[.051,.055,.065]]
  if(!skirt){
   const shin=short?[[-.347,.077,.083],[-.338,.078,.082]]:[[-.831,.047,.051],[-.822,.051,.054],[-.798,.048,.052],[-.777,.053,.057],[-.753,.05,.055],[-.736,.055,.06],[-.713,.052,.057],[-.681,.053,.06],[-.638,.058,.066],[-.589,.06,.068],[-.548,.066,.074],[-.52,.061,.069],[-.482,.057,.063],[-.461,.059,.064],[-.436,.058,.066],[-.41,.059,.062],[-.389,.058,.066],[-.356,.063,.067]]
   const legs=cut(shin.concat(thigh))
   const start=joint.length
   loft(L,pants,legs.map(([y,w,d])=>{
     const fit=sat((y+.139)/.112)
     return [y,w*leg*(1-.115*fit),d*leg*(1-.173*fit),-s*.007*fit,-.012*curve(y+.579,.108)]
   }),legN,.926,null,pantsF)
   if(!formal){
    const stripe=joint.length
    material('print')
    for(let j=0;j<legs.length && legs[j][0]<-.061;j++){
     const a=3*(start+j*legN+(s===1?0:Math.floor(legN/2)))
     const x=p[a]+s*.004,y=p[a+1]
     const z=-.012*curve(y+.579,.108)
     for(const d of [-.005,.005])point(L,0xdfe5e8,x,y,z+d)
     if(j){const row=stripe+j*2;ix.push(row-2,row,row-1,row-1,row,row+1)}
    }
   }
  }
  if(short||skirt){
   material(skirt?'nylon':'skin')
   const bare=skirt?0x1e2943:skin
   loft(L,bare,cut([[-.723,.033,.039],[-.671,.039,.048],[-.624,.046,.054],[-.574,.052,.059],[-.541,.053,.057],[-.492,.047,.05],[-.464,.049,.05],[-.438,.051,.057],[-.413,.054,.057],[-.384,.051,.057],[-.322,.05,.055],[-.182,.058,.062],[-.092,.062,.063]]).map(([y,w,d])=>[y,w*leg,d*leg,0,-.013*curve(y+.554,.093)]),legN)
   material('rib')
   const sock=[[-.42,.032,.034],[-.378,.033,.037],[-.292,.038,.043],[-.264,.041,.047],[-.239,.045,.05]]
   loft(S,formal?ink:white,(skirt?sock.concat([[-.178,.051,.062],[-.126,.056,.067],[-.069,.054,.059],[-.025,.052,.056],[.01,.05,.054]]):sock).map(([y,w,d])=>[y,w*leg,d*leg,0,-.012*curve(y+.12,.105)]),legN)
   if(short)for(let j=0;j<2;j++)loft(S,j?green:deep,[[-.26+j*.011,.044,.05,0,-.004],[-.256+j*.011,.044,.05,0,-.004]],legN)
  }
  material('shoe')
  const heel=joint.length
  const base=[[ -.09,.053,.135,0,.0545],[-.082,.055,.136,0,.0545],[-.069,.056,.136,0,.0545],[-.063,.055,.136,0,.0545]]
  const toe=(v,a,i,c)=>{v.x*=(.914+.121*sin(a));v.x-=s*.006*max(0,sin(a));return tint(c,.918-.093*curve(v.y+.078,.003))}
  loft(B,formal?0x141924:0xd5dbe0,base,legN,.68,null,toe)
  loft(B,formal?ink:white,[[-.064,.055,.134,0,.053],[-.055,.055,.133,0,.052],[-.036,.054,.126,0,.051],[-.022,.051,.099,0,.028],[-.003,.048,.075,0,.01],[.017,.044,.064,0,0],[.029,.039,.051,0,-.004]],legN,.77,null,toe)
  if(H){
   for(const sign of [-1,1]){
    const x=sign*.049
    stroke(B,formal?0x394150:deep,[[x,-.037,.078],[x,-.046,.049],[x*.91,-.02,-.006],[x*.75,-.034,-.038]],.0046,7)
    line(B,formal?0x343744:0xe7e8eb,[x,-.05,.085],[x*.74,-.031,.135],.002)
   }
   for(let m=0;m<5;m++){
    const z=.049+m*.016,y=.024-m*.0094
    const hue=formal?0x33394c:0xb5bfc8
    line(B,hue,[-.022,y-.005,z],[.022,y+.001,z-.007],.0028,.0028,6)
    line(B,hue,[.022,y-.006,z],[-.022,y,z-.007],.0028,.0028,6)
   }
  }
 }
 if(skirt){
   material('cloth')
   loft(20,navy,[[-.454,.222,.221],[-.446,.224,.222],[-.36,.21,.2],[-.195,.193,.167],[-.073,.182,.136],[-.035,.178,.124],[.053,.174,.117]],H?68:32,.88,null,(v,a,i,c)=>{
     const crease=H?[.945,.934,1.025,1.029][i%4]:i%2?.932:1
     const factor=1+(crease-1)*sat((-v.y+.02)*6)
     v.x*=factor;v.z*=factor;v.y+=.003*sin(5*a+v.y*8)
     return tint(c,(crease-.9)*3+.645)
   })
 }
}

