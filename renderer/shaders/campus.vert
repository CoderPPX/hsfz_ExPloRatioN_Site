#version 450 core

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
layout(location = 3) in vec4 aColor;
layout(location = 4) in uint aExtra;

uniform mat4 uModel;
uniform mat4 uNormalMat;
uniform mat4 uViewProj;
uniform vec4 uUvXform; // offset.xy, repeat.zw
uniform vec4 uClipPlane;
uniform int uUseClipPlane;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec2 vUv;
out vec3 vVertexColor;
out float vViewDepth;

uniform mat4 uView;

void main() {
    vec4 wp = uModel * vec4(aPos, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(uNormalMat) * aNormal);
    vUv = aUv * uUvXform.zw + uUvXform.xy;
    vVertexColor = aColor.rgb;
    vec4 vp = uView * wp;
    vViewDepth = -vp.z;
    if (uUseClipPlane != 0) {
        gl_ClipDistance[0] = dot(wp, uClipPlane);
    } else {
        gl_ClipDistance[0] = 1.0;
    }
    gl_Position = uViewProj * wp;
}
