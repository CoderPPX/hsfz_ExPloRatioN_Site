#pragma once

#include <glm/glm.hpp>

#include <array>
#include <string>
#include <vector>

namespace shipai {

struct Viewpoint {
    std::string name;
    std::string ref;
    glm::vec3 pos{0.0f, 1.7f, 0.0f};
    float yaw = 0.0f;
    float pitch = 0.012f;
    float lens = 1.0f;
    int weather = 0;
    int flag = -1;
};

struct CampusSite {
    std::string name;
    std::string ref;
    glm::vec2 xz{0.0f};
    glm::vec2 mapXz{0.0f};
    float yaw = 0.0f;
    int floor = 1;
};

struct CampusRoom {
    glm::vec2 entryXz{0.0f};   // x, z (teleport entry point)
    glm::vec2 centerXz{0.0f};  // cx, cz (room center on floor plan)
    float yaw = 0.0f;          // lessonYaw(s, i)
    int side = 1;              // -1 = 西(修业楼), +1 = 东(致知楼)
    int bayIndex = 0;          // 0..4 (corresponds to X01..X05)
    std::array<std::string, 5> classLabels; // 2F..6F labels from classes[]
};

struct PlaceInfo {
    std::string name;
    int siteIndex = -1; // 0..25 matching sites[], or -1 if unbound
};

class SceneData {
public:
    bool loadFromJson(const std::string& jsonText);

    const std::vector<Viewpoint>& views() const { return m_views; }
    const std::vector<CampusSite>& sites() const { return m_sites; }
    const std::vector<CampusRoom>& rooms() const { return m_rooms; }

    // Matches work/v8/src/plan.js roomAt(x, z): returns bayIndex 0..4, or -1 if outside
    static int findTeachingRoomAt(float wx, float wz);
    const CampusRoom* findRoom(int side, int bayIndex) const;

    // Matches work/v8/src/map.js place(p), westPlan.js westPlace, and diningPlan.js diningArea
    PlaceInfo describePlace(const glm::vec3& pos) const;

private:
    std::vector<Viewpoint> m_views;
    std::vector<CampusSite> m_sites;
    std::vector<CampusRoom> m_rooms;
};

} // namespace shipai
