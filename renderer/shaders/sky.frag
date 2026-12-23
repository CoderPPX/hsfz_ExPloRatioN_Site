#version 450 core

#include "common.glsl"

in vec2 vNdc;
out vec4 fragColor;

uniform mat4 uInvViewProj;
uniform vec3 uSunDir;
uniform float uNight;
uniform float uDusk;
uniform float uRain;

void main() {
    vec4 pNear = uInvViewProj * vec4(vNdc, 1.0, 1.0);
    vec4 pFar  = uInvViewProj * vec4(vNdc, 0.001, 1.0);
    vec3 dir = normalize(pFar.xyz / pFar.w - pNear.xyz / pNear.w);

    float h = clamp(dir.y, 0.0, 1.0);
    vec3 dayHorizon = vec3(0.68, 0.80, 0.94);
    vec3 dayZenith  = vec3(0.18, 0.42, 0.82);
    vec3 duskHorizon = vec3(0.95, 0.56, 0.34);
    vec3 duskZenith  = vec3(0.24, 0.28, 0.56);
    vec3 nightHorizon = vec3(0.05, 0.08, 0.14);
    vec3 nightZenith  = vec3(0.015, 0.025, 0.055);

    vec3 horizon = mix(dayHorizon, duskHorizon, uDusk);
    vec3 zenith  = mix(dayZenith, duskZenith, uDusk);
    horizon = mix(horizon, nightHorizon, uNight);
    zenith  = mix(zenith, nightZenith, uNight);

    vec3 rainTint = vec3(0.32, 0.38, 0.44) * mix(1.0, 0.25, uNight);
    horizon = mix(horizon, rainTint, uRain * 0.65);
    zenith  = mix(zenith, rainTint * 0.72, uRain * 0.65);

    vec3 col = mix(horizon, zenith, pow(h, 0.55));
    float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
    vec3 sunCol = mix(vec3(1.0, 0.94, 0.84), vec3(1.0, 0.58, 0.32), uDusk);
    col += sunCol * (pow(sunAmt, 380.0) * 2.2 + pow(sunAmt, 12.0) * 0.16) * (1.0 - uNight) * (1.0 - uRain * 0.85);

    // Subtle ground haze below horizon
    if (dir.y < 0.0) {
        col = mix(horizon, horizon * 0.55, clamp(-dir.y * 4.0, 0.0, 1.0));
    }

    fragColor = vec4(max(col, vec3(0.0)), 1.0);
}
