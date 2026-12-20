// Bake: captureCampus.cjs. Each 512px cell is an octahedral projection of
// the actual school. A guard band allows filtered samples across the seams.
export const reflectCampus=`
uniform sampler2D campusProbes;
uniform float reflectionGain;
vec3 correctedRay(vec3 d, vec3 o, vec3 size){
 vec3 h=clamp(o,-size+.03,size-.03);
 vec3 t=(size-sign(d)*h)/max(abs(d),vec3(.001));
 return h+d*min(min(t.x,t.z),t.y);
}
vec3 campusReflection(vec3 pos,vec3 r,float rough,float open){
 vec3 p=vec3(abs(pos.x),pos.y,pos.z),D=r;
 float index=0.;
 if(p.x>26.1&&p.x<30.51&&abs(p.z-32.8)<2.16){
   index=3.;D.x*=sign(pos.x);
   D=correctedRay(D,vec3(p.x-28.35,mod(p.y+.007,4.05)-1.65,p.z-32.8),vec3(2.07,1.63,2.06));
 }else if(p.x>32.48&&p.x<48.6&&p.z> -22.2&&p.z<32.2&&p.y>3.82&&p.y<24.4){
   D.x*=sign(pos.x);
   if(p.x<35.85){
     index=1.;
     D=correctedRay(D,vec3(p.x-34.1,mod(p.y-.05,4.05)-1.89,0.),vec3(1.62,1.85,8.5));
   }else{
     index=2.;
     D=correctedRay(D,vec3(p.x-39.65,mod(p.y-.05,4.05)-1.89,0.),vec3(4.76,1.86,5.2));
   }
 }else if(pos.x< -51.&&p.z< -12.){index=11.;}
 else if(pos.x< -52.&&p.z>17.){index=9.;}
 else if(pos.x>100.&&p.z< -42.){index=10.;}
 else if(p.z< -66.){index=5.;}
 else if(p.x<48.&&p.z< -42.){index=p.y>3.98?6.:7.;}
 else if(p.z>47.){index=8.;}
 else if(p.x>45.){index=4.;}
 D/=max(.00001,dot(abs(D),vec3(1.)));
 vec2 q=D.xz;
 if(D.y<0.)q=(1.-abs(q.yx))*sign(q.xy);
 vec2 cell=vec2(mod(index,4.),floor(index*.25));
 vec2 coords=(cell+.5+q*.47)/vec2(4.,3.);
 float mip=clamp(.58+8.1*rough,0.,5.);
 vec3 radiance=textureLod(campusProbes,coords,mip).rgb;
 float sunlit=smoothstep(.51,1.,radiance.b);
 // Eliminate oversaturated scan reflections in brushed metals.
 radiance=mix(radiance,vec3(dot(radiance,vec3(.25,.65,.1))),.44*smoothstep(.1,.45,rough));
 radiance*=1.06+sunlit*1.21;
 vec3 indoor=vec3(.56,.52,.45);
 vec3 env=mix(vec3(.13,.15,.16),vec3(.58,.84,1.1),smoothstep(-.1,.65,r.y));
 radiance=mix(mix(indoor,env,open)*.71,radiance,reflectionGain);
 radiance*=mix(vec3(1.),vec3(.69,.78,.87),uRain);
 radiance*=mix(vec3(1.),vec3(1.45,.73,.54),uDusk);
 radiance*=mix(vec3(1.),mix(vec3(.45,.40,.37),vec3(.06,.095,.18),open),vNight);
 return radiance;
}
`
