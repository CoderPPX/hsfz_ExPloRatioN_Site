#version 450 core

#include "common.glsl"

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uHdrColor;
uniform sampler2D uAoTex;
uniform sampler2D uBloomTex;
uniform sampler2D uDepthTex;

uniform mat4 uInvViewProj;
uniform vec3 uCameraPos;
uniform float uNight;
uniform vec4 uTone; // exposure, aces/reinhard blend, contrast, saturation
uniform float uAoStrength;
uniform float uBloomStrength;
uniform int uEnableAo;
uniform int uEnableBloom;

vec3 linearToSrgb(vec3 c) {
    c = clamp(c, 0.0, 1.0);
    vec3 lo = c * 12.92;
    vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;
    return mix(hi, lo, lessThanEqual(c, vec3(0.0031308)));
}

vec3 applyTone(vec3 col) {
    vec3 c = max(col, vec3(0.0));
    vec3 x = c * uTone.x;
    vec3 aces = acesFilmic(x);
    vec3 tm = mix(aces, c / (1.0 + c), uTone.y);
    tm = clamp((tm - 0.5) * uTone.z + 0.5, 0.0, 1.0);
    float lum = dot(tm, vec3(0.2126, 0.7152, 0.0722));
    return clamp(mix(vec3(lum), tm, uTone.w), 0.0, 1.0);
}

void main() {
    vec3 hdr = texture(uHdrColor, vUv).rgb;
    float depth = texture(uDepthTex, vUv).r;

    if (depth > 1e-5) {
        if (uEnableAo != 0) {
            float ao = texture(uAoTex, vUv).r;
            // Protect bright emissive lights & specular peaks from AO darkening
            float peak = max(hdr.r, max(hdr.g, hdr.b));
            float protect = smoothstep(2.2, 0.65, peak);
            hdr *= mix(1.0, ao, uAoStrength * protect);
        }

        // Reconstruct world position (Reverse-Z, GL_ZERO_TO_ONE depth)
        vec4 ndc = vec4(vUv * 2.0 - 1.0, depth, 1.0);
        vec4 wpH = uInvViewProj * ndc;
        vec3 wp = wpH.xyz / max(wpH.w, 1e-6);
        vec3 ray = wp - uCameraPos;
        float dist = length(ray);

        float ax = abs(wp.x);
        float az = abs(wp.z - 3.0);

        // Subtle exposure rolloff inside covered passages viewed from outdoors
        float recess = smoothstep(32.55, 35.65, ax) *
                       (1.0 - smoothstep(43.77, 44.65, ax)) *
                       (1.0 - smoothstep(24.7, 25.4, az));
        float groundMask = 1.0 - smoothstep(3.36, 4.05, wp.y);
        float adaption = smoothstep(8.0, 38.0, dist);
        hdr *= 1.0 - recess * adaption * mix(vec3(0.46, 0.39, 0.31), vec3(0.32, 0.28, 0.26), groundMask);

        // Polished terrazzo & upper corridor ceiling-light reflection pools
        float fy = mod(wp.y + 0.1, 4.05) - 0.1;
        if (abs(fy - (wp.y < 0.2 ? 0.021 : 0.161)) < 0.065 &&
            ax > 32.57 && ax < 43.97 && az < 25.0 && dist < 33.0) {
            if (ray.y < -0.02 && (ax < 35.73 || wp.y < 0.2)) {
                float plaza = float(wp.y < 0.2);
                vec2 reflected = wp.xz + ray.xz * mix(3.24, 3.43, plaza) / abs(ray.y);
                float rx = abs(reflected.x);
                vec2 q = vec2(
                    rx - mix(34.34, rx < 37.52 ? 34.98 : 39.98, plaza),
                    mod(reflected.y - 3.0 + mix(2.37, 0.0, plaza), 5.0) - 2.5
                );
                float edgeFade = 1.0 - smoothstep(22.0, 32.0, dist);
                float size = 0.31 + dist * 0.084;
                float shine = exp(-dot(q, q) / (size * size));
                float glowAmt = exp(-abs(1.9 * (ax - 34.34))) + 0.65 * exp(-abs(1.6 * (ax - 39.96)));
                float lightBoost = mix(1.0, 1.35, uNight);
                hdr += edgeFade * vec3(0.96, 0.98, 1.0) * lightBoost *
                       (0.34 * shine / (1.0 + dist * 0.206) + 0.075 * glowAmt);
                if (plaza < 0.5) {
                    hdr *= 0.80 + 0.22 * clamp(min(ax - 32.53, 35.76 - ax), 0.0, 1.0);
                }
            }
        }
    }

    if (uEnableBloom != 0) {
        vec3 bloom = texture(uBloomTex, vUv).rgb;
        hdr += bloom * uBloomStrength;
    }

    // Subtle cinematic edge vignette
    vec2 centered = vUv - 0.5;
    float vig = 1.0 - dot(centered, centered) * 0.14;
    hdr *= vig;

    vec3 mapped = applyTone(hdr);
    fragColor = vec4(linearToSrgb(mapped), 1.0);
}
