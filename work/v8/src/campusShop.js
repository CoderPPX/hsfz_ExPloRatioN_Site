import {Vector3,CanvasTexture,MeshBasicMaterial,PlaneGeometry,Mesh,SRGBColorSpace} from 'three'
import {campusSnack} from './campusSnack.js'
import {foodPoint,shopU,shopV} from './diningPlan.js'

// Only one snack at a time. Unpaid selections stay in the shop, and paid
// snacks survive map travel so players can eat on a bench across campus.
export function campusShop(p,cam,toast){
  const [X,Z]=foodPoint(shopU,shopV)
  const pose=campusSnack(cam),names=['','酸奶','橙汁','芝士蛋糕'],price=[0,3,4,6]
  const cart=Array.from({length:6},(_,id)=>({id,point:id===5?null:new Vector3()}))
  const paper=document.createElement('canvas')
  paper.width=256;paper.height=112
  const ink=paper.getContext('2d'),map=new CanvasTexture(paper)
  map.colorSpace=SRGBColorSpace
  const panels=[-1,1].map(s=>{
    const mesh=new Mesh(new PlaneGeometry(.246,.108),new MeshBasicMaterial({map,toneMapped:false}))
    mesh.rotation.y=-Math.PI/2
    mesh.position.set(X+.805,1.313,Z+1.735*s)
    mesh.visible=false;cam.parent.add(mesh);return mesh
  })
  function reader(amount){
    for(const m of panels)m.visible=!!amount
    if(!amount)return
    ink.fillStyle='#90f2d5';ink.fillRect(0,0,256,112)
    ink.fillStyle='#102f2a';ink.font='bold 76px Arial';ink.textAlign='center'
    ink.fillText('¥ '+amount+'.00',128,83,243)
    map.needsUpdate=true
  }
  let basket=0,paid=0,display=0,elapsed=0,consuming=false
  const inside=()=>p.y<.42&&p.x>X-1.15&&p.x<X+9.28&&Math.abs(p.z-Z)<4.46
  function label(id){
    if(id===0)return basket?'刷卡 · '+price[basket]+' 元':'查看收银台'
    if(id===5)return (paid===3?'吃':'喝')+names[paid]
    return (basket===id?'放回':basket?'换成':'拿取')+names[id]
  }
  function seatItem(seat){
    return paid&&(seat.kind==='餐凳'||seat.kind==='长椅')?{type:'shop',object:cart[5],text:label(5)}:null
  }
  function targets(add){
    if(!inside())return
    const u=p.z-Z,v=p.x-X,s=u<0?-1:1,a=Math.abs(u)
    function at(id,x,y,z,dist,bonus){
      const pt=cart[id].point.set(X+x,y,Z+z)
      if(Math.hypot(pt.x-p.x,pt.z-p.z)<=dist)add('shop',cart[id],pt,label(id),bonus)
    }
    if(v<1.37)at(0,.762,1.237,1.735*s,1.86,3)
    if(paid||v<1.05)return
    if(a>1.83&&v>1.61&&v<8.4)at(s<0?1:2,Math.max(3.27,Math.min(6.59,v)),1.276,s*3.272,2.04,2.55)
    if(v<2.8||a<1.08||a>1.8)at(3,v<2.8?2.67:Math.max(3,Math.min(4.85,v)),1.001,s*(v<2.8?1.438:a<1.08?1.09:1.787),2.04,1.55)
  }
  function present(kind,eating=false){elapsed=0;display=kind;consuming=eating;pose(kind,0,eating)}
  function use({id}){
    if(id===5){
      if(!paid)return
      present(paid,true);toast(names[paid]+(paid===3?'吃完了':'喝完了'));paid=0;return
    }
    if(!inside())return
    if(id===0){
      if(paid){toast('带着'+names[paid]+'去找餐凳或长椅吧');return}
      if(!basket){toast('先到两侧冷柜或中间货架选一件点心');return}
      paid=basket;basket=0;present(4);toast('校园卡已刷 '+price[paid]+' 元 · 找个座位享用'+names[paid]);return
    }
    if(paid)return
    basket=basket===id?0:id
    reader(price[basket]);present(basket);toast(basket?names[id]+' '+price[id]+' 元 · 到门口刷校园卡':'已放回'+names[id])
  }
  function tick(dt){
    if(basket&&!inside()){basket=0;reader(0);present(0);toast('离开小卖部，未结账的点心已放回')}
    if(display!==4&&!basket&&panels[0].visible)reader(0)
    if(!display)return
    const t=(elapsed+=dt)/(consuming?2.55:1.91)
    if(t>=1)present(0)
    else pose(display,t,consuming)
  }
  return {seatItem,targets,use,tick,clear:()=>{if(display)present(0)},get paid(){return paid},get basket(){return basket}}
}
