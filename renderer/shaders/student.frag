#version 450 core

#include "common.glsl"

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vTint;
in vec3 vStrand;
in float vSurface;
in vec3 vBindPos;
in float vViewDepth;

out vec4 fragColor;

uniform sampler3D uSkyGi;
uniform sampler3D uLampGi;
uniform sampler3D uDirGi;
uniform int uHasTripleGi;

uniform vec3 uCameraPos;
uniform vec3 uSunDir;
uniform float uNight;
uniform float uRain;
uniform float uDusk;
uniform vec4 uGiA;
uniform vec4 uGiB;

void main() {
    vec3 N = normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(uCameraPos - vWorldPos);
    vec3 L = normalize(uSunDir);
    vec3 H = normalize(L + V);

    vec3 skyGI = vec3(0.42, 0.48, 0.56);
    vec3 lampGI = vec3(0.0);
    float open = 0.85;
    if (uHasTripleGi != 0) {
        vec3 gp = ((vWorldPos + N * 0.25) * vec3(1.0, 1.0, -1.0) + vec3(120.0, 0.0, 111.0)) /
                  vec3(308.0, 26.0, 210.0);
        vec4 sTex = texture(uSkyGi, gp);
        vec4 lTex = texture(uLampGi, gp);
        vec4 dTex = texture(uDirGi, gp);
        open = sTex.a;
        vec3 bentDir = normalize(dTex.rgb * 2.0 - 1.0 + vec3(0.0, 1e-4, 0.0));
        float dirMod = mix(1.0, 0.76 + 0.46 * (dot(N, bentDir) * 0.5 + 0.5), dTex.a * 0.75);
        skyGI = (sTex.rgb * sTex.rgb) * 2.0 * dirMod * mix(vec3(1.0), vec3(1.18, 0.82, 0.64), uDusk) *
                mix(1.0, uGiA.w, uRain) * mix(1.0, uGiA.z, uNight);
        lampGI = (lTex.rgb * lTex.rgb) * uGiB.x * mix(0.65, 1.15, uNight) *
                 (1.0 - 0.85 * smoothstep(0.55, 0.92, open));
    }

    float up = clamp(0.5 + 0.5 * N.y, 0.0, 1.0);
    vec3 skyTone = mix(vec3(0.56, 0.64, 0.74), vec3(0.68, 0.46, 0.36), uDusk) *
                   mix(1.0, 0.62, uRain) * mix(1.0, 0.16, uNight);
    vec3 hemiFill = skyTone * mix(vec3(0.62, 0.47, 0.40), vec3(1.0), up) * (0.24 + 0.34 * open);

    float ndl = max(dot(N, L), 0.0);
    float glint = max(dot(H, N), 0.0);
    float rim = pow(clamp(1.0 - abs(dot(V, N)), 0.0, 1.0), 3.0);
    float sunVis = mix(0.15, 1.0, smoothstep(0.10, 0.65, open)) * (1.0 - uNight) * (1.0 - 0.82 * uRain);
    vec3 sunCol = mix(vec3(1.5, 1.42, 1.28), vec3(1.4, 0.8, 0.42), uDusk) * sunVis;

    vec3 irr = sunCol * ndl / kPi * 1.4 + skyGI * max(uGiA.x, 0.52) + hemiFill + lampGI +
               vec3(uGiA.y) * mix(1.0, 0.45, uNight) + 0.06 * max(N.y, 0.0);
    vec3 c = vTint * irr;

    float soft = 0.22 + 0.45 * open;
    float kind = vSurface;
    if (kind > 0.5 && kind < 2.5) {
        // Skin subsurface wrap
        float wrap = clamp(0.225 + 0.775 * dot(N, L), 0.0, 1.0) - ndl;
        vec3 glow = wrap * sunVis * vec3(1.0, 0.627, 0.35) + soft * vec3(0.136, 0.071, 0.049);
        c = vTint * (irr * 0.92 + glow) + vec3(1.0, 0.88, 0.79) * (0.04 * sunVis * pow(glint, 24.0)) + 0.02 * soft * rim;
    } else if (kind > 2.5 && kind < 4.5) {
        // Eyes
        c += sunVis * pow(glint, 120.0) * 0.5 + soft * 0.14 * pow(max(dot(N, normalize(V + vec3(0.35, 0.8, 0.29))), 0.0), 50.0);
    } else if ((kind > 4.5 && kind < 5.5) || kind > 11.5) {
        // Hair anisotropic highlight
        float d = dot(vStrand, H);
        float shine = pow(clamp(1.0 - d * d, 0.0, 1.0), 19.0);
        c = c * 0.90 + vec3(0.10, 0.09, 0.085) * shine * sunVis * (0.02 + 0.98 * glint * glint) +
            vec3(0.05, 0.05, 0.06) * soft * rim * max(N.y, 0.0);
    } else if (kind > 6.5) {
        // Uniform cloth rim & gentle sheen
        c += vec3(0.72, 0.81, 1.0) * (rim * soft * 0.045 + sunVis * 0.03 * pow(glint, 16.0));
    }

    fragColor = vec4(max(c, vec3(0.0)), 1.0);
}
