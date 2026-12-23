#version 450 core

uniform mat4 uViewProj;
uniform vec3 uCameraPos;
uniform float uTime;
uniform float uRain;
uniform sampler3D uSkyGi;

out float vAlpha;

float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
}

void main() {
    uint id = uint(gl_InstanceID);
    float f = float(id);
    float rx = hash11(f * 1.13 + 0.17);
    float ry = hash11(f * 2.31 + 0.53);
    float rz = hash11(f * 3.71 + 0.91);
    float speed = 15.0 + hash11(f * 5.19) * 8.0;

    vec3 box = vec3(36.0, 18.0, 36.0);
    vec3 origin = vec3(rx, ry, rz) * box;
    origin.y -= uTime * speed;
    origin.x += uTime * 1.8;

    // Wrap around camera box
    vec3 rel = mod(origin - (uCameraPos - box * 0.5), box) - box * 0.5;
    vec3 worldCenter = uCameraPos + rel;

    // Occlude rain indoors using baked 1-bounce sky openness in uSkyGi.a
    vec3 giPos = (worldCenter * vec3(1.0, 1.0, -1.0) + vec3(120.0, 0.0, 111.0)) / vec3(308.0, 26.0, 210.0);
    float open = 1.0;
    if (all(greaterThan(giPos, vec3(0.0))) && all(lessThan(giPos, vec3(1.0)))) {
        open = texture(uSkyGi, giPos).a;
    }

    if (open < 0.42) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        vAlpha = 0.0;
        return;
    }

    // Billboard quad stretched along raindrop velocity
    vec2 corners[6] = vec2[6](
        vec2(-0.5, -0.5), vec2(0.5, -0.5), vec2(0.5, 0.5),
        vec2(-0.5, -0.5), vec2(0.5, 0.5),  vec2(-0.5, 0.5)
    );
    vec2 c = corners[gl_VertexID];
    vec3 upDir = normalize(vec3(-0.09, 1.0, 0.02));
    vec3 toCam = normalize(uCameraPos - worldCenter);
    vec3 rightDir = normalize(cross(upDir, toCam));

    float halfW = 0.0085;
    float halfH = 0.36 + hash11(f * 7.3) * 0.25;
    vec3 wp = worldCenter + rightDir * (c.x * halfW * 2.0) + upDir * (c.y * halfH * 2.0);

    float distFade = smoothstep(22.0, 3.0, length(rel));
    vAlpha = (0.14 + 0.16 * open) * distFade * uRain * (1.0 - abs(c.y) * 1.4);
    gl_Position = uViewProj * vec4(wp, 1.0);
}
