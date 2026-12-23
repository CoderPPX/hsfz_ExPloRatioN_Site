#pragma once

#include <glm/glm.hpp>

#include <unordered_map>
#include <vector>

namespace shipai {

struct CollisionBlock {
    float x = 0.0f;
    float z = 0.0f;
    float w = 0.0f;
    float d = 0.0f;
    float lo = 0.0f;
    float hi = 0.0f;
    float c = 1.0f;
    float s = 0.0f;
    bool movable = false;
    bool disabled = false;
    bool cam = true;
};

struct WingFootprint {
    struct Slab {
        std::vector<glm::vec2> points;
    };
    struct Arc {
        float x = 0.0f;
        float z = 0.0f;
        float c = 1.0f;
        float sn = 0.0f;
    };
    float edge = 2.28f;
    float landing = 24.22f;
    float radius = 0.74955f;
    std::vector<Slab> polygons;
    std::vector<Arc> balconies;

    bool contains(float x, float z) const;
    static WingFootprint defaultShipaiFootprint();
};

// Analytical 2.5D OBB + multi-storey height solver ported from CampusMotion.cs.
// Designed as a clean interface boundary for future Jolt Physics replacement.
class PhysicsWorld {
public:
    bool init(const std::vector<CollisionBlock>& blocks, const WingFootprint& footprint);

    float sampleHeight(float x, float z, float prevY) const;
    void movePlayer(glm::vec3& pos, float dx, float dz) const;
    bool clearSight(const glm::vec3& a, const glm::vec3& b) const;
    float cameraLimit(const glm::vec3& pivot, const glm::vec3& dir, float maxDist, bool seated = false) const;

    CollisionBlock* mutableBlock(int index);
    const std::vector<CollisionBlock>& blocks() const { return m_blocks; }
    std::size_t blockCount() const { return m_blocks.size(); }

private:
    void stepMove(glm::vec3& pos, float dx, float dz) const;
    static int cellCoord(float v);
    static int cellKey(int i, int j);

    std::vector<CollisionBlock> m_blocks;
    std::unordered_map<int, std::vector<int>> m_grid;
    WingFootprint m_footprint;
};

} // namespace shipai
