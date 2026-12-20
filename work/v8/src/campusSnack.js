import * as T from 'three'

// Small hand-held props. Bake the key and rim light into each coloured
// surface so the labels are readable under both daylight and indoor lights.
function product(kind){
  const xyz=[],rgb=[],ix=[],tau=2*Math.PI,white=0xfff8e6,red=0xd74155,leaf=0x168460,gold=0xf8bc49
  function vertex(x,y,z,color,light=1){
    xyz.push(x,y,z)
    const c=new T.Color(color)
    rgb.push(c.r*light,c.g*light,c.b*light)
    return xyz.length/3-1
  }
  const quad=(a,b,c,d)=>ix.push(a,b,c,a,c,d)
  function rim(y,r,h,s,color,x=0,z=0){
    const first=xyz.length/3
    for(let i=0;i<=48;i++){
      const a=tau*i/48,u=Math.sin(a),v=Math.cos(a)
      const l=.54+.44*Math.max(0,v*.82-u*.57)+.21*Math.max(0,Math.cos(a+.63))**45
      const k=vertex(x+r*u,y,z+r*v,color,l*.92)
      vertex(x+s*u,h,z+s*v,color,l)
      if(k>first)quad(k-2,k,k+1,k-1)
    }
  }
  function oval(x,y,z,w,h,c,tilt=0){
    const k=vertex(x,y,z,c)
    for(let i=0;i<=32;i++){
      const u=w*Math.cos(tau*i/32),v=h*Math.sin(tau*i/32)
      const j=vertex(x+u*Math.cos(tilt)-v*Math.sin(tilt),y+v*Math.cos(tilt)+u*Math.sin(tilt),z,c)
      if(i)ix.push(k,j-1,j)
    }
  }
  function panel(x,y,z,w,h,c,r=.008){
    const k=vertex(x,y,z,c)
    for(let i=0;i<24;i++){
      const q=Math.floor(i/6),a=(q+i%6/5)*tau/4
      const j=vertex(x+(q===0||q===3?1:-1)*(w/2-r)+r*Math.cos(a),y+(q<2?1:-1)*(h/2-r)+r*Math.sin(a),z,c)
      ix.push(k,i?j-1:k+24,j)
    }
  }
  if(kind===1){
    rim(-.49,.26,-.45,.29,0xc3b7ad);rim(-.45,.29,.38,.372,white)
    rim(-.408,.296,-.316,.306,red);rim(.26,.366,.39,.38,red)
    rim(.39,.405,.426,.405,0xffdaca);rim(.426,.409,.45,.409,red)
    rim(.45,.409,.451,0,0xe34f62);rim(.452,.307,.453,0,white)
    oval(0,-.022,.349,.176,.185,red)
    oval(-.045,-.032,.352,.045,.075,white,.45);oval(.045,-.007,.352,.045,.075,white,-.45)
    oval(.033,.18,.361,.077,.033,leaf,.42)
    for(let i=-1;i<=1;i++)oval(i*.05,-.245,.326,.012,.012,red)
  }else if(kind===2){
    rim(-.5,.157,-.455,.199,0xdb6916);rim(-.455,.199,.208,.199,0xffa320)
    rim(.208,.199,.326,.106,0xffb737);rim(.326,.106,.40,.106,0xffc55a)
    rim(.373,.117,.39,.117,white);rim(.40,.121,.497,.121,leaf);rim(.497,.121,.5,0,0x5ec98a)
    rim(-.314,.201,.145,.201,0xffef98);rim(-.315,.203,-.282,.203,0xec6014)
    oval(0,-.081,.204,.123,.123,white);oval(0,-.081,.206,.103,.103,0xf87b15)
    for(let i=0;i<3;i++)oval(0,-.081,.208,.1,.006,white,i*tau/6)
    oval(.032,.058,.209,.067,.025,leaf,.46)
  }else if(kind===3){
    rim(-.344,.577,-.319,.619,0xab7857);rim(-.319,.619,-.31,0,white)
    const corners=[[-.49,.23],[.36,.35],[.35,-.38]]
    let y=-.302
    for(const [h,c] of [[.075,0xaa5725],[.116,0xffc166],[.062,white],[.146,0xfac368],[.064,0xfff3cd]]){
      const k=xyz.length/3
      for(const [x,z] of corners){vertex(x,y,z,c,.74);vertex(x,y+h,z,c)}
      for(let i=0;i<3;i++){const a=k+2*i,b=k+(2*i+2)%6;quad(a,b,b+1,a+1)}
      ix.push(k+1,k+3,k+5);y+=h
    }
    rim(y,.145,y+.105,.095,white,.1);rim(y+.105,.095,y+.11,0,white,.1)
    rim(y+.073,.08,y+.18,.115,red,.10);rim(y+.18,.115,y+.252,.027,red,.10)
    oval(.16,y+.26,.025,.077,.03,leaf,.38)
  }else{
    panel(0,0,0,1.45,.91,0x114b45,.07);panel(0,.022,.022,1.45,.91,0x167263,.07)
    panel(0,.318,.024,1.45,.046,gold);panel(0,-.29,.024,1.45,.064,0x064d4c)
    panel(-.42,.012,.026,.31,.233,0xffcd67,.042)
    for(const x of [-.47,-.37])panel(x,.012,.028,.011,.216,0x98683a,.004)
    for(const y of [-.034,.057])panel(-.42,y,.03,.305,.011,0x98683a,.004)
    oval(.423,.052,.032,.147,.147,white)
    oval(.389,.038,.034,.034,.068,leaf,.48);oval(.464,.067,.034,.037,.075,leaf,-.58)
    for(let i=0;i<4;i++)panel(i*.204-.5,-.192,.032,.159,.026,white)
  }
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  mesh.setAttribute('color',new T.Float32BufferAttribute(rgb,3));mesh.setIndex(ix)
  return mesh
}

export function campusSnack(cam){
  const models=[]
  let obj
  return (kind,t,eating=false)=>{
    if(!kind||t<=0||t>=1){if(obj)obj.visible=false;return}
    if(!models[kind])models[kind]=product(kind)
    if(!obj){
      obj=new T.Mesh(models[kind],new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,fog:false}))
      obj.renderOrder=999;obj.material.forceSinglePass=true;cam.add(obj)
    }
    const fade=T.MathUtils.smoothstep(Math.min(t,1-t),0,.17)
    const lift=eating?Math.sin(Math.PI*t)**3:0
    const d=cam.near*1.42,h=2*d*Math.tan(cam.fov*Math.PI/360)/cam.zoom
    obj.visible=true;obj.geometry=models[kind];obj.material.opacity=fade
    obj.position.set(h*cam.aspect*(-.105+.034*lift),h*(-.218-.195*(1-fade)+.09*lift),-d)
    obj.scale.setScalar(h*(kind===4?.218:.247)*(1+.16*lift))
    obj.rotation.set(.098+.23*lift,.18+.15*Math.sin(5*t),.09+.26*(1-fade))
  }
}
