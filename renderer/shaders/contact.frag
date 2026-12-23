#version 450 core

in vec2 vQuad;
out vec4 fragColor;

void main() {
    float d = dot(vQuad, vQuad);
    if (d > 1.0) discard;
    float a = (1.0 - d) * (1.0 - d) * 0.34;
    fragColor = vec4(0.02, 0.03, 0.04, a);
}
