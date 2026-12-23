#version 450 core

out vec2 vNdc;

void main() {
    // Fullscreen triangle covering NDC [-1, 1]
    vec2 pos = vec2((gl_VertexID == 1) ? 3.0 : -1.0,
                    (gl_VertexID == 2) ? 3.0 : -1.0);
    vNdc = pos;
    gl_Position = vec4(pos, 0.0, 1.0);
}
