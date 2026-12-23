// 24-probe Box-Projected Cube Mapping (BPCM) octahedral reflection atlas (6x4 @ 512x512).
// Baked offline by tools/bakeProbesOptix.py (Blender 5.3 Cycles OptiX RT Core).

uniform sampler2D uCampusProbes;
uniform float uReflectionGain;

vec3 correctedRay(vec3 d, vec3 o, vec3 size) {
    vec3 h = clamp(o, -size + 0.03, size - 0.03);
    vec3 t = (size - sign(d) * h) / max(abs(d), vec3(0.001));
    return h + d * min(min(t.x, t.z), t.y);
}

// Open-sky outdoor BPCM: real ground plane at y = 0.05, open high ceiling at y = 68.0
// so upper-floor windows (4F-6F) never clamp against a low fake box lid.
vec3 correctedOutdoorRay(vec3 d, vec3 pos, vec3 center, vec2 spanXZ) {
    float yMin = -center.y + 0.05;
    float yMax = 68.0;
    vec3 o = vec3(
        clamp(pos.x - center.x, -spanXZ.x * 0.92, spanXZ.x * 0.92),
        clamp(pos.y - center.y, yMin + 0.05, 52.0),
        clamp(pos.z - center.z, -spanXZ.y * 0.92, spanXZ.y * 0.92)
    );
    float tx = (spanXZ.x - sign(d.x) * o.x) / max(abs(d.x), 0.001);
    float tz = (spanXZ.y - sign(d.z) * o.z) / max(abs(d.z), 0.001);
    float t = min(tx, tz);
    if (d.y < -0.001) {
        t = min(t, (yMin - o.y) / d.y);
    } else if (d.y > 0.001) {
        t = min(t, (yMax - o.y) / d.y);
    }
    return o + d * max(t, 0.01);
}

vec3 sampleOctProbe(float index, vec3 D, float mip) {
    vec3 d = D / max(0.00001, dot(abs(D), vec3(1.0)));
    vec2 q = d.xz;
    if (d.y < 0.0) {
        vec2 s = vec2(q.x >= 0.0 ? 1.0 : -1.0, q.y >= 0.0 ? 1.0 : -1.0);
        q = (1.0 - abs(q.yx)) * s;
    }
    vec2 cell = vec2(mod(index, 6.0), floor(index / 6.0));
    vec2 coords = (cell + 0.5 + q * 0.47) / vec2(6.0, 4.0);
    return textureLod(uCampusProbes, coords, mip).rgb;
}

float probeBoxDist(vec3 pos, vec3 center, vec3 size) {
    return length((pos - center) / size);
}

vec3 campusReflection(vec3 pos, vec3 r, float rough, float open,
                      float rain, float dusk, float night) {
    vec3 p = vec3(abs(pos.x), pos.y, pos.z);
    // Advance query point along the reflected ray so exterior windows pointing outward
    // naturally exit indoor probe boxes and blend outdoor sky/courtyard probes.
    vec3 qPos = vec3(pos.x + r.x * 2.8, pos.y + clamp(r.y, -0.5, 0.5) * 0.6, pos.z + r.z * 2.8);
    vec3 qp = vec3(abs(qPos.x), qPos.y, qPos.z);
    vec3 lPos = pos + vec3(r.x, 0.0, r.z) * 0.9;
    vec3 lp = vec3(abs(lPos.x), lPos.y, lPos.z);

    float mip = clamp(rough * 5.2, 0.0, 4.2);
    vec3 radiance = vec3(0.0);
    bool matchedIndoor = false;

    // 1. Tight-box indoor / covered probes (mirrored X where wing layout is symmetric)
    if (lp.x > 26.2 && lp.x < 32.5 && abs(lp.z - 32.8) < 2.35 && lp.y < 24.5) {
        vec3 D = r;
        D.x *= pos.x < 0.0 ? -1.0 : 1.0;
        D = correctedRay(D, vec3(p.x - 31.2, mod(p.y + 0.007, 4.05) - 1.65, p.z - 32.8),
                         vec3(2.8, 1.75, 2.35));
        radiance = sampleOctProbe(3.0, D, mip);
        matchedIndoor = true;
    } else if (qp.x > 32.55 && qp.x < 44.5 && qp.z > -22.2 && qp.z < 32.2 && qp.y > 3.82 && qp.y < 24.4) {
        vec3 D = r;
        D.x *= pos.x < 0.0 ? -1.0 : 1.0;
        if (qp.x < 35.85) {
            D = correctedRay(D, vec3(p.x - 34.1, mod(p.y - 0.05, 4.05) - 1.89, 0.0),
                             vec3(1.62, 1.85, 8.5));
            radiance = sampleOctProbe(1.0, D, mip);
        } else {
            D = correctedRay(D, vec3(p.x - 39.65, mod(p.y - 0.05, 4.05) - 1.89, 0.0),
                             vec3(4.76, 1.86, 5.2));
            radiance = sampleOctProbe(2.0, D, mip);
        }
        matchedIndoor = true;
    } else if (qp.x > 32.6 && qp.x < 43.8 && qp.z > -24.0 && qp.z < 32.0 && qp.y < 3.82) {
        vec3 D = r;
        D.x *= pos.x < 0.0 ? -1.0 : 1.0;
        D = correctedRay(D, vec3(p.x - 37.5, p.y - 2.0, clamp(p.z + 10.0, -14.0, 14.0)),
                         vec3(6.5, 2.0, 18.0));
        radiance = sampleOctProbe(22.0, D, mip);
        matchedIndoor = true;
    } else if (abs(qPos.x) < 11.5 && qPos.z > -54.5 && qPos.z < -42.5 && qPos.y < 4.0) {
        vec3 D = correctedRay(r, pos - vec3(0.0, 2.0, -47.0), vec3(11.5, 2.05, 7.0));
        radiance = sampleOctProbe(4.0, D, mip);
        matchedIndoor = true;
    } else if (qp.x < 30.0 && qPos.z > -57.5 && qPos.z < -43.2 && qPos.y >= 4.0 && qPos.y < 21.5) {
        vec3 D = r;
        D.x *= pos.x < 0.0 ? -1.0 : 1.0;
        D = correctedRay(D, vec3(p.x - 12.5, mod(p.y - 0.02, 4.05) - 1.9, p.z + 49.0),
                         vec3(14.0, 1.95, 7.5));
        radiance = sampleOctProbe(5.0, D, mip);
        matchedIndoor = true;
    } else if (qPos.x > 101.0 && qPos.x < 116.0 && qPos.z > -38.0 && qPos.z < -21.0 && qPos.y < 4.2) {
        vec3 D = correctedRay(r, pos - vec3(108.5, 1.7, -28.0), vec3(6.5, 1.9, 7.5));
        radiance = sampleOctProbe(13.0, D, mip);
        matchedIndoor = true;
    } else if (qPos.x > 106.0 && qPos.x < 127.0 && qPos.z > -92.0 && qPos.z < -56.0 && qPos.y < 4.4) {
        vec3 D = correctedRay(r, pos - vec3(115.0, 2.1, -72.0), vec3(10.5, 2.2, 17.0));
        radiance = sampleOctProbe(14.0, D, mip);
        matchedIndoor = true;
    } else if (qPos.x > -95.0 && qPos.x < -61.0 && qPos.z > -51.0 && qPos.z < -13.0 && qPos.y < 11.0) {
        vec3 D = correctedRay(r, pos - vec3(-78.0, 4.5, -28.0), vec3(18.0, 6.5, 20.0));
        radiance = sampleOctProbe(16.0, D, mip);
        matchedIndoor = true;
    } else if (qPos.x > -95.0 && qPos.x < -61.0 && qPos.z > -57.0 && qPos.z < -15.0 && qPos.y >= 11.0 && qPos.y < 21.5) {
        vec3 D = correctedRay(r, pos - vec3(-78.0, 15.0, -40.0), vec3(18.0, 5.5, 21.0));
        radiance = sampleOctProbe(17.0, D, mip);
        matchedIndoor = true;
    } else if (qPos.x > -112.5 && qPos.x < -75.5 && qPos.z > 2.5 && qPos.z < 27.5 && qPos.y < 9.0) {
        vec3 D = correctedRay(r, pos - vec3(-94.0, 4.2, 16.0), vec3(19.0, 4.2, 12.0));
        radiance = sampleOctProbe(19.0, D, mip);
        matchedIndoor = true;
    }

    // 2. Outdoor / semi-outdoor probes: blend 2 nearest open-sky BPCM probes
    if (!matchedIndoor) {
        float d1 = 1e6, d2 = 1e6;
        float i1 = 0.0, i2 = 6.0;
        vec3 c1 = vec3(0.0, 3.2, 0.0), c2 = vec3(0.0, 4.5, -31.0);
        vec2 s1 = vec2(32.0, 32.0), s2 = vec2(34.0, 20.0);

        #define TRY_PROBE(idx, cx, cy, cz, sx, sy, sz) { \
            vec3 tc = vec3(cx, cy, cz); vec3 ts = vec3(sx, sy, sz); \
            float td = probeBoxDist(pos, tc, ts); \
            if (td < d1) { d2 = d1; i2 = i1; c2 = c1; s2 = s1; d1 = td; i1 = idx; c1 = tc; s1 = ts.xz; } \
            else if (td < d2) { d2 = td; i2 = idx; c2 = tc; s2 = ts.xz; } \
        }

        TRY_PROBE(0.0,   0.0,  3.2,    0.0, 32.0, 14.0, 32.0)
        TRY_PROBE(6.0,   0.0,  4.5,  -31.0, 34.0, 14.0, 20.0)
        TRY_PROBE(7.0,  12.0,  4.5, -108.0, 54.0, 22.0, 36.0)
        TRY_PROBE(8.0,  16.0,  4.5, -133.0, 50.0, 18.0, 24.0)
        TRY_PROBE(9.0,   0.0,  4.5,   78.0, 44.0, 18.0, 30.0)
        TRY_PROBE(10.0,  0.0,  5.0,   59.5, 38.0, 14.0, 22.0)
        TRY_PROBE(11.0, 57.5,  4.5,   22.0, 28.0, 18.0, 34.0)
        TRY_PROBE(12.0, 68.0,  4.5,  -28.0, 30.0, 18.0, 36.0)
        TRY_PROBE(15.0, 94.0,  4.5,  -72.0, 26.0, 16.0, 30.0)
        TRY_PROBE(18.0,-47.5,  4.5,  -28.0, 26.0, 18.0, 30.0)
        TRY_PROBE(20.0,-56.5,  4.8,   18.0, 26.0, 16.0, 30.0)
        TRY_PROBE(21.0,-68.0,  4.5,   75.0, 34.0, 18.0, 32.0)
        TRY_PROBE(23.0,  0.0, 17.5,   24.0, 48.0, 14.0, 48.0)

        #undef TRY_PROBE

        vec3 D1 = correctedOutdoorRay(r, pos, c1, s1);
        vec3 D2 = correctedOutdoorRay(r, pos, c2, s2);
        vec3 col1 = sampleOctProbe(i1, D1, mip);
        vec3 col2 = sampleOctProbe(i2, D2, mip);
        float blend = smoothstep(0.0, 1.0, d2 / (d1 + d2 + 1e-4));
        radiance = mix(col2, col1, blend);
    }

    float sunlit = smoothstep(0.55, 1.0, radiance.b);
    radiance = mix(radiance, vec3(dot(radiance, vec3(0.25, 0.65, 0.1))), 0.42 * smoothstep(0.12, 0.48, rough));
    radiance *= 1.04 + sunlit * 1.08;
    vec3 indoor = vec3(0.56, 0.52, 0.45);
    vec3 env = mix(vec3(0.13, 0.15, 0.16), vec3(0.58, 0.84, 1.1), smoothstep(-0.1, 0.65, r.y));
    radiance = mix(mix(indoor, env, open) * 0.71, radiance, uReflectionGain);
    radiance *= mix(vec3(1.0), vec3(0.69, 0.78, 0.87), rain);
    radiance *= mix(vec3(1.0), vec3(1.45, 0.73, 0.54), dusk);
    radiance *= mix(vec3(1.0), mix(vec3(0.45, 0.40, 0.37), vec3(0.06, 0.095, 0.18), open), night);
    return radiance;
}
