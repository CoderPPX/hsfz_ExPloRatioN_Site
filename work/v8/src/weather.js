import * as T from 'three'
import {breeze,plazaStone} from './grounds.js'

// World-space rain. Columns in a covered area stop at the roof, including the
// open-sided teaching galleries. Ground contacts share the very same mask.
const exposure = `
  vec2 gym(vec2 p) {
    return mat2(.942755,-.333487,.333487,.942755)*(p+vec2(84.,42.));
  }
  vec2 track(vec2 p) {
    return mat2(.771246,-.636537,.636537,.771246)*(p-vec2(4.,-140.));
  }
  bool inside(vec2 p, vec2 center, vec2 halfSize) {
    return all(lessThan(abs(p-center),halfSize));
  }
  float roof(vec2 p) {
    vec2 wing=vec2(abs(p.x),p.y);
    if (inside(wing,vec2(39.,3.),vec2(8.35,25.75)) ||
        inside(wing,vec2(34.5,-28.),vec2(9.8,6.54)) ||
        inside(wing,vec2(37.65,34.),vec2(11.67,6.5)) ||
        inside(p,vec2(0.,44.),vec2(33.,7.6))) return 25.2;
    if (inside(p,vec2(0.,-51.),vec2(29.,7.65))) return abs(p.x)<13.7?20.6:16.5;
    if (inside(wing,vec2(34.5,-36.5),vec2(1.32,2.7)) || inside(wing,vec2(26.45,-41.25),vec2(1.31,1.42))) return 7.5;
    if (inside(wing,vec2(39.,-51.),vec2(11.1,11.7))) return 11.7;
    if (inside(p,vec2(-94.,15.),vec2(19.52,13.44))) return 13.5;
    if (inside(p,vec2(-73.8,15.),vec2(1.44,4.22))) return 4.6;
    if (inside(p,vec2(0.,-42.8),vec2(6.,1.77))) return 4.;
    vec2 g=gym(p);
    if (abs(g.x)<19.62 && abs(g.y)<35.6) return 28.4;
    if (g.x>18. && g.x<23.98 && abs(g.y)<12.35) return 9.5;
    if (inside(track(p),vec2(53.,0.),vec2(9.3,16.7))) return 9.7;
    if (inside(p,vec2(-99.,60.),vec2(26.5,20.7))) return 27.;
    if (inside(p,vec2(97.,54.),vec2(10.,17.))) return 23.;
    if (inside(p,vec2(156.,62.),vec2(41.,18.7))) return 16.;
    if (inside(p,vec2(142.8,-70),vec2(26.4,21.3))) return 13.;
    if (inside(p,vec2(113.75,-74),vec2(3,10.9))) return 8.5;
    if (inside(p,vec2(107.25,-88.6),vec2(9.6,12.94))) return 4.;
    if (inside(p,vec2(121.95,-96),vec2(5.65,5.04))) return 4.;
    if (inside(p,vec2(94,-97),vec2(4.11,4.12))) return 4.;
    if (inside(p,vec2(93.325,-81.5),vec2(4.84,4.62))) return 3.8;
    if (inside(p,vec2(108.2,-61.43),vec2(3.84,4.19))) return 3.6;
    if (inside(p,vec2(104.55,-75.7),vec2(6.4,0.96))) return 2.72;
    if (abs(p.x-140.)<42.5 && min(abs(p.y+2.),abs(abs(p.y+1.5)-31.5))<6.) return 24.;
    if (inside(p,vec2(0.,102.),vec2(14.4,1.6))) return 7.4;
    if (abs(p.x)<2.1 && abs(p.y)<11.9) return 1.55;
    return 0.;
  }
  float surface(vec2 p) {
    vec2 g=gym(p);
    float r=length(p);
    if (r<14.5) return r<8.1?.098:.087;
    if (abs(g.y)<14.5 && g.x>19.2 && g.x<30.75) return .1;
    if (inside(p,vec2(0.),vec2(51.,56.5))) return max(abs(p.x),abs(p.y))<15.4?.079:min(abs(p.x),abs(p.y))<2.9?.067:.047;
    if (inside(p,vec2(-5.86,85.66),vec2(6.94,10.86))) return .083;
    if (inside(p,vec2(0.,78.),vec2(15.5,43.5))) return .072;
    if (inside(track(p),vec2(0.),vec2(45.,76.))) return .082;
    return .028;
  }
`

function rainLayers(scene,clock,rand,night){
  // Two depth bands wrap around the camera. A step or turn does not move the rain.
  const count=8400, data=new Float32Array(count*6), ends=new Float32Array(count*2)
  for(let i=0;i<count;i++){
    const x=rand(),y=rand(),z=rand()
    data.set([x,y,z,x,y,z],i*6)
    ends.set([0,1],i*2)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(data,3))
  geometry.setAttribute('tail',new T.BufferAttribute(ends,1))
  const rain=new T.LineSegments(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false, uniforms:{t:clock,night},
    vertexShader:exposure+`
      uniform float t;
      attribute float tail;
      varying float alpha;
      void main(){
        float k=fract(position.y*417.39);
        float span=position.x<.33?64.:29.;
        vec3 span3=vec3(span,16.,span);
        vec3 gap=span3*.5;
        vec3 v=vec3(.63+position.z*.16,-7.1-3.4*k,.14);
        vec3 delta=mod(vec3(fract(position.x*19.1),position.y,position.z)*span3+
          v*t-cameraPosition+gap,span3)-gap;
        vec3 p=cameraPosition+delta;
        float floorY=max(.089,roof(p.xz));
        float fade=1.-smoothstep(.33,.49,length(delta.xz)/span);
        alpha=(.27+k*.28)*mix(1.,.09,tail)*fade*smoothstep(.75,2.5,length(delta))*
              smoothstep(.0,.16,p.y-floorY)*(1.-smoothstep(6.3,7.95,abs(delta.y)));
        p-=v*tail*(.018+.014*k);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying float alpha;
      uniform float night;
      void main(){gl_FragColor=vec4(.85,.932,.983,alpha*(1.-.35*night));}
    `
  }))
  rain.frustumCulled=false;rain.renderOrder=5;scene.add(rain)
  const quad=new T.PlaneGeometry(2,2),sheet=new T.InstancedBufferGeometry()
  sheet.index=quad.index;sheet.setAttribute('position',quad.attributes.position)
  sheet.instanceCount=1050
  sheet.setAttribute('seed',new T.InstancedBufferAttribute(Float32Array.from({length:sheet.instanceCount*3},rand),3))
  const splash=new T.Mesh(sheet,new T.ShaderMaterial({
    uniforms:{t:clock,night},transparent:true,depthWrite:false,side:T.FrontSide,
    vertexShader:exposure+`
      uniform float t;
      attribute vec3 seed;
      varying vec2 st;
      varying float a;
      void main(){
        float now=seed.z+t*(1.17+seed.y*.68);
        float age=fract(now);
        vec2 rel=mod((seed.xy+floor(now)*vec2(.3127,.771))*25.-cameraPosition.xz+12.5,25.)-12.5;
        vec2 center=cameraPosition.xz+rel;
        float r=length(center);
        bool water=r<14.5 || (abs(gym(center).y)<14.5 && abs(gym(center).x-26.)<4.7);
        float sz=(.025+age*(.084+.043*seed.x))*(water?1.7:1.);
        st=position.xy;
        vec2 p=center+vec2(st.x,-st.y)*sz;
        float h=surface(center);
        a=(water?.55:.35)*(1.-age)*(1.-smoothstep(7.5,12.45,length(rel)));
        if(roof(center)>.0 || (r>7.89&&r<11.08)) a=0.;
        gl_Position=projectionMatrix*viewMatrix*vec4(p.x,h,p.y,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float a;
      uniform float night;
      void main(){
        float d=length(st);
        float edge=clamp(fwidth(d),.04,.21);
        float wave=1.-smoothstep(.045,.045+edge,abs(d-.73));
        gl_FragColor=vec4(.87,.96,1.,a*wave*(1.-.5*night));
      }`
  }))
  splash.frustumCulled=false;splash.renderOrder=4;scene.add(splash)
  return {rain,splash}
}

function plaza(scene,clock,rand){
  const jets=new T.Group()
  jets.position.set(-84,0,-42);jets.rotation.y=-.34
  scene.add(jets)
  // A shallow continuous film above the granite paving. Break up the reflection
  // of the sky and the red facade with travelling waves and concentric ripples.
  const film=new T.Mesh(new T.PlaneGeometry(8.52,28.95),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{t:clock},
    vertexShader:`
      varying vec3 wp;
      void main(){vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`
      uniform float t;
      varying vec3 wp;
      void main(){
        vec2 p=mat2(.942755,-.333487,.333487,.942755)*(wp.xz+vec2(84.,42.));
        vec2 q=vec2(p.x-26.,abs(p.y)-6.15);
        float d=length(vec2(q.x,q.y-clamp(floor(q.y/1.15+.5),-1.,1.)*1.15));
        float wave=.5*sin(p.x*13.+t*2.9+sin(p.y*4.-t))+.4*sin(dot(p,vec2(3.,17.))+t*2.1);
        wave+=.25*sin(p.x*41.-p.y*4.+sin(p.y*24.+t*3.7)+t*4.5);
        wave+=sin(38.*d-12.*t)*exp(-d*.83);
        vec3 view=normalize(cameraPosition-wp);
        float fresnel=pow(1.-clamp(view.y+wave*.06,0.,1.),3.);
        float wall=smoothstep(.2,.7,dot(view.xz,vec2(.942755,.333487))+wave*.1);
        vec3 c=mix(vec3(.62,.71,.78),vec3(.47,.33,.29),wall);
        float aeration=(1.-smoothstep(.1,.63,d))*(.66+.26*sin(wave*3.+t*7.));
        c+=.065*wave+.15*pow(max(0.,wave*.76),4.)+.56*aeration;
        gl_FragColor=vec4(c,(.27+.32*fresnel+.065*wave+.22*aeration)*(1.-smoothstep(3.9,4.26,abs(p.x-26.47))));
      }`
  }))
  film.rotation.x=-Math.PI/2;film.position.set(26.47,.086,0)
  film.renderOrder=1;jets.add(film)
  // Each drop follows a parabola with a fixed launch velocity for its whole flight.
  const drops=[],perJet=142, matrix=new T.Matrix4()
  const foam=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshPhongMaterial({
    transparent:true,opacity:.72,depthWrite:false,color:0xdbf6ff,emissive:0x819196,shininess:80
  }),6*perJet)
  foam.instanceMatrix.setUsage(T.DynamicDrawUsage);foam.frustumCulled=false
  foam.renderOrder=3;jets.add(foam)
  const color=new T.Color()
  for(const s of [-1,1])for(let n=0;n<3;n++)for(let i=0;i<perJet;i++){
    const ang=rand()*Math.PI*2, core=i<42, spritz=i>=117
    const height=core?.44+.55*rand():spritz?.045+.16*rand():.52+1.43*rand()**2
    const speed=core?.13*rand():spritz?1.4+rand()*1.55:.15+rand()*.83
    const rad=core?.028+rand()*.049:spritz?.008+rand()*.015:.009+rand()*.014
    const vx=speed*Math.cos(ang),vz=speed*Math.sin(ang)
    foam.setColorAt(drops.length,color.setScalar(.52+.59*rand()))
    drops.push({z:s*(5+n*1.15),k:rand(),offset:n*1.52+2*s,height,rad,vx,vz,core})
  }
  let wet=0
  return (dt,cam,raining)=>{
    const dx=cam.position.x+59.49,dz=cam.position.z+33.33
    const d2=dx*dx+dz*dz+cam.position.y**2
    jets.visible=d2<135**2
    if(!jets.visible)return
    film.visible=raining
    wet=T.MathUtils.damp(wet,raining?1:0,4,dt)
    const t=clock.value
    let count=0
    for(let j=0;j<drops.length;j++){
      const b=drops[j]
      if((d2>45*45&&j%3!==0)||(wet<.04&&!b.core&&j%4!==0))continue
      const cycle=t/Math.sqrt(8*b.height/9.81)+b.k
      const phase=cycle-Math.floor(cycle)
      const pressure=(.202+.798*wet)*(.91+.12*Math.sin(t*3.3+b.offset)+.12*Math.sin(t*5.+b.offset*1.6))
      const h=b.height*pressure
      const age=phase*Math.sqrt(8*h/9.81)
      const y=.094+4*phase*(1-phase)*h
      const radius=b.rad*(b.core?.8+wet*.56:1.)
      const stretch=b.core?1.76:1+1.47*Math.abs(1-2*phase)
      matrix.makeScale(radius,stretch*radius,radius)
      matrix.setPosition(26+age*b.vx,y,b.z+age*b.vz)
      foam.setMatrixAt(count++,matrix)
    }
    foam.count=count;foam.instanceMatrix.needsUpdate=true
  }
}

// Only the courtyard has a large wet surface. Reflect the lit stone and plinth
// analytically in this plane, avoiding a second render of the entire campus.
function gateLight(scene,clock,night){
  const {x,z,plinthX,plinthZ}=plazaStone
  const uniforms={t:clock,night,wall:{value:new T.Vector2(x,z)},base:{value:new T.Vector2(plinthX,plinthZ)}}
  const vertexShader=`
    varying vec3 wp;
    void main(){
      vec4 v=modelMatrix*vec4(position,1.);
      wp=v.xyz;
      gl_Position=projectionMatrix*viewMatrix*v;
    }`
  const wall=new T.Mesh(new T.PlaneGeometry(6.21,2.656),new T.ShaderMaterial({
    uniforms,vertexShader,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    fragmentShader:`
      varying vec3 wp;
      uniform vec2 wall;
      void main(){
        float x=abs(wp.x-wall.x);
        float h=max(wp.y-.29,0.);
        float brightness=.76+.22*cos(x*3.1);
        float a=exp(-.76*h)*brightness;
        gl_FragColor=vec4(vec3(1.,.53,.29)+.81*exp(-h*1.91),a);
      }`
  }))
  wall.position.set(x,1.375,z-.229);wall.rotation.y=Math.PI
  const apron=new T.Mesh(new T.PlaneGeometry(2.31,2.81),new T.ShaderMaterial({
    uniforms,vertexShader,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    fragmentShader:`
      varying vec3 wp;
      void main(){
        float f=exp(-2.34*max(0.,wp.y-.223));
        gl_FragColor=vec4(.73,.81,.86,f*.92);
      }`
  }))
  apron.position.set(x,1.441,z-.334);apron.rotation.y=Math.PI
  const film=new T.Mesh(new T.PlaneGeometry(30.9,43.1),new T.ShaderMaterial({
    uniforms,vertexShader,transparent:true,depthWrite:false,
    fragmentShader:`
      varying vec3 wp;
      uniform float night,t;
      uniform vec2 wall,base;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
        return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),
                   mix(hash(a+vec2(0.,1.)),hash(a+1.),b.x),b.y);
      }
      void main(){
        vec2 p=wp.xz;
        float grain=noise(p*vec2(48.,61.)+vec2(.43,-1.3)*t);
        float f=noise(p*vec2(6.,12.)+vec2(-.24,.52)*t);
        float ripple=.56*(grain-.5)+.44*(f-.5);
        float frost=noise(p*1.66)+.43*(grain-.5);
        vec3 dir=wp-cameraPosition;
        float camH=max(.6,cameraPosition.y-.071);
        vec2 v=p+dir.xz*.092/camH;
        vec2 d=abs(v-base)-vec2(2.42,1.68);
        float dist=max(d.x,d.y);
        float r=dist+ripple*min(.74,.16+abs(dist)*.61);
        float rim=exp(-abs(r)*4.66)+.47*exp(-abs(r)*1.52);
        float ray=(wall.y-.234-p.y)/max(.001,dir.z);
        float y=ray*camH+.34*ripple+abs(ray)*ripple*.73;
        float x=abs(p.x+ray*dir.x-wall.x+ripple*(.43+abs(ray)*1.2));
        float onWall=step(0.,dir.z)*step(0.,ray)*(1.-smoothstep(2.83,3.4,x));
        float wash=onWall*exp(-.81*max(.12,y))*(.78+grain*.75);
        vec3 gold=mix(vec3(.42,.47,.53),vec3(1.,.51,.2),smoothstep(1.,1.4,x));
        vec3 shine=gold*wash+vec3(1.,.96,.85)*rim*(.74+.45*grain);
        float pools=exp(-abs(abs(p.x)-10.86+.38*ripple)*1.2);
        shine+=vec3(.58,.36,.17)*pools*(.13+.56*frost);
        float graz=1.-abs(normalize(dir).y);
        vec3 sky=mix(vec3(.49,.59,.64),vec3(.095,.105,.14),night);
        float wt=clamp(.31*graz+.16*frost,.14,.57);
        float edge=1.-smoothstep(.88,1.,max(abs(p.x)/15.45,abs(p.y-85.)/21.55));
        float reflected=clamp(.18+.61*night,0.,.91);
        float opacity=clamp(wt+reflected*max(rim,wash),0.,1.);
        gl_FragColor=vec4((sky*wt+reflected*shine)/opacity,edge*opacity);
      }`
  }))
  film.rotation.x=-Math.PI/2;film.position.set(0,.067,85)
  film.renderOrder=1
  scene.add(wall,apron,film)
  return (cam,rain,dark)=>{
    const near=Math.abs(cam.position.z-85)<100&&Math.abs(cam.position.x)<80
    wall.visible=apron.visible=near&&dark
    film.visible=near&&rain
  }
}

export function precipitation(scene){
  let seed=731
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const clock={value:0}
  const night={value:0}
  const layers=rainLayers(scene,clock,rand,night)
  const animate=plaza(scene,clock,rand)
  const light=gateLight(scene,clock,night)
  return (dt,cam,isRain,dark=false)=>{
    clock.value+=dt
    breeze.value=clock.value
    night.value=dark?1:0
    layers.rain.visible=!!isRain&&cam.position.y<40
    layers.splash.visible=!!isRain&&cam.position.y<22
    animate(dt,cam,!!isRain)
    light(cam,!!isRain,dark)
  }
}
