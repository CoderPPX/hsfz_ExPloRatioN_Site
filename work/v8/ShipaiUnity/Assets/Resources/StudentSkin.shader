Shader "Shipai/StudentSkin"{
 SubShader{
  Tags {"Queue"="Geometry" "RenderType"="Opaque" "DisableBatching"="True"}
  Cull Off
  CGINCLUDE
  #include "UnityCG.cginc"
  #include "Assets/Campus/ShipaiLight.cginc"
  float4 _Bones[66],_Gesture;
  float _CampusBrightness;
  struct Skin { float4 v:POSITION;float3 n:NORMAL;float4 tint:COLOR0;float2 uv:TEXCOORD0;float2 blend:TEXCOORD1;float4 flow:TANGENT; };
  struct Posed {float4 pos:SV_POSITION;half3 n:TEXCOORD0;float3 wp:TEXCOORD1;half3 tint:COLOR0;half4 strand:TEXCOORD2;float3 bindPos:TEXCOORD3;};
  float3 bone(int id,float4 p){
   int i=id*3;
   return float3(dot(_Bones[i],p),dot(_Bones[i+1],p),-dot(_Bones[i+2],p));
  }
  Posed pose(Skin s){
   int j=(int)(s.uv.x+.5),other=(int)(s.blend.x+.5);
   if(j==20){
    float spread=abs(_Bones[23].y-_Bones[26].y);
    s.v.z*=1.+smoothstep(.025,.40,-s.v.y)*max(0.,(spread-.45)*1.26);
   }
   if(s.uv.y>11.5)s.v.xz+=_Gesture.xy*(1.-smoothstep(-.088,.064,s.v.y));
   if(j==2&&s.uv.y<2.5)s.v.y-=_Gesture.z*(1.-smoothstep(.021,.054,s.v.y))*smoothstep(.015,.08,s.v.z);
   float3 p=bone(j,s.v),n=bone(j,float4(s.n,0));
   if(s.blend.y>0){
    float side=(j==4||j==8)?1.:-1.;
    float3 d=other==1?float3(.181*side,.427,0.):other==0?((j==1||j==20)?float3(0.,0.,0.):float3(side*.091,0.,0.)):float3(0.,j<5?.303:.436,0.);
    p=lerp(p,bone(other,s.v+float4(d,0)),s.blend.y);
    n=lerp(n,bone(other,float4(s.n,0)),s.blend.y);
   }
   n=mul((float3x3)unity_ObjectToWorld,n);
   Posed o;
   o.n=n*rsqrt(max(1.e-6,dot(n,n)));
   o.pos=UnityObjectToClipPos(p);
   o.wp=mul(unity_ObjectToWorld,float4(p,1)).xyz;
   o.tint=GammaToLinearSpace(s.tint.rgb);
   o.bindPos=s.v.xyz;
   o.strand=half4(mul((float3x3)unity_ObjectToWorld,bone(j,float4(s.flow.xyz,0))),s.uv.y);
   return o;
  }
  float grain(float3 p){
   float3 q=frac(p*.1031);
   q+=dot(q,q.yxz+33.33);
   return frac((q.x+q.y)*q.z);
  }
  half4 paint(Posed i):SV_Target {
   half3 N=i.n*rsqrt(max(1.e-6,dot(i.n,i.n)));
   half2 field=ShipaiProbe(i.wp,N);
   half vis=ShipaiSun(i.wp,N,field.x);
   half3 l=ShipaiDiffuse(i.wp,N,field,vis);
   float3 v=_WorldSpaceCameraPos-i.wp;
   float dist=max(.001,length(v));
   half3 view=v/dist;
   half3 L=_SunAxisZ.xyz;
   half3 H=normalize(view+L+float3(.001,.002,0.));
   half rim=pow(saturate(1.-abs(dot(view,N))),3.);
   half glint=saturate(dot(H,N));
   half sun=vis*(1.-.86*_ShipaiClimate.y);
   half soft=.18+.4*field.x+.57*field.y;
   half lit=saturate(dot(N,L));
   half3 c=i.tint*(l*.945+.044+.064*saturate(N.y));
   half kind=i.strand.w;
   half closeUp=1.-smoothstep(3.1,8.,dist);
   float pixel=length(fwidth(i.bindPos));
   // Diffuse wrap from the skin, with a softer, warmer transition than on cloth.
   if(kind>.5&&kind<2.5){
    half wrap=saturate(.225+.775*dot(N,L))-lit;
    half3 glow=(wrap*sun*half3(1.,.627,.35)+soft*half3(.136,.071,.049));
    half skySheen=pow(saturate(dot(N,normalize(view+half3(.18,.81,.28)))),18.);
    half oil=.032*soft*skySheen+(.038+step(1.5,kind)*.018)*sun*pow(glint,24.);
    float speck=grain(floor(i.bindPos*737.))-.5;
    c=i.tint*(.91*l+.057+glow)+half3(1.,.884,.79)*oil;
    c+=.022*soft*rim;
    c*=1.+speck*.072*(1.-smoothstep(.0006,.0023,pixel));
   }else if(kind>2.5&&kind<4.5){
    c+=sun*pow(glint,126.)*.52+soft*pow(saturate(dot(N,normalize(view+half3(.35,.8,.29)))),59.)*.163;
   }else if((kind>4.5&&kind<5.5)||kind>11.5){
    half3 strand=normalize(i.strand.xyz+half3(.0001,.0001,0));
    half d=dot(strand,H);
    half shine=pow(saturate(1.-d*d),19.);
    half b=dot(strand,normalize(view+half3(.12,.89,.18)));
    c*=.90;
    c+=half3(.101,.092,.085)*shine*sun*(.02+.98*glint*glint);
    c+=half3(.054,.054,.064)*soft*(pow(saturate(1.-b*b),17.)*saturate(N.y+.15)+.88*rim*saturate(N.y));
   }else if(kind>5.5&&kind<6.5){
    c+=.185*sun*pow(glint,64.)+.03*soft*rim;
   }else if(kind>6.5){
    if(closeUp>.02){
     float3 q=i.bindPos;
     float crease=sin(q.y*131.+q.x*77.+sin(q.x*100.+q.z*42.)*1.4);
     float thread=sin(1230.*q.y+701.*(q.x+q.z))*sin(1280.*(q.x+q.z)-765.*q.y);
     float stitch=1.-smoothstep(.0008,.0038,pixel);
     c*=1.+closeUp*(crease*.022+thread*.097*stitch);
    }
    half synthetic=step(10.5,kind);
    c+=half3(.72,.81,1.)*(rim*soft*(.043+.052*saturate(N.y)) + sun*(.026+.029*synthetic)*pow(glint,14.+synthetic*11.));
   }
   half3 above=max(0.,c-.59);
   c=min(.59,c)+above/(1.+2.4*above);
   return half4(c,1.);
  }

  ENDCG
  Pass{
   CGPROGRAM
   #pragma target 3.5
   #pragma vertex pose
   #pragma fragment paint
   ENDCG
  }
  Pass{
   Tags {"LightMode"="ShadowCaster"}
   CGPROGRAM
   #pragma target 3.5
   #pragma vertex pose
   #pragma fragment depthOnly
   half4 depthOnly(Posed i):SV_Target{return 0;}
   ENDCG
  }
  Pass{
   Tags {"LightMode"="ShipaiCache"}
   ZWrite On ZTest LEqual
   CGPROGRAM
   #pragma target 3.5
   #pragma vertex project
   #pragma fragment heightAt
   struct StudentDepth{float4 pos:SV_POSITION;float h:TEXCOORD0;};
   StudentDepth project(Skin s){
    Posed a=pose(s);
    float3 p=a.wp-_PeopleTile.xyz;
    float2 q=float2(dot(p,_SunAxisX.xyz),dot(p,_SunAxisY.xyz))/_PeopleTile.w;
    float z=dot(p,_SunAxisZ.xyz);
    #if UNITY_UV_STARTS_AT_TOP
     q.y=-q.y;
    #endif
    #if defined(UNITY_REVERSED_Z)
     float d=.5+z/100.;
    #else
     float d=.5-z/100.;
    #endif
    StudentDepth o;o.pos=float4(q,d,1.);o.h=z;return o;
   }
   float4 heightAt(StudentDepth i):SV_Target{return i.h;}
   ENDCG
  }
 }
}

