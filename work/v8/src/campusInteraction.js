import {MeshBasicMaterial,SRGBColorSpace,Texture,Vector3} from 'three'
import {rise,roomAt} from './plan.js'
import {desktops} from './desktopAssets.js'

// This single display is independent of the repeated classroom meshes. Reuse
// the dialog image for its texture instead of uploading four full-size maps.
export function classroomComputer(model,p,$,panel){
  const mesh=model.getObjectByName('东503 · 一体机屏幕')
  const point=mesh.getWorldPosition(new Vector3()),standby=mesh.material
  const dialog=$('desktop503'),screen=$('screen503'),home=$('home503')
  const icons=[...dialog.querySelectorAll('.app503')]
  const texture=new Texture(screen)
  texture.colorSpace=SRGBColorSpace
  const lit=new MeshBasicMaterial({map:texture,toneMapped:false})
  let page=-1
  screen.onload=()=>{
    if(!dialog.open)return
    texture.needsUpdate=true
    mesh.material=lit
  }
  function select(index){
    if(index===page)return
    page=index
    screen.alt=index===0?'Windows 桌面':icons[index-1].getAttribute('aria-label')
    screen.src=desktops[index]
    for(const icon of icons)icon.hidden=index!==0
    home.hidden=index===0
    if(dialog.open)screen.focus({preventScroll:true})
  }
  function powerOff(){panel('')}
  function back(){if(page>0)select(0);else powerOff()}
  icons.forEach((icon,i)=>icon.onclick=()=>select(i+1))
  home.onclick=()=>select(0)
  $('power503').onclick=powerOff
  dialog.oncancel=e=>{e.preventDefault();back()}
  return {
    point,get page(){return page},
    nearby(){
      return Math.abs(p.y-(4*4.05+rise))<.32&&Math.hypot(p.x-point.x,p.z-point.z)<=2.5&&roomAt(p.x,p.z)===2
    },
    open(){panel('desktop')},
    show(){select(0);dialog.showModal()},
    close(){dialog.close();mesh.material=standby;page=-1},
    key(e){
      if(e.code==='Escape'||e.code==='Backspace'){e.preventDefault();if(!e.repeat)back()}
      else if(/^Digit[123]$/.test(e.code))select(+e.code[5])
    }
  }
}

// Each line belongs to an activity the player can actually see.
const lines={
  walk:['路过的同学','嗨，你也出来走走？','刚下课，想赶在下一节课前透口气。','我最喜欢傍晚去状元桥。站在桥上，能看到两边教室亮灯。'],
  read:['读书的同学','嗨！这页我快看完了。','读到一半，才发现前面那句话早就把结局说出来了。','图书馆靠窗有几张长桌，咱们下次去那儿坐。'],
  write:['自习的同学','来啦？我刚好卡在最后一问。','我试着把图倒过来画，思路一下就清楚了。','写完去聚清园走一圈吧。你在状元桥那头等我。'],
  chat:['同桌','来得正好，我们刚说到你。','我们在比谁能用最少的步骤解出今天的附加题。','放学去东楼看看？从小阳台看晚霞特别漂亮。'],
  dine:['吃饭的同学','嗨，吃过了吗？','我还在纠结要不要留点肚子吃面包。','小卖部就在露天餐桌旁边，进门两边都有冷柜。'],
  watch:['看演出的同学','嘘，下一首快开始了。','这一段和声我听他们排练过好多次，今天终于听到完整版了。','中间过道旁边视野好，找个空位坐吧。']
}
lines.eat=lines.dine
const seated=a=>a.act!=='walk'
function pointOf(a){
  return {x:a.x-a.side*Math.cos(a.face),z:a.z+a.side*Math.sin(a.face),y:a.y+(seated(a) ? .87 : 1.31)*a.scale}
}

export function campusInteraction({w,p,water,shop,mv,students,doors,school,computer,office,gym,$,toast,face,getYaw,reset}){
  const pin=$('focusPin'),actions=$('actions'),enter=$('enter'),cycle=$('cycle'),talk=$('talk')
  const direction=new Vector3(),projected=new Vector3()
  const people=students.actors.filter(a=>Object.hasOwn(lines,a.act))
  // These NPCs stay on their chairs even when culled by distance or visibility.
  // A spatial index keeps selection local and skips occupied seats permanently.
  const key=(x,z)=>Math.floor(x/4)*1000+Math.floor(z/4),bins=new Map()
  for(const s of w.seats){
    const id=key(s.x,s.z)
    if(!bins.has(id))bins.set(id,[])
    bins.get(id).push(s)
  }
  function nearbySeats(x,z,visit){
    const center=key(x,z)
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const list=bins.get(center+i*1000+j)
      if(list)for(const s of list)visit(s)
    }
  }
  const taken=new Set()
  for(const a of people)if(seated(a))nearbySeats(a.x,a.z,s=>{
    if(Math.abs(a.y-s.y)<.16&&(a.x-s.x)**2+(a.z-s.z)**2<.09)taken.add(s)
  })
  let current=null,pinned=null,partner=null,seat=null,origin=null,enabled=true
  const seen=new WeakSet()
  function options(){
    const yaw=getYaw(),out=[]
    function add(type,object,point,text,bonus=0){
      const dx=point.x-p.x,dz=point.z-p.z,d=Math.hypot(dx,dz)
      const alignment=(dx*Math.sin(yaw)-dz*Math.cos(yaw))/Math.max(.001,d)
      if(type==='npc'||type==='seat'){
        if(d>2.25||d>1.18&&alignment<.05)return
        // Test the line above desk height so seats across a wall stay inaccessible.
        direction.set(dx,0,dz).normalize()
        if(mv.limit(p.x,p.y+1.61,p.z,direction,d)<d-.045)return
      }
      out.push({type,object,point,text,score:d-alignment*1.19-bonus})
    }
    const balcony=doors.nearby(),door=school.nearby(),entry=gym()
    const tap=water.nearby()
    if(tap)add('water',tap,tap.point,tap.text,3)
    shop.targets(add)
    office.targets(add)
    if(computer.nearby())add('computer',computer,computer.point,'开启一体机',4)
    if(balcony)add('balcony',balcony,{...balcony,y:balcony.Y+1.12},balcony.goal?'关阳台门':'开阳台门',3)
    if(door)add('door',door,{x:door.x,y:door.y+1.17,z:door.z},(door.goal?'关':'开')+(door.front?'前门':'后门'),1)
    if(entry)out.push({type:'gym',object:entry,text:entry===1?'前往四楼礼堂':'返回入口广场',score:-4})
    nearbySeats(p.x,p.z,s=>{
      if(taken.has(s)||Math.abs(s.y-p.y-.48)>.39||Math.abs(s.x-p.x)>2.25||Math.abs(s.z-p.z)>2.25)return
      add('seat',s,{x:s.x,y:s.y+.12,z:s.z},'坐下 · '+s.kind)
    })
    for(const a of people){
      if(a.gathering||Math.abs(a.y-p.y-(seated(a) ? .48 : 0))>.56||Math.abs(a.x-p.x)>3.1||Math.abs(a.z-p.z)>3.1)continue
      add('npc',a,pointOf(a),seen.has(a)?'再聊聊':'打招呼',.15)
    }
    return out.sort((a,b)=>a.score-b.score)
  }
  function refresh(on=enabled,next=false){
    enabled=on
    if(partner&&(!on||Math.hypot(partner.x-p.x,partner.z-p.z)>3.35))end()
    talk.hidden=!partner||!on
    if(!on||partner){
      actions.hidden=enter.hidden=cycle.hidden=pin.hidden=true
      current=pinned=null
      return
    }
    const items=seat?[shop.seatItem(seat),{type:'stand',object:seat,text:'起身'}].filter(Boolean):options()
    const prev=items.findIndex(i=>i.object===(next?current?.object:pinned))
    current=items[next&&items.length?(prev+1)%items.length:Math.max(0,prev)]
    if(next||prev<0)pinned=next?current?.object:null
    actions.hidden=enter.hidden=!current
    cycle.hidden=items.length<2
    if(current){
      $('tip').style.opacity=0
      if(enter.dataset.text!==current.text){
        enter.dataset.text=current.text
        enter.innerHTML='<kbd>E</kbd>'+current.text
      }
    }
  }
  function end(){
    water.clear();shop.clear()
    if(partner){partner.partner=null;partner=null;talk.hidden=true}
    if(seat){p.copy(origin);origin=seat=null;reset()}
    current=pinned=null
    actions.hidden=pin.hidden=enter.hidden=true
  }
  function use(){
    if(!enabled)return true
    if(seat&&current?.type==='shop'){shop.use(current.object);refresh();return true}
    if(seat||partner){end();refresh();return true}
    // Resolve again on input in case the selected student walked out of range.
    const item=options().find(i=>i.object===current?.object)
    if(!item){refresh();return true}
    const d=item.object
    if(item.type==='office'){office.use(d);refresh();return true}
    if(item.type==='water')water.use(d)
    if(item.type==='shop')shop.use(d)
    if(item.type==='gym')return false
    if(item.type==='computer'){computer.open();return true}
    if(item.type==='door'&&!school.toggle(d))toast('门口有遮挡，请退后一步')
    if(item.type==='balcony')doors.toggle(d)
    if(item.type==='seat'){
      origin=p.clone();seat=d;reset()
      p.set(d.x,d.y-.47,d.z)
      face(d.yaw,d.kind==='礼堂座'?-.04:.09)
    }
    if(item.type==='npc'){
      reset();partner=d;partner.partner=p
      const [name,greeting]=lines[d.act],pt=item.point
      const eyeHeight=d.y+(seated(d) ? .68 : 1.56)*d.scale
      const slope=Math.atan2(p.y+1.57-eyeHeight,Math.max(.65,Math.hypot(pt.x-p.x,pt.z-p.z)))
      face(Math.atan2(pt.x-p.x,p.z-pt.z),slope+.145)
      $('speaker').textContent=name
      $('reply').textContent=seen.has(d)?'又见面啦！刚才聊到哪儿了？':greeting
      seen.add(d)
      if(document.pointerLockElement)document.exitPointerLock()
    }
    refresh()
    return true
  }
  function topic(i){
    if(partner)$('reply').textContent=lines[partner.act][1+i]
  }
  function marker(cam){
    const point=current?.type==='npc'?pointOf(current.object):current?.point
    if(!point||!enabled||partner){pin.hidden=true;return}
    projected.copy(point).project(cam)
    pin.hidden=Math.abs(projected.x)>1||Math.abs(projected.y)>1||Math.abs(projected.z)>1
    if(!pin.hidden){
      pin.dataset.person=String(current.type==='npc')
      pin.style.transform='translate('+((projected.x+1)*innerWidth/2-6)+'px,'+((1-projected.y)*innerHeight/2-6)+'px)'
    }
  }
  cycle.onclick=()=>refresh(enabled,true)
  $('topic1').onclick=()=>topic(1)
  $('topic2').onclick=()=>topic(2)
  $('bye').onclick=use
  return {refresh,use,end,marker,topic,next:cycle.onclick,get seat(){return seat},get partner(){return partner},get current(){return current}}
}
