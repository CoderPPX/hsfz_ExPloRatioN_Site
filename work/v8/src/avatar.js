import * as THREE from 'three';
import {fabricMaps,fabricShader} from './fabric.js'

// The explorer's existing rigid joints can share one draw per joint and
// still carry different finishes. The backpack and its fittings use their
// own roughness and wear masks, distinct from the polo, skin and hair.
function explorerSurface(field){
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.76})
  const probe=field?.volume
  mat.customProgramCacheKey=()=>probe?'explorer-probe':'explorer-preview'
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,fabricMaps())
    if(probe){
      shader.uniforms.dayVolume=probe
      shader.uniforms.lampVolume=field.lampVolume
      shader.uniforms.dirVolume=field.dirVolume
      shader.uniforms.vNight=field.night
      shader.uniforms.uTone=field.uTone
      shader.uniforms.uGiA=field.uGiA
      shader.uniforms.uGiB=field.uGiB
    }
    const common='varying vec3 vBind,vDown,vField; varying float kind;\n'
    shader.vertexShader='attribute float finish;\n'+common+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vBind=position;
      vDown=normalMatrix*vec3(0.,-1.,0.);
      vField=(modelMatrix*vec4(position,1.)).xyz;
      kind=finish;
    `)
    shader.fragmentShader=common+fabricShader+(probe?'uniform highp sampler3D dayVolume,lampVolume,dirVolume;\nuniform float vNight;\nuniform vec4 uTone,uGiA,uGiB;\n':'')+
      shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 uv=vec2(vBind.x+.48*vBind.z,vBind.y+.09*vBind.z);
      if(kind>6.5&&kind<13.5){
        bool pack=kind>12.5;
        float seam=pack?min(abs(vBind.y+.126),abs(abs(vBind.x)-.108)):vBind.y+.159;
        Garment fabricSample=fabric(vec4(uv,pack?.23:.66,seam),pack?8.:kind);
        normal=fabricNormal(normal,vDown,fabricSample.slope);
        diffuseColor.rgb*=fabricSample.tint;
        roughnessFactor=clamp((kind>10.5?.59:.79)+fabricSample.tooth,.31,.93);
        if(pack){
          // Woven side pockets, pale thread and a raised, toothed zipper.
          float f=max(fwidth(vBind.x),.0001);
          float thread=1.-smoothstep(.0005,.0012+f,seam);
          float tooth=sin(vBind.x*1396.)*(1.-smoothstep(.001,.0035,f));
          float zip=1.-smoothstep(.002,.0038+f,abs(vBind.y+.023));
          float pocket=smoothstep(.102,.124,vBind.z);
          diffuseColor.rgb+=vec3(.038,.065,.071)*thread*(.64+.32*tooth)*(1.-smoothstep(.001,.007,f));
          diffuseColor.rgb*=1.-pocket*(.33+.24*tooth)*zip;
          diffuseColor.rgb*=.83+.17*smoothstep(.002,.018,abs(vBind.y+.031));
          roughnessFactor-=.24*zip*pocket;
        }else if(kind<7.5){
          float shoulder=smoothstep(.12,.23,vBind.y);
          float straps=1.-smoothstep(.018,.052,abs(abs(vBind.x)-.135));
          diffuseColor.rgb*=1.-.19*shoulder*straps;
        }
      }else if(kind>13.5){
        metalnessFactor=.68;
        roughnessFactor=.32;
      }else if(kind>4.5){
        vec2 scalp=vec2(atan(vBind.x,vBind.z)*1.91+.28*sin(vBind.y*13.),vBind.y*4.2);
        float strand=texture2D(stitches,scalp).a-.5;
        diffuseColor.rgb*=vec3(1.05,.94,.77)*(.92+.77*strand);
        roughnessFactor=.56+.22*strand;
      }else if(kind>2.5){
        roughnessFactor=.28;
      }else if(kind>.5){
        float grain=texture2D(tailoring,uv*1.6).a-.5;
        diffuseColor.rgb*=1.+grain*vec3(.051,.095,.11);
        if(kind>1.5){
          float cheeks=1.-smoothstep(.005,.045,length(vec2(abs(vBind.x),vBind.y)-vec2(.066,.073)));
          float atHair=smoothstep(.113,.16,vBind.y);
          diffuseColor.rgb*=vec3(1.,1.-.098*cheeks,1.-.091*cheeks)*(1.-.33*atHair);
        }
        roughnessFactor=.58+.27*grain;
      }
      `).replace('#include <opaque_fragment>',`
      ${probe?`
        vec3 coord=(vField*vec3(1.,1.,-1.)+vec3(120.,0.,111.))/vec3(308.,26.,210.);
        vec4 skyTex=texture(dayVolume,coord);
        vec4 lampTex=texture(lampVolume,coord);
        vec4 dirTex=texture(dirVolume,coord);
        vec3 nW=inverseTransformDirection(normal,viewMatrix);
        vec3 bD=normalize(dirTex.rgb*2.-1.+vec3(0.,1e-4,0.));
        float dM=mix(1.,uGiB.w+(1.26-uGiB.w)*(dot(nW,bD)*.5+.5),dirTex.a*uGiB.z);
        vec3 skyGI=(skyTex.rgb*skyTex.rgb)*2.0*dM*mix(1.,uGiA.z,vNight);
        vec3 lampGI=(lampTex.rgb*lampTex.rgb)*uGiB.x*mix(.65,1.15,vNight);
        outgoingLight+=reflectedLight.indirectDiffuse*(.40+.60*skyTex.a-.85);
        outgoingLight+=diffuseColor.rgb*(skyGI*uGiA.x*.85+vec3(uGiA.y,uGiA.y*1.06,uGiA.y*1.12)*mix(1.,.45,vNight)+lampGI);
      `:''}
      if(kind>4.5&&kind<5.5){
        float edge=1.-abs(dot(normal,normalize(vViewPosition)));
        outgoingLight+=(reflectedLight.indirectDiffuse+.13*reflectedLight.directDiffuse)*edge*edge*1.25;
      }
      ${probe?`
        vec3 ax=outgoingLight*uTone.x;
        vec3 aaces=clamp((ax*(2.51*ax+.03))/(ax*(2.43*ax+.59)+.14),0.,1.);
        vec3 atm=mix(aaces,outgoingLight/(1.+outgoingLight),uTone.y);
        atm=clamp((atm-.5)*uTone.z+.5,0.,1.);
        float alum=dot(atm,vec3(.2126,.7152,.0722));
        outgoingLight=clamp(mix(vec3(alum),atm,uTone.w),0.,1.);
      `:`
        vec3 ax=outgoingLight*1.2;
        vec3 aaces=clamp((ax*(2.51*ax+.03))/(ax*(2.43*ax+.59)+.14),0.,1.);
        outgoingLight=mix(aaces,outgoingLight/(1.+outgoingLight),.76);
      `}
      #include <opaque_fragment>
      `)
  }
  return mat
}

// Articulated figure in metres. Each rigid part packs all its colours in a single mesh.
export function makeAvatar(lightField) {
  const root = new THREE.Group();
  root.name = '拾叶 · Explorer';
  const batches = new Map();
  const V = THREE.Vector3, {sin,cos,PI,abs,acos,atan2} = Math;
  const TAU = 2*PI, mix = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
  const smooth = THREE.MathUtils.smoothstep;
  const ink = 0x1e2e4a, marine = 0x284568, blue = 0x3178ab, white = 0xf5f8f5;
  const trim = 0xcbdddF, teal = 0x189896, mint = 0x68d2c4, honey = 0xffb44d;
  const skin = 0xe7a47c, light = 0xf5ba8f, shadow = 0xb8694c;
  const hair = 0x222438, lock = 0x302f44, fringe = 0x191d30;
  const mat = explorerSurface(lightField);
  function joint(parent, name, x=0, y=0, z=0) {
    const j = new THREE.Group();
    j.name = name;
    j.position.set(x,y,z);
    parent.add(j);
    batches.set(j, {xyz:[], rgb:[], norm:[], style:[]});
    return j;
  }
  // Rows from low to high: y, half width, half depth, x, z. Exponent rounds corners.
  function loft(j, color, rows, n=12, exponent=1, transform=null) {
    const b = batches.get(j), c = new THREE.Color(color);
    const shape = t => Math.sign(t)*Math.pow(abs(t), exponent);
    const rings = rows.map(([y,w,d=w,x=0,z=0]) => Array.from({length:n}, (_,i)=>{
      const a=TAU*i/n;
      const p=new V(x+w*shape(cos(a)),y,z+d*shape(sin(a)));
      return transform ? transform(p) : p;
    }));
    const skinTone=color===light||color===skin||color===shadow
    const style=skinTone?(j.name==='Head'?2:1):color===hair||color===lock||color===fringe?5:
      color===honey||color===0xf0b66e?14:j.name==='Daypack'?13:
      j.name==='Eyes'?3:j.name.startsWith('Sneaker')?9:color===marine?11:7
    // Smooth only the connected side strips of each curved panel.
    // End caps retain a hard crease and adjacent parts keep their seams.
    const normals=new Map()
    if(n>=9||style===5){
      for(let t=0;t<rings.length;t++)for(let i=0;i<n;i++){
        const strip=rings[t]
        const along=new V().subVectors(rings[Math.min(t+1,rings.length-1)][i],rings[Math.max(t-1,0)][i])
        const around=new V().subVectors(strip[(i+1)%n],strip[(i+n-1)%n])
        normals.set(strip[i],along.cross(around).normalize())
      }
    }
    function tri(a,b1,c1,cap=false) {
      const plane=new V().subVectors(b1,a).cross(new V().subVectors(c1,a)).normalize()
      for(const p of [a,b1,c1]){
        let normal=cap?plane:normals.get(p)||plane
        if(style===5)normal=new V(p.x,(p.y-.159)*1.34,p.z).normalize().lerp(normal,.21).normalize()
        b.xyz.push(p.x,p.y,p.z)
        b.norm.push(normal.x,normal.y,normal.z)
        b.rgb.push(c.r,c.g,c.b)
        b.style.push(style)
      }
    }
    const first=rings[0], last=rings[rings.length-1];
    for(let i=0;i<n;i++) {
      const k=(i+1)%n;
      for(let t=1;t<rings.length;t++) {
        const lo=rings[t-1], hi=rings[t];
        tri(lo[i],hi[i],lo[k]); tri(hi[i],hi[k],lo[k]);
      }
      if(i && k) {tri(first[0],first[i],first[k],true); tri(last[0],last[k],last[i],true);}
    }
  }
  function oval(j,c,x,y,z,w,h,d,angle=0,n=10) {
    loft(j,c,[-.96,-.65,0,.65,.96].map(f=>{
      const r=Math.sqrt(1-f*f);
      return [y+f*h,w*r,d*r,x,z];
    }),n,1,angle?p=>p.set(x+(p.x-x)*cos(angle)-(p.y-y)*sin(angle),
      y+(p.x-x)*sin(angle)+(p.y-y)*cos(angle),p.z):null);
  }
  function box(j,c,x,y,z,w,h,d) {
    loft(j,c,[[y-h/2,w/2,d/2,x,z],[y+h/2,w/2,d/2,x,z]],8,.32);
  }
  function line(j,c,a,b,r,t=r) {
    const p=new V(...a), delta=new V(...b).sub(p);
    const rot=new THREE.Quaternion().setFromUnitVectors(new V(0,1,0),delta.clone().normalize());
    loft(j,c,[[0,r],[delta.length(),t]],7,1,v=>v.applyQuaternion(rot).add(p));
  }

  const hips=joint(root,'Hips',0,.918);
  const body=joint(hips,'Spine');
  const head=joint(body,'Head',0,.514,-.012);
  const eyes=joint(head,'Eyes',0,.113,-.112);
  loft(hips,marine,[[-.069,.11,.073],[-.04,.155,.103],[.025,.166,.115],[.09,.145,.097]]);
  loft(body,white,[[.006,.174,.118],[.025,.182,.119],[.08,.165,.117],[.125,.17,.11],
    [.21,.16,.106],[.33,.183,.119],[.412,.199,.11],[.458,.17,.089],[.478,.081,.065]],16,.83);
  loft(body,marine,[[-.008,.171,.116],[.008,.176,.12],[.02,.183,.121]],16,.83);
  loft(body,skin,[[.455,.064,.061],[.507,.055,.054],[.561,.06,.056,0,-.01]]);
  loft(body,marine,[[.449,.092,.079],[.485,.091,.078],[.498,.077,.072]]);
  loft(body,blue,[[.48,.093,.08],[.489,.088,.077]]);
  box(body,trim,0,.379,-.118,.021,.102,.006);
  for(let i=0;i<2;i++) oval(body,marine,0,.404-i*.035,-.123,.004,.004,.002);
  oval(body,blue,.065,.349,-.115,.023,.024,.006);
  line(body,white,[.052,.342,-.122],[.063,.361,-.122],.003);
  line(body,white,[.063,.361,-.122],[.077,.342,-.122],.003);

  // Face, ears and layered hair, with a deliberately asymmetric part.
  loft(head,light,[[-.006,.035,.047,0,-.041],[.012,.068,.079,0,-.033],[.053,.098,.1,0,-.017],
    [.115,.109,.116,0,-.002],[.176,.11,.113],[.216,.096,.097],[.242,.065,.068]],16,.91);
  oval(head,skin,0,.081,-.118,.009,.011,.011);
  for(const s of [-1,1]) {
    oval(head,skin,s*.109,.087,.001,.024,.032,.018);
    oval(head,shadow,s*.116,.087,-.014,.011,.017,.003);
    oval(eyes,0x332b36,s*.046,0,0,.01,.016,.007);
    oval(eyes,white,s*.044,.006,-.006,.0035,.004,.002);
    line(head,hair,[s*.028,.138,-.116],[s*.066,.142,-.098],.004,.0035);
    line(head,shadow,[0,.043,-.117],[s*.022,.047,-.115],.0023);
  }
  oval(head,fringe,0,.141,.048,.12,.113,.104,0,14);
  loft(head,hair,[[.142,.127,.132,0,.008],[.187,.134,.14,-.004,.007],
    [.236,.113,.123,-.011,.012],[.266,.082,.088,-.018,.006],[.278,.04,.05,-.026,.001]],16);
  for(let i=-5;i<=5;i++) {
    const a=i*.31, x=sin(a), z=cos(a), h=.014+.084*(1-z)+.006*sin(i*5);
    loft(head,i%3===0?lock:hair,[[h,.006,.006,x*.11+.007,z*.128],
      [h+.04,.034,.028,x*.102,z*.122],[.161,.038,.033,x*.097,z*.124],
      [.224,.028,.03,x*.082-.008,z*.095]],7);
  }
  for(let i=-3;i<=3;i++) {
    const x=i*.034, z=-.127+.052*(i/3)**2;
    loft(head,i%2?hair:lock,[[.153+.015*sin(i*2),.002,.003,x+.014,z],
      [.183,.026,.024,x,z],[.216,.038,.037,x-.012,z+.02],[.25,.024,.022,x*.64-.027,z+.063]],7);
  }
  oval(head,lock,-.044,.258,-.018,.088,.026,.087,.21);
  line(head,hair,[-.006,.26,.023],[-.086,.303,.002],.02,.001);

  // Canvas rucksack. A little hinged brass ginkgo moves independently.
  const bag=joint(body,'Daypack',0,.227,.164);
  loft(bag,ink,[[-.205,.118,.067],[-.185,.153,.089],[.087,.146,.084],
    [.154,.125,.076],[.179,.089,.058]],16,.57);
  loft(bag,marine,[[-.15,.152,.088,0,.006],[.06,.148,.088,0,.007],
    [.135,.129,.077,0,.007],[.16,.096,.063,0,.004]],16,.54);
  loft(bag,teal,[[-.151,.122,.029,0,.093],[-.138,.132,.041,0,.096],
    [-.028,.126,.041,0,.095],[.003,.111,.032,0,.095]],12,.45);
  box(bag,ink,0,-.028,.135,.227,.012,.009);
  box(bag,mint,0,-.015,.133,.215,.008,.009);
  box(bag,0xf0b66e,0,.077,.096,.056,.044,.012);
  for(const s of [-1,1]) {
    box(bag,ink,s*.01,.077,.102,.005,.02,.005);
    line(bag,ink,[s*.041,.163,0],[s*.035,.205,0],.012);
    // Shoulder straps curve over the neckline onto the front of the polo.
    const strap=[[s*.112,.377,.131],[s*.122,.459,.061],[s*.124,.476,-.018],
      [s*.128,.442,-.084],[s*.132,.338,-.095],[s*.147,.234,-.057],[s*.163,.183,.004],[s*.128,.138,.102]];
    for(let i=1;i<strap.length;i++) line(body,ink,strap[i-1],strap[i],.023);
    box(body,teal,s*.132,.342,-.115,.039,.02,.009);
    box(bag,ink,s*.146,-.095,.002,.053,.128,.136);
    box(bag,teal,s*.147,-.036,.002,.053,.011,.137);
    line(bag,trim,[s*.116,.018,.087],[s*.106,.099,.082],.0035);
  }
  line(bag,ink,[-.035,.204,0],[.035,.204,0],.012);
  loft(bag,0x54adbc,[[.0,.024,.024,-.151,.005],[.042,.024,.024,-.151,.005],[.051,.015,.015,-.151,.005]],9);
  loft(bag,trim,[[.05,.016,.016,-.151,.005],[.065,.016,.016,-.151,.005]],9);
  const charm=joint(bag,'Ginkgo',.086,-.029,.147);
  line(charm,honey,[0,0,0],[0,-.051,.007],.003);
  for(const s of [-1,1]) oval(charm,honey,s*.009,-.058,.009,.012,.021,.005,s*.59,7);

  const limbs = [-1,1].map(s=>{
    const tag=s>0?'L':'R';
    const upper=joint(body,'Arm.'+tag,s*.191,.417,0);
    const fore=joint(upper,'Forearm.'+tag,0,-.293,0);
    loft(upper,skin,[[-.317,.038],[-.281,.046],[-.212,.048],[-.122,.055]]);
    loft(upper,white,[[-.195,.074,.077],[-.101,.077,.081],[-.021,.072,.077],
      [.025,.058,.065],[.045,.033,.045,-s*.012]]);
    loft(upper,marine,[[-.203,.074,.077],[-.176,.076,.079]]);
    loft(upper,blue,[[-.181,.076,.079],[-.171,.077,.08]]);
    line(upper,marine,[0,.042,0],[s*.049,.029,0],.016);
    line(upper,marine,[s*.049,.029,0],[s*.066,-.007,0],.016);
    line(upper,marine,[s*.066,-.007,0],[s*.074,-.172,0],.016);
    loft(fore,light,[[-.254,.027,.032],[-.221,.03,.034],[-.108,.041,.045],
      [-.058,.048,.05],[.004,.043,.045],[.029,.026,.029]]);
    oval(fore,light,0,-.293,-.007,.033,.066,.043);
    oval(fore,skin,-s*.016,-.283,-.038,.021,.037,.019);
    if(s===1) {
      loft(fore,ink,[[-.239,.034,.037],[-.211,.035,.039]]);
      box(fore,teal,.034,-.225,0,.01,.033,.03);
    }
    const thigh=joint(hips,'Thigh.'+tag,s*.09,0,0);
    const shin=joint(thigh,'Shin.'+tag,0,-.425,0);
    const foot=joint(shin,'Sneaker.'+tag,0,-.415,0);
    loft(thigh,marine,[[-.46,.05,.05],[-.415,.069,.076],[-.326,.067,.073],
      [-.156,.083,.093],[-.048,.087,.105],[.034,.081,.099]]);
    loft(shin,marine,[[-.363,.057,.06],[-.334,.064,.067],[-.3,.056,.061],
      [-.151,.068,.073,0,.012],[-.071,.061,.068],[0,.068,.073],[.037,.048,.05]]);
    // Twin side piping follows the leg silhouette.
    for(const [part,points] of [[thigh,[[.015,.081],[-.15,.082],[-.33,.066],[-.419,.067]]],
        [shin,[[.01,.066],[-.074,.06],[-.16,.065],[-.296,.055],[-.352,.058]]]]) {
      for(let i=1;i<points.length;i++) {
        const [u,r]=points[i-1], [v,t]=points[i];
        line(part,white,[s*r,u,0],[s*t,v,0],.009);
        line(part,blue,[s*r,u,.014],[s*t,v,.014],.005);
      }
    }
    loft(foot,white,[[-.091,.053,.126,0,-.053],[-.082,.061,.134,0,-.054],
      [-.063,.06,.133,0,-.054],[-.049,.058,.128,0,-.053],
      [-.023,.056,.108,0,-.037],[.02,.051,.071,0,.005],[.044,.042,.051]],12,.67);
    loft(foot,ink,[[-.083,.061,.135,0,-.054],[-.074,.062,.135,0,-.054]],12,.67);
    for(const z of [-.14,-.115,-.09,.012,.037]) box(foot,marine,0,-.091,z,.085,.003,.013);
    box(foot,blue,0,-.022,.068,.076,.046,.021);
    box(foot,honey,0,-.011,.08,.018,.038,.006);
    line(foot,blue,[s*.056,-.053,-.092],[s*.055,-.012,.022],.008);
    for(let k=0;k<3;k++) box(foot,trim,0,.006-k*.013,-.075-k*.022,.077,.006,.009);
    return {s,upper,fore,thigh,shin,foot};
  });

  for(const [j,{xyz,rgb,norm,style}] of batches) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));
    g.setAttribute('finish',new THREE.Uint8BufferAttribute(style,1));
    const mesh=new THREE.Mesh(g,mat);
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.name=j.name+' · geometry';
    j.add(mesh);
  }
  batches.clear();

  let phase=.12, velocity=0;
  function update(dt,speed,time,seatHeight=0) {
    dt=clamp(dt,0,.08);
    velocity=mix(velocity,clamp(speed,0,8),1-Math.exp(-dt*15));
    const walk=smooth(velocity,0,.85), run=smooth(velocity,3.15,7.6);
    const rate=Math.min(1.36,.74+velocity*.2)+.47*run;
    phase=(phase+dt*rate*walk)%1;
    const stride=velocity/rate;
    const planted=clamp((.68+.08*run)/Math.max(.1,stride),.165,.57);
    const beat=TAU*(phase-planted/2), cycle=cos(2*beat);
    const breath=sin(time*2.25), rest=1-walk, sway=sin(beat)*walk;
    hips.position.set(.018*walk*cos(beat)+.006*rest*sin(time*1.5),
      mix(.917,.887+.026*cycle+run*(-.004-.082*cycle),walk),0);
    body.rotation.set(-.018-.15*run-.032*walk+.009*breath*rest,
      sway*(.12+.11*run),.026*walk*cos(beat));
    body.scale.y=1+.008*breath*rest;
    head.rotation.set(-.63*body.rotation.x+.018*cycle*walk,
      -.65*body.rotation.y+.125*rest*sin(time*1.1),-.53*body.rotation.z);
    eyes.scale.y=1-.93*Math.pow(Math.max(0,cos(time*1.68-3)),185);
    bag.visible=!seatHeight;
    if(seatHeight){
      // The hip joint is just above the cushion. Bend the knees under the
      // tabletop, then level the soles without rotating the seat or camera.
      velocity=0;
      hips.position.set(0,seatHeight+.092,0);
      body.rotation.set(-.083+.012*breath,0,0);
      head.rotation.set(.013,.091*sin(time*1.1),0);
      for(const {s,upper,fore,thigh,shin,foot} of limbs){
        const bend=PI/2-.043,leg=-.245;
        thigh.rotation.set(bend,-s*.052,0);
        shin.rotation.set(leg-bend,0,0);
        foot.rotation.set(-leg,-s*.064,0);
        upper.rotation.set(.31+.011*breath,0,s*.095);
        fore.rotation.set(1.18,-s*.235,0);
      }
      return;
    }
    bag.position.y=.227+.005*breath*rest+.012*walk*sin(2*beat);
    bag.rotation.set(.028*cycle*walk,-.037*sway,.033*sway);
    charm.rotation.z=.095*sin(time*2.6)+sway*(.56+.32*run);
    charm.rotation.x=-.17-.26*walk*(1+cycle);
    for(const {s,upper,fore,thigh,shin,foot} of limbs) {
      const p=(phase+(s===1?0:.5))%1;
      const swing=TAU*(p-planted/2);
      const arm=sin(swing-.12)*walk;
      upper.rotation.set(-.135-.255*run+arm*(.45+.37*run),0,s*(.135+.028*breath*rest+.045*walk+.042*run));
      fore.rotation.set(.225+.2*walk+.84*run+.27*arm,0,-s*(.066+(.16+.24*arm)*run));
      // A linear stance keeps the sole planted in world space. A smooth return
      // raises the heel before the knee and leads each step with the toe.
      const span=stride*planted*.5;
      let forward, lift=0, pitch;
      if(p<planted) {
        const t=p/planted;
        forward=span*(1-2*t);
        pitch=.18*(1-smooth(t,0,.28))-(.4+.19*run)*smooth(t,.63,1);
      } else {
        const t=(p-planted)/(1-planted);
        forward=-span*(cos(PI*t)+(.22+.29*run)*sin(TAU*t));
        lift=(.077+.253*run)*sin(PI*t)**2*(1+.6*cos(PI*t));
        pitch=-(.4+.19*run)-(.35+.54*run)*sin(PI*t)+(.58+.19*run)*smooth(t,.28,.85);
      }
      pitch*=walk;
      const height=.091*cos(pitch)+Math.max(.073*sin(pitch),-.179*sin(pitch))+lift;
      const down=hips.position.y-height;
      const bend=acos(clamp((down*down+forward*forward-.425**2-.415**2)/(2*.425*.415),-1,1));
      thigh.rotation.set(atan2(forward,down)+atan2(.415*sin(bend),.425+.415*cos(bend)),0,0);
      shin.rotation.x=-bend;
      foot.rotation.set(pitch-thigh.rotation.x+bend,-s*.066,0);
    }
  }
  update(0,0,0);
  return {root,update};
}
