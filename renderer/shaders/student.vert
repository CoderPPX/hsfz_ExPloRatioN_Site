#version 450 core

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 aColor;
layout(location = 3) in vec2 aJointSurface; // x=joint, y=surface
layout(location = 4) in vec2 aBlend;        // x=otherJoint, y=weight (0..1)
layout(location = 5) in vec3 aFlow;         // hair strand flow dir

struct StudentInstance {
    mat4 modelMat;
    vec4 gesture;     // x, y, blink, boneRowOffset (as float bits/value)
};

layout(std430, binding = 6) readonly buffer StudentInstBuf {
    StudentInstance studentInsts[];
};
layout(std430, binding = 7) readonly buffer StudentBonesBuf {
    vec4 studentBones[];
};

uniform mat4 uViewProj;
uniform mat4 uView;
uniform uint uBaseSlot;
uniform vec4 uClipPlane;
uniform int uUseClipPlane;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vTint;
out vec3 vStrand;
out float vSurface;
out vec3 vBindPos;
out float vViewDepth;

vec3 applyBone(uint boneBase, int id, vec4 p) {
    uint i = boneBase + uint(id) * 3u;
    return vec3(
        dot(studentBones[i], p),
        dot(studentBones[i + 1u], p),
        dot(studentBones[i + 2u], p)
    );
}

void main() {
    uint slot = uBaseSlot + uint(gl_InstanceID);
    StudentInstance inst = studentInsts[slot];
    uint boneBase = uint(inst.gesture.w + 0.5);

    int j = int(aJointSurface.x + 0.5);
    int other = int(aBlend.x + 0.5);
    float surf = aJointSurface.y;
    vec3 lp = aPos;

    if (j == 20) {
        float spread = abs(studentBones[boneBase + 23u].y - studentBones[boneBase + 26u].y);
        lp.z *= 1.0 + smoothstep(0.025, 0.40, -lp.y) * max(0.0, (spread - 0.45) * 1.26);
    }
    if (surf > 11.5) {
        lp.xz += inst.gesture.xy * (1.0 - smoothstep(-0.088, 0.064, lp.y));
    }
    if (j == 2 && surf < 2.5) {
        lp.y -= inst.gesture.z * (1.0 - smoothstep(0.021, 0.054, lp.y)) * smoothstep(0.015, 0.08, lp.z);
    }

    vec3 p = applyBone(boneBase, j, vec4(lp, 1.0));
    vec3 n = applyBone(boneBase, j, vec4(aNormal, 0.0));
    float blendW = aBlend.y / 255.0;
    if (blendW > 0.001) {
        float side = (j == 4 || j == 8) ? 1.0 : -1.0;
        vec3 d = other == 1 ? vec3(0.181 * side, 0.427, 0.0)
               : other == 0 ? ((j == 1 || j == 20) ? vec3(0.0) : vec3(side * 0.091, 0.0, 0.0))
                            : vec3(0.0, j < 5 ? 0.303 : 0.436, 0.0);
        p = mix(p, applyBone(boneBase, other, vec4(lp + d, 1.0)), blendW);
        n = mix(n, applyBone(boneBase, other, vec4(aNormal, 0.0)), blendW);
    }

    vec4 wp = inst.modelMat * vec4(p, 1.0);
    mat3 m3 = mat3(inst.modelMat);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(m3 * n + vec3(0.0, 1e-5, 0.0));
    vTint = pow(clamp(aColor.rgb, 0.0, 1.0), vec3(2.2));
    vStrand = normalize(m3 * applyBone(boneBase, j, vec4(aFlow, 0.0)) + vec3(1e-4));
    vSurface = surf;
    vBindPos = aPos;
    vViewDepth = -(uView * wp).z;

    if (uUseClipPlane != 0) {
        gl_ClipDistance[0] = dot(wp, uClipPlane);
    } else {
        gl_ClipDistance[0] = 1.0;
    }
    gl_Position = uViewProj * wp;
}
