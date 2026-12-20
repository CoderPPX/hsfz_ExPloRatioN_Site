import * as T from 'three'
// Four rings keep a flat top and a soft rolled edge without a subdivided box.
const cache=new Map()
export function panel(w,x,y,z,W,H,D,col,r,mat='oak',vertical=false){
 const id=[W,H,D,r].join('/')
 if(!cache.has(id)){
   const p=[],n=[],ix=[],b=.007,h=H*.5
   for(const [yy,bevel,dy,k] of [[-h,b,-1,0],[-h+b,0,-.24,1],[h-b,0,.24,1],[h,b,1,0]]){
     for(let i=0;i<4;i++)for(let j=0;j<3;j++){
       let t=(i+j*.5)*Math.PI/2,c=Math.cos(t),s=Math.sin(t)
       p.push((i===0||i===3?1:-1)*(W*.5-r)+(r-bevel)*c,yy,(i<2?1:-1)*(D*.5-r)+(r-bevel)*s)
       n.push(c*k,dy,s*k)
     }
   }
   for(let i=0;i<12;i++){
     let j=(i+1)%12
     for(let a=0;a<36;a+=12)ix.push(i+a,i+a+12,j+a,j+a,i+a+12,j+a+12)
     if(i>0&&i<11)ix.push(0,i,j,36,36+j,36+i)
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setIndex(ix)
   g.userData.alongZ=D>W
   cache.set(id,g)
 }
 w.add(cache.get(id),x,y,z,1,1,1,col,0,mat,vertical?new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-Math.PI/2):null)
}
