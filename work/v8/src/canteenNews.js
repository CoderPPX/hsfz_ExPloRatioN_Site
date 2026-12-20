import * as T from 'three'
// Four illustrated campus bulletins share a single 2x2 atlas on all televisions.
// Signed-off text is generic: no external streams, private footage or dated headlines.
const plane=new T.PlaneGeometry()
export const newsName='校园视窗'
function atlas(){
  const can=document.createElement('canvas');can.width=1024;can.height=576
  const c=can.getContext('2d')
  function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
  function text(t,x,y,size,col){c.fillStyle=col;c.font='bold '+size+'px Microsoft YaHei, sans-serif';c.fillText(t,x,y)}
  function dot(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()}
  for(let i=0;i<4;i++){
    c.save();c.translate(i%2*512,i<2?288:0);c.beginPath();c.rect(0,0,512,288);c.clip()
    const g=c.createLinearGradient(0,0,0,200)
    g.addColorStop(0,['#3076ab','#274ea2','#d07b4f','#3184ad'][i]);g.addColorStop(1,'#f5e4cf')
    rect(0,0,512,288,g)
    for(let j=0;j<14;j++){
      const h=28+Math.abs(Math.sin(j*31.4+i*.41+j)) * 96,x=39*j
      rect(x,172-h,36,h,'#869bb1');rect(x+5,159-h,22,14,'#708395')
      for(let k=0;k<h/10;k++)rect(x+3,175-h+k*10,29,4,'#bdd0d7')
    }
    if(i===1||i===2){
      rect(0,143,512,120,'#517837')
      rect(120,87,283,67,'#576c69');rect(110,81,303,10,'#ac3d28')
      for(let j=0;j<7;j++)rect(120,112+j*6,283,3,'#83b89a')
      for(let j=0;j<20;j++)dot(8+j*26,161+4*Math.sin(j),3.8,'#f0e6dc')
      for(let j=0;j<8;j++)rect(0,175+6*j,512,5,'#b65344')
    }else{
      rect(0,53,512,130,'#d2cbb9')
      for(let j=0;j<4;j++){
        rect(0,63+j*31,512,15,'#33487a')
        for(let k=0;k<8;k++){
          const x=k*72
          rect(x,61+j*31,6,19,'#cd9d83');rect(x-16,74+j*31,37,14,'#f8f1dc')
          rect(x-16,88+j*31,37,4,'#a69176')
        }
      }
      for(let j=0;j<12;j++)dot(j*47,190,24,'#397861')
    }
    rect(13,13,108,32,'#be2731');text('校园新闻',23,36,21,'#fff')
    rect(16,206,481,48,'#f3f6fb');rect(16,206,8,48,'#b51725')
    text(['校园开放日  ·  走进石牌','绿茵场上的接力赛','校运会  ·  精彩瞬间','校园阅读  ·  书香满园'][i],45,240,25,'#164576')
    rect(16,254,481,27,'#173974');text('华南师范大学附属中学     |     校园视窗     •     石牌校区',33,272,14,'#f3efde')
    c.restore()
  }
  const map=new T.CanvasTexture(can);map.colorSpace=T.SRGBColorSpace
  return new T.MeshBasicMaterial({map,name:newsName,vertexColors:true})
}
export function newsScreen(w,x,z,angle){
  w.materials[newsName]??=atlas()
  w.at(x,z,angle,()=>{
    w.box(0,2.37,.041,.83,.48,.108,'#363638')
    w.box(0,2.37,.14,1.973,1.142,.117,'#111a24')
    w.box(.87,1.819,.202,.038,.014,.011,'#89d347',0,'light')
    w.add(plane,0,2.378,.203,1.901,1.068,1,'#fff',0,newsName,null,{x:.002,y:.002,w:.496,h:.496})
    w.beam(.36,2.16,.06,.46,1.536,.06,.013,'#32343c')
    w.box(.46,1.52,.036,.099,.096,.056,'#e1dacc')
  })
}
