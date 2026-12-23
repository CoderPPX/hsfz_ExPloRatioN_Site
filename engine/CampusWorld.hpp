#pragma once

#include "AvatarState.hpp"
#include "CampusRenderer.hpp"
#include "PhysicsWorld.hpp"
#include "StudentSystem.hpp"

#include <glm/glm.hpp>

#include <cstdint>
#include <string>
#include <vector>

namespace shipai {

struct SeatInfo {
    glm::vec3 pos{0.0f};
    float yaw = 0.0f;
    std::string kind;
};

struct SchoolDoorState {
    std::string name;
    float x = 0.0f, y = 0.0f, z = 0.0f, a = 0.0f;
    float hx = 0.0f, hz = 0.0f, half = 0.45f;
    float baseYaw = 0.0f;
    glm::vec3 hingePos{0.0f};
    int side = 1;
    bool front = true;
    int blockIdx = -1;
    int32_t nodeIdx = -1;
    glm::mat4 baseMat{1.0f};
    std::vector<int32_t> subtreeNodes;
    std::vector<glm::mat4> subtreeBaseMats;
    float phase = 1.0f;
    float goal = 1.0f;
    float checkTimer = 0.0f;
};

struct BalconyDoorState {
    std::string name;
    float x = 0.0f, y = 0.0f, z = 0.0f, a = 0.0f;
    int leftBlock = -1;
    int rightBlock = -1;
    int32_t leftNode = -1;
    int32_t rightNode = -1;
    glm::vec3 leftHinge{0.0f};
    glm::vec3 rightHinge{0.0f};
    std::vector<int32_t> leftSubtree;
    std::vector<int32_t> rightSubtree;
    std::vector<glm::mat4> leftBaseMats;
    std::vector<glm::mat4> rightBaseMats;
    float phase = 1.0f;
    float goal = 1.0f;
};

struct LiftState {
    std::string name;
    std::string cab;
    int side = 1;
    int innerBlock = -1;
    int roofBlock = -1;
    std::vector<int> floorBlocks;
    std::vector<int32_t> cabinNodes;
    std::vector<glm::mat4> cabinBaseMats;
    std::vector<int32_t> innerDoorNodes[2];
    std::vector<glm::mat4> innerDoorBaseMats[2];
    std::vector<int32_t> outerDoorNodes[6][2];
    std::vector<glm::mat4> outerDoorBaseMats[6][2];
    int currentFloor = 0; // 0=1F, 1=2F ... 5=6F
    int targetFloor = 0;
    float height = 0.069f;
    float open = 0.0f;
    float lastDy = 0.0f;
    float lastOpen = 0.0f;
    int lastOpenFloor = 0;
    bool riding = false;
    bool wasInside = false;

    bool containsHorizontal(const glm::vec3& p) const;
    bool contains(const glm::vec3& p) const;
    static float floorElevation(int floorIdx);
};

enum class ActiveModal {
    None,
    StudentTalk,
    OfficeQuiz,
    Screen503,
    WaterDispenser,
    TuckShop,
    Events,
};

struct InteractPrompt {
    std::string text;
    enum class Kind { None, SchoolDoor, BalconyDoor, Student, Seat, Office, Screen503, Water, Shop, Lift, GymPortal } kind = Kind::None;
    int targetIndex = -1;
};

class CampusWorld {
public:
    bool loadFromCampusJson(const std::string& jsonText);
    void bindSceneNodes(CampusRenderer& renderer, LoadedSceneBounds& bounds);

    void tick(float dt, AvatarState& avatar, StudentSystem& students,
              CampusRenderer& renderer, LoadedSceneBounds& bounds);
    void updateAvatarTransform(const AvatarState& avatar, CampusRenderer& renderer,
                               LoadedSceneBounds& bounds);

    InteractPrompt evaluatePrompt(const AvatarState& avatar, const StudentSystem& students) const;
    bool triggerInteract(AvatarState& avatar, StudentSystem& students, const InteractPrompt& prompt,
                         std::string& outFeedback);
    bool toggleSeat(AvatarState& avatar, const StudentSystem& students, std::string& outFeedback);
    void commandLift(int floor1To6, AvatarState& avatar);
    bool openNearbyBalconyDoor(const glm::vec3& pos, CampusRenderer& renderer, LoadedSceneBounds& bounds);

    void setGraduationBanners(bool on, CampusRenderer& renderer, LoadedSceneBounds& bounds);
    void setAuditoriumShow(bool on, CampusRenderer& renderer, LoadedSceneBounds& bounds);
    void setChessClub(bool on, CampusRenderer& renderer, LoadedSceneBounds& bounds);
    void setCanteenDividers(bool on, CampusRenderer& renderer, LoadedSceneBounds& bounds);

    bool graduationBannersOn() const { return m_gradBanners; }
    bool auditoriumShowOn() const { return m_audShow; }
    bool chessClubOn() const { return m_chessOn; }
    bool canteenDividersOn() const { return m_canteenDividers; }
    glm::vec2 gymHallEntry() const { return m_gymHallEntry; }
    float cardBalance() const { return m_cardBalance; }
    bool buyItem(float price, const std::string& name, std::string& outMsg);
    void pourWater() { m_waterLevel = std::min(1.0f, m_waterLevel + 0.25f); }
    float waterLevel() const { return m_waterLevel; }
    const std::string& dialogueSpeaker() const { return m_dialogueSpeaker; }
    const std::string& dialogueLine() const { return m_dialogueLine; }
    ActiveModal activeModal() const { return m_activeModal; }
    void setActiveModal(ActiveModal m) { m_activeModal = m; }

    PhysicsWorld& physics() { return m_physics; }
    const PhysicsWorld& physics() const { return m_physics; }
    const std::vector<LiftState>& lifts() const { return m_lifts; }
    std::size_t doorCount() const { return m_schoolDoors.size() + m_balconies.size(); }
    std::size_t seatCount() const { return m_seats.size(); }

    // Event flags signaled to App for SFX
    bool consumeLiftDing() { bool v = m_liftDingPending; m_liftDingPending = false; return v; }
    bool consumeDoorSfx()  { bool v = m_doorSfxPending; m_doorSfxPending = false; return v; }

private:
    void applySchoolDoorPose(SchoolDoorState& d, CampusRenderer& renderer, LoadedSceneBounds& bounds);
    void applyBalconyPose(BalconyDoorState& d, CampusRenderer& renderer, LoadedSceneBounds& bounds);

    PhysicsWorld m_physics;
    std::vector<SchoolDoorState> m_schoolDoors;
    std::vector<BalconyDoorState> m_balconies;
    std::vector<LiftState> m_lifts;
    std::vector<SeatInfo> m_seats;
    int m_chessStart = 0;
    int m_chessEnd = 0;

    // Avatar subtree nodes in scene
    int32_t m_avatarRootNode = -1;
    std::vector<int32_t> m_avatarSubtree;
    std::vector<glm::mat4> m_avatarLocalRelMats;
    glm::vec3 m_avatarBindPos{0.0f};

    // Toggleable scene node groups
    std::vector<int32_t> m_bannerNodes;
    std::vector<int32_t> m_showNodes;
    std::vector<int32_t> m_chessNodes;
    std::vector<int32_t> m_canteenDividerNodes;
    bool m_gradBanners = true;
    bool m_audShow = true;
    bool m_chessOn = false;
    bool m_canteenDividers = false;
    glm::vec2 m_gymHallEntry{-91.6430165f, -24.5923419f};

    // Campus gameplay state
    ActiveModal m_activeModal = ActiveModal::None;
    std::string m_dialogueSpeaker;
    std::string m_dialogueLine;
    float m_cardBalance = 128.5f;
    float m_waterLevel = 0.25f;
    bool m_liftDingPending = false;
    bool m_doorSfxPending = false;
    uint32_t m_talkCursor = 0;
};

} // namespace shipai
