import * as T from 'three'
import {eastFurnishings,broadcastConsole} from './officeFurniture.js'
const F=4.05,pi=Math.PI,plaster='#f7f6ef',pale='#dde9ea',ink='#28333a',silver='#c5cace'
const glint='#f0f1ec',oak='#e6b274',red='#b22937'
// World coordinates, shared with the fifth-floor interactions. The paper
// rests on the tabletop and the radio target is centred on its controls.
export const eastOffice={paper:[39.58,16.998,38.94],radio:[41.34,17.15,37.17]}
export function offices(w){
  w.materials.glazing=new T.MeshPhongMaterial({name:'glazing',vertexColors:true,transparent:true,opacity:.138,depthWrite:false,shininess:77,specular:0xb1cddd,side:T.DoubleSide})
  for(const s of [-1,1]){
    const title=s===1?'东南角':'西南角'
    w.group(title+' · 办公室架空层')
    // Offices occupy only the bay south of the stair. The arcade stays open.
    w.box(39.4*s,24.411,39.59,5.6,.526,5.92,plaster,0,'ceramic')
    w.cyl(41.726*s,1.91,42.072,.329,.335,3.748,'#e7cfa6',24,'reeds')
    w.cyl(41.726*s,.217,42.072,.355,.355,.321,'#9d927c',24,'granite')
    w.hit(41.726*s,1.91,42.072,.661,3.748,.661)
    w.box(39.4*s,.044,39.59,5.6,.032,5.92,'#fffefa',0,'terrazzo')
    w.box(39.4*s,3.647,39.59,5.6,.242,.26,'#e4ede6')
    w.box(39.4*s,3.647,39.59,.261,.245,5.92,'#e4ede6')
    for(const dz of [-1.463,1.463]){
      w.box(39.4*s,3.636,39.59+dz,.782,.253,.735,'#b6bebb')
      w.box(39.4*s,3.5,39.59+dz,.686,.031,.643,'#fffbe9',0,'light')
    }
    for(let j=1;j<=5;j++){
      w.box(39.4*s,j*F-.143,39.59,5.6,.286,5.92,'#d6e1d9',0,'floor')
      w.hit(39.4*s,j*F-.143,39.59,5.6,.286,5.92)
    }
    const name=title+' · 小办公室',first=w.obstacles.length,firstSeat=w.seats.length
    w.group(name)
    // Local +Z is out into the lift lobby. The glazing opens inwards, clear of the corridor.
    w.at(36.6*s,38.84,-s*pi/2,()=>officeKit(w,s))
    const floors=[1,2,3,4,5]
    w.repeatFurniture(first,firstSeat,floors.map(j=>(j-1)*F))
    w.copies.push({name,floors,title})
  }
  // The console stands on the last desk on the left, facing world +Z.
  // Keep it outside the repeated room kit so only 5F has a microphone.
  const [x,y,z]=eastOffice.radio
  w.group('东南角 · 小办公室广播台 · 5F')
  w.at(x,z,0,()=>w.elevate(y-.13,()=>broadcastConsole(w)))
}
function officeKit(w,s){
  const box=(x,y,z,a,b,d,c,mat='plain',ang=0)=>w.box(x,y+F,z,a,b,d,c,ang,mat)
  const wall=(x,y,z,a,b,d,c,mat='plain')=>w.wall(x,y+F,z,a,b,d,c,0,mat)
  const rod=(x,y,z,X,Y,Z,r,col=silver,mat='metal')=>w.beam(x,y+F,z,X,Y+F,Z,r,col,10,mat)
  const tube=(x,y,z,r,h,col,mat='plain')=>w.cyl(x,F+y,z,r,r,h,col,14,mat)
  const leaf=(x,y,z,rx,ry,rz,c)=>w.bush(x,y+F,z,rx,ry,rz,c)
  const label=(txt,x,y,z,ww,h,col,bg,rot=0)=>w.sign(txt,x,y+F,z,ww,h,col,bg,rot)
  box(.75*s,.009,-2.785,5.708,.018,5.423,'#afd1d9','runner')
  box(.75*s,3.238,-2.783,5.72,.137,5.46,plaster,'tiles')
  wall(-2.125*s,1.887,-2.8,.17,3.774,5.6,plaster,'mosaic')
  wall(.75*s,1.887,-5.51,5.92,3.774,.18,plaster,'ceramic')
  for(const side of [-1,1]){
    const end=side>0?3.71:2.21,len=end-1.496
    wall((1.496+len/2)*side*s,1.887,-.153,len,3.774,.178,plaster,'mosaic')
    box((1.496+len/2)*side*s,.098,-.051,len,.187,.032,ink)
    box(side*1.484*s,1.478,-.136,.096,2.956,.22,silver,'brushed')
    box(side*1.421*s,1.478,-.136,.019,2.956,.226,ink)
  }
  wall(0,3.356,-.146,3.026,.836,.184,plaster,'mosaic')
  box(0,2.93,-.131,3.046,.095,.233,silver,'metal')
  box(0,3.271,-.036,1.47,.392,.048,ink)
  label('小 办 公 室',0,3.266,-.006,1.403,.325,'#fffae2','#214e56')
  // One fixed glass panel, one open leaf, with paired tubular handles.
  function door(x,width,angle,hinge){
    w.at(x,-.173,angle,()=>{
      const at=hinge*width*.5
      for(let a of [0,width])box(hinge*a,1.46,0,.066,2.871,.073,silver,'metal')
      for(let y of [.081,1.036,2.849])box(at,y,0,width,y===1.036?.139:.105,.092,silver,'brushed')
      for(let [y,h] of [[.558,.847],[1.943,1.65]]){
        box(at,y,0,width-.084,h,.019,'#9adcf5','glazing')
        for(let t of [-1,1])box(at+t*(width/2-.044),y,0,.019,h,.046,ink)
      }
      for(let t of [-1,1]){
        for(let a of [.099,.455]){
          rod(hinge*(width-a),1.045,.044*t,hinge*(width-a),1.045,.131*t,.025)
          rod(hinge*(width-a),1.045,.044*t,hinge*(width-a),1.045,.059*t,.043,ink)
        }
        rod(hinge*(width-.455),1.045,.131*t,hinge*(width-.099),1.045,.131*t,.026,glint)
      }
      w.hit(at,F+1.456,0,width+.05,2.91,.083)
    })
  }
  door(-1.382*s,.913,0,s)
  door(1.382*s,1.786,-1.193*s,-s)
  box(0,.022,-.156,2.831,.036,.175,'#707980','metal')
  for(let u of [-1.01,1.94])for(let z of [-1.272,-3.982]){
    box(u*s,3.162,z,.788,.047,.713,'#afb8ba')
    box(u*s,3.131,z,.723,.032,.677,'#fffef5','light')
  }
  // The actual south wall faces the campus avenue.
  w.at(3.62*s,-2.8,s*pi/2,()=>{
    wall(0,.492,0,5.6,.984,.18,plaster,'mosaic');wall(0,3.38,0,5.6,.833,.18,plaster,'ceramic')
    for(let i=0;i<=6;i++)box((i-3)*.914,1.981,0,.081,2.07,.136,ink)
    for(let i=0;i<6;i++)box((i-2.5)*.914,1.981,-.013,.871,2.066,.027,'#749799','glass')
    for(let y of [.981,2.561,2.997])box(0,y,0,5.572,.067,.143,ink)
    w.hit(0,F+1.97,0,5.5,2.047,.193)
  })
  if(s===1){
    w.elevate(F,()=>eastFurnishings(w,eastOffice.paper[1]-4*F,eastOffice.radio[1]-.13-4*F))
    return
  }
  // West office. Display board and trailing plant above the rear workstations.
  box(-.961*s,1.797,-5.372,1.928,1.264,.105,'#222329')
  box(-.961*s,1.798,-5.31,1.843,1.173,.041,'#314356','glass')
  box(-.948*s,1.172,-5.269,.105,.018,.021,'#f37d47','light')
  for(let z of [-.95,-2.94,-4.35])box(-2.011*s,1.685,z,.07,.377,.189,'#87a4b9')
  box(-1.372*s,2.948,-5.314,.349,.204,.206,'#ad7854','oak')
  box(-1.372*s,3.051,-5.294,.382,.034,.254,'#c49369')
  rod(-1.372*s,3.043,-5.21,-1.372*s,2.294,-5.15,.009,'#4c6535')
  for(let j=0;j<14;j++){
    let x=-1.372+Math.cos(j*1.23)*.069
    leaf(x*s,2.27+.059*j,-5.151,.073,.098,.069,j%3?'#3b773a':'#628937')
  }
  function screen(x,z,y=1.19,dark=false){
    box(x,y,z,.764,.502,.071,ink)
    box(x,y,z+.042,.72,.456,.017,dark?'#203042':'#3d5673','glass')
    box(x,y-.327,z,.085,.204,.094,ink)
    box(x,y-.417,z,.404,.029,.167,ink)
    box(x,y-.404,z+.289,.458,.022,.149,'#34393c')
    box(x+.294,y-.402,z+.269,.071,.027,.096,ink)
    if(!dark){
      box(x,y+.005,z+.059,.631,.357,.011,'#607c9e')
      box(x,y+.004,z+.066,.552,.265,.012,'#b7d6e0')
      for(let j=-1;j<=1;j++)box(x+.023*j,y+.076*j,z+.076,.359,.022,.006,'#7e9cb0')
    }
  }
  function swivel(x,z){
    tube(x,.252,z,.038,.446,ink,'metal')
    for(let k=-2;k<=2;k++){
      let dx=.287*Math.cos(k*1.257),dz=.287*Math.sin(k*1.257)
      rod(x,.197,z,x+dx,.088,z+dz,.024,ink)
      tube(x+dx,.066,z+dz,.046,.063,ink)
    }
    box(x,.479,z,.49,.081,.475,ink)
    box(x,.832,z+.196,.524,.649,.068,ink)
    box(x,.855,z+.197,.437,.492,.079,red)
    for(let k of [-1,1])box(x+k*.28,.674,z,.045,.069,.397,ink)
    w.hit(x,F+.57,z,.539,1.02,.51,0,false)
  }
  function desk(x,z,width,computer){
    wall(x,.394,z,width-.073,.76,.644,'#c0cfd1')
    box(x,.791,z,width,.058,.803,'#fffef6')
    for(let u of [-1,1])for(let y of [.23,.569]){
      box(x+u*width*.246,y,z+.331,width*.481,.304,.041,'#dce5e6')
      box(x+u*width*.246,y+.064,z+.366,.166,.029,.049,'#71848a','metal')
    }
    if(computer)screen(x-.19*s,z-.104,1.239,Math.abs(x)<1.6)
    for(let k=0;k<5;k++){
      box(x+s*width*.356,.838+k*.033,z+.133,.295,.033,.243,['#66a2ad','#efe0cf','#b98258','#fffdf8','#d3c4ef'][k],'plain',k*.061)
    }
  }
  // A straight aisle on the door axis leads to the two back desks.
  desk(.905*s,-4.904,1.705,true)
  desk(-1.029*s,-4.91,1.795,false)
  box(1.451*s,.899,-4.997,.219,.088,.223,ink)
  tube(1.451*s,1.059,-4.997,.039,.302,'#ffca4b','metal')
  w.cyl(1.451*s,F+1.229,-4.997,.141,.042,.195,'#efb746',18,'metal')
  w.ball(1.451*s,F+1.391,-4.997,.137,.136,.137,'#ffe277','metal')
  desk(-1.238*s,-2.498,1.432,false)
  swivel(-1.422*s,-1.685);swivel(-.799*s,-3.61)
  desk(2.636*s,-4.86,1.614,true);swivel(2.636*s,-3.769)
  desk(2.636*s,-1.938,1.566,true);swivel(2.636*s,-1.029)
  box(2.636*s,1.701,-5.351,1.637,.683,.046,'#8f9d95')
  for(let i=-2;i<=2;i++)box((2.636+.292*i)*s,1.733,-5.322,.227,.419,.024,i%2?'#f6eeee':'#e3f2ec')
  box(2.636*s,1.037,-2.283,1.584,.443,.041,'#b7d4e0')
  w.hit(2.636*s,F+1.057,-2.255,1.584,.412,.049)
  box(1.313*s,.461,-2.347,.371,.058,.434,oak,'oak')
  for(let u of [-1,1])for(let v of [-1,1])rod(1.313*s+u*.141,.03,-2.347+v*.167,1.313*s+u*.141,v>0?.852:.448,-2.347+v*.167,.021)
  box(1.313*s,.819,-2.169,.39,.214,.056,oak,'oak')
  w.hit(1.313*s,F+.438,-2.347,.393,.872,.428)
  for(let x of [-1.482,-1.341,-1.267])box(x*s,.833,-2.374,.246,.023,.309,'#fff9e6','plain',x-.126)
  tube(-1.793*s,.923,-2.447,.046,.2,'#74b3c0')
  for(let i=-2;i<3;i++)rod(-1.793*s,.92,-2.447,(-1.793+i*.021)*s,1.091,-2.447,.006,i%2?red:ink)
}

