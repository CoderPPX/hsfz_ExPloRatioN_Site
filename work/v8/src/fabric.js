import * as T from 'three'

// Two linear, mipmapped textures shared by the player and all crowd LODs.
// Coordinates are in metres in the unposed garment so folds follow a bent
// elbow. The channels describe slopes and fibre contrast, not baked light.
let maps
export function fabricMaps(){
  if(maps)return maps
  const N=256,size=N*N,mask=N-1,tau=Math.PI*2
  const {abs,sin,cos,exp,round,min,max}=Math
  let state=7421953
  const noise=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/2147483648-1)
  const pack=x=>round(127.5+127.5*min(1,max(-1,x)))
  const wrap=(x,y)=>(y&mask)*N+(x&mask)
  const folds=new Float32Array(size),knit=new Float32Array(size)
  const thread=Float32Array.from({length:N},noise)
  // Each crease has a pulled edge and a shallower valley, tapering to
  // nothing at the ends. Wrap the support through all four boundaries.
  for(let i=0;i<94;i++){
    const x0=127+127*noise(),y0=127+127*noise()
    const len=21+12*noise(),width=2.9+1.5*noise(),bulge=2.8*noise()
    const angle=(i%3===0?1.57:0)+.72*noise()
    const c=cos(angle),s=sin(angle),height=(.21+.095*noise())*width
    const w=Math.ceil(len*abs(c)+abs(s)*(width*4+3)),h=Math.ceil(len*abs(s)+abs(c)*(width*4+3))
    for(let y=-h;y<=h;y++)for(let x=-w;x<=w;x++){
      const a=(x*c+y*s)/len
      if(abs(a)>=1)continue
      const t=1-a*a,b=(-x*s+y*c-bulge*t)/(width*(.55+.45*t))
      folds[wrap(round(x0)+x,round(y0)+y)]+=height*t*t*(exp(-b*b)-.78*exp(-.86*(b-1.24)**2))
    }
  }
  const detail=new Uint8Array(4*size),cloth=new Uint8Array(4*size)
  for(let y=0,i=0;y<N;y++)for(let x=0;x<N;x++,i++){
    const u=x*tau/N,v=y*tau/N
    const h=cos(32*u+.27*sin(v*32)),k=cos(32*v+.22*sin(u*32))
    const over=sin(16*(u+v)+.4),stitch=(h-k)*over*.48+(h+k)*.25
    knit[i]=stitch+.105*noise()
    detail[i*4+2]=pack(stitch*.79+.24*noise())
    const axis=x+N+1.3*sin(v*2)+.5*sin(v*3),f=axis%1
    detail[i*4+3]=pack(.18*noise()+.82*((1-f)*thread[axis&mask]+f*thread[(axis+1)&mask]))
    cloth[i*4+2]=pack(folds[i]*.9+.13*noise())
    cloth[i*4+3]=pack(noise())
  }
  function normals(heights,data,scale){
    for(let y=0,i=0;y<N;y++)for(let x=0;x<N;x++,i++){
      data[4*i]=pack((heights[wrap(x-1,y)]-heights[wrap(x+1,y)])*scale)
      data[4*i+1]=pack((heights[wrap(x,y-1)]-heights[wrap(x,y+1)])*scale)
    }
  }
  normals(folds,cloth,2.1);normals(knit,detail,.82)
  function tex(data,name){
    const t=new T.DataTexture(data,N,N)
    t.name=name;t.wrapT=t.wrapS=T.RepeatWrapping
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
    t.generateMipmaps=true;t.needsUpdate=true
    return {value:t}
  }
  maps={stitches:tex(detail,'布纹与发丝'),tailoring:tex(cloth,'褶皱与微表面')}
  return maps
}

// cut.xy is the pattern piece. cut.z sets local tension, cut.w is the
// signed distance from a stitched seam, or 1 on unstitched panels.
export const fabricShader=`
uniform sampler2D tailoring,stitches;
struct Garment {vec2 slope; float tint; float tooth;};
Garment fabric(vec4 cut, float kind){
  bool rib=kind>7.5 && kind<8.5,nylon=kind>10.5;
  vec2 uv=cut.xy;
  vec4 pleat=texture2D(tailoring,uv*2.62)*2.-1.;
  vec4 detail=texture2D(stitches,uv*(rib?vec2(9.,4.):nylon?vec2(21.):vec2(15.)))*2.-1.;
  float tension=cut.z;
  float threadWidth=max(.00036,fwidth(cut.w));
  float fold=1.-smoothstep(.0004,.0033+threadWidth,abs(cut.w));
  float line=1.-smoothstep(.00032,.00072+threadWidth,abs(cut.w-.004));
  float hem=(.23*fold+.16*line*(.66+.34*detail.b))*(1.-smoothstep(.002,.010,threadWidth));
  Garment g;
  g.slope=pleat.rg*(.23*tension)+detail.rg*(nylon?.069:.16);
  g.tint=1.+pleat.b*(.205*tension)+detail.b*(nylon?.098:.195)-hem;
  g.tooth=detail.b*.084+pleat.b*(.09*tension);
  return g;
}
vec3 fabricNormal(vec3 n,vec3 down,vec2 slope){
  vec3 across=cross(n,down);
  vec3 perturbed=n+across*slope.x+cross(n,across)*slope.y;
  return perturbed*inversesqrt(max(1.e-8,dot(perturbed,perturbed)));
}
`
