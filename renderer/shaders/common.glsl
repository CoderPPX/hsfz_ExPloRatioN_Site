// Shared GLSL utilities for Shipai Campus OpenGL 4.5 renderer

const float kPi = 3.14159265359;

vec3 acesFilmic(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

vec3 unpackRgba8(uint val) {
    return vec3(
        float(val & 0xFFu),
        float((val >> 8) & 0xFFu),
        float((val >> 16) & 0xFFu)
    ) / 255.0;
}

uint packRgba8(vec3 c, float a) {
    uint r = uint(clamp(round(c.r * 255.0), 0.0, 255.0));
    uint g = uint(clamp(round(c.g * 255.0), 0.0, 255.0));
    uint b = uint(clamp(round(c.b * 255.0), 0.0, 255.0));
    uint A = uint(clamp(round(a * 255.0), 0.0, 255.0));
    return r | (g << 8) | (b << 16) | (A << 24);
}
