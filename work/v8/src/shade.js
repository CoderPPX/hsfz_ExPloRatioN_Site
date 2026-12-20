import * as T from 'three'
// Contact shadows generated from the existing depth buffer. One colour pass and
// one fullscreen triangle, no geometry replay. Direct rendering remains optional.
export function pipeline(renderer){
  const buffer=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),samples:Math.min(renderer.capabilities.maxSamples,2)})
  // sRGB storage preserves gradations on dark paint and steel. Texture reads
  // are linear again before the depth-aware resolve and display transform.
  buffer.texture.colorSpace=T.SRGBColorSpace
  const scene=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const cameraMatrix=new T.Matrix4()
  const dims=new T.Vector2(),lens=new T.Vector2(),clip=new T.Vector2()
  const shader=new T.ShaderMaterial({
    uniforms:{cameraFrame:{value:cameraMatrix},picture:{value:buffer.texture},depth:{value:buffer.depthTexture},dims:{value:dims},lens:{value:lens},clip:{value:clip}},
    vertexShader:`varying vec2 pos;
      void main(){pos=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
    varying vec2 pos;
    uniform mat4 cameraFrame;
    uniform vec2 dims,lens,clip;
    uniform sampler2D picture,depth;
    vec3 reconstruct(vec2 q){
      float z=clip.x/(clip.y-textureLod(depth,q,0.).r);
      return vec3((2.*q-1.)*lens,-1.)*z;
    }
    float occlusion(){
      vec3 p=reconstruct(pos);
      vec3 n=normalize(cross(dFdx(p),dFdy(p)));
      if(p.z< -148.||!(n.z>-.9))return 0.;
      float seed=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      float rad=clamp(-.046*p.z,.29,2.6);
      float size=min(.087,-.5*rad/(lens.y*p.z))*dims.y;
      float total=0.;
      vec2 dir=vec2(cos(seed*6.28),sin(seed*6.28));
      for(int i=0;i<14;i++){
        dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
        float stepSize=(float(i)+.64+seed)*.068;
        vec3 v=reconstruct(pos+round(dir*(1.65+size*stepSize*stepSize))/dims)-p;
        float l=max(length(v),.00001);
        total+=max(0.,dot(n,v)/l-.084)*(1.-smoothstep(rad*.05,rad*1.22,l));
      }
      return min(.59,total*.152);
    }
    void main(){
      vec3 col=texture2D(picture,pos).rgb;
      // Subpixel resolve for railings, shutter slats and thin chair legs.
      vec2 px=.69/dims;
      vec3 n=texture2D(picture,pos+vec2(0.,px.y)).rgb;
      vec3 s=texture2D(picture,pos-vec2(0.,px.y)).rgb;
      vec3 e=texture2D(picture,pos+vec2(px.x,0.)).rgb;
      vec3 w=texture2D(picture,pos-vec2(px.x,0.)).rgb;
      vec3 lum=vec3(.25,.66,.09);
      float dx=abs(dot(e-w,lum)),dy=abs(dot(n-s,lum));
      float steep=smoothstep(.036,.31,dx+dy);
      vec3 along=(mix(e+w,n+s,dx/(dx+dy+.0001)))*.5;
      col=mix(col,along,.39*steep);
      float ao=occlusion();
      col*=1.-ao*vec3(.91,.953,1.);
      // Colour falloff across covered passages as seen from outdoors. Preserve
      // daylight at the parapets, with lower exposure deep inside the building.
      vec3 eye=reconstruct(pos);
      vec3 wp=(cameraFrame*vec4(eye,1.)).xyz;
      float ax=abs(wp.x),az=abs(wp.z-3.);
      float recess=smoothstep(32.55,35.65,ax)*(1.-smoothstep(43.77,44.65,ax))*(1.-smoothstep(24.7,25.4,az));
      float ground=1.-smoothstep(3.36,4.05,wp.y);
      float adaption=smoothstep(8.,38.,-eye.z);
      col*=1.-recess*adaption*mix(vec3(.767,.658,.517),vec3(.545,.48,.442),ground);
      // Diffuse wash and blurred reflections of the square lights in the polished floors.
      float fy=mod(wp.y+.1,4.05)-.1;
      if(abs(fy-(wp.y<.2?.021:.161))<.052&&ax>32.57&&ax<43.97&&az<25.0&&eye.z>-33.){
        vec3 ray=wp-cameraFrame[3].xyz;
        if(ray.y<-.02 && (ax<35.73||wp.y<.2)){
          float plaza=float(wp.y<.2);
          vec2 reflected=wp.xz+ray.xz*mix(3.24,3.43,plaza)/abs(ray.y);
          float x=abs(reflected.x);
          vec2 q=vec2(x-mix(34.34,x<37.52?34.98:39.98,plaza),mod(reflected.y-3.+mix(2.37,0.,plaza),5.)-2.5);
          float l=length(ray);
          float edge=1.-smoothstep(22.,32.,l);
          float size=.31+l*.084;
          float shine=exp(-dot(q,q)/(size*size));
          float glowAmt=exp(-abs(1.9*(ax-34.34)))+.65*exp(-abs(1.6*(ax-39.96)));
          col+=edge*vec3(.96,.98,1.)*(.29*shine/(1.+l*.206)+.09*glowAmt);
          if(plaza<.5)col*=.77+.25*min(1.,min(ax-32.53,35.76-ax));
        }
      }
      // Low-contrast overcast light keeps colour; glazed edges roll off.
      col=max(vec3(0.),col*1.084-.006);
      col*=mix(.925,1.036,smoothstep(.038,.44,dot(col,lum)));
      col*=vec3(1.012,1.,.994);
      vec2 d=pos-.5; col*=1.033-.236*dot(d,d);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
    depthTest:false,depthWrite:false
  })
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),shader);plane.frustumCulled=false;scene.add(plane)
  return (world,cam,active)=>{
    if(!active){renderer.render(world,cam);return}
    renderer.getDrawingBufferSize(dims)
    if(buffer.width!==dims.x||buffer.height!==dims.y)buffer.setSize(dims.x,dims.y)
    clip.set(cam.near*cam.far/(cam.far-cam.near),cam.far/(cam.far-cam.near))
    lens.set(1/cam.projectionMatrix.elements[0],1/cam.projectionMatrix.elements[5])
    renderer.setRenderTarget(buffer);renderer.render(world,cam)
    cameraMatrix.copy(cam.matrixWorld)
    renderer.setRenderTarget(null);renderer.render(scene,screen)
  }
}
