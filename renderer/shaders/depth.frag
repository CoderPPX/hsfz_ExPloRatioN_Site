#version 450 core

in vec2 vUv;

uniform sampler2D uDiffuseMap;
uniform uint uMatFlags;
uniform float uAlphaTest;

const uint kMatFoliage     = 1u << 6;
const uint kMatAlphaTest   = 1u << 9;
const uint kRuntimeHasDiff = 1u << 17;

void main() {
    if ((uMatFlags & kMatAlphaTest) != 0u && (uMatFlags & kRuntimeHasDiff) != 0u) {
        float cutoff = ((uMatFlags & kMatFoliage) != 0u) ? max(uAlphaTest, 0.45) : uAlphaTest;
        if (texture(uDiffuseMap, vUv).a < cutoff) {
            discard;
        }
    }
}
