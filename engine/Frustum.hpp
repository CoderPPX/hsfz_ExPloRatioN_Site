#pragma once

#include <glm/glm.hpp>
#include <array>
#include <cmath>

namespace shipai {

// Six-plane frustum extracted from a Reverse-Z [0, 1] clip-space viewProjection matrix.
// Inside the frustum, dot(plane.xyz, p) + plane.w >= 0.
class Frustum {
public:
    void updateReverseZ(const glm::mat4& vp) {
        // Rows of column-major matrix vp
        const glm::vec4 row0(vp[0][0], vp[1][0], vp[2][0], vp[3][0]);
        const glm::vec4 row1(vp[0][1], vp[1][1], vp[2][1], vp[3][1]);
        const glm::vec4 row2(vp[0][2], vp[1][2], vp[2][2], vp[3][2]);
        const glm::vec4 row3(vp[0][3], vp[1][3], vp[2][3], vp[3][3]);

        // For OpenGL glClipControl(GL_ZERO_TO_ONE) Reverse-Z:
        //   -w <= x <= w,  -w <= y <= w,  0 <= z <= w
        //   near plane (z_ndc = 1 => z <= w => w - z >= 0)
        //   far  plane (z_ndc = 0 => z >= 0)
        m_planes[0] = normalizePlane(row3 + row0); // left
        m_planes[1] = normalizePlane(row3 - row0); // right
        m_planes[2] = normalizePlane(row3 + row1); // bottom
        m_planes[3] = normalizePlane(row3 - row1); // top
        m_planes[4] = normalizePlane(row3 - row2); // near
        m_planes[5] = normalizePlane(row2);        // far
    }

    bool intersectsAabb(const glm::vec3& bMin, const glm::vec3& bMax) const {
        for (const auto& p : m_planes) {
            const glm::vec3 positive(
                p.x >= 0.0f ? bMax.x : bMin.x,
                p.y >= 0.0f ? bMax.y : bMin.y,
                p.z >= 0.0f ? bMax.z : bMin.z);
            if (p.x * positive.x + p.y * positive.y + p.z * positive.z + p.w < 0.0f) {
                return false;
            }
        }
        return true;
    }

private:
    static glm::vec4 normalizePlane(const glm::vec4& plane) {
        const float len = std::sqrt(plane.x * plane.x + plane.y * plane.y + plane.z * plane.z);
        return len > 1e-6f ? (plane / len) : plane;
    }

    std::array<glm::vec4, 6> m_planes{};
};

// Finite Reverse-Z perspective matrix mapping z_view = -near -> 1.0, z_view = -far -> 0.0
inline glm::mat4 makeReverseZPerspective(float fovYRad, float aspect, float nearZ, float farZ) {
    const float f = 1.0f / std::tan(fovYRad * 0.5f);
    glm::mat4 m(0.0f);
    m[0][0] = f / aspect;
    m[1][1] = f;
    m[2][2] = nearZ / (farZ - nearZ);
    m[2][3] = -1.0f;
    m[3][2] = (farZ * nearZ) / (farZ - nearZ);
    return m;
}

} // namespace shipai
