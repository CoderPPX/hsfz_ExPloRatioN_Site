#version 450 core

layout(location = 0) in vec3 aPos;
layout(location = 2) in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform vec4 uUvXform;
uniform vec4 uClipPlane;
uniform int uUseClipPlane;

out vec2 vUv;

void main() {
    vec4 wp = uModel * vec4(aPos, 1.0);
    vUv = aUv * uUvXform.zw + uUvXform.xy;
    gl_ClipDistance[0] = (uUseClipPlane != 0) ? dot(wp, uClipPlane) : 1.0;
    gl_Position = uViewProj * wp;
}
