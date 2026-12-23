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

// Open-sky outdoor BPCM: real ground plane at y=0.05, open high ceiling at y=68.0
// so upper-floor windows (4F-6F) never clamp against a low fake box lid.
vec3 correctedOutdoorRay(vec3 d, vec3 pos, vec3 center, vec2 spanXZ){
 float yMin=-center.y+.05;
 float yMax=68.;
 vec3 o=vec3(
   clamp(pos.x-center.x,-spanXZ.x*.92,spanXZ.x*.92),
   clamp(pos.y-center.y,yMin+.05,52.),
   clamp(pos.z-center.z,-spanXZ.y*.92,spanXZ.y*.92)
 );
 float tx=(spanXZ.x-sign(d.x)*o.x)/max(abs(d.x),.001);
 float tz=(spanXZ.y-sign(d.z)*o.z)/max(abs(d.z),.001);
 float t=min(tx,tz);
 if(d.y<-.001)t=min(t,(yMin-o.y)/d.y);
 else if(d.y>.001)t=min(t,(yMax-o.y)/d.y);
 return o+d*max(t,.01);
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
 // Advance query point along the reflected ray so exterior windows pointing outward
 // naturally exit indoor probe boxes and blend outdoor sky/courtyard probes.
 vec3 qPos=vec3(pos.x+r.x*2.8,pos.y+clamp(r.y,-.5,.5)*.6,pos.z+r.z*2.8);
 vec3 qp=vec3(abs(qPos.x),qPos.y,qPos.z);
 vec3 lPos=pos+vec3(r.x,0.,r.z)*.9;
 vec3 lp=vec3(abs(lPos.x),lPos.y,lPos.z);
 float mip=clamp(rough*5.2,0.,4.2);
 vec3 radiance=vec3(0.);
 bool matchedIndoor=false;

 // 1. Tight-box indoor / covered probes (mirrored X where wing layout is symmetric)
 if(lp.x>26.2&&lp.x<32.5&&abs(lp.z-32.8)<2.35&&lp.y<24.5){
   // Probe 3: Elevator lobby (baked on +X side; keep mirrored D.x for -X wing)
   vec3 D=r; D.x*=pos.x<0.?-1.:1.;
   D=correctedRay(D,vec3(p.x-31.2,mod(p.y+.007,4.05)-1.65,p.z-32.8),vec3(2.8,1.75,2.35));
   radiance=sampleOctProbe(3.,D,mip);
   matchedIndoor=true;
 }else if(qp.x>32.55&&qp.x<44.5&&qp.z>-22.2&&qp.z<32.2&&qp.y>3.82&&qp.y<24.4){
   vec3 D=r; D.x*=pos.x<0.?-1.:1.;
   if(qp.x<35.85){
     // Probe 1: Wing corridor
     D=correctedRay(D,vec3(p.x-34.1,mod(p.y-.05,4.05)-1.89,0.),vec3(1.62,1.85,8.5));
     radiance=sampleOctProbe(1.,D,mip);
   }else{
     // Probe 2: Classroom
     D=correctedRay(D,vec3(p.x-39.65,mod(p.y-.05,4.05)-1.89,0.),vec3(4.76,1.86,5.2));
     radiance=sampleOctProbe(2.,D,mip);
   }
   matchedIndoor=true;
 }else if(qp.x>32.6&&qp.x<43.8&&qp.z>-24.&&qp.z<32.&&qp.y<3.82){
   // Probe 22: Ground floor pilotis
   vec3 D=r; D.x*=pos.x<0.?-1.:1.;
   D=correctedRay(D,vec3(p.x-37.5,p.y-2.0,clamp(p.z+10.,-14.,14.)),vec3(6.5,2.0,18.));
   radiance=sampleOctProbe(22.,D,mip);
   matchedIndoor=true;
 }else if(abs(qPos.x)<11.5&&qPos.z>-54.5&&qPos.z<-42.5&&qPos.y<4.0){
   // Probe 4: Gewu 1F foyer
   vec3 D=correctedRay(r,pos-vec3(0.,2.0,-47.0),vec3(11.5,2.05,7.0));
   radiance=sampleOctProbe(4.,D,mip);
   matchedIndoor=true;
 }else if(qp.x<30.&&qPos.z>-57.5&&qPos.z<-43.2&&qPos.y>=4.0&&qPos.y<21.5){
   // Probe 5: Gewu upper labs
   vec3 D=r; D.x*=pos.x<0.?-1.:1.;
   D=correctedRay(D,vec3(p.x-12.5,mod(p.y-.02,4.05)-1.9,p.z+49.0),vec3(14.,1.95,7.5));
   radiance=sampleOctProbe(5.,D,mip);
   matchedIndoor=true;
 }else if(qPos.x>101.&&qPos.x<116.&&qPos.z>-38.&&qPos.z<-21.&&qPos.y<4.2){
   // Probe 13: Dorm interior
   vec3 D=correctedRay(r,pos-vec3(108.5,1.7,-28.0),vec3(6.5,1.9,7.5));
   radiance=sampleOctProbe(13.,D,mip);
   matchedIndoor=true;
 }else if(qPos.x>106.&&qPos.x<127.&&qPos.z>-92.&&qPos.z<-56.&&qPos.y<4.4){
   // Probe 14: Canteen 1F interior
   vec3 D=correctedRay(r,pos-vec3(115.0,2.1,-72.0),vec3(10.5,2.2,17.0));
   radiance=sampleOctProbe(14.,D,mip);
   matchedIndoor=true;
 }else if(qPos.x>-95.&&qPos.x<-61.&&qPos.z>-51.&&qPos.z<-13.&&qPos.y<11.0){
   // Probe 16: Gym basketball hall 1F
   vec3 D=correctedRay(r,pos-vec3(-78.0,4.5,-28.0),vec3(18.,6.5,20.));
   radiance=sampleOctProbe(16.,D,mip);
   matchedIndoor=true;
 }else if(qPos.x>-95.&&qPos.x<-61.&&qPos.z>-57.&&qPos.z<-15.&&qPos.y>=11.0&&qPos.y<21.5){
   // Probe 17: Gym auditorium 4F
   vec3 D=correctedRay(r,pos-vec3(-78.0,15.0,-40.0),vec3(18.,5.5,21.));
   radiance=sampleOctProbe(17.,D,mip);
   matchedIndoor=true;
 }else if(qPos.x>-112.5&&qPos.x<-75.5&&qPos.z>2.5&&qPos.z<27.5&&qPos.y<9.0){
   // Probe 19: West library interior
   vec3 D=correctedRay(r,pos-vec3(-94.0,4.2,16.0),vec3(19.,4.2,12.));
   radiance=sampleOctProbe(19.,D,mip);
   matchedIndoor=true;
 }

 // 2. Outdoor / semi-outdoor probes: blend 2 nearest open-sky BPCM probes for zero popping
 if(!matchedIndoor){
   float d1=1e6,d2=1e6;
   float i1=0.,i2=6.;
   vec3 c1=vec3(0.,3.2,0.),c2=vec3(0.,4.5,-31.);
   vec2 s1=vec2(32.,32.),s2=vec2(34.,20.);

   #define TRY_PROBE(idx,cx,cy,cz,sx,sy,sz) { \
     vec3 tc=vec3(cx,cy,cz); vec3 ts=vec3(sx,sy,sz); \
     float td=probeBoxDist(pos,tc,ts); \
     if(td<d1){d2=d1;i2=i1;c2=c1;s2=s1;d1=td;i1=idx;c1=tc;s1=ts.xz;} \
     else if(td<d2){d2=td;i2=idx;c2=tc;s2=ts.xz;} \
   }

   TRY_PROBE(0.,   0.0,  3.2,    0.0, 32., 14., 32.)   // pond
   TRY_PROBE(6.,   0.0,  4.5,  -31.0, 34., 14., 20.)   // north forecourt
   TRY_PROBE(7.,  12.0,  4.5, -108.0, 54., 22., 36.)   // track field
   TRY_PROBE(8.,  16.0,  4.5, -133.0, 50., 18., 24.)   // track grandstand
   TRY_PROBE(9.,   0.0,  4.5,   78.0, 44., 18., 30.)   // south gate
   TRY_PROBE(10.,  0.0,  5.0,   59.5, 38., 14., 22.)   // jinde court
   TRY_PROBE(11., 57.5,  4.5,   22.0, 28., 18., 34.)   // east road south
   TRY_PROBE(12., 68.0,  4.5,  -28.0, 30., 18., 36.)   // east road north
   TRY_PROBE(15., 94.0,  4.5,  -72.0, 26., 16., 30.)   // canteen exterior
   TRY_PROBE(18.,-47.5,  4.5,  -28.0, 26., 18., 30.)   // gym plaza
   TRY_PROBE(20.,-56.5,  4.8,   18.0, 26., 16., 30.)   // west court
   TRY_PROBE(21.,-68.0,  4.5,   75.0, 34., 18., 32.)   // dezheng plaza
   TRY_PROBE(23.,  0.0, 17.5,   24.0, 48., 14., 48.)   // roofline

   #undef TRY_PROBE

   vec3 D1=correctedOutdoorRay(r,pos,c1,s1);
   vec3 D2=correctedOutdoorRay(r,pos,c2,s2);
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
