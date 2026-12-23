#pragma once

#include <glm/glm.hpp>

#include <string>

namespace shipai {

// Unified character state & controller boundary (v0.1 local, ready for v0.2 multiplayer sync)
struct AvatarState {
    glm::vec3 pos{33.22f, 12.15f, 3.58f};
    glm::vec3 preSeatPos{33.22f, 12.15f, 3.58f};
    float yaw = -1.46f;
    float pitch = 0.012f;
    float moveSpeed = 0.0f;
    float walkPhase = 0.0f;
    bool grounded = true;
    bool firstPerson = true;
    bool flyMode = false;
    bool seated = false;
    int seatIndex = -1;
    bool ridingLift = false;
    int activeLiftIndex = -1;
    std::string bubbleText;
};

} // namespace shipai
