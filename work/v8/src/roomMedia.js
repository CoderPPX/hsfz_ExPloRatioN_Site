import * as T from 'three'
import rooms from '../schoolBoards/rooms.json'
import pages from '../schoolBoards/uv.json'
import {classPlate} from './classPlates.js'
import {sheet} from './surfaceLibrary.js'
import {bays,withRoom,rise,scale} from './plan.js'

// Original short notes on the two sliding leaves. The LCD and the entire
// rear chalkboard use photographs, packed offline by bakeBoards.cjs.
const notes={
 bay:[['西关 · 荔枝湾','水网与街巷','艇仔粥的来历'],['家乡调查','找一张老照片','和今天作比较']],
 pool:[['一次函数','设游泳次数为 x','总费用为 y 元'],['先列式，再比较','y = kx + b','注意 x 取整数']],
 coach:[['排球与冲量','先确定正方向','画出速度方向'],['动量变化','Δp = mv₂ − mv₁','I = F Δt']],
 reserve:[['自然保护区','保护对象','空间分布'],['生态安全','核心保护区','一般控制区']],
 plateau:[['祁连山','河西走廊','冰川与河流'],['读图思考','植被覆盖变化','有哪些原因？']],
 poem:[['归去来兮辞','陶渊明','辞  与  序'],['云无心以出岫','鸟倦飞而知还','圈出写景的句子']],
 cells:[['动物细胞培养','原代培养','传代培养'],['思考题','细胞贴壁','接触抑制']],
 urban:[['城市化进程','工业革命','人口迁移'],['读图','时间  地区','变化趋势']],
 essay:[['文言文翻译','先读上下文','补省略的主语'],['关键词','中夜   何谓','结合语境解释']],
 climate:[['月均气温','哈尔滨  广州','气温年较差'],['横轴    月份','纵轴    气温','单位    ℃']],
 seeds:[['观察与记录','单子叶植物','双子叶植物'],['判断依据','子叶数目','绘制结构简图']],
 english:[['International aid','lead-in','key words'],['offer sth. to sb.','provide sb. with sth.','What else can we do?']],
 youth:[['主题团课','我的华附生活','从今天开始'],['小组交流','写给未来的我','一封信']],
 qing:[['清朝中期','鼎盛与危机','康乾盛世'],['梳理线索','政治  经济','对外交往']],
 equation:[['分段函数','y = f (x)','先确定定义域'],['分类讨论','x ≤ 0','x > 0']],
 log:[['对数的概念','a > 0，a ≠ 1','真数 N > 0'],['指数与对数','aˣ = N','x = logₐ N']],
 battle:[['第二次世界大战','1944 年 6 月','诺曼底登陆'],['读图分析','海峡  潮汐','时间的选择']],
 economy:[['资源配置','价格与供求','市场竞争'],['举例说明','价格如何影响','生产与消费？']],
 meeting:[['主题班会','给未来的一封信'],['认真倾听','互相尊重']]
}
const keys=Object.keys(notes),plane=new T.PlaneGeometry()
const tiles=(i,s)=>[512*(i%4)+256*s,448+264*Math.floor(i/4)]
export function sideNotes(c,rnd){
  keys.forEach((key,i)=>notes[key].forEach((lines,s)=>{
    const [x,y]=tiles(i,s)
    c.save();c.translate(x,y)
    c.fillStyle=['#18443e','#1d4942','#234a42','#183e37'][(i+s)%4]
    c.fillRect(0,0,256,264)
    c.lineCap='round'
    for(let k=0;k<64;k++){
      c.strokeStyle='rgba(255,255,246,.024)';c.lineWidth=4+12*rnd()
      const a=rnd()*240,b=20+rnd()*165
      c.beginPath();c.moveTo(a,b);c.quadraticCurveTo(a-28,b+44,a+3,b+63);c.stroke()
    }
    c.translate(17,16+rnd()*12)
    lines.forEach((t,j)=>{
      const baseline=34+j*63,fs=Math.min(j?24:29,208/t.length)
      c.fillStyle=!j&&i%3===s?'#ffe592':j===2&&i%4===1?'#a7dff8':'#f3f1dc'
      c.font=fs+'px KaiTi, STKaiti, "Segoe Print", serif'
      const scale=Math.min(1,209/c.measureText(t).width)
      let pos=6*rnd()+j*4
      for(const ch of t){
        c.save();c.translate(pos,baseline+rnd()*4);c.rotate(.11*rnd()-.058)
        c.transform(scale,0,-.074,1,0,0);c.fillText(ch,0,0);c.restore()
        pos+=scale*c.measureText(ch).width
      }
      if(!j&&(i+s)%3!==1){
        c.strokeStyle=i%2?'#edaa9b':'#dee7ca';c.lineWidth=1.5;c.beginPath()
        c.moveTo(0,49);c.quadraticCurveTo(81,45,pos+3,48-rnd()*4);c.stroke()
      }
    })
    c.restore()
  }))
}

function photo(w,uv,isScreen,x,y,z,width,height){
  const [page,u,v,du,dv]=uv,material='label:'+page
  if(!w.materials[material]){
    const map=sheet(page)
    w.materials[material]=isScreen?
      new T.MeshBasicMaterial({map,name:'华附 · 一体机课件',color:0xf9fbff}):
      new T.MeshPhongMaterial({map,name:page,shininess:6,specular:0x17181a})
    if(!isScreen)w.materials[material].color.multiplyScalar(1.32)
  }
  w.add(plane,x,y,z,width,height,1,'white',0,material,null,{x:u,y:v,w:du,h:dv})
}

// This pass is outside the shared furniture kits. The same storey transform
// also handles the reversed fifth bay and the mirrored west wing.
export function roomMedia(w,side,title,F,chalk){
 for(let floor=2;floor<=6;floor++){
   w.group(title+' · '+floor+'F 板报与课件')
   for(const [i,b] of bays.entries()){
     const {room}=classPlate(side,floor,i)
     const [wall,lesson]=rooms[room],front=side*b.q,y=(floor-1)*F+rise
     const meeting=room==='东505'
     withRoom(w,side,i,()=>w.at(0,front>0?-3.68:0,front>0?Math.PI:0,()=>{
       w.at(4.87,-1.84+(front<0?.86:-.20),-Math.PI/2,()=>{
         // The school uses both long and standard boards. Size the
         // aluminium surround with the photograph so lettering keeps its aspect.
         const src=pages.rear[wall],W=meeting?4.92:5.035,x=meeting?-.01:-.98
         const H=Math.min(1.49,Math.max(1.15,W*scale/src[5])),Y=y+1.82
         w.box(x,Y,.031,W+.085,H+.08,.081,'#c4bdaa',0,'paint')
         for(const s of [-1,1]){
           w.box(x,Y+s*(H/2+.015),.087,W+.079,.027,.034,'#d7d3c8',0,'metal')
           w.box(x+s*(W/2+.019),Y,.087,.026,H+.042,.034,'#d7d3c8',0,'metal')
           if(meeting||lesson==='interactive')for(const j of [-1,1])
             w.beam(x+s*(W/2+.018),Y+j*(H/2+.01),.099,x+s*(W/2+.018),Y+j*(H/2+.01),.111,.01,'#6d6c64',8)
         }
         w.box(x,Y-H/2-.03,.109,W+.085,.029,.114,'#b7af9f',0,'paint')
         w.box(x,Y-H/2-.01,.16,W+.085,.029,.012,'#c4c2b6',0,'steel')
         photo(w,src,false,x,Y,.08,W,H)
       })
       if(lesson==='interactive')return // The original live 东503 screen and handwritten message.
       w.at(-4.87,-1.84,Math.PI/2,()=>{
         photo(w,pages.front[lesson],true,0,y+1.89,.303,2.66,1.5)
         const index=keys.indexOf(lesson)
         if(index<0)throw Error('No board notes for '+lesson)
         for(let s=0;s<2;s++){
           const [x,v]=tiles(index,s)
           w.add(plane,s?2.055:-2.055,y+1.89,.173,1.31,1.57,1,'white',0,chalk,null,
              {x:(x+4)/2048,y:1-(v+260)/2048,w:248/2048,h:256/2048})
         }
       })
     }))
   }
 }
}