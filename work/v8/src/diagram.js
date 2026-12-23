import {classPlate} from './classPlates.js'
import {courtEdge} from './southCourt.js'
import {terrace,cut,halfDoor,along,roomPoint,roomAt,bays,aperture,approach,northLanding,approachSlab,classroomSlab} from './plan.js'

// Everything except the labels and legend is drawn in the same X/Z plane as movement.
export function diagram(canvas,fl,p,yaw=0,drawStatus=true){
  const g=canvas.getContext('2d'),W=canvas.width,H=canvas.height
  const K=Math.min(W/142,H/98),X=W/2,Y=H*.393,upper=fl>1
  const paper='#fbf8ee',ink='#173f40',jade='#1c655e',muted='#607c76',line='#61958c'
  const hall='#cfebe1',room='#24736a',gold='#e78b40',goldInk='#9e5123',well='#fffdf6',blue='#337abc'
  g.save();g.resetTransform();g.fillStyle=paper;g.fillRect(0,0,W,H)
  g.translate(X,Y);g.scale(K,K)
  g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineCap='round'
  function shape(fill,stroke,weight=.17){
    if(fill){g.fillStyle=fill;g.fill()}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=weight;g.stroke()}
  }
  function poly(points,fill,stroke,weight){
    g.beginPath();for(let pt of points)g.lineTo(...pt);g.closePath();shape(fill,stroke,weight)
  }
  function path(points,c,w=.15,dash=[]){
    g.beginPath();for(let pt of points)g.lineTo(...pt)
    g.setLineDash(dash);shape(null,c,w);g.setLineDash([])
  }
  function rect(x,z,w,h,fill,stroke,r=0,weight=.17){
    g.beginPath();g.roundRect(x-w/2,z-h/2,w,h,r);shape(fill,stroke,weight)
  }
  function dot(x,z,r,c,stroke,w){
    g.beginPath();g.arc(x,z,r,0,Math.PI*2);shape(c,stroke,w)
  }
  function text(str,x,z,size,color=ink,weight=600){
    g.save();g.translate(x,z);g.scale(1/K,1/K)
    g.font=weight+' '+Math.round(size*K)+'px "Noto Sans CJK SC","WenQuanYi Zen Hei","Microsoft YaHei","PingFang SC",sans-serif'
    g.fillStyle=color;g.fillText(str,0,0);g.restore()
  }
  function arrow(x,z,u,v,c,w=.31,h=.69){
    path([[x,z],[u,v]],c,w)
    const a=Math.atan2(v-z,u-x),dx=Math.cos(a)*h,dz=Math.sin(a)*h
    path([[u-dx-dz,v-dz+dx],[u,v],[u-dx+dz,v-dz-dx]],c,w)
  }
  // Garden below. The central axis through the bridge continues to the vestibule.
  rect(0,2.8,65,68,'#f1f2e5',null,1.4)
  rect(0,0,65,5.4,paper);rect(0,3.2,5.4,68,paper)
  for(let s of [-1,1])for(let t of [-1,1]){
    rect(20.9*s,11*t,4.14,14.3,'#d5dfb6',null,.34)
    rect(20.9*s,11*t,1.8,12.5,'#b5c695',null,.3)
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      const x=s*(6.54+i*3.55),z=t*(20.95+j*3.58)
      rect(x,z,3.24,3.24,(i+j)%2?'#c3d3ac':'#d8e1b8',null,.25)
      rect(x,z,1.45,1.45,(i+j)%2?'#aec495':'#c7d4a8',null,.13)
    }
  }
  dot(0,0,15.1,'#e5deca');dot(0,0,14.18,'#b7deda');dot(0,0,11.57,'#a7d6cf',well,.25)
  for(let n=0;n<36;n++){
    const a=n*2.4,x=Math.cos(a)*(12+n%4*.44),z=Math.sin(a)*(12+n%4*.43)
    if(Math.abs(x)>2.4)dot(x,z,.45+n%3*.11,n%2?'#98bfa0':'#9dcab0')
  }
  rect(0,0,3.52,27.62,'#fff8df','#bbac85',.22)
  for(let t of [-1,1])for(let k=0;k<4;k++)path([[-1.71,(11.48+k*.48)*t],[1.71,(11.48+k*.48)*t]],'#ccbc9c')
  text('聚 清 园',0,-17.55,2.46,'#558477')
  for(let i=0;i<3;i++)text('状元桥'[i],0,(i-1)*2.46,1.84,'#687955')
  // North vestibules and garden-side southern link.
  rect(0,44,64,13,'#e9e3d4','#cfc6ae',.36)
  rect(0,upper?38.58:39.05,65,upper?2.15:3.2,hall,line)
  if(upper){
    if(fl===5||fl===2){
      for(const s of fl===5?[-1,1]:[1]){
        rect(s*23.5,44,15,8.1,room,line)
        text('教师办公室',s*23.5,44,1.78,well)
      }
      if(fl===5){rect(0,44,31.5,8.1,'#457a98',line);text('进德楼 · 物理实验室',0,44,2.04,well)}
      else text('进 德 楼',-6,44.2,2.7,ink)
    }else text('进 德 楼',0,44.2,2.7,ink)
    text('连　廊',0,38.64,1.67,jade)
    for(let s of [-1,1])path([[4*s,38.6],[26*s,38.6]],line,.13,[.72,.58])
  }else{
    rect(0,44.4,13.52,13.84,'#f7e5c3','#cbab83',.1)
    for(let s of [-1,1]){
      for(let z of [40.78,45.18,49.59])dot(3.46*s,z,.49,'#9e6751')
      text('北走廊',s*18.5,39.06,1.72,jade)
    }
    text('进德楼',0,43.39,2.29);text('穿 堂',0,46.32,1.82,goldInk)
    arrow(0,38.87,0,35.82,gold,.37)
  }
  for(let s of [-1,1]){
    const east=s>0
    text(east?'致 知 楼':'修 业 楼',s*36,-36.2,2.65,ink,700)
    text(east?'东':'西',s*45.16,-36.23,1.65,muted)
    rect(s*34.5,-27.98,4.18,12,hall,line,.11)
    rect(s*28.98,-26.52,6.86,9,'#d5e5ed','#779eaa',.2)
    text('卫生间',s*28.93,-26.6,1.75,'#375c68')
    path([[s*32.4,-25.65],[s*32.4,-23.72]],well,.45)
    if(fl===6)rect(s*34.5,-33.42,3.82,.64,blue)
    const base=[[28.16,30.51],[36.6,30.51],[36.6,41],[32.2,41],[32.2,39.86],[26.5,39.86],[26.5,37.48],[28.16,35.09]]
    poly(base.map(([x,z])=>[x*s,z]),hall,line)
    if(upper){
      rect(s*39.4,39.59,5.56,5.92,'#f4dfba','#b58f61',.17)
      text('办公',s*39.4,38.58,1.78,'#725637');text('室',s*39.4,40.68,1.78,'#725637')
      path([[36.6*s,37.45],[36.6*s,40.25]],well,.53)
    }
    rect(28.3*s,32.8,4.47,4.48,'#267d87',well,1.4,.25)
    text('↕',s*28.3,32.82,2.99,well)
    path([[25.93*s,32.8],[23.42*s,32.8]],'#267d87',.16)
    text('观光梯',s*19.76,32.82,2.03,'#26686c')
    if(upper){
      rect(s*34.11,3,3.23,50,hall,line)
      const inner=[[s*32.5,7.4],[s*24.747,13.567],roomPoint(s,4,5*s,-6+cut),roomPoint(s,4,5*s,2.27),[s*25.948,13.49],[s*32.5,13.49]]
      poly(inner,hall,line)
      poly(courtEdge(s),hall,line)
      const cap=northLanding.map(([t,v])=>[s*(38-v),3+t])
      poly(cap,hall,line)
      path([cap[3],cap[4]],well,.24)
      for(const [i,{q,base:V}] of bays.entries()){
        const at=([u,v])=>[s*(38-V-q*v),along(bays[i],u)+3],pt=(u,v)=>roomPoint(s,i,u,v)
        poly(approachSlab(i).map(at),hall,line)
        poly(aperture.map(at),well,'#94aaa1',.17)
        const [wx,wz]=at([5.38,.48])
        path([[wx-.61,wz-.61],[wx+.61,wz+.61]],'#91a79e',.13)
        path([[wx+.61,wz-.61],[wx-.61,wz+.61]],'#91a79e',.13)
        for(let n=-6;n<=6;n++)rect(...at([5.665+n*.42,2.467]),.81,.36,blue)
        const outline=classroomSlab(-s*q).map(([u,v])=>pt(u,v))
        poly(outline,room,'#1b534e',.22)
        const door=terrace(s,i)
        poly(Array.from({length:21},(_,n)=>door.pt(halfDoor*Math.cos(n*Math.PI/20),-halfDoor*Math.sin(n*Math.PI/20))),'#f4899e','#86374e',.134)
        path([door.pt(-halfDoor,0),door.pt(halfDoor,0)],well,.144)
        for(let sign of [-1,1]){
          const u=sign*s*q*3.655
          const [,b,c]=approach(s,i,sign)
          path([b,c,pt(u,2.27)],'#dda355',.37)
          path([pt(u-.84,2.27),pt(u+.84,2.27)],sign===1?'#ffb653':'#c8f2e4',.73)
          path([pt(u-.8,2.06),pt(u+.8,2.06)],well,.13)
        }
        const [cx,cz]=pt(0,-1.865)
        const label=classPlate(s,fl,i).label
        text(''+(fl*100+i+1),cx,cz-(label?.86:0),2.56,well,700)
        if(label)text(label,cx,cz+1.39,1.48,'#fff2c9',700)
      }
      for(let k=0;k<2;k++)text('走廊'[k],34.11*s,k*2.31-1.13,1.83,jade)
      const [A,B]=courtEdge(s)
      path([A,B],'#853873',.53)
      path([A,[28.13*s,30.52]],'#72a045',.99)
      path([[30.65*s,30.52],[35.82*s,30.52]],'#ba8d57',.27)
      for(let k=0;k<3;k++)rect(s*36.14,27.91+k*1.37,.84,1.19,'#2875a7',well,.07,.07)
      path([[36.64*s,28.35],[44.44*s,28.35]],blue,.13)
      text('饮水机',47.72*s,28.35,1.59,'#286889')
      path([[27.42*s,26.37],[23.79*s,28.8],[20.80*s,28.8]],'#853873',.19)
      text('领跑者榜',17.18*s,28.73,1.62,'#853873')
      arrow(30.77*s,32.81,33.4*s,32.81,'#228273',.27,.53)
      arrow(33.4*s,32.81,33.4*s,28.5,'#228273',.27,.53)
    }else{
      rect(38.25*s,3,11.5,50,'#dbece2',line,.14)
      for(let z=-22;z<=28;z+=5)for(let x of [33.16,37,42.8]){
        if(z===-22&&x>34)continue
        dot(s*x,z,.438,'#658b7b')
      }
      for(let [x,z] of [[25.1,14.23],[19.9,21.9],[25.98,25.96]])dot(x*s,z,.451,'#89a896')
      rect(38.25*s,3,5.11,14.65,'#f4f8e9',null,2.4)
      for(let k=0;k<3;k++)text('架空层'[k],38.25*s,3+(k-1)*3.43,2.54,jade)
    }
    // First flights point away from the courtyard. At grade the north pair is diagonal.
    for(let n of [-1,1]){
      const north=n<0,x=36.6,run=north?6.4:6.9,z=north?-22.03:31.43
      const y=z+n*2.6,skew=north&&!upper
      rect((x+run/2)*s,y,run,5.2,'#fae5bd','#bc9160',.23)
      path([[s*x,y],[s*(x+run-1.7),y]],'#b9966b')
      for(let k=0;k<8;k++){
        const u=s*(x+run-1.9-k*.48)
        path([[u,z+n*(skew?2.65:.16)],[u,z+n*4.99]],'#dab788',.11)
      }
      if(skew){
        poly([[36.63,-21.9],[37.98,-19.96],[41.62,-22.42],[40.28,-24.36]].map(([x,z])=>[x*s,z]),'#f7d69c','#d39e62')
        arrow(37.21*s,-20.91,40.86*s,-23.39,goldInk,.38,.76)
      }else arrow((x+.61)*s,z+n*1.32,(x+run-1.21)*s,z+n*1.32,goldInk,.39,.69)
      path([[(x+run+.44)*s,y],[(x+run+2.64)*s,y]],'#c69c6c')
      text((east?'东':'西')+(north?'北':'南')+(skew?'斜梯':'楼梯'),(x+run+7.39)*s,y,2.07,goldInk)
    }
  }

  // Compass, floor and legend.
  text('教学区平面图',0,-33.67,3.29,ink,700)
  rect(0,-28.42,9.16,4.13,jade,null,2.05)
  text(fl+'F',0,-28.37,2.66,well)
  rect(0,-23.4,upper?17.34:23.43,3.51,'#faf9ef',null,1.73)
  text(upper?'点击教室编号进入':'由外侧楼梯或观光梯上楼',0,-23.4,1.78,jade,500)
  text('北',63,-34.34,1.89,ink)
  poly([[63,-32.49],[64.44,-28.22],[63,-29.09],[61.56,-28.22]],jade)
  poly([[63,-32.49],[64.44,-28.22],[63,-29.09]],gold)
  const entries=upper?[[room,'教室'],[hall,'公共走廊'],[gold,'南侧前门'],[blue,'蓝柜'],[well,'天井'],['#f4899e','小阳台']]:[['#dbece2','架空层'],['#658b7b','立柱'],['#fae5bd','楼梯'],['#267d87','观光梯']]
  const ly=56.15
  path([[-64,52.83],[64,52.83]],'#dfdfce',.14)
  const status=p&&Number.isFinite(p.x)&&Number.isFinite(p.z),visible=status&&Math.abs(p.x)<67&&p.z>-34.5&&p.z<51.5
  const floor=status?Math.max(1,Math.min(6,1+Math.round(p.y/4.05))):fl
  const dx=upper?14.4:18.91
  for(let k=0;k<entries.length;k++){
    let [color,title]=entries[k],x=-51+k*dx
    rect(x,ly,2.32,1.84,color,color===well?muted:null,.22)
    if(color===well)text('×',x,ly,1.73,muted)
    text(title,x+2.14+title.length*.96,ly,1.92,ink,500)
  }
  if(drawStatus){
    const marker='#d85432'
    dot(36,ly,1.01,marker,well,.27)
    text(visible?'你的位置 · '+floor+'F':'你在图外',44.53,ly,1.92,ink,500)
    if(visible){
      g.translate(p.x,p.z);g.rotate(yaw)
      dot(0,0,2.19,'#dc553431')
      poly([[0,-2.01],[1.33,1.34],[0,.86],[-1.33,1.34]],marker,'#fff',.32)
    }
  }
  g.restore()
  return (mx,my)=>{
    if(!upper||!Number.isFinite(mx)||!Number.isFinite(my))return null
    const x=(mx-X)/K,z=(my-Y)/K,i=roomAt(x,z)
    return i>=0?{s:Math.sign(x),i}:null
  }
}
