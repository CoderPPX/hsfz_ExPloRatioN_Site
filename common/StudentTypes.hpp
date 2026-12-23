#pragma once

#include <glm/glm.hpp>

#include <cstdint>
#include <vector>

namespace shipai {

constexpr uint32_t kStudentBoneRows = 66u;
constexpr uint32_t kStudentModelCount = 24u;
constexpr uint32_t kMaxActiveStudents = 240u;

struct StudentVertex {
    float px, py, pz;
    float nx, ny, nz;
    uint32_t colorRgba;
    uint8_t joint;
    uint8_t surface;
    uint8_t otherJoint;
    uint8_t weight;
    float fx, fy, fz;
};
static_assert(sizeof(StudentVertex) == 44, "StudentVertex must be 44 bytes");

struct StudentModelData {
    std::vector<StudentVertex> vertices;
    std::vector<uint32_t> indices;
};

struct StudentInstanceGpu {
    glm::mat4 modelMat{1.0f};
    glm::vec4 gesture{0.0f}; // x, y, blink, boneRowOffset
};
static_assert(sizeof(StudentInstanceGpu) == 80, "StudentInstanceGpu must be 80 bytes");

struct StudentDrawBatch {
    uint32_t modelId = 0;
    uint32_t baseSlot = 0;
    uint32_t count = 0;
};

struct StudentFrameData {
    std::vector<StudentInstanceGpu> instances;
    std::vector<glm::vec4> bones; // activeCount * 66
    std::vector<glm::vec4> contactShadows; // xyz=worldPos, w=radius
    std::vector<StudentDrawBatch> batches;
    uint32_t totalPopulation = 0;
    uint32_t activeCount = 0;
};

} // namespace shipai
