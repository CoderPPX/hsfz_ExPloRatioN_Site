// Offline reflection captures. The atlas is one mipmapped texture at runtime.
// The twelve cells are local to the campus, not stock skies or street photos.
const {chromium}=require('playwright-core'),fs=require('node:fs'),{pathToFileURL}=require('node:url'),path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const pg=await browser.newPage({viewport:{width:640,height:360}})
 pg.on('pageerror',e=>console.log(e.message))
 pg.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,800))})
 pg.setDefaultTimeout(180000)
 await pg.goto(pathToFileURL(path.resolve(process.argv[2]==='original'?'pbrQa/original.html':'../../outputs/校园复原版/聚清漫游.html')).href+'#test')
 await pg.waitForFunction(()=>window.dev&&document.getElementById('cover').hidden)
 await pg.waitForTimeout(1200)
 const result=await pg.evaluate(()=>{
  const {renderer,T,scene,model,visit,weather,p,localLight,lightField}=dev
  const N=512,atlas=document.createElement('canvas');atlas.width=N*4;atlas.height=N*3
  const ctx=atlas.getContext('2d')
  // Disable moving people, effects and pointers. Preserve sky and lights.
  for(const child of scene.children)if(!child.isLight&&child!==model&&!(child.isMesh&&child.geometry?.parameters?.radius===484))child.visible=false
  if(lightField?.reflection)lightField.reflection.value=0
  const faces=new T.WebGLCubeRenderTarget(256)
  const probe=new T.CubeCamera(.05,525,faces)
  const oct=new T.ShaderMaterial({uniforms:{env:{value:faces.texture}},
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 st;uniform samplerCube env;
      void main(){
        vec2 v=(st-.5)*2./.94;
        vec3 ray=vec3(v.x,1.-abs(v.x)-abs(v.y),v.y);
        if(ray.y<0.)ray.xz=(1.-abs(ray.zx))*sign(ray.xz);
        vec3 c=textureCube(env,normalize(ray)).rgb;
        gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.);
      }`})
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),oct),camera=new T.OrthographicCamera(-1,1,1,-1,.01,4)
  camera.position.z=1
  const rgba=new Uint8Array(N*N*4),target=new T.WebGLRenderTarget(N,N)
  const cells=[[0,4,2,0],[34,17.93,4,4],[39.45,17.96,9.4,17],[28.35,1.62,32.8,7],
               [54,3.2,6,151],[0,2,-115,15],[13.3,5.78,-48.1,20],[0,1.8,-46,18],
               [0,3.5,63,14],[null,null,null,155],[null,null,null,35],[null,null,null,10]]
  for(let i=0;i<cells.length;i++){
    const [x,y,z,v]=cells[i]
    visit(v);weather(0)
    probe.position.set(x??p.x,y??(p.y+1.6),z??p.z)
    localLight.position.copy(probe.position)
    renderer.shadowMap.needsUpdate=true
    probe.update(renderer,scene)
    renderer.setRenderTarget(target);renderer.render(quad,camera)
    renderer.readRenderTargetPixels(target,0,0,N,N,rgba)
    const pixels=new ImageData(new Uint8ClampedArray(rgba),N,N)
    ctx.putImageData(pixels,(i%4)*N,(i>>2)*N)
    renderer.setRenderTarget(null)
  }
  return atlas.toDataURL('image/webp',.925).split(',')[1]
 })
 fs.writeFileSync('webSurfaces/places.webp',Buffer.from(result,'base64'))
 console.log('Captured 12 campus probes')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})