// Bake: tools/bakeProbesOptix.py (Blender 5.3 Cycles OptiX RT Core).
// 6x4 (3072x2048) octahedral probe atlas with 3% guard bands for seamless mips.
// Every probe uses Box-Projected Cube Mapping (BPCM) parallax correction;
// outdoor regions smoothly blend the 2 nearest probes to prevent popping.
export const reflectCampus=`
uniform sampler2D campusProbes;
uniform float reflectionGain;

vec3 correctedRay(vec3 d, vec3 o, vec3 size){
 vec3 h=clamp(o,-size+.03,size-.03);
 vec3 t=(size-sign(d)*h)/max(abs(d),vec3(.001));
 return h+d*min(min(t.x,t.z),t.y);
}

vec3 sampleOctProbe(float index, vec3 D, float mip){
 vec3 d=D/max(.00001,dot(abs(D),vec3(1.)));
 vec2 q=d.xz;
 if(d.y<0.){
   vec2 s=vec2(q.x>=0.?1.:-1.,q.y>=0.?1.:-1.);
   q=(1.-abs(q.yx))*s;
 }
 vec2 cell=vec2(mod(index,6.),floor(index/6.));
 vec2 coords=(cell+.5+q*.47)/vec2(6.,4.);
 return textureLod(campusProbes,coords,mip).rgb;
}

float probeBoxDist(vec3 pos, vec3 center, vec3 size){
 return length((pos-center)/size);
}

vec3 campusReflection(vec3 pos,vec3 r,float rough,float open){
 vec3 p=vec3(abs(pos.x),pos.y,pos.z);
 float mip=clamp(rough*5.2,0.,4.2);
 vec3 radiance=vec3(0.);
 bool matchedIndoor=false;

 // 1. Tight-box indoor / covered probes (mirrored X where wing layout is symmetric)
 if(p.x>26.1&&p.x<30.51&&abs(p.z-32.8)<2.16&&p.y<24.5){
   // Probe 3: Elevator lobby (baked on +X side; keep mirrored D.x for -X wing)
   vec3 D=r; D.x*=pos.x<0.?-1.:1.;
   D=correctedRay(D,vec3(p.x-28.35,mod(p.y+.007,4.05)-1.65,p.z-32.8),vec3(2.07,1.63,2.06));
   radiance=sampleOctProbe(3.,D,mip);
   matchedIndoor=true;
 }else if(p.x>32.48&&p.x<48.6&&p.z>-22.2&&p.z<32.2&&p.y>3.82&&p.y<24.4){
   vec3 D=r; D.x*=pos.x<0.?-1.:1.;
   if(p.x<35.85){
     // Probe 1: Wing corridor
     D=correctedRay(D,vec3(p.x-34.1,mod(p.y-.05,4.05)-1.89,0.),vec3(1.62,1.85,8.5));
     radiance=sampleOctProbe(1.,D,mip);
   }else{
     // Probe 2: Classroom
     D=correctedRay(D,vec3(p.x-39.65,mod(p.y-.05,4.05)-1.89,0.),vec3(4.76,1.86,5.2));
     radiance=sampleOctProbe(2.,D,mip);
   }
   matchedIndoor=true;
 }else if(p.x>32.5&&p.x<48.5&&p.z>-24.&&p.z<32.&&p.y<3.82){
   // Probe 22: Ground floor pilotis
   vec3 D=r; D.x*=pos.x<0.?-1.:1.;
   D=correctedRay(D,vec3(p.x-36.5,p.y-2.0,clamp(p.z+10.,-14.,14.)),vec3(7.5,2.0,18.));
   radiance=sampleOctProbe(22.,D,mip);
   matchedIndoor=true;
 }else if(abs(pos.x)<11.5&&pos.z>-55.&&pos.z<-42.&&pos.y<4.0){
   // Probe 4: Gewu 1F foyer
   vec3 D=correctedRay(r,pos-vec3(0.,2.0,-47.0),vec3(11.5,2.05,7.0));
   radiance=sampleOctProbe(4.,D,mip);
   matchedIndoor=true;
 }else if(p.x<30.&&pos.z>-58.&&pos.z<-42.&&pos.y>=4.0&&pos.y<21.5){
   // Probe 5: Gewu upper labs
   vec3 D=r; D.x*=pos.x<0.?-1.:1.;
   D=correctedRay(D,vec3(p.x-12.5,mod(p.y-.02,4.05)-1.9,p.z+49.0),vec3(14.,1.95,7.5));
   radiance=sampleOctProbe(5.,D,mip);
   matchedIndoor=true;
 }else if(pos.x>101.&&pos.x<116.&&pos.z>-38.&&pos.z<-21.&&pos.y<4.2){
   // Probe 13: Dorm interior
   vec3 D=correctedRay(r,pos-vec3(108.5,1.7,-28.0),vec3(6.5,1.9,7.5));
   radiance=sampleOctProbe(13.,D,mip);
   matchedIndoor=true;
 }else if(pos.x>106.&&pos.x<127.&&pos.z>-92.&&pos.z<-56.&&pos.y<4.4){
   // Probe 14: Canteen 1F interior
   vec3 D=correctedRay(r,pos-vec3(115.0,2.1,-72.0),vec3(10.5,2.2,17.0));
   radiance=sampleOctProbe(14.,D,mip);
   matchedIndoor=true;
 }else if(pos.x>-96.&&pos.x<-60.&&pos.z>-52.&&pos.z<-12.&&pos.y<11.0){
   // Probe 16: Gym basketball hall 1F
   vec3 D=correctedRay(r,pos-vec3(-78.0,4.5,-28.0),vec3(18.,6.5,20.));
   radiance=sampleOctProbe(16.,D,mip);
   matchedIndoor=true;
 }else if(pos.x>-96.&&pos.x<-60.&&pos.z>-58.&&pos.z<-14.&&pos.y>=11.0&&pos.y<21.5){
   // Probe 17: Gym auditorium 4F
   vec3 D=correctedRay(r,pos-vec3(-78.0,15.0,-40.0),vec3(18.,5.5,21.));
   radiance=sampleOctProbe(17.,D,mip);
   matchedIndoor=true;
 }else if(pos.x>-116.&&pos.x<-75.&&pos.z>4.&&pos.z<28.&&pos.y<9.0){
   // Probe 19: West library interior
   vec3 D=correctedRay(r,pos-vec3(-94.0,4.2,16.0),vec3(19.,4.2,12.));
   radiance=sampleOctProbe(19.,D,mip);
   matchedIndoor=true;
 }

 // 2. Outdoor / semi-outdoor probes: blend 2 nearest BPCM probes for zero popping
 if(!matchedIndoor){
   float d1=1e6,d2=1e6;
   float i1=0.,i2=6.;
   vec3 c1=vec3(0.,3.2,0.),c2=vec3(0.,3.,-32.);
   vec3 s1=vec3(30.,12.,30.),s2=vec3(32.,14.,18.);

   #define TRY_PROBE(idx,cx,cy,cz,sx,sy,sz) { \
     vec3 tc=vec3(cx,cy,cz); vec3 ts=vec3(sx,sy,sz); \
     float td=probeBoxDist(pos,tc,ts); \
     if(td<d1){d2=d1;i2=i1;c2=c1;s2=s1;d1=td;i1=idx;c1=tc;s1=ts;} \
     else if(td<d2){d2=td;i2=idx;c2=tc;s2=ts;} \
   }

   TRY_PROBE(0.,   0.0,  3.2,    0.0, 30., 12., 30.)   // pond
   TRY_PROBE(6.,   0.0,  3.0,  -32.0, 32., 14., 18.)   // north forecourt
   TRY_PROBE(7.,  12.0,  4.0, -108.0, 52., 22., 36.)   // track field
   TRY_PROBE(8.,  16.0,  3.5, -135.0, 48., 18., 22.)   // track grandstand
   TRY_PROBE(9.,   0.0,  3.5,   76.0, 42., 18., 28.)   // south gate
   TRY_PROBE(10.,  0.0,  3.0,   48.0, 34., 14., 22.)   // jinde court
   TRY_PROBE(11., 58.0,  3.5,   22.0, 26., 18., 32.)   // east road south
   TRY_PROBE(12., 72.0,  4.0,  -30.0, 28., 18., 34.)   // east road north
   TRY_PROBE(15., 96.0,  3.5,  -72.0, 24., 16., 30.)   // canteen exterior
   TRY_PROBE(18.,-54.0,  3.5,  -28.0, 24., 18., 28.)   // gym plaza
   TRY_PROBE(20.,-64.0,  3.5,   28.0, 24., 16., 28.)   // west court
   TRY_PROBE(21.,-72.0,  3.5,   72.0, 32., 18., 32.)   // dezheng plaza
   TRY_PROBE(23.,  0.0, 16.5,    0.0, 46., 14., 46.)   // roofline

   #undef TRY_PROBE

   vec3 D1=correctedRay(r,pos-c1,s1);
   vec3 D2=correctedRay(r,pos-c2,s2);
   vec3 col1=sampleOctProbe(i1,D1,mip);
   vec3 col2=sampleOctProbe(i2,D2,mip);
   float blend=smoothstep(0.,1.,d2/(d1+d2+1e-4));
   radiance=mix(col2,col1,blend);
 }

 float sunlit=smoothstep(.55,1.,radiance.b);
 // Eliminate oversaturated scan reflections in brushed metals.
 radiance=mix(radiance,vec3(dot(radiance,vec3(.25,.65,.1))),.42*smoothstep(.12,.48,rough));
 radiance*=1.04+sunlit*1.08;
 vec3 indoor=vec3(.56,.52,.45);
 vec3 env=mix(vec3(.13,.15,.16),vec3(.58,.84,1.1),smoothstep(-.1,.65,r.y));
 radiance=mix(mix(indoor,env,open)*.71,radiance,reflectionGain);
 radiance*=mix(vec3(1.),vec3(.69,.78,.87),uRain);
 radiance*=mix(vec3(1.),vec3(1.45,.73,.54),uDusk);
 radiance*=mix(vec3(1.),mix(vec3(.45,.40,.37),vec3(.06,.095,.18),open),vNight);
 return radiance;
}
`
