import * as T from 'three'
import {relief} from './surfaceLibrary.js'

const {sin,cos,PI,min,max}=Math,tau=PI*2
const rng=s=>()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296)

function repeat(c,name){
 const map=new T.CanvasTexture(c.canvas)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.name=name
 return map
}

// Asymmetrical leaf halves, veins emerging from the midrib and a lighter
// rim at the tip. Keep the pigment largely neutral for vertex tinting.
export function leaflet(c,x,y,ang,len,width,tone,shade=0){
 c.save()
 c.translate(x,y);c.rotate(ang);c.scale(len,len*width)
 const ink=v=>'rgb('+Math.round(v+shade)+','+Math.round(v)+','+Math.round(v-1.65*shade)+')'
 c.beginPath()
 c.moveTo(0,0);c.bezierCurveTo(.23,-.54,.61,-.43,1,-.06)
 c.bezierCurveTo(.64,.32,.21,.6,0,0)
 c.fillStyle=ink(.79*tone);c.fill()
 c.beginPath()
 c.moveTo(0,0);c.bezierCurveTo(.23,-.54,.61,-.43,1,-.06)
 c.quadraticCurveTo(.37,-.108,0,0)
 c.fillStyle=ink(tone);c.fill()
 if(len>10){
   c.beginPath();c.moveTo(.02,0);c.quadraticCurveTo(.37,-.108,.94,-.058)
   c.lineWidth=.052;c.strokeStyle=ink(tone+24);c.stroke()
   if(len>18){
    c.beginPath()
    for(let i=1;i<5;i++){
     const u=.145*i
     c.moveTo(u,-.043);c.lineTo(u+.16,.198-.135*u)
     c.moveTo(u,-.057);c.lineTo(u+.146,-.258+.104*u)
    }
    c.strokeStyle=ink(tone+7);c.lineWidth=.016;c.stroke()
   }
 }
 c.restore()
}

// Clipped hedges. Several generations of leaves overlap and occlude the
// stems below them. Paint across boundaries to keep close-ups tileable.
export function hedgeTexture(w){
 const rand=rng(51035),canvas=document.createElement('canvas')
 const n=canvas.width=canvas.height=512
 const c=canvas.getContext('2d')
 c.fillStyle='#69675d';c.fillRect(0,0,n,n)
 for(let k=0;k<710;k++){
   const u=rand()*n,v=rand()*n,a=rand()*tau,count=7
   const d=12+rand()*12,s=rand()*29+97+80*Math.sqrt(k/710)
   for(let j=0;j<count;j++){
     const ang=a+j*2.4,len=d*(.7+.47*rand()),tone=s-34+rand()*85
     const x=u+cos(ang)*j*1.33,y=v+sin(ang)*j*1.33
     const tint=rand()*12-4
     for(const X of [x,x+(x<256?n:-n)])for(const Y of [y,y+(y<256?n:-n)]){
       if(X<-30||Y<-30||X>n+30||Y>n+30)continue
       c.fillStyle='#15150b66'
       c.beginPath()
       c.ellipse(X+.47*len*cos(ang),Y+2+.47*len*sin(ang),len*.53,len*.239,ang,0,tau)
       c.fill()
       leaflet(c,X,Y,ang,len,.59,tone,tint)
     }
   }
 }
 const img=c.getImageData(0,0,n,n).data
 const heights=new Float32Array(n*n),roughs=new Float32Array(n*n)
 for(let i=0;i<n*n;i++){
   const lum=(img[4*i]*.299+img[4*i+1]*.587+img[4*i+2]*.114)/255
   heights[i]=lum*1.65
   roughs[i]=.92-.20*min(1,max(0,lum-.18))
 }
 const map=repeat(c,'hedge · clipped leaves')
 const normalMap=relief('hedge',n,heights,roughs)
 w.materials.hedge=new T.MeshStandardMaterial({name:'hedge',map,normalMap,
   normalScale:new T.Vector2(.95,.95),roughness:.92,metalness:0,vertexColors:true})
 w.scales.hedge=1.33
}

// Noise periods are integers in both axes. Cork plates curve round the
// trunk, with split ridges running along the limb and cooler lichen flecks.
let cachedBarkMaps=null
export function barkMaps(){
 if(cachedBarkMaps)return cachedBarkMaps
 const rand=rng(155780),canvas=document.createElement('canvas')
 const n=canvas.width=canvas.height=512
 const c=canvas.getContext('2d'),pixels=c.createImageData(n,n),data=pixels.data
 const heights=new Float32Array(n*n),roughs=new Float32Array(n*n)
 const grid=Float32Array.from({length:512*512},()=>rand()*2-1)
 const smooth=t=>t*t*(3-2*t)
 function noise(x,y,w,h){
   const X=x*w+w,Y=y*h+h,i=X|0,j=Y|0
   const a=i%w,b=(i+1)%w,q=(j%h)*512,k=((j+1)%h)*512
   const u=smooth(X-i),v=smooth(Y-j)
   return (grid[q+a]*(1-u)+grid[q+b]*u)*(1-v)+(grid[k+a]*(1-u)+grid[k+b]*u)*v
 }
 for(let y=0,i=0,px=0;y<n;y++)for(let x=0;x<n;x++,i+=4,px++){
   const u=(x+.5)/n,v=(y+.5)/n
   const warp=u+.014*noise(u,v,8,6)+.0053*noise(u,v,24,29)+.002*noise(u,v,99,83)
   const patch=noise(u,v,7,8),ripple=noise(warp,v,52,17),split=noise(warp,v,128,25)
   const grain=noise(warp,v,248,113),fleck=noise(u,v,162,185)
   const fissure=min(1,max(0,1-7*Math.abs(ripple-.18*split)))
   const lichen=min(1,max(0,4.5*(patch+.37*noise(u,v,35,51)+.23*fleck-.73)))
   const tint=patch*8+9*grain
   const value=197+patch*19+32*ripple+29*split+31*grain+15*fleck+33*(rand()-.5)-83*fissure+34*lichen
   data[i]=value+4+tint-14*lichen
   data[i+1]=value+11*lichen
   data[i+2]=value-7-tint-5*lichen;data[i+3]=255
   heights[px]=(ripple*.9+split*.65+grain*.45-fissure*1.85)*1.6
   roughs[px]=min(.97,max(.58,.84-.14*lichen+.12*fissure))
 }
 c.putImageData(pixels,0,0)
 cachedBarkMaps={map:repeat(c,'bark · ridges and cork'),normalMap:relief('bark',n,heights,roughs)}
 return cachedBarkMaps
}
export function barkTexture(){return barkMaps().map}

// Keep a shared profile for each taper. The buttress is restricted to trunks
// at ground level. Bent growth rings avoid the look of a perfectly round pipe.
const stems=new Map()
export function stemProfile(r,tip,segments,base){
 const ratio=Math.round(tip/r*10)*.1,rows=base?5:r>.104&&segments>=7?3:1
 const key=ratio+' '+segments+' '+rows
 if(stems.has(key))return stems.get(key)
 const g=new T.CylinderGeometry(ratio,1,1,segments,rows,true)
 if(rows>1){
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const y=p.getY(i),t=y+.5,a=tau*(i%(segments+1))/segments
   const buttress=base?.25*(1-t)**4*(1+cos(5*a)):0
   const scale=1+.063*cos(3*a+4*t)+.046*sin(7*a-3*t)+buttress
   p.setXYZ(i,p.getX(i)*scale+.136*sin(t*PI),y,p.getZ(i)*scale+.082*sin(t*tau))
  }
  g.computeVertexNormals()
  const N=g.attributes.normal,v=new T.Vector3(),u=new T.Vector3()
  for(let i=0;i<=rows;i++){
   const a=i*(segments+1),b=a+segments
   v.fromBufferAttribute(N,a).add(u.fromBufferAttribute(N,b)).normalize()
   N.setXYZ(a,v.x,v.y,v.z);N.setXYZ(b,v.x,v.y,v.z)
  }
 }
 stems.set(key,g)
 return g
}
