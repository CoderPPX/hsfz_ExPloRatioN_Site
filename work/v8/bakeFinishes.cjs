// Offline texture compiler for the self-contained WebGL build.
// node bakeFinishes.cjs [source-directory]. CC0 source sets from Poly Haven,
// https://polyhaven.com/a/<id>. The derived files are included in webSurfaces.
const fs=require('node:fs'),cp=require('node:child_process'),path=require('node:path')
process.chdir(__dirname)
const source=process.argv[2]||'pbrQa'
const clamp=v=>Math.max(0,Math.min(255,Math.round(v)))
function run(args,input){
  const cmd=cp.spawnSync('ffmpeg',['-loglevel','error',...args],{input,maxBuffer:16000000,windowsHide:true})
  if(cmd.status!==0)throw Error(cmd.error||String(cmd.stderr))
  return cmd.stdout
}
function raster(id,part,size){
  const p=path.join(source,id+'_'+part+'.jpg')
  if(!fs.existsSync(p)){
    const url='https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/'+id+'/'+id+'_'+part+'_1k.jpg'
    cp.execFileSync('curl',['-fSL','--retry','2',url,'-o',p],{windowsHide:true})
  }
  return run(['-i',p,'-vf','scale='+size+':'+size+':flags=lanczos','-pix_fmt','rgb24','-f','rawvideo','-'])
}
function emit(name,pix,size,q){
  run(['-f','rawvideo','-pixel_format','rgb24','-s',size+'x'+size,'-i','-','-vcodec','libwebp','-quality',String(q),'-compression_level','5','-frames:v','1','-y','webSurfaces/'+name+'.webp'],pix)
}
// Base colour is neutralised around the measured mean of each scan.
// Vertex colours supply the actual campus paint and wood stain. Bake occlusion
// into the microstructure only. Pack tangent XY + perceptual roughness in RGB.
function bake(name,id,size,base,contrast,chroma,normalScale,roughness,variation){
  const d=raster(id,'diff',size),n=raster(id,'nor_gl',size),arm=raster(id,'arm',size)
  const mean=[0,0,0,0,0,0]
  for(let i=0;i<d.length;i+=3){
    for(let j=0;j<3;j++)mean[j]+=d[i+j]
    mean[3]+=arm[i];mean[4]+=arm[i+1];mean[5]+=Math.pow(.24*d[i]+.66*d[i+1]+.1*d[i+2],2)
  }
  for(let j=0;j<6;j++)mean[j]/=size*size
  const grey=mean[0]*.24+mean[1]*.66+mean[2]*.1
  const stdev=Math.sqrt(Math.max(1,mean[5]-grey*grey))
  console.log(name,'mean',Math.round(grey),'sigma',stdev.toFixed(1))
  for(let i=0;i<d.length;i+=3){
    const l=(d[i]*.24+d[i+1]*.66+d[i+2]*.1-grey)
    const density=Math.tanh(.45*l/stdev)*2.26
    const shade=base+contrast*density+(arm[i]-mean[3])*.28
    for(let j=0;j<3;j++)d[i+j]=clamp(shade+(d[i+j]-mean[j]-l)*chroma)
    const xy=(j)=>clamp(127.5+(n[i+j]-127.5)*normalScale)
    n[i]=xy(0);n[i+1]=xy(1)
    n[i+2]=clamp(255*roughness+(arm[i+1]-mean[4])*variation-6*density)
  }
  emit(name,d,size,88);emit(name+'NR',n,size,92)
}
bake('oak','oak_veneer_01',1024,229,17,1.25,3.4,.34,.91)
bake('wood','wood_table_001',768,221,19,1.2,4.2,.41,1.36)
bake('track','clean_asphalt',768,221,17,1,1.12,.83,.9)
bake('stone','granite_tile',1024,224,21,1.4,1.2,.61,.85)
bake('grass','grass_ground',1024,212,26,2,1.35,.9,.62)
bake('plaster','plastered_wall_05',768,236,10,.66,1.6,.77,.6)
bake('patina','concrete_floor_02',768,185,36,.68,2,.74,.8)