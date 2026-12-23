#version 450 core

in float vAlpha;
out vec4 fragColor;

uniform float uNight;

void main() {
    if (vAlpha <= 0.002) {
        discard;
    }
    vec3 col = mix(vec3(0.76, 0.84, 0.94), vec3(0.42, 0.50, 0.62), uNight);
    fragColor = vec4(col, vAlpha);
}
