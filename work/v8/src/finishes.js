import * as T from 'three'
import {finish,install,relief} from './surfaceLibrary.js'

// Repeat lengths are in metres. Locally generated tile and aggregate
// maps. Each finish gets its own random sequence so changes to one surface
// do not move furniture, planting or patterns on other parts of the campus.
export function finishes(materials){
  const scales={}
  let state
  const r=()=> (state=Math.imul(state,1664525)+1013904223>>>0)/4294967296
  const {min,max,sin,cos,abs,PI}=Math, tau=PI*2
  const clamp=x=>min(1,max(0,x))
  function surface(name,size,scale,rough,metal,paint){
    state=105713
    for(const letter of name)state=Math.imul(state^letter.charCodeAt(0),16777619)
    const el=document.createElement('canvas');el.width=el.height=size
    const c=el.getContext('2d',{willReadFrequently:true})
    const detail=paint(c,size)
    const map=new T.CanvasTexture(el)
    map.name=name+' · albedo'
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
    materials[name]=finish(name,map,rough,metal,detail||null,1)
    scales[name]=scale
  }
  // Tileable multi-band noise. Interpolate at texel centres, including the
  // half-pixel gap across the first and last texels of a repeated image.
  function band(n,w,h=w){
    const data=new Float32Array(n*n),row=w+1
    const grid=new Float32Array(row*(h+1))
    for(let y=0;y<h;y++){
      for(let x=0;x<w;x++)grid[y*row+x]=2*r()-1
      grid[y*row+w]=grid[y*row]
    }
    grid.set(grid.subarray(0,row),h*row)
    const indices=new Uint16Array(n),weights=new Float32Array(n)
    for(let x=0;x<n;x++){
      const u=(x+.5)*w/n,i=u|0,t=u-i
      indices[x]=i;weights[x]=t*t*(3-2*t)
    }
    for(let y=0;y<n;y++){
      const v=(y+.5)*h/n,j=v|0,t=v-j,s=t*t*(3-2*t)
      for(let x=0;x<n;x++){
        const a=j*row+indices[x],b=a+row,q=weights[x]
        const lo=grid[a]+(grid[a+1]-grid[a])*q,hi=grid[b]+(grid[b+1]-grid[b])*q
        data[y*n+x]=lo+s*(hi-lo)
      }
    }
    return data
  }
  function grain(c,n,noise){
    const p=c.getImageData(0,0,n,n),v=band(n,39),w=band(n,155)
    for(let i=0;i<v.length;i++){
      const q=(r()-.5+.26*v[i]+.18*w[i])*noise
      for(let j=0;j<3;j++)p.data[4*i+j]+=q
    }
    c.putImageData(p,0,0)
  }
  // Distant faces stay clean; up close there is grout, a rolled glaze
  // edge and small differences in the firing colour of each individual tile.
  function tiles(name,scale,nx,ny,halfGap,depth,gloss,flags=''){
    surface(name,512,scale,1,0,(c,n)=>{
      const height=new Float32Array(n*n),roughness=new Float32Array(n*n)
      const p=c.createImageData(n,n),d=p.data
      const polished=flags==='floor'
      const value=band(n,4),mottle=band(n,18),vein=band(n,53),fine=band(n,158)
      const tints=Float32Array.from({length:nx*ny},r)
      for(let y=0,i=0;y<n;y++){
        const fy=(y+.5)/n*ny,j=fy|0,gy=fy-j,h=n/ny
        for(let x=0;x<n;x++,i++){
          const fx=(x+.5)/n*nx,k=fx|0,gx=fx-k,w=n/nx
          const a=min(gy,1-gy)*h,b=min(gx,1-gx)*w
          const edge=min(a,b)+.15*fine[i]
          const u=clamp(halfGap+.5-edge),side=a<b?gy:gx
          const bevel=clamp(1-abs(edge-halfGap-.8)/.97)*(side<.5?1:-1)
          const tint=tints[k+nx*j]-.5,grain=r()-.5
          const v=value[i]*.7+mottle[i]*.55+vein[i]*.33+fine[i]*.22
          let level=245+tint*14+v*5+grain*6+bevel*10
          if(polished){
            const pore=max(0,.13-abs(value[i]+.23*mottle[i]+.076*vein[i]))
            level=244+tint*18+v*8+grain*10-51*pore+bevel*10
          }
          const grout=235-depth+grain*31+v*14
          const f=level+(grout-level)*u
          const warm=tint*6+1.2*mottle[i]+u*4
          const slope=clamp((edge-halfGap+.48)/1.63)
          height[i]=(polished?.75:1.13)*slope*slope*(3-2*slope)+.021*fine[i]+.052*v+.056*grain*u
          roughness[i]=gloss+.084*tint+.071*v+.052*grain+.51*u
          d[4*i]=f+warm;d[4*i+1]=f;d[4*i+2]=f-warm;d[4*i+3]=255
        }
      }
      c.putImageData(p,0,0)
      return relief(name,n,height,roughness)
    })
  }
  tiles('tiles',1.8,4,12,.85,73,.49)
  tiles('mosaic',.88,16,16,.94,79,.36)
  tiles('ceramic',1.32,24,8,.94,88,.35)
  tiles('reeds',1.54,22,6,.97,91,.41)
  tiles('floor',2.4,4,4,.76,72,.26,'floor')

  surface('granite',512,1.5,.47,0,(c,n)=>{
    const p=c.createImageData(n,n),d=p.data
    const stone=band(n,6),quartz=band(n,32),fleck=band(n,115),mica=band(n,320)
    for(let i=0;i<n*n;i++){
      const grain=10*stone[i]+14*quartz[i]+18*fleck[i]+18*mica[i]+36*(r()-.5)
      const mineral=clamp((mica[i]+.42*fleck[i]+.21*quartz[i]-.53)*4)
      const f=232+grain-114*mineral
      const warm=9*fleck[i]+4*quartz[i]
      d[4*i]=f+warm;d[4*i+1]=f;d[4*i+2]=f-warm;d[4*i+3]=255
    }
    c.putImageData(p,0,0)
  })

  surface('brushed',512,2.55,.32,1,(c,n)=>{
    const p=c.createImageData(n,n),d=p.data
    const surface=band(n,3,4),streak=band(n,370,5),hair=band(n,466,34)
    for(let y=0,i=0;y<n;y++){
      const v=tau*(y+.5)/n
      const haze=9*sin(2*v+.52)+6*sin(4*v)+5*cos(7*v)
      for(let x=0;x<n;x++,i++){
        const w=3*sin(v)+3*surface[i]
        const f=230+haze+10*surface[i]+12*streak[i]+14*hair[i]+12*(r()-.5)
        d[4*i]=f+w;d[4*i+1]=f;d[4*i+2]=f-w;d[4*i+3]=255
      }
    }
    c.putImageData(p,0,0)
  })
  surface('runner',512,2.65,.38,0,(c,n)=>{
    const p=c.createImageData(n,n),d=p.data
    const patch=band(n,8,5),grain=band(n,57,29),chip=band(n,273,154)
    for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i++){
      const wear=chip[i]+.34*grain[i]
      const seam=min(x,n-1-x,y,n-1-y)<1?16:0
      const q=242+7*patch[i]+5*grain[i]+9*wear-36*clamp(-wear*4-2.55)+19*(r()-.5)-seam
      d[4*i]=q-2;d[4*i+1]=q;d[4*i+2]=q;d[4*i+3]=255
    }
    c.putImageData(p,0,0)
  })
  surface('terrazzo',1024,5,.30,0,(c,n)=>{
    c.fillStyle='#eeeae1';c.fillRect(0,0,n,n)
    c.lineWidth=1.6;c.strokeStyle='#837766'
    for(let i=0;i<=2;i++)for(let j=0;j<=2;j++){
      c.save();c.translate(i*512,j*512)
      if((i+j)%2===0){
        c.fillStyle='#918f80';c.beginPath();c.arc(0,0,206,0,Math.PI*2);c.fill();c.stroke()
      }else{
        c.fillStyle='#c6aea1'
        for(let k=0;k<4;k++){
          c.beginPath();c.moveTo(0,0);c.lineTo(0,108);c.bezierCurveTo(0,215,95,249,198,185)
          c.bezierCurveTo(237,86,207,0,112,0);c.closePath();c.fill();c.stroke();c.rotate(Math.PI/2)
        }
      }
      c.restore()
    }
    c.fillStyle='#dab989'
    for(let x of [0,n]){c.fillRect(x-52,0,104,n);c.strokeRect(x-52,0,104,n)}
    c.fillRect(0,458,n,108);c.strokeRect(0,458,n,108)
    c.strokeStyle='#6c615e99';c.lineWidth=1.4
    for(let x=0;x<n;x+=512)for(let z=0;z<n;z+=512)c.strokeRect(x,z,512,512)
    const chips=['#57382d9a','#59432d66','#443531ba','#f8f6de9d','#fffffbaa','#fffdf4ac','#53605572','#d6a25e80']
    for(let i=0;i<124000;i++){
      let x=r()*n,y=r()*n,k=.44+1.95*r()**3
      c.fillStyle=chips[Math.floor(r()*chips.length)]
      c.beginPath();c.moveTo(x,y);c.lineTo(x+k*1.3,y+r()*k);c.lineTo(x+k*.6,y+k*1.5);c.lineTo(x-.38*k,y+k);c.fill()
    }
    grain(c,n,19)
  })
  install(materials,scales)
  return scales
}
