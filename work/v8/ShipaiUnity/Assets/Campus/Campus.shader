Shader "Shipai/Campus" {
 Properties {
  _MainTex ("Surface", 2D) = "white" {}
  _NormalRough ("Normal XY and roughness", 2D) = "white" {}
  _Weathering ("Weathering", 2D) = "gray" {}
  _Speck ("Micro surface", 2D) = "gray" {}
  _Environment ("Campus reflection atlas", 2D) = "black" {}
  _Finish ("Normal gain / roughness / metallic / enabled", Vector) = (0,1,0,0)
  _Aging ("Stain / exposed / grain / brushed", Vector) = (0,0,0,0)
  _Color ("Tint",Color) = (1,1,1,1)
  _Cutoff ("Alpha cut",Range(0,1)) = 0
  _Gloss ("Smoothness",Range(0,1))=.12
  _Height ("Relief in metres",Float)=0
  _Kind ("Surface family",Float)=0
  _Lit ("Light",Float)=1
  _Cone ("Spot cones",Float)=0
  [Enum(UnityEngine.Rendering.CullMode)] _Cull ("Culling", Float) = 2
  [Enum(UnityEngine.Rendering.BlendMode)] _Src ("Source",Float)=1
  [Enum(UnityEngine.Rendering.BlendMode)] _Dst ("Destination",Float)=0
  [Toggle] _Write("Write depth",Float)=1
 }
 SubShader {
  Tags {"RenderType"="Opaque" "Queue"="Geometry"}
  Cull [_Cull]
  Pass {
   Tags {"LightMode"="ForwardBase"}
   Blend [_Src] [_Dst]
   ZWrite [_Write]
   CGPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #pragma target 3.5
   #pragma multi_compile_fog
   #include "UnityCG.cginc"
   #include "ShipaiLight.cginc"
   sampler2D _MainTex;
   sampler2D _NormalRough, _Weathering, _Speck, _Environment;
   half4 _Finish, _Aging;
   float4 _MainTex_ST, _Color;
   half _Cutoff,_Lit,_Gloss,_Cone,_Kind,_Height;
   struct vi {float4 vertex:POSITION; float3 normal:NORMAL; float2 uv:TEXCOORD0; float4 color:COLOR;};
   struct vf {float4 pos:SV_POSITION; float3 n:TEXCOORD1; float3 w:TEXCOORD2; float2 uv:TEXCOORD0; half4 c:COLOR0;
    UNITY_FOG_COORDS(4)
   };
   vf vert(vi v){
    vf o;
    o.pos=UnityObjectToClipPos(v.vertex);
    o.n=UnityObjectToWorldNormal(v.normal);
    o.w=mul(unity_ObjectToWorld,v.vertex).xyz;
    o.c=v.color;
    #if defined(UNITY_COLORSPACE_GAMMA)
     o.c.rgb=LinearToGammaSpace(v.color.rgb);
    #endif
    o.uv=TRANSFORM_TEX(v.uv,_MainTex);
    UNITY_TRANSFER_FOG(o,o.pos);
    return o;
   }
   // Surface gradient from the actual pattern. No tangent streams are needed
   // on tiled walls, curved gallery bays, window frames or rotated desktops.
   float3 bump(float3 p,float3 n,float h){
    float3 dx=ddx(p),dy=ddy(p),rx=cross(dy,n),ry=cross(n,dx);
    float det=dot(dx,rx);
    float3 slope=(rx*ddx(h)+ry*ddy(h))*(sign(det)/max(1e-10,abs(det)));
    return normalize(n-slope*min(1.,.44*rsqrt(max(.0001,dot(slope,slope)))));
   }
   // Recover the tangent frame even on mirrored desks and curved tiled facades.
   float3 detailNormal(float3 p,float3 N,float2 uv,float2 slope){
    float3 X=cross(ddy(p),N),Y=cross(N,ddx(p));
    float2 u=ddx(uv),v=ddy(uv);
    float3 T=X*u.x+Y*v.x,B=X*u.y+Y*v.y;
    float inv=rsqrt(max(1e-24,max(dot(T,T),dot(B,B))));
    return normalize(N*sqrt(max(.08,1.-dot(slope,slope)))+(slope.x*T+slope.y*B)*inv);
   }
   float3 correctBox(float3 d,float3 offset,float3 extent){
    float3 h=clamp(offset,-extent+.03,extent-.03);
    float3 t=(extent-sign(d)*h)/max(abs(d),.001);
    return h+d*min(t.x,min(t.y,t.z));
   }
   // 4 by 3 octahedral cells, shared with the browser renderer. Convert Unity Z
   // and the atlas' unflipped pixel rows before taking an explicit rough mip.
   half3 reflectedCampus(float3 w,float3 R,float rough,float sky){
    float3 p=float3(abs(w.x),w.y,-w.z),D=R*float3(1,1,-1);
    float cell=0.;
    if(p.x>26.1&&p.x<30.51&&abs(p.z-32.8)<2.16){
      cell=3.;D.x*=sign(w.x);
      D=correctBox(D,float3(p.x-28.35,frac((p.y+.007)/4.05)*4.05-1.65,p.z-32.8),float3(2.07,1.63,2.06));
    }else if(p.x>32.48&&p.x<48.6&&p.z> -22.2&&p.z<32.2&&p.y>3.82&&p.y<24.4){
      D.x*=sign(w.x);
      float dy=frac((p.y-.05)/4.05)*4.05-1.89;
      if(p.x<35.85){cell=1.;D=correctBox(D,float3(p.x-34.1,dy,0),float3(1.62,1.85,8.5));}
      else{cell=2.;D=correctBox(D,float3(p.x-39.65,dy,0),float3(4.76,1.86,5.2));}
    }else if(w.x< -51.&&p.z< -12.)cell=11.;
    else if(w.x< -52.&&p.z>17.)cell=9.;
    else if(w.x>100.&&p.z< -42.)cell=10.;
    else if(p.z< -66.)cell=5.;
    else if(p.x<48.&&p.z< -42.)cell=p.y>3.98?6.:7.;
    else if(p.z>47.)cell=8.;
    else if(p.x>45.)cell=4.;
    float2 q=D.xz/max(.00001,abs(D.x)+abs(D.y)+abs(D.z));
    if(D.y<0.)q=(1.-abs(q.yx))*sign(q.xy);
    float2 uv=(float2(fmod(cell,4.),floor(cell*.25))+.5+q*.47)/float2(4.,3.);
    half3 c=tex2Dlod(_Environment,float4(uv.x,1.-uv.y,0,min(5.,.58+8.1*rough))).rgb;
    c=lerp(c,dot(c,half3(.25,.65,.1)).xxx,.44*smoothstep(.1,.45,rough))*(1.06+1.21*smoothstep(.51,1.,c.b));
    c*=lerp(1.,half3(.69,.78,.87),_ShipaiClimate.y);
    c*=lerp(1.,half3(1.45,.73,.54),1.-saturate(abs(_ShipaiClimate.x-1.)));
    return c*lerp(1.,lerp(half3(.45,.40,.37),half3(.06,.095,.18),sky),_ShipaiClimate.z);
   }
   half4 frag(vf i, float facing:VFACE):SV_Target{
    half4 tex=tex2D(_MainTex,i.uv), c=tex*i.c*_Color;
    clip(c.a-_Cutoff);
    if(_Cone>0)c.a*=.045+.34*pow(saturate(i.uv.y),3);
    float3 baseN=normalize(i.n)*(facing<0?-1:1);
    float3 V=_WorldSpaceCameraPos.xyz-i.w;
    float dist=length(V);V/=max(.0001,dist);
    half h=dot(tex.rgb,half3(.24,.64,.12));
    half3 N=bump(i.w,baseN,h*_Height);
    if(_Lit>.5&&_CampusReady>.5){
     half3 L=_SunAxisZ.xyz;
     half2 probe=ShipaiProbe(i.w,baseN);
     half sky=probe.r, lamp=probe.g;
     half vis=ShipaiSun(i.w,baseN,sky);
     half wet=_ShipaiClimate.y*smoothstep(.53,.93,sky)*saturate(baseN.y*2.);
     half night=_ShipaiClimate.z;
     half gloss=saturate(_Gloss+.3*wet-.12*(1.-h));
     if(_Finish.w>.5){
       float2 plane=abs(baseN.y)>.67?float2(i.w.x,-i.w.z):float2(abs(baseN.x)>.67?-i.w.z:i.w.x,i.w.y);
       half mask=tex2D(_Weathering,plane*float2(.159,.119)+.02).g-.465;
       half3 grain=tex2D(_Speck,plane*.74).rgb;
       half splash=(1.-smoothstep(.05,.52,frac((i.w.y+.035)/4.05)*4.05))*(1.-abs(baseN.y));
       half stain=_Aging.x*(mask*.48-.18*splash*(1.-mask));
       c.rgb*=max(.43,1.+stain)*lerp(1.,half3(.99,.961,.91),max(0.,-stain));
       wet=_ShipaiClimate.y*smoothstep(.47,.8,sky)*_Aging.y*smoothstep(.56,.96,baseN.y)*clamp(.75-.94*mask,.24,1.);
       half roughness=_Finish.y;
       if(_Finish.x>0){
         half3 nr=tex2D(_NormalRough,i.uv).rgb;
         roughness*=nr.b;
         N=detailNormal(i.w,baseN,i.uv,(nr.rg*2.-1.)*_Finish.x);
       }
       half2 grainXY=(grain.rg-.5)*(1.-smoothstep(7.,29.,dist))*_Aging.z;
       N=normalize(N+(abs(baseN.y)>.67?half3(grainXY.x,0,-grainXY.y):half3(grainXY,grainXY.x)));
       if(_Aging.w>.5)N=normalize(N+(tex2D(_Weathering,plane*float2(2.36,.047)).r-.5)*half3(.055,.007,-.052));
       gloss=1.-clamp(lerp(roughness+.125*mask+.08*(grain.b-.78),.112,wet),.086,.98);
     }
     half3 irradiance=ShipaiDiffuse(i.w,N,probe,vis);
     half3 Vn=V;
     half3 H=normalize(L+Vn);
     half NoL=saturate(dot(N,L)),NoV=saturate(dot(N,Vn));
     half NoH=saturate(dot(N,H)),VoH=saturate(dot(Vn,H));
     half3 R=reflect(-Vn,N);
     half edge=pow(1.-NoV,4.);
     half3 haze=lerp(half3(.112,.119,.122),half3(.57,.78,1.12),smoothstep(-.19,.49,R.y));
     haze*=lerp(1.,.14,night);
     half metal=(_Kind==1),glass=(_Kind==2),leaf=(_Kind==3);
     if(_Finish.w>.5)metal=_Finish.z;
     half rough=max(.18,1.-gloss);
     float a2=rough*rough;a2*=a2;
     float v=NoH*NoH*(a2-1.)+1.;
     float d=a2/(3.1415926*v*v+.00002);
     half k=(rough+1.)*(rough+1.)*.125;
     half g=NoL/max(.001,lerp(NoV,1.,k)*lerp(NoL,1.,k));
     half3 f0=lerp(.024+.023*gloss,c.rgb*.62,metal);
     half3 fr=f0+(1.-f0)*pow(1.-VoH,5.);
     half3 spec=min(2.,d*g*.295)*vis*fr*half3(1.47,1.28,1.05)*(1.-.89*_ShipaiClimate.y);
     half3 env=haze*(.15+.85*sky)+half3(1.,.871,.692)*lamp*.44;
     if(gloss>.31){
       half2 nearby=ShipaiProbe(i.w+R*2.4,N);
       env+=nearby.y*half3(.94,.91,.78)*saturate(R.y*2.+.34);
       env+=max(nearby.x-sky,0)*half3(.73,.865,1.24);
     }
     if(_Finish.w>.5&&gloss>.26&&leaf<.5)
       env=lerp(env,reflectedCampus(i.w,R,rough,sky),.81);
     half3 paint=c.rgb*(1.-.43*wet);
     half3 specEnv=env*(f0+edge*(.75-f0))*gloss*gloss*.92;
     half3 lit=paint*irradiance*(1.-.56*metal)+spec+specEnv;
     if(glass>.5){
       lit=lerp(lit,env,.24+.5*edge);
       if(c.a<.95)c.a=min(.74,c.a+.27*edge);
     }
     if(leaf>.5){
       half transmit=saturate(dot(-L,N))*.35+pow(saturate(dot(L,-Vn)),3.)*.51;
       lit=paint*(irradiance*.73+(.13+.32*sky)+transmit*vis*half3(1.1,1.04,.48));
     }
     if(_Kind==4){
       float2 st=i.w.xz;
       float t=_ShipaiClimate.w;
       float w=sin(dot(st,float2(.98,3.24))+t*1.28)*.064+sin(dot(st,float2(4.6,-2.27))+t*1.81)*.027;
       half rim=pow(1.-saturate(NoV+w),3.);
       lit=lerp(paint*half3(.54,.91,1.01),haze*(.75+.89*w),.17+.66*rim)+spec;
     }
     if(_Kind==5)lit+=paint*(.19+.07*lamp);
     // Soft shoulder preserves glazing, white tile grout and bright uniforms.
     lit=max(0.,lit);
     half3 above=max(0.,lit-.595);
     c.rgb=min(.595,lit)+above/(1.+2.4*above);
    }else if(_Lit>.5){
     c.rgb*=.64+.51*saturate(dot(baseN,normalize(float3(109,186,-102))));
    }else if(_Kind==6){
     c.rgb*=1.26;
    }
    UNITY_APPLY_FOG(i.fogCoord,c);
    return c;
   }
   ENDCG
  }
  Pass {
   Tags {"LightMode"="ShadowCaster"}
   ZWrite On ZTest LEqual
   CGPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #pragma multi_compile_shadowcaster
   #include "UnityCG.cginc"
   sampler2D _MainTex;half _Cutoff;
   struct v2f { V2F_SHADOW_CASTER; float2 uv:TEXCOORD1; };
   v2f vert(appdata_base v){v2f o;o.uv=v.texcoord.xy; TRANSFER_SHADOW_CASTER_NORMALOFFSET(o) return o;}
   float4 frag(v2f i):SV_Target {if(_Cutoff>0)clip(tex2D(_MainTex,i.uv).a-_Cutoff);SHADOW_CASTER_FRAGMENT(i)}
   ENDCG
  }
  Pass {
   Name "CachedSun"
   Tags {"LightMode"="ShipaiCache"}
   Cull Off ZWrite On ZTest LEqual
   CGPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #pragma target 3.0
   #include "UnityCG.cginc"
   sampler2D _MainTex;half _Cutoff;
   float4 _SunAxisX,_SunAxisY,_SunAxisZ,_SunTile;
   struct v2f {float4 pos:SV_POSITION;float2 uv:TEXCOORD0;float z:TEXCOORD1;};
   v2f vert(appdata_base v){
    float3 p=mul(unity_ObjectToWorld,v.vertex).xyz-_SunTile.xyz;
    float2 q=float2(dot(p,_SunAxisX.xyz),dot(p,_SunAxisY.xyz))/_SunTile.w;
    float z=dot(p,_SunAxisZ.xyz);
    #if UNITY_UV_STARTS_AT_TOP
     q.y=-q.y;
    #endif
    #if defined(UNITY_REVERSED_Z)
     float d=.5+z/850.;
    #else
     float d=.5-z/850.;
    #endif
    v2f o;o.uv=v.texcoord.xy;o.pos=float4(q,d,1.);o.z=z;return o;
   }
   float4 frag(v2f i):SV_Target {if(_Cutoff>0)clip(tex2D(_MainTex,i.uv).a-_Cutoff);return i.z;}
   ENDCG
  }
 }
}
