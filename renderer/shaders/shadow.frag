#version 450 core

in vec2 vUv;

uniform sampler2D uDiffuseMap;
uniform uint uMatFlags;
uniform float uAlphaTest;

const uint kMatAlphaTest   = 1u << 9;
const uint kRuntimeHasDiff = 1u << 17;

void main() {
    if ((uMatFlags & kMatAlphaTest) != 0u && (uMatFlags & kRuntimeHasDiff) != 0u) {
        if (texture(uDiffuseMap, vUv).a < uAlphaTest) {
            discard;
        }
    }
}
