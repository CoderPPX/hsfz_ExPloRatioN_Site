#version 450 core

layout(location = 0) in vec4 aPosRad; // xyz=worldPos, w=radius

uniform mat4 uViewProj;

out vec2 vQuad;

void main() {
    vec2 corners[6] = vec2[6](
        vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(1.0, 1.0),
        vec2(-1.0, -1.0), vec2(1.0, 1.0),  vec2(-1.0, 1.0)
    );
    vec2 c = corners[gl_VertexID];
    vQuad = c;
    vec3 wp = aPosRad.xyz + vec3(c.x * aPosRad.w, 0.015, c.y * aPosRad.w);
    gl_Position = uViewProj * vec4(wp, 1.0);
}
