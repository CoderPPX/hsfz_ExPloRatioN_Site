Shader "Shipai/StudentContact" {
 SubShader {
  Tags { "Queue"="Transparent-15" "RenderType"="Transparent" "DisableBatching"="True" }
  Pass {
   ZWrite Off Cull Off Blend SrcAlpha OneMinusSrcAlpha
   CGPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #include "UnityCG.cginc"
   struct Out { float4 p:SV_POSITION; half2 uv:TEXCOORD0; };
   Out vert(float4 v:POSITION, float2 t:TEXCOORD0) {
    Out o;o.p=UnityObjectToClipPos(v);o.uv=t;return o;
   }
   half4 frag(Out i):SV_Target {
    half v=saturate(1-dot(i.uv,i.uv));return half4(.018,.025,.037,.57*v*v);
   }
   ENDCG
  }
 }
}
