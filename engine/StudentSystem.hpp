#pragma once

#include "Frustum.hpp"
#include "StudentTypes.hpp"

#include <glm/glm.hpp>

#include <cstdint>
#include <string>
#include <unordered_map>
#include <vector>

namespace shipai {

class StudentSystem {
public:
    bool load(const std::vector<uint8_t>& studentsBytes,
              const std::string& schoolDayJson,
              std::vector<StudentModelData>& outModels);

    void update(float dt, const glm::vec3& cameraPos, const Frustum& frustum,
                StudentFrameData& outFrame, bool showStageActors = true);

    bool isSeatTaken(const glm::vec3& seatPos) const;
    bool findNearestTalkable(const glm::vec3& playerPos, float maxDist,
                             int& outId, glm::vec3& outPos, std::string& outAct) const;
    void greetActor(int id, const glm::vec3& playerPos);
    bool isWalkerNear(const glm::vec3& pos, float radius) const;

    uint32_t population() const { return static_cast<uint32_t>(m_actors.size()); }

private:
    struct Waypoint {
        glm::vec3 pos{0.0f};
        std::vector<int> links;
        std::vector<float> offset;
    };

    struct Clip {
        float duration = 1.0f;
        int count = 1;
        std::vector<glm::vec4> keys; // count * 66
    };

    struct Actor {
        float x = 0.0f, y = 0.0f, z = 0.0f;
        float a = 0.0f, face = 0.0f, side = 0.0f, width = 0.0f;
        float scale = 1.0f, speed = 1.2f, phase = 0.0f, rate = 1.0f;
        float pace = 1.0f, speedFactor = 1.0f, wait = 0.0f;
        float restPhase = 0.0f, blinkPhase = 0.0f, greeting = 0.0f;
        float range2 = 625.0f;
        int look = 0, from = -1, to = -1, home = -1;
        bool run = false, seated = false, stage = false, ball = false;
        std::string act;
        const Clip* clip = nullptr;
    };

    uint32_t nextRand();

    std::vector<Waypoint> m_nodes;
    std::vector<Actor> m_actors;
    std::unordered_map<std::string, Clip> m_clips;
    const Clip* m_idleClip = nullptr;
    uint32_t m_rngState = 1559u;
};

} // namespace shipai
