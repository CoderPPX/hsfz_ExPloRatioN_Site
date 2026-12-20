#ifndef SHIPAI_LIGHT
#define SHIPAI_LIGHT
sampler3D _CampusVolume;
sampler2D _CampusSun;
float4 _SunAxisX,_SunAxisY,_SunAxisZ,_SunTile;
float4 _ShipaiClimate;
float4 _PeopleTile,_PeopleSize;
sampler2D _PeopleSun;
half movingSun(float3 wp,half3 n){
 if(_PeopleTile.w<1.)return 1.;
 float3 p=wp-_PeopleTile.xyz+.018*n;
 float fade=1.-smoothstep(.75,1.,length(p)/_PeopleTile.w);
 if(fade<.001)return 1.;
 float2 q=float2(dot(p,_SunAxisX.xyz),dot(p,_SunAxisY.xyz))*(.5/_PeopleTile.w)+.5;
 float d=dot(_SunAxisZ.xyz,p)+.032;
 float2 grid=q*_PeopleSize.x-.5;
 float2 uv=(floor(grid)+.5)*_PeopleSize.y,f=frac(grid);
 float2 u=float2(_PeopleSize.y,0);
 half a=step(tex2Dlod(_PeopleSun,float4(uv,0,0)).r,d);
 half b=step(tex2Dlod(_PeopleSun,float4(uv+u,0,0)).r,d);
 half c=step(tex2Dlod(_PeopleSun,float4(uv+u.yx,0,0)).r,d);
 half e=step(tex2Dlod(_PeopleSun,float4(uv+u.xx,0,0)).r,d);
 return lerp(1.,lerp(lerp(a,b,f.x),lerp(c,e,f.x),f.y),fade*.93);
}
half _CampusReady;
half2 ShipaiProbe(float3 wp,half3 n){
 float3 uv=(wp+n*.30+float3(120,0,111))/float3(308,26,210);
 float3 edge=min(uv,1.-uv)*float3(80.,12.,80.);
 half k=saturate(min(min(edge.x,edge.z),edge.y+1.0));
 return lerp(half2(.96,0),tex3Dlod(_CampusVolume,float4(uv,0)).rg,k*_CampusReady);
}
half ShipaiSun(float3 wp,half3 n,half openness){
 float3 L=_SunAxisZ.xyz;
 float px=_SunAxisY.w;
 float3 p=wp-_SunTile.xyz+n*(.024+px*.8);
 float2 q=float2(dot(p,_SunAxisX.xyz),dot(p,_SunAxisY.xyz))*(.5/_SunTile.w)+.5;
 float fade=saturate((.499-max(abs(q.x-.5),abs(q.y-.5)))*12.);
 half fallback=smoothstep(.29,.79,openness);
 if(fade<.001||_CampusReady<.5)return fallback;
 float texel=_SunAxisX.w;
 float d=dot(L,p)+.022+px*.36;
 float2 grid=q/texel-.5, f=frac(grid);
 float2 uv=(floor(grid)+.5)*texel;
 float2 dx=float2(texel,0),dy=dx.yx;
 float2 slope=-px*float2(dot(n,_SunAxisX.xyz),dot(n,_SunAxisY.xyz))/max(.18,dot(n,L));
 float a=d-dot(f,slope);
 half x0=step(tex2Dlod(_CampusSun,float4(uv,0,0)).r,a);
 half x1=step(tex2Dlod(_CampusSun,float4(uv+dx,0,0)).r,a+slope.x);
 half y0=step(tex2Dlod(_CampusSun,float4(uv+dy,0,0)).r,a+slope.y);
 half y1=step(tex2Dlod(_CampusSun,float4(uv+dx+dy,0,0)).r,a+slope.x+slope.y);
 half s=lerp(lerp(x0,x1,f.x),lerp(y0,y1,f.x),f.y);
 return lerp(fallback,s,fade)*movingSun(wp,n);
}
// Diffuse sky, warm reflected ground light and a field of overhead luminaires.
half3 ShipaiDiffuse(float3 wp,half3 n,half2 probe,half sun){
 half dusk=1-saturate(abs(_ShipaiClimate.x-1)),rain=_ShipaiClimate.y,night=_ShipaiClimate.z;
 half k=probe.x,lit=probe.y;
 half up=n.y*.5+.5;
 half3 shade=lerp(half3(.386,.318,.273),half3(.504,.676,.91),up);
 shade=lerp(shade,half3(.45,.51,.7),dusk*.65);
 shade=lerp(shade,half3(.535,.62,.699),rain*.75);
 shade*=lerp(1.,.142,night)*(.115+.813*k*k);
 half bounce=(1.-k)*(.106+.118*up);
 half3 inside=half3(1,.89,.737)*(bounce+(.615+.42*up)*lit)*lerp(1.,.69,night);
 half3 beam=lerp(half3(1.39,1.204,.963),half3(1.84,.844,.347),dusk);
 beam=lerp(beam,half3(.195,.222,.26),rain)*(1.-.91*night);
 half direct=saturate(dot(_SunAxisZ.xyz,n));
 return shade+inside+beam*(sun*direct);
}
#endif
