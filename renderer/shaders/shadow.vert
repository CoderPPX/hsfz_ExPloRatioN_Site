#version 450 core

layout(location = 0) in vec3 aPos;
layout(location = 2) in vec2 aUv;

uniform mat4 uLightSpaceMat;
uniform mat4 uModel;
uniform vec4 uUvXform;

out vec2 vUv;

void main() {
    vUv = aUv * uUvXform.zw + uUvXform.xy;
    gl_Position = uLightSpaceMat * (uModel * vec4(aPos, 1.0));
}
