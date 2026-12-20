Shader "Hidden/Shipai/Finish"{
 Properties { _MainTex ("Scene", 2D) = "white" {} }
 SubShader{
  Cull Off ZWrite Off ZTest Always
  CGINCLUDE
  #include "UnityCG.cginc"
  sampler2D _MainTex;float4 _MainTex_TexelSize;
  UNITY_DECLARE_DEPTH_TEXTURE(_CameraDepthTexture);
  half _Phone, _Contact;
  float4 _Lens;
  float4 _ShipaiClimate;
  struct Vary { float4 pos:SV_POSITION;float2 uv:TEXCOORD0;float2 q:TEXCOORD1; };
  Vary vert(appdata_img v){
   Vary o;o.pos=UnityObjectToClipPos(v.vertex);o.uv=o.q=v.texcoord;
   #if UNITY_UV_STARTS_AT_TOP
    if(_MainTex_TexelSize.y<0)o.q.y=1-o.q.y;
   #endif
   return o;
  }
  float3 viewAt(float2 uv){
   float z=LinearEyeDepth(SAMPLE_DEPTH_TEXTURE_LOD(_CameraDepthTexture,float4(uv,0,0)));
   return float3((uv*2.-1.)*_Lens.xy,-1)*z;
  }
  half ao(float2 uv,float2 pixel){
   float3 p=viewAt(uv);
   float3 normal=cross(ddx(p),ddy(p));
   normal*=rsqrt(max(1e-18,dot(normal,normal)));
   normal*=sign(dot(normal,-p));
   if(p.z< -75.||abs(dot(p,normal))<.00001)return 0.;
   float seed=frac(52.982*frac(dot(pixel,float2(.06711056,.00583715))));
   float2 dir=float2(cos(6.283*seed),sin(6.283*seed));
   float radius=clamp(-p.z*.069,.39,2.55);
   float pixels=clamp(-.5*radius*_ScreenParams.y/(p.z*_Lens.y),4.,.119*_ScreenParams.y);
   float total=0.;
   [unroll] for(int j=0;j<12;j++){
    dir=float2(-.73737*dir.x-.67549*dir.y,.67549*dir.x-.73737*dir.y);
    float f=(j+.36+seed*.59)*.0833;
    float2 off=round(dir*(1.5+pixels*f*f))/_ScreenParams.xy;
    float3 delta=viewAt(uv+off)-p;
    float len=max(length(delta),.0001);
    total+=max(0.,dot(normal,delta)/len-.062)*(1.-smoothstep(radius*.06,radius*1.08,len));
   }
   return min(.72,total*.183)*(1.-smoothstep(45.,75.,-p.z));
  }
  sampler2D _Cavity;
  float4 _CavityPixel;
  half4 cavity(Vary i):SV_Target{
   return half4(ao(i.q,i.pos.xy),-viewAt(i.q).z,0,1);
  }
  // Spatial filtering is range-weighted to keep sky and foreground separate.
  half smoothOcclusion(float2 uv,float2 depthUv){
   float dist=-viewAt(depthUv).z;
   float acc=0.,w=0.;
   float tolerance=max(.039,.021*dist);
   [unroll] for(int j=-1;j<=1;j++){
    [unroll] for(int k=-1;k<=1;k++){
     float2 sampleAt=uv+float2(j,k)*_CavityPixel.xy;
     float2 value=tex2D(_Cavity,sampleAt).rg;
     float weight=saturate(1.-abs(value.y-dist)/tolerance)*(3.-float(k*k+j*j));
     acc+=value.x*weight;w+=weight;
    }
   }
   return acc/max(.001,w);
  }
  float4x4 _Space;
  sampler3D _CampusVolume;
  // Reflect screen-visible geometry in rain. A missed ray contributes nothing.
  half3 rainReflection(half3 col,Vary i){
   float3 p=viewAt(i.q);
   float3 wp=mul(_Space,float4(p,1.)).xyz;
   float3 up=_Space[1].xyz;
   float3 geo=cross(ddx(p),ddy(p));
   float flat=abs(dot(geo,up))*rsqrt(max(1.e-18,dot(geo,geo)));
   if(wp.y>.58||wp.y<-.32||p.z< -42.||flat<.954)return col;
   float3 coord=(wp+float3(120,.51,111))/float3(308,26,210);
   half outside=smoothstep(.39,.85,tex3Dlod(_CampusVolume,float4(coord,0)).r);
   float3 v=normalize(p);
   if(outside<.02||dot(v,up)>-.025)return col;
   float3 r=reflect(v,up);
   float n=frac(52.982*frac(dot(i.pos.xy,float2(.06711056,.00583715))));
   float t=.135+.056*n;
   float2 h=wp.xz;
   float w=sin(dot(h,float2(4.,12.))+_ShipaiClimate.w)*.0012+sin(dot(h,float2(12.,7.)))*.0011;
   r.xy+=float2(w,(n-.5)*.017+w*3.);
   float2 uv=0.;
   float hit=0.,prev=0.;
   [loop]for(int j=0;j<19;j++){
    t=t*1.193+.125;
    float3 rp=p+t*r;
    if(rp.z>-.05)break;
    uv=.5-.5*(rp.xy/_Lens.xy)/rp.z;
    if(any(abs(uv-.5)>.499))break;
    float dh=viewAt(uv).z-rp.z;
    if(dh>0. && dh<.47+t*.24){hit=1.;break;}
    prev=t;
   }
   if(hit==0.)return col;
   [unroll]for(int b=0;b<3;b++){
    float mid=(t+prev)*.5;
    float3 rp=p+r*mid;
    uv=.5-.5*(rp.xy/_Lens.xy)/rp.z;
    if(viewAt(uv).z>rp.z)t=mid;else prev=mid;
   }
   float fade=saturate((.5-max(abs(uv.x-.5),abs(uv.y-.5)))*12.);
   float2 target=i.uv+(uv-i.q)*float2(1,sign(_MainTex_TexelSize.y));
   half3 mirror=tex2Dlod(_MainTex,float4(target,0,0)).rgb;
   half shine=.073+.37*pow(saturate(1.+dot(v,up)),3.);
   return lerp(col,mirror*(1.+.46*_ShipaiClimate.z),fade*outside*shine*smoothstep(.55,1.05,t));
  }
  half4 frag(Vary i):SV_Target{
   half3 col=tex2D(_MainTex,i.uv).rgb;
   half occ=0.;
   if(_Contact>.5)occ=smoothOcclusion(i.uv,i.q);

   // Small-area, edge-aware detail recovery and a low-strength glow on the brightest lamps.
   float2 off=abs(_MainTex_TexelSize.xy)*.78;
   half3 blur=(tex2D(_MainTex,i.uv+off).rgb+tex2D(_MainTex,i.uv-off).rgb+
               tex2D(_MainTex,i.uv+float2(off.x,-off.y)).rgb+tex2D(_MainTex,i.uv+float2(-off.x,off.y)).rgb)*.25;
   half3 diff=abs(col-blur);
   half contrast=max(max(diff.x,diff.y),diff.z);
   half aa=smoothstep(.033,.191,contrast);
   col=lerp(col,blur,.32*aa)+clamp((col-blur)*.093,-.013,.014)*(1.-aa);
   if(_ShipaiClimate.y>.5&&_Contact>.5)col=rainReflection(col,i);
   col*=1.-occ*half3(1.08,1.135,1.17);
   col+=max(0.,blur-.805)*.089;
   col=max(col,0.);
   half Y=dot(col,half3(.2126,.7152,.0722));
   col=lerp(Y.xxx,col,.92);
   col=col*(1.093-.061*col)-.008;
   col+=half3(.002,.0045,.007)*saturate(1.-Y*3.);
   float2 radial=i.uv-.5;
   col*=1.036-.253*dot(radial,radial);
   return half4(saturate(col),1);
  }
  ENDCG
  Pass{
   CGPROGRAM
   #pragma target 3.5
   #pragma vertex vert
   #pragma fragment cavity
   ENDCG
  }
  Pass{
   CGPROGRAM
   #pragma target 3.5
   #pragma vertex vert
   #pragma fragment frag
   ENDCG
  }
 }
}
