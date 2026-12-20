import * as T from 'three'

// The visit footage shows both displays but does not establish their locations.
// Their placements and the anonymous profiles are interpretive.
export function displays(w){
  w.group('图书馆 · 奖杯柜')
  w.elevate(2.4,()=>w.at(-76.06,8.15,-Math.PI/2,()=>trophies(w)))
  w.group('西校道 · 浮雕墙')
  w.at(-66.8,50.1,Math.PI/2,()=>reliefs(w))
}

const sides=[-1,1],pi=Math.PI,uv={x:0,y:0,w:1,h:1}
function trophies(w){
  const walnut='#8b5231',oak='#c58953',dark='#412c24',trim='#e5b16a'
  const gold='奖杯 · 镀金',pane='奖杯 · 玻璃'
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=128
  const c=canvas.getContext('2d')
  const gradient=c.createLinearGradient(0,0,256,0)
  for(const [k,v] of [[0,'#ffd878'],[.045,'#fffec7'],[.077,'#b75c13'],[.101,'#f4a42a'],[.184,'#ffdc5d'],
    [.219,'#fffacc'],[.277,'#cf6e11'],[.438,'#f5c04f'],[.66,'#b77624'],[.764,'#fff5ab'],
    [.842,'#ce6d18'],[.952,'#ffbc30'],[1,'#ffd878']])gradient.addColorStop(k,v)
  c.fillStyle=gradient;c.fillRect(0,0,256,128)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  w.materials[gold]=new T.MeshPhongMaterial({name:gold,vertexColors:true,map,
    specular:0xffe980,emissive:0x3e2202,shininess:42,side:T.DoubleSide})
  // A low-opacity front pane with fine diagonal highlights. The cabinet back
  // and sides are solid oak. The pane remains translucent in the GLB export.
  const glass=document.createElement('canvas')
  glass.width=256;glass.height=512
  const ctx=glass.getContext('2d'),glint=ctx.createLinearGradient(0,0,320,146)
  for(const [k,v] of [[0,.28],[.17,.15],[.18,.34],[.205,.34],[.215,.12],[.396,.08],[.568,.06],[.569,.22],[.77,.11],[.91,.16],[1,.28]])
    glint.addColorStop(k,'rgba(214,245,255,'+v+')')
  ctx.fillStyle=glint;ctx.fillRect(0,0,256,512)
  const windows=new T.CanvasTexture(glass);windows.colorSpace=T.SRGBColorSpace
  w.materials[pane]=new T.MeshBasicMaterial({name:pane,vertexColors:true,map:windows,transparent:true,depthWrite:false})
  const plank=(x,y,z,a,b,d,color)=>w.box(x,y,z,a,b,d,color,0,'oak')
  const metal=(x,y,z,a,b,d,color=trim)=>w.box(x,y,z,a,b,d,color,0,'metal')
  w.hit(0,1.357,0,3.66,2.59,.746)
  plank(0,1.342,-.27,3.53,2.526,.098,walnut)
  plank(0,.155,0,3.495,.173,.524,dark)
  plank(0,.367,0,3.584,.271,.637,walnut)
  plank(0,2.605,0,3.671,.118,.729,walnut)
  plank(0,2.673,0,3.703,.052,.756,oak)
  for(const h of [.243,.481,2.588])metal(0,h,.329,3.564,.017,.016)
  for(let j=-1;j<=1;j++){
    const x=j*1.168
    plank(x,.358,.319,1.142,.189,.037,oak)
    metal(x,.366,.351,.178,.027,.028)
    plank(x,1.508,-.206,1.149,2.056,.038,'#a46c42')
    for(const dx of [-.391,0,.391])plank(x+dx,1.515,-.184,.009,2.05,.009,'#6c402d')
    for(let k=0;k<3;k++){
      const y=.496+.69*k
      plank(x,y,.031,1.168,.053,.553,oak)
      metal(x,y,.316,1.168,.018,.025)
      w.box(x,y+.644,.147,1.04,.017,.031,'#fff5cf',0,'light')
      for(let s of sides){
        const i=(j+1)*6+2*k+(s+1)*.5
        w.at(x+s*.277,.046,0,()=>cup(w,y+.027,i,gold))
      }
    }
    w.add(new T.PlaneGeometry(),x,1.522,.344,1.117,2.043,1,'#ffffff',0,pane,null,uv)
    for(const s of sides){
      metal(x+.549*s,1.522,.345,.013,2.057,.018,'#b4c8c5')
      for(let h of [.652,2.414])metal(x+.49,h,.349,.102,.051,.031,'#d2c9ab')
    }
    w.beam(x-.458,1.502,.339,x-.458,1.502,.384,.037,trim,12,'metal')
    metal(x-.458,1.499,.386,.005,.033,.004,dark)
  }
  for(let j=0;j<4;j++)plank((j-1.5)*1.168,1.503,.004,.053,2.119,.663,walnut)
}
const cups=[
  [[.022,.176],[.028,.226],[.046,.253],[.097,.295],[.119,.365],[.136,.457],[.141,.472]],
  [[.027,.176],[.028,.26],[.099,.276],[.122,.301],[.129,.36],[.114,.405],[.133,.443]],
  [[.027,.176],[.016,.259],[.056,.319],[.089,.353],[.108,.395],[.121,.504]],
].map(profile=>new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),20))
const orb=new T.SphereGeometry(1,10,7)
function cup(w,y,i,gold){
  const dark='#342524',brass='#ffbe37',bright='#ffe687',kind=i%3
  const hasLid=i%5===1||i%5===2
  const S=Math.min(hasLid?.958:1.145,(i%7<3?.987:1.117)-.071*Math.sin(1.226*i))
  const ring=(h,rt,rb,d,col=brass)=>w.cyl(0,y+h*S,0,rt*S,rb*S,d*S,col,14,'metal')
  w.box(0,y+.014,0,.26,.028,.236,dark)
  w.box(0,y+.067,0,.231,.083,.201,'#492228')
  w.box(0,y+.067,.104,.17,.063,.008,'#efc575',0,'metal')
  for(let k=0;k<2;k++)w.box(0,y+.06+.022*k,.11,k?.127:.073,.006,.002,'#885f25')
  ring(.112,.091,.108,.032)
  ring(.145,.035,.061,.056,bright)
  ring(.17,.055,.055,.024)
  const top=[.472,.443,.504][kind]
  w.add(cups[kind],0,y,0,S,S,S,'#ffffff',0,gold,null,uv)
  ring(top,.146-.009*kind,.139-.009*kind,.017,bright)
  ring(top+.006,.134-.01*kind,.136-.01*kind,.011,'#ac6324')
  ring(.213,.032,.034,.012,bright)
  if(hasLid){
    ring(top+.03,.039,.128,.061)
    ring(top+.062,.027,.042,.019,bright)
    w.add(orb,0,y+(top+.096)*S,0,.023,.032,.023,bright,0,'metal')
  }
  for(const s of sides){
    const a=(.114-.01*kind)*S
    const points=[[a,top*S-.036],[a+.052,top*S+.011],[a+.094,top*S-.013],
      [a+.083,top*S-.074],[a+.045,top*S-.133],[.056*S,.265*S]]
    for(let k=1;k<points.length;k++){
      const [x1,y1]=points[k-1],[x2,y2]=points[k]
      w.beam(x1*s,y+y1,0,x2*s,y+y2,0,.009,bright,6,'metal')
    }
    if(i%4===1){
      w.tilt(s*(a+.083),y+top*S-.121,.004,.026,.246,.009,'#b21f19',0,s*.196)
      w.tilt(s*(a+.054),y+top*S-.111,.018,.021,.219,.009,'#f33d2c',0,-s*.095)
    }
  }
  const z=[.116,.127,.096][kind]*S,h=y+[.371,.351,.395][kind]*S
  w.beam(0,h,z-.012,0,h,z+.009,.039,'#9e5319',16,'metal')
  w.beam(0,h,z+.009,0,h,z+.014,.033,bright,16,'metal')
}

function reliefs(w){
  const gray=['#888a83','#9e9e9a','#828581','#a5aaa7','#858884','#949795','#b0aeaa']
  const slabs=[2.441,2.882,3.199,2.713,3.251,3.444,2.901,3.047,3.263,2.638,2.133]
  w.box(0,.224,.112,8.931,.419,1.253,'#666961',0,'granite')
  w.box(0,.417,.406,8.823,.102,.652,'#3b4f32',0,'grass')
  w.hit(0,1.719,.106,8.956,3.41,1.296)
  for(let j=0;j<slabs.length;j++){
    const x=(j-5)*.79,h=slabs[j],d=.406+(j%3)*.065
    w.box(x,(h+.35)*.5,-.144,.78,h-.35,d,gray[j%7],0,'granite')
    w.box(x,h,-.144,.786,.035,d+.012,gray[j%7],0,'stone')
    w.box(x,1.283,d*.5-.127,.778,.046,.039,'#71716b')
    w.box(x,h-.317,d*.5-.127,.779,.074,.037,'#8b8d88')
    if(j%3===0)w.box(x,h-.186,d*.5-.127,.391,.089,.048,'#82807b')
  }
  for(let j=0;j<4;j++){
    const x=(j-1.5)*2.061
    w.at(x,.139,0,()=>portrait(w,j))
  }
  // Sword-shaped leaves sweep over the cut-stone kerb.
  let seed=882
  const r=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
  const leaf=new T.BufferGeometry(),v=[],t=[]
  for(let i=0;i<6;i++){
    const a=i/5,width=.012+.134*Math.sin(pi*a)
    for(let s of [-1,0,1])v.push(s*width,a*(1.47-.696*a)+(s?0:.019),a*a*.813)
    if(i>0)for(let j=0;j<2;j++){
      const n=i*3+j;t.push(n-3,n-2,n,n,n-2,n+1)
    }
  }
  leaf.setAttribute('position',new T.Float32BufferAttribute(v,3));leaf.setIndex(t);leaf.computeVertexNormals()
  for(let j=0;j<42;j++){
    const x=-4.25+j*.207,h=.284+r()*.394
    for(let k=0;k<7;k++){
      const length=h*(r()*.58+.55)
      w.add(leaf,x,.437,.558,.327+r()*.225,length,length*.723,['#649543','#487d44','#7caa55','#345d32'][k%4],2.398*k+r(), 'leaf')
    }
  }
}

function portrait(w,i){
  const dir=i<2?1:-1,base=i%2===0?.937:.876
  const clay=['#ad5f3b','#bd7146','#a85a38','#b16b4a'][i]
  const mid='#9e5033',shadow='#80432f',bright='#c78054',edge='#dd9363'
  const male=i===0||i===2,old=i===0
  const sculpt=(points,depth,col,bevel=.009)=>{
    const shape=new T.Shape()
    points.forEach(([x,y],k)=>k?shape.lineTo(dir*x,y):shape.moveTo(dir*x,y))
    shape.closePath()
    const g=new T.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:true,
      bevelSize:bevel,bevelThickness:bevel*1.25,bevelSegments:1})
    w.add(g,0,base,0,1,1,1,col,0,'granite')
  }
  const sculptLine=(points,z,r,col)=>{
    for(let j=1;j<points.length;j++){
      const [x1,y1]=points[j-1],[x2,y2]=points[j]
      w.beam(x1*dir,y1+base,z,x2*dir,y2+base,z,r,col,5)
    }
  }
  // Raised silhouettes are constructed from overlapping bevelled planes,
  // with additional shallow facets for the collar, cheek and brow.
  sculpt([[-.776,.024],[-.688,.437],[-.566,.591],[-.233,.738],[-.197,.967],
    [.074,.958],[.092,.711],[.418,.544],[.544,.312],[.618,.027]],.069,shadow,.014)
  sculpt([[-.724,.033],[-.643,.394],[-.534,.548],[-.204,.738],[-.113,.616],
    [.085,.712],[.431,.492],[.574,.051]],.111,clay,.02)
  sculpt([[-.224,.725],[-.192,1.1],[.096,.857],[.067,.688],[-.055,.49]],.139,mid)
  const jaw=male?.232:.195,fore=male?.298:.266
  sculpt([[-.196,.867],[-.329,1.062],[-.361,1.323],[-.26,1.539],[-.012,1.637],
    [.173,1.569],[fore,1.434],[fore+.009,1.33],[fore-.019,1.228],
    [fore+.086,1.099],[fore+.031,1.081],[fore+.012,1.04],
    [fore+.019,1.01],[fore-.017,.992],[fore+.005,.962],
    [fore-.023,.925],[fore-.019,.857],[jaw,.829],[.043,.827],[-.077,.892]],.173,clay,.014)
  sculpt([[-.161,1.126],[.032,1.43],[fore-.03,1.395],[.252,1.26],[.107,1.132],
    [.19,.978],[jaw,.857],[.036,.864],[-.112,.947]],.191,bright,.01)
  sculpt([[.077,1.126],[.238,1.206],[fore+.024,1.095],[.196,1.07],[.122,.971]],.204,clay)
  sculpt([[fore-.045,1.225],[fore+.077,1.101],[fore-.021,1.104]],.213,bright,.006)
  sculpt([[.085,1.313],[.181,1.348],[fore-.016,1.335],[fore,1.298],[.174,1.315]],.216,mid,.005)
  sculptLine([[.157,1.254],[.215,1.265],[.265,1.25]],.213,.012,shadow)
  sculptLine([[.162,1.24],[.216,1.226],[.258,1.243]],.211,.009,edge)
  sculptLine([[fore+.011,1.079],[fore-.039,1.091],[fore-.059,1.081]],.218,.009,mid)
  sculptLine([[.177,.987],[fore-.046,1.011],[fore+.006,1.005]],.205,.01,shadow)
  const hair=[
    [[-.28,1.486],[-.308,1.687],[-.199,1.784],[-.099,1.787],[-.055,1.652],[.168,1.607],[.23,1.502],[.045,1.46],[-.136,1.223],[-.196,1.074],[-.304,1.092],[-.379,1.341]],
    [[-.326,.829],[-.412,.938],[-.493,1.011],[-.494,1.203],[-.391,1.291],[-.336,1.522],[-.174,1.648],[.087,1.676],[.243,1.544],[.268,1.451],[.077,1.496],[-.133,1.179],[-.208,.985]],
    [[-.319,1.009],[-.394,1.298],[-.317,1.548],[-.094,1.68],[.173,1.66],[.321,1.558],[.366,1.443],[.272,1.448],[.179,1.531],[.021,1.441],[-.13,1.141],[-.222,1.096]],
    [[-.267,.718],[-.427,.736],[-.513,.914],[-.432,1.281],[-.378,1.503],[-.178,1.662],[.094,1.647],[.267,1.556],[.293,1.438],[.071,1.52],[-.1,1.25],[-.182,1.041],[-.178,.864]]
  ]
  sculpt(hair[i],.213,mid,.012)
  for(let j=0;j<3;j++)sculptLine([[.123-j*.054,1.567],[-.031-j*.071,1.523],[-.185-j*.056,1.321],[-.237-j*.025,1.174]],.225,.009,j%2?shadow:clay)
  sculpt([[-.176,1.198],[-.218,1.154],[-.196,1.033],[-.123,1.012],[-.092,1.108],[-.114,1.191]],.223,bright)
  sculptLine([[-.124,1.154],[-.177,1.152],[-.159,1.079]],.235,.011,mid)
  if(old){
    sculpt([[-.076,.881],[.071,.937],[.158,1.031],[.271,.97],[.323,.826],[.355,.567],[.264,.443],[.166,.642],[.026,.711]],.214,mid)
    for(let j=0;j<3;j++)sculptLine([[.127+j*.043,.887],[.145+j*.058,.752],[.236+j*.034,.598]],.227,.009,clay)
  }
  if(i===2){
    sculpt([[-.285,.73],[-.163,.811],[.033,.639],[.074,.692],[.193,.504],[.096,.142]],.161,bright)
    sculpt([[-.019,.549],[.045,.628],[.095,.561],[.071,.491],[.162,.102],[.081,.072],[.029,.44]],.186,shadow)
    sculpt([[-.32,.72],[-.222,.763],[.052,.116],[-.244,.434],[-.182,.467],[-.324,.549]],.17,mid)
  }else{
    sculpt([[-.293,.746],[-.202,.793],[.279,.313],[.324,.085],[.206,.235],[-.075,.45]],.162,bright)
    sculptLine([[-.27,.714],[-.027,.459],[.229,.259]],.174,.014,mid)
  }
  sculptLine([[-.644,.117],[-.539,.373],[-.423,.463]],.127,.019,mid)
  sculptLine([[-.512,.096],[-.461,.22],[-.318,.373]],.129,.012,bright)
  sculptLine([[.477,.119],[.397,.313],[.299,.412]],.13,.014,mid)
  w.box(0,base-.019,.063,1.505,.067,.195,shadow,0,'granite')
}
