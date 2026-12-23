#version 450 core

#include "common.glsl"
#include "reflections.glsl"

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec2 vUv;
in vec3 vVertexColor;
in float vViewDepth;

out vec4 fragColor;

uniform sampler2D uDiffuseMap;
uniform sampler2D uNormalRoughMap;
uniform sampler3D uSkyGi;
uniform sampler3D uLampGi;
uniform sampler3D uDirGi;
uniform sampler2D uErosionMap;
uniform sampler2D uMicroNormalMap;
// unit 7: uCampusProbes (declared in reflections.glsl)
uniform sampler2DArray uShadowMap;
uniform sampler2D uPlanarReflectTex;

uniform mat4 uLightSpaceMats[3];
uniform vec4 uCascadeSplits; // x=c0 far, y=c1 far, z=c2 far
uniform mat4 uPlanarReflectMat;
uniform float uWaterReflectOn;
uniform float uMirrorReflectOn;
uniform float uInReflectPass;

uniform vec3 uCameraPos;
uniform vec3 uSunDir;
uniform float uTime;
uniform float uNight;
uniform float uRain;
uniform float uDusk;
uniform int uHasTripleGi;

uniform vec4 uGiA;  // skyGain, skyFloor, nightSky, rainSky
uniform vec4 uGiB;  // lampGain, lampOffset, dirWeight, dirMin

uniform vec4 uMatColor;  // rgba
uniform vec4 uMatParams; // roughness, metalness, alphaTest, normalGain
uniform uint uMatFlags;

const uint kMatUnlit       = 1u << 0;
const uint kMatTransparent = 1u << 1;
const uint kMatDoubleSide  = 1u << 2;
const uint kMatAntiTile    = 1u << 3;
const uint kMatMirror      = 1u << 4;
const uint kMatWater       = 1u << 5;
const uint kMatFoliage     = 1u << 6;
const uint kMatLight       = 1u << 7;
const uint kMatExtWindow   = 1u << 8;
const uint kMatAlphaTest    = 1u << 9;
const uint kMatVertexColor  = 1u << 10;
const uint kMatAdditiveBeam = 1u << 11;
const uint kMatBrushed      = 1u << 12;
const uint kRuntimeHasNR    = 1u << 16;
const uint kRuntimeHasDiff  = 1u << 17;

vec3 perturbNormal(vec3 N, vec3 worldPos, vec2 uv, vec2 slopes) {
    vec3 q0 = dFdx(worldPos);
    vec3 q1 = dFdy(worldPos);
    vec2 st0 = dFdx(uv);
    vec2 st1 = dFdy(uv);
    vec3 Nperp = normalize(N);
    vec3 T = q0 * st1.t - q1 * st0.t;
    vec3 B = q1 * st0.s - q0 * st1.s;
    float maxLen = max(dot(T, T), dot(B, B));
    if (maxLen < 1e-10) {
        return Nperp;
    }
    float invMax = inversesqrt(maxLen);
    mat3 tbn = mat3(T * invMax, B * invMax, Nperp);
    return normalize(tbn * vec3(-slopes.x, -slopes.y, 1.0));
}

float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float sampleShadowCascade(int cascade, vec3 worldPos, vec3 N, float ndl) {
    float normalBias = (cascade == 0) ? 0.045 : (cascade == 1 ? 0.14 : 0.36);
    float depthBias  = (cascade == 0) ? 0.00055 : (cascade == 1 ? 0.0012 : 0.0024);
    depthBias += (1.0 - ndl) * ((cascade == 0) ? 0.0009 : 0.0018);

    vec4 sc = uLightSpaceMats[cascade] * vec4(worldPos + N * normalBias, 1.0);
    vec3 proj = sc.xyz / max(sc.w, 1e-5);
    vec2 uv = proj.xy * 0.5 + 0.5;
    float z = proj.z * 0.5 + 0.5;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || z > 1.0 || z < 0.0) {
        return 1.0;
    }

    vec2 texel = vec2(1.0 / 2048.0);
    float rot = hash21(gl_FragCoord.xy) * 6.2831853;
    float sr = sin(rot), cr = cos(rot);
    mat2 rm = mat2(cr, -sr, sr, cr);

    const vec2 disk[9] = vec2[9](
        vec2(0.0, 0.0),
        vec2(0.32, 0.04), vec2(-0.24, 0.45),
        vec2(-0.52, -0.25), vec2(0.30, -0.62),
        vec2(0.75, 0.32), vec2(-0.78, 0.36),
        vec2(-0.18, -0.88), vec2(0.72, -0.64)
    );
    float spread = (cascade == 0) ? 1.8 : (cascade == 1 ? 1.6 : 1.3);
    float vis = 0.0;
    for (int i = 0; i < 9; ++i) {
        float d = texture(uShadowMap, vec3(uv + (rm * disk[i]) * texel * spread, float(cascade))).r;
        vis += (z - depthBias <= d) ? 1.0 : 0.0;
    }
    return vis / 9.0;
}

float calcSunShadow(vec3 worldPos, vec3 N, float ndl) {
    if (uNight > 0.96 || vViewDepth > uCascadeSplits.z) {
        return 1.0;
    }
    if (vViewDepth < uCascadeSplits.x) {
        float s0 = sampleShadowCascade(0, worldPos, N, ndl);
        float blend = smoothstep(uCascadeSplits.x - 4.0, uCascadeSplits.x, vViewDepth);
        if (blend > 0.01) {
            float s1 = sampleShadowCascade(1, worldPos, N, ndl);
            return mix(s0, s1, blend);
        }
        return s0;
    }
    if (vViewDepth < uCascadeSplits.y) {
        float s1 = sampleShadowCascade(1, worldPos, N, ndl);
        float blend = smoothstep(uCascadeSplits.y - 10.0, uCascadeSplits.y, vViewDepth);
        if (blend > 0.01) {
            float s2 = sampleShadowCascade(2, worldPos, N, ndl);
            return mix(s1, s2, blend);
        }
        return s1;
    }
    float s2 = sampleShadowCascade(2, worldPos, N, ndl);
    float fade = smoothstep(uCascadeSplits.z - 25.0, uCascadeSplits.z, vViewDepth);
    return mix(s2, 1.0, fade);
}

void main() {
    bool isUnlit      = (uMatFlags & kMatUnlit) != 0u;
    bool isDoubleSide = (uMatFlags & kMatDoubleSide) != 0u;
    bool isAntiTile   = (uMatFlags & kMatAntiTile) != 0u;
    bool isAlphaTest  = (uMatFlags & kMatAlphaTest) != 0u;
    bool useVCol      = (uMatFlags & kMatVertexColor) != 0u;
    bool hasDiff      = (uMatFlags & kRuntimeHasDiff) != 0u;
    bool hasNR        = (uMatFlags & kRuntimeHasNR) != 0u;
    bool isLight      = (uMatFlags & kMatLight) != 0u;
    bool isWater      = (uMatFlags & kMatWater) != 0u;
    bool isMirror     = (uMatFlags & kMatMirror) != 0u;
    bool isFoliage    = (uMatFlags & kMatFoliage) != 0u;
    bool isGlass      = (uMatFlags & kMatExtWindow) != 0u;
    bool isBrushed    = (uMatFlags & kMatBrushed) != 0u;

    vec4 base = uMatColor;
    if (useVCol) {
        base.rgb *= vVertexColor;
    }
    if (hasDiff) {
        vec4 texCol = texture(uDiffuseMap, vUv);
        if (isAntiTile) {
            vec2 atUv = (mat2(0.7986, -0.6018, 0.6018, 0.7986) * vUv) * 0.41 + vec2(0.37, 0.61);
            vec4 texAlt = texture(uDiffuseMap, atUv);
            float atMask = texture(uErosionMap, vWorldPos.xz * 0.045 + vWorldPos.xy * 0.025).g;
            texCol = mix(texCol, texAlt, smoothstep(0.30, 0.72, atMask) * 0.52);
        }
        base *= texCol;
    }

    if (isAlphaTest && base.a < (isFoliage ? max(uMatParams.z, 0.45) : uMatParams.z)) {
        discard;
    }

    if ((uMatFlags & kMatAdditiveBeam) != 0u) {
        float beamAlpha = 0.045 + 0.34 * pow(clamp(vUv.y, 0.0, 1.0), 3.0);
        fragColor = vec4(base.rgb, beamAlpha);
        return;
    }

    if (isUnlit || isLight) {
        // Linear HDR boost so night lamps & signs trigger crisp Bloom
        float boost = isLight ? mix(1.55, 3.6, uNight) : 1.0;
        fragColor = vec4(base.rgb * boost, base.a);
        return;
    }

    vec3 nFace = normalize(vWorldNormal);
    if (isDoubleSide && !gl_FrontFacing) {
        nFace = -nFace;
    }

    vec3 V = normalize(uCameraPos - vWorldPos);
    float distToCam = length(uCameraPos - vWorldPos);
    float nearDetail = 1.0 - smoothstep(7.0, 29.0, distToCam);

    // Triple RGBA8 3D GI sampling (exact daylight.js mapping)
    vec3 skyTexRgb = vec3(0.68, 0.73, 0.78);
    float openness = 0.90;
    vec4 lampTex = vec4(0.0, 0.0, 0.0, 0.5);
    vec4 dirTex = vec4(0.5, 1.0, 0.5, 0.35);
    if (uHasTripleGi != 0) {
        vec3 probePos = ((vWorldPos + nFace * 0.24 + V * 0.08) * vec3(1.0, 1.0, -1.0) +
                         vec3(120.0, 0.0, 111.0)) / vec3(308.0, 26.0, 210.0);
        vec3 lampPos  = ((vWorldPos + nFace * uGiB.y) * vec3(1.0, 1.0, -1.0) +
                         vec3(120.0, 0.0, 111.0)) / vec3(308.0, 26.0, 210.0);

        vec4 skyTex = texture(uSkyGi, probePos);
        lampTex = texture(uLampGi, lampPos);
        dirTex = texture(uDirGi, probePos);

        float surround = min(probePos.x, min(1.0 - probePos.x, min(probePos.z, 1.0 - probePos.z)));
        float edgeFade = smoothstep(0.0, 0.026, surround);
        skyTex = mix(vec4(0.68, 0.73, 0.78, 0.96), skyTex, edgeFade);
        lampTex = mix(vec4(0.0, 0.0, 0.0, 0.5), lampTex, edgeFade);
        dirTex = mix(vec4(0.5, 1.0, 0.5, 0.35), dirTex, edgeFade);

        skyTexRgb = skyTex.rgb;
        openness = skyTex.a;
    }

    // World-space weathering, drip streaks, wet darkening & rain puddles
    vec3 shape = abs(nFace);
    vec2 planeUV = shape.y > 0.67 ? vWorldPos.xz : vec2(shape.x > 0.67 ? vWorldPos.z : vWorldPos.x, vWorldPos.y);
    vec3 aging = texture(uErosionMap, planeUV * vec2(0.159, 0.119) + 0.02).rgb;
    vec3 macro = texture(uErosionMap, planeUV * vec2(0.037, 0.031) + 0.17).rgb;
    vec3 speck = texture(uMicroNormalMap, planeUV * 0.74).rgb;

    float rough = clamp(uMatParams.x, 0.045, 0.98);
    float metalness = clamp(uMatParams.y, 0.0, 1.0);
    float wet = 0.0;
    float puddle = 0.0;
    vec3 N = nFace;

    if (!isFoliage && !isGlass && !isMirror && !isWater) {
        float weatherWeight = isAntiTile ? 0.85 : 0.32;
        float mask = aging.g - 0.465;
        float macroShift = (macro.r - 0.5) * 0.11 * weatherWeight;
        base.rgb *= vec3(1.0 + macroShift * 1.12, 1.0 + macroShift * 0.94, 1.0 - macroShift * 0.48);

        float up = smoothstep(0.56, 0.96, nFace.y);
        float groundBand = (1.0 - smoothstep(0.04, 0.58, vWorldPos.y)) * (1.0 - abs(nFace.y));
        float splash = (1.0 - smoothstep(0.04, 0.50, mod(vWorldPos.y + 0.035, 4.05))) *
                       (1.0 - abs(nFace.y)) * clamp(0.55 + aging.r * 0.9, 0.0, 1.25);
        float outside = smoothstep(0.47, 0.80, openness);
        float streakNoise = texture(uErosionMap, planeUV * vec2(0.42, 0.055) + vec2(0.13, 0.0)).r;
        float ledgeMask = smoothstep(0.55, 0.98, fract((vWorldPos.y + 0.08) / 4.05));
        float dripStreak = outside * (1.0 - abs(nFace.y)) * weatherWeight * ledgeMask *
                           smoothstep(0.52, 0.84, streakNoise) * 0.16;

        wet = uRain * outside * up * clamp(0.75 - 0.94 * mask, 0.24, 1.0);
        float stain = weatherWeight * (mask * 0.44 - (0.19 * splash + 0.12 * groundBand * (1.0 - mask) + dripStreak) * (1.0 - mask * 0.5));
        base.rgb *= max(0.42, 1.0 + stain) * mix(1.0, 0.55, wet);
        base.rgb *= mix(vec3(1.0), vec3(0.98, 0.955, 0.90), max(0.0, -stain));
        base.rgb *= mix(vec3(1.0), vec3(0.93, 0.96, 0.90),
                        clamp(groundBand * weatherWeight * (0.35 + 0.55 * aging.g), 0.0, 1.0) * 0.45);

        float localLum = dot(base.rgb, vec3(0.299, 0.587, 0.114));
        float lowSpot = smoothstep(0.58, 0.24, localLum) * 0.45 + smoothstep(0.56, 0.34, macro.b) * 0.65;
        puddle = uRain * outside * up * smoothstep(0.42, 0.74, lowSpot);
        base.rgb *= mix(1.0, 0.74, puddle);

        if (hasNR) {
            vec3 nr = texture(uNormalRoughMap, vUv).rgb;
            vec2 slopes = (nr.rg * 2.0 - 1.0) * uMatParams.w;
            N = perturbNormal(nFace, vWorldPos, vUv, slopes);
            float microR = clamp(0.5 + (nr.b - 0.5) * 1.28, 0.12, 1.15);
            rough = clamp(rough * microR, 0.045, 0.98);
        }
        vec2 micro = (speck.rg - 0.5) * nearDetail * 0.075 * weatherWeight;
        vec3 crossGrain = shape.y > 0.67 ? vec3(micro.x, 0.0, micro.y) : vec3(micro.x, micro.y, -micro.x);
        N = normalize(N + crossGrain);
        if (isBrushed) {
            float line = texture(uErosionMap, planeUV * vec2(2.36, 0.047)).r - 0.5;
            N = normalize(N + vec3(line * 0.055, line * 0.007, line * 0.052));
        }
        N = normalize(mix(N, nFace, puddle * 0.88));

        rough += 0.125 * mask + 0.09 * (speck.b - 0.76);
        rough = mix(rough, 0.12, wet);
        rough = mix(rough, 0.045, puddle);
        rough = clamp(rough, 0.045, 0.98);
    } else if (hasNR) {
        vec3 nr = texture(uNormalRoughMap, vUv).rgb;
        vec2 slopes = (nr.rg * 2.0 - 1.0) * uMatParams.w;
        N = perturbNormal(nFace, vWorldPos, vUv, slopes);
        rough = clamp(rough * nr.b, 0.045, 0.98);
    }

    // Animated water ripples
    vec2 ripple = vec2(0.0);
    if (isWater) {
        float wDist = smoothstep(48.0, 6.0, distToCam);
        vec2 r1 = texture(uErosionMap, vWorldPos.xz * vec2(0.31, 0.92) + uTime * vec2(0.021, 0.037)).rg;
        vec2 r2 = texture(uMicroNormalMap, vWorldPos.zx * vec2(0.19, 0.34) + uTime * vec2(-0.029, 0.017)).rg;
        vec2 r3 = texture(uMicroNormalMap, vWorldPos.xz * vec2(0.63, 0.57) + uTime * vec2(0.014, -0.041)).rg;
        ripple = ((r1 - 0.5) * 0.085 + (r2 - 0.5) * 0.22 + (r3 - 0.5) * 0.11) * (0.35 + 0.65 * wDist);
        N = normalize(nFace + vec3(ripple.x, 0.0, ripple.y));
        rough = 0.055;
    }

    // Geometric specular AA
    vec3 nDx = dFdx(N);
    vec3 nDy = dFdy(N);
    float nVar = 0.28 * (dot(nDx, nDx) + dot(nDy, nDy));
    rough = clamp(sqrt(rough * rough + min(nVar, 0.18)), 0.045, 0.98);

    // GI radiance (exact daylight.js formula with calibrated uTone/uGiA/uGiB)
    // Suppress noisy bentDir flips inside deeply occluded low-light piloti/interiors.
    float dirConf = smoothstep(0.08, 0.28, max(max(skyTexRgb.r, skyTexRgb.g), openness));
    vec3 bentDir = normalize(dirTex.rgb * 2.0 - 1.0 + vec3(0.0, 1e-4, 0.0));
    float dirMod = mix(1.0, uGiB.w + (1.26 - uGiB.w) * (dot(N, bentDir) * 0.5 + 0.5),
                       dirTex.a * uGiB.z * dirConf);
    vec3 skyGI = (skyTexRgb * skyTexRgb) * 2.0 * dirMod;
    skyGI *= mix(vec3(1.0), vec3(1.18, 0.82, 0.64), uDusk);
    skyGI *= mix(1.0, uGiA.w, uRain) * mix(1.0, uGiA.z, uNight);

    vec3 lampGI = (lampTex.rgb * lampTex.rgb) * uGiB.x * mix(0.65, 1.15, uNight) *
                  (1.0 - 0.85 * smoothstep(0.55, 0.92, openness));

    vec3 L = normalize(uSunDir);
    vec3 H = normalize(L + V);
    float ndl = max(dot(N, L), 0.0);
    float ndv = max(dot(N, V), 0.001);
    float ndh = max(dot(N, H), 0.0);
    float edge = pow(1.0 - ndv, 5.0);

    float shadowVis = calcSunShadow(vWorldPos, nFace, max(dot(nFace, L), 0.0));
    float sunOpen = smoothstep(0.03, 0.36, openness);
    vec3 sunCol = mix(vec3(1.65, 1.54, 1.38), vec3(1.55, 0.82, 0.42), uDusk);
    sunCol *= (1.0 - uNight) * (1.0 - 0.82 * uRain);

    vec3 F0 = mix(vec3(0.039), base.rgb, metalness);
    vec3 F = F0 + (max(vec3(1.0 - rough), F0) - F0) * edge;
    float a = rough * rough;
    float a2 = a * a;
    float denom = ndh * ndh * (a2 - 1.0) + 1.0;
    float D = a2 / max(kPi * denom * denom, 1e-5);
    float k = (rough + 1.0) * (rough + 1.0) / 8.0;
    float G = (ndv / (ndv * (1.0 - k) + k)) * (ndl / (ndl * (1.0 - k) + k));
    vec3 directSpec = (D * G * F) / max(4.0 * ndv * ndl, 1e-4) * sunCol * ndl * shadowVis * sunOpen;

    // Match main.js HemisphereLight bounce so piloti ceilings, beams & shadowed pillars read cleanly
    vec3 hemiSky = mix(vec3(0.76, 0.87, 1.00), vec3(0.95, 0.80, 0.80), uDusk);
    hemiSky = mix(hemiSky, vec3(0.72, 0.78, 0.83), uRain * (1.0 - uNight));
    hemiSky = mix(hemiSky, vec3(0.18, 0.24, 0.36), uNight);
    vec3 hemiGround = mix(vec3(0.84, 0.72, 0.60), vec3(0.24, 0.24, 0.26), uNight);
    float hemiInt = mix(mix(1.76, 1.55, uDusk), mix(1.85, 0.36, uNight), uRain);
    vec3 hemiBounce = mix(hemiGround, hemiSky, 0.5 * N.y + 0.5) * (hemiInt * 0.38 * (0.42 + 0.58 * openness));

    // Match main.js camera localLight (PointLight at cam + (0, 0.46, 0), range 7.0 m)
    vec3 locVec = (uCameraPos + vec3(0.0, 0.46, 0.0)) - vWorldPos;
    float locDist = length(locVec);
    vec3 localDiff = vec3(0.0);
    vec3 localSpec = vec3(0.0);
    if (locDist < 7.0 && locDist > 1e-4) {
        vec3 Ll = locVec / locDist;
        float ndlL = max(dot(N, Ll), 0.0);
        float att = pow(clamp(1.0 - locDist / 7.0, 0.0, 1.0), 1.63) / (1.0 + 0.22 * locDist * locDist);
        float locInt = mix(1.28, 3.1, uNight);
        vec3 locCol = vec3(1.0, 0.965, 0.90) * (locInt * att);
        localDiff = (1.0 - metalness) * base.rgb * locCol * ndlL / kPi;
        vec3 Hl = normalize(Ll + V);
        float ndhL = max(dot(N, Hl), 0.0);
        float denomL = ndhL * ndhL * (a2 - 1.0) + 1.0;
        float Dl = a2 / max(kPi * denomL * denomL, 1e-5);
        float Gl = (ndv / (ndv * (1.0 - k) + k)) * (ndlL / (ndlL * (1.0 - k) + k));
        localSpec = (Dl * Gl * F) / max(4.0 * ndv * ndlL, 1e-4) * locCol * ndlL;
    }

    vec3 indirect = base.rgb * (skyGI * uGiA.x +
                                vec3(uGiA.y, uGiA.y * 1.06, uGiA.y * 1.16) * mix(1.0, 0.42, uNight) +
                                hemiBounce) * (1.0 - metalness);
    vec3 directDiff = (1.0 - metalness) * base.rgb * (sunCol * ndl * shadowVis * sunOpen / kPi * 1.56);
    vec3 allLight = directDiff + localDiff + indirect + base.rgb * lampGI * (1.0 - metalness) + directSpec + localSpec;

    // Foliage wrap & backlight translucency
    if (isFoliage) {
        float backlight = pow(max(0.0, dot(-V, L)), 3.0);
        float leafDay = (1.0 - 0.82 * uNight) * (1.0 - 0.45 * uRain);
        vec3 wrapFill = vec3(0.14, 0.17, 0.08) * (0.35 + 0.65 * openness);
        vec3 sssGlow = vec3(0.72, 0.78, 0.24) * backlight * openness * shadowVis;
        allLight += base.rgb * (wrapFill + sssGlow) * leafDay;
    } else {
        vec3 R = reflect(-V, N);
        vec3 image = mix(vec3(0.22, 0.22, 0.21), vec3(0.46, 0.65, 0.86), smoothstep(-0.1, 0.65, R.y)) *
                     (0.25 + 0.75 * openness) * (1.0 - 0.82 * uNight);

        bool needProbe = (isGlass || isWater || isMirror) ||
                         (rough < 0.42 || metalness > 0.1 || wet > 0.05 || puddle > 0.06);
        if (uInReflectPass < 0.5 && needProbe) {
            image = campusReflection(vWorldPos, R, rough, openness, uRain, uDusk, uNight);
        }

        // Restroom planar mirror (4x MSAA resolved linear HDR)
        if (isMirror && uMirrorReflectOn > 0.5 && uInReflectPass < 0.5) {
            vec4 pr = uPlanarReflectMat * vec4(vWorldPos, 1.0);
            vec2 ruv = pr.xy / max(pr.w, 1e-4) * 0.5 + 0.5;
            if (ruv.x >= 0.0 && ruv.x <= 1.0 && ruv.y >= 0.0 && ruv.y <= 1.0) {
                vec3 mirrorCol = texture(uPlanarReflectTex, ruv).rgb;
                vec3 mOut = mirrorCol * mix(vec3(0.86, 0.92, 0.91), vec3(1.0), 0.78);
                fragColor = vec4(max(mOut, vec3(0.0)), 1.0);
                return;
            }
            allLight += image * 0.88;
        }
        // Lotus pond planar reflection (pure linear HDR blend)
        else if (isWater && uWaterReflectOn > 0.5 && uInReflectPass < 0.5) {
            float wr = length(vWorldPos.xz);
            float innerD = smoothstep(8.15, 4.2, wr);
            float outerD = smoothstep(8.0, 9.5, wr) * smoothstep(14.6, 12.2, wr);
            float wDepth = max(innerD * 0.95, outerD * 0.72) + 0.18;
            vec3 beer = exp(-wDepth * vec3(1.15, 0.48, 0.36));
            vec3 deepCol = vec3(0.028, 0.072, 0.078) * (0.3 + 0.7 * openness) * (1.0 - 0.68 * uNight);
            vec3 bedCol  = vec3(0.21, 0.22, 0.16) * (0.35 + 0.65 * openness) * (1.0 - 0.72 * uNight);
            vec3 waterBody = mix(deepCol, bedCol, beer) + directSpec * 0.85;

            vec4 pr = uPlanarReflectMat * vec4(vWorldPos, 1.0);
            vec2 ruv = pr.xy / max(pr.w, 1e-4) * 0.5 + 0.5;
            ruv += ripple * (0.042 + 0.028 * (1.0 - ndv));
            float vFade = smoothstep(0.0, 0.06, ruv.x) * smoothstep(1.0, 0.94, ruv.x) *
                          smoothstep(0.0, 0.06, ruv.y) * smoothstep(1.0, 0.94, ruv.y);
            vec3 planar = texture(uPlanarReflectTex, clamp(ruv, vec2(0.002), vec2(0.998))).rgb;
            vec3 waterRef = mix(image, planar, vFade) * mix(vec3(0.86, 0.93, 0.92), vec3(1.0), 0.35 + 0.65 * edge);
            float wf = clamp(0.18 + 0.82 * edge, 0.12, 0.96);
            fragColor = vec4(mix(waterBody, waterRef, wf), mix(0.88, 0.98, wf));
            return;
        }
        // Exterior & interior window glass with 3D Interior Mapping
        else if (isGlass) {
            float glassReflect = 0.27 + 0.67 * edge;
            vec3 baseGlassLight = allLight * 0.53 + image * glassReflect;
            // Sample openness 2.2 m outward along normal so recessed corridor windows (e.g. Jinde)
            // still qualify, while indoor TV/monitor glass (opennessOut < 0.05) stays excluded.
            float opennessOut = openness;
            if (uHasTripleGi != 0 && uInReflectPass < 0.5) {
                vec3 outProbe = ((vWorldPos + nFace * 2.2) * vec3(1.0, 1.0, -1.0) +
                                 vec3(120.0, 0.0, 111.0)) / vec3(308.0, 26.0, 210.0);
                float outSurr = min(outProbe.x, min(1.0 - outProbe.x, min(outProbe.z, 1.0 - outProbe.z)));
                float outEdge = smoothstep(0.0, 0.026, outSurr);
                opennessOut = mix(0.96, texture(uSkyGi, outProbe).a, outEdge);
            }
            float isExtWin = (1.0 - uInReflectPass)
                * step(0.99, base.a)
                * (1.0 - step(0.12, abs(nFace.y)))
                * smoothstep(0.28, 0.50, opennessOut)
                * smoothstep(1.05, 1.45, vWorldPos.y);
            if (isExtWin > 0.01) {
                vec3 rUp = vec3(0.0, 1.0, 0.0);
                vec3 rIn = -normalize(vec3(nFace.x, 0.0, nFace.z));
                vec3 rRight = normalize(cross(rUp, nFace));
                vec3 rSize = vec3(3.6, 4.05, 4.2);
                vec3 fp = vec3(dot(vWorldPos, rRight), vWorldPos.y, dot(vWorldPos, rIn));
                vec3 roomId = floor(fp / rSize);
                vec2 uvW = fract(fp.xy / rSize.xy);
                vec3 rd = vec3(dot(-V, rRight), dot(-V, rUp), dot(-V, rIn));
                vec3 ro = vec3(uvW.x, uvW.y, 0.0);
                vec3 rdNorm = vec3(rd.x / rSize.x, rd.y / rSize.y, max(rd.z, 0.02) / rSize.z);
                vec3 tWall = vec3(
                    rdNorm.x > 0.0 ? (1.0 - ro.x) / rdNorm.x : (rdNorm.x < 0.0 ? -ro.x / rdNorm.x : 1e4),
                    rdNorm.y > 0.0 ? (1.0 - ro.y) / rdNorm.y : (rdNorm.y < 0.0 ? -ro.y / rdNorm.y : 1e4),
                    (1.0 - ro.z) / rdNorm.z
                );
                float tHit = min(min(tWall.x, tWall.y), tWall.z);
                vec3 hit = clamp(ro + rdNorm * tHit, 0.0, 1.0);
                float h1 = fract(sin(dot(roomId, vec3(127.1, 311.7, 74.7))) * 43758.5453);
                float h2 = fract(sin(dot(roomId, vec3(269.5, 183.3, 246.1))) * 43758.5453);
                float h3 = fract(sin(dot(roomId, vec3(113.5, 271.9, 124.6))) * 43758.5453);

                vec3 wallCol = mix(vec3(0.78, 0.76, 0.70), vec3(0.68, 0.75, 0.74), h1);
                vec3 ceilCol = vec3(0.88, 0.87, 0.84);
                vec3 floorCol = mix(vec3(0.34, 0.32, 0.28), vec3(0.24, 0.28, 0.30), h2);
                vec3 roomCol = wallCol;
                float emissiveLamp = 0.0;
                if (tWall.y < tWall.x && tWall.y < tWall.z) {
                    if (rdNorm.y > 0.0) {
                        roomCol = ceilCol;
                        float stripX = smoothstep(0.12, 0.06, abs(fract(hit.x * 2.0) - 0.5));
                        float stripZ = smoothstep(0.14, 0.08, abs(hit.z - 0.42)) +
                                       smoothstep(0.14, 0.08, abs(hit.z - 0.78));
                        emissiveLamp = clamp(stripX * stripZ, 0.0, 1.0);
                    } else {
                        roomCol = floorCol * (0.88 + 0.24 * step(0.5, fract(hit.x * 4.0)) * step(0.5, fract(hit.z * 4.0)));
                    }
                } else {
                    roomCol = mix(wallCol * 0.64, wallCol, smoothstep(0.26, 0.28, hit.y));
                    if (tWall.z <= tWall.x && tWall.z <= tWall.y) {
                        float panel = smoothstep(0.22, 0.24, hit.x) * smoothstep(0.78, 0.76, hit.x) *
                                      smoothstep(0.35, 0.38, hit.y) * smoothstep(0.72, 0.69, hit.y);
                        vec3 panelCol = h2 > 0.55 ? vec3(0.13, 0.22, 0.18) : vec3(0.36, 0.28, 0.22);
                        roomCol = mix(roomCol, panelCol, panel * 0.78);
                    }
                }
                float depthFade = exp(-hit.z * 1.15);
                float cornerAO = clamp(0.72 + 0.28 * min(min(hit.x, 1.0 - hit.x), min(hit.y, 1.0 - hit.y)) * 4.0, 0.72, 1.0);
                float nightAmt = clamp(max(uNight, uDusk * 0.68), 0.0, 1.0);
                float isLit = step(0.42, h3);
                vec3 lampTint = h2 > 0.45 ? vec3(1.12, 0.94, 0.72) : vec3(0.88, 0.96, 1.12);
                vec3 dayRoom = roomCol * (0.34 + 0.66 * depthFade) * (0.75 + 0.25 * opennessOut);
                vec3 nightRoom = mix(roomCol * vec3(0.04, 0.06, 0.11),
                                     roomCol * lampTint * (0.55 + 0.45 * emissiveLamp * 2.2), isLit);
                nightRoom += lampTint * emissiveLamp * isLit * 2.4;
                vec3 interior = mix(dayRoom, nightRoom, nightAmt) * cornerAO;

                float hasBlind = step(0.60, h1);
                float blindDrop = 0.16 + 0.34 * h2;
                float blindMask = hasBlind * smoothstep(1.0 - blindDrop - 0.02, 1.0 - blindDrop + 0.02, uvW.y);
                vec3 blindCol = mix(vec3(0.72, 0.70, 0.64), vec3(0.24, 0.30, 0.36), nightAmt * (1.0 - isLit));
                interior = mix(interior, blindCol * (0.68 + 0.32 * isLit * nightAmt), blindMask);

                vec3 winTint = mix(vec3(1.0), clamp(base.rgb * 1.65, 0.35, 1.0), 0.52);
                float glassF = 0.24 + 0.72 * edge;
                glassF = mix(glassF, 0.10 + 0.84 * edge, nightAmt * isLit);
                vec3 extWinLight = mix(interior * winTint, image, glassF);
                baseGlassLight = mix(baseGlassLight, extWinLight, isExtWin);
            }
            allLight = baseGlassLight;
            if (base.a < 0.99) {
                base.a = min(0.76, base.a + 0.36 * edge);
                allLight += image * 0.55;
            }
        } else {
            float response = 1.0 - rough * 0.9;
            vec3 specEnv = image * F * response;
            allLight += specEnv * (1.04 + 0.61 * wet);
            if (isBrushed) {
                allLight += 0.105 * base.rgb * (1.0 - 0.77 * uNight);
            }
        }
    }

    // Distance aerial perspective haze
    float fog = 1.0 - exp(-pow(max(distToCam - 42.0, 0.0) * 0.0014, 1.5));
    vec3 fogCol = mix(vec3(0.66, 0.76, 0.88), vec3(0.05, 0.08, 0.14), uNight);
    fogCol = mix(fogCol, vec3(0.84, 0.58, 0.42), uDusk * (1.0 - uNight));
    fogCol = mix(fogCol, vec3(0.36, 0.42, 0.48) * mix(1.0, 0.25, uNight), uRain * 0.55);
    allLight = mix(allLight, fogCol, clamp(fog, 0.0, 0.65));

    fragColor = vec4(max(allLight, vec3(0.0)), base.a);
}
